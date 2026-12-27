//! The only writer of colony state in the browser. Ships routes rather than poses.
use ant_protocol::snapshot::*;
use ant_sim::*;
use std::cell::RefCell;

enum Scenario {
    Classic,
    Frontier,
    Range,
    Interior,
    Wilds,
    Visits,
    Cultivation,
    Sanitation,
    LushSanitation,
    Canopy,
    LushCanopy,
    Rival(bool),
    Search,
    WasteBay,
    LushWasteBay,
    Lush,
}

struct Driver {
    world: World,
    words: [u32; CAPACITY],
    expires: [Option<Seconds>; 2],
    race: Option<u32>,
}
impl Driver {
    fn from_world(world: World) -> Self {
        Self {
            world,
            words: [0; CAPACITY],
            expires: [None; 2],
            race: None,
        }
    }

    fn new(seed: u32, start: u32) -> Self {
        Self::start(seed, start, Scenario::Classic)
    }

    fn start(seed: u32, start: u32, scenario: Scenario) -> Self {
        let world = World::new(Settings {
            seed: u64::from(seed),
            regrowth_percent: if matches!(
                scenario,
                Scenario::Lush
                    | Scenario::LushSanitation
                    | Scenario::LushCanopy
                    | Scenario::LushWasteBay
            ) {
                500
            } else {
                100
            },
            ..Settings::default()
        })
        .with_scout_detours();
        let (mut world, limit) = match scenario {
            Scenario::Classic => (world, 3600),
            Scenario::Frontier => (world.with_frontier(), 7200),
            Scenario::Range => (world.with_range(), 7200),
            Scenario::Interior => (world.with_interior(), 7200),
            Scenario::Rival(leave_one) => (world.with_rival_fork(leave_one), 7200),
            Scenario::Search => (world.with_search(), 7200),
            Scenario::WasteBay | Scenario::LushWasteBay => (world.with_waste_bay(), 7200),
            Scenario::Canopy | Scenario::LushCanopy => (world.with_canopy(), 7200),
            Scenario::Sanitation | Scenario::LushSanitation => (world.with_sanitation(), 7200),
            Scenario::Cultivation => (world.with_cultivation(), 7200),
            Scenario::Visits => (world.with_visits(), 7200),
            Scenario::Wilds | Scenario::Lush => (world.with_wilds(), 7200),
        };
        for _ in 0..start.min(limit) {
            world.advance_second();
        }
        Self::from_world(world)
    }
    // Same history as the handoff experiment. No scheduled orders after
    // second 1860. The next scout report and route choice are live.
    fn fork() -> Self {
        let mut world = World::new(Settings {
            seed: 15,
            regrowth_percent: 200,
            ..Settings::default()
        })
        .with_scout_detours();
        for second in 0..1922 {
            match second {
                1800 => world.order(Order::Prefer(Side::West, Some(Patch::Cecropia))),
                1860 => world.order(Order::Prefer(Side::West, None)),
                _ => {}
            }
            world.advance_second();
        }
        Self::from_world(world)
    }

    fn prefer(&mut self, side: Side, patch: Option<Patch>, seconds: u32) {
        if side == Side::East && self.race.is_some() {
            return;
        }
        // An uncharted sector is not a valid target. A rejected command
        // must not shorten or cancel an existing order.
        if patch.is_some_and(|p| !self.world.can_prefer(side, p)) {
            return;
        }
        self.world.order(Order::Prefer(side, patch));
        self.expires[side.index()] =
            (seconds != 0 && patch.is_some()).then(|| self.world.seconds() + u64::from(seconds));
    }

    fn start_race(&mut self) {
        if self.race.is_none() {
            self.prefer(Side::East, None, 0);
            self.race = Some(0);
        }
    }

    fn advance(&mut self, seconds: u32) {
        for _ in 0..seconds {
            let events = self.world.advance_second();
            if let Some(winner @ 0) = &mut self.race {
                // Both economies settle together. Keep ties and never overwrite
                // a result with a later flight, even within a single fast-forward.
                for event in events {
                    if let Event::Flight(side, _) = event {
                        *winner |= 1 << side.index();
                    }
                }
            }
            for side in Side::ALL {
                // Hand control back after exactly N planning steps. Workers
                // who departed during that interval keep their original trips.
                if self.expires[side.index()] == Some(self.world.seconds()) {
                    self.prefer(side, None, 0);
                }
            }
        }
    }

