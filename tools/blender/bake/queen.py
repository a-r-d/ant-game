"""Dealate Atta queen. Rest pose in worker lengths, with +Z at the mandibles."""

from math import cos, hypot, pi, sin, tau

from banks import Banks
from harvest import cross
from terrain import UP, color, mix, mul, normal, shift

# Joint markers are consumed before worker cuticle shading.
BODY, GASTER, HEAD, LEFT, RIGHT = range(-120, -125, -1)
PITCH, SEAM, WINE, SHELL, RUST, LIP, HAIR = map(
    color, ("180d0d", "2d1310", "491c10", "662b14", "933e18", "b2602a", "deb87a")
)


def delta(a, b):
    return tuple(x - y for x, y in zip(a, b))


# Inscribed occluders at the gaster, waist, pronotum, cheek and eye. The
# mirrored sockets only shade the nearer flank. All distances are in rest pose.
MASSES = (
    (0, 0.56, -0.84, 0.443),
    (0, 0.544, -0.26, 0.127),
    (0, 0.585, -0.085, 0.092),
    (0, 0.52, 0.095, 0.18),
    (0, 0.551, 0.38, 0.246),
    (0, 0.489, 0.824, 0.236),
    (0.269, 0.542, 0.93, 0.053),
    (0.112, 0.552, 1.024, 0.047),
    (0.241, 0.633, 0.35, 0.056),
)


def cuticle(p, axis, tint):
    """Warm bounce in the crevices. Only nearby surfaces block the hemisphere."""
    x, y, z = p
    nx, ny, nz = axis
    if x < 0:
        x, nx = -x, -nx
    shade = 0
    for a, b, c, r in MASSES:
        u, v, w = a - x, b - y, c - z
        d = hypot(u, v, w)
        if d < r * 3:
            facing = max(0, u * nx + v * ny + w * nz + 0.25 * r)
            shade += facing / max(r, d) * (1 if d < r else (1.5 * r / d - 0.5) ** 2)
    shade = min(shade, 0.89)
    return tuple(v * (1 - shade * darken) for v, darken in zip(tint, (0.78, 0.9, 0.93)))


def loft(mesh, rows, tag, grain, material=0):
    """Join closed rings, using one vertex at each pole and smooth shared normals."""
    n = len(rows[1][0])
    start = len(mesh.vertices)
    for j, (ring, tint) in enumerate(rows):
        before = rows[max(j - 1, 0)][0]
        after = rows[min(j + 1, len(rows) - 1)][0]
        base = len(mesh.vertices)
        for i, p in enumerate(ring):
            if len(ring) == 1:
                # End normals point out along the local axis.
                adjacent = before if j else after
                axis = delta(p, tuple(sum(coords) / n for coords in zip(*adjacent)))
            else:
                around = delta(ring[(i + 1) % n], ring[i - 1])
                # Average directions rather than lengths. The tiny recessed
                # plates at a lip need as much weight as the long convex flanks.
                along = mix(
                    normal(*delta(after[i % len(after)], p)),
                    normal(*delta(p, before[i % len(before)])),
                    0.5,
                )
                axis = cross(around, along)
            axis = normal(*axis)
            shade = (0.78 + 0.22 * axis[1]) * (1 + 0.12 * sin(17 * i + 32 * j))
            u = max(0, (j - 1) / (len(rows) - 2)) if material == 2 else grain
            base_color = cuticle(p, axis, tint) if not material else tint
            mesh.vertex(p, axis, mul(base_color, shade), tag, (u, material))
        if not j:
            continue
        for i in range(n):
            k = (i + 1) % n
            if j == 1:
                mesh.triangle(start, base + k, base + i)
            elif len(ring) == 1:
                mesh.triangle(base - n + i, base - n + k, base)
            else:
                mesh.triangle(base - n + i, base - n + k, base + i)
                mesh.triangle(base + i, base - n + k, base + k)


