//! Individual nurses use two outside approaches to the main beds. Three
//! lanes along the center continue through the low arch to the new wing.
//! All movement is reconstructed on the simulation clock, including seeks.
use super::*;

// Keep pairs slightly staggered. The long axis of each occupant lies
// across the aisle, leaving room for the next nurse's forelegs.
const PLACES: [(f32, f32, f32); MAIN] = [
    (2.79, 0.406, -1.28),
    (4.20, 0.377, 1.73),
    (2.74, 0.085, -1.82),
    (4.28, 0.077, 1.24),
    (2.81, -0.218, -1.42),
    (4.24, -0.245, 1.94),
    (2.75, -0.542, -1.73),
    (4.19, -0.563, 1.42),
    (2.82, -0.858, -1.21),
    (4.26, -0.885, 1.78),
];

pub(super) fn place(slot: usize) -> (V, V) {
    if let Some(&(x, z, yaw)) = PLACES.get(slot) {
        (V(x, 0., z), swivel(Z, yaw))
    } else {
        bed(slot)
    }
}

fn stance(slot: usize) -> V {
    if slot >= MAIN {
        // Slightly oblique to the portal, with the abdomen over the sill.
        swivel(Z, PI + 0.26 - 0.13 * (slot - MAIN) as f32)
    } else {
        let side = if slot.is_multiple_of(2) { 1. } else { -1. };
        swivel(Z, side * (1.48 + 0.041 * (slot / 2) as f32))
    }
}

pub(in crate::scene) fn visit_bed_camera(slot: usize, aspect: f32) -> Camera {
    let (p, _) = place(slot);
    let branch = slot >= MAIN;
    let tall = ease((1.1 - aspect) / 0.65);
    Camera {
        center: p + Y * (0.086 + 0.019 * tall) - stance(slot) * 0.081,
        distance: (1.01 / aspect).clamp(1.42, 2.91),
        yaw: PI * 0.5 + (p.0 - 3.53) * if branch { 0.16 } else { 0.36 },
        pitch: if branch { 0.72 } else { 0.80 },
        aspect,
    }
}

pub(in crate::scene) fn visit_camera(
    data: &[u32],
    side: u32,
    slot: usize,
    now: f32,
    aspect: f32,
) -> Camera {
    let row = visits(data, side)[slot];
    if row[0] == 0 {
        return visit_bed_camera(slot, aspect);
    }
    let worker = attendant(slot, row, now);
    let p = V::from(&worker[3]);
    let face = stance(slot);
    let gap = place(slot).0 - p;
    let travel = ease((gap.dot(gap).sqrt() - 0.4) / 0.78);
    let tall = ease((1.1 - aspect) / 0.65);
    // Keep the abdomen above the chamber controls. Look diagonally
    // through the middle of the arch so the egg and jaws separate.
    let yaw = match slot {
        MAIN => -0.86,
        11 => -0.63,
        12 => 0.71,
        _ => -face.0 * 0.21,
    };
    let side = V(yaw.cos(), 0., yaw.sin());
    let pitch = if slot >= MAIN {
        0.76 - 0.15 * tall
    } else {
        0.78
    };
    Camera {
        center: p
            + Y * (0.085 + 0.025 * travel)
            + (face * 0.083 + side * (0.061 * (1. - tall))) * (1. - travel),
        distance: (1.25 / aspect).clamp(1.53, 3.12) + 0.32 * travel,
        yaw: PI * 0.5 + yaw * (1. - travel),
        pitch: pitch + (0.56 - pitch) * travel,
        aspect,
    }
}

// The braced pose places the mandibles about 0.47 worker lengths
// ahead. The tip stops over the outer edge, leaving the young visible.
fn route(slot: usize, id: u32, size: f32) -> [V; 4] {
    let (p, _) = place(slot);
    let face = stance(slot);
    let stop = p - face * (0.47 * size + 0.111);
    let shift = 0.13 * (noise(id.wrapping_add(83)) - 0.5);
    if slot >= MAIN {
        let x = 3.53 + 0.324 * ((slot - MAIN) as f32 - 1.);
        [
            V(x + shift, 0., 1.53),
            V(x - shift, 0., 0.42),
            stop - face * 0.68,
            stop,
        ]
    } else {
        // Front beds have a short approach on the inside. A returning
        // nurse can pass a worker moving on to the deeper beds.
        let near = slot < 2;
        let left = if near { 2.18 } else { 1.79 };
        let aisle = if slot.is_multiple_of(2) {
            left
        } else {
            7.01 - left
        };
        [
            V(aisle + shift, 0., 1.46),
            V(aisle, 0., p.2 - 0.23),
            stop - face * if near { 0.32 } else { 0.78 },
            stop,
        ]
    }
}

// Sample the elbow by arc length, so the steps stay even on approach.
// The final short shuffle and the turn each end on a whole stride.
fn approach(controls: [V; 4], progress: f32) -> (V, V, f32) {
    let [a, b, c, d] = controls;
    let point = |t| {
        let q = b.lerp(c, t);
        let left = a.lerp(b, t).lerp(q, t);
        let right = q.lerp(c.lerp(d, t), t);
        (left.lerp(right, t), (right - left).unit())
    };
    let mut arc = [0.; 17];
    let mut previous = a;
    for i in 1..arc.len() {
        let next = point(i as f32 / 16.).0;
        let step = next - previous;
        arc[i] = arc[i - 1] + step.dot(step).sqrt();
        previous = next;
    }
    let length = arc[16];
    let distance = length * progress;
    let i = arc.partition_point(|&s| s < distance).clamp(1, 16);
    let f = (distance - arc[i - 1]) / (arc[i] - arc[i - 1]);
    let (p, face) = point((i as f32 - 1. + f) / 16.);
    (p, face, length)
}

