//! One illustrative leaf, three bites. Time comes from the selected nest's
//! clock. The leaves, jaw poses and workload never feed back into the world.
use super::*;

const X: V = V(1., 0., 0.);
const ONE: V = V(1., 1., 1.);
const STATION: V = V(-1.52, 0., 1.23);
const COURIER: f32 = 0.87;
const GARDENER: f32 = 0.83;
const CYCLE: f32 = 17.;
const BITE: f32 = 2.8;
const NIP: f32 = 0.32;
const PRESS: f32 = 1.45;
const FED: f32 = 1.84;
const PICKUP: f32 = 10.6;
// Seat both tips just behind the loaded jaw socket so both mandibles
// straddle the cut edge even when the blade is level.
const INSET: f32 = 0.006;
// Distances along the common midrib, measured from the courier's grip.
const EDGES: [f32; 3] = [0.62, 0.45, 0.27];

// The worker keeps the stem pinched until the gardener takes the last
// piece. She returns to the cuttings along exactly the same path.
fn carrier(t: f32, route: &[V; 6]) -> (Matrix, V) {
    if t < 6.42 || t >= 16.2 {
        let release = if t < 6.42 {
            ease((t - 5.88) / 0.54)
        } else {
            0.
        };
        // Rebalance the shrinking blade between bites. Settle before the
        // opposite jaws close so neither ant tugs it out of the other's grip.
        let lift = if t < 2. * BITE {
            ease((t % BITE - 0.48) / 2.18)
        } else {
            0.
        };
        let pitch = -(0.07 + 0.035 * (t * 5.).sin()) * (PI * lift).sin();
        return brace(route[5], X, COURIER, 1. - release, pitch);
    }
    let loaded = t >= 12.;
    let turn = if loaded {
        ease(t - 12.)
    } else {
        ease(t - 6.42)
    };
    let run = if loaded {
        ((t - 13.) / 3.2).max(0.)
    } else {
        ((t - 7.42) / 3.18).clamp(0., 1.)
    };
    let (pos, side, dist) = path(route, if loaded { run } else { 1. - run });
    let forward = swivel(side, PI * (if loaded { turn - 1. } else { -turn }));
    if (PICKUP..12.).contains(&t) {
        let lift = ease((t - PICKUP) / 1.4);
        return brace(pos, forward, COURIER, lift, 0.31 * (PI * lift).sin());
    }
    let stride = if loaded { 0.165 } else { 0.22 };
    let cycles = run * (dist / (COURIER * stride)).round() + 2. * turn;
    walk(pos, forward, COURIER, cycles, loaded)
}

// Nip the next free edge, raise the severed piece, step toward the comb,
// and press it in. Walk backwards before turning to the new edge.
fn gardener(index: usize, age: f32, depth: f32, handoff: V) -> (Matrix, V) {
    let take = ease(age / NIP);
    let place = ease((age - PRESS) / (FED - PRESS));
    let turn = ease((age - 0.63) / 0.44) - ease((age - 2.13) / 0.53);
    let approach = ease((age - 0.91) / 0.54) - ease((age - FED) / 0.52);
    let shift = ease((age - 2.12) / 0.54);
    let edge = EDGES[index] + shift * (EDGES[(index + 1) % 3] - EDGES[index]);
    let station = handoff + X * (edge + (0.471 - INSET) * (COURIER + GARDENER));
    let pos = station - Z * (depth * approach);
    let face = swivel(X * -1., -turn * PI * 0.5);
    if (0.63..PRESS).contains(&age) || (FED..2.66).contains(&age) {
        return walk(pos, face, GARDENER, turn + 4. * approach, age < PRESS);
    }
    if age >= BITE {
        let idle = age - BITE;
        let weight = ease(idle.min(CYCLE - BITE * 3. - idle));
        return (tend(pos, face, GARDENER, idle, weight), V::default());
    }
    let lift = ((age - NIP) / 0.31).clamp(0., 1.);
    let dip = 0.075 * (take * PI * 2.).sin() - 0.28 * (lift * PI).sin() + 0.23 * (place * PI).sin();
    brace(pos, face, GARDENER, take - place, dip)
}

pub(super) fn draw(groups: &mut [Vec<Matrix>; MESHES], clock: f32, garden: f32) -> [Matrix; 2] {
    let mut route = floor(-1.);
    route[3] = V(-2.57, 0., 1.31);
    route[4] = STATION - X * 0.45;
    route[5] = STATION;
    transfer(groups, clock, &route, 0.55 + 0.81 * (1. - garden))
}

