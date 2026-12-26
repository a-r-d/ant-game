use ant_sim::*;
use std::collections::VecDeque;

fn forest(growth: u32) -> World {
    World::new(Settings {
        regrowth_percent: growth,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_waste_bay()
}

#[test]
fn an_expansion_preserves_the_compost_clock_every_slot_and_the_shared_labor_budget() {
    let side = Side::West;
    let mut w = forest(500);
    let mut pile = VecDeque::<(u64, u32)>::new();
    let mut next_compost = 0;
    let mut places_used = 0u32;
    for t in 1..=3600 {
        let prev = w.census(side);
        let old = w.sanitation(side);
        w.advance_second();
        assert!(w.balanced());
        let c = w.census(side);
        let waste = w.sanitation(side);
        assert_eq!(
            c.waste_pressure,
            u32::from(t >= 2183) + u32::from(t >= 2218)
        );
        assert_eq!(c.waste_work, prev.waste_work + c.waste_diggers);
        assert_eq!(c.waste_capacity, if t < 2344 { 8 } else { 12 });
        if c.waste_diggers > 0 {
            assert_eq!(c.waste_pressure, 2);
        }
        for (i, id) in c.waste_digger_ids.into_iter().enumerate() {
            if i >= c.waste_diggers as usize {
                assert_eq!(id, 0);
            } else {
                assert_eq!(w.task(side, id), Some(Task::ExcavateWaste));
                assert!(i == 0 || c.waste_digger_ids[i - 1] < id);
            }
        }
        let diggers =
            c.diggers + c.wing_diggers + c.store_diggers + c.garden_diggers + c.waste_diggers;
        assert!(diggers <= DIG_CREW);
        assert_eq!(
            c.workers,
            c.resting
                + c.scouts
                + c.hauling
                + c.transiting
                + c.gardeners
                + c.sanitation_workers
                + c.nurses
                + diggers
        );

        // Derive positions independently from the previous reservation
        // and clock. Neither composting nor excavation can move a scrap.
        if t == next_compost {
            assert!(pile.pop_front().is_some());
            next_compost = if pile.is_empty() { 0 } else { t + 43 };
        }
        if let Some(job) = waste.job {
            if t == job.since {
                let first =
                    (1..=prev.waste_capacity).find(|slot| pile.iter().all(|p| p.1 != *slot));
                assert_eq!(Some(waste.job_slot), first);
                assert_eq!(job.scrap, old.pending[0]);
            } else {
                assert_eq!(old.job, Some(job));
                assert_eq!(old.job_slot, waste.job_slot);
            }
            if t == job.since + 8 {
                if pile.is_empty() {
                    next_compost = t + 43;
                }
                places_used |= 1 << (waste.job_slot - 1);
                pile.push_back((job.scrap, waste.job_slot));
            }
        } else {
            assert_eq!(waste.job_slot, 0);
        }
        assert_eq!(waste.next_compost, next_compost);
        for (i, pair) in waste.pile.into_iter().zip(waste.pile_slots).enumerate() {
            assert_eq!(pair, pile.get(i).copied().unwrap_or_default());
        }
        assert_eq!(waste.crumbled > 0, t >= 3348);
    }
    assert_eq!(places_used, (1 << WASTE_LIMIT) - 1);
    assert_eq!(w.census(Side::East).waste_work, 0);
}

#[test]
fn pausing_construction_keeps_paid_work_and_freezes_capacity_until_resumption() {
    let mut w = forest(500);
    let side = Side::West;
    while w.seconds() < 2279 {
        w.advance_second();
    }
    let paid = w.census(side).waste_work;
    assert_eq!(paid, 121);
    w.allow_digging(side, false);
    assert_eq!(w.census(side).waste_digger_ids, [0; 2]);
    for _ in 0..480 {
        w.advance_second();
        let c = w.census(side);
        assert_eq!(
            (c.waste_work, c.waste_diggers, c.waste_capacity),
            (paid, 0, 8)
        );
        assert!(w.sanitation(side).job_slot <= 8);
    }
    assert!(w.sanitation(side).crumbled > 0);
    w.allow_digging(side, true);
    let mut earned = paid;
    for _ in 0..360 {
        w.advance_second();
        let c = w.census(side);
        earned += c.waste_diggers;
        assert_eq!(c.waste_work, earned);
        assert_eq!(c.waste_capacity == 12, earned == WASTE_WORK);
    }
    assert_eq!(earned, WASTE_WORK);
    assert!(w.sanitation(side).pile_slots.iter().any(|&slot| slot > 8));
}

#[test]
fn ordinary_growth_leaves_the_bay_undug() {
    let mut w = forest(100);
    let mut old = World::new(Settings::default())
        .with_scout_detours()
        .with_canopy();
    for _ in 0..3600 {
        w.advance_second();
        old.advance_second();
        for side in Side::ALL {
            let c = w.census(side);
            assert_eq!((c.waste_work, c.waste_capacity), (0, 8));
            let control = old.census(side);
            assert_eq!((c.totals, c.food), (control.totals, control.food));
            // Return grooves change a path, never the ant, the trip
            // clock or the order in which leaves reach the store.
            assert!(old.routed_trips(side).eq(w.trips(side).map(|t| (t, false))));
            assert!(old.transit(side).eq(w.transit(side)));
            assert_eq!(old.stored_ids(side), w.stored_ids(side));
            assert_eq!(w.sanitation(side).pile, old.sanitation(side).pile);
        }
    }
}
