//! Types shared by the portable simulation, native recorder and future client.
//! These are logical types, not a raw-memory wire format.
use core::fmt;
pub mod approach;
pub use approach::approach_length;

pub const HZ: u64 = 20;
pub const FOUNDING_WORKERS: u32 = 24;
pub const CUTS_PER_MINUTE: u32 = 42;
/// Brood places and the worker-seconds needed to open one more.
pub const NURSERY_INITIAL: u32 = 6;
pub const NURSERY_LIMIT: u32 = 10;
pub const BED_WORK: u32 = 90;
/// The deep brood room and its entrance open together.
pub const WING_BEDS: u32 = 3;
pub const WING_WORK: u32 = WING_BEDS * BED_WORK;
pub const NURSERY_BEDS: u32 = NURSERY_LIMIT + WING_BEDS;
/// Seconds of care per individual, and brood per nurse in older scenarios.
pub const BROOD_CARE: u32 = 78;
pub const NURSE_LOAD: u32 = 3;
/// One-way walk from the nursery entrance to a particular bed.
pub const fn visit_seconds(slot: u32) -> u32 {
    if slot < NURSERY_LIMIT { 2 } else { 5 }
}
pub const DIG_CREW: u32 = 2;
/// Fresh cutting slots before and after opening the annex.
pub const STORE_INITIAL: u32 = 20;
pub const STORE_LIMIT: u32 = 36;
pub const STORE_WORK: u32 = 180;
/// Worker-seconds to dig the second fungus chamber.
pub const GARDEN_WORK: u32 = 240;
/// Processed cuttings per scrap, and simulation seconds for one disposal.
pub const SCRAP_INTERVAL: u32 = 24;
pub const COMPOST_SECONDS: u32 = 43;
pub const DISPOSE_AGE: u32 = 8;
pub const DISPOSAL_HOME: u32 = 16;
/// Heap places and the sustained backlog and digging needed to add four.
pub const WASTE_INITIAL: u32 = 8;
pub const WASTE_LIMIT: u32 = 12;
pub const WASTE_PRESSURE: u32 = 2;
pub const WASTE_WORK: u32 = 240;
/// Age of an individual cutting assignment, measured from pickup.
/// The second garden is two seconds farther along the gallery.
pub const fn press_age(bed: u32) -> u32 {
    if bed == 0 { 4 } else { 6 }
}
pub const fn return_age(bed: u32) -> u32 {
    press_age(bed) + 1
}
pub const fn home_age(bed: u32) -> u32 {
    press_age(bed) * 2
}
/// The longer path to Heliconia. Its distinct round trip encodes the
/// path on a live trip, including after the other path closes or reopens.
pub const ROOT_TRAVEL: Seconds = 112;
pub fn root_trip(scout: bool, duration: Seconds) -> bool {
    duration == if scout { ROOT_TRAVEL / 2 } else { ROOT_TRAVEL }
}

/// The plant offers one slot each time its cutting credit crosses a minute.
/// Neighboring slots alternate margins. An insert gets at least five seconds
/// to recover before another worker from the same trail can reach it.
pub fn cut_section(depart: Seconds) -> usize {
    ((depart % 240 * u64::from(CUTS_PER_MINUTE) / 60) % 4) as usize
}
pub type Seconds = u64;

/// Local to a nest. Never reused within one run, even after a death.
pub type AntId = u64;

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum Side {
    West,
    East,
}
impl Side {
    pub const ALL: [Self; 2] = [Self::West, Self::East];
    pub const fn index(self) -> usize {
        self as usize
    }
    pub const fn other(self) -> Self {
        match self {
            Self::West => Self::East,
            Self::East => Self::West,
        }
    }
}
impl fmt::Display for Side {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::West => "West",
            Self::East => "East",
        })
    }
}

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum Patch {
    Guava,
    Cecropia,
    Vine,
    Heliconia,
    Piper,
    Inga,
    Cacao,
}
impl Patch {
    pub const NEARBY: [Self; 3] = [Self::Guava, Self::Cecropia, Self::Vine];
    pub const AUTHORED: [Self; 4] = [Self::Guava, Self::Cecropia, Self::Vine, Self::Heliconia];
    pub const GENERATED: [Self; 3] = [Self::Piper, Self::Inga, Self::Cacao];
    pub const ALL: [Self; 7] = [
        Self::Guava,
        Self::Cecropia,
        Self::Vine,
        Self::Heliconia,
        Self::Piper,
        Self::Inga,
        Self::Cacao,
    ];
    pub const fn index(self) -> usize {
        self as usize
    }
}
impl fmt::Display for Patch {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::Guava => "Guava",
            Self::Cecropia => "Cecropia",
            Self::Vine => "Vine",
            Self::Heliconia => "Heliconia",
            Self::Piper => "Piper",
            Self::Inga => "Inga",
            Self::Cacao => "Cacao",
        })
    }
}

