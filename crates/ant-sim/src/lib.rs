//! Continuous, headless leafcutter model. One clock, no host-provided time,
//! I/O or entropy. All accounting uses integers. See docs/headless.md.
mod interior;
mod nest;
mod twig;
mod wilds;
mod workers;
pub use ant_protocol::*;
pub use interior::{DESCENT, RETURN, Transit, TransitPhase, UNLOAD};
use nest::Nest;
pub use nest::{
    Census, Cultivation, Exploration, Kind as BroodKind, Occupant, Root, Sanitation, Totals, Visit,
    VisitPhase, WasteRun,
};
pub use wilds::Site;
pub use workers::Task;

/// One food unit covers a single adult for five minutes.
pub const FOOD: u32 = 300;
pub const FLIGHT_SIZE: u32 = 16;
pub const HOME_TRIP: u64 = 30;
/// Total number of removable fragments on each small plant in range play.
pub const FINITE_CUTS: u32 = 40;

/// The two policies receive identical rules. Mirroring exchanges their starting
/// conditions, including the order in which they win the first disputed claim.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Settings {
    pub seed: u64,
    pub mirror: bool,
    pub reserve_seconds: u32,
    pub switch_stock: u32,
    /// Consider another known patch after N closely spaced lost cuts.
    /// Zero keeps a trail until it empties, even under competition.
    pub yield_after: u32,
    pub extra_soldier: Option<Side>,
    /// Percentage of normal shared regrowth. The private shrubs are unchanged.
    pub regrowth_percent: u32,
}
impl Default for Settings {
    fn default() -> Self {
        Self {
            seed: 2027,
            mirror: false,
            reserve_seconds: 60,
            switch_stock: 30,
            yield_after: 0,
            extra_soldier: None,
            regrowth_percent: 100,
        }
    }
}

// Reproducible variation keyed to identity, independent of iteration order.
fn draw(seed: u64, key: u64, range: u32) -> u32 {
    let mut x = seed.wrapping_add(key.wrapping_mul(0x9e3779b97f4a7c15));
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d049bb133111eb);
    ((x ^ (x >> 31)) % u64::from(range)) as u32
}

