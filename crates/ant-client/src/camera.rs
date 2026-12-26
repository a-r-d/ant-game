//! Local camera moves, in worker body lengths. A tour observes existing trips and
//! never requests an order, a different tick rate or another snapshot.
use crate::math::*;
use std::f32::consts::{PI, TAU};

#[derive(Clone, Copy)]
pub struct Camera {
    pub center: V,
    pub yaw: f32,
    pub pitch: f32,
    pub distance: f32,
    pub aspect: f32,
}
impl Default for Camera {
    fn default() -> Self {
        Self {
            center: V(0., 0.48, 0.),
            yaw: -2.55,
            pitch: 0.43,
            distance: 10.5,
            aspect: 1.6,
        }
    }
}
impl Camera {
    pub fn destination(index: u32) -> Self {
        let (center, yaw, pitch, distance) = match index {
            0 => (V(0., 0.36, -14.7), 1.14, 0.54, 7.7),
            1 => (V(-1.95, 0.39, 14.9), -1.2, 0.53, 8.5),
            2 => (V(0.3, 0.42, 24.3), -1.15, 0.53, 9.3),
            3 => (V(15.45, 0.42, 36.1), -2.12, 0.53, 8.9),
            // 4 retains the opening view of the crossing.
            6 => return Self::glade(1.6),
            7 => return Self::fork(1.6),
            5 => (V(-4.38, 0.48, 0.625), -2.55, 0.43, 4.82),
            _ => return Self::default(),
        };
        Self {
            center,
            yaw,
            pitch,
            distance,
            ..Self::default()
        }
    }

    pub fn passing(aspect: f32) -> Self {
        // Look down across the grooves on a wide screen. On a phone
        // put the length of the twig along the longer side instead.
        let tall = ease((1.18 - aspect) / 0.72);
        Self {
            center: V(-0.36 - 0.3 * tall, 0.51, 0.),
            yaw: -2.97 + 1.42 * tall,
            pitch: 1.055 + 0.105 * tall,
            distance: 6.42 + 3.28 * tall,
            aspect,
        }
    }

    pub fn stride(aspect: f32) -> Self {
        // Look across both tripods from the outbound shoulder. Turn
        // along the grain for a narrow frame to keep the two lanes.
        let tall = ease((1.18 - aspect) / 0.72);
        Self {
            center: V(0., 0.39, 0.),
            yaw: -0.19 - 0.76 * tall,
            pitch: 0.53 + 0.22 * tall,
            distance: 4.75 + 1.9 * tall,
            aspect,
        }
    }

    pub fn entrance(aspect: f32) -> Self {
        // An oblique view separates consecutive leaf blades. On phones look
        // up the approach so the mouth and twig both fit within the frame.
        let tall = ease((1.23 - aspect) / 0.75);
        Self {
            center: V(-0.12, 0.51, -13.98 + 0.43 * tall),
            yaw: 0.71 + 0.76 * tall,
            pitch: 0.67 + 0.33 * tall,
            distance: 7.25 + 3.16 * tall,
            aspect,
        }
    }

    pub fn fork(aspect: f32) -> Self {
        // Across both paths in landscape, along the root in portrait.
        let tall = ease((1.23 - aspect) / 0.7);
        Self {
            center: V(11.96, 0.41, 43.5),
            yaw: -2.81 + 1.23 * tall,
            pitch: 0.85 + 0.13 * tall,
            distance: 11.8 + 10.1 * tall,
            aspect,
        }
    }

    pub fn glade(aspect: f32) -> Self {
        // Turn toward the rachis on a tall screen, keeping the foreground
        // cut and the higher red bracts in the same slice of forest.
        let portrait = ease((1.15 - aspect) / 0.68);
        Self {
            center: V(9.86, 1.05, 52.2),
            yaw: -1.36 - 0.67 * portrait,
            pitch: 0.43 + 0.08 * portrait,
            distance: 10.5 + portrait * 4.1,
            aspect,
        }
    }

