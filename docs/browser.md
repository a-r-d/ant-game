# At the creek

[Colony model](headless.md) · [Scout experiments](dynamics.md) · [Renderer goals](graphics-milestone.md)

![Live crossing in Firefox](../assets/scene/browser.jpg)

The default view opens on two colonies already at work. The shot follows one colony's shared foraging trails at a time. Both nests keep eating, aging, competing for fragments and raising brood while the camera is away. Private shrub trips, indoor workers and soldiers stay outside this shot. Counts reflect real workers. The empty patches in a procession are part of the experiment.

[Compare the two directions at 49:05](https://a-r-d.github.io/ant-game/?view=stride&slow&seed=2027&start=2945). The numbers above the clock identify the nearest outbound hauler and loaded worker in frame. **Follow** prefers the loaded worker. Or tap a particular worker to follow her. In free play press **Z** for the side view or **P** for the overhead view. Both reveal **¼×** beside the clock. The speed stays available as you move around the colony.

[Look through a fan maidenhair](https://a-r-d.github.io/ant-game/?view=fern) on the mossy rock below the twig. At this distance you can see the veins fork toward each scalloped edge. The coiled frond sits just below the procession. Press **H** to hide the controls or **Home** to return to the crossing.

[![Leafcutters passing above the young fern in Firefox](../assets/scene/maidenhair.jpg)](https://a-r-d.github.io/ant-game/?view=fern)

## Open the scene

[Play on GitHub Pages](https://a-r-d.github.io/ant-game/) or [start with scout 64](https://a-r-d.github.io/ant-game/?case=fork). For an offline copy, install the Wasm target for the pinned Rust toolchain and use Python 3.10 or later to build it.

```sh
rustup target add wasm32-unknown-unknown
python3 -B web/build.py
```

The single HTML file embeds both Wasm modules, a dedicated worker, meshes, animations, shaders and textures. It can be opened from disk or served from a static host. No development server, Blender install, npm install, external font or CDN is required. Use a browser with WebGPU or WebGL 2 enabled. The scene first requests WebGPU and switches to WebGL 2 if initialization fails. For a repeatable WebGL run, append `?gpu=gl` to the local file URL. A restrictive file viewer may prevent scripts or blob workers from starting. Open the file directly in the browser in that case.

**Start with a blank map.** Use **Trails → New colony** or [start at 00:00](https://a-r-d.github.io/ant-game/?seed=2027&start=0). Follow the amber dots with **B**. Select the caption to track a scout or carrier, a plant to visit the cutting site or the processed count to open the nest. A report unlocks orders for that colony. The first three camera shortcuts let an observer look ahead without telling the colony what is there.

**Trace a cutting.** Press **L** or **I** and select **Follow a cutting**. The camera selects the oldest stored cutting. If the store is empty it follows a loaded gardener or waits for the next deposit. The card shows the worker, original shelf, destination and seconds to processing. **Back to store** or Escape leaves the shot. Once the press finishes you can select **Follow next cutting**.

[Follow the first deposit](https://a-r-d.github.io/ant-game/?view=cutting) at 01:16. Its slot is free again at 01:18. The processed count stays at zero through 01:21. [Take the longer route](https://a-r-d.github.io/ant-game/?view=cutting&cutting=104&start=476) to the second garden. Watch the upper shelf, the tunnel and the first press into the starter comb. **X** shows the second room and its own processed total. Choose **Follow an annex cutting** there when a gardener is on her way.

**Inspect the waste bay.** Press **W** in free play. The first eight marks show the original heap. Four hatched places stay sealed while the crew works. Pause or resume digging for the entire selected colony here. **C** switches nests. [Catch the last seven seconds of work](https://a-r-d.github.io/ant-game/?view=bay) and choose **Follow a scrap**. An outline marks the reservation. The place fills only on deposit. Select any filled mark to see the scrap number and its compost countdown. The selection stays with that scrap when another worker takes the place.

**Follow a nurse.** Press **U** in free play, tap an occupied bed or choose **Inspect**, then **Follow nurse**. Select **Watch bed** for a fixed view. The arrows change the selected bed. The camera follows whichever worker is assigned to that bed, including her walk back. Between shifts it waits at the bed.

[Watch nurse 30 enter the new wing](https://a-r-d.github.io/ant-game/?view=nurse). The soldier egg gets its first care at 36:00. [Stay for a change of nurse](https://a-r-d.github.io/ant-game/?view=nurse&bed=11&start=2854). A fresh egg can wait for the last nurse to return before another starts out. Travel and waiting for food earn no care. Try the same visit at **8×** or pause with **Space** to see the jaws meet the larva.

**Inspect supplies.** Tap a known plant, the raw leaf store or a fungus bed to see the live stock. Press **I** to check the current colony’s store from anywhere. **C** changes colonies. A drag or pinch moves the camera. At Guava and Vine, pieces already reserved are still attached until the worker reaches the plant. In free play each yields 40 pieces and stays bare once stripped. [Watch the search expand](living-world.md).

**Through the litter.** In [free play at 27:24](https://a-r-d.github.io/ant-game/?seed=2027&start=1644), press **7** to see the stand. Zoom out to see the trunks beyond the young fronds. Press **H** to hide the controls. [Follow worker 51](https://a-r-d.github.io/ant-game/?view=delivery&bay&ant=51&seed=2027&start=1638) for a closer look at the cut. This second link opens a gallery view and leaves your save alone.

**Beyond Inga.** [Open the map six seconds before the discovery](https://a-r-d.github.io/ant-game/?canopy&seed=2027&map&start=1508). Choose scout 51 below the map. Press **T** to see the gap between West’s report at 25:57 and East’s at 26:07. **C** switches nests. **7** visits Cacao once your scout returns. Tap the blade or crown for the route direction, journey time, remaining stock and outstanding reservations. Compare [the western trail](https://a-r-d.github.io/ant-game/?view=cacao&seed=2027&start=1659&map) and [the eastern trail](https://a-r-d.github.io/ant-game/?view=cacao&seed=2&side=east&start=1566&map). Both [lead to finite stock](living-world.md#the-fork-beyond-inga).

**Follow an expedition in the earlier forest.** [Start just before the first discovery](https://a-r-d.github.io/ant-game/?wilds&map&seed=2027&start=343). Select the amber scout caption to follow West worker 17. She can see Piper before anyone at the nest knows its name. At 06:19 open **Trails** to see the report. Keys **5** and **6** visit Piper and Inga after a scout has returned to the selected colony. The map grows on each outbound expedition. Compare a [full map](https://a-r-d.github.io/ant-game/?wilds&map&seed=2027&start=1190) with [abundant foliage](https://a-r-d.github.io/ant-game/?wilds=lush&map&seed=2027&start=1190).

**Go beyond Vine on the renewable reference map.** Once all three reports and a first shared load reach home, look for a scout on an uncharted branch of the Vine trail. On [seed 2027 at 01:18](https://a-r-d.github.io/ant-game/?frontier&seed=2027&start=78), select **Scout 23** under the map. Her number stays on screen as the camera follows her. Press **B** to watch her return. Select the new plant or press **4** after the report. To watch the next wave of foragers, [jump to the grove at 11:50](https://a-r-d.github.io/ant-game/?view=heliconia). [Compare two seeds](living-world.md).

**Watch the entrance.** [Start at 57:19 on the East side](https://a-r-d.github.io/ant-game/?view=entrance) or press **C**, then **0** from [the same moment on the shared-care map](https://a-r-d.github.io/ant-game/?wilds&seed=2027&start=3439). Watch the pairs split around the lip. Tap a moving leaf or [follow worker 90](https://a-r-d.github.io/ant-game/?view=entrance&seed=2027&ant=90&start=3436). Press **I** to keep the count open through her descent. **Waiting for a free bay** means the approach to the available space is busy. **Store full** means every slot holds a deposited cutting. Compare [ten workers waiting at 58:05](https://a-r-d.github.io/ant-game/?view=entrance&start=3485) with [West at 27:35](https://a-r-d.github.io/ant-game/?view=entrance&side=west&start=1655). The entrance link preserves the earlier shared-care timing. The older `?view=0` keeps its reference scenario.

**Catch a hitchhiker.** [Start at 17:48](https://a-r-d.github.io/ant-game/?view=rider). Look on the side of worker 32’s leaf. The smaller worker crosses the rim, steps onto the bark and heads for cover. Follow the carrier to the entrance or press **A** to release her. During play **J** waits for a suitable load. Only a subset of returning trips include a rider, for part of the crossing. The rider is a visual detail and changes neither the census nor the delivery. A [field study of hitchhiking in *Atta cephalotes*](https://digitalcommons.usf.edu/tropical_ecology/348/) informed this scene. The game leaves the reason for the ride open.

**Watch a cut.** [Start beside worker 54](https://a-r-d.github.io/ant-game/?view=harvest) at 17:46. Her mandibles close on Vine at 17:48. The piece starts flat in its original position, then tips upright. For a view of the opposite margin, [follow worker 52](https://a-r-d.github.io/ant-game/?view=harvest&start=1062). Press **Space** during the lift, zoom in and orbit with the right mouse button to inspect the folded edge and the facets on her eyes. Press **K** again to find another approaching cutter. The camera waits if there are no outbound foragers. Use **1**, **2** or **3** for a wider view of a plant.

[![A fresh cut at Vine](../assets/scene/harvest.jpg)](https://a-r-d.github.io/ant-game/?view=harvest)

**Try the scout's return.** Choose **?** and **Restart at the scout’s return**. West has just spent a minute favoring a crowded Cecropia. The order has expired. Follow scout 64 back from Guava. When she reaches the nest at 32:11, watch the target next to the colony name. The first new Guava carrier gets home 14 seconds before the final Cecropia load. Try a standing preference for Cecropia before the scout arrives and watch again. [Why this happens](dynamics.md#the-fork-at-3211).

| Action | Control |
| --- | --- |
| Open or close the colony journal in free play | E or the book beside Trails |
| Check food reserves and follow the next delivery | **Journal → Food** |
| Prioritize an excavation or visit its work site | **Journal → Diggers** |
| Save or resume both colonies in free play | S or the bookmark beside the clock |
| Watch both return paths over the creek | P in free play, then A to follow the highlighted carrier |
| Follow a particular worker | Click her body or leaf |
| Find a hitchhiker | J or **Find a hitchhiker** in the field guide |
| Toggle the map or return to it from tracking | B or **Trails → Colony map** |
| Watch a live pickup | K or **Watch the next cut** in the field guide |
| Find a carrier and move in close | A or the follow button |
| Watch or manage the two Heliconia paths | Y or **Root fork** in Trails after discovery |
| Visit the leaf store and manage excavation | L or **Cuttings** in the cutaway |
| Visit the second garden in free play | X or **Annex** in the cutaway |
| Visit the nursery and manage excavation | U or **Nursery** in the cutaway |
| Go straight to the queen chamber | Q or **Queen** next to **Nursery** |
| Watch a worker take spent comb to the heap | **W** or **Waste**, then **Follow a scrap** |
| Enter the nest or return to the surface | N or the **Nest** / **Surface** button |
| Release a worker or leave the cutaway | Escape |
| Move, rotate, zoom | Drag, right-drag or Shift-drag, wheel or pinch |
| Overhead or opening camera | O or Home |
| Switch between nests | C or the colony name |
| Scout reports, orders and plant cameras | T or Trails |
| Visit the entrance, Guava, Cecropia, Vine or a reported Heliconia grove | 0, 1, 2, 3, 4 |
| Visit reported Piper, Inga or Cacao | 5, 6 or 7 |
| Start or stop the camera tour | V |
| Choose a flight race | R |
| Toggle creek, foliage and close-up sounds | M |
| Pause, resume or accelerate | Space or the bottom playback controls |
| Hide controls, full screen, diagnostics | H, F, D |

On the surface, the bottom counter shows all loaded workers on that colony's shared routes, including those beyond the camera. Diagnostics show how many workers were submitted to the renderer. The clock stops when the document is hidden. Reloading opens the world described by the URL. Your local slot stays available until you replace it or clear site data.

## Colony journal

[Start with a blank journal](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=0). Leave the colony alone and watch the four entries change. An empty circle means waiting, amber means work is underway and a check marks a result. Select a green link to move the camera. **E** reopens the book, **Esc** closes it and **C** or the colony name switches banks. The clock keeps its current speed. You can pause for a closer look.

Try these moments on seed 2027 with no orders.

| West clock | What to look for |
| --- | --- |
| [00:10](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=10) | Follow scout 1. The journal names Guava when she reports back at 00:25. East learns about Vine at 00:27. |
| [00:50](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=50) | Follow worker 3 home. She enters the tunnel at 01:11. The store counts her cutting at 01:16. |
| [01:16](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=76) | Select the first garden feeding to trace cutting 1. Gardener 19 picks it up at 01:17 and feeds the comb at 01:22. |
| [07:13](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=433) | Two workers are digging. The tally is 236 of 240 worker-seconds. The room opens at 07:15. Switch to East and watch its first annex feeding at 07:14. |
| [07:59](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=479) | The first cutting is on its way to the West annex. Visit the room. It gets its first feeding at 08:06. |
| [25:57](https://a-r-d.github.io/ant-game/?journal&seed=2027&start=1557) | The newest stand reported to West is Cacao. East still shows Inga until its scout returns ten seconds later. |

The two times in the journal are the first report of the newest stand and the colony’s first deposit. Totals reflect the current clock. Garden feeding and excavation use actual counts and live jobs. The journal keeps no extra event log. Opening it after fast-forward or loading a game shows the state at that instant. Gallery replays, races and comparison scenarios keep their original controls.

### Food

An amber dot on the book or the **Food** tab means the selected colony’s reserve is empty or may run out before the next feeding. Press **E** and choose **Food**. Compare the two bars on the same scale. The first shows how long the reserve can feed today’s adults and winged ants. The second shows the earliest a cutting already assigned or stored could become food. A queue can delay it. New trips can beat it. An empty balance alone cannot tell you whether every ant ate this second.

[Pause at 53:45 on seed 15](https://a-r-d.github.io/ant-game/?journal=food&side=east&seed=15&start=3225). East has five workers heading out and nothing coming back yet. Its 1,182 deposits have all been processed. On a small screen, scroll inside the journal to see the trail cards.

1. Choose **Favor Cecropia for 60 s**. The order changes the preference while the clock stays still. Select **+1 s**. Worker 93 takes the shorter trip and the estimate falls to 73 seconds. Worker 91 keeps her original assignment.
2. Select **Worker #93** to follow her. Tap the book to return. Resume the clock. The preference expires at 54:45. She reaches the entrance at 54:48, unloads at 54:53 and supplies the first garden feeding since the gap at 54:59.
3. Reload the link and let the clock run without orders. [At 55:05](https://a-r-d.github.io/ant-game/?journal=food&side=east&seed=15&start=3305) the reserve runs out. Select the worker to follow her, then visit the store during descent. [At 55:30](https://a-r-d.github.io/ant-game/?journal=food&side=east&seed=15&start=3330) select **Cutting #1183** to see gardener 88 take it to the comb.

| Counter | What counts |
| --- | --- |
| Outbound | Haulers on their way to cut. Scouts travel separately. |
| Loaded | Workers returning above ground with a cutting. |
| Tunnel | Loaded workers descending, waiting for a slot or unloading. |
| Stored | Raw cuttings resting in the store, including one being picked up. |
| To comb | Cuttings lifted from the store and still awaiting processing. |

Only unloading increments **delivered**. Only a completed garden press increments **processed** and adds food. At every step, delivered equals processed plus stored plus the cuttings on the way to the comb.

Tap a plant to visit it. **Free** counts unclaimed pieces now. Workers on a former trail can still be bringing cuttings home. **All trails** opens the full list with scout reports. A shorter route with available pieces and a sufficiently large report can be favored for a minute. **Return to automatic** clears an order early, including a standing order from Trails. These orders use the ordinary free-play save. [Compare the outcomes](living-world.md#the-gap-between-two-trails).

### Diggers

[Open West at 02:54](https://a-r-d.github.io/ant-game/?journal=diggers&seed=2027&start=174). This link pauses free play in the nursery. In a running game, open **Journal → Diggers** to manage the colony you are watching. Switch back to **Milestones** at any time.

1. Choose **Dig first** for the leaf store. The priority changes immediately. The worker who just dug in the nursery still appears there.
2. Tap **+1 s**. Both colonies advance one second and stay paused at the selected speed. The store goes from 18 to 20 of 180 worker-seconds. Reload the link and step without an order to see the nursery go from 6 to 8 of 90 instead.
3. Select a room name to visit the site. Press **E** or tap the book to return to the same journal page. The bottom play button restarts the clock. **Pause digging** stops excavation in this colony alone and preserves completed work.
4. With the store first, pause near 04:25 and step to 04:27. Worker 22 is unloading on the upper shelf. Two seconds later, choose **Follow** to track cutting 58 to the gardener. The button appears only while the shelf contains a cutting.

Each colony has at most two diggers. Food reserves, available workers and demand still govern assignments. **Waiting** means a site has a confirmed request and no crew. **Idle** means no diggers are assigned and the journal cannot confirm a request. Nursery demand can ease when brood mature. The meter counts work on the next bed, then the three-bed wing. The waste bay can use only spare labor.

## Save and resume

In [free play](https://a-r-d.github.io/ant-game/), tap the clock bookmark or press **S**. You can also open **Save & resume** from the field guide. Opening the menu pauses play. Choose **Save game** and wait for the confirmation. Replacing a slot requires a second click. Close the menu to return to your previous speed and pause state.

On a later visit, open the same menu and check the saved seed, clock and date. Choose **Resume** and confirm that you want to leave the current game. You’ll be back at the West crossing, paused at 1×. The order timers and colony clock do not advance while you are away.

<img src="../assets/scene/saved-annex.jpg" alt="The save menu on a phone with two West diggers at 236 of 240 worker-seconds" width="300">

- **Included** are both colonies, discoveries, plant stocks, active orders, timed preferences, workers and their loads, tunnels, excavation, stores, brood and garden jobs. An order given while paused is included even if you save immediately.
- **Outside the save** are camera position, selection, sound settings, speed and purely visual effects. A flight already counted by the colony stays counted. Its animation does not restart.
- **One local slot** holds up to 24 simulated hours and 4,096 individual commands. One build priority change can issue two commands. The clock can keep running beyond these limits. The game will leave the existing slot alone if it cannot save the new run.
- **There is no autosave, account or sync.** Use the same browser profile and site. Opening a downloaded copy from disk may use different storage or have none. Private browsing or clearing site data can remove the save. Gallery links, race scenarios, special growth settings and comparison runs have no save controls. Starting the camera tour from a regular free game keeps the slot available.
- **Incompatible or damaged data** stays in place. If the simulation binary changes, the earlier save may need the original build. Cancel to keep the old slot. Replace it only if you are ready to lose it.

[Limited searches](living-world.md#an-empty-search) are an optional free-play rule. Use `?search&start=0` to start with it, or choose **Follow a scout beyond Heliconia** in the guide. Search and ordinary colonies share the same slot. Resume restores the saved rule regardless of the current URL. Search records use format 2 and verify each bank’s empty return against replay. Ordinary format 1 saves from [the previous release](https://github.com/a-r-d/ant-game/tree/6d9cce0503d7776204b92267638ce784808fc371) retain their original rules and must still match every replayed word.

### Try two saves

1. [Open the annex dig at 07:08](https://a-r-d.github.io/ant-game/?seed=2027&start=428). Press **X** and save at 07:13. With no earlier orders, two workers have completed 236 of 240 worker-seconds. Reload, resume, press **X** again and start the clock. West opens the annex at 07:15.
2. [Open West before the first Cacao delivery](https://a-r-d.github.io/ant-game/?seed=2027&start=1728). Press **L** and save at 28:53 while worker 51 is unloading. Resume after reloading. She deposits the same piece at 28:55. If you gave a timed preference at the save point, the remaining seconds will count down from that point.

## The root crossing

Press **Y** in free play or choose **Root fork** in Trails after discovering Heliconia. [Start with the West scout crossing the root](https://a-r-d.github.io/ant-game/?view=root&start=3301). Choose **Follow scout** to stay with her. Press **Y** again to watch the fork. At [56:25](https://a-r-d.github.io/ant-game/?view=root), both routes are busy. The first West load over the root is still a minute from home.

The panel counts haulers traveling in either direction and completed root deliveries. **Close soil trail** affects new departures from the selected nest only. Press **C** to compare colonies. **B** shows the route on the map. On small screens, close the map to reveal the controls again. [Try the same opening with and without a closure](living-world.md#two-paths-to-one-plant).

## Inside the nest

[Follow the first carrier](https://a-r-d.github.io/ant-game/?view=delivery&seed=2027). Her name and load stay with her on the ramp. The store receives the piece five seconds after she reaches the entrance if the unloading spot is free. When the store fills or the berth is busy, she waits. She is still on duty during the five-second empty return. Press **L** to see every carrier on the store route and **I** to compare the raw queue, food reserve and lifetime totals. A long line can extend behind the tunnel mouth.

[Watch the first upper shelf delivery](https://a-r-d.github.io/ant-game/?view=delivery&ant=23&start=291) or [watch both unloading spots work](https://a-r-d.github.io/ant-game/?range&view=store&start=1923). Changing rooms, pausing and running at 8× do not create or cancel jobs. A fast camera can skip a pose. The colony still steps through every deposit.

[Enter at 18:20](https://a-r-d.github.io/ant-game/?view=nest) or press **N** during play to visit the current colony without advancing the clock. Select a bed to move in close. The frame icon restores the wide shot. On a narrow screen the camera starts on the garden so you can pan to either side. **C** changes colonies in place. **N** returns to the previous outdoor camera. Aboveground shortcuts such as **K** also work from inside.

| Camera | What changes |
| --- | --- |
| [Cuttings](https://a-r-d.github.io/ant-game/?view=cuttings) | The counter tracks all deliveries. The pile grows with the queue awaiting processing. A layer of trimmings remains after the first delivery. |
| [Fungus garden](https://a-r-d.github.io/ant-game/?view=garden) | Two workers break down a cutting at the foot of the comb. The first 200 processed leaves expand the central chamber and comb. Food reserves influence comb size even after the chamber matures. |
| [Nursing replay](https://a-r-d.github.io/ant-game/?visits&view=wing&side=east&start=6015) | The ten original places and the three in the new chamber have individual occupants. The [earlier gallery](https://a-r-d.github.io/ant-game/?view=nursery) still scales a single cluster. |
| [Inspect a bed](https://a-r-d.github.io/ant-game/?visits&view=brood&bed=11&start=2191) | Tap an egg, larva or pupa, or choose **Inspect**. Press ← and → or use the two buttons to visit other occupied beds. Press Escape to return to the room. |
| [Queen chamber](https://a-r-d.github.io/ant-game/?view=queen) | With brood and a worker available indoors, a nurse carries an egg to the tunnel on the left. |
| [Waste chamber](https://a-r-d.github.io/ant-game/?view=scrap&seed=2027&start=153&scrap=1) | Stay with West worker 25 from the garden to the heap. The count changes as she releases the stalk at 02:42. |

Press **L** in free play. At [07:20 on seed 2027](https://a-r-d.github.io/ant-game/?view=store), two diggers are deepening a bay behind the pile. At **07:53** the queue limit increases from 20 to 36. [Jump to 47:49](https://a-r-d.github.io/ant-game/?view=store&start=2869) and watch the last three cuttings disappear from the bay as the garden catches up.

The nursery, store and second garden share two diggers. In free play, any spare digging time can go toward the [waste bay](living-world.md#when-the-heap-fills). In free play, six seconds with two or more cuttings backed up at the store trigger the second garden. Choose **Annex first** to give this room first call on diggers. Use **L** and **U** to switch between the first two jobs and choose which has priority. Use **X** to check on the third.

In the earlier forest, [watch the diggers](https://a-r-d.github.io/ant-game/?view=annex) or [watch two workers feed the second garden](https://a-r-d.github.io/ant-game/?view=annex&start=3905). In **Annex**, **Dig early** lets the colony start as soon as leaves back up and gives this room first call on diggers. **Automatic** restores the previous nursery and store order. The room keeps all its excavation progress. The gardener count covers both rooms for the current second. The processed total counts only leaves completed in the second bed. The pair reenacts a handoff even when the queue is clear. [Compare the three building plans](living-world.md#a-second-fungus-garden).

Press **U** in free play. At [01:43 on seed 2027](https://a-r-d.github.io/ant-game/?view=dig), West has six brood in six places and has spent 76 worker-seconds on the next place. Eight seconds later it opens. **Pause digging** stops excavation in this nest while other work continues. **Resume digging** lets the colony assign spare workers again. Press **C** or select the colony name on the panel to compare. [Track each expansion](living-world.md#making-room-for-brood).

Press **G** to see the current garden. In the earlier gallery, watch the [gardeners](../assets/scene/feeding.jpg). At 18:20 in the West nest, look for the vein running between the workers’ jaws. The worker on the right takes the tip, then the middle, then the last piece. She lifts each one edge up and presses it into the comb. The carrier heads back to the pile for another cutting.

The [17-second sequence](../crates/ant-client/src/feeding.rs) starts appearing after the first delivery, when two workers are available indoors. It illustrates how workers prepare a cutting. It can repeat even when the queue reads zero. The simulation accounts for each leaf independently, so the bites never add food. [Start before the first delivery](https://a-r-d.github.io/ant-game/?view=garden&start=20) to see the difference.

Press **Q** to visit the queen at the current game time. Watch her antennae sweep past a worker, then zoom in on the wing scars behind her head. Press **V** to orbit for 15 seconds before returning to the surface. **Space** freezes both the camera move and the attendants.

The [queen and her attendants](../crates/ant-client/src/retinue.rs) illustrate life beside the nursery. Up to five workers appear, limited by the number indoors. When the selected colony has no brood, both egg clusters disappear. [Open at 15:42](https://a-r-d.github.io/ant-game/?view=queen&start=942) and press **C** to see the difference between West and East. The transfer repeats without changing the brood count. The queen has no simulated coordinates. The handoff animation is separate from the individual nursery records.

Press **W** to see the heap and the number of scraps waiting at the garden. Choose **Follow a scrap**. If no worker is carrying a load, the camera waits for the oldest scrap or the next one to form. While following, **Back to heap** shows the chamber again. Once the worker deposits the scrap, stay with her on the empty return or choose **Follow next scrap**. **C** changes colonies and releases the selected scrap.

[Open the high-regrowth case](https://a-r-d.github.io/ant-game/?sanitation=lush&view=waste&seed=2027&start=2697) to see a full chamber. Watch the countdown until one scrap composts and another worker can leave the garden. [The ledger](living-world.md#taking-out-spent-comb) explains why one scrap crumbles before collection can resume.

The [earlier waste chamber](https://a-r-d.github.io/ant-game/?view=waste) retains its illustrative two-worker handoff and fixed mound.

**Reference gallery.** [Follow worker 30](https://a-r-d.github.io/ant-game/?view=carrier) from the creek at 17:46. At 18:00 she reaches the West entrance. The camera swings above the mound and follows her down the left gallery. Watch her angle the blade past the wall and lower it onto the cuttings pile. Follow mode stays there until you choose another view. Press **N** or **Esc** to get back outside.

The **Delivery replay** label marks the boundary between the live trip and its indoor animation. The colony counts the delivery at the entrance. The cutaway keeps that worker’s size, color, gait and piece of leaf for the trip down the ramp. The simulation has no indoor position history and can already have sent her out again. The replay adds no food or delay.

In free play the main room draws each carrier from the simulation. The counters come from the same world as the foraging trails. The [indoor animation](../crates/ant-client/src/nest.rs) usually draws up to twelve representative workers from the available crew. During a replay the carrier takes the place of the left tunnel worker. You can pick individual ants outside. In the nursery, select a bed to follow its assigned worker. The nursery in the expanding forest shows one youngster per occupied bed. Queen chamber clutches still stand for groups. The creek and canopy sounds recede underground. Add `&start=0` to any nest link to watch the colony from its first second.

## Watch the forest

[Start a tour](https://a-r-d.github.io/ant-game/?tour) with the controls hidden. At normal speed the opening follows a leaf over the creek and down to the nest. The opening tour normally reaches the entrance at about 18:12 on the game clock. Watch the carrier emerge in the cutaway, unload her leaf and begin working on the pile. The camera then moves toward the comb.

[![A worker lifting the tip to the comb about 52 seconds into the tour](../assets/scene/tour.jpg)](https://a-r-d.github.io/ant-game/?tour)

The garden stop lasts 23 seconds. At about 52 seconds into the opening tour, look for the gardener lifting a green tip in front of the comb. The camera then returns to the entrance and rises to look for the next harvest. A mating flight can draw the camera back to the entrance while you are above ground. The tour finishes its underground visit before checking for a flight still taking off.

Press **V** to stop where you are or start a tour from the current view, even in the nursery. Click, drag or zoom to take over. Press **N** to get back outside, or **H** to show the controls. On a phone, tap the faint eye in the upper right.

Open [a carrier close-up](https://a-r-d.github.io/ant-game/?view=carrier) or use `?view=0` through `?view=3` to start at a particular stop. Sound starts off. Press M to hear the creek recede as you leave the water. In close follow mode a forager makes two quick cuts and brushes past the nest entrance. [How the mix works](../assets/audio/README.md).

## Race to the canopy

Choose **Race** and start a new run. Look at the reports while the clock is stopped. Each plant shows the round trip, the number of active haulers and how many fragments have reached this nest. Select a plant to see the last stock estimate and how long ago the report came in. A scout can come home with news that is already out of date.

West needs enough food to keep the nursery working and a reserve to feed its adults. Once enough workers are on the way, the nursery starts raising winged ants. East competes for the same cuts. Watch East with **C**, then switch back to direct West. In free play you can direct either nest.

Give an order to start, or choose **Start on auto**. **Favor for 1 min** lasts 60 simulated seconds. **Keep favoring** stays in force until replaced or released. Neither interrupts a worker already on a trip. A depleted plant can temporarily send traffic elsewhere even under a standing order.

The next launch of 16 winged ants wins. Two flights in the same simulation second tie. At the finish the camera shows the winning entrance at 1× speed and the world keeps running. Free play never stops for a result.

<details>
<summary>Solutions and reproducible timings</summary>

Issue just the indicated one-minute order from the opening pause, then leave the colony alone. Times are the simulation clock at launch. The [worker tests](../crates/ant-worker/src/lib.rs) check all six results and the standing-order loss in the second race.

| Race | Seed | Start | Automatic | One-minute order | Result |
| --- | ---: | ---: | --- | --- | --- |
| [The crowded tree](https://a-r-d.github.io/ant-game/?race=1) | 29 | 17:46 | East 21:12 | Guava | West 20:36 |
| [Across the creek](https://a-r-d.github.io/ant-game/?race=2) | 24 | 09:00 | East 14:06 | Vine | West 15:36 |
| [A dwindling harvest](https://a-r-d.github.io/ant-game/?race=3) | 43 | 09:00 | East 20:24 | Cecropia | West 18:18 |

In the second race, keep favoring Vine instead. East wins at 17:06. The short detour wins even though the opponent would have launched earlier in an undisturbed forest. Both colonies' harvests change when you redirect workers.

</details>

## Reproduce the world

The default opening uses seed 2027 after 85 simulated seconds. **New colony** resets the clock. Both use the expanding forest with individual nurse visits, physical garden trips, waste duty, a route beyond Inga and space to enlarge the heap. The worker reconstructs the run through the requested start time. Every subsequent decision is live. A URL does not save orders.

| Scene | Query |
| --- | --- |
| Free play with up to three expeditions and a waste bay | Bare URL or `?bay`. Use `?bay=busy` for five times the usual regrowth. |
| [Watch the creek crossing](https://a-r-d.github.io/ant-game/?view=passing) | `?view=passing` opens at 19:22. Tap a worker or her leaf, or add `&ant=37` to follow the outside carrier. Use C to switch banks. |
| [Study the footfalls](https://a-r-d.github.io/ant-game/?view=stride&slow) | `?view=stride` starts at 49:05. Add `&slow` for quarter speed and `&ant=77` to travel on the carrier’s side. |
| Compare a busy crossing with the earlier forest | `?view=passing&start=2945` and `?view=passing&canopy&start=2945` show the same rush at 49:05. Earlier replays keep the single return path. |
| Watch the waste bay open | `?view=bay` starts at 38:57 on busy seed 2027. Compare `?view=bay&bay=normal` or disable excavation from the start in both nests with `?view=bay&no-dig`. |
| Follow the first deposit into the bay | `?bay=busy&view=scrap&seed=2027&start=2343&scrap=53`. Change the start to 2702 to catch its last second on the heap. |
| Earlier forest with Cacao and a fixed heap | `?canopy` or `?canopy=lush` |
| [Pull back to the grove](https://a-r-d.github.io/ant-game/?view=grove) or [look at the roots](https://a-r-d.github.io/ant-game/?view=buttress) | `?view=grove` and `?view=buttress` start at 27:39. After the scout reports Cacao, use **7**, **8** or **9** for Blade, Grove or Roots. Tap the cutting blade for the current stock. |
| [Watch a midge land](https://a-r-d.github.io/ant-game/?view=flower&start=1657&slow) | Choose **Flower** from any Cacao view after the scout reports. `?view=flower` starts at 27:39 with the midge on the blossom. Drag to orbit or zoom closer. **Follow a carrier** picks the nearest loaded worker in the grove, even before she reaches the creek. |
| [Follow a blue morpho](https://a-r-d.github.io/ant-game/?view=butterfly) | Choose **Butterfly** from Blade, Grove or Roots. The camera follows one butterfly through takeoff, a banked turn and landing. The direct link starts at 27:39. Before the report, both Grove and Butterfly look for the scout or open the map. |
| [Find the creek beetle](https://a-r-d.github.io/ant-game/?view=beetle) | Press **Z** in free play and choose **Beetle**. The direct link starts at 49:05. Add `&slow` to any wildlife link to start at **¼×**. Pausing holds the animals, plants and workers still. The midge, morpho and beetle are scenery. They do not affect foraging or reproduction. |
| Visit Cacao | `?view=cacao` opens at 27:24 on seed 2027. Add `&map` to see the branch. An early link follows the colony’s scout if she is still out. |
| Waste collection with the earlier two expeditions | `?sanitation` or `?sanitation=lush` |
| Follow the first scrap | `?view=scrap&seed=2027&start=153&scrap=1`. Add `&side=east` for East. |
| Individual garden trips before waste duty | `?cultivation` or `?view=cutting` |
| Trace a stored leaf | `?view=cutting&seed=2027&cutting=1&start=76`. Use `&side=east` to inspect the other colony. An unavailable number falls back to the next available cutting. |
| Individual nursing with earlier garden timing | `?visits` or `?view=nurse` |
| Follow West nurse 30 to bed 11 | `?view=nurse&seed=2027&start=2155&bed=11`. Add `&side=east` to see the other colony. |
| Inspect West bed 4 from laying onward in the earlier forest | `?view=brood&seed=2027&start=1824&bed=4`. Beds 1 through 10 are in the original room and 11 through 13 in the branch. An unopened bed falls back to an occupied place or the room overview. |
| Earlier forest with shared care and physical deliveries | `?wilds` or `?view=entrance` |
| Abundant foliage control | `?wilds=lush` |
| Shared-care views, up to two hours from the start | `?view=piper`, `?view=inga`, `?view=wing`. To reuse another lens here, add `&wilds`. |
| Earlier four-plant indoor model | `?range` or `?view=delivery`. Use `?range=surface` for the immediate handoff comparison. |
| Four renewable stands | `?frontier`, `?view=dig`, `?view=store`, `?view=annex`, `?view=root` or `?view=heliconia` |
| Historical gallery shots, races, scripted tour and guided fork | Use their original links. Starting a tour with **V** keeps the active world. |

Use `&seed=42&start=0` to try another seed. Expanding forest and annex links accept starts through 7,200 seconds. Other lenses accept up to 3,600. Native comparisons use the same scout policy.

```sh
cargo run --locked --release -p simulator -- --scout-detours --waste-bay --seed 2027 --minutes 60 --trips --out runs/live-check
cargo run --locked --release -p simulator -- --scout-detours --seed 15 --growth 200 --prefer west:cecropia:30:1 --minutes 34 --trips --out runs/scout-check
```

The original native policy remains the default without `--scout-detours`. In the alternate policy, a productive trail earns extra time before a returning scout can prompt a move. Short and sustained interventions produce different outcomes. [The comparison](dynamics.md) includes the failed cases.

## From a trip to a draw

1. The [worker](../crates/ant-worker/src/lib.rs) owns an `ant-sim` world and advances whole simulated seconds. The [version 19 snapshot](architecture.md#moving-data-to-the-screen) includes both nest summaries, scout reports, the first race result, seven plant slots, processing and adult emergence totals, nursery and store capacities, digging progress and priority, fourteen plant histories, two additional route records, two second garden records, both storage masks, indoor carrier assignments, seeded site records, the care and caste of each occupant, nurse assignments, care credits, stored cutting IDs, active gardener trips, both waste ledgers, the two excavation records with physical scrap positions, return path bits and up to 256 shared trips. A claim reserves food at dispatch. The visible plant keeps that food until pickup.
2. The [Rust client](../crates/ant-client/src/scene.rs) derives gait, direction and pose from the trip clock. [Passing workers](../crates/ant-client/src/locomotion.rs) make room for each other on the twig. Each worker samples the bark under all six feet, crouching over hollows and rising over ridges. On a slope a carrier steadies her thorax and tips the leaf uphill around the bite. Deep creases and crowded legs can still clip. Picking keeps the same worker ID across mesh detail changes.
3. The [asset baker](../tools/blender/bake/README.md) stores the four removable pieces and their original transforms. [Foragers](../crates/ant-client/src/harvest.rs) approach one of the two margins, brace and snip. At the trip midpoint a matching fragment takes the place of the missing section. The head pitches to reach the edge while the feet stay planted. The cutting jaws reach past the margin before closing. A strip of leaf folds between their overlapping edges during the 430 ms lift. Veins and droplets stay with the fragment as the worker turns. Scouts check the tip and return empty.
4. The [WebGPU](../web/src/webgpu.js) and [WebGL 2](../web/src/webgl.js) adapters submit the same Rust batches. Each renders sunlight and shadows, the instanced scene and a depth-of-field pass. At close range the light picks out irregular grooves on the face, small pits on the plates and individual lenses on the eyes. These details stay fixed to the cuticle as it moves and fade with distance. The [detailed worker](../assets/scene/mandibles.jpg) has 550 tapered hairs on the body and limbs. The crowd mesh omits them. JavaScript also supplies the DOM controls, clock, worker messages and resource uploads. The target architecture still calls for the Rust wgpu crate. The current build uses direct browser GPU calls, which kept it buildable with the locally available offline toolchain.

In the renewable reference scenes each low blade represents a whole patch. A fresh cut stays open for at least two simulated seconds. In a depleted patch the notch can persist until a new reservation approaches. The four positions are reused, so the accelerated refill represents access to fresh foliage. Individual leaves higher on the plant retract toward their own stems with falling stock. Both colonies affect this silhouette. New plants need a returning scout. A working colony also learns immediately when its current plant runs out.

The two views reuse the same stretch of forest. Guava is closer for West, Vine for East, so the crossing speed differs. The [launch animation](../crates/ant-client/src/flight.rs) starts when the flight counter increases. The economic event is simulated. The 12-second flight paths, loose leaf litter, pollen and moving tree crowns are visual details. A launch does not found a new colony yet.

## Check the build

- Run `cargo test --locked --workspace` for the clock, model, adapter, picking data and playback rules.
- Run `python3 -B -m unittest discover -s tools/blender/bake` for the geometry and pose checks.
- After building, run `node web/check.mjs`. The packaged worker and native simulator must match across 28 traces and 17 full days. The [expedition checks](../web/check-wilds.mjs) compare generated positions, first reports, claims, every actual handoff, both nursery rooms, reloads and pauses. The [Cacao checks](../web/check-canopy.mjs) cover both branches on the map, pre-report locks, worker tracking, cutting and indoor delivery at 1× and 8×. A high-growth control must avoid all three expeditions during the comparison. The [brood checks](../web/check-brood.mjs) reconstruct care, emergence and bed reuse. The [visit checks](../web/check-visits.mjs) compare exclusive assignments, walking times, food shortages, care and emergence with native logs. The [garden checks](../web/check-cultivation.mjs) reconstruct pickups, food reservations and presses, compare slot reuse and follow the same worker at 1× and 8×. The [sanitation checks](../web/check-sanitation.mjs) reconstruct the queue, worker assignment, deposit and composting clock, then compare grip and camera at 1× and 8×. They track the diggers and all four bay places through reservation, deposit and reuse. The [GPU checks](../web/check-gpu.mjs) measure visibility of the harvest blades and all three stages of brood.
- The [hitchhiker checks](../web/check-rider.mjs) measure the distance from each planted claw to the animated blade and check the step onto bark and the subsequent delivery replay.
- The same command runs the [footing check](../web/check-footing.mjs). It reconstructs the detailed rig on the CPU, compares claw and ankle heights with the original bark triangles and measures horizontal slip over 1/60 second while the same feet remain planted. It also reports reach and cadence by role and compares each worker with and without cargo. See [the measurements](benchmark.md#foot-placement-on-the-twig). The close-pair count measures crowding and cannot detect individual leg intersections.
- [Journal checks](../web/check-journal.mjs) compare both banks against individual trips, deposits, garden jobs and digging crews on three seeds. They exercise room visits, the upper shelf camera, eight-second advances and an interrupted dig across a saved checkpoint. The [native test](../crates/ant-sim/tests/priorities.rs) and packaged worker compare the same two priorities, starting at 02:54.
- [Supply checks](../web/check-provisions.mjs) follow two workers from assignment to processing, replay a save one second before the order expires and compare the packed worker with direct Wasm on ordinary and lush maps. The [native tests](../crates/ant-sim/tests/provisions.rs) check missed meals, deaths and a tick when the last ration feeds the last ant.
- [Save checks](../web/check-save.mjs) run two copies of the packaged worker and a third uninterrupted Wasm simulation. They compare whole packets across the Cacao deposit, timed expiry, excavation and later worker assignments. Tests also cover a second save after loading, invalid replays, storage errors and stale writes.
- For an optional WebGPU smoke test with Deno and FFmpeg, see [check-gpu.mjs](../web/check-gpu.mjs). It uses offscreen targets and replaces the browser's image upload with decoded RGBA. It exercises shader compilation, the two Wasm modules, a resize, a Vine pickup, two crowd views and a winning flight with translucent wings. It can also save 1280 × 800 frames of the carrier close-up, the lift at Vine, the rider and dismount, young and mature nests, both excavation sites in portrait and landscape, the stocked bay, the completed nursery, the fern, the grove and the fork in portrait and landscape and six stages of the tour. The Stride checks hide each of the two named workers independently. The grove views cover both site layouts and both screen orientations. The Cacao checks hide the trunk layer, litter, worker and cutting in separate renders to measure how much each contributes to the image at 1280 × 800 and 384 × 832. Validate browser presentation separately.
- To measure a change to the WebGL renderer, [compare two builds](benchmark.md#compare-two-builds-at-the-same-camera-position) from the same camera in Firefox.
- The [creek checks](../web/check-passing.mjs) compare two paths with the [earlier crossing](living-world.md#passing-on-the-twig) over an hour. They follow four carriers at 1× and 8× in landscape and portrait, checking the same cutting through the entrance, any wait and the occupied storage slot.
- The [entrance checks](../web/check-entrance.mjs) sample both colonies for an hour, reconstruct stance contacts against baked soil, compare passing at 1× and 8× and follow two simultaneous deposits. Check [the scout overtaking two cutters](https://a-r-d.github.io/ant-game/?view=entrance&seed=42&start=1704) in motion. The WebGPU checks measure how much of each leading leaf remains visible in landscape and portrait.

- For shader, browser glue and CSS edits, run `python3 -B web/build.py --pack-only` after one full build. For Rust iteration, rebuild the changed release Wasm module with Cargo and then repack. Set `ANT_TOOLCHAIN` to explicitly choose a toolchain for the full build. The script reports if it uses an already installed stable Wasm target when the pinned one is missing.

## What is still unmeasured

The first live shot uses the current economic population instead of filling a synthetic crowd. It has been exercised through Firefox with software WebGL 2 and separately through an offscreen WebGPU software adapter. This does not establish WebGPU presentation or frame rates on a hardware GPU. The [graphics benchmark](benchmark.md) runs a separate crowd of 1,000 scripted miniature workers, with frame intervals and CPU timings available as JSON. A continuous run on target hardware and [visual acceptance checks](graphics-milestone.md#acceptance-run) remain open.

## Publishing on GitHub Pages

Choose **Settings → Pages → Build and deployment → Source → GitHub Actions** once for the repository. The [workflow](../.github/workflows/check.yml) runs native tests, builds the standalone game and compares the embedded Wasm simulation with a native trace. Pull requests and branch pushes run the checks. Only `main` publishes, after both jobs succeed.

The Pages artifact contains just the tested `index.html`. After deployment the workflow downloads the public page and compares its SHA-256 digest with that file. A mismatch fails the check after five attempts. This check does not roll back a deployment. Keep the intermediate meshes, textures and generated site out of Git.

To publish again without another commit, open [Check and deploy](https://github.com/a-r-d/ant-game/actions/workflows/check.yml), choose **Run workflow** and select `main`.
