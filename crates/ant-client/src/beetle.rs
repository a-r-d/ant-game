//! A small beetle examining a damp furrow between the lichen patches.
//! This visitor follows the simulation clock without joining a colony.
use super::*;
use locomotion::ease;

// Tangent plane fitted to six claw tracks on the sunward flank of
// crossing.glb. Local +Z runs slightly uphill with the bark grain.
const CENTER: V = V(-2.1366, -0.5614, -4.2706);
const UP: V = V(-0.8729, 0.4868, -0.0333);
const FORWARD: V = V(0.0944, 0.2353, 0.9673);
const SIZE: f32 = 0.56;
const STRIDE: f32 = 0.0975;

pub(super) fn camera(aspect: f32) -> Camera {
    // See the face as well as the paired wing cases. Turn a little
    // up the stem on a phone to keep the antennae inside the frame.
    let tall = ease((1.15 - aspect) / 0.68);
    Camera {
        center: CENTER + UP * 0.146 + FORWARD * 0.046,
        yaw: 2.51 - 0.54 * tall,
        pitch: 0.69,
        distance: (1.93 / aspect).clamp(1.72, 5.6),
        aspect,
    }
}

fn pose(now: f32) -> Matrix {
    // Probe twice, edge up to the lip, then back away in two shuffles.
    // Whole strides at rest keep both tripods planted between bursts.
    let t = now.rem_euclid(16.);
    let strides = ease(t / 0.86) + 2. * ease((t - 2.42) / 1.37) + ease((t - 5.81) / 0.94)
        - 2. * ease((t - 9.47) / 1.28)
        - 2. * ease((t - 12.87) / 1.48);
    let mut m = model(
        CENTER + FORWARD * ((strides - 2.) * STRIDE),
        FORWARD,
        UP.unit(),
        V(SIZE, SIZE, SIZE),
        0.,
        1.,
    );
    // One tripod advances while the other exactly cancels the body's
    // travel over the bark. Signed lift selects the free tripod in both
    // directions, falling smoothly to zero at each change of support.
    let phase = strides.fract();
    m[1][3] = ((phase - 0.5).abs() - 0.25) * STRIDE / SIZE;
    let arc = (2. * PI * phase).sin();
    m[2][3] = -0.057 * arc * arc.abs();
    m
}

pub(super) fn draw(batch: &mut Vec<Matrix>, now: f32, camera: Camera) {
    if wilds::visible_in_grove(camera)(CENTER, V(0.6, 0.6, 0.8)) {
        batch.push(pose(now));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pauses_and_reversals_keep_a_tripod_planted() {
        assert_eq!(pose(1.), pose(2.));
        assert_eq!(pose(0.), pose(16.));
        let mut previous = pose(0.);
        let mut moving = 0;
        for i in 1..=16 * 120 {
            let m = pose(i as f32 / 120.);
            let delta = V::from(&m[3]) - V::from(&previous[3]);
            assert!(delta.dot(delta) < 0.002_f32.powi(2));
            // Mirror the vertex shader at U = 1, when a claw is on
            // the ground at both ends of the frame.
            for sign in [-1., 1.] {
                if m[2][3] * sign <= 0. && previous[2][3] * sign <= 0. {
                    let step = V::from(&m[2]) * (sign * (m[1][3] - previous[1][3]));
                    let slip = delta + step;
                    assert!(slip.dot(slip) < 0.00001_f32.powi(2));
                    moving += usize::from(delta.dot(delta) > 1e-8);
                }
            }
            previous = m;
        }
        assert!(moving > 400);
    }

    #[test]
    fn outboard_of_the_traffic_and_inside_the_lens() {
        for aspect in [390. / 844., 1., 1.78] {
            let lens = camera(aspect);
            let [eye, right, up, front] = lens.frame(0.);
            let mut batch = Vec::new();
            for t in [0., 8.] {
                batch.clear();
                draw(&mut batch, t, lens);
                assert_eq!(batch.len(), 1);
                let m = batch[0];
                for s in [-1., 1.] {
                    // Head, antenna, long middle tarsus and trailing claw.
                    for (x, y, z) in [
                        (0.15, 0.27, 0.51),
                        (0.38, 0.31, 0.79),
                        (0.5, -0.05, 0.13),
                        (0.38, 0., -0.6),
                    ] {
                        let p = V::from(&m[3])
                            + V::from(&m[0]) * (s * x)
                            + V::from(&m[1]) * y
                            + V::from(&m[2]) * z;
                        assert!(p.0 < -1.9);
                        let ray = p - V::from(&eye);
                        let half = ray.dot(V::from(&front)) / eye[3];
                        assert!(ray.dot(V::from(&right)).abs() < half * aspect);
                        assert!(ray.dot(V::from(&up)).abs() < half * 0.8);
                    }
                }
            }
        }
    }
}
