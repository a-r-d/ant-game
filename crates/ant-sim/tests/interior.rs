//! Follow reservations by worker and departure, independently of the
//! colony's delivery counters. A phase transition never creates a leaf.
use Side::{East, West};
use TransitPhase::{Descend, Return, Store, Wait};
use ant_sim::*;
use std::collections::{BTreeMap, VecDeque};

fn interior() -> World {
    World::new(Settings::default())
        .with_scout_detours()
        .with_interior()
}

#[test]
fn a_surface_arrival_still_has_to_descend_and_unload() {
    let mut w = interior();
    let mut trip = None;
    for t in 1..=81 {
        w.advance_second();
        if t == 25 {
            trip = w.trips(West).find(|tr| tr.ant == 2);
            assert!(trip.is_some());
        }
        let c = w.census(West);
        let carrier = |ant| w.transit(West).find(|tr| tr.trip.ant == ant);
        if t < 71 {
            assert_eq!(carrier(2), None);
            assert_eq!(c.totals.arrivals(), 0);
            continue;
        }
        // First hauler reaches the branch point at 74 and retains the
        // occupied slot as her return path after putting the leaf down.
        let phase = match t {
            71..=73 => Some((Descend, 71, None)),
            74..=75 => Some((Store, 74, Some(0))),
            76..=80 => Some((Return, 76, Some(0))),
            _ => None,
        };
        assert_eq!(carrier(2).map(|tr| (tr.phase, tr.since, tr.slot)), phase);
        if let Some(tr) = carrier(2) {
            assert_eq!(Some(tr.trip), trip);
            assert!(w.trips(West).all(|tr| tr.ant != 2));
            assert_eq!(w.task(West, 2), Some(Task::Transit(tr)));
        }
        if t == 75 {
            assert_eq!(carrier(3).map(|tr| tr.phase), Some(Wait));
            assert_eq!(c.totals.arrivals(), 0);
            assert_eq!(w.stored(West), 0);
        } else if t == 76 {
            assert_eq!(
                carrier(3).map(|tr| (tr.phase, tr.slot)),
                Some((Store, Some(1)))
            );
            assert_eq!(c.totals.arrivals(), 1);
            assert_eq!(w.stored(West), 1);
            assert_eq!(c.totals.processed, 0);
        } else if t == 77 {
            assert_eq!((c.gardeners, c.garden_progress), (6, 6));
            assert_eq!(c.totals.processed, 0);
            assert_eq!(w.stored(West), 1);
        } else if t == 78 {
            assert_eq!((c.gardeners, c.garden_progress), (2, 0));
            assert_eq!(c.totals.processed, 1);
            assert_eq!(w.stored(West), 2);
        }
    }
}

#[derive(Default)]
struct Ledger {
    claims: BTreeMap<(AntId, Seconds), Trip>,
    slots: VecDeque<u32>,
    deposits: [u64; 1 + Patch::ALL.len()],
    processed: u64,
    root: u64,
    shelf: u64,
    waits: u64,
}

impl Ledger {
    fn observe(&mut self, w: &World, s: Side) {
        let t = w.seconds();
        let c = w.census(s);
        let mut occupied = 0_u64;
        let mut jobs = 0;
        let mut carrying = 0;
        let mut drops = Vec::new();
        for tr in w.trips(s).filter(|tr| !tr.scout && tr.depart == t) {
            assert!(self.claims.insert((tr.ant, tr.depart), tr).is_none());
        }
        for tr in w.transit(s) {
            let trip = tr.trip;
            let key = (trip.ant, trip.depart);
            jobs += 1;
            assert_eq!(w.task(s, trip.ant), Some(Task::Transit(tr)));
            if tr.loaded() {
                assert_eq!(self.claims.get(&key), Some(&trip));
                carrying += 1;
            }
            match tr.phase {
                Descend => assert!(tr.since == trip.arrive && t < trip.arrive + DESCENT),
                Wait => {
                    self.waits += 1;
                    assert_eq!(tr.since, trip.arrive + DESCENT);
                    assert_eq!(tr.slot, None);
                }
                Store => {
                    let Some(slot) = tr.slot else {
                        panic!("missing destination")
                    };
                    assert!(tr.since >= trip.arrive + DESCENT && t < tr.since + UNLOAD);
                    assert!(slot < c.store_capacity);
                    assert_eq!((occupied | w.stored(s)) & (1 << slot), 0);
                    occupied |= 1 << slot;
                }
                Return => {
                    assert!(tr.since >= trip.arrive + DESCENT + UNLOAD && t < tr.since + RETURN);
                    if tr.since == t {
                        assert_eq!(self.claims.remove(&key), Some(trip));
                        let (Some(p), Some(slot)) = (trip.patch, tr.slot) else {
                            panic!("missing provenance")
                        };
                        self.deposits[p.index() + 1] += 1;
                        self.root += u64::from(trip.via_root());
                        self.shelf += u64::from(slot >= STORE_INITIAL);
                        drops.push((trip.arrive, trip.ant, slot));
                    }
                }
            }
        }
        let used = (c.totals.processed - self.processed) as usize;
        self.processed = c.totals.processed;
        assert!(used <= self.slots.len());
        self.slots.drain(..used);
        drops.sort_unstable();
        self.slots
            .extend(drops.into_iter().map(|(_, _, slot)| slot));
        assert_eq!(
            w.stored(s),
            self.slots.iter().fold(0, |mask, slot| mask | 1 << slot)
        );
        assert_eq!(w.stored(s).count_ones(), c.queue);
        assert_eq!(self.deposits, c.totals.delivered);
        assert_eq!(self.root, c.root.delivered);
        assert_eq!((jobs, carrying), (c.transiting, c.carrying_inside));
        assert_eq!(self.claims.len() as u32, c.hauling + carrying);
        assert_eq!(
            c.workers,
            c.resting
                + c.gardeners
                + c.nurses
                + c.diggers
                + c.store_diggers
                + c.garden_diggers
                + c.scouts
                + c.hauling
                + c.transiting
        );
    }
}

#[test]
fn opening_the_shelf_relieves_real_congestion_without_duplication() {
    let mut open = interior();
    let mut paused = open.clone();
    for s in Side::ALL {
        paused.allow_digging(s, false);
    }
    let mut histories: [[Ledger; 2]; 2] = Default::default();
    for _ in 0..3600 {
        for (ledgers, w) in histories.iter_mut().zip([&mut open, &mut paused]) {
            w.advance_second();
            assert!(w.balanced());
            for s in Side::ALL {
                ledgers[s.index()].observe(w, s);
            }
        }
    }
    for s in [West, East] {
        let i = s.index();
        assert!(histories[0][i].shelf > 0);
        assert_eq!(histories[1][i].shelf, 0);
        assert!(histories[0][i].waits < histories[1][i].waits);
        assert!(open.census(s).totals.arrivals() > paused.census(s).totals.arrivals());
        assert_eq!(open.census(s).store_capacity, STORE_LIMIT);
        assert_eq!(paused.census(s).store_capacity, STORE_INITIAL);
        assert_eq!(
            open.census(s).totals.overflow + paused.census(s).totals.overflow,
            0
        );
    }
}