    fn snapshot(&mut self) -> usize {
        let w = &self.world;
        let words = &mut self.words;
        words[VERSION_INDEX] = VERSION;
        words[SECONDS] = w.seconds() as u32;
        words[RANGE] = u32::from(w.in_range());
        words[INTERIOR] = u32::from(w.in_interior());
        words[WILDS] = u32::from(w.wilds());
        words[WASTE_BAY] = u32::from(w.waste_bay_enabled());
        words[CANOPY_ROUTE] = u32::from(w.canopy_enabled());
        words[SANITATION] = u32::from(w.sanitation_enabled());
        words[CULTIVATION] = u32::from(w.cultivation_enabled());
        words[VISITS] = u32::from(w.visits_enabled());
        for (i, patch) in Patch::GENERATED.into_iter().enumerate() {
            let at = SITES + i * SITE_STRIDE;
            words[at..at + SITE_STRIDE].copy_from_slice(
                &w.site(patch)
                    .map_or([0; 4], |site| [1, site.x as u32, site.z as u32, site.key]),
            );
        }
        words[RACE_WINNER] = self.race.unwrap_or_default();
        words[OUTER_RETURN..HEADER].fill(0);
        let mut n = HEADER;
        // A reservation is still physically attached until the midpoint.
        // Keep this observation separate from potentially stale scout reports.
        let mut attached = Patch::ALL.map(|patch| w.plant(patch).leaves());
        for side in Side::ALL {
            let c = w.census(side);
            let start = 3 + side.index() * NEST;
            let id = |p: Option<Patch>| p.map_or(0, |p| p.index() as u32 + 1);
            words[start..start + NEST].copy_from_slice(&[
                c.adults(),
                c.workers,
                c.hauling,
                c.scouts,
                c.food,
                c.totals.arrivals() as u32,
                c.totals.flights as u32,
                id(c.target),
                id(c.preference),
                c.brood,
            ]);
            words[PROCESSED + side.index()] = c.totals.processed.min(u64::from(u32::MAX)) as u32;
            let raised = c.totals.worker_births + c.totals.soldier_births + c.totals.alates;
            words[NURSERY_WORK + side.index()] = raised.min(u64::from(u32::MAX)) as u32;
            let dig = DIG + side.index() * DIG_STRIDE;
            words[dig..dig + DIG_STRIDE].copy_from_slice(&[
                c.nursery_capacity,
                c.diggers,
                c.excavated,
                u32::from(c.digging_allowed),
            ]);
            let wing = WING_WORK_AT + side.index() * WING_STRIDE;
            words[wing..wing + WING_STRIDE].copy_from_slice(&[
                c.wing_work,
                c.wing_diggers,
                c.wing_mask,
            ]);
            if w.wilds() {
                let start = BROOD_AT + side.index() * BROOD_STRIDE;
                let (beds, nurses) = words[start..start + BROOD_STRIDE].split_at_mut(BROOD_BEDS);
                beds.copy_from_slice(
                    &c.beds
                        .map(|bed| bed.map_or(0, |b| ((b.kind as u32) << 8) | b.care)),
                );
                if w.visits_enabled() {
                    let at = VISIT_AT + side.index() * VISIT_STRIDE;
                    words[at] = c.care_mask;
                    let rows = words[at + 1..at + VISIT_STRIDE]
                        .as_chunks_mut::<VISIT_WORDS>()
                        .0;
                    for (row, visit) in rows.iter_mut().zip(c.visits) {
                        *row = visit
                            .map_or([0; 3], |v| [v.ant as u32, v.phase as u32, v.since as u32]);
                    }
                } else {
                    for (dst, id) in nurses.iter_mut().zip(c.nurse_ids) {
                        *dst = id as u32;
                    }
                }
            }
            if w.sanitation_enabled() {
                let at = SANITATION_AT + side.index() * SANITATION_STRIDE;
                let record = &mut words[at..at + SANITATION_STRIDE];
                let waste = w.sanitation(side);
                record[..5].copy_from_slice(&[
                    waste.generated as u32,
                    waste.delivered as u32,
                    waste.composted as u32,
                    waste.crumbled as u32,
                    waste.next_compost as u32,
                ]);
                record[5..8].copy_from_slice(&waste.pending.map(|id| id as u32));
                record[8..11].copy_from_slice(&waste.job.map_or([0; 3], |job| {
                    [job.ant as u32, job.scrap as u32, job.since as u32]
                }));
                record[11..].copy_from_slice(&waste.pile.map(|id| id as u32));
                if w.waste_bay_enabled() {
                    let at = BAY_AT + side.index() * BAY_STRIDE;
                    let bay = &mut words[at..at + BAY_STRIDE];
                    bay[..4].copy_from_slice(&[
                        c.waste_work,
                        c.waste_diggers,
                        c.waste_capacity,
                        c.waste_pressure,
                    ]);
                    bay[4..6].copy_from_slice(&c.waste_digger_ids.map(|id| id as u32));
                    bay[6] = waste.job_slot;
                    bay[7..].copy_from_slice(&waste.pile_slots);
                }
            }
            if w.cultivation_enabled() {
                let at = CULTIVATE_AT + side.index() * CULTIVATE_STRIDE;
                let record = &mut words[at..at + CULTIVATE_STRIDE];
                record[..SLOT_COUNT].copy_from_slice(&w.stored_ids(side).map(|v| v as u32));
                record[SLOT_COUNT] = c.gardeners;
                let rows = record[SLOT_COUNT + 1..]
                    .as_chunks_mut::<CULTIVATE_WORDS>()
                    .0;
                rows.fill([0; CULTIVATE_WORDS]);
                if c.gardeners as usize > rows.len() {
                    return 0;
                }
                for (row, job) in rows.iter_mut().zip(w.cultivation(side)) {
                    *row = [
                        job.ant as u32,
                        job.cutting as u32,
                        job.slot,
                        job.bed,
                        job.since as u32,
                    ];
                }
            }
            let store = STORE + side.index() * STORE_STRIDE;
            words[store..store + STORE_STRIDE].copy_from_slice(&[
                c.store_capacity,
                c.store_diggers,
                c.store_work,
                u32::from(c.store_first),
            ]);
            let bed = SECOND_BED + side.index() * SECOND_BED_STRIDE;
            words[bed..bed + SECOND_BED_STRIDE].copy_from_slice(&[
                c.garden_work,
                c.garden_diggers,
                u32::from(c.garden_first),
                u32::from(c.garden_needed),
                c.annex_processed.min(u64::from(u32::MAX)) as u32,
                c.gardeners,
            ]);
            let root = ROOT + side.index() * ROOT_STRIDE;
            words[root..root + ROOT_STRIDE].copy_from_slice(&[
                c.root.departed as u32,
                c.root.sighted as u32,
                c.root.reported as u32,
                c.root.recruited as u32,
                c.root.delivered.min(u64::from(u32::MAX)) as u32,
                u32::from(c.root.closed),
            ]);
            for (i, route) in c.exploration.iter().enumerate() {
                let at = EXPLORATION + (PATCHES * side.index() + i) * ROUTE;
                words[at..at + ROUTE].copy_from_slice(&[
                    route.departed as u32,
                    route.sighted as u32,
                    route.reported as u32,
                    route.recruited as u32,
                    route.delivered as u32,
                    u32::from(route.wear),
                ]);
            }
            let report = REPORTS + REPORT * side.index();
            let remaining = self.expires[side.index()].map_or(0, |end| (end - w.seconds()) as u32);
            words[report..report + REPORT_SUMMARY].copy_from_slice(&[
                remaining,
                c.winged,
                c.queue,
                c.totals.changes as u32,
                c.missed_cuts,
                c.patience,
            ]);
            if w.in_interior() {
                let p = port(side.index() as u32);
                let stored = w.stored(side);
                words[p..p + PORT_STRIDE].fill(0);
                words[p..p + 4].copy_from_slice(&[
                    c.transiting,
                    stored as u32,
                    (stored >> 32) as u32,
                    c.carrying_inside,
                ]);
                if c.transiting as usize > MAX_TRANSIT {
                    return 0;
                }
                let rows = words[p + 4..p + 4 + c.transiting as usize * TRANSIT]
                    .as_chunks_mut::<TRANSIT>()
                    .0;
                for (row, carrier) in rows.iter_mut().zip(w.transit(side)) {
                    let t = carrier.trip;
                    *row = [
                        t.ant as u32,
                        id(t.patch),
                        t.depart as u32,
                        t.arrive as u32,
                        carrier.phase as u32,
                        carrier.since as u32,
                        carrier.slot.unwrap_or(u32::MAX),
                    ];
                }
                rows.sort_unstable_by_key(|r| (r[3], r[0]));
            }
            let mut haulers = [0; PATCHES];
            let shrub = w.home(side);
            let home = STOCK + (PATCHES + side.index()) * STOCK_STRIDE;
            words[home..home + STOCK_STRIDE].copy_from_slice(&[
                shrub.leaves(),
                shrub.leaves(),
                shrub.capacity,
            ]);
            // The private shrub is on the nest bank, off the crossing.
            for (trip, outer) in w.routed_trips(side) {
                let Some(patch) = trip.patch else {
                    if !trip.scout && !trip.carrying(w.seconds() * HZ) {
                        words[home + 1] += 1;
                    }
                    continue;
                };
                if !trip.scout {
                    haulers[patch.index()] += 1;
                    if !trip.carrying(w.seconds() * HZ) {
                        attached[patch.index()] += 1;
                    }
                }
                if n + TRIP > CAPACITY {
                    return 0;
                }
                if outer {
                    let row = (n - HEADER) / TRIP;
                    words[OUTER_RETURN + row / 32] |= 1 << (row % 32);
                }
                words[n..n + TRIP].copy_from_slice(&[
                    side.index() as u32,
                    trip.ant as u32,
                    id(trip.patch),
                    u32::from(trip.scout),
                    trip.depart as u32,
                    trip.arrive as u32,
                ]);
                n += TRIP;
            }
            for patch in Patch::ALL {
                let i = patch.index();
                let at = report + REPORT_SUMMARY + i * PATCH_REPORT;
                let ages = c.cut_at[i].map(|t| {
                    if t == 0 {
                        u8::MAX
                    } else {
                        (w.seconds() - t).min(255) as u8
                    }
                });
                words[CANOPY + i * PLANT + 1 + side.index()] = u32::from_le_bytes(ages);
                let age = c.known_stock[i].map_or(0, |_| (w.seconds() - c.reported_at[i]) as u32);
                words[at..at + PATCH_REPORT].copy_from_slice(&[
                    c.known_stock[i].unwrap_or(u32::MAX),
                    age,
                    haulers[i],
                    c.totals.delivered[i + 1] as u32,
                    if i < w.patches().len() {
                        w.trip_seconds(side, patch) as u32
                    } else {
                        0
                    },
                ]);
            }
        }
        for patch in Patch::ALL {
            let i = patch.index();
            let capacity = w.plant(patch).capacity;
            words[CANOPY + i * PLANT] = (attached[i].min(capacity) * 1000)
                .checked_div(capacity)
                .unwrap_or_default();
            let at = STOCK + i * STOCK_STRIDE;
            words[at..at + STOCK_STRIDE].copy_from_slice(&[
                w.plant(patch).leaves(),
                attached[i],
                capacity,
            ]);
            if w.in_range() && matches!(patch, Patch::Guava | Patch::Vine) {
                let start = CUTS + i / 2 * PIECES;
                let mut ages = [u8::MAX; 4];
                for (rank, &(depart, arrive)) in w.cut_schedule(patch).iter().enumerate() {
                    words[start + rank] = depart as u32;
                    if let Some(age) = w.seconds().checked_sub((depart + arrive) / 2) {
                        ages[rank % 4] = age.min(254) as u8;
                    }
                }
                // Either bank sees exactly the same wounds.
                words[CANOPY + i * PLANT + 1..CANOPY + i * PLANT + 3]
                    .fill(u32::from_le_bytes(ages));
            }
        }
        words[LENGTH] = n as u32;
        n
    }
}
thread_local! {static DRIVER:RefCell<Driver>=RefCell::new(Driver::new(0,0));}

