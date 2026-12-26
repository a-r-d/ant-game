#![allow(clippy::expect_used)]
use ant_sim::*;

fn run(world: &mut World, seconds: u64) {
    for _ in 0..seconds {
        world.advance_second();
        assert!(world.balanced(), "unbalanced at {}s", world.seconds());
    }
}

#[test]
fn indoor_crew_survives_the_rush_of_departures() {
    // Previously both nests starved with twenty leaves waiting at the door.
    let mut world = World::new(Settings::default());
    run(&mut world, 180);
    for s in Side::ALL {
        let c = world.census(s);
        assert!(c.totals.processed > 40 && c.totals.worker_births > 0);
        assert_eq!(c.totals.unpaid_seconds, 0);
        assert_eq!(c.totals.overflow, 0);
    }
}

#[test]
fn a_day_without_a_player() {
    let mut world = World::new(Settings::default());
    run(&mut world, 24 * 3600);
    assert!(
        world
            .patches()
            .iter()
            .all(|&p| world.plant(p).contested > 0)
    );
    for s in Side::ALL {
        let c = world.census(s);
        assert!(c.adults() > 30 && c.totals.age_deaths > 100);
        assert!(c.totals.flights > 10 && c.totals.changes > 10);
        assert_eq!(c.totals.hunger_deaths, 0);
        assert!(
            c.totals.delivered[..=world.patches().len()]
                .iter()
                .all(|&n| n > 100)
        );
        assert_eq!(c.totals.delivered[1 + Patch::Heliconia.index()], 0);
        assert_eq!(
            c.exploration[Patch::Heliconia.index()],
            Exploration::default()
        );
        assert!(world.task(s, 1).is_none(), "founding worker ID recycled");
    }
}

#[test]
fn tick_replay_matches_bulk_stepping_including_events() {
    let mut ticks = World::new(Settings::default());
    let mut batch = ticks.clone();
    for _ in 0..1500 {
        for _ in 1..HZ {
            assert!(ticks.step().is_empty());
        }
        assert_eq!(ticks.step(), batch.advance_second());
        assert_eq!(ticks, batch);
    }
    // Starting between boundaries, advance_second returns the events from
    // the single crossed boundary, while preserving the phase.
    ticks.step();
    batch.step();
    for _ in 0..HZ {
        ticks.step();
    }
    batch.advance_second();
    assert_eq!(ticks.tick(), batch.tick());
    for s in Side::ALL {
        assert_eq!(ticks.census(s), batch.census(s));
        assert!(ticks.trips(s).eq(batch.trips(s)));
    }
}

#[test]
fn swapping_banks_cannot_give_first_iteration_an_advantage() {
    for seed in [0, 42, 2027, u64::MAX] {
        let normal = Settings {
            seed,
            extra_soldier: Some(Side::West),
            ..Settings::default()
        };
        let mut a = World::new(normal);
        let mut b = World::new(Settings {
            mirror: true,
            extra_soldier: Some(Side::East),
            ..normal
        });
        for _ in 0..75 {
            run(&mut a, 60);
            run(&mut b, 60);
            for s in Side::ALL {
                assert_eq!(a.census(s), b.census(s.other()));
                assert!(a.trips(s).eq(b.trips(s.other())));
            }
            for p in Patch::ALL {
                let [west, east] = a.plant(p).claims;
                assert_eq!(b.plant(p).claims, [east, west]);
                assert_eq!(a.plant(p).leaves(), b.plant(p).leaves());
            }
        }
    }
}

#[test]
fn handoff_and_closure_do_not_teleport_workers_or_duplicate_leaves() {
    let mut auto = World::new(Settings::default());
    run(&mut auto, 15 * 60);
    let mut manual = auto.clone();
    let s = Side::West;
    let trip = auto
        .trips(s)
        .find(|t| {
            t.carrying(auto.tick())
                && t.patch == Some(Patch::Cecropia)
                && t.arrive > auto.seconds() + 3
        })
        .expect("loaded return on the shared trail");
    let before = manual.plant(Patch::Cecropia).claims;
    manual.order(Order::Prefer(s, Some(Patch::Vine)));
    manual.order(Order::Block(Patch::Cecropia, true));
    run(&mut manual, 1);
    run(&mut auto, 1);
    assert_eq!(manual.census(s).target, Some(Patch::Vine));
    assert_ne!(auto.census(s).target, manual.census(s).target);
    manual.order(Order::Prefer(s, None));
    while manual.seconds() < trip.arrive {
        assert_eq!(manual.task(s, trip.ant), Some(Task::Travel(trip)));
        assert!(trip.carrying(manual.tick()));
        assert_eq!(manual.plant(Patch::Cecropia).claims, before);
        run(&mut manual, 1);
    }
    assert_ne!(manual.task(s, trip.ant), Some(Task::Travel(trip)));
    assert_eq!(manual.census(s).preference, None);
    assert_eq!(manual.census(s).totals.lost, 0);
    assert!(manual.census(s).totals.arrivals() > auto.census(s).totals.arrivals());
}

