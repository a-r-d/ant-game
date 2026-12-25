# Leafcutter worker

![Chestnut worker in three-quarter view](preview.jpg)

[worker.glb](worker.glb) is the close-up worker for the [first graphics milestone](../../docs/graphics-milestone.md). See the [overhead silhouette](top.jpg) and a [loaded stride](loaded.jpg). The previews use Blender Cycles and the exported mesh.

## Place and animate

One unit spans the rear of the abdomen to the tips of the closed mandibles. The origin sits under the thorax at ground level. In glTF, +Y is up, +Z is forward and +X is right. The feet touch Y = 0 in the rest pose. Antennae and legs extend beyond the body.

| Loop | Seconds | Distance per cycle in body lengths |
| --- | ---: | ---: |
| `Idle` | 2.40 | 0 |
| `Walk` | 0.40 | 0.220 |
| `LoadedWalk` | 0.52 | 0.165 |

All clips play in place. For either walk, advance phase by distance traveled divided by `animation.extras.stride`, wrapping at one. Each clip has 24 intervals and a matching final key. The legs alternate between two supporting tripods. The loaded stance lowers the body, shortens the stride, tips the head and closes the jaws.

Parent a [cargo fragment](../foliage/) to `LeafGrip` with identity local transform. This empty child of `Head` sits at (0, 0.166, 0.474) in model space at rest. Use the animated node transform every frame. The cargo moves with the head.

The GLB has 8,320 shared vertices, 15,059 triangles and 27 joints. Each vertex follows a single joint. All three material primitives use linear vertex color from normalized 16-bit `COLOR_0`. Keep this attribute when importing. The game still needs crowd meshes, distance-based animation and foot placement on slopes.

## Rebuild and inspect

Run at the repository root. The [generator](../../tools/blender/worker/generate.py) and [GLB writer](../../tools/blender/worker/mesh.py) use the Python 3.10+ standard library. The mesh, colors, rig and gait are original procedural assets covered by the [project license](../../LICENSE).

```sh
python3 tools/blender/worker/generate.py
python3 tools/blender/worker/validate.py
```

The validator reads the binary back and checks mesh integrity, dimensions, inverse binds, clip closure and foot placement at every key. The Blender check loads the four cargo meshes and tests that each touches both mandibles and clears the rest of the ant at all 25 loaded poses. These checks cover flat terrain at the default cargo angle.

Use Blender 4.5 LTS for the grip check and optional preview renders. Each preview replaces its corresponding JPEG.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/check_grip.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/preview.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/preview.py -- --top
blender --background --factory-startup --python-exit-code 1 --python tools/blender/worker/preview.py -- --cargo
```
