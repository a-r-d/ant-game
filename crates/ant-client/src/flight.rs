//! An observed dispatch of 16 reproductives leaves the nest in staggered waves.
//! This presentation effect never writes to the simulation or creates workers.
use crate::math::*;
use ant_protocol::snapshot::{NEST, SECONDS};
use std::f32::consts::TAU;

#[derive(Default)]
pub(super) struct Flights {
    previous: Option<[u32; 2]>,
    launch: [Option<u32>; 2],
}
impl Flights {
    pub(super) fn last_launch(&self, side: u32) -> Option<u32> {
        self.launch[side as usize]
    }

    pub(super) fn observe(&mut self, snapshot: &[u32]) {
        let totals = [snapshot[3 + 6], snapshot[3 + NEST + 6]];
        if let Some(last) = self.previous {
            for side in 0..2 {
                if totals[side] > last[side] {
                    self.launch[side] = Some(snapshot[SECONDS]);
                } else if totals[side] < last[side] {
                    self.launch[side] = None;
                }
            }
        }
        self.previous = Some(totals);
    }

    pub(super) fn draw(&self, side: u32, now: f32, batch: &mut Vec<Matrix>) {
        let Some(start) = self.launch[side as usize] else {
            return;
        };
        let age = now - start as f32;
        if !(0.0..12.0).contains(&age) {
            return;
        }
        for i in 0..16 {
            let seed = i + 17 * side + 31 * start.wrapping_rem(100_000);
            let t = (age - (i as f32 + noise(seed)) * 0.47).max(0.);
            let heading = TAU * noise(seed + 83);
            let speed = 0.63 + noise(seed + 22) * 0.74;
            let (s, c) = (heading + 0.15 * t).sin_cos();
            let drift = V(c, 0., s);
            // Fan out from the entrance and climb clear of the low vegetation.
            let rise = t * (1.25 + speed * 0.34) + 0.31 * t * t;
            let pos = V(0., -0.54 + rise, -15.4) + drift * (0.19 + speed * t);
            let size =
                (1.05 + 0.28 * noise(seed + 44)) * (t * 3.).clamp(0.001, 1.) * (12. - age).min(1.);
            let mut m = model(pos, drift, Y, V(size, size, size), 0., 1.);
            // The mesh bends both wing pairs about the thorax. Store a shared
            // angle per instance so the shadow map and color pass agree.
            m[1][3] = 0.24 + 0.66 * (t * (35. + 4. * speed) + heading).sin();
            batch.push(m);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ignores_old_flights_and_plays_each_new_one_only_once() {
        let mut flights = Flights::default();
        let mut frame = [0; ant_protocol::snapshot::HEADER];
        frame[SECONDS] = 1600;
        frame[9] = 2;
        flights.observe(&frame);
        let mut batch = vec![];
        flights.draw(0, 1600., &mut batch);
        assert!(batch.is_empty());
        frame[9 + NEST] = 1;
        frame[SECONDS] += 1;
        flights.observe(&frame);
        flights.draw(0, 1602., &mut batch);
        assert!(batch.is_empty());
        flights.draw(1, 1602., &mut batch);
        assert_eq!(batch.len(), 16);
        assert!(batch.iter().flatten().flatten().all(|v| v.is_finite()));
        batch.clear();
        frame[SECONDS] += 15;
        flights.observe(&frame);
        flights.draw(1, 1616., &mut batch);
        assert!(batch.is_empty());
    }
}
