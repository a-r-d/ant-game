"""The damp forest floor and receding stems behind the harvestable cacao."""

from math import cos, sin, tau

from banks import Banks
from harvest import stem
from terrain import UP, angle, color, mix, mul, normal, shift


def bole(mesh, base, size, lean, bark, close=False):
    """Continue a fluted trunk into spreading, irregular buttresses."""
    r = mesh.rng
    n = 40 if close else 16
    rays = []
    phase = r.random() * tau
    for i in range(n):
        a = tau * i / n
        ridge = (0.5 + 0.5 * cos(5 * a + phase + 1.42 * sin(2 * a))) ** 2
        ray = angle(a)
        # Turn the long roots away from the petiole and cutting margin.
        if close:
            ridge *= min(1, 1.16 - 0.54 * ray[0], 1.36 + 0.7 * ray[2])
        rays.append((ray, ridge, r.uniform(0.8, 1.18)))
    rings = [
        # height, core radius, buttress, slope, light
        (-0.12, 0.73, 0.99, 2.6, 0.35),
        (0.06, 0.63, 0.84, 2.4, 0.76),
        (0.17, 0.42, 0.63, 1.53, 1.25),
        (0.39, 0.31, 0.28, 0.74, 1.12),
        (0.73, 0.25, 0.09, 0.27, 0.88),
        (1.02, 0.22, 0.015, 0.1, 0.84),
    ]
    if not close:
        rings += [(2.9, 0.195, 0.06, 0, 1.2), (7.1, 0.18, 0, 0, 1.5)]
    for k, (h, radius, flare, slope, value) in enumerate(rings):
        row = len(mesh.vertices)
        center = shift(base, lean, size * h, h * size)
        for i, (ray, rib, streak) in enumerate(rays):
            breadth = radius + flare * rib
            p = shift(center, ray, breadth * size * (0.7 + 0.3 * streak))
            tint = mix(bark, color("576320"), 0.49 * rib * min(1, slope))
            c = mul(tint, value * streak * (0.65 + 0.73 * rib) * r.uniform(0.78, 1.18))
            twist = rays[i - 1][1] - rays[(i + 1) % n][1]
            side = (-ray[2], 0, ray[0])
            face = normal(*shift(ray, side, twist * 0.87, slope))
            mesh.vertex(p, face, c)
        if k:
            for i in range(n):
                a, b = row + i, row + (i + 1) % n
                mesh.triangle(a - n, a, b - n)
                mesh.triangle(a, b, b - n)


def root_garden(mesh):
    """A little bank of moss, paired shoots and windfallen cacao flowers."""
    r = mesh.rng
    bole(mesh, (-2.24, 0, 0.16), 1, (0.175, 0, 0.07), color("70412b"), True)
    for i in range(23):
        a = 0.73 + i * 0.198
        p = shift((-2.24, -0.06, 0.16), angle(a), r.uniform(0.63, 1.16))
        size = r.uniform(0.11, 0.27)
        mesh.rock(p, size, size * 0.91, color("4e361a"), 5, r.uniform(0.36, 0.96))
        tip = shift(p, UP, size * 0.77)
        for k in range(5):
            end = shift(tip, angle(k * 2.4 + a), size * r.uniform(0.3, 0.9), size * r.uniform(0.1, 0.61))
            mesh.blade(tip, end, size * 0.18, color(r.choice(("6f8c24", "a3b23d", "3e622b"))))
        if i % 4 == 2:
            center = shift(tip, UP, size * 0.23)
            for k in range(5):
                mesh.blade(center, shift(center, angle(k * tau / 5 + a), 0.083, r.uniform(-0.02, 0.04)),
                           0.023, color("edca8e"))


def vine(mesh, base, top, radius, phase):
    """A loose climbing stem with alternating little heart leaves."""
    r = mesh.rng
    last = base
    for j in range(13):
        a = phase + j * 0.48
        point = top if j == 12 else shift(mix(base, top, j / 12), angle(a),
                                          radius * (0.9 + 0.56 * sin(j * 1.2)))
        stem(mesh, last, point, 0.046, color("526123"), 3)
        last = point
        if j % 3:
            b = a + (-1 if j % 2 else 1)
            tip = shift(point, angle(b), r.uniform(0.45, 0.92), r.uniform(-0.36, 0.31))
            mesh.blade(point, tip, 0.21, color("7e9b40"))


