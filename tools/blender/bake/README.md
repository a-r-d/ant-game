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
| 24 | Linear RGB tint |
| 36 | Texture UV in glTF orientation, or worker surface data |
| 44 | Joint or material marker |

Markers 0 through 26 select a worker joint. The worker uses its two UV components for groove weight and surface class (0 for cuticle, 1 for eyes, 2 for hairs). [Cuticle shading](cuticle.py) adds soft occlusion at the sockets, mandibles and joints before both meshes are built. Cargo uses joint 27. The client packs the sine and cosine of the load's tilt into the free components of its instance matrix. Both vertex passes pivot the fragment about its bite corner before applying the grip.

The negative markers identify standing foliage (-1), vertex-colored scenery (-2), water (-3), transparent quads (-4), textured bark (-5), wing membranes (-6) and the flying body (-7). The browser creates one quad for contact shadows and drifting pollen. A negative tint on a quad encodes pollen opacity. Diffuse PNGs use sRGB. Both versions of the foliage use `leaf.png`. Sample `bark-normal.png` as linear data. The shaders reconstruct the bark tangent frame from screen-space derivatives and use the same texture at a different scale to break up the colors of the bank.

[Winged ants](alate.py) reuse the reduced worker's index prefix. Each wing uses a local span and chord coordinate for vein shading. Keep the membranes last in the index buffer. Both renderers submit all the bodies first and blend the membranes in a second draw, using the same instance buffer. An ordinary worker procession needs neither draw.

The crowd worker uses vertices from the full mesh, with the same joints, normals and colors. The foliage for the background uses a sparse sampling of the blade and its attached fragments. The cuts in this background mesh do not detach. Keep the full model for future close shots of harvesting.

| Mesh | Full triangles | Reduced triangles |
| --- | ---: | ---: |
| Worker | 16,342 | 994 |
| Leaf | 9,645 | 282 |

[The terrain generator](banks.py) creates both banks, the creek and the forest floor in one mesh. For |X| ≤ 2 the path rises from Y = -0.15 at |Z| = 11.5 to Y = 0 at |Z| = 13. The near path descends into the entrance at (0, -0.51, -15.4). Water lies at Y = -2.95. Coordinate changes to the trail and waterline rocks with the client and the ripple origins in both shaders.

[The food plants](harvest.py) encode each crown's root as (X, -Z) in its UVs above the fixed stem base. Sun and color passes use the same breeze. [Leaf litter, moss, mushrooms and clods](litter.py) sample the actual soil triangles. The bank tests check the terrain interpolation, clear walking lanes, the full sway envelope and the 50,000-triangle limit.

## Walk poses

`poses.bin` is a 112 × 48 RGBA32F texture. Each row holds 28 column-major 4 × 4 matrices. The first 27 are posed joint transforms multiplied by their inverse bind transforms. The last matrix is the posed LeafGrip transform because each fragment already places its origin at the jaws.

Rows 0 through 23 contain Walk, rows 24 through 47 LoadedWalk. Each clip omits its duplicate final key. Wrap interpolation within a clip. The tests reconstruct the full hierarchy independently using the original quaternion evaluator and verify every matrix, both reduced meshes, the path and all four cut seams.
