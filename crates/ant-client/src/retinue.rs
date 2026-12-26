//! A visual cutaway beside the nursery. The clock controls the repeated
//! transfer, and neither the queen nor the eggs have simulated coordinates.
use super::*;
use locomotion::ease;

const HOME: V = V(-0.55, 0., 1.14);
const NURSERY: V = V(-2.48, 0., -0.64);
const SIZE: f32 = 0.74;
const RADIUS: f32 = 0.78;
const FIRST: f32 = HOME.0 - NURSERY.0 - RADIUS;
const ARC: f32 = RADIUS * PI / 2.;
const LENGTH: f32 = FIRST + ARC + HOME.2 - RADIUS - NURSERY.2;
const X: V = V(1., 0., 0.);

// A straight walk, a tangent quarter-circle around the queen's hind feet,
// then a straight walk into the nursery arch. Endpoint headings face the eggs.
fn road(distance: f32) -> (V, V) {
    if distance < FIRST {
        (HOME - X * distance, X * -1.)
    } else if distance < FIRST + ARC {
        let (s, c) = ((distance - FIRST) / RADIUS).sin_cos();
        (
            HOME - X * (FIRST + RADIUS * s) - Z * (RADIUS * (1. - c)),
            X * -c - Z * s,
        )
    } else {
        (NURSERY + Z * (LENGTH - distance), Z * -1.)
    }
}

// Both loaded and empty walks reach a planted pose on the last step.
fn nurse(t: f32) -> (Matrix, V) {
    let returning = t >= 6.3;
    let start = if returning { 6.65 } else { 0.8 };
    let turn = ease((t - start) / 1.2);
    let run = ((t - start - 1.2) / 3.5).clamp(0., 1.);
    let (pos, heading) = road(LENGTH * if returning { 1. - run } else { run });
    let (s, c) = (turn * PI).sin_cos();
    let facing = if returning {
        heading * c - X * s
    } else {
        heading * -c + Z * s
    };
    let hold = ease(t / 0.8) - ease((t - 5.5) / 0.8);
    let stride = if returning { 0.22 } else { 0.165 };
    let cycles = turn * 2. + (LENGTH / (SIZE * stride)).round() * run;
    let braced = t < 0.8 || (5.5..6.65).contains(&t) || t >= 11.35;
    let phase = if braced {
        64. + hold
    } else {
        (cycles.fract() + hold) * 24.
    };
    let mut ant = model(pos, facing, Y, V(SIZE, SIZE, SIZE), phase, 1.);
    let mut egg = pos + facing * (0.471 * SIZE);
    if braced {
        // Dip the head to meet the egg. Interpolate the two braced jaw
        // sockets, then pitch around the same neck pivot as the shader.
        let dip = 0.24 * (1. - hold) * (1. - ease((t - 6.3) / 0.35) + ease((t - 11.35) / 0.65));
        ant[1][3] = -0.18 * (PI * hold).sin();
        ant[2][3] = dip;
        let y = 0.158 - 0.021 * hold - 0.202;
        let z = 0.473 - 0.002 * hold - 0.149;
        let (s, c) = dip.sin_cos();
        egg = pos
            + facing * (SIZE * (0.149 + z * c + y * s))
            + Y * (SIZE * (0.202 + y * c - z * s)).max(0.057);
    } else {
        // Small sway at the loaded mouth, measured from the baked gait.
        let a = cycles * 2. * PI;
        egg = egg
            + Y * (SIZE * (0.137 + 0.010 * a.sin().powi(2)))
            + Y.cross(facing) * (SIZE * 0.013 * a.sin());
    }
    (ant, egg)
}

fn contact(batches: &mut [Vec<Matrix>; MESHES], pos: V, facing: V, size: V) {
    batches[SPRITES].push(model(pos + Y * 0.012, facing, Y, size, 0., 1.));
}

fn pearl(batches: &mut [Vec<Matrix>; MESHES], pos: V, facing: V, size: f32) {
    if size > 0.001 {
        batches[EGG].push(model(pos, facing, Y, V(size, size, size), 0., 1.));
    }
}

