//! Last stretch of the Heliconia detour. The crown and lane offsets
//! match path() in tools/blender/bake/glade.py.
use super::{PI, V};

fn phase(z: f32) -> f32 {
    PI * ((z - 38.) / 11.).clamp(0., 1.)
}

fn rise(bend: f32) -> f32 {
    ((bend - 0.56) / 0.44).max(0.)
}

pub(super) fn height(z: f32) -> f32 {
    1.06 * rise(phase(z).sin().powi(2)).powi(2)
}

pub(super) fn path(z: f32, lane: f32) -> (V, V, V) {
    let phase = phase(z);
    let bend = phase.sin().powi(2);
    let rate = (2. * phase).sin() * PI / 11.;
    let slope = 2.12 * rise(bend) * rate / 0.44;
    let pos = V(9.6 + lane + 4.45 * bend, 1.06 * rise(bend).powi(2), z);
    (
        pos,
        V(4.45 * rate, slope, 1.).unit(),
        V(0., 1., -slope).unit(),
    )
}

// Invert the sampled arc of the curved root, symmetrical around its
// crest. A constant step along Z would make ants sprint on the slopes.
pub(super) fn z(distance: f32) -> f32 {
    const ARC: [f32; 11] = [
        0., 0.5640, 1.2002, 1.9391, 2.7683, 3.6488, 4.5322, 5.4002, 6.2181, 6.9200, 7.5,
    ];
    let near = distance.min(15. - distance);
    let i = ARC.partition_point(|&s| s < near).clamp(1, ARC.len() - 1);
    let z = (i as f32 - 1. + (near - ARC[i - 1]) / (ARC[i] - ARC[i - 1])) * 0.55;
    if distance < 7.5 { 38. + z } else { 49. - z }
}
