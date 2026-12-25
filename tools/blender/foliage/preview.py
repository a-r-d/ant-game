"""Render a contact sheet from the five exported GLBs in Blender."""

import math
import bpy
from mathutils import Vector
from pathlib import Path

OUT = Path(__file__).resolve().parents[3] / "assets" / "foliage"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def add(path, loc, rot, hide=False):
    bpy.ops.import_scene.gltf(filepath=str(path))
    objs = list(bpy.context.selected_objects)
    parent = bpy.data.objects.new("Spawn", None)
    scene.collection.objects.link(parent)
    for m in objs:
        if m.parent is None:
            m.parent = parent
        if hide and m.name.startswith("Cut"):
            m.hide_render = True
    parent.location = loc
    parent.rotation_euler = rot


r = math.radians
add(OUT / "leaf.glb", (-3.37, 0.89, 1.1), (0, 0, r(92)), hide=True)
for i in range(4):
    add(
        OUT / f"cargo-0{i+1}.glb",
        (-2.15 + i * 2.17, -2.2, 0.6),
        (0, r(-91), r(-16 + 7 * i)),
    )
mat = bpy.data.materials.new("Ground")
mat.diffuse_color = (0.018, 0.037, 0.021, 1.0)
mat.roughness = 1
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
bpy.context.object.data.materials.append(mat)


def aim(obj, at):
    obj.rotation_euler = (Vector(at) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(point, color, energy, size):
    bpy.ops.object.light_add(type="AREA", location=point)
    l = bpy.context.object
    l.data.energy = energy
    l.data.color = color
    l.data.shape = "DISK"
    l.data.size = size
    aim(l, (0, 0, 0))


light((-4, 3, 8), (1, 0.99, 0.8), 780, 6)
light((3, -4, 6), (0.65, 0.86, 1), 330, 7)
bpy.ops.object.camera_add(location=(0.3, -2.6, 20))
cam = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 10.85
aim(cam, (0.3, 0, 0.9))
scene.camera = cam
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (0.13, 0.18, 0.11)
scene.render.engine = "CYCLES"
scene.cycles.samples = 20
scene.cycles.use_denoising = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 820
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.filepath = str(OUT / "preview.jpg")
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 94
bpy.ops.render.render(write_still=True)
