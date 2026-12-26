# Architecture and performance goals

[Project goals](design.md) · [Colony experiments](simulation.md) · [Rust engineering guide](rust.md) · [First graphics milestone](graphics-milestone.md) · [Competitive prototype](prototype.md)

**Design target** · Run a local, single-player match with 100,000 individually simulated ants across up to eight colonies. Draw 50,000 moving ants in the same view at 60 fps at 1920 × 1080. Follow any worker from that view down to her feet without changing the outcome of the match.

The [browser game](browser.md) runs the simulation worker and Rust client as separate Wasm modules. JavaScript submits draws directly to WebGPU or WebGL 2. The [1,000-worker benchmark](benchmark.md) exercises the same renderer with scripted traffic. The wgpu migration, larger crowd tests and physical GPU measurements remain ahead.

| Stage | Question to answer |
| --- | --- |
| [Headless colony](headless.md) | Does the colony find work, shift trails and recover without player input? |
| [1,000 workers on a twig](graphics-milestone.md) | Is a single journey convincing at both camera extremes? Can the renderer sustain the frame budget? |
| Automatic viewing | Can the viewer watch a real change of trail, intervene once and return control without resetting the world? |
| [The Twig](prototype.md) | Is directing two colonies fun? Start with 30 adults per side and test the match systems with about 400 total. |
| Full game | Can we keep real individual identities and responsive controls with 100,000 ants while drawing half the population? |

## Technology choices

The table describes the intended stack. Today JavaScript loads both modules, transfers snapshots and handles browser input, the DOM, sound and GPU calls. Rust owns the rules, camera, picking, culling, animation and instance preparation. The [Rust engineering guide](rust.md) defines the build, lint, test and release requirements.

