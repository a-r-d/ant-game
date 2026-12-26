//! A real cutting stays in its slot for the first second. During
//! pickup the worker rotates this same mesh about a point on its rim.
//! All phases and room crossings come from the assignment's start time.
use super::*;
use ant_protocol::{STORE_INITIAL, home_age, press_age, return_age};

const ENTRANCE: V = V(-2.05, 0., -1.70);
const CROSS: f32 = 3.;
const BACK: f32 = 10.;

pub(super) fn portal(batches: &mut [Vec<Matrix>; MESHES]) {
    // Recess the main wall and darken the end of this particular bore.
    batches[CHAMBER][0][0][3] = -1.;
    if let Some(pantry) = batches[ANNEX].first_mut() {
        pantry[1][3] = 1.;
    }
    batches[WING].push(model(ENTRANCE, Z, Y, V(0.66, 0.98, 1.5), 0., -1.));
}

struct Visit {
    age: f32,
    bed: u32,
    slot: u32,
    size: f32,
    variation: f32,
}

struct Pose {
    ant: Matrix,
    leaf: Option<Matrix>,
}

impl Visit {
    fn new([id, cut, slot, bed, since]: [u32; 5], now: f32) -> Self {
        Self {
            age: (now - since as f32).max(0.),
            bed,
            slot,
            size: 0.66 + 0.08 * noise(id.wrapping_add(171)),
            variation: noise(cut),
        }
    }

    fn annex(&self) -> bool {
        self.bed == 1 && (CROSS..BACK).contains(&self.age)
    }

    // The front of each comb stays accessible as its mass grows. Leave
    // room for a final step forward while the mandibles fold in the rim.
    fn stop(&self, garden: f32) -> V {
        let (x, z) = if self.bed == 0 {
            (-0.36 + 0.09 * self.variation, FUNGUS.2 + 0.90 * garden)
        } else {
            (0.38 + 0.12 * self.variation, 0.13)
        };
        V(x, 0., z + 0.471 * self.size + 0.17)
    }

    // The same trip passes through a low tunnel in each cutaway. Use
    // opposite sides of the road on the unloaded return.
    fn loaded(&self, start: V, stop: V) -> [V; 6] {
        if self.annex() {
            return [
                V(-2.17, 0., -2.35),
                V(-2.17, 0., 0.37),
                V(-1.72, 0., 0.99),
                V(-0.62, 0., 1.00),
                V(stop.0, 0., 1.07),
                stop,
            ];
        }
        let upper = self.slot >= STORE_INITIAL;
        let elbow = if upper {
            V(-2.70, 0., -0.92)
        } else {
            V(-2.80, 0., 0.69)
        };
        if self.bed == 1 {
            return [
                start,
                elbow,
                V(-2.43, 0., if upper { -1.11 } else { 0.08 }),
                V(-2.30, 0., -1.42),
                ENTRANCE + V(-0.17, 0., -0.21),
                ENTRANCE + V(-0.17, 0., -0.84),
            ];
        }
        [
            start,
            if upper {
                elbow
            } else {
                V(start.0 + 0.23, 0., 1.02)
            },
            V(-2.20, 0., if upper { 0.64 } else { 0.98 }),
            V(-1.63, 0., 0.91),
            V(stop.0, 0., 1.04),
            stop,
        ]
    }

    fn empty(&self, stop: V) -> [V; 6] {
        if self.annex() {
            [
                stop,
                V(stop.0 + 0.24, 0., 1.22),
                V(-0.28, 0., 1.54),
                V(-1.84, 0., 1.48),
                V(-2.57, 0., 0.38),
                V(-2.57, 0., -2.35),
            ]
        } else if self.bed == 1 {
            [
                ENTRANCE + V(0.16, 0., -0.84),
                ENTRANCE + V(0.16, 0., -0.18),
                V(-1.94, 0., -1.29),
                V(-2.05, 0., -0.87),
                V(-2.02, 0., -0.44),
                V(-1.91, 0., 0.06),
            ]
        } else {
            [
                stop,
                V(stop.0 + 0.34, 0., 1.24),
                V(-0.77, 0., 1.54),
                V(-1.83, 0., 1.56),
                V(-3.82, 0., 1.52),
                V(-4.12 - 0.42 * self.variation, 0., 1.18),
            ]
        }
    }

