//! Audit care from the previous tick's assignment and occupancy alone.
use ant_sim::*;

#[test]
fn both_rooms_receive_individual_visits_without_losing_workers_or_care() {
    let mut world = World::new(Settings::default())
        .with_visits()
        .with_scout_detours();
    let mut replay = world.clone();
    let mut masks = [0; 2];
    let mut max_nurses = 0;
    let mut queued = false;
    let mut reused = false;
    for t in 1..=7200 {
        let before = Side::ALL.map(|s| world.census(s));
        world.advance_second();
        for _ in 0..HZ {
            replay.step();
        }
        assert!(world.balanced());
        if t % 60 == 0 {
            assert_eq!(replay, world);
        }
        for side in Side::ALL {
            let prev = before[side.index()];
            let c = world.census(side);
            assert_eq!(c.totals.unpaid_seconds, 0);
            let dig = c.diggers + c.wing_diggers + c.store_diggers + c.garden_diggers;
            assert_eq!(
                c.workers,
                c.resting + c.gardeners + c.nurses + c.hauling + c.scouts + c.transiting + dig
            );
            let mut roster = c
                .visits
                .into_iter()
                .flatten()
                .map(|v| v.ant)
                .collect::<Vec<_>>();
            roster.sort_unstable();
            assert_eq!(roster.len() as u32, c.nurses);
            assert_eq!(roster, &c.nurse_ids[..roster.len()]);
            max_nurses = max_nurses.max(c.nurses);
            let mut credits = 0;
            for (slot, mut expected) in prev.beds.into_iter().enumerate() {
                let current = c.visits[slot];
                let travel = if slot < 10 { 2 } else { 5 };
                let mut held = false;
                if let Some(mut v) = prev.visits[slot] {
                    let arrived = t == v.since + travel;
                    held = !(v.phase == VisitPhase::Return && arrived);
                    if v.phase == VisitPhase::Tend || (v.phase == VisitPhase::Walk && arrived) {
                        credits |= 1 << slot;
                        let Some(egg) = &mut expected else {
                            panic!("care without brood")
                        };
                        egg.care += 1;
                        if egg.care == BROOD_CARE {
                            expected = None;
                            v.phase = VisitPhase::Return;
                            v.since = t;
                        } else if v.phase == VisitPhase::Walk {
                            v.phase = VisitPhase::Tend;
                            v.since = t;
                        }
                    }
                    if held {
                        assert_eq!(current, Some(v));
                    }
                }
                if expected.is_some() {
                    assert_eq!(c.beds[slot], expected);
                    queued |= current.is_none();
                } else if let Some(newborn) = c.beds[slot] {
                    assert_eq!((t % 6, newborn.care), (0, 0));
                }
                if let Some(v) = current {
                    assert_eq!(world.task(side, v.ant), Some(Task::Visit(v)));
                    assert!(v.slot < prev.nursery_capacity);
                    assert_eq!(v.slot as usize, slot);
                    if !held {
                        assert!(prev.beds[slot].is_some());
                        assert_eq!((v.phase, v.since), (VisitPhase::Walk, t));
                    }
                    reused |= v.phase == VisitPhase::Return && c.beds[slot].is_some();
                }
            }
            assert_eq!(credits, c.care_mask);
            masks[side.index()] |= credits;
        }
    }
    assert_eq!(masks, [(1 << NURSERY_BEDS) - 1; 2]);
    assert_eq!(max_nurses, NURSERY_BEDS);
    assert!(queued && reused);
}
