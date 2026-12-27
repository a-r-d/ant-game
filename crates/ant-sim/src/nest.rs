use crate::{workers::Workers, *};
mod cultivation;
pub use cultivation::Cultivation;
mod sanitation;
pub use sanitation::{Sanitation, WasteRun};
mod visits;
pub use visits::{Visit, VisitPhase};

const CAPACITY: u32 = 60 * FOOD;
const GARDEN_CREW: u32 = 8;
const MATURE_GARDEN: u64 = 2500;
const LAY_INTERVAL: u64 = 6;
const ROOT_SEARCH: u64 = 700;
const SOIL_TRAFFIC: usize = 18;
const SOIL_BLOCKS: u8 = 3;

#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct Totals {
    /// Private shrub first, then shared plants in Patch::ALL order.
    pub delivered: [u64; 1 + Patch::ALL.len()],
    pub processed: u64,
    pub overflow: u64,
    pub lost: u64,
    pub worker_births: u64,
    pub soldier_births: u64,
    pub alates: u64,
    pub flights: u64,
    pub hunger_deaths: u64,
    pub age_deaths: u64,
    pub unpaid_seconds: u64,
    pub changes: u64,
    pub spent: u64,
    pub eaten: u64,
}
impl Totals {
    pub fn arrivals(self) -> u64 {
        self.delivered.iter().sum()
    }
}
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct Exploration {
    // First occurrences on a branch. No event can occur at second zero.
    pub departed: Seconds,
    pub sighted: Seconds,
    pub reported: Seconds,
    pub recruited: Seconds,
    pub delivered: Seconds,
    /// Tracks repeated passages. Fades on idle routes, even after discovery.
    pub wear: u8,
}

