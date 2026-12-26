"""The ravine beyond Cacao. All geometry uses the cutting site as its origin."""

from math import cos, sin, tau

from banks import Banks
from harvest import cross, stem
from terrain import UP, angle, clamp, color, mix, mul, normal, shift


def flutes(mesh):
    """One continuous sweep from the five splayed roots up into the canopy."""
    r = mesh.rng
    count = 88
    ribs = [(-2.01, 4.45), (-0.96, 3.97), (-0.1, 3.14), (1.48, 3.24), (2.83, 4.13)]
    rings = []
    for h, radius, flare in (
        (-0.52, 2.91, 1.0), (0.28, 2.47, 0.98), (0.63, 2.24, 0.89),
        (1.12, 2.07, 0.69), (1.62, 1.97, 0.53), (2.18, 1.92, 0.39),
        (2.73, 1.85, 0.29), (3.31, 1.8, 0.21), (4, 1.72, 0.14),
        (4.75, 1.68, 0.08), (6.1, 1.66, 0.04), (9, 1.58, 0.02),
        (14, 1.44, 0.01), (22, 1.37, 0), (31, 1.13, 0),
    ):
        row = []
        for i in range(count):
            a = tau * i / count
            fold = sum(size * (.5 + .5 * cos(a - b))**50 for b, size in ribs)
            d = angle(a + .044 * sin(h * 1.25 + 2 * a) + .022 * h)
            grain = sin(11 * a + .22 * h) + .65 * sin(24 * a - .31 * h)
            base = (-9 - .09 * h, h, 11 + .12 * h)
            row.append(shift(base, d, radius + flare * fold + .053 * grain))
        rings.append(row)
    # Shared seams in position, separate vertices where the bark UV wraps.
    for j, row in enumerate(rings):
        first = len(mesh.vertices)
        for k, p in enumerate(row):
            tangent = shift(row[(k + 1) % count], row[k - 1], -1)
            rise = shift(rings[min(len(rings) - 1, j + 1)][k], rings[max(0, j - 1)][k], -1)
            n = normal(*cross(rise, tangent))
            patch = clamp(0.4 + 0.37 * sin(k * .94 + p[1]) + .22 * cos(k * 2.4))
            ink = mix(color("48312a"), color("a48355"), patch)
            green = clamp(.84 * n[1] + .46 - .24 * p[1] + .54 * sin(k * 1.21 + p[1]))
            shade = (1 - .66 * clamp(1 - p[1] * .68)) * r.uniform(.68, 1.06)
            mesh.vertex(p, n, mul(mix(ink, color("616e1d"), green), shade), uv=(11 * k / count, 13))
        seam = mesh.vertices[first]
        mesh.vertex(seam[:3], seam[3:6], seam[6:9], uv=(11, 13))
        if j:
            mesh.surface(first - count - 1, count + 1)
    return rings


def shelf(mesh, root, radius, a):
    """An ochre bracket with several growth bands curling under a cream lip."""
    length = 14
    for j, (w, lift, slope, shade) in enumerate((
        (.025, -.45, -1, "4c2718"), (.36, -.27, -.72, "aa5832"),
        (.78, -.14, -.67, "f7d8a0"),
        (.996, -.05, -.16, "ffe2a6"), (1, .024, .5, "ffe885"),
        (.89, .037, 1, "d66b15"), (.75, .07, 1, "fca840"),
        (.62, .078, 1, "aa3510"), (.45, .113, 1, "eb6f14"),
        (.022, .14, 1, "773012"),
    )):
        start = len(mesh.vertices)
        for i in range(length + 1):
            spread = (i / length - .5) * 3.34
            d = angle(a + spread)
            brim = .94 + .044 * sin(6 * spread + a) + .09 * cos(2 * spread + root[0])
            ripple = w * (.029 * sin(7 * spread + root[0]) + .045 * cos(spread)
                          - .17 * cos(spread + 3 * a + root[1]))
            p = shift(root, d, radius * w * brim, radius * (lift + ripple))
            mesh.vertex(p, normal(*shift(mul(d, .28), UP, slope)), mul(color(shade), brim * (.36 + 1.35 * w)))
        if j:
            mesh.surface(start - length - 1, length + 1)