    pub fn chamber(bed: u32, aspect: f32) -> Self {
        // Look into the open face. On a phone start at the garden and
        // allow horizontal pans rather than shrinking the ants to dots.
        let (center, distance, pitch) = match bed {
            1 => (V(-3.45, 0.30, 0.), 4.25, 0.24),
            // Keep the bites in front of the comb and above the camera rail.
            2 => (V(-0.77, 0.43, 0.93), (3.18 / aspect).clamp(3.95, 9.6), 0.23),
            3 => (V(3.47, 0.30, 0.), 4.25, 0.24),
            // Frame the queen and the nurse's path to the left arch. Leave
            // some clear soil at the bottom for the chamber controls.
            4 => {
                let wide = ease((aspect - 1.8) / 0.32);
                let center = V(-0.12, 0.42 + 0.14 * wide, 0.12);
                (center, (6.32 / aspect).clamp(5.24, 14.2), 0.195)
            }
            // The left tunnel and far shoulder of the heap frame the handoff.
            5 => {
                let wide = ease((aspect - 1.8) / 0.32);
                let center = V(0., 0.42 + 0.28 * wide, 0.04);
                (center, (6.38 / aspect).clamp(5.6, 14.2), 0.215)
            }
            6 => {
                // Leave the foreground handoff above the camera buttons.
                let tall = ease((1.38 - aspect) / 0.65);
                let wide = ease((aspect - 1.8) / 0.28);
                let center = V(0.16, 0.22 + 0.26 * tall, -0.31);
                (center, (5.7 / aspect).clamp(5.32 + 0.70 * wide, 13.5), 0.18)
            }
            _ => (V(0., 1.10, 0.), (15.8 / aspect).clamp(7.9, 11.2), 0.16),
        };
        Self {
            center,
            distance,
            pitch,
            aspect,
            yaw: PI * 0.5,
        }
    }

    pub fn inspect(&mut self, action: u32, x: f32, y: f32, side_room: bool) {
        match action {
            1 => {
                self.yaw = (self.yaw + x).clamp(PI * 0.5 - 0.32, PI * 0.5 + 0.32);
                self.pitch = (self.pitch + y).clamp(0.025, self.pitch.max(0.43));
            }
            // Allow a portrait camera to zoom back out to its initial framing.
            2 => {
                let limit = if side_room { 14.2 } else { 11.2 };
                // A macro lens starts closer than the general room limit.
                // Zooming in from there must never throw the viewer back.
                let near = if self.distance < 2.8 { 1.15 } else { 2.8 };
                self.distance = (self.distance * x).clamp(near, limit);
            }
            _ => {
                let speed = self.distance * 2. / 2.65;
                self.center.0 = (self.center.0 - x * speed).clamp(-4.65, 4.65);
                self.center.1 = (self.center.1 + y * speed).clamp(self.center.1.min(0.28), 2.7);
            }
        }
    }

    pub fn frame(self, time: f32) -> Matrix {
        let (s, c) = self.yaw.sin_cos();
        // The center can follow an ant down the entrance. Keep the lens
        // above the soil, even at minimum distance and maximum downward pan.
        let min_pitch = ((0.55 - self.center.1) / self.distance)
            .clamp(-1., 1.)
            .asin();
        let (b, a) = self.pitch.max(min_pitch).sin_cos();
        let front = V(-c * a, -b, -s * a);
        let right = front.cross(Y).unit();
        let eye = self.center - front * self.distance;
        [
            eye.col(2.65),
            right.col(self.aspect),
            right.cross(front).col(time),
            front.col(self.distance),
        ]
    }
}

#[derive(Clone, Copy)]
pub enum Shot {
    Crossing,
    Ride { worker: u32, depart: u32 },
    Nest,
    Delivery,
    Queen,
    Refuse,
    Annex,
    Garden { from_surface: bool },
    Return,
    Launch,
    Overview,
    Plant(u32),
}

const ENTRANCE: f32 = 9.;
const SIDE_ROOM: f32 = 15.;
// Allow time for a 17-second cutting cycle plus the approach and fade.
const GARDEN: f32 = 23.;
const FADE: f32 = 1.45;

fn ease(t: f32) -> f32 {
    let t = t.clamp(0., 1.);
    t * t * (3. - 2. * t)
}

pub struct Tour {
    pub shot: Shot,
    pub elapsed: f32,
    start: Camera,
    clock: f32,
    last_launch: Option<u32>,
    subject: Option<(V, f32)>,
}

