# From the first scout to a larger garden

[Start at the first second](https://a-r-d.github.io/ant-game/?seed=2027&start=0) · [Controls](browser.md) · [Colony decisions](dynamics.md) · [Design](design.md)

Leave the controls alone. West and East each start with 24 workers, six soldiers, a private shrub and no reports from across the creek. The map traces the workers you can see on the crossing. Each nest keeps its own knowledge. Switch with **C** to see the same three plants from the other side of the competition.

[![West has three reports and a working route to Guava at 01:53](../assets/scene/discovery.jpg)](https://a-r-d.github.io/ant-game/?seed=2027&start=113)

## A repeatable opening

These times describe what happened on seed 2027 in ordinary free play. There are no scheduled orders or camera moves. The clock shows minutes and seconds.

| West clock | What to look for |
| --- | --- |
| 00:02 | Scout 2 leaves. A small amber dot traces her trip beyond the entrance. |
| 00:14 | She samples Guava. The nest still has no plant name or stock estimate. |
| 00:25 | She returns. Guava appears on the map and West chooses it. The first orders become available. |
| 00:32 | Worker 21 sets out with a reservation for one fragment. The garden has already processed its first private shrub delivery. |
| 00:55 | Worker 21 cuts. Her dot turns green on the way back and the first wear appears on this route. |
| 01:18 | The first Guava fragment arrives. West has processed 22 private shrub fragments. The new arrival joins the same queue. |
| 01:30 | The [young chamber](https://a-r-d.github.io/ant-game/?view=nest&start=90) has processed 28 fragments. Look above the comb and between the two tunnels. |
| 06:20 | The [same chamber](https://a-r-d.github.io/ant-game/?view=nest&start=380) has passed 200 processed fragments. The walls have opened up and the upper comb has filled out. |

Select the caption below the map to follow the indicated scout or forager. **B** returns to the map. Select a named plant to watch the harvest, or the nest to watch the garden. A white dot is an outbound hauler. Route width and the pale streaks through wet bark and soil show recent traffic. Idle trails fade even while the colony remembers the plant.

**Try a different outcome.** At 01:00, pause and open **Trails**. Select Cecropia and favor it for one minute. Watch which loads continue coming from Guava as the first Cecropia workers set off. The order expires on its own. The colony decides where to send the next available worker. [Try again with another seed](https://a-r-d.github.io/ant-game/?seed=42&start=0).

## What grows

[![The garden and surrounding earth at 01:30](../assets/scene/young-nest.jpg)](https://a-r-d.github.io/ant-game/?view=nest&start=90)

[![The mature chamber from the same angle](../assets/scene/nest.jpg)](https://a-r-d.github.io/ant-game/?view=nest)

The two nests share a fixed landscape. What expands outdoors is each nest’s surveyed territory and usable network of trails. A scout can leave without a report if the plant is empty or blocked. Another trip is then necessary. The uncharted plant stays out of the order menu. The observer’s number keys still work as camera bookmarks.

Indoors, the first 200 processed leaves from all sources open space around the central garden. A load in transit, waiting in the queue or lost to overflow earns no growth. Current reserves can still rise and fall after the chamber reaches full size. The chamber is a visual record of the work already done. There is no construction crew or increase in capacity yet.

## Next playable milestones

| Owner | Shipped in this opening | Next proof in normal play |
| --- | --- | --- |
| Simulation and scouting | Per-nest departures, sightings, reports, recruitment and deliveries for three shared plants. | Give individual scouts a search budget and a choice of unexplored sectors. A failed search, a missed windfall or a rival’s earlier harvest should change the next expedition. |
| World and routes | A playable survey map, orders unlocked by reports and fading traffic marks on the crossing and approaches. | Extend the physical terrain beyond the three branches. Use the same new route for travel time, path geometry, map, reservations, wear and worker tracking. Test a blocked return and a second way home. |
| Nest and labor | The central garden chamber expands with actual processing. Queue, reserves and brood already affect their respective piles. | Use sustained brood pressure to open a nursery, then add a second garden and storage for excess cuttings. Give excavation a labor cost, then extend the passages to refuse and ventilation chambers. |

Agree on stable site, route and chamber identifiers before adding more records to the [snapshot](architecture.md#moving-data-to-the-screen). The simulation should own discovery, route availability, claims, labor and capacity. The client should be able to reconstruct each visible change from a snapshot taken mid-run. A new site counts as playable once workers can discover, reach, harvest and leave it under their own power.

## Verification

Run `cargo test --locked -p ant-sim` and the [browser build checks](browser.md#check-the-build). The [opening tests](../crates/ant-sim/tests/exploration.rs) also interrupt a search and close a busy trail. The [packaged test](../web/check-frontier.mjs) reconstructs the six trail histories from real trips, samples both chamber transforms, compares different clock steps and checks that observing the scene leaves the worker state alone. The full-day comparison checks both colonies against native Rust at every minute boundary.
