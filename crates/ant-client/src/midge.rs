//! A cacao flower visitor. All wing, flight and feeding motion comes from
//! the site seed and simulation time, independent of camera or frame rate.
use super::*;
use locomotion::ease;

pub(super) const LANDING: V = V(-2.078, 2.655, -0.303);
const SIZE: f32 = 0.064;
const PERIOD: f32 = 12.;

fn visit(key: u32, now: f32) -> Matrix {
    let t = now.rem_euclid(PERIOD);
    let cycle = (now / PERIOD).floor() as u32;
    let seed = key.wrapping_add(cycle.wrapping_mul(31));
    let r = |i| noise(seed.wrapping_add(i));
    let arrival = 1.88 + 0.55 * r(1);
    let departure = 5.31 + 1.37 * r(2);
    let settle = ease((t - arrival + 0.68) / 0.68);
    let lift = ease((t - departure) / 0.59);
    let air = 1. - settle + lift;

    // Settle on the flat outer sepal, facing inward. Hover over the
    // blossom once more before darting off to the next flower.
    let target = LANDING + V((r(3) - 0.5) * 0.003, (r(4) - 0.5) * 0.002, 0.) * (1. - air);
    // The next visit starts from this one's final hover.
    let wait = |i| V(0.43, 0.17 + 0.14 * r(i), -0.21);
    let start = wait(0);
    let end = wait(31);
    let approach = V(0.075, 0.006 + 0.021 * r(5), -0.083);
    let inspect = V(-0.127, 0.055 + 0.038 * r(6), 0.);
    let approach = start.lerp(approach, ease((t - 0.11) / 0.84));
    // Clear the arching stamens before moving sideways.
    let offset =
        approach * (1. - settle) - Z * (0.14 * lift) + inspect * ease((t - departure - 0.4) / 0.57);
    let dart = t - 8.57 - 0.96 * r(7);
    let buzz = 2. * PI * t / PERIOD;
    let tremor = V(
        (13. * buzz).sin() * 0.004,
        (23. * buzz).sin() * 0.006,
        (11. * buzz).cos() * 0.003,
    );
    let pos = target + offset.lerp(end, ease(dart / 0.82)) + tremor * air;
    let turn = ease((dart + 0.65) / 0.52) - ease((dart - 0.9) / 0.65);
    let heading = air * (0.19 * (3. * buzz).sin() + 0.34) + 2.66 * turn;
    let forward = V(-heading.cos(), heading.sin(), 0.);
    let up = V(0., air * (0.59 + 0.08 * (5. * buzz).cos()), -1.).unit();

    // A brief flick just after landing, followed by a quieter quiver.
    // Fold the wings over the abdomen and dip the mouthparts between beats.
    let twitch = |at: f32| ease(1. - (t - at).abs() / 0.21);
    let flutter = air + 0.68 * twitch(arrival + 0.36) + 0.34 * twitch(departure - 0.45);
    let beat = (103. * buzz + 0.73 * (7. * buzz).sin()).sin();
    let fold = ease((t - arrival - 0.77) / 0.71) * ease((departure - t) / 0.56);
    let probe = (1. - air) * (0.030 + 0.021 * (17. * buzz).sin());
    let mut m = model(pos, forward, up, V(SIZE, SIZE, SIZE), probe, 1.);
    m[1][3] = 0.16 + 0.72 * beat * flutter;
    m[2][3] = 0.62 + 0.54 * fold - 0.47 * flutter;
    m
}

pub(super) fn draw(batch: &mut Vec<Matrix>, site: wilds::Site, now: f32) {
    let mut m = visit(site.key, now);
    m[3] = (site.pos + V::from(&m[3])).col(m[3][3]);
    batch.push(m);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opening_visit_is_grounded_while_the_mouthparts_keep_moving() {
        for key in [0, 2027, 37_493, u32::MAX] {
            let opening = visit(key, 1659.);
            let early = visit(key, 1659.44);
            let late = visit(key, 1659.54);
            assert_eq!(opening, visit(key, 1659.));
            assert_eq!(V::from(&opening[3]).col(0.), V::from(&early[3]).col(0.));
            assert_eq!(V::from(&early[3]).col(0.), V::from(&late[3]).col(0.));
            assert!((early[3][3] - late[3][3]).abs() > 0.01);
            assert!(opening[3][3] > 0.0509);
            assert!(opening[2][3] < visit(key, 1660.25)[2][3]);
            for m in [opening, early, late] {
                assert_eq!(m[3][2], LANDING.2);
                assert!((m[3][0] - LANDING.0).abs() <= 0.00151);
                assert!((m[3][1] - LANDING.1).abs() <= 0.00101);
                assert_eq!(V::from(&m[1]).col(0.), (Z * -SIZE).col(0.));
            }
        }
    }

    #[test]
    fn visits_vary_without_popping_between_cycles() {
        let mut shortest = usize::MAX;
        let mut longest = 0;
        for cycle in 0..24 {
            let start = cycle as f32 * PERIOD;
            let mut last = visit(2027, start);
            let mut rest = 0;
            for step in 1..=1440 {
                let current = visit(2027, start + step as f32 / 120.);
                let delta = V::from(&current[3]) - V::from(&last[3]);
                assert!(delta.dot(delta) < 0.011_f32.powi(2));
                assert!((current[1][3] - last[1][3]).abs() < 0.4);
                assert!((current[2][3] - last[2][3]).abs() < 0.05);
                assert!((current[3][3] - last[3][3]).abs() < 0.004);
                if current[3][2] == LANDING.2 {
                    rest += 1;
                }
                last = current;
            }
            shortest = shortest.min(rest);
            longest = longest.max(rest);
        }
        assert!(shortest >= 2 * 120);
        assert!(longest - shortest > 120);
        assert_ne!(visit(2027, 1.), visit(2028, 1.));
    }
}
