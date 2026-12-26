//! Follow the simulation's return reservations on the measured bark.
//! Gait, fine steering and foot placement are sampled without frame history.
use super::*;

// web/build.py packs the two paths, both arc-length tables, then the
// crossing and mound heightfields and the grove tile from web/footing.py.
const ARC: usize = 2 * SAMPLES * 6;
const FIELD: usize = ARC + 2 * SAMPLES;
const WIDTH: usize = 37;
const MOUND: usize = FIELD + 209 * WIDTH;
const BANK: usize = 65;
const GROVE: usize = MOUND + BANK * BANK;
pub(super) const WORDS: usize = GROVE + wilds::GROUND_WORDS;

pub(super) fn height(lanes: &[f32], x: f32, z: f32) -> f32 {
    if z < -13. {
        let u = (x * 16. + 32.).clamp(0., 64.);
        let v = (z * 16. + 272.).clamp(0., 64.);
        let i = (u as usize).min(BANK - 2);
        let j = (v as usize).min(BANK - 2);
        let k = MOUND + j * BANK + i;
        let row = |k: usize| lanes[k] + (lanes[k + 1] - lanes[k]) * (u - i as f32);
        return row(k) + (row(k + BANK) - row(k)) * (v - j as f32);
    }
    let u = (x * 10. + 18.).clamp(0., 36.);
    let v = (z * 8. + 104.).clamp(0., 208.);
    let i = (u as usize).min(WIDTH - 2);
    let j = (v as usize).min(207);
    let row = |r| {
        let k: usize = FIELD + r * WIDTH + i;
        lanes[k] + (lanes[k + 1] - lanes[k]) * (u - i as f32)
    };
    let a = row(j);
    a + (row(j + 1) - a) * (v - j as f32)
}

// Average the slope under the span of a stance, so a crease in the bark
// rolls the feet over it without jolting the worker's head and cargo.
pub(super) fn surface(lanes: &[f32], x: f32, z: f32, scale: f32) -> (V, V) {
    let left = height(lanes, x - 0.36 * scale, z);
    let right = height(lanes, x + 0.36 * scale, z);
    let back = height(lanes, x, z - 0.42 * scale);
    let front = height(lanes, x, z + 0.42 * scale);
    let up = V((left - right) / 0.72, scale, (back - front) / 0.84).unit();
    let y = ((left + right + back + front) * 0.25).max(height(lanes, x, z) - 0.072 * scale);
    (V(x, y, z), up)
}

pub(super) fn ease(t: f32) -> f32 {
    let t = t.clamp(0., 1.);
    t * t * (3. - 2. * t)
}

// Anchor phase at the cut. The distance still to walk includes the bark
// arc and the diagonal leg of the Guava / Vine fork.
pub(super) fn remaining(lanes: &[f32], lane: usize, z: f32, left: f32, branch: f32) -> f32 {
    let u = ((z + 11.5) * 8.).clamp(0., 184.);
    let i = (u as usize).min(SAMPLES - 2);
    let arc = &lanes[ARC + lane * SAMPLES..][..SAMPLES];
    let along = arc[i] + (arc[i + 1] - arc[i]) * (u - i as f32);
    let bark = (arc[SAMPLES - 1] - along - (184. - u) / 8.).max(0.);
    let diagonal = (left - 0.95 - (12. - z).max(0.)).max(0.);
    bark + diagonal * ((1. + branch * branch).sqrt() - 1.)
}

// Stagger consecutive haulers on a packed trail. Keep the same ordering
// through an overtake, including when two workers exchange places.
fn rank(w: &Walker) -> (bool, bool, u32, u32, u32) {
    // Keep the same lateral order after leaving the fork, even if two
    // returning carriers stay level right up to the entrance.
    let outside = w.until_cut < 0. && w.outer_return == Some(true);
    (!outside, w.scout, w.depart % 2, w.depart, w.id)
}