impl Tour {
    pub fn new(camera: Camera, now: f32) -> Self {
        Self {
            shot: Shot::Crossing,
            elapsed: 0.,
            start: camera,
            clock: now,
            last_launch: None,
            subject: None,
        }
    }
    pub fn advance(&mut self, dt: f32, now: f32) {
        // Pace a move by viewing time, even at 8x. The host also redraws
        // while paused to service input. A frozen game clock freezes the lens.
        if now > self.clock {
            let limit = if matches!(self.shot, Shot::Crossing | Shot::Ride { .. }) {
                0.75
            } else {
                0.25
            };
            self.elapsed += dt.clamp(0., limit);
        }
        self.clock = now;
    }
    pub fn transition(&mut self, next: Shot, camera: Camera) {
        self.shot = next;
        self.start = camera;
        self.elapsed = 0.;
        self.subject = None;
    }
    // Smooth steps over bark and close passes in simulation seconds, so
    // faster playback does not leave the lens trailing a moving worker.
    pub fn follow(&mut self, target: V) -> V {
        let center = match self.subject {
            Some((previous, time)) if self.clock >= time => {
                previous.lerp(target, 1. - (-6. * (self.clock - time)).exp())
            }
            _ => target,
        };
        self.subject = Some((center, self.clock));
        center
    }

    // The forest and chamber have separate coordinate systems. Change
    // scenes only under a closed lens and keep the exact entrance framing.
    pub fn passage(&mut self, camera: &mut Camera, surface: &mut Option<Camera>) {
        match self.shot {
            Shot::Nest if self.elapsed >= ENTRANCE => {
                *surface = Some(*camera);
                *camera = Camera::chamber(0, camera.aspect);
                self.transition(Shot::Garden { from_surface: true }, *camera);
            }
            Shot::Garden { .. } | Shot::Queen | Shot::Refuse | Shot::Annex
                if self.elapsed >= self.visit() =>
            {
                let aspect = camera.aspect;
                *camera = surface.take().unwrap_or_else(|| Camera::destination(0));
                camera.aspect = aspect;
                self.transition(Shot::Return, *camera);
            }
            _ => {}
        }
    }

    fn visit(&self) -> f32 {
        if matches!(self.shot, Shot::Garden { .. }) {
            GARDEN
        } else {
            SIDE_ROOM
        }
    }

    // Per-mille opacity for the browser. Leave at least one fully covered
    // frame on either side of the swap, including at the 250 ms step cap.
    pub fn shade(&self) -> u32 {
        let remaining = match self.shot {
            Shot::Nest => ENTRANCE - self.elapsed,
            Shot::Garden { from_surface: true } => self.elapsed.min(GARDEN - self.elapsed),
            Shot::Garden {
                from_surface: false,
            }
            | Shot::Queen
            | Shot::Refuse
            | Shot::Annex => self.visit() - self.elapsed,
            Shot::Return => self.elapsed,
            _ => return 0,
        };
        (1000. * (1. - ease((remaining - 0.25) / FADE))).round() as u32
    }

