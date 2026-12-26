//! Ordinary free play, with the browser's policy and no camera or player.
use ant_sim::*;

fn advance(world: &mut World, until: Seconds) {
    while world.seconds() < until {
        world.advance_second();
        assert!(world.balanced());
    }
}

#[test]
fn finding_a_plant_and_recruiting_are_separate_from_delivery() {
    let mut world = World::new(Settings::default()).with_scout_detours();
    let west = Side::West;
    let first = |world: &World| world.census(west).exploration[0];
    assert_eq!(world.census(west).known_stock, [None; Patch::ALL.len()]);
    advance(&mut world, 2);
    assert!(world.trips(west).any(|trip| trip.scout && trip.ant == 2));
    advance(&mut world, 13);
    assert_eq!(first(&world).sighted, 0);
    advance(&mut world, 14);
    let sample = world.plant(Patch::Guava).leaves();
    assert_eq!(first(&world).sighted, 14);
    advance(&mut world, 24);
    assert_eq!(world.census(west).known_stock[0], None);
    assert_eq!(world.census(west).target, None);
    assert!(
        world
            .advance_second()
            .contains(&Event::Discovered(west, Patch::Guava))
    );
    assert_eq!(world.census(west).known_stock[0], Some(sample));
    assert_eq!(world.census(west).target, Some(Patch::Guava));
    advance(&mut world, 32);
    assert!(
        world
            .trips(west)
            .any(|trip| trip.ant == 21 && !trip.scout && trip.patch == Some(Patch::Guava))
    );
    assert_eq!(world.plant(Patch::Guava).leaves(), sample - 1);
    assert_eq!(first(&world).wear, 0);
    advance(&mut world, 55);
    assert_eq!(first(&world).wear, 8);
    advance(&mut world, 77);
    assert_eq!(world.census(west).totals.delivered[1], 0);
    advance(&mut world, 78);
    assert_eq!(world.census(west).totals.delivered[1], 1);
    assert_eq!(first(&world).delivered, 78);
    advance(&mut world, 420);
    let c = world.census(west);
    assert!(c.totals.processed >= 200 && c.totals.worker_births > 0);
    assert!(c.totals.delivered[1] > 1);
    assert_eq!(first(&world).delivered, 78);
}

#[test]
fn a_scout_cut_off_before_arrival_must_search_again() {
    let mut world = World::new(Settings::default()).with_scout_detours();
    let west = Side::West;
    let route = |world: &World| world.census(west).exploration[0];
    advance(&mut world, 10);
    assert_eq!(route(&world).departed, 2);
    world.order(Order::Block(Patch::Guava, true));
    advance(&mut world, 25);
    assert_eq!(world.census(west).known_stock[0], None);
    assert_eq!(route(&world).sighted, 0);
    assert_eq!(world.plant(Patch::Guava).claims, [0, 0]);
    world.order(Order::Prefer(west, Some(Patch::Guava)));
    world.order(Order::Block(Patch::Guava, false));
    advance(&mut world, 26);
    assert_eq!(world.census(west).target, None);
    advance(&mut world, 240);
    let path = route(&world);
    assert!(path.sighted > 26 && path.reported > path.sighted);
    assert!(path.recruited >= path.reported && path.delivered > path.recruited);
    assert!(path.wear > 0);
    world.order(Order::Block(Patch::Guava, true));
    advance(&mut world, 620);
    assert_eq!(route(&world).wear, 0);
    assert_eq!(route(&world).delivered, path.delivered);
}

#[test]
fn far_search_requires_nearby_reports_and_a_real_shared_delivery() {
    let classic = World::new(Settings::default()).with_scout_detours();
    let far = Patch::Heliconia;
    let mut world = classic.clone().with_frontier();
    assert_eq!(classic.patches(), Patch::NEARBY);
    assert_eq!(world.patches(), Patch::ALL);
    let mut baseline = classic;
    advance(&mut baseline, 77);
    advance(&mut world, 77);
    for side in Side::ALL {
        // Private deliveries are already streaming in, all near sites found.
        let c = world.census(side);
        assert!(c.totals.delivered[0] > 0);
        assert_eq!(c.known_stock.iter().flatten().count(), 3);
        assert_eq!(c, baseline.census(side));
        assert_eq!(c.exploration[far.index()], Exploration::default());
        assert!(world.trips(side).eq(baseline.trips(side)));
    }
    let mut delayed = World::new(Settings::default()).with_frontier();
    delayed.order(Order::Block(Patch::Cecropia, true));
    advance(&mut delayed, 240);
    for side in Side::ALL {
        let c = delayed.census(side);
        assert!(c.totals.arrivals() > c.totals.delivered[0]);
        assert_eq!(c.exploration[far.index()], Exploration::default());
    }
    delayed.order(Order::Block(Patch::Cecropia, false));
    advance(&mut delayed, 400);
    for side in Side::ALL {
        let history = delayed.census(side).exploration;
        let last = history[Patch::Cecropia.index()].reported;
        assert!(last > 240 && history[far.index()].departed >= last);
        assert!(history[far.index()].reported > last);
    }
}

#[test]
fn only_the_colony_with_a_returned_report_can_order_heliconia() {
    let mut world = World::new(Settings::default())
        .with_scout_detours()
        .with_frontier();
    let far = Patch::Heliconia;
    let i = far.index();
    let [west, east] = Side::ALL;
    advance(&mut world, 129);
    let route = world.census(west).exploration[i];
    assert_eq!(
        (route.departed, route.sighted, route.reported),
        (78, 104, 0)
    );
    assert_eq!(world.plant(far).claims, [0, 0]);
    world.order(Order::Prefer(west, Some(Patch::Guava)));
    world.order(Order::Prefer(west, Some(far)));
    assert_eq!(world.census(west).preference, Some(Patch::Guava));
    assert!(
        world
            .advance_second()
            .contains(&Event::Discovered(west, far))
    );
    assert_eq!(
        world.census(west).known_stock[i],
        Some(world.plant(far).leaves())
    );
    for s in Side::ALL {
        world.order(Order::Prefer(s, Some(far)));
    }
    assert_eq!(world.census(west).preference, Some(far));
    assert_eq!(world.census(east).preference, None);
    advance(&mut world, 140);
    assert_eq!(world.census(west).target, Some(far));
    assert!(world.census(west).exploration[i].recruited > 130);
    assert_eq!(world.census(east).preference, None);
}

#[test]
fn a_rich_stand_competes_with_shorter_trips_and_is_revisited() {
    for seed in [2027, 2] {
        let mut world = World::new(Settings {
            seed,
            ..Settings::default()
        })
        .with_scout_detours()
        .with_frontier();
        let far = Patch::Heliconia;
        let mut switches = [0; 2];
        for _ in 0..3600 {
            for event in world.advance_second() {
                if let Event::Trail(s, _, Some(Patch::Heliconia)) = event {
                    switches[s.index()] += 1;
                }
            }
            assert!(world.balanced());
        }
        assert!(world.plant(far).contested > 0);
        for s in Side::ALL {
            let c = world.census(s);
            let route = c.exploration[far.index()];
            assert!(route.reported > 0 && route.recruited >= route.reported);
            assert_eq!(route.delivered, route.recruited + 104);
            assert!(c.totals.delivered[1 + far.index()] > 100);
            assert!(switches[s.index()] >= 2);
            assert!(c.totals.flights > 0 && c.totals.unpaid_seconds == 0);
        }
    }
}
