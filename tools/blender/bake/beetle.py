"""A jewel-coloured visitor on the shoulder of the twig crossing.

Local +Z points toward the jaws. The vertex shader bends the antennae and
slides the two leg tripods according to weights baked along each segment.
"""

from math import cos, pi, sin, tau

from banks import Banks
from harvest import cross
from terrain import UP, color, mix, mul, normal, shift


def delta(a, b):
    return shift(a, b, -1)


def unit(v):
    return normal(*v)


def ring(mesh, vertices, first):
    """Join successive cross sections with an unbroken highlight."""
    start = len(mesh.vertices)
    for p, n, pigment, uv in vertices:
        mesh.vertex(p, n, pigment, -113, uv)
    if first:
        return
    count = len(vertices)
    for j in range(count):
        a, b = start + j, start + (j + 1) % count
        mesh.triangle(a - count, b - count, a)
        mesh.triangle(a, b - count, b)


def body(mesh, center, radii, paint, region, sides, rings):
    """Spheroids for the recessed abdomen, thoracic shield, head and eyes."""
    start = len(mesh.vertices)
    for i in range(1, rings):
        a = pi * (i / rings - 0.5)
        row = []
        for j in range(sides):
            t = tau * j / sides
            q = (cos(a) * cos(t), cos(a) * sin(t), sin(a))
            p = tuple(c + r * x for c, r, x in zip(center, radii, q))
            n = unit(tuple(x / r for x, r in zip(q, radii)))
            row.append((p, n, paint(q), (0, region)))
        ring(mesh, row, i == 1)
    for sign in (-1, 1):
        axis = (0, 0, sign)
        p = shift(center, axis, radii[2])
        tip = mesh.vertex(p, axis, paint(axis), -113, (0, region))
        base = start + (rings - 2 if sign > 0 else 0) * sides
        for j in range(sides):
            mesh.triangle(tip, base + j, base + (j + sign) % sides)


def elytron(mesh, side):
    """Each wing cover curls down beside the abdomen and along the suture."""
    # Normalised width, height and colour from the dark seam to the rolled rim.
    arch = (
        (0.000, 0.85, "0b2636"), (0.023, 0.974, "174e51"),
        (0.070, 1.00, "5cd592"), (0.193, 0.996, "17a77e"),
        (0.359, 0.954, "179f70"), (0.528, 0.863, "6fbd41"),
        (0.689, 0.733, "118f66"), (0.836, 0.55, "16757a"),
        (0.927, 0.351, "125272"), (0.976, 0.16, "2c3867"),
        (1.000, 0.00, "dc9c37"), (0.988, -0.11, "eebf55"),
        (0.939, -0.23, "192f48"),
    )
    rows = []
    for z, y, width, height in (
        (-0.570, 0.199, 0.025, 0.029), (-0.55, 0.211, 0.103, 0.077),
        (-0.503, 0.222, 0.165, 0.118), (-0.445, 0.233, 0.200, 0.148),
        (-0.36, 0.241, 0.231, 0.175), (-0.241, 0.249, 0.257, 0.196),
        (-0.121, 0.25, 0.267, 0.201), (0.000, 0.249, 0.264, 0.191),
        (0.080, 0.246, 0.254, 0.173), (0.121, 0.243, 0.238, 0.151),
        (0.145, 0.237, 0.213, 0.105), (0.153, 0.222, 0.175, 0.064),
    ):
        row = []
        for j, (x, h, pigment) in enumerate(arch):
            p = (side * (0.002 + x * width), y + h * height, z)
            u = j / (len(arch) - 1)
            v = (z + 0.57) / (0.153 + 0.57)
            # Brass flecks at the shoulder and near the tail.
            spot = (len(rows), j) in ((2, 6), (3, 5), (8, 4), (8, 5), (9, 5))
            tint = color("f1c44b" if spot else pigment)
            row.append((p, mul(tint, 0.81 + v * 0.19), (u, v)))
        rows.append(row)
    for i, row in enumerate(rows):
        start = len(mesh.vertices)
        for j, (p, tint, uv) in enumerate(row):
            along = delta(rows[min(i + 1, len(rows) - 1)][j][0], rows[max(i - 1, 0)][j][0])
            across = delta(row[min(j + 1, len(row) - 1)][0], row[max(j - 1, 0)][0])
            mesh.vertex(p, mul(unit(cross(along, across)), side), tint, -113, uv)
        if i:
            mesh.surface(start - len(row), len(row), reverse=side < 0)


def sweep(mesh, side, region, sections, sides=5):
    """Tapered rings along a bent limb. Weight drives the animated tip."""
    axis = UP
    path = [(side * x, y, z) for x, y, z, *_ in sections]
    for i, (p, (_, _, _, radius, pigment, weight)) in enumerate(zip(path, sections)):
        direction = unit(delta(path[min(i + 1, len(path) - 1)], path[max(0, i - 1)]))
        across = unit(cross(direction, axis))
        axis = cross(across, direction)
        row = []
        for j in range(sides):
            a = tau * j / sides
            n = shift(mul(axis, cos(a)), across, sin(a))
            row.append((shift(p, n, radius), n, color(pigment), (weight, region)))
        ring(mesh, row, i == 0)