def buttress():
    mesh = Banks()
    r = mesh.rng
    rings = flutes(mesh)
    for j, i, size in (
        (3, 69, .48), (4, 70, .7), (4, 65, .86), (5, 67, 1.14),
        (6, 65, .77), (6, 70, .42), (7, 63, .42), (8, 64, .26),
    ):
        d = tau * i / len(rings[j]) + (.2 if i < 67 else -.21)
        base = shift(rings[j][i], angle(d), -.14 * size)
        # Dark wood under the fruiting lip anchors each fan to its crease.
        for row in (j - 1, j):
            for k in range(i - 1, i + 2):
                v = row * (len(rings[j]) + 1) + k
                point = mesh.vertices[v]
                mesh.vertices[v] = (*point[:6], *mul(point[6:9], .48 if k == i else .74), *point[9:])
        shelf(mesh, base, size, d)
    for col in (60, 72, 75):
        prev = rings[1][col]
        for row in rings[2:12]:
            p = row[col]
            stem(mesh, prev, p, .05, color("5c6122"), 4)
            prev = p
            for sign in (-1, 1):
                tip = shift(p, angle(-1.45 + sign * r.uniform(.55, 1.43)), r.uniform(.38, .8),
                            r.uniform(-.26, .41))
                mesh.blade(p, tip, .19, color(r.choice(("39662c", "71982b", "9bba52"))))
    for j, i, size in [(5, 58, .86), (8, 60, 1.26), (7, 72, 1.1), (10, 74, 1.56)]:
        mesh.rosette(rings[j][i], size, j == 8)

    # Cushion moss and tiny seedlings cling to the light-facing ridges.
    for k in range(32):
        j = 1 + k % 5
        i = r.choice((61, 62, 64, 67, 69, 71, 73, 74))
        if j > 2 and 64 <= i <= 70:
            continue
        p = mix(rings[j][i], rings[j + 1][i], r.random())
        size = r.uniform(.084, .23)
        # Keep the entire tuft on the near-facing skin of the trunk.
        # A detached lump here reads like a floating stone against the bark.
        for b in range(8):
            d = angle(-2.91 + b * .35)
            tip = shift(p, d, size * r.uniform(.46, 1.06), size * r.uniform(.54, 1.84))
            mesh.blade(shift(p, UP, -.025), tip, size * .14,
                       color(r.choice(("b4c353", "668327", "37522d"))))
    for i, (x, z, size) in enumerate(((-9.73, 6.54, .61), (-8.94, 7.4, .77),
                                      (-8.37, 6.7, .57), (-8.72, 6.19, .43))):
        p = (x, -.07, z)
        mesh.rock(p, size * 1.25, size * .91, color("413324"), 8, .64)
        if i == 1:
            for k in range(4):
                mesh.mushroom(shift(p, angle(2 * k), .4, .52), .31 + .12 * k, angle(k * 1.92))
        else:
            mesh.fern(shift(p, UP, .74 * size), size * 1.7)
    for i in (60, 73):
        for j in (5, 7):
            palm(mesh, rings[j][i], -1.95 if i == 60 else -.91, .94 + .14 * j)
    # Keep the aerial links to the nearer tree in these local meshes.
    # The hills and tall trees behind them can vary with the site seed.
    high_limb(mesh, (-10.21, 13, 12.56), (-2.45, 16, 10.8))
    return mesh.vertices, mesh.indices