/// A second approach to the same Heliconia stand. The four timestamps
/// record first visits. Deliveries here are a subset of the stand's total.
#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
pub struct Root {
    pub departed: Seconds,
    pub sighted: Seconds,
    pub reported: Seconds,
    pub recruited: Seconds,
    pub delivered: u64,
    /// Only the soil path is closed, and only for this colony.
    pub closed: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Census {
    pub exploration: [Exploration; Patch::ALL.len()],
    pub root: Root,
    pub workers: u32,
    pub soldiers: u32,
    pub resting: u32,
    pub gardeners: u32,
    /// Includes the walk back from the waste chamber.
    pub sanitation_workers: u32,
    /// Waste bay metrics are zero in scenarios without this project.
    pub waste_pressure: u32,
    pub waste_work: u32,
    pub waste_capacity: u32,
    pub waste_diggers: u32,
    pub waste_digger_ids: [AntId; DIG_CREW as usize],
    pub nurses: u32,
    /// All nursing assignments, including walks. Zero follows the last ID.
    pub nurse_ids: [AntId; NURSERY_BEDS as usize],
    /// Assignments by bed in the individual visit model. A returning
    /// worker still holds the assignment even if the bed has been reused.
    pub visits: [Option<Visit>; NURSERY_BEDS as usize],
    /// Beds credited by a visit this second, before emergence and laying.
    pub care_mask: u32,
    /// Current occupants by physical bed after emergence and laying.
    pub beds: [Option<Occupant>; NURSERY_BEDS as usize],
    pub diggers: u32,
    pub nursery_capacity: u32,
    /// Worker-seconds actually spent enlarging the nursery.
    pub excavated: u32,
    pub wing_work: u32,
    pub wing_diggers: u32,
    /// Bit n identifies the actual occupant of the nth bed in the new room.
    pub wing_mask: u32,
    pub digging_allowed: bool,
    pub store_capacity: u32,
    pub store_diggers: u32,
    /// Worker-seconds spent on the annex. Storage opens in one step at STORE_WORK.
    pub store_work: u32,
    pub store_first: bool,
    /// Worker-seconds spent excavating the second fungus garden.
    pub garden_work: u32,
    pub garden_diggers: u32,
    pub garden_first: bool,
    /// A sustained backlog has justified building the second station.
    pub garden_needed: bool,
    /// Leaves finished in the second garden, included in totals.processed.
    pub annex_processed: u64,
    /// Gardener-seconds invested in the next queued leaf.
    pub garden_progress: u32,
    pub scouts: u32,
    pub hauling: u32,
    /// Includes workers returning from the store with empty jaws.
    pub transiting: u32,
    pub carrying_inside: u32,
    pub food: u32,
    pub queue: u32,
    pub brood: u32,
    pub winged: u32,
    pub target: Option<Patch>,
    pub preference: Option<Patch>,
    /// What this colony knows, including reports of an exhausted active trail.
    /// Unknown plants stay hidden until their first scout returns.
    pub known_stock: [Option<u32>; Patch::ALL.len()],
    pub reported_at: [Seconds; Patch::ALL.len()],
    /// Last physical pickup on each blade section. Zero means still intact.
    pub cut_at: [[Seconds; 4]; Patch::ALL.len()],
    pub missed_cuts: u32,
    pub patience: u32,
    pub totals: Totals,
}
impl Census {
    pub fn adults(&self) -> u32 {
        self.workers + self.soldiers
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Occupant {
    pub kind: Kind,
    /// Completed seconds of nursing, excluding any time spent waiting.
    pub care: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Kind {
    Worker = 1,
    Soldier = 2,
    Winged = 3,
}
impl Kind {
    fn cost(self) -> u32 {
        FOOD * match self {
            Self::Worker => 3,
            Self::Soldier => 5,
            Self::Winged => 8,
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Brood {
    kind: Kind,
    slot: u32,
    remaining: u32,
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct Nursery {
    initial: u32,
    work: u32,
    crowded: u64,
    full: u64,
    wing: u32,
}

impl Nursery {
    fn capacity(&self) -> u32 {
        self.initial + self.work / BED_WORK + u32::from(self.wing == WING_WORK) * WING_BEDS
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
struct Store {
    work: u32,
    demand: u64,
    first: bool,
}

impl Store {
    fn capacity(&self) -> u32 {
        if self.work == STORE_WORK {
            STORE_LIMIT
        } else {
            STORE_INITIAL
        }
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
struct GardenAnnex {
    allowed: bool,
    first: bool,
    demand: Seconds,
    work: u32,
    processed: u64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Nest {
    side: Side,
    seed: u64,
    settings: Settings,
    scout_detours: bool,
    pub(super) wilds: bool,
    /// None keeps the original exploration rules. A positive date is
    /// evidence returned by this bank, never by its rival.
    pub(super) bare_piper: Option<Seconds>,
    pub(super) leave_last: bool,
    pub(super) short_return: Option<Seconds>,
    pub(super) visits_enabled: bool,
    pub(super) cultivation_enabled: bool,
    pub(super) sanitation: Option<Sanitation>,
    /// Lifted from storage, still awaiting food credit.
    cultivating: u32,
    care_mask: u32,
    unopposed_returns: u32,
    pub workers: Workers,
    guards: Vec<Seconds>,
    initial_guards: u32,
    pub travel: [u64; Patch::ALL.len()],
    exploration: [Exploration; Patch::ALL.len()],
    root: Root,
    soil_reported: bool,
    soil_blocks: u8,
    next_scout: [Seconds; Patch::ALL.len()],
    seen: [Option<u32>; Patch::ALL.len()],
    reported_at: [Seconds; Patch::ALL.len()],
    cut_at: [[Seconds; 4]; Patch::ALL.len()],
    target: Option<Patch>,
    rejections: u32,
    last_rejection: Seconds,
    pub preference: Option<Patch>,
    pub(super) home: Plant,
    pub(super) interior: Option<interior::Interior>,
    near: Option<Patch>,
    stripped: [bool; Patch::ALL.len()],
    food: u32,
    queue: u32,
    garden_progress: u32,
    hungry: bool,
    missed: u32,
    brood: Vec<Brood>,
    nursery: Nursery,
    store: Store,
    annex: GardenAnnex,
    digging_allowed: bool,
    winged: u32,
    totals: Totals,
}

impl Nest {
    pub fn new(side: Side, bank: Side, settings: Settings) -> Self {
        let seed = settings.seed ^ [0xf11, 0x514][bank.index()];
        let mut workers = Workers::new();
        for _ in 0..FOUNDING_WORKERS {
            workers.add(seed, 0);
        }
        let initial_guards = 6 + u32::from(settings.extra_soldier == Some(side));
        let guards = (0..initial_guards)
            .map(|j| 2400 + u64::from(draw(seed, u64::from(j) + 55, 1500)))
            .collect();
        let travel = match bank {
            Side::West => [46, 62, 80, 104, 0, 0, 0],
            Side::East => [80, 62, 46, 104, 0, 0, 0],
        };
        let next_scout = std::array::from_fn(|i| 2 + u64::from(draw(seed, i as u64 + 10, 22)));
        Self {
            side,
            seed,
            settings,
            scout_detours: false,
            wilds: false,
            bare_piper: None,
            leave_last: false,
            short_return: None,
            visits_enabled: false,
            cultivation_enabled: false,
            sanitation: None,
            cultivating: 0,
            care_mask: 0,
            unopposed_returns: 0,
            workers,
            guards,
            initial_guards,
            travel,
            exploration: [Exploration::default(); Patch::ALL.len()],
            root: Root::default(),
            soil_reported: false,
            soil_blocks: 0,
            next_scout,
            seen: [None; Patch::ALL.len()],
            reported_at: [0; Patch::ALL.len()],
            cut_at: [[0; 4]; Patch::ALL.len()],
            target: None,
            rejections: 0,
            last_rejection: 0,
            preference: None,
            home: Plant::new(60, 1000, side),
            interior: None,
            near: None,
            stripped: [false; Patch::ALL.len()],
            food: 24 * FOOD,
            queue: 0,
            garden_progress: 0,
            hungry: false,
            missed: 0,
            brood: Vec::with_capacity(NURSERY_LIMIT as usize),
            nursery: Nursery {
                initial: NURSERY_LIMIT,
                work: 0,
                crowded: 0,
                full: 0,
                wing: 0,
            },
            store: Store::default(),
            annex: GardenAnnex::default(),
            digging_allowed: false,
            winged: 0,
            totals: Totals::default(),
        }
    }
    fn adults(&self) -> u32 {
        self.workers.len() + self.guards.len() as u32
    }
    fn free(&self) -> u32 {
        self.workers
            .task
            .iter()
            .filter(|&&x| x == Task::Rest)
            .count() as u32
    }
    pub fn census(&self) -> Census {
        let mut c = Census {
            exploration: self.exploration,
            root: self.root,
            workers: self.workers.len(),
            soldiers: self.guards.len() as u32,
            resting: 0,
            gardeners: 0,
            sanitation_workers: 0,
            waste_pressure: 0,
            waste_work: 0,
            waste_capacity: 0,
            waste_diggers: 0,
            waste_digger_ids: [0; DIG_CREW as usize],
            nurses: 0,
            nurse_ids: [0; NURSERY_BEDS as usize],
            visits: [None; NURSERY_BEDS as usize],
            care_mask: self.care_mask,
            beds: [None; NURSERY_BEDS as usize],
            diggers: 0,
            nursery_capacity: self.nursery.capacity(),
            excavated: self.nursery.work,
            wing_work: self.nursery.wing,
            wing_diggers: 0,
            wing_mask: self.brood_mask() >> NURSERY_LIMIT,
            digging_allowed: self.digging_allowed,
            store_capacity: self.store.capacity(),
            store_work: self.store.work,
            store_first: self.store.first,
            store_diggers: 0,
            garden_work: self.annex.work,
            garden_diggers: 0,
            garden_first: self.annex.first,
            garden_needed: self.annex.demand == LAY_INTERVAL,
            annex_processed: self.annex.processed,
            garden_progress: self.garden_progress,
            scouts: 0,
            hauling: 0,
            transiting: 0,
            carrying_inside: 0,
            food: self.food,
            queue: self.queue,
            brood: self.brood.len() as u32,
            winged: self.winged,
            target: self.target,
            preference: self.preference,
            known_stock: self.seen,
            reported_at: self.reported_at,
            cut_at: self.cut_at,
            missed_cuts: self.rejections,
            patience: self.patience(),
            totals: self.totals,
        };
        if let Some(waste) = &self.sanitation
            && waste.bay_enabled
        {
            c.waste_work = waste.work;
            c.waste_pressure = waste.pressure;
            c.waste_capacity = waste.capacity();
        }
        for egg in &self.brood {
            c.beds[egg.slot as usize] = Some(Occupant {
                kind: egg.kind,
                care: self.care_required() - egg.remaining,
            });
        }
        for (&id, job) in self.workers.ids.iter().zip(&self.workers.task) {
            match job {
                Task::Rest => c.resting += 1,
                Task::TendGarden | Task::Cultivate(_) => c.gardeners += 1,
                Task::Waste(_) => c.sanitation_workers += 1,
                Task::Nurse | Task::Visit(_) => {
                    if let Task::Visit(visit) = *job {
                        c.visits[visit.slot as usize] = Some(visit);
                    }
                    c.nurse_ids[c.nurses as usize] = id;
                    c.nurses += 1;
                }
                Task::Excavate => c.diggers += 1,
                Task::ExcavateWing => c.wing_diggers += 1,
                Task::ExcavateStore => c.store_diggers += 1,
                Task::ExcavateGarden => c.garden_diggers += 1,
                Task::ExcavateWaste => {
                    c.waste_digger_ids[c.waste_diggers as usize] = id;
                    c.waste_diggers += 1;
                }
                Task::Travel(t) if t.scout => c.scouts += 1,
                Task::Travel(_) => c.hauling += 1,
                Task::Transit(tr) => {
                    c.transiting += 1;
                    c.carrying_inside += u32::from(tr.loaded());
                }
            }
        }
        c.nurse_ids[..c.nurses as usize].sort_unstable();
        c.waste_digger_ids[..c.waste_diggers as usize].sort_unstable();
        c
    }
    fn care_required(&self) -> u32 {
        if self.wilds { BROOD_CARE } else { 60 }
    }
    pub fn reported(&self, p: Patch) -> bool {
        self.seen[p.index()].is_some()
    }
    pub fn close_soil(&mut self, closed: bool) {
        self.root.closed = closed;
    }
    // A rival's longer route can reserve successive cutting slots. Three
    // denials without a successful soil claim warrant a search of our own.
    pub fn soil_blocked(&mut self) {
        self.soil_blocks = (self.soil_blocks + 1).min(SOIL_BLOCKS);
    }
    fn soil_open(&self) -> bool {
        !self.root.closed && self.soil_reported
    }
    pub fn haul_via_root(&self, soil_busy: bool) -> bool {
        self.root.reported != 0
            && (soil_busy
                || !self.soil_open()
                || self
                    .workers
                    .trips()
                    .filter(|tr| !tr.scout && tr.patch == Some(Patch::Heliconia) && !tr.via_root())
                    .nth(SOIL_TRAFFIC - 1)
                    .is_some())
    }
    // Evaluate a new trail by its shortest confirmed, open route.
    pub(super) fn distance(&self, p: Patch) -> Seconds {
        if p == Patch::Heliconia && !self.soil_open() && self.root.reported != 0 {
            ROOT_TRAVEL
        } else {
            self.travel[p.index()]
        }
    }
    pub fn start_nursery(&mut self) {
        // A caller enabling the larger world mid-run must keep occupied beds.
        self.nursery.initial = NURSERY_INITIAL.max(self.brood.len() as u32);
        self.digging_allowed = true;
        self.annex.allowed = true;
    }
    pub fn start_range(&mut self) {
        self.home = Plant::new(0, 0, self.side);
        self.near = if self.travel[Patch::Guava.index()] == 46 {
            Some(Patch::Guava)
        } else {
            Some(Patch::Vine)
        };
    }
    pub fn growth_percent(&self) -> u32 {
        self.settings.regrowth_percent.min(500)
    }
    pub fn favor_store(&mut self, value: bool) {
        self.store.first = value;
    }
    pub fn favor_garden(&mut self, value: bool) {
        self.annex.first = value;
    }
    pub fn allow_annex(&mut self, allowed: bool) {
        self.annex.allowed = allowed;
        if !allowed {
            for task in &mut self.workers.task {
                if *task == Task::ExcavateGarden {
                    *task = Task::Rest;
                }
            }
        }
    }
    pub fn allow_digging(&mut self, allowed: bool) {
        self.digging_allowed = allowed;
        if !allowed {
            for task in &mut self.workers.task {
                if matches!(
                    task,
                    Task::Excavate
                        | Task::ExcavateWing
                        | Task::ExcavateStore
                        | Task::ExcavateGarden
                        | Task::ExcavateWaste
                ) {
                    *task = Task::Rest;
                }
            }
        }
    }
    pub fn enable_scout_detours(&mut self) {
        self.scout_detours = true;
    }

    fn returns(
        &mut self,
        t: Seconds,
        plants: &[Plant; Patch::ALL.len()],
        events: &mut Vec<Event>,
    ) -> [bool; Patch::ALL.len()] {
        let mut reports = [false; Patch::ALL.len()];
        for i in (0..self.workers.task.len()).rev() {
            if let Task::Waste(run) = self.workers.task[i]
                && !run.finished(t)
            {
                continue;
            }
            if let Task::Cultivate(job) = self.workers.task[i]
                && t < job.home()
            {
                continue;
            }
            if let Task::Visit(visit) = self.workers.task[i]
                && !visit.finished(t)
            {
                continue;
            }
            if let Task::Transit(tr) = self.workers.task[i]
                && !tr.finished(t)
            {
                continue;
            }
            if let Task::Travel(trip) = self.workers.task[i] {
                // The booked duration stays fixed even if fresher food
                // reports arrive or a rival reaches the stand first.
                let turned_short = trip.scout
                    && trip.patch == Some(Patch::Piper)
                    && 2 * (trip.arrive - trip.depart) < self.travel[Patch::Piper.index()];
                if !turned_short
                    && t == (trip.depart + trip.arrive).div_ceil(2)
                    && let Some(p) = trip.patch
                {
                    let j = p.index();
                    let finite = self.finite(p);
                    let route = &mut self.exploration[j];
                    if trip.scout {
                        // An unexplored branch is only a search direction.
                        // A failed search carries no report. On known trails
                        // an empty plant is useful information in its own right.
                        let stock = plants[j].leaves();
                        let charted = if trip.via_root() {
                            self.root.reported != 0
                        } else if p == Patch::Heliconia {
                            self.soil_reported
                        } else {
                            self.seen[j].is_some()
                        };
                        if !plants[j].blocked && stock == 0 && finite {
                            // Return with evidence of a bare plant. An
                            // unsuccessful first search must not unlock it.
                            self.workers.sample[i] = Some(0);
                        } else if !plants[j].blocked && (stock > 0 || charted) {
                            self.workers.sample[i] = Some(stock);
                            if trip.via_root() && self.root.sighted == 0 {
                                self.root.sighted = t;
                            }
                            if route.sighted == 0 {
                                route.sighted = t;
                            }
                        }
                    } else {
                        self.cut_at[j][cut_section(trip.depart)] = t;
                        route.wear = route.wear.saturating_add(8);
                    }
                }
                if t < trip.arrive {
                    continue;
                }
                self.workers.passage[i] = None;
                if trip.scout {
                    if turned_short {
                        self.short_return = Some(t);
                    } else if self.bare_piper == Some(0)
                        && trip.patch == Some(Patch::Piper)
                        && self.workers.sample[i] == Some(0)
                        && !self.reported(Patch::Piper)
                        && self.exploration[Patch::Piper.index()].recruited == 0
                    {
                        // The worker reached an empty stand before we ever cut
                        // there. Remember the fork without advertising food.
                        self.bare_piper = Some(t);
                        self.stripped[Patch::Piper.index()] = true;
                    } else if let (Some(p), Some(sample)) = (trip.patch, self.workers.sample[i])
                        && self.usable_sample(p, sample)
                    {
                        if trip.via_root() {
                            if self.root.reported == 0 {
                                self.root.reported = t;
                            }
                        } else if p == Patch::Heliconia {
                            self.soil_reported = true;
                        }
                        if self.seen[p.index()].is_none() {
                            events.push(Event::Discovered(self.side, p));
                            self.exploration[p.index()].reported = t;
                        }
                        self.seen[p.index()] = Some(sample);
                        self.reported_at[p.index()] = t;
                        reports[p.index()] = true;
                    }
                } else {
                    if self.interior.is_some() {
                        self.workers.task[i] = Task::Transit(Transit::enter(trip));
                        continue;
                    }
                    self.deliver(trip, t);
                }
            }
            self.workers.task[i] = Task::Rest;
            // A returning worker always unloads before retirement.
            if t >= self.workers.retire[i] {
                self.workers.remove(i);
                self.totals.age_deaths += 1;
            }
        }
        let before = self.guards.len();
        self.guards.retain(|&expiry| expiry > t);
        self.totals.age_deaths += (before - self.guards.len()) as u64;
        reports
    }

    fn deliver(&mut self, trip: Trip, t: Seconds) {
        // An established route can withstand a short challenge.
        // Count actual shared deliveries while there are no recent
        // losses, including returning workers from earlier trips.
        if self.scout_detours
            && self.rejections == 0
            && trip.patch.is_some()
            && trip.patch == self.target
        {
            self.unopposed_returns = (self.unopposed_returns + 1).min(CUTS_PER_MINUTE);
        }
        if let Some(p) = trip.patch {
            let route = &mut self.exploration[p.index()];
            if route.delivered == 0 {
                route.delivered = t;
            }
            route.wear = route.wear.saturating_add(10);
        }
        self.totals.delivered[trip.patch.map_or(0, |p| p.index() + 1)] += 1;
        if trip.via_root() {
            self.root.delivered += 1;
        }
        if self.queue < self.store.capacity() {
            self.queue += 1;
        } else {
            self.totals.overflow += 1;
        }
    }

    fn feed(&mut self, now: Seconds, events: &mut Vec<Event>) {
        let due = self.adults() + self.winged;
        let paid = self.food.min(due);
        self.food -= paid;
        self.totals.eaten += u64::from(paid);
        let hungry = paid != due;
        if hungry != self.hungry {
            self.hungry = hungry;
            events.push(Event::Shortage(self.side, hungry));
        }
        if !hungry {
            return;
        }
        self.totals.unpaid_seconds += 1;
        self.missed += 1;
        if self.missed < 10 {
            return;
        }
        self.missed = 0;
        if self.guards.pop().is_none() {
            if self.workers.len() == 0 {
                return;
            }
            let jobs = &self.workers.task;
            // A finite reservation is physically attached until pickup.
            // Never leave a scheduled cut with no worker to make it.
            let candidate = jobs.iter().position(|job| *job == Task::Rest).or_else(|| {
                jobs.iter().position(|job| {
                    !matches!(job, Task::Transit(_) | Task::Cultivate(_) | Task::Waste(_))
                        && !matches!(job, Task::Travel(tr)
                        if !tr.scout && tr.patch.is_some_and(|p| self.finite(p))
                            && !tr.carrying(now * HZ))
                })
            });
            let Some(i) = candidate else {
                self.missed = 9;
                return;
            };
            if let Task::Travel(trip) = self.workers.remove(i)
                && !trip.scout
            {
                self.totals.lost += 1;
            }
        }
        self.totals.hunger_deaths += 1;
    }

    fn mature(&mut self, t: Seconds, events: &mut Vec<Event>) {
        if self.visits_enabled {
            self.visit_brood(t);
        }
        if self.hungry {
            return;
        }
        if !self.visits_enabled {
            let capacity = self.free().saturating_sub(1);
            let nurses = self.workers.assign(
                Task::Nurse,
                capacity.min((self.brood.len() as u32).div_ceil(NURSE_LOAD)),
            );
            // Oldest brood has priority if there are too few carers.
            for egg in self.brood.iter_mut().take((nurses * NURSE_LOAD) as usize) {
                egg.remaining -= 1;
            }
        }
        self.brood.retain(|egg| {
            if egg.remaining > 0 {
                return true;
            }
            match egg.kind {
                Kind::Worker => {
                    self.workers.add(self.seed, t);
                    self.totals.worker_births += 1;
                }
                Kind::Soldier => {
                    self.guards.push(
                        t + 2400
                            + u64::from(draw(self.seed, self.totals.soldier_births + 900, 1500)),
                    );
                    self.totals.soldier_births += 1;
                }
                Kind::Winged => {
                    self.winged += 1;
                    self.totals.alates += 1;
                }
            }
            false
        });
        if self.winged >= FLIGHT_SIZE {
            self.winged -= FLIGHT_SIZE;
            self.totals.flights += 1;
            events.push(Event::Flight(self.side, FLIGHT_SIZE));
        }
        if !t.is_multiple_of(LAY_INTERVAL) || self.brood.len() as u32 >= self.nursery.capacity() {
            return;
        }
        // Plan for the longest *known* trip, plus indoor workers, scouts
        // and relief. Without a private shrub we need no extra home crew.
        let longest = Patch::ALL
            .into_iter()
            .filter(|p| {
                self.seen[p.index()].is_some() && (!self.wilds || !self.stripped[p.index()])
            })
            .map(|p| self.distance(p) as u32)
            .max()
            .unwrap_or(30);
        let support = if self.near.is_some() { 19 } else { 28 };
        let target = support + (CUTS_PER_MINUTE * longest).div_ceil(60);
        let pending = |k| self.brood.iter().filter(|b| b.kind == k).count() as u32;
        let kind = if self.workers.len() + pending(Kind::Worker) < target {
            if (self.guards.len() as u32 + pending(Kind::Soldier)) * 4 < self.workers.len()
                && self.workers.len() >= 20
            {
                Kind::Soldier
            } else {
                Kind::Worker
            }
        } else {
            Kind::Winged
        };
        let reserve = self.brood_reserve(t);
        if self.food.saturating_sub(kind.cost()) >= reserve && self.food >= kind.cost() {
            self.food -= kind.cost();
            self.totals.spent += u64::from(kind.cost());
            // Retain the same bed throughout development. A vacated bed
            // may be used by the next egg, without shifting the rest.
            let occupied = self.brood_mask();
            let side = occupied >> NURSERY_LIMIT;
            let primary = occupied.count_ones() - side.count_ones();
            // Pick the less crowded room. No existing brood is moved.
            let slot = if self.nursery.wing == WING_WORK
                && side.count_ones() * NURSERY_LIMIT < primary * WING_BEDS
            {
                NURSERY_LIMIT + side.trailing_ones()
            } else {
                occupied.trailing_ones()
            };
            self.brood.push(Brood {
                kind,
                slot,
                // In the expanding forest a full cohort spans 13 laying
                // intervals. The original ten places constrain its size.
                remaining: self.care_required(),
            });
        }
    }

    fn brood_mask(&self) -> u32 {
        self.brood
            .iter()
            .fold(0, |bits, egg| bits | (1 << egg.slot))
    }

    fn reserve(&self) -> u32 {
        (self.adults() + self.winged).saturating_mul(self.settings.reserve_seconds)
    }

    fn brood_reserve(&self, now: Seconds) -> u32 {
        let mut reserve = self.reserve();
        if self.near.is_none() {
            return reserve;
        }
        // Without a short home route, switching stands can leave a long
        // gap between deliveries. Keep enough food through the worst gap
        // on the current manifest, plus a small margin for processing.
        // This only defers laying. No cutting becomes food early.
        const LAG: Seconds = DESCENT + UNLOAD + 1;
        const GARDEN: Seconds = return_age(0) as Seconds;
        let garden = if self.cultivation_enabled { GARDEN } else { 0 };
        let lag = if self.interior.is_some() {
            LAG + garden
        } else {
            0
        };
        // Do not hold the colony's longest reserve forever after the
        // last Cacao cutting. Still cover every worker on the way home.
        let mut horizon = if self.reported(Patch::Cacao) && !self.stripped[Patch::Cacao.index()] {
            wilds::LONGEST.max(self.distance(Patch::Cacao))
        } else if self.wilds {
            wilds::LONGEST
        } else {
            ROOT_TRAVEL
        };
        let mut incoming = [0; (wilds::CANOPY_LIMIT + LAG + GARDEN + 1) as usize];
        for tr in self.workers.trips().filter(|tr| !tr.scout) {
            horizon = horizon.max(tr.arrive - now);
            incoming[(tr.arrive - now + lag) as usize] += FOOD;
        }
        if self.interior.is_some() {
            for due in self.workers.transit().filter_map(|tr| tr.earliest(now)) {
                incoming[(due - now + garden) as usize] += FOOD;
            }
        }
        let mouths = self.adults() + self.winged;
        // A carrier's wait at the gallery can outlast the predicted drop.
        // Keep half a minute of upkeep in hand against those delays.
        let margin = if self.interior.is_some() { 30 } else { 16 };
        let mut available = self.queue * FOOD;
        if self.cultivation_enabled {
            // A pickup still occupies its slot. Forecast its exact credit
            // only once, along with the leaves already heading to a bed.
            for job in self.workers.cultivation().filter(|job| job.credit() > now) {
                incoming[(job.credit() - now) as usize] += FOOD;
                if job.since == now {
                    available -= FOOD;
                }
            }
            incoming[(garden + 1) as usize] += available;
            available = 0;
        }
        for (dt, &leaves) in incoming[..=(horizon + lag) as usize]
            .iter()
            .enumerate()
            .skip(1)
        {
            available += leaves;
            let due = dt as u32 * mouths;
            reserve = reserve.max(due.saturating_sub(available) + margin * mouths);
        }
        reserve
    }

    // Construction follows every other assignment. New space is available
    // to the next second's arrivals and brood, never retroactively.
    pub fn excavate(&mut self) {
        let beds = self.nursery.capacity();
        let waste_needed = self.sanitation.as_ref().map_or(0, Sanitation::needed);
        if beds >= NURSERY_LIMIT
            && (!self.wilds || self.nursery.wing == WING_WORK)
            && self.store.work == STORE_WORK
            && (!self.annex.allowed || self.annex.work == GARDEN_WORK)
            && waste_needed == 0
        {
            return;
        }
        // Individual trips place a hard limit of one cutting every two
        // seconds on the first garden. A sustained backlog justifies a
        // second bed even in a young colony. Waiting haulers also signal
        // pressure but cannot supply a gardener before deposit.
        if self.annex.demand < LAY_INTERVAL {
            if self.annex.allowed
                && (self.cultivation_enabled
                    || self.annex.first
                    || self.totals.processed >= MATURE_GARDEN)
                && self.queue
                    + self
                        .workers
                        .transit()
                        .filter(|tr| matches!(tr.phase, TransitPhase::Store | TransitPhase::Wait))
                        .count() as u32
                    >= 2
            {
                self.annex.demand += 1;
            } else {
                self.annex.demand = 0;
            }
        }
        // Wait a full laying interval with at most one vacant bed.
        if self.brood.len() as u32 + 1 < beds {
            self.nursery.crowded = 0;
        } else {
            self.nursery.crowded = (self.nursery.crowded + 1).min(LAY_INTERVAL);
        }
        // A short rush of eggs cannot start a new tunnel. Once requested,
        // the crew can resume after a pause, even if a bed empties.
        if self.wilds && self.nursery.full < LAY_INTERVAL {
            if beds == NURSERY_LIMIT && self.brood.len() as u32 == beds {
                self.nursery.full += 1;
            } else {
                self.nursery.full = 0;
            }
        }
        // A full room's worth of cuttings queued or committed for six
        // consecutive seconds calls for an annex. Complete the entire
        // opening even if the garden catches up during construction.
        if self.store.demand < LAY_INTERVAL {
            if self.committed() >= STORE_INITIAL {
                self.store.demand += 1;
            } else {
                self.store.demand = 0;
            }
        }
        if !self.digging_allowed || self.hungry {
            return;
        }
        // Keep the same reserve as the nursery. A thin margin above
        // upkeep can support a single digger. Food is paid in feed().
        let margin = self.food.saturating_sub(self.reserve());
        let mut crew = margin.div_ceil(FOOD).min(DIG_CREW);
        let bed_needed = if beds < NURSERY_LIMIT && self.nursery.crowded == LAY_INTERVAL {
            BED_WORK - self.nursery.work % BED_WORK
        } else {
            0
        };
        let store_needed = if self.store.demand == LAY_INTERVAL {
            STORE_WORK - self.store.work
        } else {
            0
        };
        let garden_needed = if self.annex.allowed && self.annex.demand == LAY_INTERVAL {
            GARDEN_WORK - self.annex.work
        } else {
            0
        };
        let wing_needed = if self.nursery.full == LAY_INTERVAL {
            WING_WORK - self.nursery.wing
        } else {
            0
        };
        let mut projects = [
            (Task::Excavate, &mut self.nursery.work, bed_needed),
            (Task::ExcavateStore, &mut self.store.work, store_needed),
            (Task::ExcavateGarden, &mut self.annex.work, garden_needed),
        ];
        // The two nursery jobs are mutually exclusive and share the
        // same priority relative to the pantry and the garden.
        if wing_needed > 0 {
            projects[0] = (Task::ExcavateWing, &mut self.nursery.wing, wing_needed);
        }
        if self.store.first {
            projects.swap(0, 1);
        }
        if self.annex.first {
            projects.rotate_right(1);
        }
        for (task, work, needed) in projects {
            if needed > 0 && crew > 0 {
                let assigned = self.workers.assign(task, crew.min(needed));
                *work += assigned;
                crew -= assigned;
            }
        }
        // Waste uses only the remainder of this same paid crew, after
        // all existing projects have had their usual order of priority.
        if crew > 0
            && waste_needed > 0
            && let Some(waste) = &mut self.sanitation
        {
            waste.work += self
                .workers
                .assign(Task::ExcavateWaste, crew.min(waste_needed));
        }
    }

    fn tend_garden(&mut self) {
        // Both gardens draw from the same queue and food store. Finish
        // the partly tended leaf first and retain only the remainder.
        let stations = 1 + u32::from(self.annex.work == GARDEN_WORK);
        let leaves = stations.min(self.queue).min((CAPACITY - self.food) / FOOD);
        if leaves == 0 {
            return;
        }
        let needed = leaves * GARDEN_CREW - self.garden_progress;
        self.garden_progress += self.workers.assign(Task::TendGarden, needed);
        let done = self.garden_progress / GARDEN_CREW;
        self.garden_progress %= GARDEN_CREW;
        self.food += done * FOOD;
        self.queue -= done;
        if let Some(indoor) = &mut self.interior {
            indoor.consume(done);
        }
        self.totals.processed += u64::from(done);
        self.annex.processed += u64::from(done == 2);
    }

    pub fn settle(
        &mut self,
        t: Seconds,
        plants: &[Plant; Patch::ALL.len()],
        patches: &[Patch],
        events: &mut Vec<Event>,
        sites: &mut [Option<Site>; Patch::ALL.len()],
    ) -> Option<Patch> {
        self.home.grow();
        for route in &mut self.exploration {
            route.wear = route.wear.saturating_sub(1);
        }
        let reports = self.returns(t, plants, events);
        if self.cultivation_enabled {
            self.cultivate(t);
            if let Some(waste) = &mut self.sanitation {
                waste.advance(t, self.totals.processed, &mut self.workers);
            }
        } else {
            self.tend_garden();
        }
        // Gardeners can use a newly stored leaf on the next tick. First
        // finish any older cutting, freeing its place for another hauler.
        if let Some(indoor) = &mut self.interior {
            for trip in indoor
                .advance(t, self.store.capacity(), &mut self.workers)
                .into_iter()
                .flatten()
            {
                self.deliver(trip, t);
            }
        }
        self.feed(t, events);
        self.mature(t, events);
        self.plan(t, plants, patches, events, reports, sites)
    }

    pub fn missed_cut(&mut self, t: Seconds) {
        self.last_rejection = t;
        self.rejections = self.rejections.saturating_add(1);
    }

    fn patience(&self) -> u32 {
        // A nest without a private shrub cannot wait a whole minute of
        // missed cuttings while both colonies compete on the same trail.
        if self.near.is_some() {
            return if self.settings.yield_after == 0 {
                10
            } else {
                self.settings.yield_after
            };
        }
        let base = if self.scout_detours && self.settings.yield_after == 0 {
            CUTS_PER_MINUTE
        } else {
            self.settings.yield_after
        };
        base.saturating_add(self.unopposed_returns)
    }
    fn choose(
        &self,
        plants: &[Plant; Patch::ALL.len()],
        reports: [bool; Patch::ALL.len()],
    ) -> Option<Patch> {
        let available = |p: Patch| {
            // In the control East skips the last claim and can forage
            // elsewhere. No change to stand capacity or booked loads.
            self.reported(p)
                && !(self.leave_last && p == Patch::Piper && plants[p.index()].leaves() == 1)
                && !plants[p.index()].blocked
                && (p != Patch::Heliconia || self.soil_open() || self.root.reported != 0)
        };
        if let Some(p) = self.preference.filter(|&p| {
            available(p)
                && (self.target == Some(p)
                    || self.seen[p.index()].unwrap_or(0) >= self.settings.switch_stock.max(1))
                && plants[p.index()].leaves() > 0
        }) {
            return Some(p);
        }
        // Keep a productive trail. Only scouts report other stocks. If no
        // credible alternative is known, keep collecting local regrowth.
        let old = self.target.filter(|&p| available(p));
        let patience = self.patience();
        let crowded = patience != 0 && self.rejections >= patience;
        let productive = old.is_some_and(|p| plants[p.index()].leaves() > 0);
        // It is costly to establish a distant trail. Once workers have
        // reached a finite grove, finish the stand before moving back.
        if productive && old.is_some_and(|p| Patch::GENERATED.contains(&p)) {
            return old;
        }
        let incumbent = old.filter(|_| productive && !crowded);
        if incumbent.is_some() && !self.reported(Patch::Heliconia) {
            return old;
        }
        // Once scouts have mapped the far stand, weigh its larger supply
        // against the time a worker spends on each trip. Require an extra
        // tenth to cover switching a productive trail. Compare only reports,
        // never a rival's live stock.
        let score =
            |p: Patch| u64::from(self.seen[p.index()].unwrap_or(0)) * 100 / self.distance(p);
        let threshold = if old.is_none() {
            1
        } else {
            self.settings.switch_stock.max(1)
        };
        Patch::ALL
            .into_iter()
            .filter(|&p| available(p) && Some(p) != old)
            .filter(|p| self.seen[p.index()].unwrap_or(0) >= threshold)
            .filter(|p| {
                // Do not abandon a working route on stale information.
                // Use the scout's sample, never the other plant's live stock.
                if !productive || (!self.scout_detours && crowded) {
                    return true;
                }
                // Once a colony holds a productive trail, let the other
                // colony use a recovering stand without switching both
                // streams back and forth on every scout report. Yield on
                // congestion or a fresh, richer finite discovery.
                if self.wilds && !crowded && !Patch::GENERATED.contains(p) {
                    return false;
                }
                let i = p.index();
                let load = (CUTS_PER_MINUTE * self.distance(*p) as u32).div_ceil(60);
                reports[i]
                    && self.seen[i].unwrap_or(0) >= load
                    && incumbent.is_none_or(|old| 10 * score(*p) > 11 * score(old))
            })
            .max_by_key(|&p| score(p))
            .or(old)
    }

    // Keep room for the garden and nursery even between deliveries.
    fn can_leave(&self) -> bool {
        let mut indoors = (self.workers.len() / 4).min(GARDEN_CREW + 4);
        if self.visits_enabled {
            // A nurse may spend more than a minute away from the garden.
            // Keep three other workers indoors when possible. They can
            // process three cuttings every eight seconds between them.
            let nurses = self
                .workers
                .task
                .iter()
                .filter(|job| matches!(job, Task::Visit(_)))
                .count() as u32;
            indoors = indoors.max(nurses + 3.min(self.workers.len() / 4));
        }
        let away = self
            .workers
            .task
            .iter()
            .filter(|job| matches!(job, Task::Travel(_) | Task::Transit(_)))
            .count() as u32;
        self.free() > 0 && self.workers.len() - away > indoors
    }
    fn committed(&self) -> u32 {
        self.queue
            + self
                .workers
                .task
                .iter()
                .filter(|job| match job {
                    Task::Travel(tr) => !tr.scout,
                    Task::Transit(tr) => tr.loaded(),
                    _ => false,
                })
                .count() as u32
    }
    fn needs_leaves(&self) -> bool {
        // Leave one queue slot for arrivals before the next processing step.
        self.food + (self.committed() + self.cultivating) * FOOD
            < CAPACITY + (self.store.capacity() - 1) * FOOD
    }
    // The far search needs a chart of the nearby plants and evidence
    // that a worker can carry a load all the way back across the creek.
    // The private shrub is on this bank and never counts.
    fn crossing_established(&self) -> bool {
        Patch::NEARBY.iter().all(|&p| self.reported(p))
            && Patch::NEARBY
                .iter()
                .any(|p| self.exploration[p.index()].delivered > 0)
    }
    fn finite(&self, p: Patch) -> bool {
        self.near.is_some()
            && (matches!(p, Patch::Guava | Patch::Vine) || Patch::GENERATED.contains(&p))
    }
    fn usable_sample(&mut self, p: Patch, sample: u32) -> bool {
        if self.finite(p) && sample == 0 {
            self.stripped[p.index()] = true;
        }
        // A stale positive sample cannot revive a permanently stripped stand.
        !self.stripped[p.index()] || (sample == 0 && self.reported(p))
    }
    fn search_open(&self, p: Patch, plants: &[Plant; Patch::ALL.len()]) -> bool {
        let Some(near) = self.near else {
            return p != Patch::Heliconia || self.crossing_established();
        };
        if self.stripped[p.index()] {
            return false;
        }
        if p == near || self.reported(p) {
            return true;
        }
        if Patch::GENERATED.contains(&p) {
            // Beyond the last known stand, use only samples actually
            // returned by scouts. Search when the two stands together
            // offer at most one round trip's worth of cuts per route.
            let stock = |q: Patch| {
                if plants[q.index()].blocked {
                    Some(0)
                } else {
                    self.seen[q.index()]
                }
            };
            let (Some(cecropia), Some(heliconia)) =
                (stock(Patch::Cecropia), stock(Patch::Heliconia))
            else {
                return false;
            };
            let trips = self.distance(Patch::Cecropia) + self.distance(Patch::Heliconia);
            let available = cecropia + heliconia;
            // Normally follow a finite trail farther when this colony has
            // brought a load from it home and learned it is exhausted.
            let exhausted =
                |q: Patch| self.exploration[q.index()].delivered != 0 && self.stripped[q.index()];
            return self.reported(Patch::Heliconia)
                && self.needs_leaves()
                && available * 60 <= CUTS_PER_MINUTE * trips as u32
                && match p {
                    Patch::Piper => true,
                    Patch::Inga => {
                        exhausted(Patch::Piper) || self.bare_piper.is_some_and(|at| at > 0)
                    }
                    Patch::Cacao => exhausted(Patch::Inga),
                    _ => unreachable!(),
                };
        }
        // Count our own committed cuts, never the other nest's stock or
        // traffic. A known closure or observed exhaustion also opens a search.
        let stand = &plants[near.index()];
        let committed = stand.claims[self.side.index()];
        let blocked = stand.blocked || self.stripped[near.index()];
        let delivered = self.totals.delivered[near.index() + 1];
        if p == Patch::Heliconia {
            return (blocked || committed >= u64::from(FINITE_CUTS - 4))
                && (self.reported(Patch::Cecropia) || plants[Patch::Cecropia.index()].blocked)
                && (delivered > 0
                    || self.totals.delivered[Patch::Cecropia.index() + 1] > 0
                    || stand.blocked);
        }
        blocked || (committed >= u64::from(FINITE_CUTS / 2) && delivered > 0)
    }
    fn scout_due(&self, p: Patch, t: Seconds) -> bool {
        if t >= self.next_scout[p.index()] {
            return true;
        }
        // A newly blocked trail or an untried shortcut can interrupt the
        // normal scouting interval. Never recall or duplicate a live scout.
        let urgent = (self.root.departed == 0
            && (self.root.closed || self.soil_blocks == SOIL_BLOCKS))
            || (!self.root.closed && !self.soil_reported && self.root.reported != 0);
        p == Patch::Heliconia
            && urgent
            && !self
                .workers
                .trips()
                .any(|tr| tr.scout && tr.patch == Some(p))
    }
    fn plan(
        &mut self,
        t: Seconds,
        plants: &[Plant; Patch::ALL.len()],
        patches: &[Patch],
        events: &mut Vec<Event>,
        reports: [bool; Patch::ALL.len()],
        sites: &mut [Option<Site>; Patch::ALL.len()],
    ) -> Option<Patch> {
        for &p in patches {
            let i = p.index();
            if self.scout_due(p, t)
                && self.search_open(p, plants)
                && !plants[i].blocked
                && self.workers.len() >= 10
                && self.can_leave()
            {
                // An established colony can afford to search above the
                // busy soil trail. A closure makes the detour urgent.
                let root = p == Patch::Heliconia
                    && (self.root.closed
                        || (self.root.reported == 0
                            && (self.totals.delivered[i + 1] >= ROOT_SEARCH
                                || self.soil_blocks == SOIL_BLOCKS)));
                // A second scout on the same tick shares the same terrain.
                // Publish a destination only once a worker actually sets out.
                let opening = (self.travel[i] == 0).then(|| {
                    sites[i].unwrap_or_else(|| Site::extend(self.settings.seed, p, sites[i - 1]))
                });
                let distance = if root {
                    ROOT_TRAVEL
                } else {
                    opening.map_or(self.travel[i], |site| site.travel)
                };
                // If the last two stock reports cover 160 seconds of
                // cutting, survey just beyond Heliconia (26 s one way).
                // Scarcity or a failed survey funds the outer belt.
                // Both budgets include the walk back to the nest.
                let duration = if p == Patch::Piper
                    && !self.reported(p)
                    && let Some(missed) = self.short_return
                {
                    let reserve = self.seen[Patch::Cecropia.index()].unwrap_or(0)
                        + self.seen[Patch::Heliconia.index()].unwrap_or(0);
                    let budget = if missed == 0 && reserve * 60 >= CUTS_PER_MINUTE * 160 {
                        54
                    } else {
                        64
                    };
                    (distance / 2).min(budget)
                } else {
                    distance / 2
                };
                let arrive = t + duration;
                if self.workers.dispatch(Trip {
                    ant: 0,
                    patch: Some(p),
                    depart: t,
                    arrive,
                    scout: true,
                }) {
                    if let Some(site) = opening {
                        sites[i] = Some(site);
                        self.travel[i] = site.travel;
                    }
                    if self.exploration[i].departed == 0 {
                        self.exploration[i].departed = t;
                    }
                    if root && self.root.departed == 0 {
                        self.root.departed = t;
                    }
                    self.next_scout[i] =
                        arrive + 15 + u64::from(draw(self.seed, t + 100 * i as u64, 25));
                }
            }
            if plants[i].leaves() == 0 && self.target == Some(p) {
                self.seen[i] = Some(0);
                self.reported_at[i] = t;
                self.stripped[i] = self.finite(p);
            }
        }
        if t - self.last_rejection > 10 {
            self.rejections = 0;
        }
        let next = self.choose(plants, reports);
        if next != self.target {
            events.push(Event::Trail(self.side, self.target, next));
            if self.target.is_some() && next.is_some() {
                self.totals.changes += 1;
            }
            self.rejections = 0;
            self.unopposed_returns = 0;
            self.target = next;
        }
        next.filter(|_| self.can_leave() && self.needs_leaves())
    }
    pub fn harvest(&mut self, t: Seconds, patch: Option<Patch>, via_root: bool) {
        let arrive = t + if via_root {
            ROOT_TRAVEL
        } else {
            patch.map_or(HOME_TRIP, |p| self.travel[p.index()])
        };
        let started = self.workers.dispatch(Trip {
            ant: 0,
            patch,
            depart: t,
            arrive,
            scout: false,
        });
        assert!(started, "claim requires an available worker");
        if via_root && self.root.recruited == 0 {
            self.root.recruited = t;
        }
        if patch == Some(Patch::Heliconia) && self.soil_blocks < SOIL_BLOCKS {
            self.soil_blocks = 0;
        }
        if let Some(p) = patch {
            let route = &mut self.exploration[p.index()];
            if route.recruited == 0 {
                route.recruited = t;
            }
        }
    }
    pub fn harvest_home(&mut self, t: Seconds) {
        if self.can_leave() && self.needs_leaves() && self.home.leaves() > 0 {
            self.home.take(self.side);
            self.harvest(t, None, false);
        }
    }
    pub fn balanced(&self, now: Seconds, plants: &[Plant; Patch::ALL.len()]) -> bool {
        let total = &self.totals;
        let deliveries = total.arrivals();
        let in_flight = u64::from(self.committed() - self.queue);
        let claims = plants
            .iter()
            .chain([&self.home])
            .map(|p| p.claims[self.side.index()])
            .sum::<u64>();
        self.home.valid()
            && (!self.visits_enabled || self.visits_valid(now))
            && (!self.cultivation_enabled || self.cultivation_valid(now))
            && self
                .sanitation
                .as_ref()
                .is_none_or(|waste| waste.valid(now, total.processed, &self.workers))
            && self.interior.as_ref().is_none_or(|i| {
                i.valid(&self.workers, self.queue, self.store.capacity()) && total.overflow == 0
            })
            && claims == deliveries + total.lost + in_flight
            && deliveries
                == total.processed + total.overflow + u64::from(self.queue + self.cultivating)
            && u64::from(self.food) + total.spent + total.eaten
                == (24 + total.processed) * u64::from(FOOD)
            && u64::from(FOUNDING_WORKERS)
                + u64::from(self.initial_guards)
                + total.worker_births
                + total.soldier_births
                == u64::from(self.adults()) + total.hunger_deaths + total.age_deaths
            && total.alates == u64::from(self.winged) + total.flights * u64::from(FLIGHT_SIZE)
            && total.spent
                == (total.worker_births * 3 + total.soldier_births * 5 + total.alates * 8)
                    * u64::from(FOOD)
                    + self
                        .brood
                        .iter()
                        .map(|b| u64::from(b.kind.cost()))
                        .sum::<u64>()
            && self.brood.len() as u32 <= self.nursery.capacity()
            && self.brood_mask().count_ones() == self.brood.len() as u32
            && self.brood_mask() >> self.nursery.capacity() == 0
            && self.nursery.wing <= WING_WORK
            && (self.nursery.wing == 0 || (self.wilds && self.nursery.full == LAY_INTERVAL))
            && self.nursery.work <= (NURSERY_LIMIT - self.nursery.initial) * BED_WORK
            && self.food <= CAPACITY
            && self.store.work <= STORE_WORK
            && self.annex.work <= GARDEN_WORK
            && self.annex.processed <= total.processed / 2
            && (self.annex.processed == 0 || self.annex.work == GARDEN_WORK)
            && self.garden_progress < GARDEN_CREW
            && (self.queue > 0 || self.garden_progress == 0)
            && self.queue <= self.store.capacity()
            && self.root.delivered <= total.delivered[1 + Patch::Heliconia.index()]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_empty_inga_alone_is_insufficient_to_authorize_a_canopy_search() {
        let mut w = World::new(Settings::default())
            .with_canopy()
            .with_scout_detours();
        for _ in 0..1471 {
            w.advance_second();
        }
        let nest = &w.nests[Side::West.index()];
        let ready = |n: &Nest| n.search_open(Patch::Cacao, &w.plants);
        assert!(ready(nest));
        let mut untried = nest.clone();
        untried.exploration[Patch::Inga.index()].delivered = 0;
        assert!(!ready(&untried));
        let mut uninformed = nest.clone();
        uninformed.stripped[Patch::Inga.index()] = false;
        assert!(!ready(&uninformed));
        let mut stocked = nest.clone();
        stocked.food = CAPACITY;
        stocked.queue = stocked.store.capacity();
        assert!(!ready(&stocked));
    }

    #[test]
    fn care_stops_without_a_nurse_or_food_and_resumes_in_the_same_bed() {
        let mut nest = Nest::new(Side::West, Side::West, Settings::default());
        nest.wilds = true;
        nest.start_nursery();
        // The oldest brood need not be in the lowest-numbered places.
        for slot in [4, 2, 3, 0] {
            nest.brood.push(Brood {
                kind: Kind::Worker,
                slot,
                remaining: if slot == 4 { 1 } else { 2 },
            });
        }
        let before = nest.census().beds;
        let mut events = Vec::new();
        nest.workers.task.fill(Task::TendGarden);
        nest.workers.task[1] = Task::Rest;
        nest.mature(1, &mut events);
        assert_eq!(nest.census().beds, before);
        assert_eq!(nest.census().nurses, 0);

        nest.workers.task.fill(Task::Rest);
        nest.food = 0;
        nest.feed(2, &mut events);
        assert!(nest.hungry);
        nest.mature(2, &mut events);
        assert_eq!(nest.census().beds, before);
        assert_eq!(nest.census().nurses, 0);

        // Two free workers leave one on reserve and one nursing the
        // oldest three. Bed four empties, and bed zero receives no care.
        nest.food = FOOD;
        nest.feed(3, &mut events);
        nest.workers.task.fill(Task::TendGarden);
        nest.workers.task[5] = Task::Rest;
        nest.workers.task[9] = Task::Rest;
        nest.mature(3, &mut events);
        let after = nest.census();
        assert_eq!(after.nurse_ids[0], 6);
        assert!(after.nurse_ids[1..].iter().all(|&id| id == 0));
        assert_eq!(after.totals.worker_births, 1);
        assert_eq!(after.beds[4], None);
        assert_eq!(after.beds[0], before[0]);
        assert_eq!(after.beds[2], before[4]);
        assert_eq!(after.beds[3], before[4]);
    }

    #[test]
    fn a_retiring_carrier_finishes_the_indoor_return_before_leaving() {
        let side = Side::West;
        let mut w = World::new(Settings::default())
            .with_interior()
            .with_scout_detours();
        for _ in 0..70 {
            w.advance_second();
        }
        let workers = &mut w.nests[side.index()].workers;
        assert_eq!(workers.ids[1], 2);
        workers.retire[1] = 71;
        for t in 71..=80 {
            w.advance_second();
            assert!(matches!(w.task(side, 2), Some(Task::Transit(_))));
            assert_eq!(w.census(side).totals.age_deaths, 0);
            if t == 76 {
                assert_eq!(w.census(side).totals.arrivals(), 1);
            }
            assert!(w.balanced());
        }
        w.advance_second();
        assert_eq!(w.task(side, 2), None);
        assert_eq!(w.census(side).totals.age_deaths, 1);
        assert!(w.balanced());
    }

    #[test]
    fn starving_last_cutter_makes_one_cut_before_losing_the_load() {
        let mut w = World::new(Settings::default())
            .with_range()
            .with_scout_detours();
        let side = Side::West;
        let patch = Patch::Guava;
        while w.cut_schedule(patch).is_empty() {
            w.advance_second();
            assert!(w.seconds() < 60);
        }
        let (depart, arrive) = w.cut_schedule(patch)[0];
        let cut = (depart + arrive) / 2;
        // Isolate the outstanding claim in a nest with nobody else left
        // to feed. Keep retirement and food conservation exact.
        let nest = &mut w.nests[side.index()];
        nest.totals.age_deaths += u64::from(nest.adults() - 1);
        nest.guards.clear();
        for i in (0..nest.workers.task.len()).rev() {
            if !matches!(nest.workers.task[i], Task::Travel(tr) if !tr.scout) {
                nest.workers.remove(i);
            }
        }
        nest.totals.eaten += u64::from(nest.food);
        nest.food = 0;
        assert!(w.balanced());
        while w.seconds() <= arrive {
            let carriers = w.trips(side).filter(|tr| !tr.scout).count();
            let picked = usize::from(w.seconds() >= cut);
            let c = w.census(side);
            assert_eq!(carriers + picked, 1);
            assert_eq!(c.totals.lost, picked as u64);
            assert_eq!(c.totals.arrivals(), 0);
            assert_eq!(w.cut_schedule(patch), &[(depart, arrive)]);
            assert_eq!(
                w.plant(patch).leaves() + carriers as u32,
                FINITE_CUTS - picked as u32
            );
            w.advance_second();
            assert!(w.balanced());
        }
    }

    #[test]
    fn regrowth_after_a_failed_search_needs_another_scout() {
        let mut nest = Nest::new(Side::West, Side::West, Settings::default());
        let mut plants = Patch::ALL.map(|_| Plant::new(100, 0, Side::West));
        plants[0].stock = 0;
        let mut events = Vec::new();
        let route = Patch::Guava;
        let mut visit = |nest: &mut Nest,
                         at: Seconds,
                         plants: &mut [Plant; Patch::ALL.len()],
                         stock_after: u32| {
            assert!(nest.workers.dispatch(Trip {
                ant: 0,
                patch: Some(route),
                scout: true,
                depart: at,
                arrive: at + 23,
            }));
            nest.returns(at + 12, plants, &mut events);
            plants[0].stock = stock_after * LEAF;
            nest.returns(at + 23, plants, &mut events)[0]
        };
        assert!(!visit(&mut nest, 2, &mut plants, 10));
        assert_eq!(nest.seen[0], None);
        assert_eq!(nest.exploration[0].sighted, 0);
        assert!(visit(&mut nest, 35, &mut plants, 0));
        assert_eq!(nest.seen[0], Some(10));
        assert_eq!(nest.exploration[0].reported, 58);
        // On a known route an empty plant is useful news.
        assert!(visit(&mut nest, 67, &mut plants, 15));
        assert_eq!(nest.seen[0], Some(0));
        assert_eq!(events, [Event::Discovered(Side::West, route)]);
    }

    #[test]
    fn fresh_report_needs_enough_leaves_and_only_matters_on_a_working_route() {
        let mut nest = Nest::new(Side::West, Side::West, Settings::default());
        nest.enable_scout_detours();
        let mut plants = Patch::ALL.map(|_| Plant::new(100, 0, Side::West));
        let old = Some(Patch::Cecropia);
        let new = Some(Patch::Vine);
        let mut scout = [false; Patch::ALL.len()];
        scout[Patch::Vine.index()] = true;
        nest.target = old;
        nest.seen[Patch::Cecropia.index()] = Some(40);
        nest.seen[Patch::Vine.index()] = Some(56);
        nest.rejections = 41;
        assert_eq!(nest.choose(&plants, scout), old);

        nest.rejections = 42;
        assert_eq!(nest.choose(&plants, [false; Patch::ALL.len()]), old);
        // West needs 56 fragments for one 80-second round trip at 42/min.
        nest.seen[2] = Some(55);
        assert_eq!(nest.choose(&plants, scout), old);
        nest.seen[2] = Some(56);
        assert_eq!(nest.choose(&plants, scout), new);

        plants[2].blocked = true;
        assert_eq!(nest.choose(&plants, scout), old);
        plants[2].blocked = false;
        nest.preference = old;
        assert_eq!(nest.choose(&plants, scout), old);
        // Exhaustion breaks the standing preference and allows the last
        // credible scout report, even if no new scout returned this second.
        plants[1].stock = 0;
        nest.seen[2] = Some(30);
        assert_eq!(nest.choose(&plants, [false; Patch::ALL.len()]), new);
    }
}
