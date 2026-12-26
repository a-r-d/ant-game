//! Match a surface trip to its continuing indoor assignment. Older fixed
//! scenes keep the single-carrier replay for their original timelines.
use super::*;
use locomotion::ease;
use nest::transport;
use std::f32::consts::TAU;

// Reconstruct the original ant at the mouth even on a direct visit to
// the store, with no earlier camera position or rendered frame required.
fn courier(lanes: &[f32], data: &[u32], side: u32, i: usize, now: f32) -> (Walker, f32) {
    let rows = passengers(data, side);
    let [id, patch, depart, arrive, stage, since, slot] = rows[i];
    let mut source = walker(lanes, &[side, id, patch, 0, depart, arrive], arrive as f32);
    harvest::assign(&mut source, data);
    let age = now - since as f32;
    let ahead = transport::ahead(rows, i, now);
    (transport::pose(source, stage, age, ahead, slot), age)
}

fn find_carrier(data: &[u32], side: u32, source: Walker) -> Option<usize> {
    passengers(data, side).iter().position(|r| {
        r[0] == source.id && r[1] == source.patch && r[2] == source.depart && r[3] == source.arrive
    })
}

#[derive(Clone, Copy)]
pub(super) struct Approach {
    source: Walker,
    side: u32,
    delivered: u32,
    start: Camera,
    pub(super) follow_center: V,
}

impl Approach {
    fn count(side: u32, patch: u32, data: &[u32]) -> u32 {
        data[REPORTS
            + REPORT * side as usize
            + REPORT_SUMMARY
            + PATCH_REPORT * (patch as usize - 1)
            + 3]
    }

    // Get above the near bank and behind the load before reaching the
    // mound. Keep the entrance in sight through the turn, even in portrait.
    fn frame(&self, camera: &mut Camera, now: f32, manual_lens: bool) -> u32 {
        let pos = self.source.pos;
        let turn = ease((-pos.2 - 3.) / 9.);
        let descend = ease((-pos.2 - 11.3) / 3.6);
        let arc = (2.28 - self.start.yaw + PI).rem_euclid(TAU) - PI + 0.48 * descend;
        let narrow = ease((1. - camera.aspect) / 0.58);
        let distance = 6.25 + 0.78 * narrow - (1.35 - 0.52 * narrow) * descend;
        if !manual_lens {
            camera.yaw = self.start.yaw + arc * turn;
            camera.pitch = self.start.pitch + (0.72 + 0.20 * descend - self.start.pitch) * turn;
            camera.distance = self.start.distance + (distance - self.start.distance) * turn;
        }
        let aim = pos + V(0., 0.53 - 0.17 * descend, -0.65 + 0.28 * descend);
        camera.center = camera.center.lerp(aim, turn);
        let remaining = self.source.arrive as f32 - now;
        (1000. * ease((0.59 - remaining) / 0.48)).round() as u32
    }
}

pub(super) struct Delivery {
    source: Walker,
    elapsed: f32,
    clock: f32,
}

impl Delivery {
    // The left gallery faces the cutaway. Follow it down to the cache,
    // leaving room on the leading side for the blade to rotate off the jaw.
    fn camera(&self, w: Walker, aspect: f32) -> Camera {
        let t = self.elapsed;
        let run = ease(t / 4.);
        let land = ease((t - 3.15) / 2.95);
        let settle = ease((t - nest::DELIVERY) / 2.6);
        let narrow = ease((1. - aspect) / 0.58);
        let from = Camera {
            center: w.pos
                + V(
                    -0.19 + (0.59 + 0.28 * narrow) * land,
                    0.59 - 0.25 * land,
                    0.25,
                ),
            yaw: 1.33 + 0.25 * run + 0.24 * land,
            distance: 4.9 + (0.62 + 1.9 * ease((t - 2.6) / 2.)) * narrow + 0.82 * (PI * run).sin(),
            pitch: 0.15 + 0.14 * run + 0.19 * (1. - ease(t / 1.4)),
            aspect,
        };
        let mut to = Camera::chamber(1, aspect);
        to.center = to.center.lerp(V(-3.59, 0.43, -0.51), narrow);
        to.distance += 2.93 * narrow;
        Camera {
            center: from.center.lerp(to.center, settle),
            yaw: from.yaw + (to.yaw - from.yaw) * settle,
            pitch: from.pitch + (to.pitch - from.pitch) * settle,
            distance: from.distance + (to.distance - from.distance) * settle,
            aspect,
        }
    }
}

