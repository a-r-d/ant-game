//! Map geometry shared by dispatch and the visible paths beyond Heliconia.
//! The forecast consumes one quantized length per site. The renderer also
//! collects the intermediate samples to place the worker on the same curve.
use super::Patch;

pub const STEPS: usize = 20;
pub const LEAD: f32 = 45. + 15.4;
type Point = [f32; 2];
type Sites = [(i32, i32, u32); 3];

fn lerp([x, z]: Point, [u, v]: Point, t: f32) -> Point {
    [x + (u - x) * t, z + (v - z) * t]
}

fn turn_noise(key: u32) -> f32 {
    let mut x = key.wrapping_mul(0x9e3779b9);
    x = (x ^ (x >> 16)).wrapping_mul(0x85ebca6b);
    (x ^ (x >> 13)) as f32 / u32::MAX as f32
}

/// Input is the absolute (x, z, key) for Piper, Inga and Cacao in that
/// order. Only records through the requested destination need to exist.
/// The callback receives arc distance, position and unnormalized tangent.
pub fn trace(patch: Patch, sites: Sites, mut emit: impl FnMut(f32, Point, Point)) -> f32 {
    let mut p = [9.6, 45.];
    let mut distance = LEAD;
    emit(distance, p, [0., 1.]);
    let mut arc = |end: Point, from: Point, to: Point| {
        let a = p;
        let b = [a[0] + from[0], a[1] + from[1]];
        let c = [end[0] - to[0], end[1] - to[1]];
        for j in 1..=STEPS {
            let t = j as f32 / STEPS as f32;
            let mid = lerp(b, c, t);
            let lo = lerp(lerp(a, b, t), mid, t);
            let hi = lerp(mid, lerp(c, end, t), t);
            let next = lerp(lo, hi, t);
            let dx = next[0] - p[0];
            let dz = next[1] - p[1];
            distance += (dx * dx + dz * dz).sqrt();
            p = next;
            emit(distance, p, [hi[0] - lo[0], hi[1] - lo[1]]);
        }
    };
    // All three paths skirt the western Heliconia stem.
    arc([7.27, 52.], [0., 3.], [0., 2.9]);
    arc([7.42, 56.], [0., 1.5], [0.33, 1.4]);
    let [(x, z, key), (ix, iz, _), (cx, cz, _)] = sites;
    if patch == Patch::Piper {
        arc([x as f32, z as f32 - 6.], [0.5, 2.1], [0., 2.]);
    } else {
        let turn = [x as f32 + (3.91 + turn_noise(key)), z as f32 - 2.5];
        arc(turn, [0.88, 3.9], [1., 3.8]);
        if patch == Patch::Cacao {
            // Allow extra room for the flowering crown on the east.
            let bend = [
                ix as f32 + if cx > ix { 7.46 } else { -5.87 },
                iz as f32 - 2.24,
            ];
            let tangent = [if cx > ix { 2.37 } else { -2.37 }, 3.92];
            arc(bend, [1., 3.8], tangent);
            arc([cx as f32, cz as f32 - 6.], tangent, [0., 4.32]);
        } else {
            arc([ix as f32, iz as f32 - 6.], [1., 3.8], [0., 3.]);
        }
    }
    distance + 3.32
}

/// Length in thousandths of a body length, including the approach to
/// the cutting margin. Call once at discovery, never in the traffic loop.
pub fn approach_length(patch: Patch, sites: Sites) -> u32 {
    (trace(patch, sites, |_, _, _| {}) * 1000.).round() as u32
}
