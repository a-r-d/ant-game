//! The two fungus beds share one collection point and one waste passage.
//! Scrap numbers follow formation order, retaining gaps after crumbling.
use super::*;

const CUTTINGS: u64 = SCRAP_INTERVAL as u64;
const WAITING: usize = 3;
const PILE: usize = 8;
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
    pub job: Option<WasteRun>,
}

impl Sanitation {
    fn depth(&self) -> usize {
        (self.delivered - self.composted) as usize
    }

    pub(super) fn advance(&mut self, now: Seconds, processed: u64, workers: &mut Workers) {
        // A place freed by composting can accept a new reservation now.
        if self.next_compost == now {
            self.pile.rotate_left(1);
            self.pile[PILE - 1] = 0;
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
                    self.delivered += 1;
                    if depth == 0 {
                        self.next_compost = now + COMPOST;
                    }
                }
                HOME => self.job = None,
                _ => {}
            }
        }
        // Gardeners have already taken their workers. Reserve a place for
        // this load through deposit, then hold the worker through the return.
        if self.job.is_none()
            && self.waiting > 0
            && self.depth() < PILE
            && let Some(i) = workers.task.iter().position(|&job| job == Task::Rest)
        {
            let run = WasteRun {
                ant: workers.ids[i],
                scrap: self.pending[0],
                since: now,
            };
            workers.task[i] = Task::Waste(run);
            self.job = Some(run);
        }
        // Count finished cuttings from both beds. Fresh scraps become
        // eligible for collection on the next second at the earliest.
        while self.generated < processed / CUTTINGS {
            self.generated += 1;
            if self.waiting as usize == WAITING {
                self.crumbled += 1;
            } else {
                self.pending[self.waiting as usize] = self.generated;
                self.waiting += 1;
            }
        }
    }

    pub(super) fn valid(&self, now: Seconds, processed: u64, workers: &Workers) -> bool {
        if self.generated != processed / CUTTINGS
            || self.composted > self.delivered
            || self.depth() > PILE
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
            if age < DROP && self.depth() == PILE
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
        empty.iter().chain(spare).all(|&id| id == 0)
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
