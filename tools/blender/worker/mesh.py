"""Small, dependency-free glTF writer for the worker's swept surfaces and bones."""

import json
import math
import struct

ORIGIN = (0, 0, 0)
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
IDENTITY = (0, 0, 0, 1)
LEAF_GRIP = (0, 0.166, 0.474)


def add(a, b):
    return tuple(x + y for x, y in zip(a, b))


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def mul(a, s):
    return tuple(x * s for x in a)


def dot(a, b):
    return math.fsum(x * y for x, y in zip(a, b))


def cross(a, b):
    x, y, z = a
    i, j, k = b
    return y * k - z * j, z * i - x * k, x * j - y * i


def unit(a):
    return mul(a, 1 / math.sqrt(dot(a, a)))


def lerp(a, b, t):
    return add(a, mul(sub(b, a), t))


def reject(v, axis):
    return sub(v, mul(axis, dot(v, axis)))


def turn(axis, angle):
    return (*mul(axis, math.sin(angle / 2)), math.cos(angle / 2))


def inverse(q):
    return (*mul(q[:3], -1), q[3])


def product(a, b):
    s, t = a[:3], b[:3]
    v = add(add(mul(s, b[3]), mul(t, a[3])), cross(s, t))
    return *v, a[3] * b[3] - dot(s, t)


def rotate(q, p):
    return product(product(q, (*p, 0)), inverse(q))[:3]


def aim(a, b):
    """Rotate one direction to another along the shorter arc."""
    u, v = unit(a), unit(b)
    return unit((*cross(u, v), 1 + dot(u, v)))


def linear16(rgb):
    def convert(c):
        c = max(0, min(1, c / 255))
        return round(65535 * (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4))

    return tuple(convert(c) for c in rgb) + (65535,)


