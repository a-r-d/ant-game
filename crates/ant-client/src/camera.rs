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

    pub fn chamber(bed: u32, aspect: f32) -> Self {
        // Look into the open face. On a phone start at the garden and
        // allow horizontal pans rather than shrinking the ants to dots.
        let (center, distance, pitch) = match bed {
            1 => (V(-3.45, 0.30, 0.), 4.25, 0.24),
            2 => (V(0., 0.91, -0.3), 5.55, 0.145),
            3 => (V(3.47, 0.30, 0.), 4.25, 0.24),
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

    pub fn inspect(&mut self, action: u32, x: f32, y: f32) {
        match action {
            1 => {
                self.yaw = (self.yaw + x).clamp(PI * 0.5 - 0.32, PI * 0.5 + 0.32);
                self.pitch = (self.pitch + y).clamp(0.025, 0.43);
            }
            2 => self.distance = (self.distance * x).clamp(2.8, 11.2),
            _ => {
                let speed = self.distance * 2. / 2.65;
                self.center.0 = (self.center.0 - x * speed).clamp(-4.65, 4.65);
                self.center.1 = (self.center.1 + y * speed).clamp(0.28, 2.7);
            }
        }
    }

    pub fn frame(self, time: f32) -> Matrix {
        let (s, c) = self.yaw.sin_cos();
        // The center can follow an ant down the entrance. Keep the lens
        // above the soil, even at minimum distance and maximum downward pan.
        let min_pitch = ((0.55 - self.center.1) / self.distance)
            .clamp(0., 1.)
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
    Launch,
    Overview,
    Plant(u32),
}

pub struct Tour {
    pub shot: Shot,
    pub elapsed: f32,
    start: Camera,
    clock: f32,
    last_launch: Option<u32>,
}

impl Tour {
    pub fn new(camera: Camera, now: f32) -> Self {
        Self {
            shot: Shot::Crossing,
            elapsed: 0.,
            start: camera,
            clock: now,
            last_launch: None,
        }
    }
    pub fn advance(&mut self, dt: f32, now: f32) {
        // Pace a move by viewing time, even at 8x. The host also redraws
        // while paused to service input. A frozen game clock freezes the lens.
        if now > self.clock {
            self.elapsed += dt.clamp(0., 0.25);
        }
        self.clock = now;
    }
    pub fn transition(&mut self, next: Shot, camera: Camera) {
        self.shot = next;
        self.start = camera;
        self.elapsed = 0.;
    }
    pub fn observe_launch(&mut self, last: Option<u32>, camera: Camera) {
        if let Some(start) = last
            && self.last_launch != last
            && (0.0..7.0).contains(&(self.clock - start as f32))
        {
            self.transition(Shot::Launch, camera);
        }
        self.last_launch = last;
    }
    pub fn compose(&self, camera: &mut Camera, subject: Option<V>) {
        let (goal, seconds) = match self.shot {
            Shot::Crossing => (
                Camera {
                    pitch: 0.72,
                    distance: 16.,
                    yaw: -2.8,
                    ..Camera::default()
                },
                8.,
            ),
            Shot::Nest => (
                Camera {
                    yaw: PI - 1.14,
                    ..Camera::destination(0)
                },
                6.,
            ),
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
                let mut shot = Camera::destination(id);
                // Settle over the leaf, then slide across its edge as the
                // next worker takes her load.
                let t = ((self.elapsed - 7.) / 7.).clamp(0., 1.);
                let slide = t * t * (3. - 2. * t);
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
                    distance: 5.8,
                    pitch: 0.42,
                    ..Camera::default()
                },
                4.,
            ),
        };
        let t = (self.elapsed / seconds).min(1.);
        let w = t * t * (3. - 2. * t);
        let from = self.start;
        let delta = goal.center - from.center;
        // Arc above the canopy on long moves. Ease both ends, and always
        // turn through the shorter arc when crossing the yaw seam.
        let arc = ((delta.dot(delta).sqrt() - 9.) / 18.).clamp(0., 1.) * 4. * w * (1. - w);
        let turn = (goal.yaw - from.yaw + PI).rem_euclid(TAU) - PI;
        camera.center = from.center.lerp(goal.center, w);
        camera.distance = from.distance + (goal.distance - from.distance) * w + 12. * arc;
        camera.pitch = from.pitch + (goal.pitch - from.pitch) * w;
        camera.pitch += (1.15 - camera.pitch).max(0.) * arc;
        camera.yaw = from.yaw + turn * w;
    }
}
