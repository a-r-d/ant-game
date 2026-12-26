//! One disposal run in two cutaway rooms. Address the three pickup
//! positions and eight heap positions by delivery order. When the oldest
//! scrap composts, its neighbors retain both their identity and their grip.
use super::*;
use ant_protocol::{COMPOST_SECONDS, DISPOSAL_HOME, DISPOSE_AGE};
use locomotion::ease;
use nest::{brace, path, walk};

const SIZE: f32 = 0.72;
const DROP: f32 = DISPOSE_AGE as f32;
const HOME: f32 = DISPOSAL_HOME as f32;
const ENTER: f32 = 3.;
const EXIT: f32 = HOME - ENTER;
const HEAP: V = V(0.98, 0., -0.42);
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

    fn pile(order: u32) -> Self {
        // Alternate sides of the damp toe of the mound. An exposed
        // end of each rib faces out, even when all eight places are full.
        let angle: f32 = [-0.61, 0.28, -1.39, 1.05, -0.18, 0.67, -1., 1.42][order as usize % 8];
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

    fn route(self, waste: bool) -> [V; 6] {
        if waste {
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
        Station::pile(order)
    } else {
        Station::shelf(order)
    };
    let route = station.route(waste);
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
    ant[0][3] =
        (0.86 + 0.28 * noise(w.ant.wrapping_add(37 * side))) * (0.24 + 0.76 * ease(p.2 + 3.42));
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

pub(super) fn waste_room(groups: &mut Groups, w: Waste, side: u32, now: f32) {
    let count = (w.delivered - w.composted) as f32;
    if count > 0. {
        let age = now - w.since as f32;
        let arriving = if w.ant != 0 && age >= DROP {
            1. - ease((age - DROP) / 0.64)
        } else {
            0.
        };
        let decay = ease(1. - (w.next_compost as f32 - now) / 2.);
        // The first rib rests directly on the soil. A shared mound
        // only starts rising through the ground with further deposits.
        let fill = (count - arriving - decay).max(0.) / 8.;
        let exposed = ease(fill * 8. - 1.);
        let base = HEAP - Y * (0.05 * (1. - exposed));
        let width = 0.018 + 1.01 * fill;
        let scale = V(width, 0.012 + 0.87 * fill * fill, width);
        groups[MIDDEN].push(model(base, Z, Y, scale, 0., 0.76 + 0.22 * fill));
        groups[SPRITES].push(model(
            base + Y * 0.012,
            Z,
            Y,
            V(1.64 * scale.0, 1., 1.26 * scale.2),
            0.,
            1.,
        ));
        for (i, &id) in w.pile.iter().take_while(|&&id| id != 0).enumerate() {
            let place = Station::pile(w.composted + i as u32);
            let mut leaf = husk(id, place.at_rest(false), place.face, 0., 0.);
            // The oldest ribs soften and darken before collapsing.
            let age = 1. - (w.next_compost as f32 - now) / COMPOST_SECONDS as f32;
            let fatigue = ease((count - 1. - i as f32 + age) / 6.);
            leaf[0][3] *= 1. - 0.46 * fatigue;
            if i == 0 {
                leaf[3][1] -= 0.28 * decay;
            }
            add_husk(groups, leaf);
        }
    }
    let age = now - w.since as f32;
    if w.ant != 0 && in_waste(age) {
        porter(groups, w, side, age);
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
    Camera {
        center,
        yaw: 1.39 + 0.16 * active,
        pitch: 0.39 - 0.13 * active,
        distance: (3.22 / aspect).clamp(3.90, 7.8) + 1.45 * active,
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
    let arch = ease((0.5 - p.2) / 2.25);
    let yaw = if in_waste(age) {
        let angle = Station::pile(w.delivered.saturating_sub(u32::from(age >= DROP)))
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
        // Include skipped scrap IDs. Positions follow delivery order.
        for order in 0..24 {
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
                            Station::pile(order).at_rest(false)
                        };
                        let slip = grip - rest;
                        assert!(slip.dot(slip) < 0.001 * 0.001);
                    }
                }
                last = next;
            }
        }
    }

    #[test]
    fn pending_and_composting_scraps_keep_their_places_as_the_queue_advances() {
        let mut w = sanitation(&[0; HEADER], 0);
        w.ant = 25;
        w.scrap = 7;
        w.delivered = 4;
        w.pending = [7, 9, 10];
        w.pile = [1, 2, 4, 5, 0, 0, 0, 0];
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
