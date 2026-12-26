"""Food trees for the three harvest approaches in ant-client, in body lengths."""

from math import cos, sin, tau

from terrain import UP, angle, color, mix, mul, normal, shift


# Reuse the foot of each stem for the soil, root flare and contact shading.
ROOTS = ((-5.7, 18.53), (2.8, 27.7), (19.1, 37.75))


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def stem(mesh, p, q, radius, tint, sides=5):
    """Tapered cane or petiole with a streaked surface."""
    along = normal(*(b - a for a, b in zip(p, q)))
    u = normal(*cross(along, (1, 0, 0) if abs(along[0]) < 0.8 else (0, 0, 1)))
    v = cross(along, u)
    rings = [(p, 1.08), (q, 0.88)]
    # Pin the entire foot of long trunks. With just the two end rings a
    # moving treetop would also drag the bark across the fixed root flare.
    if p[1] < 0 and q[1] > 0.8:
        t = (0.8 - p[1]) / (q[1] - p[1])
        rings.insert(1, (mix(p, q, t), 1.08 - 0.20 * t))
    for i, (base, k) in enumerate(rings):
        start = len(mesh.vertices)
        for j in range(sides):
            a = j * tau / sides
            outward = shift(mul(u, cos(a)), v, sin(a))
            mesh.vertex(
                shift(base, outward, k * radius), outward, mul(tint, 1.1 + 0.22 * cos(a * 3))
            )
        if i:
            for j in range(sides):
                x, y = start - sides + j, start - sides + (j + 1) % sides
                mesh.triangle(x, y, x + sides)
                mesh.triangle(y, y + sides, x + sides)


def crown_tint(c, rank, margin):
    """Keep whole blades and their veins together, even on shared petioles."""
    return (c[0] + 2 * rank, c[1], c[2] + 2 * margin)


def leaf(mesh, base, azimuth, length, width, rise, droop, tint, heart=False, cut=False, rank=0):
    """A folded lamina, blade tip, raised midrib and paired oblique veins."""
    first = len(mesh.vertices)
    r = mesh.rng
    along = angle(azimuth)
    across = (along[2], 0, -along[0])
    rib = mix(tint, color("ddf279"), 0.46)
    rows = []
    angle_noise = r.uniform(-0.16, 0.16)
    profile = (
        (0.08, 0.92, 1, 0.88, 0.74, 0.59, 0.4, 0.21, 0.014)
        if heart
        else (0.055, 0.53, 0.78, 0.93, 1, 0.99, 0.81, 0.53, 0.014)
    )
    for i, w in enumerate(profile):
        t = i / (len(profile) - 1)
        h = rise - 2 * droop * t
        direction = normal(-along[0] * h, length, -along[2] * h)
        center = shift(base, along, length * t, (rise - t * droop) * t)
        center = shift(center, across, width * angle_noise * t * t)
        row = len(mesh.vertices)
        for j in (-1, -0.038, 0, 0.038, 1):
            edge = abs(j) == 1
            eaten = cut and ((j == 1 and i == 5) or (j == -1 and i == 3))
            half = width * w * (0.52 if eaten else 1)
            p = shift(center, across, j * half)
            tilt = -0.14 + 0.12 * sin(azimuth + 5 * t + j)
            p = shift(p, UP, half * (tilt if edge else (0.035 if j == 0 else 0)))
            n = normal(*shift(direction, across, -j * tilt))
            c = mul(tint, 0.61 + 0.55 * t + 0.13 * j + r.uniform(-0.07, 0.07))
            if eaten:
                c = mix(c, color("c4ae50"), 0.43)
            mesh.vertex(p, n, rib if j == 0 else c)
        if i:
            mesh.surface(row - 5, 5)
        rows.append(row)

    # Narrow ribbons over the blade, from the midrib toward the drip tip.
    for i in range(1, 7):
        for side in (-1, 1):
            a = mesh.vertices[rows[i] + 2 + side]
            b = mesh.vertices[rows[i + 1] + 2 + side * 2]
            p = shift(a[:3], UP, 0.009 * length)
            q = shift(mix(a[:3], b[:3], 0.85), UP, 0.009 * length)
            n = a[3:6]
            vein = mesh.vertex(shift(p, along, -length * 0.004 * side), n, rib)
            mesh.vertex(shift(p, along, length * 0.004 * side), n, rib)
            mesh.vertex(q, n, mix(rib, tint, 0.75))
            mesh.triangle(vein, vein + 1, vein + 2)


    # A live crown blade and its veins grow from the same petiole.
    # Pack the attachment point into unused UV and material channels.
    if base[1] > 0.25:
        for i in range(first, len(mesh.vertices)):
            v = mesh.vertices[i]
            index = i - first
            margin = index < 45 and index % 5 in (0, 4)
            tint = crown_tint(v[6:9], rank, margin)
            mesh.vertices[i] = (*v[:6], *tint, base[0], base[2], -13 - base[1])


