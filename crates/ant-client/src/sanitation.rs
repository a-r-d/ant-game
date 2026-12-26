//! One disposal run in two cutaway rooms. Newly dug slots open beside
//! the original eight. Reservations and posted scraps share coordinates,
//! so composting one scrap never moves or retargets another.
use super::*;
use ant_protocol::{
    COMPOST_SECONDS, DISPOSAL_HOME, DISPOSE_AGE, WASTE_INITIAL, WASTE_LIMIT, WASTE_WORK,
};
use locomotion::ease;
use nest::{brace, path, walk};

const SIZE: f32 = 0.72;
const DROP: f32 = DISPOSE_AGE as f32;
const HOME: f32 = DISPOSAL_HOME as f32;
const ENTER: f32 = 3.;
const EXIT: f32 = HOME - ENTER;
const HEAP: V = V(0.98, 0., -0.42);
const SILL: V = V(-0.965, 0., -1.49);
const BAY: V = V(-0.965, 0., -2.13);
const PORTAL: V = V(2.05, 0., -1.70);
type Groups = [Vec<Matrix>; MESHES];

#[derive(Clone, Copy)]
struct Station {
    pos: V,
    face: V,
}

impl Station {
    fn shelf(order: u32) -> Self {
        let column = (order % 3) as f32 - 1.;
        Self {
            pos: V(0.93 + 0.41 * column, 0., 0.99 - 0.078 * column),
            face: V(-0.09 * column, 0., -1.).unit(),
        }
    }

    fn pile(slot: u32, order: u32) -> Self {
        if slot > WASTE_INITIAL {
            let i = slot - WASTE_INITIAL - 1;
            let x = (i as f32 - 1.5) * 0.383;
            return Self {
                pos: SILL + V(x, 0., 0.215 + 0.047 * x.abs()),
                face: V(-0.059 * x, 0., -1.).unit(),
            };
        }
        // Alternate sides of the damp toe of the mound. An exposed
        // end of each rib faces out, even when all eight places are full.
        let index = slot.checked_sub(1).unwrap_or(order % WASTE_INITIAL);
        let angle: f32 = [-0.61, 0.28, -1.39, 1.05, -0.18, 0.67, -1., 1.42][index as usize];
        let (s, c) = angle.sin_cos();
        Self {
            pos: HEAP + V(1.40 * s, 0., 1.15 * c),
            face: V(-s, 0., -c).unit(),
        }
    }

    fn at_rest(self, pickup: bool) -> V {
        let (hold, dip) = if pickup { (1., 0.25) } else { (0., 0.30) };
        brace(self.pos, self.face, SIZE, hold, dip).1
    }

    fn route(self, waste: bool, slot: u32) -> [V; 6] {
        if waste && slot > WASTE_INITIAL {
            // Double back into the notch between the arrival arch and
            // the west edge of the old heap, leaving both faces clear.
            [
                V(-2.42, 0., -2.73),
                V(-2.42, 0., -0.54),
                V(-2.25, 0., 0.04),
                V(-1.87, 0., 0.35),
                V(self.pos.0, 0., 0.35),
                self.pos,
            ]
        } else if waste {
            [
                V(-2.42, 0., -2.73),
                V(-2.42, 0., -0.01),
                V(-1.94, 0., 0.94),
                V(-1.15, 0., 1.26),
                V(self.pos.0, 0., 1.31),
                self.pos,
            ]
        } else {
            [
                self.pos,
                // Skirt the comb. The nurses' return aisle runs on the
                // other side of this strip, starting at x = 1.79.
                V(1.34, 0., self.pos.2 - 0.26),
                V(1.36, 0., -0.35),
                V(1.55, 0., -1.10),
                PORTAL,
                PORTAL - Z * 0.81,
            ]
        }
    }
}

fn in_waste(age: f32) -> bool {
    (ENTER..EXIT).contains(&age)
}

fn swivel(face: V, angle: f32) -> V {
    face * angle.cos() + Y.cross(face) * angle.sin()
}

fn turn(face: V, other: V, f: f32) -> V {
    swivel(face, face.cross(other).1.atan2(face.dot(other)) * f)
}

