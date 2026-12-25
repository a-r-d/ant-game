//! One illustrative transfer, reconstructed from the clock. The pile and
//! workers have no persistent positions or effect on the colony's accounts.
use super::*;
use locomotion::ease;

const HEAP: V = V(0.94, 0., -0.46);
const DROP: V = V(-0.14, 0., 0.82);
const X: V = V(1., 0., 0.);
const ONE: V = V(1., 1., 1.);
const TURN: f32 = 1.08;
const FIRST: f32 = DROP.2 + 4.35 - TURN;
const ARC: f32 = TURN * PI * 0.5;
const RUN: f32 = FIRST + ARC + DROP.0 + 2.42 - TURN;
const ARRIVE: f32 = 5.4;
const RELEASE: f32 = 6.2;
const RETURN: f32 = 7.3;

// Arc length parameterization through a quarter turn from the gallery to
// the open floor. Both ends of the cycle are behind the back of the arch.
fn path(distance: f32) -> (V, V) {
    if distance < FIRST {
        (V(-2.42, 0., distance - 4.35), Z)
    } else if distance < FIRST + ARC {
        let (s, c) = ((distance - FIRST) / TURN).sin_cos();
        (
            V(-2.42 + TURN * (1. - c), 0., DROP.2 - TURN * (1. - s)),
            X * s + Z * c,
        )
    } else {
        (DROP - X * (RUN - distance), X)
    }
}

// Both workers use the same planted bite. The pitch rotates the mouth
// around the shader's neck pivot until the husk rests on the soil.
fn brace(pos: V, facing: V, size: f32, hold: f32, dip: f32) -> (Matrix, V) {
    let mut ant = model(pos, facing, Y, ONE * size, 64. + hold, 1.);
    ant[1][3] = -0.23 * (PI * hold).sin();
    ant[2][3] = dip;
    let (s, c) = dip.sin_cos();
    let y = 0.158 - 0.021 * hold - 0.202;
    let z = 0.473 - 0.002 * hold - 0.149;
    let bite =
        pos + facing * (size * (0.149 + z * c + y * s)) + Y * (size * (0.202 + y * c - z * s));
    (ant, bite)
}

fn carrier(t: f32) -> (Matrix, V) {
    if (ARRIVE..RELEASE + 0.25).contains(&t) {
        let release = ease((t - ARRIVE) / (RELEASE - ARRIVE));
        let raise = ease((t - RELEASE) / 0.25);
        return brace(DROP, X, 1., 1. - release, 0.36 * (release - raise));
    }
    let loaded = t < ARRIVE;
    let turn = ease((t - RELEASE - 0.25) / (RETURN - RELEASE - 0.25));
    let progress = if loaded {
        // Ease off in the last few steps before lowering the head.
        (t - (t - ARRIVE + 0.4).max(0.).powi(2) / 0.8) / (ARRIVE - 0.2)
    } else {
        1. - ((t - RETURN) / (12. - RETURN)).max(0.)
    };
    let (pos, tangent) = path(progress * RUN);
    let (s, c) = (turn * PI).sin_cos();
    let facing = tangent * c + tangent.cross(Y) * s;
    let cycles = if loaded {
        (RUN / 0.165).round() * progress
    } else {
        (RUN / 0.22).round() * (1. - progress) + turn * 2.
    };
    let (mut ant, bite) = walk(pos, facing, 1., cycles, loaded);
    ant[0][3] = 0.09 + 0.91 * ease((pos.2 + 3.2) / 1.95);
    (ant, bite)
}

fn walk(pos: V, facing: V, size: f32, cycles: f32, loaded: bool) -> (Matrix, V) {
    let phase = 24. * cycles.rem_euclid(1.) + if loaded { 24. } else { 0. };
    let ant = model(pos, facing, Y, ONE * size, phase, 1.);
    // The loaded walk rocks laterally and lifts the mouth twice per stride.
    let rock = (cycles * 2. * PI).sin();
    let bite = pos
        + (facing * 0.471 + Y * (0.137 + 0.010 * rock * rock) + Y.cross(facing) * (0.013 * rock))
            * size;
    (ant, bite)
}

