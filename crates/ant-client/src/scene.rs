use crate::camera::{Camera, Shot, Tour};
use crate::math::*;
use ant_protocol::snapshot::*;
use std::f32::consts::PI;
#[path = "benchmark.rs"]
mod benchmark;
#[path = "flight.rs"]
mod flight;
#[path = "harvest.rs"]
mod harvest;

const SAMPLES: usize = 185;
#[path = "gait.rs"]
mod gait;
#[path = "locomotion.rs"]
mod locomotion;
#[path = "root.rs"]
mod root;
pub const LANES: usize = locomotion::WORDS;
#[path = "beetle.rs"]
mod beetle;
#[path = "sanitation.rs"]
mod disposal;
#[path = "midge.rs"]
mod midge;
#[path = "morpho.rs"]
mod morpho;
#[path = "nest.rs"]
mod nest;
#[path = "passage.rs"]
mod passage;
#[path = "refuse.rs"]
mod refuse;
#[path = "retinue.rs"]
mod retinue;
#[path = "rider.rs"]
mod rider;
#[path = "rider_view.rs"]
mod rider_view;
#[path = "wilds.rs"]
mod wilds;
pub const MESHES: usize = 53;
const TWIG: usize = 0;
const BANKS: usize = 1;
const LEAF: usize = 2;
const WORKER: usize = 3;
const LOW: usize = 4;
const CARGO: usize = 5;
const BLADE: usize = 9;
const ALATES: usize = 10;
const CHAMBER: usize = 11;
const GARDEN: usize = 12;
const CACHE: usize = 13;
const BROOD: usize = 14;
const QUEEN: usize = 15;
const ALCOVE: usize = 16;
const EGG: usize = 17;
const HOLLOW: usize = 18;
const MIDDEN: usize = 19;
const HUSK: usize = 20;
const RATION: usize = 21;
const FLAKE: usize = 22;
const TIP: usize = 23;
const RIDER: usize = 24;
const GLADE: usize = 25;
const CLOD: usize = 26;
const ANNEX: usize = 27;
const STORE_LEAF: usize = 28;
const VAULT: usize = 29;
const MYCELIUM: usize = 30;
pub const WING: usize = 36;
const LARVA: usize = 37;
const PUPA: usize = 38;
const LINING: usize = 39;
const RECESS: usize = 41;
const BUTTERFLY: usize = 47;
const PERCH: usize = 48;
const BEETLE: usize = 49;
const BLOSSOM: usize = 50;
const MIDGE: usize = 51;
const SPRITES: usize = MESHES - 1;

#[derive(Clone, Copy)]
enum RideView {
    Off,
    Searching,
    Following(Camera),
}

// Each room has its own coordinates. The three beds in Main (1..=3)
// only move the lens. Other values name the opening camera in that room.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Room {
    Main = 0,
    Queen = 4,
    Refuse = 5,
    Annex = 6,
}

#[derive(Clone, Copy)]
struct Walker {
    id: u32,
    // The native trip owns the homeward groove through both merges.
    outer_return: Option<bool>,
    patch: u32,
    site: Option<wilds::Site>,
    depart: u32,
    arrive: u32,
    until_cut: f32,
    section: usize,
    layers: u8,
    loaded: bool,
    scout: bool,
    pos: V,
    forward: V,
    up: V,
    size: f32,
    phase: f32,
    // Local sideways reach, yaw and extra forward reach per stride.
    step: V,
    tone: f32,
}

fn fragment(mut worker: Matrix, w: &Walker, now: f32, live: bool) -> Matrix {
    // The grip is at the fragment's local origin. Each cut balances at a
    // different angle. A small, delayed sway follows the worker's stride.
    let seed = w.id.wrapping_mul(23).wrapping_add(w.depart);
    let bias = (noise(seed) - 0.5) * 0.43;
    let gust = 0.042 * (now * 1.67 + w.pos.2 * 0.6).sin();
    let gait = 0.018 * (w.phase * PI / 12. - 0.64).sin();
    // Roll the fragment uphill around the bite, leaving some of the
    // body's tilt in the load. Stay inside the tested jaw contact arc.
    let bank = if live {
        locomotion::ease(11.5 - w.pos.2.abs()) * worker[0][1] / w.size
    } else {
        0.
    };
    // Reserve the final 0.060 radians for gait and wind even on a steep bank.
    let angle = (bias - 0.48 * bank).clamp(-0.215, 0.215) + gust + gait;
    (worker[1][3], worker[2][3]) = angle.sin_cos();
    worker
}

// The broad third insert leaves room for a minim's stance. Choose a
// subset by trip identity, independent of camera, tick rate and colony RNG.
fn ride_time(w: &Walker) -> Option<f32> {
    if !w.loaded
        || w.scout
        || w.pos.2.abs() > 9.
        || w.section != 2
        || noise(w.depart.wrapping_add(w.id.wrapping_mul(35))) >= 0.32
    {
        return None;
    }
    Some((9. - w.pos.2) * 0.5)
}

fn body_pose(w: &Walker) -> Matrix {
    let scale = V(w.size, w.size, w.size);
    model(w.pos, w.forward, w.up, scale, w.phase, w.tone)
}

pub struct Scene {
    pub lanes: [f32; LANES],
    pub cuts: [Matrix; 4],
    pub grips: [Matrix; 2],
    // Cargo 3's original indexed surface and all 24 loaded jaw sockets.
    pub loaded_grips: [Matrix; 24],
    pub blade_vertices: [[f32; 3]; 154],
    pub blade_indices: [u32; 798],
    ride: RideView,
    pub input: [u32; CAPACITY],
    len: usize,
    pub view: Matrix,
    camera: Camera,
    // Keep the outdoor composition while inspecting the two nests.
    surface: Option<Camera>,
    fit_chamber: Option<u32>,
    follow_visit: bool,
    // Deposit numbers are local to one nest, independent of slot reuse.
    follow_cutting: Option<u32>,
    follow_scrap: Option<u32>,
    far_lens: Option<u32>,
    room: Room,
    approach: Option<passage::Approach>,
    delivery: Option<passage::Delivery>,
    pub models: Vec<Matrix>,
    pub counts: [u32; MESHES],
    walkers: Vec<Walker>,
    probe: Vec<Walker>,
    trails: wilds::Trails,
    evergreen: usize,
    batches: [Vec<Matrix>; MESHES],
    pub side: u32,
    pub selected: u32,
    auto: bool,
    manual_lens: bool,
    seek_cut: bool,
    tour: Option<Tour>,
    flights: flight::Flights,
    pub status: [u32; 8],
}
impl Default for Scene {
    fn default() -> Self {
        Self {
            lanes: [0.; LANES],
            cuts: [[[0.; 4]; 4]; 4],
            grips: [[[0.; 4]; 4]; 2],
            loaded_grips: [[[0.; 4]; 4]; 24],
            blade_vertices: [[0.; 3]; 154],
            blade_indices: [0; 798],
            ride: RideView::Off,
            input: [0; CAPACITY],
            len: 0,
            view: Camera::default().frame(0.),
            camera: Camera::default(),
            surface: None,
            fit_chamber: None,
            follow_visit: false,
            follow_cutting: None,
            follow_scrap: None,
            far_lens: None,
            room: Room::Main,
            approach: None,
            delivery: None,
            models: Vec::with_capacity(900),
            counts: [0; MESHES],
            walkers: Vec::with_capacity(MAX_TRIPS),
            probe: Vec::with_capacity(MAX_TRIPS),
            trails: std::array::from_fn(|_| None),
            evergreen: 0,
            batches: std::array::from_fn(|_| Vec::new()),
            side: 0,
            selected: 0,
            auto: false,
            manual_lens: false,
            seek_cut: false,
            tour: None,
            flights: flight::Flights::default(),
            status: [0; 8],
        }
    }
}

