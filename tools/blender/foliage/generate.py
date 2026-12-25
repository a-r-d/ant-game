"""Generate a harvestable leaf and four matching leafcutter loads.

Run with Python 3, NumPy, SciPy and Pillow. No Blender session required.
All geometry uses right-handed glTF coordinates, Y up, +Z forward.
"""

from dataclasses import dataclass
from io import BytesIO
import json
import math
from pathlib import Path
import struct

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

OUT = Path(__file__).resolve().parents[3] / "assets" / "foliage"
LENGTH = 8.5


@dataclass(frozen=True)
class Cut:
    side: int
    start: float
    end: float
    depth: float
    lean: int
    yaw: int


# Fractions of the distance from petiole to tip. The last two are older bites.
CUTS = [
    Cut(1, 0.232, 0.396, 0.88, 18, -9),
    Cut(-1, 0.300, 0.439, 1.06, 27, 12),
    Cut(1, 0.520, 0.669, 1.02, 24, 6),
    Cut(-1, 0.600, 0.744, 0.66, 14, -16),
    Cut(-1, 0.474, 0.543, 0.36, 0, 0),
    Cut(1, 0.748, 0.813, 0.27, 0, 0),
]


def unit(vec):
    return vec / np.linalg.norm(vec)


def rib(t):
    return 0.15 * math.sin(t * 5.6) + 0.12 * t


def width(t, side):
    base = 2.06 * math.sin(math.pi * t) ** 0.79 * (1.31 - 0.68 * t)
    wave = 0.026 * math.sin(24 * t + side) + 0.014 * math.sin(53 * t - side)
    return base * (1 + wave + 0.042 * side * math.sin(t * 8))


def missing_margin(t, side):
    """Old scallops in the outer edge. Keep the underlying veins uninterrupted."""
    bites = {
        1: [(0.263, 0.020, 0.128), (0.289, 0.012, 0.068), (0.634, 0.012, 0.089)],
        -1: [(0.700, 0.021, 0.113), (0.724, 0.011, 0.066)],
    }
    return max(
        depth * max(0.0, 1 - ((t - center) / radius) ** 2) ** 0.65
        for center, radius, depth in bites[side]
    )


def veins(t, x, side):
    # One coordinate field drives the relief of each rib and its lighter pigment.
    # Flatten the branch angle near the tip so veins do not double back.
    bend = np.minimum(1.0, 4 * (1 - t))
    phase = (
        11 * (t - bend * (0.115 * x + 0.075 * x**3))
        + 0.12 * side
        + 0.11 * np.sin(11 * t)
    )
    # Vary both the interval where the ribs leave the midrib and their sweep.
    return phase + 0.054 * np.sin(2.9 * phase + 2 * x - side) * bend


def point(t, offset):
    side = 1 if offset >= 0 else -1
    u = abs(offset) / max(1e-6, width(t, side))
    z = LENGTH * t
    height = 0.48 * math.sin(t * 4.5) + 0.10 * math.sin(t * 9)
    height += offset * (0.15 * math.sin(7 * t) + 0.14 * offset - 0.30 * side)
    height += 0.038 * math.exp(-21 * abs(offset))
    height += 0.012 * abs(offset) * math.cos(2 * math.pi * veins(t, u, side))
    height += 0.044 * offset * u**2 * math.sin(33 * t + side)
    # The thinner edge buckles more tightly than the supported interior.
    height += 0.018 * offset * u**5 * math.sin(84 * t - 2 * u + side)
    return np.array([rib(t) + offset, height, z])


def surface(t, offset):
    # Derivatives evaluated on the uncut blade yield matching normals across cuts.
    h = 0.0001
    dt = point(min(1, t + h), offset) - point(max(0, t - h), offset)
    dx = point(t, offset + h) - point(t, offset - h)
    normal = unit(np.cross(dt, dx))
    return point(t, offset), normal, (t, 0.5 + offset / 5.0)


def rim_distance(meshes, t, x):
    """Distance to the actual piecewise-linear outline, including chewed edges."""
    left, right = {}, {}
    for mesh in meshes:
        for s, v in mesh.uv:
            if v == 0.5:
                continue
            edge = left if v < 0.5 else right
            edge[s] = max(edge.get(s, 0), abs(v - 0.5) * 5)

    def sample(edge):
        edge[0] = edge[1] = 0
        return np.interp(t[0], *zip(*sorted(edge.items())))

    return np.where(x < 0, sample(left), sample(right)) - abs(x)


