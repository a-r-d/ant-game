use crate::math::*;
use ant_protocol::snapshot::*;
use std::f32::consts::PI;

const SAMPLES: usize = 185;
pub const LANES: usize = 2 * SAMPLES * 6;
pub const MESHES: usize = 10;
const TWIG: usize = 0;
const BANKS: usize = 1;
const LEAF: usize = 2;
const WORKER: usize = 3;
const LOW: usize = 4;
const CARGO: usize = 5;
const SHADOW: usize = 9;

#[derive(Clone, Copy)]
struct Walker {
    id: u32,
    patch: u32,
    loaded: bool,
    scout: bool,
    pos: V,
    forward: V,
    up: V,
    size: f32,
    phase: f32,
    tone: f32,
}

#[derive(Clone, Copy)]
struct Camera {
    center: V,
    yaw: f32,
    pitch: f32,
    distance: f32,
    aspect: f32,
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
    fn frame(self, time: f32) -> Matrix {
        let (s, c) = self.yaw.sin_cos();
        let (b, a) = self.pitch.sin_cos();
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

pub struct Scene {
    pub lanes: [f32; LANES],
    pub input: [u32; CAPACITY],
    len: usize,
    pub view: Matrix,
    camera: Camera,
    pub models: Vec<Matrix>,
    pub counts: [u32; MESHES],
    walkers: Vec<Walker>,
    batches: [Vec<Matrix>; MESHES],
    pub side: u32,
    pub selected: u32,
    auto: bool,
    pub status: [u32; 6],
}
impl Default for Scene {
    fn default() -> Self {
        Self {
            lanes: [0.; LANES],
            input: [0; CAPACITY],
            len: 0,
            view: Camera::default().frame(0.),
            camera: Camera::default(),
            models: Vec::with_capacity(900),
            counts: [0; MESHES],
            walkers: Vec::with_capacity(MAX_TRIPS),
            batches: std::array::from_fn(|_| Vec::new()),
            side: 0,
            selected: 0,
            auto: false,
            status: [0; 6],
        }
    }
}

fn path(lanes: &[f32], lane: usize, z: f32) -> (V, V) {
    let i0 = lane * SAMPLES * 6;
    let u = ((z + 11.5) * 8.).clamp(0., 184.);
    let i = (u as usize).min(SAMPLES - 2);
    let i1 = i0 + 6 * i;
    let sample = |k| V::from(&lanes[i1 + k..]).lerp(V::from(&lanes[i1 + k + 6..]), u - i as f32);
    let mut p = sample(0);
    let mut n = sample(3).unit();
    if z.abs() > 11.5 {
        let f = ((z.abs() - 11.5) / 1.5).min(1.);
        p = p.lerp(V(if lane == 0 { -0.62 } else { 0.62 }, 0., z), f);
        p.2 = z;
        n = n.lerp(Y, f).unit();
    }
    (p, n)
}

// Both banks use the same local coordinates. All three shared routes
// cross the same trunk and continue different distances past the fork.
fn walker(lanes: &[f32], r: &[u32], now: f32) -> Walker {
    let id = r[1];
    let scout = r[3] != 0;
    let duration = (r[5] - r[4]) as f32;
    let progress = ((now - r[4] as f32) / duration).clamp(0., 1.);
    let homeward = progress >= 0.5;
    let loaded = homeward && !scout;
    let lane = usize::from(!homeward);
    let length = match duration * (if scout { 2. } else { 1. }) {
        n if n < 54. => 30.8,
        n if n < 72. => 40.,
        _ => 52.,
    };
    let dist = length * (1. - (2. * progress - 1.).abs());
    let z = dist - 15.4;
    let (mut pos, up) = path(lanes, lane, z);
    let tangent = path(lanes, lane, z + 0.22).0 - path(lanes, lane, z - 0.22).0;
    let mut forward = tangent.unit() * (if homeward { -1. } else { 1. });
    // Bend beyond the trunk and round the plant in a half circle.
    // At pickup the two lanes meet with the same heading.
    let branch = (r[2] as f32 - 2.) * 0.64;
    if z > 12. {
        pos.0 += branch * (z - 12.);
        forward.0 += branch * forward.2;
        forward = forward.unit();
    }
    let left = length - dist;
    if left < 0.95 {
        let a = (if homeward {
            1. + left / 0.95
        } else {
            1. - left / 0.95
        }) * PI
            * 0.5;
        let (sin, cos) = a.sin_cos();
        pos.0 = branch * (length - 15.4 - 0.95 - 12.) + cos * 0.62;
        pos.2 = length - 15.4 - 0.95 + 0.62 * sin;
        forward = V(-sin, 0., cos);
    }
    if dist < 1.5 {
        pos.0 *= dist / 1.5;
        pos.1 -= 0.48 * (1. - dist / 1.5);
    }
    let dx = (noise(id + 321) - 0.5) * 0.115;
    pos = pos + up.cross(forward).unit() * dx;
    let size = (0.92 + noise(id) * 0.14) * if scout { 0.81 } else { 1. };
    let stride = if loaded { 0.165 } else { 0.22 };
    let phase = (dist / (size * stride) + noise(id + 71)).fract() * 24.;
    let phase = if loaded {
        24. + (24. - phase) % 24.
    } else if homeward {
        (24. - phase) % 24.
    } else {
        phase
    };
    Walker {
        id,
        patch: r[2],
        scout,
        loaded,
        pos,
        up,
        forward,
        size,
        phase,
        tone: 0.83 + 0.34 * noise(id + 137),
    }
}

impl Scene {
    pub fn accept(&mut self, len: usize) -> bool {
        if len > CAPACITY || !valid(&self.input[..len]) {
            self.len = 0;
            return false;
        }
        self.len = len;
        true
    }
    fn decoration(&mut self) {
        let identity = model(V::default(), Z, Y, V(1., 1., 1.), 0., 1.);
        self.batches[TWIG].push(identity);
        self.batches[BANKS].push(identity);
        // Small clusters along both banks. Vary scale and orientation, and
        // preserve the central band so the selected ant remains visible.
        for i in 0..34 {
            let h = noise(901 + i);
            let side = if i % 2 == 0 { 1. } else { -1. };
            let bank = if i % 4 >= 2 { 1. } else { -1. };
            let pos = V(
                side * (3.7 + 9. * noise(27 + i)),
                -0.38,
                bank * (12.7 + noise(i + 61) * 6.),
            );
            let (s, c) = (h * PI * 2.).sin_cos();
            let front = V(s * side, 0.15 + 0.95 * noise(801 + i), bank * c);
            let up = front.cross(Y).cross(front).unit();
            let k = 0.39 + noise(i + 34) * 0.64;
            self.batches[LEAF].push(model(
                pos,
                front,
                up,
                V(k, k, k),
                0.,
                0.44 + noise(377 + i) * 0.53,
            ));
        }
        // Layered foliage behind the stream screens the far banks. These
        // reuse a 282-triangle mesh, even in the macro shot.
        for i in 0..116 {
            let theta = 2. * PI * noise(i + 723);
            let (s, c) = theta.sin_cos();
            let pos = V(
                s * (19. + 9. * noise(29 + i)),
                -2.,
                c * (22. + 10. * noise(84 + i)),
            );
            let front = V(noise(i + 401) - 0.5, 0.88, noise(i + 242) - 0.5);
            let up = front.cross(Y).cross(front).unit();
            let k = 0.9 + noise(i + 122) * 1.7;
            self.batches[LEAF].push(model(
                pos,
                front,
                up,
                V(k, k, k),
                0.,
                0.3 + noise(i + 644) * 0.54,
            ));
        }
        for i in 0..24 {
            let bank = if i % 2 == 0 { 1. } else { -1. };
            let x = (if i % 4 >= 2 { 1. } else { -1. }) * (10. + 6. * noise(872 + i));
            let pos = V(x, -3.5, bank * (1. + noise(i + 10) * 10.));
            let front = V(
                x.signum() * (noise(202 + i) - 0.52),
                0.59 + 0.8 * noise(i + 700),
                noise(i + 80) - 0.5,
            );
            let up = front.cross(Y).cross(front).unit();
            let k = 0.5 + noise(i + 512) * 0.8;
            self.batches[LEAF].push(model(
                pos,
                front,
                up,
                V(k, k, k),
                0.,
                0.34 + 0.76 * noise(i + 128),
            ));
        }
    }
    pub fn frame(&mut self, fraction: f32, dt: f32, aspect: f32) {
        if self.len == 0 {
            return;
        }
        let now = self.input[SECONDS] as f32 + fraction.clamp(0., 0.99999);
        self.camera.aspect = aspect.clamp(0.2, 6.);

        self.walkers.clear();
        for r in self.input[HEADER..self.len].as_chunks::<TRIP>().0.iter() {
            if r[0] == self.side {
                self.walkers.push(walker(&self.lanes, r, now));
            }
        }
        let target = self.walkers.iter().find(|w| w.id == self.selected);
        if let Some(w) = target {
            let dest = w.pos + Y * if w.loaded { 0.48 } else { 0.2 };
            self.camera.center = self.camera.center.lerp(dest, 1. - (-dt * 8.).exp());
            if self.auto {
                self.camera.distance += (4.9 - self.camera.distance) * (1. - (-dt * 1.8).exp());
            }
        } else if self.selected != 0 {
            self.selected = 0;
        }
        if self.auto && self.selected == 0 {
            self.follow();
        }
        self.view = self.camera.frame(now);
        self.status = [self.selected, 0, 0, 0, self.walkers.len() as u32, 0];
        for b in &mut self.batches[WORKER..] {
            b.clear();
        }
        if self.batches[TWIG].is_empty() {
            self.decoration();
        }
        let mut carrying = 0;
        for w in &self.walkers {
            if w.loaded {
                carrying += 1;
            }
            if self.selected == w.id {
                self.status[1] = w.patch;
                self.status[2] = u32::from(w.loaded);
                self.status[3] = u32::from(w.scout);
            }
            let d = w.pos - V::from(&self.view[0]);
            let depth = d.dot(V::from(&self.view[3]));
            let side = d.dot(V::from(&self.view[1])).abs();
            if depth < -2. || side > 2.2 + depth * self.camera.aspect / 2.65 {
                continue;
            }
            let scale = V(w.size, w.size, w.size);
            let m = model(w.pos, w.forward, w.up, scale, w.phase, w.tone);
            let low = depth > 14. && w.id != self.selected;
            self.batches[if low { LOW } else { WORKER }].push(m);
            if w.loaded {
                self.batches[CARGO + (w.id + w.patch) as usize % 4].push(m);
            }
            self.batches[SHADOW].push(model(
                w.pos + w.up * 0.027,
                w.forward,
                w.up,
                V(0.43, 1., 0.68),
                0.,
                1.,
            ));
        }
        self.status[5] = carrying;
        self.models.clear();
        for (count, batch) in self.counts.iter_mut().zip(&self.batches) {
            *count = batch.len() as u32;
            self.models.extend(batch);
        }
    }
    fn follow(&mut self) {
        // Prefer a loaded carrier with a full visible crossing ahead of it.
        if let Some(w) = self
            .walkers
            .iter()
            .filter(|w| w.loaded && w.pos.2.abs() < 10.)
            .min_by(|a, b| (a.pos.2 - 3.).abs().total_cmp(&(b.pos.2 - 3.).abs()))
        {
            self.selected = w.id;
        }
    }
    pub fn control(&mut self, action: u32, x: f32, y: f32) {
        if !x.is_finite() || !y.is_finite() {
            return;
        }
        self.auto = false;
        match action {
            0 => {
                self.camera = Camera::default();
                self.selected = 0;
            }
            1 => {
                self.camera.yaw += x;
                self.camera.pitch = (self.camera.pitch + y).clamp(0.08, 1.54);
            }
            2 => {
                self.camera.distance = (self.camera.distance * x).clamp(2.6, 48.);
            }
            3 => {
                self.selected = 0;
                let right = V::from(&self.view[1]);
                let amount = self.camera.distance * 2. / 2.65;
                let v = self.camera.center + right * (-x * amount) + Y.cross(right) * (y * amount);
                self.camera.center = V(v.0.clamp(-8., 8.), 0.48, v.2.clamp(-16., 20.));
            }
            4 => {
                let mut best = 0.16;
                self.selected = 0;
                for w in &self.walkers {
                    let d = w.pos - V::from(&self.view[0]);
                    for height in if w.loaded {
                        &[0.2, 0.5, 0.8, 1.15][..]
                    } else {
                        &[0.2][..]
                    } {
                        let d = d
                            + w.up * (*height * w.size)
                            + w.forward * if *height > 0.25 { 0.45 } else { 0. };
                        let z = d.dot(V::from(&self.view[3]));
                        if z < 0.1 {
                            continue;
                        }
                        let dx = d.dot(V::from(&self.view[1])) * 2.65 / z - x * self.camera.aspect;
                        let dy = d.dot(V::from(&self.view[2])) * 2.65 / z - y;
                        let error = (dx * dx + dy * dy).sqrt();
                        if error < best && error < (1.4 / z).clamp(0.045, 0.16) {
                            best = error;
                            self.selected = w.id;
                        }
                    }
                }
            }
            5 => {
                self.selected = 0;
            }
            6 => {
                self.auto = true;
                self.follow();
            }
            7 => {
                self.side = u32::from(x > 0.);
                self.selected = 0;
                self.camera = Camera::default();
            }
            8 => {
                self.selected = 0;
                self.camera = Camera {
                    pitch: 1.35,
                    distance: 26.,
                    yaw: -2.95,
                    ..Camera::default()
                };
            }
            9 => {
                // The guide can request a known live identity. Selection
                // is cleared by frame() if that worker is no longer out.
                self.selected = x as u32;
                self.camera.distance = 5.4;
            }
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn crossing() -> Scene {
        let mut s = Scene::default();
        for (i, p) in s.lanes.as_chunks_mut::<6>().0.iter_mut().enumerate() {
            p[0] = if i < SAMPLES { -0.6 } else { 0.6 };
            p[2] = (i % SAMPLES) as f32 / 8. - 11.5;
            p[4] = 1.;
        }
        s
    }
    #[test]
    fn cargo_changes_at_the_cut_without_a_jump() {
        let s = crossing();
        for (route, duration) in [(1, 46), (2, 62), (3, 80)] {
            let t = duration as f32 / 2.;
            let r = [0, 46, route, 0, 0, duration];
            let before = walker(&s.lanes, &r, t - 0.001);
            let after = walker(&s.lanes, &r, t);
            assert!(!before.loaded && after.loaded);
            assert!((after.pos - before.pos).dot(after.pos - before.pos) < 0.001);
            assert!(before.forward.dot(after.forward) > 0.99);
            let mut scout = r;
            scout[3] = 1;
            assert!(!walker(&s.lanes, &scout, t).loaded);
        }
    }

    #[test]
    fn follow_keeps_identity_and_rejects_stale_packets() {
        let mut s = crossing();
        let n = HEADER + TRIP;
        s.input[..3].copy_from_slice(&[VERSION, 35, n as u32]);
        s.input[HEADER..n].copy_from_slice(&[0, 52, 1, 0, 0, 46]);
        assert!(!s.accept(n - 1));
        assert!(s.accept(n));
        s.frame(0., 0.1, 1.6);
        s.control(6, 0., 0.);
        s.frame(0.1, 0.1, 1.6);
        assert_eq!(s.status, [52, 1, 1, 0, 1, 1]);
        assert_eq!(s.counts[CARGO..SHADOW].iter().sum::<u32>(), 1);
        s.control(7, 1., 0.);
        s.frame(0.1, 0.1, 1.6);
        assert_eq!(s.status, [0; 6]);
        s.input[SECONDS] = 46;
        assert!(!s.accept(n));
    }
}
