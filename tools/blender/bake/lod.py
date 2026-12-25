"""Sample the closed ring sweeps made by worker/mesh.py at crowd resolution.

Keep the original positions, skin joints, normals and colors. Small hairs, spurs
and collars disappear. The ten flagellum segments and four foot pads become one
continuous sweep per joint, preserving both endpoints and the curved silhouette.
"""

from collections import defaultdict
from itertools import chain


# (joint family, source sides) -> reduced sides, 1-based ring samples.
# This is an art choice specific to the procedural worker. Keep it next to the
# baker so that neither the detailed asset nor the runtime needs LOD logic.
PROFILES = {
    ("Gaster", 36): (8, [2, 8, 14, 17, 20, 22]),
    ("Body", 16): (5, [2, 4, 7, 9, 11]),
    ("Body", 24): (6, [2, 4, 7, 11, 16, 19, 21]),
    ("Body", 10): (3, [2]),  # hip
    ("Body", 8): (3, [1]),  # dorsal spines
    ("Head", 52): (8, [2, 4, 7, 10, 13, 16]),
    ("Head", 18): (5, [2, 5, 9]),  # eye
    ("Mandible", 12): (4, [1, 3, 5, 7, 8]),
    ("Scape", 9): (3, [1, 3, 5]),
    ("Flagellum", 7): (3, [1, 13, 26, 39]),
    ("Femur", 9): (3, [1, 6, 10]),
    ("Tibia", 9): (3, [1, 4, 7]),
    ("Tarsus", 7): (3, [1, 5, 11]),
}


def sweeps(indices):
    """Each component starts with a new pole and ends with an opposing fan."""
    i = 0
    while i < len(indices):
        start = i
        first = last = indices[i]
        while i < len(indices) and indices[i] <= last:
            last = max(last, *indices[i : i + 3])
            i += 3
        sides = indices[start:i].count(first)
        if (last - first - 1) % sides or i - start != 6 * (last - first - 1):
            raise ValueError("Worker sweep topology changed")
        rings = [range(a, a + sides) for a in range(first + 1, last, sides)]
        yield first, rings, last


def simplify(vertices, groups, nodes):
    parts = defaultdict(list)
    feet = {}
    for start, rings, end in chain.from_iterable(map(sweeps, groups)):
        joint = int(vertices[start][-1])
        family = nodes[joint].split(".")[0]
        sides = len(rings[0])
        if family == "Tarsus" and sides == 6:
            feet[joint] = end  # claw tip on the ground
        if (family, sides) in PROFILES:
            parts[joint, family, sides].append((start, rings, end))

    result = []
    faces = []
    for (joint, family, sides), sections in parts.items():
        if family in ("Flagellum", "Tarsus"):
            rings = [ring for _, segment, _ in sections for ring in segment]
            sections = [(sections[0][0], rings, feet.get(joint, sections[-1][2]))]
        width, samples = PROFILES[family, sides]
        for start, rings, end in sections:
            pole = len(result)
            result.append(vertices[start])
            for sample in samples:
                ring = rings[sample - 1]
                base = len(result)
                for i in range(width):
                    result.append(vertices[ring[round(sides * i / width)]])
                    a = base + i
                    b = base + (i + 1) % width
                    if base == pole + 1:
                        faces.extend([pole, b, a])
                    else:
                        faces.extend([a - width, b - width, a, b - width, b, a])
            for i in range(width):
                faces.extend([base + i, base + (i + 1) % width, len(result)])
            result.append(vertices[end])
    return result, faces


def simplify_leaf(vertices, stalk_count):
    """Follow the baked atlas rows to retain the curved midrib and old bites."""
    rows = defaultdict(list)
    for vertex in vertices[:-stalk_count]:
        rows[vertex[9]].append(vertex)
    # Rows are keyed by distance along the stem, with a common transverse UV along the midrib.
    center = rows[0][0][10]
    sides = []
    for sign in (-1, 1):
        side = {}
        for t, row in rows.items():
            ordered = sorted(
                (v for v in row if sign * (v[10] - center) > 0),
                key=lambda v: abs(v[10] - center),
            )
            if ordered:
                side[t] = ordered
        sides.append(side)
    result = [rows[0][0]]
    faces = []
    last = [0] * 7
    for j in range(1, 23):
        if j == 22:
            ring = [len(result)] * 7
            result.append(rows[1][0])
        else:
            target = j / 22
            rib = rows[min(rows, key=lambda t: abs(t - target))]
            middle = min(rib, key=lambda v: abs(v[10] - center))
            left, right = [s[min(s, key=lambda t: abs(t - target))] for s in sides]
            ring = list(range(len(result), len(result) + 7))
            result.extend(
                (
                    left[-1],
                    left[len(left) // 2],
                    left[0],
                    middle,
                    right[0],
                    right[len(right) // 2],
                    right[-1],
                )
            )
        for i in range(6):
            if last[i] != last[i + 1]:
                faces.extend((last[i], ring[i], last[i + 1]))
            if ring[i] != ring[i + 1]:
                faces.extend((ring[i], ring[i + 1], last[i + 1]))
        last = ring

    # The petiole in foliage/generate.py has thirteen ten-sided rings, with
    # a center cap vertex following the first ring. Skip both caps.
    if stalk_count != 13 * 10 + 2:
        raise ValueError("Leaf stalk topology changed")
    stalk = vertices[-stalk_count:]
    for start in (0, 41, 61, 121):
        base = len(result)
        result.extend(stalk[start : start + 10 : 2])
        if start:
            for i in range(5):
                a = base + i
                b = base + (i + 1) % 5
                faces.extend([a - 5, b - 5, a, b - 5, b, a])
    return result, faces
