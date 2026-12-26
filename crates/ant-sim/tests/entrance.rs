//! Reconstruct admission from approaching surface trips. No indoor queue
//! lengths or worker-reported phase changes are used to predict who goes next.
use ant_sim::*;
use std::collections::VecDeque;

#[test]
fn returning_waves_take_every_available_approach_in_arrival_order() {
    let mut world = World::new(Settings::default())
        .with_scout_detours()
        .with_wilds();
    let side = Side::East;
    let key = |trip: &Trip| (trip.arrive, trip.ant);
    let mut line = VecDeque::<Trip>::new();
    let mut unloading = [None::<(Seconds, Trip)>; 2];
    let mut entered = 0;
    let mut deposited = 0;
    let mut tied = false;
    let mut dual = false;
    let mut waited = [false; 2];

    for t in 1..=3600 {
        let mut arrivals = world
            .trips(side)
            .filter(|trip| !trip.scout && trip.arrive == t)
            .collect::<Vec<_>>();
        arrivals.sort_unstable_by_key(key);
        tied |= arrivals.len() > 1;
        entered += arrivals.len() as u64;
        line.extend(arrivals);

        // Excavation is paid after dispatch, so new space first admits
        // carriers on the tick after the work finishes.
        let capacity = world.census(side).store_capacity;
        world.advance_second();
        let c = world.census(side);
        for job in &mut unloading {
            if let Some((due, trip)) = *job
                && due == t
            {
                let Some(Task::Transit(carrier)) = world.task(side, trip.ant) else {
                    panic!("missing carrier at deposit");
                };
                assert_eq!(carrier.trip, trip);
                assert_eq!(carrier.phase, TransitPhase::Return);
                deposited += 1;
                *job = None;
            }
        }
        assert_eq!(c.totals.arrivals(), deposited);
        assert_eq!(entered - deposited, u64::from(c.carrying_inside));

        // Gardeners may have freed a slot this second. An empty spot in
        // storage is usable only if the approach to its gallery is clear.
        let free = ((1u64 << capacity) - 1) & !world.stored(side);
        let floor = (1u64 << STORE_INITIAL) - 1;
        let open = [free & floor, free & !floor];
        let available = unloading
            .iter()
            .zip(open)
            .filter(|(job, slots)| job.is_none() && *slots != 0)
            .count();
        let ready = line
            .iter()
            .take_while(|tr| tr.arrive + DESCENT <= t)
            .count();
        let mut starts = world
            .transit(side)
            .filter(|tr| tr.phase == TransitPhase::Store && tr.since == t)
            .collect::<Vec<_>>();
        starts.sort_unstable_by_key(|tr| key(&tr.trip));
        assert_eq!(starts.len(), ready.min(available), "idle approach at {t}");
        dual |= starts.len() == 2;
        let waiting = ready - starts.len();
        assert_eq!(
            world
                .transit(side)
                .filter(|tr| tr.phase == TransitPhase::Wait)
                .count(),
            waiting
        );
        if waiting > 0 && c.queue < capacity {
            waited[usize::from(capacity == STORE_LIMIT)] = true;
        }
        for tr in starts {
            assert_eq!(line.pop_front(), Some(tr.trip), "out of order at {t}");
            let Some(slot) = tr.slot else {
                panic!("no reserved slot")
            };
            let branch = usize::from(slot >= STORE_INITIAL);
            assert_ne!(open[branch] & (1u64 << slot), 0);
            assert!(unloading[branch].is_none());
            unloading[branch] = Some((t + UNLOAD, tr.trip));
        }
    }
    // Exercise the single approach, simultaneous arrivals and the
    // sustained burst in which even two approaches have to queue.
    assert!(tied && dual && waited == [true, true]);
}
