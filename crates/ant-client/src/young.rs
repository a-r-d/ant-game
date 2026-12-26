//! Each bed has a permanent center. The same point drives the macro lens,
//! ray pick and contact shadow, including after a bed is vacated and reused.
use super::*;

#[path = "visit.rs"]
mod visit;
pub(super) use visit::attendant;
pub(in crate::scene) use visit::{visit_bed_camera, visit_camera};

const MAIN: usize = ant_protocol::NURSERY_LIMIT as usize;
// Irregular arcs against the bank. The first six places fit in front of
// the untouched wall. Excavation exposes four more at the back.
const SLOTS: [(f32, f32, f32); MAIN] = [
    (3.45, 0.18, -1.10),
    (3.23, -0.20, 0.52),
    (3.68, -0.24, -0.58),
    (3.02, 0.17, 0.78),
    (3.91, 0.13, -0.81),
    (2.83, -0.23, 0.36),
    (4.09, -0.29, -0.30),
    (3.45, -0.65, 0.76),
    (3.00, -0.62, -0.48),
    (3.89, -0.68, 0.68),
];

fn bed(slot: usize) -> (V, V) {
    if slot < MAIN {
        let (x, z, angle) = SLOTS[slot];
        (V(x, 0., z), swivel(Z, angle))
    } else {
        let x = (slot - MAIN) as f32 - 1.;
        let p = excavation::CRADLE + V(0.425 * x, 0., -0.38 * 1.57);
        (p, swivel(Z, -0.47 * x + 0.19))
    }
}

fn place(data: &[u32], slot: usize) -> (V, V) {
    if data[VISITS] != 0 {
        visit::place(slot)
    } else {
        bed(slot)
    }
}

fn records(data: &[u32], side: u32) -> &[u32] {
    let base = BROOD_AT + side as usize * BROOD_STRIDE;
    &data[base..base + BROOD_STRIDE]
}

pub(super) fn crew(data: &[u32], side: u32) -> &[u32] {
    let ids = &records(data, side)[BROOD_BEDS..];
    &ids[..ids.partition_point(|&id| id != 0)]
}

pub(in crate::scene) fn camera(slot: usize, aspect: f32) -> Camera {
    let (p, _) = bed(slot);
    let branch = slot >= MAIN;
    let tall = ease((1.0 - aspect) / 0.5);
    Camera {
        center: p + Y * (0.094 + 0.083 * tall),
        distance: (0.99 / aspect).clamp(1.56, 2.75),
        yaw: PI * 0.5
            + if branch {
                (p.0 - 3.53) * 0.34
            } else {
                (3.48 - p.0) * 0.39
            },
        pitch: if branch { 0.34 } else { 0.57 },
        aspect,
    }
}

pub(in crate::scene) fn pick(data: &[u32], side: u32, mut test: impl FnMut(u32, V, V, V)) {
    for (slot, &record) in records(data, side)[..BROOD_BEDS].iter().enumerate() {
        if record != 0 {
            let (p, facing) = place(data, slot);
            test(
                9 + slot as u32,
                p + Y * 0.09,
                V(0.165, 0.116, 0.206),
                facing,
            );
        }
    }
}

pub(super) fn draw(batches: &mut [Vec<Matrix>; MESHES], data: &[u32], side: u32, now: f32) {
    let primary = (data[DIG + side as usize * DIG_STRIDE] as usize).min(MAIN);
    for slot in 0..primary {
        let (p, _) = place(data, slot);
        let key = slot as u32 + 37 * side;
        let yaw = 2. * PI * noise(key + 271);
        let size = 0.8 + 0.40 * noise(key + 93);
        let light = 0.66 + 0.46 * noise(key + 87);
        batches[LINING].push(model(p, swivel(Z, yaw), Y, V(size, 1., size), 0., light));
    }
    for (slot, &record) in records(data, side)[..BROOD_BEDS].iter().enumerate() {
        if record == 0 {
            continue;
        }
        let (p, facing) = place(data, slot);
        let age = record & 255;
        let caste = record >> 8;
        let size = match caste {
            2 => 1.05,
            3 => 1.08,
            _ => 1.,
        };
        let phase = now * 2.78 + slot as f32 * 4.91;
        // Development advances only on a second of actual care. Small
        // peristaltic pulses animate the larva without advancing its age.
        let (mesh, axis, scale, origin, tone) = match age {
            0..18 => {
                let r = 1.26 * (1. + 0.11 * age as f32 / 18.);
                (EGG, Y.cross(facing), V(r, r, r), p + Y * (0.057 * r), 0.78)
            }
            18..54 => {
                let r = (0.73 + 0.26 * (age - 18) as f32 / 35.) * size;
                let pulse = 0.065 * (0.5 + 0.5 * (phase * 0.37).sin()).powi(5) * phase.sin();
                (
                    LARVA,
                    swivel(facing, 0.55 * pulse),
                    V(1., 1. + pulse, 1. - 0.57 * pulse) * r,
                    p,
                    1.,
                )
            }
            _ => {
                // A maturing pupa darkens gradually before eclosion.
                let pigment = (age - 54) as f32 / 24.;
                (PUPA, facing, V(1., 1., 1.) * size, p, 1. - 0.29 * pigment)
            }
        };
        batches[mesh].push(model(origin, axis, Y, scale, 0., tone));
        let shadow = if mesh == EGG {
            V(0.112, 1., 0.16)
        } else {
            V(0.164, 1., 0.216) * scale.0
        };
        batches[SPRITES].push(model(p + Y * 0.009, facing, Y, shadow, 0., 1.));
    }
}

