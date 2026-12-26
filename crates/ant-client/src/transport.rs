//! Follow a real load through the left gallery, including the queue at the
//! foot of the ramp. All poses are reconstructed from the current packet.
use super::*;

const FORK: V = V(-5.29, 0., -1.32);
const LOWER: f32 = 1.38;
// Keep the same order around the elbow and through the bore. A loaded
// ant walks the outer radius. The empty lane folds inside it on the way up.
const DOWN: [V; 6] = [
    V(-3.64, 1.61, -3.53),
    V(-3.64, 1.61, -1.99),
    V(-4.36, 1.61, -2.02),
    V(-5.46, 0., -1.96),
    V(-5.45, 0., -1.49),
    FORK,
];
const UP: [V; 6] = [
    V(-6.00, 0.425, -1.94),
    V(-5.46, 0., -2.59),
    V(-4.36, 1.61, -2.56),
    V(-4.16, 1.61, -2.61),
    V(-4.19, 1.61, -3.17),
    V(-4.18, 1.61, -3.88),
];

// Arrival order breaks ties by worker ID. Express spacing in seconds of
// walking time so that when a berth opens the line advances continuously.
pub(in crate::scene) fn ahead(rows: &[[u32; 7]], i: usize, now: f32) -> f32 {
    let clock = if rows[i][4] == STORE_DROP {
        rows[i][5] as f32
    } else {
        now
    };
    let mut blocked = f32::NEG_INFINITY;
    for row in &rows[..i] {
        let elapsed = clock - row[5] as f32;
        let remaining = match row[4] {
            DESCEND => 3. - elapsed,
            WAIT => 0.,
            STORE_DROP => -elapsed,
            _ => continue,
        };
        // Slightly different headways without reordering the queue. Two
        // spaces must fit within a two-second paired unload.
        let gap = 0.93 + 0.06 * noise(row[0]);
        blocked = remaining.max(blocked) + gap;
    }
    blocked.max(0.)
}

// Average the change in height across a stance just as in the delivery
// close-up. The return lane hugs the rear of the same sloping shelf.
fn gallery_pose(w: &mut Walker, t: f32) {
    let mut lane = if w.loaded { DOWN } else { UP };
    if w.loaded {
        let offset = (noise(w.id.wrapping_add(w.depart)) - 0.5) * 0.115;
        lane[0].0 += offset;
        lane[1].0 += offset * 0.72;
        lane[2].2 += offset;
    }
    let (p, _, length) = path(&lane, t);
    let span = 0.42 * w.size / length;
    let rear = path(&lane, t - span).0;
    let front = path(&lane, t + span).0;
    let d = front - rear;
    let rise = d.1 / (2. * span * length);
    w.forward = V(d.0, 0., d.2).unit() * (1. - rise * rise).sqrt() + Y * rise;
    // Four feet stay closer to the thorax than either end of the stance.
    let raised = (rear.1 + front.1 - 2. * p.1).max(0.);
    w.pos = p + Y * (0.33 * raised);
    if w.loaded && t > 0.90 {
        // Settle the rear feet off the slope before turning into a bay.
        let settle = ease((t - 0.90) * 10.);
        w.forward = w.forward.lerp((FORK - DOWN[4]).unit(), settle).unit();
        w.pos = w.pos.lerp(p, settle);
    }
    let stride = if w.loaded { 0.165 } else { 0.22 };
    let start = if w.loaded { w.phase / 24. - 1. } else { 0. };
    let cycles = (length / (stride * w.size) + start).round();
    w.phase = 24. * ((start * (1. - t) + cycles * t).rem_euclid(1.) + f32::from(w.loaded));
}

fn station(slot: u32) -> (V, V) {
    let target = V::from(&stored_leaf(slot)[3]);
    let pos = if slot < ant_protocol::STORE_INITIAL {
        V(-4.39, 0., target.2 - 0.18)
    } else {
        V(target.0 - 0.15, 0.03, -1.19)
    };
    let to = target - pos;
    (pos, V(to.0, 0., to.2).unit())
}

fn turn(from: V, to: V, t: f32) -> V {
    swivel(from, t * from.cross(to).1.atan2(from.dot(to)))
}

