"""The satellite garden in worker lengths, viewed toward negative Z."""

from math import cos, hypot, sin, tau
from random import Random

from banks import Banks
from chamber import difference, root, smooth
from garden import Mesh, basis, grain, radial, sponge
from harvest import cross
from terrain import UP, clamp, color, mix, mul, normal, shift

CLAY, SAND, COAL, IRON = map(color, ("904227", "ecb779", "42302b", "ac6743"))
LOAM = color("965f3d")


def section(x):
    """Open and sealed profiles share a floor, passage and overhanging lip.
    At full size the panel behind the comb lies at Z = -2.06. U stores
    the signed Z difference from the unexcavated clay.
    """
    side = smooth((abs(x) - 3.16) / 1.24)
    roof = 2.38 - 0.39 * side + 0.093 * sin(2.3 * x) + 0.037 * cos(7.9 * x)
    for y in (-9, -3, -1.8, -1.3, -0.86, -0.55, -0.32, -0.18, -0.09):
        yield y, 2.14, 0, 0.34, 0.47

    def panel(t):
        y = t * roof
        # Keep a uniform footing for the two vertical workers. Irregular
        # shoulders and a raised brow interrupt the outline of the opening.
        u = x - 0.55
        r = abs(u + 0.061 * sin(5 * y - 2 * u))
        r += smooth((r - 1.16) / 0.6) * (0.084 * cos(11 * y) + 0.057 * sin(19 * y + x))
        arch = 1.34 + 0.29 * clamp(1 - (u / 1.28) ** 2)
        arch += 0.068 * cos(4.1 * u + 0.7) + 0.05 * sin(8.7 * u)
        rim = hypot(max(0, r - 1.20) / 0.67, max(0, y - arch) / 0.48)
        inset = 1 - smooth(rim)
        bore = hypot((x + 2.36 + 0.03 * sin(y * 7)) / 0.818, max(y - 0.31, 0) / 0.89)
        passage = smooth((1.09 - bore) / 0.48)
        lip = smooth(1 - abs(rim - 0.98) * 2.8)
        ingress = smooth((-1.18 - x) / 0.55)
        z = -0.08 + 0.115 * lip - 1.21 * ingress - 3.16 * passage
        z += 0.34 * side - 0.25 * sin(t * tau * 0.5) * ingress
        advance = -1.98 * inset
        light = (0.67 + 0.25 * inset + 0.16 * lip) * (1 - 0.90 * smooth(t))
        light *= 1 - 0.987 * smooth(passage * 1.25)
        rough = (1 - 0.965 * inset) * (1 - 0.78 * passage)
        # Keep the graded work surface flat between the ant-sized chisel marks.
        rough += (0.21 * smooth((abs(u) - 0.81) / 0.31)
                  + 0.32 * smooth((y - 1.08) / 0.33)) * inset
        return y, z + advance, advance, light, rough

    _, back, depth, _, _ = panel(0)
    for i in range(25):
        t = i / 25
        yield 0, 2.10 + t * (back - 2.10), t * depth, 0.82 - 0.41 * t, 0
    for i in range(23):
        yield panel(i / 22)
    # A dark, broken ceiling continues up to the exposed cut face.
    _, back, _, _, _ = panel(1)
    for i in range(1, 9):
        t = i / 8
        yield roof + 0.37 * sin(2.69 * t), back + (0.72 - back) * t, 0, 0.31, 0.32
    for y in (0.29, 0.42, 0.57, 0.84, 1.21, 1.68, 2.3, 4, 7, 14):
        yield roof + y, 0.72, 0, 0.37, 0.57


