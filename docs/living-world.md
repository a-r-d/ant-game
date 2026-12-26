# Beyond the Vine trail

[Start at 00:00](https://a-r-d.github.io/ant-game/?seed=2027&start=0) · [Follow the scout](https://a-r-d.github.io/ant-game/?seed=2027&start=78) · [Visit Heliconia](https://a-r-d.github.io/ant-game/?view=heliconia) · [Controls](browser.md)

West and East each begin with 24 workers, six soldiers, a private shrub and a blank map of the far bank. Leave both nests alone and watch the dots on the crossing. Amber means a scout, white an outbound forager and green a returning carrier. Press **C** to switch maps. Each nest learns about the same plants at its own pace.

[![Scout 19 returning from beyond Vine as West carries leaves across the creek at 01:53](../assets/scene/discovery.jpg)](https://a-r-d.github.io/ant-game/?seed=2027&start=113)

## Follow the expedition

On seed 2027, West scout 2 leaves at 00:02, sights Guava at 00:14 and reports at 00:25. Worker 21 sets out at 00:32 and cuts at 00:55. By the time she gets home at **01:18**, the colony has reports on all three nearby plants. Her delivery lets the colony send a scout farther afield. A delivery from the private shrub cannot trigger this search.

Select **Scout 19** below the map to go with her. She takes the same turn as a Vine worker, follows the lower trail past the fork and crosses the undergrowth to a low blade below red bracts. On the way home, press **B** to see the amber trail. The nest cannot recruit to the plant or accept orders for it until she brings back the report.

[![Workers cutting a leaf at the Heliconia grove](../assets/scene/heliconia.jpg)](https://a-r-d.github.io/ant-game/?view=heliconia)

## Two runs with no orders

Times are minutes and seconds on the simulation clock. The first three times belong to the scout, the last three to the first worker sent for a load. The same worker can do both jobs.

| Seed and nest | Scout | Leaves | Sights | Reports | Hauler | Leaves | Cuts | Delivers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [2027 West](https://a-r-d.github.io/ant-game/?seed=2027&start=78) | 19 | 01:18 | 01:44 | 02:10 | 24 | 07:39 | 08:31 | 09:23 |
| 2027 East | 18 | 01:20 | 01:46 | 02:12 | 18 | 02:12 | 03:04 | 03:56 |
| [2 West](https://a-r-d.github.io/ant-game/?seed=2&start=0) | 27 | 01:36 | 02:02 | 02:28 | 28 | 02:32 | 03:24 | 04:16 |
| 2 East | 20 | 01:22 | 01:48 | 02:14 | 5 | 02:15 | 03:07 | 03:59 |

**Try an earlier harvest.** [Open West at 02:10](https://a-r-d.github.io/ant-game/?seed=2027&start=130). Press **T**, select Heliconia and favor it for one minute. Press **4** to watch the cutting site. The 104-second round trip outlasts the order. Workers already on the way still carry their fragments home. Compare with the [unassisted first cut](https://a-r-d.github.io/ant-game/?view=heliconia&start=509).

The grove has its own stock, regrowth, competing claims, harvest marks and trail wear. Both nests share the supply. The two camera views show one nest's traffic at a time. Terrain, trail geometry and the location of the grove are authored. Availability and use of that trail depend on the colony. A scout that finds an uncharted plant empty or blocked has to try again. [How the colony weighs a longer trip](dynamics.md#the-longer-route).

## What grows underground

[![The garden and surrounding earth at 01:30](../assets/scene/young-nest.jpg)](https://a-r-d.github.io/ant-game/?view=nest&start=90)

[![The mature chamber from the same angle](../assets/scene/nest.jpg)](https://a-r-d.github.io/ant-game/?view=nest)

The first 200 processed leaves, including those from the home shrub, open space around the central garden. A load in transit, waiting in the queue or lost to overflow earns no growth. Current reserves can still rise and fall after the chamber reaches full size.

In free play the soil at the back of the [young nursery](https://a-r-d.github.io/ant-game/?view=nursery&frontier&start=90) recedes as workers, soldiers and winged ants mature. Compare the [older nursery](https://a-r-d.github.io/ant-game/?view=nursery&frontier&start=525). The first 50 emergences determine the space on display. The current brood count controls the occupants. Each chamber shows the colony's history without spending labor or changing capacity.

## What comes next

1. Give scouts a choice of search areas and a limited time to explore. Let a failed search or an earlier harvest by a rival influence the next attempt.
2. Add a second way home. A blocked passage should change the journey, its duration and the trace on the map together.
3. Make excavation compete with gardening and foraging for workers. Test whether opening storage or a second garden is worth that cost to a busy colony.

## Verification

Run `cargo test --locked -p ant-sim` and the [browser build checks](browser.md#check-the-build). The [opening tests](../crates/ant-sim/tests/exploration.rs) interrupt a search, close a trail and check both colonies' access to orders. The [packaged checks](../web/check.mjs) compare native and Wasm trips, cutting and delivery on both seeds. The [exploration checks](../web/check-frontier.mjs) cover route histories, chamber growth and time stepping. Each full-day comparison samples both nests at minute boundaries.