// The earth widens where the trail leaves the twig. Compare longitudinal
// gaps before moving a single worker. The same two ants use the same sides
// throughout an overtake, including the tick they enter the tunnel together.
fn shoulder(w: &Walker, traffic: &[Walker], lanes: &[f32]) -> (f32, f32) {
    let sign = w.until_cut.signum();
    let z = w.pos.2;
    let mut inner = 0.0_f32;
    let mut outer = 0.0_f32;
    let mut facing = 0.0_f32;
    for b in traffic {
        let gap = (b.pos.2 - z).abs();
        if b.id == w.id || gap >= 1.9 {
            continue;
        }
        let same = sign == b.until_cut.signum();
        let paired = same
            && if sign > 0. {
                w.depart == b.depart
            } else {
                w.arrive == b.arrive
            };
        // A neighbour that just came out of the arch (or disappears
        // into it) must never kick the walker sideways in a single tick.
        let visible = if paired {
            1.
        } else {
            ease((b.pos.2 + 15.4) / 0.96)
        };
        if !same {
            let give = if b.loaded { 0.18 } else { 0.085 };
            facing = facing.max(give * visible * ease((1.9 - gap) / 1.65));
        } else {
            let pressure = visible * ease((1.58 - gap) / 0.89);
            if rank(w) < rank(b) {
                outer = outer.max(pressure);
            } else {
                inner = inner.max(pressure);
            }
        }
    }
    let d = z + 15.4;
    let choice = (noise(w.id.wrapping_add(w.depart)) - 0.5) * 0.26;
    let bend = choice + 0.052 * (1.47 * d + w.id as f32).sin();
    let room = inner.max(outer);
    // If a scout catches two carriers, a more distant neighbour on
    // the other side should not squeeze them together. The stronger
    // demand gets priority, staying within one span even at full pressure.
    let bias = (outer - inner) * (1. + outer.min(inner));
    let offset = |d: f32| {
        // Unopposed carriers prefer a low route. Spare workers climb
        // farther up the lip. When two arrive abreast the outside one
        // takes the shoulder and the inside one stays in the groove.
        let shoulder = ease(d / 2.42);
        let span = 0.316 + 0.069 * shoulder;
        let middle = 0.566 + 0.115 * shoulder;
        let free = 0.405 + 0.229 * shoulder + bend + facing;
        let x = free * (1. - room) + middle * room + span * bias;
        // Prefer the easier of two adjacent footholds. Preserve room
        // on both sides of a worker when she is actually passing.
        let rise = height(lanes, x * sign, d - 15.4) - height(lanes, (x - 0.18) * sign, d - 15.4);
        sign * (x - (1. - room) * rise.clamp(-0.04, 0.08))
    };
    let chosen = offset(d);
    let dx = (offset(d + 0.28) - offset(d - 0.28)) / 0.56;
    (chosen, dx)
}

// Ease the two homeward grooves into the original approach at both ends.
// Follow the surveyed curve rather than world X. The twig bends more
// than a body width and the shoulder narrows substantially near z = 5.
fn fork(z: f32) -> f32 {
    ease((10.4 - z.abs()) / 4.4)
}

fn groove(lanes: &[f32], z: f32, lane: usize, outer: bool) -> f32 {
    let center = path(lanes, lane, z).0;
    // Leave a half stance on the low side. Move both lines inboard
    // together where the home path is already close to the edge.
    let shoulder = (path(lanes, 0, z).0 - 0.47).clamp(-1.14, -0.64);
    let line = if lane == 1 {
        (shoulder + 1.815).min(1.03)
    } else if outer {
        shoulder
    } else {
        (shoulder + 0.93).min(0.23)
    };
    center + fork(z) * (line - center)
}

