//! Both passages reach one stand. Count claims independently from the
//! observed trips, including the overlap when a colony changes routes.
use Side::{East, West};
use ant_sim::*;

const STAND: Patch = Patch::Heliconia;

fn frontier() -> World {
    World::new(Settings::default())
        .with_frontier()
        .with_scout_detours()
}

fn advance(w: &mut World, t: Seconds) {
    while w.seconds() < t {
        w.advance_second();
        assert!(w.balanced());
    }
}

fn traffic(w: &World, side: Side) -> impl Iterator<Item = Trip> + '_ {
    w.trips(side).filter(|tr| tr.patch == Some(STAND))
}

#[test]
fn root_scout_must_report_even_if_the_plant_is_already_known() {
    let mut w = frontier();
    advance(&mut w, 133);
    let loads = |w: &World| traffic(w, East).filter(|tr| !tr.scout).collect::<Vec<_>>();
    let initial = loads(&w);
    assert_eq!(initial.len(), 2);
    assert!(initial.iter().all(|tr| !tr.via_root()));
    let unchanged = w.clone();
    w.close_soil(East, true);
    w.close_soil(East, false);
    assert_eq!(w, unchanged);
    w.close_soil(East, true);
    w.order(Order::Prefer(East, Some(STAND)));
    for t in 134..190 {
        advance(&mut w, t);
        let c = w.census(East);
        assert!(c.root.closed && !w.census(West).root.closed);
        assert_eq!(c.root.departed, 134);
        assert_eq!(c.root.sighted, if t < 162 { 0 } else { 162 });
        assert_eq!((c.root.reported, c.root.recruited), (0, 0));
        assert_ne!(c.target, Some(STAND));
        assert_eq!(loads(&w), initial);
    }
    advance(&mut w, 190);
    let c = w.census(East);
    assert_eq!((c.root.reported, c.root.recruited), (190, 190));
    assert_eq!(c.reported_at[STAND.index()], 190);
    assert_eq!(c.target, Some(STAND));
    advance(&mut w, 237);
    let delivered = w.census(East);
    assert_eq!(delivered.totals.delivered[4], 2);
    assert_eq!(delivered.root.delivered, 0);
    assert!(traffic(&w, East).all(Trip::via_root));
    advance(&mut w, 299);
    w.close_soil(East, false);
    advance(&mut w, 302);
    assert_eq!(w.census(East).root.delivered, 1);
    assert!(traffic(&w, East).any(|tr| !tr.scout && !tr.via_root()));
}

#[test]
fn reopening_an_unexplored_soil_path_requires_its_own_scout() {
    let mut w = frontier();
    w.close_soil(West, true);
    advance(&mut w, 77);
    assert!(traffic(&w, West).next().is_none());
    advance(&mut w, 104);
    assert!(traffic(&w, West).any(|tr| tr.via_root() && tr.scout));
    w.close_soil(West, false);
    advance(&mut w, 133);
    assert_eq!(w.census(West).known_stock[STAND.index()], None);
    assert_eq!(traffic(&w, West).count(), 1);
    advance(&mut w, 134);
    assert!(traffic(&w, West).any(|tr| tr.scout && !tr.via_root() && tr.arrive == 186));
    w.order(Order::Prefer(West, Some(STAND)));
    advance(&mut w, 185);
    assert!(traffic(&w, West).any(|tr| !tr.scout));
    assert!(traffic(&w, West).filter(|tr| !tr.scout).all(Trip::via_root));
    advance(&mut w, 186);
    assert_eq!(w.census(West).reported_at[STAND.index()], 186);
    advance(&mut w, 300);
    assert!(traffic(&w, West).any(|tr| !tr.scout && !tr.via_root()));
}

#[test]
fn a_scout_blocked_before_sampling_cannot_open_the_root() {
    let mut w = frontier();
    advance(&mut w, 133);
    w.close_soil(East, true);
    advance(&mut w, 160);
    w.order(Order::Block(STAND, true));
    advance(&mut w, 190);
    let c = w.census(East);
    assert_eq!(c.exploration[STAND.index()].reported, 132);
    assert_eq!(
        (c.root.departed, c.root.sighted, c.root.reported),
        (134, 0, 0)
    );
    w.order(Order::Block(STAND, false));
    w.order(Order::Prefer(East, Some(STAND)));
    advance(&mut w, 500);
    let r = w.census(East).root;
    assert!(r.sighted > 190 && r.reported == r.sighted + 28);
    assert!(r.recruited >= r.reported && r.delivered > 0);
}

#[test]
fn two_routes_share_the_same_cuts_and_every_load_arrives_once() {
    let mut w = frontier();
    let mut prior = [0; 4];
    let mut last = 0;
    let mut mixed = [false; 2];
    let mut root_arrivals = [0; 2];
    let mut claims = [0; 2];
    for t in 1..=4200 {
        if t > 3600 && t % 31 == 0 {
            for side in Side::ALL {
                w.close_soil(side, t % 2 == side.index() as u64);
            }
        }
        for side in Side::ALL {
            root_arrivals[side.index()] += traffic(&w, side)
                .filter(|tr| tr.via_root() && !tr.scout && tr.arrive == t)
                .count() as u64;
        }
        advance(&mut w, t);
        for side in Side::ALL {
            let c = w.census(side);
            let r = c.root;
            let i = side.index();
            let mut in_flight = [0; 2];
            for tr in traffic(&w, side) {
                if tr.depart == t && r.closed {
                    assert!(tr.via_root());
                }
                if tr.scout {
                    continue;
                }
                if tr.via_root() {
                    assert!(r.reported > 0 && tr.depart >= r.reported);
                }
                in_flight[usize::from(tr.via_root())] += 1;
                if tr.depart == t {
                    claims[i] += 1;
                }
                if (tr.depart + tr.arrive) / 2 == t {
                    let slot = cut_section(tr.depart);
                    assert!(t >= prior[slot] + 5 && t != last);
                    assert_eq!(c.cut_at[STAND.index()][slot], t);
                    prior[slot] = t;
                    last = t;
                }
            }
            assert_eq!(c.root.delivered, root_arrivals[i]);
            assert_eq!(w.plant(STAND).claims[i], claims[i]);
            assert_eq!(
                claims[i],
                c.totals.delivered[4] + in_flight.iter().sum::<u64>()
            );
            if t <= 3600 {
                mixed[i] |= in_flight[0] >= 18 && in_flight[1] >= 18;
                if t < 3072 {
                    assert_eq!(r, Root::default());
                }
                if t == r.departed {
                    // East earned a detour with 700 deliveries. West
                    // searched early after repeated soil slot denials.
                    assert_eq!(c.totals.delivered[4] >= 700, side == East);
                }
            }
        }
    }
    assert_eq!(mixed, [true, true]);
    assert!(root_arrivals.iter().all(|&n| n > 0));
}

#[test]
fn classic_experiments_have_no_root_route() {
    let mut w = World::new(Settings::default());
    let before = w.clone();
    w.close_soil(West, true);
    assert_eq!(before, w);
    advance(&mut w, 600);
    assert_eq!(w.census(West).root, Root::default());
}
