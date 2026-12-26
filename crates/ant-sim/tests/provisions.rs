use ant_sim::Side::{East, West};
use ant_sim::{Event, HZ, Order, Patch, Settings, Task, TransitPhase, World};

fn free_play(seed: u64, regrowth_percent: u32) -> World {
    World::new(Settings {
        seed,
        regrowth_percent,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_waste_bay()
}

fn advance_to(w: &mut World, second: u64) {
    while w.seconds() < second {
        w.advance_second();
    }
}

#[test]
fn one_minute_of_cecropia_bridges_the_gap_before_the_root_carriers_return() {
    let mut start = free_play(15, 100);
    advance_to(&mut start, 3225);
    let c = start.census(East);
    assert_eq!((c.food, c.adults() + c.winged), (9149, 116));
    assert_eq!((c.hauling, c.carrying_inside, c.queue), (5, 0, 0));
    assert!(!start.trips(East).any(|tr| tr.carrying(3225 * HZ)));
    assert_eq!((c.totals.arrivals(), c.totals.processed), (1182, 1182));

    for (patch, carrier, depart, arrive, gardener, food) in [
        (Patch::Heliconia, 91, 3213, 3325, 88, 190),
        (Patch::Cecropia, 93, 3226, 3288, 1, 904),
    ] {
        let mut w = start.clone();
        let automatic = patch == Patch::Heliconia;
        if !automatic {
            w.order(Order::Prefer(East, Some(patch)));
            advance_to(&mut w, 3285);
            w.order(Order::Prefer(East, None));
        } else {
            advance_to(&mut w, 3304);
            assert_eq!(w.census(East).food, 41);
            assert!(w.advance_second().contains(&Event::Shortage(East, true)));
            assert_eq!(
                w.trips(East).filter(|tr| tr.carrying(3305 * HZ)).count(),
                13
            );
        }

        // Reaching the entrance, unloading and producing food are separate events.
        advance_to(&mut w, arrive);
        let Some(Task::Transit(tr)) = w.task(East, carrier) else {
            panic!("missing carrier {carrier} at {arrive}");
        };
        assert_eq!(tr.phase, TransitPhase::Descend);
        assert_eq!(tr.trip.arrive, arrive);
        assert_eq!((tr.trip.patch, tr.trip.depart), (Some(patch), depart));
        assert_eq!(tr.trip.via_root(), automatic);
        assert_eq!(w.census(East).totals.arrivals(), 1182);
        advance_to(&mut w, arrive + 5);
        assert_eq!(w.stored_ids(East)[0], 1183);
        w.advance_second();
        let Some(Task::Cultivate(job)) = w.task(East, gardener) else {
            panic!("missing gardener {gardener}");
        };
        assert_eq!((job.cutting, job.since), (1183, arrive + 6));
        advance_to(&mut w, arrive + 10);
        let before = w.census(East);
        assert_eq!(before.totals.processed, 1182);
        assert_eq!(before.food, if automatic { 0 } else { 718 });
        assert_eq!(
            w.advance_second().contains(&Event::Shortage(East, false)),
            automatic
        );
        let after = w.census(East);
        assert_eq!((after.totals.processed, after.food), (1183, food));
        if automatic {
            assert_eq!(after.totals.unpaid_seconds, 31);
            advance_to(&mut w, 3350);
            assert!(w.advance_second().contains(&Event::Shortage(East, false)));
        }

        advance_to(&mut w, 3600);
        let totals = w.census(East).totals;
        let losses = (totals.unpaid_seconds, totals.hunger_deaths);
        assert_eq!(losses, if automatic { (36, 3) } else { (0, 0) });
        assert_eq!(w.census(West).totals.unpaid_seconds, 0);
        assert!(w.balanced());
    }
}

#[test]
fn default_and_lush_controls_already_have_loaded_carriers() {
    for (seed, growth) in [(2027, 100), (15, 500)] {
        let mut w = free_play(seed, growth);
        advance_to(&mut w, 3225);
        assert!(w.trips(East).any(|tr| tr.carrying(3225 * HZ)));
        assert!(w.census(East).carrying_inside > 0);
        advance_to(&mut w, 3600);
        assert_eq!(w.census(East).totals.unpaid_seconds, 0);
    }
}

#[test]
fn an_empty_pantry_can_mean_every_mouth_was_fed() {
    let mut w = free_play(6, 100);
    advance_to(&mut w, 4430);
    let before = w.census(West);
    assert_eq!(before.food, before.adults() + before.winged);
    assert!(!w.advance_second().contains(&Event::Shortage(West, true)));
    let paid = w.census(West);
    assert_eq!(paid.food, 0);
    assert_eq!(paid.totals.eaten - before.totals.eaten, 109);
    assert_eq!(paid.totals.unpaid_seconds, before.totals.unpaid_seconds);
    advance_to(&mut w, 4433);
    assert!(w.advance_second().contains(&Event::Shortage(West, true)));
    let short = w.census(West);
    assert_eq!(short.food, 0);
    assert_eq!(short.totals.unpaid_seconds, paid.totals.unpaid_seconds + 1);
}
