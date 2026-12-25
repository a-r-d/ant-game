"""Sanity check the exported geometry, embedded maps and the path contract."""

import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[3] / "assets" / "crossing"


def read_crossing():
    glb = (ROOT / "crossing.glb").read_bytes()
    magic, version, size, length, tag = struct.unpack_from("<4sIII4s", glb)
    assert (magic, version, size, tag) == (b"glTF", 2, len(glb), b"JSON")
    doc = json.loads(glb[20 : 20 + length])
    size, tag = struct.unpack_from("<I4s", glb, 20 + length)
    data = memoryview(glb)[28 + length :]
    assert tag == b"BIN\0" and len(data) == size
    assert doc["buffers"] == [{"byteLength": size}]
    assert len(doc["images"]) == 2
    assert all(
        not node.keys() & {"translation", "rotation", "scale", "matrix"}
        for node in doc["nodes"]
    )
    for image in doc["images"]:
        view = doc["bufferViews"][image["bufferView"]]
        start = view["byteOffset"]
        assert data[start : start + 8] == b"\x89PNG\r\n\x1a\n"

    def values(index):
        accessor = doc["accessors"][index]
        view = doc["bufferViews"][accessor["bufferView"]]
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[accessor["type"]]
        code = {5126: "f", 5123: "H", 5125: "I"}[accessor["componentType"]]
        record = struct.Struct("<" + code * width)
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", record.size)
        return [
            record.unpack_from(data, start + i * stride)
            for i in range(accessor["count"])
        ]

    triangles = 0
    bark = {}
    for mesh in doc["meshes"]:
        for prim in mesh["primitives"]:
            assert prim.get("mode", 4) == 4
            attrs = {k: values(v) for k, v in prim["attributes"].items()}
            vertices = attrs["POSITION"]
            assert all(len(stream) == len(vertices) for stream in attrs.values())
            assert all(
                math.isfinite(value)
                for stream in attrs.values()
                for row in stream
                for value in row
            )
            assert all(abs(math.hypot(*n) - 1) < 1e-5 for n in attrs["NORMAL"])
            indices = [v for v, in values(prim["indices"])]
            assert len(indices) % 3 == 0 and max(indices) < len(vertices)
            triangles += len(indices) // 3
            for i in range(0, len(indices), 3):
                p, q, r = (vertices[index] for index in indices[i : i + 3])
                a, b, c = (y - x for x, y in zip(p, q))
                d, e, f = (y - x for x, y in zip(p, r))
                assert math.hypot(b * f - c * e, c * d - a * f, a * e - b * d) > 1e-12
            if "TEXCOORD_0" in attrs:
                assert "TANGENT" in attrs
                for p, n in zip(vertices, attrs["NORMAL"]):
                    bark[tuple(round(v, 6) for v in p)] = n
            else:
                assert "COLOR_0" in attrs
    print(f"{triangles:,} triangles in {len(doc['meshes'])} meshes")
    return bark


def check_route(bark):
    route = json.loads((ROOT / "crossing.route.json").read_text())
    assert route["version"] == 1
    lanes = route["lanes"]
    for lane in lanes.values():
        assert len(lane) == 185
        length = 0
        for i, item in enumerate(lane):
            p, n = item["p"], item["n"]
            assert p[2] == i / 8 - 11.5
            assert n[1] > 0.5 and math.dist(n, bark[tuple(p)]) < 1e-4
            if i:
                length += math.dist(p, lane[i - 1]["p"])
            assert abs(length - item["s"]) < 0.0001
        print(f"{len(lane)} samples on bark, arc length {length:.3f}")
    for left, center, right in zip(lanes["left"], lanes["center"], lanes["right"]):
        assert left["p"][0] + 0.5 < center["p"][0] < right["p"][0] - 0.5


if __name__ == "__main__":
    check_route(read_crossing())
