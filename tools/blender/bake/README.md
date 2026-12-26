# Browser meshes

Run these commands from the repository root with Python 3.10 or later. The baker reads the checked-in GLBs, so it needs only the Python standard library.

```sh
python3 -B tools/blender/bake/bake.py
python3 -B -m unittest discover -s tools/blender/bake
```

Output goes to `web/dist/art/`. Regenerate it after changing the [worker](../../../assets/worker/README.md), [foliage](../../../assets/foliage/README.md) or [twig](../../../assets/crossing/README.md). The converter handles the rigid transforms and attributes used in these models. Changes to the topology of a sweep or the leaf stalk may also require updating [lod.py](lod.py).

## Geometry

`index.json` lists the vertex and index counts of each mesh. Each corresponding `.bin` contains that many 48-byte vertices, then little-endian unsigned 32-bit triangle indices. Each vertex is twelve little-endian 32-bit floats in this order.

| Offset in bytes | Attribute |
| ---: | --- |
| 0 | Position, XYZ in worker body lengths, Y up, Z forward |
| 12 | Unit normal, XYZ |
| 24 | Linear RGB tint, a seam or peel vector for harvesting, or signed lane offsets on bark |
| 36 | Texture UV in glTF orientation, or worker surface data |
| 44 | Joint or material marker |

Markers 0 through 26 select a worker joint. The worker uses its two UV components for groove weight and surface class (nonpositive for cuticle, 1 for eyes, 2 for hairs). On hairs, U measures distance from root to tip for backlighting. Only the detailed worker has hairs. [Cuticle shading](cuticle.py) adds soft occlusion at the sockets, mandibles and joints before both meshes are built. Cargo uses joint 27.

On each foot, V runs from 0 at the ankle to −1 at the claw tips. The baker projects vertices along the foot in the rest pose before reducing the mesh. On a downhill reach, the ankle takes 60% of the downward correction and the tips take all of it. Both the shadow and color passes read these weights.

The first seven negative markers identify background foliage (-1), vertex-colored scenery (-2), water (-3), transparent quads (-4), textured bark (-5), wing membranes (-6) and the flying body (-7). The browser creates one quad for contact shadows and drifting pollen. A negative tint on a quad encodes pollen opacity. Diffuse PNGs use sRGB. Sample `bark-normal.png` as linear data. The shaders use its relief at three scales on the log and again beneath the moving water. Narrow streaks follow the grain of the wood. Exposed ridges stay matte while water glints in the furrows and on individual droplets.

[Winged ants](alate.py) reuse the reduced worker's index prefix. Each wing uses a local span and chord coordinate for vein shading. Keep the membranes last in the index buffer. Both renderers submit all the bodies first and blend the membranes in a second draw, using the same instance buffer. An ordinary worker procession needs neither draw.

The crowd worker uses vertices from the full mesh, with the same joints, normals and colors. Background leaves keep their fragments attached. Each live trail ends at a full blade with four removable inserts. Both resolutions use `leaf.png`.

| Mesh | Full triangles | Reduced triangles |
| --- | ---: | ---: |
| Worker | 17,986 | 994 |
| Leaf | 9,645 | 282 |

## From blade to jaws

The full blade uses -8 for the supporting sheet and -9 through -12 for the inserts. Each insert vertex stores its nearest seam point along the same transverse row in RGB. Four weights in the blade instance matrix collapse the inserts onto their seams. On renewable plants the [Rust client](../../../crates/ant-client/src/harvest.rs) computes these weights from cut ages, plant fullness and approaching loads.

On finite Guava and Vine stands, ten nested crescents share each insert. Each column's W is −(1 + 256 × attached count + support byte). R and G of the sheet give the midrib position and B controls how deeply the margins recede around the four seams. After the last load clears a seam, the support byte falls to zero and only a narrow, ragged rib remains.

`cuts.bin` stores four column-major 4 × 4 transforms from cargo space to blade space. Cargo RGB stores the vector across a transverse row in grip coordinates, plus the crop index, four times the column, and twice the signed UV width in 1/256 units. For the nth remaining piece, the shader takes the strip from (n − 1)/10 to n/10 across each row. The third column's W carries n during the lift. Both endpoints stay fixed. The [bake tests](test_bake.py) check both edges of every crescent and reconstruct the original coordinates for dew. Update the four crop rectangles in both shaders and the tests when changing the atlas.

