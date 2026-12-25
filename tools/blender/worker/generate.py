"""Make a leafcutter model in ant body lengths. +Z forward, +Y up, +X right."""

from collections import defaultdict
from math import sin, cos, pi, tau, sqrt
from pathlib import Path
import random

from mesh import (
    Worker,
    X,
    Y,
    Z,
    add,
    sub,
    mul,
    dot,
    cross,
    unit,
    lerp,
    reject,
    turn,
    product,
    inverse,
    rotate,
    aim,
)

OUT = Path(__file__).resolve().parents[3] / "assets" / "worker" / "worker.glb"
CUTICLE = (145, 57, 23)
DARK = (59, 22, 15)
AMBER = (195, 100, 41)
BRISTLE = (219, 167, 95)
LEG = (125, 51, 22)
EYE = (20, 12, 12)


def hair(m, bone, p, d, r=0.0011, bend=None):
    sections = [(p, r, r, (86, 38, 19))]
    if bend:
        sections.append((add(p, bend), 0.73 * r, 0.73 * r, (170, 95, 40)))
    sections.append((add(p, d), 0, 0, BRISTLE))
    m.sweep(bone, sections, 3, 2)
    # Material 2 uses U for the light gradient along the shaft.
    m.detail[-1] = (1, 2)
    if bend:
        m.detail[-4:-1] = [(0.52, 2)] * 3


def setae(m, bone, start, count, seed, leg_axis=None):
    """Grow hairs from the sculpted triangles, swept back or toward the foot."""
    rng = random.Random(seed)
    comb = leg_axis or (0, 0, -1)
    surface = []
    weights = []
    for i in range(start, len(m.indices[0]), 3):
        a, b, c = (m.positions[j] for j in m.indices[0][i : i + 3])
        face = cross(sub(b, a), sub(c, a))
        n = unit(face)
        # Weight by area. Favor the dorsal plates, but cover all sides of a leg.
        density = 1 if leg_axis else max(0.12, 0.65 + n[1])
        surface.append((a, b, c, n))
        weights.append(sqrt(dot(face, face)) * density)
    for a, b, c, n in rng.choices(surface, weights, k=count):
        p = lerp(a, lerp(b, c, rng.random()), sqrt(rng.random()))
        if bone == "Head":
            # Leave a clear patch around each compound eye.
            x, y, z = p
            if abs(x) > 0.09 and (y - 0.228) ** 2 + (z - 0.289) ** 2 < 0.036**2:
                continue
        if bone == "Body" and p[2] > 0.134:  # Neck under the moving head.
            continue
        length = 0.016 + 0.024 * rng.random() ** 1.6
        r = rng.uniform(0.00175, 0.0024)
        tangent = reject(comb, n)
        sweep = add(
            mul(tangent, rng.uniform(0.57, 1.72)), mul(cross(n, tangent), rng.uniform(-0.48, 0.48))
        )
        # Bury the open base. The longer guard hairs bend away from the
        # surface before turning with the shorter, more closely laid hairs.
        root = sub(p, mul(n, 0.0025))
        d = mul(unit(add(n, sweep)), length)
        if bone == "Head" and abs(p[0]) < 0.014:
            # Keep the central bristles behind the edge of a swaying leaf.
            d = (*d[:2], min(d[2], 0.380 - p[2]))
        if leg_axis:
            # Leave room for the ankle to rotate over a planted foot.
            d = (d[0], max(d[1], 0.009 - root[1]), d[2])
        bend = add(mul(d, 0.52), mul(n, 0.12 * length)) if length > 0.025 else None
        hair(m, bone, root, d, r, bend)