// wing.py raises the floor 0.14 across three steps at the portal. Read
// the slope across a stance, keeping the body above the top of the sill.
fn footing(z: f32) -> (f32, V) {
    let height = |z: f32| 0.14 * ease((-z - 1.36) / 0.24);
    let (high, low) = (height(z - 0.16), height(z + 0.16));
    (
        height(z).max((high + low) * 0.5),
        V(0., 0.32, high - low).unit(),
    )
}

pub(in crate::scene::nest) fn attendant(
    slot: usize,
    [id, phase, since]: [u32; VISIT_WORDS],
    now: f32,
) -> Matrix {
    let size = 0.54 + 0.055 * noise(id);
    let controls = route(slot, id, size);
    let age = (now - since as f32).max(0.);
    if phase == WALK_TO_BED || phase == WALK_BACK {
        let t = (age / ant_protocol::visit_seconds(slot as u32) as f32).min(1.);
        let back = phase == WALK_BACK;
        let progress = ease(if back { 1. - t } else { t });
        let (mut pos, mut face, length) = approach(controls, progress);
        let mut cycles = (length / (size * 0.22)).round() * progress;
        if back {
            // Back the antennae away before turning in the aisle.
            let distance = length * (1. - progress);
            if slot >= MAIN {
                let turn = ease((t - 0.04) / 0.22);
                let sign = if slot.is_multiple_of(2) { 1. } else { -1. };
                face = swivel(face, sign * PI * turn);
                cycles = -cycles + 2. * turn;
            } else {
                let turn = ease((distance - if slot < 2 { 0.16 } else { 0.55 }) / 0.29);
                face = stance(slot).lerp(Z, turn).unit();
                cycles = -cycles + turn;
            }
        }
        let (height, up) = footing(pos.2);
        pos.1 = height;
        return model(
            pos,
            face,
            up,
            V(size, size, size),
            24. * cycles.rem_euclid(1.),
            1.,
        );
    }
    // Settle at the start and end of each care tick. The pose then
    // joins a wait, another treatment or the walk home without a snap.
    let key = noise(id.wrapping_add(117)) * 2. * PI;
    let clock = now * (0.95 + 0.22 * noise(id)) + key;
    let f = now.fract();
    let envelope = ease(f / 0.19) * ease((1. - f) / 0.21);
    let feel = 0.5 + 0.5 * (clock * 3.1).sin();
    let turn = envelope * (0.073 * (clock * 1.9).sin() + 0.032 * (clock * 5.3).cos());
    let face = swivel(stance(slot), turn);
    let probe = envelope * (0.13 + 0.39 * feel);
    if phase == WAIT_FOOD {
        // An unfed colony pauses care. Only the antennae lift to sample.
        let mut pose = brace(controls[3], face, size, probe * 0.4, -0.11 * probe).0;
        pose[1][3] = 0.;
        return pose;
    }
    let press = envelope * (0.5 + 0.5 * (8.7 * now + key).sin());
    let mut pose = brace(controls[3], face, size, probe, 0.18 * press - 0.12 * probe).0;
    pose[1][3] = -press * (0.08 + 0.09 * (clock * 13.).sin().abs());
    pose
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_visit_passes_the_other_beds_and_braces_at_the_edge() {
        for slot in 0..BROOD_BEDS {
            let seconds = ant_protocol::visit_seconds(slot as u32);
            let pose = |phase, t| attendant(slot, [30, phase, 0], t);
            let rest = pose(TEND, 0.);
            let p = V::from(&rest[3]);
            let toward = place(slot).0 - p;
            assert!(toward.unit().dot(V::from(&rest[2]).unit()) > 0.999);
            let tip = toward - V::from(&rest[2]) * 0.47;
            assert!((0.10..0.12).contains(&tip.dot(tip).sqrt()));
            assert_eq!(p.1, if slot >= MAIN { 0.14 } else { 0. });

            for step in 0..=60 * seconds {
                let time = step as f32 / 60.;
                let out = pose(WALK_TO_BED, time);
                let back = pose(WALK_BACK, seconds as f32 - time);
                let pos = V::from(&out[3]);
                let delta = pos - V::from(&back[3]);
                assert!(delta.dot(delta) < 1e-8);
                assert!((0.0..24.).contains(&out[3][3]));
                for other in 0..BROOD_BEDS {
                    let d = pos - place(other).0;
                    assert!(d.dot(d) > 0.25 * 0.25, "crossed bed {other}");
                }
            }
            for worker in [pose(WALK_TO_BED, seconds as f32), pose(WALK_BACK, 0.)] {
                let d = V::from(&worker[3]) - p;
                assert!(d.dot(d) < 1e-8);
                assert!(V::from(&worker[2]).unit().dot(toward.unit()) > 0.999);
            }
            let paused = pose(WAIT_FOOD, 0.5);
            let treating = pose(TEND, 0.5);
            assert_eq!(paused[1][3], 0.);
            assert!(treating[1][3] < 0.);
            assert!(treating[3][3] > paused[3][3]);
        }
    }
}
