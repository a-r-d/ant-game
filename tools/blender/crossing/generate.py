"""Make an original leafcutter crossing. Run in a fresh Blender 4.5 process."""

import json
from math import cos, exp, pi, sin, tau
from pathlib import Path
from random import Random
import struct
import tempfile
import zlib

import bpy
from mathutils import Vector
import numpy as np


OUT = Path(__file__).resolve().parents[3] / "assets" / "crossing"
SEED = 419
RINGS, SIDES = 192, 80
rand = Random(SEED)
U = rand.uniform


def blender(p):
    """glTF coordinates to Blender coordinates."""
    return Vector((p[0], -p[2], p[1]))


def gltf(p):
    return [round(x, 6) for x in (p.x, p.z, -p.y)]


def linear(rgb, gain=1):
    return [max(0.0, min(1.0, gain * (x / 255) ** 2.2)) for x in rgb] + [1.0]


def png(path, rgb):
    """Pack a generated RGB field without an external image library."""

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data))
        )

    pixels = np.clip(rgb, 0, 255).astype(np.uint8)
    h, w, _ = pixels.shape
    rows = b"".join(b"\x00" + row.tobytes() for row in pixels)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(rows, 9))
        + chunk(b"IEND", b"")
    )


def bark_fields(folder):
    """The same periodic height field drives the geometry, ridges and albedo."""
    width, height = 640, 1280
    u, v = np.meshgrid(
        np.arange(width, dtype=np.float32) / width,
        np.arange(height, dtype=np.float32) / height,
    )
    rng = np.random.default_rng(SEED)

    def noise(nx, ny, x=u, y=v):
        grid = rng.uniform(-1, 1, (ny + 2, nx)).astype(np.float32)
        x, y = x * nx, np.clip(y * ny, 0, ny)
        i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
        a, b = x - i, y - j
        a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
        return (1 - b) * ((1 - a) * grid[j, i % nx] + a * grid[j, (i + 1) % nx]) + b * (
            (1 - a) * grid[j + 1, i % nx] + a * grid[j + 1, (i + 1) % nx]
        )

    def sat(x):
        return np.clip(x, 0, 1)

    warp = 0.012 * noise(5, 8) + 0.003 * noise(15, 23) + 0.0013 * noise(70, 91)
    x = u + warp
    ridges = noise(33, 9, x) + 0.45 * noise(74, 24, x) + 0.15 * noise(195, 52, x)
    fissure = sat((0.115 - abs(ridges)) * 15) * sat(0.85 + noise(13, 51))
    grain = noise(194, 34, x) + 0.48 * noise(385, 100, x)
    plates = noise(61, 90, x)
    mottling = noise(15, 14) + 0.55 * noise(38, 44) + 0.31 * noise(93, 163)
    dirt = noise(240, 430) + 0.62 * noise(418, 780)
    moss = sat(3.8 * (mottling + 0.15 * dirt - 0.95))
    lenticels = sat(8 * (noise(83, 580, x, v + 0.003 * noise(10, 20)) - 0.81))
    plates = np.tanh(plates * 3)
    macro = (
        np.abs(ridges) * 0.061
        + 0.019 * plates
        + 0.027 * mottling
        + 0.015 * grain
        - 0.04 * fissure
    )
    micro = (
        0.22 * macro
        + 0.004 * grain
        + 0.004 * dirt
        + 0.006 * lenticels
        + 0.002 * rng.uniform(-1, 1, v.shape)
    )
    dz, dx = np.gradient(micro, 24 / height, 12 / width)
    normal = np.stack([-dx, dz, np.ones_like(dx)], -1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    intensity = (
        np.abs(ridges) * 18
        + 8 * plates
        + 13 * mottling
        + 9 * grain
        - 41 * fissure
        + 7 * dirt
        + 43 * lenticels
    )
    base = np.stack([97 + intensity, 62 + 0.87 * intensity, 38 + 0.65 * intensity], -1)
    green = np.stack([89 + 25 * dirt, 96 + 23 * dirt, 53 + 16 * dirt], -1)
    base += (green - base) * moss[..., None]
    png(folder / "bark.png", base)
    png(folder / "relief.png", 127.5 * (1 + normal))

    def relief(theta, z):
        return float(
            macro[
                int(max(0, min(height - 1, (z / 24 + 0.5) * height))),
                round((theta / tau + 0.5) * width) % width,
            ]
        )

    return relief


def shader(name, folder=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.72 if folder else 0.84
    if folder:

        def image(filename):
            tex = nodes.new("ShaderNodeTexImage")
            tex.image = bpy.data.images.load(str(folder / filename))
            return tex

        color, detail = image("bark.png"), image("relief.png")
        detail.image.colorspace_settings.name = "Non-Color"
        normals = nodes.new("ShaderNodeNormalMap")
        links.new(detail.outputs["Color"], normals.inputs["Color"])
        links.new(normals.outputs[0], bsdf.inputs["Normal"])
    else:
        color = nodes.new("ShaderNodeVertexColor")
        color.layer_name = "Dye"
    links.new(color.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


class Mesh:
    """Batch decorative geometry into a single vertex-coloured mesh."""

    def __init__(self):
        self.verts, self.faces, self.colors = [], [], []
        self.uv = []

    def vertex(self, p, color=None, gain=1):
        self.verts.append(blender(p))
        if color:
            self.colors.append(linear(color, gain))
        return len(self.verts) - 1

    def connect(self, a, b, reverse=False, uv=None):
        n = len(a)
        for i in range(n):
            j = (i + 1) % n
            face = [a[i], b[i], b[j], a[j]]
            self.faces.append(face[::-1] if reverse else face)
            if uv:
                v, w = uv
                self.uv.extend(
                    [(i / n, v), (i / n, w), ((i + 1) / n, w), ((i + 1) / n, v)]
                )

    def close(self, ring, point, reverse=False):
        for i in range(len(ring)):
            face = [point, ring[i - 1], ring[i]]
            self.faces.append(face[::-1] if reverse else face)

    def object(self, name, material):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        if self.colors:
            dye = data.color_attributes.new(
                name="Dye", type="BYTE_COLOR", domain="POINT"
            )
            for dst, c in zip(dye.data, self.colors, strict=True):
                dst.color = c
        if self.uv:
            uv = data.uv_layers.new(name="Bark")
            for dst, xy in zip(uv.data, self.uv, strict=True):
                dst.uv = xy
        for face in data.polygons:
            face.use_smooth = True
        data.materials.append(material)
        data.update()
        assert not data.validate()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def shell(theta, z, relief):
    t = theta
    bend = 0.38 * sin(0.21 * z + 0.3) + 0.26 * sin(0.49 * z - 0.5)
    crown = 0.23 * cos(0.19 * z) + 0.039 * sin(1.45 * z) + 0.025 * sin(0.63 * z)
    r = 2.06 - 0.014 * z + 0.08 * sin(0.81 * z)
    drift = t + 0.036 * z + 0.071 * sin(0.47 * z)
    ridges = (
        0.057 * cos(7 * drift)
        + 0.036 * sin(11 * drift - 0.4 * z)
        + 0.026 * cos(5 * t - z)
    )
    collar = 0.19 * exp(-((z + 1.9) ** 2 + (3 * (t - 1.1)) ** 2) * 0.65)
    surface = ridges + collar + relief(theta, z)
    return Vector(
        (
            bend + (r + surface) * sin(t),
            crown + 0.78 * r * (cos(t) - 1) + surface * cos(t),
            z,
        )
    )


def ring_frame(angle, z, relief):
    # Root moss at the resolution of the visible mesh. Raw texture heights
    # differ appreciably from the tessellated surface at this scale.
    i, j = (angle / tau + 0.5) * SIDES, (z / 24 + 0.5) * RINGS
    a, b = i % 1, j % 1

    def edge(row):
        z = 24 * row / RINGS - 12
        l = shell(int(i) * tau / SIDES - pi, z, relief)
        r = shell((int(i) + 1) * tau / SIDES - pi, z, relief)
        return l.lerp(r, a), r - l

    p0, d0 = edge(int(j))
    p1, d1 = edge(int(j) + 1)
    p = p0.lerp(p1, b)
    right = d0.lerp(d1, b).normalized()
    along = (p1 - p0).normalized()
    normal = along.cross(right).normalized()
    return p, right, right.cross(normal), normal


def wood_end(detail, rim, center, reverse):
    """Torn sapwood, annular growth bands and a dark off-axis pith."""
    color = (177, 124, 71)
    prev = [detail.vertex(p, (72, 42, 24), U(0.72, 1.03)) for p in rim]
    cracks = {int(len(rim) * x) for x in (0.22, 0.23, 0.71, 0.41)}
    for radius, gain in [
        (0.95, 0.48),
        (0.91, 1.35),
        (0.77, 1),
        (0.72, 0.71),
        (0.69, 1.07),
        (0.51, 0.9),
        (0.48, 0.51),
        (0.45, 1),
        (0.24, 0.66),
        (0.21, 0.89),
        (0.13, 0.43),
    ]:
        ring = []
        for i, p in enumerate(rim):
            f = radius * (1 + 0.012 * sin(0.73 * i))
            mult = 0.35 if (i in cracks and f > 0.35) else U(0.75, 1.16)
            ring.append(detail.vertex(center.lerp(p, f), color, mult * gain))
        detail.connect(prev, ring, reverse=reverse)
        prev = ring
    detail.close(prev, detail.vertex(center, (66, 38, 20)), reverse=not reverse)


def trunk(wood, detail, relief):
    rows = []
    for j in range(RINGS + 1):
        z = 24 * j / RINGS - 12
        rim, row = [], []
        for i in range(SIDES):
            t = i * tau / SIDES - pi
            p = shell(t, z, relief)
            p.z += max(0, abs(z) - 11.5) ** 2 * (0.32 * sin(3 * t) + U(-0.48, 0.48))
            rim.append(p)
            row.append(wood.vertex(p))
        if rows:
            wood.connect(rows[-1], row, uv=(1 - (j - 1) / RINGS, 1 - j / RINGS))
        else:
            wood_end(detail, rim, Vector((0.05, -1.7, -11.88)), True)
        rows.append(row)
    wood_end(detail, rim, Vector((0.31, -1.72, 11.86)), False)
    return rows


def scar(wood, detail, relief):
    """An old broken lateral branch with a raised callus and asymmetric cut."""
    root, right, along, normal = ring_frame(1.19, -1.9, relief)
    axis = Vector((0.74, 0.61, 0.33)).normalized()
    a = axis.cross(along).normalized()
    b = axis.cross(a).normalized()
    prev = None
    levels = [
        (-0.5, 0.87),
        (0.08, 0.95),
        (0.24, 0.82),
        (0.43, 0.71),
        (0.75, 0.64),
        (1.14, 0.54),
        (1.23, 0.57),
    ]
    for j, (distance, radius) in enumerate(levels):
        base = root + axis * distance + a * (0.09 * sin(2 * distance))
        ring, rim = [], []
        for i in range(36):
            t = i * tau / 36
            r = radius * (1 + 0.05 * sin(t * 3 + distance) + U(-0.024, 0.024))
            p = base + a * (r * sin(t)) + b * (r * cos(t))
            if j >= len(levels) - 2:
                p += axis * (0.11 * sin(t * 2) + 0.08 * sin(t * 4) + U(-0.035, 0.035))
            ring.append(wood.vertex(p))
            rim.append(p)
        if prev:
            wood.connect(
                prev, ring, uv=(0.65 - levels[j - 1][0] / 6, 0.65 - distance / 6)
            )
        prev = ring
    wood_end(detail, rim, base - axis * 0.055, False)


def stone(detail, center, sizes, color):
    center = Vector(center)
    phase = U(0, tau)
    last = None
    for i in range(1, 12):
        latitude = (i / 12 - 0.5) * pi
        ring = []
        for j in range(24):
            a = j * tau / 24
            r = cos(latitude) * (1 + 0.09 * sin(4 * a + phase) + U(-0.036, 0.036))
            x, z = r * sin(a), r * cos(a)
            h = (
                sin(latitude)
                + 0.09 * x
                + 0.06 * cos(3 * a + phase) * r
                + U(-0.035, 0.035) * r
            )
            p = center + Vector((x * sizes[0], h * sizes[1], z * sizes[2]))
            gain = U(0.73, 1.17) * (0.9 + 0.29 * h + 0.16 * sin(3 * a))
            ring.append(detail.vertex(p, color, gain))
        if last:
            detail.connect(last, ring, reverse=True)
        else:
            detail.close(
                ring,
                detail.vertex(center - Vector((0, sizes[1], 0)), color, 0.55),
                True,
            )
        last = ring
    detail.close(
        last, detail.vertex(center + Vector((0, sizes[1], 0)), color, 1.2), False
    )


def stones(detail):
    for z, sign in [(-9.75, -1), (9.25, 1)]:
        stone(detail, (sign * 1.12, -3.36, z), (2.9, 1.39, 1.85), (98, 91, 75))
        stone(detail, (-sign * 1.64, -3.5, z + 0.75), (1.74, 1.18, 1.69), (93, 84, 65))
        for _ in range(5):
            r = U(0.26, 0.78)
            stone(
                detail,
                (sign * U(2.5, 3.7), -4.07, z + U(-1.6, 2.1)),
                (r, U(0.54, 1.3) * r, U(0.7, 1.4) * r),
                (117, 100, 78),
            )


def rosette(detail, p, a, b, n, r, color):
    """Ruffled lichen lobes that curl away from the bark."""
    mid = detail.vertex(p - 0.049 * n, color, 0.33)
    phase = U(0, tau)
    prev = None
    for s, k, gain in [
        (0.37, -0.10, 0.33),
        (0.61, 0.10, 0.75),
        (0.9, 0.30, 1.25),
        (1, 0.14, 1.08),
    ]:
        ring = []
        for i in range(14):
            t = tau * i / 14
            lobes = 1 + 0.13 * sin(5 * t + phase) + 0.11 * cos(3 * t + phase)
            spot = (
                p
                + (a * sin(t) + b * cos(t) * 0.82) * r * s * lobes
                + n * (0.011 + r * k * lobes)
            )
            ring.append(detail.vertex(spot, color, gain * U(0.8, 1.12)))
        if prev:
            detail.connect(prev, ring)
        else:
            detail.close(ring, mid)
        prev = ring


def sporophyte(detail, p, a, b, n, length):
    """A single thread-thin bronze stalk carrying a ripe moss capsule."""
    bend = a * U(-0.27, 0.27) + b * U(-0.24, 0.24)
    prev = None
    for s, radius, color in [
        (-0.13, 0.014, (55, 56, 18)),
        (0.4, 0.011, (108, 73, 29)),
        (0.85, 0.008, (177, 103, 38)),
        (0.93, 0.033, (145, 67, 26)),
        (1, 0.032, (223, 138, 48)),
        (1.04, 0.018, (249, 196, 73)),
    ]:
        center = p + (n + bend * s) * s * length
        ring = [
            detail.vertex(
                center + (a * sin(i * tau / 6) + b * cos(i * tau / 6)) * radius, color
            )
            for i in range(6)
        ]
        if prev:
            detail.connect(prev, ring, reverse=True)
        prev = ring
    detail.close(prev, detail.vertex(center + n * 0.013, (126, 66, 26)))


def vegetation(detail, relief):
    patches = [
        (-1.05, -9.7, 0.8),
        (0.95, -8.2, 0.58),
        (-0.82, -6.5, 1.28),
        (1.27, -3.3, 0.81),
        (-1.46, -1.60, 0.73),
        (0.94, 0.07, 0.75),
        (-0.9, 2.54, 0.61),
        (1.21, 4.13, 0.7),
        (-1.02, 6.85, 1.21),
        (1.02, 9.55, 1.19),
        (-1.4, 10.7, 0.42),
    ]
    for j, (angle, z, size) in enumerate(patches):
        for _ in range(round(16 * size)):
            t = angle + U(-0.28, 0.28) * size
            p, a, b, n = ring_frame(t, z + U(-1, 1) * size, relief)
            r = U(0.071, 0.27) * size
            hue = rand.choice(
                [
                    (138, 157, 95),
                    (127, 150, 87),
                    (156, 159, 102),
                    (152, 173, 120),
                    (111, 131, 72),
                ]
            )
            rosette(detail, p, a, b, n, r, hue)
        for _ in range(round(26 * size)):
            t = angle + U(-0.25, 0.25) * size
            p, a, b, n = ring_frame(t, z + U(-1, 1) * size, relief)
            p -= n * 0.024
            if (j in (2, 3, 7, 8, 9)) and rand.random() < 0.21:
                sporophyte(detail, p, a, b, n, U(0.37, 0.60) * size)
            for k in range(5):
                az = k * tau / 5 + U(-0.4, 0.4)
                d = a * cos(az) + b * sin(az)
                side = b * cos(az) - a * sin(az)
                h = U(0.12, 0.34) * size
                tip = p + (n + d * U(0.38, 1.2)) * h
                elbow = p + (n + d * 0.8) * h * 0.4
                mid = elbow + side * 0.024
                verts = [
                    detail.vertex(p, (53, 67, 20)),
                    detail.vertex(mid, (87, 116, 34)),
                    detail.vertex(tip, (155, 185, 59), U(0.6, 1.5)),
                    detail.vertex(elbow - side * 0.024, (74, 104, 36)),
                ]
                detail.faces.append(verts)


def write_lanes(path, rows, data):
    lanes = {}
    for name, offset in [("left", -4), ("center", 0), ("right", 4)]:
        items = []
        arc = 0
        prev = None
        for row in rows[4:-4]:
            v = data.vertices[row[SIDES // 2 + offset]]
            if prev is not None:
                arc += (v.co - prev).length
            prev = v.co.copy()
            items.append(dict(p=gltf(v.co), n=gltf(v.normal), s=round(arc, 6)))
        lanes[name] = items
    route = dict(
        version=1,
        space="glTF Y up, +Z forward",
        units="worker body length",
        lanes=lanes,
    )
    path.write_text(json.dumps(route, separators=(",", ":")) + "\n")


def build(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    wood, detail = Mesh(), Mesh()
    relief = bark_fields(folder)
    rows = trunk(wood, detail, relief)
    scar(wood, detail, relief)
    vegetation(detail, relief)
    stones(detail)
    body = wood.object("Crossing • bark", shader("Wet bark", folder))
    material = shader("Sapwood, lichen, moss and stones")
    detail.object("Crossing • edges", material)
    OUT.mkdir(parents=True, exist_ok=True)
    write_lanes(OUT / "crossing.route.json", rows, body.data)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "crossing.glb"),
        export_format="GLB",
        export_tangents=True,
        export_animations=False,
        export_yup=True,
        export_all_vertex_colors=True,
    )


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        build(Path(temp))
