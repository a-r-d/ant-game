//! Native driver only. Reporting, parsing and file access never enter ant-sim.
mod options;
mod report;
use ant_sim::*;
use options::{Options, USAGE};
use report::Report;
use std::{path::Path, process::ExitCode};

fn run(options: Options, mut report: Option<Report<'_>>) -> Result<(), Box<dyn std::error::Error>> {
    let mut world = World::new(options.settings);
    if options.range {
        world = world.with_range();
        println!("Guava and Vine each offer {FINITE_CUTS} cuttings. No private shrubs.");
    }
    if options.interior {
        world = world.with_interior();
        println!("Haulers deliver to the leaf store after descending into the nest");
    }
    if options.wilds {
        world = world.with_wilds();
        println!("When food runs low, scouts can explore Piper and Inga beyond Heliconia");
    }
    if options.visits {
        world = world.with_visits();
        println!("Each nurse walks to one brood bed and returns after emergence");
    }
    if options.cultivation {
        world = world.with_cultivation();
        println!("Gardeners carry stored cuttings to the fungus beds before they yield food");
    }
    if options.sanitation {
        world = world.with_sanitation();
        println!("A worker collects garden scraps and carries them to the compost pile");
    }
    if options.canopy {
        world = world.with_canopy();
        println!("Scouts can seek Cacao along the easier of two routes beyond Inga");
    }
    if options.waste_bay {
        world = world.with_waste_bay();
        println!("Repeated pressure on the compost pile calls for a new bay");
        println!("Returning ants can pass in a second groove on the creek twig");
    }
    if options.frontier {
        world = world.with_frontier();
        println!("Scouts can search beyond the crossing for Heliconia");
        for side in Side::ALL {
            world.favor_store(side, options.store_first);
            world.allow_digging(side, !options.no_dig);
            world.favor_garden(side, options.garden_first);
            world.allow_annex(side, !options.no_annex);
            world.close_soil(side, options.close_soil);
        }
        if options.close_soil {
            println!("Both colonies must reach Heliconia over the root");
        }
        if options.no_annex {
            println!("Both colonies use one fungus garden");
        } else if options.garden_first {
            println!("A second garden takes priority when leaves accumulate");
        }
        if options.no_dig {
            println!("Excavation suspended for both colonies");
        } else if options.store_first {
            println!("Storage takes priority over the nursery");
        }
    }
    if options.scout_detours {
        world = world.with_scout_detours();
        println!("Wait for a returning scout before leaving a congested trail");
    } else if options.settings.yield_after > 0 {
        println!(
            "Seek a detour after {} lost cuts",
            options.settings.yield_after
        );
    }
    let mut commands = options.commands.into_iter().peekable();
    let mut peak = Side::ALL.map(|s| world.census(s).adults());
    let mut resting = [0u64; 2];
    let mut labor = [0u64; 2];
    // The queue can fill and clear between the minute snapshots.
    let mut waiting = [0u64; 2];
    let mut over_twenty = [0u64; 2];
    println!(
        "Seed {} · {} minutes · shared growth {}% · reserve {}s · switch at {} leaves",
        options.settings.seed,
        options.minutes,
        options.settings.regrowth_percent,
        options.settings.reserve_seconds,
        options.settings.switch_stock
    );
    for second in 0..=options.minutes * 60 {
        if second > 0 {
            let events = world.advance_second();
            if let Some(r) = &mut report {
                for &event in events {
                    r.event(second, event)?;
                }
            }
            if !world.balanced() {
                return Err(format!("accounting mismatch at second {second}").into());
            }
            for side in Side::ALL {
                let c = world.census(side);
                let i = side.index();
                peak[i] = peak[i].max(c.adults());
                labor[i] += u64::from(c.workers);
                resting[i] += u64::from(c.resting);
                waiting[i] += u64::from(c.queue);
                over_twenty[i] += u64::from(c.queue > 20);
            }
        }
        if let Some(r) = &mut report {
            r.departures(&world)?;
        }
        // Minute snapshots close the preceding interval before any new orders.
        if second % 60 == 0
            && let Some(r) = &mut report
        {
            r.sample(&world)?;
        }
        while let Some((_, order)) = commands.next_if(|(t, _)| *t == second) {
            if let Order::Prefer(side, Some(patch)) = order
                && !world.can_prefer(side, patch)
            {
                return Err(format!("{side} has no {patch} report at second {second}").into());
            }
            world.order(order);
            if let Some(r) = &mut report {
                r.event(second, Event::Order(order))?;
            }
        }
    }
    if let Some(r) = report {
        r.finish(&world)?;
    }
    for side in Side::ALL {
        let c = world.census(side);
        let t = c.totals;
        let i = side.index();
        println!(
            "{side}: {} adults (peak {}), {} deliveries, {} overflow, {} trail changes, {} flights, {}s hungry, {} hunger deaths, {:.1}% worker time resting",
            c.adults(),
            peak[i],
            t.arrivals(),
            t.overflow,
            t.changes,
            t.flights,
            t.unpaid_seconds,
            t.hunger_deaths,
            100.0 * resting[i] as f64 / labor[i] as f64
        );
        if options.frontier {
            println!(
                "{side} gardens · {} cuttings processed, {} in second bed, {:.2} waiting on average, {}s above 20 queued",
                t.processed,
                c.annex_processed,
                waiting[i] as f64 / world.seconds() as f64,
                over_twenty[i]
            );
        }
        if options.sanitation {
            let waste = world.sanitation(side);
            let carried = waste.job.is_some_and(|job| job.carrying(world.seconds()));
            println!(
                "{side} sanitation · {} generated, {} waiting, {} carried, {} delivered, {} composted, {} on pile, {} crumbled",
                waste.generated,
                waste.waiting,
                u8::from(carried),
                waste.delivered,
                waste.composted,
                waste.delivered - waste.composted,
                waste.crumbled
            );
        }
        if options.waste_bay {
            println!(
                "{side} waste bay · {}/{WASTE_PRESSURE} pressure, {}/{WASTE_WORK} worker-seconds, {} places",
                c.waste_pressure, c.waste_work, c.waste_capacity
            );
        }
    }
    for &patch in world.patches() {
        let p = world.plant(patch);
        println!(
            "{patch}: {} / {} claims (west / east), {} disputed, {} / {} leaves left",
            p.claims[0],
            p.claims[1],
            p.contested,
            p.leaves(),
            p.capacity
        );
    }
    Ok(())
}

