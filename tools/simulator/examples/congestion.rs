//! Six-hour comparisons for docs/dynamics.md. Rows pool 32 pairs of colonies.
use ant_sim::*;

#[derive(Default)]
struct Results {
    changes: u64,
    flights: u64,
    hunger_deaths: u64,
    disputes: u64,
    paired_runs: u32,
    stuck_runs: u32,
}

impl Results {
    fn record(&mut self, mut world: World, intervene: bool) {
        let mut targets = [None; 2];
        let mut paired = 0;
        let mut stationary = 0;
        let mut paired_run = false;
        let mut stuck_run = false;
        for second in 1..=6 * 3600 {
            if intervene {
                match second {
                    1801 => world.order(Order::Prefer(Side::West, Some(Patch::Cecropia))),
                    1861 => world.order(Order::Prefer(Side::West, None)),
                    _ => {}
                }
            }
            let previous = targets;
            for &event in world.advance_second() {
                if let Event::Trail(side, _, target) = event {
                    targets[side.index()] = target;
                }
            }
            // Both nests can change trees on the same tick. Count the
            // entire spell together, and also the time at a single tree.
            if targets[0].is_some() && targets[0] == targets[1] {
                paired += 1;
                stationary = if targets == previous {
                    stationary + 1
                } else {
                    1
                };
                paired_run |= paired >= 600;
                stuck_run |= stationary >= 600;
            } else {
                paired = 0;
                stationary = 0;
            }
            assert!(world.balanced(), "accounting mismatch at {second}s");
        }
        self.paired_runs += u32::from(paired_run);
        self.stuck_runs += u32::from(stuck_run);
        for side in Side::ALL {
            let totals = world.census(side).totals;
            self.changes += totals.changes;
            self.flights += totals.flights;
            self.hunger_deaths += totals.hunger_deaths;
        }
        for patch in Patch::ALL {
            self.disputes += world.plant(patch).contested;
        }
    }
}

fn main() {
    println!(
        "first_seed,scenario,policy,changes,flights,hunger_deaths,disputes,paired_10m,one_tree_10m"
    );
    for start in [0, 32] {
        for (scenario, regrowth_percent, intervene) in [
            ("normal", 100, false),
            ("rich", 200, false),
            ("one_minute_order", 200, true),
        ] {
            for (policy, yield_after, scouts) in [
                ("default", 0, false),
                ("yield_12", 12, false),
                ("yield_42", 42, false),
                ("scouts", 42, true),
            ] {
                let mut r = Results::default();
                for seed in start..start + 32 {
                    let world = World::new(Settings {
                        seed,
                        regrowth_percent,
                        yield_after,
                        ..Settings::default()
                    });
                    r.record(
                        if scouts {
                            world.with_scout_detours()
                        } else {
                            world
                        },
                        intervene,
                    );
                }
                println!(
                    "{start},{scenario},{policy},{},{},{},{},{},{}",
                    r.changes, r.flights, r.hunger_deaths, r.disputes, r.paired_runs, r.stuck_runs
                );
            }
        }
    }
}
