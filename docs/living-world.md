# Beyond the Vine trail

## An empty search

[Follow West scout 24](https://a-r-d.github.io/ant-game/?search=follow&seed=2027&start=315&slow&gpu=gl) as she reaches a clearing beyond Heliconia. She sweeps left and right, then turns for home. Try **8×** for the return and **E** for the journal. The nest learns the result only when she gets back. The amber line on the colony map stops at the limit of her walk.

| Near clearing at 05:15 | Far trail at 06:33 |
| --- | --- |
| ![Scout 24 in the clearing](../assets/scene/search/clear.jpg) | ![Scout 22 at the tip of a Piper leaf](../assets/scene/search/reach.jpg) |

With seed 2027 and no orders, both colonies face the same finite Piper stand. West's first scout leaves at 04:49. East's smaller reserve sends its first scout straight to the far trail. Switch colonies with **C** at 06:11 to see why East can recruit while West is still waiting.

| West clock | What changes |
| --- | --- |
| [05:43](https://a-r-d.github.io/ant-game/?search&journal&seed=2027&start=343) | Scout 24 returns empty. The clearing stays marked and Piper stays locked. |
| [06:03](https://a-r-d.github.io/ant-game/?search&journal&seed=2027&start=363) | Scout 22 sets out. Select her journal entry to follow. |
| [06:33](https://a-r-d.github.io/ant-game/?search=follow&seed=2027&start=393&slow&gpu=gl) | Scout 22 samples Piper. The nest still has no stock report. |
| [07:03](https://a-r-d.github.io/ant-game/?search&journal&seed=2027&start=423) | Her return unlocks Piper. **Visit Piper** opens the stand. |

[Portrait approach](../assets/scene/search/clearphone.jpg) · [Empty return](../assets/scene/search/empty.jpg) · [Successful report](../assets/scene/search/report.jpg)

**How the colony decides.** The usual shortage and workforce checks still decide when to send a scout. With at least 112 leaves in the latest combined Cecropia and Heliconia reports, the nest budgets 27 seconds each way. That covers the 26 seconds to Heliconia and one more into the clearing. A lower reserve or an earlier empty return allows 32 seconds each way. The scout turns as soon as she reaches the seeded stand. A short trip samples no plant, claims no leaves and leaves the existing trail and bookings intact.

**Controls.** [Seed 4 at 14:47](https://a-r-d.github.io/ant-game/?search&journal&seed=4&side=east&start=887) shows East going farther even after its reserve recovers to 114. On seed 5, both colonies start with the longer search and match the ordinary game through second 1000. [Native checks](../crates/ant-sim/tests/search.rs) cover these cases. [Browser checks](../web/check-journal.mjs) compare the journal, map and worker IDs after continuous play and direct starts. The screenshots use Chromium WebGL 2 at 1060 × 670 and 390 × 844.

## Passing on the twig

[Watch the crossing at 19:22](https://a-r-d.github.io/ant-game/?view=passing) on seed 2027. Two workers have come from different trees. They have to fit their leaves past each other on the same strip of bark. Press **Space** and look for the curve of the low shoulder under worker 37's feet.

[![Worker 37 crossing the lower slope beside worker 16 and her Inga cutting in Firefox](../assets/scene/grooves.jpg)](https://a-r-d.github.io/ant-game/?view=passing&ant=37)

Each nest makes its own forecast when it sends a worker out. A quiet crossing favors the inner groove. If another worker will be in the way, the new traveler can take the outside instead. A leaf needs more room than a scout. The choice lasts for that trip, even as workers arrive, retire or leave on other trails. The return paths bend back together on the banks. The nest credits a cutting only when its carrier puts it down.

| West worker | Plant | Departure | Return path | At the arch | Deposited |
| --- | --- | --- | --- | --- | --- |
| [16](https://a-r-d.github.io/ant-game/?view=passing&ant=16) | Inga | 17:13 | Inner | 19:33 | 19:38 |
| [37](https://a-r-d.github.io/ant-game/?view=passing&ant=37) | Cecropia | 18:32 | Outer | 19:34 | 19:39 |
| [55](https://a-r-d.github.io/ant-game/?view=passing&start=2945&ant=55) | Heliconia | 47:33 | Inner | 49:17 | 49:22 |
| [77](https://a-r-d.github.io/ant-game/?view=passing&start=2945&ant=77) | Cecropia | 48:15 | Outer | 49:17 | 49:23 |

Compare [the busy crossing at 49:05](https://a-r-d.github.io/ant-game/?view=passing&start=2945) with [the earlier forest at the same second](https://a-r-d.github.io/ant-game/?view=passing&canopy&start=2945). Scout 100 catches the two carriers while worker 70 is coming the other way. Both leaves reach the arch together. Worker 77 has to wait for space downstairs.

The [crossing check](../web/check-passing.mjs) samples both colonies four times a second for the first hour without orders. In the middle twelve body lengths it recorded 225,854 worker observations in each run. With less than 0.86 body lengths between centers along the trail, the following counts measure lateral crowding. A pair that stays close can appear in several samples.

| Pair samples | Earlier middle | New middle | Earlier ends | New ends |
| --- | ---: | ---: | ---: | ---: |
| Workers within 0.26 body lengths across the trail | 42 | 6 | 59 | 42 |
| Loaded workers within 0.79 body lengths across the trail | 2,651 | 251 | 2,372 | 1,494 |

The ends cover the next 4.5 body lengths on each bank. The paths still get crowded there. These distances cannot rule out intersecting leaves or legs. At the splintered ends a claw can touch the bank while the other two feet still stand on bark. The test casts down onto both meshes and checks the higher surface. It samples the planted tripod 18 milliseconds after each whole second. On seed 2027 the largest vertical gap across 301,053 contacts was 0.0912 body lengths. A sweep of seeds 2027, 2, 42, 2025 and 1 found the same maximum in 1,519,206 contacts. Gaps between samples can still occur.

The [headless check](headless.md#compare-the-creek-crossing) separates the effect of traffic from plant choice and trip timing.

## The fork beyond Inga

Free play uses `--waste-bay --scout-detours`. The earlier `--canopy` replay keeps the same forest with an eight-place heap. The first two expeditions extend the map from Heliconia to Piper and Inga. A colony can look beyond Inga only after it deposits an Inga cutting, learns there is nothing left to claim there and needs leaves. Its reports from Cecropia and Heliconia must also add up to at most one round trip of cuts on each trail. The colony uses its own observations. A rival can take the last piece without immediately telling the other nest.

[Watch the search on the map](https://a-r-d.github.io/ant-game/?canopy&map&seed=2027&start=1508). Click the scout's name to follow her. On seed 2027, the last Inga claim is at 18:08 and the last Inga deposit at 20:33. The next search waits almost four minutes.

| No orders, seed 2027 | West | East |
| --- | --- | --- |
| Scout departs | 24:31, worker 51 | 24:41, worker 46 |
| Scout reaches Cacao | 25:14 | 25:24 |
| Report home and orders unlock | 25:57 | 26:07 |
| First hauler leaves | 25:58, worker 51 | 26:08, worker 26 |
| First cut | 27:24 | 27:34 |
| First carrier enters the nest | 28:50 | 29:00 |
| First deposit | 28:55 | 29:05 |
| Last deposit | 33:00 | 33:03 |
| Cuttings delivered | 68 | 84 |

[![The first West carrier lifts her cutting with a second worker behind her](../assets/scene/cacao-carrier.jpg)](https://a-r-d.github.io/ant-game/?view=delivery&bay&ant=51&seed=2027&start=1644)

[Choose a minute of Cacao at 25:57](https://a-r-d.github.io/ant-game/?canopy&map&seed=2027&start=1557) with **T**. Switch colonies with **C** to see East still waiting for its own scout. The stock card shows what is actually there. The trail book gives the last report and its age. An order leaves existing trips intact.

The [generator](../crates/ant-sim/src/wilds.rs) compares two outward walks, one on either side of Inga. Each uses length plus five samples of changes in grade and obstructions. These are seeded estimates of travel cost. The graphics client draws a clear walking lane through the chosen side. Both colonies get the same location regardless of which scout left first. Only the winning branch opens. The tree offers 144 to 168 pieces once.

| Seed | Western cost | Eastern cost | Cacao (X, Z) | Hauler round trip | Cuttings |
| --- | ---: | ---: | --- | ---: | ---: |
| [2027](https://a-r-d.github.io/ant-game/?view=cacao&seed=2027&start=1659&map) | 31 | 35 | 8, 99 | 172 s | 152 |
| [2](https://a-r-d.github.io/ant-game/?view=cacao&seed=2&side=east&start=1566&map) | 37 | 32 | 44, 104 | 176 s | 147 |

On seed 2 the longer approach wins because the ground costs less to cross. East makes the first deposit at 27:39 and eventually takes every piece. West also scouts the stand but keeps hauling from closer plants. On seed 2027 the last claim at 30:05 leaves 42 pieces attached and reserved. Both colonies switch to nearby plants at 30:06. The pods stay on the trunk when the leaves are gone.

[![The stripped crown and last midrib against the same forest and root flare](../assets/scene/cacao-bare.jpg)](https://a-r-d.github.io/ant-game/?view=cacao&bay&seed=2027&start=1896)

Cacao is the outer limit of this forest. After depletion the food forecast still covers haulers on the way home. Once they return, the long trail stops inflating the reserve. In a day with no orders, seed 2027 delivers 44,787 cuttings to West and 44,874 to East, with 15 flights each and no hunger or overflow. The [same seed with five times the local growth](https://a-r-d.github.io/ant-game/?canopy=lush&seed=2027&start=3600&map) opens no new stands in 24 hours. The longer trip can cost lives. On seed 15 East spends 36 seconds hungry and loses three adults to hunger. The earlier two-stand run on that seed has no hunger deaths.

### The gap between two trails

On seed 15, Cacao is already bare when trouble starts. Pause [at 50:59](https://a-r-d.github.io/ant-game/?journal=food&side=east&seed=15&start=3059). All 22 pieces still attached to Cecropia are spoken for. Advance one second. East turns to Heliconia while 43 haulers finish their earlier trips. Cecropia starts growing back. The scout returning at 52:05 sees only 24 free pieces. At 53:05 the next report counts 52.

[At 53:45](https://a-r-d.github.io/ant-game/?journal=food&side=east&seed=15&start=3225) East has just processed cutting 1,182. All five haulers on the surface are outbound. There is nothing in the tunnel, store or gardeners’ jaws. The reserve holds 9,149 rations for 110 adults and six winged ants. They can eat for 78 full seconds at that rate.

Play through once without orders. Reload the same link, favor Cecropia for 60 seconds and press **+1 s**. The two runs give cutting 1,183 to different workers.

| First new feeding | Automatic | Favor Cecropia |
| --- | --- | --- |
| Carrier | 91 via the Heliconia root | 93 from Cecropia |
| Leaves the nest | 53:33 | 53:46 |
| Cuts the leaf | 54:29 | 54:17 |
| Reaches the entrance | 55:25 | 54:48 |
| Deposits in the store | 55:30 | 54:53 |
| Gardener takes the job | 88 at 55:31 | 1 at 54:54 |
| Feeds the comb | 55:36 | 54:59 |
| Hungry seconds in the first hour | 36 | 0 |
| Deaths from hunger in the first hour | 3 | 0 |

Without orders, [13 workers are carrying cuttings at 55:05](https://a-r-d.github.io/ant-game/?journal=food&side=east&seed=15&start=3305) when East first falls short. The first feeding ends a run of 31 hungry seconds. Five more isolated seconds follow. With the order, worker 91 still reaches the entrance at 55:25. Her cutting is now number 1,209 and goes to the second garden.

At the end of a simulated day, deliveries to East rise from 45,012 to 45,198 with the order. West receives 45,116 instead of 45,236 and launches 16 flights instead of 17. East launches 17 in both runs. Both colonies compete for the same leaves. A timely order can help one bank at the other’s expense.

The [native comparison](../crates/ant-sim/tests/provisions.rs) and [packaged worker replay](../web/check-provisions.mjs) check the first hour. Seed 2027 at ordinary growth and seed 15 with five times the regrowth already have workers carrying leaves at 53:45 and need no intervention in that window.

### Beyond the clearing

The [grove](https://a-r-d.github.io/ant-game/?view=grove) and [roots](https://a-r-d.github.io/ant-game/?view=buttress) share the same Cacao plant, reports and stock. Drag up to ten body lengths beyond its stem, eight farther than before. The path still ends at the blade. The upper branches, distant trunks and hanging vines are scenery. Neither nest gains a new food source or an extra route. Compare [the other approach on seed 2](https://a-r-d.github.io/ant-game/?view=grove&side=east&seed=2).

### Traffic at the Cacao blade

[East workers 53 and 59](https://a-r-d.github.io/ant-game/?view=delivery&bay&side=east&seed=2027&ant=53&start=1675) head for the same cutting position five seconds apart. At **27:56.35**, 53 is leaving and 59 is still empty. The left frame shows their old crossing. In the right frame 59 has gone around the outside. Both are Firefox captures at the same time with the same camera controls.

[![Before and after the change to the Cacao turn, looking down on the loaded and empty workers](../assets/scene/cacao-passing.jpg)](https://a-r-d.github.io/ant-game/?view=delivery&bay&side=east&seed=2027&ant=53&start=1676)

The direction of traffic determines who goes wide. An empty worker takes the outside at the right edge of the blade. At the left edge the loaded worker takes it. Smaller scouts slip between the two lines. [Watch East scout 37](https://a-r-d.github.io/ant-game/?view=delivery&bay&side=east&seed=2027&ant=37&start=1726) stop short of the busy turn. A scout who finds the fork empty still inspects the tip.

The [packaged replay](../web/check-canopy.mjs) samples both nests separately at 10 Hz in free play on seed 2027, without orders. Peak traffic counts workers within five seconds of the cut or scout turn. For spacing, both ants must be within twelve seconds of their turn. A close pair counts once per pair of trips if the centers come within 0.35 body lengths. The last column counts cuttings placed in the store.

| Nest | Peak traffic | Close pairs before | Close pairs now | Closest centers now | Deposits |
| --- | ---: | ---: | ---: | ---: | ---: |
| West | 5 | 2 | 0 | 0.899 | 68 |
| East | 8 | 49 | 0 | 0.921 | 84 |

The test also visits five short encounters at 60 Hz, including a scout and two cutters at neighboring positions. Center distances alone cannot establish mesh clearance. In separate checks of the animated models, feet and feelers can still brush another worker. This turn changes the route through the last few steps at Cacao. The colonies keep their original cutting slots, travel times and depot assignments.

## When the heap fills

The [waste bay](https://a-r-d.github.io/ant-game/?view=bay) is a pocket in the back wall of the waste chamber. It adds four places to the eight on the original heap. Each new scrap that forms while all eight places are occupied counts toward a request. One vacant place between composting and the next delivery is normal. Two vacancies clear the first warning. A second warning before that happens commits the colony to the work.

Digging comes last. The nursery, nursery wing, leaf store and second garden take their usual share of the two diggers first. Only free workers can dig and the food margin can reduce the crew to one or zero. The colony keeps its progress through a pause. All four places stay sealed until the crew has worked **240 worker-seconds**. The first reservation can start one second later. A delivery takes a free spot on the original heap if possible.

[Watch from 36:57](https://a-r-d.github.io/ant-game/?view=bay&start=2217) on seed 2027 with five times the usual regrowth. Times below are minutes and seconds.

| Time | West |
| --- | --- |
| 36:23 | Scrap 49 forms while all eight places are taken. |
| 36:58 | Scrap 50 finds the heap full again. Workers 23 and 24 start digging. |
| 37:59 | Workers 10 and 11 take the total to 121 worker-seconds. Another ant carries scrap 51. |
| 38:57 | [Two diggers have reached 227](https://a-r-d.github.io/ant-game/?view=bay). Scrap 53 waits in the garden. |
| 39:04 | Worker 16 finishes the pocket. The colony can use 12 places. Eight hold scraps. |
| 39:05 | [Worker 16 claims scrap 53](https://a-r-d.github.io/ant-game/?bay=busy&view=scrap&seed=2027&start=2343&scrap=53) and reserves the first new place. She lifts it one second later. |
| 39:13 | The scrap lands. Of 53 deposits, 44 have composted. Nine remain. |
| 39:19 | Scrap 45 composts on the original heap. Number 53 stays in the bay. |
| 45:03 | [Scrap 53 composts](https://a-r-d.github.io/ant-game/?bay=busy&view=scrap&seed=2027&start=2702&scrap=53). Worker 92 keeps the last new place she already claimed for 64. |
| 45:07 | Worker 92 deposits scrap 64. |
| 46:22 | [All twelve places hold scraps](https://a-r-d.github.io/ant-game/?view=bay&start=2782). |

For a matched comparison pause West's digging at 36:57. By 44:58 the gardens in both runs have processed 1,537 cuttings. With the bay West has deposited 63 scraps and lost none. With digging paused it has deposited 60 and one has crumbled. Disabling excavation from the start also prevents the second garden from opening, so that control changes how quickly scraps form.

| Seed 2027, West at 24 hours | Ordinary | 5× growth, fixed heap | 5× growth, bay |
| --- | ---: | ---: | ---: |
| Worker-seconds spent on waste excavation | 0 | 0 | 240 |
| Leaf deliveries | 44,787 | 60,133 | 60,133 |
| Scraps generated | 1,866 | 2,505 | 2,505 |
| Waiting or carried | 1 | 3 | 3 |
| On heap | 0 | 8 | 12 |
| Composted | 1,865 | 1,999 | 1,999 |
| Crumbled | 0 | 495 | 491 |

The first loss moves from 44:58 to 55:48. The older heap and new bay share one composting clock. A larger heap absorbs bursts but cannot keep up with this garden indefinitely. West finishes the busy day with 111 adults compared with 112 in the fixed-heap run. Neither colony goes hungry or loses cuttings to overflow in any of these three runs. East never requests a bay here. With 5× growth on seeds 1 and 12345 it is East that digs. [Reproduce the comparison](headless.md#compare-waste-capacity).

## Taking out spent comb

The following waste replay uses `--sanitation --scout-detours`, which ends at Inga. Here and in free play, both beds send residue to one collection point in the main garden. Every 24 completed cuttings yield a numbered scrap there. This ratio and the fast composting clock are gameplay choices. Collecting scraps costs worker time. The game keeps these accounts separate from leaves, food and health.

[Watch the first scrap in West](https://a-r-d.github.io/ant-game/?view=scrap&seed=2027&start=153&scrap=1).

| Time | Event on seed 2027 |
| --- | --- |
| 02:33 | The 24th cutting finishes. Scrap 1 appears beside the garden. |
| 02:34 | Worker 25 reserves the scrap and one place on the heap. |
| 02:35 | The worker lifts the scrap, freeing its spot in the garden. |
| 02:37 | The worker enters the waste chamber through the tunnel. |
| 02:42 | Scrap 1 lands. The heap count rises to one and its 43-second clock starts. |
| 02:47 | The worker returns through the tunnel with empty jaws. |
| 02:50 | Worker 25 can take a new job. |
| 03:25 | The scrap finishes composting. The heap is empty. |

The colony assigns one available worker at a time after garden pickups and before new nursing assignments. Existing assignments continue. This replay has three spots at the garden and eight at the heap. A scrap in transit already has a reservation on the heap. If the heap is full, no new worker starts. The oldest scrap composts every 43 seconds while the heap is occupied. Excess scraps at a full collection point crumble in place. This keeps the queue finite even when the garden produces scraps faster than they break down.

[Start at 44:57 with five times normal regrowth](https://a-r-d.github.io/ant-game/?sanitation=lush&view=waste&seed=2027&start=2697). West has scraps 53 through 60 on the heap and 61 through 63 at the garden. Number 64 crumbles at 44:58. At 45:03 number 53 finishes composting, freeing a spot for 61. [Follow worker 11](https://a-r-d.github.io/ant-game/?sanitation=lush&view=scrap&seed=2027&start=2703&scrap=61) and watch the count reach eight at 45:11. The next three pickups are 62, 63 and 65.

| Seed 2027 at 24 hours | West | East | West at 5× regrowth | East at 5× regrowth |
| --- | ---: | ---: | ---: | ---: |
| Cuttings processed | 45,021 | 45,327 | 60,127 | 47,257 |
| Scraps generated | 1,875 | 1,888 | 2,505 | 1,969 |
| At collection point | 0 | 0 | 3 | 0 |
| In transit | 0 | 0 | 0 | 1 |
| On heap | 2 | 2 | 8 | 1 |
| Composted | 1,873 | 1,886 | 1,999 | 1,967 |
| Crumbled at source | 0 | 0 | 495 | 0 |

The last five rows sum to scraps generated. Cumulative deposits equal the number still on the heap plus the number composted. Both colonies had zero hungry seconds and zero leaf overflow in these two runs. Across seven seeds at ordinary regrowth, West on seed 12345 went hungry at 43:13, resumed feeding nine seconds later and lost no workers to hunger. The same seed without waste duty had no hungry seconds. Putting another worker on a job can change later foraging decisions.

## One cutting, two gardens

This comparison uses the earlier `--cultivation --scout-detours` replay without waste duty. Each deposit gets a number within its colony. The number stays with the cutting even when another leaf takes its place on the shelf. [Start with West cutting 1](https://a-r-d.github.io/ant-game/?view=cutting&seed=2027&start=76&cutting=1).

| Clock on seed 2027 | West |
| --- | --- |
| 01:16 | Worker 3 deposits cutting 1 in the first floor slot. |
| 01:17 | Worker 19 takes the assignment. The leaf still occupies its slot. |
| 01:18 | The jaws lift the cutting clear. The slot is available again. |
| 01:21 | Worker 19 starts pressing the cutting into the comb. |
| 01:22 | The completed press earns one food. Worker 19 turns back. |
| 01:25 | Worker 19 is available for another job. |

An occupied pickup station accepts no second cutting. Each bed needs two seconds between starts. Gardeners reserve the food space their work will need. The colony can spend existing food while they walk. Pressing takes one second and yields one food, enough for 300 adult-seconds. The first bed can start a new job every other second. The second bed can use the intervening seconds. At full speed four workers can serve the main garden and another six can serve the annex, including the walks back.

Two or more cuttings in storage, waiting to unload or being unloaded for six consecutive seconds trigger excavation. The annex costs 240 worker-seconds and shares the two diggers with the nursery and the leaf store. The earlier 2,500-cutting threshold delayed the second room while the slower physical trips filled the store. In free play the backlog alone signals demand. [Watch West open the new passage](https://a-r-d.github.io/ant-game/?cultivation&view=annex&seed=2027&start=422) at **07:07**. [Follow cutting 104](https://a-r-d.github.io/ant-game/?view=cutting&seed=2027&cutting=104&start=476) from the upper shelf at **07:56**. Its slot already holds cutting 106 by **08:01**. At **08:03** both beds finish a cutting. Only one goes on the annex counter.

| Seed 2027 after 24 hours | West, one bed | West, both beds | East, one bed | East, both beds |
| --- | ---: | ---: | ---: | ---: |
| Cuttings processed | 42,218 | 44,955 | 42,293 | 45,224 |
| Processed in annex | 0 | 15,518 | 0 | 15,809 |
| Flights | 0 | 16 | 0 | 18 |
| Hungry seconds | 0 | 0 | 0 | 0 |
| Overflow | 0 | 0 | 0 | 0 |

Run the [headless comparison](headless.md#replay-the-gardens-without-waste-duty) with and without `--no-annex`. Both colonies survive on one bed here, but only with two beds do they raise enough winged ants to launch. With both beds open West ends at 106 adults and East at 103. West has received 44,957 cuttings and East 45,227. At the last tick the two remaining West and three remaining East cuttings are either in storage or on their way to a bed. Six more seeds (1, 2, 15, 77, 331 and 12345) also ran a day with both gardens and no hunger or overflow. Other policies can change the outcome.

The worker, deposit ID, slot, destination, travel time and food credit come from the simulation. The walk begins at the shelf. The approach to that shelf before a pickup, the individual jaw movements and the route through the two cutaways are artistic choices. A short fade joins the passages. The same job continues on the far side.

## One nurse per bed

The nurse replay uses `--visits --scout-detours`. [Follow the first nurse](https://a-r-d.github.io/ant-game/?view=nurse&seed=2027&start=7&bed=1) on a two-second walk. She tends one youngster until emergence. Walking back costs another two seconds. A bed in the branch costs five seconds each way. The colony tries to keep three workers besides the nurses indoors for other jobs. This leaves less labor for the surface rush.

West breaks through the rear wall at **33:55** in seed 2027. [Watch the first visit](https://a-r-d.github.io/ant-game/?view=nurse&start=2155&bed=11). Nurse 30 starts walking at 35:55. Her first second of care counts at 36:00. Hatching takes 18 seconds of care, pupation 54 and emergence 78. She starts walking back at 37:17. The walk through the opening and the contact animation use the simulated assignment and its clock. Individual foot placements, the worker's route within the aisle and the gestures at the egg are drawn by the client. The queen's egg courier and an adult leaving a bed are still outside this model.

[Stay with bed 11 at 47:34](https://a-r-d.github.io/ant-game/?view=nurse&seed=2027&start=2854&bed=11). At 47:35 a soldier emerges. A winged egg takes the same place one second later. Nurse 13 walks back, then nurse 11 starts her approach. The new egg receives its first care at 47:45. A replacement egg can even be laid on the same tick as emergence. Only the old occupant receives the final second of care. When the colony goes hungry a nurse already at her bed waits for food.

| Seed 2027 after 24 hours with individual visits | West | East |
| --- | ---: | ---: |
| Adults | 108 | 110 |
| Deposits | 44,818 | 45,053 |
| Cuttings processed | 44,817 | 45,052 |
| Flights | 15 | 16 |
| Seconds hungry | 0 | 0 |
| Overflow | 0 | 0 |

Across both nests the cost of individual visits brings deposits down from 90,911 to 89,871 and flights from 36 to 31 compared with the shared-care forest on this seed. This is one automatic run. Shortages still happen on other seeds. [Look inside East with all thirteen places occupied](https://a-r-d.github.io/ant-game/?visits&view=wing&side=east&seed=2027&start=6015).

## Two expeditions past Heliconia

[Follow scout 17](https://a-r-d.github.io/ant-game/?wilds&view=delivery&ant=17&seed=2027&start=343) into the new forest. This comparison and the entrance and nursery replays below use the earlier shared-care rules, `--wilds --scout-detours`. Guava and Vine still run out. The two renewable stands now hold 54 and 80 fragments and grow up to 28 and 40 per minute respectively. A colony that needs leaves and has heard back from Heliconia checks its scouts’ estimates against what it can cut in one trip to each renewable stand. Low supplies prompt a longer search. Each colony needs its own returning scout before it can send cutters.

| Seed 2027, no orders | Piper | Inga |
| --- | ---: | ---: |
| West scout leaves | 05:19 | 12:39 |
| First sighting by West | 05:49 | 13:14 |
| Report and first recruit in West | 06:19 | 13:49 |
| First West cutting | 07:19 | 14:59 |
| First West deposit | 08:24 | 16:14 |
| Last cut by either colony | 11:16 | 19:29 |
| West / East deposits | 58 / 58 | 72 / 65 |

The first expedition to each stand fixes its location, route length and finite yield from the world seed. To search past Piper a colony must have deposited a Piper cutting and learned that every piece is claimed. [Watch worker 24 bring Inga home](https://a-r-d.github.io/ant-game/?wilds&view=delivery&ant=24&seed=2027&start=965). She reaches the entrance at 16:09 and deposits five seconds later. The distant leaves represent clusters. The last blade thins as the stand runs out.

Compare [the ordinary map](https://a-r-d.github.io/ant-game/?wilds&seed=2027&start=1190&map) and [the same map with five times the regrowth](https://a-r-d.github.io/ant-game/?wilds=lush&seed=2027&start=1190&map). With plentiful foliage neither nest sends a scout beyond Heliconia in 24 hours. With ordinary growth West deposits 45,355 cuttings and East 45,556. Both launch 18 flights without hunger or overflow. This earlier map supports two new stands in fixed directions. The colonies keep working the renewable stands after Inga runs out.

## A crowd at the entrance

[Follow the arrivals at 57:19](https://a-r-d.github.io/ant-game/?view=entrance&seed=2027&start=3439). East has six loaded workers within sight of the entrance and none waiting for an unloading bay. At 57:20 workers 47 and 90 cross the rim. They descend for three seconds and wait for one. Both start unloading at 57:24. The lifetime delivery count stays at 1,468 until it reaches 1,470 at 57:26. The gardeners can take leaves from the pile while others are still on the ramp.

[At 58:05](https://a-r-d.github.io/ant-game/?view=entrance&seed=2027&start=3485) press **I**. Ten workers wait, two unload and only one cutting is in the store. Over 24 hours West and East spend 9,440 and 9,638 worker-seconds waiting respectively. Neither holds more than two raw cuttings at once in this run. Three loaded workers per colony are still underground at the end. This is the earlier six-stand forest with shared care. The four-stand comparison below has different trip times and food supplies.

## A branch off the nursery

In both forest models each brood item needs 78 seconds of care. Six consecutive seconds with all ten beds occupied create demand for another room. The same two diggers who can enlarge the store and garden must spend 270 worker-seconds cutting a passage and chamber. [Watch them dig](https://a-r-d.github.io/ant-game/?view=wing&seed=2027&start=1850). Pause digging to hold the face in place. In the shared-care replay West opens the room at 32:11 and can use all three new beds. Each occupied bed keeps its place until emergence. [See eleven young in West](https://a-r-d.github.io/ant-game/?view=wing&seed=2027&start=5700). The [middle bed in the branch](https://a-r-d.github.io/ant-game/?view=brood&seed=2027&start=5700&bed=12) holds a larva. You can inspect each of the eleven young individually.

## Time spent in care

[Watch bed 4 at 30:24](https://a-r-d.github.io/ant-game/?view=brood&seed=2027&start=1824&bed=4). This egg will become a worker. The card follows the bed, so it can show a vacancy or the next occupant when that worker emerges. The model changes at 18 and 54 seconds of care. Emergence takes 78 seconds of care. These are game timings.

The workers listed on the card are the nursing team for the entire colony. Each can advance the care of three young by one second per tick. The oldest get priority and hunger can interrupt the whole shift. The animation places nurses by the beds. Use [individual visits](#one-nurse-per-bed) for the later nursing model.

## What happens when Guava runs out?

The following two sections use the earlier four-plant indoor reference. [Start that colony](https://a-r-d.github.io/ant-game/?range&seed=2027&start=0) or [watch the last minute at Guava](https://a-r-d.github.io/ant-game/?range&view=1&start=85). Tap a leaf to check its supply. At 01:25 West sees 23 pieces on Guava. Three workers have already claimed a piece and 20 pieces remain available. Watch a worker lift a crescent and look at the gap she leaves.

In this opening the private shrubs yield nothing. West and East share every stand. When a worker sets out, her claim reduces the available stock. That piece stays on the plant until she cuts it halfway through the trip. When all pieces are claimed, those workers finish their trips. The stripped stands stay bare.

| Seed 2027, no orders | West | East |
| --- | --- | --- |
| Nearest stand | Guava | Vine |
| First load at the entrance | 01:11 | 01:14 |
| First deposit | 01:16 | 01:19 |
| Last reservation there | 02:08 | 02:08 |
| Last physical cut there | 02:31 | 02:31 |
| Last nearby deposit | 03:00 | 03:03 |
| First Cecropia deposit | 03:32 | 03:42 |
| Heliconia scout reports | 02:54 | 02:53 |
| First Heliconia deposit | 08:39 | 32:01 |
| Deliveries in 24 hours | 53,318 | 53,467 |
| Flights in 24 hours | 65 | 65 |

Use `--interior --scout-detours` to reproduce the table. The search expands once the colony has brought a load home and reserved half the nearest stand. The next search reaches Heliconia near the last four reservations, after a Cecropia report. A blocked or depleted stand can prompt a search earlier. The 46-second surface trip gives way to 62 seconds at Cecropia, then 104 seconds at Heliconia or 112 on the root. Each colony must receive its own scout report before assigning a worker to the plant.

Cecropia and Heliconia are large renewable stands. Their available stocks cap at 200 and 340 fragments. Each grows up to 41 per minute at normal settings, just under the cutting rate. That sustains a long game after both short trails dry up. The scenery represents many leaves at those two stands. Only the two finite blades preserve individual wounds. The territory still has four plants.

## How much does an unloading route matter?

[Watch worker 2 arrive](https://a-r-d.github.io/ant-game/?view=delivery). At 01:11 she enters the tunnel with the first piece of Guava. At 01:14 she gets an unloading spot. Worker 3 waits behind her at 01:15. At **01:16** West counts its first delivery and worker 3 takes her place. The first six gardeners start on the next second. Two more finish chewing at 01:18, just as worker 3 deposits the second cutting.

The floor has 20 slots and one approach. Workers dig through the back wall and open a second approach with 16 slots. [Watch the first upper deposit](https://a-r-d.github.io/ant-game/?view=delivery&ant=23&start=291) at 04:59. With both approaches open, two carriers can put their leaves down in the same second. [Visit the first simultaneous drop](https://a-r-d.github.io/ant-game/?range&view=store&start=1925) and press **I**.

| Seed 2027 over 24 hours | West | East |
| --- | ---: | ---: |
| Deposits on the floor | 26,692 | 26,768 |
| Deposits on the upper shelf | 26,626 | 26,699 |
| Cuttings processed | 53,317 | 53,466 |
| Worker-seconds waiting for a berth | 4,306 | 4,439 |
| Longest wait in seconds | 9 | 10 |
| Deposits with all digging paused | 40,159 | 43,069 |
| Worker-seconds waiting with digging paused | 109,201 | 1,698,531 |

Each colony ended with one cutting stored. Both ran through the day without hunger or overflow. With `--no-dig`, neither colony launched a flight. That comparison also stops nursery and garden expansion. It measures the effect of all excavation together. The main benefit of this shelf in the automatic run was the second unloading route. The raw queue never exceeded two cuttings.

To isolate the cost of the journey, [run the finite surface comparison](https://a-r-d.github.io/ant-game/?range=surface&start=85) with `--range --scout-detours`. Workers there receive immediate credit at the entrance and can work again that second. West and East deliver 54,968 and 53,973 pieces in a day. This changes when workers can leave, which nest wins disputed cuts and even the timing of scouting. At 01:25 in that run, 10 of the 23 attached pieces at Guava are reserved.

## Renewable reference map

These earlier seed comparisons use `--frontier --scout-detours`. Use `?frontier` to play the same rules, including the private shrubs and recovering foliage. The named gallery links below keep their original scenarios.

[Start at 00:00](https://a-r-d.github.io/ant-game/?frontier&seed=2027&start=0) · [Follow the scout](https://a-r-d.github.io/ant-game/?frontier&seed=2027&start=78) · [Visit Heliconia](https://a-r-d.github.io/ant-game/?view=heliconia) · [Controls](browser.md)

West and East each begin with 24 workers, six soldiers, a private shrub and a blank map of the far bank. Leave both nests alone and watch the dots on the crossing. Amber means a scout, white an outbound forager and green a returning carrier. Press **C** to switch maps. Each nest learns about the same plants at its own pace.

[![Scout 23 returning from beyond Vine as West carries leaves across the creek at 01:53](../assets/scene/discovery.jpg)](https://a-r-d.github.io/ant-game/?frontier&seed=2027&start=113)

## Follow the expedition

On seed 2027, West scout 2 leaves at 00:02, sights Guava at 00:14 and reports at 00:25. Worker 21 sets out at 00:32 and cuts at 00:55. By the time she gets home at **01:18**, the colony has reports on all three nearby plants. Her delivery lets the colony send a scout farther afield. A delivery from the private shrub cannot trigger this search.

Select **Scout 23** below the map to go with her. She takes the same turn as a Vine worker, follows the lower trail past the fork and crosses the undergrowth to a low blade below red bracts. On the way home, press **B** to see the amber trail. The nest cannot recruit to the plant or accept orders for it until she brings back the report.

[![Workers cutting a leaf at the Heliconia grove](../assets/scene/heliconia.jpg)](https://a-r-d.github.io/ant-game/?view=heliconia)

## Two runs with no orders

Times are minutes and seconds on the simulation clock. The first three times belong to the scout, the last three to the first worker sent for a load.

| Seed and nest | Scout | Leaves | Sights | Reports | Hauler | Leaves | Cuts | Delivers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [2027 West](https://a-r-d.github.io/ant-game/?frontier&seed=2027&start=78) | 23 | 01:18 | 01:44 | 02:10 | 73 | 10:26 | 11:18 | 12:10 |
| 2027 East | 4 | 01:20 | 01:46 | 02:12 | 14 | 02:12 | 03:04 | 03:56 |
| [2 West](https://a-r-d.github.io/ant-game/?frontier&seed=2&start=0) | 5 | 01:36 | 02:02 | 02:28 | 19 | 02:32 | 03:24 | 04:16 |
| 2 East | 24 | 01:22 | 01:48 | 02:14 | 11 | 02:15 | 03:07 | 03:59 |

**Try an earlier harvest.** [Open West at 02:10](https://a-r-d.github.io/ant-game/?frontier&seed=2027&start=130). Press **T**, select Heliconia and favor it for one minute. Press **4** to watch the cutting site. The 104-second round trip outlasts the order. Workers already on the way still carry their fragments home. Compare with the [unassisted first cut](https://a-r-d.github.io/ant-game/?view=heliconia&start=676).

The grove has its own stock, regrowth, competing claims, harvest marks and trail wear. Both nests share the supply. The two camera views show one nest's traffic at a time. Terrain, trail geometry and the location of the grove are authored. Availability and use of that trail depend on the colony. A scout that finds an uncharted plant empty or blocked has to try again. [How the colony weighs a longer trip](dynamics.md#the-longer-route).

## Two paths to one plant

[Watch both paths at 56:25](https://a-r-d.github.io/ant-game/?view=root). The soil route takes a hauler 104 seconds. Climbing the root above the pool adds four seconds each way. A worker high on the arch is still heading for the same cutting site as her nestmates below.

[![Leafcutters on the long route beside the rain pool](../assets/scene/root.jpg)](https://a-r-d.github.io/ant-game/?view=root&start=3416)

On seed 2027 East sends a scout after bringing home 700 Heliconia loads. When West tries to send workers down the shorter path, some would reach the blade just as East is due to cut there. Three such conflicts without a successful claim prompt West to send [scout 108](https://a-r-d.github.io/ant-game/?view=root&start=3301). A nest can use the root once its scout reports back. It diverts new haulers if a cutting slot is taken, 18 haulers are already on the soil trail or you have closed it.

| Nest | Scout | Leaves | Sights | Reports | Hauler | Leaves | Cuts | Delivers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| East | 109 | 52:15 | 52:43 | 53:11 | 60 | 53:38 | 54:34 | 55:30 |
| West | 108 | 54:37 | 55:05 | 55:33 | 97 | 55:33 | 56:29 | 57:25 |

**Try a closure.** [Start at 10:00](https://a-r-d.github.io/ant-game/?view=root&start=600). At 10:20, select **Close soil trail** in West. Worker 73 leaves at 10:26 as a scout. She reports at 11:22 and worker 60 leaves over the root. The first leaf arrives at **13:14**. Leave the soil trail open instead and worker 73 brings home the first leaf at **12:10**. Press **C** to see how East reacts to the change in competition.

The two paths draw from one stock. A hauler reserves a fragment when she leaves, cuts it halfway through the trip and delivers it on arrival. Neither a closure nor a new discovery changes her route in flight. Reopening soil before any scout has returned that way still requires a report. Over [24 hours](dynamics.md#the-longer-route), the colonies delivered 35,918 Heliconia cuttings, including 27,971 over the root.

## What grows underground

[![The garden and surrounding earth at 01:30](../assets/scene/young-nest.jpg)](https://a-r-d.github.io/ant-game/?view=nest&start=90)

[![The mature chamber from the same angle](../assets/scene/nest.jpg)](https://a-r-d.github.io/ant-game/?view=nest)

The first 200 processed leaves, including those from the home shrub, open space around the central garden. A load in transit, waiting in the queue or lost to overflow earns no growth. Current reserves can still rise and fall after the chamber reaches full size.

## Making room for brood

[![Workers prying loose clay behind the brood](../assets/scene/excavation.jpg)](https://a-r-d.github.io/ant-game/?view=dig)

[At 00:40](https://a-r-d.github.io/ant-game/?view=dig&start=40) all six places are full. Every West worker is already busy. The first pair starts digging at **00:49**. At [01:43](https://a-r-d.github.io/ant-game/?view=dig), look for a clay pellet between the left worker's jaws. Pause digging and advance the game. The wall stays put while nurses continue tending brood. Switch to East and the other colony can keep adding space.

Nursery work requires at most one vacant place for six consecutive seconds. After feeding, nursing, gardening and dispatching workers, a fed colony can assign up to two spare workers. It also needs food above its reserve. The first food unit above that reserve supports one digger. A larger margin supports two. Completed work stays in the chamber when digging stops.

Each 90 worker-seconds makes one more place available. The limit is ten. Here is the unassisted West nursery on seed 2027.

| Capacity | Opens | First filled |
| ---: | ---: | ---: |
| 6 | 00:00 | 00:36 |
| 7 | 01:51 | 01:54 |
| 8 | 03:16 | 03:24 |
| 9 | 05:16 | 05:18 |
| 10 | 06:30 | [07:24](https://a-r-d.github.io/ant-game/?view=dig&start=444) |

East opens its tenth place at 15:42. [Seed 30 West](https://a-r-d.github.io/ant-game/?frontier&seed=30&view=dig&start=1062) gets there at 17:50. A long pause can mean the workers have run out of time for digging or the colony needs to rebuild its food reserve.

## One crew, two jobs

[Watch the West diggers at 07:20](https://a-r-d.github.io/ant-game/?view=store). They have spent 115 worker-seconds hollowing out a bay behind the cuttings pile. When they reach 180 at **07:53**, the colony gains 16 places to store leaves before processing. Press **C** to see the East bay, which opened at **05:42**.

[![Workers digging into the back of the leaf store in Firefox](../assets/scene/store.jpg)](https://a-r-d.github.io/ant-game/?view=store)

A queue can look empty when the need for space is growing. The colony counts every cutting waiting in the nest plus each load reserved by a worker on the trail, including trips to the private shrub. Six consecutive seconds with at least 20 committed cuttings trigger construction. Once started, the project stays open even when gardeners catch up.

The colony still gets at most **two diggers in total**. The preferred job goes first whenever both are eligible. At [05:16](https://a-r-d.github.io/ant-game/?view=dig&start=316) one worker finishes the ninth nursery place and the other digs in the store. Both rooms keep their progress through a pause. The workers on screen act out the crew's work. The simulation records individual labor and total progress, without tracking each lump of clay.

[At 47:44](https://a-r-d.github.io/ant-game/?view=store&start=2864) the first cutting above 20 appears in the West bay. Five seconds later it holds three. At 48:00 the gardeners have cleared it. [Seed 273 at 26:34](https://a-r-d.github.io/ant-game/?view=store&seed=273&start=1594) has 31 cuttings waiting, with eleven in the bay. The pile below always retains some trimmings after the first delivery. Each queued leaf still costs eight worker-seconds to process.

### First use of the upper shelf

[Open the free-play journal at 02:54](https://a-r-d.github.io/ant-game/?journal=diggers&seed=2027&start=174). West has already spent 6 worker-seconds on a seventh bed, 18 on storage and 5 on the second garden. Run once with the nursery first. Reload and choose **Dig first** beside **Leaf store**. Leave East alone in both runs.

| West, seed 2027 | Nursery first | Store first at 02:54 |
| --- | --- | --- |
| Both diggers at 02:55 | Nursery | Leaf store |
| Store expands from 20 to 36 slots | 04:40 | 04:25 |
| Worker 22 deposits cutting 58 at 04:29 | Floor | Upper shelf |
| Work on the seventh bed at 04:29 | 36 of 90 | 6 of 90 |
| First deposit on the shelf | Cutting 62 at 04:50 | Cutting 58 at 04:29 |

The shelf opens four seconds before its first use in the second run. Worker 22 reserves her spot at 04:27. At 04:29 the journal offers **Follow**. Gardener 1 takes the same cutting at 04:30 and the slot clears at 04:31. At the moment of deposit both runs have 58 deliveries and 56 processed cuttings. The extra space changes where the leaf goes. It costs West 30 worker-seconds of nursery progress by then.

The [native comparison](../crates/ant-sim/tests/priorities.rs) checks East every second through 04:50. The [browser worker comparison](../web/check-save.mjs) also saves the order before the next assignment and reloads while worker 22 is unloading. The earlier frontier scenario below has different demand and delivery rules.

### Same seed, different priorities

[Open the nursery at 01:43](https://a-r-d.github.io/ant-game/?view=dig) and select **Leaf store** under **Dig first**. Switch between **U** and **L** to see what changes. With storage first, West opens its bay 151 seconds earlier but has to wait another 188 seconds for its eighth brood place. The diggers cannot work on both at full speed.

These [headless runs](headless.md#run-the-expanded-map) use seed 2027 and the same policy for both colonies from the start. Pausing excavation holds the nursery at six places and the store at 20. Paired figures are West / East.

| Outcome | Nursery first | Leaf store first | Digging paused |
| --- | ---: | ---: | ---: |
| West brood places at 05:00 | 8 | 7 | 6 |
| West worker-seconds on storage at 05:00 | 12 | 158 | 0 |
| West opens eighth place | 03:16 | 06:24 | Never |
| West opens bay | 07:53 | 05:22 | Never |
| Adults at ten minutes | 89 / 70 | 84 / 70 | 74 / 68 |
| First flight | 21:24 / 25:18 | 21:24 / 24:36 | 27:30 / 32:42 |
| Deliveries in 24 hours | 64,693 / 64,406 | 65,044 / 64,706 | 59,518 / 57,312 |
| Discarded cuttings | 0 / 0 | 0 / 0 | 9 / 1 |
| Flights in 24 hours | 123 / 122 | 126 / 124 | 84 / 67 |
| Seconds hungry | 0 / 0 | 0 / 0 | 0 / 0 |

The larger queue lets the colony send more workers out when nearly stocked. That changes which leaves each nest claims, even before the new bay fills. The result depends on the seed and on what the other colony does. Changing only West to storage first at 01:43 and leaving East on nursery first gave West 124 flights instead of the 126 in the middle column.

### Hold the nursery constant

To isolate the store over a full day, run both nests with the second garden disabled using `--no-annex`. The first hour before the second garden opens can also be watched in the earlier forest. [Pause at 07:52](https://a-r-d.github.io/ant-game/?view=store&start=472) and stop digging in West only. It has all ten nursery places and 179 of 180 worker-seconds in the store. Let the other run finish the last second of work. The [regression test](../crates/ant-sim/tests/excavation.rs) forks this state in free play and checks the dispatch and queue differences during the first hour.

Over 24 hours, West with the bay processed 65,000 of 65,003 deliveries and launched 124 flights. Three cuttings were still waiting at midnight. West with the smaller store processed 61,600 of 61,607 deliveries and launched 99 flights. It discarded seven cuttings. The main difference was how many loads the nest could send workers to collect.

## A second fungus garden

[Watch the first diggers arrive at 57:59](https://a-r-d.github.io/ant-game/?view=annex&start=3478). West has processed 2,500 cuttings and still has a backlog. After six consecutive seconds with at least two cuttings waiting, the colony commits to a new garden. Clearing the queue later will not cancel the work.

[![Two workers removing clay from the recessed face above the new garden floor](../assets/scene/annex-dig.jpg)](https://a-r-d.github.io/ant-game/?view=annex)

The two diggers share their time with the nursery and the leaf store. The new room takes 240 worker-seconds. [At 59:59](https://a-r-d.github.io/ant-game/?view=annex&start=3599), a starter comb appears. One second later West finishes two leaves together. Press **C** to see East, where digging starts at 1:00:59 and the first second-bed cutting is processed at 1:03:01.

[![A cutting held between two workers in front of the second comb](../assets/scene/annex.jpg)](https://a-r-d.github.io/ant-game/?view=annex&start=3905)

The comb grows with the first 48 cuttings completed there. The courier and gardener illustrate a handoff. The queue and processing totals come directly from the colony. Both beds draw from one queue and one food store. Every cutting takes eight worker-seconds. A partly prepared cutting keeps its progress. The second bed can double the rate only if workers, queued leaves and food storage are all available.

### Stop one second short

The [paired test](../crates/ant-sim/tests/garden.rs) copies West and East at **59:58**, when West has spent 239 worker-seconds on the garden. It pauses digging only in West in one copy. At 1:00:10 both copies have received 2,645 leaves. The finished room has helped West clear the queue, while the unfinished one still has nine waiting. By 1:05:07 both have received 2,887. The queues are now zero and 18.

### Which room should come first?

[Start at 00:00](https://a-r-d.github.io/ant-game/?view=annex&start=0), choose **Dig early** in West and switch to East to compare. Early priority removes the 2,500-cutting threshold and gives the garden first claim on available diggers. It still needs a backlog and food above the reserve. **Automatic** restores the nursery and store order.

These [24-hour runs](headless.md#run-the-expanded-map) use seed 2027 and the same order in both colonies. Paired numbers are West / East.

| Outcome | One garden | Automatic | Garden first |
| --- | ---: | ---: | ---: |
| West opens second garden | Never | 59:59 | 04:15 |
| West opens tenth nursery place | 06:30 | 06:30 | 08:26 |
| West opens store bay | 07:53 | 07:53 | 09:21 |
| Mean cuttings waiting | 4.92 / 4.97 | 0.19 / 0.15 | 0.02 / 0.02 |
| Seconds with more than 20 waiting | 1,173 / 1,282 | 21 / 10 | 0 / 0 |
| Processed in the second bed | 0 / 0 | 11,118 / 11,290 | 11,533 / 11,590 |
| Processed across both beds | 65,000 / 64,834 | 64,693 / 64,406 | 64,512 / 64,273 |
| Flights | 124 / 123 | 123 / 122 | 122 / 120 |
| Seconds hungry | 0 / 0 | 0 / 0 | 15 / 0 |

In this run the shortest queues came at a cost. West lost a worker to hunger with the garden first. All three plans avoided overflow, so faster processing mostly changed when food became available. It also changed subsequent foraging and which nest claimed each cutting. Try another seed before choosing a favorite.

## The Piper fork

[Start at 15:54](https://a-r-d.github.io/ant-game/?case=rival&gpu=gl). On seed 50 East claims Piper piece 114 at **15:56**. West scout #29 reaches the stand at **15:57**. She still has 31 seconds to walk home. Pause at [16:27](https://a-r-d.github.io/ant-game/?case=rival&start=987&journal&gpu=gl) and step a second in the journal to see the handoff.

| West clock | [East takes the last piece](https://a-r-d.github.io/ant-game/?case=rival&start=988&journal&gpu=gl) | [East leaves one piece](https://a-r-d.github.io/ant-game/?case=last&start=988&journal&gpu=gl) |
| --- | --- | --- |
| 16:28 | #29 reports bare Piper. #52 leaves for the far branch. | #29 reports one piece of Piper. West keeps hauling from Cecropia. |
| 17:40 | #52 reports Inga. #43 sets out for the first load. | One piece remains. No Inga search. |
| 20:09 | The first Inga load reaches storage. | West has yet to switch trails to Piper. |

[![Scout 52 on the far branch](../assets/scene/piper-fork.jpg)](https://a-r-d.github.io/ant-game/?case=rival&start=1019&gpu=gl)

[![Worker 43 bringing back the first Inga cutting](../assets/scene/inga-return.jpg)](https://a-r-d.github.io/ant-game/?case=rival&start=1158&gpu=gl)

[Portrait journal](../assets/scene/piper-journal.jpg) · [First deposit](https://a-r-d.github.io/ant-game/?case=rival&start=1209&journal&gpu=gl)

Both cases use the same finite plants, existing paths and ordinary supply thresholds. Only the control asks East to pass up the final piece. A bare report marks the walked trail without enabling food orders or sending cutters. A blocked trip and a short survey leave the stand open for another look. The [regression tests](../crates/ant-sim/tests/search.rs) also run the original rules on this seed, where the lack of a West Piper delivery prevents that Inga search. These opt-in comparisons run outside the save slot.

## What comes next

These three experiments are playable in the separate deep-nest expedition. The creek simulation keeps its own save and rules. Try [scout route comparisons](deep-nest.md#choose-a-scout-route), [flood queues](deep-nest.md#two-banks) and [nursery relief](deep-nest.md#nursery-relief). The corresponding creek goals remain open.

1. Let scouts compare multiple unexplored forks using the age of their own colony’s reports.
2. Let rising water flood low trails. Scouts could revisit a ford when the rain stops.
3. Let colonies compare the age of the queue, food reserves and remaining brood space when deciding which room deserves the next worker.

## Verification

Run `cargo test --locked -p ant-sim` and the [browser build checks](browser.md#check-the-build). The [excavation tests](../crates/ant-sim/tests/excavation.rs) cover crowding, food and labor shortages, shared crews, interrupted work and use of the new capacity. The [waste bay tests](../crates/ant-sim/tests/waste_bay.rs) check the crew budget, sealed capacity, stable scrap positions and ordinary and busy colonies. The [opening tests](../crates/ant-sim/tests/exploration.rs) interrupt a search, close a trail and check both colonies' access to orders. The [packaged checks](../web/check.mjs) compare native and Wasm trips, cutting and delivery on both seeds. The [root checks](../web/check-root.mjs) replay closures, reopenings and trips at 1× and 8×. [Footing checks](../web/check-footing.mjs) compare planted claws with the baked root. The [exploration checks](../web/check-frontier.mjs) cover route histories, chamber growth and time stepping. Each full-day comparison samples both nests at minute boundaries.
