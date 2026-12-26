//! The worker publishes permanent site coordinates once a scout sets out.
//! Both traffic lanes and the forest use that record, even on a cold start.
use super::*;
use ant_protocol::Patch;

const REACH: usize = 31;
const PIPER: usize = 32;
const INGA: usize = 33;
const TUFT: usize = 34;
const BACKDROP: usize = 35;
const CACAO: usize = 40;
const DUFF: usize = 42;
// Only the thin curled sheet moves in a gust. Signal the litter
// instance separately from soil and vegetation that share its UVs.
const DRY_LEAF: f32 = 42.;
const UNDERSTORY: usize = 43;
const BUTTRESS: usize = 44;
const RAINFOREST: usize = 45;
const GROUNDCOVER: usize = 46;
const STANDS: [usize; Patch::GENERATED.len()] = [PIPER, INGA, CACAO];
pub(super) type Trails = [Option<Trail>; Patch::GENERATED.len()];
use ant_protocol::approach::{LEAD, STEPS, trace};
const FIRST_ROWS: u32 = 4;
const FIRST_EDGE: f32 = 56. + 8. * FIRST_ROWS as f32;

#[derive(Clone, Copy)]
pub(super) struct Site {
    pub pos: V,
    pub key: u32,
    species: Patch,
}

impl Site {
    pub fn read(data: &[u32], patch: u32) -> Option<Self> {
        let index = patch.checked_sub(5)? as usize;
        let species = *Patch::GENERATED.get(index)?;
        let p = SITES + SITE_STRIDE * index;
        (data[p] != 0).then(|| Self {
            pos: V(data[p + 1] as i32 as f32, 0., data[p + 2] as i32 as f32),
            key: data[p + 3],
            species,
        })
    }

    pub fn stock_id(self) -> u32 {
        match self.species {
            Patch::Piper => 7,
            Patch::Inga => 8,
            _ => 22, // The thirteen nursery beds occupy 9..=21.
        }
    }