def grove(mesh):
    r = mesh.rng
    # A scalloped slope climbs into cooler shadow behind the root fans.
    cols = 37
    for j, (z, h, tint) in enumerate(((4.6, -0.29, "271d15"), (6.9, 0.45, "483f1d"),
                                       (10, 1.3, "183e30"), (15, 3.7, "2a5949"),
                                       (20, 8, "386068"))):
        row = len(mesh.vertices)
        for i in range(cols):
            wave = 0.63 * cos(0.74 * i + j) + 0.48 * sin(i * 1.86)
            p = (1.16 * i - 25, h + wave * min(1, j * 0.53), z + 0.53 * wave)
            mesh.vertex(p, normal(0.16 * wave, 1, -0.4), mul(color(tint), r.uniform(0.5, 1.41)))
        if j:
            mesh.surface(row - cols, cols)

    for i in range(16):
        x = -23 + i * 2.34 + r.random()
        base = (x, 0.46, r.uniform(10.3, 14.9))
        top = shift(base, angle(3.9 * i), 2, 12)
        stem(mesh, base, top, r.uniform(0.35, 1.48), color(r.choice(("17352e", "244137", "2f4939"))), 7)
        for j in range(11):
            p = mix(base, top, r.uniform(1.3, 5.9) / 12)
            d = angle(j * 2.4)
            tip = shift(p, d, r.uniform(1.9, 4.3), r.uniform(-0.64, 1.93))
            tint = color(r.choice(("1c5140", "264f31", "3d6037", "547f32", "8b9d43")))
            mesh.blade(p, tip, r.uniform(0.49, 0.92), tint)

    # Gaps between these nearer trees frame the copper crown and pods.
    trunks = []
    for i, (x, z, size) in enumerate(((-17, 8, 2.3), (-12.1, 8.5, 2.9), (-8.8, 7.7, 1.6),
                                     (-3.1, 8.5, 1.74), (0.7, 8.4, 2.4), (5.7, 7.8, 2),
                                     (10.6, 8.9, 2.65))):
        base = (x, 0, z + 0.76)
        lean = (0.22 * cos(i * 2.1), 0, 0.078)
        bole(mesh, base, size, lean, color("493a29" if i % 2 else "394334"))
        trunk = shift(base, lean, 6.5, 6.5)
        trunks.append(trunk)
        vine(mesh, base, trunk, size * 0.33, i * 2.7)
        for k in range(2):
            tip = shift(mix(base, trunk, 0.26 + 0.41 * k + 0.16 * r.random()),
                        angle(-0.7 - 1.56 * k), size * 0.18)
            mesh.rosette(tip, r.uniform(0.85, 1.61))

    # A few arched fans grow against low banks of moss. Stagger them in
    # depth as well as height so the dark gaps read from both approaches.
    for x, z, size in ((-15.1, 7.2, 1.7), (-12.6, 6.9, 2.5), (-11.4, 5.5, 1.13),
                       (-7.8, 7.9, 2.4), (-6.5, 5.7, 1.2), (-3.2, 6.2, 1.7),
                       (0.3, 7.1, 2.55), (2.6, 6.25, 1.6), (6.2, 7.7, 2.32)):
        p = (x, -0.09, z)
        mesh.rock(p, size * 0.69, size * 0.33, color("493827"), 5, 0.71)
        for k in range(7):
            ray = angle(k * 2.4 + x)
            tint = mix(color("12433a"), color("93b434"), r.random() ** 2)
            s = size * r.uniform(0.79, 1.17)
            start = shift(p, ray, 0.16 * s, 0.26 * size)
            mesh.strap(start, ray, s * (0.88 - 0.06 * k), 1.78 * s, (1.58 - 0.14 * k) * s,
                       r.uniform(0.135, 0.22) * size, tint)
    for x, z, size in ((-10, 5.78, 1.48), (-6.3, 6.18, 1.6), (-0.7, 5.69, 1.34), (3.4, 6.31, 1.71)):
        mesh.fern((x, 0.04, z), size)
    vine(mesh, (-11.6, 0, 6.2), trunks[2], 0.68, 1.5)
    vine(mesh, (3.17, 0, 5.71), trunks[5], 0.64, 3.1)


def understory():
    mesh = Banks()
    grove(mesh)
    return mesh.vertices, mesh.indices