pub(super) fn draw(batches: &mut [Vec<Matrix>; MESHES], data: &[u32], side: u32, now: f32) {
    let start = 3 + side as usize * NEST;
    let nest = &data[start..start + NEST];
    let indoors = nest::indoor_workers(nest).saturating_sub(data[port(side)]);
    let brood = nest[9] > 0;
    let offset = side as f32 * 1.7;
    let clock = now + offset;
    let one = V(1., 1., 1.);
    batches[ALCOVE].push(model(V::default(), Z, Y, one, 0., 1.));
    let center = V(0.12, 0., -0.28);
    let front = V(0.927, 0., 0.375).unit();
    batches[QUEEN].push(model(center, front, Y, one, offset, 1.));
    contact(batches, center, front, V(0.89, 1., 1.69));

    let mut remaining = indoors;
    if brood && indoors > 0 {
        let t = (clock + 6.45).rem_euclid(12.);
        let (ant, bite) = nurse(t);
        contact(
            batches,
            V::from(&ant[3]),
            V::from(&ant[2]),
            V(0.27, 1., 0.45),
        );
        batches[WORKER].push(ant);
        // While the nurse walks back empty, sink the delivered egg into
        // the cluster and reveal the next one beside the queen.
        if t < 6.3 {
            pearl(batches, bite, V::from(&ant[2]), 1.);
        } else {
            let drop = 1. - ease((t - 7.) / 2.);
            let lift = ease((t - 9.) / 2.);
            pearl(batches, nurse(6.3).1 - Y * (0.057 * (1. - drop)), Z, drop);
            pearl(batches, nurse(0.).1 - Y * (0.057 * (1. - lift)), X, lift);
        }
        remaining -= 1;
    }
    if brood {
        // Both clutches stand for groups. An empty nursery clears both.
        for (pos, yaw) in [(V(0., 0., 1.14), 0.), (V(-2.48, 0., -1.18), PI * 0.5)] {
            contact(batches, pos, V(yaw.cos(), 0., yaw.sin()), V(0.25, 1., 0.29));
            for (x, y, z, angle) in [
                (-0.076, 0.049, -0.12, -0.12_f32),
                (0.025, 0.052, 0.12, 0.24),
                (0.083, 0.051, -0.061, 0.29),
                (0.145, 0.052, 0.092, -0.21),
                (0.041, 0.135, 0.008, 0.51),
            ] {
                let (s, c) = (yaw + angle).sin_cos();
                let delta = if yaw == 0. { V(x, y, z) } else { V(z, y, -x) };
                pearl(batches, pos + delta, V(c, 0., s), 0.89);
            }
        }
    }
    for (i, (pos, heading, size)) in [
        (V(1.89, 0., 0.49), V(-0.93, 0., -0.37), 0.82),
        (V(-1.76, 0., -0.89), V(0.95, 0., 0.31), 0.73),
        (V(0.58, 0., 1.19), V(-0.99, 0., -0.13), 0.72),
        (V(2.30, 0., -0.74), V(-0.65, 0., 0.76), 0.79),
    ]
    .into_iter()
    .take(remaining as usize)
    .enumerate()
    {
        let time = clock * (0.89 + 0.053 * i as f32) + 2.6 * i as f32;
        let ant = nest::tend(pos, heading.unit(), size, time, 1.);
        batches[WORKER].push(ant);
        contact(batches, pos, heading, V(0.27, 1., 0.46));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_indoor_workers_attend_the_selected_colony() {
        for (side, crew, brood, count) in [
            (0, [20, 1, 2], false, 4),
            (0, [20, 1, 2], true, 5),
            (1, [5, 2, 1], true, 2),
            (1, [5, 4, 1], true, 0),
        ] {
            let mut data = [0; HEADER];
            let nest = &mut data[3 + side as usize * NEST..];
            nest[1..4].copy_from_slice(&crew);
            nest[9] = u32::from(brood);
            let mut groups = std::array::from_fn(|_| Vec::new());
            draw(&mut groups, &data, side, 1100.);
            assert_eq!(groups[QUEEN].len(), 1);
            assert_eq!(groups[ALCOVE].len(), 1);
            assert_eq!(groups[SPRITES].len(), count + 1 + 2 * usize::from(brood));
            assert_eq!(groups[WORKER].len(), count);
            assert_eq!(!groups[EGG].is_empty(), brood);
            data[port(side)] = crew[0] - crew[1] - crew[2];
            let mut busy = std::array::from_fn(|_| Vec::new());
            draw(&mut busy, &data, side, 1100.);
            assert!(
                busy[WORKER].is_empty(),
                "a carrier cannot also attend the queen"
            );
        }
    }

    #[test]
    fn jaws_lift_carry_and_set_down_without_jumps() {
        let (mut last, mut egg) = nurse(0.);
        assert!(egg.1 < 0.061 && egg.0 > HOME.0);
        for frame in 1..=720 {
            let t = frame as f32 / 60.;
            let (ant, bite) = nurse(t);
            let delta = V::from(&ant[3]) - V::from(&last[3]);
            assert!(delta.dot(delta).sqrt() < 0.018, "{t}");
            let forward = V::from(&ant[2]).unit();
            assert!(forward.dot(V::from(&last[2]).unit()) > 0.99, "{t}");
            if t <= 6.3 {
                let travel = bite - egg;
                assert!(travel.dot(travel).sqrt() < 0.036, "{t}");
                assert!(bite.1 >= 0.056);
                if (0.8..5.5).contains(&t) {
                    assert!((24.0..48.).contains(&ant[3][3]));
                    assert!(bite.1 > 0.09);
                    let reach = (bite - V::from(&ant[3])).dot(forward);
                    assert!((0.34..0.36).contains(&reach));
                }
                egg = bite;
            }
            last = ant;
        }
        assert!(egg.1 < 0.061 && egg.2 < NURSERY.2);
        assert!((egg.0 - NURSERY.0).abs() < 0.01);
        let start = nurse(0.).0;
        for (a, b) in start.iter().flatten().zip(last.iter().flatten()) {
            assert!((a - b).abs() < 0.001);
        }
    }
}
