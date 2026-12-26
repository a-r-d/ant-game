//! Only the returning worker can extend her own colony's search.
use ant_sim::*;

fn game(seed: u64) -> World {
    World::new(Settings {
        seed,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_search()
}

fn advance(w: &mut World, t: Seconds) {
    while w.seconds() < t {
        w.advance_second();
        assert!(w.balanced());
    }
}

#[test]
fn a_short_trip_returns_without_unlocking_the_stand() {
    let mut w = game(2027);
    let west = Side::West;
    let p = Patch::Piper;
    advance(&mut w, 288);
    let booked: Vec<_> = w.trips(west).collect();
    assert!(!booked.is_empty());
    advance(&mut w, 289);
    let site = w.site(p);
    assert!(site.is_some());
    assert_eq!(w.trip_seconds(west, p), 120);
    let survey = Trip {
        ant: 24,
        patch: Some(p),
        scout: true,
        depart: 289,
        arrive: 343,
    };
    for t in 289..423 {
        advance(&mut w, t);
        for prior in booked.iter().filter(|tr| tr.arrive > t) {
            assert!(w.trips(west).any(|tr| tr == *prior));
        }
        assert_eq!(w.site(p), site);
        assert_eq!(w.search_miss(west), if t < 343 { 0 } else { 343 });
        assert_eq!(w.search_miss(Side::East), 0);
        assert_eq!(w.can_prefer(Side::East, p), t >= 371);
        assert_eq!(w.trips(west).any(|tr| tr == survey), t < 343);
        let c = w.census(west);
        assert_eq!(c.exploration[4].sighted, if t < 393 { 0 } else { 393 });
        assert_eq!(c.exploration[4].reported, 0);
        assert_eq!(c.known_stock[4], None);
        assert_eq!(w.plant(p).claims[0], 0);
        assert!(!w.can_prefer(west, p));
        w.order(Order::Prefer(west, Some(p)));
        assert_ne!(c.target, Some(p));
        assert!(w.trips(west).all(|tr| tr.patch != Some(p) || tr.scout));
    }
    assert!(w.advance_second().contains(&Event::Discovered(west, p)));
    assert!(w.can_prefer(west, p));
    assert_eq!(w.census(west).exploration[4].reported, 423);
    advance(&mut w, 720);
    assert!(w.plant(p).claims[0] > 0);
}

#[test]
fn remembered_failure_reaches_farther_even_when_reports_recover() {
    let mut w = game(4);
    let east = Side::East;
    advance(&mut w, 887);
    assert_eq!(w.search_miss(east), 366);
    let stock = w.census(east).known_stock;
    assert_eq!((stock[1], stock[3]), (Some(35), Some(79)));
    assert!(w.trips(east).any(|tr| tr.scout
        && tr.patch == Some(Patch::Piper)
        && tr.depart == 887
        && tr.arrive == 947));
    advance(&mut w, 947);
    assert!(w.can_prefer(east, Patch::Piper));
}

#[test]
fn scarce_reports_skip_the_short_survey_and_preserve_the_control() {
    let mut search = game(5);
    let mut control = World::new(Settings {
        seed: 5,
        ..Settings::default()
    })
    .with_scout_detours()
    .with_waste_bay();
    for _ in 0..1000 {
        assert_eq!(search.advance_second(), control.advance_second());
        for side in Side::ALL {
            assert_eq!(search.search_miss(side), 0);
            assert_eq!(search.census(side), control.census(side));
            assert!(search.trips(side).eq(control.trips(side)));
        }
    }
    assert!(search.can_prefer(Side::West, Patch::Piper));
}