fn dispatch(args: impl Iterator<Item = String>) -> Result<(), Box<dyn std::error::Error>> {
    let mut args = args.peekable();
    if args.peek().is_some_and(|flag| flag == "--tour") {
        args.next();
        let dir = args.next().ok_or("missing tour directory")?;
        if args.next().is_some() || dir.is_empty() {
            return Err("--tour takes only a new output directory".into());
        }
        let cases = [
            ("01  ·  An ordinary morning", ""),
            (
                "02  ·  All trails closed, minutes 40 to 55",
                "--block guava:40:15 --block vine:40:15 --block cecropia:40:15",
            ),
            ("03  ·  A forest of plenty", "--seed 15 --growth 200"),
            (
                "04  ·  A one-minute order",
                "--seed 15 --growth 200 --prefer west:cecropia:30:1",
            ),
            (
                "05  ·  The same order with a detour",
                "--seed 15 --growth 200 --prefer west:cecropia:30:1 --yield-after 12",
            ),
            ("06  ·  No shared regrowth", "--growth 0"),
        ]
        .into_iter()
        .map(|(name, flags)| {
            Options::parse(flags.split_whitespace().map(String::from)).map(|opt| (name, opt))
        })
        .collect::<Result<Vec<_>, _>>()?;
        return report::render(Path::new(&dir), cases);
    }
    let mut options = Options::parse(args)?;
    if let Some(path) = options.out.take() {
        report::render(&path, vec![("Experiment", options)])
    } else {
        run(options, None)
    }
}
fn main() -> ExitCode {
    let mut args = std::env::args().skip(1).peekable();
    if args.peek().is_some_and(|v| v == "-h" || v == "--help") {
        println!("{USAGE}");
        return ExitCode::SUCCESS;
    }
    match dispatch(args) {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("simulator: {e}\nTry --help for usage.");
            ExitCode::FAILURE
        }
    }
}
