//! Test the same visit twice. Give control back after a minute, then try holding the order.
use ant_sim::*;

fn visit(mut world: World, visitor: Side, hold: u32) -> (Option<Side>, u32) {
    let patch = world.census(visitor.other()).target;
    world.order(Order::Prefer(visitor, patch));
    for elapsed in 1..=600 {
        if elapsed == hold + 1 {
            world.order(Order::Prefer(visitor, None));
        }
        world.advance_second();
        assert!(world.balanced());
        let visitor_left = world.census(visitor).target != patch;
        let resident_left = world.census(visitor.other()).target != patch;
        assert!(
            !(visitor_left && resident_left),
            "both nests left simultaneously"
        );
        if visitor_left {
            return (Some(visitor), elapsed);
        }
        if resident_left {
            return (Some(visitor.other()), elapsed);
        }
    }
    (None, 600)
}

fn main() {
    println!("policy,seed,visitor,hold_seconds,first_to_leave,seconds_observed");
    for (name, yield_after, scouts) in [
        ("default", 0, false),
        ("yield_12", 12, false),
        ("yield_42", 42, false),
        ("scouts", 42, true),
    ] {
        for seed in 0..64 {
            let mut start = World::new(Settings {
                seed,
                regrowth_percent: 300,
                yield_after,
                ..Settings::default()
            });
            if scouts {
                start = start.with_scout_detours();
            }
            for _ in 0..1800 {
                start.advance_second();
            }
            // Restrict the test to undisturbed incumbents on different trees.
            let [west, east] = Side::ALL.map(|s| start.census(s).target);
            if west == east
                || west.is_none()
                || east.is_none()
                || Patch::ALL.iter().any(|&p| start.plant(p).contested > 0)
            {
                continue;
            }
            for visitor in Side::ALL {
                for hold in [60, 600] {
                    let (first, elapsed) = visit(start.clone(), visitor, hold);
                    let outcome = match first {
                        None => "neither",
                        Some(s) if s == visitor => "visitor",
                        Some(_) => "resident",
                    };
                    println!("{name},{seed},{visitor},{hold},{outcome},{elapsed}");
                }
            }
        }
    }
}
