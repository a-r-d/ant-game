use crate::twig::Passage;
use crate::{AntId, Cultivation, Seconds, Transit, Trip, Visit, WasteRun, draw};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Task {
    Rest,
    TendGarden,
    Cultivate(Cultivation),
    Waste(WasteRun),
    Nurse,
    Visit(Visit),
    Excavate,
    ExcavateWing,
    ExcavateStore,
    ExcavateGarden,
    ExcavateWaste,
    Travel(Trip),
    Transit(Transit),
}

/// Dense columns with stable public identities. A moved row retains its ID.
/// Observations travel with their scout until it gets back to the entrance.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Workers {
    pub ids: Vec<AntId>,
    pub task: Vec<Task>,
    pub retire: Vec<Seconds>,
    pub sample: Vec<Option<u32>>,
    pub passage: Vec<Option<Passage>>,
    next: AntId,
    cursor: usize,
}
impl Workers {
    pub fn new() -> Self {
        Self {
            ids: Vec::with_capacity(128),
            task: Vec::with_capacity(128),
            retire: Vec::with_capacity(128),
            sample: Vec::with_capacity(128),
            passage: Vec::with_capacity(128),
            next: 1,
            cursor: 0,
        }
    }
    pub fn add(&mut self, seed: u64, now: Seconds) {
        let id = self.next;
        self.next += 1;
        self.ids.push(id);
        self.retire
            .push(now + 2100 + u64::from(draw(seed, id + 200, 1801)));
        self.task.push(Task::Rest);
        self.sample.push(None);
        self.passage.push(None);
    }
    pub fn remove(&mut self, i: usize) -> Task {
        self.ids.swap_remove(i);
        self.retire.swap_remove(i);
        self.sample.swap_remove(i);
        self.passage.swap_remove(i);
        self.task.swap_remove(i)
    }
    pub fn len(&self) -> u32 {
        self.ids.len() as u32
    }
    pub fn task(&self, id: AntId) -> Option<Task> {
        self.ids.iter().position(|&x| x == id).map(|i| self.task[i])
    }
    pub fn trips(&self) -> impl Iterator<Item = Trip> + '_ {
        self.task.iter().filter_map(|job| {
            if let Task::Travel(trip) = job {
                Some(*trip)
            } else {
                None
            }
        })
    }
    pub fn transit(&self) -> impl Iterator<Item = Transit> + '_ {
        self.task.iter().filter_map(|job| match job {
            Task::Transit(tr) => Some(*tr),
            _ => None,
        })
    }
    pub fn cultivation(&self) -> impl Iterator<Item = Cultivation> + '_ {
        self.task.iter().filter_map(|job| match job {
            Task::Cultivate(c) => Some(*c),
            _ => None,
        })
    }
    pub fn dispatch(&mut self, mut trip: Trip) -> bool {
        let n = self.ids.len();
        for offset in 0..n {
            let i = (self.cursor + offset) % n;
            if self.task[i] == Task::Rest {
                trip.ant = self.ids[i];
                self.sample[i] = None;
                self.task[i] = Task::Travel(trip);
                self.cursor = i + 1;
                return true;
            }
        }
        false
    }
    pub fn assign(&mut self, task: Task, needed: u32) -> u32 {
        let mut count = 0;
        for job in &mut self.task {
            if count == needed {
                break;
            }
            if *job == Task::Rest {
                *job = task;
                count += 1;
            }
        }
        count
    }
}
