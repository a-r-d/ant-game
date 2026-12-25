//! A minim crossing the rim of one carried cutting. Drive the pose entirely
//! from the carrier's progress so it can be sampled without a playback history.
use super::*;
use locomotion::{TOES, ease, height, travel};

const LANDED: f32 = 6.45;
const SIZE: f32 = 0.275;
const STRIDE: f32 = 0.22 * SIZE;

// Reconstruct joint 27 exactly as the vertex programs do. The sway is
// applied before the two interpolated grip keys and the carrier's root.
fn attachment(load: Matrix, grips: &[Matrix; 24]) -> Matrix {
    let phase = load[3][3];
    let k = phase as usize % 24;
    let axis = |i: usize| {
        let v = V::from(&grips[k][i]).lerp(V::from(&grips[(k + 1) % 24][i]), phase.fract());
        V::from(&load[0]) * v.0 + V::from(&load[1]) * v.1 + V::from(&load[2]) * v.2
    };
    let (s, c) = (load[1][3], load[2][3]);
    [
        (axis(0) * c + axis(1) * s).col(0.),
        (axis(1) * c - axis(0) * s).col(0.),
        axis(2).col(0.),
        (V::from(&load[3]) + axis(3)).col(1.),
    ]
}

struct Blade<'a> {
    vertices: [V; 154],
    indices: &'a [u32; 798],
}

impl Blade<'_> {
    // Signed travel from the sole to the cutting along the rider's local
    // up vector. Test both sides as the ant rounds the top of the blade.
    fn contact(&self, sole: V, up: V) -> Option<f32> {
        for &[a, b, c] in self.indices.as_chunks::<3>().0 {
            let p = self.vertices[a as usize];
            let u = self.vertices[b as usize] - p;
            let v = self.vertices[c as usize] - p;
            let h = up.cross(v);
            let d = u.dot(h);
            if d.abs() < 1e-8 {
                continue;
            }
            let s = sole - p;
            let f = s.dot(h) / d;
            if !(0.0..=1.).contains(&f) {
                continue;
            }
            let q = s.cross(u);
            let g = up.dot(q) / d;
            if g >= 0. && f + g <= 1. {
                return Some(v.dot(q) / d);
            }
        }
        None
    }
}

// Position the torso in the tangent plane, then reach independently with
// each tarsus. Preserve the swing lift already present in the walk clip.
fn plant(mut m: Matrix, contact: impl Fn(V) -> Option<f32>) -> Matrix {
    let f = m[3][3] / 24.;
    let steps = [travel(f), travel((f + 0.5).fract())];
    for side in 0..2 {
        let mut packed = 0;
        for (pair, (width, reach)) in TOES.into_iter().enumerate() {
            let dx = if side == 0 { -width } else { width };
            let dz = reach + 0.22 * steps[(side + pair) % 2];
            let sole = V::from(&m[3]) + V::from(&m[0]) * dx + V::from(&m[2]) * dz;
            let dy = contact(sole).unwrap_or_default().clamp(-0.038, 0.038);
            let q = (128. + 1024. * dy).round() as u32;
            packed |= q << (8 * pair);
        }
        m[side + 1][3] = packed as f32;
    }
    m
}

fn minim(p: V, forward: V, up: V, distance: f32) -> Matrix {
    model(
        p,
        forward,
        up,
        V(SIZE, SIZE, SIZE),
        (distance / STRIDE).rem_euclid(1.) * 24.,
        0.73,
    )
}

fn ground(lanes: &[f32], toe: V, up: V) -> f32 {
    let mut h = 0.;
    // Heights are sampled vertically but claws extend along the slope normal.
    for _ in 0..3 {
        let p = toe + up * h;
        h += (height(lanes, p.0, p.2) - p.1) * up.1;
    }
    h
}

// From here onward the path follows the bark into a patch of moss. Neither
// the carrier's lateral movement nor her leaf's sway can drag the ant along.
fn exit(lanes: &[f32], t: f32) -> Matrix {
    let d = t - LANDED;
    let turn = ease(d / 0.7);
    let x = -1.30 - 0.17 * turn - 0.065 * d;
    let z = -4.31 - 1.06 * d;
    let (p, up) = locomotion::surface(lanes, x, z, SIZE);
    let u = (d / 0.7).clamp(0., 1.);
    let dx = -0.065 - (0.17 * 6. / 0.7) * u * (1. - u);
    let m = minim(p, V(dx, 0., -1.06), up, 2.75 + 1.06 * d + 0.06 * turn);
    plant(m, |toe| Some(ground(lanes, toe, up)))
}

