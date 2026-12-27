# The deep nest

[Enter at the surface](https://a-r-d.github.io/ant-game/?deep) · [See all eight levels](https://a-r-d.github.io/ant-game/?deep=overview&start=3000) · [Ride with #44](https://a-r-d.github.io/ant-game/?deep=ant&id=44)

[![Eight levels of a mature leafcutter colony](../assets/scene/deep-nest.jpg)](https://a-r-d.github.io/ant-game/?deep=overview&start=3000)

Tap a chamber for its stock and deliveries. Choose **Explore** to find a nurse, digger or leaf carrier. Drag to roam, tap a worker to follow, and pinch or scroll to zoom. Tap the small locator to jump across the nest. **Overview** or **Esc** brings the whole nest back into view. On narrow screens the first view starts with the two inner shafts.

## Three things to try

1. [Follow leaf #1233](https://a-r-d.github.io/ant-game/?deep=ant&id=44&pause). Choose 4×. Forager #44 threads five levels and deposits the cutting at store 14 at 02:23. [Skip to the last bend](https://a-r-d.github.io/ant-game/?deep=ant&id=44&start=130). The camera stays with the worker when she takes her next job.
2. [Give vault 41 priority](https://a-r-d.github.io/ant-game/?deep=room&id=41&pause). Choose **Prioritize**, then **Follow digger** and 16×. Each chip has to reach an open waste vault before the excavation advances. Existing trips finish first. On seed 2027, priority at 00:00 opens this chamber at 06:49, compared with 07:37 without intervention.
3. [Visit the nursery](https://a-r-d.github.io/ant-game/?deep=room&id=5). Nurses carry fungus from gardens. Feeding supports brood and worker emergence. Gardeners take leaves out of stores and produce food and scraps. Cleaners take scraps to waste vaults, where they compost.

[<img src="../assets/scene/deep-carrier.jpg" alt="Forager 44 carrying a real cutting" width="290">](https://a-r-d.github.io/ant-game/?deep=ant&id=44)
[<img src="../assets/scene/deep-digger.jpg" alt="A digger at the end of the vault tunnel" width="290">](https://a-r-d.github.io/ant-game/?deep=room&id=41&pause)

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
