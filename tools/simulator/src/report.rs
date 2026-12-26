use super::Options;
use ant_sim::*;
use std::{
    fs::{self, File},
    io::{self, BufWriter, Write},
    path::Path,
};

type Writer = BufWriter<File>;

pub struct Report<'a> {
    minutes: Writer,
    plants: Writer,
    sites: Option<Writer>,
    events: Writer,
    trips: Option<Writer>,
    transit: Option<Writer>,
    visits: Option<Writer>,
    cultivation: Option<Writer>,
    sanitation: Option<Writer>,
    html: &'a mut Writer,
    previous: [Totals; 2],
}
fn name(p: Option<Patch>) -> &'static str {
    match p {
        None => "",
        Some(Patch::Guava) => "Guava",
        Some(Patch::Cecropia) => "Cecropia",
        Some(Patch::Vine) => "Vine",
        Some(Patch::Heliconia) => "Heliconia",
        Some(Patch::Piper) => "Piper",
        Some(Patch::Inga) => "Inga",
        Some(Patch::Cacao) => "Cacao",
    }
}
const TEMPLATE: &str = include_str!("report.html");
type ResultBox = Result<(), Box<dyn std::error::Error>>;

// Each optional author-selected tour entry uses exactly the same runner as a
// single experiment. Only the HTML sink is shared across the runs.
pub fn render(dir: &Path, cases: Vec<(&'static str, Options)>) -> ResultBox {
    if let Some(parent) = dir.parent() {
        fs::create_dir_all(parent)?;
    }
    fs::create_dir(dir).map_err(|e| {
        io::Error::new(
            e.kind(),
            format!("choose a new output directory: {} ({e})", dir.display()),
        )
    })?;
    let mut html = BufWriter::new(File::create_new(dir.join("index.html"))?);
    write!(html, "{}", template().0)?;
    let tour = cases.len() > 1;
    for (i, (title, opts)) in cases.into_iter().enumerate() {
        let path = if tour {
            let sub = dir.join(format!("case-{}", i + 1));
            fs::create_dir(&sub)?;
            sub
        } else {
            dir.to_owned()
        };
        if i > 0 {
            writeln!(html, ",")?;
        }
        let report = Report::create(&path, &opts, &mut html, title)?;
        super::run(opts, Some(report))?;
    }
    write!(html, "{}", template().1)?;
    html.flush()?;
    println!("Open {}", dir.join("index.html").display());
    Ok(())
}

impl<'a> Report<'a> {
    fn create(
        dir: &Path,
        opt: &Options,
        html: &'a mut Writer,
        title: &'static str,
    ) -> io::Result<Self> {
        let open = |file: &str| File::create_new(dir.join(file)).map(BufWriter::new);
        let mut settings = open("settings.txt")?;
        writeln!(
            settings,
            "minutes = {}\n{:#?}\norders in seconds = {:?}",
            opt.minutes, opt.settings, opt.commands
        )?;
        writeln!(settings, "scout_detours = {}", opt.scout_detours)?;
        if opt.waste_bay {
            writeln!(settings, "waste_bay = true")?;
        }
        if opt.canopy {
            writeln!(settings, "canopy = true")?;
        }
        if opt.sanitation {
            writeln!(settings, "sanitation = true")?;
        }
        if opt.cultivation {
            writeln!(settings, "cultivation = true")?;
        }
        if opt.visits {
            writeln!(settings, "visits = true")?;
        }
        if opt.wilds {
            writeln!(settings, "wilds = true")?;
        }
        if opt.interior {
            writeln!(settings, "interior = true")?;
        }
        if opt.range {
            writeln!(settings, "range = true")?;
        }
        if opt.frontier {
            writeln!(settings, "frontier = true")?;
            writeln!(settings, "digging_allowed = {}", !opt.no_dig)?;
            writeln!(settings, "store_first = {}", opt.store_first)?;
            writeln!(settings, "close_soil = {}", opt.close_soil)?;
            writeln!(settings, "garden_first = {}", opt.garden_first)?;
            writeln!(settings, "annex_allowed = {}", !opt.no_annex)?;
        }
        settings.flush()?;
        let mut minutes = open("colonies.csv")?;
        writeln!(
            minutes,
            "minute,side,adults,workers,soldiers,resting,gardeners,nurses,scouts,hauling,food,queue,brood,winged,target,preference,home,guava,cecropia,vine,processed,overflow,lost,workers_born,soldiers_born,alates,flights,hunger_deaths,age_deaths,hungry_seconds,changes{}{}{}{}{}{}",
            if opt.frontier {
                ",heliconia,nursery_capacity,diggers,excavated,digging_allowed,store_capacity,store_diggers,store_work,store_first,root_departed,root_sighted,root_reported,root_recruited,root_delivered,soil_closed,garden_work,garden_diggers,garden_first,garden_needed,annex_processed,garden_progress"
            } else {
                ""
            },
            if opt.interior {
                ",transiting,carrying_inside,stored"
            } else {
                ""
            },
            if opt.wilds {
                ",piper,inga,wing_work,wing_diggers,wing_mask"
            } else {
                ""
            },
            if opt.sanitation {
                ",sanitation_workers,scraps_generated,scraps_waiting,scraps_delivered,scraps_composted,scraps_crumbled,next_compost"
            } else {
                ""
            },
            if opt.canopy { ",cacao" } else { "" },
            if opt.waste_bay {
                ",waste_pressure,waste_work,waste_capacity,waste_diggers"
            } else {
                ""
            }
        )?;
        let sites = opt.wilds.then(|| open("sites.csv")).transpose()?;
        let mut plants = open("plants.csv")?;
        writeln!(
            plants,
            "minute,patch,leaves,capacity,regrowth_per_100_minutes,blocked,west_claims,east_claims,disputed"
        )?;
        let mut events = open("events.csv")?;
        writeln!(events, "second,side,event,before,after")?;
        let mut trips = None;
        if opt.trips {
            let mut file = open("trips.csv")?;
            writeln!(
                file,
                "side,ant,route,scout,depart,arrive{}",
                if opt.waste_bay { ",outer" } else { "" }
            )?;
            trips = Some(file);
        }
        let mut transit = None;
        if opt.interior && opt.trips {
            let mut file = open("transit.csv")?;
            writeln!(file, "second,side,ant,route,depart,arrive,phase,slot")?;
            transit = Some(file);
        }
        let mut visits = None;
        let mut sanitation = None;
        if opt.sanitation && opt.trips {
            let mut file = open("sanitation.csv")?;
            writeln!(
                file,
                "second,side,generated,waiting,delivered,composted,crumbled,next_compost,ant,scrap,since,pending0,pending1,pending2,pile0,pile1,pile2,pile3,pile4,pile5,pile6,pile7{}",
                if opt.waste_bay {
                    ",pile8,pile9,pile10,pile11,slot0,slot1,slot2,slot3,slot4,slot5,slot6,slot7,slot8,slot9,slot10,slot11,job_slot,waste_pressure,waste_work,waste_capacity,waste_diggers,digger0,digger1"
                } else {
                    ""
                }
            )?;
            sanitation = Some(file);
        }
        let mut cultivation = None;
        if opt.cultivation && opt.trips {
            let mut file = open("cultivation.csv")?;
            writeln!(file, "second,side,ant,cutting,slot,bed,since")?;
            cultivation = Some(file);
        }
        if opt.visits && opt.trips {
            let mut file = open("visits.csv")?;
            writeln!(file, "second,side,slot,kind,care,ant,phase,since,credited")?;
            visits = Some(file);
        }
        let s = opt.settings;
        // Only formatted numbers and enum names enter the inline script.
        let mut details = String::new();
        if opt.scout_detours {
            details.push_str(" · Scout detours");
        }
        if opt.frontier {
            details.push_str(" · Heliconia frontier");
            if opt.range {
                details.push_str(" · Finite Guava and Vine · No private shrubs");
            }
            if opt.interior {
                details.push_str(" · Underground delivery");
            }
            if opt.wilds {
                details.push_str(" · Beyond Heliconia");
            }
            if opt.visits {
                details.push_str(" · Individual nurse visits");
            }
            if opt.cultivation {
                details.push_str(" · Garden transport");
            }
            if opt.sanitation {
                details.push_str(" · Waste collection");
            }
            if opt.canopy {
                details.push_str(" · Cacao beyond Inga");
            }
            if opt.waste_bay {
                details.push_str(" · Waste bay · Two return grooves");
            }
            if opt.close_soil {
                details.push_str(" · Soil path closed");
            }
            if opt.no_annex {
                details.push_str(" · Single garden");
            } else if opt.garden_first {
                details.push_str(" · Second garden first");
            }
            if opt.no_dig {
                details.push_str(" · Excavation suspended");
            } else if opt.store_first {
                details.push_str(" · Storage first");
            }
        }
        if s.yield_after > 0 {
            details.push_str(&format!(" · Yield after {} lost cuts", s.yield_after));
        }
        if s.mirror {
            details.push_str(" · Mirrored");
        }
        if let Some(side) = s.extra_soldier {
            details.push_str(&format!(" · Extra guard for {side}"));
        }
        for &(time, order) in &opt.commands {
            let minute = time / 60;
            match order {
                Order::Block(p, true) => details.push_str(&format!(" · {p} closed at {minute}m")),
                Order::Block(p, false) => details.push_str(&format!(" · {p} open at {minute}m")),
                Order::Prefer(side, Some(p)) => {
                    details.push_str(&format!(" · {side} favors {p} at {minute}m"))
                }
                Order::Prefer(side, None) => {
                    details.push_str(&format!(" · {side} automatic at {minute}m"))
                }
            }
        }
        write!(
            html,
            "['{title}','{}','Shared growth {}% · Reserve {}s · Switch at {} leaves{details}',[",
            s.seed, s.regrowth_percent, s.reserve_seconds, s.switch_stock
        )?;
        Ok(Self {
            minutes,
            plants,
            sites,
            events,
            trips,
            transit,
            visits,
            cultivation,
            sanitation,
            html,
            previous: [Totals::default(); 2],
        })
    }
    pub fn event(&mut self, t: u64, event: Event) -> io::Result<()> {
        let file = &mut self.events;
        match event {
            Event::Discovered(s, p) => writeln!(file, "{t},{s},discovered,,{p}"),
            Event::Trail(s, old, new) => {
                writeln!(file, "{t},{s},trail,{},{}", name(old), name(new))
            }
            Event::Flight(s, n) => writeln!(file, "{t},{s},flight,,{n}"),
            Event::Shortage(s, b) => writeln!(file, "{t},{s},hungry,,{b}"),
            Event::Order(Order::Block(p, b)) => writeln!(file, "{t},,blocked,{p},{b}"),
            Event::Order(Order::Prefer(s, p)) => writeln!(file, "{t},{s},prefer,,{}", name(p)),
        }
    }
    pub fn departures(&mut self, world: &World) -> io::Result<()> {
        let Some(file) = self.trips.as_mut() else {
            return Ok(());
        };
        for s in Side::ALL {
            if let Some(file) = &mut self.sanitation {
                let waste = world.sanitation(s);
                let (ant, scrap, since) = waste
                    .job
                    .map_or((0, 0, 0), |job| (job.ant, job.scrap, job.since));
                write!(
                    file,
                    "{},{s},{},{},{},{},{},{},{ant},{scrap},{since}",
                    world.seconds(),
                    waste.generated,
                    waste.waiting,
                    waste.delivered,
                    waste.composted,
                    waste.crumbled,
                    waste.next_compost
                )?;
                let places = if world.waste_bay_enabled() {
                    WASTE_LIMIT
                } else {
                    WASTE_INITIAL
                };
                for id in waste.pending.iter().chain(&waste.pile[..places as usize]) {
                    write!(file, ",{id}")?;
                }
                if world.waste_bay_enabled() {
                    for slot in waste.pile_slots {
                        write!(file, ",{slot}")?;
                    }
                    let c = world.census(s);
                    let [first, second] = c.waste_digger_ids;
                    write!(
                        file,
                        ",{},{},{},{},{},{first},{second}",
                        waste.job_slot,
                        c.waste_pressure,
                        c.waste_work,
                        c.waste_capacity,
                        c.waste_diggers
                    )?;
                }
                writeln!(file)?;
            }
            if let Some(file) = &mut self.cultivation {
                for job in world.cultivation(s) {
                    writeln!(
                        file,
                        "{},{s},{},{},{},{},{}",
                        world.seconds(),
                        job.ant,
                        job.cutting,
                        job.slot,
                        job.bed,
                        job.since
                    )?;
                }
            }
            if let Some(file) = &mut self.visits {
                let c = world.census(s);
                for (slot, (bed, visit)) in c.beds.into_iter().zip(c.visits).enumerate() {
                    if bed.is_none() && visit.is_none() {
                        continue;
                    }
                    let (kind, care) = bed.map_or((0, 0), |b| (b.kind as u8, b.care));
                    let (ant, phase, since) =
                        visit.map_or((0, 0, 0), |v| (v.ant, v.phase as u32, v.since));
                    let credited = (c.care_mask >> slot) & 1;
                    writeln!(
                        file,
                        "{},{s},{slot},{kind},{care},{ant},{phase},{since},{credited}",
                        world.seconds()
                    )?;
                }
            }
            if let Some(interior) = &mut self.transit {
                for tr in world.transit(s).filter(|tr| tr.since == world.seconds()) {
                    let trip = tr.trip;
                    writeln!(
                        interior,
                        "{},{s},{},{},{},{},{},{}",
                        tr.since,
                        trip.ant,
                        name(trip.patch),
                        trip.depart,
                        trip.arrive,
                        tr.phase as u32,
                        tr.slot.map_or(-1, i64::from)
                    )?;
                }
            }
            for (trip, outer) in world
                .routed_trips(s)
                .filter(|(t, _)| t.depart == world.seconds())
            {
                let patch = if trip.patch.is_some() {
                    name(trip.patch)
                } else {
                    "Home"
                };
                write!(
                    file,
                    "{s},{},{patch},{},{},{}",
                    trip.ant,
                    u8::from(trip.scout),
                    trip.depart,
                    trip.arrive
                )?;
                if world.waste_bay_enabled() {
                    write!(file, ",{}", u8::from(outer))?;
                }
                writeln!(file)?;
            }
        }
        Ok(())
    }
    pub fn sample(&mut self, world: &World) -> io::Result<()> {
        let m = world.seconds() / 60;
        if m > 0 {
            writeln!(self.html, ",")?;
        }
        write!(self.html, "[")?;
        for side in Side::ALL {
            let c = world.census(side);
            let t = c.totals;
            let prev = self.previous[side.index()];
            let food = f64::from(c.food) / f64::from(FOOD);
            let [home, g, ce, v, h, piper, inga, cacao] = t.delivered;
            let line = &mut self.minutes;
            write!(
                line,
                "{m},{side},{},{},{},{},{},{},{},{},{food:.3},{},{},{},{},{},",
                c.adults(),
                c.workers,
                c.soldiers,
                c.resting,
                c.gardeners,
                c.nurses,
                c.scouts,
                c.hauling,
                c.queue,
                c.brood,
                c.winged,
                name(c.target),
                name(c.preference)
            )?;
            write!(
                line,
                "{home},{g},{ce},{v},{},{},{},{},{},{},{},{},{},{},{}",
                t.processed,
                t.overflow,
                t.lost,
                t.worker_births,
                t.soldier_births,
                t.alates,
                t.flights,
                t.hunger_deaths,
                t.age_deaths,
                t.unpaid_seconds,
                t.changes
            )?;
            // Append to preserve every existing column offset.
            if world.patches().contains(&Patch::Heliconia) {
                write!(
                    line,
                    ",{h},{},{},{},{},{},{},{},{}",
                    c.nursery_capacity,
                    c.diggers,
                    c.excavated,
                    u8::from(c.digging_allowed),
                    c.store_capacity,
                    c.store_diggers,
                    c.store_work,
                    u8::from(c.store_first)
                )?;
                let root = c.root;
                write!(
                    line,
                    ",{},{},{},{},{},{}",
                    root.departed,
                    root.sighted,
                    root.reported,
                    root.recruited,
                    root.delivered,
                    u8::from(root.closed)
                )?;
                write!(
                    line,
                    ",{},{},{},{},{},{}",
                    c.garden_work,
                    c.garden_diggers,
                    u8::from(c.garden_first),
                    u8::from(c.garden_needed),
                    c.annex_processed,
                    c.garden_progress
                )?;
            }
            if world.in_interior() {
                write!(
                    line,
                    ",{},{},{}",
                    c.transiting,
                    c.carrying_inside,
                    world.stored(side)
                )?;
            }
            if world.wilds() {
                write!(
                    line,
                    ",{piper},{inga},{},{},{}",
                    c.wing_work, c.wing_diggers, c.wing_mask
                )?;
            }
            if world.sanitation_enabled() {
                let waste = world.sanitation(side);
                write!(
                    line,
                    ",{},{},{},{},{},{},{}",
                    c.sanitation_workers,
                    waste.generated,
                    waste.waiting,
                    waste.delivered,
                    waste.composted,
                    waste.crumbled,
                    waste.next_compost
                )?;
            }
            if world.canopy_enabled() {
                write!(line, ",{cacao}")?;
            }
            if world.waste_bay_enabled() {
                write!(
                    line,
                    ",{},{},{},{}",
                    c.waste_pressure, c.waste_work, c.waste_capacity, c.waste_diggers
                )?;
            }
            writeln!(line)?;
            // One compact record per minute in the offline viewer. Derive
            // traffic rates from exact counters, not from sampled workers.
            let rate = t.arrivals() - prev.arrivals();
            let route = c.target.map_or(0, |p| p.index() + 1);
            let changes = t.changes - prev.changes;
            let hunger = t.unpaid_seconds - prev.unpaid_seconds;
            write!(
                self.html,
                "[{},{food:.1},{rate},{route},{},{changes},{hunger},{},{},{},{},{}],",
                c.adults(),
                t.flights,
                c.hauling,
                c.brood,
                c.resting,
                t.arrivals(),
                t.hunger_deaths
            )?;
            self.previous[side.index()] = t;
        }
        write!(self.html, "[")?;
        for &patch in world.patches() {
            let p = world.plant(patch);
            writeln!(
                self.plants,
                "{m},{patch},{},{},{},{},{},{},{}",
                p.leaves(),
                p.capacity,
                p.growth_per_100_minutes,
                p.blocked,
                p.claims[0],
                p.claims[1],
                p.contested
            )?;
            if patch.index() != 0 {
                write!(self.html, ",")?;
            }
            write!(
                self.html,
                "[{},{},{},{},{},{}]",
                p.leaves(),
                p.capacity,
                p.claims[0],
                p.claims[1],
                p.contested,
                u8::from(p.blocked)
            )?;
        }
        write!(self.html, "]]")
    }
    pub fn finish(mut self, world: &World) -> io::Result<()> {
        if let Some(mut sites) = self.sites {
            writeln!(
                sites,
                "patch,key,x,z,capacity,travel{}",
                if world.waste_bay_enabled() {
                    ",length"
                } else {
                    ""
                }
            )?;
            for patch in Patch::GENERATED {
                if let Some(site) = world.site(patch) {
                    write!(
                        sites,
                        "{patch},{},{},{},{},{}",
                        site.key, site.x, site.z, site.capacity, site.travel
                    )?;
                    if world.waste_bay_enabled() {
                        write!(sites, ",{}", site.length)?;
                    }
                    writeln!(sites)?;
                }
            }
            sites.flush()?;
        }
        if let Some(mut trips) = self.trips {
            trips.flush()?;
        }
        if let Some(mut transit) = self.transit {
            transit.flush()?;
        }
        if let Some(mut visits) = self.visits {
            visits.flush()?;
        }
        if let Some(mut cultivation) = self.cultivation {
            cultivation.flush()?;
        }
        if let Some(mut sanitation) = self.sanitation {
            sanitation.flush()?;
        }
        self.minutes.flush()?;
        self.plants.flush()?;
        self.events.flush()?;
        write!(self.html, "]]")
    }
}
fn template() -> (&'static str, &'static str) {
    TEMPLATE
        .split_once("__DATA__")
        .unwrap_or_else(|| unreachable!("missing report delimiter"))
}