/// Applied before the next simulation tick. A closure stops new departures.
/// Existing trips may finish and a preference survives a temporary closure.
#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum Order {
    Prefer(Side, Option<Patch>),
    Block(Patch, bool),
}

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub enum Event {
    Discovered(Side, Patch),
    Trail(Side, Option<Patch>, Option<Patch>),
    Flight(Side, u32),
    Shortage(Side, bool),
    Order(Order),
}

/// A trip reserves one fragment at departure, except for scouts. The ID of a
/// claim is (colony, worker, departure). Travel can be sampled between ticks.
#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub struct Trip {
    pub ant: AntId,
    /// None is the nest's private shrub.
    pub patch: Option<Patch>,
    pub scout: bool,
    pub depart: Seconds,
    pub arrive: Seconds,
}
impl Trip {
    pub fn via_root(self) -> bool {
        self.patch == Some(Patch::Heliconia) && root_trip(self.scout, self.arrive - self.depart)
    }
    pub fn carrying(self, tick: u64) -> bool {
        !self.scout && tick >= (self.depart + self.arrive) * HZ / 2 && tick < self.arrive * HZ
    }
    pub fn progress(self, tick: u64) -> f32 {
        let duration = (self.arrive - self.depart) * HZ;
        tick.saturating_sub(self.depart * HZ).min(duration) as f32 / duration as f32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cut_occurs_halfway_even_on_odd_duration_trips() {
        let t = Trip {
            ant: 8,
            patch: Some(Patch::Guava),
            scout: false,
            depart: 20,
            arrive: 43,
        };
        let halfway = 31 * HZ + HZ / 2;
        assert_eq!(t.progress(0), 0.);
        assert_eq!(t.progress(halfway), 0.5);
        assert_eq!(t.progress(55 * HZ), 1.);
        assert!(!t.carrying(halfway - 1));
        assert!(t.carrying(halfway));
        assert!(!t.carrying(t.arrive * HZ));
        assert!(!Trip { scout: true, ..t }.carrying(halfway));
    }
}

/// Browser snapshots are explicitly laid out little-endian u32 words.
/// A trip carries its timing, so the client interpolates without per-frame IPC.
pub mod snapshot {
    pub const VERSION: u32 = 19;
    pub const PATCHES: usize = super::Patch::ALL.len();
    pub const NEST: usize = 10;
    pub const REPORTS: usize = 3 + 2 * NEST;
    // Per nest: preference seconds left, winged, garden queue, route changes,
    // consecutive lost cuts, patience. One row per patch follows in index order.
    pub const REPORT_SUMMARY: usize = 6;
    // Last known leaves (MAX if unknown), report age, haulers, deliveries, round trip (0 for an inactive site).
    pub const PATCH_REPORT: usize = 5;
    pub const REPORT: usize = REPORT_SUMMARY + PATCHES * PATCH_REPORT;
    // Bitmask of the first flight after starting a race. Zero also means free play.
    pub const RACE_WINNER: usize = REPORTS + 2 * REPORT;
    // Seven plants, each with canopy fullness in thousandths followed by
    // West and East ages of their four most recent cuts (4 x u8 seconds).
    pub const CANOPY: usize = RACE_WINNER + 1;
    pub const PLANT: usize = 3;
    // Cumulative leaves actually processed by each colony, including home.
    pub const PROCESSED: usize = CANOPY + PLANT * PATCHES;
    // West then East, in patch order. First scout departure, sighting,
    // report home, recruit departure, delivery (seconds, zero if pending)
    // and traffic wear (0..=255). Empty sectors have no stock report.
    pub const EXPLORATION: usize = PROCESSED + 2;
    pub const ROUTE: usize = 6;
    // Worker, soldier and winged adults raised by each nursery.
    pub const NURSERY_WORK: usize = EXPLORATION + ROUTE * 2 * PATCHES;
    // West then East: usable brood places, workers digging this second,
    // cumulative worker-seconds of excavation, automatic digging enabled.
    pub const DIG: usize = NURSERY_WORK + 2;
    pub const DIG_STRIDE: usize = 4;
    // West then East: total cutting slots, diggers, worker-seconds
    // and a flag indicating priority over the nursery. DIG controls both.
    pub const STORE: usize = DIG + 2 * DIG_STRIDE;
    pub const STORE_STRIDE: usize = 4;
    // Per colony: first scout departure, sighting, report, recruitment,
    // deliveries over the root and the regular soil path's closure flag.
    pub const ROOT: usize = STORE + 2 * STORE_STRIDE;
    pub const ROOT_STRIDE: usize = 6;
    // Per colony: worker-seconds, diggers, priority, construction demand,
    // leaves processed at the second bed and total gardeners this second.
    pub const SECOND_BED: usize = ROOT + 2 * ROOT_STRIDE;
    pub const SECOND_BED_STRIDE: usize = 6;
    pub const RANGE: usize = SECOND_BED + 2 * SECOND_BED_STRIDE;
    // Seven shared stands, then each colony's private shrub. Available stock,
    // attached fragments including outbound loads, and reservable capacity.
    pub const STOCK: usize = RANGE + 1;
    pub const STOCK_STRIDE: usize = 3;
    // Finite Guava and Vine departures in order of physical removal. Each
    // grant yields one of forty pieces, even if two trails share the plant.
    pub const CUTS: usize = STOCK + (PATCHES + 2) * STOCK_STRIDE;
    pub const PIECES: usize = 40;
    pub const INTERIOR: usize = CUTS + 2 * PIECES;
    // Occupied slot mask and inbound count precede the original trip key,
    // simulation phase, phase start and reserved or just-deposited slot.
    pub const PORT: usize = INTERIOR + 1;
    pub const TRANSIT: usize = 7;
    pub const MAX_TRANSIT: usize = 128;
    pub const PORT_STRIDE: usize = 4 + MAX_TRANSIT * TRANSIT;
    pub const DESCEND: u32 = 0;
    pub const WAIT: u32 = 1;
    pub const STORE_DROP: u32 = 2;
    pub const RETURN: u32 = 3;
    pub const WILDS: usize = PORT + 2 * PORT_STRIDE;
    // Revealed on the first scout departure. Coordinates are signed whole
    // world units. The key selects deterministic local terrain details.
    pub const SITES: usize = WILDS + 1;
    pub const SITE_STRIDE: usize = 4;
    pub const WING_WORK_AT: usize = SITES + super::Patch::GENERATED.len() * SITE_STRIDE;
    pub const WING_STRIDE: usize = 3;
    // In wilds each bed is zero if empty. Otherwise bits 8..9 identify
    // worker (1), soldier (2) or winged (3) and the low byte counts care.
    // The last five words hold the legacy team's IDs, zero during visits.
    pub const BROOD_AT: usize = WING_WORK_AT + 2 * WING_STRIDE;
    pub const BROOD_BEDS: usize = super::NURSERY_BEDS as usize;
    pub const MAX_NURSES: usize = super::NURSERY_BEDS.div_ceil(super::NURSE_LOAD) as usize;
    pub const BROOD_STRIDE: usize = BROOD_BEDS + MAX_NURSES;
    pub const VISITS: usize = BROOD_AT + 2 * BROOD_STRIDE;
    pub const VISIT_AT: usize = VISITS + 1;
    pub const VISIT_WORDS: usize = 3;
    pub const VISIT_STRIDE: usize = 1 + BROOD_BEDS * VISIT_WORDS;
    pub const CULTIVATION: usize = VISIT_AT + 2 * VISIT_STRIDE;
    pub const CULTIVATE_AT: usize = CULTIVATION + 1;
    pub const SLOT_COUNT: usize = super::STORE_LIMIT as usize;
    pub const CULTIVATE_WORDS: usize = 5;
    // Each bed accepts one assignment every two seconds.
    pub const MAX_CULTIVATE: usize = (super::home_age(0) + super::home_age(1)) as usize / 2;
    pub const CULTIVATE_STRIDE: usize = SLOT_COUNT + 1 + MAX_CULTIVATE * CULTIVATE_WORDS;
    pub const SANITATION: usize = CULTIVATE_AT + 2 * CULTIVATE_STRIDE;
    pub const SANITATION_AT: usize = SANITATION + 1;
    pub const SANITATION_STRIDE: usize = 11 + super::WASTE_LIMIT as usize;
    pub const CANOPY_ROUTE: usize = SANITATION_AT + 2 * SANITATION_STRIDE;
    pub const WASTE_BAY: usize = CANOPY_ROUTE + 1;
    pub const BAY_AT: usize = WASTE_BAY + 1;
    // Work, crew count, usable capacity, pressure, two digger IDs,
    // the porter's slot and a physical slot for each deposited scrap.
    pub const BAY_STRIDE: usize = 7 + super::WASTE_LIMIT as usize;
    // One bit per shared trip in this packet, including the other bank.
    // Workers can change row when other trips finish. The simulation
    // owns the choice for the full trip and repacks it on every snapshot.
    pub const OUTER_RETURN: usize = BAY_AT + 2 * BAY_STRIDE;
    pub const HEADER: usize = OUTER_RETURN + MAX_TRIPS.div_ceil(32);