fn husk(id: u32, grip: V, face: V, lift: f32, rock: f32) -> Matrix {
    let variation = noise(id.wrapping_add(491));
    let (s, c) = (0.19 + 0.58 * lift + 0.08 * rock).sin_cos();
    let (r, b) = (0.37 * (variation - 0.5) + 0.18 * rock).sin_cos();
    let axis = face * c + Y * s;
    let up = (Y * c - face * s) * b + Y.cross(face) * r;
    model(
        grip,
        axis,
        up,
        V(0.93 + 0.21 * variation, 1.04, 1.15 + 0.24 * noise(id)),
        0.,
        0.88 + 0.36 * noise(id.wrapping_add(11)),
    )
}

struct Porter {
    ant: Matrix,
    load: Option<Matrix>,
}

fn pose(w: Waste, age: f32) -> Porter {
    let order = w.delivered.saturating_sub(u32::from(age >= DROP));
    let waste = in_waste(age);
    let station = if waste {
        Station::pile(w.job_slot, order)
    } else {
        Station::shelf(order)
    };
    let route = station.route(waste, w.job_slot);
    let Station { pos, face } = station;
    let (ant, bite, lift) = if age < 1. {
        // Move the mandibles to the bare rib before drawing it up.
        let close = ease(age / 0.25);
        let lift = ease((age - 0.25) / 0.34);
        if age < 0.59 {
            let dip = 0.25 * close * (1. - lift) - 0.19 * (PI * lift).sin();
            let (ant, bite) = brace(pos, face, SIZE, close, dip);
            (
                ant,
                if age <= 0.25 {
                    station.at_rest(true)
                } else {
                    bite
                },
                lift,
            )
        } else {
            let f = ease((age - 0.59) / 0.41);
            let (ant, jaw) = walk(
                pos,
                turn(face, (route[1] - pos).unit(), f),
                SIZE,
                2. * f,
                true,
            );
            (ant, jaw, 1.)
        }
    } else if (DROP - 0.55..DROP + 0.27).contains(&age) {
        // Settle the rib into the humus, then lift the empty jaws clear.
        let lower = ease((age - DROP + 0.55) / 0.55);
        let release = ease((age - DROP + 0.23) / 0.23);
        let lift = ease((age - DROP) / 0.27);
        let (ant, jaw) = brace(pos, face, SIZE, 1. - release, 0.30 * (lower - lift));
        (ant, jaw, 1. - lower)
    } else {
        let loaded = age < DROP;
        let (start, duration, reverse) = match (waste, loaded) {
            (false, true) => (1., ENTER - 1., false),
            (true, true) => (ENTER, DROP - 0.55 - ENTER, false),
            (true, false) => (DROP + 0.27, EXIT - DROP - 0.27, true),
            (false, false) => (EXIT, HOME - EXIT, true),
        };
        let t = (age - start) / duration;
        let progress = 0.6 * t + 0.4 * ease(t);
        let (p, tangent, length) = path(&route, if reverse { 1. - progress } else { progress });
        let mut forward = if reverse { tangent * -1. } else { tangent };
        let mut cycles = (length / (SIZE * if loaded { 0.165 } else { 0.22 })).round() * progress;
        if waste && loaded {
            forward = turn(forward, face, ease((t - 0.78) / 0.22));
        } else if waste {
            let f = ease((age - start) / 0.56);
            // Choose the turning side at the rib. If we interpolate to
            // the changing tangent directly, the turn can switch sides
            // halfway through a near half-turn at the first bend.
            let pivot = turn(face, Z, f);
            forward = swivel(pivot, forward.0.atan2(forward.2) * f);
            cycles += 2. * f;
        }
        let (ant, jaw) = walk(p, forward, SIZE, cycles, loaded);
        (ant, jaw, 1.)
    };
    let load = (age < DROP).then(|| {
        let wobble = ease((age - 0.6) * 3.) * ease((DROP - 0.55 - age) * 3.);
        husk(
            w.scrap,
            bite,
            V::from(&ant[2]).unit(),
            lift,
            wobble * (age * 8.).sin(),
        )
    });
    Porter { ant, load }
}

fn add_husk(groups: &mut Groups, scrap: Matrix) {
    groups[HUSK].push(scrap);
    let p = V::from(&scrap[3]) + V::from(&scrap[2]) * 0.13;
    groups[SPRITES].push(model(V(p.0, 0.011, p.2), Z, Y, V(0.21, 1., 0.20), 0., 1.));
}

