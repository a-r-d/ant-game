# Watching two nests share a forest

[Project goals](design.md) · [Earlier experiments](simulation.md) · [Rust guide](rust.md) · [Graphics milestone](graphics-milestone.md)

Two nests can now forage, feed their fungus gardens, raise workers and soldiers, send out winged offspring and recover from lean stretches on their own. They live in the same forest. If West reserves the last piece of Guava, East has to wait for another or look elsewhere.

## Reproduce the default game

```sh
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2027 --hours 24 --out runs/free
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2027 --growth 500 --hours 24 --out runs/ample
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2027 --minutes 35 --trips --out runs/west-branch
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2 --minutes 45 --trips --out runs/east-branch
```

`--waste-bay` adds excavation to `--canopy`, which includes `--sanitation` and opens [a third trail beyond Inga](living-world.md#the-fork-beyond-inga) if supplies run low. Compare `sites.csv` across the four runs. With ample growth the file has only its header. Follow the West Cacao trip for worker 51 from `trips.csv` into `transit.csv` by matching side, worker and departure second 1558. The surface trip ends at 1730. The transition to phase 3 at 1735 records the deposit. Check both colonies’ Cacao totals in `colonies.csv` against the site capacity.

## Compare the creek crossing

```sh
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2027 --hours 2 --trips --out runs/passing
cargo run --locked --release -p simulator -- --canopy --scout-detours --seed 2027 --hours 2 --trips --out runs/earlier
```

With `--waste-bay`, `trips.csv` adds `outer` (1 for the outer bark and 0 for the inner groove) and `sites.csv` adds `length` in hundredths of a body length. The first six fields of all 7,316 trips agree in this comparison. There are 2,534 outer returns. The earlier forest also has a fixed heap, which does not change the trip schedule on this seed at ordinary growth.

Look for West 3 at second 25 and West 4 at second 26. Both go to Guava. Worker 4 takes the outside. The [controlled test](../crates/ant-sim/src/twig.rs) removes worker 3's reservation and dispatches the identical trip for worker 4. She takes the inside and still reaches the arch at second 72. [Watch the next group](https://a-r-d.github.io/ant-game/?view=passing&start=66).

## Compare waste capacity

```sh
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2027 --growth 500 --minutes 60 --trips --out runs/bay
cargo run --locked --release -p simulator -- --canopy --scout-detours --seed 2027 --growth 500 --minutes 60 --trips --out runs/fixed-heap
cargo run --locked --release -p simulator -- --waste-bay --scout-detours --seed 2027 --growth 500 --no-dig --minutes 60 --trips --out runs/no-dig
```

Omit `--growth 500` to test ordinary growth. Use `--hours 24` in place of `--minutes 60 --trips` for [day totals](living-world.md#when-the-heap-fills). The fixed heap keeps the other construction projects. The last command disables **all** digging in both nests.

In `sanitation.csv`, read the twelve `pile0` through `pile11` scrap IDs in deposit order. Each parallel `slot0` through `slot11` gives its physical place, 1 to 8 on the original heap or 9 to 12 inside the bay. Zero denotes no place. Follow `job_slot` through pickup, delivery and the empty walk home. A reservation does not count as a deposit. The final six columns give pressure, worker-seconds, capacity, crew size and both digger IDs. Earlier scenarios leave the new fields zero.

## Replay the forest through Inga with waste duty

```sh
cargo run --locked --release -p simulator -- --sanitation --scout-detours --seed 2027 --minutes 4 --trips --out runs/scrap
cargo run --locked --release -p simulator -- --sanitation --scout-detours --seed 2027 --growth 500 --hours 24 --out runs/lush-heap
```

`--sanitation` includes `--cultivation`. Add `--trips` to record `sanitation.csv` with one row per colony per second. Read the source and heap IDs from left to right, oldest first. Empty slots and absent jobs are zero. A reserved scrap occupies its collection spot until the lift. At deposit, the worker keeps the scrap ID for the empty walk home. The colony summaries include cumulative counts and the second when the oldest resident will compost. [Follow the first trip and reproduce a full heap](living-world.md#taking-out-spent-comb).

## Replay the gardens without waste duty

```sh
cargo run --locked --release -p simulator -- --cultivation --scout-detours --seed 2027 --hours 24 --out runs/gardens
cargo run --locked --release -p simulator -- --cultivation --scout-detours --seed 2027 --hours 24 --no-annex --out runs/one-bed
cargo run --locked --release -p simulator -- --cultivation --scout-detours --seed 2027 --minutes 10 --trips --out runs/pickup
```

With `--cultivation --trips`, each active garden job emits a row in `cultivation.csv` every second. The columns give the second, colony, worker ID, deposit ID, original slot, bed and pickup second. Deposit numbers start at one per colony. Slots start at zero. Bed 0 is the main chamber and bed 1 the annex. Subtract the pickup second from the current second to find the stage. [Trace the first two routes](living-world.md#one-cutting-two-gardens). Use `--visits` instead of `--cultivation` to replay the earlier nursery with aggregate garden work.

[Individual nursing](living-world.md#one-nurse-per-bed) includes both journeys. With `--trips`, `visits.csv` records one row per occupied bed or active visit each second. Slots start at zero. The fields give the second, colony, slot, current caste, completed care, worker ID, phase, phase start and whether the **previous** occupant earned care this second. Phases 1 through 4 mean walking in, tending, returning and waiting for food respectively. Zero represents no worker or a vacant bed. A returning worker may share a row with a new egg.

## Earlier forest with shared care

```sh
cargo run --locked --release -p simulator -- --wilds --scout-detours --seed 2027 --hours 24 --trips --out runs/wilds
cargo run --locked --release -p simulator -- --wilds --scout-detours --seed 2027 --hours 24 --trips --growth 500 --out runs/lush
```

Compare [the two expeditions](living-world.md#two-expeditions-past-heliconia) with the same seed and five times the regrowth. In each run, `sites.csv` records the key, coordinates, stock capacity and round-trip seconds for each generated stand. The lush run produces only a header. In `colonies.csv`, `piper` and `inga` count cumulative underground deposits. `wing_work` counts worker-seconds spent opening the nursery branch, `wing_diggers` counts current assignments and the low three bits of `wing_mask` identify occupied beds. Use `--no-dig` to keep the original rooms.

## Forage beyond depleted plants

```sh
cargo run --locked --release -p simulator -- --scout-detours --interior --seed 2027 --hours 24 --trips --out runs/range
```

This reproduces [finite foraging and indoor delivery](living-world.md). `--interior` includes `--range` and `--frontier`. Use `--range` alone for the comparison with immediate credit at the entrance. Guava and Vine each start with forty fragments. Neither can grow more and neither colony can rely on a private shrub. Set shared regrowth to zero to exhaust the two far stands as well.

## Run the expanded map

```sh
cargo run --locked --release -p simulator -- --scout-detours --frontier --seed 2027 --hours 24 --out runs/extended
```

These two switches reproduce the reference map at `?frontier`. The fourth plant becomes usable after a [scout returns from Heliconia](living-world.md). Look for `discovered` and `trail` in `events.csv`, the `heliconia` delivery column in `colonies.csv` and four rows per minute in `plants.csv`. Add `--trips` for individual journeys. An order such as `--prefer west:heliconia:3:1` requires that colony to have a report by minute three.

Compare the default nursery priority with storage priority and with digging paused in both nests. Use a separate output directory for each run.

```sh
cargo run --locked --release -p simulator -- --scout-detours --frontier --store-first --seed 2027 --hours 24 --out runs/storage
cargo run --locked --release -p simulator -- --scout-detours --frontier --no-dig --seed 2027 --hours 24 --out runs/six-places
```

To test the longer route on its own, close the soil approach to Heliconia in both nests from the start. Existing three-plant experiments keep their original rules.

```sh
cargo run --locked --release -p simulator -- --scout-detours --frontier --close-soil --seed 2027 --hours 24 --out runs/root
```

Compare one garden with the ordinary build order and an early second garden. The first switch disables only the second bed. The second gives it first claim on spare diggers as soon as demand warrants it. Both apply to both colonies.

```sh
cargo run --locked --release -p simulator -- --scout-detours --frontier --no-annex --seed 2027 --hours 24 --out runs/one-garden
cargo run --locked --release -p simulator -- --scout-detours --frontier --garden-first --seed 2027 --hours 24 --out runs/garden-first
```

The terminal summary samples the queue every simulated second. It prints the mean number waiting and the time above 20 alongside processed totals. A minute sample can miss an entire burst of deliveries. [Compare the same seed](living-world.md#a-second-fungus-garden).

In every expanded run the `heliconia` column in `colonies.csv` is followed by `nursery_capacity`, `diggers`, `excavated`, `digging_allowed`, `store_capacity`, `store_diggers`, `store_work` and `store_first`. The next six columns are `root_departed`, `root_sighted`, `root_reported`, `root_recruited`, `root_delivered` and `soil_closed`. The first four give the first event in seconds or zero if pending. The delivery count is already included in `heliconia`. To identify the path in `trips.csv`, check the Heliconia trip duration. Root trips take 56 seconds for a scout or 112 for a hauler. Soil trips take 52 or 104. [See the two paths](living-world.md#two-paths-to-one-plant).

The next six fields are `garden_work`, `garden_diggers`, `garden_first`, `garden_needed`, `annex_processed` and `garden_progress`. The first four track digging and the decision to build. The fifth counts leaves processed in the second bed, already included in `processed`. The last is partial labor on the next leaf, from zero to seven worker-seconds. The three digger counts sample separate assignments at the minute boundary. Their sum cannot exceed two. `excavated`, `store_work` and `garden_work` accumulate in worker-seconds. [Compare outcomes](living-world.md#one-crew-two-jobs).

## Reproduce the three-plant experiments

From the repository root with rustup installed, run the tour.

```sh
cargo run --locked --release -p simulator -- --tour runs/first-look
```

Open `runs/first-look/index.html` directly. It contains six recorded experiments and works offline. Play, drag across a graph, or jump to the next minute with a trail change. Switching experiments keeps the clock and vertical scales fixed. Each run has its own CSVs in a numbered subdirectory. Choose a fresh output directory each time.

**Compare runs 3, 4 and 5 at 30 minutes, then at six hours.** All three have the same starting plants, scouting schedules and two autonomous colonies. The Cecropia grows 42 fragments a minute, exactly as fast as workers can cut it.

| Six hours on seed 15, double regrowth | West flights | East flights | Disputed cuts |
| --- | ---: | ---: | ---: |
| 3 · Leave both alone | 42 | 61 | 0 |
| 4 · Favor Cecropia for West from 30:00 to 31:00 | 9 | 10 | 13,858 |
| 5 · Same order, let colonies seek alternatives after 12 lost cuts | 61 | 51 | 23 |

One minute of intervention can change the next five and a half hours. In run 3 West exhausted Guava at 19:31, then stayed on the long Vine route. East had Cecropia to itself. Mirroring the starting banks reversed the flight totals exactly.

In run 4 West joined East on Cecropia. After handback both colonies saw a productive tree. Their rule was to keep a trail until it ran out. Neither left, even with two other plants available. Adult counts at the finish were 103 and 104. **Counting adults alone would have hidden the collapse in reproduction.**

In run 5 East gave up the tree at 30:37. The detour solved the jam. It also suggests an exploit. A player can tie a colony to a patch with a standing preference and wait for an automatic neighbor to leave. Keep this rule optional while we test whether a better measure is food brought back per minute of work.

## Other scenes worth watching

- **Run 1, minute 18.** Both colonies switch away from Cecropia at 18:17. West's first new Guava load gets home at 19:04. Its last old Cecropia load gets home at 19:17. East has a similar overlap. Those 13 seconds would make a good shot of the fork. Watch the old trail thin while the first new leaves arrive.
- **Run 2, minutes 40 to 70.** Close all three shared paths for 15 minutes. The private shrubs stay open and trips already underway finish. West first misses upkeep at 42:59. At reopening, adult counts have fallen from 105 and 103 to 42 and 40 through starvation and age. By minute 70 they are back to 85 and 104. Each nest launches 27 flights in six hours, down from 29.
- **Run 6.** Without shared regrowth, both colonies run through the initial foliage and contract to 37 and 39 adults by hour six. Neither launches a flight. The private shrubs sustain a smaller settlement.

The unmodified seed 2027 ran for 24 simulated hours with 56,365 West deliveries and 56,447 East deliveries. West changed shared targets 389 times and East 385. Both launched 116 flights with zero hunger deaths. About half of all worker time was spent resting. A separate 720-hour run ended with 102 and 98 adults, 3,368,448 total deliveries, 6,875 flights and zero hunger deaths. The runner checked the accounts every second.

These are accelerated game hours. The rules are invented for play. The numbers say nothing about wild ant lifespans, browser frame rates or whether a person will enjoy watching.

## Repeat an experiment

```sh
# Console only. No sleeps or renderer.
cargo run --locked --release -p simulator -- --hours 24 --seed 2027
# Save the fork scene, including individual workers.
cargo run --locked --release -p simulator -- --hours 6 --seed 2027 --out runs/fork --trips
# Change one order and return to automatic at minute 31.
cargo run --locked --release -p simulator -- --seed 15 --growth 200 --prefer west:cecropia:30:1 --yield-after 12 --out runs/yield
# Swap starting banks and put an extra founding soldier on the new East side.
cargo run --locked --release -p simulator -- --mirror --extra-soldier east
cargo run --locked --release -p simulator -- --help
```

Time arguments are whole game hours or minutes, up to 30 days in one invocation. A block or preference starts after the indicated minute's snapshot. Its second number is duration in minutes. A preference affects new departures to a discovered, open, sufficiently stocked patch. It stays set when temporarily infeasible. Releasing it keeps the current trail eligible. Existing claims stay with their workers.

| Output | Meaning |
| --- | --- |
| `settings.txt` | Parameters and timed orders in seconds. Keep the source revision with results. |
| `colonies.csv` | Minute-zero state and one row per nest per minute. Roles, food, queue, brood, winged ants, target and preference are snapshots. Delivery and processing totals are cumulative. With indoor transport fields 53 to 55 count active indoor carriers, those still carrying and the occupied storage slots as a decimal bitmask. |
| `plants.csv` | Whole leaves available, capacity, regrowth per 100 minutes, closure state and cumulative claims and disputes. A dispute counts one awarded cut requested by both colonies. |
| `events.csv` | Second-level discoveries, switches, orders, flights, missed upkeep and resumption of feeding. |
| `trips.csv` | Optional departure log. Key by side, worker ID and departure second. Arrival is the scheduled return, which may lie past the run or be interrupted by death. Scouts have no cargo. See the [sound cue planner](../assets/audio/README.md). |
| `transit.csv` | With `--interior --trips`, phase changes for the same trip key. Phase 0 enters the tunnel, 1 waits, 2 occupies a berth and 3 records a deposit and starts the empty return. Slots 0 to 19 are on the floor, 20 to 35 in the excavated bay. A slot of -1 means none assigned. |
| `index.html` | Offline viewer of minute samples. A switch within a minute can be invisible at this resolution. The CSV event log retains the exact times. |

## The model

- **Clock.** The portable Rust core advances at 20 fixed ticks per game second. Labor, plants and claims settle on second boundaries. The native runner batches the 20 ticks. Trip progress and load state can be queried at any tick. A worker's ID survives row moves. Clone a world to fork a decision in memory.
- **Scouting.** Each nest starts with 24 workers, six soldiers and 24 food. Scouts sample a plant halfway through their trip and report it upon return. Stocks elsewhere can be stale. A nest sees exhaustion of its own target immediately. The default policy keeps one main trail until it empties, then ranks eligible scout reports by stock divided by round-trip time. The usual switch threshold is 30 fragments.
- **Reference plants.** Private shrubs start with 60 fragments and regrow 10 per minute. Shared capacity is seeded from 98 to 166 and normal regrowth from 15 to 24 per minute. Each shared plant can issue up to 42 cuts per minute. Both nests submit intentions before any shared award. First priority is seeded per plant and alternates on disputed cuts. With `--yield-after`, changing target or going over ten seconds without a rejection clears the count of lost cuts.
- **Indoor transport.** Each descent takes three seconds. If no approach has a free berth and an empty slot, the carrier waits. Earlier arrivals go first, with ties broken by worker ID. Depositing takes two seconds. Gardeners can take the oldest deposited cutting on the next tick. An empty return lasts five seconds. Carriers remain unavailable for other tasks throughout. Brood planning allows at least six seconds from entrance to potential pickup, plus five seconds for a physical garden trip in free play, and leaves a 30-second margin in this scenario.
- **Travel.** A fragment is reserved at departure and carried after the midpoint. Round trips take 30 seconds at home, 46/62/80 seconds for West and 80/62/46 for East across Guava, Cecropia and Vine. Scouts take half the normal round-trip time. Cargo cannot feed anyone until it returns and gets processed.
- **Garden.** In free play one cutting occupies a gardener for eight seconds in the main room or twelve in the annex. Food becomes available after five or seven seconds respectively. The garden holds 60 food. The cutting queue starts at 20 slots. On the expanded map a combined total of 20 waiting and committed cuttings for six consecutive seconds calls for a new chamber. Count each non-scout trip once, including private shrub trips. After 180 worker-seconds the queue gains 16 slots. This also raises the dispatch limit. The second garden takes 240 worker-seconds to dig. Once it opens the two rooms can start one cutting per second between them. The earlier scenarios assign up to 16 gardeners to two leaves each second at eight worker-seconds per cutting. Keep a quarter of the workforce available indoors, up to 12. The first version sent everyone for leaves, then starved with full queues.
- **Brood.** In the early models one nurse can advance three brood. One commitment per six seconds, 60 seconds of fed care. The expanding forest takes 78 seconds of care. With `--visits` each assigned worker attends one bed. Classic scenarios have ten places. The larger map starts with six. Once the nursery has had at most one vacancy for six seconds, up to two spare workers can dig after other duties if food exceeds the reserve. They share this budget with storage and the second garden. The preferred job takes first pick each second and the others can use any remaining labor. Every 90 worker-seconds opens another place up to ten. Workers cost three food, soldiers five and winged offspring eight. The colony saves a minute of current upkeep before spending. It sizes the worker pool to staff the longest known trip plus 28 workers for other duties, 84 workers once all three nearby plants are known or 101 after discovering Heliconia by soil. A colony relying on the longer root route plans for 107. During growth it aims for one soldier per four workers. Once staffed, surplus funds winged brood. Sixteen mature winged ants depart together, freeing the colony from their upkeep.
- **Loss and renewal.** Each adult and waiting winged ant consumes one food per five minutes. Every ten accumulated seconds of missed upkeep remove an available soldier or worker. Workers retire after 35 to 65 minutes, finishing a trip first. Soldiers live 40 to 65 minutes. No population floor or forced winner is applied. The runner checks plant stock, claimed and delivered loads, food, brood costs, births, deaths and flights.

The [browser scene](browser.md) now samples these trips on a three-dimensional crossing. Pass `--scout-detours` for the three-plant gallery and add `--waste-bay` for current free play. There is no spatial steering, pheromone field, general construction system, fighting or daughter colony founding yet. Soldiers are an economic cost. The models and sound cue tool can be developed independently from this simulation.

## Seven rulesets on 32 maps

```sh
mkdir -p runs
cargo run --locked --release -p simulator --example sweep > runs/comparison.csv
```

Each row below pools 32 six-hour runs, seeds 0 through 31, with two colonies per run. The final column is the largest absolute flight difference within one pair. The sweep writes each colony separately.

| Rule | Deliveries | Changes of shared target | Flights | Hunger deaths | Largest gap |
| --- | ---: | ---: | ---: | ---: | ---: |
| Standard | 870,340 | 5,991 | 1,622 | 0 | 1 |
| No reserve | 871,728 | 5,996 | 1,636 | 1,725 | 1 |
| Double regrowth | 1,029,313 | 282 | 2,843 | 0 | 19 |
| Switch at one leaf | 874,119 | 9,331 | 1,644 | 0 | 1 |
| Switch at 60 leaves | 863,655 | 4,747 | 1,569 | 0 | 2 |
| Yield after 12 | 906,937 | 12,926 | 1,904 | 0 | 3 |
| Double regrowth and yield after 12 | 1,153,128 | 421 | 3,809 | 0 | 19 |

The standard rule keeps both nests alive but produces strikingly close results. More generous regrowth can make a poor trail choice permanent. Yielding after 12 contested losses more than doubles switching at ordinary growth. Before changing the default, compare that churn with a slower response to declining returns. Judge the visible procession as well as the harvest.
