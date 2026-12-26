"""A small prayer plant for the dappled floor of the Cacao grove."""

from math import cos, sin

from banks import Banks
from harvest import cross, stem
from litter import seedling
from terrain import UP, angle, color, mix, mul, normal, shift


def sheet(mesh, rows, tear=None):
    """Share normals across a blade. U follows the rib, V crosses the fold."""
    origin = len(mesh.vertices)
    columns = len(rows[0])
    for i, row in enumerate(rows):
        first = len(mesh.vertices)
        for j, (p, tint, u, v) in enumerate(row):
            prev = rows[max(0, i - 1)][j][0]
            after = rows[min(len(rows) - 1, i + 1)][j][0]
            left = row[max(0, j - 1)][0]
            right = row[min(columns - 1, j + 1)][0]
            n = normal(*cross(shift(after, prev, -1), shift(right, left, -1)))
            mesh.vertex(p, n, tint, uv=(u, 14.5 + 0.5 * v))
        if i:
            mesh.surface(first - columns, columns)
    if tear:
        # Separate the lips of a split down to the next lateral vein.
        # Keep the same UV mapping on each side of the gap.
        i, sign = tear
        first = origin + i * columns
        edge = first if sign < 0 else first + columns - 1
        a = mesh.vertices[edge]
        b = rows[i + 1][edge - first]
        scar = mix(a[6:9], color("b28237"), 0.53)
        lip = shift(mix(a[:3], b[0], 0.27), UP, -0.029)
        new = mesh.vertex(lip, a[3:6], scar, uv=(a[9] + 0.27 * (b[2] - a[9]), a[10]))
        mesh.vertices[edge] = (*a[:6], *scar, *a[9:])
        count = 6 * (columns - 1)
        start = len(mesh.indices) - (len(rows) - 1 - i) * count
        for k in range(start, start + count):
            if mesh.indices[k] == edge:
                mesh.indices[k] = new


def blade(mesh, azimuth, stalk, height, length, width, rise, bow, curl, pigment, tear=None):
    """Low, rain-bent mature blades around a younger upright pair."""
    along = angle(azimuth)
    side = (along[2], 0, -along[0])
    base = shift((0, height, 0), along, stalk)
    root = shift((0, -0.085, 0), along, 0.055)
    stem(mesh, root, base, 0.024, color("698137"), 4)
    green = color(pigment)
    rows = []
    # A rounded shoulder and tapered drip tip, with a shallow longitudinal fold.
    for u, span in (
        (0, 0.06), (0.072, 0.54), (0.19, 0.84), (0.39, 1),
        (0.57, 0.94), (0.72, 0.75), (0.865, 0.35), (1, 0.012),
    ):
        slope = rise + 4 * bow * (1 - 2 * u)
        up = normal(*shift(mul(UP, length), along, -slope))
        center = shift(base, along, length * u, rise * u + 4 * bow * u * (1 - u))
        center = shift(center, side, curl * 0.23 * u * u)
        roll = curl * (u - 0.32)
        row = []
        for v in (-1, -0.46, 0, 0.46, 1):
            stretch = span * width * (1 + v * 0.067 * sin(azimuth + 6 * u))
            # An older torn blade can also lose part of its opposite lip.
            worn = tear and u == 0.72 and v == -tear[1]
            if worn:
                v *= 0.74
            p = shift(center, side, stretch * v * cos(roll))
            scallop = 0.063 * sin(azimuth + 17 * u + v)
            fold = (-0.15 + scallop) * abs(v) + 0.12 * v * v + v * sin(roll)
            p = shift(p, up, stretch * fold)
            shade = 0.63 + 0.45 * u - 0.09 * v + 0.16 * sin(azimuth + 5 * u)
            tint = mix(green, color("b5ce65"), 0.19 if not v else 0)
            if worn:
                tint = mix(tint, color("b68b43"), 0.42)
            row.append((p, mul(tint, shade), u, v))
        rows.append(row)
    sheet(mesh, rows, tear)


def scroll(mesh):
    """An unrolling young blade, still furled tightly near its base."""
    base = (0.044, 0.76, -0.019)
    stem(mesh, (0, -0.08, 0), base, 0.028, color("889739"), 4)
    rows = []
    for u, radius in (
        (0, 0.023), (0.16, 0.064), (0.42, 0.085),
        (0.68, 0.088), (0.88, 0.059), (1, 0.012),
    ):
        center = shift(base, (0.23, 0, -0.17), u * u, 1.14 * u)
        row = []
        for j in range(8):
            v = 2 * j / 7 - 1
            a = (2.91 - 1.24 * u) * v + 0.68 * u - 0.5
            lip = 0.54 + 0.43 * v + 0.75 * u
            p = shift(center, angle(a), radius * lip, -radius * 0.52 * v)
            tint = mix(color("496d31"), color("bed564"), 0.24 + 0.23 * v + 0.34 * u)
            row.append((p, tint, u, v))
        rows.append(row)
    sheet(mesh, rows)


def groundcover():
    mesh = Banks()
    blade(mesh, 0.08, 0.31, 0.38, 1.13, 0.365, -0.19, 0.24, -0.65, "33734b", (4, 1))
    blade(mesh, 1.43, 0.27, 0.50, 0.96, 0.334, 0.07, 0.29, 0.32, "457d37", (3, -1))
    blade(mesh, 2.67, 0.33, 0.44, 1.04, 0.363, -0.27, 0.19, 0.58, "2d6940", (5, -1))
    blade(mesh, 3.75, 0.24, 0.69, 0.84, 0.312, 0.63, 0.27, -0.51, "559541")
    blade(mesh, 5.14, 0.29, 0.58, 1.02, 0.328, 0.35, 0.26, 0.73, "3b8040")
    scroll(mesh)
    seedling(mesh, (-0.31, 0, -0.91), 2.76, 1.11)
    return mesh.vertices, mesh.indices