During pickup a negative cargo phase tells both vertex passes to use the client's world transform. The second column's W component controls the fold. It starts at zero to preserve the exact seam. At closure the flat corner sits 0.022 body lengths behind the socket along its forward axis. As the leaf rises, that offset eases out and the vertex fold takes over. At full fold, the bottom 0.095 body lengths flatten to the midplane and move 0.032 down and 0.026 back in cargo space. The crease tapers away by 0.24 body lengths. Once upright, the shaders maintain the fold, apply the load's tilt about the bite and then apply the animated grip.

## Forest floor

[The terrain generator](banks.py) creates both banks, the creek and the forest floor in one mesh. For |X| ≤ 2 the path rises from Y = -0.15 at |Z| = 11.5 to Y = 0 at |Z| = 13. The near path descends into the entrance at (0, -0.51, -15.4). Water lies at Y = -2.95. Coordinate changes to the trail and waterline rocks with the client and the ripple origins in both shaders.

[Trail wear](trails.py) uses two signed distances on the bark vertices so that a triangle can straddle a lane. On the banks, only continuous soil has V = 4. Here the shader samples `banks.png` as linear data at 12 pixels per body length, with X from -8 to 20 and Z from -18 to 38. The red, green and blue channels follow Guava, Cecropia and Vine respectively. Each includes both cut edges and a fainter approach for scouts. The Rust client supplies the current wear on each route. Beyond Guava, red carries the Heliconia trail starting at Z = 21. Its first few body lengths overlap the shared blue Vine approach.

[loam.py](loam.py) bakes `loam.bin`, a repeating 512 × 512 RGBA8 surface. The first two channels encode signed slopes centered on 0.5. Blue records light and dark grains. Alpha marks organic debris and damp hollows. Pass these bytes through unchanged so image decoding cannot premultiply the slopes or apply a color conversion. The bank, glade and generated soil use the same projections in world space. Samples at 0.19 and 0.83 repeats per body length put fine grains across the larger clumps. Local wetness increases near the creek and root pool. The trail wear masks clear moss and chips where workers pass. Keep V = 4 on the continuous surface of the generated tiles too, and V = 0 on their raised grit. Only the triangles determine foot placement.

[The Heliconia grove](glade.py) copies the last row of soil vertices at Z = 38 and extends the forest to Z = 72. Soil uses V = 5 and samples the red channel of `glade.png`, with Z from 10 to 66. Keep the cutting blade at (9.6, 0.128, 55.28) aligned with [the Rust approach](../../../crates/ant-client/src/harvest.rs). V from 6 through 7 maps the curled bracts and V = 8 marks the dew beads on them. The whole grove uses one instance in slot 25. Check both shaders when changing these attributes.

The [root crossing](../../../crates/ant-client/src/root.rs) leaves the straight Heliconia trail at Z = 38 and rejoins it at Z = 49. The raised path runs almost 15 body lengths, with a crest at (14.05, 1.06, 43.5). The two lanes sit 0.62 body lengths to either side of the center. The root broadens on the bends to support the leading feet. The buried ends inherit soil color from the actual triangles beneath them. V = 9 marks the bark, with U measured across the bend. W in the fourth column of the glade matrix records wear from the first 50 deliveries. V = 10 marks the pool, with U increasing from zero at the center to one at the rim.

Keep both meshes clear of the workers. A bromeliad rooted on the original bank can reach into the glade. The [terrain tests](test_banks.py) probe the topmost surface on both paths every 0.025 body lengths along Z. The glade budget is 20,500 triangles including the root, pool and flowers.

The offline bake reads [sampled approaches](../../../assets/crossing/approaches.route.json). After changing the walking paths, build the game and run `node tools/blender/bake/sample-trails.mjs > assets/crossing/approaches.route.json` from the repository root. Rebuild to include the new masks.

[The food plants](harvest.py) store a crown leaf's attachment point as UV = (X, Z) and marker = -13 − Y. Red includes twice the blade's rank in the cutting order. Blue includes 2 on the outer margin. Each blade and its veins retract together as the canopy thins, even when several share a petiole. Flexible stems use marker -2 with the root (X, -Z) in their UVs. Sun and color passes use the same breeze.

[Leaf litter, moss, mushrooms and clods](litter.py) sample the soil triangles. Dry leaves use U along the midrib and V strictly between zero and one across the blade. This keeps the fine veins and decaying edges aligned with each curl. The [twig detail pass](epiphytes.py) rounds the larger lichen cups and folds the moss blades on the log without moving bark vertices. Neighboring tufts share patches of cool green. Pale flecks follow the rolled rims of the cups. These colors are baked into the existing vertices. The tests check the walking lanes, winding and triangle budgets of 50,000 for the banks and 80,000 for the twig.