fn path(lanes: &[f32], lane: usize, z: f32) -> V {
    let i0 = lane * SAMPLES * 6;
    let u = ((z + 11.5) * 8.).clamp(0., 184.);
    let i = (u as usize).min(SAMPLES - 2);
    let i1 = i0 + 6 * i;
    let mut p = V::from(&lanes[i1..]).lerp(V::from(&lanes[i1 + 6..]), u - i as f32);
    if z.abs() > 11.5 {
        let f = ((z.abs() - 11.5) / 1.5).min(1.);
        p = p.lerp(V(if lane == 0 { -0.62 } else { 0.62 }, 0., z), f);
        p.2 = z;
    }
    p
}

// Both banks use the same local coordinates. All shared routes
// cross the same trunk and continue different distances past the fork.
fn walker(lanes: &[f32], r: &[u32], now: f32) -> Walker {
    travel(lanes, r, now, None)
}

fn travel(lanes: &[f32], r: &[u32], now: f32, trail: Option<&wilds::Trail>) -> Walker {
    let id = r[1];
    let scout = r[3] != 0;
    let duration = (r[5] - r[4]) as f32;
    let progress = ((now - r[4] as f32) / duration).clamp(0., 1.);
    let homeward = now >= r[4] as f32 + duration * 0.5;
    let loaded = homeward && !scout;
    let lane = usize::from(!homeward);
    // This diorama has one location per plant. East's Guava and Vine
    // travel times are reversed, so the same path takes a different pace.
    // Keep the simulation's real midpoint and arrival in either colony.
    let via_root = r[2] == 4 && ant_protocol::root_trip(scout, u64::from(r[5] - r[4]));
    let length = match r[2] {
        1 => 30.8,
        2 => 40.,
        3 => 52.,
        _ if via_root => 72.,
        _ => trail.map_or(68., |t| t.search_limit(r).unwrap_or(t.length)),
    };
    let dist = length * (1. - (2. * progress - 1.).abs());
    // A worker varies her pace a little between the two fixed endpoints.
    // Derive it from distance so pausing or skipping frames never drifts.
    let rhythm = noise(id) * (2. * PI);
    let pace = 0.067 * (dist * 1.53 + rhythm).sin() + 0.028 * (dist * 3.1 - rhythm).sin();
    let dist = dist + pace * locomotion::ease((dist.min(length - dist) - 1.5) * 0.6);
    // Both ways leave the fallen twig and reach the same cutting margin.
    // The root adds four body lengths between Z=38 and Z=49.
    let z = if via_root && dist >= 53.4 {
        if dist < 68.4 {
            root::z(dist - 53.4)
        } else {
            dist - 19.4
        }
    } else {
        dist - 15.4
    };
    let mut pos = path(lanes, lane, z);
    let mut up = Y;
    let tangent = path(lanes, lane, z + 0.22) - path(lanes, lane, z - 0.22);
    let mut forward = tangent.unit() * (if homeward { -1. } else { 1. });
    // Bend beyond the trunk and round the plant in a half circle.
    // At pickup the two lanes meet with the same heading.
    // The fourth route shares Vine's diagonal, then rounds the spur
    // between Z=25 and 29 and continues along the level shelf at X=9.6.
    let glade = r[2] >= 4;
    let branch = (r[2].min(3) as f32 - 2.) * 0.64;
    let left = length - dist;
    // Small, fast scouts can overtake down the middle of the last
    // Cacao branch. Keep both loaded and empty haulers on their banks.
    let split = if r[2] == 7 && trail.is_some() {
        locomotion::ease((40. - left) / 6.)
    } else {
        0.
    };
    let offset = if scout {
        pos.0 * (1. - split)
    } else {
        pos.0 + pos.0.signum() * split * 0.33
    };
    if let Some((p, heading)) = trail.and_then(|t| t.point(dist, offset)) {
        pos = p;
        forward = if homeward { heading * -1. } else { heading };
    } else if via_root && (38.0..=49.).contains(&z) {
        let (p, heading, normal) = root::path(z, pos.0);
        pos = p;
        up = normal;
        forward = if homeward { heading * -1. } else { heading };
    } else if glade && z > 25. {
        let t = ((z - 25.) * 0.25).min(1.);
        pos.0 += 0.64 * (13. + 4. * t - 2. * t * t);
        forward.0 = 0.64 * (1. - t) * forward.2;
        forward = forward.unit();
    } else if z > 11.5 {
        // Round both bends in the fork instead of snapping the heading.
        let entry = (z - 11.5).min(1.);
        let exit = ((left - 0.95) * 2.).clamp(0., 1.);
        let bend = if z < 12.5 {
            0.5 * entry * entry
        } else {
            z - 12.
        };
        pos.0 += branch * bend;
        pos.0 += branch * (left - 0.95) * (1. - exit).powi(2);
        forward.0 += branch * entry * exit * (4. - 3. * exit) * forward.2;
        forward = forward.unit();
    }
    if left < 0.95 && trail.is_none() {
        let a = (if homeward {
            1. + left / 0.95
        } else {
            1. - left / 0.95
        }) * PI
            * 0.5;
        let (sin, cos) = a.sin_cos();
        let end = if glade {
            9.6
        } else {
            branch * (length - 15.4 - 0.95 - 12.)
        };
        pos.0 = end + cos * 0.62;
        pos.2 = (if via_root { 68. } else { length }) - 15.4 - 0.95 + 0.62 * sin;
        forward = V(-sin, 0., cos);
    }
    let dx = (noise(id + 321) - 0.5) * 0.115 * if scout { 1. - split } else { 1. };
    pos = pos + up.cross(forward).unit() * dx;
    let size = (0.92 + noise(id) * 0.14) * if scout { 0.81 } else { 1. };
    let stride = gait::stride(id, scout, loaded);
    let diagonal = if glade { (27.95 - z).max(0.) } else { left };
    let walked = dist - locomotion::remaining(lanes, lane, z, diagonal, branch);
    let phase = (walked / (size * stride) + noise(id + 71)).rem_euclid(1.) * 24.;
    let phase = if loaded {
        24. + (24. - phase) % 24.
    } else if homeward {
        (24. - phase) % 24.
    } else {
        phase
    };
    Walker {
        id,
        outer_return: None,
        patch: r[2],
        site: trail.map(|t| t.site),
        depart: r[4],
        arrive: r[5],
        section: ant_protocol::cut_section(u64::from(r[4])),
        layers: 0,
        until_cut: r[4] as f32 + duration * 0.5 - now,
        scout,
        loaded,
        pos,
        up,
        forward,
        size,
        phase,
        step: Z * (stride - gait::baked(loaded)),
        tone: 0.83 + 0.34 * noise(id + 137),
    }
}

// Choose subjects once per shot. Stable IDs are local to a colony. Matching
// the departure as well prevents a new trip from pulling the lens back.
fn frame_tour(
    tour: &mut Tour,
    walkers: &[Walker],
    camera: &mut Camera,
    trails: &wilds::Trails,
) -> u32 {
    let mut subject = None;
    let mut selected = 0;
    let next = match tour.shot {
        Shot::Crossing if tour.elapsed >= 9. => walkers
            .iter()
            .filter(|w| !w.scout && w.pos.2.abs() < 11.)
            .min_by_key(|w| {
                let aim = if w.loaded { 7. } else { -5. };
                (!w.loaded, ((w.pos.2 - aim).abs() * 100.) as u32)
            })
            .map(|w| Shot::Ride {
                worker: w.id,
                depart: w.depart,
            })
            .or_else(|| (!walkers.is_empty()).then_some(Shot::Overview)),
        Shot::Ride { worker, depart } => {
            let target = walkers
                .iter()
                .find(|w| w.id == worker && w.depart == depart);
            match target {
                Some(w) if w.pos.2 > 13. => Some(Shot::Plant(w.patch)),
                Some(w) if w.loaded || (w.pos.2 > -10. && tour.elapsed < 26.) => {
                    selected = w.id;
                    let lead = if w.loaded {
                        V(0., 0.48, -0.36)
                    } else {
                        V(0., 0.24, 0.36)
                    };
                    subject = Some(tour.follow(w.pos + lead));
                    None
                }
                _ => Some(Shot::Nest),
            }
        }
        Shot::Return if tour.elapsed >= 2.7 => Some(Shot::Overview),
        Shot::Launch if tour.elapsed > 10. => Some(Shot::Overview),
        Shot::Overview if tour.elapsed > 9. => {
            // Aim for a real pickup near the end of the camera move.
            let next_cut = walkers
                .iter()
                .filter(|w| !w.scout && (5.0..=16.0).contains(&w.until_cut))
                .min_by(|a, b| {
                    (a.until_cut - 11.)
                        .abs()
                        .total_cmp(&(b.until_cut - 11.).abs())
                });
            Some(next_cut.map_or(Shot::Crossing, |w| Shot::Plant(w.patch)))
        }
        Shot::Plant(_) if tour.elapsed > 14. => Some(Shot::Crossing),
        _ => None,
    };
    if let Some(shot) = next {
        tour.transition(shot, *camera);
    }
    let plant = if let Shot::Plant(id) = tour.shot {
        wilds::camera(trails, id, camera.aspect)
    } else {
        None
    };
    tour.compose(camera, subject, plant);
    selected
}