def setae(mesh, start, count, comb=(0, 0, -1)):
    """Scatter swept, backlit hairs by surface area on the last sculpted part."""
    rng = mesh.rng
    faces, weights = [], []
    for i in range(start, len(mesh.indices), 3):
        a, b, c = (mesh.vertices[j] for j in mesh.indices[i : i + 3])
        face = cross(delta(b[:3], a[:3]), delta(c[:3], a[:3]))
        axis = normal(*face)
        faces.append((a, b, c, axis))
        weights.append(hypot(*face) * max(0.18, 0.72 + axis[1]))
    for a, b, c, axis in rng.choices(faces, weights, k=count):
        p = mix(a[:3], mix(b[:3], c[:3], rng.random()), rng.random() ** 0.5)
        tag = a[11]
        if tag == HEAD and abs(p[0]) > 0.19 and hypot(p[1] - 0.54, p[2] - 0.935) < 0.091:
            continue
        if p[1] < 0.1:
            continue
        sweep = cross(axis, cross(comb, axis))
        direction = normal(*shift(axis, sweep, rng.uniform(0.63, 1.65)))
        length = rng.uniform(0.019, 0.053)
        root = shift(p, axis, -0.003)
        tip = shift(p, direction, length)
        shaft = [(root, 0.0028, WINE)]
        if length > 0.033:
            shaft.append((shift(mix(root, tip, 0.52), axis, length * 0.095), 0.0018, RUST))
        limb(mesh, tag, shaft + [(tip, 0, HAIR)], 3, 2)


def shell(mesh, tag, profile, n, grain=0.65, x=0, material=0, hairs=0):
    """Cross sections in order from posterior to anterior."""
    rows = []
    for z, y, rx, ry, tint in profile:
        ring = []
        for i in range(n if rx else 1):
            a = tau * i / n
            scale = 1
            if hairs:
                scale += 0.012 * sin(9 * a + 23 * z) + 0.008 * cos(14 * a - 38 * z)
                if tag == HEAD:
                    # A shallow median furrow between the paired cheeks.
                    scale -= 0.14 * max(0, sin(a)) ** 32 * max(0, 1 - abs(z - 0.71) * 7)
                    scale += 0.055 * sin(2 * a) ** 2 * max(0, 1 - abs(z - 0.75) * 6)
                elif tag == BODY:
                    scale -= 0.055 * cos(6 * a) * max(0, 1 - abs(z - 0.4) * 4)
            if material == 1:
                scale += 0.018 * cos(7 * a + 200 * z)
            # The lower rim of a tergite curves back under the rounded abdomen.
            stagger = 0.084 * sin(a) * rx if tag == GASTER else 0
            ring.append((x + rx * scale * cos(a), y + ry * scale * sin(a), z + stagger))
        rows.append((ring, tint))
    start = len(mesh.indices)
    loft(mesh, rows, tag, grain, material)
    if hairs:
        setae(mesh, start, hairs)


def oval(mesh, tag, p, r, tint, n=10, material=0):
    x, y, z = p
    rx, ry, rz = r
    steps = n // 2
    profile = []
    for i in range(steps + 1):
        a = pi * i / steps
        scale = sin(a) if i < steps else 0
        profile.append((z - rz * cos(a), y, rx * scale, ry * scale, tint))
    shell(mesh, tag, profile, n, 0.5, x, material)


def limb(mesh, tag, points, n=8, material=0):
    """Transport a circular section along a tapered appendage."""
    rows = []
    radial = UP
    for j, (p, r, tint) in enumerate(points):
        if r == 0:
            rows.append(([p], tint))
            break
        tangent = normal(*delta(points[min(j + 1, len(points) - 1)][0], points[max(0, j - 1)][0]))
        if not j and abs(tangent[1]) > 0.94:
            radial = (1, 0, 0)
        across = normal(*cross(tangent, radial))
        radial = cross(across, tangent)
        if not j:
            rows.append(([shift(p, tangent, -r * 0.7)], tint))
        ring = [
            shift(shift(p, radial, r * cos(tau * i / n)), across, r * sin(tau * i / n))
            for i in range(n)
        ]
        rows.append((ring, tint))
    else:
        rows.append(([shift(p, tangent, r * 0.7)], tint))
    loft(mesh, rows, tag, 0.48, material)


