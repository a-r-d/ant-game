# A leaf in four loads

![Blade with the four harvestable pieces removed and laid out below it](preview.jpg)

[leaf.glb](leaf.glb) contains six root nodes. `Blade` and `Petiole` form a bowed, veined leaf with two old bites. Hiding any of `Cut01` through `Cut04` opens another notch in the margin. Follow a vein across a cut and it lines up with the surrounding leaf. The small scallops on three of the fragments were already there when the ant arrived.

One unit is one worker body length. The leaf runs 8.5 units from the base of the blade toward +Z, with its top facing +Y. Each fragment has its origin at a corner gripped by the mandibles. The broad side is visible from +X.

| Source node | Standalone file | Height above grip |
| --- | --- | ---: |
| `Cut01` | [cargo-01.glb](cargo-01.glb) | 1.41 |
| `Cut02` | [cargo-02.glb](cargo-02.glb) | 1.30 |
| `Cut03` | [cargo-03.glb](cargo-03.glb) | 1.57 |
| `Cut04` | [cargo-04.glb](cargo-04.glb) | 1.43 |

## Pick up a fragment

When the worker finishes cutting, hide the corresponding node on that leaf. Instance its mesh under the [worker](../worker/worker.glb)'s `LeafGrip` with the [attachment offset](../worker/README.md) for an upright GLB, or fold the base into the grip as in the [browser shaders](../../tools/blender/bake/README.md). The original node matrix places the fragment in the blade, so only apply it while the piece is attached to the plant. Any sway should pivot around the grip.

For a shot without the plant, use the same offset for the matching standalone GLB. It contains a cropped copy of the original texture. A scene that already loads the leaf can share its atlas across all four cargo meshes.

The complete plant has 9,645 triangles, including 266 per detachable fragment. Each GLB embeds a procedural PNG and a single double-sided material. The relief follows the main veins. The texture adds the fine network between them, reddish pinpricks and a pale border that follows the curled edge. The [browser scene](../../docs/browser.md) lights both sides of a fragment as the worker turns.

## Regenerate and check

Run from the repository root. Generation and verification use Python with NumPy, SciPy and Pillow. The optional preview imports the exported assets into Blender and renders them in Cycles. Tested with Python 3.14.4, NumPy 2.3.5, SciPy 1.16.3, Pillow 12.1.1 and Blender 4.5.18.

```sh
python3 tools/blender/foliage/generate.py
python3 tools/blender/foliage/validate.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/foliage/preview.py
```

Edit `CUTS` in [generate.py](../../tools/blender/foliage/generate.py) to change each grip angle, bite depth or position. Keep the scallops in `missing_margin` inside the corresponding fragments and clear of the grips. The validator checks mesh winding, normals, grip height, all 21 samples along each cut and the texture pixels used by the standalone files.
