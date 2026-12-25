"""Inspect the shipping worker with each cargo shape in Blender's evaluated scene."""

from pathlib import Path
import sys

import bpy
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from worker.attachment import attach_leaf


ASSETS = Path(__file__).resolve().parents[3] / "assets"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(ASSETS / "worker" / "worker.glb"))
worker = scene.objects["Leafcutter"]
rig = worker.parent
socket = scene.objects["LeafGrip"]
rig.animation_data.action = bpy.data.actions["LoadedWalk"]
names = [g.name for g in worker.vertex_groups]
labels = [names[worker.data.vertices[p.vertices[0]].groups[0].group] for p in worker.data.polygons]


def collider(obj):
    current = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    points = [current.matrix_world @ v.co for v in current.data.vertices]
    return BVHTree.FromPolygons(
        points, [p.vertices[:] for p in current.data.polygons], all_triangles=True
    ), min(p.z for p in points)


cargo = []
for i in range(1, 5):
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS / "foliage" / f"cargo-{i:02}.glb"))
    for obj in set(scene.objects) - before:
        if obj.parent is None:
            attach_leaf(obj, socket)
        if obj.type == "MESH":
            cargo.append(obj)

assert len(cargo) == 4
# Sample the antennae between keys as well. A clear grip at every keyed pose
# alone can miss a thin feeler crossing a blade edge during its return stroke.
start, end = rig.animation_data.action.frame_range
intervals = 24 * 4
for i in range(intervals + 1):
    frame = start + i / intervals * (end - start)
    scene.frame_set(int(frame), subframe=frame - int(frame))
    shell, base = collider(worker)
    assert abs(base) < 0.001
    for leaf in cargo:
        other, height = collider(leaf)
        assert height > 0.12
        collisions = {labels[k] for k, _ in shell.overlap(other)}
        assert collisions == {"Mandible.L", "Mandible.R"}, (i, leaf.name, collisions)
print(
    f"All four fragments contact both mandibles and clear the rest of the worker at all {intervals+1} loaded walk samples."
)
