//! Same free-play decision and deposit as the packaged worker in web/check-save.mjs.
use ant_sim::Side::{East, West};
use ant_sim::{Patch, Settings, Task, TransitPhase, World};

#[test]
fn prioritizing_storage_fills_the_upper_shelf_earlier_without_adding_a_cutting() {
    let mut nursery = World::new(Settings {
        seed: 2027,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_waste_bay();
    for _ in 0..174 {
        nursery.advance_second();
    }
    let initial = nursery.census(West);
    assert_eq!(
        (initial.excavated, initial.store_work, initial.garden_work),
        (6, 18, 5)
    );
    assert!(initial.garden_needed);
    assert_eq!(initial.diggers, 1);

    let mut store = nursery.clone();
    store.favor_store(West, true);
    store.favor_garden(West, false);
    // Priority is immediate. The last second's labor is already spent.
    assert_eq!(store.census(West).diggers, 1);
    assert_eq!(store.census(West).store_diggers, 0);
    let mut garden = store.clone();
    garden.favor_garden(West, true);
    garden.advance_second();
    assert_eq!(garden.census(West).garden_diggers, 2);
    assert!(garden.census(West).store_first);

    for t in 175..=290 {
        nursery.advance_second();
        store.advance_second();
        assert_eq!(nursery.census(East), store.census(East));
        for (world, opens, first_use, slot) in [(&nursery, 280, 290, 1), (&store, 265, 269, 20)] {
            let c = world.census(West);
            let ids = world.stored_ids(West);
            assert_eq!(c.store_capacity, if t < opens { 20 } else { 36 });
            if t == 175 {
                let crew = (c.diggers, c.store_diggers, c.garden_diggers);
                assert_eq!(crew, if c.store_first { (0, 2, 0) } else { (2, 0, 0) });
            }
            if t < first_use {
                assert!(ids[20..].iter().all(|&id| id == 0));
            } else if t == first_use {
                assert_eq!(ids[20], if c.store_first { 58 } else { 62 });
            }
            if (267..=269).contains(&t) {
                let Some(Task::Transit(tr)) = world.task(West, 22) else {
                    panic!("missing carrier at {t}");
                };
                assert_eq!(tr.trip.patch, Some(Patch::Cecropia));
                assert_eq!(
                    (tr.trip.depart, tr.trip.arrive, tr.slot),
                    (202, 264, Some(slot))
                );
                if t < 269 {
                    assert_eq!((tr.phase, tr.since), (TransitPhase::Store, 267));
                    assert_eq!(ids[slot as usize], 0);
                } else {
                    assert_eq!((tr.phase, tr.since), (TransitPhase::Return, 269));
                    assert_eq!(ids[slot as usize], 58);
                    assert_eq!(c.excavated, if c.store_first { 6 } else { 36 });
                    assert_eq!((c.adults(), c.food, c.queue), (40, 3921, 1));
                    assert_eq!((c.totals.arrivals(), c.totals.processed), (58, 56));
                }
            }
            if t == 270 || t == 271 {
                let Some(Task::Cultivate(job)) = world.task(West, 1) else {
                    panic!("missing gardener at {t}");
                };
                assert_eq!((job.cutting, job.slot, job.since), (58, slot, 270));
                assert_eq!(ids[slot as usize], if t == 270 { 58 } else { 0 });
            }
        }
    }
}
