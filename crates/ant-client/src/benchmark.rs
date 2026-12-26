//! Fixed render workload, independent of the worker, frame rate and previous shot.
//! All distances are in the live scene's units. Miniature workers make room for
//! five nested hairpins on the same twig without duplicating or widening it.
use super::*;

const RINGS: u32 = 5;
const PER_RING: u32 = 200;
const BODY: f32 = 0.215;
const NEST: f32 = -13.12;
const TREE: f32 = 23.45;
const STRAIGHT: f32 = TREE - NEST;

fn center(lanes: &[f32], z: f32) -> f32 {
    // Detour around the two lichen clusters on the loaded shoulder.
    let near = 1. - smooth(((z + 6.5).abs() - 1.1) / 2.4);
    let far = 1. - smooth(((z - 7.).abs() - 0.5) / 1.6);
    let left = path(lanes, 0, z);
    let right = path(lanes, 1, z);
    (left.0 + right.0) * 0.5 + 0.47 * near + 0.14 * far
}

fn traveler(lanes: &[f32], ring: u32, slot: u32, now: f32) -> Walker {
    let id = 1 + ring * PER_RING + slot;
    let radius = 1.09 - 0.23 * ring as f32;
    let turn = PI * radius;
    let half = STRAIGHT + turn;
    let seed = 2027 + ring * 137;
    let (speed, gap) = if ring == 0 {
        (1.16, 0.)
    } else {
        (1.09 + noise(seed) * 0.14, noise(seed + 1) * 5.)
    };
    // A uniform clock within each ring prevents overtaking. Jitter spacing
    // and vary speed between rings. Worker 1 passes midstream at 30 s.
    let offset = slot as f32
        + if slot == 0 {
            0.
        } else {
            (noise(id) - 0.5) * 0.16
        };
    let distance =
        (gap + offset * half * 2. / PER_RING as f32 + (now - 30.) * speed + TREE + turn * 0.5)
            .rem_euclid(2. * half);
    let loaded = distance < half;
    // From the midpoint of one turn to the next, slowing briefly at the
    // fragment pickup and drop. The two halves share the same circular ends.
    let s = distance % half;
    let end = s.min(half - s);
    let ease = end * (1. - (end / 0.2).min(1.)).powi(2);
    let s = if s < half * 0.5 { s - ease } else { s + ease };
    let d = s - turn * 0.5;
    let side = if loaded { -1. } else { 1. };
    let z0 = if loaded { TREE } else { NEST };
    let (pos, up, forward) = if (0.0..=STRAIGHT).contains(&d) {
        let z = z0 + side * d;
        let x = center(lanes, z) + side * radius;
        let (p, n) = locomotion::surface(lanes, x, z, BODY);
        let tangent = V(center(lanes, z + 0.1) - center(lanes, z - 0.1), 0., 0.2);
        (p, n, (tangent - n * tangent.dot(n)).unit() * side)
    } else {
        let edge = d.clamp(0., STRAIGHT);
        let (sin, cos) = ((d - edge) / radius).sin_cos();
        (
            V(radius * cos * side, 0., z0 + side * (edge + radius * sin)),
            Y,
            V(-sin, 0., cos) * side,
        )
    };
    let size = BODY * (0.925 + 0.13 * noise(id + 203));
    let stride = if loaded { 0.165 } else { 0.22 };
    let phase = 24. * (s / (stride * size) + noise(id + 501)).fract();
    Walker {
        id,
        outer_return: None,
        patch: 2,
        site: None,
        depart: seed + slot,
        section: (id % 4) as usize,
        layers: 0,
        arrive: 0,
        until_cut: (2. * half - distance) / speed,
        loaded,
        scout: false,
        pos,
        up,
        forward,
        size,
        phase: if loaded { phase + 24. } else { phase },
        step: V::default(),
        tone: 0.83 + 0.34 * noise(id + 137),
    }
}

fn smooth(t: f32) -> f32 {
    let x = t.clamp(0., 1.);
    x * x * (3. - 2. * x)
}

fn lens(w: Walker, t: f32) -> Camera {
    let orbit = smooth((t - 40.) / 10.);
    let zoom = smooth((t - 10.) / 10.) - smooth((t - 50.) / 5.) + smooth((t - 55.) / 5.);
    // Rise above the moss on the nest-side shoulder before following the
    // carrier back down to the entrance.
    let moss = smooth((t - 32.) / 2.) - smooth((t - 38.) / 2.);
    let focus = w.pos + Y * (BODY * 0.41);
    Camera {
        center: V(0., 0.15, (TREE + NEST) * 0.5).lerp(focus, zoom),
        pitch: 1.34 - 0.88 * zoom + 0.38 * moss,
        yaw: -PI + 0.24 + 0.29 * zoom - PI * orbit,
        distance: 33. * (1.55_f32 / 33.).powf(zoom),
        aspect: 16. / 9.,
    }
}

impl Scene {
    pub fn benchmark(&mut self, seconds: f32) {
        if !seconds.is_finite() {
            return;
        }
        let t = seconds.clamp(0., 60.);
        self.walkers.clear();
        for ring in 0..RINGS {
            for slot in 0..PER_RING {
                self.walkers.push(traveler(&self.lanes, ring, slot, t));
            }
        }
        self.selected = 1;
        self.surface = None;
        self.camera = lens(self.walkers[0], t);
        self.draw(t, BODY);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_travelers_fit_the_opening_shot() {
        let mut s = Scene::default();
        s.benchmark(0.);
        assert_eq!(s.status[4], 1000);
        assert_eq!(s.counts[WORKER] + s.counts[LOW], 1000);
        assert_eq!(s.counts[CARGO..CARGO + 4].iter().sum::<u32>(), s.status[5]);
        let [eye, right, up, front] = s.view.map(|row| V::from(&row));
        for (i, w) in s.walkers.iter().enumerate() {
            assert_eq!(w.id as usize, i + 1);
            let ray = w.pos - eye;
            let h = ray.dot(front) / 2.65;
            assert!(ray.dot(right).abs() + 0.4 < h * s.camera.aspect);
            assert!(ray.dot(up).abs() + 0.4 < h);
        }
    }

    #[test]
    fn same_carrier_crosses_both_banks_and_drops_before_the_return() {
        let mut s = Scene::default();
        s.benchmark(20.);
        assert!(s.walkers[0].loaded && s.walkers[0].pos.2 > 11.5);
        let view = s.view;
        let models = s.models.clone();
        s.benchmark(40.);
        assert!(s.walkers[0].loaded && s.walkers[0].pos.2 < -11.5);
        s.benchmark(60.);
        assert!(!s.walkers[0].loaded);
        s.benchmark(20.);
        assert_eq!(view, s.view);
        assert_eq!(models, s.models);
    }
}
