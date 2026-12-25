"""A young fan maidenhair on the mossy near outcrop, in worker lengths."""

from math import cos, pi, sin

from harvest import cross, stem
from terrain import UP, color, mix, mul, normal, shift


def unit(a, b):
    return normal(*(y - x for x, y in zip(a, b)))


def fan(mesh, p, direction, across, size, tint, curl, lobes=3):
    """Radiating folds run from the narrow stalk into three scalloped lobes."""
    up = cross(across, direction)
    base = mesh.vertex(p, up, mul(tint, 0.44), uv=(0, 2))
    for j in range(6 * lobes + 1):
        a = j / (3 * lobes) - 1
        angle = a * (0.72 if lobes == 3 else 0.30)
        ray = shift(mul(direction, cos(angle)), across, sin(angle))
        # Deep sinuses between lobes and a shorter shaded edge.
        length = (0.81, 0.96, 0.99, 1, 0.98, 0.94)[j % 6] * (1 - 0.12 * a * a + 0.08 * a)
        rib = j % 3 == 0
        arch = (0.056 if rib else 0.034) - 0.08 * a * a
        mid = shift(shift(p, ray, 0.56 * size), up, arch * size)
        edge = shift(shift(p, ray, length * size), up, size * (arch + curl + 0.08 * a))
        n = normal(*shift(up, across, 0.29 * a + (0.16 if rib else -0.10)))
        inner = mesh.vertex(mid, n, mul(tint, 1.08 if rib else 0.84), uv=(a * 0.56, 2.56))
        outer = mesh.vertex(edge, normal(*shift(n, ray, -2 * curl)),
                            mul(tint, 1.39 if rib else 1.14), uv=(a, 3))
        if j:
            mesh.triangle(base, inner, inner - 2)
            mesh.triangle(inner - 2, inner, outer)
            mesh.triangle(inner - 2, outer, outer - 2)


def frond(mesh, start, bend, end, side, size, pairs, green):
    """Pairs attach on alternating sides of a fine, dark, arched rachis."""
    def point(t):
        return mix(mix(start, bend, t), mix(bend, end, t), t)

    dark = color("452921")
    nodes = [0.38 + 0.62 * i / (2 * pairs) for i in range(2 * pairs + 1)]
    prev = start
    for t in (0.14, 0.27, *nodes):
        p = point(t)
        stem(mesh, prev, p, 0.022 - 0.013 * t, dark, 4)
        prev = p
    for i, t in enumerate(nodes):
        p = point(t)
        tangent = unit(point(t - 0.01), point(t + 0.01))
        sweep = (-1 if i % 2 else 1) * (1.62 - 0.55 * t)
        if i == 2 * pairs:
            sweep = 0
        up = normal(*cross(side, tangent))
        span = cross(tangent, up)
        axis = shift(mul(tangent, cos(sweep)), span, sin(sweep))
        width = normal(*shift(cross(axis, up), up, 0.32 * cos(4.2 * i)))
        length = size * (1.22 - 0.43 * t + 0.08 * cos(i * 2.4))
        q = shift(p, axis, 0.27 * length)
        stem(mesh, p, q, 0.009, dark, 3)
        tint = mix(green, color("a6c249"), 0.18 * t * t + 0.08 * sin(2.5 * i))
        fan(mesh, q, axis, width, length, tint, -0.14 + 0.08 * sin(4 * i))


def fiddlehead(mesh, root):
    """A new frond unfurls between the two sprays, still tightly rolled at the tip."""
    right = normal(-0.43, 0, 0.9)
    facing = cross(right, UP)
    center = (-4.70, 0.61, 0.72)
    shoulder = shift(center, right, 0.188)
    bend = shift(shoulder, right, 0.24, -0.74)
    dark, copper, bud = color("54311c"), color("9e7035"), color("8fae33")
    path = []
    for i in range(7):
        t = i / 7
        p = mix(mix(root, bend, t), mix(bend, shoulder, t), t)
        path.append((p, 0.016 + 0.003 * t**4, mix(dark, copper, 0.47 * t**3)))
    for i in range(27):
        t = i / 26
        a = 2.63 * pi * t
        r = 0.188 - 0.151 * t
        p = shift(shift(center, right, r * cos(a)), UP, r * sin(a))
        tint = mix(copper, bud, 0.33 + 0.57 * sin(pi * t))
        path.append((p, 0.019 + 0.012 * sin(0.75 * pi * t), tint))

    sides = 5
    for i, (p, radius, tint) in enumerate(path):
        tangent = unit(path[max(0, i - 1)][0], path[min(i + 1, len(path) - 1)][0])
        u = normal(*cross(tangent, facing))
        v = cross(tangent, u)
        start = len(mesh.vertices)
        for j in range(sides):
            a = j * 2 * pi / sides
            n = shift(mul(u, cos(a)), v, sin(a))
            mesh.vertex(shift(p, n, radius), n, mul(tint, 1.05 + 0.24 * cos(a)), uv=(0, 2))
        if i:
            for j in range(sides):
                x, y = start + j, start + (j + 1) % sides
                mesh.triangle(x - sides, y - sides, x)
                mesh.triangle(y - sides, y, x)

    tip = mesh.vertex(shift(p, tangent, 0.02), tangent, tint, uv=(0, 2))
    for j in range(sides):
        mesh.triangle(start + j, start + (j + 1) % sides, tip)

    # Small, partly folded leaflets alternate along the new stalk.
    for i, (length, orientation) in enumerate(((0.175, 1), (0.16, -1), (0.11, 1))):
        p = path[4 + i][0]
        axis = normal(*shift(UP, right, orientation * 0.51))
        width = normal(*cross(axis, facing))
        fan(mesh, p, axis, width, length, mix(bud, copper, i / 3), 0.08, 1)


def maidenhair(mesh, root):
    fiddlehead(mesh, root)
    frond(mesh, root, (-5.02, 1.01, 0.87), (-4.05, 0.09, -1.02),
          (0.92, 0.51, 0.28), 0.54, 3, color("206941"))
    frond(mesh, root, (-5.63, 0.66, 1.24), (-4.46, 0.04, 2.29),
          (-0.8, -0.24, 0.93), 0.42, 2, color("335a36"))