def trunk(mesh):
    # Rear tergites telescope under the lip of the larger first tergite.
    shell(
        mesh,
        GASTER,
        [
            (-1.38, 0.48, 0, 0, SEAM),
            (-1.367, 0.489, 0.082, 0.082, WINE),
            (-1.336, 0.5, 0.154, 0.15, SHELL),
            (-1.309, 0.508, 0.196, 0.19, WINE),
            (-1.3, 0.51, 0.191, 0.18, SEAM),
            (-1.296, 0.51, 0.221, 0.211, LIP),
            (-1.276, 0.518, 0.252, 0.242, WINE),
            (-1.223, 0.53, 0.305, 0.298, WINE),
            (-1.188, 0.536, 0.322, 0.314, SEAM),
            (-1.18, 0.54, 0.32, 0.312, PITCH),
            (-1.176, 0.54, 0.346, 0.339, RUST),
            (-1.151, 0.548, 0.368, 0.36, WINE),
            (-1.07, 0.552, 0.409, 0.401, WINE),
            (-1.014, 0.56, 0.418, 0.413, SEAM),
            (-1.006, 0.56, 0.414, 0.406, PITCH),
            (-1.001, 0.56, 0.441, 0.438, RUST),
            (-0.978, 0.563, 0.449, 0.45, SHELL),
            (-0.905, 0.572, 0.461, 0.47, WINE),
            (-0.8, 0.582, 0.459, 0.476, WINE),
            (-0.68, 0.586, 0.43, 0.451, WINE),
            (-0.56, 0.59, 0.378, 0.398, SHELL),
            (-0.465, 0.58, 0.31, 0.332, SHELL),
            (-0.39, 0.57, 0.224, 0.243, WINE),
            (-0.34, 0.56, 0.129, 0.14, SEAM),
            (-0.314, 0.55, 0, 0, SEAM),
        ],
        44,
        0.77,
        hairs=245,
    )
    # Postpetiole, then the more upright anterior node.
    oval(mesh, BODY, (0, 0.549, -0.255), (0.165, 0.14, 0.165), WINE, 16)
    oval(mesh, BODY, (0, 0.57, -0.082), (0.104, 0.135, 0.148), SEAM, 14)
    oval(mesh, BODY, (0, 0.645, -0.109), (0.134, 0.111, 0.094), SHELL, 12)
    shell(
        mesh,
        BODY,
        [
            (-0.045, 0.51, 0, 0, SEAM),
            (-0.008, 0.527, 0.12, 0.145, WINE),
            (0.078, 0.531, 0.185, 0.208, SHELL),
            (0.154, 0.535, 0.202, 0.219, WINE),
            (0.175, 0.548, 0.192, 0.204, SEAM),
            (0.211, 0.562, 0.233, 0.244, WINE),
            (0.298, 0.561, 0.264, 0.276, SHELL),
            (0.407, 0.545, 0.268, 0.283, RUST),
            (0.49, 0.519, 0.251, 0.27, SHELL),
            (0.537, 0.51, 0.234, 0.228, WINE),
            (0.558, 0.499, 0.206, 0.206, SEAM),
            (0.592, 0.491, 0.216, 0.193, SHELL),
            (0.646, 0.473, 0.16, 0.143, WINE),
            (0.701, 0.459, 0, 0, SEAM),
        ],
        36,
        hairs=95,
    )
    # Scutellum just behind the domed flight muscle case.
    oval(mesh, BODY, (0, 0.746, 0.217), (0.151, 0.08, 0.103), SHELL, 14)
    for s in (-1, 1):
        # Recessed wing sockets with torn, tapered stubs behind each tegula.
        for x, y, z, size in ((0.201, 0.639, 0.221, 0.045), (0.238, 0.644, 0.359, 0.071)):
            oval(mesh, BODY, (s * x, y, z), (0.035, 0.043, size), SEAM)
            limb(
                mesh,
                BODY,
                [
                    ((s * (x + 0.024), y - 0.009, z + size * 0.65), 0.016, WINE),
                    ((s * (x + 0.035), y + 0.009, z), 0.022, RUST),
                    ((s * (x + 0.047), y + 0.021, z - size * 0.84), 0.008, LIP),
                    ((s * (x + 0.049), y + 0.025, z - size), 0, WINE),
                ],
            )
        oval(mesh, BODY, (s * 0.204, 0.692, 0.384), (0.047, 0.052, 0.099), SHELL)
        # Overlapping lateral plates and a raised ridge above the leg bases.
        shell(
            mesh,
            BODY,
            [
                (0.156, 0.479, 0, 0, SEAM),
                (0.19, 0.508, 0.056, 0.083, WINE),
                (0.248, 0.506, 0.085, 0.128, SHELL),
                (0.271, 0.498, 0.081, 0.113, SEAM),
                (0.284, 0.51, 0.091, 0.124, WINE),
                (0.369, 0.53, 0.112, 0.133, SHELL),
                (0.411, 0.566, 0.097, 0.112, RUST),
                (0.453, 0.592, 0, 0, WINE),
            ],
            14,
            0.88,
            s * 0.167,
        )
        limb(
            mesh,
            BODY,
            [
                ((s * 0.158, 0.386, 0.431), 0.013, WINE),
                ((s * 0.249, 0.488, 0.466), 0.026, RUST),
                ((s * 0.231, 0.609, 0.506), 0.018, SHELL),
                ((s * 0.16, 0.713, 0.499), 0.004, WINE),
            ],
        )
        limb(
            mesh,
            BODY,
            [((s * 0.119, 0.644, 0.109), 0.054, SHELL), ((s * 0.196, 0.75, -0.027), 0.005, SEAM)],
        )


