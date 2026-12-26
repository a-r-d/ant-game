//! Real carriers use the indoor trip ledger. The remaining attendants and
//! gardeners illustrate work from the available nest labor and stocks.
use super::*;
use locomotion::ease;

#[path = "annex.rs"]
pub(super) mod annex;
#[path = "cultivation.rs"]
pub(super) mod cultivation;
#[path = "excavation.rs"]
pub(super) mod excavation;
#[path = "feeding.rs"]
mod feeding;
#[path = "transport.rs"]
pub(super) mod transport;
#[path = "young.rs"]
pub(super) mod young;

pub(super) const FUNGUS: V = V(0., 0., -0.64);
pub(super) const LEAVES: V = V(-3.45, 0., -0.24);
const NURSERY: V = V(3.47, 0., -0.22);

// Only the worker being followed has an outdoor identity here. Play the
// delivery once, replacing the anonymous shuttle on the same narrow shelf.
pub(super) const DELIVERY: f32 = 7.;
const ARRIVE: f32 = 5.4;
const RELEASE: f32 = 6.2;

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
pub(super) fn path(points: &[V; 6], progress: f32) -> (V, V, f32) {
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

pub(super) fn delivery(mut source: Walker, elapsed: f32) -> Walker {
    let mut points = gallery(-1.);
    // The blade is taller than the tunnel. Start with its leading edge
    // already through the arch and stop one jaw's reach short of the cache.
    points[0].2 = -2.68;
    points[1].2 = -2.04;
    points[2].2 = -2.04;
    points[3].2 = -1.75;
    points[4].2 = -1.35;
    points[5] = V(-4.30, 0., -1.16);
    let brake = 0.42;
    let remaining = (ARRIVE - elapsed).clamp(0., brake);
    let time = elapsed.clamp(0., ARRIVE) - (brake - remaining).powi(2) / (2. * brake);
    let progress = time / (ARRIVE - brake * 0.5);
    let (pos, _, length) = path(&points, progress);
    // Average the slope over a stance as she steps off the ramp. Keep
    // the mandibles and front feet above the floor at the bottom.
    let span = 0.51 * source.size / length;
    let rear = path(&points, progress - span).0;
    let front = path(&points, progress + span).0;
    // A corner shortens the chord. Divide the fall by the actual
    // distance travelled to avoid pitching the jaws through the floor.
    let run = front - rear;
    let rise = run.1 / (2. * span * length);
    let forward = V(run.0, 0., run.2).unit() * (1. - rise * rise).sqrt() + Y * rise;
    let turn = ease((progress - 0.83) / 0.17);
    source.forward = forward.lerp((LEAVES - pos).unit(), turn).unit();
    source.up = source.forward.cross(Y).cross(source.forward).unit();
    source.pos = V(pos.0, pos.1.max((rear.1 + front.1) * 0.5), pos.2);
    let start = source.phase - 24.;
    let cycles = (length / (source.size * 0.165) + start / 24.).round();
    source.phase = 24. + (start * (1. - progress) + 24. * cycles * progress).rem_euclid(24.);
    source.loaded = elapsed < RELEASE;
    source
}

// Follow the same LeafGrip and cut section through the loaded walk.
// The worker then tips her head, opens her jaws and spreads the same
// fragment across the queue. The dropped leaf no longer follows her gait.
fn unload(w: Walker, elapsed: f32, now: f32, grip: &Matrix, cache: f32) -> (Matrix, Matrix) {
    let scale = V(w.size, w.size, w.size);
    let mut ant = model(w.pos, w.forward, w.up, scale, w.phase, w.tone);
    let mut leaf = fragment(ant, &w, now, false);
    let orient = |v: V| (w.up.cross(w.forward) * v.0 + w.up * v.1 + w.forward * v.2) * w.size;
    let socket = V::from(&grip[3]);
    if elapsed < ARRIVE {
        // On the steep ramp turn the tall blade into the open chamber so
        // neither margin cuts the wall. Keep the bite fixed as it pivots.
        let slope = ease(-w.forward.1 * 1.3);
        let heading = V(w.forward.0, 0., w.forward.2).unit();
        let up = (Y + V(0.43, 0., 0.46) * slope).unit();
        let side = up.cross(heading + Z * (1.47 * slope)).unit();
        let front = side.cross(up);
        let pivot = (w.up.cross(w.forward) - side) * socket.0
            + (w.up - up) * socket.1
            + (w.forward - front) * socket.2;
        leaf[0] = (side * w.size).col(leaf[0][3]);
        leaf[1] = (up * w.size).col(leaf[1][3]);
        leaf[2] = (front * w.size).col(leaf[2][3]);
        leaf[3] = (w.pos + pivot * w.size).col(w.phase);
        return (ant, leaf);
    }

    let tip = ease((elapsed - ARRIVE) / (RELEASE - ARRIVE));
    let drop = ease((elapsed - RELEASE) / (DELIVERY - RELEASE));
    let contact = 1. - ease((elapsed - RELEASE) / 0.25);
    ant[3][3] = 64. + contact;
    ant[1][3] = -0.26 * (contact * PI).sin().abs();
    let pitch = -0.22 * tip * (1. - drop) + 0.10 * (drop * PI).sin();
    ant[2][3] = pitch;
    // At the planted pose the loaded grip is exact. Rotate about the
    // same neck pivot as the braced pose in both vertex shaders.
    let neck = V(0., 0.202, 0.149);
    let d = socket - neck;
    let (s, c) = pitch.sin_cos();
    let bite = w.pos + orient(neck + V(d.0, d.1 * c - d.2 * s, d.1 * s + d.2 * c));
    let rest = LEAVES - w.forward * (0.69 * w.size) + Y * (0.06 + 0.19 * cache);
    let axis = |i: usize| orient(V::from(&grip[i])).unit();
    let upright = axis(1) * leaf[2][3] - axis(0) * leaf[1][3];
    let sweep = 0.64 * tip + 0.36 * drop;
    let top = (upright * (1. - sweep) + (w.forward + Y * 0.19).unit() * sweep).unit();
    let edge = axis(2).lerp(w.forward.cross(Y), sweep);
    let across = top.cross(edge).unit();
    let leaf = [
        (across * w.size).col(w.tone),
        (top * w.size).col(contact),
        (across.cross(top) * w.size).col(0.),
        bite.lerp(rest, drop).col(-1.),
    ];
    if elapsed > DELIVERY {
        // Manual follow can remain here long after the tour has moved on.
        // Ease into the garden workers' probing pose without moving the leaf.
        ant = tend(w.pos, w.forward, w.size, now, ease(elapsed - DELIVERY));
        ant[0][3] = w.tone;
    }
    (ant, leaf)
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

// Planted indoor workers use the same neck pivot and Walk[0] to
// LoadedWalk[0] jaw blend as the vertex shaders. Return the bite in
// chamber coordinates so even a turning head keeps the leaf attached.
pub(super) fn brace(pos: V, facing: V, size: f32, hold: f32, dip: f32) -> (Matrix, V) {
    let mut ant = model(pos, facing, Y, V(size, size, size), 64. + hold, 1.);
    ant[1][3] = -0.23 * (PI * hold).sin();
    ant[2][3] = dip;
    let (s, c) = dip.sin_cos();
    let y = 0.158 - 0.021 * hold - 0.202;
    let z = 0.473 - 0.002 * hold - 0.149;
    let bite =
        pos + facing * (size * (0.149 + z * c + y * s)) + Y * (size * (0.202 + y * c - z * s));
    (ant, bite)
}

pub(super) fn walk(pos: V, facing: V, size: f32, cycles: f32, loaded: bool) -> (Matrix, V) {
    let phase = 24. * cycles.rem_euclid(1.) + if loaded { 24. } else { 0. };
    let ant = model(pos, facing, Y, V(size, size, size), phase, 1.);
    // The loaded walk rocks laterally and lifts the mouth twice per stride.
    let rock = (cycles * 2. * PI).sin();
    let bite = pos
        + (facing * 0.471 + Y * (0.137 + 0.010 * rock * rock) + Y.cross(facing) * (0.013 * rock))
            * size;
    (ant, bite)
}

pub(super) fn tend(pos: V, facing: V, size: f32, time: f32, weight: f32) -> Matrix {
    // Reuse the braced harvesting pose to work the mandibles, dip the
    // head and probe with both antennae while keeping the feet planted.
    let dip = 0.5 + 0.5 * (3.7 * time + (time * 1.1).sin()).sin();
    let probe = 0.17 + 0.12 * (time * 2.3).sin();
    let forward = swivel(facing, weight * 0.07 * (time * 1.6).sin());
    let mut m = model(
        pos,
        forward,
        Y,
        V(size, size, size),
        64. + weight * probe,
        1.,
    );
    m[1][3] = weight * (-0.025 - 0.075 * (time * 7.).sin().abs());
    m[2][3] = weight * (0.04 + 0.16 * dip);
    m
}

// The worker count excludes soldiers. Remove *all* haulers and scouts,
// including trips to the private shrub omitted from the visible trails.
pub(super) fn indoor_workers(nest: &[u32]) -> u32 {
    nest[1].saturating_sub(nest[2]).saturating_sub(nest[3])
}

// Geometry for a specific receiving slot. The delivery and the stored
// instance must meet here even when only the upper shelf is occupied.
fn stored_leaf(i: u32) -> Matrix {
    if i < ant_protocol::STORE_INITIAL {
        let tier = i / 4;
        let x = if i.is_multiple_of(2) { -0.35 } else { 0.35 };
        let z = if i % 4 < 2 { -0.24 } else { 0.24 };
        let pos = LEAVES
            + V(x, 0.073 * tier as f32 + 0.018, z)
            + V(noise(i + 19) - 0.5, 0., noise(i + 61) - 0.5) * 0.094;
        let size = 1.15 + noise(i + 7) * 0.17;
        let yaw = 0.89 * (noise(i + 12) - 0.5) + (i % 3) as f32 * PI;
        model(
            pos,
            swivel(Z, yaw),
            Y,
            V(size, size, size),
            0.,
            0.79 + 0.36 * noise(i + 72),
        )
    } else {
        let i = i - ant_protocol::STORE_INITIAL;
        use excavation::SILL;
        // Fill from the back of the shelf, two stacks to either side.
        // Stagger the cuts so lower layers remain visible from the front.
        let tier = i / 4;
        let x = if i.is_multiple_of(2) { -0.31 } else { 0.31 };
        let z = if i % 4 < 2 { -0.76 } else { -0.34 };
        let p = SILL
            + V(x, 0.063 * tier as f32, z)
            + V(noise(304 + i) - 0.5, 0., noise(23 + i) - 0.5) * 0.081;
        let yaw = 1.16 * (noise(520 + i) - 0.5) + (i % 3) as f32 * PI;
        let tone = 0.7 + 0.3 * noise(132 + i) + 0.15 * tier as f32;
        model(p, swivel(Z, yaw), Y, V(1., 1., 1.), 0., tone)
    }
}

pub(super) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    data: &[u32],
    side: u32,
    now: f32,
    view: Matrix,
    delivery: Option<(Walker, f32)>,
    grip: &Matrix,
) {
    let offset = 3 + side as usize * NEST;
    let nest = &data[offset..offset + NEST];
    let queue = data[REPORTS + side as usize * REPORT + 2];
    let wilds = data[WILDS] != 0;
    let tending = data[CULTIVATION] != 0;
    let brood = nest[9].min(10);
    let nurses = if wilds { young::crew(data, side) } else { &[] };
    let attending = visits(data, side);
    let nursing = nurses.len() as u32 + attending.iter().filter(|r| r[0] != 0).count() as u32;
    // The fungal comb persists through a shortage. Reserves are in
    // worker-seconds (300 per food unit), with room for sixty units.
    let food = (nest[4] as f32 / 18_000.).min(1.);
    let garden = (0.5 + 0.5 * food).cbrt();
    // A thin bed of trimmings remains once the first delivery is processed.
    let cache = if (data[RANGE] == 0 && nest[5] > 0) || queue > 0 {
        0.65 + 0.35
            * (queue.min(ant_protocol::STORE_INITIAL) as f32 / ant_protocol::STORE_INITIAL as f32)
                .sqrt()
    } else {
        0.
    };
    // Workers assigned below the central vault cannot also staff this room.
    let digging = data[SECOND_BED + side as usize * SECOND_BED_STRIDE + 1];
    let waste = sanitation(data, side);
    let indoors = indoor_workers(nest)
        .saturating_sub(digging)
        .saturating_sub(cultivation(data, side).len() as u32)
        .saturating_sub(waste.crew + u32::from(waste.ant != 0))
        .saturating_sub(data[port(side)]);
    let mut assigned = u32::from(delivery.is_some());
    let [dig, store] =
        excavation::Face::projects(data, side, indoors.saturating_sub(assigned + nursing));
    let bank = dig.bank;
    let nursery = if brood > 0 && !wilds {
        (0.45 + 0.55 * (brood as f32 / 10.).sqrt()) * (1. - 0.32 * bank)
    } else {
        0.
    };
    bed(&mut batches[CHAMBER], V::default(), 1.);
    bed(&mut batches[GARDEN], FUNGUS, garden);
    // Both meshes are baked fully grown. The vertex programs draw the
    // unexcavated part of the central vault and compress the upper lobes
    // of the comb. The floor, ramps and the gardener's bite stay put.
    let processed = data[PROCESSED + side as usize].min(200) as f32;
    let remaining = 1. - processed / 200.;
    batches[CHAMBER][0][1][3] = remaining;
    dig.nursery(batches);
    batches[GARDEN][0][1][3] = remaining;
    if data[RANGE] == 0 {
        bed(&mut batches[CACHE], LEAVES, cache);
    } else {
        let p = port(side);
        let mut slots = if data[INTERIOR] != 0 {
            u64::from(data[p + 1]) | (u64::from(data[p + 2]) << 32)
        } else {
            (1u64 << queue.min(ant_protocol::STORE_LIMIT)) - 1
        };
        // The slot stays reserved during pickup. Its only visible copy
        // is the cutting that the worker has begun to lift.
        for &[_id, _cut, slot, _bed, since] in cultivation(data, side) {
            if since == data[SECONDS] {
                slots &= !(1u64 << slot);
            }
        }
        while slots != 0 {
            batches[STORE_LEAF].push(stored_leaf(slots.trailing_zeros()));
            slots &= slots - 1;
        }
    }
    if wilds {
        young::draw(batches, data, side, now);
    } else {
        bed(&mut batches[BROOD], NURSERY, nursery);
    }
    store.stock(batches, if data[RANGE] != 0 { 0 } else { queue });
    if tending {
        if data[SECOND_BED + side as usize * SECOND_BED_STRIDE] == ant_protocol::GARDEN_WORK {
            cultivation::portal(batches);
        }
        cultivation::draw(batches, data, side, now, false, garden);
        if data[SANITATION] != 0 {
            disposal::main_room(batches, waste, side, now);
        }
    }

    if let Some((w, elapsed)) = delivery {
        let (ant, leaf) = unload(w, elapsed, now, grip, cache);
        batches[WORKER].push(ant);
        batches[CARGO + w.section].push(leaf);
        batches[SPRITES].push(model(
            w.pos + w.up * 0.014,
            w.forward,
            w.up,
            V(0.35, 1., 0.56) * w.size,
            0.,
            1.,
        ));
    }
    // Reuse the cache shuttle and left gardener. The delivery replay
    // remains first, with its original leaf section and outdoor identity.
    let clock = now + side as f32 * 3.7;
    let diggers = [0, 1].map(|i| {
        if i < dig.crew {
            Some(dig.draw(i, now.fract(), &mut batches[CLOD]))
        } else if i < dig.crew + store.crew {
            Some(store.draw(i - dig.crew, now.fract(), &mut batches[CLOD]))
        } else {
            None
        }
    });
    // The main cutaway has separate close lenses for both banks. Outside
    // that lens keep the assignment but skip submitting offscreen clay.
    batches[CLOD].retain(|m| {
        let d = V::from(&m[3]) - V::from(&view[0]);
        let depth = d.dot(V::from(&view[3]));
        depth > 0. && d.dot(V::from(&view[1])).abs() <= 0.92 + depth * view[1][3] / view[0][3]
    });
    let feed = !tending && cache > 0. && indoors >= assigned + dig.crew + store.crew + nursing + 2;
    let pair = feed.then(|| feeding::draw(batches, clock, garden));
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
        ant[0][3] =
            (0.86 + 0.28 * noise(id.wrapping_add(37 * side))) * (0.24 + 0.76 * ease(pos.2 + 3.42));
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
        let shadow = if data[VISITS] != 0 {
            up.dot(V::from(&ant[1]))
        } else {
            1.
        };
        batches[SPRITES].push(model(
            pos + up * 0.014,
            V::from(&ant[2]),
            up,
            V(0.35 * shadow, 1., 0.56 * shadow),
            0.,
            1.,
        ));
    };
    for (i, &id) in nurses.iter().enumerate() {
        show(id, young::nurse(data, side, i, clock), 0.);
    }
    if data[VISITS] != 0 {
        // Reserve full articulation for the nearest subjects when a
        // macro view takes in more than eight nurses.
        let focus = V::from(&view[0]) + V::from(&view[3]) * view[3][3];
        let mut crew = [(0, [[0.; 4]; 4], 0.); BROOD_BEDS];
        let mut count = 0;
        for (slot, &row) in attending.iter().enumerate() {
            if row[0] != 0 {
                let pose = young::attendant(slot, row, now);
                let d = V::from(&pose[3]) - focus;
                crew[count] = (row[0], pose, d.dot(d));
                count += 1;
            }
        }
        let active = &mut crew[..count];
        active.sort_unstable_by(|a, b| a.2.total_cmp(&b.2));
        for &(id, pose, _) in active.iter() {
            show(id, pose, 0.);
        }
    }
    for (i, ant) in diggers.into_iter().enumerate() {
        if let Some(ant) = ant {
            show(13 + i as u32, ant, 0.);
        }
    }
    // Individual gardeners already represent this room's feeding work.
    if tending {
        return;
    }
    if let Some([courier, gardener]) = pair {
        show(1, courier, 0.);
        show(5, gardener, 0.);
    } else if cache > 0. {
        let (ant, scrap) = shuttle(floor(-1.), clock + 10.1, 17., 0.84, 0.39);
        show(1, ant, scrap);
    }
    if nursery > 0. {
        let (ant, _) = shuttle(floor(1.), clock + 4.6, 13.2, 0.8, 0.);
        show(2, ant, 0.);
    }
    // A returning carrier or a pantry digger replaces the left shuttle.
    // If both are here, move the cache attendant to the wall as well.
    let cache_attendant =
        cache > 0. && (delivery.is_none() || store.crew == 0) && data[port(side)] == 0;
    if data[INTERIOR] == 0 && delivery.is_none() && store.crew == 0 {
        let incoming = if nest[2] > 0 { 0.57 } else { 0. };
        let (ant, scrap) = shuttle(gallery(-1.), clock - 3.35, 22.8, 0.87, incoming);
        show(3, ant, scrap);
    }
    // The right shuttle and the attendant beside the ramp tend the wall
    // instead when work begins. Leave both spoil landing sites open.
    if dig.crew == 0 && !wilds {
        let (ant, _) = shuttle(gallery(1.), clock + 11.8, 21., 0.82, 0.);
        show(4, ant, 0.);
    }

    // Separate the feeding stations from the paths above. Station IDs stay
    // fixed even if a bed empties, so the other workers keep their rhythm.
    // Approach the right comb from the front to clear the nursery aisle.
    let gardener = if data[VISITS] != 0 {
        (6, 1.27, 0.79, -0.54, -0.96, 0.77, true)
    } else {
        (6, 1.49, 0.56, -0.86, -0.62, 0.77, true)
    };
    for (id, x, z, dx, dz, size, active) in [
        (5, -1.58, 0.53, 0.58, -0.82, 0.82, !feed),
        gardener,
        (7, -2.62, 0.42, -0.86, -0.57, 0.78, cache > 0.),
        (8, 2.59, 0.43, 0.85, -0.60, 0.81, nursery > 0.),
        (9, -4.44, 0.25, 0.88, -0.47, 0.86, cache_attendant),
        (10, 4.31, 0.49, -0.71, -0.72, 0.83, nursery > 0.),
        (11, -2.17, -0.64, 0.41, 0.91, 0.76, store.crew < 2),
        (12, 2.14, -0.78, -0.49, 0.86, 0.72, dig.crew < 2 && !wilds),
    ] {
        if active {
            let time = clock * (0.8 + 0.4 * noise(id)) + id as f32 * 1.9;
            show(id, tend(V(x, 0., z), V(dx, 0., dz), size, time, 1.), 0.);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn returning(depart: u32) -> Walker {
        let trip = [0, 51, 1, 0, depart, depart + 46];
        walker(&[0.; LANES], &trip, (depart + 46) as f32)
    }

    fn socket() -> Matrix {
        model(V(0., 0.137, 0.471), Z, Y, V(1., 1., 1.), 0., 1.)
    }

    #[test]
    fn returning_worker_keeps_her_identity_and_section_in_the_gallery() {
        let mut data = [0; HEADER];
        data[4] = 14;
        data[5] = 2;
        data[8] = 17;
        data[12] = 4;
        for depart in [0, 2, 3, 5] {
            let mut batches = std::array::from_fn(|_| Vec::new());
            let source = returning(depart);
            let same = delivery(source, 0.);
            assert_eq!((same.id, same.depart, same.patch), (source.id, depart, 1));
            assert_eq!(same.phase, source.phase);
            assert_eq!(same.tone, source.tone);
            assert!(same.loaded && same.forward.dot(Z) > 0.99);
            let now = (depart + 46) as f32;
            draw(
                &mut batches,
                &data,
                0,
                now,
                Camera::chamber(0, 1.6).frame(now),
                Some((same, 0.)),
                &socket(),
            );
            assert_eq!(batches[SPRITES].len(), 12);
            assert!(batches[WORKER].len() <= 8);
            let worker = batches[WORKER][0];
            let slot = CARGO + ant_protocol::cut_section(u64::from(depart));
            assert_eq!(worker[0][3], source.tone);
            assert_eq!(batches[slot][0], fragment(worker, &same, now, false));
            let scraps = batches[CARGO..BLADE]
                .iter()
                .flatten()
                .filter(|m| m[0][3] < 0.);
            assert!(scraps.count() <= 1);
        }
    }

    #[test]
    fn approach_and_release_are_continuous_and_the_fragment_stays_on_the_pile() {
        let grip = socket();
        let source = returning(5);
        let bite = |m: &Matrix| {
            let pos = V::from(&m[3]);
            if m[3][3] < 0. {
                return pos;
            }
            pos + V::from(&m[1]) * grip[3][1] + V::from(&m[2]) * grip[3][2]
        };
        let mut previous = delivery(source, 0.);
        let mut last = unload(previous, 0., 51., &grip, 1.).1;
        for i in 1..=480 {
            let t = i as f32 / 60.;
            let w = delivery(source, t);
            let (_, leaf) = unload(w, t, 51. + t, &grip, 1.);
            let step = w.pos - previous.pos;
            let pitch = bite(&leaf) - bite(&last);
            assert!(step.dot(step) < 0.023_f32.powi(2));
            assert!(w.forward.dot(previous.forward) > 0.99);
            assert!(pitch.dot(pitch) < 0.09_f32.powi(2), "jaw jump at {t}");
            assert!(bite(&leaf).1 > 0., "blade underground at {t}");
            assert_eq!(w.loaded, t < RELEASE);
            if t > DELIVERY {
                assert_eq!(leaf, last);
                let offset = bite(&leaf) - LEAVES;
                assert!(offset.dot(offset) < 0.85_f32.powi(2));
            }
            previous = w;
            last = leaf;
        }
    }

    fn capture(data: &[u32], side: u32, now: f32) -> [Vec<Matrix>; MESHES] {
        let mut batches = std::array::from_fn(|_| Vec::new());
        draw(
            &mut batches,
            data,
            side,
            now,
            Camera::chamber(0, 1.6).frame(now),
            None,
            &[[0.; 4]; 4],
        );
        batches
    }

    #[test]
    fn raw_pile_tracks_each_leaf_including_empty_after_processing() {
        let mut data = [0; HEADER];
        data[RANGE] = 1;
        data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        data[8] = 99;
        data[PROCESSED] = 99;
        data[STORE] = ant_protocol::STORE_LIMIT;
        data[STORE + 2] = ant_protocol::STORE_WORK;
        for q in 0..=ant_protocol::STORE_LIMIT {
            data[REPORTS + 2] = q;
            let groups = capture(&data, 0, 400.);
            assert!(groups[CACHE].is_empty());
            assert_eq!(groups[STORE_LEAF].len(), q as usize);
        }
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
    fn excavation_tracks_only_the_selected_colonys_processed_leaves() {
        let mut data = [0; HEADER];
        data[8] = 400;
        data[REPORTS + 2] = 20;
        data[PROCESSED + 1] = 100;
        let reserve = capture(&data, 0, 0.)[GARDEN][0][1][1];
        for count in [0, 16, 40, 71, 199, 200, 400] {
            data[PROCESSED] = count;
            let west = capture(&data, 0, 70.);
            let east = capture(&data, 1, 70.);
            for batch in [CHAMBER, GARDEN] {
                assert_eq!(west[batch][0][1][3], 1. - count.min(200) as f32 / 200.);
                assert_eq!(east[batch][0][1][3], 0.5);
            }
            assert_eq!(west[GARDEN][0][1][1], reserve);
        }
        data[7] = 18_000;
        let full = capture(&data, 0, 1100.);
        assert!(full[GARDEN][0][1][1] > reserve);
        assert_eq!(full[GARDEN][0][1][3], 0.);
    }

    #[test]
    fn nursery_bank_recedes_with_excavation_only_on_the_extended_map() {
        let mut data = [0; HEADER];
        data[4] = 24;
        data[12] = 10;
        data[3 + NEST..3 + 2 * NEST].copy_from_slice(&[30, 24, 0, 0, 0, 0, 0, 0, 0, 10]);
        let classic = capture(&data, 0, 20.);
        assert_eq!(classic[BROOD][0][0][0], 1.);
        data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        data[DIG + DIG_STRIDE + 2] = excavation::WORK;
        for count in [0, 25, excavation::WORK, u32::MAX] {
            data[DIG + 2] = count;
            let growing = capture(&data, 0, 20.);
            let left = 1. - count.min(excavation::WORK) as f32 / excavation::WORK as f32;
            assert_eq!(growing[CHAMBER][0][2][3], left);
            assert_eq!(growing[BROOD][0][0][0], 1. - 0.32 * left);
            assert_eq!(capture(&data, 1, 20.)[CHAMBER][0][2][3], 0.);
            assert_eq!(classic[GARDEN], growing[GARDEN]);
            assert_eq!(classic[SPRITES].len(), growing[SPRITES].len());
            if count == 0 || count >= excavation::WORK {
                for batch in [WORKER, LOW, SPRITES, CLOD] {
                    assert_eq!(classic[batch], growing[batch]);
                }
            }
        }
        data[12] = 0;
        assert!(capture(&data, 0, 20.)[BROOD].is_empty());
    }

    #[test]
    fn excavators_replace_the_right_shuttle_and_attendant_within_the_indoor_budget() {
        let mut data = [0; HEADER];
        data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        data[DIG..DIG + DIG_STRIDE].copy_from_slice(&[6, 2, 76, 1]);
        data[8] = 33;
        data[12] = 6;
        for available in 0..=16 {
            data[4..7].copy_from_slice(&[available + 5, 3, 2]);
            for i in 0..60 {
                let frame = capture(&data, 0, 103. + i as f32 / 60.);
                let shadows = &frame[SPRITES];
                let workers = frame[LOW].iter().chain(&frame[WORKER]);
                assert_eq!(workers.clone().count(), shadows.len());
                assert_eq!(shadows.len(), available.min(12) as usize);
                let digging = workers.filter(|m| m[1][2] > 0.6 && m[1][1].abs() < 0.01);
                assert_eq!(digging.count(), available.min(2) as usize);
                assert_eq!(frame[CLOD].is_empty(), available == 0);
                for (j, a) in shadows.iter().enumerate() {
                    for b in &shadows[..j] {
                        let gap = V::from(&a[3]) - V::from(&b[3]);
                        assert!(gap.dot(gap) > 0.68 * 0.68);
                    }
                }
            }
        }
    }

    #[test]
    fn only_the_open_annex_holds_excess_cuttings() {
        use ant_protocol::{STORE_INITIAL, STORE_LIMIT, STORE_WORK};
        let mut data = [0; HEADER];
        data[STORE + 2] = STORE_WORK;
        data[REPORTS + 2] = STORE_LIMIT;
        let classic = capture(&data, 0, 0.);
        assert!(classic[ANNEX].is_empty() && classic[STORE_LEAF].is_empty());
        assert_eq!(classic[CHAMBER][0][3][3], 0.);
        data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        for work in [0, 1, 75, STORE_WORK - 1, STORE_WORK, u32::MAX] {
            data[STORE + 2] = work;
            for queue in 0..=STORE_LIMIT + 1 {
                data[REPORTS + 2] = queue;
                let scene = capture(&data, 0, 0.);
                let progress = work.min(STORE_WORK) as f32 / STORE_WORK as f32;
                assert_eq!(scene[CHAMBER][0][3][3], progress);
                assert_eq!(scene[ANNEX].len(), usize::from(work > 0));
                let count = if work >= STORE_WORK {
                    queue.min(STORE_LIMIT).saturating_sub(STORE_INITIAL)
                } else {
                    0
                };
                assert_eq!(scene[STORE_LEAF].len(), count as usize);
                if queue >= STORE_INITIAL {
                    assert_eq!(scene[CACHE], classic[CACHE]);
                }
                for (i, cut) in scene[STORE_LEAF].iter().enumerate() {
                    let offset = V::from(&cut[3]) - V::from(&scene[ANNEX][0][3]);
                    assert!(offset.0.abs() < 0.36);
                    assert!((-0.81..-0.29).contains(&offset.2));
                    assert!((offset.1 - (i / 4) as f32 * 0.063).abs() < 1e-6);
                }
            }
            assert!(capture(&data, 1, 0.)[ANNEX].is_empty());
        }
    }

    #[test]
    fn diggers_share_two_posts_even_when_a_returning_carrier_needs_the_left_shuttle() {
        let mut data = [0; HEADER];
        data[4..7].copy_from_slice(&[37, 12, 1]);
        data[8] = 227;
        data[12] = 9;
        data[REPORTS + 2] = 1;
        data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        for (nursery, annex, priority, left) in [
            (2, 0, 1, 0),
            (1, 1, 0, 1),
            (0, 2, 0, 2),
            (0, 1, 0, 2),
            (0, 0, 1, 2),
            (0, 0, 0, 0),
        ] {
            data[DIG..DIG + DIG_STRIDE].copy_from_slice(&[9, nursery, 303, 1]);
            data[STORE..STORE + STORE_STRIDE].copy_from_slice(&[20, annex, 114, priority]);
            for t in [0., 1.5, 3.5, 5., 7.25] {
                let mut scene = std::array::from_fn(|_| Vec::new());
                draw(
                    &mut scene,
                    &data,
                    0,
                    438. + t,
                    Camera::chamber(0, 1.6).frame(438. + t),
                    Some((delivery(returning(26), t), t)),
                    &socket(),
                );
                let workers = scene[WORKER].iter().chain(&scene[LOW]);
                assert_eq!(workers.clone().count(), 12);
                assert_eq!(scene[SPRITES].len(), 12);
                let wall = workers.filter(|m| m[1][2] > 0.6 && m[1][1].abs() < 0.01);
                assert_eq!(wall.clone().count(), 2);
                assert_eq!(wall.filter(|m| m[3][0] < 0.).count(), left);
            }
        }
    }

    #[test]
    fn feeding_needs_a_delivery_and_two_workers_free_after_the_replay() {
        let mut data = [0; HEADER];
        data[4..7].copy_from_slice(&[8, 4, 2]);
        let now = 1100.;
        let parts =
            |groups: &[Vec<Matrix>; MESHES]| [RATION, FLAKE, TIP].map(|slot| groups[slot].len());
        assert_eq!(parts(&capture(&data, 0, now)), [0; 3]);
        data[8] = 1;
        assert_eq!(parts(&capture(&data, 0, now)), [1; 3]);
        for (workers, expected) in [(8, 0), (9, 1)] {
            data[4] = workers;
            let mut groups = std::array::from_fn(|_| Vec::new());
            draw(
                &mut groups,
                &data,
                0,
                now,
                Camera::chamber(0, 1.6).frame(now),
                Some((delivery(returning(5), 0.), 0.)),
                &socket(),
            );
            assert_eq!(parts(&groups), [expected; 3]);
            assert_eq!(groups[SPRITES].len(), workers as usize - 6);
        }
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
        assert_eq!(loads, 1);
        for part in [RATION, FLAKE, TIP] {
            assert_eq!(scene[part].len(), 1);
        }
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