    pub fn outer_return(data: &[u32], row: usize) -> bool {
        data[OUTER_RETURN + row / 32] & (1 << (row % 32)) != 0
    }
    pub const WALK_TO_BED: u32 = 1;
    pub const TEND: u32 = 2;
    pub const WALK_BACK: u32 = 3;
    pub const WAIT_FOOD: u32 = 4;

    /// Care credited to the previous occupants this second. A bed may
    /// already contain a new egg when the previous occupant emerged.
    pub fn credited(data: &[u32], side: u32) -> u32 {
        data[VISIT_AT + side as usize * VISIT_STRIDE]
    }

    /// One exclusive [worker ID, phase, phase start] row per bed.
    pub fn visits(data: &[u32], side: u32) -> &[[u32; VISIT_WORDS]] {
        let at = VISIT_AT + side as usize * VISIT_STRIDE;
        data[at + 1..at + VISIT_STRIDE].as_chunks::<VISIT_WORDS>().0
    }

    pub fn port(side: u32) -> usize {
        PORT + side as usize * PORT_STRIDE
    }

    /// Each occupied slot carries a colony-local, one-based deposit number.
    pub fn stored_ids(data: &[u32], side: u32) -> &[u32] {
        let at = CULTIVATE_AT + side as usize * CULTIVATE_STRIDE;
        &data[at..at + SLOT_COUNT]
    }