def pigment(meshes):
    """Generate a vein network, cells and mottled chlorophyll directly in UV space."""
    rng = np.random.default_rng(841)
    rows, cols = 640, 1280
    y, t = np.mgrid[:rows, :cols]
    t = (t + 0.5) / cols
    x = ((y + 0.5) / rows - 0.5) * 5
    side = np.sign(x)
    span = np.array([[width(float(a), s) for a in t[0]] for s in [-1, 1]])
    u = np.minimum(1.1, abs(x) / np.where(side < 0, span[0], span[1]))
    phase = veins(t, u, side)
    # Tertiary veins arch between neighboring ribs. Fine areoles form a net.
    branches = (
        9.2 * u
        + 0.57 * phase
        + 0.16 * np.sin(phase * 5 + u)
        + 0.09 * np.cos(31 * u + phase * 6)
        + 0.041 * np.sin(t * 98 + u * 15)
    )

    def line(v, width):
        return np.exp(-((((v + 0.5) % 1 - 0.5) / width) ** 2))

    def noise(size):
        v = gaussian_filter(rng.normal(size=t.shape), size)
        return v / v.std()

    cells = cKDTree(rng.random((3400, 2)) * [LENGTH, 5])
    warped = np.stack(
        [t * LENGTH + 0.009 * noise(5), x + 2.5 + 0.009 * noise(5)], axis=-1
    )
    dists = cells.query(warped, k=2)[0]
    mesh = np.exp(-(((dists[:, :, 1] - dists[:, :, 0]) / 0.010) ** 2))
    tissue = noise(4)
    grain = noise(0.65)
    ribs = np.cos(phase * 2 * np.pi)
    tone = (
        0.53
        + 0.08 * t
        - 0.16 * ribs
        - 0.16 * np.sin(u * np.pi)
        + 0.067 * noise(23)
        + 0.043 * tissue
        + 0.022 * grain
        + 0.108 * mesh
        + 0.215 * line(branches, 0.059)
    )
    dark = np.array([17, 78, 27])
    sun = np.array([128, 191, 43])
    blade = dark + tone[:, :, None] * (sun - dark)
    # Warm patches pick up ochre towards the rim, giving each cargo a distinct
    # hue without painting a cut seam.
    flush = 0.67 * np.sin(11 * t + side * 1.6) + 0.26 * noise(30) + u**3 * 0.39
    blade += flush[:, :, None] * [24, 6, -12]
    secondary = line(phase, 0.015 + 0.017 * (1 - u)) * np.clip(1.38 - u**4, 0, 1)
    # A vein's two shoulders catch different amounts of transmitted light.
    blade -= line(phase - 0.025, 0.025)[:, :, None] * [19, 23, 8]
    main = np.exp(-((x / (0.014 + 0.052 * (1 - t))) ** 2))
    distance = rim_distance(meshes, t, x)
    edge = np.exp(-((distance / 0.013) ** 2))
    strength = np.maximum.reduce([0.80 * main, 0.73 * secondary, 0.77 * edge])[
        :, :, None
    ]
    blade += (np.array([226, 237, 123]) - blade) * strength
    # Sparse pinpricks, each with a pale halo around an oxidized core.
    marks = cKDTree(rng.random((112, 2)) * [LENGTH, 5])
    d, index = marks.query(warped)
    radii = 0.006 + 0.023 * rng.random(marks.n) ** 1.9
    radius = d / radii[index] + 0.13 * grain
    halo = np.exp(-((radius / 1.65) ** 2))
    core = np.clip((1.22 - radius) * 2.8, 0, 1)
    blade += halo[:, :, None] * [81, 54, 9]
    blade += core[:, :, None] * ([114, 73, 27] - blade)
    blade[distance < -0.045] = sun
    return np.clip(blade, 0, 255).astype(np.uint8)