    fn pose(&self, garden: f32) -> Pose {
        let stop = self.stop(garden);
        let press = press_age(self.bed) as f32;
        let release = return_age(self.bed) as f32;
        let t = self.age;
        if t >= release {
            let (from, to) = if self.annex() {
                (release, BACK)
            } else {
                (
                    if self.bed == 0 { release } else { BACK },
                    home_age(self.bed) as f32,
                )
            };
            let lane = self.empty(stop);
            // Take a short step backwards before turning to walk home.
            let spin = if from == release {
                ease((t - from) / 0.49)
            } else {
                1.
            };
            let (ant, _) = stride(&lane, (t - from) / (to - from), self.size, Some(spin));
            return Pose { ant, leaf: None };
        }

        let blade = Blade::from_slot(self.slot);
        let (ant, jaw, tilt, roll, scale) = if t < press {
            let upper = self.slot >= STORE_INITIAL;
            let (start, dip) = blade.stance(self.size, upper);
            let launch = V(
                start.0 + 0.06,
                0.,
                if upper { -1.26 } else { start.2 + 0.22 },
            );
            let lane = self.loaded(launch, stop);
            if t < 1. {
                let close = ease(t / 0.25);
                let lift = ease((t - 0.25) / 0.36);
                let turn = ease((t - 0.45) / 0.55);
                let face = blade.face;
                let heading = (lane[1] - lane[0]).unit();
                let angle = face.cross(heading).1.atan2(face.dot(heading));
                let retreat = ease((t - 0.41) / 0.59);
                let mut pos = start.lerp(launch, retreat);
                if upper {
                    pos.1 = pos.1.max(excavation::SILL.1 * ease((-pos.2 - 1.32) / 0.47));
                }
                let dip = dip * close * (1. - lift) - 0.25 * (PI * lift).sin();
                let face = swivel(face, angle * turn);
                let (ant, jaw) = if t < 0.61 {
                    brace(pos, face, self.size, close, dip)
                } else {
                    let steps = if upper { 6. } else { 3. };
                    walk(pos, face, self.size, steps * ease((t - 0.61) / 0.39), true)
                };
                if t <= 0.25 {
                    return Pose {
                        ant,
                        leaf: Some(blade.stored),
                    };
                }
                (ant, jaw, 1.15 * lift, 0.22 * lift, 1.)
            } else {
                let (from, to) = if self.bed == 0 {
                    (1., press)
                } else if self.annex() {
                    (CROSS, press)
                } else {
                    (1., CROSS)
                };
                let (ant, jaw) = stride(&lane, (t - from) / (to - from), self.size, None);
                let weight = ease((t - 1.) * 3.) * ease((press - t) * 3.);
                let sway = weight * (t * 8.7 + self.variation * PI).sin();
                let lift = ease((t - press + 0.43) / 0.43);
                (
                    ant,
                    jaw,
                    1.15 + 0.07 * sway + 0.45 * lift,
                    0.22 + 0.16 * sway,
                    1.,
                )
            }
        } else {
            let age = t - press;
            let fold = ease((age - 0.28) / 0.59);
            let sink = ease((age - 0.16) / 0.68);
            let release = ease((age - 0.69) / 0.31);
            let push = (sink - release) * 0.17;
            let dip = -0.13 * (PI * fold).sin() + 0.082 * (PI * sink).sin();
            let (ant, jaw) = brace(stop - Z * push, Z * -1., self.size, 1. - release, dip);
            (
                ant,
                jaw,
                1.60 - 1.54 * fold,
                0.22 * (1. - fold),
                1. - ease((age - 0.31) / 0.69),
            )
        };
        // Cant the load to clear the arch. As she steps out, her face
        // and antennae appear from behind the broad side of the blade.
        let arc = if self.annex() {
            ease((4.77 - t) / 1.15)
        } else {
            0.
        };
        let forward = swivel(V::from(&ant[2]).unit(), arc * 0.89);
        let leaf = blade.carry(jaw, forward, tilt - 0.39 * arc, roll, scale);
        Pose {
            ant,
            leaf: Some(leaf),
        }
    }
}