    /// Gardener, deposit number, original slot, destination bed, pickup second.
    pub fn cultivation(data: &[u32], side: u32) -> &[[u32; CULTIVATE_WORDS]] {
        let at = CULTIVATE_AT + side as usize * CULTIVATE_STRIDE + SLOT_COUNT;
        let count = data[at] as usize;
        data[at + 1..at + 1 + count * CULTIVATE_WORDS]
            .as_chunks::<CULTIVATE_WORDS>()
            .0
    }

    /// Each FIFO holds colony-local scrap IDs, oldest first and zero-padded.
    /// At age zero the job reserves pending[0]. After release the same ID
    /// appears in the heap while the porter returns with empty jaws.
    #[derive(Clone, Copy, Debug, PartialEq, Eq)]
    pub struct Waste {
        pub generated: u32,
        pub delivered: u32,
        pub composted: u32,
        pub crumbled: u32,
        pub next_compost: u32,
        pub pending: [u32; 3],
        pub ant: u32,
        pub scrap: u32,
        pub since: u32,
        pub pile: [u32; super::WASTE_LIMIT as usize],
        pub work: u32,
        pub crew: u32,
        pub capacity: u32,
        pub pressure: u32,
        pub digger_ids: [u32; 2],
        /// One-based physical places, zero in the original waste replay.
        pub job_slot: u32,
        pub pile_slots: [u32; super::WASTE_LIMIT as usize],
    }