def clay(mesh, rng):
    xs = [-16, -8, -5.85, -4.55] + [i / 10 for i in range(-42, 43)] + [4.55, 5.85, 8, 16]
    points, pigments, shifts = [], [], []
    for x in xs:
        side = smooth((abs(x) - 3.16) / 1.24)
        for y, z, advance, light, rough in section(x):
            noise = rng.uniform(-1, 1)
            seam = y + 0.142 * sin(3.1 * x + 0.48 * z) - 0.094 * cos(5.2 * x + 0.75 * y)
            layer = sin(7.8 * seam - x + 0.63 * cos(seam * 21)) + 0.21 * noise
            line = cos(14 * seam + 1.5 * x) + 0.17 * noise
            offset = 0.071 * layer + 0.034 * line + 0.053 * noise
            q = (x, y + 0.68 * side, z + offset * rough * smooth(abs(y) * 7))
            pigment = mix(CLAY, IRON, smooth(0.46 + 0.46 * layer))
            pigment = mix(pigment, COAL, 0.74 * smooth(0.41 - line))
            pigment = mix(pigment, SAND, 0.52 * smooth(line + 0.45 * layer - 0.38))
            if abs(y) < 0.001:
                # A scuffed pale diagonal from the left entrance to the bed.
                track = smooth(1 - abs(z + 0.96 - 0.76 * (x + 2.36)))
                shade = smooth((hypot((x - 0.55) / 1.21, (z + 0.76) / 0.89) - 0.65) / 0.8)
                light *= (0.89 + 0.11 * shade) * (1 - 0.94 * smooth((-z - 1.12) / 1.68))
                # Exposed strata cross the walls. Over the working floor
                # a finer layer of loose loam fills the grooves.
                patch = 0.056 * sin(3.73 * x + 4.2 * z) * cos(4.2 * x - 2.7 * z)
                soil = mix(LOAM, SAND, clamp(0.08 + patch + 0.19 * track))
                pigment = mix(soil, pigment, 0.16)
            elif advance < -1.84:
                vein = sin(10.2 * seam + 0.83 * cos(x * 8.4 + y)) - 0.33 * noise
                pigment = mix(pigment, SAND, 0.18 + 0.21 * smooth(0.4 + 0.68 * vein))
            light *= (1 - 0.96 * side) * (1 + noise * 0.26)
            points.append(q)
            pigments.append(mul(pigment, light))
            shifts.append(advance)

    rows = len(points) // len(xs)
    normals = [(0, 0, 0)] * len(points)
    for i in range(rows, len(points)):
        if i % rows:
            a = i - rows - 1
            for j, k, m in ((a, a + rows, a + 1), (a + 1, a + rows, i)):
                mesh.triangle(j, k, m)
                n = normal(*cross(difference(points[k], points[j]), difference(points[m], points[j])))
                for idx in (j, k, m):
                    normals[idx] = shift(normals[idx], n, 1)
    for p, n, c, u in zip(points, normals, pigments, shifts):
        if u < 0 and p[1] > 0.05:
            n = (n[0] * 0.13, n[1] * 0.13, max(n[2], 2))
        mesh.vertex(p, normal(*n), c, -101, (u, 0))


def minerals(mesh, rng):
    # Each fleck inherits the advance of its anchoring clay vertex. A
    # shared offset prevents stretching as the rear wall moves away.
    stones = Mesh(-101)
    sites = [v for v in mesh.vertices if abs(v[0]) < 3.8 and -0.86 < v[1] < 3.26
             and abs(v[1]) > 0.085 and v[2] > -2.25 and
             not (-0.66 < v[0] < 1.76 and v[1] < 1.37)]
    for anchor in rng.sample(sites, 312):
        p, n, tint = anchor[:3], anchor[3:6], anchor[6:9]
        radius = 0.023 + 0.109 * rng.random() ** 2
        start = len(stones.vertices)
        tint = mix(tint, SAND, 0.44 * rng.random() ** 6)
        grain(stones, shift(p, n, -0.11 * radius), n, 0.79 * radius, radius, tint, 1, 5, 1)
        for v in stones.vertices[start:]:
            mesh.vertex(v[:3], v[3:6], v[6:9], -101, (anchor[9], 1))
    # Crumbled mineral nodules line the work face outside the footfalls.
    margin = [v for v in sites if -1.70 < v[0] < 2.55 and 0.12 < v[1] < 1.87]
    for anchor in rng.sample(margin, 119):
        p, n = anchor[:3], anchor[3:6]
        radius = rng.uniform(0.011, 0.044)
        start = len(stones.vertices)
        tint = mix(IRON, SAND, rng.random() ** 2)
        grain(stones, p, n, radius * 0.78, radius, tint, 1, 4, 1)
        for v in stones.vertices[start:]:
            mesh.vertex(v[:3], v[3:6], v[6:9], -101, (anchor[9], 1))
    offset = len(mesh.vertices) - len(stones.vertices)
    mesh.indices.extend(offset + i for i in stones.indices)


