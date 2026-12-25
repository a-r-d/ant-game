"""Read the generated GLBs back and test their mesh, cut and grip contracts."""

from io import BytesIO
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

OUT = Path(__file__).resolve().parents[3] / "assets" / "foliage"


def inspect(path):
    data = path.read_bytes()
    magic, version, size, end, kind = struct.unpack_from("<4sIII4s", data)
    assert (magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON")
    end += 20
    doc = json.loads(data[20:end])
    length, kind = struct.unpack_from("<I4s", data, end)
    blob = memoryview(data)[end + 8 :]
    assert end % 4 == length % 4 == 0 and kind == b"BIN\0" and length == len(blob)
    assert doc["buffers"] == [{"byteLength": length}]
    assert doc["materials"][0]["doubleSided"]

    def view(i):
        info = doc["bufferViews"][i]
        start = info["byteOffset"]
        stop = start + info["byteLength"]
        assert info["buffer"] == 0 and start % 4 == 0 and 0 <= start < stop <= length
        return blob[start:stop]

    def read(index, width):
        info = doc["accessors"][index]
        assert info["type"] == ("SCALAR" if width == 1 else f"VEC{width}")
        assert info["componentType"] == (5123 if width == 1 else 5126)
        a = np.frombuffer(
            view(info["bufferView"]), dtype="<u2" if width == 1 else "<f4"
        )
        assert a.size == width * info["count"] and np.isfinite(a).all()
        return a.reshape(-1, width)

    atlas = np.asarray(Image.open(BytesIO(view(doc["images"][0]["bufferView"]))))
    meshes = {}
    for node in doc["nodes"]:
        prim = doc["meshes"][node["mesh"]]["primitives"][0]
        pos = read(prim["attributes"]["POSITION"], 3)
        n = read(prim["attributes"]["NORMAL"], 3)
        uv = read(prim["attributes"]["TEXCOORD_0"], 2)
        tri = read(prim["indices"], 1).reshape(-1, 3)
        assert len(pos) == len(n) == len(uv) and np.max(tri) < len(pos)
        assert np.min(uv) >= 0 and np.max(uv) <= 1
        np.testing.assert_allclose(np.linalg.norm(n, axis=1), 1, atol=1e-6)
        a, b, c = pos[tri].transpose(1, 0, 2)
        face = np.cross(b - a, c - a)
        assert np.all(np.linalg.norm(face, axis=1) > 1e-8)
        assert np.all((n[tri].mean(axis=1) * face).sum(axis=1) > 0), node["name"]
        matrix = np.array(node.get("matrix", np.eye(4))).reshape(4, 4).T
        np.testing.assert_allclose(matrix[3], [0, 0, 0, 1])
        rotation = matrix[:3, :3]
        np.testing.assert_allclose(rotation.T @ rotation, np.eye(3), atol=1e-7)
        np.testing.assert_allclose(np.linalg.det(rotation), 1)
        meshes[node["name"]] = (pos, n, tri, uv, matrix)
    print(
        path.name,
        len(meshes),
        "meshes",
        sum(len(m[2]) for m in meshes.values()),
        "triangles",
    )
    return meshes, atlas


def validate():
    leaf, atlas = inspect(OUT / "leaf.glb")
    assert set(leaf) == {"Blade", "Cut01", "Cut02", "Cut03", "Cut04", "Petiole"}
    spine = cKDTree(leaf["Blade"][0])
    for i in range(1, 5):
        solo, crop = inspect(OUT / f"cargo-{i:02d}.glb")
        name = f"Cut{i:02d}"
        assert list(solo) == [name]
        pos, n, tri, uv, matrix = leaf[name]
        for a, b in zip(solo[name][:3], (pos, n, tri)):
            np.testing.assert_array_equal(a, b)
        np.testing.assert_array_equal(solo[name][4], np.eye(4))
        assert np.linalg.norm(pos, axis=1).min() < 1e-6
        assert pos[:, 1].min() >= -1e-6 and 1.1 < pos[:, 1].max() < 1.7

        # Reattach each mesh and check the full 21-vertex cut, including its shading.
        points = pos @ matrix[:3, :3].T + matrix[:3, 3]
        distance, index = spine.query(points)
        seam = distance < 1e-5
        assert seam.sum() == 21
        np.testing.assert_allclose(
            n[seam] @ matrix[:3, :3].T, leaf["Blade"][1][index[seam]], atol=1e-6
        )
        np.testing.assert_allclose(uv[seam], leaf["Blade"][3][index[seam]], atol=1e-6)

        # The standalone material must sample identical source texels.
        delta = uv * atlas.shape[1::-1] - solo[name][3] * crop.shape[1::-1]
        x, y = np.rint(delta[0]).astype(int)
        assert np.abs(delta - [x, y]).max() < 1e-4
        np.testing.assert_array_equal(
            crop, atlas[y : y + crop.shape[0], x : x + crop.shape[1]]
        )
    print("All four grip transforms, cut edges and texture crops match.")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without Python optimization to keep assertions active.")
    validate()
