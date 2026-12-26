//! No camera or orders are needed for either outward expedition. Count
//! claims, outstanding loads and actual deposits separately for each site.
use ant_sim::{Patch::*, *};

fn start(settings: Settings) -> World {
    World::new(settings).with_scout_detours().with_wilds()
}

fn advance(w: &mut World, second: Seconds) {
    while w.seconds() < second {
        w.advance_second();
        assert!(w.balanced());
    }
}

#[test]
fn scarcity_sends_two_expeditions_and_all_reserved_cuttings_reach_the_store() {
    let mut w = start(Settings::default());
    let mut ample = start(Settings {
        regrowth_percent: 500,
        ..Settings::default()
    });
    let mut deposits = [[0_u64; 2]; 2];
    let mut sites = [None; 2];
    for t in 1..=1500 {
        advance(&mut w, t);
        advance(&mut ample, t);
        for (j, p) in Patch::GENERATED.into_iter().enumerate() {
            assert!(ample.site(p).is_none());
            assert_eq!(ample.plant(p).capacity, 0);
            let stand = w.plant(p);
            let Some(site) = w.site(p) else {
                assert!(sites[j].is_none());
                assert_eq!(stand.capacity, 0);
                continue;
            };
            if let Some(previous) = sites[j].replace(site) {
                assert_eq!(site, previous);
            } else {
                assert!(Side::ALL.into_iter().any(|s| {
                    w.trips(s)
                        .any(|tr| tr.scout && tr.patch == Some(p) && tr.depart == t)
                }));
                assert_eq!(stand.leaves(), site.capacity);
            }
            assert_eq!(stand.replenished, 0);
            for s in Side::ALL {
                let i = s.index();
                let c = w.census(s);
                let path = c.exploration[p.index()];
                if path.departed == t {
                    assert!(c.exploration[Heliconia.index()].reported > 0);
                    let [Some(a), Some(b)] =
                        [Cecropia, Heliconia].map(|q| c.known_stock[q.index()])
                    else {
                        panic!("no report from a nearer source");
                    };
                    let travel = w.trip_seconds(s, Cecropia) + w.trip_seconds(s, Heliconia);
                    assert!((a + b) * 60 <= CUTS_PER_MINUTE * travel as u32);
                    if p == Inga {
                        assert!(deposits[0][i] > 0);
                        assert_eq!(w.plant(Piper).leaves(), 0);
                    }
                }
                assert_eq!(w.can_prefer(s, p), path.reported > 0);
                if path.reported == 0 {
                    assert_eq!(stand.claims[i], 0);
                } else {
                    assert_eq!(path.sighted, path.departed + site.travel / 4);
                    assert_eq!(path.reported, path.departed + site.travel / 2);
                }
                let mut carrying = 0;
                for tr in w.trips(s).filter(|tr| tr.patch == Some(p) && !tr.scout) {
                    assert!(path.reported > 0 && tr.depart >= path.reported);
                    assert_eq!(tr.arrive, tr.depart + site.travel);
                    carrying += 1;
                }
                for tr in w.transit(s).filter(|tr| tr.trip.patch == Some(p)) {
                    if tr.loaded() {
                        carrying += 1;
                    } else if tr.since == t {
                        assert!(t >= tr.trip.arrive + DESCENT + UNLOAD);
                        deposits[j][i] += 1;
                    }
                }
                assert_eq!(deposits[j][i], c.totals.delivered[1 + p.index()]);
                assert_eq!(stand.claims[i], carrying + deposits[j][i]);
            }
        }
    }
    for (p, counts) in Patch::GENERATED.into_iter().zip(deposits) {
        assert!(counts.iter().all(|&n| n > 0));
        assert_eq!(counts.iter().sum::<u64>(), u64::from(w.plant(p).capacity));
        assert_eq!(w.plant(p).leaves(), 0);
    }
    let [Some(first), Some(second)] = sites else {
        panic!("missing expedition")
    };
    assert!(
        first.z > 55
            && second.z > first.z
            && first.travel > ROOT_TRAVEL
            && second.travel > first.travel
    );
    assert_ne!(first.key, second.key);
}

#[test]
fn a_scout_turned_back_cannot_release_recruits_or_reveal_another_stand() {
    let mut w = start(Settings::default());
    advance(&mut w, 296);
    let piper = w.site(Piper);
    assert!(piper.is_some());
    w.order(Order::Block(Piper, true));
    advance(&mut w, 760);
    for s in Side::ALL {
        assert!(!w.can_prefer(s, Piper));
        assert_eq!(w.census(s).exploration[Piper.index()].sighted, 0);
    }
    assert_eq!(w.plant(Piper).claims, [0; 2]);
    assert!(w.site(Inga).is_none());
    w.order(Order::Block(Piper, false));
    advance(&mut w, 1800);
    assert_eq!(w.site(Piper), piper);
    assert!(w.plant(Piper).claims.iter().sum::<u64>() > 0);
}

#[test]
fn the_same_route_survives_a_reload_and_a_different_colony_finding_it_first() {
    let mut a = start(Settings::default());
    let mut b = start(Settings {
        mirror: true,
        ..Settings::default()
    });
    let mut reload = start(Settings::default());
    let mut other = start(Settings {
        seed: 2,
        ..Settings::default()
    });
    for t in 1..=1500 {
        advance(&mut a, t);
        advance(&mut b, t);
        for p in Patch::GENERATED {
            assert_eq!(a.site(p), b.site(p));
            let [west, east] = a.plant(p).claims;
            assert_eq!([east, west], b.plant(p).claims);
        }
    }
    for _ in 0..a.tick() {
        reload.step();
    }
    assert_eq!(a, reload);
    advance(&mut other, 1500);
    for p in Patch::GENERATED {
        assert!(other.site(p).is_some());
        assert_ne!(other.site(p), a.site(p));
    }
}