    pub fn observe_launch(&mut self, last: Option<u32>, camera: Camera) {
        // An underground view never jumps to an outdoor event. Recheck
        // its age after the entrance has become visible again.
        if matches!(
            self.shot,
            Shot::Garden { .. } | Shot::Delivery | Shot::Queen | Shot::Refuse | Shot::Annex
        ) || self.shade() > 0
        {
            return;
        }
        if let Some(start) = last
            && self.last_launch != last
            && (0.0..7.0).contains(&(self.clock - start as f32))
        {
            self.transition(Shot::Launch, camera);
        }
        self.last_launch = last;
    }
    pub fn compose(&self, camera: &mut Camera, subject: Option<V>, plant: Option<Camera>) {
        let (goal, seconds) = match self.shot {
            Shot::Crossing => (
                Camera {
                    pitch: 0.54,
                    distance: 12.8,
                    yaw: -2.83,
                    ..Camera::default()
                },
                8.,
            ),
            Shot::Nest => (
                Camera {
                    yaw: PI - 1.14,
                    distance: 6.55,
                    pitch: 0.41,
                    ..Camera::destination(0)
                },
                6.,
            ),
            Shot::Garden { from_surface } => {
                // Let the room register. Move in slowly from the cuttings
                // side, ending on the feeding workers and the fungal comb.
                let from = if from_surface {
                    Camera::chamber(0, camera.aspect)
                } else {
                    self.start
                };
                let w = ease((self.elapsed - 1.6) / 13.);
                let to = Camera::chamber(2, camera.aspect);
                // Arc toward the gardener's side so the lifted tip stands
                // clear of her head as she presses it into the comb.
                let arc = ease((self.elapsed - 9.) / 13.);
                camera.center = from.center.lerp(to.center, w);
                camera.yaw = from.yaw + (to.yaw - from.yaw) * w + 0.24 * arc;
                let push = 0.16 * ease((camera.aspect - 0.72) / 0.68) * arc;
                camera.distance =
                    from.distance + (to.distance - from.distance) * w - to.distance * push;
                camera.pitch = from.pitch + (to.pitch - from.pitch) * w + 0.065 * arc;
                return;
            }
            Shot::Queen => {
                let mut queen = Camera::chamber(4, camera.aspect);
                queen.yaw -= 0.21;
                queen.pitch = 0.125;
                queen.distance *= 1. - 0.17 * ease((camera.aspect - 0.7) / 0.8);
                (queen, 13.)
            }
            Shot::Refuse => {
                // Follow the spent scrap down to the workers at the lip.
                let mut shot = Camera::chamber(5, camera.aspect);
                shot.center = V(0.18, 0.32, 0.49);
                shot.yaw += 0.22;
                shot.distance *= 0.77;
                shot.pitch = 0.14;
                (shot, 12.)
            }
            Shot::Annex => {
                let mut shot = Camera::chamber(6, camera.aspect);
                shot.center = V(0.53, 0.60, -0.36);
                shot.yaw -= 0.16;
                shot.distance *= 0.72;
                shot.pitch = 0.14;
                (shot, 12.)
            }
            Shot::Return | Shot::Delivery => return,
            Shot::Launch => (
                Camera {
                    center: V(0., 1.35, -15.4),
                    yaw: PI - 1.14,
                    pitch: 0.44,
                    distance: 9.5,
                    ..Camera::default()
                },
                3.8,
            ),
            Shot::Plant(id) => {
                let mut shot =
                    plant.unwrap_or_else(|| Camera::destination(if id == 4 { 6 } else { id }));
                // Settle over the leaf, then slide across its edge as the
                // next worker takes her load.
                let slide = ease((self.elapsed - 7.) / 7.);
                shot.yaw += 0.21 * slide;
                shot.distance -= 1.45 * slide;
                (shot, 9.)
            }
            Shot::Overview => (
                Camera {
                    pitch: 1.15,
                    distance: 35.,
                    yaw: -3.02,
                    ..Camera::default()
                },
                7.,
            ),
            Shot::Ride { .. } => (
                Camera {
                    center: subject.unwrap_or(camera.center),
                    distance: 4.7 + 1.52 * ease((1. - camera.aspect) / 0.58),
                    pitch: 0.32,
                    yaw: -2.66 + 0.32 * ease((self.elapsed - 3.) / 10.),
                    ..Camera::default()
                },
                4.,
            ),
        };
        let w = ease(self.elapsed / seconds);
        let from = self.start;
        let delta = goal.center - from.center;
        // Arc above the canopy on long moves. Ease both ends, and always
        // turn through the shorter arc when crossing the yaw seam.
        let arc = ((delta.dot(delta).sqrt() - 9.) / 18.).clamp(0., 1.) * 4. * w * (1. - w);
        let turn = (goal.yaw - from.yaw + PI).rem_euclid(TAU) - PI;
        // Carry the forward motion of a returning ant into the approach
        // to the entrance. The pan settles as she disappears down the hole.
        let pan = if matches!(self.shot, Shot::Nest) && delta.dot(delta) < 49. {
            let t = (self.elapsed / seconds).min(1.);
            t * (2. - t)
        } else {
            w
        };
        camera.center = from.center.lerp(goal.center, pan);
        camera.distance = from.distance + (goal.distance - from.distance) * w + 12. * arc;
        camera.pitch = from.pitch + (goal.pitch - from.pitch) * w;
        camera.pitch += (1.15 - camera.pitch).max(0.) * arc;
        camera.yaw = from.yaw + turn * w;
    }
}
