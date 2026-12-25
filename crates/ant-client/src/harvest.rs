//! The same four inserts travel from the leaf atlas to a worker's grip.
//! Coordinates are in worker lengths. The worker sends cut ages even when
//! the camera is miles away, so scrubbing or skipping frames needs no history.
use super::*;
use ant_protocol::cut_section;

const LIFT: f32 = 0.43;
const CUT: f32 = 0.52;

pub(super) fn focus(camera: &mut Camera, w: &Walker, cuts: &[Matrix; 4]) {
    let blade = blade(w.patch);
    let cut = &cuts[cut_section(u64::from(w.depart))];
    // Look in from the tip, just outside the chosen margin. The carrier
    // stays in profile and her own load won't eclipse her abdomen.
    let direction = V::from(&blade[2]) + V::from(&blade[0]) * (0.38 * cut[3][0].signum());
    camera.center = w.pos + Y * 0.25;
    camera.yaw = direction.2.atan2(direction.0);
    camera.pitch = 0.43;
    camera.distance = 3.7;
}

/// Negative values share the foot correction channel. Workers brace on
/// level soil here, outside the twig where foot offsets are positive.
pub(super) fn snip(mut m: Matrix, w: &Walker) -> Matrix {
    if !w.scout && (0.0..CUT).contains(&w.until_cut) {
        m[1][3] = -0.34 * (w.until_cut * 2. * PI / CUT).sin().powi(2);
    }
    m
}

// A low blade on the nearest branch of each tree. Compress the bow of the
// supported leaf so the margin rests at mandible height, then let the cargo
// recover its original curvature when it clears the surrounding blade.
fn blade(patch: u32) -> Matrix {
    let (base, heading, width) = match patch {
        1 => (V(-3.32, 0.128, 18.45), V(0.18, 0., -1.), 0.63),
        2 => (V(0., 0.128, 27.28), V(0., 0., -1.), 0.73),
        _ => (V(16.65, 0.128, 38.04), V(-0.42, 0., -1.), 0.72),
    };
    model(base, heading, Y, V(width, 0.06, width), 0., 1.)
}

fn orient(m: &Matrix, v: V) -> V {
    V::from(&m[0]) * v.0 + V::from(&m[1]) * v.1 + V::from(&m[2]) * v.2
}

fn ease(t: f32) -> f32 {
    let t = t.clamp(0., 1.);
    t * t * (3. - 2. * t)
}

pub(super) fn decorate(
    batches: &mut [Vec<Matrix>; MESHES],
    data: &[u32],
    side: u32,
    fraction: f32,
    walkers: &[Walker],
) {
    let mut next = [[f32::INFINITY; 4]; 3];
    for w in walkers.iter().filter(|w| !w.scout && w.until_cut > 0.) {
        let slot = &mut next[w.patch as usize - 1][cut_section(u64::from(w.depart))];
        *slot = slot.min(w.until_cut);
    }
    for (i, arrivals) in next.iter().enumerate() {
        let p = CANOPY + PLANT * i;
        let fullness = (data[p] as f32 * 0.001).min(1.);
        batches[BANKS][0][i + 1][3] = fullness;
        let ages = data[p + 1 + side as usize].to_le_bytes();
        let mut leaf = blade(i as u32 + 1);
        // The close leaf represents a whole patch. As it thins, leave
        // missing sections open until a reserved load approaches. Even
        // the fastest repeat visit leaves the edge bare for two seconds.
        let thresholds = [0.18, 0.64, 0.41, 0.83];
        for j in 0..4 {
            let stock = ease((fullness - thresholds[j]) / 0.16);
            let reserved = ease((6. - arrivals[j]) / 2.);
            let recovery = ease((f32::from(ages[j]) + fraction - 2.) / 1.35);
            leaf[j][3] = recovery * stock.max(reserved);
        }
        batches[BLADE].push(leaf);
    }
}

fn mount(blade: &Matrix, cut: &Matrix) -> V {
    V::from(&blade[3]) + orient(blade, V::from(&cut[3]))
}

fn curve(points: [V; 4], t: f32) -> V {
    let [a, b, c, d] = points;
    let mid = b.lerp(c, t);
    a.lerp(b, t).lerp(mid, t).lerp(mid.lerp(c.lerp(d, t), t), t)
}