fn porter(groups: &mut Groups, w: Waste, side: u32, age: f32) {
    let Porter { mut ant, load } = pose(w, age);
    let p = V::from(&ant[3]);
    ant[0][3] = tone(w.ant, side, p);
    groups[WORKER].push(ant);
    groups[SPRITES].push(model(
        p + Y * 0.014,
        V::from(&ant[2]),
        Y,
        V(0.25, 1., 0.36),
        0.,
        1.,
    ));
    if let Some(load) = load {
        add_husk(groups, load);
    }
}

fn tone(id: u32, side: u32, p: V) -> f32 {
    (0.86 + 0.28 * noise(id.wrapping_add(37 * side))) * (0.24 + 0.76 * ease(p.2 + 3.42))
}

fn pending_order(w: Waste) -> u32 {
    let in_transit = w.ant != 0 && w.pending[0] != w.scrap && !w.pile.contains(&w.scrap);
    w.delivered + u32::from(in_transit)
}

pub(super) fn main_room(groups: &mut Groups, w: Waste, side: u32, now: f32) {
    // The right-hand branch mirrors the left garden tunnel. A negative
    // tint tells both vertex programs which wall openings to expose.
    let door = &mut groups[CHAMBER][0][0][3];
    *door = if *door < 0. { -3. } else { -2. };
    groups[WING].push(model(PORTAL, Z, Y, V(0.66, 0.98, 1.5), 0., -1.));
    let age = now - w.since as f32;
    let first = pending_order(w);
    // Before the lift, the reserved scrap is still the FIFO's first entry.
    if w.ant != 0 && age < 1. {
        porter(groups, w, side, age);
    }
    for (i, &id) in w.pending.iter().enumerate() {
        if id != 0 && id != w.scrap {
            let shelf = Station::shelf(first + i as u32);
            add_husk(groups, husk(id, shelf.at_rest(true), shelf.face, 0., 0.));
        }
    }
    if w.ant != 0 && age >= 1. && !in_waste(age) {
        porter(groups, w, side, age);
    }
}

fn excavated(w: Waste, now: f32) -> f32 {
    // Work already includes the current shift. Rewind just its unplayed
    // fraction, keeping both digging faces aligned in the two shaders.
    w.work as f32 - w.crew as f32 * (1. - now.fract())
}

fn excavation(groups: &mut Groups, w: Waste, side: u32, now: f32) {
    let progress = excavated(w, now) / WASTE_WORK as f32;
    let depth = 0.17 + 1.01 * progress;
    groups[HOLLOW][0][3][3] = RECESS as f32;
    groups[HOLLOW][0][1][3] = progress;
    groups[RECESS].push(model(SILL, Z, Y, V(1., 1., depth), RECESS as f32, 1.));
    let wall = SILL - Z * depth;
    let face = nest::excavation::Face::refuse(w.work, w.crew, wall);
    for (lane, &id) in w.digger_ids.iter().take(w.crew as usize).enumerate() {
        let mut ant = face.draw(lane as u32, now.fract(), &mut groups[CLOD]);
        let p = V::from(&ant[3]);
        ant[0][3] = tone(id, side, p);
        groups[WORKER].push(ant);
        groups[SPRITES].push(model(
            p + Z * 0.018,
            V::from(&ant[2]),
            Z,
            V(0.20, 1., 0.31),
            0.,
            1.,
        ));
    }
}

fn humus(groups: &mut Groups, bay: bool, count: u32, arriving: f32, decay: f32) {
    if count == 0 {
        return;
    }
    // The first rib rests directly on the soil. Each mound only starts
    // rising through the ground with further deposits in its own room.
    let (pos, capacity) = if bay {
        (BAY, WASTE_LIMIT - WASTE_INITIAL)
    } else {
        (HEAP, WASTE_INITIAL)
    };
    let fullness = (count as f32 - arriving - decay).max(0.);
    let fill = fullness / capacity as f32;
    let exposed = ease(fullness - 1.);
    let base = pos - Y * (0.05 * (1. - exposed));
    let width = 0.018 + 1.01 * fill;
    let height = 0.012 + 0.87 * fill * fill;
    let scale = if bay {
        V(width * 0.57, height * 0.54, width * 0.39)
    } else {
        V(width, height, width)
    };
    groups[MIDDEN].push(model(base, Z, Y, scale, 0., 0.76 + 0.22 * fill));
    groups[SPRITES].push(model(
        base + Y * 0.012,
        Z,
        Y,
        V(1.64 * scale.0, 1., 1.26 * scale.2),
        0.,
        1.,
    ));
}

