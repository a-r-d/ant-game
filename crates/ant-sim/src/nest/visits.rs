//! One assigned worker per bed, with both legs on the simulation clock.
use super::*;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum VisitPhase {
    Walk = 1,
    Tend = 2,
    Return = 3,
    /// The worker is at the bed, but the nest could not feed its adults.
    Wait = 4,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Visit {
    pub ant: AntId,
    pub slot: u32,
    pub phase: VisitPhase,
    /// Start of the current phase, in simulation seconds.
    pub since: Seconds,
}

impl Visit {
    /// One-way journey from the main nursery, including the connecting
    /// gallery for the three wing beds.
    pub fn travel(self) -> Seconds {
        visit_seconds(self.slot).into()
    }

    pub(super) fn finished(self, now: Seconds) -> bool {
        self.phase == VisitPhase::Return && now >= self.since + self.travel()
    }

    fn enter(&mut self, phase: VisitPhase, now: Seconds) {
        if self.phase != phase {
            self.since = now;
            self.phase = phase;
        }
    }
}

impl Nest {
    pub(super) fn visit_brood(&mut self, now: Seconds) {
        self.care_mask = 0;
        let mut assigned = 0;
        for job in &mut self.workers.task {
            let Task::Visit(visit) = job else { continue };
            let bit = 1 << visit.slot;
            assigned |= bit;
            if visit.phase == VisitPhase::Return
                || visit.phase == VisitPhase::Walk && now < visit.since + visit.travel()
            {
                continue;
            }
            if self.hungry {
                visit.enter(VisitPhase::Wait, now);
                continue;
            }
            // Credit the occupant before this second's emergence or laying.
            // The nurse walks home after the last credit, even if the queen
            // immediately uses the vacant bed.
            let Some(egg) = self.brood.iter_mut().find(|egg| egg.slot == visit.slot) else {
                unreachable!("only a nurse at the bed can complete its care");
            };
            self.care_mask |= bit;
            egg.remaining -= 1;
            if egg.remaining == 0 {
                visit.enter(VisitPhase::Return, now);
            } else {
                visit.enter(VisitPhase::Tend, now);
            }
        }
        if self.hungry {
            return;
        }
        // Preserve the laying order for beds waiting for a nurse. Workers
        // already gardening are busy, and we keep one spare for other jobs.
        let capacity = self.free().saturating_sub(1);
        let ready = self
            .workers
            .ids
            .iter()
            .zip(&mut self.workers.task)
            .filter(|(_, job)| **job == Task::Rest);
        for (egg, (&ant, task)) in self
            .brood
            .iter()
            .filter(|egg| assigned & (1 << egg.slot) == 0)
            .zip(ready)
            .take(capacity as usize)
        {
            *task = Task::Visit(Visit {
                ant,
                slot: egg.slot,
                phase: VisitPhase::Walk,
                since: now,
            });
        }
    }

    pub(super) fn visits_valid(&self, now: Seconds) -> bool {
        let mut assigned = 0;
        let mut credited = 0;
        for (&id, job) in self.workers.ids.iter().zip(&self.workers.task) {
            let Task::Visit(v) = job else {
                if *job == Task::Nurse {
                    return false;
                }
                continue;
            };
            if v.ant != id || v.since > now || v.slot >= self.nursery.capacity() {
                return false;
            }
            let bit = 1 << v.slot;
            if assigned & bit != 0 {
                return false;
            }
            assigned |= bit;
            let egg = self.brood.iter().find(|egg| egg.slot == v.slot);
            let valid = match v.phase {
                VisitPhase::Walk => egg.is_some() && now - v.since < v.travel(),
                VisitPhase::Wait => egg.is_some() && self.hungry,
                VisitPhase::Tend => {
                    credited |= bit;
                    !self.hungry && egg.is_some_and(|e| e.remaining < BROOD_CARE)
                }
                VisitPhase::Return => {
                    if now == v.since {
                        credited |= bit;
                    }
                    !v.finished(now) && egg.is_none_or(|e| e.remaining == BROOD_CARE)
                }
            };
            if !valid {
                return false;
            }
        }
        credited == self.care_mask
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn same_tick_replacement_waits_for_a_new_visit_and_retirement_waits_for_return() {
        let side = Side::West;
        let mut world = World::new(Settings {
            extra_soldier: Some(side),
            ..Settings::default()
        })
        .with_visits();
        for _ in 0..35 {
            world.advance_second();
        }
        let Some(first) = world.census(side).visits[0] else {
            panic!("the first egg needs a nurse");
        };
        assert_eq!(first.phase, VisitPhase::Tend);
        // Align emergence and retirement with the next laying interval.
        let nest = &mut world.nests[side.index()];
        nest.brood[0].remaining = 1;
        nest.workers.retire[first.ant as usize - 1] = 36;
        for t in 36..=40 {
            world.advance_second();
            let c = world.census(side);
            assert!(world.balanced());
            assert_eq!(c.totals.age_deaths, u64::from(t >= 38));
            assert_eq!(c.totals.worker_births, 1);
            assert_eq!(c.care_mask & 1, u32::from(t == 36 || t == 40));
            let Some(v) = c.visits[0] else {
                panic!("lost visit")
            };
            assert_eq!(c.beds[0].map(|b| b.care), Some(u32::from(t == 40)));
            if t < 38 {
                assert_eq!(v.ant, first.ant);
                assert_eq!((v.phase, v.since), (VisitPhase::Return, 36));
            } else {
                assert_ne!(v.ant, first.ant);
                assert_eq!(world.task(side, first.ant), None);
                assert_eq!(v.since, if t == 40 { 40 } else { 38 });
            }
        }
    }

    #[test]
    fn hunger_pauses_care_and_a_dead_nurse_is_replaced_only_after_a_new_walk() {
        let mut nest = Nest::new(Side::East, Side::East, Settings::default());
        nest.wilds = true;
        nest.visits_enabled = true;
        // The older egg is in a higher-numbered bed. Two free workers
        // suffice for one visit with one left in reserve.
        for slot in [4, 2] {
            nest.brood.push(Brood {
                kind: Kind::Worker,
                slot,
                remaining: BROOD_CARE,
            });
        }
        nest.workers.task[2..].fill(Task::TendGarden);
        let mut events = Vec::new();
        for t in 1..=8 {
            if t == 5 {
                // No guards or idle workers remain to absorb a hunger death.
                nest.guards.clear();
                nest.missed = 9;
                nest.workers.task[1] = Task::TendGarden;
            } else if t == 6 {
                nest.workers.task[..2].fill(Task::Rest);
            }
            nest.food = if t == 3 || t == 5 { 0 } else { FOOD };
            nest.feed(t, &mut events);
            nest.mature(t, &mut events);
            let c = nest.census();
            assert!(nest.visits_valid(t));
            assert_eq!(c.beds[2].map(|b| b.care), Some(0));
            assert_eq!(
                c.beds[4].map(|b| b.care),
                Some(u32::from(t >= 4) + u32::from(t == 8))
            );
            assert_eq!(c.totals.hunger_deaths, u64::from(t >= 5));
            if t == 5 {
                assert_eq!(nest.workers.task(1), None);
                assert_eq!(c.nurses, 0);
                continue;
            }
            let Some(visit) = c.visits[4] else {
                panic!("oldest egg skipped")
            };
            assert_eq!(visit.ant == 1, t < 5);
            assert_eq!(
                visit.phase,
                match t {
                    3 => VisitPhase::Wait,
                    4 | 8 => VisitPhase::Tend,
                    _ => VisitPhase::Walk,
                }
            );
        }
    }
}
