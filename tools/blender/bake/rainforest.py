"""The ravine beyond Cacao. All geometry uses the cutting site as its origin."""

from math import cos, sin, tau

from banks import Banks
from harvest import cross, stem
from terrain import UP, angle, clamp, color, mix, mul, normal, shift


def lamina(mesh, base, azimuth, length, width, rise, drop, tint, *, close=False):
    """A rolling shade leaf. U follows the vein, V crosses the blade."""
    d = angle(azimuth)
    across = (d[2], 0, -d[0])
    roll = .46 * sin(azimuth + base[0] * 3)

    def face(t):
        slope = 2 * drop * t - rise
        return normal(d[0] * slope, length, d[2] * slope)

    root = mesh.vertex(base, face(0), mul(tint, .34), uv=(0, 14.5))
    # Broad vine leaves flare quickly at the petiole, then narrow to a
    # fine drip tip. A small fraction have a damaged outer margin.
    profile = ((.115, .72), (.32, 1), (.6, .81), (.84, .29))
    if close:
        profile = ((.054, .49), (.13, .79), (.29, 1), (.49, .95), (.7, .59), (.89, .17))
    elif length > 1.06:
        profile = ((.085, .61), (.24, .96), (.45, 1), (.7, .61), (.9, .15))
    weather = sin(azimuth * 7 + base[2] * 4 - base[1])
    for j, (t, w) in enumerate(profile):
        row = len(mesh.vertices)
        n = face(t)
        p = shift(base, d, length * t, t * (rise - drop * t))
        p = shift(p, across, roll * width * t * t)
        for side in (-1, 0, 1):
            tilt = roll * (1.4 * t - .32) - side * (.28 + .16 * sin(14 * t + azimuth))
            bitten = j == len(profile) // 2 and side * weather > .91
            fraction = .69 if bitten else 1
            span = side * w * width * fraction * (1 + .12 * sin(t * 7 + azimuth * side))
            edge = shift(shift(p, across, span), n, span * tilt)
            if close:
                # Offset the two shoulders so their lobes cup the petiole.
                offset = width * abs(side) * (.11 * sin(azimuth + t * 6) - .23 * (1 - t)**5)
                edge = shift(edge, d, offset)
            shade = (.54 + .65 * t) * (1.16 if not side else .87 + .1 * side)
            c = mix(tint, color("b48332"), .38) if bitten else tint
            mesh.vertex(edge, normal(*shift(n, across, -tilt)), mul(c, shade),
                        uv=(t, 14.5 + .5 * side * fraction))
        if j:
            mesh.surface(row - 3, 3)
        else:
            mesh.triangle(root, row, row + 1)
            mesh.triangle(root, row + 1, row + 2)
    end = shift(shift(base, d, length, rise - drop), across, roll * width)
    tip = mesh.vertex(end, face(1), mul(tint, 1.22), uv=(1, 14.5))
    mesh.triangle(row, tip, row + 1)
    mesh.triangle(row + 1, tip, row + 2)


def flutes(mesh):
    """One continuous sweep from the five splayed roots up into the canopy."""
    r = mesh.rng
    count = 88
    ribs = [(-2.01, 4.45), (-0.96, 3.97), (-0.1, 3.14), (1.48, 3.24), (2.83, 4.13)]

    # A healed split snakes between the roots. The brackets fan out
    # from this raised seam, young ochre wood showing at its edges.
    def scar(k, h):
        ridge = 69.5 - h * 1.32 + .76 * sin(3 * h)
        return clamp(1 - ((k - ridge) / 3.48) ** 2) * clamp(h) * clamp(5.1 - h)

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
            row.append(shift(base, d, radius + flare * fold + .053 * grain + .4 * scar(i, h)))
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
            ink = mix(ink, color("ba6830"), scar(k, p[1]) * .84)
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
    length = 14 if radius > .55 else 10
    for j, (w, lift, slope, shade) in enumerate((
        (.025, -.46, -1, "76351a"), (.49, -.29, -.78, "cd6f32"),
        (.78, -.14, -.67, "f9bc6c"),
        (.996, -.05, -.16, "ffe2a6"), (1, .03, .5, "fff0bb"),
        (.89, .056, 1, "d86111"), (.75, .082, 1, "ffa63b"),
        (.62, .12, 1, "aa3611"), (.45, .15, 1, "fa7010"),
        (.022, .25, 1, "713017"),
    )):
        start = len(mesh.vertices)
        for i in range(length + 1):
            spread = (i / length - .5) * 3.98
            d = angle(a + spread)
            brim = .94 + .044 * sin(6 * spread + a) + .09 * cos(2 * spread + root[0])
            ripple = w * (.036 * sin(7 * spread + root[0]) + .045 * cos(spread)
                          - .15 * cos(spread + 3 * a + root[1]))
            p = shift(root, d, radius * w * brim, radius * (lift + ripple))
            mesh.vertex(p, normal(*shift(mul(d, .28), UP, slope)), mul(color(shade), brim * (.36 + 1.35 * w)))
        if j:
            mesh.surface(start - length - 1, length + 1)