    pub fn crown(self) -> V {
        self.pos
            + match self.species {
                Patch::Inga => V(1.93, 1.48, 0.),
                Patch::Cacao => V(-2.18, 1.86, -0.12),
                _ => V(-2.29, 1.48, 0.),
            }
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
        if self.species == Patch::Cacao {
            return Camera {
                center: self.pos + V(-0.61, 1.53, -2.64),
                yaw: -PI * 0.5 + 0.46 - 0.24 * tall,
                pitch: 0.394 + 0.065 * tall,
                distance: 12.20 + 2.56 * tall,
                aspect,
            };
        }
        let inga = self.species == Patch::Inga;
        let bank = if inga { 1. } else { -1. };
        Camera {
            center: self.pos + V(0.59 * bank, if inga { 1.38 } else { 1.18 }, -2.79),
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
    understory: Vec<(usize, Matrix)>,
    pub length: f32,
    scout_seconds: f32,
}
pub(super) fn piper_search(patch: u32, scout: bool, seconds: u32) -> bool {
    patch == 5 && scout && seconds == 54
}

impl Trail {
    pub fn read(data: &[u32], patch: u32) -> Option<Self> {
        let site = Site::read(data, patch)?;
        let mut sites = [(0, 0, 0); 3];
        for (i, record) in sites.iter_mut().enumerate().take((patch - 4) as usize) {
            let at = SITES + i * SITE_STRIDE;
            if data[at] == 0 {
                return None;
            }
            *record = (data[at + 1] as i32, data[at + 2] as i32, data[at + 3]);
        }
        let mut path = Vec::with_capacity(1 + (patch as usize - 2) * STEPS);
        let length = trace(site.species, sites, |distance, [x, z], [dx, dz]| {
            path.push(Sample {
                distance,
                center: V(x, 0., z),
                forward: V(dx, 0., dz).unit(),
            });
        });
        let understory = if site.species == Patch::Cacao {
            cacao_edge(site, V(sites[1].0 as f32, 0., sites[1].1 as f32), &path)
        } else {
            Vec::new()
        };
        Some(Self {
            site,
            path,
            length,
            understory,
            // Generated stands have one travel time for both colonies.
            scout_seconds: data[REPORTS + REPORT_SUMMARY + patch as usize * PATCH_REPORT - 1]
                as f32
                * 0.5,
        })
    }

    // A short Piper search keeps the ordinary scout's speed across the
    // creek. Only the extent of this walk changes, never the site's path.
    pub fn search_limit(&self, trip: &[u32]) -> Option<f32> {
        let seconds = trip[5] - trip[4];
        piper_search(trip[2], trip[3] != 0, seconds)
            .then(|| self.length * seconds as f32 / self.scout_seconds.clamp(60., 64.))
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

// Site geometry is independent of the current owner, harvest progress
// and approach traffic. A changed starting point invalidates every later
// bend as well, even when replaying a different world in the same scene.
pub(super) fn refresh(trails: &mut Trails, data: &[u32]) {
    let mut changed = false;
    for (i, trail) in trails.iter_mut().enumerate() {
        let patch = 5 + i as u32;
        let identity = |s: Site| (s.key, s.pos.0, s.pos.2);
        changed |=
            trail.as_ref().map(|t| identity(t.site)) != Site::read(data, patch).map(identity);
        if changed {
            *trail = Trail::read(data, patch);
        }
    }
}

pub(super) fn camera(trails: &Trails, patch: u32, aspect: f32) -> Option<Camera> {
    trails
        .get(patch.checked_sub(5)? as usize)?
        .as_ref()
        .map(|t| t.site.camera(aspect))
}

pub(super) fn overlook(trails: &Trails, site: u32, aspect: f32) -> Option<Camera> {
    let origin = trails[2].as_ref()?.site.pos;
    let tall = locomotion::ease((1.25 - aspect) / 0.78);
    Some(if site == 13 {
        Camera {
            center: origin + V(-8.5, 2.15, 7.95),
            yaw: -1.24,
            pitch: 0.36,
            distance: 9. + 2.2 * tall,
            aspect,
        }
    } else {
        Camera {
            center: origin + V(-1.7 - 0.95 * tall, 3.65 + tall, -0.85),
            yaw: -1.36 - 0.14 * tall,
            pitch: 0.14,
            distance: 21.4 + 5. * tall,
            aspect,
        }
    })
}

// Piper leaves a strip of level soil along its open shoulder. Reserve
// that aperture from the start; opening Inga must never move old foliage.
fn clearance(p: V, trails: &Trails, canopy: bool) -> f32 {
    let mut d2 = f32::INFINITY;
    for trail in trails.iter().flatten() {
        let site = trail.site;
        if (site.species != Patch::Piper && p.2 < FIRST_EDGE)
            || (site.species == Patch::Cacao && p.2 < 112. && p.0 < 48.)
        {
            continue;
        }
        let offset = p - site.pos;
        // A buttress occupies the left edge of the new clearing. Keep
        // full-height fronds off its face on the newly revealed tiles.
        if site.species == Patch::Cacao {
            let root = offset - V(-8.5, 0., 7.95);
            d2 = d2.min(root.dot(root));
        }
        let dz = offset.2 - offset.2.clamp(-6., 0.);
        d2 = d2.min(offset.0 * offset.0 + dz * dz);
        for sample in trail.path.iter().step_by(2) {
            let gap = p - sample.center;
            d2 = d2.min(gap.dot(gap));
        }
        if site.species == Patch::Piper && p.2 < FIRST_EDGE {
            let x = site.pos.0 + 3.91 + noise(site.key);
            let t = ((p.2 - 56.) / (site.pos.2 - 58.5)).clamp(0., 1.);
            let edge = 7.42 + (x - 7.42) * locomotion::ease(t);
            let travel = ((p.2 - site.pos.2 + 2.5) * 0.16).clamp(0., 1.);
            let flare = if canopy { travel * 12. } else { 0. };
            let dx =
                p.0.clamp(edge - 0.88 - flare, edge + 1.1 + travel * (26. - x) + flare) - p.0;
            d2 = d2.min(dx * dx);
        } else if canopy && site.species == Patch::Inga && p.2 < 112. && p.0 < 48. {
            // A future scout can choose *either* shoulder. Reserve both
            // from the first Inga tile so discovery never moves a fern.
            let width = (offset.2 + 3.).clamp(0., 9.);
            let dx = offset.0.abs().clamp(4., 12. + width) - offset.0.abs();
            d2 = d2.min(dx * dx);
        }
    }
    d2
}

// Rendering and foot placement share the same permanent tile transform.
// Sampling the submitted instances would make feet depend on the camera.
fn tile_key(trails: &Trails, row: u32, col: u32) -> u32 {
    let (stand, stride) = if row >= 7 || col >= 8 {
        (2, 10)
    } else if row < FIRST_ROWS {
        (0, 8)
    } else {
        (1, 8)
    };
    let key = trails[stand].as_ref().map_or(0, |t| t.site.key);
    key.wrapping_add((row * stride + col) * 0x1b4d3)
}

fn tile_pose(key: u32) -> (V, f32) {
    let axis = match key % 4 {
        0 => Z,
        1 => V(1., 0., 0.),
        2 => Z * -1.,
        _ => V(-1., 0., 0.),
    };
    (axis, 0.76 + noise(key.wrapping_add(9)) * 0.52)
}

const GRID: usize = 17 * 17;
pub(super) const GROUND_WORDS: usize = GRID + 64 * 6 * 3;

pub(super) fn ground(trails: &Trails, heights: &[f32], toe: V) -> f32 {
    let row = ((toe.2 - 56.) / 8.) as u32;
    let col = ((toe.0 + 16.) / 8.) as u32;
    let origin = V(-12. + 8. * col as f32, 0., 60. + 8. * row as f32);
    let (axis, rise) = tile_pose(tile_key(trails, row, col));
    let x = (toe - origin).dot(Y.cross(axis));
    let z = (toe - origin).dot(axis);
    let u = (2. * x + 8.).clamp(0., 16.);
    let v = (2. * z + 8.).clamp(0., 16.);
    let i = (u as usize).min(15);
    let j = (v as usize).min(15);
    let a = u - i as f32;
    let b = v - j as f32;
    let k = i + 17 * j;
    // Match the exact two faces of each half-length cell. The build
    // verifies the diagonal and the five flanks of each gravel grain.
    let mut h = if a + b <= 1. {
        heights[k] * (1. - a - b) + heights[k + 1] * a + heights[k + 17] * b
    } else {
        heights[k + 18] * (a + b - 1.) + heights[k + 1] * (1. - b) + heights[k + 17] * (1. - a)
    };
    for grain in heights[GRID..].as_chunks::<18>().0 {
        let dx = x - grain[0];
        let dz = z - grain[2];
        if dx.abs() > 0.051 || dz.abs() > 0.051 || grain[1] <= h {
            continue;
        }
        let peak = V::from(grain);
        let mut p = V::from(&grain[15..]) - peak;
        for edge in grain[3..].as_chunks::<3>().0 {
            let q = V::from(edge) - peak;
            let det = p.0 * q.2 - p.2 * q.0;
            let s = (dx * q.2 - dz * q.0) / det;
            let t = (dz * p.0 - dx * p.2) / det;
            if s >= 0. && t >= 0. && s + t <= 1. {
                h = h.max(peak.1 + s * p.1 + t * q.1);
                break;
            }
            p = q;
        }
    }
    rise * h
}

fn cover(batches: &mut [Vec<Matrix>; MESHES], trails: &Trails, key: u32, center: V, canopy: bool) {
    let (axis, rise) = tile_pose(key);
    batches[REACH].push(model(
        center,
        axis,
        Y,
        V(1., rise, 1.),
        0.,
        0.93 + noise(key.wrapping_add(2)) * 0.15,
    ));
    for i in 0..7 {
        let seed = key.wrapping_add(i * 43);
        let r = |n| noise(seed.wrapping_add(n));
        let p = center + V((r(3) - 0.5) * 7.8, 0., (r(4) - 0.5) * 7.8);
        let d2 = clearance(p, trails, canopy);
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
        // On the grove floor, break up the wall of parallel blades.
        // Scatter narrow emerging leaves among the arching older ones.
        let grove = canopy && p.2 > 92.;
        let climb = if grove { 0.35 + r(11) * climb } else { climb };
        let width = if grove { 0.46 + r(15) * 0.41 } else { 0.87 };
        let front = V(c, climb, s).unit();
        // Low young growth on the two shoulders leaves sightlines
        // over Inga into either future clearing, even before discovery.
        let height = if canopy && (p.0 - 23.).abs() > 9. {
            0.4 + 1.04 * locomotion::ease(((p.2 - 83.).abs() - 8.) / 7.)
        } else {
            1.44
        };
        let size = (0.52 + 0.92 * r(16))
            .min((d2.sqrt() - 2.6) * 0.16)
            .min(height);
        let normal = front.cross(Y).cross(front).unit();
        batches[LEAF].push(model(
            p - Y * 0.23,
            front,
            normal,
            V(size * width, size, size),
            0.,
            if grove {
                0.15 + r(17) * 0.34
            } else {
                0.24 + r(17) * 0.42
            },
        ));
    }
}

// Reserve the actual bend, including the inside of the turn, instead
// of borrowing the broad clearance for *future* trails used by cover().
// A carrier swings almost three lengths out at the cutting margin. Keep
// the leaf tip clear for the scout that rounds it without cutting.
fn cacao_room(p: V, site: Site, inga: V, path: &[Sample]) -> f32 {
    let offset = p - site.pos;
    let margin = |width: f32, start, end| {
        let dx = (offset.0.abs() - width).max(0.);
        let dz = offset.2 - offset.2.clamp(start, end);
        (dx * dx + dz * dz).sqrt()
    };
    let room = margin(2.29, -7.86, 0.48).min(margin(3.94, -6.52, -3.18));
    let mut nearest = f32::INFINITY;
    for pair in path.windows(2).rev().take(2 * STEPS) {
        let to = p - pair[0].center;
        let step = pair[1].center - pair[0].center;
        let gap = to - step * (to.dot(step) / step.dot(step)).clamp(0., 1.);
        nearest = nearest.min(gap.dot(gap));
    }
    // The inside bank can curl back towards the earlier Inga blade.
    let old = p - inga;
    room.min(nearest.sqrt() - 1.86)
        .min(old.dot(old).sqrt() - 8.6)
}

// The dark fans sit behind the trunks, with small groups of much younger
// plants beside the tree. Keep the foreground low in both camera aspects.
fn cacao_edge(site: Site, inga: V, path: &[Sample]) -> Vec<(usize, Matrix)> {
    let mut edge = Vec::with_capacity(192);
    let leaf = |p, angle: f32, rise, size, tint| {
        let (s, c) = angle.sin_cos();
        let front = V(s, rise, c).unit();
        model(
            p,
            front,
            front.cross(Y).cross(front).unit(),
            V(size * 0.83, size, size),
            0.,
            tint,
        )
    };
    for i in 0..9 {
        let key = site.key.wrapping_add(903 + 43 * i);
        let p = site.pos
            + V(
                -14. + 2.87 * i as f32 + 2.2 * noise(key),
                -0.24,
                14. + 4. * noise(key.wrapping_add(9)),
            );
        for j in 0u32..3 {
            let r = |n| noise(key.wrapping_add(10 * j + n));
            let angle = (j as f32 - 1.) * 0.82 + 0.73 * (r(2) - 0.5);
            edge.push((
                LEAF,
                leaf(
                    p,
                    angle,
                    0.53 + 2.1 * r(3),
                    (0.58 + 0.92 * r(5)) * if (2..=5).contains(&i) { 0.42 } else { 0.74 },
                    0.10 + 0.17 * r(6),
                ),
            ));
        }
    }
    // Litter catches against mossy humps in irregular drifts. Independent
    // width, height and tone keep the youngest clumps close to the soil.
    let mut drift = |p: V, key: u32, scale: f32, planted: bool| {
        let r = |i| noise(key.wrapping_add(i));
        let room = cacao_room(p, site, inga, path);
        let size = scale.min(room / 1.26);
        // Clonal groups at the transition from damp soil to deep shade.
        // Replace the old repeated tufts here, retaining their litter.
        let rosette = planted || (room > 0.7 && r(8) < 0.33);
        if rosette {
            let (s, c) = (r(72) * 2. * PI).sin_cos();
            let k = (scale * (1.15 + 0.27 * r(73))).min(room / 1.5);
            if k > 0.27 {
                edge.push((
                    GROUNDCOVER,
                    model(
                        p,
                        V(s, 0., c),
                        Y,
                        V(k, k * (0.44 + 0.53 * r(74)), k),
                        0.,
                        0.74 + 0.44 * r(75),
                    ),
                ));
            }
        } else if size > 0.31 {
            let (s, c) = (2. * PI * r(1)).sin_cos();
            edge.push((
                TUFT,
                model(
                    p,
                    V(s, 0., c),
                    Y,
                    V(
                        size * (0.64 + 0.36 * r(2)),
                        size * (0.59 + 0.86 * r(3)),
                        size,
                    ),
                    0.,
                    0.52 + 0.49 * r(4),
                ),
            ));
        }
        if room > 1.45 && planted && r(76) > 0.48 {
            let angle = (p.0 - site.pos.0).signum() * 1.63;
            let a = angle + 0.96 * (r(85) - 0.5);
            let size = (0.18 + 0.25 * r(90)).min(room / 8.9);
            edge.push((
                LEAF,
                leaf(p - Y * 0.06, a, 0.42 + r(97), size, 0.37 + 0.48 * r(102)),
            ));
        }
        for j in 0..4 {
            let k = 12 * j + 7;
            let (s, c) = (2. * PI * r(k)).sin_cos();
            let center = p + V(s, 0., c) * (0.58 + 1.72 * r(k + 1));
            let size = (0.34 + 0.79 * r(k + 2)).min(cacao_room(center, site, inga, path) / 1.15);
            if size > 0.24 {
                let (s, c) = (2. * PI * r(k + 3)).sin_cos();
                edge.push((
                    DUFF,
                    model(
                        center + Y * 0.006,
                        V(s, 0., c),
                        Y,
                        V(size * (0.57 + 0.43 * r(k + 4)), 0.6 + 0.65 * r(k + 5), size),
                        DRY_LEAF,
                        0.54 + 0.69 * r(k + 6),
                    ),
                ));
            }
        }
    };
    for (i, (x, z, size, planted)) in [
        (-7.6, 2.3, 1.4, true),
        (-5.4, 0.1, 0.78, true),
        (-4.4, -1.7, 0.41, false),
        (-6.8, -2.9, 0.91, true),
        (-5.7, -4.9, 0.45, false),
        (-3.5, -8.1, 0.61, false),
        (-2.5, 2.2, 0.82, false),
        (0.4, 1.75, 0.53, false),
        (2.1, 2.35, 1.21, true),
        (4.4, 0.51, 1.13, true),
        (3.4, -1.2, 0.58, false),
        (5.3, -2.2, 0.73, false),
        (6.3, -3.52, 1.07, true),
        (5.43, -5.2, 0.49, false),
        (4.7, -6.1, 0.36, false),
        (7.3, -6.9, 0.77, true),
        (-11.4, 5.2, 1.38, true),
        (-5.6, 5.9, 1.24, true),
        (7.8, 3.2, 1.65, true),
        (-9.4, -4.1, 1.51, true),
        (-6.8, -7.4, 0.89, true),
    ]
    .into_iter()
    .enumerate()
    {
        let key = site.key.wrapping_add(1870 + 203 * i as u32);
        let p = site.pos
            + V(
                x + noise(key) - 0.5,
                0.,
                z + noise(key.wrapping_add(81)) - 0.5,
            );
        drift(p, key, size, planted);
    }
    for (i, step) in path.iter().rev().take(STEPS).enumerate().step_by(3) {
        for side in 0..2 {
            let key = site.key.wrapping_add(5003 + i as u32 * 251 + side * 116);
            let bank = if side == 0 { -1. } else { 1. };
            let p = step.center + Y.cross(step.forward) * (bank * (3.12 + noise(key) * 1.48));
            drift(p, key, 0.42 + noise(key.wrapping_add(67)) * 0.86, false);
        }
    }
    // Windrows of the smallest scraps sit closer to the trail than the
    // hummocks. Follow the tangent, then let a few lie across the grain.
    for (i, step) in path.iter().rev().take(STEPS).enumerate() {
        let key = site.key.wrapping_add(11937 + 19 * i as u32);
        let r = |n| noise(key.wrapping_add(n));
        let side = if i % 2 == 0 { 1. } else { -1. };
        let across = Y.cross(step.forward) * side;
        let center = step.center + across * (2.32 + 0.56 * r(1)) + step.forward * (r(2) - 0.5);
        let size = (0.44 + 0.46 * r(3)).min(cacao_room(center, site, inga, path) / 1.15);
        if size > 0.32 {
            let (s, c) = (2.6 * r(4) - 1.1).sin_cos();
            edge.push((
                DUFF,
                model(
                    center + Y * 0.009,
                    step.forward * c + across * s,
                    Y,
                    V(size * 0.82, 0.51 + 0.29 * r(5), size),
                    DRY_LEAF,
                    0.73 + 0.56 * r(6),
                ),
            ));
        }
    }
    edge
}

// Registered to the nearest open flower on the trunk in blossom.py.
const FLOWER: V = V(-2.19, 2.655, -0.282);

pub(super) fn at_flower(trails: &Trails, camera: Camera) -> bool {
    trails[2].as_ref().is_some_and(|trail| {
        let target = camera.center - (trail.site.pos + FLOWER);
        camera.distance < 3.5 && target.dot(target) < 1.
    })
}

pub(super) fn flower_camera(trails: &Trails, aspect: f32) -> Option<Camera> {
    let site = trails[2].as_ref()?.site;
    Some(Camera {
        center: site.pos + FLOWER + V(0.035, 0.008, -0.024),
        yaw: -1.29,
        pitch: 0.,
        distance: (0.563 / aspect).max(0.65),
        aspect,
    })
}

// The two render passes share instance lists. A plant may cast a shadow
// onto the path even when the lens looks away from it.
pub(super) fn visible_in_grove(camera: Camera) -> impl Fn(V, V) -> bool {
    grove_bounds(camera, true)
}

fn grove_bounds(camera: Camera, shadows: bool) -> impl Fn(V, V) -> bool {
    let [eye, right, up, front] = camera.frame(0.);
    let horizontal = V::from(&front) * (right[3].abs() / eye[3]);
    let vertical = V::from(&front) * (1. / eye[3]);
    let ray_spread = up[2].abs() + right[2].abs() * right[3].abs();
    let looking_ahead = front[2] * eye[3] > ray_spread;
    let looking_back = front[2] * eye[3] < -ray_spread;
    let eye = V::from(&eye);
    let right = V::from(&right);
    let up = V::from(&up);
    let planes = [
        horizontal + right,
        horizontal - right,
        vertical + up,
        vertical - up,
    ];
    // Enclose both the ordinary focus and the Cacao lens's extra 1.28
    // units along front. Include snapping to a 1 / 51.2 shadow texel.
    let shift = V::from(&front) * 0.64;
    let center = camera.center + shift;
    move |p, half| {
        // Match the 40-unit square in both shadow shaders.
        if shadows
            && (p.0 + 0.52 * p.1 - center.0).abs() <= 20.08 + shift.0.abs() + half.0 + 0.52 * half.1
            && (p.2 - 0.68 * p.1 - center.2).abs() <= 20.08 + shift.2.abs() + half.2 + 0.68 * half.1
        {
            return true;
        }
        // A broad grove can span every side plane while sitting fully
        // behind the eye. Reject if all four rays point away.
        if (looking_ahead && p.2 + half.2 < eye.2) || (looking_back && p.2 - half.2 > eye.2) {
            return false;
        }
        planes
            .iter()
            .all(|&n| (eye - p).dot(n) <= half.dot(V(n.0.abs(), n.1.abs(), n.2.abs())))
    }
}

pub(super) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    trails: &Trails,
    glade: Matrix,
    data: &[u32],
    camera: Camera,
) {
    if trails[0].is_none() {
        batches[BACKDROP].push(glade);
        return;
    }
    if camera.center.2 + camera.distance.max(14.) < 34. {
        return;
    }
    let evergreen = batches[LEAF].len();
    for (i, trail) in trails.iter().enumerate() {
        let Some(trail) = trail else {
            continue;
        };
        let site = trail.site;
        let p = STOCK + (4 + i) * STOCK_STRIDE;
        let held = data[p + 1];
        let capacity = data[p + 2].max(41);
        // These local mesh coordinates select the shader's 20-rank mode.
        // Reserve the final forty pieces for the low cutting blade.
        let mut crown = model(site.pos, Z, Y, V(1., 1., 1.), 0., 1.);
        let ranks = if site.species == Patch::Cacao {
            16.
        } else {
            8.
        };
        crown[1][3] = (ranks / 20.) * held.saturating_sub(40) as f32 / (capacity - 40) as f32;
        crown[2][3] = 2.;
        if site.species == Patch::Cacao {
            let close = at_flower(trails, camera);
            // 13 folds the simple flowers back into the trunk in both
            // passes so only the close mesh occupies this spot.
            crown[3][3] = if close { 13. } else { 12. };
            if close {
                batches[BLOSSOM].push(model(site.pos, Z, Y, V(1., 1., 1.), 43., 1.));
            }
        }
        batches[STANDS[i]].push(crown);
        if site.species == Patch::Cacao {
            if site.pos.2 - camera.center.2 < 30. + camera.distance {
                batches[UNDERSTORY].push(model(site.pos, Z, Y, V(1., 1., 1.), 0., 1.));
                let visible = visible_in_grove(camera);
                if visible(site.pos + V(-8.5, 15.5, 10.5), V(8.5, 16.5, 7.5)) {
                    batches[BUTTRESS].push(model(site.pos, Z, Y, V(1., 1., 1.), 0., 1.));
                }
                // Only the distant trees vary in height and spacing.
                // Roots, climbers and the walkable floor stay registered.
                // This layer never enters the shadow pass.
                let width = 0.96 + 0.08 * noise(site.key.wrapping_add(1061));
                let height = 0.94 + 0.12 * noise(site.key.wrapping_add(1062));
                if grove_bounds(camera, false)(
                    site.pos + V(0., 28. * height, 38.),
                    V(81. * width, 31. * height, 33.),
                ) {
                    batches[RAINFOREST].push(model(site.pos, Z, Y, V(width, height, 1.), 0., 1.));
                }
                for &(batch, matrix) in &trail.understory {
                    batches[batch].push(matrix);
                }
            }
            continue;
        }
        // Clumps of low litter, moss and young fruiting bodies around
        // the crown frame a clear strip of mud at the cutting edge.
        let bank = if site.species == Patch::Inga { 1. } else { -1. };
        for j in 0..11 {
            let seed = site.key.wrapping_add(j * 197);
            let a = (j as f32 * 0.37 - 1.56) + noise(seed) * 0.19;
            let (sin, cos) = a.sin_cos();
            let offset = V(bank * cos * 4.83, 0., sin * 4.3 - 1.3);
            if offset.2 < -2.7 && offset.0.abs() < 2.8 {
                continue;
            }
            let point = site.pos + offset;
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
    let (rows, cols) = if trails[2].is_some() {
        (10, 10)
    } else if trails[1].is_some() {
        (7, 8)
    } else {
        (FIRST_ROWS, 8)
    };
    // Before Cacao, a shallow copy of the ravine closes the exposed
    // rear edge of the last row. Its first vertices are below the soil.
    // Keep it beyond all harvest sites and out of the shadow pass.
    if trails[2].is_none() {
        let edge = 56. + 8. * rows as f32;
        let origin = V(16., -0.18, edge - 13.);
        if grove_bounds(camera, false)(origin + V(0., 19., 32.), V(81., 23., 28.)) {
            batches[RAINFOREST].push(model(origin, Z, Y, V(1., 0.72, 0.84), 0., 0.84));
        }
    }
    // Cull before measuring clearance along each path. The tile
    // includes up to 3.9 units of scatter and 1.44x arching fronds.
    let visible = visible_in_grove(camera);
    for row in 0..rows {
        let z = 60. + 8. * row as f32;
        for col in 0..cols {
            let center = V(-12. + 8. * col as f32, 0., z);
            let delta = center - camera.center;
            if delta.dot(delta) > (camera.distance + 26.).powi(2)
                || (camera.center.2 > FIRST_EDGE && !visible(center, V(18., 14., 18.)))
            {
                continue;
            }
            cover(
                batches,
                trails,
                tile_key(trails, row, col),
                center,
                data[CANOPY_ROUTE] != 0,
            );
        }
    }
    if camera.center.2 > FIRST_EDGE {
        for (mesh, half) in [
            (PIPER, V(5., 4., 3.6)),
            (INGA, V(5.6, 4.6, 4.1)),
            (REACH, V(4.1, 0.12, 4.1)),
            (DUFF, V(1.32, 0.28, 1.32)),
        ] {
            batches[mesh].retain(|m| visible(V::from(&m[3]), half));
        }
        batches[GROUNDCOVER].retain(|m| {
            let axis = V::from(&m[2]);
            let radius = axis.dot(axis).sqrt() * 1.5;
            visible(
                V::from(&m[3]) + Y * m[1][1],
                V(radius, 1.21 * m[1][1], radius),
            )
        });
        batches[TUFT].retain(|m| {
            let axis = V::from(&m[2]);
            let extent = axis.dot(axis).sqrt() * 1.3;
            visible(V::from(&m[3]), V(extent, m[1][1] * 0.8, extent))
        });
        // The crossing's persistent leaf prefix belongs to Scene::pack.
        // The low leaf mesh reaches from -0.91 to 8.5 along the midrib.
        // Include its wind bend in the transformed bounds.
        let mut keep = evergreen;
        let abs = |v: V| V(v.0.abs(), v.1.abs(), v.2.abs());
        batches[LEAF].retain(|m| {
            if keep > 0 {
                keep -= 1;
                return true;
            }
            let axis = V::from(&m[2]);
            let half = abs(V::from(&m[0])) * 2.3 + abs(V::from(&m[1])) * 1.1 + abs(axis) * 4.8;
            visible(V::from(&m[3]) + axis * 3.8, half)
        });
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
        if count == 3 {
            for flag in [VISITS, CULTIVATION, SANITATION, CANOPY_ROUTE] {
                d[flag] = 1;
            }
        }
        let sites = [
            [1, 13, 68, 650687855],
            [1, 23, 83, 681469278],
            [1, 8, 99, 3044999028],
        ];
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
    fn a_hidden_clump_stays_if_either_shadow_focus_can_see_it() {
        let camera = Camera {
            center: V(0., 2., 100.),
            yaw: -PI * 0.5,
            pitch: 0.,
            distance: 10.,
            aspect: 0.46,
        };
        let visible = visible_in_grove(camera);
        let point = V::default();
        // Behind the lens. The first canopy projects to z=80.28.
        assert!(visible(V(0., 4., 83.), point));
        assert!(!visible(V(0., 4., 82.), point));
        // Outside the portrait frustum but inside the shifted shadow map.
        assert!(visible(V(12., 0., 121.25), point));
        let grove = V(60., 26., 57.);
        assert!(!visible(V::default(), grove));
        let reverse = visible_in_grove(Camera {
            yaw: PI * 0.5,
            ..camera
        });
        assert!(reverse(V::default(), grove));
    }

    #[test]
    fn flower_lens_keeps_contact_and_switches_to_distant_blossoms_on_exit() {
        let mut s = scene(3);
        s.input[SECONDS] = 1659;
        s.control(11, 17., 0.);
        s.frame(0., 0., 1.6);
        let m = s.batches[MIDGE][0];
        let distance = s.camera.distance;
        s.frame(0., 0.25, 390. / 844.);
        assert_eq!(s.batches[MIDGE][0], m);
        assert!(s.camera.distance > distance);
        s.frame(0., 0., 1.6);
        s.control(2, 0.9, 0.);
        s.control(1, 0.02, -0.01);
        s.frame(0., 0., 1.6);
        assert!(s.camera.distance < distance);
        assert!(s.view[3][1] > 0.009);
        assert_eq!(s.batches[CACAO][0][3][3], 13.);
        assert_eq!((s.counts[BLOSSOM], s.counts[MIDGE]), (1, 1));
        s.control(11, 12., 0.);
        s.frame(0., 0., 1.6);
        assert_eq!((s.counts[BLOSSOM], s.counts[MIDGE]), (0, 0));
        assert_eq!(s.batches[CACAO][0][3][3], 12.);
    }

    #[test]
    fn butterfly_tracks_the_clock_through_pause_and_rotation() {
        let mut s = scene(3);
        s.input[SECONDS] = 1665;
        s.control(11, 15., 0.);
        s.frame(0.25, 0., 1.6);
        assert_eq!((s.counts[BUTTERFLY], s.counts[PERCH]), (1, 1));
        let m = s.batches[BUTTERFLY][0];
        let camera = s.view;
        s.frame(0.25, 0.6, 1.6);
        assert_eq!(s.view, camera);
        s.frame(0.25, 0., 390. / 844.);
        assert!(s.view[3][3] > camera[3][3]);
        assert_eq!(s.batches[BUTTERFLY][0], m);
        s.frame(0.35, 0.1, 1.6);
        assert_ne!(s.batches[BUTTERFLY][0], m);
        s.control(11, 14., 0.);
        s.frame(0.35, 0., 1.6);
        assert_eq!((s.counts[BUTTERFLY], s.counts[PERCH]), (0, 0));
        s.control(11, 15., 0.);
        s.frame(0.25, 0., 1.6);
        assert_eq!(s.batches[BUTTERFLY][0], m);
    }

    #[test]
    fn grove_views_follow_discovery_and_the_distant_forest_stays_out_of_close_shots() {
        for count in [2, 3] {
            let mut s = scene(count);
            for id in [12, 13] {
                s.control(11, id as f32, 0.);
                for aspect in [1.6, 390. / 844.] {
                    s.frame(0., 0., aspect);
                    assert_eq!(s.counts[BUTTRESS], u32::from(count == 3));
                    assert_eq!(s.counts[RAINFOREST], u32::from(count == 3));
                }
            }
            if count == 3 {
                let y = s.camera.center.1;
                s.control(3, 0., 0.);
                assert_eq!(s.camera.center.1, y);
                s.control(3, 0., 100.);
                assert_eq!(s.camera.center.2, 109.);
                s.camera.yaw = PI * 0.5;
                s.camera.distance = 3.;
                s.camera.center = V(8., 1., 99.);
                s.frame(0., 0., 1.6);
                assert_eq!(s.counts[RAINFOREST], 0);
                assert_eq!(s.counts[BUTTRESS], 1);
            }
            s.control(11, 14., 0.);
            s.frame(0., 0., 1.6);
            assert_eq!(
                s.counts[RAINFOREST] + s.counts[BUTTRESS] + s.counts[UNDERSTORY],
                0
            );
        }
    }

    #[test]
    fn reuse_paths_until_a_site_changes_or_disappears() {
        let mut scene = scene(3);
        let Some(old) = &scene.trails[2] else {
            panic!("missing cacao")
        };
        let foliage = old.understory.as_ptr();
        let length = old.length;
        scene.input[SECONDS] += 1;
        scene.input[STOCK + 6 * STOCK_STRIDE + 1] -= 1;
        refresh(&mut scene.trails, &scene.input);
        assert_eq!(
            scene.trails[2].as_ref().map(|t| t.understory.as_ptr()),
            Some(foliage)
        );

        // Same destination, but a different seed moved the first stand.
        scene.input[SITES + 1] += 2;
        refresh(&mut scene.trails, &scene.input);
        assert!(scene.trails[2].as_ref().is_some_and(|t| t.length != length));
        scene.input[SITES..SITES + 3 * SITE_STRIDE].fill(0);
        refresh(&mut scene.trails, &scene.input);
        assert!(scene.trails.iter().all(Option::is_none));
    }

    #[test]
    fn edge_clumps_clear_both_approaches_and_the_loaded_turn() {
        let mut data = scene(3).input;
        for (inga, cacao, key) in [
            ([23, 83], [8, 99], 3044999028),
            ([26, 88], [46, 110], 2),
            ([20, 82], [0, 96], 384),
            ([20, 82], [34, 96], 1204),
        ] {
            data[SITES + SITE_STRIDE + 1..SITES + SITE_STRIDE + 3].copy_from_slice(&inga);
            let at = SITES + 2 * SITE_STRIDE;
            data[at + 1..at + 4].copy_from_slice(&[cacao[0], cacao[1], key]);
            let Some(trail) = Trail::read(&data, 7) else {
                panic!("missing cacao")
            };
            let mut litter = 0;
            let mut triangles = 0;
            for &(mesh, m) in &trail.understory {
                let (extent, cost) = match mesh {
                    LEAF => (8.9, 282),
                    TUFT => (1.26, 798),
                    GROUNDCOVER => (1.5, 450),
                    DUFF => {
                        litter += 1;
                        (1.15, 160)
                    }
                    _ => panic!("unexpected ground cover"),
                };
                triangles += cost;
                let v = V::from(&m[2]);
                let radius = extent * v.dot(v).sqrt();
                let p = V::from(&m[3]);
                for sample in &trail.path {
                    let d = p - sample.center;
                    assert!(d.dot(d).sqrt() >= radius + 1.85);
                }
                let q = p - trail.site.pos;
                for side in [-1., 1.] {
                    let turn = q - V(2.97 * side, 0., -6.75 * 0.73);
                    assert!(turn.dot(turn).sqrt() > radius + 0.95);
                }
            }
            let plants = trail
                .understory
                .iter()
                .filter(|(mesh, _)| *mesh == GROUNDCOVER)
                .count();
            assert!((6..=40).contains(&plants), "{plants} plants");
            assert!(litter >= 45);
            assert!(triangles < 69000, "{triangles} triangles");
        }
    }

    #[test]
    fn far_lens_omits_the_crossing_only_while_looking_away() {
        let mut s = scene(3);
        s.control(11, 10., 0.);
        for aspect in [1.6, 390. / 844.] {
            s.frame(0., 0., aspect);
            assert_eq!(s.counts[TWIG], 0);
            assert_eq!(s.counts[GLADE], 0);
            assert_eq!(s.counts[UNDERSTORY], 1);
            assert!(s.counts[DUFF] > 0);
            let facing = s.models.clone();
            // The cached trees on the banks must survive a manual orbit.
            s.control(1, PI * 0.5 - s.camera.yaw, -s.camera.pitch);
            s.frame(0., 0., aspect);
            assert_eq!(s.counts[TWIG], 1);
            assert_eq!(s.counts[GLADE], 1);
            s.control(11, 10., 0.);
            s.frame(0., 0., aspect);
            assert_eq!(s.models, facing);
        }
        s.control(0, 0., 0.);
        s.frame(0., 0., 1.6);
        assert_eq!(s.counts[TWIG], 1);
        assert_eq!(
            s.counts[UNDERSTORY] + s.counts[DUFF] + s.counts[GROUNDCOVER],
            0
        );
    }

    #[test]
    fn site_views_fit_both_aspects_and_respect_private_reports() {
        let mut s = scene(3);
        for (i, id) in [7, 8, 22].into_iter().enumerate() {
            s.control(11, 8. + i as f32, 0.);
            let report = REPORTS + REPORT_SUMMARY + (4 + i) * PATCH_REPORT;
            for aspect in [1.6, 390. / 844.] {
                s.frame(0., 0., aspect);
                assert_eq!(s.batches[BLADE].len(), 7);
                assert_eq!(s.counts[BLADE], if s.counts[GLADE] == 0 { 3 } else { 7 });
                assert_eq!(s.stock_at(0., -0.19), id);
                s.input[report] = u32::MAX;
                assert_eq!(s.stock_at(0., -0.19), 0);
                s.input[report] = 0;
            }
        }
    }

    #[test]
    fn a_paused_cacao_link_finds_the_cutting_worker_on_the_first_frame() {
        let mut s = scene(3);
        let len = HEADER + TRIP;
        s.input[LENGTH] = len as u32;
        s.input[HEADER..len].copy_from_slice(&[0, 51, 7, 0, 834, 1006]);
        s.cuts = [model(V(0.92, 0., 4.), Z, Y, V(1., 1., 1.), 0., 1.); 4];
        assert!(s.accept(len));
        s.control(9, 51., 0.);
        s.frame(0., 0., 1.6);
        assert_eq!(&s.status[..4], &[51, 7, 1, 0]);
        assert!(s.camera.center.2 > 90.);
        s.control(11, 10., 0.);
        s.frame(0., 0., 390. / 844.);
        assert_eq!(s.counts[WORKER], 1);
        assert_eq!(s.counts[LOW], 0);
    }

    #[test]
    fn both_cacao_approaches_leave_inga_intact_and_preserve_its_pan_range() {
        let mut s = scene(3);
        let at = SITES + 2 * SITE_STRIDE;
        s.input[at..at + SITE_STRIDE].fill(0);
        assert!(s.accept(HEADER));
        s.control(11, 9., 0.);
        s.frame(0., 0., 1.6);
        let before = s.batches.clone();
        assert!(before[CACAO].is_empty());
        for [x, z] in [[8, 99], [43, 105]] {
            s.input[at..at + SITE_STRIDE].copy_from_slice(&[1, x, z, 3044999028]);
            assert!(s.accept(HEADER));
            s.control(11, 9., 0.);
            s.frame(0., 0., 1.6);
            for mesh in [PIPER, INGA, REACH, TUFT, LEAF] {
                assert!(before[mesh].iter().all(|m| s.batches[mesh].contains(m)));
            }
            s.control(3, 100., 0.);
            assert_eq!(s.camera.center.0, (x + 10).max(27) as f32);
            s.control(11, 10., 0.);
            for (stock, scale) in [(116, 0.8), (78, 0.4), (40, 0.), (0, 0.)] {
                s.input[STOCK + 6 * STOCK_STRIDE + 1] = stock;
                s.frame(0., 0., 1.6);
                assert_eq!(s.counts[CACAO], 1);
                assert_eq!(s.batches[CACAO][0][1][3], scale);
                let last = s.batches[BLADE][6];
                assert_eq!(last[3][3], if stock > 0 { -2816. } else { -1. });
            }
        }
    }

    #[test]
    fn footholds_match_both_triangles_and_the_grain_on_every_tile_rotation() {
        let mut s = scene(3);
        s.control(11, 10., 0.);
        s.frame(0., 0., 1.6);
        let mut h = [0.; GROUND_WORDS];
        let k = 9 * 17 + 10;
        h[k + 1] = 0.01;
        h[k + 17] = 0.02;
        h[k + 18] = -0.01;
        // One gravel peak above the center of the tile.
        h[GRID + 1] = 0.04;
        for i in 0..5 {
            let (s, c) = (i as f32 * 2. * PI / 5.).sin_cos();
            h[GRID + 3 + 3 * i] = c * 0.04;
            h[GRID + 5 + 3 * i] = s * 0.04;
        }
        let mut rotations = std::collections::BTreeSet::new();
        for tile in &s.batches[REACH] {
            let x = V::from(&tile[0]);
            let z = V::from(&tile[2]);
            let center = V::from(&tile[3]);
            let height = |u, v| ground(&s.trails, &h, center + x * u + z * v) / tile[1][1];
            rotations.insert((z.0 as i32, z.2 as i32));
            assert!((height(1.125, 0.625) - 0.0075).abs() < 1e-6);
            assert!((height(1.375, 0.875) - 0.0025).abs() < 1e-6);
            assert!((height(0.02, 0.) - 0.02).abs() < 1e-5);
            assert_eq!(height(4., 0.), 0.);
        }
        assert_eq!(rotations.len(), 4);
    }

    #[test]
    fn early_stands_meet_the_ravine_beyond_the_harvest_sites() {
        for count in [1, 2] {
            let mut s = scene(count);
            let Some(trail) = &s.trails[count - 1] else {
                panic!("missing trail to stand {count}");
            };
            let site = trail.site;
            s.control(11, (count + 7) as f32, 0.);
            for aspect in [1.6, 390. / 844.] {
                s.frame(0., 0., aspect);
                assert_eq!(s.counts[RAINFOREST], 1);
                let ravine = s.batches[RAINFOREST][0];
                let start = ravine[3][2] + 6. * ravine[2][2];
                assert!(start > site.pos.2 + 4.);
                assert!(start < if count == 1 { FIRST_EDGE } else { 112. });
                assert_eq!(s.counts[BLADE], 4 + count as u32);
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
    fn piper_search_keeps_the_crossing_pace_and_sweeps_before_the_blade() {
        let mut s = scene(1);
        let trip = [0, 17, 5, 1, 0, 54];
        for (x, z, seconds) in [(10, 66, 120), (13, 70, 124), (16, 72, 128)] {
            s.input[SITES + 1..SITES + 3].copy_from_slice(&[x, z]);
            s.input[REPORTS + REPORT_SUMMARY + 5 * PATCH_REPORT - 1] = seconds;
            let Some(trail) = Trail::read(&s.input, 5) else {
                panic!("missing Piper trail");
            };
            let scout = |now| {
                let mut w = travel(&s.lanes, &trip, now, Some(&trail));
                harvest::visit(&mut w, &s.cuts, &s.lanes, &trip, Some(&trail), &[]);
                w
            };
            let full = [0, 17, 5, 1, 0, seconds / 2];
            let delta = scout(6.).pos - travel(&s.lanes, &full, 6., Some(&trail)).pos;
            assert!(delta.dot(delta) < 1e-6);
            let Some((stop, direction)) = trail.point(trail.length * 108. / seconds as f32, 0.)
            else {
                panic!("search turned before the fork");
            };
            assert!(stop.2 > 55.28);
            for side in [-1., 1.] {
                let w = scout(27. + side * 0.4);
                let d = w.pos - stop;
                assert!(d.dot(d) < 1e-6 && w.phase == 0.);
                assert!(direction.cross(w.forward).1 * side > 0.6);
            }
            let mut last = scout(23.);
            for tick in 1..=480 {
                let w = scout(23. + tick as f32 / 60.);
                let step = w.pos - last.pos;
                assert!(step.dot(step) < 0.04 && !w.loaded);
                assert!(w.pos.2 < trail.site.pos.2 - 6.3);
                last = w;
            }
            assert!(last.forward.2 < 0.);
        }
    }

    #[test]
    fn piper_search_can_be_followed_from_a_paused_portrait_view() {
        let mut s = scene(1);
        let n = HEADER + TRIP;
        s.input[..3].copy_from_slice(&[VERSION, 920, n as u32]);
        s.input[HEADER..n].copy_from_slice(&[0, 17, 5, 1, 893, 947]);
        assert!(s.accept(n));
        s.control(9, 17., 0.);
        s.frame(0., 0., 0.46);
        assert_eq!(s.status[0], 17);
        let d = s.walkers[0].pos + Y * 0.2 - s.camera.center;
        assert!(d.dot(d) < 1e-6);
    }

    #[test]
    fn scouts_and_carriers_follow_bends_to_their_own_blade() {
        let mut data = scene(3).input;
        let lanes = [0.; LANES];
        let cuts = [model(V(0.92, 0., 4.), Z, Y, V(1., 1., 1.), 0., 1.); 4];
        for (a, b, c) in [
            ([10, 66], [26, 88], [46, 110]),
            ([16, 72], [20, 82], [0, 96]),
            ([13, 68], [23, 83], [8, 99]),
        ] {
            data[SITES + 1..SITES + 3].copy_from_slice(&a);
            data[SITES + SITE_STRIDE + 1..SITES + SITE_STRIDE + 3].copy_from_slice(&b);
            data[SITES + 2 * SITE_STRIDE + 1..SITES + 2 * SITE_STRIDE + 3].copy_from_slice(&c);
            for patch in [5, 6, 7] {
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
                        harvest::visit(&mut w, &cuts, &lanes, &trip, Some(&trail), &[]);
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