// Approach the far end of the very same scrap. Back up three strides,
// pivot it across the floor, then tuck it into the toe of the pile.
fn sorter(t: f32, end: V) -> (Matrix, V, V) {
    const SIZE: f32 = 0.89;
    let approach = ease((t - 4.9) / 1.1);
    let grab = ease((t - 6.3) / 0.7);
    let pull = ease((t - 7.) / 1.05);
    let turn = ease((t - 8.05) / 1.15);
    let open = ease((t - 9.2) / 0.55);
    let reset = ease((t - 9.75) / 1.25);
    let (s, c) = ((turn - reset) * 0.5 * PI).sin_cos();
    let facing = X * -c - Z * s;
    let pos = V(end.0 + 0.39 + 0.39 * (1. - approach + pull), 0., DROP.2);
    let (ant, bite) = if (4.9..6.).contains(&t) || (9.75..11.).contains(&t) {
        walk(pos, facing, SIZE, 2. * (approach - reset), false)
    } else if (7.0..9.2).contains(&t) {
        walk(pos, facing, SIZE, 2. * turn - 3. * pull, true)
    } else if (6.0..9.75).contains(&t) {
        let dip = 0.35 * (ease((t - 6.) / 0.3) - grab) + 0.21 * (PI * open).sin();
        brace(pos, facing, SIZE, grab - open, dip)
    } else {
        // Probe between transfers, including across the cycle boundary.
        let idle = (t + 1.).rem_euclid(12.);
        let weight = ease(idle.min(5.9 - idle) * 1.5);
        (nest::tend(pos, facing, SIZE, idle, weight), end)
    };
    (ant, end.lerp(bite, grab), facing)
}

fn shadow(groups: &mut [Vec<Matrix>; MESHES], p: V, f: V, scale: V) {
    groups[SPRITES].push(model(p + Y * 0.012, f, Y, scale, 0., 1.));
}

fn worker(groups: &mut [Vec<Matrix>; MESHES], ant: Matrix) {
    groups[WORKER].push(ant);
    shadow(
        groups,
        V::from(&ant[3]),
        V::from(&ant[2]),
        V(0.32, 1., 0.52),
    );
}