def mantle(mesh, rng):
    # A split woody root winds over the brow. Leave the bore open below.
    bark, honey = color("834626"), color("dbb579")
    arc = []
    for i in range(58):
        t = i / 57
        x = -1.47 + 4.36 * t
        h = 2.26 - 0.51 * (2 * t - 1) ** 2 + 0.077 * sin(21 * t) + 0.033 * sin(47 * t)
        arc.append((x, h, 0.042 + 0.113 * cos(24 * t)))
    root(mesh, arc, 0.108, bark, 7)
    for j in (2, 6, 8, 14, 18, 26, 31, 39, 48, 50, 51, 53, 56):
        side = -1 if j < 20 else 1
        x, y, z = arc[j]
        length = rng.uniform(0.41, 1.57) if abs(x - 0.55) > 1.34 else rng.uniform(0.19, 0.45)
        line = []
        for k in range(12):
            t = k / 11
            line.append((x + side * 0.151 * t + 0.044 * sin(12 * t),
                         y - length * t, z + 0.15 * t + 0.045 * sin(9 * t)))
        root(mesh, line, 0.014 + length * 0.031, mix(bark, honey, 0.41), 5)
        for k in (3, 6, 9):
            curl = [shift(line[k], (side * 0.036 * i, -0.011 * i * i, 0.024 * sin(i)), 1)
                    for i in range(5)]
            root(mesh, curl, 0.011, honey, 3)


def vault():
    mesh = Banks()
    rng = Random(83641)
    clay(mesh, rng)
    minerals(mesh, rng)
    mantle(mesh, rng)
    return [(*v[:6], *map(clamp, v[6:9]), *v[9:]) for v in mesh.vertices], mesh.indices


def rind(x, y, z):
    """Three new lobes above a low shelf of older, compacted pulp."""
    a = x + 0.041 * cos(12 * y + 6 * z)
    b = y + 0.051 * sin(8 * x - 2 * z)
    c = z + 0.053 * sin(12 * y - 5 * x)
    return 1 - min(
        ((a + 0.58) / 0.565) ** 2 + ((b - 0.45) / 0.63) ** 2 + ((c - 0.055) / 0.65) ** 2,
        ((a - 0.08) / 0.53) ** 2 + ((b - 0.67) / 0.79) ** 2 + ((c + 0.176) / 0.61) ** 2,
        ((a - 0.68) / 0.47) ** 2 + ((b - 0.37) / 0.57) ** 2 + ((c - 0.09) / 0.61) ** 2,
        (a / 0.62) ** 2 + ((b - 0.25) / 0.33) ** 2 + ((c - 0.42) / 0.38) ** 2,
    )


def pulp(x, y, z):
    skin = rind(x, y, z)
    a = x * 12.48 + 0.56 * cos(13.6 * y - 4.4 * z) + 0.42 * sin(7 * z)
    b = y * 15.93 + 0.54 * sin(9 * z - 6 * x) + 0.35 * sin(x * 22)
    c = z * 13.76 + 0.67 * sin(15 * x + 7 * y)
    coral = sin(a) * sin(b) + sin(b) * cos(c) + sin(c) * cos(a)
    edge = 0.32 * skin + 0.031 * sin(2 * b + a)
    pores = 0.124 * (coral - 0.29 + 1.34 * skin + 0.35 * clamp(1 - y * 4))
    body = min(edge, pores) - 1.56 * max(0, 0.112 - abs(edge - pores)) ** 2
    # A packed green lip under the three insertion points. Keep it within
    # reach of the gardener as the bulk grows away from the fixed front.
    bed = (1 - ((x + 0.255) / 0.623) ** 4 - ((y - 0.157) / 0.21) ** 4
           - ((z - 0.555) / 0.329) ** 2)
    bed = 0.14 * bed + 0.011 * sin(17 * x + 9 * y)
    return min(y, max(body, bed) + 1.86 * max(0, 0.077 - abs(body - bed)) ** 2)


