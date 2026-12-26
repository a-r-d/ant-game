//! The worker publishes permanent site coordinates once a scout sets out.
//! Both traffic lanes and the forest use that record, even on a cold start.
use super::*;

const REACH: usize = 31;
const PIPER: usize = 32;
const TUFT: usize = 34;
const BACKDROP: usize = 35;
const FORK: f32 = 45.;
const LEAD: f32 = FORK + 15.4;
const STEPS: usize = 20;
const FIRST_ROWS: u32 = 4;
const FIRST_EDGE: f32 = 56. + 8. * FIRST_ROWS as f32;

#[derive(Clone, Copy)]
pub(super) struct Site {
    pub pos: V,
    key: u32,
    inga: bool,
}

impl Site {
    pub fn read(data: &[u32], patch: u32) -> Option<Self> {
        if !(5..=6).contains(&patch) {
            return None;
        }
        let p = SITES + SITE_STRIDE * (patch as usize - 5);
        (data[p] != 0).then(|| Self {
            pos: V(data[p + 1] as i32 as f32, 0., data[p + 2] as i32 as f32),
            key: data[p + 3],
            inga: patch == 6,
        })
    }

    pub fn crown(self) -> V {
        self.pos + V(if self.inga { 1.93 } else { -2.29 }, 1.48, 0.)
    }

    pub fn blade(self) -> Matrix {
        model(
            self.pos + Y * 0.128,
            Z * -1.,
            Y,
            V(0.73, 0.06, 0.73),
            0.,
            1.,
        )
    }

    pub fn camera(self, aspect: f32) -> Camera {
        // Look past the cutting margin into the spikes or the white brushes.
        // A tall screen looks along the blade to keep both in the frame.
        let tall = locomotion::ease((1.2 - aspect) / 0.72);
        let bank = if self.inga { 1. } else { -1. };
        Camera {
            center: self.pos + V(0.59 * bank, if self.inga { 1.38 } else { 1.18 }, -2.79),
            yaw: -PI * 0.5 - bank * (0.49 - 0.27 * tall),
            pitch: 0.412 + 0.076 * tall,
            distance: 11.78 + 1.82 * tall,
            aspect,
        }
    }
}

#[derive(Clone, Copy, Default)]
struct Sample {
    distance: f32,
    center: V,
    forward: V,
}

/// Lay out once per site report. Sample by arc length so neither scouts
/// nor carriers sprint round the bends or jump at the old glade boundary.
pub(super) struct Trail {
    pub site: Site,
    path: Vec<Sample>,
    pub length: f32,
}
impl Trail {
    pub fn read(data: &[u32], patch: u32) -> Option<Self> {
        let site = Site::read(data, patch)?;
        let first = Site::read(data, 5)?;
        let start = V(9.6, 0., FORK);
        let mut path = vec![Sample {
            distance: LEAD,
            center: start,
            forward: Z,
        }];
        let mut arc = |end: V, from: V, to: V| {
            let a = path[path.len() - 1].center;
            let b = a + from;
            let c = end - to;
            for j in 1..=STEPS {
                let t = j as f32 / STEPS as f32;
                let mid = b.lerp(c, t);
                let lo = a.lerp(b, t).lerp(mid, t);
                let hi = mid.lerp(c.lerp(end, t), t);
                let center = lo.lerp(hi, t);
                let previous = path[path.len() - 1];
                let step = center - previous.center;
                path.push(Sample {
                    distance: previous.distance + step.dot(step).sqrt(),
                    center,
                    forward: (hi - lo).unit(),
                });
            }
        };
        // Both paths skirt the western Heliconia stem. The second search
        // rounds the far side of Piper before climbing to the next blade.
        arc(V(7.27, 0., 52.), Z * 3., Z * 2.9);
        arc(V(7.42, 0., 56.), Z * 1.5, V(0.33, 0., 1.4));
        if site.inga {
            let turn = first.pos + V(3.91 + noise(first.key), 0., -2.5);
            arc(turn, V(0.88, 0., 3.9), V(1., 0., 3.8));
            arc(site.pos - Z * 6., V(1., 0., 3.8), Z * 3.);
        } else {
            arc(site.pos - Z * 6., V(0.5, 0., 2.1), Z * 2.);
        }
        let length = path[path.len() - 1].distance + 3.32;
        Some(Self { site, path, length })
    }