class Mesh:
    def __init__(self, name, flat=True):
        self.flat = flat
        self.name = name
        self.p = []
        self.n = []
        self.uv = []
        self.indices = []
        self.matrix = np.eye(4)

    def add(self, position, normal, uv):
        self.p.append(position)
        self.n.append(normal)
        self.uv.append(uv)
        return len(self.p) - 1

    def face(self, a, b, c):
        if a == b or b == c or a == c:
            return
        normal = np.cross(self.p[b] - self.p[a], self.p[c] - self.p[a])
        if (normal[1] if self.flat else np.dot(normal, self.n[a])) < 0:
            b, c = c, b
        self.indices.extend([a, b, c])

    def bridge(self, previous, current):
        # At a cut endpoint all row samples coincide. Collapse them to one fan.
        for i in range(1, len(current)):
            self.face(previous[i - 1], current[i - 1], current[i])
            self.face(previous[i - 1], current[i], previous[i])

    def set_grip(self, cut):
        # Express insert vertices in grip space. Its node transform puts it back
        # into the parent. Reparent under LeafGrip with identity for a pickup.
        a, b = self.p[0], self.p[-1]
        if cut.end < 0.5:
            a, b = b, a
        e = unit(b - a)
        inward = np.array([-cut.side, 0, 0])
        x = unit(np.cross(e, inward))
        z = np.cross(x, e)
        pitch, yaw = np.radians([cut.lean, cut.yaw])
        y = e * math.cos(pitch) + z * math.sin(pitch)
        z = np.cross(x, y)
        x = x * math.cos(yaw) + z * math.sin(yaw)
        frame = np.column_stack([x, y, np.cross(x, y)])
        self.matrix[:3, :3] = frame
        self.matrix[:3, 3] = a
        self.p = (np.array(self.p) - a) @ frame
        self.n = np.array(self.n) @ frame


def row(mesh, t, x0, x1, count):
    if abs(x1 - x0) < 1e-7:
        return [mesh.add(*surface(t, x0))] * (count + 1)
    return [mesh.add(*surface(t, x0 + (x1 - x0) * i / count)) for i in range(count + 1)]


def margin(side, inserts):
    """Sample the outline. The inserts use the exact same rows as the blade."""
    cursor = 0.01
    rows = [(0, 0), (cursor, side * width(cursor, side))]
    cuts = [(i, c) for i, c in enumerate(CUTS) if c.side == side]
    for idx, cut in sorted(cuts, key=lambda pair: pair[1].start) + [(-1, None)]:
        start = cut.start if cut else 1.0
        for t in np.linspace(cursor, start, math.ceil((start - cursor) * 130) + 1)[1:]:
            rows.append((t, side * width(t, side)))
        if not cut:
            break
        piece = inserts[idx] if idx < len(inserts) else None
        if piece:
            rim = side * width(start, side)
            prev = row(piece, start, rim, rim, 7)
        for k in np.linspace(0, 1, 21)[1:]:
            blend = 0.4 * k + 0.3 * (1 - math.cos(math.pi * k))
            angle = math.acos(1 - 2 * blend)
            t = start + (cut.end - start) * blend
            rim = side * width(t, side)
            depth = (
                cut.depth
                * math.sin(angle) ** 1.22
                * (
                    1
                    + 0.09 * math.cos(3 * angle + idx)
                    + 0.025 * math.sin(19 * angle + 3 * idx)
                )
            )
            cut_x = rim - side * depth
            assert cut_x * side > 0
            rows.append((t, cut_x))
            if piece:
                outer = rim - side * missing_margin(t, side)
                assert (outer - cut_x) * side >= -1e-7
                current = row(piece, t, cut_x, outer, 7)
                piece.bridge(prev, current)
                prev = current
        if piece:
            piece.set_grip(cut)
        cursor = cut.end
    return rows


def blade_geometry():
    core = Mesh("Blade")
    inserts = [Mesh(f"Cut{i+1:02d}") for i in range(4)]
    margins = [margin(s, inserts) for s in (-1, 1)]
    # Both sides share the same curved spine, even when only one is notched.
    knots = sorted({t for side in margins for t, _ in side})
    spine = {t: core.add(*surface(t, 0)) for t in knots}
    for side in margins:
        last = [spine[0]] * 14
        cursor = 0
        for t, rim in side[1:]:
            strip = row(core, t, rim / 14, rim, 13) if t < 1 else [spine[1]] * 14
            core.bridge(last, strip)
            while knots[cursor] < t:
                core.face(last[0], spine[knots[cursor]], spine[knots[cursor + 1]])
                cursor += 1
            core.face(last[0], spine[t], strip[0])
            last = strip
    return [core, *inserts]


def stalk():
    mesh = Mesh("Petiole", flat=False)
    for j in range(13):
        k = j / 12
        t = k * 0.1
        p = (
            point(t, 0)
            if k > 0.32
            else point(0.032, 0) + [0, 1.3 * (k - 0.32), 3.6 * (k - 0.32)]
        )
        radius = 0.098 - 0.07 * k
        ring = []
        for angle in np.arange(10) * math.pi / 5:
            n = unit(
                np.array([math.cos(angle), math.sin(angle), -0.32 * math.sin(angle)])
            )
            ring.append(mesh.add(p + n * radius, n, (t, 0.5)))
        ring.append(ring[0])
        if j > 0:
            mesh.bridge(prev, ring)
        if j in (0, 12):
            axis = unit(np.array([0.0, 0.32, 1.0])) * (1 if j else -1)
            center = mesh.add(p, axis, (t, 0.5))
            for a, b in zip(ring, ring[1:]):
                mesh.face(center, a, b)
        prev = ring
    return mesh


