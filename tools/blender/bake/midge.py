"""A tiny amber midge visiting the cacao blossom. +Z points to the head."""

from math import pi, sin

from banks import Banks
from beetle import body, delta, sweep, unit
from harvest import cross
from terrain import color, mix, mul, shift


def wing(mesh, side):
    """Cambered membrane with a heavier leading edge and a rounded tip."""
    rows = []
    for u, width in (
        (0, 0.026), (0.11, 0.070), (0.24, 0.121), (0.41, 0.158),
        (0.58, 0.172), (0.73, 0.154), (0.85, 0.121), (0.94, 0.081),
        (0.985, 0.042), (1, 0.008),
    ):
        row = []
        for v in (0, 0.08, 0.32, 0.56, 0.78, 0.935, 1):
            x = side * (0.075 + u * 0.93)
            y = 0.37 + 0.053 * sin(pi * u) + width * 0.12 * sin(pi * v)
            z = 0.09 - 0.145 * u - 0.051 * sin(pi * u) + width * (2 * v - 1)
            tint = mix(color("aaccd7"), color("f9dfaa"), v)
            if v == 1 or v == 0:
                tint = color("855d3c" if v else "b5a17d")
            row.append(((x, y, z), tint, (u, v)))
        rows.append(row)
    for i, row in enumerate(rows):
        start = len(mesh.vertices)
        for j, (p, tint, uv) in enumerate(row):
            along = delta(rows[min(i + 1, len(rows) - 1)][j][0], rows[max(i - 1, 0)][j][0])
            across = delta(row[min(j + 1, len(row) - 1)][0], row[max(0, j - 1)][0])
            n = mul(unit(cross(across, along)), side)
            mesh.vertex(p, n, tint, -118, uv)
        if i:
            mesh.surface(start - len(row), len(row), reverse=side > 0)


def leg(mesh, side, hip, knee, ankle, foot):
    """Long, banded legs reach over the rounded edge of the sepal."""
    sweep(mesh, side, 0, (
        (*hip, 0.015, "3a2820", 0),
        (*mix(hip, knee, 0.5), 0.020, "ac5825", 0),
        (*mix(hip, knee, 0.86), 0.014, "efa944", 0),
        (*knee, 0.012, "40222b", 0),
        (*mix(knee, ankle, 0.2), 0.010, "502527", 0),
        (*mix(knee, ankle, 0.71), 0.011, "8d441f", 0),
        (*mix(knee, ankle, 0.84), 0.012, "ecc469", 0),
        (*ankle, 0.009, "28192a", 0),
        (*mix(ankle, foot, 0.6), 0.007, "653427", 0),
        (*foot, 0.005, "171528", 0),
    ))


def head(mesh):
    # The head, eyes and both feelers move with the probe. Keep the
    # socket tucked under the front of the thorax at full extension.
    first = len(mesh.vertices)
    body(mesh, (0, 0.249, 0.338), (0.124, 0.112, 0.108),
         lambda q: color("5b2e24"), 2, 12, 7)
    for side in (-1, 1):
        body(mesh, (side * 0.084, 0.259, 0.381), (0.067, 0.092, 0.075),
             lambda q: color("201b32"), 1, 10, 7)
        shaft = []
        for i in range(12):
            t = i / 11
            p = (0.038 + 0.131 * t, 0.296 + 0.078 * sin(t * 2.54), 0.418 + 0.24 * t)
            r = 0.015 - t * 0.009
            shaft.append((*p, r if i % 2 == 0 else 0.65 * r, "b76d30" if i % 2 else "50342a", 1))
        sweep(mesh, side, 2, shaft, 4)
        # The short hairs catch the light on each antennal bead.
        for i in (2, 4, 6, 8):
            a = shaft[i][:3]
            b = shift(a, (1, 0.57, -0.39), 0.052 - 0.002 * i)
            sweep(mesh, side, 2, ((*a, 0.004, "603725", 1), (*b, 0.001, "e7c177", 1)), 3)
    for i in range(first, len(mesh.vertices)):
        v = mesh.vertices[i]
        mesh.vertices[i] = (*v[:9], 0.30, *v[10:])
    sweep(mesh, 1, 2, (
        (0, 0.204, 0.376, 0.023, "69331d", 0.30),
        (0, 0.143, 0.404, 0.017, "954920", 0.53),
        (0, 0.087, 0.423, 0.011, "3c1f25", 0.84),
        (0, 0.059, 0.430, 0.013, "bf7133", 1),
        (0, 0.055, 0.438, 0.005, "442430", 1),
    ), 6)


def midge():
    mesh = Banks()
    # A curved, tapered abdomen with six separate dark tergites.
    abdomen = [(0, 0.215, -0.566, 0.007, "361827", 0)]
    for i, width in enumerate((0.055, 0.078, 0.090, 0.095, 0.087, 0.069)):
        z = -0.550 + i * 0.082
        y = 0.219 + 0.049 * sin(0.36 * i)
        abdomen.extend((
            (0, y, z, width * 0.84, "4a2422", 0),
            (0, y, z + 0.029, width, "934521", 0),
            (0, y, z + 0.064, width * 0.95, "e69b3b", 0),
        ))
    abdomen.append((0, 0.275, 0.045, 0.048, "472126", 0))
    sweep(mesh, 1, 0, abdomen, 10)

    def thorax(q):
        bronze = mix(color("5a291c"), color("c87f32"), 0.57 + 0.4 * q[1])
        return mix(bronze, color("371c25"), abs(sin(q[0] * 5)) ** 6)

    body(mesh, (0, 0.286, 0.104), (0.144, 0.145, 0.172), thorax, 0, 18, 9)
    head(mesh)
    for s in (-1, 1):
        leg(mesh, s, (0.068, 0.207, 0.154), (0.208, 0.215, 0.269),
            (0.195, 0.037, 0.346), (0.213, 0.003, 0.405))
        leg(mesh, s, (0.079, 0.199, 0.092), (0.268, 0.206, 0.073),
            (0.272, 0.028, 0.032), (0.307, 0.003, -0.027))
        leg(mesh, s, (0.069, 0.218, 0.008), (0.238, 0.24, -0.179),
            (0.225, 0.041, -0.341), (0.251, 0.003, -0.412))
        body(mesh, (s * 0.125, 0.289, -0.06), (0.029, 0.026, 0.038),
             lambda q: color("efb84e"), 0, 7, 4)
    # Shared arthropod primitives retain their region UVs.
    mesh.vertices = [(*v[:11], -117) for v in mesh.vertices]
    for s in (-1, 1):
        wing(mesh, s)
    return mesh.vertices, mesh.indices