class Worker:
    def __init__(self):
        self.positions = []
        self.colors = []
        self.detail = []
        self.indices = [[], [], []]
        self.joints = []
        self.bones = []
        self.pivots = {}
        self.clips = []

    def bone(self, name, pivot, parent=None):
        self.pivots[name] = pivot
        self.bones.append((name, parent))
        return name

    def vertex(self, p, col, bone):
        i = len(self.positions)
        self.positions.append(p)
        self.colors.append(linear16(col))
        self.joints.append(bone)
        return i

    def sweep(self, bone, sections, sides, material=0, shape=None, fixed=False, grooves=0.3):
        """Parallel-transport ellipse rings. Rows hold center, radii and sRGB tint."""
        faces = self.indices[material]
        start = len(self.positions)
        u = X
        for j, (p, width, height, color) in enumerate(sections):
            if fixed:
                v = Y
            else:
                direction = unit(
                    sub(sections[min(j + 1, len(sections) - 1)][0], sections[max(j - 1, 0)][0])
                )
                if abs(dot(u, direction)) > 0.985:
                    u = Z if abs(direction[2]) < 0.8 else Y
                u = unit(reject(u, direction))
                v = cross(direction, u)
            ring = len(self.positions)
            pole = width == 0
            if pole:
                self.vertex(p, color, bone)
            else:
                for i in range(sides):
                    t = math.tau * i / sides
                    q = add(p, add(mul(u, width * math.cos(t)), mul(v, height * math.sin(t))))
                    q, c = shape(q, t, j, color) if shape else (q, color)
                    self.vertex(q, c, bone)
            if j:
                for i in range(sides):
                    k = (i + 1) % sides
                    if old_pole:
                        faces.extend([old, ring + k, ring + i])
                    elif pole:
                        faces.extend([old + i, old + k, ring])
                    else:
                        faces.extend([old + i, old + k, ring + i, old + k, ring + k, ring + i])
            old, old_pole = ring, pole
        # Worker meshes are untextured. The browser keeps all three materials
        # in one batch and reads the class and groove mask from this channel.
        self.detail.extend([(0 if material else grooves, material)] * (len(self.positions) - start))

    def ellipsoid(self, bone, p, axes, color, sides=12, rings=7, material=0, shape=None):
        w, h, d = axes
        rows = []
        for i in range(rings + 1):
            theta = math.pi * i / rings
            r = math.sin(theta) if 0 < i < rings else 0
            rows.append((add(p, mul(Z, -d * math.cos(theta))), w * r, h * r, color))
        self.sweep(bone, rows, sides, material, shape, fixed=True)

    def normals(self):
        normals = [ORIGIN] * len(self.positions)
        for group in self.indices:
            for i in range(0, len(group), 3):
                a, b, c = group[i : i + 3]
                p = self.positions[a]
                n = cross(sub(self.positions[b], p), sub(self.positions[c], p))
                if dot(n, n) < 1e-26:
                    raise ValueError(f"Zero area triangle {a} {b} {c}")
                for k in (a, b, c):
                    normals[k] = add(normals[k], n)
        return list(map(unit, normals))

    def save(self, path):
        data = bytearray()
        accessors = []
        views = []

        def acc(rows, fmt, kind, normalized=False, bounds=False, target=None):
            rows = list(rows)
            data.extend(bytes((-len(data)) % 4))
            start = len(data)
            pack = struct.Struct("<" + fmt).pack
            for row in rows:
                data.extend(pack(*row))
            a = {
                "bufferView": len(views),
                "componentType": {"B": 5121, "H": 5123, "f": 5126}[fmt[-1]],
                "count": len(rows),
                "type": kind,
            }
            views.append({"buffer": 0, "byteOffset": start, "byteLength": len(data) - start})
            if target:
                views[-1]["target"] = target
            if normalized:
                a["normalized"] = True
            if bounds:
                a["min"] = list(map(min, zip(*rows)))
                a["max"] = list(map(max, zip(*rows)))
            accessors.append(a)
            return len(accessors) - 1

        nodes = []
        ids = {}
        inv = []
        for name, parent in self.bones:
            p = self.pivots[name]
            ids[name] = len(nodes)
            if parent:
                nodes[ids[parent]].setdefault("children", []).append(ids[name])
            nodes.append({"name": name, "translation": sub(p, self.pivots.get(parent, ORIGIN))})
            inv.append((1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, *mul(p, -1), 1))
        # The grip is an empty child of the moving head, never a weighted joint.
        nodes[ids["Head"]].setdefault("children", []).append(len(nodes))
        nodes.append({"name": "LeafGrip", "translation": sub(LEAF_GRIP, self.pivots["Head"])})
        nodes.append({"name": "Leafcutter", "mesh": 0, "skin": 0})
        assert len(ids) < 256 and len(self.positions) < 65536
        attributes = {
            "POSITION": acc(self.positions, "3f", "VEC3", bounds=True, target=34962),
            "NORMAL": acc(self.normals(), "3f", "VEC3", target=34962),
            "TEXCOORD_0": acc(self.detail, "2f", "VEC2", target=34962),
            "COLOR_0": acc(self.colors, "4H", "VEC4", normalized=True, target=34962),
            "JOINTS_0": acc(
                ((ids[name], 0, 0, 0) for name in self.joints), "4B", "VEC4", target=34962
            ),
            "WEIGHTS_0": acc(
                [(255, 0, 0, 0)] * len(self.positions), "4B", "VEC4", normalized=True, target=34962
            ),
        }
        primitives = [
            {
                "attributes": attributes,
                "indices": acc(((i,) for i in faces), "H", "SCALAR", target=34963),
                "material": m,
            }
            for m, faces in enumerate(self.indices)
            if faces
        ]
        materials = [
            {
                "name": label,
                "pbrMetallicRoughness": {"metallicFactor": 0.0, "roughnessFactor": rough},
            }
            for label, rough in [
                ("Chestnut chitin", 0.46),
                ("Compound eyes", 0.24),
                ("Setae", 0.64),
            ]
        ]
        animations = []
        for clip, times, tracks, stride in self.clips:
            times_id = acc(((v,) for v in times), "f", "SCALAR", bounds=True)
            channels = []
            samplers = []
            for (node, prop), values in tracks.items():
                assert len(values) == len(times)
                if prop == "translation":
                    output = acc(values, "3f", "VEC3")
                else:
                    output = acc(values, "4f", "VEC4")
                channels.append(
                    {"sampler": len(samplers), "target": {"node": ids[node], "path": prop}}
                )
                samplers.append({"input": times_id, "output": output, "interpolation": "LINEAR"})
            animations.append(
                {
                    "name": clip,
                    "channels": channels,
                    "samplers": samplers,
                    "extras": {"stride": stride},
                }
            )
        skin = {
            "name": "Rigid exoskeleton",
            "joints": list(ids.values()),
            "skeleton": 0,
            "inverseBindMatrices": acc(inv, "16f", "MAT4"),
        }
        doc = {
            "asset": {"version": "2.0", "generator": "ant-game / leafcutter worker"},
            "scene": 0,
            "scenes": [{"nodes": [0, len(nodes) - 1]}],
            "nodes": nodes,
            "skins": [skin],
            "animations": animations,
            "meshes": [{"name": "Leafcutter", "primitives": primitives}],
            "materials": materials,
            "accessors": accessors,
            "bufferViews": views,
            "buffers": [{"byteLength": len(data)}],
        }
        head = json.dumps(doc, separators=(",", ":"), allow_nan=False).encode()
        head += b" " * ((-len(head)) % 4)
        data += bytes((-len(data)) % 4)
        path.write_bytes(
            struct.pack("<4sII", b"glTF", 2, 28 + len(head) + len(data))
            + struct.pack("<I4s", len(head), b"JSON")
            + head
            + struct.pack("<I4s", len(data), b"BIN\0")
            + data
        )
        print(
            path.name,
            len(self.positions),
            "vertices",
            sum(map(len, self.indices)) // 3,
            "triangles",
            len(ids),
            "bones",
            len(head) + len(data) + 28,
            "bytes",
        )
