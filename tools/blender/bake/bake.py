"""Convert the project's rigid glTF meshes and walk clips into GPU buffer images."""

import json
from math import fsum, sin
from pathlib import Path
import struct

from alate import alate
from annex import annex, store_leaf
from wing import wing
from chamber import chamber, clod
from midden import hollow, husk, midden
from feed import flake, ration, tip
from queen import queen
from royal import alcove, egg
from lining import lining
from beetle import beetle
from blossom import blossom
from midge import midge
from butterfly import butterfly, perch
from groundcover import groundcover
from cacao import cacao
from cacao_grove import understory
from rainforest import buttress, rainforest
from recess import recess
from nursery import larva, pupa
from vault import mycelium, vault
from garden import brood, cache, garden
from banks import Banks
from glade import glade
from wilds import split_grove, reach, piper, inga, tuft, duff
from cuticle import shade_cuticle
from epiphytes import refine
from trails import bank_texture, mark_bark
from lod import simplify, simplify_leaf
from loam import loam

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "web" / "dist" / "art"
SOURCES = {
    "worker": "worker/worker.glb",
    "twig": "crossing/crossing.glb",
    "leaf": "foliage/leaf.glb",
    **{f"cargo{i}": f"foliage/cargo-{i:02d}.glb" for i in range(1, 5)},
}
UNIT = (1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)
VERTEX = struct.Struct("<12f")
MATRIX = struct.Struct("<16f")
GRIP = 27
FRAMES = 24


class Glb:
    """Only the attribute formats and embedded images used in this repository."""

    def __init__(self, path):
        data = path.read_bytes()
        magic, version, size, n, kind = struct.unpack_from("<4sIII4s", data)
        if (magic, version, size, kind) != (b"glTF", 2, len(data), b"JSON"):
            raise ValueError(f"Bad GLB header in {path}")
        self.doc = json.loads(data[20 : 20 + n])
        size, kind = struct.unpack_from("<I4s", data, 20 + n)
        self.data = memoryview(data)[28 + n :]
        if kind != b"BIN\0" or size != len(self.data):
            raise ValueError(f"Bad binary chunk in {path}")

    def view(self, index):
        info = self.doc["bufferViews"][index]
        start = info.get("byteOffset", 0)
        end = start + info["byteLength"]
        if info["buffer"] != 0 or end > len(self.data):
            raise ValueError("Expected an embedded glTF buffer")
        return self.data[start:end]

    def read(self, index):
        a = self.doc["accessors"][index]
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        fmt = {5121: "B", 5123: "H", 5125: "I", 5126: "f"}[a["componentType"]]
        record = struct.Struct("<" + fmt * n)
        data = self.view(a["bufferView"])
        info = self.doc["bufferViews"][a["bufferView"]]
        stride = info.get("byteStride", record.size)
        start = a.get("byteOffset", 0)
        rows = [record.unpack_from(data, start + i * stride) for i in range(a["count"])]
        if a.get("normalized"):
            scale = {"B": 255, "H": 65535}[fmt]
            return [tuple(x / scale for x in row) for row in rows]
        return rows

    def texture(self, material, normal=False):
        info = self.doc["materials"][material]
        ref = info.get("normalTexture") if normal else info["pbrMetallicRoughness"].get("baseColorTexture")
        if ref is None:
            return None
        source = self.doc["textures"][ref["index"]]["source"]
        image = self.doc["images"][source]
        if image["mimeType"] != "image/png":
            raise ValueError("Expected an embedded PNG")
        return image["bufferView"]


def transform(m, v, w):
    # glTF and the shader both use column-major matrices.
    x, y, z = v
    return tuple(m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] * w for i in range(3))


def compose(a, b):
    return tuple(
        fsum(a[k * 4 + row] * b[col * 4 + k] for k in range(4))
        for col in range(4)
        for row in range(4)
    )


def local(node, translation, rotation):
    if "scale" in node:
        raise ValueError("Expected a rigid node")
    if "matrix" in node:
        return tuple(node["matrix"])
    x, y, z, w = rotation
    return (
        1 - 2 * (y * y + z * z),
        2 * (x * y + z * w),
        2 * (x * z - y * w),
        0,
        2 * (x * y - z * w),
        1 - 2 * (x * x + z * z),
        2 * (y * z + x * w),
        0,
        2 * (x * z + y * w),
        2 * (y * z - x * w),
        1 - 2 * (x * x + y * y),
        0,
        *translation,
        1,
    )


