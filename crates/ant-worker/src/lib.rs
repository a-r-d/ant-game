//! The only writer of colony state in the browser. Ships routes rather than poses.
use ant_protocol::snapshot::*;
use ant_sim::*;
use std::cell::RefCell;

struct Driver {
    world: World,
    words: [u32; CAPACITY],
}
impl Driver {
    fn new(seed: u32, start: u32) -> Self {
        let mut world = World::new(Settings {
            seed: u64::from(seed),
            ..Settings::default()
        })
        .with_scout_detours();
        for _ in 0..start.min(3600) {
            world.advance_second();
        }
        Self {
            world,
            words: [0; CAPACITY],
        }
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
        Self {
            world,
            words: [0; CAPACITY],
        }
    }

    fn snapshot(&mut self) -> usize {
        let w = &self.world;
        let words = &mut self.words;
        words[VERSION_INDEX] = VERSION;
        words[SECONDS] = w.seconds() as u32;
        let mut n = HEADER;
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
            // The private shrub is on the nest bank, off the crossing.
            for trip in w.trips(side).filter(|t| t.patch.is_some()) {
                if n + TRIP > CAPACITY {
                    return 0;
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
pub extern "C" fn begin_fork() -> u32 {
    DRIVER.with_borrow_mut(|d| *d = Driver::fork());
    VERSION
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn prefer(side: u32, patch: u32) {
    if side > 1 || patch > 3 {
        return;
    }
    DRIVER.with_borrow_mut(|d| {
        d.world.order(Order::Prefer(
            Side::ALL[side as usize],
            patch.checked_sub(1).map(|i| Patch::ALL[i as usize]),
        ))
    });
}
#[cfg_attr(target_arch = "wasm32", allow(unsafe_code), unsafe(no_mangle))]
pub extern "C" fn advance(seconds: u32) -> usize {
    DRIVER.with_borrow_mut(|d| {
        for _ in 0..seconds.min(60) {
            d.world.advance_second();
        }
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
