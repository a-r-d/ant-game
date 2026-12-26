//! The two fungus beds share one collection point and one waste passage.
//! Scrap numbers follow formation order, retaining gaps after crumbling.
use super::*;

const CUTTINGS: u64 = SCRAP_INTERVAL as u64;
const WAITING: usize = 3;
const PILE: usize = WASTE_LIMIT as usize;
const COMPOST: Seconds = COMPOST_SECONDS as Seconds;
const DROP: Seconds = DISPOSE_AGE as Seconds;
const HOME: Seconds = DISPOSAL_HOME as Seconds;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct WasteRun {
    pub ant: AntId,
    pub scrap: u64,
    /// Pickup starts here. Lift at +1, cross the chamber boundary at
    /// +3, drop at +8, return across the boundary at +13, home at +16.
    pub since: Seconds,
}

impl WasteRun {
    /// The scrap has left the collection point and has yet to reach the pile.
    pub fn carrying(self, now: Seconds) -> bool {
        now > self.since && now < self.since + DROP
    }
    pub(super) fn finished(self, now: Seconds) -> bool {
        now >= self.since + HOME
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Sanitation {
    pub generated: u64,
    /// Includes the scrap reserved for pickup until the worker lifts it.
    pub waiting: u32,
    /// Formation numbers at the collection point, oldest first, zero padded.
    pub pending: [u64; WAITING],
    pub delivered: u64,
    pub composted: u64,
    pub crumbled: u64,
    /// First occupied place composts at this second. Zero for an empty pile.
    pub next_compost: Seconds,
    /// Deposited scrap numbers, oldest first, zero padded.
    pub pile: [u64; PILE],
    /// Physical positions parallel to the chronological pile, numbered
    /// from one. Zero means empty or an older scenario without positions.
    pub pile_slots: [u32; PILE],
    /// Reserved at pickup and retained through the empty walk back.
    pub job_slot: u32,
    pub job: Option<WasteRun>,
    pub(crate) bay_enabled: bool,
    pub(super) pressure: u32,
    pub(super) work: u32,
}

impl Sanitation {
    pub(super) fn capacity(&self) -> u32 {
        if self.work == WASTE_WORK {
            WASTE_LIMIT
        } else {
            WASTE_INITIAL
        }
    }

    pub(super) fn needed(&self) -> u32 {
        if self.pressure == WASTE_PRESSURE {
            WASTE_WORK - self.work
        } else {
            0
        }
    }

    fn depth(&self) -> usize {
        (self.delivered - self.composted) as usize
    }

    pub(super) fn advance(&mut self, now: Seconds, processed: u64, workers: &mut Workers) {
        // A place freed by composting can accept a new reservation now.
        if self.next_compost == now {
            self.pile.rotate_left(1);
            self.pile[PILE - 1] = 0;
            self.pile_slots.rotate_left(1);
            self.pile_slots[PILE - 1] = 0;
            self.composted += 1;
            self.next_compost = if self.depth() == 0 { 0 } else { now + COMPOST };
        }
        if let Some(run) = self.job {
            match now - run.since {
                1 => {
                    debug_assert_eq!(self.pending[0], run.scrap);
                    self.pending.rotate_left(1);
                    self.pending[WAITING - 1] = 0;
                    self.waiting -= 1;
                }
                DROP => {
                    let depth = self.depth();
                    self.pile[depth] = run.scrap;
                    self.pile_slots[depth] = self.job_slot;
                    self.delivered += 1;
                    if depth == 0 {
                        self.next_compost = now + COMPOST;
                    }
                }
                HOME => {
                    self.job = None;
                    self.job_slot = 0;
                }
                _ => {}
            }
        }
        // Gardeners have already taken their workers. Reserve a place for
        // this load through deposit, then hold the worker through the return.
        if self.job.is_none()
            && self.waiting > 0
            && self.depth() < self.capacity() as usize
            && let Some(i) = workers.task.iter().position(|&job| job == Task::Rest)
        {
            let run = WasteRun {
                ant: workers.ids[i],
                scrap: self.pending[0],
                since: now,
            };
            workers.task[i] = Task::Waste(run);
            self.job = Some(run);
            if self.bay_enabled {
                // Use the first vacant place in the original room before
                // entering the new bay. Composting never moves other loads.
                let Some(slot) = (1..=self.capacity()).find(|s| !self.pile_slots.contains(s))
                else {
                    unreachable!("a reserved load requires a free place")
                };
                self.job_slot = slot;
            }
        }
        // Count distinct new scraps that find the room full. A single
        // empty place is normal between composting and the next deposit.
        // More free space clears a transient episode, but a requested bay
        // can resume after a pause even if demand has eased.
        if self.bay_enabled
            && self.pressure < WASTE_PRESSURE
            && self.depth() + 1 < WASTE_INITIAL as usize
        {
            self.pressure = 0;
        }
        // Count finished cuttings from both beds. Fresh scraps become
        // eligible for collection on the next second at the earliest.
        while self.generated < processed / CUTTINGS {
            self.generated += 1;
            if self.bay_enabled && self.depth() == WASTE_INITIAL as usize {
                self.pressure = (self.pressure + 1).min(WASTE_PRESSURE);
            }
            if self.waiting as usize == WAITING {
                self.crumbled += 1;
            } else {
                self.pending[self.waiting as usize] = self.generated;
                self.waiting += 1;
            }
        }
    }

    fn valid_slots(&self, now: Seconds) -> bool {
        if !self.bay_enabled {
            return self.work == 0
                && self.pressure == 0
                && self.job_slot == 0
                && self.pile_slots == [0; PILE];
        }
        if self.pressure > WASTE_PRESSURE
            || self.work > WASTE_WORK
            || self.work > 0 && self.pressure != WASTE_PRESSURE
        {
            return false;
        }
        let mut occupied = 0u32;
        for (&id, &slot) in self.pile.iter().zip(&self.pile_slots) {
            if (id == 0) != (slot == 0) || slot > self.capacity() {
                return false;
            }
            if slot != 0 {
                if occupied & (1 << slot) != 0 {
                    return false;
                }
                occupied |= 1 << slot;
            }
        }
        let Some(run) = self.job else {
            return self.job_slot == 0;
        };
        if self.job_slot == 0 || self.job_slot > self.capacity() {
            return false;
        }
        if now < run.since + DROP {
            occupied & (1 << self.job_slot) == 0
        } else {
            self.pile_slots[..self.depth()].last() == Some(&self.job_slot)
        }
    }

    pub(super) fn valid(&self, now: Seconds, processed: u64, workers: &Workers) -> bool {
        if self.generated != processed / CUTTINGS
            || self.composted > self.delivered
            || self.depth() > self.capacity() as usize
            || self.waiting as usize > WAITING
            || (self.depth() == 0) != (self.next_compost == 0)
            || self.next_compost != 0 && !(now + 1..=now + COMPOST).contains(&self.next_compost)
        {
            return false;
        }
        let mut crew = workers
            .ids
            .iter()
            .zip(&workers.task)
            .filter_map(|(&id, task)| match task {
                Task::Waste(run) => Some((id, *run)),
                _ => None,
            });
        if crew.next() != self.job.map(|run| (run.ant, run)) || crew.next().is_some() {
            return false;
        }
        let (pile, empty) = self.pile.split_at(self.depth());
        let (pending, spare) = self.pending.split_at(self.waiting as usize);
        let mut carrying = None;
        if let Some(run) = self.job {
            if run.since > now || run.finished(now) {
                return false;
            }
            let age = now - run.since;
            if age < DROP && self.depth() == self.capacity() as usize
                || age == 0 && pending.first() != Some(&run.scrap)
                || age >= DROP && pile.last() != Some(&run.scrap)
            {
                return false;
            }
            if run.carrying(now) {
                carrying = Some(run.scrap);
            }
        }
        let mut last = 0;
        for &id in pile.iter().chain(carrying.iter()).chain(pending) {
            if id <= last || id > self.generated {
                return false;
            }
            last = id;
        }
        self.valid_slots(now)
            && empty.iter().chain(spare).all(|&id| id == 0)
            && self.generated
                == self.delivered
                    + self.crumbled
                    + u64::from(self.waiting)
                    + u64::from(carrying.is_some())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_delayed_scrap_never_counts_as_repeated_pressure() {
        let mut waste = Sanitation {
            bay_enabled: true,
            generated: 8,
            delivered: 8,
            next_compost: 5,
            pile: [1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 0],
            pile_slots: [1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 0],
            ..Sanitation::default()
        };
        // Nobody can pick up the ninth scrap. Two successive composts
        // clear this short episode without requesting construction.
        let mut workers = Workers::new();
        for t in 1..=48 {
            waste.advance(t, 9 * CUTTINGS, &mut workers);
            assert!(waste.valid(t, 9 * CUTTINGS, &workers));
            assert_eq!(waste.waiting, 1);
            assert_eq!(waste.pressure, u32::from(t < 48));
            assert_eq!(waste.needed(), 0);
        }
    }

    #[test]
    fn the_bay_uses_only_the_remainder_of_the_same_excavation_crew() {
        let mut nest = Nest::new(Side::West, Side::West, Settings::default());
        nest.sanitation = Some(Sanitation {
            bay_enabled: true,
            pressure: WASTE_PRESSURE,
            ..Sanitation::default()
        });
        nest.allow_digging(true);
        nest.store.demand = LAY_INTERVAL;
        nest.store.work = STORE_WORK - 2;
        nest.annex.allowed = true;
        nest.annex.first = true;
        nest.annex.demand = LAY_INTERVAL;
        nest.annex.work = GARDEN_WORK - 1;
        nest.excavate();
        let c = nest.census();
        assert_eq!(
            (c.garden_diggers, c.store_diggers, c.waste_diggers),
            (1, 1, 0)
        );
        nest.workers.task.fill(Task::Rest);
        nest.excavate();
        let c = nest.census();
        assert_eq!((c.store_diggers, c.waste_diggers, c.waste_work), (1, 1, 1));
        nest.workers.task.fill(Task::Rest);
        nest.food = nest.reserve() + 1;
        nest.excavate();
        assert_eq!(nest.census().waste_work, 2);
        nest.workers.task.fill(Task::Rest);
        nest.food = nest.reserve();
        nest.excavate();
        assert_eq!(nest.census().waste_work, 2);
        nest.food = CAPACITY;
        nest.hungry = true;
        nest.excavate();
        assert_eq!(nest.census().waste_work, 2);
    }

    #[test]
    fn a_worker_finishes_the_return_even_if_due_to_retire_or_starving() {
        let side = Side::West;
        let mut world = World::new(Settings::default())
            .with_scout_detours()
            .with_sanitation();
        for _ in 0..154 {
            world.advance_second();
        }
        let Some(job) = world.sanitation(side).job else {
            panic!("no pickup")
        };
        let nest = &mut world.nests[side.index()];
        let Some(i) = nest.workers.ids.iter().position(|&id| id == job.ant) else {
            panic!("missing worker")
        };
        nest.workers.retire[i] = 155;

        // In a separate nest with no guards or other workers, the next
        // missed meal would kill an idle worker.
        let mut hungry = nest.clone();
        hungry.guards.clear();
        hungry.food = 0;
        hungry.missed = 9;
        for i in (0..hungry.workers.ids.len()).rev() {
            if hungry.workers.ids[i] != job.ant {
                hungry.workers.remove(i);
            }
        }
        hungry.feed(155, &mut Vec::new());
        assert!(hungry.hungry);
        assert_eq!(hungry.workers.task(job.ant), Some(Task::Waste(job)));

        for _ in 155..170 {
            world.advance_second();
            assert_eq!(world.task(side, job.ant), Some(Task::Waste(job)));
        }
        world.advance_second();
        assert_eq!(world.task(side, job.ant), None);
        assert_eq!(world.census(side).totals.age_deaths, 1);
        assert_eq!(world.sanitation(side).pile[0], 1);
        assert!(world.balanced());
    }
}
