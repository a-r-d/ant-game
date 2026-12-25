"""Compose a still from the actual exported GLBs. Run in Blender 4.5."""

from pathlib import Path
from random import Random
import json
import sys

import bpy
from mathutils import Euler, Matrix, Vector
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from worker.attachment import attach_leaf

ASSETS = Path(__file__).resolve().parents[3] / "assets"
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
draft = "--draft" in args
output = (
    Path(args[0])
    if args and not args[0].startswith("--")
    else ASSETS / "scene" / "preview.jpg"
)
rng = Random(178)
U = rng.uniform

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 6 if draft else 32
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 5
scene.render.resolution_x = 1760
scene.render.resolution_y = 990
scene.render.resolution_percentage = 50 if draft else 100
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 94
scene.render.filepath = str(output)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Understory")
scene.world.color = (0.005, 0.024, 0.012)


def glb(path):
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS / path))
    return [item for item in scene.objects if item not in before]


def leaves(obj):
    """Make a thin leaf glow in the morning backlight, preserving its veins."""
    tree = obj.data.materials[0].node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    albedo = bsdf.inputs["Base Color"].links[0].from_socket
    translucent = tree.nodes.new("ShaderNodeBsdfTranslucent")
    mix = tree.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.37
    tree.links.new(albedo, translucent.inputs[0])
    tree.links.new(bsdf.outputs[0], mix.inputs[1])
    tree.links.new(translucent.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], tree.nodes.get("Material Output").inputs[0])


def blender(v):
    x, y, z = v
    return Vector((x, -z, y))


bark = next(obj for obj in glb("crossing/crossing.glb") if "bark" in obj.name)
lanes = json.loads((ASSETS / "crossing" / "crossing.route.json").read_text())["lanes"]
worker = glb("worker/worker.glb")
rig = next(obj for obj in worker if obj.type == "ARMATURE")
body = next(obj for obj in worker if obj.name.startswith("Leafcutter"))
grip = next(obj for obj in worker if obj.name.startswith("LeafGrip"))


def frame(position, up, ahead, scale):
    right = up.cross(ahead).normalized()
    # Local axes are X right, Y back, Z up in Blender.
    axes = Matrix([right, up.cross(right), up]).transposed()
    return Matrix.Translation(position) @ axes.to_4x4() @ Matrix.Scale(scale, 4)


def foot_plane(lane, distance, scale):
    """Use the sampled lane frame, then settle each pose on its stance tripod."""
    path = lanes[lane]
    i = round((distance + 11.5) * 8)
    pos = blender(path[i]["p"])
    up = sum((blender(s["n"]) for s in path[i - 3 : i + 4]), Vector()).normalized()
    ahead = blender(path[i + 3]["p"]) - blender(path[i - 3]["p"])
    if lane == "left":
        ahead.negate()
    feet = []
    for bone in rig.pose.bones:
        if bone.name.startswith("Tarsus"):
            ankle = bone.head.copy()
            toe = Vector((ankle.x * 0.45, ankle.y, 0)).normalized() * 0.068
            feet.append(ankle + toe - Vector((0, 0, 0.021)))
    planted = sorted(feet, key=lambda p: p.z)[:3]
    # At the chosen stride phase the three points form a stable support plane.
    for _ in range(3):
        pose = frame(pos, up, ahead, scale)
        xyz = []
        for p in planted:
            foot = pose @ p
            hit, q, _, _ = bark.ray_cast(foot + Vector((0, 0, 2)), (0, 0, -1))
            assert hit
            xyz.append((q.x - pos.x, q.y - pos.y, q.z))
        x, y, z = np.transpose(xyz)
        a, b, h = np.linalg.solve(np.column_stack((x, y, np.ones(3))), z)
        pos.z = h
        up = Vector((-a, -b, 1)).normalized()
    return frame(pos, up, ahead, scale)


def place(z, phase, scale, cargo=None):
    rig.animation_data.action = bpy.data.actions["LoadedWalk" if cargo else "Walk"]
    time = rig.animation_data.action.frame_range[1] * phase
    scene.frame_set(int(time), subframe=time % 1)
    graph = bpy.context.evaluated_depsgraph_get()
    pose = foot_plane("right" if cargo else "left", z, scale)
    mesh = bpy.data.meshes.new_from_object(body.evaluated_get(graph), depsgraph=graph)
    ant = bpy.data.objects.new("Returning" if cargo else "Outbound", mesh)
    scene.collection.objects.link(ant)
    ant.matrix_world = pose
    if cargo:
        (load,) = glb(f"foliage/cargo-{cargo:02}.glb")
        attach_leaf(load, grip, pose)
        leaves(load)


