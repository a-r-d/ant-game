//! A short macro shot inside an ordinary carrier follow. The underlying
//! entrance camera keeps running while the lens follows the smaller worker.
use super::*;
use locomotion::ease;

pub(super) fn frame(camera: &mut Camera, w: &Walker, rider: &Matrix, t: f32) {
    // Move around the outward face of the leaf. The carrier's body gives
    // the shot a steadier reference than the swaying edge of the cutting.
    let narrow = ease((1. - camera.aspect) / 0.58);
    let closer = ease((t - 1.45) / 3.);
    let down = ease((t - 4.8) / 1.9);
    let handoff = ease((t - 7.4) / 1.6);
    let shoulder = w.pos
        + V(
            -0.12,
            0.48 - 0.27 * down,
            -0.19 - 0.17 * narrow - 0.15 * down,
        );
    let center = shoulder.lerp(V::from(&rider[3]), 0.41 + 0.19 * down);

    // Keep the jaws and both sides of the descent in portrait. Rise
    // above the moss for the step off, leaving room to see the bark.
    let distance = 3.31 - 0.4 * closer - 0.26 * down;
    let distance = distance.max(((2.3 - 0.58 * closer) / camera.aspect).min(7.));
    let pitch = 0.21 + 0.44 * down;
    let yaw = -2.86 - 0.54 * ease((t - 1.) / 6.5);
    let turn = (yaw - camera.yaw + PI).rem_euclid(2. * PI) - PI;
    camera.center = center.lerp(camera.center, handoff);
    camera.distance = distance + (camera.distance - distance) * handoff;
    camera.pitch = pitch + (camera.pitch - pitch) * handoff;
    camera.yaw += turn * (1. - handoff);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dismount_returns_to_the_live_lens_without_spinning_past_the_yaw_seam() {
        let mut carrier = walker(&[0.; LANES], &[0, 32, 3, 0, 1003, 1083], 1075.);
        carrier.pos = V(-1., 0., -5.);
        let mut rider = Matrix::default();
        rider[3] = V(-1.3, 0., -5.41).col(0.);
        for aspect in [390. / 844., 1.6] {
            let entrance = Camera {
                center: carrier.pos + Y * 0.5,
                yaw: 2.7,
                distance: 6.2,
                aspect,
                ..Camera::default()
            };
            let mut last: Option<f32> = None;
            for step in 0..=80 {
                let mut lens = entrance;
                frame(&mut lens, &carrier, &rider, 7.4 + step as f32 / 50.);
                if let Some(yaw) = last {
                    assert!((lens.yaw - yaw).abs() < 0.01);
                }
                last = Some(lens.yaw);
                if step == 80 {
                    assert_eq!(lens.frame(0.), entrance.frame(0.));
                }
            }
        }
    }
}
