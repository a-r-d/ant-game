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
CUTICLE = (143, 58, 28)
DARK = (56, 22, 16)
AMBER = (184, 92, 42)
BRISTLE = (195, 128, 74)
LEG = (130, 55, 26)
EYE = (26, 13, 10)


def hair(m, bone, p, d, r=0.00048):
    m.sweep(bone, [(p, r, r, BRISTLE), (add(p, d), 0, 0, BRISTLE)], 3, 2)


def spike(m, bone, a, b, r, color=CUTICLE):
    m.sweep(
        bone,
        [
            (lerp(a, b, t), r * size, r * size, mul(color, v))
            for t, size, v in [
                (0, 0, 0.65),
                (0.1, 1, 0.8),
                (0.32, 0.67, 1),
                (0.62, 0.33, 0.82),
                (0.9, 0.13, 0.5),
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
        # Slightly darker cuticle around the underside, lighter shoulders.
        factor = (
            0.94
            + 0.12 * sin(t)
            + 0.05 * sin(9 * z + 3 * sin(t))
            + 0.035 * cos(17 * t + k)
            + 0.027 * cos(23 * t + 3 * k)
        )
        if shape:
            p, factor = shape(p, t, k, factor)
        return p, mul(c, factor)

    base = len(m.positions) + 1
    m.sweep(bone, rings, sides, shape=modulate, fixed=True)
    # Start the setae inside the actual sculpted shell, following its curvature.
    rng = random.Random(804 + hairs)
    for _ in range(hairs):
        k = rng.randrange(2, len(rings) - 2)
        i = rng.randrange(sides // 2)
        index = base + (k - 1) * sides + i
        p = lerp(m.positions[index], m.positions[index + 1], rng.random())
        n = unit(sub(p, rings[k][0]))
        strand = add(mul(n, rng.uniform(0.007, 0.018)), (0, 0.005, -0.011))
        hair(m, bone, sub(p, mul(n, 0.003)), strand, 0.00080)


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
        (95, 40, 23),
        hairs=60,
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
        hairs=34,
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
        for z in [-0.090, -0.068, -0.009, 0.009, 0.031, 0.07, 0.087, 0.10]:
            h = 0.248 if z < -0.03 else 0.264
            hair(m, body, (s * 0.008, h - 0.007, z), (s * 0.004, 0.024, -0.007), 0.00075)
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


def head(m, body):
    h = m.bone("Head", (0, 0.202, 0.149), body)

    def sculpt(p, t, k, factor):
        x, y, z = p
        # Heart-shaped occipital lobes, a recessed frontal suture and flared cheeks.
        crown = max(0, sin(t))
        rear = max(0, 1 - (z - 0.133) / 0.118)
        z += 0.033 * rear * (1 - abs(cos(t))) ** 2
        y -= crown * (0.010 * rear + 0.004) * max(0, 1 - abs(x) / 0.038)
        x *= 1 + 0.065 * crown
        y -= 0.003 * abs(cos(t)) ** 3
        return (x, y, z), factor * (1 - 0.08 * crown * max(0, 1 - abs(x) / 0.017))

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
        (161, 67, 31),
        sculpt,
        hairs=55,
    )
    for s in (-1, 1):
        side = "R" if s > 0 else "L"
        eye = (0.119 * s, 0.225, 0.287)
        m.ellipsoid(h, eye, (0.017, 0.026, 0.027), DARK, 16)
        m.ellipsoid(h, (0.124 * s, 0.228, 0.289), (0.016, 0.024, 0.025), EYE, 18, 11, 1)
        # Frontal carina and antennal socket.
        m.sweep(
            h,
            [
                ((s * 0.035, 0.305, 0.25), 0, 0, LEG),
                ((s * 0.035, 0.293, 0.287), 0.008, 0.012, CUTICLE),
                ((s * 0.040, 0.272, 0.321), 0.011, 0.013, AMBER),
                ((s * 0.044, 0.252, 0.346), 0.014, 0.010, CUTICLE),
                ((s * 0.045, 0.225, 0.365), 0.011, 0.009, CUTICLE),
                ((s * 0.038, 0.194, 0.373), 0, 0, DARK),
            ],
            10,
        )
        m.ellipsoid(h, (s * 0.054, 0.239, 0.342), (0.017, 0.016, 0.021), LEG)
        # Curved opposing mandibles, with the distal teeth framing LeafGrip.
        jaw = m.bone("Mandible." + side, (s * 0.065, 0.147, 0.353), h)
        m.sweep(
            jaw,
            [
                ((s * 0.068, 0.144, 0.343), 0, 0, DARK),
                ((s * 0.070, 0.144, 0.352), 0.019, 0.018, LEG),
                ((s * 0.075, 0.145, 0.375), 0.026, 0.022, (119, 44, 19)),
                ((s * 0.073, 0.145, 0.394), 0.025, 0.021, (103, 38, 18)),
                ((s * 0.064, 0.146, 0.414), 0.021, 0.019, (90, 30, 16)),
                ((s * 0.049, 0.149, 0.434), 0.018, 0.015, (69, 25, 14)),
                ((s * 0.034, 0.155, 0.451), 0.013, 0.013, DARK),
                ((s * 0.019, 0.161, 0.462), 0.010, 0.009, (43, 19, 11)),
                ((s * 0.008, 0.165, 0.470), 0.005, 0.005, EYE),
                ((-s * 0.002, 0.167, 0.476), 0, 0, EYE),
            ],
            12,
        )
        for z, x in ((0.392, 0.052), (0.405, 0.046), (0.418, 0.039), (0.431, 0.03), (0.443, 0.022)):
            spike(
                m, jaw, (s * (x + 0.009), 0.148, z), (s * (x - 0.011), 0.15, z + 0.007), 0.006, DARK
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
                m.sweep(
                    node,
                    [
                        (add(lerp(l, h, t), mul(bow, sin(pi * t))), w, w * 1.05, col)
                        for t, w, col in sections
                    ],
                    9,
                )

            link(
                femur,
                a,
                b,
                (0, 0.009, 0),
                [
                    (0, 0, DARK),
                    (0.025, 0.010, LEG),
                    (0.092, 0.012, AMBER),
                    (0.158, 0.010, DARK),
                    (0.24, 0.012, LEG),
                    (0.48, 0.016, CUTICLE),
                    (0.69, 0.018, CUTICLE),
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
                (sign * 0.005, 0.004, 0),
                [
                    (0, 0, DARK),
                    (0.02, 0.009, DARK),
                    (0.09, 0.008, LEG),
                    (0.29, 0.008, CUTICLE),
                    (0.67, 0.010, CUTICLE),
                    (0.90, 0.012, LEG),
                    (0.965, 0.012, LEG),
                    (0.994, 0.009, DARK),
                    (1.02, 0, DARK),
                ],
            )
            for k in range(6):
                p = add(lerp(b, c, 0.34 + 0.115 * k), (sign * 0.009, 0.003, 0))
                hair(m, tibia, p, (sign * 0.012, -0.017, 0.001), 0.0007)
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
        bob = 0.003 * sin(phase * (2 if stride else 1))
        roll = 0.016 * sin(phase) if stride else 0
        body = turn(Z, roll)
        motion = (0, bob - (0.009 if loaded else 0), 0)
        tracks["Body", "translation"].append(add(root, motion))
        tracks["Body", "rotation"].append(body)
        tracks["Gaster", "rotation"].append(turn(X, 0.027 * cos(phase)))
        nod = (0.048 if loaded else 0) + 0.021 * cos(2 * phase)
        tracks["Head", "rotation"].append(product(turn(X, nod), turn(Y, 0.015 * sin(phase))))
        for s, side in ((-1, "L"), (1, "R")):
            probe = phase + s * 0.6
            amplitude = 0.065 if stride else 0.16
            tracks["Scape." + side, "rotation"].append(
                product(turn(Y, s * amplitude * sin(probe)), turn(Z, s * 0.08 * cos(probe)))
            )
            tracks["Flagellum." + side, "rotation"].append(
                product(turn(X, amplitude * cos(2 * probe)), turn(Y, amplitude * sin(probe)))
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