def world_matrices(doc, tracks=None, frame=0):
    result = {}

    def visit(i, parent):
        node = doc["nodes"][i]
        t = node.get("translation", (0, 0, 0))
        q = node.get("rotation", (0, 0, 0, 1))
        if tracks:
            if (i, "translation") in tracks:
                t = tracks[i, "translation"][frame]
            if (i, "rotation") in tracks:
                q = tracks[i, "rotation"][frame]
        world = compose(parent, local(node, t, q))
        result[i] = world
        for child in node.get("children", []):
            visit(child, world)

    for root in doc["scenes"][doc["scene"]]["nodes"]:
        visit(root, UNIT)
    return result


def bake_poses(glb):
    doc = glb.doc
    (skin,) = doc["skins"]
    inverse = glb.read(skin["inverseBindMatrices"])
    joints = skin["joints"]
    grip = next(i for i, node in enumerate(doc["nodes"]) if node["name"] == "LeafGrip")
    if len(joints) != GRIP or len(inverse) != GRIP:
        raise ValueError("Browser rig expects 27 joints plus LeafGrip")
    poses = bytearray()
    for name in ("Walk", "LoadedWalk"):
        clip = next(c for c in doc["animations"] if c["name"] == name)
        tracks = {}
        for channel in clip["channels"]:
            sampler = clip["samplers"][channel["sampler"]]
            target = channel["target"]
            values = glb.read(sampler["output"])
            times = glb.read(sampler["input"])
            if len(values) != FRAMES + 1 or values[0] != values[-1]:
                raise ValueError("Expected a looping 24-interval animation")
            if len(times) != len(values) or any(
                abs(t[0] - times[-1][0] * i / FRAMES) > 1e-6 for i, t in enumerate(times)
            ):
                raise ValueError("Expected evenly spaced animation keys")
            tracks[target["node"], target["path"]] = values
        for f in range(FRAMES):
            world = world_matrices(doc, tracks, f)
            for joint, inv in zip(joints, inverse):
                poses.extend(MATRIX.pack(*compose(world[joint], inv)))
            # Cargo vertices already use the grip as origin, unlike skinned vertices.
            poses.extend(MATRIX.pack(*world[grip]))
    return poses


def foot_weights(glb, arrays):
    """Project each tarsus onto its ankle-to-claw axis in the rest pose."""
    pivots = world_matrices(glb.doc)
    joints = glb.doc["skins"][0]["joints"]
    feet = {i: [] for i, node in enumerate(joints)
            if glb.doc["nodes"][node]["name"].startswith("Tarsus.")}
    points = arrays["POSITION"]
    for i, (joint, *_) in enumerate(arrays["JOINTS_0"]):
        if joint in feet:
            feet[joint].append(i)
    weights = {}
    for joint, indices in feet.items():
        tips = [points[i] for i in indices if points[i][1] == 0]
        if len(tips) != 2:
            raise ValueError("Expected two grounded claws per foot")
        x, _, z = pivots[joints[joint]][12:15]
        dx = (tips[0][0] + tips[1][0]) * 0.5 - x
        dz = (tips[0][2] + tips[1][2]) * 0.5 - z
        for i in indices:
            a, _, b = points[i]
            t = ((a - x) * dx + (b - z) * dz) / (dx * dx + dz * dz)
            weights[i] = 1.0 if points[i][1] == 0 else min(1.0, max(0.0, t))
    return weights


def append_vertices(vertices, glb, attrs, matrix, tag):
    arrays = {name: glb.read(index) for name, index in attrs.items()}
    count = len(arrays["POSITION"])
    if any(len(stream) != count for stream in arrays.values()):
        raise ValueError("Mismatched vertex counts")
    if "WEIGHTS_0" in arrays and any(w != (1, 0, 0, 0) for w in arrays["WEIGHTS_0"]):
        raise ValueError("Browser rig expects one joint per vertex")
    feet = foot_weights(glb, arrays) if "JOINTS_0" in arrays else {}
    for i, (p, n) in enumerate(zip(arrays["POSITION"], arrays["NORMAL"])):
        if matrix != UNIT:
            p = transform(matrix, p, 1)
            n = transform(matrix, n, 0)
        color = arrays["COLOR_0"][i][:3] if "COLOR_0" in arrays else (1, 1, 1)
        uv = arrays["TEXCOORD_0"][i] if "TEXCOORD_0" in arrays else (0, 0)
        joint = arrays["JOINTS_0"][i][0] if "JOINTS_0" in arrays else tag
        if "JOINTS_0" in arrays and uv[1] == 0:
            color = shade_cuticle(p, n, color)
        if i in feet:
            uv = (uv[0], -feet[i])
        vertices.extend(VERTEX.pack(*p, *n, *color, *uv, joint))
    return count