    pub fn sanitation(data: &[u32], side: u32) -> Waste {
        let at = SANITATION_AT + side as usize * SANITATION_STRIDE;
        let r = &data[at..at + SANITATION_STRIDE];
        let start = BAY_AT + side as usize * BAY_STRIDE;
        let bay = &data[start..start + BAY_STRIDE];
        Waste {
            generated: r[0],
            delivered: r[1],
            composted: r[2],
            crumbled: r[3],
            next_compost: r[4],
            pending: core::array::from_fn(|i| r[5 + i]),
            ant: r[8],
            scrap: r[9],
            since: r[10],
            pile: core::array::from_fn(|i| r[11 + i]),
            work: bay[0],
            crew: bay[1],
            capacity: bay[2],
            pressure: bay[3],
            digger_ids: [bay[4], bay[5]],
            job_slot: bay[6],
            pile_slots: core::array::from_fn(|i| bay[7 + i]),
        }
    }

    pub fn passengers(data: &[u32], side: u32) -> &[[u32; TRANSIT]] {
        let p = port(side);
        let n = data[p] as usize;
        data[p + 4..p + 4 + n * TRANSIT].as_chunks::<TRANSIT>().0
    }
    pub const TRIP: usize = 6;
    pub const MAX_TRIPS: usize = 256;
    pub const CAPACITY: usize = HEADER + TRIP * MAX_TRIPS;
    pub const VERSION_INDEX: usize = 0;
    pub const SECONDS: usize = 1;
    pub const LENGTH: usize = 2;

    fn valid_visits(data: &[u32], side: u32, beds: &[u32], capacity: u32, max_id: u32) -> bool {
        let now = data[SECONDS];
        let mask = credited(data, side);
        let rows = visits(data, side);
        let mut active = 0;
        if mask >> capacity != 0 {
            return false;
        }
        for (slot, &[id, phase, since]) in rows.iter().enumerate() {
            let care = mask & (1 << slot) != 0;
            if id == 0 {
                if phase != 0 || since != 0 || care {
                    return false;
                }
                continue;
            }
            active += 1;
            if id > max_id
                || slot >= capacity as usize
                || since > now
                || rows[..slot].iter().any(|r| r[0] == id)
                || passengers(data, side).iter().any(|r| r[0] == id)
                || data[HEADER..]
                    .as_chunks::<TRIP>()
                    .0
                    .iter()
                    .any(|r| r[0] == side && r[1] == id)
            {
                return false;
            }
            let on_path = now - since < super::visit_seconds(slot as u32);
            let bed = beds[slot];
            let valid = match phase {
                WALK_TO_BED => on_path && !care && bed != 0,
                TEND => care && bed & 255 > 0,
                WALK_BACK => on_path && care == (now == since) && bed & 255 == 0,
                WAIT_FOOD => !care && bed != 0,
                _ => false,
            };
            if !valid {
                return false;
            }
        }
        active <= data[3 + NEST * side as usize + 1]
    }

    fn valid_nursery(data: &[u32], side: u32) -> bool {
        let i = side as usize;
        let at = BROOD_AT + i * BROOD_STRIDE;
        let record = &data[at..at + BROOD_STRIDE];
        let visits_at = VISIT_AT + i * VISIT_STRIDE;
        if data[VISITS] == 0
            && data[visits_at..visits_at + VISIT_STRIDE]
                .iter()
                .any(|&v| v != 0)
        {
            return false;
        }
        if data[WILDS] == 0 {
            return record.iter().all(|&word| word == 0);
        }
        let nest = 3 + i * NEST;
        let dig = DIG + i * DIG_STRIDE;
        let wing = WING_WORK_AT + i * WING_STRIDE;
        let excavated = data[dig + 2];
        let full = (super::NURSERY_LIMIT - super::NURSERY_INITIAL) * super::BED_WORK;
        let capacity = data[dig];
        let extra = u32::from(data[wing] == super::WING_WORK) * super::WING_BEDS;
        if excavated > full
            || (data[wing] != 0 && excavated != full)
            || capacity != super::NURSERY_INITIAL + excavated / super::BED_WORK + extra
        {
            return false;
        }
        let (beds, nurses) = record.split_at(BROOD_BEDS);
        let mut occupied = 0u32;
        for (slot, &word) in beds.iter().enumerate() {
            if word != 0 {
                if !(1..=3).contains(&(word >> 8)) || word & 255 >= super::BROOD_CARE {
                    return false;
                }
                occupied |= 1 << slot;
            }
        }
        if occupied >> capacity != 0
            || occupied.count_ones() != data[nest + 9]
            || occupied >> super::NURSERY_LIMIT != data[wing + 2]
        {
            return false;
        }
        // Assignments precede this tick's emergence and laying. An adult
        // may have just left the last bed, with her nurse still on duty.
        let count = nurses.partition_point(|&id| id != 0);
        let (active, padding) = nurses.split_at(count);
        let max_id = super::FOUNDING_WORKERS.saturating_add(data[NURSERY_WORK + i]);
        if data[VISITS] != 0 {
            return nurses.iter().all(|&id| id == 0)
                && valid_visits(data, side, beds, capacity, max_id);
        }
        if count as u32 > capacity.div_ceil(super::NURSE_LOAD).min(data[nest + 1])
            || padding.iter().any(|&id| id != 0)
            || active.iter().any(|&id| id == 0 || id > max_id)
            || active.windows(2).any(|pair| pair[0] >= pair[1])
        {
            return false;
        }
        !passengers(data, side)
            .iter()
            .any(|r| active.contains(&r[0]))
            && !data[HEADER..]
                .as_chunks::<TRIP>()
                .0
                .iter()
                .any(|r| r[0] == side && active.contains(&r[1]))
    }

