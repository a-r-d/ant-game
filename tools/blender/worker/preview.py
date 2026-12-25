"""Render the shipped GLB in Blender, with an optional cargo mesh for inspection."""

from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from worker.attachment import attach_leaf

ASSETS = Path(__file__).resolve().parents[3] / "assets"
WORKER = ASSETS / "worker"
args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
cargo = "--cargo" in args
top = "--top" in args
quick = "--quick" in args

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 8 if quick else 32
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = (1170, 1280) if cargo else (1450, 940)
scene.render.resolution_percentage = 60 if quick else 100
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 95
scene.render.filepath = str(
    WORKER / ("loaded.jpg" if cargo else "top.jpg" if top else "preview.jpg")
)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"

scene.world = bpy.data.worlds.new("Sky")
scene.world.use_nodes = True
scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.58, 0.71, 0.9, 1)
scene.world.node_tree.nodes.get("Background").inputs[1].default_value = 0.42


def microrelief(material_name, compound=False):
    """Cycles counterpart to the browser's procedural cuticle and eye highlights."""
    tree = bpy.data.materials[material_name].node_tree
    shader = next(node for node in tree.nodes if node.type == "BSDF_PRINCIPLED")
    coords = tree.nodes.new("ShaderNodeTexCoord")
    bump = tree.nodes.new("ShaderNodeBump")
    if compound:
        facets = tree.nodes.new("ShaderNodeTexVoronoi")
        facets.inputs["Scale"].default_value = 279
        facets.inputs["Randomness"].default_value = 0.21
        tree.links.new(coords.outputs["Object"], facets.inputs["Vector"])
        tree.links.new(facets.outputs["Distance"], bump.inputs["Height"])
        bump.inputs["Distance"].default_value = 0.00038
        bump.invert = True
    else:
        # Stretch the grain in the head-to-tail direction. TEXCOORD_0.x
        # attenuates relief over the smoother leg joints and abdominal plates.
        scale = tree.nodes.new("ShaderNodeVectorMath")
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = (1.0, 0.42, 1.0)
        tree.links.new(coords.outputs["Object"], scale.inputs[0])
        grain = tree.nodes.new("ShaderNodeTexNoise")
        grain.inputs["Scale"].default_value = 162
        grain.inputs["Detail"].default_value = 2.0
        tree.links.new(scale.outputs["Vector"], grain.inputs["Vector"])
        tree.links.new(grain.outputs["Fac"], bump.inputs["Height"])
        bump.inputs["Distance"].default_value = 0.0018
        split = tree.nodes.new("ShaderNodeSeparateXYZ")
        tree.links.new(coords.outputs["UV"], split.inputs["Vector"])
        tree.links.new(split.outputs["X"], bump.inputs["Strength"])
    tree.links.new(bump.outputs["Normal"], shader.inputs["Normal"])


bpy.ops.import_scene.gltf(filepath=str(WORKER / "worker.glb"))
microrelief("Chestnut chitin")
microrelief("Compound eyes", compound=True)
for obj in scene.objects:
    if obj.type == "ARMATURE":
        if cargo:
            obj.animation_data.action = bpy.data.actions["LoadedWalk"]
            scene.frame_set(3)
        else:
            obj.data.pose_position = "REST"
        print("Imported rig", len(obj.data.bones), "bones")
bpy.context.view_layer.update()
if cargo:
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS / "foliage" / "cargo-01.glb"))
    for obj in set(scene.objects) - before:
        if obj.parent is None:
            attach_leaf(obj, scene.objects["LeafGrip"])

bpy.ops.mesh.primitive_plane_add(size=100, location=(0, 0, -0.0002))
plane = bpy.context.object
mat = bpy.data.materials.new("Sage paper")
mat.diffuse_color = (0.086, 0.130, 0.100, 1)
mat.roughness = 1
plane.data.materials.append(mat)


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def light(place, size, power, color):
    bpy.ops.object.light_add(type="AREA", location=place)
    obj = bpy.context.object
    obj.data.shape = "DISK"
    obj.data.energy = power
    obj.data.size = size
    obj.data.color = color
    aim(obj, (0, 0, 0.18))


light((1, -1.5, 2.8), 1.7, 85, (1, 0.91, 0.78))
light((-2, 1, 1.6), 1.1, 120, (1, 0.82, 0.54))
light((1.7, 2, 0.9), 2.5, 27, (0.63, 0.76, 1))
light((0.4, -2.8, 0.68), 0.7, 12, (1, 0.88, 0.69))

bpy.ops.object.camera_add(
    location=((0.001, -0.001, 3) if top else (2.5, -1.47, 1.57) if cargo else (2.5, -1.02, 1.51))
)
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 2.19 if top else 2.10 if cargo else 1.61
aim(scene.camera, (0, -0.044, 0.19) if not cargo else (0, -0.18, 0.81))
bpy.ops.render.render(write_still=True)
