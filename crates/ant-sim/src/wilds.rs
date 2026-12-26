//! A seed and a trail define a stand, irrespective of which scout gets there
//! first. Each walk starts where the previous one ended.
use crate::{Patch, Seconds, draw};

/// Generated world coordinates and harvesting limits. Travel is the full
/// round trip for a hauler. A scout takes half as long.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Site {
    pub x: i32,
    pub z: i32,
    pub travel: Seconds,
    pub capacity: u32,
    pub key: u32,
    /// One-way path in hundredths of a body length, measured on discovery.
    pub length: u32,
}

pub(super) const LONGEST: Seconds = 152;
pub(super) const CANOPY_LIMIT: Seconds = LONGEST + 40;

// Compare two paths from Inga. Approximate length with a diagonal
// costing 1 + 3/8 of a straight step. Each of five segments also pays
// for its change in elevation and a two-step detour at a blocked cell.
// Sampling by position keeps terrain independent of the scouting colony.
fn approach(seed: u64, origin: Site, east: bool) -> (u32, i32, i32) {
    let k = 2064 + 2 * u64::from(east);
    let width = 14 + draw(seed, k, 7);
    let depth = 14 + draw(seed, k + 1, 9);
    let dx = if east { width as i32 } else { -(width as i32) };
    let dz = depth as i32;
    let cell = |step| {
        let x = origin.x + dx * step / 5;
        let z = origin.z + dz * step / 5;
        4096 + 2 * (256 * x as u64 + z as u64)
    };
    let mut cost = width.max(depth) + (3 * width.min(depth)).div_ceil(8);
    let mut grade = draw(seed, cell(0), 4);
    for step in 1..=5 {
        let key = cell(step);
        let height = draw(seed, key, 4);
        cost += grade.abs_diff(height) + 2 * u32::from(draw(seed, key + 1, 5) == 0);
        grade = height;
    }
    (cost, origin.x + dx, origin.z + dz)
}

impl Site {
    pub(super) fn extend(seed: u64, p: Patch, previous: Option<Self>) -> Self {
        if p == Patch::Cacao {
            let Some(inga) = previous else {
                unreachable!("Cacao branches from Inga")
            };
            let (cost, x, z) = approach(seed, inga, false).min(approach(seed, inga, true));
            // Even keys cannot coincide with Piper. Leave room to step
            // past the one key reserved by Inga.
            let mut key = 2 + 2 * draw(seed, 2073, u32::MAX / 2 - 1);
            if key == inga.key {
                key += 2;
            }
            return Self {
                x,
                z,
                travel: inga.travel + 4 * u64::from(cost.div_ceil(4).min(10)),
                capacity: 144 + draw(seed, 2072, 25),
                key,
                length: 0,
            };
        }
        let index = u64::from(p == Patch::Inga);
        let sample = |k, n| draw(seed, 2048 + 8 * index + k, n);
        let (left, near, min, spread) = if p == Patch::Inga {
            (20, 82, 120, 31)
        } else {
            (10, 66, 104, 29)
        };
        let x = left + sample(0, 7) as i32;
        let z = near + sample(1, 7) as i32;
        // Approximate the length of each winding approach in integer
        // world units. Quantize to four seconds so a scout sees the stand
        // on a whole-second boundary halfway through her own round trip.
        let (base, u, v) = previous.map_or((104, 10, 55), |s| (s.travel, s.x, s.z));
        let distance = (x - u).unsigned_abs().div_ceil(2) + (z - v).unsigned_abs();
        let travel = base + 4 * u64::from(distance.div_ceil(4).clamp(4, 6));
        Self {
            x,
            z,
            travel,
            capacity: min + sample(2, spread),
            key: 2 * sample(3, u32::MAX / 2) + 1 + index as u32,
            length: 0,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_easier_grade_can_outweigh_the_shorter_route() {
        let piper = Site::extend(2, Patch::Piper, None);
        let inga = Site::extend(2, Patch::Inga, Some(piper));
        // West is shorter (27 vs 28) but adds six units of grade
        // and two detours. East adds four units with no detours.
        assert_eq!(approach(2, inga, false), (37, 10, 106));
        assert_eq!(approach(2, inga, true), (32, 44, 104));
        let site = Site::extend(2, Patch::Cacao, Some(inga));
        assert_eq!((site.x, site.z, site.travel), (44, 104, 176));
    }

    #[test]
    fn both_canopy_routes_fit_the_foraging_horizon() {
        let mut directions = [false; 2];
        for seed in 0..2048 {
            let piper = Site::extend(seed, Patch::Piper, None);
            let inga = Site::extend(seed, Patch::Inga, Some(piper));
            let cacao = Site::extend(seed, Patch::Cacao, Some(inga));
            assert!((14..=20).contains(&cacao.x.abs_diff(inga.x)));
            assert!((14..=22).contains(&(cacao.z - inga.z)));
            assert!((20..=40).contains(&(cacao.travel - inga.travel)));
            assert!(cacao.travel <= CANOPY_LIMIT && cacao.travel.is_multiple_of(4));
            assert!((144..=168).contains(&cacao.capacity));
            assert!(![0, piper.key, inga.key].contains(&cacao.key));
            directions[usize::from(cacao.x > inga.x)] = true;
        }
        assert!(directions.into_iter().all(|used| used));
    }
}
