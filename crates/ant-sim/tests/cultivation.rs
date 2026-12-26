//! Replay both galleries from observed hauler deposits. Derive each
//! pickup's identity, storage release and food credit independently.
use ant_sim::*;
use std::collections::VecDeque;

fn start() -> World {
    World::new(Settings::default())
        .with_scout_detours()
        .with_cultivation()
}

#[derive(Default)]
struct Gallery {
    stored: VecDeque<(u32, u64)>,
    jobs: Vec<Cultivation>,
    deposits: u64,
    credits: [u64; 2],
    peak: usize,
    both: bool,
    reused: bool,
}

impl Gallery {
    fn check(&mut self, w: &World, side: Side, prev: Census) {
        let t = w.seconds();
        let c = w.census(side);
        self.jobs
            .retain(|job| t - job.since < [8, 12][job.bed as usize]);
        for job in &self.jobs {
            let age = t - job.since;
            if age == 1 {
                assert_eq!(self.stored.pop_front(), Some((job.slot, job.cutting)));
            }
            if age == [5, 7][job.bed as usize] {
                self.credits[job.bed as usize] += 1;
            }
        }

        // A pickup can only draw on a deposit from a previous tick.
        let mut actual = w.cultivation(side).collect::<Vec<_>>();
        actual.sort_unstable_by_key(|job| job.since);
        let mut picked = false;
        for &job in actual.iter().filter(|job| job.since == t) {
            assert!(!picked);
            picked = true;
            assert_eq!(self.stored.front(), Some(&(job.slot, job.cutting)));
            let busy = self.jobs.iter().any(|v| v.bed == 0 && v.since + 1 == t);
            assert_eq!(job.bed, u32::from(busy));
            if job.bed == 1 {
                assert_eq!(prev.garden_work, GARDEN_WORK);
            }
            self.jobs.push(job);
        }
        assert_eq!(actual, self.jobs);
        assert_eq!(c.gardeners as usize, actual.len());
        self.peak = self.peak.max(actual.len());
        for &job in &actual {
            assert_eq!(w.task(side, job.ant), Some(Task::Cultivate(job)));
        }

        let mut incoming = w
            .transit(side)
            .filter(|tr| tr.phase == TransitPhase::Return && tr.since == t)
            .collect::<Vec<_>>();
        incoming.sort_unstable_by_key(|tr| (tr.trip.arrive, tr.trip.ant));
        self.both |= incoming.len() == 2;
        for tr in incoming {
            let Some(slot) = tr.slot else {
                panic!("missing deposit slot")
            };
            self.reused |= self.jobs.iter().any(|job| job.slot == slot);
            self.deposits += 1;
            self.stored.push_back((slot, self.deposits));
        }
        let mut slots = [0; STORE_LIMIT as usize];
        let mut mask = 0;
        for &(slot, id) in &self.stored {
            assert_eq!(slots[slot as usize], 0);
            slots[slot as usize] = id;
            mask |= 1 << slot;
        }
        assert_eq!(w.stored_ids(side), slots);
        assert_eq!(w.stored(side), mask);
        assert_eq!(c.queue as usize, self.stored.len());
        assert_eq!(c.totals.arrivals(), self.deposits);
        let credits = self.credits[0] + self.credits[1];
        assert_eq!(c.totals.processed, credits);
        assert_eq!(c.annex_processed, self.credits[1]);
        assert_eq!(
            u64::from(c.food) + c.totals.spent + c.totals.eaten,
            (24 + credits) * u64::from(FOOD)
        );
    }
}

#[test]
fn the_oldest_deposit_follows_one_worker_to_a_paid_for_bed() {
    let mut world = start();
    let mut galleries = Side::ALL.map(|_| Gallery::default());
    for _ in 0..7200 {
        let before = Side::ALL.map(|s| world.census(s));
        world.advance_second();
        assert!(world.balanced());
        for s in Side::ALL {
            galleries[s.index()].check(&world, s, before[s.index()]);
        }
    }
    for s in Side::ALL {
        let g = &galleries[s.index()];
        assert!(g.both && g.reused);
        assert_eq!(g.peak, 10);
        assert!(g.credits[1] > 0);
        let c = world.census(s);
        assert_eq!(c.nursery_capacity, NURSERY_BEDS);
        assert_eq!((c.totals.overflow, c.totals.unpaid_seconds), (0, 0));
    }
}

#[test]
fn a_backlog_cannot_unlock_a_disabled_annex() {
    let mut w = start();
    w.allow_annex(Side::West, false);
    let mut gallery = Gallery::default();
    for _ in 0..3600 {
        let prev = w.census(Side::West);
        w.advance_second();
        gallery.check(&w, Side::West, prev);
    }
    assert_eq!(gallery.peak, 4);
    assert_eq!(gallery.credits[1], 0);
    assert_eq!(w.census(Side::West).garden_work, 0);
    assert!(w.census(Side::East).annex_processed > 0);
}
