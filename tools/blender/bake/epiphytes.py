"""Refine the lichen cups and moss blades in crossing/generate.py for close-ups."""

from math import cos, dist, sin

from terrain import clamp, color, mix, mul, normal, shift

POWDER = color("d7dfb0")


def damp_tint(v, tint):
    """Give neighboring lichen and moss the same irregular pockets of cool green."""
    x, y, z = v[:3]
    damp = 0.5 + 0.25 * sin(13 * x + 16 * z) + 0.25 * cos(21 * y - 9 * z)
    r, g, b = tint
    return mix(tint, (0.45 * r, 0.88 * g, b + 0.42 * g), damp)


def cup(start, vertices, indices):
    """Insert cubic samples around all four whorls without moving the anchor."""
    previous = []
    for row in range(4):
        first = start + 1 + 14 * row
        ring = vertices[first : first + 14]
        current = []

        def sample(v):
            tint = damp_tint(v, mul(v[6:9], (0.44, 0.59, 0.8, 0.72)[row]))
            if row >= 2:
                # Broken patches of pale growth trace the exposed rolled lip.
                x, y, z = v[:3]
                dust = clamp(0.35 + 0.44 * sin(73 * x + 51 * y) + 0.37 * cos(69 * z - 43 * y))
                tint = mix(tint, POWDER, dust * dust * (0.18 if row == 2 else 0.48))
            return (*v[:3], *normal(*v[3:6]), *tint, 0, 0, -2)

        for j, point in enumerate(ring):
            # Relax the angular tips a little, then place a Catmull-Rom
            # midpoint on the rolled edge. Preserve the source normals.
            a, b, c = ring[j - 1], ring[(j + 1) % 14], ring[(j + 2) % 14]
            even = mix(point, mix(a, b, 0.5), 0.16)
            odd = mix(mix(point, b, 0.5), mix(a, c, 0.5), -0.125)

            current.extend((first + j, len(vertices)))
            vertices[first + j] = sample(even)
            vertices.append(sample(odd))
        for i, p in enumerate(current):
            if not previous:
                indices.extend((start, current[i - 1], p))
            else:
                a, b = previous[i - 1], current[i - 1]
                indices.extend((a, b, p, a, p, previous[i]))
        previous = current


def lance(start, vertices, indices):
    """Fold the upper blade toward the original tip, leaving the foot on the log."""
    # Sample at the foot so all five blades of a tuft share a hue.
    root = vertices[start]
    for i, uv in enumerate(((0, 46.5), (.38, 46), (1, 46.5), (.38, 47)), start):
        v = vertices[i]
        vertices[i] = (*v[:6], *damp_tint(root, v[6:9]), *uv, v[11])
    _, left, tip, right = vertices[start : start + 4]
    a = len(vertices)
    for side in (left, right):
        v = mix(side, tip, 0.59 + 0.075 * sin(41 * side[0] + 53 * side[2]))
        p = shift(v[:3], v[3:6], min(0.011, dist(side[:3], tip[:3]) * 0.1))
        vertices.append((*p, *normal(*v[3:6]), *v[6:10], side[10], side[11]))
    b, c, d = start + 1, start + 2, start + 3
    indices.extend((start, b, d, b, a, d, a, a + 1, d, a, c, a + 1))


def refine(vertices, faces):
    """Only edit the small, disjoint vertex-colored plants. Keep bark UVs intact."""
    result = []
    i = 0
    while i < len(faces):
        # The generator appends each plant as a disconnected component.
        # Follow its triangle run before deciding which profile to apply.
        first = faces[i]
        last = first
        end = i
        while end < len(faces) and faces[end] <= last:
            last = max(last, *faces[end : end + 3])
            end += 3
        root = vertices[first]
        green = root[-1] == -2 and root[7] > root[6]
        size = last + 1 - first, end - i
        if green and size == (4, 6):
            lance(first, vertices, result)
        elif green and size == (57, 294) and dist(root[:3], vertices[first + 43][:3]) > 0.105:
            # One pole and four 14-point rings. Skip the tiniest cups.
            cup(first, vertices, result)
        else:
            result.extend(faces[i:end])
        i = end
    return result