| Responsibility | Choice | Scope |
| --- | --- | --- |
| Language and builds | Rust 2024, Cargo workspace, `wasm32-unknown-unknown`, wasm-bindgen | Build the simulation worker and browser client as separate Wasm modules from the first scene. |
| Simulation | Data-oriented Rust in a dedicated Web Worker | The same library runs natively for tests, replays and balance sweeps without a browser or GPU. |
| Rendering | Rust, [wgpu](https://wgpu.rs/), WebGPU and WGSL | Own the camera, culling, instance buffers, animation, picking, materials and render passes. |
| Interface | Rust with web-sys, HTML and CSS | Rust owns input interpretation and HUD state. Update DOM summaries on changes. Keep the per-frame scene on the canvas. |
| Assets | Blender, Python, GLB, glTF Transform, Meshoptimizer, KTX2/Basis Universal | Editable sources, repeatable exports and compressed runtime assets. |
| Testing | Cargo tests, wasm-bindgen-test, Playwright and benchmarks | Test rules natively, check native and Wasm replay agreement, then exercise the actual page on WebGPU. |
| Storage and deployment | One localStorage slot in free play, static HTTPS hosting | Saves stay in the browser. GitHub Pages serves the standalone game. |

Target desktop browsers with WebGPU first. Check adapter and device availability at startup and explain an unsupported setup. Keep enough state on the CPU to rebuild graphics resources after device loss. Pause the match while recovering.

## Who controls the colony?

The simulation is the only writer of gameplay state. Cameras, sound, animation and UI observe it. Following an ant, hiding a trail or dropping a rendered frame must never change a delivery, a casualty or the winner.

Use the same order interface for autonomous colonies and people. Track who controls each standing order. At a tick boundary a player may take a single priority, release it or hand the whole colony back. Preserve unfinished tasks and existing claims. Temporary safety responses can suspend an order with a reason. Keep handoffs in replays. Apply victory checks only in a match.

The camera can follow events without controlling the colony. Publish lightweight observations such as the first load on a new trail, a last return from a fading route or a crowd arriving at the garden. Let the client frame one subject long enough to complete an action. The camera must also work when these observations are ignored. Respect a fixed view, manual camera movement and reduced motion. Test an optional lower frame cap for prolonged viewing independently of the 60 fps target.

```mermaid
flowchart TD
    Player["Player input"] --> Orders["Orders by tick"]
    Rival["Automatic policies"] --> Orders
    Replay["Recorded orders"] --> Orders
    Orders --> Core["Simulation core"]
    World["Map and route data"] --> Core
    Core --> Frames["Packed snapshots"]
    Core --> Events["Events and summaries"]
    Core --> Checks["Headless checks"]
    Frames --> Renderer["Rust client and graphics adapters"]
    Events --> HUD["HUD and audio"]
```

**Main thread · client Wasm and browser host.** Own input, camera, rendering, audio and the HUD. Respond to camera input immediately, even if the simulation is busy. Send orders using stable target IDs. Show acknowledgements or reasons for rejection. Ask for inspection details only for the selected entity.

**Dedicated Web Worker · simulation Wasm.** Run movement, navigation, claims, combat, colony systems and rival decisions. Use the same command validation for human and computer players. The worker owns the clock and publishes snapshots, small summaries and ordered events. Give each Wasm instance its own linear memory. The first build needs neither shared memory nor a Rust thread pool.

**Headless runner · native Rust.** Advance the same core by a requested number of ticks, with no wall-clock waits. Use it for bug reproduction, automated opponents, long matches and balance sweeps. Keep worker messaging and browser APIs in adapters outside the core.

### Time, commands and replay

Start at **20 fixed simulation ticks per game second**. At normal speed each tick represents 50 ms. Double speed schedules twice as many unchanged ticks. Pause freezes the simulation clock, including pheromone decay and brood timers. Queue edits while paused. Do not advance through time spent in a hidden tab.

| Work | Initial cadence in game time |
| --- | ---: |
| Movement and progress along routes | 20 Hz |
| Local avoidance | 10 to 20 Hz |
| Combat contact checks | 5 to 10 Hz |
| Individual decisions and scent updates | 2 to 5 Hz |
| Colony planning and economy summaries | 1 to 5 Hz |
| Rival strategy | 0.2 to 1 Hz |
| Plant growth evaluation | 0.2 Hz |
| Rendering, camera and visual animation | 60 Hz in real time |

Stagger expensive decisions by stable ID. Schedule exact deadlines in ticks. For example, checking combat contact at 10 Hz still means one exchange per five seconds in [The Twig](prototype.md). Accrue upkeep and resolve victory conditions at the rule's specified time. A slower summary must never hide an interruption in a population countdown.

At each tick, apply validated orders in a stable order, advance movement, resolve competing claims and simultaneous effects, settle colony changes, then evaluate results for all sides together. Record the accepted tick, issuer, sequence, target and payload of each command. Record the map, seed, initial settings and rules version with the log. Keep gameplay randomness separate from visual variation.

Replay the accepted orders for **both** sides with live rival decisions disabled. Compare canonical state at checkpoints across native Rust and Wasm, including paused and variable-frame-rate runs. Use tick counts, integer resource units and deterministic tie-breaking for rules. Keep render-only floats out of checksums. Investigate the first divergent tick. Verify cross-browser replay separately before relying on it.

### Restoring a free game

The [current worker](../web/src/worker.js) advances the economy in whole seconds. A packet by itself leaves out state needed for later decisions. The [save](browser.md#save-and-resume) therefore contains the seed, starting second, current second, ordered inputs for both nests and the complete packet at the save point. The [versioned format](../web/src/save-format.js) bounds the clock to one day and the journal to 4,096 commands. The [storage wrapper](../web/src/local-slot.js) includes the renderer’s fraction of a second, the save date and a fingerprint of the simulation Wasm. A change to art alone leaves the simulation fingerprint intact.

Each journal row contains the elapsed second, control, nest and value. Foraging orders also carry the duration. The five controls are foraging, digging, store priority, annex priority and closure of the soil trail. The worker processes messages in arrival order. Combined changes retain their internal order. A pause, camera move or speed change consumes no journal entries.

On resume the browser checks the size, format, fingerprint, protocol, ranges, monotonic timestamps and checksums. Checksums detect accidental changes. A disposable renderer checks the packet before the worker can switch worlds. A separate Wasm instance runs ordinary free play from zero, making its own colony decisions, advancing at most 60 seconds per call and stopping at each command. The worker compares every resulting word with the saved packet. Only a match replaces the running simulation. The original journal remains attached for subsequent saves. Resetting the renderer clears old tracking IDs and prevents spurious flight animations.

The game reads and writes a single key, `leafcutters.free-play`. Before replacing the slot it compares the stored text with the version the player confirmed and uses a browser lock when available. A single write preserves the old value on a quota error. Invalid saves are never cleared automatically.

### Reading the colony journal

The [journal model](../web/src/journal-data.js) projects one committed packet for one bank. Its milestones and work sites are independent of the command log used for saves. The [panel](../web/src/journal.js) updates on opening, a new packet, a bank change or a restore. Links resolve again on activation so the camera uses a current trip, cutting, room or reported stand. Opening the book sends no worker command.

The newest stand uses the latest nonzero first home report across the trails. The first delivery uses the earliest nonzero deposit and requires a positive colony delivery count. Free play has no private shrub deliveries. A carrier in transit can lead the camera to the store before a deposit exists. Cutting 1 can then be followed by its deposit ID as it changes hands.

The two processing milestones use cumulative credits. A crew at the face indicates active excavation only while digging is allowed and work is below 240 worker-seconds. After that, a job bound for the second bed distinguishes an incoming load from an empty room. Only an actual processing credit marks the annex as used. These fields carry no permanent time of first use. Nothing about the panel, including whether it is open, is written to a save.

The Diggers page reads the current assignments separately from the order for the next tick. A worker can appear beside a full meter on the last stroke. The main nursery and its wing share one rank. An unfinished bed can lose its crew if crowding subsides, so the journal never infers nursery demand from partial work. Waste gets only the remaining labor. An upper shelf reservation can identify an unloading worker. Only a nonzero stored cutting ID enables the camera link.

Journal and room buttons share the same commands. Choosing the nursery or store sets the store preference and clears garden priority in one worker message. Choosing the garden preserves the relative order of the other two sites. A paused single step sends the usual one-second advance to both colonies. It leaves the display fraction, speed and pause state intact. A save records the same sequence of controls as before.

The [Food page](../web/src/provisions.js) reads the reserve in rations. Each adult and winged ant needs one per second. A completed press yields 300. The store count includes the pickup second. The count on the way to the comb starts on the next tick and ends at credit. The model checks unfinished jobs first and considers the oldest unassigned stored cutting separately. It skips scouts and empty returners.

For work already assigned, the page shows the earliest possible feeding at either bed. A gardener’s recorded start fixes the press at age five or seven. A stored cutting can get a new assignment next second at the earliest, followed by at least five seconds to the press. For an inbound carrier add the remaining descent, wait for a slot and unload. A surface trip therefore needs at least eleven seconds after reaching the entrance. Congestion can lengthen that estimate. A newly assigned shorter trip can arrive sooner.

The warning compares whole seconds of upkeep with the ticks **before** that earliest press, since the garden adds food before upkeep on the same tick. It ignores future changes in demand and discretionary spending. With no known work it shows no arrival estimate. Zero reserve is observable even if every ant ate. Only the simulation records an unpaid second. The journal makes no changes to the colony’s own forecast, the worker packet or the save format. The shortcut to a shorter reported trail sends the same timed preference as Trails.

### Moving data to the screen

The [version 19 protocol](../crates/ant-protocol/src/lib.rs) uses little-endian 32-bit words. A 2,570-word header carries the clock, both nests' summaries and reports, the race result, the canopy state and the homeward path choices. Up to 256 shared trips follow. Each takes six words for side, worker ID within the nest, plant, scout flag, departure and arrival seconds. The [worker](../crates/ant-worker/src/lib.rs) sends whole-second snapshots. The client samples each journey between updates.

The [worker](../crates/ant-worker/src/lib.rs) writes each section from the same simulation tick. The clock is word 1. Offsets count 32-bit words, starting at zero.

| Words | Contents |
| --- | --- |
| 0 to 22 | Version, second, packet length and two nest summaries |
| 23 to 104 | Two reports, each with six summary fields and seven rows of five words. A row gives last known stock, age, haulers, deposits and travel time. Unknown stock uses `0xffffffff`. Unavailable routes have zero travel time. |
| 105 to 126 | Race result and seven triples of canopy fullness and packed cut ages for each colony |
| 127 to 212 | Two processing totals, then fourteen histories with first departure, sighting, report home, recruitment, first actual deposit and current wear |
| 213 to 230 | Two emergence totals, two nursery records and two storage records. Each room gives capacity, diggers, work and the permission or priority flag. |
| 231 to 254 | Two root route records and two second garden records. The latter carry work, diggers, priority, demand, completed cuttings and total gardeners. |
| 255 to 362 | Finite mode, nine triples of available, attached and maximum stock (including both home shrubs), then 40 reservations each for Guava and Vine in pickup order |
| 363 to 2,163 | Indoor mode and two 900-word carrier blocks, West at 364 and East at 1,264 |
| 2,164 to 2,176 | Expanding forest flag and a four-word record per generated site. A presence flag, signed X and Z in whole world units and a terrain key |
| 2,177 to 2,182 | Per colony, new nursery work, current diggers and a three-bit occupied bed mask |
| 2,183 to 2,218 | West and East brood records. Each has 13 bed words in slot order followed by up to five sorted nurse IDs with zero padding in the shared-care forest. Individual visits leave the five IDs zero. |
| 2,219 | Individual visits enabled (0 or 1) |
| 2,220 to 2,299 | Two records of 40 words each. A mask of beds credited this tick precedes 13 triples in bed order. Each triple stores a worker ID, phase and the second that phase began. |
| 2,300 | Physical garden trips enabled (0 or 1) |
| 2,301 to 2,474 | Two records of 87 words each. The 36 slot IDs are followed by the active gardener count, then ten rows of five words. Empty slots and unused rows are zero. |
| 2,475 | Waste collection enabled. Requires individual cultivation. |
| 2,476 to 2,521 | Two 23-word waste records with counts, pending IDs, the worker assignment and occupied heap slots. |
| 2,522 | Allow the route beyond Inga. Requires waste collection. |
| 2,523 | Allow waste excavation. Requires the route beyond Inga. |
| 2,524 to 2,561 | Two 19-word records of work, crew, capacity, pressure, two digger IDs, the reserved place and twelve physical places in deposit order. |
| 2,562 to 2,569 | Eight words of homeward path choices. Bit `i % 32` in word `2562 + floor(i / 32)` selects the outer bark for trip row `i` across both nests, starting at zero. |

In the expanding forest each occupied bed encodes its future caste (1 worker, 2 soldier, 3 winged) shifted left by eight bits, plus 0 to 77 completed seconds of care. Zero means vacant. The earlier forest uses a sorted roster and shares each nurse across up to three young. The [brood checks](../web/check-brood.mjs) reconstruct that queue from food expenditure and care. Scenarios before the expanding forest leave the bed and visit records zero.

In free play [each nurse](../crates/ant-sim/src/nest/visits.rs) holds one bed assignment, including the walk home. A zero triple means no assignment. Phase 1 is the approach, 2 is tending, 3 is the return and 4 is waiting at the bed for food. Outbound travel takes two seconds in the original nursery and five in the wing. The return takes the same time. The worker stays off surface trips and out of the delivery and gardening crews until she returns. A fed colony credits one second on arrival and one each subsequent second of tending. Any pupa can finish first.

The care mask refers to the occupants at the **start** of the tick. The bed records show the result **after** emergence and laying. At 78 seconds of care the same slot can therefore show a returning nurse, a set bit and a fresh egg at zero. The [visit checks](../web/check-visits.mjs) track both occupants through that transition and compare the result with the native log.

Each carrier block begins with the number of workers in transit, the low and high halves of the occupied slot mask and the number still carrying a leaf. Up to 128 seven-word rows per colony record worker ID, plant, departure, entrance time, phase, phase start and slot (`u32::MAX` until assigned). Rows sort by entrance time then worker ID.

The [world generator](../crates/ant-sim/src/wilds.rs) derives each site from the world seed and patch index when the first scout sets out. Inga extends from Piper. In free play the [next expedition](living-world.md#the-fork-beyond-inga) scores two approaches from Inga. Each diagonal step costs 11/8 before rounding. Five grade differences and a penalty of two per obstructed sample determine the extra cost. Ties go west. Travel time increases by that cost rounded up to a multiple of four seconds, capped at 40 extra seconds. These integer samples model the terrain separately from the rendered ground mesh. Generation order between colonies cannot change the geography. The [client](../crates/ant-client/src/wilds.rs) samples each lane by arc length. It reserves room for both shoulders of Inga so the chosen route can open without moving existing cover. Each colony needs its own report to inspect or order a stand. Site data persists while a seed and command sequence reproduce the same run. A reload with a start time replays automatic decisions only.

[Cultivation](../crates/ant-sim/src/nest/cultivation.rs) adds one record per assigned worker, including empty returns. Each row holds the worker ID, one-based deposit ID, original slot (0 to 35), bed (0 main, 1 annex) and pickup second. The cutting ID is local to the colony. Storage follows deposit order, so the occupied slots carry the last N deposit numbers in queue order. A stored cutting keeps its slot through the pickup second. After the lift the same slot may contain a later deposit while the earlier ID is still in the worker record. Neither the renderer nor the HUD needs to remember earlier frames.

[Sanitation](../crates/ant-sim/src/nest/sanitation.rs) stores five counters per colony (generated, deposited, composted, crumbled and next compost second), three pending IDs, the worker ID, scrap ID, assignment second and twelve deposited IDs. Earlier waste scenarios use only the first eight places. Both queues are oldest first with zero padding. The reservation refers to the first pending entry until the lift. A returning worker refers to the last deposited entry. Only a loaded worker between the two queues adds one to the material balance. Crumbling leaves gaps in the sequence. The validator checks conservation, FIFO order, deadlines and worker conflicts with nursery, garden, entrance and surface jobs.

Each physical place in the waste record corresponds to the scrap at the same index of the deposit queue. When the oldest composts, both arrays advance together. The surviving scraps keep their coordinates. The worker reserves a place numbered 1 through 8 or, after 240 worker-seconds, 1 through 12. That number stays with the job until its empty return. Zero denotes no place. Snapshots reject duplicate places, a reservation in a sealed bay, conflicting worker IDs or a combined crew larger than two. Earlier scenarios zero both excavation records.

Surface trips start at 2,570. The worker rebuilds the bits in packet order every tick. Unused bits must be zero, as must every bit in earlier scenarios. A zero bit in free play means the inner return path. The outgoing path is separate. A [reservation](../crates/ant-sim/src/twig.rs) belongs to the traveling worker until she enters the arch. It moves with her if the dense array swaps rows.

At dispatch each nest forecasts other returns in the middle twelve body lengths of its twig. Distances use hundredths of a body length and the [same generated approaches](../crates/ant-protocol/src/approach.rs) as the renderer. At each overlapping quarter second, each neighbor adds the shortfall below 1.05 body lengths plus 0.20 per leaf to the cost of its path. The lower total wins, with ties going to the inner groove. Scouts reserve in plant order before the hauler leaving that second. No random draw or delay is added.

The [client](../crates/ant-client/src/locomotion.rs) follows the bend in the baked bark. The three lines are fully separated at `|z| <= 6` and blend into the two original approaches by `|z| = 10.4`. Nearby workers preserve the inside and outside order as they merge. The shoulder limits leave room for a stance. Feet and body tilt sample the terrain at the resulting position. The [crossing test](../web/check-passing.mjs) replays the forecast independently and checks spacing, steps, foot contacts and each cutting through deposit.

The creek choice is independent of the approach to the plant. On Heliconia trips, the combination of scout flag and duration identifies the branch. Route determination uses the original trip, so closing or reopening the soil path cannot move a worker mid-trip.

[Exploration](../crates/ant-sim/src/nest.rs) is per nest. The worker stores the stock sample with the scout until her return. Passage wear loses one unit each second and gains eight at the cut and ten on delivery, saturating at 255. The [map](../web/src/territory.js) derives reach, worker dots and available destinations from trips and reports. The renderer reads the busiest branch on the shared twig. The banks instance packs three wear bytes into one float. When Heliconia has traffic, a negative Guava fullness field packs both its original thousandths and an extra low byte for Heliconia wear. The shared stretch of the Vine approach takes the busier of the two trails. The [baked mask](../tools/blender/bake/README.md) follows the real approaches to the cutting margins. Wear currently affects appearance only.

West and East share one stand at Heliconia. They keep independent reports for the [two approaches](living-world.md#two-paths-to-one-plant). The root adds four seconds each way. Before awarding a soil trip, the simulator checks future root pickups for a conflicting second or a section that would have too little time to regrow. New traffic uses the longer route when the soil trail has 18 haulers or a conflict prevents a soil pickup, provided a scout has returned. This decision precedes the existing single stock grant.

The [root](../crates/ant-client/src/root.rs) curves away at Z = 38, crosses its crest at 43.5 and rejoins the approach below the leaf. Rust inverts the sampled distance along the curve to place both lanes. The [foot solver](../crates/ant-client/src/locomotion.rs) samples the height of the bark under each foot. The last approach to the blade starts past the crest. Both paths use the same four inserts and jaw attachments.

The colony reserves a fragment at dispatch. It stays attached until the midpoint of the trip. The worker adds both sides' outbound reservations back to available stock and caps the sum at plant capacity. Each plant gets one word for that fullness in thousandths and one word per side for the ages of four cuts, packed as bytes in seconds. A value of 255 covers old and untouched sections. The visible plant can change while a colony's last scout report goes stale.

For the larger match, add tick, match identity, record count and stride. Each record should carry a stable ant ID, pose, body variant, animation state, stride phase and cargo appearance. Keep Rust's in-memory layout private. Send a few bulk buffers per tick, never a call or JavaScript object per ant.

1. Copy a packed snapshot out of worker Wasm memory into a pooled [transferable ArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects). Transfer ownership to the main thread, copy into reusable client Wasm storage, then return the buffer. Only the transfer between threads avoids a copy. Reacquire views after Wasm memory growth. The renderer keeps two completed snapshots and interpolates matching IDs roughly one tick behind.
2. If the renderer falls behind, skip publishing obsolete visual samples. Preserve gameplay ticks, commands and discrete events such as a delivery or death. If a new sample is late, hold the last known pose. Measure snapshot age and tick backlog.
3. On birth, death, restart or a change of scene, reset interpolation for affected IDs. Never blend two different ants that happened to occupy the same slot. Reject late messages from an earlier match.
4. Measure packing, each memory copy, transfer and GPU upload separately. At an illustrative 32 bytes per ant, 100,000 records at 20 Hz amount to 64 MB/s of payload per copy before any GPU expansion. Consider shared Wasm memory with atomic ownership and cross-origin isolation only if exchange costs justify the added complexity.

## Population and movement

Use a **structure of arrays**. Store fields in preallocated Rust vectors. Each system traverses slices of the columns it needs. Reuse scratch space for queues and paths. Keep per-ant allocation and dynamic dispatch out of the tick loop. Map stable IDs with generation counters to dense rows so deletion and compaction cannot retarget a camera or order.

| Illustrative fields | Representation | Bytes per ant |
| --- | --- | ---: |
| Position and velocity | Six 32-bit floats | 24 |
| Heading and trail progress | Two 32-bit floats | 8 |
| Health, colony and cargo | Three unsigned 16-bit integers | 6 |
| Caste and behavior | Two unsigned 8-bit integers | 2 |
| Target, trail, next decision tick and flags | Four unsigned 32-bit integers | 16 |
| **Example payload** | **100,000 rows use 5.6 MB** | **56** |

Budget separately for identity maps, navigation, claims, snapshots, geometry, textures and GPU buffers. Keep a way to inspect an ant's job, destination, claim, last progress and reason for waiting in a live match.

### Share routes, preserve individuals

The [outdoor gait](../crates/ant-client/src/gait.rs) gives each identity a stable reach multiplier from 0.87 to 1.13 and a starting phase. A full cycle covers a base 0.251 of the worker’s length outbound, 0.203 loaded and 0.283 for scouts. At the creek and entrance Rust evaluates nearby walkers again 1/64 second ahead on the same trip list. The displacement in the worker’s frame and change of heading tell the planted tripod how far to sweep back and sideways. The next frame can be reconstructed directly after a pause or replay. The cut has its own turn and brace, with the phase fitted to the length of the approach.

In live play [stride phase](../crates/ant-client/src/locomotion.rs) follows distance along the trail. On the twig, a worker takes her heading from a span of 1.2 body lengths. This keeps short ridges from twisting her planted feet sideways. A [37 × 209 height field](../web/footing.py) sampled from the bark sets body tilt and six foot corrections. When a leg would need to reach far down or up, the client adjusts the height of the entire rig before packing the remaining six offsets into two instance words. Each word carries three 7-bit heights, one 6-bit displacement and half of a 6-bit turn. Adding the bit pattern for 1.0 keeps these values finite and positive. The brace, indoor tasks and hitchhiker keep their separate conventions. Both shaders flex each downhill foot from ankle to claw while retaining the baked lift.

Carriers resist more of the slope than empty workers. The leaf rolls uphill around the animated grip, leaving room for wind and stride within the tested ±0.275 radian bite range. The shifts come from the current pose and terrain, so pausing or skipping frames needs no history of foot contacts. Workers yield more space to returning loads and scouts slip past slower traffic. These offsets use the original positions in each frame and leave trip times unchanged. Pairwise comparisons suit the 256-trip limit. Larger crowds need bounded neighbor searches.

At the nest mouth, each worker compares longitudinal gaps before any lateral movement. Direction, role, departure and worker ID give the order during an overtake. Two carriers arriving together remain apart through their last step. Other encounters fade as a worker disappears into the opening. Each worker can choose a lower foothold unless a neighbour needs the space. A separate 65 × 65 field covers four body lengths of soil at the rim. It comes from the same triangles that draw the slope. These choices move the rig, its feet and its load together.

The [unloading simulation](../crates/ant-sim/src/interior.rs) owns the queue. Arrival second and worker ID break ties. A clear bay can admit one waiting worker when it has a free slot. The worker still owns the leaf during the two seconds spent putting it down. The [admission test](../crates/ant-sim/tests/entrance.rs) reconstructs this schedule from outdoor trips and available storage. Extending local steering to the wider forest will need a way to distinguish a passable shoulder from a genuinely blocked route before movement can affect trip time.

- **Strategic graph.** Connect entrances, crossings, junctions and resources. Cache routes by destination, colony access and graph revision. Invalidate affected routes when access, cost or topology changes. A blocked bridge should trigger shared replanning instead of thousands of independent searches.
- **Trail geometry.** Sample each curve by distance and store height, tangent and surface normal. Each traveler advances by distance with direction, lane and speed. At a junction, reserve capacity and queue explicitly. Give the renderer the same surface data so feet and cargo follow the twig.
- **Local movement.** Around cutting sites and fights, query nearby cells in a spatial grid. Bound work even when a single cell is packed. Use ordered lanes, explicit queues and fair rotation of neighbor samples. Protect gameplay-critical checks such as entrance occupancy from cosmetic avoidance limits.
- **Ownership.** A task or fragment has one claimant. Release claims on reassignment, death or reset. Keep private nest coordinates scoped to a colony. Route revisions and cached claims expire with the match.
- **Scent.** Start with traffic reinforcing trail strength. Later test coarse fields for food, home, danger, territorial presence, exploration and construction. Keep authoritative results on the CPU for replay. GPU compute is a candidate for visual diffusion, culling and other work whose output can stay on the GPU.

## Rendering from canopy to nest

The [browser meshes](../tools/blender/bake/README.md) include two worker models at 17,986 and 994 triangles. Both use the same walk and loaded walk poses. Rust builds batches of 64-byte transforms for both graphics adapters. The sun and color passes share the poses, leaf motion and harvest geometry.

The [nest cutaway](../crates/ant-client/src/nest.rs) reads the same version 19 snapshot. Control 13 saves the surface camera and selects the whole chamber (0), cuttings (1), garden (2), nursery (3), queen chamber (4), waste chamber (5) or second garden (6). Control 13 with arguments 7 through 19 selects the thirteen individual beds in the expanding forest. Control 16 takes a zero-based bed index and follows its current nurse, returning the lens to the bed between assignments. Control 17 selects a deposit number, following its worker through pickup, the press and the empty return. The camera waits at the store for a queued cutting or the next deposit. Control 18 takes a colony-local scrap ID or zero to return to the waste chamber. Control 14 returns to the surface. Indoor positions depend on the colony, stocks and simulation time. No simulation events or random draws depend on the camera.

The chamber and comb instances carry the fraction of 200 processed leaves still needed to reach maturity. Both vertex shaders lower the young chamber’s roof, pull in the back wall and compress the comb, adjusting normals with the same deformation. The floor, tunnel openings and feeding edge stay in place. No clock or animation cue advances expansion. The garden's visual growth leaves its processing capacity unchanged.

In free play the simulation shares up to two spare workers across the nursery, leaf store and second garden after dispatches. A full room's worth of committed loads for six seconds unlocks the second job. The preferred project takes only the workers it can use this tick, then the remaining projects can use any spare labor. The [nursery](../crates/ant-sim/src/nest.rs) earns one usable place every 90 worker-seconds. The [client](../crates/ant-client/src/excavation.rs) uses the remaining share of 360 worker-seconds to position the back wall. It divides completed work between two stations. Within a tick the workers interpolate the most recent increment. The colony can reassign them each second. Their visual poses hold between shifts. Pausing excavation returns the crew to rest and retains the completed work. A command to one colony never advances time.

In the expanding forest, a full ten-place nursery for six continuous seconds requests another room. The same crew spends 270 worker-seconds boring through its rear wall. The negative half of the nursery displacement channel moves six rows of bank and embedded clods behind the [bore](../tools/blender/bake/wing.py). The three places become usable together. Each young ant retains its bed until emergence. The [client](../crates/ant-client/src/young.rs) uses one coordinate per bed for the model, its shadow, picking and the inspection camera. It switches from egg to larva after 18 seconds of care and to pupa after 54. These thresholds divide the existing growth period for display. The simulation decides when the adult emerges. The [visit renderer](../crates/ant-client/src/visit.rs) samples the worker's phase and time to move her from the nursery aisle to the bed and back. Workers bound for the new room pass through the same opening. The client's path curves, footfalls and feeding gestures illustrate the trip. The simulation tracks the assignment and travel time without computing individual steps. The earlier shared-care forest still poses its roster at fixed stations.

The back wall of the leaf store recedes over 180 worker-seconds. The chamber instance carries that fraction in its fourth column. The [alcove mesh](../tools/blender/bake/annex.py) grows to match. In free play each set bit of the store mask draws one cupped leaf in its own slot. The first twenty slots sit on the floor. The remaining sixteen and their unloading approach become available only when excavation finishes. The original gallery scenes use a model pile with a layer of trimmings.

The [second garden](../crates/ant-client/src/annex.rs) occupies a separate vault. Its fourth matrix column carries the fraction of the 240 worker-seconds of digging still needed. Negative U stores each clay vertex’s displacement toward the sealed face. Diggers follow that face in both shaders. The starter appears when excavation finishes, with its feeding edge fixed while the first 48 cuttings processed in that room increase its volume. An open annex in free play recesses the bank marked with U = 3 behind the pantry. The same negative tint flag on the extra passage darkens its far end. The storage apron contracts to leave a clear approach.

Both gardens draw from one queue. In free play each assignment holds a worker and reserves one food unit of future capacity. A pickup lasts a second. After that a cutting belongs to the gardener and no longer occupies the store. Arrivals equal stored plus lifted but unfinished plus processed. A new assignment uses the main bed when possible and otherwise a completed annex. Only one worker can start per second, with a two-second gap on the same bed. Up to four primary and six annex trips can overlap. The press earns one food at age five or seven and the worker becomes available at age eight or twelve. The [snapshot validator](../crates/ant-protocol/src/lib.rs) rejects conflicts between assignments, nurse visits, inbound carriers and surface trips.

The [garden renderer](../crates/ant-client/src/cultivation.rs) draws the deposited mesh once, even while the slot and pickup both refer to it. The leaf rotates about a point on its rim. A gardener going to the annex changes cutaways under a short fade at ages three and ten. Both rooms use the same worker, deposit number and assignment clock. The routes and poses are local to the client. There is no continuous tunnel mesh joining the separate coordinate systems. The garden counter pays on the simulated completion tick, regardless of which room is visible.

In the older scenarios the simulator limits processing to the number of open beds, queued cuttings and remaining food slots. It then assigns up to eight worker-seconds per leaf, crediting partial work already done. Only a second completion in the same tick increments the second bed counter. Excavation happens later in the tick so it cannot change a prior assignment.

In those earlier scenarios the [feeding pair](../crates/ant-client/src/feeding.rs) takes the place of the left shuttle and one gardener after the colony’s first delivery. Both need a place in the indoor crew after reserving a slot for any delivery replay. The replay ends at the cuttings pile. The pair handles a representative cutting from there. The carrier holds the stem as the gardener breaks off three pieces in succession. The clock and colony determine the phase, while food reserves set the size of the comb and how far the gardener walks to reach it. The simulation alone spends worker time and advances the queue.

A selected bed fits the first viewport and follows resizes until a pan, orbit, zoom or tour takes over. Opening the garden directly in portrait uses the same composition as selecting it after rotating the screen.

The [queen chamber](../crates/ant-client/src/retinue.rs) is a separate cutaway. Its camera fits the nursery arch and the queen, including on portrait startup before the first viewport update. A 12-second cycle uses the clock to drive an attendant around a tangent arc. Her load follows the braced jaw pivot during pickup and release and the gait during travel. This scene reads the available indoor workforce and presence of brood. Queen position and attendant paths are local to the renderer. Visiting the room cancels any delivery replay.

[Waste collection](../crates/ant-client/src/sanitation.rs) connects the garden and waste cutaways through the right-hand passage. The client uses the job clock to animate the lift, walk, deposit and return. The camera crosses rooms under a brief fade at ages 3 and 13. A worker is present in just one room per frame. Free play draws each scrap in its assigned place. Earlier scenarios use deposition order modulo eight. The [recess](../tools/blender/bake/recess.py) extends into the rear wall of the same chamber. The worker IDs and the fraction of the current shift determine the two poses on that face. Both vertex shaders move the back wall with the work, sampling soil in its displaced coordinates to keep the grain continuous across the sill. The visible husks have individual identities. The dark material underneath represents accumulated residue. Travel between the two garden beds and the shared collection point is abstracted.

The [earlier waste chamber](../crates/ant-client/src/refuse.rs) shares the other rooms’ indoor worker budget, capped here at four. The heap appears when cumulative arrivals exceed the current processing queue. That difference includes any overflow, so the renderer uses it only to decide whether to show the scene’s contents. It never infers a waste quantity. The carrier and sorter share a single husk and take opposite ends over a 12-second cycle. With no available workers the heap remains still. Changing side rooms clears the delivery replay and preserves the saved surface camera.

Control 10 starts or stops the [tour](../crates/ant-client/src/camera.rs) in place. Manual follow, picking and the tour share the [entrance camera](../crates/ant-client/src/passage.rs). The arc depends on the worker’s distance from the entrance. Zooming or orbiting a manually selected worker takes control of the lens. A paused clock also pauses the descent.

In ordinary free play the [simulation](../crates/ant-sim/src/interior.rs) keeps each carrier on her original trip. She descends for three seconds and waits for both an open approach and a free slot. The oldest arrival goes first, with ties broken by worker ID. Each branch admits one worker for a two-second unloading job. Only the completed deposit counts as a delivery. Gardeners can process that leaf from the next tick, taking the oldest first. The worker returns empty for five seconds before she can take another job.

The [client](../crates/ant-client/src/transport.rs) interpolates the carrier’s pose along the ramp, queue and assigned branch using the phase clock. Neither the camera nor the frame rate controls the handoff. These workers are unavailable for other indoor roles. The paths are fixed curves and the simulation handles contention at each unloading spot.

**Earlier gallery scenes.** The client retains the approaching worker’s colony, ID, departure, arrival, patch and last pose. Before looking up an ID in a new packet it checks the arrival deadline and the delivery count for that colony and patch. This matters because a worker can be sent out again on her arrival tick. On a confirmed return the client replays the delivery using the original cut section and the same jaw socket, then blends into tending the pile. This replaces the representative left-gallery shuttle for that visit. The simulation owns the delivery at the surface and reports no individual indoor positions. Changing colonies or leaving the chamber clears the replay.

The client returns eight status words. In `status[6]`, bit 0 means touring, bit 1 underground, bit 2 searching for a rider and bit 3 following a rider. Bits 4 and 5 identify a selected worker returning on the inner or outer path respectively, only within the fully separated span. In the creek shot (control 11, preset 11) with no worker selected, `status[1]` and `status[2]` instead hold the nearest visible inner and outer carrier IDs. Zero means absent. An indoor selection in `status[0]` identifies the tracked carrier. `status[7]` drives the passage shadow from 0 to 1,000. At the entrance a vignette keeps the center visible while the camera changes coordinate systems. A wider tour without a tracked delivery and the automatic return use a full fade. Each frame draws one scene.

WebGL links three variants of the same fragment shader at startup. The outdoor worker program handles both worker meshes. It keeps the joint ID for the head ridges while treating every joint as shell, eye or hair. Only the outdoor worker color pass culls back faces. The shell, eyes, jaws, legs and antennae have closed surfaces with outward winding. The only unpaired edges are at the buried roots of the bristles. The renderer restores two-sided drawing immediately after the worker batch. Cargo and flying ants use the general outdoor program. The sun still sees both sides of every caster. Underground, all meshes share the cutaway program. This lets the compiler remove the chamber noise from outdoor draws and the scenery calculations from worker draws. WebGPU still selects lighting in the shared WGSL shader.

The [outdoor surface bake](../tools/blender/bake/loam.py) packs slopes and pigment into a 512 × 512 linear RGBA8 tile. The loader sends the raw bytes to both renderers. They build mipmaps and use trilinear filtering, with up to 4× anisotropy where supported. Ground samples follow world position so the pattern crosses rotated terrain tiles. A second, finer sample rotates the texture and transforms its slopes back into the first frame. The same data follows the grain on the twig and the local coordinates of individual leaves. The renderer calculates gradients before branching on the material so neighboring triangles can use different projections. See the [matched camera views](forest-detail.md).

Control 15 finds an eligible returning trip. The [rider](../crates/ant-client/src/rider.rs) uses the carrier’s interpolated grip, sway and third cutting mesh. Foot offsets follow the animated triangles, then the surface of the bark. Only a deterministic subset of loads have a rider. The [camera](../crates/ant-client/src/rider_view.rs) returns to the same carrier after the dismount. No additional worker ID, route reservation or food claim is created.

Before the Cacao report, the [forest renderer](../crates/ant-client/src/wilds.rs) fits a shallow instance of the distant ravine behind the last row of soil at Piper or Inga. Its lower edge sinks below the ground. It casts no shadows and carries no food or trail data. The full Cacao backdrop replaces it on discovery.

At Cacao the client caches the understory with the generated trail. A change of site key or approach invalidates the layout. The generator reserves room around the blade, the turn and the sampled path. The foreground and the receding trunks are separate from the ranked leaves, so cutting the last piece leaves the forest intact. The client keeps an object if it intersects either the camera frustum or the sun’s projected square. This includes the extra focus distance in the Cacao view. The crossing can drop out of the submitted batches while its cached geometry stays available for the reverse shot.

On the last 40 body lengths of the Cacao approach, the client eases the haulers apart and centers the faster scouts. The last 3.9 seconds on either side of a cut use a pair of joined curves for each margin. This keeps the crossing timed to the dispatch slots even when the generated trail changes length. A scout checks the active trips of her own colony for any Cacao cut within eight seconds of her turn. The same trips remain in flight for that whole maneuver, so the choice survives skipped frames, changes in row order and a reload. It adds no persistent state.

The build appends one tile to `lanes.bin` for foot placement. It contains the 17 × 17 ground heights and the six vertices of each of 64 grains. The client recovers the tile rotation and vertical scale from the same key it uses to draw the ground. Each foot samples the actual triangle beneath it and any higher gravel face. Offsets fade out before the cut so the packed leg channels can drive the head and jaws. The [footing check](../web/check-footing.mjs) casts against the rendered triangles on both approaches to the tree.

When both the camera and its shadow map miss the original glade, the packed blade array can omit its first four instances. The full cached array remains available to picking and harvesting. The near bank bounds include the final static soil row at Z = 72, checked by the mesh tests. This lets the portrait Grove view drop the bank just behind the lens.

The [forest generator](../tools/blender/bake/rainforest.py) builds separate meshes for the near buttress and the distant canopy. Rust varies the height and spacing of the far trees by site key. They skip the shadow pass and drop out when the camera faces away. A conservative tile test runs before the trail clearance checks. Site lenses 12 and 13 in control 11 follow the generated stand and refit on resize. Lens 14 looks across the twig. With no selected worker it returns the closest outbound and loaded hauler IDs in status words 1 and 2.

Control 11 also selects lens 15 for the butterfly and lens 16 for the creek beetle. [The flight path](../crates/ant-client/src/morpho.rs) uses the Cacao site key and interpolated colony time. The tracking lens samples the body path independently of the wing angle. [The beetle](../crates/ant-client/src/beetle.rs) advances over a small patch of the existing twig. Signed stride and lift drive the two tripods. Neither visitor advances on render time or consumes simulation randomness. A cold replay can recover both poses from the current snapshot, with no additional save fields.

The beetle, perch and butterfly each use at most one instance, with conservative bounds for the camera and shadow map. Both shader passes share the wing hinge, moving claws, probing antennae and wind displacement. The prayer plant’s rolled leaf and broad blades use local UVs for alternating dark bars, veins, light transmission and moisture. Only the loose edges of fallen leaves react to gusts.

Lens 17 frames a flower on the mature cacao trunk. At a distance below 3.5 with the camera aimed within one unit of the blossom, the crown hides its three simple flowers in both passes and Rust submits the detailed cluster and [one midge](../crates/ant-client/src/midge.rs). Each 12-second visit has a site-derived flight path and resting time. Consecutive visits share a boundary pose. The insect’s distance from the sepal controls a small contact shadow. Neither the visits nor the blossoms alter stock, worker trips or saves.

The grove camera can look up from below a flower. The minimum eye height still applies. Following a carrier from the grove picks the nearest loaded worker and backs the camera away from the flower even if the clock is paused. The creek camera keeps its preference for workers with most of the crossing ahead of them.

The renderer uses 53 batches. The chamber, garden, cuttings and brood occupy slots 11 through 14. The queen, her alcove and the egg mesh use 15 through 17. The waste chamber, heap and husk occupy 18 through 20. The three pieces of the cutting occupy 21 through 23. Slot 24 reuses the detailed worker mesh for riders. Slot 25 holds the Heliconia grove, culled at the crossing. Slot 26 draws clay at the excavation sites. Slots 27 and 28 draw the storage bay and up to 16 cuttings. Slots 29 and 30 hold the second vault and its comb. Slots 31 to 35 draw the soil, Piper, Inga, understory and original backdrop. Slot 36 draws the new nursery branch. Slots 37 through 39 hold larvae, pupae and the soil around the ten primary beds. Slot 40 holds the Cacao tree, including the pods, flowers and 16 ranked leaves. Slot 41 holds the waste bay. Slot 42 draws curled litter and broken twigs. Slot 43 holds the understory, 44 the buttress and 45 the distant rainforest. Slot 46 draws folded groundcover. A butterfly, its flower spike and a creek beetle occupy slots 47 to 49. The close blossom and midge occupy 50 and 51. Contact shadows and pollen share slot 52. Rust clears the unused view's batches. A negative aspect in the camera matrix selects warm underground lighting. Both vertex shaders project with the absolute aspect. Each chamber wall receives shadows but stays out of the light pass so the roof cannot black out the scene. The main chamber reserves up to eight detailed rigs for nearby attendants. Carriers use their own transport batches.

Each trail ends at a blade with four reusable sections. The [client](../crates/ant-client/src/harvest.rs) curves a worker's approach to the selected margin, closes her jaws and lifts the matching section into her grip. Texture coordinates and dew stay with the fragment. Scouts leave it intact. Cut ages, patch fullness and approaching reservations determine when the margin fills in again. Across the crown, leaves and veins recede toward their stems at staggered fullness thresholds, so prolonged harvesting changes the plant's silhouette.

Group workers, soldiers, carried fragments and environment props by spatial region, geometry, material and level of detail. Cull regions in Rust before filling visible batches. Keep static vertex and index buffers on the GPU. Stream compact per-instance attributes into reusable wgpu buffers and draw indexed instances per batch. Include moving legs and cargo in bounds. Aim for tens of crowd draw calls in a typical view. Count shadow passes separately.

Choose detail by projected size. Use different entry and exit thresholds to prevent flicker. Preserve heading, gait phase and cargo through the transition. Promote a followed worker to the detailed rig in close view. At map scale, retain a stable selection marker and enough information to return to that exact worker.

| Level | Starting triangles per ant | Example visible count | Example triangles |
| --- | ---: | ---: | ---: |
| Hero, articulated feet and mandibles | 15,000 to 30,000 | 5 | 100,000 |
| Near, animated body | 2,000 to 4,000 | 100 | 300,000 |
| Medium, simplified joints | 300 to 600 | 1,000 | 400,000 |
| Far, moving silhouette | 40 to 100 | 8,895 | 533,700 |
| Very far, textured cards | 2 to 8 | 40,000 | 80,000 |
| **One possible view** | | **50,000** | **1,413,700** |

This example counts ant bodies in one pass. Measure leaves, terrain, shadow casters, blending, pixel coverage and post-processing too. A density overlay can help at extreme zoom but cannot substitute for the 50,000 individually drawn ants in the benchmark.

Keep a few close rigs for planted feet, antennal motion and smooth action transitions. Check baked playback for stepping and abrupt clip changes. Add fighting, digging, grooming, antennal contact and death as gameplay requires.

## Asset pipeline

Aim for a macro nature documentary with slightly heightened color and readable shapes. Establish the visual standard with [one worker and one stretch of forest floor](graphics-milestone.md).

1. **Author in Blender.** Keep editable models, materials, rigs and Python generators. Parameterize head, mandibles, segmented antennae, eyes, mesosoma, waist, gaster, legs, hairs and shell finish. Review one convincing worker before deriving minims, minors, larger cutters, soldiers, queens and winged reproductives.
2. **Build a world kit.** The baker seats litter, moss, mushrooms and soil clods on the bank triangles. It rounds lichen cups and folds moss blades without moving the bark underfoot. The shaders layer wet grain over the twig and use the same relief beneath rippling water. Share scale, axes, pivots and attachment points with future gardens and excavated chambers.
3. **Make harvesting visible.** Bake the four cargo meshes and their attachment transforms from the same blade. Test the seams and positions against the source. The simulation owns the timing of pickup and delivery even when nobody is looking.
4. **Export and optimize.** Export GLB models and named clips. Produce simplified meshes, distant cards and baked animation data offline. Use [glTF Transform](https://gltf-transform.dev/) and Meshoptimizer for geometry, KTX2/Basis Universal for appropriate material textures. Validate each extension against the Rust loader before shipping it. Keep importers and mesh generation in offline tools. Preserve numerical precision in animation data. Check the optimized output against the source.
5. **Make builds reproducible.** Track generator versions, seeds, editable sources, runtime assets, licenses and attribution. Validate dimensions, triangle counts, attachment points, clip names, texture sizes and total download. Contributors should be able to run the game with published assets and rebuild them separately.

## Repository boundaries

The Cargo workspace contains the simulation, protocol, two Wasm entry crates and native runner. Keep navigation inside the simulation and scene preparation inside the client until an independent crate earns its build cost.

| Location | Responsibility |
| --- | --- |
| `crates/ant-protocol/` | Commands, events, trip timing, cut selection and versioned snapshot layout |
| `crates/ant-sim/` | Fixed clock, authoritative colony systems, trips, world and rival policy |
| `crates/ant-worker/` | Wasm entry for the simulation. Clock adapter and messages. Depends on simulation and protocol. |
| `crates/ant-client/` | Wasm entry for the browser. Camera, picking, locomotion, harvest, batching and scripted traffic. Depends on protocol. |
| `web/` | Packaging, host UI, worker messaging, sound, GPU adapters, shaders and benchmark harness |
| `tools/simulator/` | Native colony runner and balance sweeps |
| `tools/blender/`, `tools/audio/` | Generation, export, optimization and validation |
| `assets/`, `docs/` | Art sources and runtime assets, design and engineering plans |

Enforce import boundaries in CI. The simulation and protocol must compile natively without wgpu, browser bindings or asset tools. The worker must never link the renderer. The client consumes published data without linking the simulation. A change to a movement rule should rebuild only the worker for the browser.

## Performance budgets and evidence

The [graphics benchmark](benchmark.md) places 200 workers on each of five loops at 21.5% of live scale. It uses the same twig surface and rendering passes. It skips the simulation worker, local avoidance and individual foot corrections. A 15-second warm-up precedes three 60-second runs at 1920 × 1080. The JSON report includes animation callback intervals, CPU costs, submitted counts, estimated draw calls and upload bytes. GPU and simulation times are unavailable.

Use these provisional targets at normal speed. Main-thread, worker and GPU work can overlap. Their times do not add up to the frame interval.

| Metric | Target |
| --- | ---: |
| Presented frame interval at 1920 × 1080, 95th percentile | About 16.7 ms or less |
| Main-thread CPU work per frame, 95th percentile | ≤ 5 ms |
| GPU work per frame, 95th percentile | ≤ 12 ms |
| Simulation tick at 20 Hz, 95th percentile | ≤ 15 ms |
| Initial steady-state game memory | < 512 MB |
| Initial compressed download to first interaction | < 25 MB |

Track CPU memory and estimated GPU allocations separately. Disclose unmeasured categories. Use GPU timestamps where supported and label missing timings unavailable. Record actual internal resolution, display refresh, quality, browser, hardware, build, seed, visible counts by detail, frame percentiles, long stalls and tick backlog. A fast renderer with a falling-behind simulation fails the combined test.

Use an M1 Pro laptop and an RTX 5060 Ti desktop as reference configurations, plus a lower-powered integrated GPU laptop to guide quality settings. Report results per device. Change shadows, resolution, materials and visual detail before compromising gameplay. Do not count a reduced-resolution run toward the 1080p goal.

| Repeatable workload | What to isolate |
| --- | --- |
| 100,000 travelers on shared routes, headless | Tick cost, allocations and navigation throughput |
| 50,000 moving bodies in view with fixed input | Batching, crowd animation, culling and upload costs |
| 10,000 arrivals at one junction | Queue fairness, bounded neighbor work and recovery |
| 5,000 combatants | Contact resolution, casualties and cleanup |
| 100,000 ants across eight colonies | Economy, rival decisions and long-lived state |
| Repeated overhead-to-ground zoom | Frame spikes, picking, pose continuity and missing assets |
| Two hours unattended plus repeated restarts | Memory growth, stale state and worker or GPU resource leaks |
| **Combined match** with 100,000 simulated and 50,000 visible | **60 fps with the world, cargo, controls and simulation all active** |

Run the isolated workloads as their systems appear. Keep the combined run as the final scale test. Preserve benchmark inputs and compare the same camera path and settings across changes. A passing graphics scene alone establishes neither the cost of full gameplay nor the maximum colony size.
