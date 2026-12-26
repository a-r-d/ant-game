"""Instanced sections of forest beyond Heliconia, measured in ant lengths."""

from math import cos, sin, tau

from banks import Banks
from glade import dew
from harvest import leaf, stem
from litter import fallen, grain
from terrain import UP, angle, color, mix, mul, normal, shift


def split_grove(vertices, indices, back):
    """Lift the closing hill out of the grove without duplicating its floor."""
    def portion(behind):
        points = []
        remap = {}
        faces = []
        for k in range(0, len(indices), 3):
            if (k in back) != behind:
                continue
            for index in indices[k:k + 3]:
                if index not in remap:
                    remap[index] = len(points)
                    points.append(vertices[index])
                faces.append(remap[index])
        return points, faces

    return portion(False), portion(True)


def reach():
    """An eight-length square of level, gravelly mud with matching seams.

    Rust chooses orientation and elevation scale by tile key. Every edge
    and its first derivatives meet the adjacent tile at the same level.
    """
    mesh = Banks()
    r = mesh.rng
    count = 17
    for j in range(count):
        z = (j - 8) * 0.5
        row = len(mesh.vertices)
        for i in range(count):
            x = (i - 8) * 0.5
            edge = abs(x) == 4 or abs(z) == 4
            wave = sin(2.1 * x + z) + cos(1.7 * z - 0.4 * x)
            y = 0 if edge else 0.005 * wave + 0.009 * (r.random() - 0.5)
            n = UP if edge else normal(-0.021 * cos(4.3 * x), 1, 0.028 * sin(3 * z + x))
            pigment = mix(color("4a2a18"), color("a05d33"), 0.44 if edge else r.random() ** 1.28)
            tint = mix(pigment, color("53611e"), 0 if edge else max(0, wave - 0.84) * 0.38)
            # V=4 continues the bank material across rotated tile seams.
            mesh.vertex((x, y, z), n, tint, uv=(0, 4))
        if j:
            mesh.surface(row - count, count)
    mesh.soil.capture(mesh, 0)
    for _ in range(64):
        p = mesh.soil.at(r.uniform(-3.9, 3.9), r.uniform(-3.9, 3.9))
        grain(mesh, r, p, r.uniform(0.012, 0.037), color(r.choice(("955333", "63391c", "b0854d"))))
    return mesh.vertices, mesh.indices