fn branch(w: &mut Walker, slot: u32, elapsed: f32) {
    let (stop, face) = station(slot);
    let high = slot >= ant_protocol::STORE_INITIAL;
    // Bend toward the selected stack before turning to face the slot.
    let t = (elapsed / LOWER).min(1.);
    let move_by = if high {
        t * (1. + t * (1. - t))
    } else {
        t * (2. - t)
    };
    let arc = if high {
        V(0., 0., -0.04)
    } else {
        V(-0.13, 0., 0.14)
    };
    let delta = stop - FORK;
    let start = (FORK - DOWN[4]).unit();
    w.pos = FORK.lerp(stop, move_by) + arc * (PI * move_by).sin();
    let tangent = (V(delta.0, 0., delta.2) + arc * (PI * (PI * move_by).cos())).unit();
    let heading = start.lerp(tangent, ease(t * 3.)).unit();
    w.forward = turn(heading, face, ease((t - 0.52) / 0.48));
    let cycles = (delta.dot(delta).sqrt() / (0.165 * w.size)).round();
    w.phase = 24. + 24. * (cycles * move_by).fract();
}

// Empty workers leaving the upper alcove climb the right side of its
// arch. The lower route skirts the fork and rejoins the rear ramp.
fn returning(w: &mut Walker, slot: u32, elapsed: f32) -> V {
    let high = slot >= ant_protocol::STORE_INITIAL;
    if !high && elapsed >= 2. {
        gallery_pose(w, (elapsed - 2.) / 3.);
        return Y;
    }
    let (stop, face) = station(slot);
    let (steps, duration) = if high {
        (
            [
                stop,
                stop + V(0.32, 0., -0.44),
                V(-2.50, 0., -1.64),
                V(-2.53, 1.24, -1.64),
                V(-3.01, 1.61, -2.04),
                V(-3.12, 1.61, -3.46),
            ],
            5.,
        )
    } else {
        (
            [
                stop,
                V(-4.39, 0., 0.30),
                V(-4.84, 0., 0.51),
                V(-5.41, 0., 0.24),
                V(-5.81, 0.18, -0.67),
                UP[0],
            ],
            2.,
        )
    };
    let t = ((elapsed - 0.20) / (duration - 0.20)).max(0.);
    // Clear the lip before the next carrier reaches her slot. Keep the
    // same total return time, spending longer on the vertical climb.
    let t = if high {
        t * (1. + 2. * (1. - t).powi(5))
    } else {
        t
    };
    let (pos, tangent, length) = path(&steps, t);
    w.pos = pos;
    w.forward = if elapsed < 0.42 {
        turn(face, tangent, ease(elapsed / 0.42)).unit()
    } else {
        tangent
    };
    w.phase = 24. * ((length / (0.22 * w.size)).round() * t).fract();
    if high {
        // On the vertical part of the arch, local up points out of the wall.
        let cling = ease((pos.0 + 2.87) / 0.32) * (1. - ease((pos.1 - 1.18) / 0.35));
        Y.lerp(Z, cling)
    } else {
        // Round the turn onto the back lane before climbing. Match the
        // gallery's stance-averaged slope at the join.
        if elapsed > 1.62 {
            let mut start = *w;
            gallery_pose(&mut start, 0.);
            w.forward = tangent
                .lerp(start.forward, ease((elapsed - 1.62) / 0.38))
                .unit();
        }
        Y
    }
}

pub(in crate::scene) fn pose(
    mut source: Walker,
    phase: u32,
    seconds: f32,
    ahead: f32,
    slot: u32,
) -> Walker {
    source.loaded = phase != RETURN;
    let mut guide = Y;
    match phase {
        RETURN => guide = returning(&mut source, slot, seconds),
        STORE_DROP => {
            // When both bays open together the second carrier is still
            // one place back. Pick up the pace *before* reaching the fork
            // so she needn't sprint the length of the upper shelf.
            const STEP: f32 = 0.84;
            let lag = ahead.min(1.);
            let clearance = STEP * lag;
            if seconds < clearance {
                gallery_pose(&mut source, 1. - (lag - seconds / STEP) / 3.);
            } else {
                branch(
                    &mut source,
                    slot,
                    LOWER * (seconds - clearance) / (LOWER - clearance),
                );
            }
        }
        _ => {
            let distance = if phase == DESCEND { 3. - seconds } else { 0. };
            gallery_pose(&mut source, 1. - distance.max(ahead) / 3.);
            if phase == WAIT && ahead < 0.18 {
                // The leader tests the opening while a berth is busy. Keep
                // the loaded stance and return to neutral at each possible
                // handoff, including one reached by seeking directly.
                let probe = (PI * seconds.fract()).sin().powi(2) * ease(1. - ahead / 0.18);
                let yaw = 0.13 * probe * (seconds * 2.4 + noise(source.id) * 2. * PI).sin();
                source.forward = swivel(source.forward, yaw).unit();
            }
        }
    }
    source.up = source.forward.cross(guide).cross(source.forward).unit();
    source
}