IVORY, CREAM, PEAT = map(color, ("ffffec", "f2d19b", "522811"))


def fresh_tint(p, n):
    # Darken narrow convolutions and the interior of each open pore.
    x, y, z = p
    near = clamp(-10 * pulp(*shift(p, n, 0.133)))
    far = clamp(-6 * pulp(*shift(p, n, 0.241)))
    edge = smooth(1.12 - 1.61 * rind(x, y, z))
    speck = 0.89 + 0.088 * sin(39 * x + 18 * z) * sin(23 * y)
    cream = mix(CREAM, IVORY, smooth(0.24 + y + 0.42 * n[1]))
    light = (0.17 + 0.83 * edge) * (0.19 + 0.57 * near + 0.24 * far)
    tint = mix(PEAT, cream, clamp(light * speck * (1 + 0.25 * n[1])))
    front = smooth((z - 0.66) / 0.18) * smooth((0.42 - y) * 4)
    tint = mix(tint, color("807239"), front * (0.36 + 0.18 * sin(36 * x + 12 * y)))
    return mul(tint, 0.32 + 0.58 * clamp(y / 0.36))


def mycelium():
    mesh = Mesh(-102)
    sponge(mesh, pulp, fresh_tint, step=0.059, shape=(47, 31, 35))
    rng = Random(33587)
    sites = [v for v in mesh.vertices if v[1] > 0.16 and v[2] > -0.4 and v[4] > -0.63]
    lips = [v for v in sites if v[6] > 0.40 and v[5] > -0.23 and v[2] < 0.758]
    # Fans of hyphae spread across the pale edges of the convolutions.
    # Each starts in a real surface cell. A few terminate in swollen tips.
    for site in rng.sample(lips, 158):
        p, n = site[:3], site[3:6]
        u, v = basis(n)
        length = rng.uniform(0.043, 0.096)
        tip = shift(p, n, length * 0.32)
        rot = rng.random() * tau
        swollen = rng.random() < 0.39
        for j in range(5):
            axis = radial(u, v, j * 2.4 + rot)
            angle = shift(n, axis, 0.43 + 0.108 * j)
            end = shift(tip, angle, length * rng.uniform(0.37, 0.91))
            width = rng.uniform(0.002, 0.007)
            tint = mix(IVORY, CREAM, rng.random() * 0.29)
            for across in (u, v):
                a = mesh.vertex(shift(p, across, -width), n, site[6:9], (0, 2))
                mesh.vertex(shift(p, across, width), n, site[6:9], (0, 2))
                mesh.vertex(end, n, tint, (1, 2))
                mesh.indices.extend((a, a + 1, a + 2))
            if swollen and j < 3:
                radius = rng.uniform(0.012, 0.024)
                grain(mesh, end, normal(*angle), radius * 1.21, radius, tint, 3, 5, 1)
    # Shards still green along their cut edges are tucked into the folds.
    for site in rng.sample(sites, 184):
        p, n = site[:3], site[3:6]
        d = radial(*basis(n), tau * rng.random())
        side = cross(n, d)
        pigment = mix(color("854323"), color("9eae36"), rng.random() ** 1.37)
        w = rng.uniform(0.02, 0.057)
        scale = rng.uniform(0.071, 0.16)
        for i, h in enumerate((-0.033, 0.014, 0.039, 0.032)):
            mid = shift(shift(p, d, (i / 3 - 0.5) * scale), n, h)
            row = len(mesh.vertices)
            for s in (-1, 0, 1):
                q = shift(shift(mid, side, s * w * rng.uniform(0.69, 1.12)), n, s * 0.018)
                norm = normal(*shift(shift(n, side, -0.41), d, 0.46 * i - 0.81))
                c = mix(pigment, CREAM, 0.18 if s == 0 else 0.04)
                mesh.vertex(q, norm, mul(c, 0.51 + 0.48 * site[6]), (0, 1))
            if i:
                mesh.quad(row - 3, row, row + 1, row - 2)
                mesh.quad(row - 2, row + 1, row + 2, row - 1)
    return mesh.finish(2.48, 1.57, 1.88)