def spike(m, bone, a, b, r, color=CUTICLE):
    axis = sub(b, a)
    bow = (0, r * 0.08, r * 0.38) if bone == "Body" else (0, r * 0.16, 0)
    m.sweep(
        bone,
        [
            (add(add(a, mul(axis, t)), mul(bow, sin(t * pi))), r * size, r * size, mul(color, v))
            for t, size, v in [
                (0, 0, 0.65),
                (0.1, 1, 0.75),
                (0.32, 0.67, 1.16),
                (0.62, 0.33, 0.82),
                (0.9, 0.13, 0.34),
                (1, 0, 0.3),
            ]
        ],
        8,
    )


def shell(m, bone, sections, sides, tint, shape=None, hairs=0):
    """Dorsal silhouette, ventral silhouette and width can change independently."""
    rings = [((0, y, z), r, h, mul(tint, shade)) for z, y, r, h, shade in sections]

    def modulate(p, t, k, c):
        x, y, z = p
        # Ridges run with the underlying curve of the plate. Slightly irregular
        # heights break up the otherwise continuous reflection of the sky.
        grain = cos(12 * t + 1.3 * sin(41 * z)) * 0.58 + sin(21 * t + 2.5 * k) * 0.42
        center = rings[k][0]
        p = lerp(center, p, 1 + grain * (0.005 if bone == "Gaster" else 0.014))
        factor = 0.93 + 0.17 * sin(t) + 0.06 * sin(9 * z + 3 * sin(t)) + 0.10 * grain
        if shape:
            p, factor = shape(p, t, k, factor)
        # Dark areas shade into mahogany, raised rims catch honey tones.
        return p, mul(lerp(c, AMBER, max(0, factor - 1) * 0.8), factor)

    start = len(m.indices[0])
    m.sweep(bone, rings, sides, shape=modulate, fixed=True, grooves=0.5 if bone == "Gaster" else 1)
    setae(m, bone, start, hairs, 804 + sides)


def abdomen(m, body):
    g = m.bone("Gaster", (0, 0.194, -0.226), body)
    # Rounded plates have a dark rolled lip and a recessed intersegmental membrane.
    shell(
        m,
        g,
        [
            (-0.524, 0.183, 0, 0, 0.40),
            (-0.518, 0.191, 0.020, 0.022, 0.60),
            (-0.509, 0.198, 0.038, 0.037, 0.78),
            (-0.496, 0.203, 0.055, 0.054, 0.87),
            (-0.483, 0.208, 0.068, 0.066, 0.94),
            (-0.481, 0.208, 0.069, 0.067, 0.58),
            (-0.479, 0.208, 0.067, 0.066, 0.45),
            (-0.476, 0.208, 0.074, 0.072, 1.24),
            (-0.470, 0.210, 0.080, 0.078, 0.89),
            (-0.451, 0.212, 0.095, 0.093, 0.82),
            (-0.433, 0.213, 0.104, 0.100, 0.95),
            (-0.431, 0.213, 0.104, 0.100, 0.61),
            (-0.429, 0.213, 0.102, 0.099, 0.48),
            (-0.425, 0.213, 0.108, 0.104, 1.18),
            (-0.418, 0.213, 0.111, 0.106, 0.97),
            (-0.395, 0.212, 0.117, 0.112, 1.06),
            (-0.370, 0.211, 0.119, 0.113, 1.12),
            (-0.350, 0.209, 0.117, 0.111, 1.13),
            (-0.330, 0.207, 0.111, 0.106, 1.12),
            (-0.307, 0.204, 0.100, 0.096, 1.04),
            (-0.283, 0.201, 0.084, 0.081, 1.0),
            (-0.260, 0.196, 0.062, 0.064, 0.98),
            (-0.247, 0.191, 0.041, 0.045, 0.85),
            (-0.236, 0.188, 0.024, 0.027, 0.6),
            (-0.230, 0.188, 0, 0, 0.55),
        ],
        36,
        (88, 35, 20),
        hairs=100,
    )
    # Two elevated waist nodes.
    shell(
        m,
        body,
        [
            (-0.254, 0.187, 0, 0, 0.48),
            (-0.247, 0.185, 0.024, 0.021, 0.63),
            (-0.237, 0.190, 0.030, 0.026, 0.83),
            (-0.224, 0.200, 0.042, 0.036, 1),
            (-0.211, 0.201, 0.045, 0.037, 1.03),
            (-0.200, 0.192, 0.035, 0.029, 0.78),
            (-0.194, 0.185, 0.022, 0.021, 0.65),
            (-0.181, 0.186, 0.022, 0.020, 0.55),
            (-0.169, 0.196, 0.031, 0.034, 0.89),
            (-0.157, 0.202, 0.034, 0.039, 1),
            (-0.147, 0.197, 0.027, 0.033, 0.96),
            (-0.138, 0.188, 0.020, 0.019, 0.78),
            (-0.122, 0.179, 0.018, 0.016, 0.6),
            (-0.110, 0.179, 0, 0, 0.5),
        ],
        16,
        CUTICLE,
        hairs=14,
    )


