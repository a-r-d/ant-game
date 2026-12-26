//! The rendered diggers divide the colony's worker-seconds between three
//! stations. The snapshot includes the last second's work, so play that
//! increment across its fractional frames and hold the pose between shifts.
use super::*;
use ant_protocol::{
    BED_WORK, DIG_CREW, NURSERY_INITIAL, NURSERY_LIMIT, STORE_INITIAL, STORE_LIMIT, STORE_WORK,
};

pub(super) const WORK: u32 = (NURSERY_LIMIT - NURSERY_INITIAL) * BED_WORK;
const PERIOD: f32 = 5.;
const PICK: f32 = 1.32;
const TOSS: f32 = 3.24;
const ONE: V = V(1., 1., 1.);
pub(super) const SILL: V = V(-3.54, 0.28, -1.71);

pub(in crate::scene) struct Face {
    pub bank: f32,
    pub crew: u32,
    work: u32,
    active: u32,
    site: Site,
}

pub(super) const CRADLE: V = V(3.53, 0.14, -1.71);

enum Site {
    Nursery,
    Wing,
    Store,
    Garden,
    Refuse(V),
}

impl Face {
    fn project(work: u32, active: u32, site: Site) -> Self {
        let limit = match site {
            Site::Nursery => WORK,
            Site::Wing => ant_protocol::WING_WORK,
            Site::Store => STORE_WORK,
            Site::Garden => ant_protocol::GARDEN_WORK,
            Site::Refuse(_) => ant_protocol::WASTE_WORK,
        };
        let work = work.min(limit);
        Self {
            bank: 1. - work as f32 / limit as f32,
            crew: 0,
            work,
            active: active.min(DIG_CREW).min(work),
            site,
        }
    }

