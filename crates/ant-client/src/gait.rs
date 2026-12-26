//! A distance clock and a local support plane for the outdoor worker rig.
//! Sample the current traffic at two nearby positions, never last frame.
//! Seeks, pauses and skipped ticks consequently use the same footprints.
use super::*;

pub(super) fn baked(loaded: bool) -> f32 {
    if loaded { 0.165 } else { 0.22 }
}

// Measured in the worker's own body lengths. Short-legged scouts reach
// farther in proportion to their size. A leaf shortens the same ant's step.
// Neither the worker's preferred reach nor lead foot is a new random draw.
pub(super) fn stride(id: u32, scout: bool, loaded: bool) -> f32 {
    let reach = if loaded {
        0.203
    } else if scout {
        0.283
    } else {
        0.251
    };
    reach * (0.87 + 0.26 * noise(id.wrapping_add(491)))
}

pub(super) fn on_approach(w: &Walker) -> bool {
    // Include neighbours just beyond the reach of a passing correction.
    w.pos.2 < 15.7
}

pub(super) fn support(w: &mut Walker, p: &Walker) {
    if w.pos.2 > 13.6 || w.until_cut.abs() < 2. {
        return;
    }
    // Horizontal travel is the constraint. The ground solver handles Y.
    // A loaded ant can keep her thorax upright and protract her legs
    // sideways while making room for a passing scout.
    let cycles = ((p.phase - w.phase) / 24.).rem_euclid(1.);
    if !(0.01..0.8).contains(&cycles) {
        return;
    }
    let right = w.up.cross(w.forward).unit();
    let forward = right.cross(w.up);
    let next = p.up.cross(p.forward).unit().cross(p.up);
    let d = (p.pos - w.pos) * (1. / (cycles * w.size));
    let area = right.0 * forward.2 - right.2 * forward.0;
    if area < 0.6 {
        return;
    }
    let lateral = (d.0 * forward.2 - d.2 * forward.0) / area;
    let along = (d.2 * right.0 - d.0 * right.2) / area;
    let yaw = forward.cross(next).1 / cycles;
    let fade = locomotion::ease((13.6 - w.pos.2) * 2.);
    w.step = w.step.lerp(V(lateral, yaw, along - baked(w.loaded)), fade);
}

// Two spare words per worker. Use only positive, normal, finite floats
// >= 1, preserving zero and the negative jaw angles for the cut. Each
// holds three 7-bit heights, a 6-bit advance and half of a 6-bit yaw.
// The small linear region retains 1/1024 precision on soil and in grooves.
pub(super) fn height_code(dy: f32) -> u32 {
    let units = dy * 1024.;
    let low = units.clamp(-32., 32.);
    (64. + low + 0.3125 * (units - low)).round().clamp(1., 127.) as u32
}

pub(super) fn pack(step: V) -> ([u32; 2], V) {
    let code = |x: f32| (32. + x * 256.).round().clamp(0., 63.) as u32;
    let decode = |x: u32| (x as f32 - 32.) / 256.;
    let x = code(step.0);
    let z = code(step.2);
    let yaw = code(step.1);
    let words = [x | ((yaw & 7) << 6), z | ((yaw >> 3) << 6)];
    (words, V(decode(x), decode(yaw), decode(z)))
}

pub(super) fn encode(code: u32) -> f32 {
    f32::from_bits(1_f32.to_bits() + code)
}

#[cfg(test)]
pub(super) fn decode(v: f32, pair: usize) -> f32 {
    let q = ((v.to_bits() - 1_f32.to_bits()) >> (7 * pair)) & 127;
    let units = q as f32 - 64.;
    let low = units.clamp(-32., 32.);
    (low + 3.2 * (units - low)) / 1024.
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_planted_tripod_cancels_steering_even_across_phase_wrap() {
        let mut w = walker(&[0.; LANES], &[0, 19, 3, 0, 0, 52], 12.);
        w.pos = V::default();
        w.size = 1.;
        w.forward = Z;
        w.phase = 23.;
        let mut p = w;
        p.phase = 2.;
        p.pos = V(0.005, 0., 0.03125);
        p.forward = V(0.006, 0., 1.).unit();
        support(&mut w, &p);
        let (_, correction) = pack(w.step);
        let displacement = V(correction.0, 0., correction.2 + baked(false)) * (3. / 24.);
        let error = p.pos - displacement;
        assert!(error.dot(error) < 0.0004_f32.powi(2));
        assert!((p.forward.0 - correction.1 * 3. / 24.).abs() < 0.0004);
    }

    #[test]
    fn packed_support_uses_finite_normal_numbers() {
        for i in 0..512 {
            for dy in [-0.121, -0.034, -0.018, 0., 0.006, 0.048, 0.12] {
                let q = height_code(dy);
                let m = encode((i << 21) | q | q << 7 | q << 14);
                assert!(m.is_normal() && m >= 1.);
                assert_eq!((m.to_bits() - 1_f32.to_bits()) >> 21, i);
                for pair in 0..3 {
                    assert!((decode(m, pair) - dy).abs() < 0.0016);
                }
            }
        }
    }
}