def mesosoma(m, body):
    shell(
        m,
        body,
        [
            (-0.131, 0.18, 0, 0, 0.61),
            (-0.127, 0.18, 0.027, 0.028, 0.64),
            (-0.114, 0.179, 0.044, 0.043, 0.86),
            (-0.097, 0.182, 0.056, 0.058, 0.99),
            (-0.079, 0.188, 0.060, 0.064, 1.06),
            (-0.055, 0.185, 0.055, 0.058, 0.98),
            (-0.037, 0.184, 0.048, 0.050, 0.82),
            (-0.032, 0.184, 0.047, 0.048, 0.71),
            (-0.026, 0.187, 0.050, 0.054, 0.89),
            (-0.009, 0.194, 0.059, 0.065, 0.97),
            (0.010, 0.196, 0.065, 0.072, 1.03),
            (0.030, 0.196, 0.069, 0.072, 0.98),
            (0.045, 0.194, 0.067, 0.068, 0.9),
            (0.051, 0.194, 0.065, 0.066, 0.68),
            (0.056, 0.195, 0.071, 0.071, 1),
            (0.072, 0.197, 0.080, 0.078, 1.06),
            (0.089, 0.196, 0.082, 0.080, 1.1),
            (0.106, 0.195, 0.080, 0.077, 1.02),
            (0.12, 0.193, 0.070, 0.071, 0.97),
            (0.134, 0.192, 0.049, 0.053, 0.76),
            (0.141, 0.194, 0.036, 0.036, 0.67),
            (0.156, 0.196, 0.029, 0.028, 0.48),
            (0.172, 0.195, 0, 0, 0.50),
        ],
        24,
        CUTICLE,
        hairs=76,
    )
    for s in (-1, 1):
        # Paired spines lean backward along the three dorsal humps.
        for a, b, r in [
            ((0.037, 0.222, -0.079), (0.080, 0.291, -0.133), 0.024),
            ((0.040, 0.239, 0.007), (0.066, 0.308, -0.015), 0.018),
            ((0.050, 0.235, 0.080), (0.118, 0.304, 0.054), 0.025),
            ((0.060, 0.216, 0.101), (0.111, 0.248, 0.112), 0.015),
        ]:
            spike(m, body, (s * a[0], *a[1:]), (s * b[0], *b[1:]), r)
        # A low ridge divides the pleural plate below each shoulder.
        for z in [-0.081, 0.003, 0.084]:
            d = 0.051 if z < 0 else 0.072
            m.sweep(
                body,
                [
                    ((s * (d - 0.01), 0.15, z - 0.033), 0, 0, DARK),
                    ((s * d, 0.168, z - 0.010), 0.006, 0.006, LEG),
                    ((s * d, 0.199, z + 0.003), 0.009, 0.008, CUTICLE),
                    ((s * (d - 0.012), 0.222, z + 0.019), 0, 0, LEG),
                ],
                8,
            )
        # The breathing pore on the propodeum sits below the rear spine.
        m.ellipsoid(body, (s * 0.055, 0.198, -0.095), (0.004, 0.009, 0.012), LEG, 9, 5)
        m.ellipsoid(body, (s * 0.057, 0.198, -0.095), (0.003, 0.005, 0.009), DARK, 9, 5)


