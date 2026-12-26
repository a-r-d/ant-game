use ant_sim::*;

fn forest(growth: u32) -> World {
    World::new(Settings {
        regrowth_percent: growth,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_sanitation()
}

#[test]
fn the_first_scrap_costs_one_real_worker_for_the_whole_round_trip() {
    let mut world = forest(100);
    let mut old = World::new(Settings::default())
        .with_scout_detours()
        .with_cultivation();
    let side = Side::West;
    let run = WasteRun {
        ant: 25,
        scrap: 1,
        since: 154,
    };
    for t in 1..=205 {
        world.advance_second();
        old.advance_second();
        assert!(world.balanced());
        assert_eq!(old.sanitation(side), Sanitation::default());
        let c = world.census(side);
        if t < 154 {
            assert_eq!(c, old.census(side));
        }
        let active = (154..170).contains(&t);
        let w = world.sanitation(side);
        assert_eq!(w.generated, u64::from(t >= 153));
        assert_eq!(w.pending[0], u64::from((153..155).contains(&t)));
        assert_eq!(w.job, active.then_some(run));
        assert_eq!(c.sanitation_workers, u32::from(active));
        if active {
            assert_eq!(world.task(side, run.ant), Some(Task::Waste(run)));
            assert!(!c.nurse_ids.contains(&run.ant));
            assert!(!world.cultivation(side).any(|j| j.ant == run.ant));
            assert!(!world.trips(side).any(|tr| tr.ant == run.ant));
            assert!(!world.transit(side).any(|tr| tr.trip.ant == run.ant));
        }
        let on_pile = (162..205).contains(&t);
        assert_eq!(w.pile[0], u64::from(on_pile));
        assert_eq!(w.next_compost, if on_pile { 205 } else { 0 });
        assert_eq!(w.delivered, u64::from(t >= 162));
        assert_eq!(w.composted, u64::from(t == 205));
    }
}

#[test]
fn a_full_pile_stops_pickups_then_composting_releases_the_oldest_surviving_scrap() {
    let mut world = forest(500);
    let side = Side::West;
    let mut picked = Vec::new();
    for t in 1..=2840 {
        world.advance_second();
        let c = world.census(side);
        let w = world.sanitation(side);
        assert!(world.balanced());
        assert_eq!(w.generated, c.totals.processed / 24);
        assert_eq!(w.crumbled, u64::from(t >= 2698));
        if (2698..2703).contains(&t) {
            assert_eq!(w.pending, [61, 62, 63]);
            assert_eq!(w.pile, [53, 54, 55, 56, 57, 58, 59, 60, 0, 0, 0, 0]);
            assert_eq!(w.next_compost, 2703);
            assert_eq!(w.job, None);
        }
        if t >= 2703
            && let Some(job) = w.job
            && job.since == t
        {
            assert_eq!(w.delivered - w.composted, 7);
            assert_eq!(w.pending[0], job.scrap);
            picked.push((t, job.scrap));
        }
    }
    // Scrap 64 crumbled at the collection point. Later IDs must keep
    // their gaps, even as the first occupants of the pile decompose.
    assert_eq!(picked, [(2703, 61), (2746, 62), (2789, 63), (2832, 65)]);
    assert_eq!(
        world.sanitation(side).pile,
        [57, 58, 59, 60, 61, 62, 63, 65, 0, 0, 0, 0]
    );
}

#[test]
fn a_short_food_gap_recovers_without_losing_a_worker_or_stalling_collection() {
    let mut world = World::new(Settings {
        seed: 12345,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_sanitation();
    let side = Side::West;
    let mut shortages = Vec::new();
    let mut deposited = 0;
    for t in 1..=3000 {
        for event in world.advance_second() {
            if let Event::Shortage(Side::West, hungry) = event {
                shortages.push((t, *hungry));
            }
        }
        if t == 2602 {
            deposited = world.sanitation(side).delivered;
        }
        assert!(world.balanced());
    }
    let c = world.census(side);
    assert_eq!(shortages, [(2593, true), (2602, false)]);
    assert_eq!(c.totals.unpaid_seconds, 9);
    assert_eq!(c.totals.hunger_deaths, 0);
    assert!(c.food > 0 && world.sanitation(side).delivered > deposited);
}
