//! The snapshot counts indoor workers without tracking their positions.
//! Reconstruct this cutaway from the selected nest and the simulation clock.
use super::*;
use locomotion::ease;

const FUNGUS: V = V(0., 0., -0.64);
const LEAVES: V = V(-3.45, 0., -0.24);
const NURSERY: V = V(3.47, 0., -0.22);

fn bed(batch: &mut Vec<Matrix>, center: V, size: f32) {
    if size > 0. {
        batch.push(model(center, Z, Y, V(size, size, size), 0., 1.));
    }
}

// The two tunnels and their descending shelves follow chamber.py. The
// collector's path on the floor curves around the ants working at each bed.
fn gallery(sign: f32) -> [V; 6] {
    let (mouth, height) = if sign < 0. {
        (-3.85, 1.61)
    } else {
        (3.68, 1.36)
    };
    [
        V(mouth, height, -3.52),
        V(mouth, height, -2.21),
        V(4.36 * sign, height, -2.21),
        V(5.46 * sign, 0., -2.21),
        V(5.13 * sign, 0., -1.41),
        V(4.12 * sign, 0., -1.13),
    ]
}

fn floor(sign: f32) -> [V; 6] {
    [
        V(3.54 * sign, 0., 0.77),
        V(3.48 * sign, 0., 1.16),
        V(2.98 * sign, 0., 1.38),
        V(1.28 * sign, 0., 1.36),
        V(0.77 * sign, 0., 1.13),
        V(0.65 * sign, 0., 0.81),
    ]
}

// Smooth each corner over a stance. The tangent is the derivative of
// the rounded path, so the feet, head and cargo all follow the same bend.
fn path(points: &[V; 6], progress: f32) -> (V, V, f32) {
    let edges: [V; 5] = std::array::from_fn(|i| points[i + 1] - points[i]);
    let lengths = edges.map(|v| v.dot(v).sqrt());
    let total = lengths.iter().sum::<f32>();
    let mut distance = progress * total;
    let mut heading = edges[0] * (1. / lengths[0]);
    let mut pos = points[0] + heading * distance;
    // Integrate a linear change of heading on either side of the corner.
    let radius = 0.24;
    for i in 1..edges.len() {
        distance -= lengths[i - 1];
        if distance < -radius {
            break;
        }
        let delta = edges[i] * (1. / lengths[i]) - heading;
        let turn = ((distance + radius) / (2. * radius)).min(1.);
        let along = if distance < radius {
            radius * turn * turn
        } else {
            distance
        };
        pos = pos + delta * along;
        heading = heading + delta * turn;
    }
    (pos, heading.unit(), total)
}

fn swivel(heading: V, angle: f32) -> V {
    let (s, c) = angle.sin_cos();
    heading * c + Y.cross(heading) * s
}

// Run one worker per narrow corridor. Pause at each end, exchange a scrap
// at the jaw, then turn in place. Whole walk cycles meet at the planted pose.
fn shuttle(points: [V; 6], now: f32, period: f32, size: f32, scrap: f32) -> (Matrix, f32) {
    let half = period * 0.5;
    let clock = now.rem_euclid(period);
    let returning = clock >= half;
    let leg = clock % half;
    let run = half - 1.8;
    let progress = (leg / run).min(1.);
    let pause = leg - run;
    let turn = ease((pause - 0.52) / 1.28);
    let release = ease((pause - 0.09) / 0.39);
    let grip = if scrap == 0. {
        0.
    } else if returning {
        release
    } else {
        1. - release
    };
    let (pos, tangent, length) = path(&points, if returning { 1. - progress } else { progress });
    let tangent = tangent * if returning { -1. } else { 1. };
    let forward = swivel(tangent, turn * PI * points[0].0.signum());
    let up = forward.cross(Y).cross(forward).unit();
    let stride = if grip == 1. { 0.165 } else { 0.22 };
    let cycles = (length / (size * stride)).round() * progress + 2. * turn;
    let phase = if grip > 0. && grip < 1. {
        64. + grip
    } else {
        24. * (cycles.fract() + grip)
    };
    let mut m = model(pos, forward, up, V(size, size, size), phase, 1.);
    if phase >= 64. {
        m[2][3] = 1.; // cos(0) for the braced head
    }
    (m, scrap * grip)
}