    pub fn point(&self, distance: f32, lane: f32) -> Option<(V, V)> {
        if distance < LEAD {
            return None;
        }
        let i = self
            .path
            .partition_point(|s| s.distance < distance)
            .clamp(1, self.path.len() - 1);
        let a = self.path[i - 1];
        let b = self.path[i];
        let t = (distance - a.distance) / (b.distance - a.distance);
        let forward = a.forward.lerp(b.forward, t.min(1.)).unit();
        let mid = a.center.lerp(b.center, t.min(1.)) + Z * (distance - b.distance).max(0.);
        Some((mid + Y.cross(forward) * lane, forward))
    }
}

pub(super) fn camera(trails: &[Option<Trail>; 2], patch: u32, aspect: f32) -> Option<Camera> {
    trails
        .get(patch.checked_sub(5)? as usize)?
        .as_ref()
        .map(|t| t.site.camera(aspect))
}

// Piper leaves a strip of level soil along its open shoulder. Reserve
// that aperture from the start; opening Inga must never move old foliage.
fn clearance(p: V, trails: &[Option<Trail>; 2]) -> f32 {
    let mut d2 = f32::INFINITY;
    for trail in trails.iter().flatten() {
        if trail.site.inga && p.2 < FIRST_EDGE {
            continue;
        }
        let offset = p - trail.site.pos;
        let dz = offset.2 - offset.2.clamp(-6., 0.);
        d2 = d2.min(offset.0 * offset.0 + dz * dz);
        for sample in trail.path.iter().step_by(2) {
            let gap = p - sample.center;
            d2 = d2.min(gap.dot(gap));
        }
        if !trail.site.inga && p.2 < FIRST_EDGE {
            let x = trail.site.pos.0 + 3.91 + noise(trail.site.key);
            let t = ((p.2 - 56.) / (trail.site.pos.2 - 58.5)).clamp(0., 1.);
            let edge = 7.42 + (x - 7.42) * locomotion::ease(t);
            let travel = ((p.2 - trail.site.pos.2 + 2.5) * 0.16).clamp(0., 1.);
            let dx = (p.0.clamp(edge - 0.88, edge + 1.1 + travel * (26. - x)) - p.0).abs();
            d2 = d2.min(dx * dx);
        }
    }
    d2
}

fn cover(batches: &mut [Vec<Matrix>; MESHES], trails: &[Option<Trail>; 2], key: u32, center: V) {
    let rand = |i| noise(key.wrapping_add(i));
    let axis = |n| match n {
        0 => Z,
        1 => V(1., 0., 0.),
        2 => Z * -1.,
        _ => V(-1., 0., 0.),
    };
    batches[REACH].push(model(
        center,
        axis(key % 4),
        Y,
        V(1., 0.76 + rand(9) * 0.52, 1.),
        0.,
        0.93 + rand(2) * 0.15,
    ));
    for i in 0..7 {
        let seed = key.wrapping_add(i * 43);
        let r = |n| noise(seed.wrapping_add(n));
        let p = center + V((r(3) - 0.5) * 7.8, 0., (r(4) - 0.5) * 7.8);
        let d2 = clearance(p, trails);
        if d2 < 4.9 {
            continue;
        }
        let k = (d2.sqrt() - 1.53).clamp(0.48, 3.1);
        let (s, c) = (2. * PI * r(6)).sin_cos();
        if i == 0 || (d2 < 39. && r(8) < 0.37) {
            let size = (0.42 + 0.8 * r(10)).min(k * 0.72);
            batches[TUFT].push(model(
                p,
                V(c, 0., s),
                Y,
                V(size, size, size),
                0.,
                0.76 + r(5) * 0.38,
            ));
        }
        if d2 < 16. {
            continue;
        }
        // Larger, overlapping foliage closes the distant horizon. Keep the
        // entire length of an arching frond out of the walking corridor.
        let climb = 0.7 + 2.1 * r(12);
        let front = V(c, climb, s).unit();
        let size = (0.52 + 0.92 * r(16)).min((d2.sqrt() - 2.6) * 0.16);
        let normal = front.cross(Y).cross(front).unit();
        batches[LEAF].push(model(
            p - Y * 0.23,
            front,
            normal,
            V(size * 0.87, size, size),
            0.,
            0.24 + r(17) * 0.42,
        ));
    }
}