def buttress():
    mesh = Banks()
    r = mesh.rng
    rings = flutes(mesh)
    for j, i, size, offset in (
        (3, 69, .48, .19), (4, 70, .67, 0), (4, 65, .89, .21), (5, 67, 1.25, .04),
        (6, 65, .76, 0), (6, 71, .46, .13), (7, 63, .53, .09),
        (7, 66, .35, .21), (7, 65, .27, .79),
    ):
        d = tau * i / len(rings[j]) + (.2 if i < 67 else -.21)
        point = mix(rings[j][i], rings[j + 1][i], offset)
        base = shift(point, angle(d), -.18 * size)
        # Dark wood under the fruiting lip anchors each fan to its crease.
        for k in range(i - 1, i + 2):
            v = j * (len(rings[j]) + 1) + k
            skin = mesh.vertices[v]
            mesh.vertices[v] = (*skin[:6], *mul(skin[6:9], .54 if k == i else .84), *skin[9:])
        shelf(mesh, base, size, d)
    for col in (60, 72, 75):
        prev = rings[1][col]
        for j, row in enumerate(rings[2:12]):
            p = shift(row[col], angle(4.68), .062)
            stem(mesh, prev, p, .044, color("b0aa49"), 4)
            prev = p
            # Alternate broad leaves, turning the drip tips down around
            # the trunk. The occasional young pair is still unrolling.
            for sign in ((1, -1) if j in (0, 2, 5) else ((-1) ** j,)):
                a = -1.45 + sign * r.uniform(.29, 1.32)
                size = r.uniform(.41, .91)
                lamina(mesh, p, a, size, size * .38, .53 * size, r.uniform(.41, 1.38) * size,
                       color(r.choice(("2a7438", "6ca22b", "a7c958", "388456"))), close=True)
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
                       color(r.choice(("b4c353", "668327", "37522d"))), folded=False)
    for i, (x, z, size) in enumerate(((-9.73, 6.54, .61), (-8.94, 7.4, .77),
                                      (-8.37, 6.7, .57), (-8.72, 6.19, .43))):
        p = (x, -.07, z)
        mesh.rock(p, size * 1.25, size * .91, color("413324"), 8, .64)
        if i == 1:
            for k in range(4):
                mesh.mushroom(shift(p, angle(2 * k), .4, .52), .31 + .12 * k, angle(k * 1.92))
        else:
            for j in range(3):
                palm(mesh, shift(p, UP, .74 * size), j * 2.39 + x, size * (2.23 - .25 * j), .29)
    for i in (60, 73):
        for j in (5, 7):
            palm(mesh, rings[j][i], -2.32 if i == 60 else -.66, 1.42 + .14 * j, -.51)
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


def crown(mesh, p, size, lobes):
    """Clustered shoots cast a broken silhouette against the sky."""
    r = mesh.rng
    ink = color(r.choice(("2f6747", "466f36", "688740", "446829", "234937")))
    center = mesh.vertex(p, UP, mul(ink, 1.23))
    count = 2 * lobes
    offset = r.random() * tau
    for i in range(count):
        # Keep neighbouring sprays at similar heights. Alternating a deep
        # notch and a spike here turns distant crowns into regular stars.
        a = tau * i / count
        ray = angle(offset + a + .11 * sin(i * 2.4 + offset))
        cluster = sin(3 * a + offset)
        spread = r.uniform(.69, .99) + .11 * cluster + .08 * cos(2 * a)
        rise = r.uniform(-.26, -.07) + .13 * cos(a) - .07 * cluster
        q = shift(p, ray, size * spread, size * rise)
        shade = r.uniform(.55, 1.04) + .23 * cos(a) - .13 * cluster
        mesh.vertex(q, normal(*shift(UP, ray, .51)), mul(ink, shade))
    for i in range(count):
        mesh.triangle(center, center + 1 + (i + 1) % count, center + 1 + i)


