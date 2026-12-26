//! Audit the nursery from the outside, including a stop in mid-bore.
use ant_sim::*;

fn forest() -> World {
    World::new(Settings::default())
        .with_scout_detours()
        .with_wilds()
}

#[test]
fn a_thirteenth_place_requires_a_full_room_and_a_paid_crew() {
    let mut world = forest();
    let mut crowded = 0;
    let mut used = 0;
    let mut exceeded = false;
    let mut opened = 0;
    let mut emptied = false;
    for t in 1..=7200 {
        let prev = world.census(Side::West);
        world.advance_second();
        let c = world.census(Side::West);
        assert!(world.balanced());
        let dig = c.diggers + c.wing_diggers + c.store_diggers + c.garden_diggers;
        assert!(dig <= DIG_CREW);
        assert_eq!(
            c.workers,
            c.resting + c.gardeners + c.nurses + c.hauling + c.scouts + c.transiting + dig
        );
        assert_eq!(c.wing_work, prev.wing_work + c.wing_diggers);
        if crowded < 6 {
            crowded = if prev.nursery_capacity == NURSERY_LIMIT && c.brood == NURSERY_LIMIT {
                crowded + 1
            } else {
                0
            };
        }
        if c.wing_diggers > 0 {
            assert_eq!(crowded, 6);
            let crew = (1..=24 + c.totals.worker_births)
                .filter(|&id| world.task(Side::West, id) == Some(Task::ExcavateWing))
                .count();
            assert_eq!(crew, c.wing_diggers as usize);
        }
        if c.wing_work < WING_WORK {
            assert_eq!(c.wing_mask, 0);
            assert!(c.nursery_capacity <= NURSERY_LIMIT);
        } else {
            if opened == 0 {
                opened = t;
            }
            assert_eq!(c.nursery_capacity, NURSERY_LIMIT + WING_BEDS);
            assert!(c.wing_mask.count_ones() <= c.brood);
            assert!(c.brood - c.wing_mask.count_ones() <= NURSERY_LIMIT);
            used |= c.wing_mask;
            emptied |= prev.wing_mask & !c.wing_mask != 0;
            exceeded |= c.brood > NURSERY_LIMIT;
        }
    }
    assert_eq!(opened, 1931);
    assert_eq!(used, (1 << WING_BEDS) - 1);
    assert!(exceeded && emptied);
}

#[test]
fn a_suspended_cut_does_not_open_itself() {
    let mut w = forest();
    for _ in 0..1850 {
        w.advance_second();
    }
    let paid = w.census(Side::West).wing_work;
    assert!((1..WING_WORK).contains(&paid));
    w.allow_digging(Side::West, false);
    for _ in 0..600 {
        w.advance_second();
        let c = w.census(Side::West);
        assert_eq!(
            (c.wing_diggers, c.wing_work, c.wing_mask, c.nursery_capacity),
            (0, paid, 0, NURSERY_LIMIT)
        );
    }
    w.allow_digging(Side::West, true);
    let mut work = paid;
    for _ in 0..600 {
        w.advance_second();
        let c = w.census(Side::West);
        work += c.wing_diggers;
        assert_eq!(work, c.wing_work);
        assert!(w.balanced());
    }
    assert_eq!(work, WING_WORK);
}