pub(super) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    trails: &[Option<Trail>; 2],
    glade: Matrix,
    data: &[u32],
    camera: Camera,
) {
    let Some(first) = &trails[0] else {
        batches[BACKDROP].push(glade);
        return;
    };
    if camera.center.2 + camera.distance.max(14.) < 34. {
        return;
    }
    for (i, trail) in trails.iter().enumerate() {
        let Some(trail) = trail else {
            continue;
        };
        let site = trail.site;
        let p = STOCK + (4 + i) * STOCK_STRIDE;
        let held = data[p + 1];
        let capacity = data[p + 2].max(41);
        // Eight ranks on each new crown. The final forty pieces thin
        // the blade hanging into the trail after the canopy is bare.
        let mut crown = model(site.pos, Z, Y, V(1., 1., 1.), 0., 1.);
        crown[1][3] = 0.4 * held.saturating_sub(40) as f32 / (capacity - 40) as f32;
        crown[2][3] = 2.;
        batches[PIPER + i].push(crown);
        // Clumps of low litter, moss and young fruiting bodies around
        // the crown frame a clear strip of mud at the cutting edge.
        let bank = if site.inga { 1. } else { -1. };
        for j in 0..11 {
            let seed = site.key.wrapping_add(j * 197);
            let a = (j as f32 * 0.37 - 1.56) + noise(seed) * 0.19;
            let (sin, cos) = a.sin_cos();
            let offset = V(bank * cos * 4.83, 0., sin * 4.3 - 1.3);
            let point = site.pos + offset;
            if offset.2 < -2.7 && offset.0.abs() < 2.8 {
                continue;
            }
            let k = 0.41 + noise(seed.wrapping_add(1)) * 0.85;
            batches[TUFT].push(model(
                point,
                V(sin, 0., cos),
                Y,
                V(k, k * 1.19, k),
                0.,
                0.67 + k * 0.35,
            ));
        }
    }
    for row in 0..if trails[1].is_some() { 7 } else { FIRST_ROWS } {
        let z = 60. + 8. * row as f32;
        for col in 0..8 {
            let center = V(-12. + 8. * col as f32, 0., z);
            let delta = center - camera.center;
            if delta.dot(delta) > (camera.distance + 26.).powi(2) {
                continue;
            }
            let key = if row < FIRST_ROWS {
                first.site.key
            } else {
                trails[1].as_ref().map_or(0, |t| t.site.key)
            };
            cover(
                batches,
                trails,
                key.wrapping_add((8 * row + col) * 0x1b4d3),
                center,
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scene(count: usize) -> Scene {
        let mut scene = Scene::default();
        let d = &mut scene.input;
        d[..3].copy_from_slice(&[VERSION, 920, HEADER as u32]);
        d[RANGE] = 1;
        d[INTERIOR] = 1;
        d[WILDS] = 1;
        d[DIG] = ant_protocol::NURSERY_INITIAL;
        d[DIG + DIG_STRIDE] = ant_protocol::NURSERY_INITIAL;
        d[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        let sites = [[1, 13, 68, 650687855], [1, 23, 83, 681469278]];
        for (i, site) in sites.iter().take(count).enumerate() {
            let p = SITES + i * SITE_STRIDE;
            d[p..p + SITE_STRIDE].copy_from_slice(site);
            let p = STOCK + (4 + i) * STOCK_STRIDE;
            d[p..p + STOCK_STRIDE].copy_from_slice(&[116, 116, 116]);
            d[REPORTS + REPORT_SUMMARY + (5 + i) * PATCH_REPORT - 1] = 120;
        }
        assert!(scene.accept(HEADER));
        scene
    }

    #[test]
    fn site_views_fit_both_aspects_and_respect_private_reports() {
        let mut s = scene(2);
        for i in 0..2 {
            s.control(11, 8. + i as f32, 0.);
            let report = REPORTS + REPORT_SUMMARY + (4 + i) * PATCH_REPORT;
            for aspect in [1.6, 390. / 844.] {
                s.frame(0., 0., aspect);
                assert_eq!(s.counts[BLADE], 6);
                assert_eq!(s.stock_at(0., -0.19), 7 + i as u32);
                s.input[report] = u32::MAX;
                assert_eq!(s.stock_at(0., -0.19), 0);
                s.input[report] = 0;
            }
        }
    }

    #[test]
    fn next_discovery_preserves_the_old_forest() {
        let mut s = scene(1);
        s.control(11, 8., 0.);
        s.frame(0., 0., 1.6);
        assert_eq!(s.counts[BLADE], 5);
        assert_eq!(s.counts[BACKDROP], 0);
        let before = s.batches.clone();
        s.input = scene(2).input;
        assert!(s.accept(HEADER));
        s.frame(0., 0., 1.6);
        assert!(s.batches[REACH].len() > before[REACH].len());
        for mesh in [PIPER, REACH, TUFT, LEAF] {
            assert!(before[mesh].iter().all(|m| s.batches[mesh].contains(m)));
        }
        let mut reload = scene(2);
        reload.control(11, 8., 0.);
        reload.frame(0., 0., 1.6);
        assert_eq!(s.models, reload.models);
    }

    #[test]
    fn scouts_and_carriers_follow_bends_to_their_own_blade() {
        let mut data = scene(2).input;
        let lanes = [0.; LANES];
        let cuts = [model(V(0.92, 0., 4.), Z, Y, V(1., 1., 1.), 0., 1.); 4];
        for (a, b) in [
            ([10, 66], [26, 88]),
            ([16, 72], [20, 82]),
            ([13, 68], [23, 83]),
        ] {
            data[SITES + 1..SITES + 3].copy_from_slice(&a);
            data[SITES + SITE_STRIDE + 1..SITES + SITE_STRIDE + 3].copy_from_slice(&b);
            for patch in [5, 6] {
                let Some(trail) = Trail::read(&data, patch) else {
                    panic!("missing route to generated site");
                };
                for scout in [0, 1] {
                    let duration = (120 + 20 * (patch - 5)) / (1 + scout);
                    let trip = [0, 17, patch, scout, 0, duration];
                    let mut previous = None;
                    for tick in duration * 15..duration * 45 {
                        let now = tick as f32 / 60.;
                        let mut w = travel(&lanes, &trip, now, Some(&trail));
                        harvest::visit(&mut w, &cuts, &lanes, &trip, Some(&trail));
                        assert_eq!(w.loaded, scout == 0 && tick >= duration * 30);
                        if tick == duration * 30 {
                            let gap = trail.site.pos - w.pos;
                            assert!(gap.0.abs() < 2. && (2.7..6.8).contains(&gap.2));
                        }
                        if let Some(last) = previous {
                            let step = w.pos - last;
                            assert!(step.dot(step) < 0.04);
                        }
                        previous = Some(w.pos);
                    }
                }
            }
        }
    }
}