    // Nursery and pantry draw from one team. If only one site is active,
    // hold the other station there between shifts to avoid flicker. The
    // priority flag only breaks ties when both sites are waiting for work.
    pub fn projects(data: &[u32], side: u32, available: u32) -> [Self; 2] {
        if data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] == 0 {
            return [
                Self::project(WORK, 0, Site::Nursery),
                Self::project(0, 0, Site::Store),
            ];
        }
        let n = DIG + side as usize * DIG_STRIDE;
        let s = STORE + side as usize * STORE_STRIDE;
        let a = WING_WORK_AT + side as usize * WING_STRIDE;
        let mut sites = [
            if data[a] > 0 {
                Self::project(data[a], data[a + 1], Site::Wing)
            } else {
                Self::project(data[n + 2], data[n + 1], Site::Nursery)
            },
            Self::project(data[s + 2], data[s + 1], Site::Store),
        ];
        let priority = usize::from(data[s + 3] != 0);
        let below = data[SECOND_BED + side as usize * SECOND_BED_STRIDE + 1];
        let mut spare = available.min(
            DIG_CREW
                .saturating_sub(below)
                .saturating_sub(sanitation(data, side).crew),
        );
        for i in [priority, 1 - priority] {
            sites[i].crew = sites[i].active.min(spare);
            spare -= sites[i].crew;
        }
        let waiting = |f: &Self| f.work > 0 && f.bank > 0.;
        if let Some(site) = sites.iter_mut().find(|site| site.active > 0) {
            site.crew += spare;
        } else if waiting(&sites[priority]) {
            sites[priority].crew = spare;
        } else if waiting(&sites[1 - priority]) {
            sites[1 - priority].crew = spare;
        }
        sites
    }

    fn wing_depth(&self) -> f32 {
        0.19 + 1.38 * (1. - self.bank)
    }

    pub fn nursery(&self, groups: &mut [Vec<Matrix>; MESHES]) {
        if !matches!(self.site, Site::Wing) {
            groups[CHAMBER][0][2][3] = self.bank;
            return;
        }
        // The main room is already clear. The negative part of the same
        // channel displaces five wall rows behind the new bore.
        groups[CHAMBER][0][2][3] = self.bank - 1.;
        let depth = self.wing_depth();
        groups[WING].push(model(CRADLE, Z, Y, V(1., 1., depth), 0., 1.));
    }

    fn depth(&self) -> f32 {
        0.17 + 1.09 * self.work as f32 / STORE_WORK as f32
    }

    pub fn stock(&self, groups: &mut [Vec<Matrix>; MESHES], queue: u32) {
        if self.work == 0 {
            return;
        }
        groups[CHAMBER][0][3][3] = self.work as f32 / STORE_WORK as f32;
        groups[ANNEX].push(model(SILL, Z, Y, V(1., 1., self.depth()), 0., 1.));
        if self.work < STORE_WORK {
            return;
        }
        for i in 0..queue.min(STORE_LIMIT).saturating_sub(STORE_INITIAL) {
            groups[STORE_LEAF].push(super::stored_leaf(STORE_INITIAL + i));
        }
    }

    pub(super) fn garden(work: u32, active: u32) -> Self {
        let mut face = Self::project(work, active, Site::Garden);
        face.crew = face.active;
        face
    }

    pub(in crate::scene) fn refuse(work: u32, active: u32, wall: V) -> Self {
        let mut face = Self::project(work, active, Site::Refuse(wall));
        face.crew = face.active;
        face
    }

    pub fn draw(&self, i: u32, fraction: f32, clay: &mut Vec<Matrix>) -> Matrix {
        // If both sites are active, each can have only one representative.
        // Use the lane that received the current worker-second.
        let i = if self.crew == 1 && self.active == 1 {
            (self.work - 1) % 2
        } else {
            i
        };
        let clock = |work| ((work + 1 - i) / DIG_CREW) as f32;
        let prev = clock(self.work - self.active);
        let time = prev + fraction * (clock(self.work) - prev);
        let t = (time + i as f32 * 3.91).rem_euclid(PERIOD);
        let sign = if i == 0 { -1. } else { 1. };
        // Match the graded portion of chamber.py and the shader's bank
        // displacement. The local walking plane stands upright on the wall.
        let (origin, target, width) = match self.site {
            Site::Refuse(wall) => (wall, V(wall.0 + sign * 0.71, 0., -1.36), 0.35),
            Site::Garden => (
                V(0.55, 0., -2.06 + 1.98 * self.bank),
                V(0.55 + sign * 1.08, 0., 0.33),
                0.98,
            ),
            Site::Wing => (
                CRADLE - Z * self.wing_depth(),
                CRADLE + V(sign * 0.68, -0.11, 0.18),
                0.5,
            ),
            Site::Store => (
                SILL - Z * self.depth(),
                SILL + V(sign * 0.54, 0., -0.04),
                0.52,
            ),
            Site::Nursery => (
                V(3.53, 0., -1.95 + 0.96 * self.bank),
                V(3.53 + sign * 1.03, 0., -0.67),
                1.,
            ),
        };
        let (ant, jaw) = digger(t, sign, origin);
        // Spoil banks build in the lulls between bites. Vary the placement
        // and size, but keep both footprints off the nurses' round trip.
        for j in 0..9 {
            let seed = 197 * i + 33 * j;
            let age = (time - 3.52 - j as f32 * PERIOD).max(0.);
            if age > 0. {
                let size = (0.039 + noise(seed + 1) * 0.03) * ease(age * 3.);
                let angle = noise(seed + 2) * PI * 2.;
                let axis = swivel(Z, angle);
                let spread = 0.094 * (j as f32).sqrt();
                let center = target + axis * (spread * width) + Y * (size * 0.42);
                clay.push(model(
                    center,
                    axis,
                    Y,
                    ONE * size,
                    0.,
                    0.42 + noise(seed + 3) * 0.44,
                ));
            }
        }
        if (PICK..TOSS + 0.62).contains(&t) {
            let grip = if t < TOSS {
                jaw
            } else {
                digger(TOSS, sign, origin).1
            };
            let size = 0.102 * ease((t - PICK) / 0.29);
            let age = (t - TOSS).max(0.);
            // Loose grains spin out from the pellet. The whole flight fits
            // between integer ticks on *both* shifts, even if work stops.
            let fade = 1. - ease((age - 0.43) / 0.19);
            for (j, radius) in [size, 0.036, 0.021, 0.014].into_iter().enumerate() {
                if (j > 0 && age == 0.) || radius * fade < 0.001 {
                    continue;
                }
                let k = j as f32;
                let scale = radius * fade;
                let rise = 0.79 + 0.11 * k;
                let fall = (age / (0.37 + 0.017 * k)).min(1.);
                let axis = swivel(Z, sign * (age * 11. + k * 2.3));
                let spread = swivel(Z, sign * k * 2.1) * (0.093 * k);
                let end = target + spread * width + Y * (0.67 * scale);
                let center = grip.lerp(end, fall) + Y * (rise * fall * (1. - fall));
                clay.push(model(center, axis, Y, ONE * scale, 0., 1.));
            }
        }
        ant
    }
}

