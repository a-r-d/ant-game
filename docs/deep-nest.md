# The deep nest

[Choose a colony expedition](https://a-r-d.github.io/ant-game/?deep=explore) or select the Leafcutters title at the creek. Each preview is a frame from the game. Choose a walk, ride with a worker, or resume your last saved expedition. Opening the menu leaves the existing checkpoint untouched.

## The Guava parade

[Look down on the Guava trail](https://a-r-d.github.io/ant-game/?deep=city&parade&start=840&pause) · [Ride with #3546](https://a-r-d.github.io/ant-game/?deep=city&id=3546&start=840&3d) · [Watch the six shafts in action](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&cinema&clean)

![The Guava trail at 14 minutes](../assets/scene/guava-parade.jpg)

Choose **Explore → Busiest trail**. The camera finds a busy stretch of a known trail, giving extra weight to laden workers. It holds the spot as traffic changes. Choose the command again to look for another crowd. The fixed trail overlook remains available. In the linked run at 14:00, 2,715 workers are moving colony-wide. The Guava trail has 525 workers moving or carrying, including 287 with leaves. These totals span the whole trail. Close workers can overlap, and foliage can hide part of the procession.

| Above Guava | Tap a worker |
|---|---|
| ![The Guava procession in portrait](../assets/scene/guava-phone.jpg) | ![Forager 3546 returning with cutting 3226](../assets/scene/guava-rider.jpg) |

The two views show the same second. A tap on #3546 follows her with cutting #3226, bound for store 198. The camera changes without advancing the colony. Saving a wide shot keeps the entrance as the camera destination. To keep a specific carrier, select her first.

## A service gallery between levels

[Follow the first dig](https://a-r-d.github.io/ant-game/?deep=city&drain&start=72&3d&pause) · [Ride through the seam](https://a-r-d.github.io/ant-game/?deep=city&drain&start=732&3d&pause) · [Follow the first direct waste trip](https://a-r-d.github.io/ant-game/?deep=city&drain&start=1317&3d&pause) · [Hold construction](https://a-r-d.github.io/ant-game/?deep=city&drain&closed&projects&pause)

![Nurse 6024 crossing from garden 159 to the vault landing](../assets/scene/service-nurse.jpg)

This city variant uses the optional crosscut site for a new slope. It joins garden 159 on level five to waste vault 162 on level six. Both chambers are already open. The crew takes the first dig priority and the east entrance can be ordered separately. Up to 12 excavators work together. The gallery opens only after 33 loads reach spoil sites. Pausing leaves assigned trips intact. The minerals along the rim mark the way from blue-green at the garden to amber near the vault.

On seed 2027 it costs 5,014 worker-seconds and opens at 08:14. Ants already travelling keep their paths. The first laden worker is a small nurse. At 12:04 #6024 picks up portion #2371 and takes the shorter path through the vault landing. She delivers to nursery 161 at 12:54. The trip shrinks from 1,171 to 962 route units. The delivery stays with the nurse as she passes the vault.

[![Waste carrier 4427 on the service slope](../assets/scene/service-scrap.jpg)](https://a-r-d.github.io/ant-game/?deep=city&drain&start=1317&3d&pause)

Cleaner #4427 picks up scrap #5820 at 21:48 and delivers at 22:11. It composts at 22:14. The direct route measures 294 units against 1,015 through the main shaft. Choose **Walk across** to take the same slope yourself.

After 30 simulated minutes the route has carried 50 crossings. Three direct scrap trips save 2,163 loaded route units. Neither the open nor closed run had a blocked garden 159. The open run stored 841 cuttings versus 755 closed, but delivered fewer brood meals (2,040 versus 2,070) and produced 311 adults versus 314. This is a local shortcut with a real labor cost.

Run `node web/check-drain.mjs --long` for the replay, work, route and cargo checks. `node web/check-salt.mjs` checks clearance around the two mineral banks.

## Back to the same bend

[Start on the moonlit trail](https://a-r-d.github.io/ant-game/?deep=city&walk=0&to=217&steps=160&sky=night&start=115&pause) · [Visit the gilled vault](https://a-r-d.github.io/ant-game/?deep=city&vault&start=1500&3d&pause)

| Hold on the trail | Tap a passing worker |
|---|---|
| ![Walking toward Piper](../assets/scene/moon-stop.jpg) | ![Following the forager](../assets/scene/piper-ride.jpg) |

**Hold** stops your walk. **Play** and **Pause** control colony time separately. Tap a worker to ride, then choose **Back to walk** or press **W** to return to the same spot. Use **Explore → Start a walk** for a new starting point. A new walk replaces the previous route.

**Archive** saves a walk in one of six local slots. The ordinary expedition save also keeps your parked route when you follow a worker. The record includes heading, direction, distance along the current passage, the rest of the route, the hold setting and forest light. Returning recenters the camera. Free-look angles, zoom and subsecond timing are temporary. The visitor still respects current water levels and opened galleries.

### A garden on level nine

![Fungus crowns over active beds in chamber 62](../assets/scene/gilled-vault.jpg)

Visit **Explore → Gilled vault** once garden 62 is open. Look for the hanging lights above the combs. Stored portions spread the skirts and tending activity brightens the gills. These fungi are scenery. Only the beds and meals on the floor enter the food supply. The 25-minute link grows this colony from the start. Its time-lapse can take a while on slower devices.

## A worker census

[Look inside the colony at five minutes](https://a-r-d.github.io/ant-game/?deep=city&pantry&start=300&labor&pause) · [Share at low stock](https://a-r-d.github.io/ant-game/?deep=city&pantry&dining&projects&pause)

![Worker census showing an empty nursery while food is on its way](../assets/scene/workers.jpg)

In a city, press **L** or choose **Projects → Workers**. The clock stops. Each living adult appears once under her current assignment. Moving counts the last tick, so an ant can have stepped off a job in that tick. Retirees are reported separately. The drawings identify jobs. Tap a row to find a real worker, or a warning to visit the affected queue or chamber. Press **L** again to return. **+1 min** advances the same colony and recomputes every count.

At 05:00 on the linked expedition, 6,051 adults are alive, 775 moved and 114 carry something. Only 57 are small nurses. Nursery 11 is empty despite 266 free portions in the gardens. All 16 slots are booked by nurses still travelling. Digging more space can help, but a large number of extra bookings can also take meals away from tired workers.

In settlements with pantry construction, choose **Projects → Garden meals → Share** to hold back new overflow bookings when only two free portions remain in a garden. Ordinary feeds, overdue nurseries and tired workers still qualify. Existing trips finish. **Fill** lets nurses book all the way to the limit again. **Explore → Brood reserve** switches off Share and reserves the last four portions for brood instead.

| One hour with pantries, seed 2027 | Fill | Share |
|---|---:|---:|
| Adult meals | 2,151 | 2,817 |
| Tired adults | 2,015 | 1,540 |
| Brood meals | 5,554 | 5,698 |
| Missed feeding opportunities | 11,260 | 10,766 |
| New adults | 779 | 792 |
| Meals on nursery shelves | 442 | 232 |
| Hungry nurseries at the hour | 5 | 6 |

These are two simulated runs starting with small nurses and the direct trail. Not every room benefits. Nursery 120 missed 137 feeding opportunities with Share and 55 with Fill.

Repeat the Share run with `node web/check-full-hour.mjs`.

## Nursery pantries

[Watch the first cut](https://a-r-d.github.io/ant-game/?deep=city&pantry&start=35&3d&pause) · [See the first opening](https://a-r-d.github.io/ant-game/?deep=city&pantry&start=126&3d&pause) · [Ride with an extra portion](https://a-r-d.github.io/ant-game/?deep=city&pantry&start=540&3d&pause) · [See the first overflow](https://a-r-d.github.io/ant-game/?deep=city&pantry&start=1047&shelf=120&3d&pause)

![Worker 899 loosening clay for nursery 167](../assets/scene/pantry-dig.jpg)

A long trip to the garden can leave an empty nursery with all 16 meal slots booked. Choose **Run one colony → Projects → Nursery pantries → Dig**. Up to 48 excavators leave other work as they become available. Each nursery needs eight loads delivered to waste before nurses can book 16 more slots. The brood limit stays at 16. The queen and the crystal nursery keep their original walls. Pausing stops new assignments. Workers finish their loads and open shelves remain usable.

[See the new shelves at phone size](../assets/scene/pantry-open.jpg)

The wall records cuts and deliveries. Its paired niches hold only food physically present beyond the original 16 meals. Several workers can dig at the same central point. The new space is part of the nursery and adds no new route.

![Portion 17 on a lined shelf in nursery 120](../assets/scene/pantry-stock.jpg)

In the linked seed 2027 run, #899 arrives at nursery 167 at 00:34 and removes soil #649 at 00:38. The first **completed** pantry is in nursery 92 when #3939 reaches waste vault 93 at 02:06. Nurse #5301 books slot 17 in nursery 17 at 04:09, collects portion #1949 from garden 9 at 09:00 and delivers at 10:57. Brood #1420 eats it two seconds later. The first nursery with 17 portions physically present is 120 at 17:27.

| One hour, same seed and orders | [Hold](https://a-r-d.github.io/ant-game/?deep=city&pantry=0&projects&pause) | [Dig](https://a-r-d.github.io/ant-game/?deep=city&pantry&projects&pause) |
|---|---:|---:|
| Open pantries | 0 | 28 |
| Brood meals | 5,459 | 5,554 |
| Missed feeding opportunities | 12,118 | 11,260 |
| Hungry nurseries now | 19 | 5 |
| New adults | 756 | 779 |
| Adult meals | 3,428 | 2,151 |
| Tired workers now | 842 | 2,015 |
| Leaves processed | 2,489 | 2,240 |

More nurse reservations can leave adults short of food. The difference takes time. Half an hour in, the digging colony has raised 298 adults against 309 with construction held. The walk-through links use the direct lane and small nurses. The expedition menu starts a new settlement with the shoulder open, regular brood and construction held. Previous city links keep their original orders.

Run `node web/check-pantry.mjs --long` to replay through the first physical overflow. The separate `node web/check-settlement.mjs` checks three hours with small nurses, the shoulder and four Piper beds, without pantries.

## Under the fireflies

[Walk beneath the moon](https://a-r-d.github.io/ant-game/?deep=city&walk=0&to=217&steps=160&sky=night&start=115) · [Ride into the entrance](https://a-r-d.github.io/ant-game/?deep=grove&start=480&sky=night&3d) · [Watch a sunset](https://a-r-d.github.io/ant-game/?deep=city&start=205&overlook&sky=cycle)

![Piper trail at worker height](../assets/scene/journey-moon.jpg)

Use **Explore → Forest light** in a surface expedition to cycle through daylight, dusk, night and a 20-minute day. In the timed mode, the simulation clock controls dawn and dusk. Step out of a walk with Leave to change the light. The sky is a local view setting and the fireflies are scenery. Neither affects the colony or enters the save. WebGL 2 is required for these views. The cutaway stays readable at all hours.

Here is worker #1089 and Inga cutting #981 at 08:00 with three different settings. Nearby fireflies light the ground and workers as they pulse. The sky and reflections change above ground while chambers keep their own light.

| [Day](https://a-r-d.github.io/ant-game/?deep=grove&start=480&3d&pause) | [Dusk](https://a-r-d.github.io/ant-game/?deep=grove&start=480&sky=dusk&3d&pause) | [Night](https://a-r-d.github.io/ant-game/?deep=grove&start=480&sky=night&3d&pause) |
|---|---|---|
| ![Day](../assets/scene/firefly-day.jpg) | ![Dusk](../assets/scene/firefly-dusk.jpg) | ![Night](../assets/scene/firefly-night.jpg) |

A walking link can advance the visitor along an open route by up to 1,200 trail units with `steps`. It obeys the same flood barriers and leaves workers and the clock untouched.

## The smallest workers

[See the first small nurse emerge](https://a-r-d.github.io/ant-game/?deep=city&minims&start=20&3d) · [Follow portion #993](https://a-r-d.github.io/ant-game/?deep=city&minims&start=70&3d&pause) · [Compare regular workers](https://a-r-d.github.io/ant-game/?deep=city&minims=0&projects&pause)

![Minim #6001 leaving the growing beds with food](../assets/scene/minim-6001.jpg)

**Small** commits eligible brood to a smaller adult at its first meal. **Standard** restores the usual choice for future first meals. Replacements retain their predecessor’s usual role. A minim emerges after six portions instead of eight. She is 70% of an ordinary worker’s length, carries one full portion, eats as an adult and counts against the same population ceiling. Small nurses get first choice of unclaimed nursing work. They can tend fungus but cannot dig, scout or haul leaves. These costs and jobs are simplified game rules.

On seed 2027 the first minim starts feeding in nursery 11 at 00:01. She emerges as #6001 at 00:21, collects #993 from garden 9 at 01:10 and brings it back at 02:00. It waits behind earlier meals. With the policy left on, brood #1111 eats it at 03:33. Toggle to Standard during the return trip and the existing load still arrives. Later timing can change.

| At 08:40 | Standard | Small |
|---|---:|---:|
| New adults | 78 | 86 |
| Small nurses born | 0 | 83 |
| Active workers | 6,065 | 6,074 |
| Nursery deliveries | 486 | 414 |
| Brood meals | 662 | 535 |

This early advantage in births came with fewer food deliveries. Long-term survival is untested. Run `node web/check-minim.mjs` and `node web/check-minim-save.mjs --long` for the comparison, first-meal commitment, in-flight replay, retirement and stock checks.

## The fallen pod

[See the queue](https://a-r-d.github.io/ant-game/?deep=city&narrows&pod&start=134&3d&pause) · [Compare the shoulder](https://a-r-d.github.io/ant-game/?deep=city&narrows&bypass&pod&start=134&3d&pause) · [Ride through with #5102](https://a-r-d.github.io/ant-game/?deep=city&narrows&start=42&3d&pause)

![Both queues approaching the broken pod](../assets/scene/pod-queue.jpg)
![Outbound foragers taking the outside lane](../assets/scene/pod-detour.jpg)

A split cacao pod narrows the Piper approach. One forager can use the gap at a time. When both lines have workers, the first choice goes to a loaded carrier and then the directions alternate. **Divert** sends future outbound foragers around the outside, charging them for the longer path. **Direct** sends new arrivals back to the queue. Workers that have already chosen a route keep it. The pod is scenery around the bottleneck, with no food available from it. Only foragers queue. Other trades use the inside margin and the back of a long queue can overlap.

Tap the waiting counts to watch the gap. Tap the guide title to follow the first inbound leaf. On the original route, worker #5102 waits at 00:42, enters at 00:43, crosses the gate at 00:51 and deposits #530 at store 77 at 01:57. With diversion from the start she takes the shoulder outbound and deposits #533 at 01:58. Her trip costs one more second. The colony gains eleven deliveries by five minutes.

| Settlement, seed 2027 | Direct | Divert from start |
|---|---:|---:|
| Peak foragers waiting | 21 | 10 |
| Extra worker-seconds waiting through 06:10 | 1,806 | 245 |
| Stores reached by 05:00, in cuttings | 32 | 43 |
| Final first-crop Piper gate crossing | 04:50 | 04:17 |

The first admission tick is excluded from waiting time. Run `node web/check-narrows.mjs` for both controls and `node web/check-narrows-save.mjs --long` for queued and mid-detour replays through a later garden delivery.

## The hanging garden

[Look up in garden 78](https://a-r-d.github.io/ant-game/?deep=city&start=120&veil&3d&pause) · [Walk home from under the veil](https://a-r-d.github.io/ant-game/?deep=city&walk=78&to=0&start=120&pause) · [Approach from the Taproot gallery](https://a-r-d.github.io/ant-game/?deep=city&walk=76&to=78&start=120)

![Workers beneath the illuminated gills of garden 78](../assets/scene/hanging-garden.jpg)
<img src="../assets/scene/walk-home.jpg" width="275" alt="Walk from the garden to the entrance via the Taproot gallery">

At two minutes the settlement has two active beds and 15 portions in this room. Look down to see actual garden work. The amber fruiting bodies and hanging threads on the ceiling are decorative. Drag to turn or zoom in. **Explore → Hanging garden** returns here from elsewhere in the settlement.

During a walk, **Walk to nearest** finds a reachable entrance, a nursery with brood, a store with leaves or a garden with food. The choice uses distance along open galleries from your current position. It checks inventory when you choose. A worker may beat you to the last portion. You can change destinations on the way without jumping back to the previous room.

The large heading names the next landing. The smaller line previews the turn after that, remaining legs and walking time. A closed ford cuts off the estimate. Hold to stop walking, even while the colony keeps moving. Reverse turns you around and Overview exits the walk. The simulated clock and the walking clock are independent. The 2D fallback keeps the cutaway and Atlas.

Run `node web/check-wayfinder.mjs` to test partially travelled edges, reversals, crosscuts, the east spur and a closing ford.

## Colony archive

[Browse your archive](https://a-r-d.github.io/ant-game/?deep=explore&archive). During a walk, choose Leave first. Then **Explore → Archive → Save here** keeps a named snapshot without replacing the regular expedition save. Close the archive and continue playing. Make a second snapshot after changing your orders to compare the two runs later.

![Two named expeditions in the colony archive](../assets/scene/colony-archive.jpg)

Each of six slots stores the expedition's seed, whole second, orders, guide, selection and pinned workers on this browser and site. The little covers are illustrations. Resume replays the saved history and checks it before opening the colony. A late settlement may take minutes. A link such as `?deep=resume&slot=2` selects whoever occupies slot 2 on the current device. It does not carry the save with it.

Replacing or deleting a snapshot asks for confirmation. Avoid editing the same slot simultaneously in two tabs. Clearing site data removes all local slots. The existing time and order limits apply. Run `node web/check-archive.mjs` for isolation, compatibility and storage failure checks.

## Bring back Piper

[Choose a bed target](https://a-r-d.github.io/ant-game/?deep=city&shoots=0&projects&strata&pause) · [Follow four pairs from the beginning](https://a-r-d.github.io/ant-game/?deep=city&shoots=4&3d&pause) · [Ride with the water](https://a-r-d.github.io/ant-game/?deep=city&shoots=4&start=1217&3d&pause) · [See the sprouts in the rain](https://a-r-d.github.io/ant-game/?deep=city&shoots=4&start=1342&3d&pause)

![Water collected in garden 78 for the first bed](../assets/scene/sprout-water.jpg)
![New Piper leaves pushing through the mud](../assets/scene/sprout-rain.jpg)

In **Projects → Piper sprouts**, choose up to four beds. **Watch** and **Next stop** follow the first pair, the return of the scout and the first delivery. The crew needs two workers, a spare drop from a garden and a portion of finished compost. Reducing the target stops new bookings. Committed pairs finish their trips. Plant tending here is a fictional game mechanic.

On the default four-bed run, Piper empties at 04:14. Worker #382 carries water #4540 from garden 78. Worker #536 brings compost #5139 from waste vault 110 at 20:17. Nothing grows faster until #382 arrives at 20:28. The last bed receives both ingredients by 22:07.

Each supplied bed advances the second crop by up to two minutes. Four bring back the same 48 cuttings at 26:14 instead of 34:14. A tended crop gets the next available survey while retaining a marked frontier order. No worker can reserve its leaves until scout #348 reports at 29:44. Carrier #2242 lifts #15091 at 31:08, passes the gate at 31:31 and deposits it in store 111 at 32:24.

This option includes both storms. The older city and second-rain links and saves keep their original rules. Run `node web/check-shoot.mjs --long` for the untreated comparison and `node web/check-shoot-save.mjs --long` to reload the pair mid-trip.

## Over the Mango root

[Ride down with #500](https://a-r-d.github.io/ant-game/?deep=city&start=3202&id=500&3d&pause) · [Climb with the scout](https://a-r-d.github.io/ant-game/?deep=city&start=2975&id=2208&3d&pause) · [Walk back to Inga](https://a-r-d.github.io/ant-game/?deep=city&start=3081&walk=223&to=218&pause)

![Leaf #23949 descending through the canopy](../assets/scene/mango-load.jpg)
<img src="../assets/scene/mango-scout.jpg" width="275" alt="Scout climbing between the cup fungi">

In the default settlement, scout #2208 surveys Mango at 49:45. The walking route opens on the returned report at 51:21. Worker #500 lifts cutting #23949 at 53:14, crosses the gate at 54:39 and reaches store 117 at 56:25. These links replay over 49 minutes of colony history and may take a few minutes to open.

The WebGL view raises the spur by 68 scene units, with a peak slope of about 26°. Workers, cargo and the walking camera tilt with the grade. The cutaway and travel times still use plan distance. Run `node web/check-mango.mjs --long` to check both lanes, the report and delivery.

[Visit Cacao at 10:00](https://a-r-d.github.io/ant-game/?deep=queen&walk=219&start=600&pause). Look for pink flowers and fluted pods growing along the trunk. Pods are scenery. The live count tracks leaf cuttings.

[Enter at the surface](https://a-r-d.github.io/ant-game/?deep) · [See all eight levels](https://a-r-d.github.io/ant-game/?deep=overview&start=3000) · [Ride with #44](https://a-r-d.github.io/ant-game/?deep=ant&id=44)

[![Eight levels of a mature leafcutter colony](../assets/scene/deep-nest.jpg)](https://a-r-d.github.io/ant-game/?deep=overview&start=3000)

Tap a chamber for its stock and deliveries. Choose **Explore** to find a nurse, digger or leaf carrier. Drag to roam, tap a worker to follow, and pinch or scroll to zoom. Tap the small locator to jump across the nest. **Overview** or **Esc** brings the whole nest back into view. On narrow screens the first view starts with the two inner shafts.

## Worker book

[Find retired digger #2400](https://a-r-d.github.io/ant-game/?deep=renewal&start=439&book=2400&pause) · [Ride with her successor](https://a-r-d.github.io/ant-game/?deep=renewal&start=690&book=2461&pause) · [Find a loaded forager](https://a-r-d.github.io/ant-game/?deep=grove&start=480&book=1089&pause)

Tap **☆** beside the riding controls, choose **Explore → Worker book**, or press **K**. The clock pauses. Find an individual by number, choose **On duty** to see another worker in motion, or select a pin. The portrait shows her current load and the card distinguishes her usual role from the job she took this time. **Ride** returns to the colony at the previous speed. A pinned worker also has a tappable flag in the cutaway.

[![Forager #1089 carrying cutting #981](../assets/scene/book-leaf.jpg)](https://a-r-d.github.io/ant-game/?deep=grove&start=480&book=1089&pause)

In Changing shifts, #2400 delivers her last soil load and retires at 00:47. Her card links to courier #472 while the replacement egg is in transit. Egg #844 receives eight meals in nursery 45. At 07:19 the link leads to the newly emerged #2461. By 11:30 the young worker is carrying cutting #2976.

| Founder | New adult |
| --- | --- |
| ![Digger 2400 with successor link](../assets/scene/book-retired.jpg) | ![Worker 2461 with predecessor link](../assets/scene/book-young.jpg) |

Keep up to eight pins in one expedition. **Save expedition** stores them with your orders in the existing local slot. A retired worker keeps her place in the book until you unpin her. Her replacement has a separate identity. Opening a card or pinning someone does not issue a job, advance the clock or overwrite a save. The original save format is unchanged when the pin list is empty.

Run `node web/check-pins.mjs --succession` and `node web/check-worker-record.mjs` to check the save boundary and the complete replacement chain.

## Sunlight under the canopy

[Ride the Inga trail](https://a-r-d.github.io/ant-game/?deep=grove&start=480&3d) · [Approach the arch](https://a-r-d.github.io/ant-game/?deep=grove&start=513&3d&pause) · [Head out to Piper](https://a-r-d.github.io/ant-game/?deep=east&start=66&id=2901&3d)

A common, moving pattern of fern fronds, stems and leaves filters the light above the colony. It follows world positions and the simulation clock. Watch the cutting and worker pass from cool shade through the same shafts of sunlight as the ground. A storm damps the direct light. The entrance carries warm light partway down the slope, then chamber lighting takes over.

| Earlier build | Shared canopy and projected shadows |
| --- | --- |
| ![Inga worker before](../assets/scene/sun-leaf-old.jpg) | ![Worker and cutting together under the canopy](../assets/scene/sun-leaf-soft.jpg) |
| ![Piper trail before](../assets/scene/sun-trail-old.jpg) | ![Worker heading to Piper](../assets/scene/sun-trail-soft.jpg) |
| ![Root arch before](../assets/scene/sun-arch-old.jpg) | ![Approaching the root arch in portrait](../assets/scene/sun-arch-soft.jpg) |

Matched gameplay frames use the same seed, worker, clock and viewport. The canopy pattern represents overhead vegetation. It approximates the lighting of a forest beyond the visible plants. Nearby workers cast three overlapping projections of their walking pose and load. This uses the lower-detail body, the actual grip and the local floor or bridge ramp. The projected shadow fades at a distance. Overlooks and devices without a suitable stencil buffer retain the contact shadows.

Settlement workers now keep a stable set of fields as they change jobs. A cold replay through 1,600 seconds took 60.2 seconds before and 44.8 after in one paired cloud Chromium run. Both produced the exact same save, including state value `3405643090`. Nine checkpoints in Node through second 1,600 also agreed. Timings vary with device and load. Long trips still simulate every tick.

## Second rain

[Start with two storms](https://a-r-d.github.io/ant-game/?deep=city&monsoon&projects&strata) · [Follow the first new drop](https://a-r-d.github.io/ant-game/?deep=city&monsoon&drop&start=3804&3d&pause) · [Inspect the reserves](https://a-r-d.github.io/ant-game/?deep=city&monsoon&projects&start=4330&pause)

**Run one colony** now starts the two-storm settlement. Existing one-storm links and saves retain their original weather. The second shower reaches the same forest at 01:00:00. The bridge, cleared paths and eastern gate remain where the crews left them. Surface cups drain between storms. A collector's reservation still stands, and water in the galleries stays in line. Choose **Projects → Inspect cups** to divide the next shower. The same 1,200-drop capacity applies to each cup.

[![Collector 93 carrying #28550 during the second rain in the phone layout](../assets/scene/second-rain.jpg)](https://a-r-d.github.io/ant-game/?deep=city&monsoon&drop&start=3804&3d&pause)

**Follow drop** tracks the first booking of the second rain. Time jumps simulate the intervening work, so later links and replaying a long save can take minutes. Try **Next stop** on the default orders.

| Clock | Event |
| --- | --- |
| 01:00:09 | Worker #93 leaves for the cup. |
| 01:03:23 | She picks up water #28550. |
| 01:09:09 | She delivers it to garden 177. |
| 01:26:55 | A bed grown from cutting #18218 takes that drop. |
| 01:27:07 | Tender #13 finishes work. |
| 01:29:40 | A shelf opens for the ripe portion. |
| 01:35:23 | Worker #4849 eats it. |

Someone else can finish first. Collector #515 delivered #27696 to the same room. That drop helped cutting #16933 feed worker #2092 at 01:11:40. The journal sticks with #93's booking.

At two hours, the second shower has produced 7,464 drops. Of those, 2,903 spilled, 1,696 evaporated, and 2,865 reached the gardens. Of the delivered drops, 2,126 are still stored, 185 have gone into beds awaiting fruit and 554 have yielded portions. The colony has 6,326 active workers, including 3,254 moving. These totals come from 6,000 founders, 1,701 emergences and 1,375 retirements. At 90 minutes, the same orders in a single storm gave 8,851 adult meals and 6,323 active workers. With two storms the colony had served 9,572 adult meals but counted only 6,253 active workers. The busier crew also retired sooner, with 1,002 retirements against 931.

| Before | After |
| --- | --- |
| ![Ford before the rain lighting update](../assets/scene/rain-bank-before.jpg) | ![Splash crowns and river mist at the same clock](../assets/scene/rain-bank-after.jpg) |
| ![Piper trail before the rain lighting update](../assets/scene/rain-trail-before.jpg) | ![Rainwater collecting in low patches beside the builder](../assets/scene/rain-trail-after.jpg) |

These are matched WebGL2 renderer captures with the interface hidden. The first pair places the walking camera at the ford stop at 22:00. The second follows [builder #463 at Piper at 22:32](https://a-r-d.github.io/ant-game/?deep=timber&start=1352&3d&pause). Ripples, splash crowns, wet trail film and mist illustrate the current storm. They add no water to the ledger. The two-storm settlement has a different schedule.

Run `node web/check-second-storm.mjs --long` for the two-hour ledger and `node web/check-second-rain-save.mjs --long` for a changed split and in-flight replay.

## Forest settlement

[Run one colony](https://a-r-d.github.io/ant-game/?deep=city&projects&strata) · [The last twig](https://a-r-d.github.io/ant-game/?deep=city&start=1221&projects&pause) · [Follow the east gate delivery](https://a-r-d.github.io/ant-game/?deep=city&start=1441&3d) · [See all six shafts at 21:40](https://a-r-d.github.io/ant-game/?deep=city&start=1300&strata&pause)

The settlement starts with 6,000 workers. The storm starts at 15:10, while Guava still has a queue. **Projects** pauses the colony. Leave the east entrance running or pause it and assign the diggers to the agate crosscut or the deep garden. The trail and bridge crews can work alongside any of these digs. **+2 min** simulates every second. **Watch** follows the last milestone and stays paused so you can look around. **Return** restores the speed you came in at. A saved expedition records your orders and clock, and resumes paused.

[![Builder 1691 holding the twelfth twig with 164 ants waiting to cross](../assets/scene/city-builder.jpg)](https://a-r-d.github.io/ant-game/?deep=city&start=1221&projects&pause)

At 20:21 choose **Watch** beside Twig bridge. Builder #1691 lays #5800 one second later. Step through the journal to see #603 carry cutting #4135 to store 123 by 23:48. [Leave the ford unbridged](https://a-r-d.github.io/ant-game/?deep=city&unbuilt&start=1221&projects&pause) and the same leaf reaches the same store at 29:56. The east entrance opens at 21:53. Worker #5390 brings #8295 through it at 24:04.

| Seed 2027 at 30 minutes | Cuttings stored | Processed | Workers emerged |
| --- | ---: | ---: | ---: |
| East entrance, no bridge | 2,568 | 1,958 | 355 |
| East entrance and bridge | 2,695 | 2,051 | 359 |
| [Crosscut and bridge](https://a-r-d.github.io/ant-game/?deep=city&crosscut&projects&strata) | 2,691 | 2,071 | 344 |

The crosscut moves more leaves through the gardens by this point even though fewer adults have emerged. These are fixed-seed observations. The population count includes workers waiting or resting. At 21:40 the default settlement has 5,953 workers moving. The board and depth view sample the crowd for drawing. The simulation tracks each worker and load.

Run `node web/check-city.mjs --long` for the paid and unpaid controls and `node web/check-city-save.mjs --long` for legacy records and a replay during the flood.

## A city in motion

[Fly over Inga](https://a-r-d.github.io/ant-game/?deep=cistern&start=310&cinema) · [Watch the Piper rush](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&cinema&clean) · [Tour the crossing](https://a-r-d.github.io/ant-game/?deep=timber&start=1500&cinema)

[![Live colony tour at the start of a flight over Piper](../assets/scene/pulse-rush.jpg)](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&cinema&pause)

Choose **Live colony tour** in Explore or press **C**. The camera picks a known trail by actual moving traffic. It can descend toward individual workers, cut to the underground section, or catch a crew at the ford. In the collection expedition, the flight at 05:10 follows Inga. By 25:50, Piper has the traffic. Cold starts at later times can take a while as the colony grows.

Try **Pause → Next** at 25:50. Collector #17 is heading to garden 147. Follow a new adult’s first load, see a tender at work, and catch a leaf crossing the entrance. The next view shows all six shafts at that same second. With the clock running, different workers may catch the camera’s attention.

[![The same moment seen underground](../assets/scene/pulse-section.jpg)](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&strata&pause)

**H** or the top corner button hides captions and controls. The small remaining button restores them. **Stay here** ends the tour with the current subject selected. Press **Esc** for overview. Reduced motion keeps the flyover still. Without WebGL 2, the tour uses the cutaway and the depth view.

## Bridge the ford

[Meet the builders](https://a-r-d.github.io/ant-game/?deep=timber&start=1352&3d&pause) · [Watch the last twig go in](https://a-r-d.github.io/ant-game/?deep=timber&start=1549&3d) · [Wait for the flood to drain](https://a-r-d.github.io/ant-game/?deep=timber&unbuilt&start=1551&3d&pause)

Two lines of foragers are stranded on opposite banks of the Guava ford. On seed 1, rising water sends a crew of eight to a dozen loose twigs along the Piper trail. **Pause crew** suspends new assignments. Workers finish the pieces already promised. **Explore → Twig bridge** gets you back to construction, and **Return to the ford** tracks either queue.

| Six pieces at 23:07 | All twelve at 25:51 |
| --- | --- |
| [![Half-built crossing in the rain](../assets/scene/ford-half.jpg)](https://a-r-d.github.io/ant-game/?deep=timber&start=1387&3d&pause) | [![Both banks connected](../assets/scene/ford-whole.jpg)](https://a-r-d.github.io/ant-game/?deep=timber&start=1551&3d&pause) |

Builder #463 lifts twig #5111 at 22:36 and fits it at 22:52. Each delivery extends the usable construction front by seven units. The bark and green bindings are decorative. Each of the twelve crosspieces needs a distinct twig and a worker to carry it. #1591 fits the last piece at 25:51. The water is still high when the bridge opens to visitors and the 47 inbound and 51 outbound workers.

[![Workers waiting at the unfinished crossing in cutaway view](../assets/scene/ford-map.jpg)](https://a-r-d.github.io/ant-game/?deep=timber&start=1387&pause)

[![A forager on the new bridge](../assets/scene/ford-carrier.jpg)](https://a-r-d.github.io/ant-game/?deep=timber&start=1553&3d&pause)

One worker leaves each queue every second in arrival order. #685 takes cutting #4712 to store 42 at 29:53. Without a bridge, the same cutting gets there at 35:42. Outbound #641 keeps her claim and delivers to store 89 at 31:21 instead of 37:10. Both save 5:49. All 98 complete their assignments by 37:30. This crossing has no rival traffic yet.

## The east entrance

[Dig toward daylight](https://a-r-d.github.io/ant-game/?deep=east&start=392&3d&pause) · [Bring home a Cassia cutting](https://a-r-d.github.io/ant-game/?deep=east&start=1412&3d) · [Walk to the arch](https://a-r-d.github.io/ant-game/?deep=east&start=1412&walk=221&to=229&pause) · [Keep one gate](https://a-r-d.github.io/ant-game/?deep=east&single&start=1600&strata&pause)

[![The new opening under orange cups and rain](../assets/scene/east-entrance.jpg)](https://a-r-d.github.io/ant-game/?deep=east&start=1313&3d&pause)

On this seed 2027 expedition, the Inga report at 04:51 releases a crew from gallery 181. Digger #4158 reaches the face at 06:32. Follow soil #1513 to vault 185 at 07:03. **Pause dig** suspends new assignments and lets the current crew finish. The opening costs 54 soil deliveries. The route through it also requires a scout’s returned report from Cassia.

At 21:53, #5017 delivers the last load and opens the arch. Scouts and outbound foragers keep the established trails. When picking up a cutting on the Cassia branch, a worker compares both return distances to her reserved store. Earlier loads keep their routes. The two gates feed the same underground economy.

| Approaching from Cassia | Entering the shaft |
| --- | --- |
| [![Worker 1313 carries cutting 5787 through the rain](../assets/scene/east-trail.jpg)](https://a-r-d.github.io/ant-game/?deep=east&start=1412&3d&pause) | [![The same cutting beneath the eastern arch](../assets/scene/east-gate.jpg)](https://a-r-d.github.io/ant-game/?deep=east&start=1418&3d&pause) |

Worker #1313 picks up cutting #5787 at 22:24, crosses the eastern gate at 23:38, passes gallery 181 at 24:01 and deposits in store 192 at 24:57. Her trip from Cassia falls from 5,380 to 3,297 route units. By 26:40 the colony has delivered 2,233 cuttings against 2,177 with one gate. Ten deliveries used the new gate directly. Assigning a digging crew also changes which workers take the other jobs.

## Through the layers

[Watch the rain rush](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&strata) · [Inspect level six](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&strata=6&pause) · [Start small](https://a-r-d.github.io/ant-game/?deep=grove&strata)

[![Six shafts in section during the storm](../assets/scene/layers.jpg)](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&strata&pause)

Choose **Explore → Through the layers** in a deep expedition. The arrows step between depths. Tap the level name to fit the whole nest again. Drag to pan, pinch or scroll to zoom. Tap a chamber to enter it, or choose **Ride** to join a real worker on the selected level. **Overview** returns to the original cutaway. With WebGL 2 unavailable, rides and chamber visits open in that cutaway.

At 25:50 on the rain collection expedition, 6,042 active workers include 5,948 moving and 2,297 carrying something. These totals include the surface, which lies outside this underground view. Workers on ramps count toward the nearer level along their route. Each working chamber counts once. The first nine levels have twelve each, level ten has one and the deepest two are still to come. On level one, ride collector #1 carrying water #6779 to garden 159.

| Storm in portrait | From inside the colony |
| --- | --- |
| [![The colony and its roots](../assets/scene/layers-phone.jpg)](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&strata&pause) | [![Water on the move](../assets/scene/layers-ride.jpg)](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&id=1&3d&pause) |

The side view combines plan position and gallery slope, with extra horizontal compression on a phone. Packed chambers draw up to 96 inventory marks. Visit a chamber to read its stock. The view adds no workers or orders. Saving here restores the same expedition in overview.

## Piper highway

[Pick up the first load](https://a-r-d.github.io/ant-game/?deep=highway&start=55&3d&pause) · [Ride the cleared lane](https://a-r-d.github.io/ant-game/?deep=highway&start=242&3d&pause) · [Leave the litter in place](https://a-r-d.github.io/ant-game/?deep=highway&uncleared&start=614&overlook&pause)

[![Worker 661 loosening a curled fragment near the entrance](../assets/scene/piper-clear.jpg)](https://a-r-d.github.io/ant-game/?deep=highway&start=55&3d&pause)

Eight workers can clear the Piper trail in three stages. Each carries one fragment to a waste vault. Choose **Pause crew** to stop assigning new trips. Workers already on the job finish their deliveries. Each section widens and gains 35% walking speed only after its eighth fragment reaches a vault. Travel outside the cleared stretch stays at normal speed.

On seed 2027, follow #661 from the trail shoulder at 00:55 to vault 110 at 01:56. The first section opens at 03:22. Worker #2844 brings cutting #1297 down the faster section at 04:02 and delivers it to store 111 at 05:44. The last two sections open at 06:38 and 10:14. Use **Next stop** to follow those events.

| Same seed at 10:14 | |
| --- | --- |
| [![Uncleared Piper trail](../assets/scene/piper-before.jpg)](https://a-r-d.github.io/ant-game/?deep=highway&uncleared&start=614&overlook&pause) | [![Three cleared sections](../assets/scene/piper-after.jpg)](https://a-r-d.github.io/ant-game/?deep=highway&start=614&overlook&pause) |
| No crew | All 24 loads delivered |

At 25:50, workers have saved nearly five combined hours of walking on the improved trail. This sums the distance gained at each worker's normal pace. Other jobs compete for the same workers. The highway colony has stored 2,106 cuttings and raised 227 workers by then. Leaving the litter in place gives 2,127 deliveries and 233 births.

Long starting jumps now show the actual colony growing. **Enter now** pauses at the current second in overview and leaves the saved expedition alone.

## Two rain trails

[Look down on the Piper rush](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&overlook) · [Choose where to catch rain](https://a-r-d.github.io/ant-game/?deep=catchment&start=199&basins&pause) · [Meet collector #10](https://a-r-d.github.io/ant-game/?deep=catchment&start=1370&3d&pause) · [Join #4933 at the back of the line](https://a-r-d.github.io/ant-game/?deep=catchment&start=1636&id=4933&3d&pause)

**Trail overlook** takes a high, moving view of the entrance in WebGL 2. Drag to look around or tap any visible worker to follow her. **Explore → Trail overlook** brings the crowd back. Pausing stops the camera sweep. Reduced motion keeps the camera still. The viewpoint is temporary. A saved overlook resumes at the entrance. The cutaway and the full colony clock remain available without WebGL 2.

[![The surface rush seen from the trail overlook](../assets/scene/trail-overlook.jpg)](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&overlook)

**Two rain trails** keeps the same 2,400 places for water, divided between two 1,200-drop leaf cups. **Basins** lets you direct future rain to Piper, to Inga or equally to both. Until the colony gets a positive report from Inga, all the rain goes to Piper. The report comes back at 03:19 on seed 2027. Moving collection to a different stand leaves earlier reservations and queues in place. Each cup can serve up to five workers per second. The leading workers have to reach the rim first.

At 35:00 the same 7,464 drops of rain give these results with 3,000 collectors allowed.

| Rain allocation | Drops delivered | Overflow | Peak queue at Piper | Peak queue at Inga | Peak moving workers |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Piper only](https://a-r-d.github.io/ant-game/?deep=catchment&start=2100&split=0&basins&pause) | 2,288 | 3,632 | 406 | 0 | 5,808 |
| [Equal shares](https://a-r-d.github.io/ant-game/?deep=catchment&start=2100&basins&pause) | 3,130 | 1,579 | 83 | 92 | 5,974 |

Movement is sampled every ten seconds. The two queues peak at different times. At 27:16, #4933 joins 91 workers already waiting at Inga, with another 81 waiting at Piper. She lifts water #10247 at 27:35 and reaches garden 171 at 32:50. Queue positions can overlap in the longest lines. Service uses a separate ordered list at each cup.

The guide follows the first Inga assignment. Collector #10 joins the queue at 22:50, lifts water #5919 at 22:57 and delivers it to garden 9 at 27:33. Cutting #2840 uses the drop at 27:41. Tender #792 finishes at 27:56. The portion reaches the shelf at 28:47 and worker #4286 eats it at 32:08.

## Catch the rain

[Catch a drop at Piper](https://a-r-d.github.io/ant-game/?deep=cistern&start=1441&3d&pause) · [Ride with the crowd](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&3d&pause) · [See the whole colony](https://a-r-d.github.io/ant-game/?deep=cistern&start=1550&overview&pause) · [Choose a crew before the storm](https://a-r-d.github.io/ant-game/?deep=cistern&start=1200&water=0&watercrew&3d&pause)

Open **Colony expeditions → Catch the rain**. Set **Water crew** to Off, 600, 1,500 or 3,000. Only workers without another booking collect water. A worker must reserve a drop in the leaf cup at Piper and a place in one of the gardens. Switching the crew off leaves those promises intact. The violet rim shows the share already promised. The fill level follows the actual stock. Workers collect and deposit within each room’s footprint, so a worker can pick up a drop a few body lengths from its display cup.

On seed 2027 the rain starts at 20:20. Worker #218 gets the first assignment at 20:29. At 24:01 she picks up drop #6499. **Next stop** follows her to garden 3 at 26:58. The garden uses the drop on leaf #3318 at 27:06. Tender #1923 reaches the bed at 29:18 and finishes work at 29:27. Fruit ripens at 30:07 but waits until 32:28 for shelf space. Worker #1725 eats the portion at 34:53. The first assignment takes longer than some later ones. Worker #1243 gets drop #5784 home in time to feed #4156 at 27:15.

| Inside the rush | Waiting for shelf space |
| --- | --- |
| ![Collector 218 carrying water through a loaded gallery](../assets/scene/rain-carrier.jpg) | ![Ripe fungus on cutting 3318](../assets/scene/rain-bed.jpg) |

One drop can extend a productive bed by one harvest. It still needs a tender and can expire. The same storm that floods the ford sends 7,464 drops to Piper. With 3,000 collectors allowed, the cup catches 5,993, spills 1,471 and loses 1,098 unclaimed drops after the storm. Workers deliver all 4,895 claimed drops. After 90 minutes watered beds have produced 2,342 additional portions.

At 25:50, **5,948 workers are moving simultaneously**. That is the peak sampled every ten seconds. At 90 minutes, 3,421 of 6,272 active workers are moving. The storm creates a rush and has costs. At one hour collectors have helped the colony feed 1,224 more adult meals and 127 more brood meals than the control. More workers also finish their shifts and retire, leaving 6,145 active adults compared with 6,171 without collection. Long links replay from dawn and may take a minute or more.

## The crosscut

[At the dig face](https://a-r-d.github.io/ant-game/?deep=passage&start=431&3d&pause) · [Ride through the seam](https://a-r-d.github.io/ant-game/?deep=passage&start=1099&3d&pause) · [Walk from the garden](https://a-r-d.github.io/ant-game/?deep=passage&walk=84&to=122&start=954&pause) · [Leave the passage closed](https://a-r-d.github.io/ant-game/?deep=passage&closed&start=1211&overview&pause)

Open **Colony expeditions → The crosscut**. The two inner shafts have a long detour between them. On seed 2027, connecting garden 84 and waste vault 122 cuts the distance between them from 4,496 to 445 units. The crew works from the west. Agate becomes visible as the diggers expose the wall. The tint changes from teal to amber as you head east.

**Pause dig** stops new assignments. Everyone already booked finishes their load. The level twelve project and the crosscut share a crew priority, so release one to start the other. At 07:11, #1297 reaches the seam with 24 of 49 loads home. The last 25 are already assigned. At 15:54, #1817 deposits soil #3867 in vault 81 and the gallery opens. Trips in progress finish their current legs along the original paths. New assignments compare both directions through the shortcut with the old route.

**Next stop** follows the first loaded trip assigned to the shortcut. At 16:34 gardener #2818 lifts leaf #2431 from store 129. She enters the passage at 18:03, clears it at 18:35 and plants the leaf in garden 78 at 20:11. Her trip saves 1,023 units. Cleaner #2171 gets there first, carrying scrap #4561 straight from garden 84 to vault 122 at 17:09–17:31. By 20:11 workers have completed 101 crossings, 12 with cargo. Keeping the passage closed gives zero crossings while 18 ordinary openings and 1,677 leaf deliveries still go ahead.

| Exposing the wall | After breakthrough |
| --- | --- |
| ![Digger 1297 reaches agate](../assets/scene/crosscut-face.jpg) | ![Worker 2818 inside the new passage](../assets/scene/crosscut-leaf.jpg) |

**Walk across** starts a first-person walk in WebGL 2. The cutaway shows the same traffic and the atlas marks the passage in turquoise. Other seeds may connect different rooms. The crew skips a crosscut if no safe alignment fits.

## The fungus harvest

[Join the garden tender](https://a-r-d.github.io/ant-game/?deep=mature&start=105&3d&pause) · [Watch the fruit grow](https://a-r-d.github.io/ant-game/?deep=mature&start=113&3d) · [See the colony](https://a-r-d.github.io/ant-game/?deep=mature&start=1200&overview&pause) · [Turn off tending at dawn](https://a-r-d.github.io/ant-game/?deep=mature&tending=0&farm&pause)

Open **Colony expeditions → The fungus harvest**. This colony starts with 6,000 individual workers, staggered shifts, local dispatch, a courier limit of 96 and nursery relief at four. The workforce includes workers resting between assignments. A near-camera fade separates overlapping bodies and leaves each worker’s position and load unchanged.

At 01:45, #509 is tending leaf #45 on the far east bank of garden 200. **Next stop** moves the whole colony to each event. After eight ticks of tending, growth begins at 01:52. The golden heads become a portion on the shelf at 02:32. Nurse #323 collects portion #1860 at 08:19, reaches nursery 74 at 12:58 and deposits it. The brood eats it at 13:02. Another worker, #76, tends the same cutting for a second flush. That portion reaches nursery 201 and is eaten at 19:27.

| Tending a cutting | Fruit before harvest |
| --- | --- |
| ![A garden tender at work](../assets/scene/journey-harvest.jpg) | ![The same comb four seconds before harvest](../assets/scene/harvest-ripe.jpg) |

**Tending** sets a limit of zero, one or two additional portions per new cutting. Existing beds keep their orders. Each garden holds at most 32 live beds beside its shelves. An unclaimed round expires after 120 seconds. Every round requires an actual worker visit and a 40-second growth period. Ripe fruit waits if all 48 shelf places are occupied or promised. Once harvested, it can feed an adult directly or travel with a nurse. The original portion and scrap still count exactly once.

At 20:00 on seed 2027, 6,059 adults were active, 161 had emerged and workers had harvested 617 extra portions. Peak movement sampled every ten seconds was 2,899. After an hour with two harvests, 6,171 adults were active, compared with 5,811 in the same colony without tending. Large time jumps replay every second and may take minutes to load.

After three simulated hours, the same seed with tending had 6,494 active adults from 6,000 founders, 2,615 births and 2,121 retirements. Of those adults, 3,513 were moving. The ten-second samples peaked at 3,767 moving. Tenders added 17,965 portions. With tending off, 5,010 adults were active and the colony missed 77,007 nursery feeds compared with 41,177 with tending.

## Supply routes

[Compare a nurse’s route](https://a-r-d.github.io/ant-game/?deep=district&start=7&3d&routes&pause) · [Follow the first portion](https://a-r-d.github.io/ant-game/?deep=district&start=51&3d&pause) · [Try whole-trip dispatch](https://a-r-d.github.io/ant-game/?deep=district&dispatch=1&start=7&3d&routes&pause)

At 00:07 nurse #211 in room 204 has an assignment. The map in **Routes** shows the usual choice on that exact tick in orange. The green line takes her through garden 200 instead of 194, saving 366 units before she reaches nursery 195. She picks up portion #819 at 00:51 and deposits it at 01:48. It reaches the front of the meal queue at 10:17. The small locator follows her current leg in turquoise on approach and gold with cargo.

The guide remembers the first nurse whose assignment saved at least 300 units. Changing dispatch leaves that record and every existing reservation intact. **Whole trip** compares both walks, spare stock, destination capacity and hungry rooms. **Local first** tries to keep each indoor leg within 2,700 units. After 20 seconds without a match a worker can range farther. Triage and relief still have their own priorities. Food remains finite and surface assignments still need a report.

At three hours on seed 2027 with a 96-worker courier limit and nursery relief at four, the policies produce these results. Each link replays from dawn and may take several minutes to load.

| Policy | Active adults | Emerged | Cuttings delivered | Brood meals | Adult meals | Tired adults |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Usual](https://a-r-d.github.io/ant-game/?deep=district&dispatch=0&start=10800&overview&pause) | 2,628 | 1,108 | 18,252 | 9,003 | 9,094 | 960 |
| [Whole trip](https://a-r-d.github.io/ant-game/?deep=district&dispatch=1&start=10800&overview&pause) | 2,768 | 1,248 | 19,784 | 10,087 | 9,666 | 950 |
| [Local first](https://a-r-d.github.io/ant-game/?deep=district&start=10800&overview&pause) | 3,000 | 1,481 | 20,237 | 11,985 | 8,133 | 1,259 |

Of those 3,000 active adults, 2,479 are moving and 1,033 have cargo at 03:00:00. The 881 retirees are excluded from the active count. Local dispatch grew the largest colony here, while whole-trip dispatch fed more adults.

## The Taproot gallery

[Look up between the roots](https://a-r-d.github.io/ant-game/?deep=queen&root&3d&pause) · [Approach from gallery 73](https://a-r-d.github.io/ant-game/?deep=queen&walk=73&to=76&pause)

**Atlas → Root** selects the level-two junction of the inner west shaft. Walk there or visit directly. A split wood stem, dangling fibres and dew mark the fork to store 77 and garden 78. The root turns toward a clear bank on each layout. It never blocks a passage.

[![Taproot gallery at worker height](../assets/scene/taproot.jpg)](https://a-r-d.github.io/ant-game/?deep=queen&root&3d&pause)

## The queen’s couriers

[Follow #67 back](https://a-r-d.github.io/ant-game/?deep=shuttle&start=128&3d&pause) · [Collect another egg](https://a-r-d.github.io/ant-game/?deep=shuttle&start=204&3d&pause) · [Watch her delivery emerge](https://a-r-d.github.io/ant-game/?deep=shuttle&start=654&3d) · [Set a crew at dawn](https://a-r-d.github.io/ant-game/?deep=shuttle&3d&pause)

After delivering egg #50 in nursery 11, #67 walks back empty at 02:08. **Next stop** takes you to the queen at 03:17. She receives a new assignment at 03:18, lifts egg #1369 at 03:24 and returns to nursery 11 at 04:50. The brood receives a first meal at 08:45 and emerges after eight meals at 10:57 as worker #2488. These times use seed 2027, a return crew limit of 96 and nursery relief at four.

**Set crew** controls how many workers may walk back, wait at the clutch or carry a repeat assignment. They come from the existing workforce. A returnee can wait up to 48 seconds for an egg. Tap a **Ride** button to join an actual courier. Tap the story title to rejoin the first repeat assignment. Switching off returns preserves eggs in transit. Resting the queen stops new laying and leaves existing eggs available for pickup.

Compare the same colony after three simulated hours. Both runs completed 66 excavations. Returning couriers cleared the clutch faster, but the increased brood competed with workers for meals. Missed feeds count empty feeding intervals across all nurseries.

| Limit | Eggs laid | Emerged | Active workers | Brood in 576 cradles | Missed feeds | Adult meals |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Off](https://a-r-d.github.io/ant-game/?deep=shuttle&crew=0&start=10800&court&pause) | 1,071 | 1,045 | 2,569 | 26 | 35,770 | 9,977 |
| [96](https://a-r-d.github.io/ant-game/?deep=shuttle&crew=96&start=10800&court&pause) | 1,629 | 1,108 | 2,628 | 504 | 77,242 | 9,094 |

Long links replay from dawn. For a quick look at the underground changes, [join nurse #93 at 00:17](https://a-r-d.github.io/ant-game/?deep=queen&start=17&id=93&3d&pause). Low stone flakes surround the aisle and shadows now bend along the ramps. Mineral seams are visual landmarks and have no effect on travel.

| Garden 56 before | Same view with mineral bands |
| --- | --- |
| ![Previous gray floor](../assets/scene/comb-folded.jpg) | ![Exposed seams under the fungus beds](../assets/scene/comb-strata.jpg) |

## Nursery relief

[Take the first call](https://a-r-d.github.io/ant-game/?deep=balance&start=610&3d&pause) · [Choose at dawn](https://a-r-d.github.io/ant-game/?deep=balance&3d&pause) · [No relief crew](https://a-r-d.github.io/ant-game/?deep=balance&relief=0&start=1200&staff&pause) · [Four incoming](https://a-r-d.github.io/ant-game/?deep=balance&relief=4&start=1200&staff&pause)

At 10:10, a forager becomes a nurse. Use **Next stop** to follow #1382 from her call through garden 50 at 11:08 and on to nursery 183 at 18:56. Leave relief at four and one meal is already ahead of #3374. The brood eats hers at 19:01. Choose **Set relief → Off** at pickup and she still finishes the trip. This time the queue is clear and her portion goes first at 18:57.

**Set relief** chooses when hungry rooms call in extra help. A setting of four makes a room eligible with zero to three incoming meals, including regular nurses. Usual bookings can still exceed four. The colony weighs waiting time, incoming loads and occupied cradles, finds a nearby garden with food to spare, then calls a rested worker with a short estimated journey. Diggers stay on site. At most one extra job starts per second. Tap the waiting count to find the longest current wait.

At 20:00 on seed 2027 with automatic scouting, the four-portion setting made 38 calls, including 33 to workers outside nursing. Each missed feed counts one scheduled feeding at a nursery with brood and no food.

| From dawn | Longest wait | Missed feeds | Brood meals | Adult meals | Tired | Emerged |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Off | 06:28 | 3,713 | 1,124 | 229 | 1,164 | 130 |
| Four | 04:56 | 3,678 | 1,134 | 206 | 1,195 | 129 |

[Walk beside nurse #93](https://a-r-d.github.io/ant-game/?deep=queen&start=17&id=93&3d&pause) or [ride with #2213](https://a-r-d.github.io/ant-game/?deep=queen&start=53&id=2213&3d&pause). The folded combs, leaf layers and branching tips share the garden's actual stock placements. Individual tips are decorative.

| Garden 56 at 00:17 | Same nurse and stock, new beds |
| --- | --- |
| ![Previous fungus clusters](../assets/scene/comb-early.jpg) | ![Folded beds on chopped leaves](../assets/scene/comb-folded.jpg) |

## Choose a scout route

[Give an order](https://a-r-d.github.io/ant-game/?deep=paths&3d&pause) · [The private survey](https://a-r-d.github.io/ant-game/?deep=paths&via=217&start=117&3d&pause) · [Compare three older trails](https://a-r-d.github.io/ant-game/?deep=paths&start=1871&plan&3d&pause)

Choose **Via Piper**, then use **Next stop** to ride with #929. She surveys a stand at 01:57. Only when she returns at 02:44 does Guava appear on the map with 1,600 cuttings. Left to decide, the same ant takes the shorter trail from the entrance and reports 184 at Inga at 02:26. By 10:00 on seed 2027, 684 cuttings have reached stores via the first strategy and 183 via the second.

**Choose fork** sets one departure. A scout already in the field finishes her trip and an order expires if she clears the last unknown trail at that fork. Only known junctions compete. Each costs one point per ten units up the trail, rounded up, plus 150 points for a fresh report, dropping one every eight seconds. A reported flood closes the route until drainage and adds a penalty that fades by one every five seconds from 180. At 31:11 the older Guava fork beats the shorter Inga route, 188 to 216. Hidden yields have no vote. After exploration, new crops still need fresh reports.

[Stand beneath Guava](https://a-r-d.github.io/ant-game/?deep=queen&walk=220&start=700&pause). These matching views show the same 11:40 stock. The blossoms, speckled fruit and peeling bark identify the tree. Workers harvest leaves.

| Earlier canopy | Guava in bloom |
| --- | --- |
| ![Earlier view up the trunk](../assets/scene/guava-before.jpg) | ![White stamens and ripening fruit](../assets/scene/guava-bloom.jpg) |

## Two banks

[Join the queue](https://a-r-d.github.io/ant-game/?deep=ford&start=1340&line&3d&pause) · [The crossing closes](https://a-r-d.github.io/ant-game/?deep=ford&start=1266&id=685&3d) · [The first departure](https://a-r-d.github.io/ant-game/?deep=ford&start=1898&3d) · [The larger flood on seed 77](https://a-r-d.github.io/ant-game/?deep=ford&seed=77&start=1500&3d&line&pause)

[![Looking back from the rising water at returning leaf carriers](../assets/scene/bank-line.jpg)](https://a-r-d.github.io/ant-game/?deep=ford&start=1340&line&3d&pause)

**Close up** and **See line** change the 3D camera. **Outbound** and **Homebound** change which worker you follow. **Next stop** advances the whole colony. Choose **Stop here** to interrupt the wait. You can save and resume while a worker is stranded. The camera angle resets on reload.

On seed 1 the water rises at 20:20. Thirteen foragers are already in the stream at 21:10 and can complete their crossing. The others wait on their own bank. At peak, 47 carry leaves home and 51 have yet to cut their reserved leaves. New trips through the ford wait until both lines have emptied.

| Worker | First waits | Leaves bank | Cuts | Entrance | Delivery |
| --- | --- | --- | --- | --- | --- |
| [#685 homebound](https://a-r-d.github.io/ant-game/?deep=ford&start=1340&3d&pause) | 21:10 | 31:41 | #4712 at 20:51 | 32:41 | Store 42 at 35:42 |
| [#641 outbound](https://a-r-d.github.io/ant-game/?deep=ford&start=1340&outbound&3d&pause) | 21:11 | 31:41 | #8242 at 32:07 | 33:37 | Store 89 at 37:10 |

One worker from each side starts crossing per simulated second as water falls. Waiting workers keep their identities and bookings. The oldest arrivals leave first. Dense tails can overlap on very crowded trails. On seed 1 all 98 booked cuttings arrive exactly once by 43:19. Without the hold, #685's cutting reaches the same store at 25:12.

The storm reflects the canopy and darkens the soil along the waterline. Both frames below use the [same walking route](https://a-r-d.github.io/ant-game/?deep=rain&wild&walk=217&to=220&start=1264) at 21:17. This is an earlier expedition with the original worker rules.

| Original ford | Reflections and shallows |
| --- | --- |
| ![Original water bands](../assets/scene/ford-before.jpg) | ![The wet bank and canopy reflected between rain rings](../assets/scene/ford-after.jpg) |

Run `node web/check-crossing.mjs --long` for the two trips, queues, replay and control.

## Before the rain

[Play the challenge](https://a-r-d.github.io/ant-game/?deep=living). Can you open gallery 103 on the route to level twelve, keep 2,450 adults active and receive a positive Guava report by 20:00? Each goal opens a view of the work. Return through **Explore → Before the rain**. Use **+5 min** to check your orders or **To 20:00** to see the result. **Stop here** interrupts a long advance.

Choose how the crew digs, how meals are shared and when to send the next scout. Current trips keep their bookings. The queen, her couriers, the nurseries, retiring workers and returning foragers are all part of this colony. The clock keeps running after the challenge if you choose **Watch the colony**. The score stays fixed at 20:00 even on a replay from a later save. The rain starts at 20:20 and the ford closes at 21:10.

<details>
<summary>Results for seed 2027 and a way to meet all three goals</summary>

| Orders at the start | Gallery 103 | Active adults | Tired adults | Guava |
| --- | --- | ---: | ---: | --- |
| [Default](https://a-r-d.github.io/ant-game/?deep=living&start=1200) | Closed | 2,444 | 1,024 | Reported |
| [Level 12 route](https://a-r-d.github.io/ant-game/?deep=living&project&start=1200) | Open | 2,442 | 1,022 | Reported |
| [Level 12 route and brood reserve](https://a-r-d.github.io/ant-game/?deep=living&project&reserve&start=1200) | Open | 2,469 | 1,208 | Reported |

Reserving portions gives nurses first access to food for the brood. More workers emerge, and more adults wait for a meal. In a fourth run the queen rested for ten minutes, the crew dug toward level 12 and scouts waited for the last leaf. Exactly 2,450 workers were active with gallery 103 open, but there was no Guava report.

Run `node web/check-living.mjs --long` to reproduce all four outcomes and verify the deadline through a save after the flood.

</details>

## Changing shifts

[Meet the retiring digger](https://a-r-d.github.io/ant-game/?deep=renewal&start=47&3d&pause) · [Follow her replacement egg](https://a-r-d.github.io/ant-game/?deep=renewal&start=56&3d) · [The eighth meal](https://a-r-d.github.io/ant-game/?deep=renewal&start=438&3d) · [Ride home from Guava](https://a-r-d.github.io/ant-game/?deep=renewal&start=690&3d)

Digger #2400 finishes a final soil delivery to vault 203. Choose **Rest queen** at 00:47 to leave the vacancy unfilled. **Resume laying** allows new clutches. The oldest openings get the first eggs. Each needs a courier, an available place in a nursery and eight meals. Pausing laying leaves eggs already in development alone.

On the uninterrupted seed 2027 route, choose **Next stop** to follow egg #844 from the queen to courier #472 at 00:56. Watch her reach nursery 45 at 06:49. Worker #2461 emerges at 07:19. She inherits the digger's specialty and takes the available foraging job, carrying cutting #2976 from Guava at 11:30 to store 146 at 14:48.

Founders start at different points in an eight-hour work shift. This is a gameplay timescale. Workers finish a delivery before retiring. They remain visible in their chambers with their original IDs and leave the active roster. A successor receives a new ID. The other expeditions retain their previous workforce rules.

On seed 2027 at three hours the colony has 2,604 active adults, with 875 retired and 1,079 births. Of those births, 825 filled vacancies. Another 46 replacement eggs are in development and four openings await an egg. Run `node web/check-renewal.mjs --long` for the inventory and workforce checks. The expedition save stores the seed and orders, including when you rested the queen.

## Inga in bloom

[Look up from the trail](https://a-r-d.github.io/ant-game/?deep=queen&walk=218&start=300&pause) · [Ride with #1596](https://a-r-d.github.io/ant-game/?deep=queen&start=309&id=1596&3d&pause)

| Before | Paired leaflets, pollen and ribbed pods |
| --- | --- |
| ![Inga from the reported stand](../assets/scene/inga-before.jpg) | ![Inga with curved flowers and hanging pods at the same time](../assets/scene/inga-bloom.jpg) |

Both views show 145 remaining cuttings at 05:00. The flower brushes and pods are landmarks. Only leaves enter the food supply.

## Dig toward level 12

[Choose whether to prioritize](https://a-r-d.github.io/ant-game/?deep=works&pause) · [Join the first crew](https://a-r-d.github.io/ant-game/?deep=works&project&start=2&3d&pause) · [Ride the first garden cutting](https://a-r-d.github.io/ant-game/?deep=works&project&start=2701&3d&pause)

From the forest choose **Controls → Dig toward level 12**. Press **Prioritize** at the start to favor the inner west route to garden 108. **Next stop** follows the crew, the soil, each breakthrough and the new garden's first incoming load. The four bars count soil actually deposited. Tap the load count to find a digger at the current site. **Explore → Follow the excavation** returns to the guide after a detour.

Priority starts with crews within 1,400 route units of each approach, then includes more distant crews after three simulated minutes. It replaces any manual priority. **Release crew** lets ordinary assignments resume. Workers finish their existing bookings. Each passage opens on delivery of its last soil load. **Walk the galleries** can then take you inside.

| On seed 2027 | [Prioritize from the start](https://a-r-d.github.io/ant-game/?deep=works&project&start=2796&3d&pause) | [Ordinary assignments](https://a-r-d.github.io/ant-game/?deep=works&start=3914&3d&pause) |
| --- | --- | --- |
| Garden 108 opens | 44:50 | 01:02:13 |
| First leaf processed there | 46:36 | 01:05:14 |
| New rooms by 50:00 | 51 | 48 |
| Workers emerged by 50:00 | 304 | 323 |

Digger #99 takes soil #62 to vault 93 at 01:08. Another worker gets there first at 00:55. The route opens one gallery at a time at 01:29, 15:07 and 30:46. After the garden opens, #2229 picks up cutting #9783 in store 95 at 45:01. It becomes one fungus portion and one scrap at 46:36.

<img src="../assets/scene/new-comb.jpg" width="300" alt="First comb in the new level-twelve garden">

[Watch worker #1260](https://a-r-d.github.io/ant-game/?deep=queen&start=62&id=1260&3d&pause) on another work face at 01:02. The slate and ironstone bank follows actual excavation progress. A strike makes a temporary hollow at the jaws. The bank retreats when the soil reaches a vault.

| Before | After |
| --- | --- |
| ![Worker at the former rounded tunnel cap](../assets/scene/digold.jpg) | ![A hollow under the mineral seam](../assets/scene/dignew.jpg) |

Run `node web/check-works.mjs --long` for both policies, intermediate stops, soil bookkeeping and the independent cutting trace. The saved trip checks include live cargo before and after cancelling a priority.

## Walk the forest trails

[Walk out beneath the roots](https://a-r-d.github.io/ant-game/?deep=queen&walk=0&to=218&start=300) · [Look up into Inga](https://a-r-d.github.io/ant-game/?deep=queen&walk=218&start=300&pause) · [Reach the rising ford](https://a-r-d.github.io/ant-game/?deep=rain&wild&walk=217&to=220&start=1264)

[![The first three seconds on the trail from the entrance to Inga](../assets/scene/walk-inga.jpg)](https://a-r-d.github.io/ant-game/?deep=queen&walk=0&to=218&start=300)

Find a leaf carrier and tap her to ride along, or stay on foot. From Inga, open **Atlas**, select **Crystal** (Nursery 23) and choose **Walk to**. Follow the curve of the trail back under the arch and down to level eight. The colony keeps working. **Hold** stops the walk while the clock button pauses the colony.

The visitor knows the starting trail. Other routes appear after a scout reports. A familiar path stays on the map while the plant rests, but the next crop stays uncounted until another report. At the flooded ford, **Reverse** takes you back. Keep the clock running to wait for drainage. Water rising underfoot pushes the visitor back toward the nearer bank. Driftwood and curled leaves along the waterline are scenery.

Run `node web/check-trail-walk.mjs --long` for both banks, a mid-crossing flood, the return trip, scouting and drainage on seed 2027.

## Walk the galleries

[Walk to the crystal nursery](https://a-r-d.github.io/ant-game/?deep=queen&walk=22&to=23&start=86) · [Descend from the entrance](https://a-r-d.github.io/ant-game/?deep=queen&walk=0&to=23&start=600) · [Walk a mature colony](https://a-r-d.github.io/ant-game/?deep=range&giant&walk=34&to=1&start=5400)

Press **W** or choose **Explore → Walk the galleries**. Your view starts at an open room, an accessible stand or the entrance. Pick an exit and press **Walk**. Use **Atlas → Walk to** to cross several levels in one trip. The visitor follows the same bends and ramps the workers use. Newly excavated rooms become available as they open.

[<img src="../assets/scene/gallery-desktop.jpg" width="68%" alt="Looking down the passage from the level-eight junction">](https://a-r-d.github.io/ant-game/?deep=queen&walk=22&to=23&start=86) [<img src="../assets/scene/gallery-portrait.jpg" width="21%" alt="Holding position on the way to Nursery 23">](https://a-r-d.github.io/ant-game/?deep=queen&walk=22&to=23&start=86)

| To | Use |
| --- | --- |
| Look around and reset the view | Drag, then use the crosshair or **R** |
| Choose an exit | The passage list or left and right arrows |
| Start or continue | **Walk**, **Resume** or **W** |
| Stop to watch the traffic | **Hold** |
| Retrace the current passage | **Reverse** or **S** |
| Freeze the colony while walking | The clock button at the top |
| Follow a passing worker | Tap the ant |
| Return to the last room reached | **Leave** or **Esc** |
| Get a full map | **Overview** or **Home** |

The visitor is a camera. It claims no cargo, issues no work orders and adds no workers. The walk needs WebGL 2. Without it the opening room remains visible in the cutaway. The camera position along a passage is temporary. Leave the walk to save the expedition. Run `node web/check-walk.mjs` for the route, reversal, camera and excavation checks.

## Crystal nursery

[Ride with nurse #521](https://a-r-d.github.io/ant-game/?deep=queen&start=86&id=521&3d&pause) · [Visit Nursery 23](https://a-r-d.github.io/ant-game/?deep=queen&geode&start=45&3d&pause)

On the far west shaft, blue crystals mark the level-eight nursery. In a giant colony, choose **Atlas → Crystal → Visit**, then select 3D. The mineral seam is a landmark. The traffic and the food it carries belong to the active nursery. These frames show the same worker and fungus portion #602 at 01:26.

| Before | After |
| --- | --- |
| ![Worker 521 entering the nursery](../assets/scene/deep-bedbefore.jpg) | ![Worker 521 against the crystal seam](../assets/scene/deep-bedafter.jpg) |

<img src="../assets/scene/deep-seam.jpg" width="300" alt="Blue crystals and wet stone behind the nursery in portrait">

## Colony history

[Share all at 20:00](https://a-r-d.github.io/ant-game/?deep=sustain&history&start=1200&pause) · [Reserve four at 20:00](https://a-r-d.github.io/ant-game/?deep=sustain&reserve&history&start=1200&pause)

[<img src="../assets/scene/deep-chart-desktop.jpg" width="70%" alt="History after sharing portions for 20 minutes">](https://a-r-d.github.io/ant-game/?deep=sustain&history&start=1200&pause) [<img src="../assets/scene/deep-chart-portrait.jpg" width="21%" alt="History after holding four portions per garden">](https://a-r-d.github.io/ant-game/?deep=sustain&reserve&history&start=1200&pause)

In the worker meals expedition, choose **Atlas → History**. Slide through the last 20 completed minutes. The first three rows count workers and waiting nurseries at the end of each minute. The others count deliveries and meals during that minute. Each row scales independently. Moving the slider leaves the colony running. Pause before opening the atlas to inspect one instant.

The longest wait and garden choices always refer to the live colony. **Find on map** selects the waiting nursery. **Ride** follows an actual nurse with a portion headed there and stays disabled when none is on the way. On seed 2027 at 20:00, nurse #433 is carrying #5248 to Nursery 17 under sharing. With the reserve, nurse #959 is carrying #5748 to Nursery 98. Changing policy leaves both existing deliveries intact.

History rebuilds from the same simulated ticks and orders when you resume a save. Run `node web/check-history.mjs --long` for replay, rollover and same-second orders.

## Worker meals

[Follow a hungry worker](https://a-r-d.github.io/ant-game/?deep=sustain&start=43&3d&pause) · [See her eat](https://a-r-d.github.io/ant-game/?deep=sustain&start=108&3d&pause) · [Take her next cutting home](https://a-r-d.github.io/ant-game/?deep=sustain&start=730&3d)

From the forest choose **Controls → Feed the workers**. On seed 2027, worker #1097 books a portion in garden 165 at 00:43 and eats it at 01:47. Keep sharing food and use **Next stop** twice more to see her pick up Guava cutting #3318 at 12:10 and deliver it to store 117 at 14:38. **Explore → Follow the first meal trip** returns to this guide.

<img src="../assets/scene/worker-meal.jpg" width="300" alt="Worker 1097 eating in garden 165 after a trip down the east shaft">

A worker tires after 1,500 seconds of movement. Founders start at staggered points. A tired worker moves at 70% speed, finishes any booked work, then looks for a garden portion when free. If no meal is available she keeps working. The portion stays on the shelf until she reaches the garden. Her four resting ticks show the bite shrinking. Feeding happens at the chamber level, without routing to a specific pile. There is no adult death.

Choose **Reserve 4** to leave four unclaimed portions per garden for nurses, or **Share all** to make any free portion available. Both keep every existing booking. The same choice is in **Explore → Brood reserve**. Saves retain these orders and the worker's progress.

### Where does cutting 1023 go?

Open both links below and choose **Next stop** through processing. The same forager #121 harvests the same Piper cutting at 01:08 in each colony. Gardener #806 collects it from store 111 at 05:10. Changed traffic takes her to different gardens. Each garden uses its oldest portion first. **Scrap** follows the second product to compost.

| Seed 2027 | [Share all](https://a-r-d.github.io/ant-game/?deep=sustain&ration&start=68&pause) | [Reserve four](https://a-r-d.github.io/ant-game/?deep=sustain&reserve&ration&start=68&pause) |
| --- | --- | --- |
| Food from #1023 | Worker #772 eats in garden 119 at 09:06 | Nurse #80 delivers to nursery 126 and the brood eats at 10:38 |
| Adult meals by 20:00 | 313 | 93 |
| Brood meals | 1,132 | 1,288 |
| New workers including founding brood | 132 | 149 |
| Tired workers | 1,031 | 1,262 |

The [three-hour shared colony](https://a-r-d.github.io/ant-game/?deep=sustain&start=10800&overview&pause) takes time to simulate. It harvested 21,715 cuttings across the first crop and later harvests. Of 3,582 workers, 3,545 were moving at 03:00:00. Food is still finite. Run `node web/check-sustain.mjs --long` for the matched 20-minute controls and `node web/check-memory.mjs` for replay and old checkpoints.

## Under the brackets

[Ride beside the fallen wood](https://a-r-d.github.io/ant-game/?deep=grove&start=498&id=848&3d&pause) · [Scout beneath the canopy](https://a-r-d.github.io/ant-game/?deep=queen&start=121&id=929&3d&pause)

Forager #848 at 08:18 on the Inga trail, before and after the canopy and deadwood pass. The distant forest uses a painted procedural panorama. The nearer split branches, moss, shelf fungi and their porous undersides are 3D scenery. They leave clear routes for the ants and supply no food.

| Before | After |
| --- | --- |
| ![Inga trail before](../assets/scene/deep-beforewood.jpg) | ![Worker beside a fallen branch](../assets/scene/deep-wood.jpg) |

<img src="../assets/scene/deep-woodphone.jpg" width="300" alt="Scout 929 heading home past bracket fungi in portrait">

## Live colony tour

[Start in the queen’s chamber](https://a-r-d.github.io/ant-game/?deep=queen&cinema) · [Catch a convoy heading underground](https://a-r-d.github.io/ant-game/?deep=queen&cinema&start=600) · [Visit a mature colony](https://a-r-d.github.io/ant-game/?deep=range&giant&cinema&start=5400)

![Worker 1028 heading home at ten minutes](../assets/scene/live-convoy.jpg)

Press **C** or pick **Live colony tour** in Explore during an expedition. The camera chooses subjects from the current colony. At ten minutes in the queen scenario, look for #1028 bringing cutting #2149 through the arch. Use **Stay here** before the camera changes subjects to follow her the rest of the way.

**Pause** freezes the tour and the colony together. **Next** changes the shot even when paused. **Overview** returns to the map. Shots can briefly pass behind roots, walls or other ants. Reduced motion disables the camera arc and fades. Without WebGL 2 the tour follows the same subjects in the cutaway. Switching shots issues no orders and saves no progress.

<img src="../assets/scene/live-queen.jpg" width="300" alt="Queen’s chamber in the portrait tour">

## The queen’s nursery

[Meet the queen](https://a-r-d.github.io/ant-game/?deep=queen&3d&pause) · [Ride with courier #67](https://a-r-d.github.io/ant-game/?deep=queen&start=55&3d) · [See the new worker emerge](https://a-r-d.github.io/ant-game/?deep=queen&start=309&3d) · [Follow her first delivery](https://a-r-d.github.io/ant-game/?deep=queen&start=560&3d)

[<img src="../assets/scene/royal-clutch.jpg" width="68%" alt="Queen with her first four eggs">](https://a-r-d.github.io/ant-game/?deep=queen&start=8&3d&pause) [<img src="../assets/scene/royal-trip.jpg" width="21%" alt="Courier 67 carrying egg 50 in her jaws">](https://a-r-d.github.io/ant-game/?deep=queen&start=55&3d&pause)

Open **Controls → Follow the queen’s first egg** from the forest. Play for four seconds to watch the first clutch appear. Use **Next stop** to move between the courier, her destination and each feeding. Tap **Explore → Follow the first egg** to rejoin the guide after wandering. The queen lives in nursery 5. The three counters track eggs laid, eggs delivered and adults that emerged from those eggs. The 48 young already present at the start are counted separately.

[<img src="../assets/scene/royal-cradle.jpg" width="68%" alt="Egg 50 in the first cradle in nursery 11">](https://a-r-d.github.io/ant-game/?deep=queen&start=127&3d&pause) [<img src="../assets/scene/royal-larva.jpg" width="21%" alt="The same individual after seven meals">](https://a-r-d.github.io/ant-game/?deep=queen&start=165&3d&pause)

On seed 2027, courier #67 picks up egg #50 at 00:40 and delivers it to nursery 11 at 02:06. The oldest occupant takes the next meal. At 05:09, the eighth meal turns #50 into adult #2453. She takes a courier assignment at 07:49, picks up egg #1916 at 08:58 and delivers it to nursery 92 at 14:42.

Choose **Rest queen** to stop future clutches. Workers still deliver the eggs they have claimed and can collect those waiting. [Start with laying paused](https://a-r-d.github.io/ant-game/?deep=queen&rest&start=150&3d&pause) to see the founding brood mature, then choose **Resume eggs**. Laying needs space in the clutch. Delivery needs a place in a nursery. Maturation needs actual food. The eight-meal cycle compresses development and the nursery camera illustrates stages. The queen stays in one chamber. The earlier expeditions retain their original brood rules.

Run `node web/check-deep-queen.mjs` for the two trips, clutch slots, food and egg accounting, a paused queen and a colony without food. Run `node web/check-memory.mjs` for saves during both trips.

## Leaf season

[Watch Piper unfold](https://a-r-d.github.io/ant-game/?deep=range&season&piper&start=2150&3d) · [Follow the return scout](https://a-r-d.github.io/ant-game/?deep=range&season&piper&start=7280&3d&pause) · [Take the first new leaf home](https://a-r-d.github.io/ant-game/?deep=range&season&piper&start=7482&3d)

[<img width="68%" src="../assets/scene/piper-bud.jpg" alt="Folded copper leaves on Piper after a rest">](https://a-r-d.github.io/ant-game/?deep=range&season&piper&start=2157&3d&pause) [<img width="21%" src="../assets/scene/piper-phone.jpg" alt="Piper unfolding in portrait twenty seconds later">](https://a-r-d.github.io/ant-game/?deep=range&season&piper&start=2177&3d&pause)

Start with **Explore → Watch Piper unfold**. Play at 1× or 4× for the opening leaves. On seed 2027 the first crop clears the entrance at 05:57. At 35:57, a second crop appears. Copper, lime and rose blades unfold over 30 seconds and turn green over two minutes. The two cameras show the same crop. The old gate count remains visible. A field observation gives the player a view of the plant, while workers need a fresh report before they can claim any leaves.

**Next stop** advances the simulation to the next event. Reaching a new survey can take a while because scouts first explore all eleven stands. During a long wait, **Stop here** keeps the progress made so far. Choose **Explore → Follow Piper’s second harvest** to rejoin this trip even if another stand has attracted a scout. The second harvest stays in the journal when the third crop opens.

[![Worker 1329 carrying cutting 46741 at Piper](../assets/scene/piper-recut.jpg)](https://a-r-d.github.io/ant-game/?deep=range&season&piper&start=7482&3d&pause)

| Clock | Event on seed 2027 |
| --- | --- |
| 02:01:20 | Scout #1614 leaves to check Piper again |
| 02:02:41 | She surveys the leaves |
| 02:03:09 | She reports 48 cuttings at the entrance |
| 02:04:42 | Worker #1329 takes cutting #46741 |
| 02:05:07 | The same worker passes the entrance |
| 02:08:46 | She deposits #46741 in store 198, level six in the far east |

Each stand can produce up to three crops. Each rest starts when the final carrier crosses the entrance. After three hours, 22,222 cuttings have been taken, 22,044 have crossed the entrance and 21,674 have reached a store. The 17,100 opening cuttings plus 17,660 new pieces leave 12,538 on the plants. Workers have eaten into the second harvest while some earlier loads are still underground. The three-hour save limit still applies. Use `node web/check-season.mjs` for the small three-crop exhaustion test or add `--long` for the full tour with an in-flight save and resume.

## Wild colony

[Ride with #8](https://a-r-d.github.io/ant-game/?deep=range&wild&start=655&id=8&3d) · [Send the scout](https://a-r-d.github.io/ant-game/?deep=range&wild&start=390&3d&pause) · [Try the rainy season](https://a-r-d.github.io/ant-game/?deep=rain&wild&pause)

[<img src="../assets/scene/wild-shafts.jpg" width="68%" alt="Winding underground branches and a leaf trail through the entrance">](https://a-r-d.github.io/ant-game/?deep=range&wild&start=3000&overview&pause) [<img src="../assets/scene/wild-ride.jpg" width="21%" alt="Forager 8 in the Guava procession">](https://a-r-d.github.io/ant-game/?deep=range&wild&start=655&id=8&3d&pause)

From **Explore**, choose **Scout the wild colony**. Seed 2027 starts this ride with scout #6 on her way to Guava. Press **Next stop** to see her survey the stand and return at 09:33. Workers can claim leaves only after that report. Worker #8 takes the first cutting, #2281, at 10:21, crosses the entrance at 11:12 and deposits it in store 2 at 13:31. Follow the cutting through garden 9 and the food queue to see a meal eaten in nursery 11 at 19:17.

The wild colony has six winding shafts. The shape, length and bends of the galleries vary by seed. Every worker travels the curves drawn on the map. Change **Explore → Scout early** to choose between starting the next search when the supply runs low and waiting for the last load to cross the entrance. Toggling the policy leaves existing claims and trips intact. **Hold scout** pauses automatic dispatch under either policy. Both settings survive a save.

[![Scout early at fifteen minutes](../assets/scene/wild-early.jpg)](https://a-r-d.github.io/ant-game/?deep=range&wild&start=900&pause&overview)
[![Wait for the last load at fifteen minutes](../assets/scene/wild-late.jpg)](https://a-r-d.github.io/ant-game/?deep=range&wild&late&start=900&pause&overview)

Compare the same 15 minutes [scouting early](https://a-r-d.github.io/ant-game/?deep=range&wild&start=900&pause&overview) and [waiting](https://a-r-d.github.io/ant-game/?deep=range&wild&late&start=900&pause&overview). At 15 minutes, 2,443 workers are moving under the early policy and 598 under the late policy. Both start with the same 17,100 cuttings. **Free** counts unclaimed pieces at reported stands. Early scouts leave when that count falls to 15% or less of the original capacity of stands that still offer pieces, or when every known piece is claimed. The last carrier still reports exhaustion at the gate.

After 30 minutes on this seed, early scouting delivered 3,227 cuttings and fed 2,584 meals. Waiting delivered 432 and fed 1,233. Earlier discovery can also use up finite stock sooner. Run `node web/check-relay.mjs` for the paired simulation and flooded crossing controls, and `node web/check-wild-layout.mjs --long` for 132 layouts.

### A clearer view through the crowd

[<img src="../assets/scene/crowded.jpg" width="48%" alt="Store 111 before camera clearance">](https://github.com/a-r-d/ant-game/tree/425036472914f987812fa2923c329fe000701ea9) [<img src="../assets/scene/scout.jpg" width="48%" alt="Scout 6 leaving the same store with foreground objects faded">](https://a-r-d.github.io/ant-game/?deep=range&wild&start=390&3d&pause)

[Ride with scout #6](https://a-r-d.github.io/ant-game/?deep=range&wild&start=390&3d&pause). Both frames show 06:30 in the same seed. On the right, the worker camera fades nearby bodies, cargo and chamber furnishings that would hide the worker or her cutting. The simulation still tracks every worker, reservation and stored leaf. Select the room itself to see its furnishings without the follow camera's fade. Run `node web/check-clearance.mjs` to check the sightlines.

## Giant colony

[Begin at Piper](https://a-r-d.github.io/ant-game/?deep=range&giant&overview&pause) · [Ride to level 12](https://a-r-d.github.io/ant-game/?deep=range&giant&start=3418&id=2421&3d) · [Jump to all 144 rooms in use](https://a-r-d.github.io/ant-game/?deep=range&giant&start=5400&overview&pause) · [See the full population](https://a-r-d.github.io/ant-game/?deep=range&giant&start=10800&overview&pause)

[![Three hours into the giant expedition](../assets/scene/giant-nest.jpg)](https://a-r-d.github.io/ant-game/?deep=range&giant&start=10800&overview&pause)

From the forest choose **Controls → Visit all twelve levels**. For a quick start use **Begin at Piper** above. Later links grow the whole colony from seed 2027 on your device and can take a while. In **Overview**, try the **Atlas** to find a chamber and ride with an incoming worker. Press **Esc** for the big picture again.

[<img src="../assets/scene/giant-quartz.jpg" width="68%" alt="Worker 2421 carrying a leaf beside the quartz seam">](https://a-r-d.github.io/ant-game/?deep=range&giant&start=3418&id=2421&3d&pause) [<img src="../assets/scene/giant-phone.jpg" width="21%" alt="Portrait view of the same worker on level twelve">](https://a-r-d.github.io/ant-game/?deep=range&giant&start=3418&id=2421&3d&pause)

Follow #2421, born in the nest, through the blue mineral seam. At 56:58 she carries leaf #8913 from store 141. At 57:23 she delivers it to garden 143, opened only 42 seconds earlier. The quartz is scenery. Digging, routes, loads and delivery counts come from the simulation.

The six shafts start with 2,400 workers and 96 working chambers. Workers open another 18 junctions and 48 chambers. At 90 minutes every one of the 144 stores, gardens, nurseries and waste rooms has received a delivery. The ordinary eight-level range has 1,663 workers at that point. The giant colony has 3,055, with 3,032 moving.

At three hours the giant colony has 4,128 workers, 4,019 moving and 2,827 carrying cargo. The eleven stands have yielded 16,423 of 17,100 cuttings. Workers have deposited 14,561 and brood have eaten 14,305 meals. Food eventually runs out. Workers do not die. Counts include off-camera workers and the overview simplifies distant ants. Save before passing the three-hour replay limit. Add `&giant` to either range or rain to use this larger map. Run `node web/check-giant.mjs --long` to compare both sizes through three hours.

## Field atlas

[Open at the first Guava cutting](https://a-r-d.github.io/ant-game/?deep=range&start=1501&pause&atlas) · [Explore the full network](https://a-r-d.github.io/ant-game/?deep=range&start=7200&pause&atlas) · [Watch supplies in the rain](https://a-r-d.github.io/ant-game/?deep=rain&start=1424&pause&atlas)

[<img src="../assets/scene/field-atlas.jpg" width="68%" alt="Explore known trails, stocks and incoming deliveries">](https://a-r-d.github.io/ant-game/?deep=range&start=1501&pause&atlas) [<img src="../assets/scene/pocket-atlas.jpg" width="21%" alt="Portrait atlas after the blocked crossing">](https://a-r-d.github.io/ant-game/?deep=rain&start=1424&pause&atlas)

From the forest, open **Controls → Open the colony atlas**. In any expedition, tap the folded map or press **A**. The atlas shares the expedition clock. Open it while paused to inspect a single moment. While running, the map updates each simulated second as workers deliver cargo, new chambers open and scouts report.

- Tap a chamber, cycle through a type or choose a destination from the list. The lit path leads back to the entrance. A chamber’s number is its current stock. Green dots are loaded leaf carriers. A red dot marks a nursery still waiting after missing a meal.
- Select **Visit** to go there. **Ride** follows a worker carrying a delivery to the chamber or a cutting back from a stand. If nobody is carrying a load on that route, the button stays disabled. Tap **3D** to move to worker height.
- Tap the leaf counter for the next room expecting a cutting. At 25:01 in the dry forest, Guava and store 14 both lead to worker #594 with leaf #2112.
- With the map focused, use the arrows to preview neighboring rooms, **Home** to select the entrance and **Enter** to visit. **Esc** closes the atlas. Press it again to return to the overview.

## Who gets the next meal?

[Turn on triage in the dry forest](https://a-r-d.github.io/ant-game/?deep=range&start=500&pause) · [Follow the nurse](https://a-r-d.github.io/ant-game/?deep=range&care&start=554&3d) · [Visit Nursery 84](https://a-r-d.github.io/ant-game/?deep=range&care&start=650&3d&pause)

In Forest range or Rainy season, open **Explore → Nursery triage**. With the colony paused at 08:20, choose **Turn on** and then **Next stop**. Triage can redirect new bookings toward brood that missed a meal. It weighs the wait, brood space, promised deliveries and travel time. Existing trips keep both endpoints. Turn it off to resume ordinary dispatch. The colony starts with triage off unless the link includes `care`.

[<img src="../assets/scene/relief-nurse.jpg" width="66%" alt="Nurse 1028 collecting portion 1062">](https://a-r-d.github.io/ant-game/?deep=range&care&start=554&3d&pause) [<img src="../assets/scene/brood-meals.jpg" width="20%" alt="Two meals in nursery 84, four seconds before the older meal is eaten">](https://a-r-d.github.io/ant-game/?deep=range&care&start=650&3d&pause)

Golden clusters beside the brood show stored meals. Larvae reach after a missed feeding. In the cutaway, an amber ring marks a waiting nursery and turns orange at two minutes. Tap the waiting count to visit the longest wait. **Explore → Follow first relief trip** returns to the first changed booking.

On seed 2027, nurse #1028 collects portion #1062 from garden 77 at 09:14. Without triage she deposits it in Nursery 78 at 10:01. With triage she reaches Nursery 84 at 10:50. One older portion is eaten at 10:52 in both runs. The tracked portion goes next, bringing that nursery’s 40th feeding forward from 11:28 to 10:56. Feeding attribution uses the oldest portion first.

| Dry forest at two hours | Standard | Triage from 08:20 |
| --- | ---: | ---: |
| Longest wait after a missed feeding | 536 s | 336 s |
| Meals eaten | 5,634 | 5,603 |
| Workers emerged | 698 | 693 |

On this seed the worst shortage eases, at the cost of fewer meals overall. A nursery with no brood awaiting its first provision does not count as hungry. These are accelerated simulation outcomes. Run `node web/check-care.mjs` for the matched 40-minute experiment and a mid-trip policy change in the rain.

## The flooded ford

[Approach with scout #594](https://a-r-d.github.io/ant-game/?deep=rain&start=1383&3d) · [Pause at the ford](https://a-r-d.github.io/ant-game/?deep=rain&start=1387&3d&pause) · [Watch #531 retry](https://a-r-d.github.io/ant-game/?deep=rain&start=2152&3d)

| Dry forest, 23:07 | Rainy season, 23:07 |
| --- | --- |
| [![Scout continuing towards Guava](../assets/scene/ford-dry.jpg)](https://a-r-d.github.io/ant-game/?deep=range&start=1387&3d&pause) | [![Scout stopped at high water](../assets/scene/ford-storm.jpg)](https://a-r-d.github.io/ant-game/?deep=rain&start=1387&3d&pause) |

In dry weather #594 surveys Guava, comes home and takes the first cutting. In the rainy season, the same worker on the same seed meets a flooded trail. She stops at the bank, turns over four seconds and walks back through Piper. Choose **Next stop** to follow her report.

| Seed 2027 | What the colony knows |
| --- | --- |
| 23:44 | #594 reports the ford blocked. Guava’s yield is still unknown. |
| 23:45 | #119 sets out for Cassia. |
| 29:01 | #119 reports 704 cuttings. Carriers can now book trips. |
| 32:30 | The ford has drained. The colony is still harvesting Cassia. |
| 35:52 | #531 takes the Guava trail. |
| 39:59 | #531 reports all 640 Guava cuttings. |

Rain changes access. The 11 stands still supply exactly 6,896 pieces. **Hold scout** suspends new searches. The colony still honors existing reservations. The rain follows one timed rise and fall in this expedition. Ripples and splashes use the same water level, with procedural reflections.

Run `node web/check-monsoon.mjs` to compare the dry crossing, a held search and a late closure with loads already promised. The wet run checks every tick for three simulated hours.

## Beyond the grove

[Start at Piper](https://a-r-d.github.io/ant-game/?deep=range&pause) · [Meet the fourth stand’s scout](https://a-r-d.github.io/ant-game/?deep=range&start=1274&pause) · [See all eleven trails](https://a-r-d.github.io/ant-game/?deep=range&start=7200&overview&pause)

Follow the last loads through a stand that’s already bare. Depleted plants can still be junctions. From Cacao the routes branch to Fig and Cecropia, then from Cecropia to Kapok. A scout must bring a count to the entrance before the colony can put a new stand on its map or book carriers. The 11 stands supply 6,896 cuttings in total. They never refill.

[![The first load from Guava](../assets/scene/guava-trail.jpg)](https://a-r-d.github.io/ant-game/?deep=range&start=1501&3d)

On seed 2027 with no orders, scout #594 leaves at 21:14 and surveys Guava at 23:21. At 24:11 she returns with a report of 640 cuttings. She goes right back out as a forager, takes leaf #2112 at 25:01, reaches the entrance at 25:55 and delivers to store 14 at 28:28. The attributed meal feeds Nursery 11 at 33:29.

Choose **Follow the frontier** to leave the cutting and see the latest discovery. **Next stop** follows the colony through scouting, harvest, the first deposit and depletion. Tap **Trace Guava** to return to the cutting’s current stage. **Hold scout** delays future dispatches while existing loads keep moving. **Send scout** or **Auto scout** restores automatic searches. Try [holding the first search](https://a-r-d.github.io/ant-game/?deep=range&manual&start=500&pause).

[![Eleven stands, eight levels and 1,898 workers](../assets/scene/forest-range.jpg)](https://a-r-d.github.io/ant-game/?deep=range&start=7200&overview&pause)

At [two simulated hours](https://a-r-d.github.io/ant-game/?deep=range&start=7200&overview&pause), 1,837 of 1,898 workers are moving and 763 have cargo. The colony has dug 32 new spaces, carried 1,160 soil loads, harvested 6,122 cuttings and delivered 5,872. The other 250 are still in transit. The last stand has 774 pieces left. The final leaf crosses the entrance at 2:08:31. As the stores run out the workforce reaches its cap of 1,968 and falls idle. There’s no worker death or spontaneous new food.

Forest range supports [resuming](https://a-r-d.github.io/ant-game/?deep=resume) through three simulated hours. Opening late links replays from the seed and can take a while. Run `node web/check-deep-range.mjs` for the full 9,800-second stock, transport and brood audit.

## Down the west ramp

[Ride behind #44 at the crest](https://a-r-d.github.io/ant-game/?deep=ant&id=44&start=72&3d) · [Enter garden 3](https://a-r-d.github.io/ant-game/?deep=room&id=3&start=145&3d) · [See the brood beds](https://a-r-d.github.io/ant-game/?deep=room&id=84&start=145&3d)

Watch the worker on the left disappear over the lip. Then follow #44 downhill with leaf #1233. At 02:23 she delivers it to store 14. The worn floor, ceiling, ants, loads, shadows and picking all use the same slope, easing into a landing every 25 worker lengths. Each descent drops about four body lengths with a maximum grade of 30%. The cutaway still shows the route in plan. Elevation changes the view and keeps the original trip timings. Carrying uphill costs no extra energy.

| Previous floor and chamber meshes (ce63eae) | Graded galleries and working beds |
| --- | --- |
| ![West gallery with a flat floor](../assets/scene/flat-slope.jpg) | ![Same forager at the lip of a ramp](../assets/scene/ramp-slope.jpg) |
| ![Garden at 02:25](../assets/scene/flat-garden.jpg) | ![Folds and pale feeding tips on live combs](../assets/scene/ramp-garden.jpg) |

The matched garden views show the same 25 fungus portions and 13 scraps. Look for torn leaf veins in the waste, and bristles and woven fibres around the brood. Individual buds and fibres are scenery. Inventory still determines which piles appear.

## From pupa to forager

[Watch the nursery in 3D](https://a-r-d.github.io/ant-game/?deep=emerge&3d&pause) · [Start just before dispatch](https://a-r-d.github.io/ant-game/?deep=emerge&start=907&3d) · [Ride the first cutting](https://a-r-d.github.io/ant-game/?deep=emerge&start=1096&3d)

[<img src="../assets/scene/pupal-skin.jpg" width="66%" alt="Worker 1210 inside the splitting pupal skin in Nursery 84">](https://a-r-d.github.io/ant-game/?deep=emerge&3d&pause) [<img src="../assets/scene/new-worker.jpg" width="20%" alt="The newly emerged pale worker four seconds later">](https://a-r-d.github.io/ant-game/?deep=emerge&3d&start=36&pause)

Press play at 1×. At 00:32 a brood unit in Nursery 84 becomes worker #1210. Her legs and antennae unfold during the four seconds before she can work. Her cuticle darkens over the next minute and a half. Those visual timings are compressed for play. You can see the same changes in other young workers across the deep nest.

Select **Next stop** when she’s waiting. The whole colony advances until the next event. This guided run uses the ordinary surface expedition on seed 2027 with automatic scouts and fixed excavation orders. You can roam freely, save and resume, or tap the story to rejoin the trip. Choose the regular grove to give orders yourself.

| Clock | What to look for |
| --- | --- |
| 15:12 | The Cacao report creates her first job. |
| 18:16 | She picks up cutting #1727. |
| 19:19 | She crosses the gate carrying the same leaf. |
| 20:54 | She deposits it in store 75. |
| 25:09 | Gardener #458 processes it in garden 83. Switch between Food and Scrap. |
| 29:26 | The scrap becomes compost in midden 86. |
| 30:40 | The meal is eaten in Nursery 84, where she emerged. |

The leaf has its own serial. After processing, the guide attributes pooled food and scrap in oldest-first order. Nurse #470 carries portion #2413 back to the nursery. The colony makes no special effort to send it home.

## Which trail first?

[Decide at the end of the Piper harvest](https://a-r-d.github.io/ant-game/?deep=fork&start=217&pause) · [Start with Cacao selected](https://a-r-d.github.io/ant-game/?deep=fork&route=cacao&start=217&pause) · [Ride back from Cacao in 3D](https://a-r-d.github.io/ant-game/?deep=fork&route=cacao&start=509&3d)

[<img src="../assets/scene/scout-choice.jpg" width="270" alt="Choose Inga or Cacao while three loads remain outside">](https://a-r-d.github.io/ant-game/?deep=fork&start=217&pause)

Tap a route on the small map or choose its name. The numbers are approximate trail lengths in worker bodies. You can change the selection until the scout sets out. Use **Next stop** to move to each real event. A scout can return empty. Her report sends another worker down the other trail. Food and scrap follow the first successful cutting, even if a second search is still in progress.

On seed 2027 three Piper cuttings are still outside when you make the decision. The final load crosses the gate at 04:12. The two possible searches then play out differently.

| First choice | First report | Cacao report | First Cacao cutting | Meal from that cutting |
| --- | --- | --- | --- | --- |
| Inga | Empty at 06:51 | 179 at 12:15 | #1329 at 13:28 | Nursery 11 at 24:57 |
| Cacao | 179 at 07:28 | 179 at 07:28 | #1009 at 08:24 | Nursery 62 at 15:10 |

On [seed 2026](https://a-r-d.github.io/ant-game/?deep=fork&seed=2026&route=cacao&pause) Cacao is empty. On [seed 2028](https://a-r-d.github.io/ant-game/?deep=fork&seed=2028&pause) both plants have stock. The seed fixes the yields, so waiting longer never creates food. At least one of the two routes has a viable stand. Before the survey the distant crowns are placeholders. Workers can book trips only once the scout brings the count home.

`node web/check-fork.mjs` compares search order, empty reports, real bookings, the delivery chain and meal times. `node web/check-memory.mjs` also reloads an earlier expedition save and validates the new route orders.

## Save an expedition

Choose **Explore → Save expedition** to record a checkpoint in this browser. **Resume saved trip** opens it paused. You can also [return to your checkpoint](https://a-r-d.github.io/ant-game/?deep=resume) directly. Saving again asks before replacing the one expedition slot. The creek’s free-play slot stays separate.

Try [holding the scout](https://a-r-d.github.io/ant-game/?deep=grove&manual&start=500&pause), sending her, then advancing four stops and saving the first Inga carrier. Resume and choose **Next stop**. The same worker should cross the gate with the same leaf. The saved choice of food or scrap, selected worker or chamber, camera mode and excavation orders survive a reload. A freely panned view returns to the overview. The precise orbit, zoom, playback speed and partial second are not saved.

The checkpoint stores the seed and timed player orders. A progress bar shows the replay while the game checks that inventories, assignments, reports and cutting history match. A damaged or incompatible checkpoint is left in place. The limit is 512 successful orders and two simulated hours, or three hours in Forest range. The game continues beyond those limits, but a later checkpoint cannot replace the earlier one. Clearing browser storage removes local saves. Run `node web/check-memory.mjs` to test replay and rejection of invalid checkpoints.

## Beyond the entrance

[Start at Piper](https://a-r-d.github.io/ant-game/?deep=grove&pause) · [Join the scout](https://a-r-d.github.io/ant-game/?deep=grove&start=367&pause) · [Pick up the first Inga cutting](https://a-r-d.github.io/ant-game/?deep=grove&start=476&pause) · [Descend in 3D](https://a-r-d.github.io/ant-game/?deep=grove&start=570&3d)

[![Scout 616 surveys Inga before the colony learns of the stand](../assets/scene/inga-scout.jpg)](https://a-r-d.github.io/ant-game/?deep=grove&start=367&pause)

This optional expedition starts before any harvest, with two leaves in each of ten stores. **Next stop** advances the whole colony to an event and pauses. Play through a leg to stay on the worker as she moves. Tap the supply line to visit the active stand or scout. Tap the card title to rejoin the tour.

1. Piper has 24 cuttings. At 03:37 the plant is bare, but three loads are still on the trail. At 04:12 the final carrier crosses the entrance and the colony can send a scout.
2. Scout #616 reaches Inga at 06:07. Only her return at 06:51 unlocks the 92 cuttings there. The map records reported plants. You can see the landscape before the colony learns about it.
3. At 07:56 forager #1089 takes cutting #981. She crosses the entrance at 08:39 and delivers it to store 81 at 10:45. Gardener #1051 collects that same cutting at 13:17 and processes it in garden 83 at 14:03.
4. **Food** follows the oldest-first portion to nursery 84. **Scrap** follows the waste to vault 86. While that happens another scout reports Cacao at 15:12, adding 164 available cuttings. All three plants stay depleted once stripped.

[Hold scouting until 08:20](https://a-r-d.github.io/ant-game/?deep=grove&manual&start=500&pause). All 24 Piper loads have arrived, and no workers are harvesting. Choose **Send scout**, then **Next stop**. Later searches run automatically. Dispatch time changes which workers are available, so the numbers above describe the default run only.

Both cameras follow workers across the surface and below. Press **V** or use the **3D** and **2D** controls to change perspective. Foliage shows the remaining fraction in 24 steps. Counts and assignments are exact. The original grove follows a fixed search order. The optional trail choice changes it. There is no regrowth or off-map resupply.

Run `node web/check-grove.mjs` for a 35-minute inventory and cargo audit, an independent run without the tracker, and a control that holds back the first scout. On seed 2027 the last of 300 leaves, including the 20 already in storage, is processed at 31:15.

## Under the root arch

[Ride the full approach](https://a-r-d.github.io/ant-game/?deep=grove&start=480&3d) · [Pause at the arch](https://a-r-d.github.io/ant-game/?deep=grove&start=513&3d&pause) · [Cross the threshold](https://a-r-d.github.io/ant-game/?deep=grove&start=515&3d&pause)

Stay on #1089 at 1× through the entrance. Drag to orbit. The trail darkens under the roots before the colony counts leaf #981 at 08:39. She turns east and keeps the same cutting until she deposits it at 10:45. If you change subjects, tap the cutting card to return to its latest handoff.

These are matched views from the previous build (`764a0fa`) and the 3D journey, at the same seed, viewport and second. The older build fell back to the cutaway above ground.

| 08:00 · leaving Inga | 08:00 · among the leaves |
| --- | --- |
| [<img src="../assets/scene/inga-before.jpg" width="265" alt="Cutaway at 480 seconds">](https://a-r-d.github.io/ant-game/?deep=grove&start=480&pause) | [<img src="../assets/scene/inga-ride.jpg" width="265" alt="Worker height at 480 seconds">](https://a-r-d.github.io/ant-game/?deep=grove&start=480&3d&pause) |

[![Above the entrance, 08:33](../assets/scene/arch-before.jpg)](https://a-r-d.github.io/ant-game/?deep=grove&start=513&pause)

[![Through the same entrance at worker height, 08:33](../assets/scene/root-arch.jpg)](https://a-r-d.github.io/ant-game/?deep=grove&start=513&3d&pause)

The world uses one route network, clock and group of workers. The canopy and cave share a depth buffer. The surface meets a level entrance. Beyond the roots, the floor drops toward eight landings. Nearby leaves and nestmates can be hidden to clear the view. Wet patches, dew and litter are scenery. Plant fullness reflects real stock.

Run `node web/check-bridge.mjs` to follow the scout both ways, follow the carrier to deposit, and compare with a simulation running without a camera.

## At worker height

[Walk the east gallery](https://a-r-d.github.io/ant-game/?deep=ant&id=81&start=350&3d) · [Turn beneath a root](https://a-r-d.github.io/ant-game/?deep=ant&id=44&start=85&3d) · [Watch the nursery](https://a-r-d.github.io/ant-game/?deep=room&id=5&3d)

[![The warm banks of fungus garden 83](../assets/scene/amber-garden.jpg)](https://a-r-d.github.io/ant-game/?deep=room&id=83&3d)

[<img src="../assets/scene/below-the-roots.jpg" alt="A worker carrying a cutting around a root-lined bend" width="300">](https://a-r-d.github.io/ant-game/?deep=ant&id=44&start=85&3d)

Choose **3D** or press **V** to descend. Drag to orbit, pinch or scroll to zoom, and tap a visible worker to switch subjects. **Explore** jumps to another active chamber or worker. **2D** preserves the selection, and **Overview** steps back to all four shafts. A link with `&pause` starts on a still frame.

The WebGL 2 camera uses the same workers and clock as the cutaway. It joins the excavated paths into vaults on demand. Depth on the map changes the soil from warm clay to cool rock. The local 3D floor is level. A few nestmates near the camera are hidden to keep the subject visible. The four leaf meshes use the existing animated jaw socket. The queen and root droplets are scenery. If WebGL 2 is unavailable the cutaway remains playable.

## Three things to try

1. [Follow leaf #1233](https://a-r-d.github.io/ant-game/?deep=ant&id=44&pause). Choose 4×. Forager #44 threads five levels and deposits the cutting at store 14 at 02:23. [Skip to the last bend](https://a-r-d.github.io/ant-game/?deep=ant&id=44&start=130). The camera stays with the worker when she takes her next job.
2. [Give vault 41 priority](https://a-r-d.github.io/ant-game/?deep=room&id=41&pause). Choose **Prioritize**, then **Follow digger** and 16×. Each chip has to reach an open waste vault before the excavation advances. Existing trips finish first. On seed 2027, priority at 00:00 opens this chamber at 06:49, compared with 07:37 without intervention.
3. [Visit the nursery](https://a-r-d.github.io/ant-game/?deep=room&id=5). Nurses carry fungus from gardens. Feeding supports brood and worker emergence. Gardeners take leaves out of stores and produce food and scraps. Cleaners take scraps to waste vaults, where they compost.

[<img src="../assets/scene/deep-carrier.jpg" alt="Forager 44 carrying a real cutting" width="290">](https://a-r-d.github.io/ant-game/?deep=ant&id=44)
[<img src="../assets/scene/deep-digger.jpg" alt="A digger at the end of the vault tunnel" width="290">](https://a-r-d.github.io/ant-game/?deep=room&id=41&pause)

## Where one leaf goes

[Start with cutting #2575](https://a-r-d.github.io/ant-game/?deep=trace&pause) or choose **Explore → Trace a cutting**. You join forager #464 at 05:10 on seed 2027. Press play to travel in real time, or **Next stop** to run the colony until the next handoff. If you wander off, tap the cutting number to rejoin it.

The leaf keeps its number in store 42 and in gardener #648’s jaws. At 10:01 garden 26 converts it into food and scrap. Choose **Food** to follow nurse #14 to nursery 27, or **Scrap** to join cleaner #654 on the way to vault 29. Switching products shows the latest event for that product without rewinding time.

The garden mixes its products into shared stores. The tracker counts older units ahead of each portion and assumes workers take the oldest first. Each transported load gets its own number at pickup. The meal and compost times are actual stock changes under that accounting convention.

[Try the same trip again](https://a-r-d.github.io/ant-game/?deep=trace&pause) and select **Dig #68 first** before advancing. Giving the nursery priority leaves the forager’s delivery intact. This time gardener #567 takes the cutting to garden 32, and the meal reaches a different brood. The nursery consumes it at 16:00 instead of 13:49.

[<img src="../assets/scene/deep-trace.jpg" alt="Cutting 2575 processed in garden 32 after a nursery order" width="300">](https://a-r-d.github.io/ant-game/?deep=trace&pause)

## At the dig face

[![Digger 217 loosening clay at the end of the west gallery](../assets/scene/deep-bite.jpg)](https://a-r-d.github.io/ant-game/?deep=ant&id=217&3d)

[Join #217](https://a-r-d.github.io/ant-game/?deep=ant&id=217&3d) at the face of vault 18. Two bites loosen the plug. The flying grit is decorative. The load she picks up at 00:04 is soil #1531. Only when she drops it in vault 12 at 01:23 does her work advance the dig.

Run `node web/check-dig.mjs` to check the pickup and deposit and `node web/check-trace.mjs` to compare both choices with an unobserved replay.

## What the counts mean

The default seed starts with 1,200 founders and runs 143 seconds before the clock reads zero. Workers, their jobs, cargo, dig assignments, and food inventories are simulated. Moving means a worker advanced in the last tick. A loaded worker can also be moving. The queen illustration, pebbles, surface plants and roots are scenery. The piles illustrate stock. A patch of eggs represents a brood unit.

| Seed 2027, no orders | 00:00 | 50:00 |
| --- | ---: | ---: |
| Workers alive | 1,223 | 1,579 |
| Moving | 1,105 | 1,123 |
| Carrying | 593 | 689 |
| Service chambers | 40 | 64 |
| Open junctions | 24 | 32 |
| Entrance | 1 | 1 |

The deepest network has four main shafts, eight levels and 97 open spaces. All 64 service chambers receive deliveries during the 50-minute test. By then the colony has removed 1,160 loads of soil and processed 3,240 cuttings.

This is an independent, accelerated expedition. Outside the surface expedition, leaf imports at the entrance are unlimited, and nursery capacity bounds new workers. Ants travel in directional lanes and can overlap in crowds. The 2D cutaway uses Canvas. Opening it leaves the creek simulation's save untouched. Ordinary links replay from the seed up to the chosen second without player orders. The resume link uses the saved checkpoint.

Run `node web/check-deep.mjs` to check inventory balance, delivery and cargo identity, repeatability, permanent openings and a targeted closure. Closing junction 67 at the start keeps its five descendants inactive. Once released, diggers open it and workers use it.