// SAFETY: export names are unique within this dedicated Wasm module. The
// buffer is fixed and the host copies it before requesting another update.
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::new(seed, start));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_frontier(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Frontier));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_range(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Range));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_interior(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Interior));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_wilds(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Wilds));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_rival(seed: u32, start: u32, leave_one: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Rival(leave_one != 0)));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn bare_piper(side: u32) -> u32 {
    DRIVER.with_borrow(|d| {
        Side::ALL
            .get(side as usize)
            .map_or(0, |&s| d.world.bare_piper(s) as u32)
    })
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_search(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Search));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn missed(side: u32) -> u32 {
    DRIVER.with_borrow(|d| {
        Side::ALL
            .get(side as usize)
            .map_or(0, |&s| d.world.search_miss(s) as u32)
    })
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_waste_bay(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::WasteBay));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_lush_waste_bay(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::LushWasteBay));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_canopy(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Canopy));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_lush_canopy(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::LushCanopy));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_lush_sanitation(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::LushSanitation));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_sanitation(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Sanitation));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_cultivation(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Cultivation));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_visits(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Visits));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_lush(seed: u32, start: u32) -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::start(seed, start, Scenario::Lush));
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn begin_fork() -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::fork());
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn start_race() {
    DRIVER.with_borrow_mut(Driver::start_race);
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn prefer(side: u32, patch: u32, seconds: u32) {
    if side > 1 || patch > PATCHES as u32 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        d.prefer(
            Side::ALL[side as usize],
            patch.checked_sub(1).map(|i| Patch::ALL[i as usize]),
            seconds,
        )
    });
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn dig(side: u32, allowed: u32) {
    if side > 1 || allowed > 1 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        if d.race.is_none() {
            d.world
                .allow_digging(Side::ALL[side as usize], allowed == 1);
        }
    });
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn favor_store(side: u32, first: u32) {
    if side > 1 || first > 1 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        if d.race.is_none() {
            d.world.favor_store(Side::ALL[side as usize], first == 1);
        }
    });
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn favor_garden(side: u32, first: u32) {
    if side > 1 || first > 1 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        if d.race.is_none() {
            d.world.favor_garden(Side::ALL[side as usize], first == 1);
        }
    });
}
/// Used by the headless comparison to isolate the second bed.
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn allow_annex(side: u32, allowed: u32) {
    if side > 1 || allowed > 1 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        if d.race.is_none() {
            d.world.allow_annex(Side::ALL[side as usize], allowed == 1);
        }
    });
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn close_soil(side: u32, closed: u32) {
    if side > 1 || closed > 1 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        if d.race.is_none() {
            d.world.close_soil(Side::ALL[side as usize], closed == 1);
        }
    });
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn advance(seconds: u32) -> usize {
    DRIVER.with_borrow_mut(|d| {
        d.advance(seconds.min(60));
        d.snapshot()
    })
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn buffer() -> *const u32 {
    DRIVER.with_borrow(|d| d.words.as_ptr())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn return_reservations_follow_trips_across_packet_reordering() {
        use std::collections::BTreeMap;
        let mut driver = Driver::start(2027, 930, Scenario::WasteBay);
        let mut reservations = BTreeMap::new();
        let mut moved_outer = [false; 2];
        for _ in 0..410 {
            driver.advance(1);
            // Reused memory must never leave a bit on an unrelated trip.
            driver.words[OUTER_RETURN..HEADER].fill(u32::MAX);
            let n = driver.snapshot();
            let data = &driver.words[..n];
            assert!(valid(data));
            let rows = data[HEADER..].as_chunks::<TRIP>().0;
            for (row, &[side, id, _, _, depart, _]) in rows.iter().enumerate() {
                let outer = outer_return(data, row);
                let bank = side as usize;
                assert_eq!(
                    outer,
                    driver.world.outer_return(Side::ALL[bank], id as AntId)
                );
                if let Some((before, previous)) =
                    reservations.insert((side, id, depart), (outer, row))
                {
                    assert_eq!(before, outer);
                    moved_outer[bank] |= outer && previous != row;
                }
            }
            let end = rows.len();
            if end < MAX_TRIPS {
                let mut bad = data.to_vec();
                bad[OUTER_RETURN + end / 32] |= 1 << (end % 32);
                assert!(!valid(&bad));
            }
        }
        assert_eq!(moved_outer, [true, true]);
        let mut old = Driver::start(2027, 1162, Scenario::Canopy);
        let n = old.snapshot();
        assert!(valid(&old.words[..n]));
        old.words[OUTER_RETURN] = 1;
        assert!(!valid(&old.words[..n]));
    }

    #[test]
    fn cacao_orders_wait_for_each_colonys_own_report() {
        let mut d = Driver::start(2027, 1470, Scenario::Canopy);
        let site = SITES + 2 * SITE_STRIDE;
        let report = REPORTS + REPORT_SUMMARY + Patch::Cacao.index() * PATCH_REPORT;
        let n = d.snapshot();
        assert!(valid(&d.words[..n]));
        assert_eq!(&d.words[site..site + SITE_STRIDE], &[0; 4]);
        d.advance(1);
        let n = d.snapshot();
        assert!(valid(&d.words[..n]));
        assert_eq!(
            &d.words[site..site + SITE_STRIDE],
            &[1, 8, 99, 3_044_999_028]
        );
        for offset in [CANOPY_ROUTE, site - SITE_STRIDE, site + 3] {
            let mut damaged = d.words[..n].to_vec();
            damaged[offset] = 0;
            if offset == site - SITE_STRIDE {
                damaged[offset..site].fill(0);
            }
            assert!(!valid(&damaged));
        }
        d.advance(86);
        d.snapshot();
        assert_eq!(d.words[report], 152);
        assert_eq!(d.words[report + REPORT], u32::MAX);
        d.prefer(Side::East, Some(Patch::Heliconia), 60);
        for side in Side::ALL {
            d.prefer(side, Some(Patch::Cacao), 1);
        }
        d.snapshot();
        assert_eq!((d.words[REPORTS], d.words[REPORTS + REPORT]), (1, 60));
        assert_eq!(d.world.census(Side::West).preference, Some(Patch::Cacao));
        assert_eq!(
            d.world.census(Side::East).preference,
            Some(Patch::Heliconia)
        );
        d.advance(10);
        d.prefer(Side::East, Some(Patch::Cacao), 0);
        assert_eq!(d.world.census(Side::West).preference, None);
        assert_eq!(d.world.census(Side::East).preference, Some(Patch::Cacao));
    }

    #[test]
    fn the_first_cacao_load_stays_in_transit_until_deposited() {
        let mut d = Driver::start(2027, 1644, Scenario::Canopy);
        let stock = STOCK + Patch::Cacao.index() * STOCK_STRIDE;
        let row = EXPLORATION + Patch::Cacao.index() * ROUTE;
        d.snapshot();
        assert_eq!(&d.words[stock..stock + STOCK_STRIDE], &[95, 151, 152]);
        d.advance(85);
        for second in 1730..=1735 {
            d.advance(1);
            let n = d.snapshot();
            let data = &d.words[..n];
            assert!(valid(data));
            let phase = match second {
                1730..=1732 => DESCEND,
                1733..=1734 => STORE_DROP,
                _ => ant_protocol::snapshot::RETURN,
            };
            assert!(
                passengers(data, 0)
                    .iter()
                    .any(|p| p[..5] == [51, 7, 1558, 1730, phase])
            );
            let delivery = if second == 1735 { 1735 } else { 0 };
            assert_eq!(&data[row..row + 5], &[1471, 1514, 1557, 1558, delivery]);
        }
        let mut loaded = Driver::start(2027, 1735, Scenario::Canopy);
        let n = loaded.snapshot();
        assert_eq!(d.words[..n], loaded.words[..n]);
        for scenario in [Scenario::LushCanopy, Scenario::Sanitation] {
            let mut control = Driver::start(2027, 3600, scenario);
            let n = control.snapshot();
            assert!(valid(&control.words[..n]));
            assert_eq!(&control.words[stock..stock + STOCK_STRIDE], &[0; 3]);
        }
    }

    #[test]
    fn diggers_open_real_places_before_the_first_bay_deposit() {
        assert_eq!(
            (VERSION, CANOPY_ROUTE, WASTE_BAY, BAY_AT, BAY_STRIDE, HEADER),
            (19, 2522, 2523, 2524, 19, 2570)
        );
        let mut d = Driver::start(2027, 2182, Scenario::LushWasteBay);
        let mut last = 0;
        for t in 2183..=2703 {
            d.advance(1);
            let n = d.snapshot();
            let data = &d.words[..n];
            assert!(valid(data), "invalid bay at {t}");
            let w = sanitation(data, 0);
            assert_eq!(w.work, last + w.crew);
            last = w.work;
            assert_eq!(w.capacity, if t < 2344 { 8 } else { 12 });
            assert_eq!(w.pressure, if t < 2218 { 1 } else { 2 });
            if t == 2218 {
                assert_eq!(w.digger_ids, [23, 24]);
            }
            if t == 2344 {
                assert_eq!((w.work, w.digger_ids, w.job_slot), (240, [16, 0], 0));
            }
            if (2345..2361).contains(&t) {
                assert_eq!((w.ant, w.scrap, w.job_slot), (16, 53, 9));
                assert_eq!(w.delivered, if t < 2353 { 52 } else { 53 });
            }
            assert_eq!(
                w.pile
                    .iter()
                    .position(|&id| id == 53)
                    .map(|i| w.pile_slots[i]),
                (2353..2703).contains(&t).then_some(9)
            );
            if t == 2703 {
                assert_eq!((w.composted, w.pile[0]), (53, 54));
            }
            if [2344, 2345, 2353, 2359, 2703].contains(&t) {
                let mut cold = Driver::start(2027, t, Scenario::LushWasteBay);
                let len = cold.snapshot();
                assert_eq!(data, &cold.words[..len]);
            }
        }
    }

    #[test]
    fn reject_early_capacity_duplicate_places_and_overbooked_diggers() {
        let mut d = Driver::start(2027, 2218, Scenario::LushWasteBay);
        let reject = |d: &mut Driver, offset, value| {
            let n = d.snapshot();
            let mut packet = d.words[..n].to_vec();
            assert!(valid(&packet));
            packet[offset] = value;
            assert!(!valid(&packet), "accepted {offset}={value}");
        };
        reject(&mut d, WASTE_BAY, 0);
        reject(&mut d, CANOPY_ROUTE, 0);
        reject(&mut d, BAY_AT + 2, 12);
        reject(&mut d, BAY_AT + 3, 1);
        reject(&mut d, BAY_AT + 5, 23);
        reject(&mut d, BAY_AT + 7, 9);
        reject(&mut d, BAY_AT + 8, 2);
        reject(&mut d, DIG + 1, 1);
        reject(&mut d, STORE + 1, u32::MAX);
        d.advance(127);
        reject(&mut d, BAY_AT + 6, 8);
        reject(&mut d, BAY_AT + 6, 13);
        reject(&mut d, BAY_AT + 2, 8);
        d.advance(8);
        reject(&mut d, BAY_AT + 6, 1);
        reject(&mut d, BAY_AT + 15, 0);
        reject(&mut d, BAY_AT + 16, 11);
        let mut old = Driver::start(2027, 2353, Scenario::LushCanopy);
        reject(&mut old, BAY_AT + 2, 8);
    }

    #[test]
    fn no_new_waste_places_when_work_is_paused_or_demand_is_low() {
        let mut paused = Driver::start(2027, 2217, Scenario::LushWasteBay);
        paused.world.allow_digging(Side::West, false);
        paused.advance(481);
        let n = paused.snapshot();
        assert!(valid(&paused.words[..n]));
        let w = sanitation(&paused.words, 0);
        assert_eq!((w.capacity, w.pressure, w.work, w.crumbled), (8, 2, 0, 1));
        paused.world.allow_digging(Side::West, true);
        paused.advance(180);
        let n = paused.snapshot();
        assert!(valid(&paused.words[..n]));
        assert_eq!(sanitation(&paused.words, 0).capacity, 12);
        let mut ordinary = Driver::start(2027, 3600, Scenario::WasteBay);
        let n = ordinary.snapshot();
        assert!(valid(&ordinary.words[..n]));
        for side in [0, 1] {
            let w = sanitation(&ordinary.words, side);
            assert_eq!((w.capacity, w.work, w.crew, w.crumbled), (8, 0, 0, 0));
        }
    }

    #[test]
    fn waste_is_reserved_then_carried_then_composted_once() {
        assert_eq!(
            (VERSION, SANITATION_AT, SANITATION_STRIDE, HEADER),
            (19, 2476, 23, 2570)
        );
        let mut driver = Driver::start(2027, 151, Scenario::Sanitation);
        for t in 152..=206 {
            driver.advance(1);
            let n = driver.snapshot();
            let data = &driver.words[..n];
            assert!(valid(data), "at {t}");
            let s = sanitation(data, 0);
            let crew = (154..170).contains(&t);
            assert_eq!(
                (s.ant, s.scrap, s.since),
                if crew { (25, 1, 154) } else { (0, 0, 0) }
            );
            assert_eq!(s.generated, u32::from(t >= 153));
            assert_eq!(s.pending[0], u32::from((153..155).contains(&t)));
            assert_eq!(s.pile[0], u32::from((162..205).contains(&t)));
            assert_eq!(s.next_compost, 205 * s.pile[0]);
            assert_eq!(s.delivered, u32::from(t >= 162));
            assert_eq!(s.composted, u32::from(t >= 205));
        }
    }

    #[test]
    fn reject_waste_duplicates_lost_scraps_and_double_bookings() {
        let mut driver = Driver::start(2027, 154, Scenario::Sanitation);
        let mut conflicts = 0;
        for t in 154..=169 {
            let n = driver.snapshot();
            let data = &driver.words[..n];
            assert!(valid(data));
            let w = sanitation(data, 0);
            let at = SANITATION_AT;
            let reject = |idx, value| {
                let mut altered = data.to_vec();
                altered[idx] = value;
                assert!(!valid(&altered), "accepted {idx}={value} at {t}");
            };
            reject(SANITATION, 0);
            reject(CULTIVATION, 0);
            reject(at + 3, u32::MAX);
            reject(at + 8, 0);
            reject(at + 9, 0);
            reject(at + 10, t + 1);
            reject(at + 5, 1 - w.pending[0]);
            reject(at + 11, 1 - w.pile[0]);
            reject(at + 4, t);
            for (i, other) in [
                cultivation(data, 0).first().map(|r| r[0]),
                visits(data, 0).iter().find(|r| r[0] > 0).map(|r| r[0]),
                passengers(data, 0).first().map(|r| r[0]),
                data[HEADER..]
                    .as_chunks::<TRIP>()
                    .0
                    .iter()
                    .find(|r| r[0] == 0)
                    .map(|r| r[1]),
            ]
            .into_iter()
            .enumerate()
            {
                if let Some(id) = other {
                    reject(at + 8, id);
                    conflicts |= 1 << i;
                }
            }
            driver.advance(1);
        }
        assert_eq!(conflicts, 15);
    }

    #[test]
    fn an_overloaded_heap_reopens_in_the_worker_snapshot() {
        let mut driver = Driver::start(2027, 2697, Scenario::LushSanitation);
        for t in 2698..=2711 {
            driver.advance(1);
            let n = driver.snapshot();
            let data = &driver.words[..n];
            assert!(valid(data));
            let w = sanitation(data, 0);
            assert_eq!(w.crumbled, 1);
            if t < 2703 {
                assert_eq!(w.ant, 0);
                assert!(w.pending.iter().chain(&w.pile[..8]).all(|&v| v != 0));
            } else {
                assert_eq!(w.since, 2703);
                assert_eq!(w.pile[7], if t < 2711 { 0 } else { w.scrap });
            }
        }
    }

    #[test]
    fn following_a_cutting_survives_slot_reuse_and_only_pays_at_the_comb() {
        assert_eq!(
            (CULTIVATION, CULTIVATE_STRIDE, SANITATION),
            (2300, 87, 2475)
        );
        let mut driver = Driver::start(2027, 75, Scenario::Cultivation);
        let mut reused = false;
        for t in 76..=85 {
            driver.advance(1);
            let n = driver.snapshot();
            let frame = &driver.words[..n];
            assert!(valid(frame), "bad packet at {t}");
            let job = cultivation(frame, 0).iter().find(|r| r[1] == 1);
            assert_eq!(
                job.copied(),
                (77..85).contains(&t).then_some([19, 1, 0, 0, 77])
            );
            assert_eq!(stored_ids(frame, 0)[0] == 1, t < 78);
            reused |= job.is_some() && stored_ids(frame, 0)[0] > 1;
            assert_eq!(frame[PROCESSED], u32::from(t >= 82) + u32::from(t >= 84));
        }
        assert!(reused);
    }

    #[test]
    fn cultivation_rejects_phantom_pickups_and_conflicting_workers() {
        let mut driver = Driver::start(2027, 77, Scenario::Cultivation);
        let n = driver.snapshot();
        let data = &driver.words[..n];
        assert!(valid(data));
        let count = CULTIVATE_AT + SLOT_COUNT;
        let job = count + 1;
        let Some(&[visit, ..]) = visits(data, 0).iter().find(|r| r[0] != 0) else {
            panic!("missing nurse")
        };
        let transit = passengers(data, 0)[0][0];
        let Some(&[_, forager, ..]) = data[HEADER..]
            .as_chunks::<TRIP>()
            .0
            .iter()
            .find(|r| r[0] == 0)
        else {
            panic!("missing forager")
        };
        for (at, invalid) in [
            (CULTIVATION, 0),
            (VISITS, 0),
            (count, u32::MAX),
            (CULTIVATE_AT, 0),
            (job, visit),
            (job, transit),
            (job, forager),
            (job + 1, 2),
            (job + 2, 1),
            (job + 3, 1),
            (job + 4, 78),
            (job + 5, 1),
            (PROCESSED, 1),
        ] {
            let mut broken = data.to_vec();
            broken[at] = invalid;
            assert!(!valid(&broken), "accepted {invalid} at {at}");
        }
    }

    #[test]
    fn beds_and_real_nurse_ids_track_each_second_through_emergence() {
        assert_eq!(
            (BROOD_AT, BROOD_STRIDE, VISITS, CULTIVATION),
            (2183, 18, 2219, 2300)
        );
        let mut driver = Driver::start(2027, 0, Scenario::Wilds);
        let mut previous = [[0u32; BROOD_BEDS]; 2];
        let mut emerged = [[0u64; 3]; 2];
        for t in 1..=7200 {
            driver.advance(1);
            let n = driver.snapshot();
            let packet = &driver.words[..n];
            assert!(valid(packet), "second {t}");
            for side in Side::ALL {
                let i = side.index();
                let c = driver.world.census(side);
                let start = BROOD_AT + i * BROOD_STRIDE;
                let (beds, roster) = packet[start..start + BROOD_STRIDE].split_at(BROOD_BEDS);
                let (assigned, padding) = roster.split_at(c.nurses as usize);
                assert!(padding.iter().all(|&id| id == 0));
                assert!(assigned.windows(2).all(|pair| pair[0] < pair[1]));
                for &id in assigned {
                    assert_eq!(driver.world.task(side, u64::from(id)), Some(Task::Nurse));
                }
                let mut treated = 0;
                let mut prior_count = 0;
                for (&old, &new) in previous[i].iter().zip(beds) {
                    if old == 0 {
                        assert_eq!(new & 255, 0);
                        continue;
                    }
                    prior_count += 1;
                    if old == new {
                        continue;
                    }
                    treated += 1;
                    if new & 255 == 0 {
                        // A new egg may immediately reuse the vacated bed.
                        assert_eq!((old & 255) + 1, BROOD_CARE);
                        emerged[i][(old >> 8) as usize - 1] += 1;
                    } else {
                        assert_eq!(new, old + 1);
                    }
                }
                assert_eq!(treated, prior_count.min(c.nurses * NURSE_LOAD));
                let totals = c.totals;
                assert_eq!(
                    emerged[i],
                    [totals.worker_births, totals.soldier_births, totals.alates]
                );
                previous[i].copy_from_slice(beds);
            }
        }
        for counts in emerged {
            assert!(counts.into_iter().all(|count| count > 0));
        }
        let mut reload = Driver::start(2027, 7200, Scenario::Wilds);
        reload.snapshot();
        assert_eq!(
            driver.words[BROOD_AT..HEADER],
            reload.words[BROOD_AT..HEADER]
        );
    }

    #[test]
    fn visits_report_real_workers_and_credit_only_prior_occupants() {
        let mut d = Driver::start(2027, 0, Scenario::Visits);
        let mut old = [[0u32; BROOD_BEDS]; 2];
        let mut wing = false;
        let mut reused = false;
        for t in 1..=7200 {
            d.advance(1);
            let len = d.snapshot();
            let packet = &d.words[..len];
            assert!(valid(packet), "rejected nurse snapshot at {t}");
            for side in Side::ALL {
                let i = side.index();
                let c = d.world.census(side);
                let rows = visits(packet, i as u32);
                let start = BROOD_AT + i * BROOD_STRIDE;
                let mask = credited(packet, i as u32);
                assert_eq!(rows.iter().filter(|r| r[0] != 0).count(), c.nurses as usize);
                for (slot, &[id, phase, since]) in rows.iter().enumerate() {
                    let before = old[i][slot];
                    let now = packet[start + slot];
                    if id != 0 {
                        let Some(Task::Visit(job)) = d.world.task(side, id.into()) else {
                            panic!("no task for nurse {id}")
                        };
                        assert_eq!(
                            (job.slot as usize, job.phase as u32, job.since as u32),
                            (slot, phase, since)
                        );
                    }
                    if mask & (1 << slot) != 0 {
                        assert_ne!(before, 0);
                        if (before & 255) + 1 == BROOD_CARE {
                            assert_eq!(phase, WALK_BACK);
                            assert_eq!(now & 255, 0);
                        } else {
                            assert_eq!(phase, TEND);
                            assert_eq!(now, before + 1);
                        }
                    } else if before == 0 {
                        assert_eq!(now & 255, 0);
                    } else {
                        assert_eq!(now, before);
                    }
                    if !wing
                        && slot >= NURSERY_LIMIT as usize
                        && phase == WALK_TO_BED
                        && t == since + 2
                    {
                        let mut reload = Driver::start(2027, t, Scenario::Visits);
                        let n = reload.snapshot();
                        assert_eq!(packet, &reload.words[..n]);
                        wing = true;
                    }
                    if now != 0 && phase == WALK_BACK {
                        // A replacement may appear during the return journey.
                        assert_eq!(now & 255, 0);
                        reused = true;
                    }
                    old[i][slot] = now;
                }
            }
        }
        assert!(wing && reused);
    }

    #[test]
    fn reject_invalid_visits_and_conflicting_assignments() {
        let mut d = Driver::start(2027, 75, Scenario::Visits);
        let len = d.snapshot();
        let packet = &d.words[..len];
        assert!(valid(packet));
        let first = VISIT_AT + 1;
        let id = packet[first];
        assert_ne!(id, 0);
        assert_eq!(packet[first + 1], TEND);
        let invalid = |at, value| {
            let mut copy = packet.to_vec();
            copy[at] = value;
            assert!(!valid(&copy), "accepted {at} = {value}");
        };
        invalid(VISITS, 0);
        invalid(VISITS, 2);
        invalid(VISIT_AT, packet[VISIT_AT] ^ 1);
        invalid(first, 0);
        invalid(first, u32::MAX);
        invalid(first + 1, 5);
        invalid(first + 1, WALK_TO_BED);
        invalid(first + 2, 76);
        invalid(first + VISIT_WORDS, id);
        invalid(BROOD_AT + BROOD_BEDS, id);
        let mut no_wing = packet.to_vec();
        let last = VISIT_AT + VISIT_STRIDE;
        no_wing[last - 3..last].copy_from_slice(&[1, WALK_BACK, 74]);
        assert!(!valid(&no_wing));
        let Some(trip) = packet[HEADER..]
            .as_chunks::<TRIP>()
            .0
            .iter()
            .find(|tr| tr[0] == 0)
        else {
            panic!("missing West trip")
        };
        invalid(first, trip[1]);
        assert_ne!(packet[PORT], 0);
        invalid(first, packet[PORT + 4]);
    }

    #[test]
    fn malformed_beds_and_conflicting_nurse_assignments_are_rejected() {
        let mut d = Driver::start(2027, 75, Scenario::Wilds);
        let len = d.snapshot();
        let packet = &d.words[..len];
        assert!(valid(packet));
        let nurse = BROOD_AT + BROOD_BEDS;
        assert_ne!(packet[BROOD_AT], 0);
        assert_ne!(packet[nurse], 0);
        let invalid = |edits: &[(usize, u32)]| {
            let mut copy = packet.to_vec();
            for &(i, value) in edits {
                copy[i] = value;
            }
            assert!(!valid(&copy), "accepted {edits:?}");
        };
        invalid(&[(BROOD_AT, 1)]);
        invalid(&[(BROOD_AT, 4 << 8)]);
        invalid(&[(BROOD_AT, (1 << 8) | BROOD_CARE)]);
        invalid(&[(BROOD_AT, 0)]);
        invalid(&[(BROOD_AT + BROOD_BEDS - 1, 1 << 8), (BROOD_AT, 0)]);
        invalid(&[(DIG, 0)]);
        invalid(&[(DIG, NURSERY_BEDS)]);
        invalid(&[(DIG + 2, u32::MAX)]);
        invalid(&[(nurse, 0), (nurse + 1, packet[nurse])]);
        invalid(&[(nurse + 1, packet[nurse])]);
        invalid(&[(nurse, u32::MAX)]);
        assert!(packet[PORT] > 0);
        invalid(&[(PORT + 4, packet[nurse])]);
        let west = packet[HEADER..]
            .as_chunks::<TRIP>()
            .0
            .iter()
            .position(|r| r[0] == 0);
        let Some(index) = west else {
            panic!("expected an active West trip")
        };
        invalid(&[(HEADER + index * TRIP + 1, packet[nurse])]);

        let mut open = Driver::start(2027, 2040, Scenario::Wilds);
        let n = open.snapshot();
        assert!(valid(&open.words[..n]));
        assert_ne!(open.words[WING_WORK_AT + 2], 0);
        open.words[WING_WORK_AT + 2] = 0;
        assert!(!valid(&open.words[..n]));

        for scenario in [
            Scenario::Classic,
            Scenario::Frontier,
            Scenario::Range,
            Scenario::Interior,
        ] {
            let mut old = Driver::start(2027, 75, scenario);
            let n = old.snapshot();
            assert!(valid(&old.words[..n]));
            assert!(old.words[BROOD_AT..HEADER].iter().all(|&v| v == 0));
            old.words[BROOD_AT] = 1 << 8;
            assert!(!valid(&old.words[..n]));
        }
    }

    #[test]
    fn interior_packet_is_a_snapshot_not_a_replay_queue() {
        let mut driver = Driver::start(2027, 0, Scenario::Interior);
        for end in [71, 75, 76, 78, 81, 299, 1925] {
            while driver.world.seconds() < end {
                driver.advance((end - driver.world.seconds()).min(8) as u32);
            }
            let n = driver.snapshot();
            let packet = &driver.words[..n];
            assert!(valid(packet));
            let mut direct = Driver::start(2027, end as u32, Scenario::Interior);
            let m = direct.snapshot();
            assert_eq!(packet, &direct.words[..m]);
            for side in [0, 1] {
                let p = port(side);
                assert_eq!(
                    packet[p + 1].count_ones() + packet[p + 2].count_ones(),
                    packet[REPORTS + side as usize * REPORT + 2]
                );
                assert_eq!(
                    packet[p + 3] as usize,
                    passengers(packet, side)
                        .iter()
                        .filter(|r| r[4] != ant_protocol::snapshot::RETURN)
                        .count()
                );
            }
            if end == 75 {
                assert_eq!(packet[8], 0);
                assert_eq!(passengers(packet, 0)[0], [2, 1, 25, 71, STORE_DROP, 74, 0]);
                assert_eq!(passengers(packet, 0)[1][4], WAIT);
            } else if end == 76 {
                assert_eq!((packet[8], packet[PORT + 1], packet[PROCESSED]), (1, 1, 0));
            }
        }
    }

    #[test]
    fn closing_the_soil_path_does_not_reroute_active_trips() {
        let read = || {
            advance(0);
            DRIVER.with_borrow(|d| d.words[..d.words[LENGTH] as usize].to_vec())
        };
        begin_frontier(2027, 710);
        let mut before = read();
        assert!(
            before[HEADER..]
                .as_chunks::<TRIP>()
                .0
                .iter()
                .any(|r| r[0] == 0 && r[2] == 4 && r[5] - r[4] == 104)
        );
        close_soil(0, 1);
        close_soil(2, 1);
        close_soil(0, 2);
        before[ROOT + 5] = 1;
        assert_eq!(read(), before);
        close_soil(0, 0);
        before[ROOT + 5] = 0;
        assert_eq!(read(), before);
        begin(2027, 710);
        let classic = read();
        close_soil(0, 1);
        assert_eq!(read(), classic);
    }

    #[test]
    fn priority_changes_only_the_selected_flag_until_the_next_tick() {
        let read = || {
            advance(0);
            DRIVER.with_borrow(|d| d.words[..d.words[LENGTH] as usize].to_vec())
        };
        begin_frontier(2027, 183);
        dig(1, 0);
        let mut expected = read();
        let preference = STORE + STORE_STRIDE + 3;
        assert_eq!(expected[preference], 0);
        expected[preference] = 1;
        favor_store(1, 1);
        favor_store(1, 2);
        favor_store(2, 1);
        assert_eq!(read(), expected);
        favor_store(1, 0);
        expected[preference] = 0;
        assert_eq!(read(), expected);
        begin(2027, 183);
        let before = read();
        favor_store(1, 1);
        assert_eq!(read(), before);
    }

    #[test]
    fn digging_orders_are_local_and_do_not_advance_the_clock() {
        begin_frontier(2027, 0);
        dig(0, 0);
        for _ in 0..10 {
            advance(60);
        }
        let read = || {
            DRIVER.with_borrow(|d| {
                assert!(valid(&d.words[..d.words[LENGTH] as usize]));
                (d.words[SECONDS], d.words[DIG..STORE].to_vec())
            })
        };
        let (time, before) = read();
        assert_eq!(&before[..DIG_STRIDE], &[NURSERY_INITIAL, 0, 0, 0]);
        assert!(before[DIG_STRIDE] > NURSERY_INITIAL);
        dig(0, 2);
        dig(2, 0);
        advance(0);
        assert_eq!(read(), (time, before.clone()));
        dig(0, 1);
        advance(0);
        let (now, resumed) = read();
        assert_eq!(time, now);
        assert_eq!(resumed[3], 1);
        assert_eq!(resumed[2], 0);
        assert_eq!(before[DIG_STRIDE..], resumed[DIG_STRIDE..]);
        for _ in 0..10 {
            advance(60);
        }
        assert!(read().1[0] > NURSERY_INITIAL);
        begin(2027, 0);
        dig(0, 1);
        advance(0);
        assert_eq!(&read().1[..DIG_STRIDE], &[NURSERY_LIMIT, 0, 0, 0]);
    }

    #[test]
    fn an_unreported_glade_cannot_replace_a_timed_order() {
        let mut d = Driver::start(2027, 32, Scenario::Frontier);
        d.prefer(Side::West, Some(Patch::Guava), 60);
        d.advance(10);
        d.prefer(Side::West, Some(Patch::Heliconia), 1);
        d.snapshot();
        assert_eq!(d.words[REPORTS], 50);
        assert_eq!(d.world.census(Side::West).preference, Some(Patch::Guava));
        assert_eq!(
            d.words[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1],
            104
        );
        let mut classic = Driver::new(2027, 1100);
        classic.snapshot();
        assert_eq!(
            classic.words[REPORTS + REPORT_SUMMARY + 4 * PATCH_REPORT - 1],
            0
        );
    }

    #[test]
    fn canopy_remembers_real_cuts_across_batched_advances() {
        let mut d = Driver::new(2027, 0);
        let ages = |d: &Driver| d.words[CANOPY + PLANT * 2 + 1].to_le_bytes();
        // The first scout has sampled Vine by second 24. No claim yet.
        d.advance(24);
        d.snapshot();
        assert_eq!(ages(&d), [255; 4]);
        d.advance(1043);
        d.snapshot();
        let slot = cut_section(1028);
        assert!(ages(&d)[slot] >= 4);
        d.advance(1);
        d.snapshot();
        assert_eq!(ages(&d)[slot], 0);
        d.advance(3);
        d.snapshot();
        assert_eq!(ages(&d)[slot], 3);
        let mut loaded = Driver::new(2027, 1071);
        loaded.snapshot();
        assert_eq!(d.words[CANOPY..HEADER], loaded.words[CANOPY..HEADER]);
    }

    #[test]
    fn an_order_lasts_exactly_sixty_planning_steps_then_releases_the_trail() {
        let mut d = Driver::new(29, 1066);
        let mut manual = d.world.clone();
        manual.order(Order::Prefer(Side::West, Some(Patch::Guava)));
        d.prefer(Side::West, Some(Patch::Guava), 60);
        d.advance(0);
        d.snapshot();
        assert_eq!(d.words[REPORTS], 60);
        for _ in 0..59 {
            manual.advance_second();
        }
        d.advance(59);
        d.snapshot();
        assert_eq!(d.words[REPORTS], 1);
        assert_eq!(manual, d.world);
        manual.advance_second();
        manual.order(Order::Prefer(Side::West, None));
        d.advance(1);
        d.snapshot();
        assert_eq!(d.words[REPORTS], 0);
        assert_eq!(manual, d.world);
    }

    #[test]
    fn new_orders_supersede_their_own_deadlines_only() {
        let mut d = Driver::new(29, 1066);
        d.prefer(Side::West, Some(Patch::Guava), 60);
        d.prefer(Side::East, Some(Patch::Vine), 60);
        d.advance(20);
        d.prefer(Side::West, Some(Patch::Cecropia), 60);
        d.advance(40);
        d.snapshot();
        assert_eq!(d.words[REPORTS], 20);
        assert_eq!(d.words[REPORTS + REPORT], 0);
        assert_eq!(d.world.census(Side::East).preference, None);
        assert_eq!(d.world.census(Side::West).preference, Some(Patch::Cecropia));
        d.prefer(Side::West, Some(Patch::Guava), 0);
        d.advance(20);
        assert_eq!(d.world.census(Side::West).preference, Some(Patch::Guava));
        d.prefer(Side::West, Some(Patch::Vine), 60);
        d.prefer(Side::West, None, 60);
        d.snapshot();
        assert_eq!(d.words[REPORTS], 0);
        assert_eq!(d.world.census(Side::West).preference, None);
    }

    #[test]
    fn reports_require_a_returning_scout_and_do_not_track_unseen_cuts() {
        let mut d = Driver::new(2027, 0);
        let first = REPORTS + REPORT_SUMMARY;
        let initial = d.world.plant(Patch::Guava).leaves();
        d.snapshot();
        assert_eq!(d.words[first], u32::MAX);
        for _ in 0..60 {
            d.advance(1);
            d.snapshot();
            if d.words[first] != u32::MAX {
                break;
            }
        }
        assert_eq!(d.words[first], initial);
        assert_eq!(d.words[first + 1], 0);
        d.prefer(Side::West, Some(Patch::Guava), 60);
        d.advance(30);
        d.snapshot();
        assert_eq!(d.words[first], initial);
        assert_eq!(d.words[first + 1], 30);
        assert!(d.world.plant(Patch::Guava).leaves() < initial);
        assert_eq!(
            d.words[first + 2],
            d.world.plant(Patch::Guava).claims[0] as u32
        );
        assert_eq!(d.words[first + 4], 46);
        assert_eq!(d.words[first + REPORT + 4], 80);
    }

    #[test]
    fn each_race_can_be_won_with_a_single_timed_order() {
        // Seed 24 also distinguishes a temporary order from a standing one.
        for (seed, start, patch, duration, time, mask) in [
            (29, 1066, None, 0, 1272, 2),
            (29, 1066, Some(Patch::Guava), 60, 1236, 1),
            (24, 540, None, 0, 846, 2),
            (24, 540, Some(Patch::Vine), 60, 936, 1),
            (24, 540, Some(Patch::Vine), 0, 1026, 2),
            (43, 540, None, 0, 1224, 2),
            (43, 540, Some(Patch::Cecropia), 60, 1098, 1),
        ] {
            let mut d = Driver::new(seed, start);
            d.start_race();
            d.prefer(Side::East, Some(Patch::Vine), 60);
            assert_eq!(d.world.census(Side::East).preference, None);
            d.prefer(Side::West, patch, duration);
            d.advance(time - start - 1);
            d.snapshot();
            assert_eq!(d.words[RACE_WINNER], 0);
            d.advance(1);
            d.snapshot();
            assert_eq!(d.words[RACE_WINNER], mask);
            d.advance(600);
            d.snapshot();
            assert_eq!(d.words[RACE_WINNER], mask);
        }
    }

    #[test]
    fn fast_forward_keeps_both_flights_on_a_tied_second() {
        let mut d = Driver::new(2027, 840);
        d.start_race();
        d.advance(60);
        d.snapshot();
        assert_eq!(d.words[RACE_WINNER], 3);
        // A fresh race ignores earlier launches and removes any East override.
        let mut d = Driver::new(2027, 900);
        d.prefer(Side::East, Some(Patch::Guava), 60);
        d.start_race();
        d.snapshot();
        assert_eq!(d.world.census(Side::East).preference, None);
        assert_eq!(d.words[REPORTS + REPORT], 0);
        assert_eq!(d.words[RACE_WINNER], 0);
    }

    #[test]
    fn fork_scout_arrives_before_the_new_carriers_leave() {
        let mut d = Driver::fork();
        let w = &mut d.world;
        assert_eq!(w.census(Side::West).target, Some(Patch::Cecropia));
        assert!(
            w.trips(Side::West)
                .any(|t| t.scout && t.ant == 64 && t.arrive == 1931)
        );
        for _ in 0..9 {
            w.advance_second();
        }
        assert_eq!(w.census(Side::West).target, Some(Patch::Guava));
        w.advance_second();
        assert!(w.trips(Side::West).any(|t| t.ant == 79 && t.arrive == 1978));
    }
    #[test]
    fn compare_live_trips_to_the_headless_world() {
        let mut driver = Driver::new(2027, 0);
        let mut w = World::new(Settings::default()).with_scout_detours();
        for sec in 1..=1200 {
            for _ in 0..HZ {
                w.step();
            }
            driver.world.advance_second();
            let size = driver.snapshot();
            let data = &driver.words[..size];
            assert!(valid(data));
            assert_eq!(data[SECONDS], sec);
            let mut records = data[HEADER..].as_chunks::<TRIP>().0.iter();
            for side in Side::ALL {
                for trip in w.trips(side).filter(|t| t.patch.is_some()) {
                    let Some(r) = records.next() else {
                        panic!("missing live worker")
                    };
                    assert_eq!(r[0] as usize, side.index());
                    assert_eq!(u64::from(r[1]), trip.ant);
                    assert_eq!(Some(Patch::ALL[r[2] as usize - 1]), trip.patch);
                    assert_eq!(r[3] != 0, trip.scout);
                    assert_eq!(u64::from(r[4]), trip.depart);
                    assert_eq!(u64::from(r[5]), trip.arrive);
                }
            }
            assert!(records.next().is_none());
        }
    }
}
