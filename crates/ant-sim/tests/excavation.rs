//! Nursery capacity is earned by completed labor, even through interruptions.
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
    let mut filled = [false; NURSERY_LIMIT as usize + 1];
    for t in 1..=1066 {
        advance(&mut w, t);
        for s in Side::ALL {
            let c = w.census(s);
            assert_eq!(
                c.workers,
                c.hauling + c.scouts + c.nurses + c.gardeners + c.resting + c.diggers
            );
            assert!(c.diggers <= DIG_CREW);
            if c.diggers > 0 {
                let actual = (1..=24 + c.totals.worker_births)
                    .filter(|&id| w.task(s, id) == Some(Task::Excavate))
                    .count();
                assert_eq!(c.diggers as usize, actual);
                assert!(c.food > 60 * (c.adults() + c.winged));
            }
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
fn holding_both_nurseries_at_six_slows_the_first_flights() {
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
    }
}
