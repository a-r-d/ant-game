//! Nursery and store capacity are earned by completed labor, even through interruptions.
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
fn only_spare_workers_earn_beds_and_brood_occupies_them() {
    let mut w = frontier();
    let mut work = [0; 2];
    let mut store = [0; 2];
    let mut pressure = [0; 2];
    let mut filled = [false; NURSERY_LIMIT as usize + 1];
    for t in 1..=1066 {
        advance(&mut w, t);
        for s in Side::ALL {
            let c = w.census(s);
            assert_eq!(
                c.workers,
                c.hauling
                    + c.scouts
                    + c.nurses
                    + c.gardeners
                    + c.resting
                    + c.diggers
                    + c.store_diggers
                    + c.garden_diggers
            );
            let crew = c.diggers + c.store_diggers + c.garden_diggers;
            assert!(crew <= DIG_CREW);
            if crew > 0 {
                for (task, expected) in [
                    (Task::Excavate, c.diggers),
                    (Task::ExcavateStore, c.store_diggers),
                    (Task::ExcavateGarden, c.garden_diggers),
                ] {
                    let actual = (1..=24 + c.totals.worker_births)
                        .filter(|&id| w.task(s, id) == Some(task))
                        .count();
                    assert_eq!(expected as usize, actual);
                }
                let reserve = 60 * (c.adults() + c.winged);
                assert!(crew <= c.food.saturating_sub(reserve).div_ceil(FOOD));
            }
            let crowded = &mut pressure[s.index()];
            if *crowded < 6 {
                *crowded = if c.queue + c.hauling >= STORE_INITIAL {
                    *crowded + 1
                } else {
                    0
                };
            }
            if *crowded < 6 {
                assert_eq!(c.store_work, 0);
            }
            store[s.index()] += c.store_diggers;
            assert_eq!(c.store_work, store[s.index()]);
            assert_eq!(
                c.store_capacity,
                if c.store_work < STORE_WORK {
                    STORE_INITIAL
                } else {
                    STORE_LIMIT
                }
            );
            let spent = &mut work[s.index()];
            if c.brood + 1 < NURSERY_INITIAL + *spent / BED_WORK {
                assert_eq!(c.diggers, 0);
            }
            *spent += c.diggers;
            assert_eq!(c.excavated, *spent);
            assert_eq!(c.nursery_capacity, NURSERY_INITIAL + *spent / BED_WORK);
            assert!(c.brood <= c.nursery_capacity && c.nursery_capacity <= NURSERY_LIMIT);
            if c.brood == c.nursery_capacity {
                filled[c.brood as usize] = true;
            }
        }
    }
    assert!(
        filled[NURSERY_INITIAL as usize..]
            .iter()
            .all(|&occupied| occupied)
    );
    assert_eq!(work, [(NURSERY_LIMIT - NURSERY_INITIAL) * BED_WORK; 2]);
    assert_eq!(store, [STORE_WORK; 2]);
}