impl Scene {
    pub(super) fn approach(&mut self, now: f32) {
        let Some(&w) = self.walkers.iter().find(|w| {
            w.id == self.selected && w.loaded && (self.input[INTERIOR] != 0 || w.pos.2 < -3.)
        }) else {
            self.approach = None;
            return;
        };
        let start = self
            .approach
            .filter(|a| a.source.id == w.id && a.source.depart == w.depart)
            .map_or(self.camera, |a| a.start);
        let approach = Approach {
            source: w,
            side: self.side,
            start,
            follow_center: self.camera.center,
            delivered: Approach::count(self.side, w.patch, &self.input),
        };
        self.status[7] = approach.frame(&mut self.camera, now, self.manual_lens);
        self.approach = Some(approach);
    }

    // Check before searching the next packet by worker ID. The same ant
    // can be dispatched again on the very tick she returns with this leaf.
    pub(super) fn arrive(&mut self, now: f32) {
        let Some(a) = self.approach else { return };
        if self.input[SECONDS] < a.source.arrive {
            return;
        }
        self.approach = None;
        if self.side != a.side || self.selected != a.source.id {
            return;
        }
        let entered = if self.input[INTERIOR] != 0 {
            find_carrier(&self.input, a.side, a.source).is_some()
        } else {
            Approach::count(a.side, a.source.patch, &self.input) > a.delivered
        };
        if !entered {
            self.selected = 0;
            self.auto = false;
            return;
        }
        self.surface = Some(Camera {
            aspect: self.camera.aspect,
            yaw: 2.28,
            pitch: 0.65,
            distance: 6.25,
            ..Camera::destination(0)
        });
        self.auto = false;
        self.fit_chamber = None;
        self.delivery = Some(Delivery {
            source: a.source,
            elapsed: 0.,
            clock: now,
        });
        if let Some(tour) = &mut self.tour {
            tour.transition(Shot::Delivery, self.camera);
        }
    }

    // A transit keeps its original identity through the return leg, even
    // when another worker deposits on the same tick. The camera never
    // advances the queue and an expired job cannot start another replay.
    fn follow_carrier(&mut self, now: f32, shade: &mut u32) -> [u32; 3] {
        let Some(ref d) = self.delivery else {
            return [0; 3];
        };
        let Some(i) =
            find_carrier(&self.input, self.side, d.source).filter(|_| self.selected == d.source.id)
        else {
            self.delivery = None;
            self.selected = 0;
            self.fit_chamber = Some(1);
            self.camera = self.bed_camera(1);
            if let Some(tour) = &mut self.tour {
                tour.transition(
                    Shot::Garden {
                        from_surface: false,
                    },
                    self.camera,
                );
            }
            return [0; 3];
        };
        let (w, age) = courier(&self.lanes, &self.input, self.side, i, now);
        let stage = passengers(&self.input, self.side)[i][4];
        let elapsed = now - w.arrive as f32;
        let narrow = ease((1. - self.camera.aspect) / 0.56);
        let down = ease(elapsed / 3.);
        let settle = if stage == RETURN {
            ease((age - 1.3) / 3.7)
        } else {
            0.
        };
        let to = self.bed_camera(1);
        let aim = V(w.pos.0, w.pos.1, w.pos.2.max(-2.7))
            + V(0.19 + 0.21 * down, 0.54 - 0.13 * down, 0.25);
        self.camera = Camera {
            center: aim.lerp(to.center, settle),
            yaw: (1.47 + 0.19 * down) * (1. - settle) + to.yaw * settle,
            distance: (4.97 + 1.45 * narrow + 0.48 * down) * (1. - settle) + to.distance * settle,
            pitch: (0.23 + 0.08 * down) * (1. - settle) + to.pitch * settle,
            aspect: self.camera.aspect,
        };
        *shade = (1000. * (1. - ease(elapsed / 0.54))).round() as u32;
        [w.id, w.patch, u32::from(stage != RETURN)]
    }

