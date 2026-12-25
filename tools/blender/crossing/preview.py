"""Review the actual exported asset by re-importing it in Blender."""

import sys
from pathlib import Path

import bpy
from mathutils import Vector

path = Path(__file__).resolve().parents[3] / "assets" / "crossing" / "crossing.glb"
args = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(path))
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (0.36, 0.485, 0.635)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.resolution_percentage = 100
scene.render.resolution_x = 1176
scene.render.resolution_y = 662
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -4.24))
mat = bpy.data.materials.new("Ground")
mat.diffuse_color = (0.024, 0.036, 0.031, 1)
bpy.context.object.data.materials.append(mat)

for p, s, e, c in [
    ((-4, 5, 9), 7, 2700, (1, 0.84, 0.62)),
    ((5, -12, 6), 5, 2050, (0.71, 0.92, 0.8)),
    ((-1, -8, 5), 7, 1750, (0.93, 0.95, 0.67)),
    ((11, 1, 2), 6, 800, (0.96, 0.74, 0.59)),
]:
    bpy.ops.object.light_add(type="AREA", location=p)
    light = bpy.context.object
    light.rotation_euler = (-Vector(p)).to_track_quat("-Z", "Y").to_euler()
    light.data.size = s
    light.data.energy = e
    light.data.color = c
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
shots = [
    ((31, 12, 16), (0, 0, -1.55), 49),
    ((6.7, 6.2, 3.3), (1.2, 2.1, -0.36), 56),
    ((0.9, 1.65, 0.89), (0.0, -0.5, 0.25), 39),
]
for k, (p, q, lens) in enumerate(shots):
    cam.location = p
    cam.rotation_euler = (Vector(q) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(Path(args[0]) / f"crossing-{k}.png")
    bpy.ops.render.render(write_still=True)
