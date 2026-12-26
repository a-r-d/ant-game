//! The hauler retains her surface trip until she has put the cutting
//! down and cleared the tunnel. Stored leaves are consumed oldest first.
use crate::{STORE_INITIAL, STORE_LIMIT, Seconds, Task, Trip, workers::Workers};
use std::collections::VecDeque;

pub const DESCENT: Seconds = 3;
pub const UNLOAD: Seconds = 2;
pub const RETURN: Seconds = 5;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum TransitPhase {
    Descend = 0,
    Wait = 1,
    Store = 2,
    Return = 3,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Transit {
    /// The unmodified surface trip. Its arrival is the start of descent.
    pub trip: Trip,
    pub phase: TransitPhase,
    pub since: Seconds,
    /// Reserved in Store, retained as the start point of the empty Return.
    pub slot: Option<u32>,
}

impl Transit {
    pub(crate) fn enter(trip: Trip) -> Self {
        Self {
            trip,
            phase: TransitPhase::Descend,
            since: trip.arrive,
            slot: None,
        }
    }
    pub fn loaded(self) -> bool {
        self.phase != TransitPhase::Return
    }
    pub(crate) fn finished(self, t: Seconds) -> bool {
        !self.loaded() && t >= self.since + RETURN
    }
    // Earliest possible food availability for planning brood expenses.
    pub(crate) fn earliest(self, t: Seconds) -> Option<Seconds> {
        match self.phase {
            TransitPhase::Descend => Some(self.since + DESCENT + UNLOAD + 1),
            TransitPhase::Wait => Some(t + UNLOAD + 1),
            TransitPhase::Store => Some(self.since + UNLOAD + 1),
            TransitPhase::Return => None,
        }
    }
    fn key(self) -> (Seconds, u64) {
        (self.trip.arrive, self.trip.ant)
    }
}

const FLOOR: u64 = (1 << STORE_INITIAL) - 1;
const BAY: u64 = ((1 << STORE_LIMIT) - 1) ^ FLOOR;

#[derive(Clone, Default, Debug, PartialEq, Eq)]
pub(crate) struct Interior {
    slots: VecDeque<u32>,
    next_bay: bool,
}
impl Interior {
    pub fn slots(&self) -> impl Iterator<Item = u32> + '_ {
        self.slots.iter().copied()
    }
    pub fn stored(&self) -> u64 {
        self.slots.iter().fold(0, |mask, slot| mask | (1 << slot))
    }
    pub fn consume(&mut self, leaves: u32) {
        self.slots.drain(..leaves as usize);
    }
    /// One approach per gallery. A reservation spends the berth, never the
    /// cutting. Only the completed deposit moves a leaf into storage.
    pub fn advance(
        &mut self,
        t: Seconds,
        capacity: u32,
        workers: &mut Workers,
    ) -> [Option<Trip>; 2] {
        let mut done = [None; 2];
        let mut reserved = 0;
        for job in &mut workers.task {
            let Task::Transit(tr) = job else { continue };
            match tr.phase {
                TransitPhase::Descend if t >= tr.since + DESCENT => {
                    tr.phase = TransitPhase::Wait;
                    tr.since = t;
                }
                TransitPhase::Store => {
                    let Some(slot) = tr.slot else {
                        unreachable!("the unloading worker needs a slot")
                    };
                    if t >= tr.since + UNLOAD {
                        tr.phase = TransitPhase::Return;
                        tr.since = t;
                        done[usize::from(done[0].is_some())] = Some((*tr, slot));
                    } else {
                        reserved |= 1u64 << slot;
                    }
                }
                _ => {}
            }
        }
        if let [Some((a, _)), Some((b, _))] = done
            && b.key() < a.key()
        {
            done.swap(0, 1);
        }
        for (_, slot) in done.into_iter().flatten() {
            self.slots.push_back(slot);
        }

        // An empty returner has relinquished her berth. Use it immediately
        // if a carrier is waiting, even if the older gallery is full.
        let stored = self.stored();
        for _ in 0..2 {
            let floor = reserved & FLOOR == 0 && stored & FLOOR != FLOOR;
            let bay = capacity == STORE_LIMIT && reserved & BAY == 0 && stored & BAY != BAY;
            if !floor && !bay {
                break;
            }
            let Some(tr) = workers
                .task
                .iter_mut()
                .filter_map(|job| match job {
                    Task::Transit(tr) if tr.phase == TransitPhase::Wait => Some(tr),
                    _ => None,
                })
                .min_by_key(|tr| tr.key())
            else {
                break;
            };
            let choose_bay = bay && (!floor || self.next_bay);
            let branch = if choose_bay { BAY } else { FLOOR };
            let slot = (branch & !stored).trailing_zeros();
            tr.phase = TransitPhase::Store;
            tr.since = t;
            tr.slot = Some(slot);
            reserved |= 1u64 << slot;
            self.next_bay = !choose_bay;
        }
        done.map(|entry| entry.map(|(tr, _)| tr.trip))
    }

    pub fn valid(&self, workers: &Workers, queue: u32, cap: u32) -> bool {
        let stored = self.stored();
        if self.slots.len() as u32 != queue || stored.count_ones() != queue || stored >> cap != 0 {
            return false;
        }
        let mut busy = 0;
        for tr in workers.transit() {
            if tr.trip.scout || tr.since < tr.trip.arrive {
                return false;
            }
            match (tr.phase, tr.slot) {
                (TransitPhase::Descend | TransitPhase::Wait, None) => {}
                (TransitPhase::Return, Some(slot)) if slot < cap => {}
                (TransitPhase::Store, Some(slot)) if slot < cap => {
                    let lane = if slot < STORE_INITIAL { FLOOR } else { BAY };
                    if busy & lane != 0 || stored & (1 << slot) != 0 {
                        return false;
                    }
                    busy |= lane;
                }
                _ => return false,
            }
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Patch;

    #[test]
    fn full_store_reuses_only_freed_slots_and_cannot_unload_twice() {
        let mut bay = Interior::default();
        // Leave one free slot on each branch and fill everything else.
        bay.slots.extend(1..STORE_INITIAL);
        bay.slots.extend(STORE_INITIAL + 1..STORE_LIMIT);
        let mut workers = Workers::new();
        for ant in 1..=4 {
            workers.add(2027, 0);
            let trip = Trip {
                ant,
                patch: Some(Patch::Guava),
                scout: false,
                depart: 1,
                arrive: 47,
            };
            workers.task[(ant - 1) as usize] = Task::Transit(Transit::enter(trip));
        }
        workers.task.reverse(); // dense order is not arrival order
        let turn = 47 + DESCENT;
        assert_eq!(bay.advance(turn, STORE_LIMIT, &mut workers), [None, None]);
        assert_eq!(
            workers
                .transit()
                .filter(|tr| tr.phase == TransitPhase::Wait)
                .count(),
            2
        );
        let drop = turn + UNLOAD;
        let due = bay.advance(drop, STORE_LIMIT, &mut workers);
        assert_eq!(due.map(|item| item.map(|tr| tr.ant)), [Some(1), Some(2)]);
        assert_eq!(bay.stored().count_ones(), STORE_LIMIT);
        assert!(bay.valid(&workers, STORE_LIMIT, STORE_LIMIT));
        assert_eq!(
            bay.advance(drop + 1, STORE_LIMIT, &mut workers),
            [None, None]
        );
        assert_eq!(
            workers
                .transit()
                .filter(|tr| tr.phase == TransitPhase::Wait)
                .count(),
            2
        );
        bay.consume(1);
        assert_eq!(
            bay.advance(drop + 2, STORE_LIMIT, &mut workers),
            [None, None]
        );
        let third = workers.transit().find(|tr| tr.trip.ant == 3);
        assert_eq!(third.and_then(|tr| tr.slot), Some(1));
        assert_eq!(bay.stored().count_ones(), STORE_LIMIT - 1);
        assert_eq!(bay.stored() & 2, 0);
        let due = bay.advance(drop + 2 + UNLOAD, STORE_LIMIT, &mut workers);
        assert_eq!(due.map(|item| item.map(|tr| tr.ant)), [Some(3), None]);
        assert!(bay.valid(&workers, STORE_LIMIT, STORE_LIMIT));
        assert_eq!(bay.stored().count_ones(), STORE_LIMIT);
    }
}