impl Scene {
    /// Return the nearest intersected supply in the *displayed* camera.
    /// This is a query only. A tap on a pile must not release a worker.
    pub fn stock_at(&self, x: f32, y: f32) -> u32 {
        if self.len == 0 || self.tour.is_some() {
            return 0;
        }
        let eye = V::from(&self.view[0]);
        let ray = V::from(&self.view[3]) * 2.65
            + V::from(&self.view[1]) * (self.camera.aspect * x)
            + V::from(&self.view[2]) * y;
        let mut hit = 0;
        let mut depth = f32::INFINITY;
        let mut test = |id, p: V, radius: V, axis: V| {
            let local = |d: V| {
                V(
                    d.dot(Y.cross(axis)) / radius.0,
                    d.1 / radius.1,
                    d.dot(axis) / radius.2,
                )
            };
            let v = local(ray);
            let d = local(p - eye);
            let a = v.dot(v);
            let b = d.dot(v);
            let disc = b * b - a * (d.dot(d) - 1.);
            if b > 0. && disc >= 0. {
                let t = (b - disc.sqrt()) / a;
                if t < depth {
                    hit = id;
                    depth = t;
                }
            }
        };
        if self.surface.is_some() {
            if self.room == Room::Main {
                test(5, nest::LEAVES + Y * 0.21, V(1., 0.58, 0.94), Z);
                if self.input[STORE + self.side as usize * STORE_STRIDE]
                    > ant_protocol::STORE_INITIAL
                {
                    test(5, V(-3.54, 0.47, -2.23), V(0.95, 0.54, 0.73), Z);
                }
                test(6, nest::FUNGUS + Y * 0.72, V(1.53, 1.52, 1.21), Z);
                if self.input[WILDS] != 0 {
                    nest::young::pick(&self.input, self.side, test);
                }
            } else if self.room == Room::Annex
                && self.input[SECOND_BED + self.side as usize * SECOND_BED_STRIDE]
                    == ant_protocol::GARDEN_WORK
            {
                test(6, V(0., 0.68, 0.), V(1.45, 1.35, 1.2), Z);
            }
        } else {
            // A patch can be inspected only after this colony reports it.
            for (i, crown) in [
                V(-5.7, 2., 18.53),
                V(2.8, 2.3, 27.7),
                V(19.1, 2., 37.75),
                V(11., 2.1, 55.),
            ]
            .into_iter()
            .enumerate()
            {
                let report =
                    REPORTS + self.side as usize * REPORT + REPORT_SUMMARY + i * PATCH_REPORT;
                if self.input[report] == u32::MAX || self.input[report + 4] == 0 {
                    continue;
                }
                let id = i as u32 + 1;
                let m = harvest::blade(id);
                let along = V::from(&m[2]);
                test(
                    id,
                    V::from(&m[3]) + along * 4.2,
                    V(1.31, 0.29, 3.12),
                    along.unit(),
                );
                test(id, crown, V(2.19, 2.4, 2.24), Z);
            }
            for (i, trail) in self.trails.iter().enumerate() {
                let Some(trail) = trail else {
                    continue;
                };
                let report =
                    REPORTS + self.side as usize * REPORT + REPORT_SUMMARY + (4 + i) * PATCH_REPORT;
                if self.input[report] == u32::MAX || self.input[report + 4] == 0 {
                    continue;
                }
                let site = trail.site;
                let id = site.stock_id();
                test(id, site.pos + Y * 0.128 - Z * 3.06, V(1.31, 0.29, 3.12), Z);
                test(id, site.crown(), V(1.99, 1.93, 1.74), Z);
            }
        }
        hit
    }

    pub fn accept(&mut self, len: usize) -> bool {
        if len > CAPACITY || !valid(&self.input[..len]) {
            self.len = 0;
            return false;
        }
        self.len = len;
        wilds::refresh(&mut self.trails, &self.input);
        self.flights.observe(&self.input[..len]);
        true
    }
    fn frontier(&self) -> bool {
        // In a classic scenario the Heliconia row has no travel time.
        self.input[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] > 0
    }
    fn bed_camera(&self, bed: u32) -> Camera {
        let aspect = self.camera.aspect;
        if self.input[WILDS] != 0 && (7..7 + BROOD_BEDS as u32).contains(&bed) {
            if self.input[VISITS] != 0 {
                return nest::young::visit_bed_camera((bed - 7) as usize, aspect);
            }
            return nest::young::camera((bed - 7) as usize, aspect);
        }
        let mut camera = Camera::chamber(bed, aspect);
        if bed == 1 && self.frontier() {
            // Frame the storage alcove above the original delivery pile.
            let tall = locomotion::ease((1.12 - aspect) / 0.62);
            camera.center = V(-3.48, 0.51 + 0.26 * tall, -1.34);
            camera.yaw -= 0.14 - 0.11 * tall;
            camera.pitch = 0.25;
            camera.distance = (3.54 / aspect).clamp(4.17, 8.9);
            if self.input[INTERIOR] != 0 {
                // See the mouth, queue, floor and upper unloading shelf in
                // one shot. Leave clear ground in front of the raw cuttings.
                camera.center = V(-3.81, 0.78 + tall * 0.25, -1.23);
                camera.distance = (4.85 / aspect).clamp(5.82, 12.6);
                camera.yaw = 1.50;
                camera.pitch = 0.22;
            }
        } else if bed == 3 && self.frontier() {
            // Keep the two workers at the back wall in view above the brood.
            let tall = locomotion::ease((1.1 - aspect) / 0.54);
            camera.center = V(3.52, 0.21 + 0.23 * tall, -0.45);
            camera.pitch = 0.36;
            camera.distance = (4.30 / aspect).clamp(4.95, 8.8);
        }
        camera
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
        // Close the sightline along the distant creek with overlapping
        // foliage at both bends. The water would otherwise end in midair.
        for i in 0..48 {
            let bank = if i % 2 == 0 { 1. } else { -1. };
            let x = bank * (25. + 11. * noise(2324 + i));
            let pos = V(x, -3.8, 22. * noise(1867 + i) - 11.);
            let front = V(
                -bank * 0.41,
                0.62 + 0.45 * noise(1487 + i),
                noise(228 + i) - 0.5,
            )
            .unit();
            let up = front.cross(Y).cross(front).unit();
            let k = 0.9 + 1.3 * noise(1637 + i);
            self.batches[LEAF].push(model(
                pos,
                front,
                up,
                V(k, k, k),
                0.,
                0.24 + noise(1368 + i) * 0.55,
            ));
        }
        // Sample each blade from stalk to tip. A stem well off the path
        // can still arch directly over a trail and obscure the carriers.
        self.batches[LEAF].retain(|leaf| {
            let origin = V::from(&leaf[3]);
            let axis = V::from(&leaf[2]);
            let scale = axis.dot(axis).sqrt();
            (0..=4).all(|i| {
                let V(x, y, z) = origin + axis * (2.1 * i as f32);
                if y > 5. {
                    return true;
                }
                let r = 2.1 + 1.7 * scale;
                !((z > -18. - r && z < 25. + r && x.abs() < r)
                    || (z > 12. - r && z < 17. + r && (x + 1.6).abs() < r)
                    || (z > 12. - r && z < 37. + r && (x - 0.64 * (z - 12.)).abs() < r))
            })
        });
    }
    // Bookmark IDs belong to the browser. Refit at the first frame
    // and after rotation, until the viewer takes the camera manually.
    fn bookmark(&self, site: u32, now: f32) -> Camera {
        let aspect = self.camera.aspect;
        match site {
            0 => Camera::entrance(aspect),
            6 => Camera::glade(aspect),
            7 => Camera::fork(aspect),
            8..=10 => wilds::camera(&self.trails, site - 3, aspect).unwrap_or(self.camera),
            11 => Camera::passing(aspect),
            12 | 13 => wilds::overlook(&self.trails, site, aspect).unwrap_or(self.camera),
            14 => Camera::stride(aspect),
            15 => morpho::camera(&self.trails, aspect, now).unwrap_or(self.camera),
            16 => beetle::camera(aspect),
            17 => wilds::flower_camera(&self.trails, aspect).unwrap_or(self.camera),
            _ => Camera::destination(site),
        }
    }