def face(mesh):
    shell(
        mesh,
        HEAD,
        [
            (0.612, 0.46, 0, 0, SEAM),
            (0.649, 0.481, 0.158, 0.142, WINE),
            (0.707, 0.502, 0.245, 0.195, SHELL),
            (0.779, 0.506, 0.287, 0.227, RUST),
            (0.858, 0.495, 0.294, 0.237, RUST),
            (0.945, 0.466, 0.271, 0.215, SHELL),
            (1.013, 0.438, 0.216, 0.165, RUST),
            (1.062, 0.413, 0.154, 0.104, SHELL),
            (1.081, 0.411, 0, 0, WINE),
        ],
        40,
        0.93,
        hairs=105,
    )
    for x, z in ((0, 0.876), (-0.048, 0.819), (0.048, 0.819)):
        oval(mesh, HEAD, (x, 0.726, z), (0.018, 0.015, 0.016), PITCH, 8, 1)
    for s, tag in ((-1, LEFT), (1, RIGHT)):
        oval(mesh, HEAD, (s * 0.254, 0.541, 0.93), (0.043, 0.064, 0.075), WINE, 14)
        oval(mesh, HEAD, (s * 0.272, 0.542, 0.935), (0.035, 0.051, 0.061), PITCH, 18, 1)
        oval(mesh, HEAD, (s * 0.104, 0.546, 1.017), (0.062, 0.049, 0.047), WINE)
        limb(
            mesh,
            HEAD,
            [
                ((s * 0.088, 0.539, 1.051), 0.022, RUST),
                ((s * 0.07, 0.646, 0.98), 0.019, LIP),
                ((s * 0.067, 0.696, 0.9), 0.011, RUST),
                ((s * 0.082, 0.717, 0.848), 0.005, WINE),
            ],
        )
        # Raised clypeus above the mouth, paired sensory palps below.
        limb(
            mesh,
            HEAD,
            [
                ((0, 0.463, 1.062), 0.011, SHELL),
                ((s * 0.078, 0.445, 1.067), 0.021, RUST),
                ((s * 0.155, 0.395, 1.044), 0.008, SHELL),
            ],
        )
        limb(
            mesh,
            HEAD,
            [
                ((s * 0.052, 0.316, 1.031), 0.021, WINE),
                ((s * 0.051, 0.257, 1.072), 0.015, SHELL),
                ((s * 0.074, 0.248, 1.119), 0.009, WINE),
                ((s * 0.092, 0.263, 1.148), 0.011, RUST),
            ],
        )
        # Opposing toothed jaws. Offset the tips where the blades cross.
        jaw = [
            (s * 0.135, 0.382, 1.017),
            (s * 0.16, 0.346, 1.11),
            (s * 0.113, 0.313, 1.184),
            (s * 0.061, 0.309 + s * 0.014, 1.216),
            (-s * 0.021, 0.305 + s * 0.014, 1.235),
        ]
        start = len(mesh.indices)
        limb(
            mesh,
            HEAD,
            list(zip(jaw, (0.054, 0.048, 0.037, 0.021, 0.004), (WINE, SHELL, WINE, SEAM, PITCH))),
            12,
        )
        setae(mesh, start, 12, (0, 0, 1))
        for i in range(3):
            p = mix(jaw[1], jaw[3], 0.22 + i * 0.27)
            limb(
                mesh,
                HEAD,
                [(p, 0.025, SEAM), (shift(p, (-s, 0, -0.49), 0.082 - 0.014 * i), 0.003, PITCH)],
                6,
            )
        elbow = (s * 0.421, 0.638, 1.216)
        limb(
            mesh,
            tag,
            [
                ((s * 0.113, 0.54, 1.042), 0.023, SEAM),
                ((s * 0.148, 0.56, 1.065), 0.015, WINE),
                ((s * 0.352, 0.621, 1.175), 0.021, RUST),
                (elbow, 0.026, SHELL),
            ],
        )
        flag = []
        for i in range(11):
            t = i / 11
            radius = 0.014 + 0.003 * t + 0.005 * t**3
            for d, r, tint in ((0, 0.77, WINE), (0.44, 1, RUST), (0.86, 1, SHELL)):
                a = (i + d) / 11
                flag.append(
                    (
                        (
                            s * (0.421 + 0.084 * sin(pi * a)),
                            0.638 - 0.33 * a**1.48,
                            1.216 + 0.37 * sin(a * 1.39),
                        ),
                        radius * r,
                        tint,
                    )
                )
        start = len(mesh.indices)
        limb(mesh, tag, flag, 6)
        setae(mesh, start, 22, (0, -0.67, 0.74))