pub(in crate::scene) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    w: Walker,
    phase: u32,
    seconds: f32,
    now: f32,
    grip: &Matrix,
    slot: u32,
) {
    let size = V(w.size, w.size, w.size);
    let ant = if w.loaded {
        let lower = if phase == STORE_DROP {
            ((seconds - LOWER) / (2. - LOWER)).max(0.)
        } else {
            0.
        };
        let clock = if lower > 0. {
            ARRIVE + (RELEASE - ARRIVE) * lower
        } else {
            0.
        };
        let (ant, mut leaf) = unload(w, clock, now, grip, 0.);
        // Roll the blade outward as the carrier descends. This leaves
        // room for the next load overhead, keeping the jaw fixed.
        if w.forward.1 < 0. {
            let (s, c) = (0.66 * ease(-w.forward.1 * 1.3)).sin_cos();
            let mut pivot = V::from(&leaf[3]);
            for (axis, socket) in leaf[..3].iter_mut().zip(grip[3]) {
                let v = V::from(axis);
                let tilted = V(v.0 * c - v.1 * s, v.0 * s + v.1 * c, v.2);
                pivot = pivot + (v - tilted) * socket;
                *axis = tilted.col(axis[3]);
            }
            leaf[3] = pivot.col(leaf[3][3]);
        }
        if lower > 0. {
            // Fold the loose end into the pocket. The corner remains in
            // the grip until the simulation deposits this exact slot.
            let bite = V::from(&leaf[3]);
            let reach = V::from(&stored_leaf(slot)[3]) - bite;
            let target = reach.unit();
            let weight = ease(lower);
            let top = V::from(&leaf[1]).unit().lerp(target, weight).unit();
            let edge = V::from(&leaf[2]).unit().lerp(w.forward.cross(Y), weight);
            let right = top.cross(edge).unit();
            let length = (1.65 * reach.dot(reach).sqrt()).clamp(0.54, 1.13);
            let scale = w.size + (length - w.size) * weight;
            leaf[0] = (right * scale).col(w.tone);
            leaf[1] = (top * scale).col(1.);
            leaf[2] = (right.cross(top) * scale).col(0.);
        }
        batches[CARGO + w.section].push(leaf);
        ant
    } else if seconds < 0.21 {
        let mut m = model(
            w.pos,
            w.forward,
            w.up,
            size,
            65. - ease(seconds / 0.21),
            w.tone,
        );
        m[1][3] = -0.26 * (PI * seconds / 0.21).sin();
        m[2][3] = -0.22 * (1. - ease(seconds / 0.21));
        m
    } else {
        model(w.pos, w.forward, w.up, size, w.phase, w.tone)
    };
    batches[WORKER].push(ant);
    batches[SPRITES].push(model(
        w.pos + w.up * 0.014,
        w.forward,
        w.up,
        V(0.35, 1., 0.56) * w.size,
        0.,
        1.,
    ));
}

#[cfg(test)]
mod tests {
    use super::*;

    fn transit(t: f32, slot: u32) -> Walker {
        let (phase, term) = if t < 3. {
            (DESCEND, 0.)
        } else if t < 5. {
            (STORE_DROP, 3.)
        } else {
            (RETURN, 5.)
        };
        let source = walker(&[0.; LANES], &[0, 2, 1, 0, 25, 71], 71.);
        pose(source, phase, t - term, 0., slot)
    }

    #[test]
    fn descending_and_returning_bodies_can_pass_even_at_the_arch() {
        // Compare the head, thorax and gaster at every relative timing.
        // The two lanes used to cross before the bend into the bore.
        let body =
            |w: Walker| [-0.31, 0., 0.32].map(|z| w.pos + (w.up * 0.15 + w.forward * z) * w.size);
        let empty: Vec<_> = (0..=120)
            .map(|i| body(transit(6. + i as f32 / 30., 0)))
            .collect();
        for i in 0..=90 {
            let loaded = body(transit(i as f32 / 30., 0));
            for &p in &loaded {
                for &q in empty.iter().flatten() {
                    let d = p - q;
                    assert!(d.dot(d) > 0.25f32.powi(2), "{p:?} {q:?}");
                }
            }
        }
    }

    #[test]
    fn waiting_carrier_keeps_her_load_and_stance_until_released() {
        let source = walker(&[0.; LANES], &[0, 5, 1, 0, 29, 75], 75.);
        let start = pose(source, WAIT, 0., 0., u32::MAX);
        let mut probed = false;
        for frame in 0..120 {
            let w = pose(source, WAIT, frame as f32 / 60., 0., u32::MAX);
            let delta = w.pos - FORK;
            assert!(w.loaded && w.id == 5 && w.phase == start.phase);
            assert!(delta.dot(delta) < 1e-8);
            probed |= w.forward.dot(start.forward) < 0.998;
        }
        assert!(probed);
        let end = pose(source, WAIT, 2., 0., u32::MAX);
        let released = pose(source, STORE_DROP, 0., 0., 1);
        assert!(end.forward.dot(released.forward) > 0.99999);
    }