    pub fn frame(&mut self, fraction: f32, dt: f32, aspect: f32) {
        if self.len == 0 || !fraction.is_finite() || !dt.is_finite() || !aspect.is_finite() {
            return;
        }
        let dt = dt.clamp(0., 0.75);
        // Even after hours, a pending snapshot must never round up to the
        // next pickup while the previous snapshot still owns the insert.
        let second = self.input[SECONDS] as f32;
        let now = (second + fraction.max(0.)).min((second + 1.).next_down());
        self.camera.aspect = aspect.clamp(0.2, 6.);

        if let Some(site) = self.far_lens {
            self.camera = self.bookmark(site, now);
        }
        self.walkers.clear();
        if let Some(tour) = &mut self.tour {
            tour.advance(dt, now);
            tour.passage(&mut self.camera, &mut self.surface);
            if self.approach.is_none() {
                tour.observe_launch(self.flights.last_launch(self.side), self.camera);
            }
        }
        self.arrive(now);
        if self.surface.is_some() {
            self.underground(now, dt);
            return;
        }
        self.delivery = None;
        self.room = Room::Main;
        let traffic = self.input[HEADER..self.len].as_chunks::<TRIP>().0;
        self.probe.clear();
        for (row, r) in traffic.iter().enumerate() {
            if r[0] == self.side {
                let trail = r[2]
                    .checked_sub(5)
                    .and_then(|i| self.trails.get(i as usize))
                    .and_then(Option::as_ref);
                let mut w = travel(&self.lanes, r, now, trail);
                if self.input[WASTE_BAY] != 0 {
                    w.outer_return = Some(outer_return(&self.input, row));
                }
                harvest::assign(&mut w, &self.input);
                harvest::visit(&mut w, &self.cuts, &self.lanes, r, trail, traffic);
                if gait::on_approach(&w) {
                    let mut p = travel(&self.lanes, r, now + 1. / 64., trail);
                    p.outer_return = w.outer_return;
                    self.probe.push(p);
                }
                self.walkers.push(w);
            }
        }
        locomotion::weave(&mut self.probe, &self.lanes);
        locomotion::weave(&mut self.walkers, &self.lanes);
        for (w, p) in self
            .walkers
            .iter_mut()
            .filter(|w| gait::on_approach(w))
            .zip(&self.probe)
        {
            debug_assert_eq!(w.id, p.id);
            gait::support(w, p);
        }
        if let Some(tour) = &mut self.tour {
            self.selected = frame_tour(tour, &self.walkers, &mut self.camera, &self.trails);
        } else {
            if matches!(self.ride, RideView::Searching)
                && let Some(w) = self
                    .walkers
                    .iter()
                    .filter_map(|w| ride_time(w).map(|t| (w, t)))
                    .filter(|(_, t)| (1.45..5.5).contains(t))
                    .min_by(|(_, a), (_, b)| (a - 2.5).abs().total_cmp(&(b - 2.5).abs()))
                    .map(|(w, _)| w)
            {
                self.selected = w.id;
                self.auto = true;
                self.camera = Camera {
                    center: w.pos + Y * 0.48,
                    aspect: self.camera.aspect,
                    distance: 4.9,
                    ..Camera::default()
                };
                self.ride = RideView::Following(self.camera);
            }
            if self.seek_cut
                && let Some(w) = self
                    .walkers
                    .iter()
                    .filter(|w| !w.scout && w.until_cut >= 0.85)
                    .min_by(|a, b| a.until_cut.total_cmp(&b.until_cut))
            {
                self.selected = w.id;
                harvest::focus(&mut self.camera, w, &self.cuts);
                self.seek_cut = false;
            }
            // Keep the follow filter independent of the extra lead and
            // camera arc applied at the mouth, including on paused redraws.
            if let Some(approach) = &self.approach {
                self.camera.center = approach.follow_center;
            }
            let advanced = now - self.view[2][3];
            let paused_at_entrance = self.approach.is_some() && advanced == 0.;
            self.track(if paused_at_entrance { 0. } else { dt }, advanced);
        }
        self.draw(now, 1.);
    }

    fn minim(&self, load: Matrix, t: f32) -> Matrix {
        rider::pose(
            load,
            &self.loaded_grips,
            &self.blade_vertices,
            &self.blade_indices,
            &self.lanes,
            t,
        )
    }