// Compare original positions before moving anybody. The snapshot caps
// this live set at 256. No persistent steering state or frame history.
pub(super) fn weave(walkers: &mut [Walker], lanes: &[f32]) {
    let mut shifts = [(0., 0.); MAX_TRIPS];
    let mut rim = [(0., 0.); MAX_TRIPS];
    for (i, w) in walkers.iter().enumerate() {
        if w.pos.2 < -10.6 {
            rim[i] = shoulder(w, walkers, lanes);
        }
        let reach = ease((13.4 - w.pos.2.abs()) / 1.5)
            * ease(w.until_cut.abs() - if w.scout { 0.9 } else { 1.8 });
        if reach == 0. {
            continue;
        }
        let mut yaw = 0.0_f32;
        let mut inside = 0.0_f32;
        let mut outside = 0.0_f32;
        let mut same_groove = [0.0_f32; 2];
        for other in walkers.iter() {
            let dz = other.pos.2 - w.pos.2;
            let gap = dz.abs();
            if gap >= 2. || w.id == other.id {
                continue;
            }
            // Fade out encounters as the three trails fork on the bank.
            let across = ease((2. - (other.pos.0 - w.pos.0).abs()) / 0.6);
            if (w.until_cut > 0.) != (other.until_cut > 0.) {
                // Empty workers make a little more room for a laden return.
                let yield_to = across * if other.loaded { 0.069 } else { 0.024 };
                outside = outside.max(yield_to * ease(1. - gap * 0.5));
                yaw += 0.28 * yield_to * dz * (2. - gap);
            } else {
                let dodge = across * 0.34 * ease((1.48 - gap) / 0.91);
                if w.outer_return.is_some()
                    && (w.until_cut > 0. || w.outer_return == other.outer_return)
                {
                    let k = usize::from(rank(w) < rank(other));
                    same_groove[k] = same_groove[k].max(ease((1.54 - gap) / 0.86));
                }
                // A faster scout slips inside. Turn both bodies slightly as
                // she approaches, then unwind the turn when she's past.
                if w.scout != other.scout {
                    yaw -= across * 0.11 * dz * ease((2. - gap) / 1.43);
                }
                if rank(w) < rank(other) {
                    outside = outside.max(dodge);
                } else {
                    inside = inside.max(dodge);
                }
            }
        }
        let mut shift = reach * (outside - inside);
        yaw = reach * yaw.clamp(-0.24, 0.24);
        if let Some(outer) = w.outer_return {
            let z = w.pos.2;
            let weight = fork(z);
            let lane = usize::from(w.until_cut > 0.);
            // A scout can still catch a laden worker between reservations.
            // Give her the inside of the groove. On the edges most of
            // the separation has to come from the ant nearer the middle.
            let dodge = if lane == 1 {
                // A side-by-side pair needs to tuck in on the uphill
                // side of the cleft. A lone worker can stay on her line.
                let cleft = ease((2.65 - (z + 2.5).abs()) / 2.2);
                let bend = cleft * (0.24 * same_groove[1]).max(0.18 * same_groove[0]);
                0.345 * (same_groove[1] - same_groove[0]) - bend
            } else if outer {
                0.10 * same_groove[1] - 0.385 * same_groove[0]
            } else {
                0.265 * (same_groove[1] - same_groove[0])
            };
            let base = path(lanes, lane, z).0;
            let correction = groove(lanes, z, lane, outer) - base;
            let sign = w.until_cut.signum();
            shift += sign * correction + weight * (dodge - shift - 0.6 * sign * (w.pos.0 - base));
            yaw *= 1. - weight;
        }
        shifts[i] = (shift, yaw);
    }
    for ((w, (shift, yaw)), (target, slope)) in walkers.iter_mut().zip(shifts).zip(rim) {
        if w.pos.2 < 13.4 {
            let blend = ease((-10.6 - w.pos.2) / 1.4);
            let mut base = w.pos.0 + shift * w.until_cut.signum();
            if w.outer_return.is_some() {
                // Keep the longest sideways stance inside the sampled bark field.
                let limit = ease((11.7 - w.pos.2.abs()) * 0.86);
                base += limit * (base.clamp(-1.25, 1.30) - base);
                // The bank-side spur narrows the usable shelf again
                // after the outbound trail has started to merge.
                if w.until_cut > 0. {
                    let spur = ease((1.8 - (w.pos.2 - 8.1).abs()) / 1.5);
                    base -= 0.15 * spur;
                }
            }
            let x = base + (target - base) * blend;
            (w.pos, w.up) = surface(lanes, x, w.pos.2, w.size);
            w.forward.0 += yaw;
            // Sight along the span of the feet. A short, bumpy tangent
            // otherwise sweeps the planted tripod sideways as the ant turns.
            let bark = ease(11.5 - w.pos.2.abs());
            if bark > 0. {
                let lane = usize::from(w.until_cut > 0.);
                let line = |z| match w.outer_return {
                    Some(outer) => groove(lanes, z, lane, outer),
                    None => path(lanes, lane, z).0,
                };
                let across = line(w.pos.2 + 0.6) - line(w.pos.2 - 0.6);
                let axis = V((across / 1.2) * w.forward.2 + yaw, 0., w.forward.2);
                // Keep a loaded thorax closer to upright. Fit the pitch to
                // the support plane without changing the heading in XZ.
                w.up =
                    w.up.lerp(Y, bark * if w.loaded { 0.18 } else { 0.05 })
                        .unit();
                w.forward = w.forward.lerp(axis - Y * (axis.dot(w.up) / w.up.1), bark);
            }
            if blend > 0. {
                let axis = V(slope, 0., 1.) * w.until_cut.signum();
                let tangent = (axis - Y * (axis.dot(w.up) / w.up.1)).unit();
                w.forward = w.forward.lerp(tangent, blend);
            }
            w.forward = w.forward.unit();
        }
    }
}

