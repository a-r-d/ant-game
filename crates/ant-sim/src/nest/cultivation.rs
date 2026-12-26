//! An assigned gardener holds one cutting through pickup, carrying and
//! pressing. The same worker then walks back empty before taking other work.
use super::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cultivation {
    pub ant: AntId,
    /// One-based deposit number within this colony.
    pub cutting: u64,
    /// Originating storage slot. May be reused once the worker lifts the leaf.
    pub slot: u32,
    /// Zero for the original garden, one for the completed annex.
    pub bed: u32,
    pub since: Seconds,
}

impl Cultivation {
    pub(super) fn credit(self) -> Seconds {
        self.since + u64::from(return_age(self.bed))
    }
    pub(super) fn home(self) -> Seconds {
        self.since + u64::from(home_age(self.bed))
    }
}

impl Nest {
    // The store never drops a cutting. Deposits enter in arrival order,
    // so the remaining FIFO is exactly the tail of the deposit sequence.
    fn oldest_cutting(&self) -> u64 {
        self.totals.arrivals() - u64::from(self.queue) + 1
    }

    pub(crate) fn stored_ids(&self) -> [u64; STORE_LIMIT as usize] {
        let mut ids = [0; STORE_LIMIT as usize];
        if self.cultivation_enabled
            && let Some(store) = &self.interior
        {
            for (id, slot) in (self.oldest_cutting()..).zip(store.slots()) {
                ids[slot as usize] = id;
            }
        }
        ids
    }

    pub(super) fn cultivate(&mut self, now: Seconds) {
        let Some(store) = &mut self.interior else {
            unreachable!("cultivation requires storage");
        };
        let mut free = [true, self.annex.work == GARDEN_WORK];
        for job in self.workers.cultivation() {
            if now == job.since + 1 {
                // Keep this slot occupied through the pickup. At the lift
                // it becomes available to a waiting hauler on this tick.
                debug_assert_eq!(store.slots().next(), Some(job.slot));
                store.consume(1);
                self.queue -= 1;
                self.cultivating += 1;
                free[job.bed as usize] = false;
            }
            if now == job.credit() {
                self.cultivating -= 1;
                self.food += FOOD;
                self.totals.processed += 1;
                self.annex.processed += u64::from(job.bed == 1);
            }
        }
        // Reserve the full yield for every lifted cutting. Capacity is
        // checked before feeding so credit never relies on future spending.
        if self.queue == 0 || self.food + (self.cultivating + 1) * FOOD > CAPACITY {
            return;
        }
        // One pickup at a time, with a two-second headway per garden.
        let Some(bed) = free.iter().position(|&open| open) else {
            return;
        };
        let Some(i) = self
            .workers
            .task
            .iter()
            .position(|&task| task == Task::Rest)
        else {
            return;
        };
        let Some(slot) = store.slots().next() else {
            unreachable!("no slot for stored cutting");
        };
        self.workers.task[i] = Task::Cultivate(Cultivation {
            ant: self.workers.ids[i],
            cutting: self.oldest_cutting(),
            slot,
            bed: bed as u32,
            since: now,
        });
    }

    pub(super) fn cultivation_valid(&self, now: Seconds) -> bool {
        let Some(store) = &self.interior else {
            return false;
        };
        let mut carried = 0;
        // One bit per elapsed second. Ages cannot repeat, and consecutive
        // ages on a single bed would leave no space between two presses.
        let mut ages = [0u32; 2];
        let oldest = self.oldest_cutting();
        for (&id, task) in self.workers.ids.iter().zip(&self.workers.task) {
            let Task::Cultivate(job) = task else { continue };
            if id != job.ant
                || job.bed > u32::from(self.annex.work == GARDEN_WORK)
                || job.slot >= self.store.capacity()
                || job.since > now
                || now >= job.home()
                || job.cutting == 0
            {
                return false;
            }
            let age = now - job.since;
            let bit = 1 << age;
            if (ages[0] | ages[1]) & bit != 0 || ages[job.bed as usize] & (bit >> 1 | bit << 1) != 0
            {
                return false;
            }
            ages[job.bed as usize] |= bit;
            if age == 0 {
                if job.cutting != oldest || store.slots().next() != Some(job.slot) {
                    return false;
                }
            } else {
                if job.cutting >= oldest {
                    return false;
                }
                carried += u32::from(now < job.credit());
            }
        }
        let pickup = (ages[0] | ages[1]) & 1;
        carried == self.cultivating && self.food + (carried + pickup) * FOOD <= CAPACITY
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn opening(t: Seconds) -> World {
        let mut w = World::new(Settings::default())
            .with_scout_detours()
            .with_cultivation();
        for _ in 0..t {
            w.advance_second();
        }
        w
    }

    #[test]
    fn an_empty_food_store_cannot_cost_the_last_gardener_her_cutting() {
        let mut world = opening(77);
        let nest = &mut world.nests[Side::West.index()];
        let Some(first) = nest.workers.cultivation().next() else {
            panic!("no pickup")
        };
        // Leave only the gardener. The very next unpaid meal would kill
        // an idle worker. No fresh deposit can intervene in this fixture.
        for i in (0..nest.workers.ids.len()).rev() {
            if nest.workers.ids[i] != first.ant {
                nest.workers.remove(i);
            }
        }
        nest.guards.clear();
        nest.missed = 9;
        nest.food = 0;
        let mut events = Vec::new();
        for t in 78..=84 {
            nest.cultivate(t);
            nest.feed(t, &mut events);
            assert_eq!(nest.hungry, t < 82);
            assert_eq!(nest.totals.processed, u64::from(t >= 82));
            assert_eq!(nest.workers.task(first.ant), Some(Task::Cultivate(first)));
            assert!(nest.cultivation_valid(t));
        }
        assert_eq!(nest.totals.hunger_deaths, 0);
        assert_eq!(nest.food, FOOD - 3);
    }

    #[test]
    fn a_retiring_gardener_returns_empty_before_leaving_the_workforce() {
        let mut world = opening(77);
        let side = Side::West;
        let Some(first) = world.cultivation(side).next() else {
            panic!("no pickup")
        };
        let nest = &mut world.nests[side.index()];
        nest.workers.retire[first.ant as usize - 1] = 78;
        for _ in 78..=84 {
            world.advance_second();
            assert_eq!(world.task(side, first.ant), Some(Task::Cultivate(first)));
        }
        world.advance_second();
        assert_eq!(world.task(side, first.ant), None);
        assert_eq!(world.census(side).totals.age_deaths, 1);
        assert!(world.balanced());
    }

    #[test]
    fn two_lifted_cuttings_reserve_the_last_two_food_credits() {
        let mut world = opening(80);
        let nest = &mut world.nests[Side::West.index()];
        assert_eq!((nest.cultivating, nest.queue), (2, 1));
        nest.food = CAPACITY - 2 * FOOD;
        for t in 81..=84 {
            nest.returns(t, &world.plants, &mut Vec::new());
            nest.cultivate(t);
            assert_eq!(nest.queue, 1);
            assert!(nest.cultivation_valid(t));
        }
        assert_eq!(nest.food, CAPACITY);
        nest.food -= FOOD;
        nest.returns(85, &world.plants, &mut Vec::new());
        nest.cultivate(85);
        assert!(nest.cultivation_valid(85));
        assert!(
            nest.workers
                .cultivation()
                .any(|job| job.since == 85 && job.cutting == 3)
        );
    }
}