fn stride(lane: &[V; 6], t: f32, size: f32, returning: Option<f32>) -> (Matrix, V) {
    let progress = 0.55 * t + 0.45 * ease(t);
    let (p, mut face, length) = path(lane, progress);
    let mut cycles =
        (length / (size * if returning.is_some() { 0.22 } else { 0.165 })).round() * progress;
    if let Some(turn) = returning {
        let angle = face.0.atan2(-face.2);
        face = swivel(face, angle * (1. - turn));
        cycles += 2. * turn;
    }
    walk(p, face, size, cycles, returning.is_none())
}

// Store_leaf has two distinct ragged edges. Use the actual vertex
// nearest the worker in the middle row of tools/blender/bake/annex.py.
struct Blade {
    stored: Matrix,
    rim: V,
    face: V,
    sign: f32,
}

impl Blade {
    fn from_slot(slot: u32) -> Self {
        let stored = stored_leaf(slot);
        let sign = stored[2][2].signum();
        let face = V::from(&stored[2]).unit() * -sign;
        let rim = if sign > 0. {
            V(-0.01092548, 0.0391097, 0.1881927)
        } else {
            V(0.07863596, 0.0588257, -0.18698285)
        };
        Self {
            stored,
            rim,
            face,
            sign,
        }
    }

    fn offset(&self, model: &Matrix) -> V {
        V::from(&model[0]) * self.rim.0
            + V::from(&model[1]) * self.rim.1
            + V::from(&model[2]) * self.rim.2
    }

    fn stance(&self, size: f32, upper: bool) -> (V, f32) {
        let target = V::from(&self.stored[3]) + self.offset(&self.stored);
        let base = if upper { excavation::SILL.1 } else { 0. };
        let dip = ((0.137 - (target.1 - base) / size) / 0.32).clamp(-0.44, 0.26);
        let (_, reach) = brace(V::default(), self.face, size, 1., dip);
        (target - reach, dip)
    }

    fn carry(&self, jaw: V, face: V, tilt: f32, roll: f32, scale: f32) -> Matrix {
        let (s, c) = tilt.sin_cos();
        let (r, b) = roll.sin_cos();
        let axis = (face * c + Y * s) * -self.sign;
        let up = (Y * c - face * s) * b + Y.cross(face) * r;
        let size = V::from(&self.stored[1]).1 * scale;
        let mut leaf = model(jaw, axis, up, V(size, size, size), 0., self.stored[0][3]);
        leaf[3] = (jaw - self.offset(&leaf)).col(0.);
        leaf
    }
}

pub(super) fn draw(
    groups: &mut [Vec<Matrix>; MESHES],
    data: &[u32],
    side: u32,
    now: f32,
    annex: bool,
    garden: f32,
) {
    for &row in cultivation(data, side) {
        let visit = Visit::new(row, now);
        if visit.annex() != annex {
            continue;
        }
        let Pose { mut ant, leaf } = visit.pose(garden);
        let pos = V::from(&ant[3]);
        ant[0][3] = (0.86 + 0.28 * noise(row[0].wrapping_add(37 * side)))
            * (0.24 + 0.76 * ease(pos.2 + 3.42));
        groups[WORKER].push(ant);
        groups[SPRITES].push(model(
            pos + Y * 0.014,
            V::from(&ant[2]),
            Y,
            V(0.36, 1., 0.54) * visit.size,
            0.,
            1.,
        ));
        if let Some(leaf) = leaf {
            groups[STORE_LEAF].push(leaf);
        }
    }
}