def duff():
    """A curled, perforated leaf beside a snapped twig on the Cacao trail."""
    mesh = Banks()
    r = mesh.rng

    class Level:
        @staticmethod
        def at(x, z):
            return x, 0.012, z

    mesh.soil = Level()
    fallen(mesh, r, -0.09, 0.04, 1.64, 1.73, 0.267, "b76832")
    # Reuse the original curl and UVs. At trail scale the shader supplies
    # the fine ribs, so omit the supporting rows on either side of each vein.
    mesh.vertices = [mesh.vertices[i * 7 + j] for i in range(0, 29, 2) for j in (0, 1, 3, 5, 6)]
    mesh.indices.clear()
    for row in range(14):
        mesh.surface(row * 5, 5)
    tears = {(2, 0), (4, 3), (7, 1), (10, 3), (11, 3)}
    mesh.indices = [v for i, v in enumerate(mesh.indices) if divmod(i // 6, 4) not in tears]
    stem(mesh, mesh.vertices[2][:3], (0.02, 0.045, -1.09), 0.015, color("ce984d"), 4)
    knot = (0.44, 0.048, -0.11)
    for start, end, radius, tint in (
        ((0.68, 0.033, -0.66), knot, 0.049, "5f3821"),
        (knot, (0.41, 0.064, 0.32), 0.041, "704328"),
        (knot, (0.78, 0.116, 0.16), 0.021, "aa7446"),
    ):
        stem(mesh, start, end, radius, color(tint))
    for x, z in ((0.33, -0.32), (0.39, -0.37), (-0.62, 0.26), (-0.48, 0.22)):
        grain(mesh, r, (x, 0.012, z), r.uniform(0.03, 0.064), color("946336"))
    return mesh.vertices, mesh.indices


def tuft():
    """A small eroded hummock with a curled leaf, young fern and moss."""
    mesh = Banks()
    r = mesh.rng
    mesh.rock((0, -0.18, 0), 0.76, 0.47, color("5b3a25"), 9, 0.74)
    mesh.fern((0.03, 0.19, 0.1), 0.91)
    for i in range(3):
        mesh.mushroom((-0.31 + i * 0.153, 0.105, -0.36 - 0.046 * i), 0.24 + 0.08 * i, angle(2.2 * i))
    for i in range(12):
        d = angle(2.4 * i)
        base = shift((0, 0.018, 0), d, r.uniform(0.53, 0.88))
        mesh.blade(base, shift(base, d, r.uniform(0.12, 0.42), r.uniform(0.19, 0.51)),
                   r.uniform(0.053, 0.104), color(r.choice(("9aa82a", "315726", "528d21"))))
    # The litter helper drapes a blade onto a triangle mesh. Use a plane
    # tangent to the mud rather than the nearby boulder.
    class Level:
        @staticmethod
        def at(x, z):
            return x, 0.009, z

    mesh.soil = Level()
    fallen(mesh, r, 0.81, 0.1, 1.76, 1.71, 0.41, "ad5421")
    return mesh.vertices, mesh.indices


def footing(mesh, x, tint):
    """Join the fixed, low cutting blade to a living plant across the path."""
    root = (x, -0.17, 0.16)
    knee = (x * 0.91, 0.45, 0.25)
    elbow = (x * 0.45, 0.37, 0.5)
    stem(mesh, root, knee, 0.16, tint, 8)
    stem(mesh, knee, elbow, 0.075, tint, 6)
    stem(mesh, elbow, (0, 0.128, 0), 0.038, color("889e26"), 6)
    for i in range(6):
        tip = shift((x, 0.12, 0.16), angle(2.4 * i), 0.93, -0.19)
        stem(mesh, (x, 0.17, 0.16), tip, 0.062, tint)
    return knee


def piper():
    """A spray of heart-shaped leaves with drooping strings of tiny fruit."""
    mesh = Banks()
    cane = color("77802c")
    knee = footing(mesh, -2.29, cane)
    crown = (-2.11, 2.71, 0.54)
    stem(mesh, knee, crown, 0.104, cane, 7)
    for i in range(8):
        origin = mix(knee, crown, 0.13 + i * 0.12)
        a = (3.25, 1.06, 4.27, 2.47, 0.43, 3.72, 1.62, 2.97)[i]
        base = shift(origin, angle(a), 0.39, 0.21)
        stem(mesh, origin, base, 0.046, cane)
        leaf(mesh, base, a, 2.21, 0.84, 1.58, 1.92,
             mix(color("1e7224"), color("a4b931"), i / 8), heart=True, rank=i * 5 % 8)
    for i, (x, h, z) in enumerate(((-1.12, 1.38, -0.6), (-2.71, 2.43, -0.7), (-3.46, 1.4, -0.1))):
        base = (x, h, z)
        stem(mesh, mix(knee, crown, i * 0.25 + 0.2), base, 0.039, cane)
        last = base
        for j in range(1, 15):
            t = j / 14
            p = (x + 0.19 * sin(t * 2.72), h + 1.19 * t - 0.32 * t * t, z - t * 0.69)
            c = mix(color("e6b448"), color("f9ffbf"), t * 0.85)
            stem(mesh, last, p, 0.077 - 0.033 * t, c, 6)
            for k in range(4):
                grain(mesh, mesh.rng, shift(p, angle(0.43 * j + k * tau / 4), 0.053 - 0.027 * t),
                      0.041 - 0.022 * t, c)
            last = p
        dew(mesh, last, UP, 0.061, color("9abc38"))
    return mesh.vertices, mesh.indices


def inga():
    """Paired leaflets and a tuft of pale stamens above an open calyx."""
    mesh = Banks()
    r = mesh.rng
    cane = color("884e27")
    knee = footing(mesh, 1.93, cane)
    top = (2.37, 2.41, 0.62)
    stem(mesh, knee, top, 0.118, cane, 7)
    for i, az in enumerate((0.4, 2.9, 1.7, -0.82)):
        base = mix(knee, top, 0.28 + i * 0.22)
        axis = angle(az)
        tip = shift(base, axis, 2.14, 0.47)
        stem(mesh, base, tip, 0.038, color("789b22"))
        for j in range(3):
            p = mix(base, tip, 0.31 + j * 0.34)
            for side in (-1, 1):
                green = mix(color("207041"), color("89b72a"), r.random())
                leaf(mesh, p, az + side * (1.21 - j * 0.22), 1.05 + j * 0.17, 0.371, 0.5, 0.85,
                     green, rank=(3 * i + j + (4 if side > 0 else 0)) % 8)
    for i, center in enumerate(((0.94, 2.1, -0.87), (2.93, 1.56, -1.18), (2.09, 3.11, -0.88))):
        stem(mesh, mix(knee, top, (0.48, 0.28, 0.79)[i]), center, 0.062, color("759127"))
        for j in range(6):
            axis = angle(j * tau / 6)
            mesh.strap(center, axis, 0.32, 0.13, 0.34, 0.09, color("9c3b25"))
        for j in range(46):
            d = angle(j * 2.4)
            k = r.uniform(0.16, 0.79)
            end = shift(center, d, k, 0.96 - 1.13 * k * k + r.uniform(-0.08, 0.08))
            mid = shift(mix(center, end, 0.57), UP, 0.077)
            stem(mesh, center, mid, 0.019, color("ffc167"), 3)
            stem(mesh, mid, end, 0.013, color("fff9cd"), 3)
            grain(mesh, r, end, 0.035, color("ffbf23"))
    return mesh.vertices, mesh.indices
