//! The same four inserts travel from the leaf atlas to a worker's grip.
//! Coordinates are in worker lengths. The worker sends cut ages even when
//! the camera is miles away, so scrubbing or skipping frames needs no history.
use super::*;

// Each near stand has ten nested pieces on each of four margins. Both
// colonies use a common chronology, independent of which camera is active.
// A shorter journey can displace a reservation in the order only while
// both workers are at least 23 seconds away from the cutting margin.
pub(super) fn assign(w: &mut Walker, data: &[u32]) {
    if w.site.is_some() && !w.scout {
        // The cutting atlas represents the last low blade of each stand.
        // Its four margins recede together. A carrier always keeps the
        // section selected at departure, including through the tunnel.
        let attached = data[STOCK + (w.patch as usize - 1) * STOCK_STRIDE + 1];
        let before = attached.saturating_add(u32::from(w.loaded));
        w.layers = before.div_ceil(4).clamp(1, 10) as u8;
        return;
    }
    if data[RANGE] == 0 || w.scout || !matches!(w.patch, 1 | 3) {
        return;
    }
    let at = CUTS + (w.patch as usize / 2) * PIECES;
    if let Some(rank) = data[at..at + PIECES].iter().position(|&d| d == w.depart) {
        w.section = rank % 4;
        w.layers = ((PIECES - rank).div_ceil(4)) as u8;
    }
}

pub(super) const LIFT: f32 = 0.43;
pub(super) const CUT: f32 = 0.52;
// The flat leaf slides past the tips before they close. As it turns,
// the crease in the mesh takes over this insertion (see pinched in WGSL).
const INSERTION: f32 = 0.022;

fn bite(socket: &Matrix, flat: f32) -> V {
    V::from(&socket[3]) - V::from(&socket[2]) * (INSERTION * flat)
}

fn source(w: &Walker) -> Matrix {
    w.site.map_or_else(|| blade(w.patch), wilds::Site::blade)
}

pub(super) fn focus(camera: &mut Camera, w: &Walker, cuts: &[Matrix; 4]) {
    let blade = source(w);
    let cut = &cuts[w.section];
    // Look along the margin from just above the teeth. A steeper view
    // puts the near antenna directly across the bite during the lift.
    let direction = V::from(&blade[2]) + V::from(&blade[0]) * (0.22 * cut[3][0].signum());
    camera.center = w.pos + Y * 0.25;
    camera.yaw = direction.2.atan2(direction.0);
    camera.pitch = 0.30;
    camera.distance = 3.7;
}

