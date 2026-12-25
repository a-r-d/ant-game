# Fallen twig crossing

A single close-up prop for the first graphics milestone. The raised callus and broken branch mark one side of the path. Clusters of lichen, moss and bronze capsules grow along the shoulders, leaving two clear lanes across the crown.

The GLB has two meshes and 61,536 triangles. The bark uses two embedded 640 × 1280 PNGs generated from the same height field as the geometry. Read the base color as sRGB and the tangent-space normal map as linear data. Preserve vertex colors on the second mesh for the broken ends, plants and supporting stones.

## Placement

One unit is a worker body length. The twig runs roughly 24 units along +Z, is about four units wide, and has a crown near Y = 0. The stone feet can sit in a stream bed near Y = -4.2. The rocks extend roughly four units to either side. Banks and water belong in the surrounding scene.

Use the matching `crossing.route.json` in the same local glTF coordinates. The `left` and `right` lanes are on the negative and positive X sides of the `center` path. All three arrays run toward +Z. Each holds 185 samples from Z = -11.5 through +11.5 at 0.125 intervals, leaving a little clearance from the torn ends.

- `p` gives the bark position as [X, Y, Z].
- `n` gives the unit vertex normal. Normalize again after interpolation.
- `s` gives arc length from that lane's first point. Use this for speed along the track. Reverse the distance and the forward vector for opposing traffic.

Find a worker's tangent using neighboring positions, project it onto the surface and use the normal for local up. The paths follow the bark under the body. For close shots, test each planted foot against the nearby surface. The [assembled preview](../../tools/blender/scene/preview.py) fits the stance tripod to the bark for one frame. The adjacent ground still needs approach paths.

## Rebuild

Run from the repository root with Blender 4.5 LTS and Python 3.10 or newer. All source geometry, colors and texture fields are procedural. Blender supplies NumPy. The validation script only uses the Python standard library.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/crossing/generate.py
python3 tools/blender/crossing/validate.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/crossing/preview.py -- /tmp/crossing-review
```

Generation replaces the GLB and the matching route. Validation checks the geometry, embedded image headers, lane spacing and path samples against the exported vertex positions and normals. The last command reimports the GLB for an overview, the branch scar and a low view along the twig.