/// Fan around the tip, brace for two snips, then turn out toward the
/// homebound lane. Scouts inspect the margin but never take the insert.
pub(super) fn visit(w: &mut Walker, cuts: &[Matrix; 4], lanes: &[f32], trip: &[u32]) {
    let age = -w.until_cut;
    let half = (trip[5] - trip[4]) as f32 * 0.5;
    let duration = half
        * match w.patch {
            1 => 0.109,
            2 => 0.18,
            _ => 0.14,
        };
    if age.abs() >= duration {
        return;
    }
    let blade = blade(w.patch);
    let cut = &cuts[cut_section(u64::from(w.depart))];
    let corner = mount(&blade, cut);
    let along = V::from(&blade[2]).unit();
    let outward = V::from(&blade[0]).unit() * cut[3][0].signum();
    let back = age >= 0.;
    let sign = if back { 1. } else { -1. };
    let hold = if w.scout {
        0.1
    } else if back {
        LIFT
    } else {
        CUT
    };
    let t = ((age.abs() - hold) / (duration - hold)).clamp(0., 1.);
    let jaw = if w.scout || back {
        0.
    } else {
        (1. - ease(age.abs() / hold)) * (age * 25.).sin()
    };

    // Join the shared route at its actual location and tangent. A wider
    // outside line lets a returning load clear the next ant on the same side.
    let join = walker(lanes, trip, w.depart as f32 + half + sign * duration);
    let base = V::from(&blade[3]);
    let axis = V::from(&blade[2]);
    let (stop, mid, facing) = if w.scout {
        // Scouts sample the drip tip, leaving both cutting margins free.
        let tip = V(base.0, 0., base.2) + axis * 8.5;
        let lateral = V::from(&blade[0]).unit() * sign;
        (
            tip + along * 0.45,
            tip + along * 0.91 + lateral * 0.56,
            along,
        )
    } else {
        let rim = V(base.0, 0., base.2) + axis * 6.75;
        let clearance = if back { 2.97 } else { 1.95 };
        (
            V(corner.0, 0., corner.2) + outward * (0.472 * w.size),
            rim + outward * clearance,
            outward,
        )
    };
    let delta = mid - stop;
    let reach = delta.dot(delta).sqrt();
    let tail = join.pos - mid;
    let rest = tail.dot(tail).sqrt();
    let split = reach / (reach + rest);
    let tangent = (along + tail.unit() * 0.65).unit();
    let bend = 0.27 * reach.min(rest);
    let path = |u: f32| {
        if u < split {
            curve(
                [
                    stop,
                    stop + if w.scout {
                        delta * 0.4
                    } else {
                        outward * (if back { 0.83 } else { 0.19 }) + along * 0.39
                    },
                    mid - tangent * bend,
                    mid,
                ],
                u / split,
            )
        } else {
            curve(
                [
                    mid,
                    mid + tangent * bend,
                    join.pos - join.forward * (sign * rest * 0.29),
                    join.pos,
                ],
                (u - split) / (1. - split),
            )
        }
    };
    let heading = (path((t + 0.005).min(1.)) - path((t - 0.005).max(0.))).unit() * sign;
    let turn = ease(t / 0.17);
    let pivot = facing * -1. + along * (0.21 * sign * (turn * PI).sin() + 0.082 * jaw);
    w.pos = path(t) + along * (0.035 * jaw);
    w.forward = pivot.lerp(heading, turn).unit();
    w.up = Y.lerp(join.up, t).unit();
    // Fit whole strides to the local arc, ending at the original route's
    // exact phase. Sampling a fixed number of chords is frame-rate independent.
    let mut walked = 0.;
    let mut total = 0.;
    let mut last = stop;
    for i in 0..12 {
        let point = path((i + 1) as f32 / 12.);
        let d = point - last;
        let step = d.dot(d).sqrt();
        total += step;
        walked += step * (12. * t - i as f32).clamp(0., 1.);
        last = point;
    }
    let stride = w.size * if w.loaded { 0.165 } else { 0.22 };
    let end = (join.phase / 24.).fract();
    let cycles = (sign * total / stride - end).round() + end;
    let base = if w.loaded { 24. } else { 0. };
    w.phase = base + (24. * cycles * walked / total + 1.6 * jaw).rem_euclid(24.);
}

/// During the first fraction of a second the insert is still nearly
/// horizontal. Move the grip corner with the head and tip its long axis up.
/// A negative phase tells both GPU paths this matrix is already in world space.
pub(super) fn lift(w: &Walker, cut: &Matrix, grip: Matrix) -> Matrix {
    if w.until_cut <= -LIFT {
        return grip;
    }
    let t = ease(-w.until_cut / LIFT);
    let blade = blade(w.patch);
    let corner = mount(&blade, cut);
    let x = V::from(&grip[0]);
    let y = V::from(&grip[1]);
    let z = V::from(&grip[2]);
    let s = grip[1][3];
    let c = grip[2][3];
    let tip = x * -s + y * c + z * 0.06;
    let from = cut.map(|v| orient(&blade, V::from(&v)));
    let up = from[1].unit().lerp(tip.unit(), t).unit();
    let front = from[2].unit().lerp((z - y * 0.06).unit(), t);
    let right = up.cross(front).unit();
    let bend = ease(t * 3.);
    let axis = |i: usize, dir: V| from[i].lerp(dir * (0.7 + (w.size - 0.7) * t), bend);
    [
        axis(0, right).col(1. + (w.tone - 1.) * t),
        axis(1, up).col(0.),
        axis(2, right.cross(up)).col(0.),
        corner.lerp(w.pos + z * 0.471 + y * 0.14, t).col(-1.),
    ]
}
