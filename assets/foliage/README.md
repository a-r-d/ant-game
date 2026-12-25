# A leaf in four loads

![Blade with the four harvestable pieces removed and laid out below it](preview.jpg)

[leaf.glb](leaf.glb) contains six root nodes. `Blade` and `Petiole` form a bowed, veined leaf with two old bites. Hiding any of `Cut01` through `Cut04` opens another notch in the margin. Each piece follows the same vein pattern as the surrounding leaf.

One unit is one worker body length. The leaf runs 8.5 units from the base of the blade toward +Z, with its top facing +Y. Each fragment has its origin at a corner gripped by the mandibles. The broad side is visible from +X.

| Source node | Standalone file | Height above grip |
| --- | --- | ---: |
| `Cut01` | [cargo-01.glb](cargo-01.glb) | 1.44 |
| `Cut02` | [cargo-02.glb](cargo-02.glb) | 1.35 |
| `Cut03` | [cargo-03.glb](cargo-03.glb) | 1.68 |
| `Cut04` | [cargo-04.glb](cargo-04.glb) | 1.46 |

## Pick up a fragment

When the worker finishes cutting, hide the corresponding node on that leaf. Instance its mesh under the [worker](../worker/worker.glb)'s `LeafGrip` with the identity local transform. The original node matrix places the fragment in the blade, so only apply it while the piece is attached to the plant. Any sway should pivot around the grip.

For a shot without the plant, attach the matching standalone GLB directly to `LeafGrip`. It contains a cropped copy of the original texture. A scene that already loads the leaf can share its atlas across all four cargo meshes.

These are close-up assets. The complete plant has 9,645 triangles, including 266 per detachable fragment. Each GLB embeds a procedural PNG and a single double-sided material. The game still needs a thin-leaf lighting model, animation, and tests at crowd scale.

## Regenerate and check

Run from the repository root. Generation and verification use Python with NumPy, SciPy and Pillow. The optional preview imports the exported assets into Blender and renders them in Cycles. Tested with Python 3.14.4, NumPy 2.3.5, SciPy 1.16.3, Pillow 12.1.1 and Blender 4.5.18.

```sh
python3 tools/blender/foliage/generate.py
python3 tools/blender/foliage/validate.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/foliage/preview.py
```

Edit `CUTS` in [generate.py](../../tools/blender/foliage/generate.py) to change each grip angle, bite depth or position. The validator checks mesh winding, normals, grip height, all 21 samples along each cut and the texture pixels used by the standalone files.