def ravine(mesh):
    """A low saddle between two rockier shoulders recedes into cool shadow."""
    r = mesh.rng
    cols = 39
    for j, z in enumerate((6, 9, 11, 14, 19, 25, 33, 42, 54, 61, 67, 70)):
        row = len(mesh.vertices)
        for i in range(cols):
            u = (i - cols // 2) / (cols // 2)
            x = 74 * u * (.34 + .66 * abs(u))
            h = -.54 + j**2 * .135 + min(4, abs(x + 4) * .13) * sin(j * .38)
            if j < 3:
                h -= .53 * (3 - j) * clamp(1 - abs(x + 9) / 6)
            h += min(1, j / 3) * (sin(x * .29) + .7 * cos(.7 * i + j))
            ink = mix(color("744227"), color("29604c"), clamp(j * .3))
            # Lift the opposite ridge behind the crowns. Let the lightest
            # part of the forest show through the gap at the valley head.
            if j >= 9:
                h += (j - 8) ** 2 * 4.6
                ink = mix(color("568477"), color("edef9e"), clamp(1 - abs(x + 9) / 43))
            mesh.vertex((x, h, z), normal(.14 * sin(i), 1, -.22), mul(ink, r.uniform(.45, 1.28)))
        if j:
            mesh.surface(row - cols, cols)


def umbrella(mesh, p, size):
    """A scalloped canopy tier instead of individual leaves at distance."""
    r = mesh.rng
    ink = color(r.choice(("2f6747", "466f36", "688740", "446829", "234937")))
    center = mesh.vertex(shift(p, UP, size * .37), UP, mul(ink, 1.68))
    start = len(mesh.vertices)
    count = 10
    offset = r.random() * tau
    for i in range(count):
        ray = angle(offset + tau * i / count)
        q = shift(p, ray, size * r.uniform(.53, 1.16), size * r.uniform(-.31, .14))
        mesh.vertex(q, normal(*shift(UP, ray, .65)), mul(ink, r.uniform(.42, 1.13)))
    for i in range(count):
        mesh.triangle(center, start + (i + 1) % count, start + i)


def palm(mesh, p, a, length):
    """A feathered spray with paired pinnae shading a thin arched rachis."""
    ray = angle(a)

    def node(t):
        return shift(p, ray, length * t, length * t * (1.53 - 1.69 * t))

    tint = color(mesh.rng.choice(("488922", "97c52e", "5f9a1e", "91ab29")))
    for i in range(4):
        mesh.blade(node(i * .25), node((i + 1) * .25), .013 * length, tint)
    for i in range(9):
        t = .12 + .096 * i
        for side in (-1, 1):
            offset = angle(a + side * (1.36 - .68 * t))
            width = length * (.26 - .11 * t) * (1 - .42 * t**4)
            tip = shift(node(t), offset, width, -width * (.17 + .68 * t))
            mesh.blade(node(t), tip, width * .156, mul(tint, .53 + .67 * t))


def liana(mesh, left, right, drop, width):
    """Sag between two limbs, carrying small paired leaves along the way."""
    last = left
    r = mesh.rng
    for i in range(1, 19):
        a = tau * i / 36
        t = .5 - .5 * cos(a)
        p = shift(mix(left, right, t), angle(1.63 + .24 * sin(7 * a)),
                  .77 * sin(a) * cos(3 * a), -drop * sin(a) * (1 + .11 * sin(2 * a)))
        stem(mesh, last, p, width, color("4a4d19"), 3)
        last = p
        if i % 3:
            for _ in range(2):
                ray = angle(r.uniform(-2.95, -.2))
                tip = shift(p, ray, r.uniform(.26, .84), r.uniform(-.71, .21))
                mesh.blade(p, tip, .19, color(r.choice(("427121", "88ad3f", "677341"))))


def rainforest():
    mesh = Banks()
    r = mesh.rng
    ravine(mesh)
    # Fine branches and individual leaf tips at the front, broad silhouettes
    # in the distance. Leave a light well between the two near groups.
    for j, (n, span, z) in enumerate(((11, 33, 14), (17, 48, 22), (22, 60, 31), (26, 69, 48))):
        for i in range(n):
            x = span * (2 * (i + .55 * r.random()) / n - 1)
            if (j < 2 and -12 < x < 6) or (j == 2 and -14 < x < -5):
                continue
            h = r.uniform(19, 36) + j * 5
            size = r.uniform(.5, 1.56)
            p = (x, -.41, z + r.uniform(-2, 4))
            q = shift(p, angle(2.37 * i), r.uniform(1, 5), h)
            tone = color(r.choice(("2f4239", "4b5742", "66573b", "304337")))
            stem(mesh, p, q, size, tone, 6 if j < 2 else 4)
            umbrella(mesh, q, r.uniform(4, 8))
            for k in range(3):
                d = angle(2.4 * k + x)
                origin = mix(p, q, .22 + .24 * k)
                end = shift(origin, d, r.uniform(3, 9), r.uniform(1, 5))
                # Keep the closest crowns behind the living fronds and
                # away from the edges of the pan range, including on a bend.
                if j < 2:
                    end = (end[0], end[1], max(end[2], 20))
                stem(mesh, origin, end, size * .26, tone, 3)
                umbrella(mesh, end, r.uniform(2.6, 6.3))
                if j >= 2:
                    continue
                for b in range(4):
                    shade = color(r.choice(("33683d", "255939", "527c3d", "91b441", "174133")))
                    tip = shift(end, angle(2.38 * b + x), r.uniform(2.6, 6.4), r.uniform(-1, 2.2))
                    mesh.blade(end, tip, r.uniform(.6, 1.7), shade)
    return mesh.vertices, mesh.indices


def high_limb(mesh, p, q):
    """Arch from a real trunk at p so the liana endpoints stay attached."""
    r = mesh.rng
    last = p
    for j in range(1, 9):
        t = j / 8
        tip = shift(mix(p, q, t), angle(1.62), .51 * sin(tau * t),
                    .63 * sin(.5 * tau * t) + .33 * sin(tau * t))
        stem(mesh, last, tip, .51 - .39 * t, color("433926"), 6)
        if j in (3, 8):
            mesh.rosette(tip, r.uniform(1.6, 2.32))
        if j in (2, 5, 7):
            palm(mesh, tip, -2.2 + t * 2.55, r.uniform(2.6, 3.43))
        last = tip
    liana(mesh, p, last, 5.6, .077)
    return last