def bake_mesh(name, glb, out):
    vertices = bytearray()
    indices = []
    textures = set()
    for i, matrix in world_matrices(glb.doc).items():
        node = glb.doc["nodes"][i]
        if "mesh" not in node:
            continue
        # Several materials on the worker share the same vertex attributes.
        streams = {}
        for prim in glb.doc["meshes"][node["mesh"]]["primitives"]:
            if prim.get("mode", 4) != 4:
                raise ValueError("Expected indexed triangles")
            texture = glb.texture(prim["material"])
            if texture is not None:
                textures.add(texture)
            tag = GRIP if name.startswith("cargo") else (-1 if texture is not None else -2)
            if name == "twig" and texture is not None:
                normal = glb.texture(prim["material"], normal=True)
                if normal is None:
                    raise ValueError("Expected a tangent-space bark normal map")
                (out / "bark-normal.png").write_bytes(glb.view(normal))
                tag = -5
            attrs = prim["attributes"]
            key = tag, tuple(sorted(attrs.items()))
            if key not in streams:
                base = len(vertices) // VERTEX.size
                count = append_vertices(vertices, glb, attrs, matrix, tag)
                streams[key] = base, count
            base, count = streams[key]
            faces = glb.read(prim["indices"])
            if len(faces) % 3 or any(j >= count for j, in faces):
                raise ValueError("Invalid triangle index")
            indices.extend(base + j for j, in faces)
    if name != "worker":
        (texture,) = textures
        (out / f"{name}.png").write_bytes(glb.view(texture))
    return vertices, indices


def mobile_margins(rows):
    """Keep the grip rows rigid, stripping adjacent tissue toward the midrib."""
    center = rows[0][10]
    ribs = {v[9]: v for v in rows if v[10] == center}
    for v in rows:
        u, side = v[9], v[10] > center
        zones = ((0.232, 0.396), (0.520, 0.669)) if side else ((0.300, 0.439), (0.600, 0.744))
        gap = min(max(a - u, u - b, 0) for a, b in zones)
        # The unused side of each gap retreats in scallops. The rows at
        # both insert seams stay exactly where the cargo meshes expect.
        t = min(1, gap / 0.054)
        tooth = 0.79 + 0.09 * sin(99 * u + 3 * side) + 0.035 * sin(157 * u)
        yield (*v[:6], *ribs[u][:2], tooth * t * t * (3 - 2 * t), *v[9:11], -8)


def peel_vectors(rows, section):
    """Encode the direction across each insert in the jaw's local frame.

    The two end rows are single vertices. All other rows have eight columns.
    Preserve the original positions, UVs and normals for ordinary loads.
    """
    by_row = {}
    for v in rows:
        by_row.setdefault(v[9], []).append(v)
    for row in by_row.values():
        if len(row) not in (1, 8):
            raise ValueError("Unexpected cutting topology")
        x, y, z = (b - a for a, b in zip(row[0][:3], row[-1][:3]))
        # Keep V fixed to the exposed tissue, to within half an atlas texel.
        width = round(256 * (row[-1][10] - row[0][10]))
        if abs(x) >= 0.5 or abs(y) >= 2 or abs(z) >= 1:
            raise ValueError("Cutting exceeds grip-space packing range")
        for column, v in enumerate(row):
            yield (*v[:6], x + section, y + 4 * column, z + 2 * width, *v[9:])


def harvest_blade(glb, vertices, out):
    """Give each removable insert the position of its seam in the color channel.

    The high-detail blade is textured, so this channel is free. Vertices at
    the same U follow one transverse row. Collapse each row onto its innermost
    point and both color and shadow triangles vanish into the cut edge.
    """
    result = bytearray()
    cuts = bytearray()
    start = 0
    for i, matrix in world_matrices(glb.doc).items():
        node = glb.doc["nodes"][i]
        prim, = glb.doc["meshes"][node["mesh"]]["primitives"]
        count = glb.doc["accessors"][prim["attributes"]["POSITION"]]["count"]
        end = start + count * VERTEX.size
        rows = list(VERTEX.iter_unpack(vertices[start:end]))
        start = end
        name = node["name"]
        if name == "Blade":
            for v in mobile_margins(rows):
                result.extend(VERTEX.pack(*v))
            continue
        if name == "Petiole":
            for v in rows:
                result.extend(VERTEX.pack(*v[:6], *v[:2], -1, *v[9:11], -8))
            continue
        section = int(name[3:])
        if section != len(cuts) // MATRIX.size + 1:
            raise ValueError("Unexpected section order")
        cuts.extend(MATRIX.pack(*matrix))
        seams = {}
        for v in rows:
            u = v[9]
            if u not in seams or abs(v[10] - 0.5) < abs(seams[u][10] - 0.5):
                seams[u] = v
        for v in rows:
            result.extend(VERTEX.pack(*v[:6], *seams[v[9]][:3], *v[9:11], -8 - section))
    if len(cuts) != MATRIX.size * 4 or len(result) != len(vertices):
        raise ValueError("Expected one blade and four removable cuts")
    (out / "cuts.bin").write_bytes(cuts)
    return result


