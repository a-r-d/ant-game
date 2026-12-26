use ant_sim::{Patch::*, *};

fn start(settings: Settings) -> World {
    World::new(settings).with_canopy().with_scout_detours()
}

#[test]
fn both_colonies_must_scout_beyond_a_depleted_inga_before_harvesting_cacao() {
    let mut w = start(Settings::default());
    let mut old = World::new(Settings::default())
        .with_sanitation()
        .with_scout_detours();
    let mut mirror = start(Settings {
        mirror: true,
        ..Settings::default()
    });
    let mut ample = start(Settings {
        regrowth_percent: 500,
        ..Settings::default()
    });
    let mut deposits = [0u64; 2];
    let mut attached = 0;
    for t in 1..=2000 {
        for world in [&mut w, &mut old, &mut mirror, &mut ample] {
            world.advance_second();
            assert!(world.balanced());
        }
        assert!(old.site(Cacao).is_none() && !old.patches().contains(&Cacao));
        assert!(
            Patch::GENERATED
                .into_iter()
                .all(|p| ample.site(p).is_none())
        );
        assert_eq!(w.site(Cacao), mirror.site(Cacao));
        let plant = w.plant(Cacao);
        let [west, east] = plant.claims;
        assert_eq!(mirror.plant(Cacao).claims, [east, west]);
        if t < 1471 {
            assert_eq!(w.site(Cacao), None);
            for s in Side::ALL {
                assert_eq!(w.census(s), old.census(s));
            }
            continue;
        }
        let Some(site) = w.site(Cacao) else {
            panic!("no outbound search")
        };
        assert_eq!((site.x, site.z, site.travel), (8, 99, 172));
        assert_eq!(plant.replenished, 0);
        let mut uncut = plant.leaves();
        for s in Side::ALL {
            let i = s.index();
            let c = w.census(s);
            let trail = c.exploration[Cacao.index()];
            let start = [1471, 1481][i];
            assert_eq!(w.can_prefer(s, Cacao), t >= start + 86);
            if t == start {
                assert_eq!(trail.departed, t);
                assert!(c.exploration[Inga.index()].delivered > 0);
                assert_eq!(c.known_stock[Inga.index()], Some(0));
                let [Some(a), Some(b)] = [Cecropia, Heliconia].map(|p| c.known_stock[p.index()])
                else {
                    panic!("missing scout report")
                };
                let trips = w.trip_seconds(s, Cecropia) + w.trip_seconds(s, Heliconia);
                assert!((a + b) * 60 <= CUTS_PER_MINUTE * trips as u32);
                assert!(
                    w.trips(s)
                        .any(|tr| tr.patch == Some(Cacao) && tr.scout && tr.depart == t)
                );
            }
            let mut outstanding = 0;
            for trip in w.trips(s).filter(|tr| tr.patch == Some(Cacao) && !tr.scout) {
                assert!(trip.depart >= start + 86);
                assert_eq!(trip.arrive - trip.depart, site.travel);
                outstanding += 1;
                uncut += u32::from(!trip.carrying(w.tick()));
            }
            for tr in w.transit(s).filter(|tr| tr.trip.patch == Some(Cacao)) {
                if tr.loaded() {
                    outstanding += 1;
                } else if tr.since == t {
                    assert!(t >= tr.trip.arrive + DESCENT + UNLOAD);
                    deposits[i] += 1;
                }
            }
            assert_eq!(deposits[i], c.totals.delivered[1 + Cacao.index()]);
            assert_eq!(deposits[i] + outstanding, plant.claims[i]);
            if t >= 1745 {
                assert_eq!(
                    (
                        trail.sighted,
                        trail.reported,
                        trail.recruited,
                        trail.delivered
                    ),
                    (start + 43, start + 86, start + 87, start + 264)
                );
            }
        }
        if t == 1471 {
            attached = site.capacity;
        }
        assert!(uncut <= attached);
        attached = uncut;
        if t == 1805 {
            assert_eq!((plant.leaves(), attached), (0, 42));
        }
        assert_eq!(attached == 0, t >= 1891);
    }
    assert_eq!(deposits, [68, 84]);
}

#[test]
fn closing_the_new_path_during_the_scout_walk_reveals_no_stock() {
    let mut world = start(Settings::default());
    for _ in 0..1471 {
        world.advance_second();
    }
    let destination = world.site(Cacao);
    assert!(destination.is_some());
    world.order(Order::Block(Cacao, true));
    for _ in 0..250 {
        world.advance_second();
    }
    for side in Side::ALL {
        assert_eq!(world.census(side).exploration[Cacao.index()].sighted, 0);
        assert!(!world.can_prefer(side, Cacao));
    }
    assert_eq!(world.plant(Cacao).claims, [0, 0]);
    world.order(Order::Block(Cacao, false));
    for _ in 0..1200 {
        world.advance_second();
    }
    assert_eq!(world.site(Cacao), destination);
    assert!(world.plant(Cacao).claims.iter().sum::<u64>() > 0);
    assert!(world.balanced());
}