// The ledger assigns workers to a crew, not to particular eggs. Stage the
// crew at stations around the nearest occupied beds. Keep the entrance
// available to diggers until the branch actually receives brood.
pub(super) fn nurse(data: &[u32], side: u32, i: usize, clock: f32) -> Matrix {
    let cells = &records(data, side)[..BROOD_BEDS];
    let deep = cells[MAIN..].iter().any(|&e| e != 0);
    let (pos, target) = match i {
        0 if deep && crew(data, side).len() == 1 => (V(3.48, 0.14, -2.795), 11),
        0 => (V(2.50, 0., 0.18), 3),
        1 if deep => (V(3.48, 0.14, -2.795), 11),
        1 => (V(4.47, 0., 0.10), 4),
        2 if deep => (V(4.47, 0., 0.10), 4),
        2 => (V(3.19, 0., 0.85), 0),
        3 if deep => (V(3.19, 0., 0.85), 0),
        3 => (V(4.57, 0., -0.65), 6),
        _ => (V(2.49, 0., -0.54), 8),
    };
    let mut aim = bed(target).0;
    let mut nearest = f32::INFINITY;
    for (slot, &e) in cells.iter().enumerate() {
        if e == 0 || (target >= MAIN) != (slot >= MAIN) {
            continue;
        }
        let p = bed(slot).0;
        let d = p - pos;
        if d.dot(d) < nearest {
            nearest = d.dot(d);
            aim = p;
        }
    }
    let time = clock * (0.93 + 0.082 * i as f32) + i as f32 * 1.93;
    let facing = (aim - pos).unit();
    tend(pos, facing, 0.77, time, 1.)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn colony() -> Scene {
        let mut s = Scene::default();
        let d = &mut s.input;
        d[..3].copy_from_slice(&[VERSION, 5700, HEADER as u32]);
        d[RANGE] = 1;
        d[INTERIOR] = 1;
        d[WILDS] = 1;
        d[DIG] = BROOD_BEDS as u32;
        d[DIG + 2] = excavation::WORK;
        d[WING_WORK_AT] = ant_protocol::WING_WORK;
        d[WING_WORK_AT + 2] = 7;
        d[DIG + DIG_STRIDE] = ant_protocol::NURSERY_INITIAL;
        d[3 + 9] = BROOD_BEDS as u32;
        d[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1] = 104;
        for i in 0..BROOD_BEDS {
            d[BROOD_AT + i] = 256 + [0, 18, 54][i % 3];
        }
        assert!(s.accept(HEADER));
        s
    }

    #[test]
    fn every_macro_lens_picks_its_own_bed_in_both_orientations() {
        let mut s = colony();
        for aspect in [1.6, 0.46] {
            for slot in 0..BROOD_BEDS {
                s.control(13, (7 + slot) as f32, 0.);
                s.frame(0., 0., aspect);
                assert_eq!(
                    s.stock_at(0., 0.),
                    9 + slot as u32,
                    "bed {slot}, aspect {aspect}"
                );
            }
        }
        s.control(7, 1., 0.);
        s.frame(0., 0., 1.6);
        assert_eq!(s.stock_at(0., 0.), 0);
        assert!(s.batches[EGG].is_empty());
        assert_eq!(s.batches[LINING].len(), 6);
    }

    #[test]
    fn a_full_nursery_keeps_the_selected_nurse_articulated_and_the_bed_pickable() {
        let mut s = colony();
        let d = &mut s.input;
        d[VISITS] = 1;
        d[3 + 1] = 24;
        d[VISIT_AT] = (1 << BROOD_BEDS) - 1;
        for slot in 0..BROOD_BEDS {
            d[BROOD_AT + slot] = 257;
            let start = VISIT_AT + 1 + slot * VISIT_WORDS;
            d[start..start + VISIT_WORDS].copy_from_slice(&[slot as u32 + 1, TEND, 5700]);
        }
        assert!(s.accept(HEADER));
        for aspect in [1.6, 0.46] {
            for slot in 0..BROOD_BEDS {
                s.control(13, (7 + slot) as f32, 0.);
                s.frame(0., 0., aspect);
                assert_eq!(s.stock_at(0., 0.), 9 + slot as u32);
                s.control(16, slot as f32, 0.);
                s.frame(0., 0., aspect);
                let expected = attendant(slot, visits(&s.input, 0)[slot], 5700.);
                assert!(s.batches[WORKER].iter().any(|m| m[3] == expected[3]));
            }
        }
    }

    #[test]
    fn an_empty_place_keeps_its_cradle_but_has_no_pick_target() {
        let mut s = colony();
        s.control(13, 7., 0.);
        s.input[3 + 9] -= 1;
        s.input[BROOD_AT] = 0;
        assert!(s.accept(HEADER));
        s.frame(0., 0., 1.6);
        assert_eq!(s.stock_at(0., 0.), 0);
        assert_eq!(s.batches[LINING].len(), MAIN);
        assert_eq!(s.batches[EGG].len(), 4);
        assert!(s.batches[BROOD].is_empty());
        s.input[3 + 9] += 1;
        s.input[BROOD_AT] = 512;
        assert!(s.accept(HEADER));
        s.frame(0., 0., 1.6);
        assert_eq!(s.stock_at(0., 0.), 9);
        assert_eq!(s.batches[EGG].len(), 5);
    }
}