    fn valid_cultivation(data: &[u32], side: u32) -> bool {
        let i = side as usize;
        let at = CULTIVATE_AT + i * CULTIVATE_STRIDE;
        let record = &data[at..at + CULTIVATE_STRIDE];
        if data[CULTIVATION] == 0 {
            return record.iter().all(|&v| v == 0);
        }
        let count = record[SLOT_COUNT] as usize;
        let annex = SECOND_BED + i * SECOND_BED_STRIDE;
        let capacity = data[STORE + i * STORE_STRIDE];
        let delivered = data[3 + i * NEST + 5];
        if count > MAX_CULTIVATE
            || data[annex + 5] as usize != count
            || capacity > super::STORE_LIMIT
            || record[SLOT_COUNT + 1 + count * CULTIVATE_WORDS..]
                .iter()
                .any(|&v| v != 0)
        {
            return false;
        }
        let slots = stored_ids(data, side);
        let mut mask = 0u64;
        for (slot, &cut) in slots.iter().enumerate().filter(|&(_, &v)| v != 0) {
            if slot >= capacity as usize || cut > delivered || slots[..slot].contains(&cut) {
                return false;
            }
            mask |= 1 << slot;
        }
        let p = port(side);
        if mask != u64::from(data[p + 1]) | (u64::from(data[p + 2]) << 32)
            || mask.count_ones() != data[REPORTS + i * REPORT + 2]
        {
            return false;
        }
        let rows = cultivation(data, side);
        let max_id = super::FOUNDING_WORKERS.saturating_add(data[NURSERY_WORK + i]);
        let mut carried = 0;
        for (j, &[ant, cut, slot, bed, since]) in rows.iter().enumerate() {
            let Some(age) = data[SECONDS].checked_sub(since) else {
                return false;
            };
            if ant == 0
                || ant > max_id
                || cut == 0
                || cut > delivered
                || slot >= capacity
                || bed > 1
                || (bed == 1 && data[annex] != super::GARDEN_WORK)
                || age >= super::home_age(bed)
                || (age == 0 && slots[slot as usize] != cut)
                || (age > 0 && slots.contains(&cut))
                || rows[..j].iter().any(|r| {
                    r[0] == ant
                        || r[1] == cut
                        || r[4] == since
                        || (r[3] == bed && r[4].abs_diff(since) < 2)
                })
                || visits(data, side).iter().any(|r| r[0] == ant)
                || passengers(data, side).iter().any(|r| r[0] == ant)
                || data[HEADER..]
                    .as_chunks::<TRIP>()
                    .0
                    .iter()
                    .any(|r| r[0] == side && r[1] == ant)
            {
                return false;
            }
            if (1..super::return_age(bed)).contains(&age) {
                carried += 1;
            }
        }
        data[PROCESSED + i].checked_add(mask.count_ones() + carried) == Some(delivered)
    }