A [fan maidenhair](maidenhair.py) grows from the moss on the rock below the crossing. Steven R. Hill collected [*Adiantum tenerum* near Blue Creek in Belize](https://researchrepository.wvu.edu/pteridaceae/54/) in shaded limestone rubble. Two dark stems carry scalloped fans around a young, coiled frond. The fans use marker -2 with V running from 2 at the stalk to 3 at the margin. U widens in proportion to V − 2. Both shaders divide U by that radius to draw forking veins and fade them as they converge.

## Generated forest

Beyond Heliconia, [eight-length soil tiles](wilds.py) meet on level edges. The [client](../../../crates/ant-client/src/wilds.rs) uses each stand’s permanent site key to rotate tiles and distribute foliage. The Piper and Inga stands reserve room for both possible approaches to the next plant. A later discovery extends the ground without moving earlier cover.

[Cacao](cacao.py) uses mesh slot 40. Each fluted pod grows directly from the trunk. Pod vertices have marker −2, U increasing toward the beak, and V = 11 for the freckled skin. The pods, root flare and blossoms remain after the last leaf is cut. The 16 crown leaves include copper flushes and curved lateral veins. Each blade, its midrib and its secondary veins share one cutting rank and attachment. The stand uses 6,494 triangles including the buttresses. Keep it below 6,600.

[cacao_grove.py](cacao_grove.py) builds the buttresses in the stand mesh and the near understory in slot 43 (6,917 triangles). [rainforest.py](rainforest.py) adds the buttress, fungi and attached plants in slot 44 (8,768 triangles) and the distant canopy in slot 45 (7,790 triangles). The first two share a fixed transform. Keep anything attached to them out of the distant canopy, which Rust scales by site key. The fluted bark uses V = 13. Leave the first four units behind the root clear of the forest mesh. [wilds.py](wilds.py) builds a 160-triangle cluster of torn leaf, twig and grit for slot 42. Rust places it along the generated bend. Both additions use material −2. Check the culling bounds in the bake tests if you change the relief or the wind amplitude.

[groundcover.py](groundcover.py) builds a folded prayer plant with a rolled central blade. U runs from the petiole to the tip. V runs from 14 to 15 across the leaf, with the midrib at 14.5. Keep tears inside the clearance envelope used in Rust. These leaves share material −2 with the understory.

Bank rosettes use V from 44 to 45. Narrow leaflets on palms and the log use 46 to 47. Both follow the same U convention as the prayer plant. Preserve a common midrib and independent edges when curling a blade. The shaders taper the side ribs, join their tips and fade the smaller veins with screen coverage. For Cacao the vertex pass recovers radial distance from the petiole and maps the margin bit to V from 11.75 to 12.24. This keeps the original rank and petiole data available for cutting. On the low blades and their cuttings, the smaller veins follow the rib curves in [the foliage generator](../foliage/generate.py) even as the fragment folds.

[butterfly.py](butterfly.py) exports separate butterfly and perch meshes. The wing fans use marker −112 with U increasing from hinge to fringe and V distinguishing the two fans. The body uses −114. The top of the landing cup is 3.8 units above the root. Keep the four supporting feet on the cup at 1.58× scale. V from 17 to 18 distinguishes the folded scarlet bracts from soil. [beetle.py](beetle.py) uses marker −113. Negative V selects moving tripods or antennae, with U weighting motion from the fixed socket to the tip. The convex wing cases each carry a full UV field for the fine pits.

[blossom.py](blossom.py) places three open flowers and a set of buds on mature cacao wood. [Kew’s account of cacao](https://www.kew.org/read-and-watch/chocolate-cacao-kew-gardens) describes the flowers on the trunk and the midges that visit them. The morpho has a separate perch.

The flower center is (−2.19, 2.655, −0.282) relative to the site. Keep the outer sepal registered to the landing point (−2.078, 2.655, −0.303) in the Rust client. Marker −115 carries the detailed flowers. The three simple flowers use −116 and collapse inside the trunk when the crown’s fourth column ends in 13. The trunk uses −119. Dew retains material −2 and V = 8 on disk. Instance marker 43 keeps it still and selects the close reflection in the vertex shader. [midge.py](midge.py) uses −117 for the body and moving mouthparts and −118 for the hinged wings. Run the blossom and midge tests together after editing the landing surface.

The three generated crowns use local coordinates. The third matrix column’s W = 2 selects finite harvesting. The second column’s W scales the fraction of remaining crown stock by 8/20 for Piper and Inga or 16/20 for Cacao. The distant Cacao crown sets the fourth column’s W = 12 for the leaf material. Below 40 attached pieces the crown is bare and the four sections of the low cutting blade recede together. Its stem meets the plant at local (0, 0.128, 0).

## Underground

[The chamber](chamber.py) builds the cut soil face, ramps, two tunnels, stones and hanging roots in one mesh (marker -101). Keep the ledge ends and tunnel mouths aligned with [the workers' routes](../../../crates/ant-client/src/nest.rs). The walkable floor is at Y = 0. Vertex colors darken the tunnel interiors and the soil under the beds.

The [nursery diggers](../../../crates/ant-client/src/excavation.rs) brace against the wall under the right gallery. The baked work face sits at Z ≈ −1.95. On the extended map the vertex shaders push it forward by up to 0.96 body lengths, tapering the displacement toward the lip. The third column's W value gives the fraction of 360 worker-seconds still to dig. Classic colonies start with the full chamber.

The [leaf store](annex.py) opens below the left gallery on the extended map. U = 1 marks the five rows of chamber wall that retreat behind it. The chamber matrix's fourth column carries the fraction of 180 worker-seconds completed in W. The sill of `annex.bin` (marker -109) stays at (−3.54, 0.28, −1.71) as Rust scales its depth from 0.17 to 1.26 body lengths. The diggers stand on the rear panel at local Z = −1. The [chamber tests](test_chamber.py) check both footholds and keep the exposed roots and clay below the delivery ramp.

[The garden passage](../../../crates/ant-client/src/cultivation.rs) uses a second instance of the nursery bore at (−2.05, 0, −1.70). The right passage at (+2.05, 0, −1.70) leads to the heap. The chamber’s first-column W selects the wall and attached clay to recess. Use −1 for the garden (U = 3), −2 for waste (U = 4) and −3 for both. On the passage itself it darkens the far end. A positive second-column W on the pantry trims the right apron above X = 0.74 so the approach stays clear. The cutting pivots on a specific vertex of the store leaf. Check jaw contact again if changing its contour or origin.

In the earlier aggregate model, each cutting in the processing queue beyond the first twenty adds one instance of `store-leaf.bin` (marker -110). Four stacks hold up to sixteen scraps. The lowest tier rests at local Y = 0. U follows the rib of each cutting, with V = 0.5 along its center. Keep the bend and vein pattern aligned in both shaders.

`clod.bin` (marker -108) holds a rough pellet with small grains embedded in its surface. The same mesh serves as the jawful, airborne crumbs and spoil on the floor. Keep the pellet centered on the origin. Rust places it at the animated bite until release. Each lane advances with its share of completed work, so a paused digger can keep holding a pellet. Each throw lands before the next shift boundary.

[The garden](garden.py) builds three separate meshes. A surface net traces the porous comb (-102), with filaments and small clusters on its ridges. A heap of cut fragments (-103) and a cluster of eggs and curled larvae (-104) sit on either side. Each bed scales about its base in Rust. A negative tint on joint 27 gives the size of an indoor scrap relative to the worker's grip. Both shaders scale the fragment about the bite before animating the jaw.

The [second garden](vault.py) has its own gallery and a sealed clay face. In `vault.bin` (marker -101), U holds the signed distance along Z from the sealed face to the finished wall. W in the fourth matrix column gives the fraction of 240 worker-seconds still to dig. Subtracting U × W from Z lets the wall recede from −0.08 to −2.06 without moving the entrance at X = −2.36. Each mineral grain inherits the displacement of its anchor.

`mycelium.bin` (marker -102) uses the same surface net as the main comb with a different growth field. Three porous lobes rise above a low shelf where the [gardeners](../../../crates/ant-client/src/annex.rs) press cuttings. The bed grows from its front edge at Z = 0.18. Its full dimensions are 2.48 × 1.57 × 1.88 body lengths. The [geometry tests](test_vault.py) check access through the tunnel, both digging stations and contact at all three feeding points.

[The queen](queen.py) has a separate rest mesh. Marker -120 fixes her legs and thorax. Marker -121 rocks the gaster, -122 pitches the head, and -123 and -124 sweep the antennae before the head moves. Keep the neck, waist and antennal pivots in both versions of `queenPose` aligned with the model. The shaders use the worker’s shell, eye and hair materials.

[The adjacent alcove and egg](royal.py) reuse the soil and brood markers. The egg is centered on the bite, with its long axis across the jaws. Align the arch on the left and the two egg groups with the [nurse’s route](../../../crates/ant-client/src/retinue.rs).

[The larva and pupa](nursery.py) share the egg's brood material (-104). Each has its own mesh with the head toward +Z. Center the base on the bed at Y=0. The curved grub needs space along X for the inward bend of its jaws, while the pupa carries her folded legs along the sides of the gaster. Both fit within 0.25 by 0.36 worker lengths on the floor.

[The fresh cutting](feed.py) uses marker -107. The stem, middle and tip share one coordinate system. The carrier grips the origin and the gardener bites at Z = 0.62, 0.45 and 0.27, in that order. The three closed meshes share skin vertices along the two scalloped seams. A single UV field keeps the veins continuous, with U along the midrib and V = 0.5 at its center. Pale tissue lines each exposed edge. [The mesh tests](test_feed.py) check both skins, winding, sockets and seams independently of the animated poses.

[The waste chamber](midden.py) starts with three meshes. The hollow uses the soil marker (-101). Its clay uses U = 5 to shade streaks of moisture and mineral grains. The heap and the loose husk both mix crumbling pulp, fibers and stems (-105) with curled leaves (-106). V = 2 marks fibers. On the leaf scraps U runs along the blade and V = 0.5 marks the midrib. Keep the loose husk’s rib centered on the carrier’s bite at Z = 0 and the sorter’s at Z = 0.245. The [earlier handoff](../../../crates/ant-client/src/refuse.rs) uses both ends. In [free play](../../../crates/ant-client/src/sanitation.rs) a single worker keeps her grip until she sets the scrap down. The room floor stays at Y = 0 and the heap’s lower edge sinks just below it.

The [new waste bay](recess.py) adds a clay alcove (-109) beside the original heap. Keep the opening at (−0.965, 0, −1.49) and the two footholds near local Z = −1 as depth grows from 0.17 to 1.18 worker lengths. The fourth column’s W is 41 on both the hollow and the alcove. On the hollow the second column’s W tells the shader how far to withdraw the wall, measured as a fraction of 240 worker-seconds. Once the bay opens, slots 9 through 12 line the front of a second, smaller heap. Composting leaves every occupied slot in place.

## Walk poses

`poses.bin` holds 48 rows of 28 column-major 4 × 4 matrices. WebGL 2 reads it as a 112 × 48 RGBA32F texture and WebGPU uses a storage buffer. The first 27 matrices in a row are posed joint transforms multiplied by their inverse bind transforms. The last is the posed LeafGrip transform before cargo tilt and the local fold.

Rows 0 through 23 contain Walk, rows 24 through 47 LoadedWalk. Each clip omits its duplicate final key. Wrap interpolation within a clip. The tests reconstruct the full hierarchy independently using the original quaternion evaluator and verify every matrix, both reduced meshes, the path and all four cut seams.

[Browser startup](../../../web/src/main.js) also copies the grip matrices from rows 0 and 24 into Rust. The worker phase normally selects a walking frame. Phases 64 to 65 blend rows 0 and 24 and sweep the antennae aside. Phases 65 to 66 hold row 24 while the antennae relax. During this brace, the two channels used for foot offsets on bark carry the jaw angle and neck pitch. Both shadow and color passes use the same deformation. [The grip test](test_grip.py) intersects the cargo with the teeth on both meshes, including the extremes of loaded sway.

[Packaging](../../../web/build.py) builds `lanes.bin` from two 185-point paths, their arc lengths and a [37 × 209 height field](../../../web/footing.py) sampled from the bark. A final 65 × 65 field follows the continuous soil at X from −2 to 2 and Z from −17 to −13. Keep V = 4 on the walkable bank so the sampler can exclude loose grains. [Live workers](../../../crates/ant-client/src/locomotion.rs) pack six 7-bit foot corrections, two 6-bit displacements and a 6-bit change of heading into two floats. See [the packing code](../../../crates/ant-client/src/gait.rs). The shaders taper each offset toward the knee, preserving the lift in the walk cycle. The [1,000-worker benchmark](../../../docs/benchmark.md) samples the same surface for body placement and skips the per-foot corrections.