pub(super) fn draw(groups: &mut [Vec<Matrix>; MESHES], data: &[u32], side: u32, now: f32) {
    groups[HOLLOW].push(model(V::default(), Z, Y, ONE, 0., 1.));
    let offset = 3 + side as usize * NEST;
    let nest = &data[offset..offset + NEST];
    let queued = data[REPORTS + side as usize * REPORT + 2];
    // Deliveries outside the queue include overflow. They only gate the
    // illustration, never estimate how much waste the colony produces.
    if nest[5] <= queued {
        return;
    }
    groups[MIDDEN].push(model(HEAP, Z, Y, ONE, 0., 1.));
    shadow(groups, HEAP, Z, V(1.78, 1., 1.37));
    let indoors = nest::indoor_workers(nest);
    if indoors == 0 {
        return;
    }
    let clock = now + side as f32 * 3.4;
    let t = (clock + 8.38).rem_euclid(12.);
    let (ant, bite) = carrier(t);
    worker(groups, ant);
    let mut p = bite;
    let mut forward = V::from(&ant[2]);
    let mut scale = 1.;
    let rest = brace(DROP, X, 1., 0., 0.36).1;
    if t >= RELEASE {
        p = rest;
        forward = X;
    }
    if indoors > 1 {
        let (sort, tip, facing) = sorter(t, rest + X * 0.245);
        worker(groups, sort);
        if t > 6.3 {
            let bury = ease((t - 9.2) / 0.6);
            forward = facing * -1.;
            p = tip + facing * 0.245 - Z * (bury * 0.14);
            scale = 1. - bury;
        }
    } else {
        scale = 1. - ease((t - 8.) / 2.);
    }
    if scale > 0.001 {
        let husk = model(
            p,
            forward,
            Y,
            ONE * scale,
            0.,
            if t < ARRIVE { ant[0][3] } else { 1. },
        );
        groups[HUSK].push(husk);
        let contact = p + forward * (0.13 * scale);
        shadow(
            groups,
            V(contact.0, 0., contact.2),
            forward,
            V(0.18, 1., 0.21) * scale,
        );
    }
    for (i, (pos, facing)) in [
        (V(-0.56, 0., -0.89), V(0.88, 0., 0.47)),
        (V(2.31, 0., 0.13), V(-0.87, 0., -0.49)),
    ]
    .into_iter()
    .take(indoors.saturating_sub(2) as usize)
    .enumerate()
    {
        worker(
            groups,
            nest::tend(pos, facing.unit(), 0.79, clock * 0.93 + i as f32 * 1.8, 1.),
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_use_available_staff_after_material_leaves_the_queue() {
        let mut data = [0; HEADER];
        data[4..7].copy_from_slice(&[10, 2, 3]);
        data[8] = 3;
        data[REPORTS + 2] = 3;
        let east = 3 + NEST;
        data[east + 1..east + 4].copy_from_slice(&[10, 6, 2]);
        data[east + 5] = 3;
        data[REPORTS + REPORT + 2] = 2;
        for (side, hauling, pile, count) in [
            (0, 2, 0, 0),
            (1, 6, 1, 2),
            (1, 8, 1, 0),
            (1, 7, 1, 1),
            (1, 1, 1, 4),
        ] {
            data[east + 2] = hauling;
            let mut groups = std::array::from_fn(|_| Vec::new());
            draw(&mut groups, &data, side, 1100.);
            assert_eq!(groups[HOLLOW].len(), 1);
            assert_eq!(groups[MIDDEN].len(), pile);
            assert_eq!(groups[WORKER].len(), count);
            assert_eq!(groups[HUSK].len(), usize::from(count > 0));
        }
    }

    #[test]
    fn the_same_husk_reaches_both_pairs_of_jaws_and_the_heap() {
        let mut data = [0; HEADER];
        data[4] = 2;
        data[8] = 1;
        let mut previous: Option<V> = None;
        for i in 0..600 {
            let t = i as f32 / 60.;
            let mut groups = std::array::from_fn(|_| Vec::new());
            draw(&mut groups, &data, 0, t + 3.62);
            if t >= 9.8 {
                assert!(groups[HUSK].is_empty());
                continue;
            }
            assert_eq!(groups[HUSK].len(), 1);
            let husk = &groups[HUSK][0];
            let p = V::from(&husk[3]);
            if let Some(last) = previous {
                let delta = last - p;
                assert!(delta.dot(delta).sqrt() < 0.05, "jump at {t}");
            }
            previous = Some(p);
            if t < ARRIVE || (7.0..9.2).contains(&t) {
                let sorter = t > ARRIVE;
                let ant = &groups[WORKER][usize::from(sorter)];
                let contact = if sorter {
                    p + V::from(&husk[2]) * 0.245
                } else {
                    p
                };
                let jaw = V::from(&ant[3]) + V::from(&ant[2]) * 0.471 + V::from(&ant[1]) * 0.137;
                let distance = contact - jaw;
                assert!(distance.dot(distance).sqrt() < 0.018, "grip at {t}");
            }
            if i == 375 {
                assert!((p.1 - 0.04).abs() < 0.01);
                assert!(p.2 > 0.8);
            }
            if i == 552 {
                assert!((p.0 - HEAP.0).abs() < 0.6 && p.2 < 0.2);
            }
        }
    }
}
