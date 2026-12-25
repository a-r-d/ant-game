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
    assert_eq!(world.census(west).known_stock, [None; 3]);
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