#[test]
fn real_demand_still_needs_available_workers_and_reserves() {
    let mut w = frontier();
    let idle = advance(&mut w, 5);
    assert!(idle.resting > 0 && idle.brood == 0 && idle.excavated == 0);
    let busy = advance(&mut w, 40);
    assert_eq!(busy.brood, busy.nursery_capacity);
    assert_eq!((busy.resting, busy.diggers, busy.excavated), (0, 0, 0));

    // A higher reserve makes the sixth egg use the entire food margin.
    // Fresh garden work lets one digger return, then both.
    let mut tight = World::new(Settings {
        reserve_seconds: 160,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_frontier();
    let waiting = advance(&mut tight, 58);
    assert!(waiting.resting >= 2 && waiting.brood == 5 && waiting.excavated == 0);
    assert_eq!(advance(&mut tight, 59).diggers, 2);
    let paused = advance(&mut tight, 60);
    assert_eq!(paused.food, 160 * paused.adults());
    assert!(paused.resting >= 2 && paused.diggers == 0 && paused.excavated == 2);
    let slow = advance(&mut tight, 63);
    assert!(slow.resting > 0 && slow.diggers == 1 && slow.excavated == 3);
    assert_eq!(advance(&mut tight, 65).diggers, 2);
}

#[test]
fn permission_is_per_nest_and_pausing_preserves_the_cut() {
    let mut w = frontier();
    let west = Side::West;
    let active = advance(&mut w, 60);
    assert_eq!(active.diggers, 2);
    w.allow_digging(west, false);
    let paused = w.census(west);
    assert!(!paused.digging_allowed && paused.diggers == 0);
    assert_eq!(paused.resting, active.resting + active.diggers);
    assert_eq!(advance(&mut w, 300).excavated, active.excavated);
    assert!(w.census(Side::East).nursery_capacity > NURSERY_INITIAL);
    w.allow_digging(west, true);
    let resumed = advance(&mut w, 301);
    assert!(resumed.digging_allowed && resumed.diggers > 0);
    assert_eq!(resumed.excavated, active.excavated + resumed.diggers);
    assert_eq!(advance(&mut w, 600).nursery_capacity, NURSERY_LIMIT);
}

#[test]
fn suspending_all_excavation_slows_the_first_flights() {
    let mut digging = frontier();
    let mut fixed = digging.clone();
    for s in Side::ALL {
        fixed.allow_digging(s, false);
    }
    let mut first = [[0; 2]; 2];
    for t in 1..=3600 {
        for (i, w) in [&mut digging, &mut fixed].into_iter().enumerate() {
            for event in w.advance_second() {
                if let Event::Flight(s, _) = event
                    && first[i][s.index()] == 0
                {
                    first[i][s.index()] = t;
                }
            }
            assert!(w.balanced());
        }
    }
    for s in Side::ALL {
        let i = s.index();
        let low = fixed.census(s);
        let high = digging.census(s);
        assert_eq!((low.nursery_capacity, low.excavated), (NURSERY_INITIAL, 0));
        assert_eq!((low.store_capacity, low.store_work), (STORE_INITIAL, 0));
        assert!(low.totals.age_deaths > 0 && high.totals.age_deaths > 0);
        assert!(first[0][i] > 0 && first[0][i] < first[1][i]);
        assert!(low.totals.worker_births < high.totals.worker_births);
    }
}

#[test]
fn original_scenarios_always_keep_the_full_nursery() {
    let mut baseline = World::new(Settings::default()).with_scout_detours();
    let mut classic = baseline.clone();
    classic.allow_digging(Side::East, true);
    classic.favor_store(Side::East, true);
    classic.allow_digging(Side::West, false);
    advance(&mut classic, 1066);
    advance(&mut baseline, 1066);
    assert_eq!(classic, baseline);
    for s in Side::ALL {
        let c = classic.census(s);
        assert_eq!(
            (c.nursery_capacity, c.excavated, c.diggers),
            (NURSERY_LIMIT, 0, 0)
        );
        assert!(!c.digging_allowed);
        assert_eq!(
            (c.store_capacity, c.store_work, c.store_first),
            (STORE_INITIAL, 0, false)
        );
    }
}

#[test]
fn prioritizing_storage_delays_new_beds_without_stealing_workers() {
    let mut normal = frontier();
    let mut store = normal.clone();
    store.favor_store(Side::West, true);
    let a = advance(&mut normal, 300);
    let b = advance(&mut store, 300);
    assert!(!a.store_first && b.store_first);
    assert_eq!(normal.census(Side::East), store.census(Side::East));
    assert!(b.store_work > a.store_work && b.nursery_capacity < a.nursery_capacity);
    assert_eq!(advance(&mut store, 322).store_capacity, STORE_LIMIT);
    assert_eq!(advance(&mut normal, 322).store_capacity, STORE_INITIAL);
    store.favor_store(Side::West, false);
    assert!(!store.census(Side::West).store_first);
    assert_eq!(advance(&mut store, 600).nursery_capacity, NURSERY_LIMIT);
}

#[test]
fn the_two_projects_can_share_a_crew_and_pause_together() {
    let mut w = frontier();
    let before = advance(&mut w, 316);
    assert_eq!((before.diggers, before.store_diggers), (1, 1));
    assert_eq!(before.excavated % BED_WORK, 0);
    w.allow_digging(Side::West, false);
    let paused = w.census(Side::West);
    assert_eq!((paused.diggers, paused.store_diggers), (0, 0));
    assert_eq!(paused.resting, before.resting + 2);
    let later = advance(&mut w, 500);
    assert_eq!(later.excavated, before.excavated);
    assert_eq!(later.store_work, before.store_work);
    w.allow_digging(Side::West, true);
    assert_eq!(advance(&mut w, 1200).store_work, STORE_WORK);
}

#[test]
fn opening_the_annex_changes_dispatch_and_absorbs_real_arrivals() {
    let mut full = frontier();
    let last = advance(&mut full, 472);
    assert_eq!(last.store_work, STORE_WORK - 1);
    assert_eq!(last.store_capacity, STORE_INITIAL);
    assert_eq!(last.nursery_capacity, NURSERY_LIMIT);
    let mut small = full.clone();
    small.allow_digging(Side::West, false);
    let mut reached = false;
    let mut extra_dispatch = false;
    for t in 473..=3600 {
        let expanded = advance(&mut full, t);
        let constrained = advance(&mut small, t);
        assert_eq!(expanded.store_capacity, STORE_LIMIT);
        assert_eq!(constrained.store_capacity, STORE_INITIAL);
        assert!(constrained.queue <= STORE_INITIAL);
        assert!(expanded.queue <= STORE_LIMIT);
        extra_dispatch |= expanded.hauling > constrained.hauling;
        reached |= expanded.queue > STORE_INITIAL;
    }
    assert!(extra_dispatch && reached);
}