for params in [
    (-6, 0.25, 1, 4),
    (-4, 0.79, 0.97, 1),
    (-2.375, 0.34, 0.94, 4),
    (-0.25, 0.71, 1.06, 3),
    (1.875, 0.25, 0.91, 1),
    (4, 0.16, 0.9, 4),
    (6.125, 0.86, 0.96, 3),
    (-5, 0.13, 0.9),
    (-3.25, 0.37, 0.91),
    (-1.25, 0.72, 0.94),
    (0.625, 0.21, 0.97),
    (2.5, 0.62, 0.91),
    (4.25, 0.83, 0.96),
    (6.5, 0.18, 0.97),
]:
    place(*params)
for item in worker:
    item.hide_render = True


def dew():
    """Catch a few scattered pinpoints of light at the edge of the trail."""
    water = bpy.data.materials.new("Condensation")
    water.use_nodes = True
    bsdf = water.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.94, 0.98, 1, 1)
    bsdf.inputs["IOR"].default_value = 1.333
    bsdf.inputs["Transmission Weight"].default_value = 0.96
    bsdf.inputs["Roughness"].default_value = 0.05
    drops = Random(30)
    for i in range(105):
        x, y = drops.uniform(0.72, 1.96), drops.uniform(-3.4, 2.7)
        hit, q, n, _ = bark.ray_cast((x, y, 3), (0, 0, -1))
        if not hit or n.z < 0.55 or (abs(y) < 0.7 and x < 1.22):
            continue
        radius = 0.008 + drops.random() ** 4 * 0.05
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=2, radius=radius, location=q + n * radius * 0.32
        )
        obj = bpy.context.object
        obj.rotation_euler = n.to_track_quat("Z", "Y").to_euler()
        obj.scale.z = 0.79
        for poly in obj.data.polygons:
            poly.use_smooth = True
        obj.data.materials.append(water)


dew()


def aim(obj, target):
    obj.rotation_euler = (
        (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


def light(p, q, power, size, color):
    bpy.ops.object.light_add(type="AREA", location=p)
    obj = bpy.context.object
    obj.data.energy = power
    obj.data.shape = "DISK"
    obj.data.size = size
    obj.data.color = color
    aim(obj, q)


# Backdrop uses the intact source leaf at several angles.
for i in range(19):
    point = Vector((U(-10, -4), U(-4, 10), U(-3, -0.5)))
    if i >= 12:
        point += Vector((-4, 0, 1.1))
    orientation = (
        Euler((U(-1.45, -0.38), U(-0.9, 0.9), U(-2.2, 2.2))).to_matrix().to_4x4()
    )
    branch = glb("foliage/leaf.glb")
    leaves(branch[0])
    for material in {obj.data.materials[0] for obj in branch}:
        bsdf = material.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value = 0.31
    for obj in branch:
        obj.matrix_world = Matrix.Translation(point) @ orientation

bpy.ops.mesh.primitive_plane_add(size=160, location=(0, 0, -4.1))
ground = bpy.data.materials.new("Forest floor")
ground.diffuse_color = (0.017, 0.037, 0.026, 1)
bpy.context.object.data.materials.append(ground)
light((-3.2, 1.75, 4.9), (0.75, 0.12, 0.45), 1050, 1.875, (1, 0.82, 0.49))
light((1.8, -2, 6), (1, 0, 0), 195, 5.2, (0.52, 0.73, 1))
light((4, 1, 1.4), (1.1, 0.15, 0.37), 142, 2.5, (1, 0.85, 0.62))
light((-6, 5, 4), (-8, 2, 0.5), 175, 2.8, (0.16, 0.67, 0.68))
bpy.ops.object.camera_add(location=(5.95, -3.38, 2.08))
camera = scene.camera = bpy.context.object
aim(camera, (0.35, -0.06, 0.795))
camera.data.lens = 44
dof = camera.data.dof
dof.use_dof = True
dof.aperture_fstop = 0.19
dof.focus_distance = (camera.location - Vector((0.65, 0, 0.66))).length
bpy.ops.render.render(write_still=True)