    // Once the worker lifts a cutting, a new leaf can occupy its old
    // slot immediately. Keep following the assignment by deposit number.
    fn follow_crop(&mut self, id: u32, now: f32, shade: &mut u32) {
        if let Some(&row) = cultivation(&self.input, self.side)
            .iter()
            .find(|r| r[1] == id)
        {
            let (camera, annex, fade) = nest::cultivation::follow(row, now, self.camera.aspect);
            self.camera = camera;
            self.room = if annex { Room::Annex } else { Room::Main };
            *shade = fade;
        } else {
            self.room = Room::Main;
            self.camera = self.bed_camera(1);
            let deposits = self.input[3 + self.side as usize * NEST + 5];
            if id <= deposits && !stored_ids(&self.input, self.side).contains(&id) {
                self.follow_cutting = None;
            }
        }
    }

    pub(super) fn underground(&mut self, now: f32, dt: f32) {
        let mut shade = self.tour.as_ref().map_or(0, Tour::shade);
        let mut subject = [0; 3];
        if let Some(tour) = &self.tour {
            self.fit_chamber = None;
            tour.compose(&mut self.camera, None, None);
        } else if let Some(id) = self.follow_cutting {
            self.follow_crop(id, now, &mut shade);
        } else if let Some(id) = self.follow_scrap {
            let w = sanitation(&self.input, self.side);
            if id == w.scrap {
                (self.camera, self.room, shade) = disposal::follow(w, now, self.camera.aspect);
            } else if w.pending.contains(&id) || id > w.generated {
                self.room = Room::Main;
                self.camera = disposal::collection(w, id, self.camera.aspect);
            } else {
                self.follow_scrap = None;
                self.room = Room::Refuse;
                self.camera = disposal::overview(w, now, self.camera.aspect);
            }
        } else if let Some(bed) = self.fit_chamber {
            self.camera = if bed == 5 && self.input[SANITATION] != 0 {
                disposal::overview(sanitation(&self.input, self.side), now, self.camera.aspect)
            } else if self.follow_visit && bed >= 7 && self.input[VISITS] != 0 {
                nest::young::visit_camera(
                    &self.input,
                    self.side,
                    (bed - 7) as usize,
                    now,
                    self.camera.aspect,
                )
            } else {
                self.bed_camera(bed)
            };
        }
        let live = self.input[INTERIOR] != 0;
        if live {
            subject = self.follow_carrier(now, &mut shade);
        }
        let delivery = self.delivery.as_mut().filter(|_| !live).map(|d| {
            if now > d.clock {
                d.elapsed = (d.elapsed + dt.min(0.4)).min(60.);
            }
            d.clock = now;
            let w = nest::delivery(d.source, d.elapsed);
            if self.selected == w.id {
                self.camera = d.camera(w, self.camera.aspect);
                shade = (1000. * (1. - ease(d.elapsed / 0.54))).round() as u32;
                if d.elapsed >= nest::DELIVERY + 2.6 {
                    self.selected = 0;
                    if let Some(tour) = &mut self.tour {
                        tour.transition(
                            Shot::Garden {
                                from_surface: false,
                            },
                            self.camera,
                        );
                    }
                } else {
                    subject = [w.id, w.patch, u32::from(w.loaded)];
                }
            }
            (w, d.elapsed)
        });
        self.view = self.camera.frame(now);
        for batch in &mut self.batches {
            batch.clear();
        }
        match self.room {
            Room::Queen => retinue::draw(&mut self.batches, &self.input, self.side, now),
            Room::Refuse => refuse::draw(&mut self.batches, &self.input, self.side, now),
            Room::Annex => nest::annex::draw(&mut self.batches, &self.input, self.side, now),
            Room::Main => nest::draw(
                &mut self.batches,
                &self.input,
                self.side,
                now,
                self.view,
                delivery,
                &self.grips[1],
            ),
        }
        if self.room == Room::Main && live {
            for (i, r) in passengers(&self.input, self.side).iter().enumerate() {
                let (w, age) = courier(&self.lanes, &self.input, self.side, i, now);
                transport::draw(&mut self.batches, w, r[4], age, now, &self.grips[1], r[6]);
            }
        }
        // A negative aspect selects the underground lighting rig in
        // both shaders. Projection uses its magnitude as usual.
        self.view[1][3] *= -1.;
        self.status = [
            subject[0],
            subject[1],
            subject[2],
            self.follow_cutting
                .or(self.follow_scrap)
                .unwrap_or_default(),
            0,
            0,
            2 | u32::from(self.tour.is_some()),
            shade,
        ];
        self.pack(None);
    }
}
