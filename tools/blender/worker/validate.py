"""Read the GLB back. Check mesh integrity, bind pose, planted feet and clip loops."""

import json
import math
from pathlib import Path
import struct

from mesh import ORIGIN, IDENTITY, LEAF_GRIP, add, sub, cross, dot, rotate, product

PATH = Path(__file__).resolve().parents[3] / "assets" / "worker" / "worker.glb"


def unpack(path):
    data = path.read_bytes()
    magic, version, size, n, kind = struct.unpack_from("<4sIII4s", data)
    assert (magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON")
    end = 20 + n
    doc = json.loads(data[20:end])
    count, kind = struct.unpack_from("<I4s", data, end)
    binary = memoryview(data)[end + 8 :]
    assert kind == b"BIN\0" and count == len(binary) and count % 4 == end % 4 == 0

    def read(index):
        a = doc["accessors"][index]
        v = doc["bufferViews"][a["bufferView"]]
        start = v["byteOffset"]
        stop = start + v["byteLength"]
        assert start % 4 == 0 and 0 <= start < stop <= count
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        fmt = {5126: "f", 5123: "H", 5121: "B"}[a["componentType"]]
        values = list(struct.iter_unpack("<" + str(width) + fmt, binary[start:stop]))
        assert len(values) == a["count"] and all(math.isfinite(x) for row in values for x in row)
        return values

    return doc, read


def pose(nodes, tracks, frame):
    """Reconstruct world-space transforms for the worker's rigid skeleton."""
    world = {}

    def visit(i, p, q):
        node = nodes[i]
        offset = (
            tracks[i, "translation"][frame] if (i, "translation") in tracks else node["translation"]
        )
        rotation = tracks[i, "rotation"][frame] if (i, "rotation") in tracks else IDENTITY
        p = add(p, rotate(q, offset))
        q = product(q, rotation)
        world[i] = p, q
        for child in node.get("children", []):
            visit(child, p, q)

    visit(0, ORIGIN, IDENTITY)
    return world


def check_animation(nodes, clip, read, bind):
    tracks = {}
    for channel in clip["channels"]:
        target = channel["target"]
        sampler = clip["samplers"][channel["sampler"]]
        t = read(sampler["input"])
        assert t[0] == (0,) and all(a < b for a, b in zip(t, t[1:]))
        values = read(sampler["output"])
        assert len(values) == len(t) == 25 and values[0] == values[-1]
        if target["path"] == "rotation":
            assert all(abs(dot(q, q) - 1) < 1e-6 for q in values)
        tracks[target["node"], target["path"]] = values

    stride = clip["extras"]["stride"]
    feet = [i for i, node in enumerate(nodes) if node["name"].startswith("Tarsus.")]
    assert len(feet) == 6
    previous = {}
    for frame in range(len(t)):
        world = pose(nodes, tracks, frame)
        planted = {}
        for i in feet:
            p, q = world[i]
            assert math.dist(q, IDENTITY) < 1e-6
            delta = sub(p, bind[i][0])
            assert abs(delta[0]) < 1e-6 and delta[1] >= -1e-6
            if delta[1] < 1e-6:
                z = delta[2] + stride * frame / (len(t) - 1)
                if i in previous:
                    assert abs(previous[i] - z) < 1e-6, "Sliding foot in " + clip["name"]
                planted[i] = z
        assert len(planted) == (6 if not stride or frame % 12 == 0 else 3)
        previous = planted
    print(clip["name"], "loops with flat stance over", stride, "body lengths")


def validate():
    doc, read = unpack(PATH)
    nodes = doc["nodes"]
    bind = pose(nodes, {}, 0)
    grip = next(i for i, node in enumerate(nodes) if node["name"] == "LeafGrip")
    assert math.dist(bind[grip][0], LEAF_GRIP) < 1e-6
    skin = doc["skins"][0]
    matrices = read(skin["inverseBindMatrices"])
    assert len(skin["joints"]) == len(matrices) == 27
    for i, inv in zip(skin["joints"], matrices):
        assert math.dist(add(bind[i][0], inv[12:15]), ORIGIN) < 1e-6

    primitives = doc["meshes"][0]["primitives"]
    attrs = primitives[0]["attributes"]
    arrays = {name: read(idx) for name, idx in attrs.items()}
    pos = arrays["POSITION"]
    assert all(len(rows) == len(pos) for rows in arrays.values())
    assert all(abs(dot(n, n) - 1) < 1e-6 for n in arrays["NORMAL"])
    detail = arrays["TEXCOORD_0"]
    assert all(0 <= weight <= 1 for weight, _ in detail)
    assert {kind for _, kind in detail} == {0, 1, 2}
    assert all(w == (255, 0, 0, 0) for w in arrays["WEIGHTS_0"])
    assert doc["accessors"][attrs["WEIGHTS_0"]]["normalized"]
    names = [nodes[skin["joints"][j[0]]]["name"] for j in arrays["JOINTS_0"]]
    assert set(names) == {nodes[i]["name"] for i in skin["joints"]}
    for name in set(names):
        if name.startswith("Tarsus."):
            assert min(p[1] for p, n in zip(pos, names) if n == name) == 0

    triangles = 0
    for prim in primitives:
        assert prim["attributes"] == attrs
        idx = [x for x, in read(prim["indices"])]
        assert len(idx) % 3 == 0 and max(idx) < len(pos)
        assert all(detail[i][1] == prim["material"] for i in idx)
        for i in range(0, len(idx), 3):
            p, q, r = [pos[j] for j in idx[i : i + 3]]
            n = cross(sub(q, p), sub(r, p))
            assert dot(n, n) > 1e-26
        triangles += len(idx) // 3
        if prim["material"] == 0:
            body = [
                pos[i][2]
                for i in idx
                if names[i] in {"Body", "Head", "Gaster", "Mandible.L", "Mandible.R"}
            ]
            assert abs(max(body) - min(body) - 1) < 1e-6

    assert triangles <= 30000
    print(len(pos), "vertices,", triangles, "triangles,", len(matrices), "rigid joints")
    assert [a["name"] for a in doc["animations"]] == ["Idle", "Walk", "LoadedWalk"]
    for clip in doc["animations"]:
        check_animation(nodes, clip, read, bind)


if __name__ == "__main__":
    validate()