def head(m, body):
    h = m.bone("Head", (0, 0.202, 0.149), body)

    def sculpt(p, t, k, factor):
        x, y, z = p
        # Heart-shaped occipital lobes, a recessed frontal suture and flared cheeks.
        crown = max(0, sin(t))
        rear = max(0, 1 - (z - 0.133) / 0.118)
        z += 0.033 * rear * (1 - abs(cos(t))) ** 2
        y -= crown * (0.010 * rear + 0.004) * max(0, 1 - abs(x) / 0.038)
        x *= 1 + 0.095 * crown
        y -= 0.003 * abs(cos(t)) ** 3
        # Depress the antennal fossae either side of the raised frontal lobes.
        socket = (
            crown * max(0, 1 - abs(abs(x) - 0.060) / 0.027) * max(0, 1 - abs(z - 0.328) / 0.074)
        )
        y -= 0.009 * socket
        suture = crown * max(0, 1 - abs(x) / 0.020)
        return (x, y, z), factor * (1 - 0.22 * suture - 0.29 * socket)

    shell(
        m,
        h,
        [
            (0.132, 0.214, 0, 0, 0.52),
            (0.135, 0.220, 0.044, 0.033, 0.65),
            (0.141, 0.227, 0.073, 0.066, 0.82),
            (0.153, 0.231, 0.097, 0.080, 0.99),
            (0.172, 0.233, 0.115, 0.094, 1.04),
            (0.193, 0.231, 0.126, 0.100, 1.02),
            (0.222, 0.225, 0.131, 0.104, 1.00),
            (0.242, 0.219, 0.132, 0.104, 1.05),
            (0.266, 0.212, 0.130, 0.103, 1.09),
            (0.29, 0.201, 0.124, 0.098, 1.08),
            (0.312, 0.192, 0.116, 0.091, 1.02),
            (0.333, 0.182, 0.105, 0.080, 1),
            (0.352, 0.172, 0.092, 0.067, 0.94),
            (0.366, 0.164, 0.079, 0.055, 1),
            (0.375, 0.16, 0.072, 0.046, 0.94),
            (0.381, 0.158, 0.059, 0.040, 0.8),
            (0.385, 0.156, 0.046, 0.034, 0.85),
            (0.390, 0.153, 0.030, 0.028, 0.97),
            (0.395, 0.152, 0, 0, 0.54),
        ],
        52,
        (155, 61, 25),
        sculpt,
        hairs=100,
    )
    for s in (-1, 1):
        side = "R" if s > 0 else "L"
        eye = (0.119 * s, 0.225, 0.287)
        m.ellipsoid(h, eye, (0.018, 0.028, 0.031), (72, 26, 13), 16)

        def cornea(p, t, k, c):
            # Stagger the dark facets over a slightly blue upper hemisphere.
            facet = cos(9 * t + k * pi)
            p = lerp(eye, p, 1 + 0.016 * facet)
            return p, mul(lerp(c, (22, 27, 34), 0.5 + 0.5 * sin(t)), 1 + 0.23 * facet)

        m.ellipsoid(h, (0.125 * s, 0.228, 0.289), (0.016, 0.024, 0.027), EYE, 18, 11, 1, cornea)
        # Frontal carina and antennal socket.
        m.sweep(
            h,
            [
                ((s * 0.045, 0.306, 0.220), 0, 0, LEG),
                ((s * 0.043, 0.313, 0.249), 0.004, 0.006, CUTICLE),
                ((s * 0.038, 0.308, 0.267), 0.006, 0.007, CUTICLE),
                ((s * 0.035, 0.293, 0.287), 0.008, 0.012, CUTICLE),
                ((s * 0.040, 0.272, 0.321), 0.011, 0.013, AMBER),
                ((s * 0.044, 0.252, 0.346), 0.014, 0.010, CUTICLE),
                ((s * 0.045, 0.225, 0.365), 0.011, 0.009, CUTICLE),
                ((s * 0.038, 0.194, 0.373), 0, 0, DARK),
            ],
            10,
        )
        m.ellipsoid(h, (s * 0.054, 0.239, 0.342), (0.017, 0.016, 0.021), LEG)
        # Clypeal rim and the paired, jointed palps below the closed cutters.
        m.sweep(
            h,
            [
                ((0, 0.190, 0.377), 0, 0, DARK),
                ((s * 0.016, 0.191, 0.382), 0.007, 0.007, CUTICLE),
                ((s * 0.039, 0.186, 0.377), 0.007, 0.007, AMBER),
                ((s * 0.061, 0.173, 0.368), 0, 0, LEG),
            ],
            8,
        )
        for i, reach in enumerate((0.021, 0.018, 0.025, 0.016)):
            x = s * (0.014 + i * 0.008)
            hair(m, h, (x, 0.193 - i * 0.002, 0.381 - i * 0.002), (x * 0.22, 0.006, reach))
        m.sweep(
            h,
            [
                ((s * 0.028, 0.129, 0.359), 0, 0, DARK),
                ((s * 0.029, 0.116, 0.372), 0.007, 0.008, LEG),
                ((s * 0.027, 0.110, 0.383), 0.004, 0.004, DARK),
                ((s * 0.025, 0.109, 0.393), 0.006, 0.005, AMBER),
                ((s * 0.021, 0.111, 0.400), 0.003, 0.003, LEG),
                ((s * 0.016, 0.113, 0.409), 0.004, 0.004, AMBER),
                ((s * 0.014, 0.114, 0.414), 0, 0, CUTICLE),
            ],
            7,
        )
        # Opposing cutting edges meet behind the points, where the folded
        # blade seats. One hooked tip passes above the other at closure.
        jaw = m.bone("Mandible." + side, (s * 0.065, 0.147, 0.353), h)
        m.sweep(
            jaw,
            [
                ((s * 0.068, 0.144, 0.343), 0, 0, DARK),
                ((s * 0.070, 0.144, 0.352), 0.019, 0.018, LEG),
                ((s * 0.075, 0.145, 0.375), 0.026, 0.022, (119, 44, 19)),
                ((s * 0.073, 0.145, 0.394), 0.025, 0.021, (103, 38, 18)),
                ((s * 0.064, 0.146, 0.414), 0.021, 0.019, (90, 30, 16)),
                ((s * 0.048, 0.149, 0.429), 0.019, 0.016, (69, 25, 14)),
                ((s * 0.033, 0.154 - s * 0.002, 0.438), 0.019, 0.017, DARK),
                ((s * 0.018, 0.158 - s * 0.004, 0.444), 0.017, 0.016, (43, 19, 11)),
                ((s * 0.005, 0.167 - s * 0.004, 0.454), 0.012, 0.014, (54, 23, 12)),
                ((-s * 0.006, 0.167 - s * 0.008, 0.476), 0, 0, EYE),
            ],
            12,
        )
        for z, x in (
            (0.389, 0.050),
            (0.400, 0.046),
            (0.411, 0.038),
            (0.420, 0.027),
            (0.426, 0.019),
        ):
            spike(
                m,
                jaw,
                (s * (x + 0.009), 0.148, z),
                (s * (x - 0.014), 0.153, z + 0.003),
                0.006,
                DARK,
            )
        for i in range(4):
            hair(m, jaw, (s * 0.088, 0.158, 0.374 + i * 0.007), (s * 0.009, 0.012, 0.006))
        antenna(m, h, s, side)


