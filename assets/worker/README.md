# Leafcutter worker

[![Fine hairs along a worker’s plates and legs as she clenches a leaf](../scene/mandibles.jpg)](https://a-r-d.github.io/ant-game/?view=harvest)

[worker.glb](worker.glb) is the close-up worker in the [browser crossing](../../docs/browser.md). Look for the paired ridges above her antennae, the tiny palps underneath her jaws and the fine hairs catching light along the back of her abdomen. The shot above is a close crop of the [live harvest](../scene/harvest.jpg) in Firefox. The Blender Cycles previews of the [three-quarter view](preview.jpg), [overhead silhouette](top.jpg) and [loaded stride](loaded.jpg) show an earlier model. The preview script adds procedural surface relief to approximate the browser shaders.

## Place and animate

One unit spans the rear of the abdomen to the tips of the closed mandibles. The origin sits under the thorax at ground level. In glTF, +Y is up, +Z is forward and +X is right. The feet touch Y = 0 in the rest pose. Antennae and legs extend beyond the body.

| Loop | Seconds | Distance per cycle in body lengths |
| --- | ---: | ---: |
| `Idle` | 2.40 | 0 |
| `Walk` | 0.40 | 0.220 |
| `LoadedWalk` | 0.52 | 0.165 |

All clips play in place. For either walk, advance phase by distance traveled divided by `animation.extras.stride`, wrapping at one. Each clip has 24 intervals and a matching final key. The legs alternate between two supporting tripods. The loaded worker lowers her body, shortens her stride and shifts her weight from side to side. The abdomen swings slightly later. The antennae probe out of phase and spread farther apart to clear the leaf.

The `LeafGrip` socket is an empty child of `Head` at (0, 0.166, 0.474) in the rest pose. The hooked mandibles overlap at different heights. For an upright, uncreased [fragment](../foliage/), translate its origin by (0, -0.009, -0.022) in local glTF coordinates under the socket. [Blender previews](../../tools/blender/worker/attachment.py) convert this offset to Z up. The browser instead [folds a band of the leaf](../../tools/blender/bake/README.md) into the bite as it turns upright. Both use the animated socket as the pivot for sway.

The GLB has 10,652 shared vertices, 17,986 triangles and 27 joints. Each vertex follows a single joint. The detailed model includes 550 tapered hairs, or setae. Longer hairs bend partway along the shaft. The crowd model omits them. The [browser baker](../../tools/blender/bake/README.md) samples the same geometry to make a 994-triangle crowd mesh. Keep the following attributes when importing.

| Attribute | Purpose |
| --- | --- |
| `COLOR_0` | Linear vertex color in normalized 16-bit channels |
| `TEXCOORD_0.x` | Cuticle groove strength, or distance along a hair from dark root (0) to pale tip (1) |
| `TEXCOORD_0.y` | Material class for the batched draw, with 0 for cuticle, 1 for compound eyes and 2 for hairs |

These are the values stored directly in glTF. If the importer flips UVs, restore the original second coordinate before reading the class.

## Rebuild and inspect

Run at the repository root. The [generator](../../tools/blender/worker/generate.py) and [GLB writer](../../tools/blender/worker/mesh.py) use the Python 3.10+ standard library. The mesh, colors, rig and gait are original procedural assets covered by the [project license](../../LICENSE).

```sh
python3 tools/blender/worker/generate.py
python3 tools/blender/worker/validate.py
```

The validator reads the binary back and checks mesh integrity, material classes, dimensions, inverse binds, clip closure and foot placement at every key. The [browser mesh test](../../tools/blender/bake/test_grip.py) measures how much of the cut edge meets each tooth on both mesh detail levels, with and without the fold, through ±0.275 radians of sway. The Blender check loads the four cargo meshes and tests that each touches both mandibles and clears the rest of the ant at 97 samples, including three intermediate poses between each pair of keys. The Blender check uses flat terrain and the default cargo angle.

Use Blender 4.5 LTS for the grip check and optional preview renders. Each preview replaces its corresponding JPEG.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/check_grip.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/preview.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/preview.py -- --top
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/preview.py -- --cargo
```