def leg(mesh, side, middle, hip, knee, ankle, toe, support):
    region = -1 if (side < 0) == middle else -2
    # Average shoulder heights under the claws along the short track in
    # beetle.rs. The middle foot reaches into a narrow groove on each side.
    rise = support[0 if side < 0 else 1]
    ankle = shift(ankle, UP, rise)
    toe = shift(toe, UP, rise)
    rings = []

    def section(p, r, pigment, weight):
        rings.append((*p, r, pigment, weight))

    # Warm, thick femur, a narrow joint and an armoured tibia.
    section(hip, 0.024, "27202c", 0)
    section(mix(hip, knee, 0.39), 0.037, "8f461d", 0.07)
    section(mix(hip, knee, 0.72), 0.035, "da8426", 0.12)
    section(mix(hip, knee, 0.88), 0.023, "f1c356", 0.15)
    section(knee, 0.019, "3b2640", 0.19)
    section(mix(knee, ankle, 0.16), 0.017, "182033", 0.34)
    section(mix(knee, ankle, 0.57), 0.021, "184154", 0.70)
    section(mix(knee, ankle, 0.82), 0.025, "35344b", 0.88)
    section(ankle, 0.013, "211f2c", 1)
    section(mix(ankle, toe, 0.25), 0.014, "b86d28", 1)
    section(mix(ankle, toe, 0.46), 0.011, "483132", 1)
    section(mix(ankle, toe, 0.60), 0.014, "a86527", 1)
    section(mix(ankle, toe, 0.74), 0.009, "30222b", 1)
    section(mix(ankle, toe, 0.90), 0.012, "463036", 1)
    section(toe, 0.005, "14151e", 1)
    sweep(mesh, side, region, rings)
    # Second hook of the split claw.
    base = mix(ankle, toe, 0.77)
    sweep(mesh, side, region, (
        (*base, 0.008, "402832", 1),
        (*shift(mix(base, toe, 0.5), (1, 0, 0), 0.012), 0.007, "542c19", 1),
        (*shift(toe, (1, 0, 0), 0.018), 0.002, "161422", 1),
    ), 4)


def antenna(mesh, side):
    # Segment the filament with ochre joints. Finish in a heavier club.
    rings = [(0.083, 0.242, 0.487, 0.017, "8e4520", 0)]
    for i in range(1, 19):
        t = i / 18
        x = 0.083 + 0.23 * t + 0.029 * sin(pi * t)
        y = 0.242 + 0.109 * sin(pi * t) + 0.03 * t
        z = 0.487 + 0.282 * t
        amber = i % 2 or i < 3
        radius = (0.010 if amber else 0.007) + (0.007 if i in (1, 2, 13, 15, 17) else 0)
        pigment = "eaa648" if amber else "402738"
        rings.append((x, y, z, radius, pigment, t))
    rings.append((0.319, 0.261, 0.779, 0.002, "332436", 1))
    sweep(mesh, side, -3, rings)


def beetle():
    mesh = Banks()

    def shield(q):
        x, y, z = q
        bronze = color("db9a34")
        emerald = mix(color("11465d"), color("27b188"), max(0, y))
        return mix(emerald, bronze, max(abs(x) ** 9, max(0, z) ** 13))

    body(mesh, (0, 0.203, -0.19), (0.237, 0.106, 0.37),
         lambda q: color("231e2e"), 4, 14, 7)
    body(mesh, (0, 0.255, 0.206), (0.236, 0.154, 0.17), shield, 2, 18, 9)
    body(mesh, (0, 0.226, 0.386), (0.153, 0.121, 0.137),
         lambda q: mix(color("11132a"), color("228581"), max(0, q[1])), 2, 14, 7)
    for s in (-1, 1):
        elytron(mesh, s)
        body(mesh, (s * 0.137, 0.249, 0.41), (0.052, 0.073, 0.068),
             lambda q: color("0c1222"), 3, 10, 6)
        sweep(mesh, s, 4, (
            (0.06, 0.17, 0.46, 0.029, "362233", 0),
            (0.063, 0.163, 0.502, 0.027, "95421d", 0),
            (0.055, 0.166, 0.527, 0.018, "c27228", 0),
            (0.044, 0.173, 0.542, 0.014, "8f441d", 0),
            (0.021, 0.178, 0.552, 0.009, "34212a", 0),
            (0.003, 0.183, 0.549, 0.002, "171526", 0),
        ))
        antenna(mesh, s)
        leg(mesh, s, False, (0.093, 0.16, 0.22), (0.29, 0.193, 0.29),
            (0.329, 0.035, 0.424), (0.345, 0.003, 0.534), (-0.003, 0.019))
        leg(mesh, s, True, (0.11, 0.138, 0.043), (0.336, 0.205, -0.005),
            (0.398, 0.038, 0.018), (0.475, 0.003, 0.082), (-0.014, -0.039))
        leg(mesh, s, False, (0.119, 0.143, -0.123), (0.325, 0.219, -0.298),
            (0.382, 0.037, -0.436), (0.356, 0.003, -0.547), (-0.003, 0.009))
    return mesh.vertices, mesh.indices