pub(super) fn waste_room(groups: &mut Groups, w: Waste, side: u32, now: f32) {
    let count = w.delivered - w.composted;
    let age = now - w.since as f32;
    if count > 0 {
        let extra = w
            .pile_slots
            .iter()
            .filter(|&&slot| slot > WASTE_INITIAL)
            .count() as u32;
        let decay = ease(1. - (w.next_compost as f32 - now) / 2.);
        for (bay, n) in [(false, count - extra), (true, extra)] {
            let arriving = if w.ant != 0 && age >= DROP && (w.job_slot > WASTE_INITIAL) == bay {
                1. - ease((age - DROP) / 0.64)
            } else {
                0.
            };
            let sinking = if (w.pile_slots[0] > WASTE_INITIAL) == bay {
                decay
            } else {
                0.
            };
            humus(groups, bay, n, arriving, sinking);
        }
        // Queue order determines age only. Legacy recordings have zero
        // slot words and retain their original delivery-order rotation.
        let ripeness = 1. - (w.next_compost as f32 - now) / COMPOST_SECONDS as f32;
        for (i, &id) in w.pile.iter().take(count as usize).enumerate() {
            let place = Station::pile(w.pile_slots[i], w.composted + i as u32);
            let mut leaf = husk(id, place.at_rest(false), place.face, 0., 0.);
            let fatigue = ease((count as f32 - 1. - i as f32 + ripeness) / 6.);
            leaf[0][3] *= 1. - 0.46 * fatigue;
            if i == 0 {
                leaf[3][1] -= 0.28 * decay;
            }
            add_husk(groups, leaf);
        }
    }
    if w.ant != 0 && in_waste(age) {
        porter(groups, w, side, age);
    }
    if w.work != 0 {
        excavation(groups, w, side, now);
    }
}

pub(super) fn overview(w: Waste, now: f32, aspect: f32) -> Camera {
    let age = now - w.since as f32;
    let active = if w.ant != 0 && in_waste(age) {
        ease((age - ENTER) / 0.85) * ease((EXIT - age) / 0.85)
    } else {
        0.
    };
    let target = if active > 0. {
        V::from(&pose(w, age).ant[3])
    } else {
        HEAP
    };
    let tall = ease((1.2 - aspect) / 0.72);
    let center = V(0.95, 0.28, -0.08).lerp(target + Y * 0.21, active * (0.45 + 0.32 * tall));
    let old = Camera {
        center,
        yaw: 1.39 + 0.16 * active,
        pitch: 0.39 - 0.13 * active,
        distance: (3.22 / aspect).clamp(3.90, 7.8) + 1.45 * active,
        aspect,
    };
    if w.work == 0 {
        return old;
    }
    // Turn toward the working face as the first clods come off. During
    // the final shifts ease back to show both heaps, including on phones.
    let done = excavated(w, now);
    let pan = ease(done / 8.);
    let open = ease(1. - (WASTE_WORK as f32 - done) / 8.);
    let focus = V(-0.81, 0.51, -1.29).lerp(V(-0.04 + 0.33 * tall, 0.45, -0.93), open);
    let track = active * (0.43 + 0.32 * tall - 0.49 * open * tall);
    let far = (5.25 / aspect).clamp(4.55, 10.41) + 1.23 * active + 2.65 * open * tall;
    let blend = |a: f32, b: f32| a + (b - a) * pan;
    Camera {
        center: center.lerp(focus.lerp(target + Y * 0.25, track), pan),
        yaw: blend(old.yaw, 1.73 - 0.13 * active),
        pitch: blend(old.pitch, 0.28 - 0.11 * tall - 0.065 * active),
        distance: blend(old.distance, far),
        aspect,
    }
}

