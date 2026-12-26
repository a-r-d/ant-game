//! A seed and a trail define a stand, irrespective of which scout gets there
//! first. The second walk starts where the first ended.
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
}

pub(super) const LONGEST: Seconds = 152;

impl Site {
    pub(super) fn extend(seed: u64, p: Patch, previous: Option<Self>) -> Self {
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
        }
    }
}