// A low blade on the nearest branch of each tree. Compress the bow of the
// supported leaf so the margin rests at mandible height, then let the cargo
// recover its original curvature when it clears the surrounding blade.
pub(super) fn blade(patch: u32) -> Matrix {
    let (base, heading, width) = match patch {
        1 => (V(-3.32, 0.128, 18.45), V(0.18, 0., -1.), 0.63),
        2 => (V(0., 0.128, 27.28), V(0., 0., -1.), 0.73),
        4 => (V(9.6, 0.128, 55.28), V(0., 0., -1.), 0.73),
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
    let mut next = [[f32::INFINITY; 4]; PATCHES];
    for w in walkers.iter().filter(|w| !w.scout && w.until_cut > 0.) {
        let slot = &mut next[w.patch as usize - 1][w.section];
        *slot = slot.min(w.until_cut);
    }
    for (i, arrivals) in next.iter().enumerate() {
        let p = CANOPY + PLANT * i;
        let fullness = (data[p] as f32 * 0.001).min(1.);
        if i < 3 {
            batches[BANKS][0][i + 1][3] = fullness;
        } else if batches[GLADE].is_empty() {
            continue;
        }
        let ages = data[p + 1 + side as usize].to_le_bytes();
        if i >= 4 {
            let Some(site) = wilds::Site::read(data, i as u32 + 1) else {
                continue;
            };
            let mut leaf = site.blade();
            let held = data[STOCK + STOCK_STRIDE * i + 1].min(PIECES as u32);
            let layers = held.div_ceil(4);
            let support = if layers == 0 { 0. } else { 255. };
            for col in &mut leaf {
                col[3] = -(1. + 256. * layers as f32 + support);
            }
            batches[BLADE].push(leaf);
            continue;
        }
        let mut leaf = blade(i as u32 + 1);
        if data[RANGE] != 0 && matches!(i, 0 | 2) {
            let held = data[STOCK + STOCK_STRIDE * i + 1].min(PIECES as u32) as usize;
            // Pass attached layers, including reserved pieces, then let the
            // support curl back only once the very last load has cleared it.
            for j in 0..4 {
                let layers = (held + j) / 4;
                let support = if layers > 0 {
                    1.
                } else {
                    1. - ease((f32::from(ages[j]) + fraction - LIFT) / 2.5)
                };
                leaf[j][3] = -(1. + 256. * layers as f32 + (255. * support).round());
            }
            batches[BLADE].push(leaf);
            continue;
        }
        if data[RANGE] != 0 && i == 1 {
            batches[BANKS][0][2][3] += 2.;
        }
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
pub(super) fn visit(
    w: &mut Walker,
    cuts: &[Matrix; 4],
    lanes: &[f32],
    trip: &[u32],
    trail: Option<&wilds::Trail>,
    traffic: &[[u32; TRIP]],
) {
    let age = -w.until_cut;
    let half = (trip[5] - trip[4]) as f32 * 0.5;
    // A scout covers this branch in half the time of a cutter. At a
    // busy fork she inspects the returning loads before the lanes fan
    // out. All cutters within eight seconds of her visit are in flight
    // throughout the turn, even after a seek or a change of camera.
    let search = trail.and_then(|route| route.search_limit(trip));
    let mut watch = None;
    let duration = match (w.patch, trail, search) {
        (5, Some(route), Some(limit)) => {
            watch = route.point(limit, 0.);
            half * (8.7 / limit)
        }
        // Keep the two streams in step with the cutting slots. A fixed
        // distance here lets faster branches hit the crossing too soon.
        (7, Some(_), _) if !w.scout => 3.9,
        (7, Some(route), _) => {
            let approach = half * (8.2 / route.length);
            if age.abs() >= approach {
                return;
            }
            // Compare twice the midpoint times to preserve half ticks.
            if traffic.iter().any(|r| {
                r[0] == trip[0]
                    && r[2] == w.patch
                    && r[3] == 0
                    && (r[4] + r[5]).abs_diff(w.depart + w.arrive) <= 2 * 8
            }) {
                watch = route.point(route.length - 6., 0.);
                approach
            } else {
                half * (5.4 / route.length)
            }
        }
        (_, Some(route), _) => half * (5.4 / route.length),
        (1, _, _) => half * 0.109,
        (2, _, _) => half * 0.18,
        // The longer branch rejoins below the drip tip. Start its
        // approach on the far, level shoulder instead of mid-climb.
        (4, _, _) if ant_protocol::root_trip(w.scout, u64::from(trip[5] - trip[4])) => {
            half * (5.2 / 72.)
        }
        (4, _, _) => half * (7.2 / 68.),
        _ => half * 0.14,
    };
    if age.abs() >= duration {
        return;
    }
    let blade = source(w);
    let cut = &cuts[w.section];
    let corner = mount(&blade, cut);
    let along = V::from(&blade[2]).unit();
    let outward = V::from(&blade[0]).unit() * cut[3][0].signum();
    let back = age >= 0.;
    let sign = if back { 1. } else { -1. };
    let hold = if search.is_some() {
        0.8
    } else if w.scout {
        0.1
    } else if back {
        LIFT
    } else {
        CUT
    };
    let elapsed = ((age.abs() - hold) / (duration - hold)).clamp(0., 1.);
    // Spend less time beside the adjacent bite on the two inside
    // arcs. The extra progress and its slope vanish at the trail join.
    // The brace still settles to a stop on both sides of the cut.
    let inside = back == (outward.0 > 0.);
    let elapsed = if w.patch == 7 && !w.scout && inside {
        elapsed + 0.82 * elapsed * (1. - elapsed).powi(4)
    } else {
        elapsed
    };
    let t = elapsed * (1. - (1. - elapsed).powi(24));
    let jaw = if w.scout || back {
        0.
    } else {
        (1. - ease(age.abs() / hold)) * (age * 25.).sin()
    };

    // Join the shared route at its actual location and tangent.
    let join = travel(lanes, trip, w.depart as f32 + half + sign * duration, trail);
    let base = V::from(&blade[3]);
    let axis = V::from(&blade[2]);
    let (stop, mid, facing, handle) = if let Some((look, forward)) = watch {
        let mid = look.lerp(join.pos, 0.42) - Y.cross(forward) * (0.095 * sign);
        (look, mid, forward * -1., (mid - look) * 0.4)
    } else if w.scout {
        // Scouts sample the drip tip, leaving both cutting margins free.
        let tip = V(base.0, 0., base.2) + axis * 8.5;
        let lateral = V::from(&blade[0]).unit() * sign;
        let stop = tip + along * 0.45;
        let mid = tip + along * 0.91 + lateral * 0.56;
        (stop, mid, along, (mid - stop) * 0.4)
    } else {
        let rim = V(base.0, 0., base.2) + axis * 6.75;
        // On the right margin, empty workers take the long way
        // around a returning blade. On the left, carriers turn wide.
        // The first control point guides the abdomen clear of the next
        // bite. Neither the socket nor the reserved margin moves.
        let (clearance, side, away) = match (w.patch, outward.0 > 0., back) {
            (7, true, true) => (1.85, 0.39, 0.69),
            (7, true, false) => (3.43, 1.64, 0.28),
            (7, false, true) => (3.25, 1.50, 0.30),
            (7, false, false) => (1.70, 0.04, 0.48),
            (_, _, true) => (2.97, 0.83, 0.39),
            _ => (1.95, 0.19, 0.39),
        };
        (
            V(corner.0, 0., corner.2) + outward * (0.472 * w.size),
            rim + outward * clearance,
            outward,
            outward * side + along * away,
        )
    };
    let delta = mid - stop;
    let reach = delta.dot(delta).sqrt();
    let tail = join.pos - mid;
    let rest = tail.dot(tail).sqrt();
    let split = reach / (reach + rest);
    let tangent = (watch.map_or(along, |(_, forward)| forward * -1.) + tail.unit() * 0.65).unit();
    let bend = 0.27 * reach.min(rest);
    let path = |u: f32| {
        if u < split {
            curve([stop, stop + handle, mid - tangent * bend, mid], u / split)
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
    let tangent_at = |u: f32| (path((u + 0.005).min(1.)) - path((u - 0.005).max(0.))).unit() * sign;
    let heading = tangent_at(t);
    let turn = ease(elapsed / 0.17_f32.max(0.48 / (duration - hold)));
    let mut pivot = (facing * -1. + along * (0.082 * jaw)).unit();
    if search.is_some() && age.abs() < hold {
        // Brace at the edge of the clearing and sample both shoulders.
        // Ease back to the trail tangent before stepping into the turn.
        let sweep = (PI * age / hold).sin();
        pivot = rotate(pivot, Y, 0.78 * sweep * sweep.abs());
    }
    w.pos = path(t) + along * (0.035 * jaw);
    // A returning worker nearly reverses direction. Interpolate yaw so
    // most of the turn doesn't happen in a few frames around the midpoint.
    w.forward = if turn >= 1. {
        heading
    } else {
        let angle = pivot.cross(heading).1.atan2(pivot.dot(heading));
        rotate(pivot, Y, angle * turn)
    };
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
    let stride = w.size * gait::stride(w.id, w.scout, w.loaded);
    let end = (join.phase / 24.).fract();
    let cycles = (sign * total / stride - end).round() + end;
    let base = if w.loaded { 24. } else { 0. };
    w.phase = base + (24. * cycles * walked / total).rem_euclid(24.);
    // One tripod holds the inside of the turn as the other reaches
    // around it. The packed offsets fade away during the cutting brace.
    let step = total / (cycles.abs() * w.size);
    let ahead = (t + 0.01).min(1.);
    let behind = (t - 0.01).max(0.);
    let yaw =
        tangent_at(behind).cross(tangent_at(ahead)).1 * sign / ((ahead - behind) * cycles.abs());
    w.step = V(
        w.forward.cross(heading).1 * step,
        yaw * turn,
        step * w.forward.dot(heading) - gait::baked(w.loaded),
    );
}

/// Between the two snips, blend from the stopped walk to the first loaded
/// frame. The spare worker channels carry jaw opening and neck pitch while
/// on level soil. The stance and cargo share one socket throughout the lift.
pub(super) fn brace(mut m: Matrix, w: &Walker, cut: &Matrix, grips: &[Matrix; 2]) -> Matrix {
    if w.scout || w.until_cut <= -LIFT || w.until_cut >= CUT {
        return m;
    }
    let corner = mount(&source(w), cut);
    let settle = ease((CUT - w.until_cut) / 0.19);
    let contact = settle * (1. - ease(-w.until_cut / LIFT));
    let weight = ease((CUT - w.until_cut) / 0.44);
    let socket = bite(&grips[0], contact).lerp(bite(&grips[1], contact), weight);
    let d = socket - NECK;
    let rise = (corner.1 / w.size - NECK.1) / d.1.hypot(d.2).max(1e-5);
    let pitch = contact * (d.1.atan2(d.2) - rise.clamp(-1., 1.).asin());
    // Aim the animated contact point, not the worker center, at the cut.
    // Only the head pitches, so the stance feet stay on the soil.
    let tip = NECK + rotate(d, X, pitch);
    let delta = corner - w.pos - orient(&m, tip);
    // Phase 64..65 settles into the loaded pose and spreads the antennae.
    // During 65..66 the elbows relax as the fragment clears the face.
    let release = ease((-w.until_cut - 0.25) / (LIFT - 0.25));
    m[3] = (w.pos + V(delta.0, 0., delta.2) * contact).col(BRACE + weight + release);
    m[1][3] = -0.34 * (w.until_cut.max(0.) * 2. * PI / CUT).sin().powi(2);
    m[2][3] = pitch;
    m
}

const X: V = V(1., 0., 0.);
const NECK: V = V(0., 0.202, 0.149);
const BRACE: f32 = 64.;

fn rotate(v: V, axis: V, angle: f32) -> V {
    let (s, c) = angle.sin_cos();
    v * c + axis.cross(v) * s + axis * (axis.dot(v) * (1. - c))
}

/// Rotate the blade up about the teeth, then twist around its long axis.
/// Rotating an expanding blade keeps its width through the turn. Blending
/// basis vectors directly can fold the fragment flat halfway through.
pub(super) fn lift(w: &Walker, cut: &Matrix, grip: Matrix, socket: &Matrix, pitch: f32) -> Matrix {
    if w.until_cut <= -LIFT {
        return grip;
    }
    let t = ease(-w.until_cut / LIFT);
    let blade = source(w);
    let start = model(V::default(), V::from(&blade[2]), Y, V(1., 1., 1.), 0., 1.);
    let axis = |i: usize| orient(&start, V::from(&cut[i]));
    let head = |v| orient(&grip, rotate(v, X, pitch));
    let corner = V::from(&grip[3]) + orient(&grip, NECK) + head(bite(socket, 1. - t) - NECK);
    // Mirror the skin and load balance transforms used by the two shaders.
    let x = head(V::from(&socket[0]));
    let y = head(V::from(&socket[1]));
    let s = grip[1][3];
    let c = grip[2][3];
    let target = (y * c - x * s).unit();
    let right = (x * c + y * s).unit();
    let hinge = axis(1).cross(target).unit();
    let swing = axis(1).dot(target).clamp(-1., 1.).acos();
    let swung = rotate(axis(0), hinge, swing);
    let twist = target.dot(swung.cross(right)).atan2(swung.dot(right));
    let up = rotate(axis(1), hinge, swing * t);
    let column = |i: usize| {
        let flat = orient(&blade, V::from(&cut[i]));
        let expanded = flat.lerp(axis(i) * w.size, t);
        rotate(rotate(expanded, hinge, swing * t), up, twist * t)
    };
    [
        column(0).col(1. + (w.tone - 1.) * t),
        // The corner folds between the teeth as the leaf peels free.
        column(1).col(t),
        column(2).col(f32::from(w.layers)),
        corner.col(-1.),
    ]
}
