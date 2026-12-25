//! Reproduce the six-hour comparison in docs/headless.md, one row per colony.
use ant_sim::*;

fn main() {
    println!("condition,seed,side,adults,arrivals,overflow,changes,flights,hunger_deaths");
    for (condition, regrowth_percent, reserve_seconds, switch_stock, yield_after) in [
        ("standard", 100, 60, 30, 0),
        ("no_reserve", 100, 0, 30, 0),
        ("double_growth", 200, 60, 30, 0),
        ("switch_at_one", 100, 60, 1, 0),
        ("switch_at_sixty", 100, 60, 60, 0),
        ("yield_twelve", 100, 60, 30, 12),
        ("double_yield", 200, 60, 30, 12),
    ] {
        for seed in 0..32 {
            let mut w = World::new(Settings {
                seed,
                regrowth_percent,
                reserve_seconds,
                switch_stock,
                yield_after,
                ..Settings::default()
            });
            for _ in 0..6 * 3600 {
                w.advance_second();
                assert!(
                    w.balanced(),
                    "{condition}, seed {seed}, second {}",
                    w.seconds()
                );
            }
            for s in Side::ALL {
                let c = w.census(s);
                let t = c.totals;
                println!(
                    "{condition},{seed},{s},{},{},{},{},{},{}",
                    c.adults(),
                    t.arrivals(),
                    t.overflow,
                    t.changes,
                    t.flights,
                    t.hunger_deaths
                );
            }
        }
    }
}