pub(in crate::scene) fn follow(row: [u32; 5], now: f32, aspect: f32) -> (Camera, bool, u32) {
    let visit = Visit::new(row, now);
    let t = visit.age;
    let ant = visit.pose(0.9).ant;
    let p = V::from(&ant[3]);
    let tall = ease((1.18 - aspect) / 0.65);
    let press = press_age(visit.bed) as f32;
    let handle = ease(t / 0.73);
    let contact = ease((t - press + 1.24) / 1.24) * ease((press + 1.8 - t) / 0.80);
    let upper = visit.slot >= STORE_INITIAL;
    let tunnel = if visit.bed == 1 {
        (t - CROSS).abs().min((t - BACK).abs())
    } else {
        10.
    };
    let approach = ease(1. - tunnel / 1.05);
    let shadow = (1000. * ease(1. - tunnel / 0.38)).round() as u32;
    // Look across the jaw as the ant emerges. A head-on lens sees
    // only the broad green blade for most of the first step.
    let entering = visit.annex() && t < press;
    let portal_yaw = if entering { 0.34 } else { -0.22 };
    // Stay to the right of loads coming down the left gallery.
    let pan = if upper {
        ease((t - 0.84) / 0.79)
    } else {
        handle
    };
    let offset =
        (0.42 - 0.97 * (1. - pan) + 0.32 * contact) * (1. - approach) + portal_yaw * approach;
    let center = p
        + Y * (0.128 + 0.069 * handle - 0.055 * contact)
        + V(offset.cos(), 0., offset.sin()) * (0.145 * (1. - tall))
        - Z * (0.13 * (1. - handle + contact));
    let lens = Camera {
        center,
        distance: (1.46 / aspect).clamp(2.19, 3.89) + 0.24 * handle - 0.36 * contact,
        yaw: PI * 0.5 + offset,
        pitch: 0.52 + 0.18 * (1. - handle)
            - (if entering { 0.19 } else { 0.30 }) * approach
            - if upper { 0.13 * (1. - handle) } else { 0. },
        aspect,
    };
    (lens, visit.annex(), shadow)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn jaw(ant: &Matrix) -> V {
        // Loaded gait moves the grip slightly from side to side.
        let (y, z) = if ant[3][3] >= 64. {
            let hold = ant[3][3] - 64.;
            let (s, c) = ant[2][3].sin_cos();
            let y = 0.158 - 0.021 * hold - 0.202;
            let z = 0.473 - 0.002 * hold - 0.149;
            (0.202 + y * c - z * s, 0.149 + z * c + y * s)
        } else {
            (0.137, 0.471)
        };
        V::from(&ant[3]) + V::from(&ant[1]) * y + V::from(&ant[2]) * z
    }

    #[test]
    fn the_same_rim_stays_in_the_jaws_from_each_slot_to_each_bed() {
        for slot in 0..ant_protocol::STORE_LIMIT {
            let blade = Blade::from_slot(slot);
            for bed in [0, 1] {
                let job = [19, slot + 1, slot, bed, 0];
                let mut previous = None;
                for step in 0..60 * home_age(bed) {
                    let t = step as f32 / 60.;
                    let visit = Visit::new(job, t);
                    let Pose { ant, leaf } =
                        visit.pose(if slot.is_multiple_of(2) { 0.8 } else { 1. });
                    assert!(ant.iter().flatten().all(|v| v.is_finite()));
                    let pos = V::from(&ant[3]);
                    if let Some((room, last)) = previous
                        && room == visit.annex()
                    {
                        let delta = pos - last;
                        assert!(
                            delta.dot(delta) < 0.064 * 0.064,
                            "slot {slot}, bed {bed} at {t}"
                        );
                    }
                    previous = Some((visit.annex(), pos));
                    assert_eq!(leaf.is_some(), step < 60 * return_age(bed));
                    if let Some(leaf) = leaf {
                        if step <= 15 {
                            assert_eq!(leaf, stored_leaf(slot));
                        }
                        if step >= 15 {
                            let delta = jaw(&ant) - (V::from(&leaf[3]) + blade.offset(&leaf));
                            assert!(
                                delta.dot(delta) < 0.014 * 0.014,
                                "slot {slot}, bed {bed} at {t}"
                            );
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn the_covered_crossings_keep_the_worker_in_exactly_one_room() {
        let mut data = [0; HEADER];
        let n = CULTIVATE_AT + SLOT_COUNT;
        let row = [6, 104, 21, 1, 476];
        data[n] = 1;
        data[n + 1..n + 6].copy_from_slice(&row);
        for age in [0., 2.99, 3., 3.1, 6.5, 7., 9.99, 10., 11.99] {
            let now = 476. + age;
            let (_, room, shade) = follow(row, now, 0.46);
            assert_eq!(room, (3.0..10.).contains(&age));
            if age == 3. || age == 10. {
                assert_eq!(shade, 1000);
            }
            for annex in [false, true] {
                let mut batches = std::array::from_fn(|_| Vec::new());
                draw(&mut batches, &data, 0, now, annex, 1.);
                assert_eq!(batches[WORKER].len(), usize::from(annex == room));
                assert_eq!(
                    batches[STORE_LEAF].len(),
                    usize::from(annex == room && age < 7.)
                );
            }
        }
    }
}