    fn draw(&mut self, now: f32, body: f32) {
        self.status = [
            self.selected,
            0,
            0,
            0,
            self.walkers.len() as u32,
            0,
            u32::from(self.tour.is_some()),
            self.tour.as_ref().map_or(0, Tour::shade),
        ];
        if body == 1. && self.selected != 0 {
            self.approach(now);
        } else {
            self.approach = None;
        }
        // Let the entrance camera run underneath the close-up. Compose
        // before culling and reuse this rider for the actual draw.
        let live = body == 1.;
        let mut lens = self.camera;
        let mut subject = None;
        if live && matches!(self.ride, RideView::Following(_)) {
            if let Some(w) = self.walkers.iter().find(|w| w.id == self.selected)
                && let Some(t) = ride_time(w)
            {
                let m = locomotion::plant_feet(body_pose(w), w, &self.lanes, &self.trails);
                let minim = self.minim(fragment(m, w, now, true), t);
                rider_view::frame(&mut lens, w, &minim, t);
                self.ride = RideView::Following(lens);
                subject = Some(minim);
                self.status[6] |= 8;
            } else {
                self.ride = RideView::Off;
            }
        } else if live && matches!(self.ride, RideView::Searching) {
            self.status[6] |= 4;
        }
        self.view = lens.frame(now);
        if self.far_lens == Some(10) && self.trails[2].is_some() {
            // Hold the near blade and the fruiting trunk in the same
            // focal band, even as the crown is completely defoliated.
            self.view[3][3] += 1.28;
        }
        for b in &mut self.batches[WORKER..] {
            b.clear();
        }
        if self.batches[TWIG].is_empty() {
            self.decoration();
            self.evergreen = self.batches[LEAF].len();
        }
        self.batches[LEAF].truncate(self.evergreen);
        if live {
            let start = EXPLORATION + self.side as usize * PATCHES * ROUTE;
            let wear = [0, 1, 2, 3].map(|i| self.input[start + i * ROUTE + 5].min(255));
            // An exact 24-bit integer plus one fits in an f32. The shader
            // recognizes the negative flag and restores the bank tint.
            let packed = wear[0] + (wear[1] << 8) + (wear[2] << 16);
            self.batches[BANKS][0][0][3] = -((packed + 1) as f32);
            self.batches[TWIG][0][1][3] = wear.into_iter().max().unwrap_or_default() as f32 / 255.;
            // Do not submit the distant grove in close crossing shots or
            // legacy races. Keep it in the view well before the spur.
            if self.frontier() && lens.center.2 + lens.distance.max(10.) > 24. {
                let mut glade = model(V::default(), Z, Y, V(1., 1., 1.), 0., -2.);
                glade[1][3] = self.input[CANOPY + 3 * PLANT].min(1000) as f32 * 0.001;
                if self.input[RANGE] != 0 {
                    glade[1][3] += 2.;
                }
                glade[2][3] = wear[3] as f32 / 255.;
                let root = ROOT + self.side as usize * ROOT_STRIDE;
                glade[3][3] = self.input[root + 4].min(50) as f32 / 50.;
                self.batches[GLADE].push(glade);
                wilds::draw(&mut self.batches, &self.trails, glade, &self.input, lens);
                morpho::draw(&mut self.batches, &self.trails, lens, now);
                if !self.batches[BLOSSOM].is_empty()
                    && let Some(trail) = &self.trails[2]
                {
                    midge::draw(&mut self.batches[MIDGE], trail.site, now);
                    // The fly is smaller than two shadow texels. Fade a
                    // contact patch with distance to the landing surface.
                    let tip = V::from(&self.batches[MIDGE][0][3]) - trail.site.pos;
                    let separation = tip - midge::LANDING;
                    self.batches[BLOSSOM][0][1][3] =
                        (1. - separation.dot(separation) * 420.).clamp(0., 1.);
                }
            }
            if self.input[WASTE_BAY] != 0 {
                beetle::draw(&mut self.batches[BEETLE], now, lens);
            }
            harvest::decorate(
                &mut self.batches,
                &self.input,
                self.side,
                now.fract(),
                &self.walkers,
            );
            if wear[3] > 0 {
                // Preserve all 1001 Guava stock levels and use the low byte
                // for the fourth trail. Only negative values are packed.
                self.batches[BANKS][0][1][3] =
                    -((self.input[CANOPY].min(1000) * 256 + wear[3]) as f32);
            }
        } else {
            self.batches[TWIG][0][1][3] = 0.;
            self.batches[BANKS][0]
                .iter_mut()
                .for_each(|column| column[3] = 1.);
        }
        let mut carrying = 0;
        let mut nearest = [f32::INFINITY; 2];
        for w in &self.walkers {
            if w.loaded {
                carrying += 1;
            }
            if self.selected == w.id {
                self.status[1] = w.patch;
                self.status[2] = u32::from(w.loaded);
                self.status[3] = u32::from(w.scout);
                if w.until_cut <= 0.
                    && w.pos.2.abs() <= 6.
                    && let Some(outer) = w.outer_return
                {
                    self.status[6] |= if outer { 32 } else { 16 };
                }
            }
            let d = w.pos - V::from(&self.view[0]);
            let depth = d.dot(V::from(&self.view[3]));
            let side = d.dot(V::from(&self.view[1])).abs();
            if depth < -2. * body || side > 2.2 * body + depth * self.camera.aspect / 2.65 {
                continue;
            }
            // In an untracked comparison expose the closest carrier
            // in each groove, or a loaded and an outbound worker.
            let lane = match self.far_lens {
                Some(11) if w.loaded => w.outer_return.map(usize::from),
                Some(14) if !w.scout && (w.loaded || w.until_cut > 0.) => {
                    Some(usize::from(w.loaded))
                }
                _ => None,
            };
            if self.selected == 0
                && let Some(lane) = lane
            {
                let gap = (w.pos.2 - lens.center.2).abs();
                let vertical = d.dot(V::from(&self.view[2])).abs();
                if gap < nearest[lane]
                    && w.pos.2.abs() <= 6.
                    && side < depth * self.camera.aspect * 0.32
                    && vertical < depth * 0.31
                {
                    nearest[lane] = gap;
                    self.status[1 + lane] = w.id;
                }
            }
            let m = body_pose(w);
            // Tall viewports pull these cameras back. Keep full detail
            // on the arch and on the worker at the cacao cutting edge.
            let on_arch = self.far_lens == Some(7) && (w.pos.2 - 43.5).abs() < 3.;
            let on_cacao = self.far_lens == Some(10) && w.patch == 7 && w.until_cut.abs() < 3.;
            let low = depth > 14. * body && w.id != self.selected && !on_arch && !on_cacao;
            let section = if live { w.section } else { (w.id % 4) as usize };
            let cut = &self.cuts[section];
            let worker = if live {
                harvest::brace(
                    locomotion::plant_feet(m, w, &self.lanes, &self.trails),
                    w,
                    cut,
                    &self.grips,
                )
            } else {
                m
            };
            self.batches[if low { LOW } else { WORKER }].push(worker);
            if w.loaded {
                let load = fragment(worker, w, now, live);
                if live && let Some(t) = ride_time(w) {
                    let rider = subject
                        .filter(|_| w.id == self.selected)
                        .unwrap_or_else(|| self.minim(load, t));
                    self.batches[RIDER].push(rider);
                }
                self.batches[CARGO + section].push(if live {
                    harvest::lift(w, cut, load, &self.grips[1], worker[2][3])
                } else {
                    load
                });
            }
            self.batches[SPRITES].push(model(
                w.pos + w.up * (0.027 * body),
                w.forward,
                w.up,
                V(0.43 * body, 1., 0.68 * body),
                0.,
                1.,
            ));
        }
        crate::air::pollen(self.view, &mut self.batches[SPRITES]);
        self.flights.draw(self.side, now, &mut self.batches[ALATES]);
        self.status[5] = carrying;
        self.pack(Some(lens));
    }

