use ant_sim::*;
use std::collections::BTreeMap;

#[test]
fn the_split_separates_close_loaded_returns_without_reassigning_any_ant() {
    let mut world = World::new(Settings::default())
        .with_waste_bay()
        .with_scout_detours();
    let mut reservations = [BTreeMap::new(), BTreeMap::new()];
    let (mut packed, mut together) = (0, 0);
    for now in 1..=3600 {
        world.advance_second();
        for side in Side::ALL {
            let ledger = &mut reservations[side.index()];
            let mut crossing = Vec::new();
            for (trip, outer) in world.routed_trips(side) {
                if now == trip.depart {
                    assert_eq!(ledger.insert(trip.ant, (trip, outer)), None);
                    assert_eq!(world.outer_return(side, trip.ant), outer);
                }
                // Covers row swaps, simultaneous dispatches and workers
                // changing plants between trips.
                assert_eq!(ledger.get(&trip.ant), Some(&(trip, outer)));
                if now + 1 == trip.arrive {
                    ledger.remove(&trip.ant);
                }
                if trip.scout || !trip.carrying(now * HZ) {
                    continue;
                }

                // Independent spacing check at whole seconds. Count loaded
                // pairs closer than one body length in the central span.
                let length = match trip.patch {
                    None => continue,
                    Some(Patch::Guava) => 30.8,
                    Some(Patch::Cecropia) => 40.,
                    Some(Patch::Vine) => 52.,
                    Some(Patch::Heliconia) if trip.via_root() => 72.,
                    Some(Patch::Heliconia) => 68.,
                    Some(p) => {
                        f64::from(world.site(p).unwrap_or_else(|| unreachable!()).length) / 100.
                    }
                };
                let z = 2. * length * (trip.arrive - now) as f64
                    / (trip.arrive - trip.depart) as f64
                    - 15.4;
                if z.abs() <= 6. {
                    for &(other, groove) in &crossing {
                        if f64::abs(other - z) < 1. {
                            packed += 1;
                            together += u32::from(outer == groove);
                        }
                    }
                    crossing.push((z, outer));
                }
            }
        }
    }
    assert!(packed > 500);
    assert!(together * 10 < packed, "{together} of {packed}");
    assert_eq!(
        Patch::GENERATED.map(|p| world.site(p).map(|site| site.length)),
        [Some(8360), Some(10208), Some(12011)]
    );
}

#[test]
fn reservations_expire_at_the_arch_even_with_a_loaded_worker_still_in_transit() {
    let mut world = World::new(Settings::default())
        .with_scout_detours()
        .with_waste_bay();
    for now in 1..=72 {
        world.advance_second();
        assert!(!world.outer_return(Side::West, 3));
        assert_eq!(world.outer_return(Side::West, 4), (26..72).contains(&now));
        assert!(!world.outer_return(Side::East, 4));
    }
    assert!(matches!(world.task(Side::West, 4), Some(Task::Transit(_))));
}
