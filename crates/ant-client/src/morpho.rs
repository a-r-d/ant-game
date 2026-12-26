//! One visitor in the light above the Cacao site. Position and wing phase
//! depend on the site key and colony clock, even on a cold replay.
use super::*;
use locomotion::ease;
use std::f32::consts::TAU;

const ROOT: V = V(0.21, 0., 3.6);
const STEM: f32 = 3.8;
const CYCLE: f32 = 18.;
const SCALE: f32 = 1.58;

struct Pose {
    foot: V,
    direction: V,
    up: V,
    fold: f32,
    lift: f32,
}

fn pose(root: V, key: u32, now: f32) -> Pose {
    let variation = noise(key);
    let t = (now.rem_euclid(CYCLE) + variation * 1.1).rem_euclid(CYCLE);
    // Rest, flex the wings and take one banked loop into the gap.
    // Ease into the same heading on landing. The butterfly stays well
    // behind the cutting blade, above the corridor used by returning ants.
    let flight = ((t - 6.) / 9.).clamp(0., 1.);
    let arc = TAU * flight - (TAU * flight).sin();
    let lift = (PI * flight).sin().powi(2);
    let (s, c) = arc.sin_cos();
    let (sin, cos) = (0.38 + 0.17 * variation).sin_cos();
    let along = V(sin, 0., cos);
    let right = Y.cross(along);
    let radius = 1.45 + variation * 0.6;
    let span = 2.25 + variation * 0.6;
    let drift = along * (s * radius) - right * (span * (1. - c));
    let beat = (TAU * (4. * t + 0.22 * (arc * 3.).sin() + 0.12 * (arc * 5.).sin())).sin();
    let height = lift * (3.62 + 0.47 * (arc * 3.).sin() - 0.077 * beat);
    // The resting animal faces up the corridor, then turns into the
    // flight tangent as it rises clear of the flower.
    let tangent = (along * (c * radius) - right * (s * span)).unit();
    let direction = Z.lerp(tangent, ease(lift * 2.)).unit();
    let bank = lift * (0.38 + 0.19 * (arc * 3.).cos());
    let up = (Y - Y.cross(direction) * bank - direction * (s * 0.31)).unit();
    let pulse = (TAU * (t / 6. + 0.11 * variation)).cos();
    let bask = 0.27 + 0.91 * (0.5 + 0.5 * pulse).powi(3);
    let moving = ease((t - 5.72) * 1.6) * ease((15.28 - t) * 1.6);
    let stroke = 0.61 + (0.47 + 0.38 * ease(height)) * beat;
    Pose {
        foot: root + Y * (STEM + height) + drift,
        direction,
        up,
        fold: (bask + (stroke - bask) * moving).min(1.34),
        lift,
    }
}

pub(super) fn camera(trails: &wilds::Trails, aspect: f32, now: f32) -> Option<Camera> {
    let site = trails[2].as_ref()?.site;
    let p = pose(site.pos + ROOT, site.key, now);
    let tall = ease((1.28 - aspect) / 0.82);
    Some(Camera {
        // Track the arc rather than the wing tips. Pull back on takeoff.
        center: p.foot + Y * (0.50 - 0.59 * tall),
        yaw: -1.03 - 0.14 * p.lift,
        pitch: 0.64 - 0.26 * p.lift,
        distance: 6.12 + 1.3 * p.lift + 7.8 * tall,
        aspect,
    })
}

pub(super) fn draw(
    batches: &mut [Vec<Matrix>; MESHES],
    trails: &wilds::Trails,
    camera: Camera,
    now: f32,
) {
    let Some(trail) = &trails[2] else { return };
    let root = trail.site.pos + ROOT;
    if root.2 - camera.center.2 > camera.distance + 34. {
        return;
    }
    let visible = wilds::visible_in_grove(camera);
    if visible(root + Y * 1.9, V(2.5, 2.2, 2.5)) {
        batches[PERCH].push(model(root, Z, Y, V(1., 1., 1.), 0., 1.));
    }
    let p = pose(root, trail.site.key, now);
    if visible(p.foot, V(2.7, 2.7, 2.7)) {
        let mut m = model(p.foot, p.direction, p.up, V(SCALE, SCALE, SCALE), 0., 1.);
        m[1][3] = p.fold;
        batches[BUTTERFLY].push(m);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn visitor_lands_on_the_same_flower_and_turns_without_jump_cuts() {
        for key in [0, 2, 3044999028, u32::MAX] {
            let mut prev = pose(ROOT, key, 0.);
            for i in 1..=2160 {
                let now = i as f32 / 60.;
                let p = pose(ROOT, key, now);
                let step = p.foot - prev.foot;
                assert!(step.dot(step) < 0.14_f32.powi(2));
                assert!(p.direction.dot(prev.direction) > 0.99);
                assert!((p.fold - prev.fold).abs() < 0.57);
                assert!((-0.3..=1.34).contains(&p.fold));
                assert!(p.foot.1 >= STEM && p.foot.2 > 1.8);
                if i % 1080 == 0 {
                    assert_eq!(p.foot.col(1.), (ROOT + Y * STEM).col(1.));
                }
                prev = p;
            }
        }
    }
}
