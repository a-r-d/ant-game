//! Every visible finite cut corresponds to a single reserved trip.
use Patch::{Cecropia, Guava, Heliconia, Vine};
use Side::{East, West};
use ant_sim::*;

fn range() -> World {
    World::new(Settings::default())
        .with_range()
        .with_scout_detours()
}

#[test]
fn scouts_expand_from_real_pressure_and_only_real_reports_unlock_orders() {
    let mut w = range();
    for _ in 0..300 {
        w.advance_second();
        let t = w.seconds();
        for (s, near) in [(West, Guava), (East, Vine)] {
            let c = w.census(s);
            assert_eq!((w.home(s).capacity, c.totals.delivered[0]), (0, 0));
            assert!(w.trips(s).all(|tr| tr.patch.is_some()));
            for p in Patch::ALL {
                let route = c.exploration[p.index()];
                assert_eq!(w.can_prefer(s, p), route.reported > 0);
                if route.reported == 0 {
                    let mut command = w.clone();
                    command.order(Order::Prefer(s, Some(p)));
                    assert_eq!(w, command);
                }
                if route.departed == t && p != near {
                    assert!(c.exploration[near.index()].delivered > 0);
                    let claimed = w.plant(near).claims[s.index()];
                    assert!(claimed >= 20);
                    if p == Heliconia {
                        assert!(claimed >= 36 && c.exploration[Cecropia.index()].reported > 0);
                    }
                }
                if route.recruited > 0 {
                    assert!(route.reported > 0 && route.recruited >= route.reported);
                }
            }
        }
    }
    for (s, near) in [(West, Guava), (East, Vine)] {
        let d = w.census(s).totals.delivered;
        assert_eq!(d[near.index() + 1], u64::from(FINITE_CUTS));
        assert!(d[Cecropia.index() + 1] > 0 && d[Heliconia.index() + 1] > 0);
    }
}

#[test]
fn simultaneous_banks_share_one_finite_blade_in_pickup_order() {
    let mut w = range();
    // Both approach Vine, but West takes 80 seconds and East only 46.
    w.order(Order::Block(Guava, true));
    let mut schedule = Vec::new();
    for now in 1..=600 {
        w.advance_second();
        let mut outbound = 0;
        for s in Side::ALL {
            for tr in w.trips(s).filter(|tr| !tr.scout && tr.patch == Some(Vine)) {
                if tr.depart == now {
                    schedule.push((tr.depart, tr.arrive));
                }
                outbound += u32::from(!tr.carrying(w.tick()));
            }
        }
        schedule.sort_by_key(|&(d, a)| (d + a, d));
        assert_eq!(w.cut_schedule(Vine), schedule);
        let picked = schedule.iter().filter(|&&(d, a)| d + a <= now * 2).count();
        let plant = w.plant(Vine);
        assert_eq!(plant.leaves() + outbound + picked as u32, FINITE_CUTS);
        assert_eq!(plant.replenished, 0);
        assert!(w.balanced());
    }
    assert!(w.plant(Vine).claims.iter().all(|&n| n > 0));
    assert_eq!(schedule.len(), FINITE_CUTS as usize);
    assert!(schedule.windows(2).any(|pair| pair[0].0 > pair[1].0));
    for p in [Guava, Cecropia, Heliconia] {
        assert!(w.cut_schedule(p).is_empty());
    }
    // A blocked first stand cannot stall scouting forever.
    assert!(w.census(West).totals.delivered[Cecropia.index() + 1] > 0);
}

#[test]
fn the_opening_respects_mirroring_and_leaves_reference_scenarios_alone() {
    let mut mirrored = World::new(Settings {
        mirror: true,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_range();
    let mut normal = range();
    let mut reference = World::new(Settings::default()).with_frontier();
    for _ in 0..300 {
        normal.advance_second();
        mirrored.advance_second();
        reference.advance_second();
        assert_eq!(normal.census(West), mirrored.census(East));
        assert_eq!(normal.census(East), mirrored.census(West));
    }
    assert_eq!(normal.clone().with_range(), normal);
    assert!(normal.in_range() && !reference.in_range());
    assert!(reference.home(West).replenished > 0);
    assert!(
        Patch::ALL
            .iter()
            .all(|&p| reference.cut_schedule(p).is_empty())
    );
}

#[test]
fn both_colonies_can_live_on_the_two_distant_stands() {
    let mut w = range();
    for _ in 0..7200 {
        w.advance_second();
        assert!(w.balanced());
    }
    for p in [Guava, Vine] {
        assert_eq!(w.plant(p).leaves(), 0);
        assert_eq!(w.plant(p).replenished, 0);
    }
    for p in [Cecropia, Heliconia] {
        let plant = w.plant(p);
        assert!(plant.replenished > 0);
        assert!(plant.growth_per_100_minutes < CUTS_PER_MINUTE * 100);
    }
    for s in Side::ALL {
        let c = w.census(s);
        assert_eq!(c.totals.overflow + c.totals.hunger_deaths, 0);
        assert!(c.totals.flights > 0 && c.workers > 60);
        assert!(c.totals.delivered[2] > 100 && c.totals.delivered[4] > 100);
    }
}