    #[test]
    fn the_queue_advances_continuously_when_both_berths_open() {
        let source = walker(&[0.; LANES], &[0, 2, 1, 0, 25, 71], 71.);
        for slots in [[0, 23], [23, 0]] {
            let mut rows = [
                [2, 1, 25, 71, WAIT, 74, u32::MAX],
                [3, 1, 26, 72, WAIT, 75, u32::MAX],
                [4, 1, 27, 73, WAIT, 76, u32::MAX],
            ];
            let mut last: [V; 3] =
                std::array::from_fn(|i| pose(source, WAIT, 0., ahead(&rows, i, 77.), u32::MAX).pos);
            for (row, slot) in rows.iter_mut().zip(slots) {
                row[4..].copy_from_slice(&[STORE_DROP, 77, slot]);
            }
            for frame in 0..120 {
                let t = frame as f32 / 60.;
                for (i, row) in rows.iter().enumerate() {
                    let lag = ahead(&rows, i, 77. + t);
                    let w = pose(source, row[4], t, lag, row[6]);
                    let step = w.pos - last[i];
                    assert!(step.dot(step) < 0.09f32.powi(2));
                    for pos in &last[..i] {
                        let d = w.pos - *pos;
                        assert!(d.dot(d) > 0.42f32.powi(2), "crowded {i} at {t}");
                    }
                    last[i] = w.pos;
                }
            }
            let d = last[2] - FORK;
            assert!(d.dot(d) < 1e-8, "{d:?}");
        }
    }

    #[test]
    fn a_placed_leaf_stays_in_the_jaws_until_the_deposit() {
        let grip = model(V(0., 0.137, 0.471), Z, Y, V(1., 1., 1.), 0., 1.);
        for slot in 0..ant_protocol::STORE_LIMIT {
            let mut last = transit(0., slot);
            for j in 1..=600 {
                let t = j as f32 / 60.;
                let w = transit(t, slot);
                let d = w.pos - last.pos;
                assert!(d.dot(d) < 0.06f32.powi(2), "step {slot} {t}: {d:?}");
                assert!(
                    w.forward.dot(last.forward) > 0.94,
                    "turn {slot} {t}: {:?}->{:?}",
                    last.forward,
                    w.forward
                );
                assert!(w.up.dot(w.forward).abs() < 0.001);
                assert_eq!(w.loaded, t < 5.);
                if (3.0..5.3).contains(&t) || (slot == 0 && t < 3.) {
                    let mut batches = std::array::from_fn(|_| Vec::new());
                    let (stage, age) = if t < 3. {
                        (DESCEND, t)
                    } else if w.loaded {
                        (STORE_DROP, t - 3.)
                    } else {
                        (RETURN, t - 5.)
                    };
                    draw(&mut batches, w, stage, age, 71. + t, &grip, slot);
                    assert_eq!(batches[WORKER].len(), 1);
                    assert_eq!(batches[CARGO + w.section].len(), usize::from(w.loaded));
                    if w.loaded {
                        let leaf = batches[CARGO + w.section][0];
                        if leaf[3][3] < 0. {
                            let m = batches[WORKER][0];
                            let (s, c) = m[2][3].sin_cos();
                            let d = V::from(&grip[3]) - V(0., 0.202, 0.149);
                            let bite = w.pos
                                + w.up * ((0.202 + c * d.1 - s * d.2) * w.size)
                                + w.forward * ((0.149 + s * d.1 + c * d.2) * w.size);
                            let err = V::from(&leaf[3]) - bite;
                            assert!(err.dot(err) < 1e-8, "lost grip at {t} slot {slot}: {err:?}");
                            assert_eq!(leaf[2][3], 0.);
                        } else {
                            // A rolling blade must pivot about the same
                            // mandibles that support it on the level.
                            let at_grip = |m: Matrix| {
                                V::from(&m[3])
                                    + V::from(&m[1]) * grip[3][1]
                                    + V::from(&m[2]) * grip[3][2]
                            };
                            let err = at_grip(batches[WORKER][0]) - at_grip(leaf);
                            assert!(err.dot(err) < 1e-8, "lost grip at {t}: {err:?}");
                        }
                    }
                }
                last = w;
            }
        }
    }
}