fn tend(pos: V, facing: V, size: f32, time: f32) -> Matrix {
    // Reuse the braced harvesting pose to work the mandibles, dip the
    // head and probe with both antennae while keeping the feet planted.
    let dip = 0.5 + 0.5 * (3.7 * time + (time * 1.1).sin()).sin();
    let probe = 0.17 + 0.12 * (time * 2.3).sin();
    let forward = swivel(facing, 0.07 * (time * 1.6).sin());
    let mut m = model(pos, forward, Y, V(size, size, size), 64. + probe, 1.);
    m[1][3] = -0.025 - 0.075 * (time * 7.).sin().abs();
    m[2][3] = 0.04 + 0.16 * dip;
    m
}

pub(super) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    data: &[u32],
    side: u32,
    now: f32,
    view: Matrix,
) {
    let offset = 3 + side as usize * NEST;
    let nest = &data[offset..offset + NEST];
    let queue = data[REPORTS + side as usize * REPORT + 2].min(20);
    let brood = nest[9].min(10);
    // The fungal comb persists through a shortage. Reserves are in
    // worker-seconds (300 per food unit), with room for sixty units.
    let food = (nest[4] as f32 / 18_000.).min(1.);
    let garden = (0.5 + 0.5 * food).cbrt();
    // A thin bed of trimmings remains once the first delivery is processed.
    let cache = if nest[5] > 0 || queue > 0 {
        0.65 + 0.35 * (queue as f32 / 20.).sqrt()
    } else {
        0.
    };
    let nursery = if brood > 0 {
        0.45 + 0.55 * (brood as f32 / 10.).sqrt()
    } else {
        0.
    };
    bed(&mut batches[CHAMBER], V::default(), 1.);
    bed(&mut batches[GARDEN], FUNGUS, garden);
    bed(&mut batches[CACHE], LEAVES, cache);
    bed(&mut batches[BROOD], NURSERY, nursery);

    // The worker count excludes soldiers. Remove *all* haulers and scouts,
    // including trips to the private shrub omitted from the visible trails.
    let indoors = nest[1].saturating_sub(nest[2]).saturating_sub(nest[3]);
    let mut assigned = 0;
    let mut show = |id: u32, mut ant: Matrix, scrap: f32| {
        if assigned >= indoors {
            return;
        }
        assigned += 1;
        let pos = V::from(&ant[3]);
        let delta = pos - V::from(&view[0]);
        let depth = delta.dot(V::from(&view[3]));
        if depth <= 0.
            || delta.dot(V::from(&view[1])).abs() > 0.92 + depth * view[1][3] / view[0][3]
        {
            return;
        }
        ant[0][3] = (0.86 + 0.28 * noise(id + 37 * side)) * (0.24 + 0.76 * ease(pos.2 + 3.42));
        // Reserve the eight detailed meshes for foreground subjects in the
        // wide shot. A closer camera can also resolve the rear galleries.
        let detail = (depth < 7. || pos.2 > 0.) && batches[WORKER].len() < 8;
        batches[if detail { WORKER } else { LOW }].push(ant);
        if scrap > 0.001 {
            // Negative cargo tint scales the scrap before skinning, around
            // the animated grip rather than the center of the worker.
            let mut leaf = ant;
            leaf[0][3] = -scrap;
            (leaf[1][3], leaf[2][3]) = (0.11 * (now * 2.5).sin()).sin_cos();
            batches[CARGO + id as usize % 4].push(leaf);
        }
        let up = V::from(&ant[1]).unit();
        batches[SPRITES].push(model(
            pos + up * 0.014,
            V::from(&ant[2]),
            up,
            V(0.35, 1., 0.56),
            0.,
            1.,
        ));
    };
    let clock = now + side as f32 * 3.7;
    if cache > 0. {
        let (ant, scrap) = shuttle(floor(-1.), clock + 10.1, 17., 0.84, 0.39);
        show(1, ant, scrap);
    }
    if nursery > 0. {
        let (ant, _) = shuttle(floor(1.), clock + 4.6, 13.2, 0.8, 0.);
        show(2, ant, 0.);
    }
    let incoming = if nest[2] > 0 { 0.57 } else { 0. };
    let (ant, scrap) = shuttle(gallery(-1.), clock - 3.35, 22.8, 0.87, incoming);
    show(3, ant, scrap);
    let (ant, _) = shuttle(gallery(1.), clock + 11.8, 21., 0.82, 0.);
    show(4, ant, 0.);

    // Separate the feeding stations from the paths above. Station IDs stay
    // fixed even if a bed empties, so the other workers keep their rhythm.
    for (id, x, z, dx, dz, size, active) in [
        (5, -1.58, 0.53, 0.58, -0.82, 0.82, true),
        (6, 1.49, 0.56, -0.86, -0.62, 0.77, true),
        (7, -2.62, 0.42, -0.86, -0.57, 0.78, cache > 0.),
        (8, 2.59, 0.43, 0.85, -0.60, 0.81, nursery > 0.),
        (9, -4.44, 0.25, 0.88, -0.47, 0.86, cache > 0.),
        (10, 4.31, 0.49, -0.71, -0.72, 0.83, nursery > 0.),
        (11, -2.17, -0.64, 0.41, 0.91, 0.76, true),
        (12, 2.14, -0.78, -0.49, 0.86, 0.72, true),
    ] {
        if active {
            let time = clock * (0.8 + 0.4 * noise(id)) + id as f32 * 1.9;
            show(id, tend(V(x, 0., z), V(dx, 0., dz), size, time), 0.);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn capture(data: &[u32], side: u32, now: f32) -> [Vec<Matrix>; MESHES] {
        let mut batches = std::array::from_fn(|_| Vec::new());
        draw(
            &mut batches,
            data,
            side,
            now,
            Camera::chamber(0, 1.6).frame(now),
        );
        batches
    }

    #[test]
    fn beds_and_attendants_come_from_the_selected_colony() {
        let mut data = [0; HEADER];
        let east = 3 + NEST;
        data[east..east + 5].copy_from_slice(&[32, 25, 21, 2, 18_000]);
        data[east + 5] = 41;
        data[east + 9] = 10;
        let west = capture(&data, 0, 20.);
        assert_eq!(west[CHAMBER].len(), 1);
        assert_eq!(west[GARDEN].len(), 1);
        for group in [WORKER, LOW, SPRITES, CACHE, BROOD] {
            assert!(west[group].is_empty());
        }
        let active = capture(&data, 1, 20.);
        assert!(active[GARDEN][0][1][1] > west[GARDEN][0][1][1]);
        assert_eq!(active[CACHE][0][1][1], 0.65);
        assert_eq!(active[BROOD][0][1][1], 1.);
        assert_eq!(active[WORKER].len() + active[LOW].len(), 2);
        assert_eq!(active[SPRITES].len(), 2);
        data[REPORTS + REPORT + 2] = 20;
        assert_eq!(capture(&data, 1, 20.)[CACHE][0][1][1], 1.);
    }

    #[test]
    fn crew_and_loads_replay_without_frame_history() {
        let mut data = [0; HEADER];
        data[4] = 90;
        data[5] = 54;
        data[8] = 755;
        data[12] = 4;
        let scene = capture(&data, 0, 1100.);
        assert_eq!(scene, capture(&data, 0, 1100.));
        let workers = |b: &[Vec<Matrix>; MESHES]| b[WORKER].len() + b[LOW].len();
        assert_eq!(workers(&scene), 12);
        let mut loads = 0;
        for leaf in scene[CARGO..BLADE].iter().flatten() {
            assert!((-0.6..0.).contains(&leaf[0][3]));
            assert!(
                scene[WORKER..=LOW]
                    .iter()
                    .flatten()
                    .any(|w| w[3] == leaf[3])
            );
            loads += 1;
        }
        assert_eq!(loads, 2);
        for frame in 0..480 {
            let scene = capture(&data, 0, frame as f32 * 0.05);
            assert!(scene[WORKER].len() <= 8);
            assert_eq!(workers(&scene), scene[SPRITES].len());
            for (i, a) in scene[SPRITES].iter().enumerate() {
                for b in &scene[SPRITES][..i] {
                    let gap = V::from(&a[3]) - V::from(&b[3]);
                    assert!(gap.dot(gap) > 0.68 * 0.68, "overlap at {frame}");
                }
            }
        }
    }

    #[test]
    fn routes_turn_continuously_and_stay_on_the_shelves() {
        for sign in [-1., 1.] {
            for points in [gallery(sign), floor(sign)] {
                let mut previous = shuttle(points, 0., 22., 0.84, 0.47).0;
                for i in 1..=1320 {
                    let (ant, _) = shuttle(points, i as f32 / 60., 22., 0.84, 0.47);
                    let pos = V::from(&ant[3]);
                    let step = pos - V::from(&previous[3]);
                    assert!(step.dot(step) < 0.02 * 0.02);
                    assert!(V::from(&ant[2]).dot(V::from(&previous[2])) > 0.7);
                    let height = if pos.2 < -2.05 {
                        points[0].1 * ((5.46 - pos.0.abs()) / 1.1).clamp(0., 1.)
                    } else {
                        0.
                    };
                    assert!((pos.1 - height).abs() < 0.1, "{pos:?}");
                    previous = ant;
                }
            }
        }
    }
}