    fn pack(&mut self, lens: Option<Camera>) {
        self.models.clear();
        // Omit the crossing only while both the camera and the shadow
        // map miss it. Keep the cached batches intact for a return orbit.
        let far = self.view[0][2] > 60. && self.trails[2].is_some();
        let visible = lens.filter(|_| far).map(wilds::visible_in_grove);
        let omit = |center, half| visible.as_ref().is_some_and(|test| !test(center, half));
        let twig = omit(V::default(), V(5., 6., 13.));
        // The high canopy rises above the bank. Its lower edge determines
        // how far the projected shadow can extend toward Cacao.
        // The last bank row is static soil at Z=72. The portrait lens
        // can sit only a fraction of a worker beyond it.
        let bank = omit(V(0., 7., 0.), V(44., 12.5, 72.01));
        let fronds = omit(V::default(), V(60., 26., 57.));
        let glade = omit(V::default(), V(44., 6., 61.));
        for (i, (count, batch)) in self.counts.iter_mut().zip(&self.batches).enumerate() {
            let batch = match i {
                TWIG if twig => &[][..],
                BANKS if bank => &[],
                GLADE if glade => &[],
                // The first four blades share the glade bounds. Leave
                // the source batches intact for stock picking and grips.
                BLADE if glade && batch.len() == 7 => &batch[4..],
                LEAF if fronds => &batch[self.evergreen..],
                _ => batch.as_slice(),
            };
            *count = batch.len() as u32;
            self.models.extend(batch);
        }
    }
    fn track(&mut self, dt: f32, advanced: f32) {
        let target = self.walkers.iter().find(|w| w.id == self.selected);

        if let Some(w) = target {
            let narrow = if w.loaded && self.auto {
                locomotion::ease((1. - self.camera.aspect) / 0.58)
            } else {
                0.
            };
            let dest = w.pos + Y * if w.loaded { 0.48 } else { 0.2 } - Z * (0.28 * narrow);
            // Follow a moving subject in simulation time. At 8x a new
            // worker packet can cover several body lengths in one redraw.
            // Keep initial acquisition and zoom in real time.
            let motion = if self.status[0] == w.id {
                dt.max(advanced)
            } else {
                dt
            };
            self.camera.center = if (w.patch == 7
                || w.outer_return.is_some()
                || w.patch == 6
                || (w.patch == 5 && w.scout))
                && dt == 0.
                && self.status[0] != w.id
            {
                // A direct far-trail link may open on a paused clock.
                dest
            } else {
                self.camera.center.lerp(dest, 1. - (-motion * 8.).exp())
            };
            if self.auto {
                self.camera.distance +=
                    (4.9 + 1.32 * narrow - self.camera.distance) * (1. - (-dt * 1.8).exp());
            }
        } else if self.selected != 0 {
            self.selected = 0;
        }
        if self.auto && self.selected == 0 {
            self.follow();
        }
    }
    fn follow(&mut self) {
        // Leave the grove on the closest carrier. During a new harvest
        // the first loads can still be a minute away from the creek.
        if self.camera.center.2 > 85. && self.trails[2].is_some() {
            let distance = |p: V| {
                let d = p - self.camera.center;
                d.dot(d)
            };
            if let Some(w) = self
                .walkers
                .iter()
                .filter(|w| w.loaded)
                .min_by(|a, b| distance(a.pos).total_cmp(&distance(b.pos)))
            {
                self.selected = w.id;
                // Reframe even on pause, before leaving the macro lens.
                self.camera = Camera {
                    center: w.pos + Y * 0.48,
                    distance: 4.9 + 1.32 * locomotion::ease((1. - self.camera.aspect) / 0.58),
                    aspect: self.camera.aspect,
                    ..Camera::default()
                };
            }
            return;
        }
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
        // A visit is indexed by the bed it serves. The appointment
        // outlives emergence until the assigned worker has walked back.
        if action == 16
            && (self.input[VISITS] == 0
                || x < 0.
                || x.fract() != 0.
                || x as u32 >= self.input[DIG + self.side as usize * DIG_STRIDE])
        {
            return;
        }
        // A queued cutting or the next deposit can be selected before
        // pickup. A completed trip never attaches to a later use of the slot.
        if action == 17
            && (self.input[CULTIVATION] == 0
                || x.fract() != 0.
                || x < 1.
                || x as u32 > self.input[3 + self.side as usize * NEST + 5].saturating_add(1))
        {
            return;
        }
        // Zero returns to the waste chamber. The next scrap can be
        // selected before the gardener finishes the last cutting.
        if action == 18
            && (self.input[SANITATION] == 0
                || x.fract() != 0.
                || x < 0.
                || x as u32
                    > sanitation(&self.input, self.side)
                        .generated
                        .saturating_add(1))
        {
            return;
        }
        self.follow_cutting = (action == 17).then_some(x as u32);
        self.follow_scrap = (action == 18 && x > 0.).then_some(x as u32);
        self.far_lens = (action == 11 && matches!(x as u32, 0 | 6..=17)).then_some(x as u32);
        self.auto = false;
        self.seek_cut = false;
        if let RideView::Following(lens) = self.ride {
            self.camera = lens;
        }
        self.ride = RideView::Off;
        self.manual_lens = matches!(action, 1 | 2);
        self.approach = None;
        if self.tour.take().is_some() || self.surface.is_some() {
            self.selected = 0;
        }
        // 13 opens a room or a bed in the main chamber. 14 returns to the
        // previous outdoor camera. Surface shortcuts work from either view.
        if matches!(action, 13 | 16..=18) {
            self.surface.get_or_insert(self.camera);
            self.selected = 0;
            self.follow_visit = action == 16;
            let bed = match action {
                16 => x as u32 + 7,
                17 => 1,
                18 => 5,
                _ => x as u32,
            };
            self.room = match bed {
                4 => Room::Queen,
                5 => Room::Refuse,
                6 => Room::Annex,
                _ => Room::Main,
            };
            if self.room != Room::Main || self.input[INTERIOR] != 0 {
                self.delivery = None;
            }
            // A direct link opens before the first frame supplies its aspect.
            self.fit_chamber = Some(bed);
            self.camera = self.bed_camera(bed);
            return;
        }
        if let Some(surface) = self.surface {
            match action {
                1..=3 => {
                    self.fit_chamber = None;
                    self.camera.inspect(action, x, y, self.room != Room::Main);
                    return;
                }
                10 => {
                    // Start or stop in place, including a manually chosen bed.
                    self.fit_chamber = None;
                    if x > 0. {
                        let mut tour = Tour::new(self.camera, self.view[2][3]);
                        let start = match self.room {
                            Room::Queen => Shot::Queen,
                            Room::Refuse => Shot::Refuse,
                            Room::Annex => Shot::Annex,
                            Room::Main => Shot::Garden {
                                from_surface: false,
                            },
                        };
                        tour.transition(start, self.camera);
                        self.tour = Some(tour);
                    }
                    return;
                }
                4 => return, // The indoor paths have no selectable trip IDs.
                7 => {
                    self.delivery = None;
                    self.side = u32::from(x > 0.);
                    if self.fit_chamber == Some(1) {
                        self.room = Room::Main;
                    }
                    if self.fit_chamber == Some(5) {
                        self.room = Room::Refuse;
                    }
                    if self.fit_chamber.is_some_and(|bed| bed >= 7) {
                        self.fit_chamber = Some(3);
                    }
                    return;
                }
                _ => {
                    self.delivery = None;
                    self.room = Room::Main;
                    self.surface = None;
                    self.camera = surface;
                }
            }
        }
        match action {
            0 => {
                self.camera = Camera::default();
                self.selected = 0;
            }
            1 => {
                self.camera.yaw += x;
                let low = if wilds::at_flower(&self.trails, self.camera) {
                    -0.68
                } else {
                    0.08
                };
                self.camera.pitch = (self.camera.pitch + y).clamp(low, 1.54);
            }
            2 => {
                let near = if wilds::at_flower(&self.trails, self.camera) {
                    0.42
                } else {
                    2.6
                };
                self.camera.distance = (self.camera.distance * x).clamp(near, 48.);
            }
            3 => {
                self.selected = 0;
                let right = V::from(&self.view[1]);
                let amount = self.camera.distance * 2. / 2.65;
                let v = self.camera.center + right * (-x * amount) + Y.cross(right) * (y * amount);
                // Cacao can open on either side of Inga. Retain the
                // whole earlier route and allow a look behind the
                // cutting site, up to the buttresses above the clearing.
                let x_max = self.trails.iter().enumerate().fold(20f32, |x, (i, t)| {
                    t.as_ref()
                        .map_or(x, |t| x.max(t.site.pos.0 + if i == 2 { 10. } else { 4. }))
                });
                let far = self.trails.iter().flatten().next_back();
                let z_max = far.map_or(if self.frontier() { 56. } else { 38. }, |t| {
                    t.site.pos.2 + if self.trails[2].is_some() { 10. } else { 2. }
                });
                let z = v.2.clamp(-20., z_max);
                let height = if self.trails[2].is_some() && z > 85. {
                    // Ease down over the approach rather than snapping
                    // from a high canopy view to ant height on first drag.
                    // Clamp to the approach height, independent of drag event rate.
                    self.camera
                        .center
                        .1
                        .min(0.48 + 4.2 * locomotion::ease((z - 85.) / 6.))
                } else {
                    0.48
                };
                self.camera.center = V(v.0.clamp(-15., x_max), height, z);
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
                if y == 1. {
                    // Approach a survey from the open side of the trail.
                    // The ordinary crossing angle looks through Heliconia.
                    self.camera.distance = 3.15;
                    self.camera.yaw = 1.04;
                    self.camera.pitch = 0.56;
                }
            }
            10 => {
                self.selected = 0;
                if x > 0. {
                    self.tour = Some(Tour::new(self.camera, self.view[2][3]));
                }
            }
            11 => {
                self.selected = 0;
                // Keep the legacy destination until the first fitted frame.
                self.camera = if x < 8. {
                    Camera::destination(x as u32)
                } else {
                    self.bookmark(x as u32, self.view[2][3])
                };
            }
            12 => {
                self.selected = 0;
                self.seek_cut = true;
            }
            15 => {
                self.selected = 0;
                self.ride = RideView::Searching;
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
        for (i, p) in s.lanes[..2 * SAMPLES * 6]
            .as_chunks_mut::<6>()
            .0
            .iter_mut()
            .enumerate()
        {
            p[0] = if i < SAMPLES { -0.6 } else { 0.6 };
            p[2] = (i % SAMPLES) as f32 / 8. - 11.5;
            p[4] = 1.;
        }
        s
    }
    #[test]
    fn glade_workers_share_the_vine_fork_then_turn_onto_the_far_bank() {
        let s = crossing();
        let trip = [0, 17, 4, 0, 0, 104];
        let at = |t| walker(&s.lanes, &trip, t);
        let mut prev = at(0.);
        for i in 1..=104 * 60 {
            let next = at(i as f32 / 60.);
            let delta = next.pos - prev.pos;
            assert!(delta.dot(delta) < 0.0025);
            if (14.0..25.).contains(&next.pos.2) {
                assert!((next.pos.0 - 0.64 * (next.pos.2 - 12.)).abs() < 0.75);
            }
            if (29.0..49.).contains(&next.pos.2) {
                assert!((next.pos.0 - 9.6).abs() < 0.75);
                assert!(next.forward.0.abs() < 0.0001);
            }
            prev = next;
        }
        assert!(at(51.).pos.2 > 50.);
        assert!(!at(51.).loaded && at(53.).loaded);
        assert!(at(104.).pos.2 < -15.);
    }

    #[test]
    fn the_root_has_two_lanes_and_a_continuous_climb_in_both_directions() {
        let s = crossing();
        for (scout, seconds) in [(0, 112), (1, 56)] {
            let trip = [0, 97, 4, scout, 0, seconds];
            let mut last = walker(&s.lanes, &trip, 0.);
            let mut crest = [false; 2];
            for i in 1..seconds * 60 {
                let now = i as f32 / 60.;
                let w = walker(&s.lanes, &trip, now);
                assert_eq!(w.loaded, scout == 0 && now >= seconds as f32 / 2.);
                let d = w.pos - last.pos;
                if (37.0..49.0).contains(&w.pos.2) {
                    assert!(d.dot(d) < 0.0045, "jump at {now}");
                    assert!(w.up.dot(w.forward).abs() < 0.001);
                    assert!((root::height(w.pos.2) - w.pos.1).abs() < 0.005);
                    if (w.pos.2 - 43.5).abs() < 0.08 {
                        let back = usize::from(w.until_cut < 0.);
                        let center = if back == 0 { 14.67 } else { 13.43 };
                        assert!((w.pos.0 - center).abs() < 0.1 && w.pos.1 > 1.);
                        crest[back] = true;
                    }
                }
                last = w;
            }
            assert_eq!(crest, [true; 2]);
        }
    }

    #[test]
    fn tracking_handles_batched_scout_motion_on_a_phone() {
        let mut s = crossing();
        let n = HEADER + TRIP;
        s.input[..3].copy_from_slice(&[VERSION, 78, n as u32]);
        s.input[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        s.input[HEADER..n].copy_from_slice(&[0, 19, 4, 1, 78, 130]);
        s.control(9, 19., 0.);
        // Alternate a frame waiting on the worker and the two-second
        // update. A zero real-time delta must still move the lens.
        for t in (78..128).step_by(2) {
            s.input[SECONDS] = t;
            assert!(s.accept(n));
            s.frame(0.999, 0.25, 0.46);
            s.input[SECONDS] = t + 2;
            assert!(s.accept(n));
            s.frame(0., 0., 0.46);
            assert_eq!(s.status[0], 19);
            let d = s.walkers[0].pos + Y * 0.2 - s.camera.center;
            assert!(d.dot(d) < 0.01, "Lost the scout at {t}");
        }
    }

    #[test]
    fn load_rolls_uphill_about_the_same_bite_without_losing_its_sway() {
        let s = crossing();
        let mut w = walker(&s.lanes, &[0, 51, 1, 0, 0, 46], 35.);
        w.pos = V(0., 0.2, 0.);
        let scale = V(w.size, w.size, w.size);
        for slope in [-0.65, 0.65] {
            let worker = model(w.pos, Z, V(slope, 1., 0.).unit(), scale, w.phase, w.tone);
            let level = fragment(worker, &w, 35., false);
            let load = fragment(worker, &w, 35., true);
            assert!((load[1][3] - level[1][3]) * worker[0][1] < 0.);
            assert_ne!(load[1][3], fragment(worker, &w, 35.2, true)[1][3]);
            assert!(load[1][3].abs() <= 0.275_f32.sin());
            assert_eq!(load[3], worker[3]);
            for i in 0..3 {
                assert_eq!(load[i][..3], worker[i][..3]);
            }
        }
    }

    #[test]
    fn pending_frame_after_nine_hours_does_not_anticipate_a_cut() {
        let mut s = crossing();
        let t = 32_768;
        let mut r = [0, 99, 1, 0, t - 22, t + 24];
        observe(&mut s, t * 10, Some(r));
        s.frame(0.999, 0.1, 1.6);
        assert!(!s.walkers[0].loaded);
        assert!(s.walkers[0].until_cut > 0.);
        observe(&mut s, (t + 1) * 10, Some(r));
        assert!(s.walkers[0].loaded);
        r[3] = 1;
        observe(&mut s, (t + 1) * 10, Some(r));
        assert!(!s.walkers[0].loaded);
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
    fn both_colonies_cut_at_the_named_viewpoints() {
        let mut s = crossing();
        for (route, west, east) in [(1, 46, 80), (2, 62, 62), (3, 80, 46)] {
            for (side, duration) in [(0, west), (1, east)] {
                s.control(7, side as f32, 0.);
                s.control(11, route as f32, 0.);
                let r = [side, 46, route, 0, 0, duration];
                let worker = walker(&s.lanes, &r, duration as f32 / 2.);
                let delta = worker.pos - s.camera.center;
                assert!(delta.0.abs() < 0.5 && delta.2.abs() < 0.5);
                assert!(worker.loaded);
            }
        }
        s.control(11, 0., 0.);
        assert!(s.camera.center.2 < -14.);
        s.control(11, 4., 0.);
        assert_eq!(s.camera.frame(0.), Camera::default().frame(0.));
    }

    fn observe(s: &mut Scene, tenth: u32, trip: Option<[u32; TRIP]>) {
        let n = HEADER + if trip.is_some() { TRIP } else { 0 };
        s.input[..3].copy_from_slice(&[VERSION, tenth / 10, n as u32]);
        if let Some(row) = trip {
            s.input[HEADER..n].copy_from_slice(&row);
        }
        assert!(s.accept(n));
        s.frame((tenth % 10) as f32 / 10., 0.1, 1.6);
        assert!(s.view.iter().flatten().all(|f| f.is_finite()));
        assert!(s.view[0][1] >= 0.54);
    }

    #[test]
    fn garden_fits_the_first_frame_and_rotation_until_the_player_moves_it() {
        let mut s = crossing();
        s.control(13, 2., 0.);
        observe(&mut s, 200, None);
        let wide = s.view;
        let portrait = 390. / 844.;
        s.frame(0., 0., portrait);
        assert_eq!(s.camera.distance, Camera::chamber(2, portrait).distance);
        assert!(s.view[3][3] > wide[3][3]);
        s.frame(0., 0., 1.6);
        assert_eq!(s.view, wide);
        s.control(2, 0.85, 0.);
        let manual = s.camera.distance;
        s.frame(0., 0., portrait);
        assert_eq!(s.camera.distance, manual);
        assert!(manual < wide[3][3]);
    }

    #[test]
    fn queen_tour_respects_pause_and_leaves_under_a_closed_lens() {
        check_room_tour(Room::Queen, QUEEN);
    }

    #[test]
    fn annex_tour_respects_pause_and_leaves_under_a_closed_lens() {
        check_room_tour(Room::Annex, VAULT);
    }

    #[test]
    fn refuse_tour_respects_pause_and_leaves_under_a_closed_lens() {
        check_room_tour(Room::Refuse, HOLLOW);
    }

    fn check_room_tour(room: Room, mesh: usize) {
        let mut s = crossing();
        observe(&mut s, 200, None);
        let surface = s.view;
        s.control(13, room as u32 as f32, 0.);
        observe(&mut s, 200, None);
        let opening = s.view;
        s.control(10, 1., 0.);
        observe(&mut s, 200, None);
        assert_eq!(s.view, opening);
        assert_eq!(s.status[6..], [3, 0]);
        for t in 201..=360 {
            let shade = s.status[7];
            observe(&mut s, t, None);
            if s.surface.is_none() {
                assert_eq!([shade, s.status[7]], [1000, 1000]);
                assert_eq!(s.status[6], 1);
                assert_eq!(&s.view[0][..3], &surface[0][..3]);
                assert_eq!(s.room, Room::Main);
                assert_eq!(s.counts[mesh], 0);
                return;
            }
            assert_eq!(s.counts[mesh], 1);
            assert_eq!(s.counts[CHAMBER], 0);
            if t == 280 {
                assert_ne!(s.view[0], opening[0]);
                let mid = s.view;
                observe(&mut s, t, None);
                assert_eq!(s.view, mid);
            }
        }
        panic!("The {room:?} tour never returned to the surface");
    }

    #[test]
    fn tour_reaches_a_live_carrier_then_entrance_and_next_cut() {
        let mut s = crossing();
        let first = Some([0, 51, 1, 0, 0, 46]);
        observe(&mut s, 200, first);
        s.control(10, 1., 0.);
        for t in 201..=1045 {
            let trip = match t {
                ..460 => first,
                790.. => Some([0, 89, 1, 0, 79, 125]),
                _ => None,
            };
            if t == 460 {
                s.input[REPORTS + REPORT_SUMMARY + 3] += 1;
            }
            let previous = V::from(&s.view[0]);
            let before = s.status;
            observe(&mut s, t, trip);
            let motion = V::from(&s.view[0]) - previous;
            if s.status[6] & 2 != before[6] & 2 {
                assert_eq!((before[7], s.status[7]), (1000, 1000));
            } else {
                assert!(motion.dot(motion) < 4., "camera jumped at {t}");
            }
            assert_eq!(s.status[6] & 1, 1);
            let limit = if (454..=466).contains(&t) { 330 } else { 105 };
            assert!(s.status[7].abs_diff(before[7]) <= limit);
            match t {
                350 => {
                    assert_eq!(s.selected, 51);
                    let paused = s.view;
                    for _ in 0..20 {
                        observe(&mut s, t, trip);
                        assert_eq!(s.view, paused);
                    }
                }
                450 => assert!(s.camera.center.2 < -14. && s.camera.pitch > 0.7),
                490 => {
                    assert_eq!(s.status, [51, 1, 1, 0, 0, 0, 3, 0]);
                    assert!(s.camera.center.0 < -4.);
                }
                680 => {
                    assert_eq!(s.status[6..], [3, 0]);
                    assert_eq!(s.selected, 0);
                    assert!(s.camera.center.2.abs() < 1.);
                }
                750 => {
                    assert_eq!(s.status[6..], [3, 0]);
                    assert!((s.camera.center.0 + 0.77).abs() < 0.01);
                    assert!(s.camera.distance < 3.6);
                }
                1025 => assert!((s.camera.center.2 - 14.9).abs() < 0.05),
                _ => {}
            }
        }
        let view = s.view;
        s.control(10, 0., 0.);
        observe(&mut s, 1045, Some([0, 89, 1, 0, 79, 125]));
        assert_eq!(s.view, view);
        assert_eq!(s.status[6], 0);
    }

    #[test]
    fn tour_resumes_in_place_and_only_visits_flights_still_taking_off() {
        // At 10 frames per second a 23-second visit ends on frame 430.
        const RETURN: u32 = 200 + 230;
        for (launch, recent) in [(210, false), (RETURN - 10, true)] {
            let mut s = crossing();
            observe(&mut s, 200, None);
            let outside = s.camera.frame(0.);
            s.control(13, 1., 0.);
            observe(&mut s, 200, None);
            let cuttings = s.view;
            s.control(10, 1., 0.);
            observe(&mut s, 200, None);
            assert_eq!(s.view, cuttings);
            for t in 201..=RETURN + 20 {
                if t == launch {
                    s.input[9] += 1;
                }
                observe(&mut s, t, None);
                if t < RETURN {
                    assert_eq!(s.status[6], 3);
                    assert_eq!(s.counts[ALATES], 0);
                } else if t == RETURN + 2 {
                    assert_eq!(s.camera.frame(0.), outside);
                    assert_eq!(s.status[6], 1);
                }
            }
            assert_eq!(
                s.tour.map(|tour| matches!(tour.shot, Shot::Launch)),
                Some(recent)
            );
        }
    }

    #[test]
    fn tour_only_visits_a_new_flight_and_releases_on_input() {
        let mut s = crossing();
        s.input[9] = 4;
        observe(&mut s, 200, None);
        s.control(10, 1., 0.);
        for t in 201..=250 {
            observe(&mut s, t, None);
        }
        assert_eq!(s.camera.center.2, 0.);
        s.input[9] += 1;
        for t in 251..=295 {
            observe(&mut s, t, None);
        }
        assert!((s.camera.center.2 + 15.4).abs() < 0.01);
        assert_eq!(s.counts[ALATES], 16);
        s.control(2, 0.1, 0.);
        observe(&mut s, 296, None);
        assert_eq!(s.status[6], 0);
        assert_eq!(s.camera.distance, 2.6);
        let before = s.view;
        s.frame(f32::NAN, 0.1, 1.6);
        assert_eq!(s.view, before);
    }

    #[test]
    fn changing_rooms_releases_the_delivery_replay() {
        for (room, mesh) in [(Room::Queen, QUEEN), (Room::Refuse, HOLLOW)] {
            let mut s = crossing();
            let trip = Some([0, 52, 1, 0, 0, 46]);
            observe(&mut s, 405, trip);
            s.control(9, 52., 0.);
            observe(&mut s, 459, trip);
            s.input[REPORTS + REPORT_SUMMARY + 3] += 1;
            observe(&mut s, 460, None);
            assert!(s.delivery.is_some());
            s.control(13, room as u32 as f32, 0.);
            observe(&mut s, 460, None);
            assert!(s.delivery.is_none());
            assert_eq!(s.counts[mesh], 1);
            assert_eq!(s.status, [0, 0, 0, 0, 0, 0, 2, 0]);
            s.control(13, 3., 0.);
            observe(&mut s, 460, None);
            assert_eq!(s.counts[CHAMBER], 1);
            assert_eq!(s.counts[mesh], 0);
        }
    }

    #[test]
    fn delivery_requires_the_same_trail_and_survives_immediate_redispatch() {
        for (patch, cancel, replay) in [(1, false, true), (2, false, false), (1, true, false)] {
            let mut s = crossing();
            let trip = Some([0, 52, 1, 0, 0, 46]);
            observe(&mut s, 405, trip);
            s.control(9, 52., 0.);
            observe(&mut s, 406, trip);
            let paused = s.view;
            observe(&mut s, 406, trip);
            assert_eq!(s.view, paused);
            s.control(2, 0.85, 0.);
            let zoom = s.camera.distance;
            observe(&mut s, 407, trip);
            assert_eq!(s.camera.distance, zoom);
            observe(&mut s, 459, trip);
            if cancel {
                s.control(5, 0., 0.);
            }
            s.input[REPORTS + REPORT_SUMMARY + (patch - 1) * PATCH_REPORT + 3] += 1;
            let next = Some([0, 52, 2, 0, 46, 96]);
            observe(&mut s, 460, next);
            assert_eq!(s.delivery.is_some(), replay);
            if replay {
                assert_eq!(s.status[..4], [52, 1, 1, 0]);
                assert_eq!(s.status[6..], [2, 1000]);
                let frame = s.view;
                observe(&mut s, 460, next);
                assert_eq!(s.view, frame);
                s.control(7, 1., 0.);
                observe(&mut s, 461, next);
                assert!(s.delivery.is_none());
                assert_eq!(s.status, [0, 0, 0, 0, 0, 0, 2, 0]);
                s.control(5, 0., 0.);
                observe(&mut s, 462, next);
            }
            assert_eq!(s.selected, 0);
            assert_eq!(s.status[6..], [0, 0]);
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
        assert_eq!(s.status, [52, 1, 1, 0, 1, 1, 0, 0]);
        assert_eq!(s.counts[CARGO..BLADE].iter().sum::<u32>(), 1);
        s.control(7, 1., 0.);
        s.frame(0.1, 0.1, 1.6);
        assert_eq!(s.status, [0; 8]);
        s.input[SECONDS] = 46;
        assert!(!s.accept(n));
    }
}
