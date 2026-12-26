"""Fixed forest floor details. All dimensions are in worker body lengths."""

from collections import defaultdict
from math import cos, floor, sin, tau
from random import Random

from harvest import stem
from terrain import UP, angle, color, mix, mul, normal, shift


class Soil:
    """Look up the exact dirt surface under little objects, including the berm."""

    def __init__(self):
        self.cells = defaultdict(list)

    def capture(self, mesh, start):
        for i in range(start, len(mesh.indices), 3):
            tri = tuple(mesh.vertices[j][:3] for j in mesh.indices[i : i + 3])
            xs, _, zs = zip(*tri)
            for x in range(floor(min(xs)), floor(max(xs)) + 1):
                for z in range(floor(min(zs)), floor(max(zs)) + 1):
                    self.cells[x, z].append(tri)

    def at(self, x, z):
        for (ax, ay, az), (bx, by, bz), (cx, cy, cz) in self.cells[floor(x), floor(z)]:
            det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
            if abs(det) < 1e-10:
                continue
            a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det
            b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det
            c = 1 - a - b
            if min(a, b, c) >= -1e-8:
                return x, a * ay + b * by + c * cy, z
        raise ValueError(f"Missing soil at {x}, {z}")


def fallen(mesh, r, x, z, heading, length, width, tint):
    """Curl a leaf away from the soil with a pale rib and decaying margins."""
    d = angle(heading)
    across = (d[2], 0, -d[0])
    curl = r.uniform(0.25, 0.75)
    twist = r.uniform(-0.45, 0.45)
    bend = r.uniform(-0.28, 0.28)
    blade = color(tint)
    vein = mix(blade, color("f5bb65"), 0.44)
    root = mesh.soil.at(x, z)
    # Pairs of closely spaced rows form herringbone veins on either side
    # of the midrib. Eaten edges collapse into shallow, irregular bites.
    for i in range(29):
        u = (i // 4 + (0, 0.40, 0.46, 0.52)[i % 4]) / 7
        center = shift(root, d, (u - 0.5) * length)
        center = shift(center, across, width * sin(tau * u) * bend)
        span = width * (0.038 + sin(0.5 * tau * u) ** 0.8) * (1.18 - 0.48 * u)
        row = len(mesh.vertices)
        left, right = (1 - 0.25 * r.random() ** 5 for _ in range(2))
        for side in (-left, -0.42, -0.041, 0, 0.041, 0.42, right):
            p = shift(center, across, side * span)
            p = shift(p, d, abs(side) * span * 0.46)
            px, y, pz = mesh.soil.at(p[0], p[2])
            rise = abs(side) ** 2 * curl + twist * side * (u - 0.5)
            h = y + 0.006 + width * (2 * u - 1) ** 4 * 0.35 + rise * span
            if not side:
                h += 0.027 * width
            n = normal(*shift(UP, across, -2 * side * curl))
            c = vein if not side else mix(blade, vein, 0.56 if i % 4 == 2 else 0)
            shade = r.uniform(0.63, 1.05)
            if abs(side) > 0.5:
                shade *= r.uniform(0.17, 0.91)
            elif side and r.random() < 0.06:
                shade *= 0.12
            # U follows the herringbone rows. V in (0, 1) distinguishes
            # dry blades from plain soil, stems and living crown geometry.
            mesh.vertex((px, h, pz), n, mul(c, shade), uv=(u, 0.5 + 0.49 * side))
        if i:
            mesh.surface(row - 7, 7)


def grain(mesh, r, p, radius, tint):
    """Five faceted flanks with a dark, buried base and a sunlit crown."""
    h = r.uniform(0.4, 1.25) * radius
    top = mesh.vertex(shift(p, UP, h), UP, tint)
    phase = r.random() * tau
    for j in range(5):
        d = angle(phase + tau * j / 5)
        q = shift(p, d, radius * r.uniform(0.84, 1.35), -h * 0.27)
        mesh.vertex(q, normal(d[0], 0.32, d[2]), mul(tint, r.uniform(0.17, 0.56)))
    for j in range(5):
        mesh.triangle(top, top + 1 + (j + 1) % 5, top + 1 + j)


def seedling(mesh, root, heading, size):
    """Opposite cotyledons and a taller, still folded first true leaf."""
    axis = angle(heading)
    base = shift(root, UP, -0.08)
    node = shift(root, axis, 0.06 * size, 0.24 * size)
    stem(mesh, base, node, 0.013 * size, color("89933d"), 4)
    for turn, length, rise, green in (
        (0, 0.39, 0.09, "739c32"),
        (3.04, 0.32, 0.16, "478231"),
        (1.71, 0.14, 0.37, "babc40"),
    ):
        along = angle(heading + turn)
        across = (along[2], 0, -along[0])
        # Broad rounded tips on the old pair. The new one is pointed.
        young = rise > length
        spans = (0.005, 0.06, 0.052, 0.002) if young else (0.008, 0.082, 0.115, 0.018)
        for i, width in enumerate(spans):
            u = i / 3
            slope = rise + 0.22 * (1 - 2 * u)
            center = shift(node, along, length * size * u, size * u * (rise + 0.22 * (1 - u)))
            row = len(mesh.vertices)
            for v in (-1, 0, 1):
                fold = v * (0.83 if young else 0.26)
                p = shift(center, across, size * width * v, size * width * v * fold)
                n = normal(*shift(shift(UP, along, -slope / length), across, -fold))
                tint = mix(color(green), color("dce56a"), 0.26 if not v else 0)
                mesh.vertex(p, n, mul(tint, 0.38 + 0.74 * u))
            if i:
                mesh.surface(row - 3, 3)


def nursery(mesh, r, x, z, size, caps):
    """A bed of little lances, peppered with saffron bonnets."""
    for j in range(caps):
        d = angle(j * 2.4)
        p = mesh.soil.at(x + d[0] * size * 0.38, z + d[2] * size * 0.32)
        mesh.mushroom(p, size * (1 - 0.16 * j), d)
    for _ in range(14):
        t = r.uniform(0, tau)
        rho = r.uniform(0.3, 1.35) * size
        p = mesh.soil.at(x + rho * sin(t), z + rho * cos(t))
        s = r.uniform(0.17, 0.48) * size
        tint = mix(color("366520"), color("c6de41"), r.random())
        for j in range(5):
            tip = shift(p, angle(2.4 * j + t), s * r.uniform(0.28, 1.1), s * r.uniform(0.35, 1))
            mesh.blade(p, tip, s * 0.12, tint)


def moss(mesh, r, x, z):
    """Threadlike sporophytes rising out of a velvet cushion."""
    for j in range(15):
        d = angle(j * 2.4)
        size = r.uniform(0.07, 0.18)
        rho = 0.053 * j ** 0.76
        base = mesh.soil.at(x + d[0] * rho, z + d[2] * rho)
        mesh.rock(base, size, size * 0.68, color("264322"), 5, 0.87)
        q = shift(base, UP, size * 0.54)
        for k in range(3):
            end = shift(q, angle(k * 2.4 + j), 0.073, r.uniform(0.04, 0.14))
            mesh.blade(q, end, 0.023, mix(color("467316"), color("abc843"), r.random()))
        if j % 2 == 0:
            tip = shift(q, d, r.uniform(0.05, 0.17), r.uniform(0.25, 0.52))
            stem(mesh, q, tip, 0.007, color("b56220"), 3)
            stem(mesh, tip, shift(tip, d, 0.061, 0.055), 0.021, color("fabb41"), 5)


def dress(mesh):
    r = Random(303)
    # Work in small drifts anchored to the four close shots. Leave the
    # lanes bare where feet and leaves would continuously sweep them.
    for args in (
        (-2.71, -14.49, 1.1, 2.35, 0.62, "a74814"),
        (1.32, -17.69, 0.21, 2.56, 0.63, "744222"),
        (-1.40, -17.78, 3.43, 1.73, 0.42, "9d751d"),
        (2.07, -14.38, 1.28, 1.52, 0.36, "9c4820"),
        (-6.2, 15.0, 0.39, 1.88, 0.49, "ce7125"),
        (-1.97, 18.87, -1.37, 2.74, 0.65, "a65019"),
        (2.47, 18.84, -0.53, 1.52, 0.34, "ca8732"),
        (-3.95, 23.55, 1.78, 2.33, 0.58, "ce641c"),
        (3.99, 24.02, -0.67, 2.34, 0.5, "b69332"),
        (-0.61, 27.55, 0.35, 1.82, 0.4, "91411b"),
        (14.37, 38.26, -0.27, 2.48, 0.55, "875226"),
        (18.33, 33.6, 1.12, 2.42, 0.54, "b26a28"),
        (12.01, 37.11, 0.46, 1.49, 0.39, "8b4a1e"),
    ):
        fallen(mesh, r, *args)
    for args in (
        (-2.47, -15.47, 0.55, 3),
        (1.79, -16.79, 0.49, 0),
        (-6.33, 16.39, 0.55, 0),
        (-2.05, 17.58, 0.52, 2),
        (-3.55, 25.9, 0.76, 4),
        (3.85, 25.8, 0.53, 0),
        (11.31, 35.8, 0.38, 0),
        (19.06, 35.66, 0.62, 2),
    ):
        nursery(mesh, r, *args)
    # New growth in the lee of the banks, away from the clear lanes.
    for x, z, heading, size in (
        (-2.03, -14.36, 1.72, 1.03),
        (-2.26, -14.01, 0.42, 0.61),
        (1.93, -16.33, 1.04, 0.86),
        (-2.11, 18.15, 2.41, 1.18),
        (2.39, 18.32, 1.58, 0.78),
    ):
        seedling(mesh, mesh.soil.at(x, z), heading, size)
    # Spoil becomes finer and sparser away from the nest mouth.
    for _ in range(576):
        a = r.uniform(2.29, 7.09)
        radius = r.triangular(0.88, 2.17, 1.27)
        x, z = cos(a) * radius, sin(a) * radius - 15.4
        if abs(x) <= 0.98 and z > -15.4:
            continue
        size = r.triangular(0.013, 0.084, 0.029) * min(1, 1.57 / radius)
        tint = mix(color("662a11"), color("f4a461"), r.random())
        # Sweep the wider shoulders clear after sampling the whole clod.
        # Keep the random stream for the other banks and moss unchanged.
        start, first = len(mesh.vertices), len(mesh.indices)
        grain(mesh, r, mesh.soil.at(x, z), size, tint)
        if abs(x) <= 1.36 and z > -16.15:
            del mesh.vertices[start:]
            del mesh.indices[first:]
    for ox, oz in (
        (-2.67, -13.61), (2.05, -14.42), (-5.72, 16.06), (-2.06, 16.98),
        (2.35, 26.17), (-2.75, 26.32), (18.88, 34.99), (12.0, 36.72),
    ):
        for _ in range(44):
            x, z = ox + r.uniform(-0.69, 0.69), oz + r.uniform(-0.81, 0.81)
            tint = mix(color("765038"), color("d5954b"), r.random())
            grain(mesh, r, mesh.soil.at(x, z), r.triangular(0.016, 0.14, 0.025), tint)
    for x, z in ((-2.04, -16.23), (-5.92, 15.4), (2.46, 26.37), (13.15, 37.27)):
        moss(mesh, r, x, z)
