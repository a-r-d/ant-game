# The deep nest

[Enter at the surface](https://a-r-d.github.io/ant-game/?deep) · [See all eight levels](https://a-r-d.github.io/ant-game/?deep=overview&start=3000) · [Ride with #44](https://a-r-d.github.io/ant-game/?deep=ant&id=44)

[![Eight levels of a mature leafcutter colony](../assets/scene/deep-nest.jpg)](https://a-r-d.github.io/ant-game/?deep=overview&start=3000)

Tap a chamber for its stock and deliveries. Choose **Explore** to find a nurse, digger or leaf carrier. Drag to roam, tap a worker to follow, and pinch or scroll to zoom. Tap the small locator to jump across the nest. **Overview** or **Esc** brings the whole nest back into view. On narrow screens the first view starts with the two inner shafts.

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

This is an independent, accelerated expedition. Leaf imports at the entrance are unlimited, and nursery capacity bounds new workers. Ants travel in directional lanes and can overlap in crowds. The 2D cutaway uses Canvas. Opening it leaves the creek simulation's save untouched. The expedition does not save progress. A link replays from the seed up to the chosen second without player orders.

Run `node web/check-deep.mjs` to check inventory balance, delivery and cargo identity, repeatability, permanent openings and a targeted closure. Closing junction 67 at the start keeps its five descendants inactive. Once released, diggers open it and workers use it.