fn lens(pos: V, yaw: f32, arch: f32, aspect: f32) -> Camera {
    let offset = yaw * (1. - arch);
    let tall = ease((1.15 - aspect) / 0.65);
    Camera {
        center: pos + Y * 0.125 + V(offset.cos(), 0., offset.sin()) * (0.101 * (1. - tall)),
        yaw: PI * 0.5 + offset,
        pitch: 0.59 - 0.375 * arch,
        distance: (1.53 / aspect).clamp(2.04, 3.72) + 0.45 * arch,
        aspect,
    }
}

pub(super) fn collection(w: Waste, id: u32, aspect: f32) -> Camera {
    let slot = w.pending.iter().position(|&i| i == id).unwrap_or(0);
    let point = Station::shelf(pending_order(w) + slot as u32);
    lens(point.pos + point.face * 0.13, -0.72, 0., aspect)
}

pub(super) fn follow(w: Waste, now: f32, aspect: f32) -> (Camera, Room, u32) {
    let age = now - w.since as f32;
    let ant = pose(w, age).ant;
    let p = V::from(&ant[3]);
    let tunnel = (age - ENTER).abs().min((age - EXIT).abs());
    let fade = (1000. * ease(1. - tunnel / 0.37)).round() as u32;
    let room = if in_waste(age) {
        Room::Refuse
    } else {
        Room::Main
    };
    let bay = in_waste(age) && w.job_slot > WASTE_INITIAL;
    let arch = ease((0.5 - p.2) / 2.25) * if bay { ease((-p.0 - 1.6) / 0.72) } else { 1. };
    let yaw = if bay {
        0.20 + 0.23 * ease(1. - (age - DROP).abs() / 1.87)
    } else if in_waste(age) {
        let angle = Station::pile(
            w.job_slot,
            w.delivered.saturating_sub(u32::from(age >= DROP)),
        )
        .face
        .0;
        (0.38 - 1.29 * angle * ease(1. - (age - DROP).abs() / 1.60)).min(0.78)
    } else {
        -0.72 + 0.66 * ease((age - 0.4) / 1.24)
    };
    let reach = 0.13 * ease(1. - (age - DROP).abs() / 1.56) + 0.13 * ease(1. - age / 0.99);
    let camera = lens(p + V::from(&ant[2]).unit() * reach, yaw, arch, aspect);
    (camera, room, fade)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_shelf_and_heap_pairings_keep_the_worker_and_scrap_together() {
        let mut w = sanitation(&[0; HEADER], 0);
        w.ant = 25;
        // First all 24 combinations in archived recordings. Then every
        // shelf and physical slot, including skipped scrap IDs.
        for order in 0..24 + WASTE_LIMIT * 3 {
            w.job_slot = if order < 24 { 0 } else { 1 + (order - 24) / 3 };
            w.scrap = 10 + order;
            w.delivered = order;
            let mut last = pose(w, 0.);
            for frame in 1..=16 * 60 {
                let age = frame as f32 / 60.;
                w.delivered = order + u32::from(age >= DROP);
                let next = pose(w, age);
                assert_eq!(next.load.is_some(), age < DROP);
                if age == ENTER || age == EXIT {
                    assert_eq!(follow(w, age, 1.6).2, 1000);
                } else {
                    let d = V::from(&next.ant[3]) - V::from(&last.ant[3]);
                    let heading = V::from(&next.ant[2])
                        .unit()
                        .dot(V::from(&last.ant[2]).unit());
                    assert!(d.dot(d) < 0.06 * 0.06, "{order} at {age}: {d:?}");
                    assert!(heading > 0.95, "{order} at {age}: {heading}");
                }
                if let Some(load) = next.load {
                    let grip = V::from(&load[3]);
                    let d = grip - V::from(&next.ant[3]);
                    assert!((0.30..0.38).contains(&d.dot(d).sqrt()));
                    if age <= 0.25 || frame == 8 * 60 - 1 {
                        let rest = if age <= 0.25 {
                            Station::shelf(order).at_rest(true)
                        } else {
                            Station::pile(w.job_slot, order).at_rest(false)
                        };
                        let slip = grip - rest;
                        assert!(slip.dot(slip) < 0.001 * 0.001);
                    }
                }
                last = next;
            }
        }
    }

    fn draw(w: Waste, now: f32) -> Groups {
        let mut groups: Groups = std::array::from_fn(|_| Vec::new());
        groups[HOLLOW].push(model(V::default(), Z, Y, V(1., 1., 1.), 0., 1.));
        waste_room(&mut groups, w, 0, now);
        groups
    }

    #[test]
    fn real_diggers_remain_on_the_advancing_face() {
        let mut w = sanitation(&[0; HEADER], 0);
        assert!(draw(w, 0.)[RECESS].is_empty());
        w.crew = 2;
        w.digger_ids = [7, 11];
        for work in (2..=WASTE_WORK).step_by(2) {
            w.work = work;
            let groups = draw(w, 0.37);
            assert_eq!(groups[RECESS].len(), 1);
            assert_eq!(groups[WORKER].len(), 2);
            let wall = &groups[RECESS][0];
            assert_eq!(wall[3][3], RECESS as f32);
            for (i, ant) in groups[WORKER].iter().enumerate() {
                let p = V::from(&ant[3]);
                assert!((p.2 - (wall[3][2] - wall[2][2])).abs() < 0.0001);
                assert_eq!(ant[0][3], tone(w.digger_ids[i], 0, p));
                assert!(ant[1][2] > 0.63);
            }
        }
    }

    #[test]
    fn posting_to_the_recess_survives_composting_and_scrubbing() {
        let mut w = sanitation(&[0; HEADER], 0);
        w.work = WASTE_WORK;
        w.capacity = WASTE_LIMIT;
        w.ant = 16;
        w.since = 2345;
        w.scrap = 53;
        w.job_slot = 9;
        w.delivered = 52;
        w.composted = 44;
        w.next_compost = 2354;
        w.pile[..8].copy_from_slice(&[45, 46, 47, 48, 49, 50, 51, 52]);
        w.pile_slots[..8].copy_from_slice(&[4, 2, 7, 8, 1, 6, 5, 3]);
        let before = draw(w, 2352.999);
        assert_eq!(before[MIDDEN].len(), 1);
        w.delivered += 1;
        w.pile[8] = w.scrap;
        w.pile_slots[8] = w.job_slot;
        let posted = draw(w, 2353.);
        assert_eq!(posted[HUSK].len(), 9);
        assert_eq!(posted[MIDDEN].len(), 2);
        let grip = |groups: &Groups| V::from(&groups[HUSK][8][3]);
        let delta = grip(&posted) - grip(&before);
        assert!(delta.dot(delta) < 1e-8);
        assert!(grip(&posted).2 < SILL.2);
        w.composted += 1;
        w.next_compost += COMPOST_SECONDS;
        w.pile.rotate_left(1);
        w.pile_slots.rotate_left(1);
        let after = draw(w, 2354.);
        assert_eq!(after[HUSK][7][3], posted[HUSK][8][3]);
        assert_eq!(after[RECESS], posted[RECESS]);
    }

    #[test]
    fn pending_and_composting_scraps_keep_their_places_as_the_queue_advances() {
        let mut w = sanitation(&[0; HEADER], 0);
        w.ant = 25;
        w.scrap = 7;
        w.delivered = 4;
        w.pending = [7, 9, 10];
        w.pile[..4].copy_from_slice(&[1, 2, 4, 5]);
        w.next_compost = 27;
        let shelf = pending_order(w) + 1;
        w.pending = [9, 10, 0];
        assert_eq!(pending_order(w), shelf);
        w.pile[4] = w.scrap;
        w.delivered += 1;
        assert_eq!(pending_order(w), shelf);
        let mut before: Groups = std::array::from_fn(|_| Vec::new());
        let mut after: Groups = std::array::from_fn(|_| Vec::new());
        w.ant = 0;
        w.scrap = 0;
        waste_room(&mut before, w, 0, 24.);
        w.composted += 1;
        w.pile.rotate_left(1);
        w.next_compost += COMPOST_SECONDS;
        waste_room(&mut after, w, 0, 27.);
        assert_eq!(before[HUSK].len(), 5);
        assert_eq!(after[HUSK].len(), 4);
        assert!(after[MIDDEN][0][1][1] < before[MIDDEN][0][1][1]);
        for (i, husk) in after[HUSK].iter().enumerate() {
            assert_eq!(husk[3], before[HUSK][i + 1][3]);
        }
    }
}
