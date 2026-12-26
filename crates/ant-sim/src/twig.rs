//! Reserve one of two homeward grooves on the fallen twig. No travel
//! time is added and no worker can displace a previous reservation.
use crate::{AntId, Patch, Seconds, Site, Task, Trip, workers::Workers};

/// Forecast only the fully separated stretch, z = -6..6. The nest is
/// at -15.4. Distances are hundredths of a body length, time is in
/// quarter seconds. Do not try to predict the tiny individual gait sway.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Passage {
    arrival: u64,
    length: u64,
    span: u64,
    entry: u64,
    exit: u64,
    scout: bool,
    outer: bool,
}

impl Passage {
    fn new(trip: Trip, patch: Patch, sites: &[Option<Site>; Patch::ALL.len()]) -> Self {
        let length = match patch {
            Patch::Guava => 3080,
            Patch::Cecropia => 4000,
            Patch::Vine => 5200,
            Patch::Heliconia if trip.via_root() => 7200,
            Patch::Heliconia => 6800,
            Patch::Piper | Patch::Inga | Patch::Cacao => u64::from(
                sites[patch.index()]
                    .unwrap_or_else(|| unreachable!("unmapped trail"))
                    .length,
            ),
        };
        let arrival = 4 * trip.arrive;
        let span = 2 * (trip.arrive - trip.depart);
        Self {
            arrival,
            length,
            span,
            // First and last quarter whose truncated distance is in 940..=2140.
            entry: arrival - (2141 * span - 1) / length,
            exit: arrival - (940 * span).div_ceil(length),
            scout: trip.scout,
            outer: false,
        }
    }

    fn distance(self, quarter: u64) -> u64 {
        self.length * (self.arrival - quarter) / self.span
    }

    fn crowding(self, other: Self) -> u64 {
        // Allow another fifth of a body length per leaf. Long stretches
        // abreast cost more than a scout briefly passing a carrier.
        let clearance = 105 + 20 * (u64::from(!self.scout) + u64::from(!other.scout));
        let overlap = self.entry.max(other.entry)..=self.exit.min(other.exit);
        overlap
            .map(|q| clearance.saturating_sub(self.distance(q).abs_diff(other.distance(q))))
            .sum()
    }
}

impl Workers {
    pub fn routed_trips(&self) -> impl Iterator<Item = (Trip, bool)> + '_ {
        self.task
            .iter()
            .zip(&self.passage)
            .filter_map(|(task, passage)| match task {
                Task::Travel(trip) => Some((*trip, passage.is_some_and(|p| p.outer))),
                _ => None,
            })
    }
    pub fn outer_return(&self, ant: AntId) -> bool {
        self.ids
            .iter()
            .position(|&id| id == ant)
            .is_some_and(|i| self.passage[i].is_some_and(|p| p.outer))
    }

    pub fn reserve_returns(&mut self, now: Seconds, sites: &[Option<Site>; Patch::ALL.len()]) {
        // Restore dispatch order even when retirements have swapped dense
        // worker rows. Scouts leave in patch order, then at most one hauler.
        let mut departures = [None; Patch::ALL.len() + 1];
        for (i, task) in self.task.iter().enumerate() {
            if let Task::Travel(trip) = *task
                && trip.depart == now
                && let Some(p) = trip.patch
            {
                let rank = if trip.scout {
                    p.index()
                } else {
                    Patch::ALL.len()
                };
                debug_assert!(departures[rank].is_none());
                departures[rank] = Some((i, Passage::new(trip, p, sites)));
            }
        }
        for (i, mut passage) in departures.into_iter().flatten() {
            let mut cost = [0; 2];
            for &previous in self.passage.iter().flatten() {
                cost[usize::from(previous.outer)] += passage.crowding(previous);
            }
            passage.outer = cost[1] < cost[0];
            self.passage[i] = Some(passage);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_same_guava_trip_uses_the_outer_bark_only_with_a_close_predecessor() {
        let mut clear = Workers::new();
        for _ in 0..4 {
            clear.add(2027, 0);
        }
        let mut busy = clear.clone();
        let sites = [None; Patch::ALL.len()];
        let guava = |ant, depart| {
            Task::Travel(Trip {
                ant,
                patch: Some(Patch::Guava),
                scout: false,
                depart,
                arrive: depart + 46,
            })
        };
        busy.task[2] = guava(3, 25);
        busy.reserve_returns(25, &sites);
        for workers in [&mut clear, &mut busy] {
            workers.task[3] = guava(4, 26);
            workers.reserve_returns(26, &sites);
        }
        assert_eq!(clear.task(4), busy.task(4));
        assert!(!clear.outer_return(4));
        assert!(busy.outer_return(4));
        assert!(!busy.outer_return(3));
    }
}