// Each room has its own approach. The last straight section faces +X
// to keep the cutting between the jaws throughout the handoff.
pub(super) fn transfer(
    groups: &mut [Vec<Matrix>; MESHES],
    clock: f32,
    route: &[V; 6],
    depth: f32,
) -> [Matrix; 2] {
    let t = (clock + 5.).rem_euclid(CYCLE);
    let (worker, origin) = carrier(t, route);
    let index = ((t / BITE) as usize).min(2);
    let age = t - BITE * index as f32;
    let (tender, jaw) = gardener(index, age, depth, route[5]);
    let origin = origin - V::from(&worker[2]) * INSET;
    let jaw = jaw - V::from(&tender[2]) * INSET;
    let forward = V::from(&worker[2]).unit();
    let scale = if t < PICKUP {
        1.
    } else {
        ease((t - PICKUP) / 1.4)
    };
    // Turn the tall, gently canted load down onto the work surface.
    let carry = if t < PICKUP {
        0.
    } else {
        1. - ease((t - 15.76) / 1.08)
    };
    let (s, c) = (carry * 1.09).sin_cos();
    let axis = forward * c + Y * s;
    let up = (Y * c - forward * s + forward.cross(Y) * 0.51).unit();
    for (part, slot) in [TIP, FLAKE, RATION].into_iter().enumerate() {
        let elapsed = t - part as f32 * BITE;
        if t >= PICKUP || elapsed < NIP {
            if scale > 0.001 {
                groups[slot].push(model(origin, axis, up, ONE * scale, 0., 1.));
            }
        } else if elapsed < FED {
            let level = ease((elapsed - NIP) / 0.16);
            let press = ease((elapsed - PRESS) / (FED - PRESS));
            // Tip each flake upright as the gardener pivots away from
            // the camera, then fold it into the face of the fungal bed.
            let tilt = ease((elapsed - 0.48) / 0.35) * (1. - press);
            let (s, c) = (tilt * 1.14).sin_cos();
            let back = V::from(&tender[2]).unit() * -1.;
            let direction = back * c - Y * s;
            let normal = up.lerp(Y * c + back * s, level).unit();
            let size = 1. - press;
            let grip = (origin + axis * EDGES[part]).lerp(jaw, level) - Z * (0.11 * press);
            if size > 0.001 {
                groups[slot].push(model(
                    grip - direction * (EDGES[part] * size),
                    direction,
                    normal,
                    ONE * size,
                    0.,
                    1.,
                ));
            }
        }
    }
    [worker, tender]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn frame(t: f32, garden: f32) -> ([Matrix; 2], [Vec<Matrix>; MESHES]) {
        let mut groups = std::array::from_fn(|_| Vec::new());
        let pair = draw(&mut groups, t + 12., garden);
        (pair, groups)
    }

    fn loaded_jaw(m: &Matrix) -> V {
        V::from(&m[3]) + V::from(&m[1]) * 0.137 + V::from(&m[2]) * 0.471
    }

    #[test]
    fn both_workers_turn_continuously_and_the_courier_carries_one_intact_blade() {
        for garden in [0.5_f32.cbrt(), 1.] {
            let mut last = frame(0., garden).0;
            for i in 1..=1020 {
                let t = i as f32 / 60.;
                let (pair, groups) = frame(t, garden);
                for (a, b) in pair.iter().zip(&last) {
                    let step = V::from(&a[3]) - V::from(&b[3]);
                    assert!(step.dot(step).sqrt() < 0.04, "stride at {t}");
                    assert!(V::from(&a[2]).unit().dot(V::from(&b[2]).unit()) > 0.99);
                }
                last = pair;
                if t >= 12. {
                    assert_eq!(groups[RATION], groups[FLAKE]);
                    assert_eq!(groups[RATION], groups[TIP]);
                    let gap = V::from(&groups[RATION][0][3]) - loaded_jaw(&pair[0]);
                    assert!(gap.dot(gap).sqrt() < 0.018, "stem at {t}");
                }
            }
        }
    }

    #[test]
    fn each_bite_lifts_above_the_head_and_reaches_the_comb_at_both_sizes() {
        for garden in [0.5_f32.cbrt(), 1.] {
            for (index, slot) in [TIP, FLAKE, RATION].into_iter().enumerate() {
                let start = index as f32 * BITE;
                let (_, blade) = frame(start, garden);
                assert_eq!(blade[slot], blade[RATION]);
                let (_, lifted) = frame(start + 0.48, garden);
                assert!(lifted[slot][0][3][1] > 0.18);
                for i in 38..=87 {
                    let t = start + i as f32 / 60.;
                    let (pair, groups) = frame(t, garden);
                    let piece = &groups[slot][0];
                    let tip = V::from(&piece[3]) + V::from(&piece[2]) * EDGES[index];
                    let gap = tip - loaded_jaw(&pair[1]);
                    assert!(gap.dot(gap).sqrt() < 0.018, "chip at {t}");
                    if i >= 51 {
                        assert!(piece[2][1] < -0.85, "edge-on chip at {t}");
                    }
                    if i == 87 {
                        assert!((tip.2 - FUNGUS.2 - 0.93 * garden).abs() < 0.03);
                    }
                }
                assert!(frame(start + 1.9, garden).1[slot].is_empty());
            }
        }
    }
}