pub(super) fn pose(
    load: Matrix,
    grips: &[Matrix; 24],
    blade: &[[f32; 3]; 154],
    indices: &[u32; 798],
    lanes: &[f32],
    t: f32,
) -> Matrix {
    if t >= LANDED {
        return exit(lanes, t);
    }
    let grip = attachment(load, grips);
    let [x, y, z, origin] = grip.map(|column| V::from(&column));
    let cutting = Blade {
        indices,
        vertices: blade.map(|[u, v, w]| {
            let pinch = 1. - ease((v - 0.095) / 0.145);
            origin + x * (u * (1. - pinch)) + y * (v - 0.032 * pinch) + z * (w - 0.026 * pinch)
        }),
    };

    // Emerge from the far face, pause beside the vein and turn downhill.
    let crest = ease((t - 0.58) / 0.66);
    let (s, c) = (PI * crest).sin_cos();
    let climb = ease(t / 0.91);
    let seek = ease((t - 0.91) / 1.74);
    let pause = ease((t - 3.1) / 0.65);
    let descend = ease((t - 4.48) / (LANDED - 0.2 - 4.48));
    let h = 0.96 + 0.59 * climb - 0.60 * seek - 0.10 * pause - 0.84 * descend;
    let along = 0.092 - 0.16 * seek + 0.082 * pause + 0.034 * descend;
    let target = origin + y * h + z * along;
    let normal = x.unit();
    // The grip is narrower than the footprint. Stop sampling across
    // the taper before a secant can jump from the blade into open air.
    let section = target + y * (h.clamp(0.33, 1.39) - h);
    let sample = |p| cutting.contact(p, normal).unwrap_or_default();
    let slope = |axis: V| (sample(section + axis * 0.10) - sample(section - axis * 0.10)) / 0.20;
    let smooth = (normal - y.unit() * slope(y) - z.unit() * slope(z)).unit();
    let turn = -0.23 * seek + 0.72 * ease((t - 2.65) / 0.48) - 0.45 * ease((t - 4.12) / 0.68);
    let mut up = (smooth * -c + y.unit() * s).unit();
    let mut forward = (y * c + x * s + z * turn).unit();
    let mut pos = target + normal * (sample(target) * ease((h - 0.10) / 0.06));
    let mut walked = 0.59 * climb + 0.14 * crest + 0.62 * seek + 0.13 * pause + 0.84 * descend;

    // Roll the forelegs down onto the bark while the hind claws still
    // straddle the narrow fold at the carrier's jaw.
    if t > LANDED - 0.6 {
        let land = ease((t - (LANDED - 0.6)) / 0.6);
        let run = exit(lanes, t);
        let outward = V(-1., -0.5, -0.4);
        let goal = V::from(&run[3]);
        up = up.lerp(V::from(&run[1]).unit(), land).unit();
        pos = pos.lerp(goal, land) + V(-0.086, 0.016, 0.) * (PI * land).sin();
        forward = forward
            .lerp(outward, land)
            .lerp(V::from(&run[2]).unit(), land * land);
        walked += 0.43 * land;
    }
    let m = minim(pos, forward, up, walked);
    plant(m, |toe| {
        let blade = cutting.contact(toe, up).filter(|h| h.abs() < 0.06);
        if t < LANDED - 0.47 {
            return blade;
        }
        let floor = ground(lanes, toe, up);
        Some(blade.map_or(floor, |h| floor.max(h)))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_last_loaded_frame_blends_into_the_first_around_the_bite() {
        let one = V(1., 1., 1.);
        let mut keys = [model(V::default(), Z, Y, one, 0., 1.); 24];
        keys[23][3] = Y.col(1.);
        let mut carrier = model(Z, Z, Y, one * 0.8, 47.75, 1.);
        carrier[1][3] = 1.; // quarter turn
        let socket = attachment(carrier, &keys);
        assert_eq!(socket[0], [0., 0.8, 0., 0.]);
        assert_eq!(socket[1], [-0.8, 0., 0., 0.]);
        assert_eq!(socket[3], [0., 0.2, 1., 1.]);
    }

    #[test]
    fn the_rider_rounds_the_edge_and_leaves_the_moving_frame() {
        let one = V(1., 1., 1.);
        let mut grips = [model(V(0., 0.137, 0.471), Z, Y, one, 0., 1.); 24];
        let mut blade = [[0.; 3]; 154];
        blade[..4].copy_from_slice(&[
            [0., 0., -0.5],
            [0., 1.57, -0.5],
            [0., 1.57, 0.5],
            [0., 0., 0.5],
        ]);
        let mut indices = [0; 798];
        indices[..6].copy_from_slice(&[0, 1, 2, 2, 3, 0]);
        let mut prior: Option<Matrix> = None;
        let lanes = [0.; LANES];
        for i in 0..=540 {
            let t = i as f32 / 60.;
            let mut load = model(V(-1., 0., 9. - 2. * t), Z * -1., Y, one, 24., 1.);
            load[2][3] = 1.;
            let ant = pose(load, &grips, &blade, &indices, &lanes, t);
            assert!(ant.iter().flatten().all(|n| n.is_finite()));
            if let Some(prev) = prior {
                let d = V::from(&ant[3]) - V::from(&prev[3]);
                assert!(d.dot(d) < 0.065_f32.powi(2), "position at {t}");
                assert!(
                    V::from(&prev[1]).unit().dot(V::from(&ant[1]).unit()) > 0.98,
                    "normal at {t}"
                );
            }
            if (1.25..5.5).contains(&t) {
                assert!(ant[1][0] < -0.27);
                assert_eq!(ant[3][0], -1.);
            }
            if t >= LANDED {
                assert_eq!(ant[3][1], 0.);
                grips[0][3][0] += 0.1;
                assert_eq!(ant, pose(load, &grips, &blade, &indices, &lanes, t));
            }
            prior = Some(ant);
        }
    }
}