def guava(mesh):
    """Spreading twigs with opposite oval leaves and golden flower centers."""
    p = (-5.66, -0.46, 18.49)
    trunk = color("805632")
    q = (-5.98, 2.41, 18.8)
    stem(mesh, p, q, 0.143, trunk, 8)
    for j, a in enumerate((0.45, 4.85, 2.63, 5.77, 1.18)):
        origin = mix(p, q, 0.34 + 0.15 * j)
        tip = shift(origin, angle(a), 1.62, 0.76 if j == 3 else 0.42)
        stem(mesh, origin, tip, 0.065, trunk)
        for k in range(2):
            for side in (-1, 1):
                base = mix(origin, tip, 0.52 + 0.48 * k)
                d = a + side * (1.25 - k * 0.48)
                size = mesh.rng.uniform(1.06, 1.75)
                c = mix(color("28741e"), color("9ed631"), mesh.rng.random())
                rank = (4 * j + 2 * k + (side == 1)) * 13 % 20
                leaf(mesh, base, d, size, size * 0.30, 1.16, 1.4, c,
                     cut=(k == 1 and side < 0), rank=rank)
        if j in (1, 3):
            bloom = shift(tip, UP, 0.17)
            stem(mesh, tip, bloom, 0.04, color("698d31"))
            for k in range(7):
                d = angle(k * tau / 7)
                mesh.strap(bloom, d, 0.24, 0.23, 0.22, 0.092, color("fffbe2"))
                mesh.blade(bloom, shift(bloom, d, 0.085, 0.18), 0.029, color("ffc72c"))


def cecropia(mesh):
    """Pale ringed sapling with radiating, deeply lobed parasol leaves."""
    trunk = color("a8894f")
    p = (2.68, -0.4, 27.66)
    for i in range(5):
        q = shift(p, (-0.1, 1, 0.1), 0.8)
        stem(mesh, p, q, 0.138, trunk, 8)
        stem(mesh, mix(p, q, 0.9), q, 0.17, color("7b4922"), 8)
        d = angle(3.33 + i * 2.4)
        center = shift(q, d, 1.61, 0.46)
        stem(mesh, q, center, 0.055, color("98713e"))
        for j in range(7):
            a = 3.33 + i * 2.4 + (j - 3) * 0.78
            size = (1.86 - 0.21 * abs(j - 3)) * mesh.rng.uniform(0.9, 1.06)
            tint = mix(color("227849"), color("81c855"), mesh.rng.random() * 0.71)
            rank = (7 * i + j) * 13 % 35
            leaf(mesh, center, a, size, size * 0.23, size * 0.48, size * 0.73, tint,
                 cut=j == 4, rank=rank)
        p = q