    // Disposal and digging each use real workers. Check against every
    // other assignment in the packet, even during the empty trip home.
    fn available_for_waste(data: &[u32], side: u32, id: u32) -> bool {
        id > 0
            && id <= super::FOUNDING_WORKERS.saturating_add(data[NURSERY_WORK + side as usize])
            && !cultivation(data, side).iter().any(|r| r[0] == id)
            && !visits(data, side).iter().any(|r| r[0] == id)
            && !passengers(data, side).iter().any(|r| r[0] == id)
            && !data[HEADER..]
                .as_chunks::<TRIP>()
                .0
                .iter()
                .any(|r| r[0] == side && r[1] == id)
    }

    fn valid_bay(data: &[u32], side: u32, w: Waste, size: usize) -> bool {
        let i = side as usize;
        if data[WASTE_BAY] == 0 {
            return size <= super::WASTE_INITIAL as usize;
        }
        let capacity = if w.work == super::WASTE_WORK {
            super::WASTE_LIMIT
        } else {
            super::WASTE_INITIAL
        };
        let digs = [
            data[DIG + i * DIG_STRIDE + 1],
            data[STORE + i * STORE_STRIDE + 1],
            data[SECOND_BED + i * SECOND_BED_STRIDE + 1],
            data[WING_WORK_AT + i * WING_STRIDE + 1],
            w.crew,
        ];
        if w.capacity != capacity
            || w.work > super::WASTE_WORK
            || w.crew > w.work
            || w.pressure > super::WASTE_PRESSURE
            || (w.work != 0 && w.pressure != super::WASTE_PRESSURE)
            || digs.map(u64::from).into_iter().sum::<u64>() > u64::from(super::DIG_CREW)
        {
            return false;
        }
        for (j, &id) in w.digger_ids.iter().enumerate() {
            if j >= w.crew as usize {
                if id != 0 {
                    return false;
                }
            } else if id == w.ant
                || (j != 0 && id <= w.digger_ids[j - 1])
                || !available_for_waste(data, side, id)
            {
                return false;
            }
        }
        // The FIFO and physical slots use the same index. Composting
        // releases one slot without shifting any of the other scraps.
        for (j, &slot) in w.pile_slots.iter().enumerate() {
            if j >= size {
                if slot != 0 {
                    return false;
                }
            } else if !(1..=capacity).contains(&slot) || w.pile_slots[..j].contains(&slot) {
                return false;
            }
        }
        if w.ant == 0 {
            return w.job_slot == 0;
        }
        if !(1..=capacity).contains(&w.job_slot) {
            return false;
        }
        if data[SECONDS].saturating_sub(w.since) < super::DISPOSE_AGE {
            !w.pile_slots.contains(&w.job_slot)
        } else {
            w.pile_slots[..size].last() == Some(&w.job_slot)
        }
    }

    fn valid_waste(data: &[u32], side: u32) -> bool {
        let i = side as usize;
        if data[WASTE_BAY] == 0 {
            let at = BAY_AT + i * BAY_STRIDE;
            if data[at..at + BAY_STRIDE].iter().any(|&v| v != 0) {
                return false;
            }
        }
        if data[SANITATION] == 0 {
            let at = SANITATION_AT + i * SANITATION_STRIDE;
            return data[at..at + SANITATION_STRIDE].iter().all(|&v| v == 0);
        }
        let w = sanitation(data, side);
        let now = data[SECONDS];
        let pending = w.pending.partition_point(|&v| v != 0);
        let size = w.pile.partition_point(|&v| v != 0);
        if !valid_bay(data, side, w, size)
            || w.generated != data[PROCESSED + i] / super::SCRAP_INTERVAL
            || w.delivered.checked_sub(w.composted) != Some(size as u32)
            || (size == 0 && w.next_compost != 0)
            || (size > 0
                && !(1..=super::COMPOST_SECONDS).contains(&w.next_compost.saturating_sub(now)))
            || w.pending[pending..]
                .iter()
                .chain(&w.pile[size..])
                .any(|&v| v != 0)
        {
            return false;
        }
        let Some(age) = now.checked_sub(w.since) else {
            return false;
        };
        let carrying = w.ant != 0 && (1..super::DISPOSE_AGE).contains(&age);
        let accounted =
            u64::from(w.delivered) + u64::from(w.crumbled) + pending as u64 + u64::from(carrying);
        if accounted != u64::from(w.generated) {
            return false;
        }
        // Scraps that crumbled can leave holes in the ID sequence, but an
        // older one can never overtake another or be in two places at once.
        let mut last = w.composted;
        for &id in w.pile[..size]
            .iter()
            .chain(carrying.then_some(&w.scrap))
            .chain(&w.pending[..pending])
        {
            if id <= last || id > w.generated {
                return false;
            }
            last = id;
        }
        if w.ant == 0 {
            return w.scrap == 0 && w.since == 0;
        }
        available_for_waste(data, side, w.ant)
            && w.scrap != 0
            && age < super::DISPOSAL_HOME
            && (age != 0 || w.pending[0] == w.scrap)
            && (age >= super::DISPOSE_AGE || size < w.capacity.max(super::WASTE_INITIAL) as usize)
            && (age < super::DISPOSE_AGE || w.pile[..size].last() == Some(&w.scrap))
    }

