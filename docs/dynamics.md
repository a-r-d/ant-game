# When should a colony give up a tree?

[Headless simulation](headless.md) · [Game design](design.md)

A plant that regrows as fast as it can be cut can trap two colonies. Neither sees it run out. Even two colonies that switch trees several times a minute can follow each other to the same next tree. To tell these situations apart, we measured both the time spent together and the time spent together at one plant.

## Finite stands

In free play, the colony first explores the shortest route. After committing half the available cuts and receiving its first load, it explores the next band. A failed search at an exhausted finite stand can rule out another visit. A report of living foliage unlocks orders. [Compare the timing with the original map](living-world.md).

## How a trail starts on the reference map

[Watch the first expedition](living-world.md). Each colony sends real workers into the three search directions on its own seeded schedule. The scout reads available stock on the first whole tick at or beyond the turnaround. Her nest must wait for the return. An unexplored, empty plant yields no report. A scout can report zero stock on an established trail, and a working colony also notices when its active plant runs out. A preference cannot make an unknown plant usable.

The experiments below predate the change from rounding the sampling tick down to rounding it up on odd-length scout trips. An individual stock estimate can differ by a second of activity. The opening, fork and race tests use the current rule.

## The longer route

[Free play](living-world.md) adds Heliconia after the three nearby searches and a first shared delivery. On soil a scout’s round trip takes 52 seconds and a hauler’s takes 104. The [root path](living-world.md#two-paths-to-one-plant) takes 56 and 112 respectively. At normal growth, the grove holds 330 to 410 fragments and replaces 19 to 28 per minute, depending on seed.

Once the nest knows Heliconia, it will consider leaving a productive, uncrowded trail when a scout brings a fresh report. The alternative needs enough stock for one round trip at the cutting rate, at least the usual switching reserve and a score more than 10% above the incumbent. The score is reported stock divided by round-trip seconds, truncated to hundredths. The colony can act on an old estimate of its own route. Player preferences still take priority when usable.

On seed 2027, both nests collected more fragments in 24 hours on the larger map. West launched one fewer flight and East launched three fewer. Learning the longer route raised the staffing target from 84 to 101 workers. More brood went into the workforce, and more adult mouths needed feeding. The map also changes route policy, supply and [excavation](living-world.md#one-crew-two-jobs). The table compares whole runs on one seed.

| Map | Deliveries West / East | From Heliconia | Flights West / East | Seconds hungry |
| --- | ---: | ---: | ---: | ---: |
| Three sites | 57,440 / 57,495 | 0 / 0 | 124 / 125 | 0 / 0 |
| Four sites | 64,693 / 64,406 | 17,651 / 18,267 | 123 / 122 | 0 / 0 |
| Four sites, soil closed at the fork | 64,474 / 64,635 | 17,833 / 18,031 | 100 / 102 | 0 / 0 |

Closing the shorter path makes the colony plan for 107 workers once the scout confirms the detour. Both nests spent more food raising and feeding workers. In this run, even the colony that brought back nearly as many leaves still launched fewer flights. The ordinary four-site run sent 13,592 West loads and 14,379 East loads over the root. These are part of the Heliconia totals.

A larger cutting queue also changes when a nest sends out foragers. As the reserve nears 60 food, dispatch leaves one queue slot free for arrivals. Excavation moves this limit up by 16 cuttings. The extra trips can change which colony claims a scarce fragment. Food only increases after the gardener processes a delivery.

[Digging a second garden](living-world.md#a-second-fungus-garden) changes when the colony can use its food. When at least two leaves are waiting, 16 workers can finish both in one second. If food storage has room for only one, the other leaf stays in the queue. Short bursts become easier to clear. That can change brood timing, future dispatches and which nest wins contested cuts. On seed 2027 each nest launched one fewer flight with the second garden than it did without one.

Run the [expanded day](headless.md#run-the-expanded-map) with and without `--frontier` in separate output directories. The experiments below use the original three plants.

## A scout can break the tie

The [browser worker](../crates/ant-worker/src/lib.rs) opts in to a rule that protects established trails briefly. The [original runner](headless.md) keeps its earlier defaults. This Rust call selects the same policy.

```rust
use ant_sim::{Settings, World};

let mut forest = World::new(Settings::default()).with_scout_detours();
```

1. Count lost cuts on the active route. A loss means a rival got a fragment both nests requested. More than ten seconds without a loss clears the count.
2. A new trail tolerates 42 losses by default. A nonzero `Settings::yield_after` replaces that starting value. Every delivery from the current shared plant while the loss count is zero adds one more tolerated loss, up to 42 extra. Changing target clears both counts.
3. On reaching the threshold, wait for a scout to return from an alternative. Her report must clear the usual switch threshold and cover one round trip at full cutting capacity. At 42 cuts a minute, a 46-second route needs 33 fragments, a 62-second route 44, and an 80-second route 56. The report describes what the scout saw at the midpoint of her own trip. Other ants can have taken some by the time she arrives.
4. A usable player preference takes priority. Exhaustion and closures still allow immediate rerouting from existing reports. Already dispatched workers finish their trips.

## The fork at 32:11

In the [browser](browser.md), choose **?** and **Restart at the scout’s return**. The camera picks up scout 64 nine seconds before she gets home. The native simulator accepts `--scout-detours` for the same behavior.

Repeat [tour case 4](headless.md#reproduce-the-three-plant-experiments) with scout detours enabled. On seed 15 at double regrowth, favor Cecropia for West at 30:00 and return to automatic at 31:00. East has already been cutting there.

West scout 64 leaves for Guava at 31:48 and returns at 32:11. West changes target on that second. Carrier 79 leaves for Guava at 32:12 and returns at 32:58. Carrier 78, who set out for Cecropia two seconds earlier, gets home at 33:12. A camera at the fork can catch both streams arriving over those 14 seconds.

| Rule | First to leave Cecropia | Disputed cuts in six hours | West flights | East flights |
| --- | --- | ---: | ---: | ---: |
| Stay until empty | Neither | 13,858 | 9 | 10 |
| Yield after 12 | East at 30:37 | 23 | 61 | 51 |
| Yield after 42 | East at 32:03 | 83 | 60 | 51 |
| Scout detours | West at 32:11 | 89 | 43 | 61 |

## Does a short visit evict the resident?

Give each tree triple regrowth so that it can keep up with both colonies. Take the state after 30 minutes on each of 64 maps. Retain the 55 where the nests use different plants and have never disputed a cut. Try each colony as the visitor, giving 110 visits per rule. Fork each visit into a one-minute preference and a ten-minute hold. Watch for the first colony to redirect within ten minutes of the order.

| Rule | Resident leaves first after a one-minute order | Visitor leaves first after a one-minute order | Resident leaves first with a ten-minute hold |
| --- | ---: | ---: | ---: |
| Stay until empty | 0 | 0 | 0 |
| Yield after 12 | 110 | 0 | 110 |
| Yield after 42 | 47 | 63 | 110 |
| Scout detours | 0 | 110 | 110 |

With scout detours the visitors broke away 120 to 179 seconds after the short order began. Under sustained pressure all 110 residents left after 240 to 305 seconds. **A player who pins a preference can still displace an automatic colony.** Before competitive play, test whether reduced income during that wait is enough to justify the cost of a takeover. These trials deliberately exclude trees that run out, and visits in opposite directions on the same map are related.

## Six hours on 64 maps

Each row pools 64 seeds and two colonies per seed. A paired run has at least ten uninterrupted minutes with both nests targeting the same plant, including any simultaneous switches. The last column counts runs with at least ten uninterrupted minutes together at one fixed plant. These measure dispatch targets, even if no cut occurred in a particular second. No hunger deaths occurred in this comparison.

| Scenario | Rule | Trail changes | Flights | Paired runs | One fixed plant |
| --- | --- | ---: | ---: | ---: | ---: |
| Normal | Stay until empty | 11,986 | 3,320 | 58 | 1 |
| Normal | Yield after 12 | 25,788 | 3,821 | 0 | 0 |
| Normal | Yield after 42 | 16,083 | 3,766 | 0 | 0 |
| Normal | Scout detours | 15,949 | 3,709 | 3 | 0 |
| Double regrowth | Stay until empty | 621 | 5,618 | 28 | 28 |
| Double regrowth | Yield after 12 | 767 | 7,626 | 0 | 0 |
| Double regrowth | Yield after 42 | 746 | 7,553 | 0 | 0 |
| Double regrowth | Scout detours | 759 | 7,437 | 0 | 0 |
| Double regrowth, one-minute order | Stay until empty | 733 | 5,295 | 37 | 37 |
| Double regrowth, one-minute order | Yield after 12 | 832 | 7,477 | 0 | 0 |
| Double regrowth, one-minute order | Yield after 42 | 798 | 7,457 | 0 | 0 |
| Double regrowth, one-minute order | Scout detours | 782 | 7,154 | 0 | 0 |

On normal maps, scout detours cut trail changes by 38% relative to yielding after 12 and cost 3% of the flights. Simply yielding after 42 was slightly more productive. Scout detours offer a reason to follow a returning scout and protect the resident during a brief player intervention. Whether viewers can spot this connection is a playtest question.

## Reproduce

```sh
mkdir -p runs
cargo run --locked --release -p simulator --example congestion > runs/congestion.csv
cargo run --locked --release -p simulator --example handoff > runs/handoff.csv
cargo test --locked -p ant-sim scouts_break_the_evergreen_lock
```

The [congestion sweep](../tools/simulator/examples/congestion.rs) reports seeds 0 to 31 and 32 to 63 separately. Add the two rows per scenario and policy for the table above. The order always favors Cecropia for West from minute 30 to 31. The [handoff experiment](../tools/simulator/examples/handoff.rs) records both branches of every eligible visit. The [replay test](../crates/ant-sim/tests/colony.rs) checks the seed 15 switch on both starting banks and compares tick stepping with whole seconds.