#[test]
fn shortage_can_kill_without_locking_the_colony_out_of_recovery() {
    let mut w = World::new(Settings::default());
    run(&mut w, 40 * 60);
    for p in Patch::ALL {
        w.order(Order::Block(p, true));
    }
    run(&mut w, 15 * 60);
    let low = Side::ALL.map(|s| w.census(s));
    for c in low {
        assert!(c.totals.hunger_deaths > 0 && c.adults() < 70);
    }
    for p in Patch::ALL {
        w.order(Order::Block(p, false));
    }
    run(&mut w, 30 * 60);
    for s in Side::ALL {
        let c = w.census(s);
        assert!(c.adults() > low[s.index()].adults());
        assert!(c.totals.flights > low[s.index()].totals.flights);
        assert!(c.food > 0);
    }
}

#[test]
fn repeated_orders_preserve_workforce_and_claims() {
    let mut w = World::new(Settings {
        reserve_seconds: 0,
        regrowth_percent: 30,
        ..Settings::default()
    });
    for n in 0..160 {
        let p = w.patches()[n % w.patches().len()];
        w.order(Order::Block(p, n % 4 < 2));
        w.order(Order::Prefer(Side::ALL[n % 2], (n % 7 != 0).then_some(p)));
        run(&mut w, 39);
        for s in Side::ALL {
            let c = w.census(s);
            assert_eq!(
                c.workers,
                c.hauling
                    + c.scouts
                    + c.gardeners
                    + c.nurses
                    + c.diggers
                    + c.store_diggers
                    + c.garden_diggers
                    + c.resting
            );
            let mut ids = std::collections::BTreeSet::new();
            for trip in w.trips(s) {
                assert!(ids.insert(trip.ant));
                assert_eq!(w.task(s, trip.ant), Some(Task::Travel(trip)));
                assert!(trip.depart <= w.seconds() && trip.arrive > w.seconds());
            }
        }
    }
}

#[test]
fn a_brief_preference_can_leave_both_colonies_at_one_evergreen_tree() {
    // The rich map has a Cecropia that replenishes as fast as it can be cut.
    // Without the opt-in rule, neither nest has a reason to leave.
    let settings = Settings {
        seed: 15,
        regrowth_percent: 200,
        ..Settings::default()
    };
    let mut sticky = World::new(settings);
    let mut yielding = World::new(Settings {
        yield_after: 12,
        ..settings
    });
    for w in [&mut sticky, &mut yielding] {
        run(w, 1800);
        w.order(Order::Prefer(Side::West, Some(Patch::Cecropia)));
        run(w, 60);
        assert_eq!(w.census(Side::West).target, Some(Patch::Cecropia));
        w.order(Order::Prefer(Side::West, None));
        run(w, 240);
    }
    assert!(
        Side::ALL
            .iter()
            .all(|&s| sticky.census(s).target == Some(Patch::Cecropia))
    );
    assert!(sticky.plant(Patch::Cecropia).contested > 150);
    assert!(yielding.plant(Patch::Cecropia).contested < 30);
    assert_ne!(
        yielding.census(Side::West).target,
        yielding.census(Side::East).target
    );
}

#[test]
fn scouts_break_the_evergreen_lock_after_handback_in_either_orientation() {
    for mirror in [false, true] {
        let mut w = World::new(Settings {
            seed: 15,
            regrowth_percent: 200,
            mirror,
            ..Settings::default()
        })
        .with_scout_detours();
        let visitor = if mirror { Side::East } else { Side::West };
        let resident = visitor.other();
        let tree = Some(Patch::Cecropia);
        run(&mut w, 1800);
        assert_eq!(w.census(resident).target, tree);
        w.order(Order::Prefer(visitor, tree));
        run(&mut w, 60);
        assert_eq!(w.census(visitor).target, tree);
        assert_eq!(w.census(resident).target, tree);
        let mut held = w.clone();
        w.order(Order::Prefer(visitor, None));

        // Wait for the next report with the order released. Compare the
        // batched clock with a replay at the browser's 20 Hz.
        let mut replay = w.clone();
        run(&mut w, 70);
        assert_eq!(w.census(visitor).target, tree);
        assert_eq!(w.census(resident).target, tree);
        assert!(
            w.advance_second()
                .contains(&Event::Trail(visitor, tree, Some(Patch::Guava)))
        );
        for _ in 0..71 * HZ {
            replay.step();
        }
        assert_eq!(replay, w);

        let contested = w.plant(Patch::Cecropia).contested;
        run(&mut w, 600);
        assert_eq!(w.plant(Patch::Cecropia).contested, contested);
        assert_eq!(w.census(resident).target, tree);

        // On the other branch the visitor keeps pressing. The incumbent's
        // earlier deliveries buy it time but do not give it a permanent lock.
        run(&mut held, 150);
        assert_eq!(held.census(resident).target, tree);
        run(&mut held, 120);
        assert_eq!(held.census(visitor).target, tree);
        assert_ne!(held.census(resident).target, tree);
    }
}