    pub fn valid(data: &[u32]) -> bool {
        if data.len() < HEADER
            || data[VERSION_INDEX] != VERSION
            || data[RANGE] > 1
            || data[INTERIOR] > data[RANGE]
            || data[WILDS] > data[INTERIOR]
            || data[VISITS] > data[WILDS]
            || data[CULTIVATION] > data[VISITS]
            || data[SANITATION] > data[CULTIVATION]
            || data[CANOPY_ROUTE] > data[SANITATION]
            || data[WASTE_BAY] > data[CANOPY_ROUTE]
            || data[RACE_WINNER] > 3
            || data[LENGTH] as usize != data.len()
            || data.len() > CAPACITY
            || !(data.len() - HEADER).is_multiple_of(TRIP)
        {
            return false;
        }
        let routes = if data[WASTE_BAY] == 0 {
            0
        } else {
            (data.len() - HEADER) / TRIP
        };
        for (i, &word) in data[OUTER_RETURN..HEADER].iter().enumerate() {
            let used = routes.saturating_sub(i * 32);
            if used < 32 && word >> used != 0 {
                return false;
            }
        }
        let now = data[SECONDS];
        let mut reachable = super::Patch::AUTHORED.len() as u32;
        let mut allowed = data[WILDS];
        for (index, site) in data[SITES..WING_WORK_AT]
            .as_chunks::<SITE_STRIDE>()
            .0
            .iter()
            .enumerate()
        {
            if index == super::Patch::Cacao.index() - super::Patch::AUTHORED.len() {
                allowed &= data[CANOPY_ROUTE];
            }
            if site[0] > allowed
                || (site[0] == 0 && site[1..].iter().any(|&v| v != 0))
                || (site[0] != 0 && site[3] == 0)
            {
                return false;
            }
            allowed = site[0];
            reachable += site[0];
        }
        for side in [0, 1] {
            let wing = WING_WORK_AT + side as usize * WING_STRIDE;
            let work = data[wing];
            if work > data[WILDS] * super::WING_WORK
                || data[wing + 1] > work.min(super::DIG_CREW)
                || data[wing + 2] >= 1 << super::WING_BEDS
                || (work < super::WING_WORK && data[wing + 2] != 0)
            {
                return false;
            }
            let p = port(side);
            if data[p] as usize > MAX_TRANSIT
                || data[p + 3] > data[p]
                || (data[INTERIOR] == 0 && data[p] != 0)
                || !valid_nursery(data, side)
                || !valid_cultivation(data, side)
                || !valid_waste(data, side)
            {
                return false;
            }
            for &[ant, patch, depart, arrive, stage, since, slot] in passengers(data, side) {
                let capacity = data[STORE + side as usize * STORE_STRIDE];
                if ant == 0
                    || !(1..=reachable).contains(&patch)
                    || depart >= arrive
                    || arrive > since
                    || since > now
                    || stage > RETURN
                    || if stage < STORE_DROP {
                        slot != u32::MAX
                    } else {
                        slot >= capacity || slot >= super::STORE_LIMIT
                    }
                {
                    return false;
                }
            }
        }
        data[HEADER..].as_chunks::<TRIP>().0.iter().all(|r| {
            r[0] < 2
                && r[1] != 0
                && (1..=reachable).contains(&r[2])
                && r[3] <= 1
                && r[4] <= now
                && r[5] > now
        })
    }
}
