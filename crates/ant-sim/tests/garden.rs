//! A second fungus bed takes real labor from the other excavation projects.
use ant_sim::*;

fn frontier() -> World {
    World::new(Settings::default())
        .with_scout_detours()
        .with_frontier()
}

fn advance(w: &mut World, until: Seconds) -> Census {
    while w.seconds() < until {
        w.advance_second();
        assert!(w.balanced());
    }
    w.census(Side::West)
}

#[test]
fn both_beds_share_workers_and_each_finished_leaf_costs_eight_seconds() {
    let mut world = frontier();
    let mut demand = [0; 2];
    let mut opened = [0; 2];
    let mut served = [0; 2];
    for t in 1..=3900 {
        let before = Side::ALL.map(|s| world.census(s));
        advance(&mut world, t);
        for side in Side::ALL {
            let i = side.index();
            let prev = before[i];
            let c = world.census(side);
            let crew = c.diggers + c.store_diggers + c.garden_diggers;
            assert!(crew <= DIG_CREW);
            assert_eq!(
                c.workers,
                crew + c.nurses + c.gardeners + c.resting + c.scouts + c.hauling
            );
            assert_eq!(c.excavated - prev.excavated, c.diggers);
            assert_eq!(c.store_work - prev.store_work, c.store_diggers);
            assert_eq!(c.garden_work - prev.garden_work, c.garden_diggers);
            if c.garden_diggers > 0 {
                let actual = (1..=24 + c.totals.worker_births)
                    .filter(|&id| world.task(side, id) == Some(Task::ExcavateGarden))
                    .count();
                assert_eq!(actual, c.garden_diggers as usize);
                assert!(c.garden_needed && c.digging_allowed);
            }
            // Automatic demand is based on six consecutive seconds of
            // unprocessed cuttings, after the first bed has matured.
            if demand[i] < 6 {
                demand[i] = if c.queue >= 2 && c.totals.processed >= 2500 {
                    demand[i] + 1
                } else {
                    0
                };
            }
            assert_eq!(c.garden_needed, demand[i] == 6);
            if prev.garden_work < GARDEN_WORK && c.garden_work == GARDEN_WORK {
                opened[i] = t;
            }
            let done = c.totals.processed - prev.totals.processed;
            let labor = prev.garden_progress + c.gardeners;
            assert_eq!(done, u64::from(labor / 8));
            assert_eq!(c.garden_progress, labor % 8);
            assert!(done <= 1 + u64::from(prev.garden_work == GARDEN_WORK));
            assert_eq!(
                c.annex_processed - prev.annex_processed,
                u64::from(done == 2)
            );
            if done == 2 && served[i] == 0 {
                served[i] = t;
            }
        }
    }
    assert_eq!(opened, [3599, 3780]);
    assert_eq!(served, [3600, 3781]);
}

#[test]
fn withholding_the_last_worker_second_only_in_the_west_prevents_extra_processing() {
    let mut automatic = frontier();
    let west = Side::West;
    let last = advance(&mut automatic, 3598);
    assert_eq!(last.garden_work, GARDEN_WORK - 1);
    let mut paused = automatic.clone();
    paused.allow_digging(west, false);
    let rest = paused.census(west);
    assert_eq!(rest.garden_diggers, 0);
    assert_eq!(rest.resting, last.resting + last.garden_diggers);
    for t in 3599..=3600 {
        let full = advance(&mut automatic, t);
        let short = advance(&mut paused, t);
        assert_eq!(full.garden_work, GARDEN_WORK);
        assert_eq!(short.garden_work, GARDEN_WORK - 1);
        assert_eq!(short.annex_processed, 0);
        let extra = u64::from(t == 3600);
        assert_eq!(full.annex_processed, extra);
        assert_eq!(full.totals.processed, short.totals.processed + extra);
        assert_eq!(u64::from(short.queue - full.queue), extra);
        assert_eq!(automatic.census(Side::East), paused.census(Side::East));
    }
    let held = advance(&mut paused, 3800);
    assert_eq!(
        (held.garden_work, held.annex_processed),
        (GARDEN_WORK - 1, 0)
    );
    assert!(paused.census(Side::East).annex_processed > 0);
    paused.allow_digging(west, true);
    assert!(advance(&mut paused, 4300).annex_processed > 0);
}

#[test]
fn building_first_delays_both_other_projects_and_preserves_partial_leaf_work() {
    let mut automatic = frontier();
    let mut early = automatic.clone();
    for side in Side::ALL {
        early.favor_garden(side, true);
    }
    let split = advance(&mut early, 255);
    assert_eq!((split.diggers, split.garden_diggers), (1, 1));
    assert_eq!((split.garden_work, split.annex_processed), (GARDEN_WORK, 0));
    assert!(split.nursery_capacity < advance(&mut automatic, 255).nursery_capacity);
    let partial = advance(&mut early, 265);
    assert_eq!((partial.garden_progress, partial.annex_processed), (7, 0));
    let first = advance(&mut early, 266);
    assert_eq!(
        (
            first.gardeners,
            first.garden_progress,
            first.annex_processed
        ),
        (9, 0, 1)
    );
    assert_eq!(first.totals.processed, partial.totals.processed + 2);
    assert_eq!(advance(&mut automatic, 473).store_capacity, STORE_LIMIT);
    assert_eq!(advance(&mut early, 473).store_capacity, STORE_INITIAL);
    let later = advance(&mut early, 1200);
    assert_eq!(
        (later.nursery_capacity, later.store_capacity),
        (NURSERY_LIMIT, STORE_LIMIT)
    );
}

#[test]
fn garden_controls_are_local_and_classic_worlds_ignore_them() {
    let mut classic = World::new(Settings::default()).with_scout_detours();
    let baseline = classic.clone();
    let west = Side::West;
    classic.favor_garden(west, true);
    classic.allow_annex(west, true);
    assert_eq!(classic, baseline);
    let mut world = frontier();
    world.favor_store(west, true);
    world.favor_garden(west, true);
    let active = advance(&mut world, 200);
    assert!(active.store_first && active.garden_first && active.garden_diggers > 0);
    assert!(!world.census(Side::East).garden_first);
    world.allow_annex(west, false);
    world.favor_garden(west, false);
    let stopped = world.census(west);
    assert!(stopped.store_first && !stopped.garden_first && stopped.digging_allowed);
    assert_eq!(stopped.garden_diggers, 0);
    assert_eq!(stopped.resting, active.resting + active.garden_diggers);
    let later = advance(&mut world, 700);
    assert_eq!(later.garden_work, active.garden_work);
    assert!(later.store_work > active.store_work);
    world.allow_annex(west, true);
    let open = advance(&mut world, 1200);
    assert_eq!(open.garden_work, GARDEN_WORK);
    world.allow_annex(west, false);
    assert!(advance(&mut world, 4300).annex_processed > open.annex_processed);
}
