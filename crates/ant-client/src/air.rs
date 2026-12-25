//! Sunlit pollen drifts in world space, so it has real parallax and disappears
//! behind stems. The camera only culls particles. It never moves their source.
use crate::math::*;

pub fn pollen(camera: Matrix, batch: &mut Vec<Matrix>) {
    let [eye, right, up, front] = camera.map(|col| V::from(&col));
    let t = camera[2][3];
    let focus = camera[3][3];
    let macro_view = ((30. - focus) / 14.).clamp(0., 1.);
    if macro_view == 0. {
        return;
    }

    // Reuse the transparent quad buffer after the contact shadows. Preserve
    // room for a shadow for every visible worker, even for a full packet.
    let limit = (batch.len() + 60).min(256);
    for id in 0..384 {
        if batch.len() >= limit {
            break;
        }
        let seed = 137 * (id + 301);
        let phase = t * (0.21 + noise(seed) * 0.28) + 38. * noise(seed + 1);
        let base = V(
            noise(seed + 2) * 46. - 20.,
            0.84 + 7.6 * noise(seed + 3),
            noise(seed + 4) * 84. - 27.,
        );
        let (s, c) = phase.sin_cos();
        let pos = base + V(0.98 * s, 0.57 * (phase * 0.74).sin(), 0.73 * c);
        let delta = pos - eye;
        let depth = delta.dot(front);
        if !(2.0..26.0).contains(&depth)
            || delta.dot(right).abs() > depth * camera[1][3] / camera[0][3] + 0.2
            || delta.dot(up).abs() > depth / camera[0][3] + 0.2
        {
            continue;
        }
        let coc = ((depth - focus).abs() / focus).min(1.);
        let alpha = ((depth - 2.) * 0.45).clamp(0., 1.)
            * ((26. - depth) * 0.16).clamp(0., 1.)
            * macro_view
            * (0.52 + 0.47 * noise(seed + 5))
            / (1. + 1.9 * coc);
        let radius = (0.012 + noise(seed + 6) * 0.022) * (1. + 2.0 * coc);
        // A negative tint marks a translucent mote. Only the x/z columns
        // affect the camera-facing vertices of the shared quad.
        batch.push([
            (right * radius).col(-alpha),
            front.col(0.),
            (up * radius).col(0.),
            pos.col(0.),
        ]);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::camera::Camera;

    #[test]
    fn pollen_holds_when_paused_and_respects_the_sprite_budget() {
        let view = Camera::default().frame(1066.);
        let mut now = vec![];
        pollen(view, &mut now);
        assert!(!now.is_empty() && now.len() <= 60);
        assert!(now.iter().all(|m| m[0][3] < 0.));
        let mut again = vec![];
        pollen(view, &mut again);
        assert_eq!(again, now);
        again.resize(255, [[0.; 4]; 4]);
        pollen(view, &mut again);
        assert_eq!(again.len(), 256);
    }
}