def antenna(m, parent, s, side):
    base = (s * 0.054, 0.243, 0.346)
    elbow = (s * 0.199, 0.354, 0.458)
    scape = m.bone("Scape." + side, base, parent)
    feeler = m.bone("Flagellum." + side, elbow, scape)
    m.ellipsoid(scape, base, (0.015, 0.014, 0.016), DARK, 10, 6)
    m.sweep(
        scape,
        [
            (base, 0, 0, DARK),
            (lerp(base, elbow, 0.08), 0.006, 0.006, DARK),
            (add(lerp(base, elbow, 0.51), (0, 0.009, -0.002)), 0.007, 0.007, CUTICLE),
            (lerp(base, elbow, 0.86), 0.009, 0.009, CUTICLE),
            (lerp(base, elbow, 0.958), 0.012, 0.011, AMBER),
            (elbow, 0.009, 0.009, DARK),
            (add(elbow, (s * 0.006, 0.003, 0.005)), 0, 0, DARK),
        ],
        9,
    )

    def point(u):
        return (
            s * (0.199 + 0.047 * u - 0.088 * u * u),
            0.354 - 0.033 * u - 0.097 * u * u,
            0.458 + 0.241 * u - 0.035 * u * u,
        )

    for i in range(10):
        r = 0.007 + 0.0037 * (i / 9) ** 3
        m.sweep(
            feeler,
            [
                (point((i + t) / 10), r * w, r * w, mul(LEG, col))
                for t, w, col in [
                    (-0.05, 0, 0.6),
                    (0.06, 0.66, 0.74),
                    (0.38, 0.92, 1.15),
                    (0.81, 1, 1.22),
                    (0.96, 0.82, 0.92),
                    (1.04, 0, 0.70),
                ]
            ],
            7,
        )
        for direction in (-1, 1):
            p = add(point((i + 0.65) / 10), (direction * r * 0.68, 0, 0))
            hair(m, feeler, p, (direction * 0.006, -0.005, 0.010), 0.00085)