/// One patch owns all claims. Stock is measured in 1/6,000 of a leaf.
/// Growth in leaves per 100 minutes then adds this many units per second.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Plant {
    pub capacity: u32,
    pub growth_per_100_minutes: u32,
    pub blocked: bool,
    pub contested: u64,
    pub claims: [u64; 2],
    pub replenished: u64,
    stock: u32,
    credit: u32,
    priority: Side,
}
const LEAF: u32 = 6000;
impl Plant {
    fn new(capacity: u32, growth: u32, priority: Side) -> Self {
        Self {
            capacity,
            growth_per_100_minutes: growth,
            blocked: false,
            contested: 0,
            claims: [0; 2],
            replenished: 0,
            stock: capacity * LEAF,
            credit: 0,
            priority,
        }
    }
    pub fn leaves(&self) -> u32 {
        self.stock / LEAF
    }
    fn grow(&mut self) {
        let gain = self
            .growth_per_100_minutes
            .min(self.capacity * LEAF - self.stock);
        self.stock += gain;
        self.replenished += u64::from(gain);
        // A cutter slot is usable this second only. Never bank a burst.
        self.credit = (self.credit % 60) + CUTS_PER_MINUTE;
    }
    fn grant(&mut self, requests: [bool; 2]) -> Option<Side> {
        if self.blocked || self.credit < 60 || self.leaves() == 0 {
            return None;
        }
        let owner = match requests {
            [false, false] => return None,
            [true, false] => Side::West,
            [false, true] => Side::East,
            [true, true] => {
                self.contested += 1;
                let first = self.priority;
                self.priority = first.other();
                first
            }
        };
        self.take(owner);
        Some(owner)
    }
    fn take(&mut self, owner: Side) {
        self.claims[owner.index()] += 1;
        self.stock -= LEAF;
    }
    fn valid(&self) -> bool {
        self.stock <= self.capacity * LEAF
            && u64::from(self.capacity * LEAF) + self.replenished
                == u64::from(self.stock) + self.claims.iter().sum::<u64>() * u64::from(LEAF)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct World {
    tick: u64,

    plants: [Plant; Patch::ALL.len()],
    frontier: bool,
    canopy: bool,
    sites: [Option<Site>; Patch::ALL.len()],
    // Only Guava and Vine need a permanent record of their last cuts.
    finite: Option<[Vec<(Seconds, Seconds)>; 2]>,
    // Shared future Heliconia pickup times by blade section. A soil
    // forager can arrive before a worker already out on the longer path.
    root_cuts: [Seconds; 4],
    nests: [Nest; 2],
    events: Vec<Event>,
}
impl World {
    pub fn new(settings: Settings) -> Self {
        let bank = |s: Side| if settings.mirror { s.other() } else { s };
        let plants = Patch::ALL.map(|p| {
            let i = p.index() as u64;
            let first = bank(Side::ALL[draw(settings.seed, 12 + i, 2) as usize]);
            if Patch::GENERATED.contains(&p) {
                return Plant::new(0, 0, first);
            }
            // A stand of broad blades can sustain many more trips, but
            // hauling a cutting back ties up a worker for nearly two minutes.
            let (cap, regrowth) = if p == Patch::Heliconia {
                (330 + draw(settings.seed, i + 1, 81), 19)
            } else {
                (98 + draw(settings.seed, i + 1, 69), 15)
            };
            let growth =
                (regrowth + draw(settings.seed, i + 5, 10)) * settings.regrowth_percent.min(500);
            Plant::new(cap, growth, first)
        });
        let nests = Side::ALL.map(|side| Nest::new(side, bank(side), settings));
        Self {
            tick: 0,
            plants,
            frontier: false,
            canopy: false,
            sites: [None; Patch::ALL.len()],
            finite: None,
            root_cuts: [0; 4],
            nests,
            events: Vec::with_capacity(16),
        }
    }
    /// Add the far stand beyond the three original trails. Each colony
    /// must establish the crossing and find the new stand independently.
    /// After that, scouts can propose a more productive route even if
    /// the current one is not congested.
    #[must_use]
    pub fn with_frontier(mut self) -> Self {
        if !self.frontier {
            for nest in &mut self.nests {
                nest.start_nursery();
            }
        }
        self.frontier = true;
        self
    }
    /// Start on two small, finite foraging grounds. The larger stands
    /// beyond them flush new leaves at a bounded rate.
    ///
    /// # Panics
    /// Choosing the finite opening after the clock starts would destroy
    /// existing reservations, so select it before advancing the world.
    #[must_use]
    pub fn with_range(mut self) -> Self {
        if !self.in_range() {
            assert_eq!(self.tick, 0, "choose the plant supply before advancing");
            self = self.with_frontier();
            self.finite = Some(std::array::from_fn(|_| {
                Vec::with_capacity(FINITE_CUTS as usize)
            }));
            for nest in &mut self.nests {
                nest.start_range();
            }
            for p in Patch::AUTHORED {
                let plant = &mut self.plants[p.index()];
                let (capacity, rate) = match p {
                    Patch::Guava | Patch::Vine => (FINITE_CUTS, 0),
                    Patch::Cecropia => (200, 41),
                    Patch::Heliconia => (340, 41),
                    Patch::Piper | Patch::Inga | Patch::Cacao => unreachable!(),
                };
                let growth = rate * self.nests[0].growth_percent();
                plant.capacity = capacity;
                plant.stock = capacity * LEAF;
                plant.growth_per_100_minutes = growth;
            }
        }
        self
    }
    /// Include the journey through the entrance, both storage galleries
    /// and the return leg when budgeting workers and food.
    #[must_use]
    pub fn with_interior(mut self) -> Self {
        if !self.in_interior() {
            assert_eq!(self.tick, 0, "select indoor transport before advancing");
            self = self.with_range();
            for nest in &mut self.nests {
                nest.interior = Some(interior::Interior::default());
            }
        }
        self
    }
    /// Begin with smaller renewable stands beyond the two finite blades.
    /// A nest must search for new sources as its scouts report scarcity.
    ///
    /// # Panics
    /// Select this mode before issuing the first tick, to preserve all claims.
    #[must_use]
    pub fn with_wilds(mut self) -> Self {
        if !self.wilds() {
            assert_eq!(self.tick, 0, "choose the forest before advancing");
            self = self.with_interior();
            for nest in &mut self.nests {
                nest.wilds = true;
            }
            for (p, capacity, rate) in [(Patch::Cecropia, 54, 28), (Patch::Heliconia, 80, 40)] {
                let plant = &mut self.plants[p.index()];
                plant.capacity = capacity;
                plant.stock = capacity * LEAF;
                plant.growth_per_100_minutes = rate * self.nests[0].growth_percent();
            }
        }
        self
    }
    pub fn wilds(&self) -> bool {
        self.nests[0].wilds
    }
    /// Send an individual nurse from the main nursery to each occupied
    /// bed. Includes the forest, indoor transport and excavation.
    ///
    /// # Panics
    /// Select the nursing model before advancing the world.
    #[must_use]
    pub fn with_visits(mut self) -> Self {
        if !self.visits_enabled() {
            assert_eq!(self.tick, 0, "choose brood care before advancing");
            self = self.with_wilds();
            for nest in &mut self.nests {
                nest.visits_enabled = true;
            }
        }
        self
    }
    pub fn visits_enabled(&self) -> bool {
        self.nests[0].visits_enabled
    }
    /// Carry individual stored cuttings into the fungus gardens. Includes
    /// individual brood visits, the forest and underground transport.
    ///
    /// # Panics
    /// Select the garden model before advancing the world.
    #[must_use]
    pub fn with_cultivation(mut self) -> Self {
        if !self.cultivation_enabled() {
            assert_eq!(self.tick, 0, "choose garden transport before advancing");
            self = self.with_visits();
            for nest in &mut self.nests {
                nest.cultivation_enabled = true;
            }
        }
        self
    }
    pub fn cultivation_enabled(&self) -> bool {
        self.nests[0].cultivation_enabled
    }
    /// Collect scraps from both fungus gardens and compost them in the
    /// waste chamber. Includes cultivation and all its prerequisites.
    ///
    /// # Panics
    /// Select sanitation before advancing the world.
    #[must_use]
    pub fn with_sanitation(mut self) -> Self {
        if !self.sanitation_enabled() {
            assert_eq!(self.tick, 0, "choose sanitation before advancing");
            self = self.with_cultivation();
            for nest in &mut self.nests {
                nest.sanitation = Some(Sanitation::default());
            }
        }
        self
    }
    pub fn sanitation_enabled(&self) -> bool {
        self.nests[0].sanitation.is_some()
    }
    /// Search either side of Inga for a third finite stand. Includes the
    /// full underground economy and all previous expeditions.
    ///
    /// # Panics
    /// Select the canopy before advancing the world.
    #[must_use]
    pub fn with_canopy(mut self) -> Self {
        if !self.canopy {
            assert_eq!(self.tick, 0, "choose the canopy before advancing");
            self = self.with_sanitation();
            self.canopy = true;
        }
        self
    }
    pub fn canopy_enabled(&self) -> bool {
        self.canopy
    }
    /// Expand a repeatedly full waste chamber using spare diggers.
    /// Includes the canopy, the entire indoor economy and two return
    /// grooves across the creek.
    ///
    /// # Panics
    /// Choose the excavation model before advancing the world.
    #[must_use]
    pub fn with_waste_bay(mut self) -> Self {
        if !self.waste_bay_enabled() {
            assert_eq!(self.tick, 0, "choose the waste bay before advancing");
            self = self.with_canopy();
            for waste in self
                .nests
                .iter_mut()
                .filter_map(|nest| nest.sanitation.as_mut())
            {
                waste.bay_enabled = true;
            }
        }
        self
    }
    /// Let a returned scout redirect a first search past a bare Piper.
    /// In the control East leaves the last piece for West.
    ///
    /// # Panics
    /// Choose this rule before any departures.
    #[must_use]
    pub fn with_rival_fork(mut self, leave_one: bool) -> Self {
        assert_eq!(self.tick, 0, "choose the fork before advancing");
        self = self.with_waste_bay();
        for nest in &mut self.nests {
            nest.bare_piper = Some(0);
        }
        self.nests[Side::East.index()].leave_last = leave_one;
        self
    }
    /// First bare Piper report at this nest, or zero until it arrives.
    pub fn bare_piper(&self, side: Side) -> Seconds {
        self.nests[side.index()].bare_piper.unwrap_or(0)
    }

    /// Give each colony a limited first search beyond Heliconia.
    ///
    /// # Panics
    /// Choose this rule before any departures.
    #[must_use]
    pub fn with_search(mut self) -> Self {
        assert_eq!(self.tick, 0, "choose the search policy before advancing");
        self = self.with_waste_bay();
        for nest in &mut self.nests {
            nest.short_return = Some(0);
        }
        self
    }
    /// Second the first empty survey reached home, or zero if none.
    pub fn search_miss(&self, side: Side) -> Seconds {
        self.nests[side.index()].short_return.unwrap_or(0)
    }

    pub fn waste_bay_enabled(&self) -> bool {
        self.nests[0]
            .sanitation
            .as_ref()
            .is_some_and(|w| w.bay_enabled)
    }
    /// Earlier scenarios have no waste ledger and return empty records.
    pub fn sanitation(&self, side: Side) -> Sanitation {
        self.nests[side.index()].sanitation.unwrap_or_default()
    }
    /// Garden workers from pickup through the empty walk back.
    pub fn cultivation(&self, side: Side) -> impl Iterator<Item = Cultivation> + '_ {
        self.nests[side.index()].workers.cultivation()
    }
    /// Local deposit number by occupied slot. Zero for an empty slot or
    /// a scenario without individual garden assignments.
    pub fn stored_ids(&self, side: Side) -> [u64; STORE_LIMIT as usize] {
        self.nests[side.index()].stored_ids()
    }
    /// An outbound search creates a shared physical destination. A nest
    /// can recruit to it only after receiving its own scout's report.
    pub fn site(&self, p: Patch) -> Option<Site> {
        self.sites[p.index()]
    }
    pub fn in_interior(&self) -> bool {
        self.nests[0].interior.is_some()
    }
    pub fn transit(&self, side: Side) -> impl Iterator<Item = Transit> + '_ {
        self.nests[side.index()].workers.transit()
    }
    /// One bit per occupied slot. Approaching workers still have their leaf.
    pub fn stored(&self, side: Side) -> u64 {
        self.nests[side.index()]
            .interior
            .as_ref()
            .map_or(0, interior::Interior::stored)
    }
    pub fn in_range(&self) -> bool {
        self.finite.is_some()
    }
    fn finite_slot(patch: Patch) -> Option<usize> {
        match patch {
            Patch::Guava => Some(0),
            Patch::Vine => Some(1),
            _ => None,
        }
    }
    /// Departure and return of every reservation in physical cutting order,
    /// including future pickups. Other plants and scenarios have no schedule.
    pub fn cut_schedule(&self, patch: Patch) -> &[(Seconds, Seconds)] {
        match (&self.finite, Self::finite_slot(patch)) {
            (Some(slots), Some(i)) => &slots[i],
            _ => &[],
        }
    }
    /// Private shrub stock excludes reserved cuttings, just like a shared stand.
    pub fn home(&self, side: Side) -> &Plant {
        &self.nests[side.index()].home
    }
    /// Pause or resume all excavation, retaining work and open space.
    pub fn allow_digging(&mut self, side: Side, allowed: bool) {
        if self.frontier {
            self.nests[side.index()].allow_digging(allowed);
        }
    }
    /// Give the storage annex first call on the next available diggers.
    pub fn favor_store(&mut self, side: Side, value: bool) {
        if self.frontier {
            self.nests[side.index()].favor_store(value);
        }
    }
    /// Let a sustained garden backlog justify an early second station,
    /// ahead of either other project. Their relative priority is unchanged.
    pub fn favor_garden(&mut self, side: Side, value: bool) {
        if self.frontier {
            self.nests[side.index()].favor_garden(value);
        }
    }
    /// Suspend or resume second garden construction independently. Does
    /// not demolish an existing garden or affect leaf processing.
    pub fn allow_annex(&mut self, side: Side, allowed: bool) {
        if self.frontier {
            self.nests[side.index()].allow_annex(allowed);
        }
    }
    /// Stop new soil departures to Heliconia for one nest. Scouts and
    /// foragers already out keep their original route and any claim.
    pub fn close_soil(&mut self, side: Side, closed: bool) {
        if self.frontier {
            self.nests[side.index()].close_soil(closed);
        }
    }
    pub fn patches(&self) -> &'static [Patch] {
        if self.canopy {
            &Patch::ALL
        } else if self.wilds() {
            &Patch::ALL[..Patch::Cacao.index()]
        } else if self.frontier {
            &Patch::AUTHORED
        } else {
            &Patch::NEARBY
        }
    }
    /// Let both nests leave a productive but contested plant only when a
    /// returning scout confirms another trail can sustain a round trip.
    /// Uses `yield_after` losses, or a full minute of cutter capacity (42)
    /// when that setting is zero. Up to 42 unopposed deliveries can extend
    /// that threshold. Exhaustion and player orders take priority.
    #[must_use]
    pub fn with_scout_detours(mut self) -> Self {
        for nest in &mut self.nests {
            nest.enable_scout_detours();
        }
        self
    }
    pub fn tick(&self) -> u64 {
        self.tick
    }
    pub fn seconds(&self) -> Seconds {
        self.tick / HZ
    }
    pub fn plant(&self, p: Patch) -> &Plant {
        &self.plants[p.index()]
    }
    pub fn census(&self, s: Side) -> Census {
        self.nests[s.index()].census()
    }
    pub fn trips(&self, s: Side) -> impl Iterator<Item = Trip> + '_ {
        self.nests[s.index()].workers.trips()
    }
    /// Same order as `trips`, paired with each homeward groove for snapshots.
    pub fn routed_trips(&self, side: Side) -> impl Iterator<Item = (Trip, bool)> + '_ {
        self.nests[side.index()].workers.routed_trips()
    }
    /// The homeward creek groove, reserved at departure. Private shrubs,
    /// idle workers, ants already inside and earlier scenarios return false.
    pub fn outer_return(&self, side: Side, ant: AntId) -> bool {
        self.nests[side.index()].workers.outer_return(ant)
    }
    pub fn task(&self, s: Side, id: AntId) -> Option<Task> {
        self.nests[s.index()].workers.task(id)
    }
    /// Planning time for a new hauler. Use each issued trip's timestamps
    /// to follow it, since it can outlive a closure or a new discovery.
    pub fn trip_seconds(&self, s: Side, p: Patch) -> u64 {
        self.nests[s.index()].distance(p)
    }
    /// Uncharted plants cannot preempt a valid standing or timed order.
    pub fn can_prefer(&self, side: Side, patch: Patch) -> bool {
        (!self.in_range() && Patch::NEARBY.contains(&patch))
            || self.nests[side.index()].reported(patch)
    }
    /// Takes effect at the next planning step. Does not mutate issued claims.
    pub fn order(&mut self, order: Order) {
        match order {
            Order::Block(p, _) if !self.patches().contains(&p) => {}
            // Do not replace a valid order while a scout is still returning.
            Order::Prefer(s, Some(p)) if !self.can_prefer(s, p) => {}
            Order::Block(p, b) => self.plants[p.index()].blocked = b,
            Order::Prefer(s, p) => self.nests[s.index()].preference = p,
        }
    }
    /// Advance one 50ms tick. Travel is sampled from trip endpoints, so
    /// intervening visual ticks need no scan of the population.
    pub fn step(&mut self) -> &[Event] {
        self.events.clear();
        self.tick += 1;
        if self.tick.is_multiple_of(HZ) {
            self.settle();
        }
        &self.events
    }
    /// Batch a whole game second, preserving the subsecond phase. Events
    /// belong to the crossed second boundary and expire on the next step.
    pub fn advance_second(&mut self) -> &[Event] {
        self.events.clear();
        self.tick += HZ;
        self.settle();
        &self.events
    }
    fn settle(&mut self) {
        let t = self.seconds();
        let patches = self.patches();
        for &p in patches {
            self.plants[p.index()].grow();
        }
        // Complete both economies and collect intentions before spending
        // any shared stock. No nest can see the other's future claims.
        let mut wants = self
            .nests
            .each_mut()
            .map(|n| n.settle(t, &self.plants, patches, &mut self.events, &mut self.sites));
        // Both nests have made their decisions. Create shared stock for
        // any new scout route before either scout can reach the plant.
        if self.wilds() {
            for p in Patch::GENERATED {
                let i = p.index();
                let plant = &mut self.plants[i];
                if let Some(mut site) = self.sites[i]
                    && plant.capacity == 0
                {
                    plant.capacity = site.capacity;
                    plant.stock = site.capacity * LEAF;
                    let points = Patch::GENERATED
                        .map(|p| self.site(p).map_or((0, 0, 0), |s| (s.x, s.z, s.key)));
                    // Measure the same curve the scene samples. Quantize
                    // only once, before the first scout books the crossing.
                    site.length = (approach_length(p, points) + 5) / 10;
                    self.sites[i] = Some(site);
                    for n in &mut self.nests {
                        n.travel[i] = site.travel;
                    }
                }
            }
        }
        for &p in patches {
            let mut via_root = [false; 2];
            if p == Patch::Heliconia {
                // Root workers take four seconds longer to reach the leaf.
                // Divert any soil departure that would put two jaws at the
                // blade at once or recut a section before it recovers.
                for (i, nest) in self.nests.iter_mut().enumerate() {
                    if wants[i] != Some(p) {
                        continue;
                    }
                    let cut = t + nest.travel[p.index()] / 2;
                    let busy =
                        cut < self.root_cuts[cut_section(t)] + 5 || self.root_cuts.contains(&cut);
                    via_root[i] = nest.haul_via_root(busy);
                    if busy && !via_root[i] {
                        wants[i] = None;
                        let stand = &self.plants[p.index()];
                        if stand.credit >= 60 && stand.leaves() > 0 {
                            nest.soil_blocked();
                        }
                    }
                }
            }
            if let Some(side) = self.plants[p.index()].grant(wants.map(|w| w == Some(p))) {
                let root = via_root[side.index()];
                if let (Some(slots), Some(i)) = (&mut self.finite, Self::finite_slot(p)) {
                    let arrive = t + self.nests[side.index()].travel[p.index()];
                    let slot = &mut slots[i];
                    // The opposite bank can take longer to reach this plant.
                    // No new reservation changes the order of past pickups.
                    let index = slot.partition_point(|&(a, b)| (a + b, a) < (t + arrive, t));
                    slot.insert(index, (t, arrive));
                }
                if root {
                    self.root_cuts[cut_section(t)] = t + ROOT_TRAVEL / 2;
                }
                self.nests[side.index()].harvest(t, Some(p), root);
                let other = side.other().index();
                if wants[other] == Some(p) {
                    self.nests[other].missed_cut(t);
                }
            }
        }
        let split = self.waste_bay_enabled();
        for n in &mut self.nests {
            n.harvest_home(t);
            if split {
                n.workers.reserve_returns(t, &self.sites);
            }
            if self.frontier {
                n.excavate();
            }
        }
        debug_assert!(self.balanced());
    }
    /// Check stock, food, nursery, adult and in-flight cargo identities.
    pub fn balanced(&self) -> bool {
        self.plants.iter().all(Plant::valid)
            && Patch::GENERATED.into_iter().all(|p| {
                let (capacity, travel) = self
                    .site(p)
                    .map_or((0, 0), |site| (site.capacity, site.travel));
                self.plant(p).capacity == capacity
                    && self.plant(p).replenished == 0
                    && self.nests.iter().all(|n| n.travel[p.index()] == travel)
            })
            && self
                .nests
                .iter()
                .all(|n| n.balanced(self.seconds(), &self.plants))
            && (!self.in_range()
                || [Patch::Guava, Patch::Vine].into_iter().all(|p| {
                    let cuts = self.cut_schedule(p);
                    cuts.len() as u64 == self.plant(p).claims.iter().sum::<u64>()
                        && cuts.len() <= FINITE_CUTS as usize
                }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn actual_grants_leave_time_to_reuse_each_cut() {
        let mut plant = Plant::new(1, LEAF, Side::West);
        let mut last = [None; 4];
        let mut count = [0; 4];
        // Include the wrap of the four-minute section clock.
        for t in 1..=480 {
            plant.grow();
            if plant.grant([true, false]).is_some() {
                let slot = cut_section(t);
                if let Some(previous) = last[slot].replace(t) {
                    assert!(t - previous >= 5);
                }
                count[slot] += 1;
            }
        }
        assert_eq!(count, [2 * CUTS_PER_MINUTE; 4]);
    }

    #[test]
    fn simultaneous_last_claim_alternates_and_never_overdraws() {
        let mut plant = Plant::new(1, LEAF, Side::West);
        for side in [Side::West, Side::East, Side::West, Side::East] {
            plant.grow();
            plant.credit = 60;
            assert_eq!(plant.grant([true, true]), Some(side));
            assert_eq!(plant.grant([true, true]), None);
            assert!(plant.valid());
        }
    }
}