// Toe centers from tools/blender/worker/generate.py. Each tripod follows
// the same horizontal stance and swing as the baked clip. Leave the lift
// in the animation and sample the bark beneath that moving foot.
pub(super) const TOES: [(f32, f32); 3] =
    [(0.34485, 0.45572), (0.49722, -0.11775), (0.34533, -0.59320)];

pub(super) fn travel(t: f32) -> f32 {
    if t <= 0.5 {
        0.25 - t
    } else {
        let swing = (t - 0.5) * 2.;
        -0.25 + 0.5 * swing - (2. * PI * swing).sin() / (2. * PI)
    }
}

pub(super) fn plant_feet(
    mut m: Matrix,
    w: &Walker,
    lanes: &[f32],
    trails: &wilds::Trails,
) -> Matrix {
    // The crown of the root is a strip with one height per row.
    // Soil traffic beside it stays on the flat bank at the same Z.
    let on_root = w.patch == 4
        && (40.0..47.0).contains(&w.pos.2)
        && ant_protocol::root_trip(w.scout, u64::from(w.arrive - w.depart));
    // Release the packed channels for the jaw and neck while braced.
    let hold = if w.scout {
        0.1
    } else if w.loaded {
        harvest::LIFT
    } else {
        harvest::CUT
    };
    let active = ease((w.until_cut.abs() - hold) / 0.4);
    if active == 0. {
        return m;
    }
    let grove = if w.patch == 7 {
        active * ease((w.pos.2 - 56.8) / 1.2)
    } else {
        0.
    };
    let (code, correction) = gait::pack(w.step * active);
    let x = V::from(&m[0]);
    let z = V::from(&m[2]);
    let f = (w.phase / 24.).fract();
    // Mirror the lower links in both vertex shaders. Interpolate the
    // authored swing and use the exact linear stroke through support.
    let stride = gait::baked(w.loaded);
    let step = [f, (f + 0.5).fract()].map(|t| {
        let swing = (2. * t - 1.).max(0.);
        let envelope = 4. * swing * (1. - swing);
        let stroke = 0.25 - t + swing * swing * (3. - 2. * swing);
        (travel(t) * stride, stroke, envelope * envelope)
    });
    let mut offsets = [[0.; 3]; 2];
    // Let the legs absorb small changes before moving the body.
    let mut high = 0.06 * w.size;
    let mut low = -high;
    for (side, legs) in offsets.iter_mut().enumerate() {
        for (pair, (width, reach)) in TOES.into_iter().enumerate() {
            let dx = if side == 0 { -width } else { width };
            let (along, stroke, air) = step[(pair + side) % 2];
            let across = dx + stroke * (correction.0 + reach * correction.1) + air * dx * 0.057;
            let advance =
                reach + along + stroke * (correction.2 - dx * correction.1) + air * reach * 0.049;
            let toe = w.pos + x * across + z * advance;
            let ground = if on_root {
                root::height(toe.2)
            } else if grove > 0. {
                grove * wilds::ground(trails, &lanes[GROVE..], toe)
            } else if w.pos.2 <= 13.6 {
                height(lanes, toe.0, toe.2)
            } else {
                0.
            };
            let dy = ground - toe.1;
            high = high.max(dy);
            low = low.min(dy);
            legs[pair] = dy;
        }
    }
    // Crouch to reach across hollows, rise to clear a ridge. Apply the
    // shift to the whole rig so the jaws, grip and fragment move together.
    let posture = if w.loaded {
        -0.009
    } else if w.scout {
        0.006
    } else {
        0.
    };
    let settle =
        (0.5 * (low + high) + posture * w.size * active).clamp(-0.042 * w.size, 0.035 * w.size);
    m[3][1] += settle;
    for (side, legs) in offsets.into_iter().enumerate() {
        let mut packed = code[side] << 21;
        for (pair, dy) in legs.into_iter().enumerate() {
            packed |= gait::height_code(dy - settle) << (7 * pair);
        }
        m[1 + side][3] = gait::encode(packed);
    }
    m
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_reserved_outer_worker_keeps_her_side_through_both_merges() {
        let mut lanes = [0.; WORDS];
        for (i, p) in lanes[..2 * SAMPLES * 6]
            .as_chunks_mut::<6>()
            .0
            .iter_mut()
            .enumerate()
        {
            p[0] = if i < SAMPLES { -0.62 } else { 0.62 };
            p[2] = (i % SAMPLES) as f32 / 8. - 11.5;
        }
        // Equal arrival but different trails. Ordinary departure order
        // would send the later carrier across the first one's path.
        let mut inner = walker(&lanes, &[0, 55, 4, 0, 2853, 2957], 2945.);
        let mut outer = walker(&lanes, &[0, 77, 2, 0, 2895, 2957], 2945.);
        inner.outer_return = Some(false);
        outer.outer_return = Some(true);
        // From the far end of the surveyed twig to the nest lip. Beyond
        // z=11.5 the two supply trails turn onto different bankside paths.
        for i in -150..=115 {
            let z = i as f32 * 0.1;
            let mut group = [inner, outer];
            for ant in &mut group {
                ant.pos = V(-0.62, 0., z);
            }
            let mut reverse = [group[1], group[0]];
            weave(&mut group, &lanes);
            weave(&mut reverse, &lanes);
            assert!(group[0].pos.0 - group[1].pos.0 > 0.54, "merge at z={z}");
            assert_eq!(group[0].pos.0, reverse[1].pos.0);
            assert_eq!(group[1].pos.0, reverse[0].pos.0);
        }
    }

    #[test]
    fn paired_carriers_hold_separate_lines_on_the_slope_against_traffic() {
        let mut lanes = [0.; WORDS];
        for (k, value) in lanes[MOUND..].iter_mut().enumerate() {
            *value = (k % BANK) as f32 * 0.005 + (k / BANK) as f32 * 0.012;
        }
        let left = walker(&lanes, &[1, 90, 4, 0, 3328, 3440], 3439.9);
        let right = walker(&lanes, &[1, 47, 2, 0, 3378, 3440], 3439.9);
        let out = walker(&lanes, &[1, 26, 2, 0, 3439, 3501], 3439.9);
        for z in [-14.1, -14.9, -15.39, -15.4] {
            let mut group = [left, right, out];
            for w in &mut group {
                w.pos.2 = z;
            }
            let mut reversed = group;
            reversed.reverse();
            weave(&mut group, &lanes);
            weave(&mut reversed, &lanes);
            assert!((group[0].pos.0 - group[1].pos.0).abs() > 0.6);
            for (w, other) in group.into_iter().zip(reversed.into_iter().rev()) {
                assert_eq!(w.pos.0, other.pos.0);
                assert_eq!(w.pos.2, z);
                assert_eq!(w.loaded, w.id != 26);
                assert_eq!(w.loaded, w.pos.0 < 0.);
                assert!(w.up.0 < -0.07 && w.up.2 < -0.18);
                assert!(w.forward.dot(w.up).abs() < 1e-5);
                assert!(w.forward.2 * w.until_cut.signum() > 0.9);
            }
        }
    }

    #[test]
    fn an_arrival_does_not_snap_a_passing_worker_sideways() {
        let lanes = [0.; WORDS];
        let mut carrier = walker(&lanes, &[1, 47, 2, 0, 3378, 3440], 3439.999);
        let mut out = walker(&lanes, &[1, 26, 2, 0, 3439, 3501], 3439.999);
        out.pos.2 = -14.7;
        carrier.pos.2 = -15.399;
        let mut pair = [carrier, out];
        weave(&mut pair, &lanes);
        weave(std::slice::from_mut(&mut out), &lanes);
        assert!((pair[1].pos.0 - out.pos.0).abs() < 1e-5);
    }

    #[test]
    fn scout_passes_on_the_inside_without_swapping_places_or_loads() {
        let lanes = [0.; WORDS];
        let mut worker = walker(&lanes, &[0, 8, 2, 0, 0, 62], 15.);
        let mut scout = walker(&lanes, &[0, 9, 2, 1, 8, 39], 15.);
        worker.pos = V(0.61, 0., 0.);
        for z in [-0.35, 0., 0.35] {
            scout.pos = V(0.61, 0., z);
            let mut a = [worker, scout];
            let mut b = [scout, worker];
            weave(&mut a, &lanes);
            weave(&mut b, &lanes);
            assert!(a[0].pos.0 - a[1].pos.0 > 0.6);
            assert_eq!(a[0].pos.0, b[1].pos.0);
            assert_eq!(a[1].pos.0, b[0].pos.0);
            assert_eq!(a[1].pos.2, z);
            assert!(!a[0].loaded && !a[1].loaded);
        }
    }

    #[test]
    fn head_on_traffic_yields_more_to_a_carrier_and_leaves_the_cut_alone() {
        let lanes = [0.; WORDS];
        let mut a = walker(&lanes, &[0, 4, 2, 0, 20, 82], 34.);
        let mut b = walker(&lanes, &[0, 2, 2, 0, 1, 63], 48.);
        a.pos = V(0.61, 0., 0.);
        b.pos = V(-0.61, 0., 0.);
        let mut pair = [a, b];
        weave(&mut pair, &lanes);
        assert!(pair[0].pos.0 > -pair[1].pos.0 && pair[1].pos.0 < -0.61);
        assert!(pair[1].loaded);
        a.pos.2 = 15.;
        b.pos.2 = 15.;
        let mut at_plant = [a, b];
        weave(&mut at_plant, &lanes);
        assert_eq!(at_plant[0].pos.0, a.pos.0);
        assert_eq!(at_plant[1].pos.0, b.pos.0);
    }

    #[test]
    fn crouching_keeps_the_downhill_claws_in_reach() {
        let mut lanes = [0.; WORDS];
        for row in lanes[FIELD..].as_chunks_mut::<WIDTH>().0 {
            row[19..].fill(-0.16);
        }
        let mut w = walker(&lanes, &[0, 2, 2, 0, 0, 62], 48.);
        w.pos = V::default();
        w.size = 1.;
        w.phase = 30.;
        let m = model(w.pos, Z, Y, V(1., 1., 1.), w.phase, 1.);
        let planted = plant_feet(m, &w, &lanes, &Default::default());
        assert!(planted[3][1] < -0.035);
        // Left front and right middle feet belong to the same tripod.
        for (side, pair, y) in [(0, 0, 0.), (1, 1, -0.16)] {
            let toe = planted[3][1] + gait::decode(planted[1 + side][3], pair);
            assert!((toe - y).abs() < 0.0016);
        }
    }

    #[test]
    fn cacao_feet_release_the_brace_channels_and_leave_earlier_trails_alone() {
        let mut lanes = [0.; WORDS];
        lanes[GROVE..GROVE + 289].fill(0.01);
        let trails = wilds::Trails::default();
        let mut w = walker(&lanes, &[0, 53, 7, 0, 1588, 1760], 1671.);
        w.pos = V(9., 0., 93.);
        let feet = |ant: &Walker| plant_feet(body_pose(ant), ant, &lanes, &trails);
        for loaded in [false, true] {
            w.loaded = loaded;
            let hold = if loaded { -harvest::LIFT } else { harvest::CUT };
            w.until_cut = hold;
            assert_eq!(feet(&w), body_pose(&w));
            w.until_cut += hold.signum() * 0.2;
            let halfway = feet(&w);
            w.until_cut += hold.signum();
            let walking = feet(&w);
            for i in [1, 2] {
                let low = halfway[3][1] + gait::decode(halfway[i][3], 0);
                let high = walking[3][1] + gait::decode(walking[i][3], 0);
                assert!(low > 0. && (high - 2. * low).abs() < 0.0015);
            }
        }
        w.patch = 6;
        let m = feet(&w);
        assert!((m[3][1] + gait::decode(m[1][3], 0)).abs() < 0.0005);
    }

    #[test]
    fn terrain_offsets_put_both_tripods_on_a_curved_surface() {
        let mut lanes = [0.; WORDS];
        for (k, value) in lanes[FIELD..].iter_mut().enumerate() {
            let x = ((k % WIDTH) as f32 - 18.) / 10.;
            let z = ((k / WIDTH) as f32 - 104.) / 8.;
            *value = 0.12 * x - 0.17 * x * x + 0.07 * z;
        }
        let mut w = walker(&lanes, &[0, 2, 2, 0, 0, 62], 16.);
        w.size = 1.;
        (w.pos, w.up) = surface(&lanes, 0., 0., w.size);
        assert!(w.up.0 < -0.1 && w.up.2 < -0.05);
        for tripod in 0..2 {
            w.phase = 6. + 12. * tripod as f32;
            let m = model(w.pos, Z, w.up, V(1., 1., 1.), w.phase, 1.);
            let planted = plant_feet(m, &w, &lanes, &Default::default());
            for (pair, (width, reach)) in TOES.into_iter().enumerate() {
                let side = (pair + tripod) % 2;
                let dx = if side == 0 { -width } else { width };
                let toe = w.pos + V::from(&m[0]) * dx + V::from(&m[2]) * reach;
                let dy = gait::decode(planted[1 + side][3], pair);
                assert!((toe.1 + dy - height(&lanes, toe.0, toe.2)).abs() < 0.0005);
            }
        }
    }
}