def legs(mesh):
    for s in (-1, 1):
        # Hip, trochanter, raised knee, ankle and planted tarsus.
        for z, x, knee, ankle, toe in (
            (0.08, 0.31, (0.565, 0.68, -0.288), (0.691, 0.059, -0.858), (0.724, 0.017, -1.064)),
            (0.313, 0.34, (0.695, 0.666, 0.233), (0.75, 0.055, 0.041), (0.856, 0.017, -0.086)),
            (0.526, 0.278, (0.462, 0.609, 0.806), (0.471, 0.053, 1.056), (0.401, 0.017, 1.246)),
        ):
            a = (s * 0.14, 0.397, z)
            b = (s * x, 0.282, z + (knee[2] - z) * 0.32)
            c, d, e = ((s * xx, y, zz) for xx, y, zz in (knee, ankle, toe))
            limb(
                mesh,
                BODY,
                [
                    (a, 0.066, WINE),
                    (mix(a, b, 0.55), 0.061, SHELL),
                    (mix(a, b, 0.85), 0.045, RUST),
                    (b, 0.033, WINE),
                ],
            )
            start = len(mesh.indices)
            limb(
                mesh,
                BODY,
                [
                    (b, 0.03, SEAM),
                    (mix(b, c, 0.085), 0.035, SHELL),
                    (mix(b, c, 0.29), 0.042, RUST),
                    (mix(b, c, 0.52), 0.036, SHELL),
                    (mix(b, c, 0.91), 0.021, WINE),
                    (c, 0.025, SHELL),
                ],
                10,
            )
            setae(mesh, start, 16, normal(*delta(c, b)))
            oval(mesh, BODY, c, (0.029, 0.031, 0.028), WINE, 8)
            start = len(mesh.indices)
            limb(
                mesh,
                BODY,
                [
                    (c, 0.023, SEAM),
                    (mix(c, d, 0.09), 0.017, WINE),
                    (mix(c, d, 0.69), 0.026, SHELL),
                    (mix(c, d, 0.89), 0.023, RUST),
                    (d, 0.016, SEAM),
                ],
                10,
            )
            setae(mesh, start, 24, normal(*delta(d, c)))
            limb(
                mesh,
                BODY,
                [
                    (mix(c, d, 0.907), 0.013, RUST),
                    ((d[0] - 0.012 * s, d[1] - 0.026, d[2] + 0.023), 0, SEAM),
                ],
                6,
            )
            foot = []
            for t in (0, 0.41, 0.6, 0.76, 0.9):
                foot.extend([(mix(d, e, t), 0.012, WINE), (mix(d, e, t + 0.092), 0.016, RUST)])
            limb(mesh, BODY, foot, 6)
            oval(mesh, BODY, (e[0], 0.009, e[2]), (0.017, 0.009, 0.019), SEAM, 8)
            for side in (-1, 1):
                tip = shift(e, normal(*delta(e, d)), 0.034)
                limb(
                    mesh,
                    BODY,
                    [(e, 0.01, SEAM), ((tip[0] + side * 0.017, 0.004, tip[2]), 0.003, PITCH)],
                    6,
                )


def queen():
    mesh = Banks()
    trunk(mesh)
    face(mesh)
    legs(mesh)
    return mesh.vertices, mesh.indices