def glb(path, meshes, pixels, *, carry=False):
    """Pack one self-contained glTF file. Share one atlas across attached bits."""
    doc = {
        "asset": {"version": "2.0", "generator": "ant-game / foliage"},
        "scenes": [{"nodes": list(range(len(meshes)))}],
        "scene": 0,
        "nodes": [],
        "meshes": [],
        "bufferViews": [],
        "accessors": [],
        "textures": [{"source": 0}],
        "materials": [
            {
                "name": "Blade",
                "doubleSided": True,
                "pbrMetallicRoughness": {
                    "baseColorTexture": {"index": 0},
                    "roughnessFactor": 0.54,
                    "metallicFactor": 0,
                },
            }
        ],
    }
    blob = bytearray()

    def view(raw):
        blob.extend(b"\0" * (-len(blob) % 4))
        doc["bufferViews"].append(
            {"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw)}
        )
        blob.extend(raw)
        return len(doc["bufferViews"]) - 1

    def accessor(values, kind):
        dtype = "<u2" if kind == "SCALAR" else "<f4"
        data = np.asarray(values, dtype=dtype)
        info = {
            "bufferView": view(data.tobytes()),
            "componentType": 5123 if kind == "SCALAR" else 5126,
            "count": len(data),
            "type": kind,
        }
        if kind == "VEC3":
            info.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        doc["accessors"].append(info)
        return len(doc["accessors"]) - 1

    rows, cols = pixels.shape[:2]
    uv_all = np.concatenate([m.uv for m in meshes])
    lo = np.maximum(0, np.floor(uv_all.min(axis=0) * [cols, rows]).astype(int) - 8)
    hi = np.minimum(
        [cols, rows], np.ceil(uv_all.max(axis=0) * [cols, rows]).astype(int) + 8
    )
    buf = BytesIO()
    Image.fromarray(pixels[lo[1] : hi[1], lo[0] : hi[0]]).save(
        buf, format="PNG", compress_level=9
    )
    doc["images"] = [{"bufferView": view(buf.getvalue()), "mimeType": "image/png"}]
    for idx, m in enumerate(meshes):
        uv = (np.array(m.uv) * [cols, rows] - lo) / (hi - lo)
        attrs = {
            "POSITION": accessor(m.p, "VEC3"),
            "NORMAL": accessor(m.n, "VEC3"),
            "TEXCOORD_0": accessor(uv, "VEC2"),
        }
        prim = {
            "attributes": attrs,
            "material": 0,
            "indices": accessor(m.indices, "SCALAR"),
        }
        doc["meshes"].append({"name": m.name, "primitives": [prim]})
        node = {"name": m.name, "mesh": idx}
        if not carry and m.name.startswith("Cut"):
            node["matrix"] = m.matrix.T.flatten().tolist()
        doc["nodes"].append(node)
    doc["buffers"] = [{"byteLength": len(blob)}]
    blob.extend(b"\0" * (-len(blob) % 4))
    obj = json.dumps(doc, separators=(",", ":"), allow_nan=False).encode("utf8")
    obj += b" " * (-len(obj) % 4)
    path.write_bytes(
        struct.pack(
            "<4sIII4s", b"glTF", 2, 28 + len(obj) + len(blob), len(obj), b"JSON"
        )
        + obj
        + struct.pack("<I4s", len(blob), b"BIN\0")
        + blob
    )
    print(
        path.name,
        len(blob) + 28 + len(obj),
        "bytes",
        sum(len(m.indices) for m in meshes) // 3,
        "faces",
    )


def main():
    OUT.mkdir(exist_ok=True, parents=True)
    meshes = blade_geometry()
    atlas = pigment(meshes)
    for i, m in enumerate(meshes[1:], 1):
        glb(OUT / f"cargo-{i:02d}.glb", [m], atlas, carry=True)
        print(np.round(m.p.min(axis=0), 3), np.round(m.p.max(axis=0), 3))
    glb(OUT / "leaf.glb", meshes + [stalk()], atlas)


if __name__ == "__main__":
    main()