def legs(m, body):
    result = []
    # Hip, knee, ankle. Knees stay outside the body while the alternating
    # tripod supports the thorax. The mirrored legs share a single profile.
    for pair, (label, root, knee, ankle) in enumerate(
        [
            ("Front", (0.071, 0.145, 0.095), (0.231, 0.270, 0.210), (0.306, 0.021, 0.379)),
            ("Middle", (0.071, 0.143, 0.008), (0.311, 0.245, 0.045), (0.419, 0.021, -0.082)),
            ("Back", (0.060, 0.140, -0.085), (0.239, 0.285, -0.288), (0.317, 0.021, -0.512)),
        ]
    ):
        for sign in (-1, 1):
            suffix = label + (".R" if sign > 0 else ".L")
            a, b, c = [(sign * x, y, z) for x, y, z in (root, knee, ankle)]
            coxa = (a[0] * 0.44, a[1] + 0.038, a[2] + 0.013)
            trochanter = add(a, (sign * 0.008, -0.003, 0))
            m.sweep(
                body,
                [
                    (lerp(coxa, trochanter, t), w, w, col)
                    for t, w, col in [
                        (0, 0, DARK),
                        (0.24, 0.024, DARK),
                        (0.53, 0.026, LEG),
                        (0.84, 0.021, CUTICLE),
                        (1, 0, DARK),
                    ]
                ],
                10,
            )
            femur = m.bone("Femur." + suffix, a, body)
            tibia = m.bone("Tibia." + suffix, b, femur)
            tarsus = m.bone("Tarsus." + suffix, c, tibia)
            m.ellipsoid(femur, a, (0.017, 0.016, 0.016), DARK, 8, 6)

            def link(node, l, h, bow, sections):
                start = len(m.indices[0])
                m.sweep(
                    node,
                    [
                        (add(lerp(l, h, t), mul(bow, sin(pi * t))), w, w * 1.05, col)
                        for t, w, col in sections
                    ],
                    9,
                )
                seed = 1234 + pair * 4 + (sign > 0) * 2 + (node == tibia)
                setae(m, node, start, 18, seed, unit(sub(h, l)))

            link(
                femur,
                a,
                b,
                (sign * 0.003, 0.013, 0),
                [
                    (0, 0, DARK),
                    (0.025, 0.010, LEG),
                    (0.092, 0.012, AMBER),
                    (0.158, 0.010, DARK),
                    (0.24, 0.012, (95, 35, 19)),
                    (0.48, 0.016, (151, 59, 22)),
                    (0.69, 0.019, (167, 73, 24)),
                    (0.83, 0.017, LEG),
                    (0.914, 0.014, LEG),
                    (0.95, 0.014, DARK),
                    (1, 0.011, DARK),
                    (1.048, 0, DARK),
                ],
            )
            m.ellipsoid(tibia, b, (0.013, 0.013, 0.014), (90, 35, 19), 8, 6)
            link(
                tibia,
                b,
                c,
                (sign * 0.009, 0.005, 0),
                [
                    (0, 0, DARK),
                    (0.02, 0.009, DARK),
                    (0.09, 0.008, (97, 34, 17)),
                    (0.29, 0.008, CUTICLE),
                    (0.67, 0.010, (161, 63, 19)),
                    (0.90, 0.012, LEG),
                    (0.965, 0.012, LEG),
                    (0.994, 0.009, DARK),
                    (1.02, 0, DARK),
                ],
            )
            spike(m, tibia, lerp(b, c, 0.92), add(c, (-sign * 0.015, -0.012, 0)), 0.004, LEG)
            axis = unit((c[0] * 0.47, 0, c[2] - a[2]))
            side = cross_y(axis)

            # A flexed tarsus with articulated pads, a toe and two tiny claws.
            def foot(t, h):
                return add(add(c, mul(axis, t)), (0, h - c[1], 0))

            shaft = [
                foot(0, 0.021),
                foot(0.029, 0.009),
                foot(0.048, 0.006),
                foot(0.061, 0.005),
                foot(0.074, 0.004),
            ]
            for j, (start, stop) in enumerate(zip(shaft, shaft[1:])):
                w = 0.006 - j * 0.0006
                m.sweep(
                    tarsus,
                    [
                        (lerp(start, stop, t), w * r, w * r, color)
                        for t, r, color in [
                            (-0.11, 0, DARK),
                            (0.03, 0.74, DARK),
                            (0.62, 1, CUTICLE),
                            (0.93, 0.92, LEG),
                            (1.08, 0, DARK),
                        ]
                    ],
                    7,
                )
            for direction in (-1, 1):
                tip = add(foot(0.086, 0), mul(side, 0.009 * direction))
                m.sweep(
                    tarsus,
                    [
                        (shaft[-1], 0, 0, LEG),
                        (add(foot(0.076, 0.005), mul(side, 0.003 * direction)), 0.003, 0.003, LEG),
                        (add(foot(0.083, 0.005), mul(side, 0.007 * direction)), 0.002, 0.002, DARK),
                        (tip, 0, 0, DARK),
                    ],
                    6,
                )
            result.append((femur, tibia, tarsus, (pair + (sign > 0)) % 2))
    return result