def fork(mesh, origin, end, size, tone, azimuth):
    """One bough forks into overlapping, unevenly lit leaf masses."""
    r = mesh.rng
    elbow = shift(mix(origin, end, .58), angle(azimuth + 1.67), r.uniform(-.4, .6), -.48)
    stem(mesh, origin, elbow, size * .35, tone, 3)
    for side in (-1, 1):
        d = angle(azimuth + side * r.uniform(1.27, 1.86))
        tip = shift(end, d, r.uniform(1.35, 2.31), r.uniform(-.82, 1.2))
        stem(mesh, elbow, tip, size * .19, tone, 3)
        crown(mesh, tip, r.uniform(2.27, 4.72), 6)


def palm(mesh, p, a, length, lift=-.16):
    """Taper the rachis through the junctions of eight paired leaflets."""
    ray = angle(a)
    across = (ray[2], 0, -ray[0])
    bend = .12 * sin(5 * a)
    tint = color(mesh.rng.choice(("47992e", "a2c831", "5aaa44", "97bf34")))
    # Each pinna starts on its own rib edge. The outer pairs diminish
    # sharply and turn forward over the end of the arch.
    first = len(mesh.vertices)
    for i in range(10):
        t = i / 9
        height = t * (1.86 * (1 - t) + lift)
        node = shift(shift(p, ray, length * t, length * height), across, length * bend * t**2)
        row = len(mesh.vertices)
        slope = 1.86 * (2 * t - 1) - lift
        n = normal(ray[0] * slope, 1, ray[2] * slope)
        for side in (-1, 1):
            base = shift(node, across, side * length * (.013 - .01 * t))
            mesh.vertex(base, n, mul(tint, .66 + .47 * t))
        if i:
            mesh.surface(row - 2, 2)
    for i in range(1, 9):
        row = first + 2 * i
        t = i / 9
        for k, side in enumerate((-1, 1)):
            d = angle(a - side * (1.58 - .89 * t))
            span = length * (.27 + .05 * sin(6 * t) + .026 * sin(i + a * side)) * (1 - .65 * t**4)
            root = mesh.vertices[row + k]
            start = root[:3]
            along = (d[2], 0, -d[0])
            leaf = len(mesh.vertices)
            shade = mul(tint, .59 + .62 * t + .14 * sin(2 * i + side))
            curl = sin(a + i * 2.71 + side)
            fall = .63 + .65 * t + .14 * curl
            mesh.vertex(start, root[3:6], mul(shade, .61), uv=(0, 46.5))
            for u, width in ((.28, .16), (.7, .095)):
                mid = shift(start, d, span * u, span * u * (.37 - fall * u))
                mid = shift(mid, along, .16 * span * curl * u**2)
                tilt = 2 * fall * u - .37
                twist = .68 * curl * (u - .23)
                for sign in (-1, 1):
                    edge = width * span * sign
                    q = shift(mid, along, edge, twist * edge)
                    face = normal(*shift((d[0] * tilt, 1, d[2] * tilt), along, .18 * sign - twist))
                    mesh.vertex(q, face, mul(shade, 1 + .11 * sign), uv=(u, 46.5 + .5 * sign))
            tip = shift(start, d, span, span * (.37 - fall))
            tip = shift(tip, along, .16 * span * curl)
            face = normal(d[0] * fall, .5, d[2] * fall)
            dry = mix(shade, color("c69a37"), .52) if curl > .88 else shade
            mesh.vertex(tip, face, mul(dry, 1.19), uv=(1, 46.5))
            mesh.triangle(leaf, leaf + 1, leaf + 2)
            mesh.surface(leaf + 1, 2)
            mesh.triangle(leaf + 3, leaf + 5, leaf + 4)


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
        if i % 2 == 1:
            a = r.uniform(-1.97, -.59) + (-1) ** (i // 2) * .86
            size = r.uniform(.48, 1.04)
            lamina(mesh, p, a, size, .38 * size, .17 * size, size * r.uniform(.38, 1.15),
                   color(r.choice(("427121", "88ad3f", "678741"))))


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
            stem(mesh, p, q, size, tone, 5 if j < 2 else 4)
            # The closest crown tips must also stay beyond the culling plane.
            crown(mesh, q, min(r.uniform(4, 8), (q[2] - 6) / 1.19), 6 if j < 2 else 5)
            for k in range(3):
                a = 2.4 * k + x
                origin = mix(p, q, .22 + .24 * k)
                end = shift(origin, angle(a), r.uniform(3, 9), r.uniform(1, 5))
                # Keep the closest crowns behind the living fronds and
                # away from the edges of the pan range, including on a bend.
                if j < 2:
                    end = (end[0], end[1], max(end[2], 20))
                    fork(mesh, origin, end, size, tone, a)
                else:
                    stem(mesh, origin, end, size * .26, tone, 3)
                    crown(mesh, end, r.uniform(2.6, 6.3), 5)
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