def vine(mesh):
    """Climbing tendrils with asymmetric heart-shaped blades on a woody host."""
    post = (18.98, -0.28, 37.75)
    slope = (0.35, 1, 0.3)
    stem(mesh, post, shift(post, slope, 9), 0.43, color("5c3826"), 9)
    last = post
    for i in range(33):
        center = shift(post, slope, 0.17 * i)
        p = shift(center, angle(i * 0.6), 0.52)
        stem(mesh, last, p, 0.072, color("688324"))
        if i % 3 == 1:
            a = i * 0.6
            q = shift(p, angle(a), 0.54, 0.4)
            stem(mesh, p, q, 0.045, color("809429"))
            c = mix(color("06602f"), color("a2d02d"), mesh.rng.random() * 0.88)
            leaf(mesh, q, a, 1.42, 0.78, 0.66, 1.01, c, heart=True, cut=i % 2 == 0,
                 rank=i // 3 * 7 % 11)
        last = p


def planting(mesh):
    """Plant the three trail ends and screen the limits of the world."""
    for plant, (x, z) in zip((guava, cecropia, vine), ROOTS):
        first = len(mesh.vertices)
        plant(mesh)
        # Untextured bank vertices have spare UVs. A negative V marks a
        # flexible crown and shares its root position across stalks, petals,
        # blades and veins. Leave the soil, cuttings and root flare unmarked.
        for i in range(first, len(mesh.vertices)):
            v = mesh.vertices[i]
            if v[1] > 0.8 and v[11] == -2:
                mesh.vertices[i] = (*v[:9], x, -z, v[11])
    for x, z in (
        (-7.5, 19.5),
        (-4, 22),
        (4.1, 29),
        (3, 29),
        (17.8, 39),
        # These two outer straps stay beyond the alternate root,
        # including the shoulders used when carriers round the bend.
        (15.22, 40),
        (4.8, 42),
        (17.8, 42),
        (21, 42),
        (3, -18),
        (-3, -19),
    ):
        p = (x, -0.45, z)
        mesh.rosette(p, mesh.rng.uniform(2.1, 3.6))
    for x, z in ROOTS:
        soil(mesh, x, z)
    # Connect the three low cutting blades in ant-client/harvest.rs.
    bases = ((-3.32, 0.128, 18.45), (0.0, 0.128, 27.28), (16.65, 0.128, 38.04))
    for (x, z), base in zip(ROOTS, bases):
        elbow = shift(base, (0, 1, 1), 0.46)
        stem(mesh, (x, 0.61, z), elbow, 0.066, color("658232"))
        stem(mesh, elbow, base, 0.045, color("89aa33"))
    leaf_litter(mesh, (-5.9, 0.048, 17.1), 4.83)
    leaf_litter(mesh, (3.95, 0.048, 27.62), 3.33)
    leaf_litter(mesh, (19.84, 0.048, 37.67), 3.38)
    for x, z in ((12.18, 36.8), (19.8, 34.33), (7.07, 34.63)):
        mesh.fern((x, -0.018, z), 1.27)


def leaf_litter(mesh, p, phase):
    """A low, freshly notched blade and scatter of offcuts beside the turn."""
    r = mesh.rng
    leaf(mesh, p, phase, 1.46, 0.48, 0.59, 0.60, color("79ba26"), cut=True)
    for _ in range(15):
        seed = shift(p, angle(r.random() * tau), r.uniform(0.2, 0.74))
        base = shift(seed, UP, -seed[1] + r.uniform(0.005, 0.022))
        tip = shift(
            base, angle(r.random() * tau), r.uniform(0.09, 0.33), r.uniform(0.015, 0.10)
        )
        c = mix(color("428315"), color("c5d85e"), r.random())
        mesh.blade(base, tip, r.uniform(0.035, 0.1), c)


def soil(mesh, x, z):
    """A moist root flare, undergrowth and litter close to each food source."""
    r = mesh.rng
    p = (x, -0.02, z)
    for j in range(8):
        d = angle(j * tau / 8)
        origin = shift(p, UP, r.uniform(0.3, 0.72))
        elbow = shift(p, d, r.uniform(0.45, 0.82), 0.09)
        end = shift(elbow, d, r.uniform(0.38, 0.84), -0.18)
        tint = mix(color("51291b"), color("735333"), r.random())
        stem(mesh, origin, elbow, 0.12, tint)
        stem(mesh, elbow, end, 0.068, tint)
    for _ in range(20):
        d = angle(r.uniform(0, tau))
        base = shift(p, d, r.uniform(0.31, 1.1))
        s = r.uniform(0.09, 0.33)
        mesh.rock(base, s, 0.75 * s, color("563b26"), 5, r.uniform(0.13, 0.91))
        for j in range(3):
            tip = shift(
                base, angle(j * 2.39), s * r.uniform(0.6, 1.29), s * r.uniform(0.74, 1.95)
            )
            mesh.blade(base, tip, s * 0.18, mix(color("34802b"), color("97be23"), r.random()))