def cross_y(v):
    return v[2], 0, -v[0]


def gait(m, chains, label, duration, stride, steps=24):
    """Two-link inverse kinematics with a flat planted foot during stance."""
    tracks = defaultdict(list)
    root = m.pivots["Body"]
    loaded = label == "LoadedWalk"
    for frame in range(steps + 1):
        fraction = (frame % steps) / steps
        phase = tau * fraction
        # Transfer weight between tripods. With a leaf, the lower, wider
        # side-to-side weight shift is counterbalanced by a delayed gaster.
        bob = (0.003 if loaded else 0.004) * sin(phase * (2 if stride else 1))
        roll = (0.024 if loaded else 0.018) * sin(phase) if stride else 0
        body = turn(Z, roll)
        sway = (0.009 if loaded else 0.006) * sin(phase - 0.45) if stride else 0
        motion = (sway, bob - (0.009 if loaded else 0), 0)
        tracks["Body", "translation"].append(add(root, motion))
        tracks["Body", "rotation"].append(body)
        tail = (0.042 if loaded else 0.027) * sin(phase - 0.91)
        tracks["Gaster", "rotation"].append(product(turn(X, 0.027 * cos(phase)), turn(Y, tail)))
        nod = (0.048 if loaded else 0) + (0.014 if loaded else 0.024) * cos(2 * phase)
        yaw = (0.012 if loaded else 0.039) * sin(phase + 0.28)
        tracks["Head", "rotation"].append(product(turn(X, nod), turn(Y, yaw)))
        for s, side in ((-1, "L"), (1, "R")):
            # A broad lateral sweep followed by a quicker tip probe. Stagger
            # the elbows so one antenna feels ahead while the other retracts.
            probe = phase + s * 0.93
            amplitude = 0.085 if loaded else 0.145 if stride else 0.22
            sweep = amplitude * (sin(probe) + 0.32 * sin(2 * probe + s))
            reach = amplitude * (0.81 * cos(probe) - 0.33 * sin(3 * probe))
            if loaded:
                # Probe below the blade so its back edge can sway past the scapes.
                sweep += 0.18
                reach -= 0.47
            tracks["Scape." + side, "rotation"].append(
                product(turn(Y, s * sweep), turn(Z, s * reach))
            )
            flick = amplitude * (cos(2 * probe - 0.37) + 0.33 * sin(3 * phase + s))
            tracks["Flagellum." + side, "rotation"].append(
                product(turn(X, flick), turn(Y, s * amplitude * sin(probe - 0.63)))
            )
            tracks["Mandible." + side, "rotation"].append(
                turn(Y, 0 if loaded else s * 0.038 * (1 + sin(phase)))
            )
        for femur, tibia, foot, tripod in chains:
            a, b, c = [m.pivots[name] for name in (femur, tibia, foot)]
            moved = add(add(rotate(body, sub(a, root)), root), motion)
            p = (fraction + 0.5 * tripod) % 1
            lift = 0
            travel = 0.25 - p
            if stride and p > 0.5:
                swing = (p - 0.5) * 2
                lift = 0.045 * sin(pi * swing) ** 2
                travel = -0.25 + 0.5 * swing - sin(tau * swing) / tau
            ankle = add(c, (0, lift, travel * stride))
            d = sub(ankle, moved)
            span = sqrt(dot(d, d))
            direction = unit(d)
            bend = unit(reject(sub(b, moved), direction))
            upper, lower = sub(b, a), sub(c, b)
            along = (dot(upper, upper) + span * span - dot(lower, lower)) / (2 * span)
            height = sqrt(dot(upper, upper) - along * along)
            knee = add(add(moved, mul(direction, along)), mul(bend, height))
            q_upper = aim(upper, sub(knee, moved))
            q_lower = aim(lower, sub(ankle, knee))
            tracks[femur, "rotation"].append(product(inverse(body), q_upper))
            tracks[tibia, "rotation"].append(product(inverse(q_upper), q_lower))
            tracks[foot, "rotation"].append(inverse(q_lower))
    m.clips.append((label, [duration * k / steps for k in range(steps + 1)], tracks, stride))


def make():
    m = Worker()
    body = m.bone("Body", (0, 0.185, 0))
    abdomen(m, body)
    mesosoma(m, body)
    head(m, body)
    chains = legs(m, body)
    gait(m, chains, "Idle", 2.4, 0)
    gait(m, chains, "Walk", 0.4, 0.22)
    gait(m, chains, "LoadedWalk", 0.52, 0.165)
    return m


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    make().save(OUT)