def save_mesh(out, name, vertices, indices):
    with (out / f"{name}.bin").open("wb") as f:
        f.write(vertices)
        f.write(struct.pack(f"<{len(indices)}I", *indices))
    return {"vertices": len(vertices) // VERTEX.size, "indices": len(indices)}


def bake(out):
    out.mkdir(parents=True, exist_ok=True)
    index = {}
    for name, source in SOURCES.items():
        glb = Glb(ROOT / "assets" / source)
        vertices, indices = bake_mesh(name, glb, out)
        if name == "twig":
            detail = list(VERTEX.iter_unpack(vertices))
            indices = refine(detail, indices)
            mark_bark(detail)
            vertices = b"".join(VERTEX.pack(*v) for v in detail)
        runtime = vertices
        if name == "leaf":
            runtime = harvest_blade(glb, vertices, out)
        elif name.startswith("cargo"):
            vectors = peel_vectors(VERTEX.iter_unpack(vertices), int(name[-1]) - 1)
            runtime = b"".join(VERTEX.pack(*v) for v in vectors)
        index[name] = save_mesh(out, name, runtime, indices)
        if name == "worker":
            (out / "poses.bin").write_bytes(bake_poses(glb))
            names = [glb.doc["nodes"][j]["name"] for j in glb.doc["skins"][0]["joints"]]
            # Exclude the third material (open, tapering hairs). Each remaining
            # primitive has its own run of closed ring sweeps.
            primitives = glb.doc["meshes"][0]["primitives"]
            groups = [
                [i for i, in glb.read(p["indices"])] for p in primitives if p["material"] != 2
            ]
            low, faces = simplify(list(VERTEX.iter_unpack(vertices)), groups, names)
            packed = b"".join(VERTEX.pack(*v) for v in low)
            index["worker-low"] = save_mesh(out, "worker-low", packed, faces)
            winged, wing_faces = alate(low, faces)
            packed = b"".join(VERTEX.pack(*v) for v in winged)
            index["alate"] = save_mesh(out, "alate", packed, wing_faces)
        if name == "leaf":
            petiole = glb.doc["meshes"][-1]["primitives"][0]
            count = glb.doc["accessors"][petiole["attributes"]["POSITION"]]["count"]
            low, faces = simplify_leaf(list(VERTEX.iter_unpack(vertices)), count)
            packed = b"".join(VERTEX.pack(*v) for v in low)
            index["leaf-low"] = save_mesh(out, "leaf-low", packed, faces)
    # Keep all four material channels independent of image decoding,
    # color profiles and premultiplied alpha.
    (out / "loam.bin").write_bytes(loam())
    banks, faces = Banks().build()
    (out / "banks.png").write_bytes(bank_texture())
    index["banks"] = save_mesh(out, "banks", b"".join(VERTEX.pack(*v) for v in banks), faces)
    back = set()
    grove, faces = glade(banks, back)
    (grove, faces), (rear, rear_faces) = split_grove(grove, faces, back)
    index["backdrop"] = save_mesh(out, "backdrop", b"".join(VERTEX.pack(*v) for v in rear), rear_faces)
    (out / "glade.png").write_bytes(bank_texture(glade=True))
    index["glade"] = save_mesh(out, "glade", b"".join(VERTEX.pack(*v) for v in grove), faces)
    for build in (
        reach, piper, inga, tuft, cacao, duff, understory, buttress, rainforest, groundcover,
        butterfly, perch, beetle, blossom, midge,
        chamber, garden, cache, brood, queen, alcove, egg, hollow, midden, husk,
        ration, flake, tip, clod, annex, store_leaf, vault, mycelium, wing, larva, pupa, lining, recess,
    ):
        vertices, faces = build()
        packed = b"".join(VERTEX.pack(*v) for v in vertices)
        name = build.__name__.replace("_", "-")
        index[name] = save_mesh(out, name, packed, faces)
        if build is midge:
            index[name]["solid"] = next(i for i, v in enumerate(faces) if vertices[v][-1] == -118)
    (out / "index.json").write_text(json.dumps(index, indent=2) + "\n")


if __name__ == "__main__":
    bake(OUT)