// On the wall local Y points out into the chamber and -Z points up.
fn upright(p: V) -> V {
    V(p.0, -p.2, p.1)
}

fn digger(t: f32, side: f32, origin: V) -> (Matrix, V) {
    let size = 0.66 + side * 0.02;
    let turn = ease((t - 2.22) / 0.75) - ease((t - 3.73) / 0.96);
    let back = ease((t - 1.91) / 0.73) - ease((t - 4.17) / 0.83);
    let press = ease(t / 0.48) * (1. - ease((t - 1.56) / 0.35));
    let searching = 0.24 * side * (t * (2. * PI / PERIOD) + side).cos() - 0.16;
    let pivot = side * (turn * 1.95 + 0.15 * press * (t * 9.).sin()) + searching * (1. - turn);
    let pos = V(
        origin.0 + side * 0.4,
        origin.2,
        -origin.1 - 0.71 + side * 0.033 + 0.17 * back,
    );
    let forward = V(pivot.sin(), 0., -pivot.cos());
    let grip = ease((t - 1.18) / 0.34) - ease((t - 3.12) / 0.24);
    let (mut m, jaw) = if (1.91..2.97).contains(&t) || t >= 3.73 {
        walk(pos, forward, size, 2. * turn + 2. * back, t < TOSS)
    } else {
        // Rake three times. Break the last pellet free and pull the head
        // away from the clay before the steps around each turning point.
        let gnaw = press * (0.5 + 0.5 * (13. * t).sin());
        let hold = grip + (1. - grip) * 0.33 * gnaw;
        let lift = (PI * ease((t - 2.97) / 0.54)).sin();
        let dip = press * (0.29 + 0.14 * gnaw) - 0.31 * lift;
        brace(pos, forward, size, hold, dip)
    };
    for axis in &mut m {
        *axis = upright(V::from(axis)).col(axis[3]);
    }
    (m, upright(jaw))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn site(work: u32, active: u32) -> Face {
        let mut data = [0; HEADER];
        data[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        data[DIG + 1] = active;
        data[DIG + 2] = work;
        let [nursery, _] = Face::projects(&data, 0, 2);
        nursery
    }

    #[test]
    fn stopping_between_shifts_never_suspends_clay_in_midair() {
        for work in 1..WORK {
            let paused = site(work, 0);
            assert_eq!(paused.crew, 2);
            for lane in 0..2 {
                let mut clods = Vec::new();
                let ant = paused.draw(lane, 0., &mut clods);
                for active in 0..=work.min(2) {
                    // Skip to the end of the most recent assignment. This
                    // must agree with replaying the same snapshot at rest.
                    let mut held = Vec::new();
                    let end = site(work, active).draw(lane, 1., &mut held);
                    assert_eq!(ant, end);
                    assert_eq!(clods, held);
                }
                let head = V::from(&ant[3]) + V::from(&ant[2]) * 0.47;
                for m in clods {
                    let p = V::from(&m[3]);
                    if p.1 > 0.15 {
                        let gap = p - head;
                        assert!(gap.dot(gap) < 0.145_f32.powi(2), "work {work}, {p:?}");
                    }
                }
            }
        }
    }

    #[test]
    fn both_diggers_keep_their_footing_through_pickup_turn_and_throw() {
        let mut airborne = [false; 2];
        for work in (2..=WORK).step_by(2) {
            for lane in 0..2 {
                let site = site(work, 2);
                let wall = -1.95 + 0.96 * site.bank;
                let mut previous = site.draw(lane, 0., &mut Vec::new());
                for frame in 1..=60 {
                    let mut clods = Vec::new();
                    let m = site.draw(lane, frame as f32 / 60., &mut clods);
                    let delta = V::from(&m[3]) - V::from(&previous[3]);
                    assert!(delta.dot(delta) < 0.011_f32.powi(2));
                    assert!(V::from(&m[2]).dot(V::from(&previous[2])) > 0.39);
                    assert_eq!(m[3][2], wall);
                    assert!(m[1][2] > 0.63);
                    previous = m;
                    for clay in clods {
                        let p = V::from(&clay[3]);
                        assert!(p.1 >= 0. && p.2 > wall - 0.04, "{p:?}");
                        airborne[lane as usize] |= p.1 > 0.15 && p.2 > wall + 0.22;
                    }
                }
            }
        }
        assert_eq!(airborne, [true, true]);
    }
}
