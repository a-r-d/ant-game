"""Fungus comb, curled brood and fresh cuttings in worker body lengths."""

from math import ceil, cos, pi, sin, tau
from random import Random

from harvest import cross
from terrain import UP, angle, clamp, color, mix, mul, normal, shift


class Mesh:
    def __init__(self, marker):
        self.marker = marker
        self.vertices = []
        self.indices = []

    def vertex(self, p, n, c, uv=(0, 0)):
        self.vertices.append((*p, *n, *c, *uv, self.marker))
        return len(self.vertices) - 1

    def finish(self, width, height, depth):
        # Keep a stable foot and pivot as Rust scales each live stockpile.
        x, y, z = zip(*(v[:3] for v in self.vertices))
        center = ((max(x) + min(x)) / 2, min(y), (max(z) + min(z)) / 2)
        sx, sy, sz = (d / (max(t) - min(t)) for d, t in zip((width, height, depth), (x, y, z)))
        out = []
        for px, py, pz, nx, ny, nz, *attrs in self.vertices:
            p = ((px - center[0]) * sx, (py - center[1]) * sy, (pz - center[2]) * sz)
            out.append((*p, *normal(nx / sx, ny / sy, nz / sz), *attrs))
        # The smooth field gradient can cross a sharply folded triangle.
        # Orient those facets and the crossed filaments toward their lit side.
        for i in range(0, len(self.indices), 3):
            a, b, c = (out[k] for k in self.indices[i : i + 3])
            ab = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
            ac = (c[0] - a[0], c[1] - a[1], c[2] - a[2])
            face = cross(ab, ac)
            if sum(w * (a[j] + b[j] + c[j]) for j, w in enumerate(face, 3)) < 0:
                self.indices[i + 1], self.indices[i + 2] = self.indices[i + 2], self.indices[i + 1]
        return out, self.indices

    def quad(self, a, b, c, d):
        self.indices.extend((a, b, c, c, d, a))


def comb(x, y, z):
    """Positive inside. Warp a porous network into the lobes of the garden."""
    h = (y - 0.88) / 1.48
    u = x + 0.19 * sin(3 * y - z) + 0.14 * cos(4 * z + x)
    v = y + 0.19 * sin(3.7 * x + 2 * z) + 0.08 * cos(5 * z - 1.3 * y)
    w = z + 0.11 * sin(5 * y + 3 * x) + 0.1 * cos(3 * x - 2 * z)
    skin = 1 - (x / 1.92) ** 2 - h * h - (z / 1.09) ** 2
    skin += 0.16 * sin(3.6 * u - 2 * w) * cos(3 * v + w) + 0.1 * cos(6 * w + 3 * v)
    skin += 0.08 * sin(8 * u + 4 * v) * cos(7 * w - v)
    # The ridges split and rejoin across the entire volume. Deeper galleries
    # narrow into a solid core where the ants have packed older material.
    a = 7.9 * u + 0.39 * cos(11 * z + 5 * y)
    b = 9.5 * v + 0.53 * sin(9 * x + 5 * y)
    c = 8.3 * w + 0.45 * sin(11 * y + 6 * x)
    pulp = sin(a) * cos(b) + sin(b) * cos(c) + sin(c) * cos(a)
    pulp += 0.23 * sin(21 * x + 9 * z) * cos(16 * y - 7 * x)
    pulp = 0.14 * (pulp + 0.15 + skin * 1.7)
    edge = 0.59 * skin + 0.045 * sin(a + b - c)
    # Round the transition into the mouth of each hollow.
    return min(y, min(edge, pulp) - 0.3 * max(0, 0.21 - abs(edge - pulp)) ** 2 / 0.21)


def sponge(mesh):
    """Surface nets. Average edge crossings in each cell, then join the four
    cells around every sign-changing edge to make a sheet with shared normals.
    """
    step = 0.081
    nx, ny, nz = 61, 37, 37
    grid = [
        comb((x - nx // 2) * step, (y - 1.5) * step, (z - nz // 2) * step)
        for z in range(nz)
        for y in range(ny)
        for x in range(nx)
    ]
    stride = (1, nx, nx * ny)
    cube = [i + j * nx + k * nx * ny for k in range(2) for j in range(2) for i in range(2)]
    edges = [(i, i + (1 << d), d) for i in range(8) for d in range(3) if not i & (1 << d)]
    cells = {}
    cream, shade = color("fff7e4"), color("643319")
    for z in range(nz - 1):
        for y in range(ny - 1):
            for x in range(nx - 1):
                cell = x + nx * (y + ny * z)
                field = [grid[cell + i] for i in cube]
                if min(field) > 0 or max(field) <= 0:
                    continue
                offset = [0, 0, 0]
                count = 0
                for i, j, d in edges:
                    if (field[i] > 0) == (field[j] > 0):
                        continue
                    count += 1
                    for k in range(3):
                        offset[k] += (i >> k) & 1
                    offset[d] += field[i] / (field[i] - field[j])
                origin = (x - nx // 2, y - 1.5, z - nz // 2)
                p = tuple(step * (a + 0.06 + 0.88 * b / count) for a, b in zip(origin, offset))
                n = normal(
                    *(
                        comb(*shift(p, u, -0.035)) - comb(*shift(p, u, 0.035))
                        for u in ((1, 0, 0), UP, (0, 0, 1))
                    )
                )
                px, py, pz = p
                depth = (px / 1.92) ** 2 + ((py - 0.88) / 1.48) ** 2 + (pz / 1.09) ** 2
                # Probe ahead along the gradient. A nearby wall darkens a
                # crevice even when it lies near the outside of the mound.
                open_air = clamp(-4.2 * comb(*shift(p, n, 0.29)))
                exposure = clamp(1.64 * depth - 0.78 + 0.16 * n[1])
                exposure *= 0.15 + 0.85 * open_air
                speckle = 0.8 + 0.2 * sin(24 * px - 17 * py) * cos(21 * pz + 14 * py)
                tint = mix(shade, cream, exposure * speckle)
                tint = mul(tint, 0.34 + 0.66 * clamp(py / 0.62))
                cells[cell] = mesh.vertex(p, n, tint)
                for axis, s in enumerate(stride):
                    if (grid[cell] > 0) != (grid[cell + s] > 0):
                        u, v = stride[axis - 2], stride[axis - 1]
                        if grid[cell] < 0:
                            u, v = v, u
                        mesh.quad(
                            cells[cell], cells[cell - u], cells[cell - u - v], cells[cell - v]
                        )

    # Narrow strands that miss the grid can leave isolated grains in the
    # air. Trace the body from its crown before growing anything on it.
    links = [[] for _ in mesh.vertices]
    for i in range(0, len(mesh.indices), 3):
        a, b, c = mesh.indices[i : i + 3]
        links[a].append(b)
        links[b].append(c)
        links[c].append(a)
    root = max(range(len(links)), key=lambda i: mesh.vertices[i][1])
    connected, stack = {root}, [root]
    while stack:
        for j in links[stack.pop()]:
            if j not in connected:
                connected.add(j)
                stack.append(j)
    keep = {i: k for k, i in enumerate(sorted(connected))}
    mesh.indices = [keep[i] for i in mesh.indices if i in keep]
    mesh.vertices = [mesh.vertices[i] for i in keep]


def radial(a, b, t):
    return shift(mul(a, cos(t)), b, sin(t))


def basis(n):
    a = normal(*cross(n, UP if abs(n[1]) < 0.8 else (1, 0, 0)))
    return a, cross(n, a)


def grain(mesh, p, axis, height, radius, tint, kind, sides, rings):
    """Rounded egg or the swollen end of a hypha."""
    u, v = basis(axis)
    uv = (1 if kind == 3 else 0, kind)
    bottom = mesh.vertex(shift(p, axis, -height), mul(axis, -1), mul(tint, 0.46), uv)
    top = mesh.vertex(shift(p, axis, height), axis, tint, uv)
    for i in range(1, rings + 1):
        a = pi * (i / (rings + 1) - 0.5)
        center = shift(p, axis, sin(a) * height)
        row = len(mesh.vertices)
        for j in range(sides):
            direction = radial(u, v, tau * j / sides)
            q = shift(center, direction, radius * cos(a))
            n = normal(*shift(mul(direction, cos(a)), axis, sin(a) * radius / height))
            c = mul(tint, 0.78 + 0.22 * n[1])
            mesh.vertex(q, n, c, uv)
        for j in range(sides):
            a, b = row + j, row + (j + 1) % sides
            if i == 1:
                mesh.indices.extend((bottom, b, a))
            else:
                mesh.quad(a - sides, b - sides, b, a)
            if i == rings:
                mesh.indices.extend((a, b, top))


def garden():
    """Older ochre pulp under a pale lace of fresh hyphae and gongylidia."""
    mesh = Mesh(-102)
    sponge(mesh)
    rng = Random(4047)
    # Put the finest growth on well lit lips, with an extra share on the
    # face visible from the cutaway. Every tuft starts on the actual comb.
    sites = [v for v in mesh.vertices if v[1] > 0.13 and v[2] > -0.66 and v[4] > -0.7]
    ivory, honey = color("fff9eb"), color("efc07d")
    rich = [v for v in sites if v[6] > 0.36 and v[5] > -0.25]
    for vertex in rng.sample(rich, 245):
        p, n = vertex[:3], vertex[3:6]
        u, v = basis(n)
        fruit = rng.random() < 0.29
        for j in range(rng.randint(2, 5)):
            axis = radial(u, v, rng.random() * tau)
            length = rng.uniform(0.045, 0.143)
            tip = shift(shift(p, n, length), axis, rng.uniform(0.016, 0.066))
            root = shift(p, n, -0.012)
            width = rng.uniform(0.003, 0.008)
            # A pair of crossed fibres keeps a tuft visible edge-on.
            tint = mix(ivory, honey, rng.random() * 0.5)
            k = mesh.vertex(tip, n, tint, (1, 2))
            for across in (u, v):
                left = mesh.vertex(shift(root, across, -width), n, vertex[6:9], (0, 2))
                right = mesh.vertex(shift(root, across, width), n, vertex[6:9], (0, 2))
                mesh.indices.extend((left, right, k))
            if fruit and j < 3:
                size = rng.uniform(0.014, 0.032)
                grain(mesh, tip, n, 1.19 * size, size, tint, 3, 5, 1)

    # Curled chips show through the mycelium, darker where they are buried.
    chips = [color(c) for c in ("a46330", "796432", "879236", "73502b", "c29755", "9aae4a")]
    for vertex in rng.sample(sites, 355):
        p, n = vertex[:3], vertex[3:6]
        along = radial(*basis(n), rng.random() * tau)
        across = cross(n, along)
        tint = mul(rng.choice(chips), 0.36 + 0.64 * vertex[6])
        length = rng.uniform(0.064, 0.15)
        width = rng.uniform(0.015, 0.037)
        row = len(mesh.vertices)
        for j, h in enumerate((-0.031, 0.012, 0.028, 0.009)):
            a = 0.42 * j
            center = shift(shift(p, along, (j / 3 - 0.46) * length), n, h)
            for s in (-1, 1):
                edge = width * rng.uniform(0.52, 1.22) * s
                q = shift(shift(center, across, edge), n, edge * 0.38)
                face = normal(*shift(shift(n, across, -0.38), along, a - 0.64))
                mesh.vertex(q, face, mix(tint, vertex[6:9], 0.36 if j == 0 else 0.16), (0, 1))
            if j:
                i = row + 2 * j
                mesh.quad(i - 2, i, i + 1, i - 1)
    return mesh.finish(4.08, 2.52, 2.38)


class Pile:
    """Lower the next scrap or grub onto the existing pile. The small grid
    stores just the highest surface under each sample, in local XZ.
    """

    def __init__(self, marker):
        self.mesh = Mesh(marker)
        self.floor = {}
        self.start = self.face = 0

    def settle(self, overlap):
        vertices, indices = self.mesh.vertices, self.mesh.indices
        samples = []
        for j in range(self.face, len(indices), 3):
            a, b, c = [vertices[k][:3] for k in indices[j : j + 3]]
            # Sample the interior too. A wide blade can span the crest
            # with every one of its corners hanging above the ground.
            steps = max(1, ceil(36 * max(max(t) - min(t) for t in zip(a, b, c))))
            for u in range(steps + 1):
                left, right = mix(a, b, u / steps), mix(c, b, u / steps)
                for v in range(steps - u + 1):
                    x, y, z = mix(left, right, v / max(1, steps - u))
                    samples.append(((round(38 * x), round(38 * z)), y))
        # Let slender edges and soft collars overlap instead of balancing
        # an entire stack on one projecting tip.
        supports = sorted(self.floor.get(q, 0) - overlap - y for q, y in samples)
        floor = -min(y for q, y in samples)
        rise = max(floor, min(0.032, supports[int(0.97 * len(samples))]))
        for q, y in samples:
            self.floor[q] = max(self.floor.get(q, 0), y + rise)
        for k in range(self.start, len(vertices)):
            x, y, *rest = vertices[k]
            vertices[k] = (x, y + rise, *rest)
        self.face, self.start = len(indices), len(vertices)

    def finish(self):
        verts = self.mesh.vertices
        for i, v in enumerate(verts):
            x, y, z = v[:3]
            u, w = round(38 * x), round(38 * z)
            cover = (
                sum(
                    clamp((self.floor.get((u + a, w + b), 0) - y) * 4)
                    for a, b in ((0, 0), (-2, 0), (2, 0), (0, -2), (0, 2))
                )
                / 5
            )
            tint = mul(v[6:9], (1 - 0.73 * cover) * (0.54 + 0.46 * clamp(y / 0.14)))
            verts[i] = (*v[:6], *tint, *v[9:])
        return self.mesh.finish(1.9, 0.65, 1.54)


def cutting(mesh, rng, center, heading, length, width, tint):
    """A cupped blade fragment with an oblique rib and fresh, torn edges."""
    along = angle(heading)
    across = cross(UP, along)
    pitch, roll = rng.uniform(-0.42, 0.48), rng.uniform(-0.62, 0.72)
    twist = rng.uniform(-0.82, 0.82)
    notch = rng.randrange(2, 7)
    reverse = rng.choice((-1, 1))
    rim = mix(tint, color("f1dd61"), 0.38)
    rib = mix(tint, color("d4ec6a"), 0.46)
    cols = (-1, -0.91, -0.05, 0, 0.05, 0.91, 1)
    rows = []
    for i, w in enumerate((0.45, 0.76, 0.94, 1, 0.97, 0.87, 0.74, 0.56, 0.23)):
        u = i / 8
        t = u - 0.5
        mid = shift(center, along, t * length, (t * pitch + 0.44 * t * t) * length)
        edge = {s: w * rng.uniform(0.78, 1.04) for s in (-1, 1)}
        edge[reverse] *= 0.53 if i == notch else 1
        row = len(mesh.vertices)
        for f in cols:
            v = f * edge[1 if f > 0 else -1]
            a = roll + twist * t
            q = shift(
                mid, across, v * width, width * (v * a + 0.31 * v * v + (0.032 if not f else 0))
            )
            q = shift(q, along, width * (0.26 * v * reverse + 0.17 * abs(v)))
            n = normal(*shift(shift(UP, across, -a - 0.62 * v), along, -pitch - 0.88 * t))
            c = rib if not f else rim if abs(f) == 1 or i in (0, 8) else tint
            c = mul(c, (0.35 + 0.65 * clamp((q[1] + 0.05) / 0.61)) * rng.uniform(0.81, 1))
            mesh.vertex(q, n, c, (u, 0.5 + 0.5 * f))
        if i:
            for j in range(len(cols) - 1):
                a = row + j
                mesh.quad(a - len(cols), a, a + 1, a + 1 - len(cols))
        rows.append(row)
    # Split veins fan out toward the still-green edge of the cut.
    for j in range(1, 7, 2):
        for side in (-1, 1):
            a = mesh.vertices[rows[j] + 3 + side]
            b = mesh.vertices[rows[j + 1] + 3 + 2 * side]
            start = shift(a[:3], UP, 0.004)
            tip = shift(b[:3], UP, 0.004)
            vein = mix(a[6:9], rib, 0.31)
            i = mesh.vertex(shift(start, along, -0.007 * side), a[3:6], vein, a[9:11])
            mesh.vertex(shift(start, along, 0.007 * side), a[3:6], vein, a[9:11])
            mesh.vertex(tip, b[3:6], b[6:9], b[9:11])
            mesh.indices.extend((i, i + 1, i + 2))


def cache():
    """A loose heap of green fragments beside the growing garden."""
    pile = Pile(-103)
    rng = Random(1291)
    palette = [
        color(c) for c in ("93ad32", "6cb92d", "a1c82f", "409644", "407c31", "60a63f", "aac845")
    ]
    # Cured fragments under the fresh pile fill the hollows by the floor.
    for i in range(9):
        phi = tau * i / 9
        center = (0.38 * cos(phi), 0.035, 0.29 * sin(phi))
        cutting(pile.mesh, rng, center, phi + 0.8, 0.71, 0.21, color("69932e"))
        pile.settle(0.048)
    for layer, count in enumerate((11, 10, 9, 7, 5, 3)):
        phase = rng.random() * tau
        for j in range(count):
            phi = phase + tau * j / count + rng.uniform(-0.15, 0.15)
            r = (0.63 - 0.102 * layer) * rng.uniform(0.79, 1.09)
            y = 0.063 + 0.079 * layer + rng.uniform(-0.04, 0.035)
            center = (r * cos(phi), y, 0.78 * r * sin(phi))
            length = rng.uniform(0.47, 0.84)
            heading = phi + rng.uniform(-2.2, 2.2)
            cutting(
                pile.mesh,
                rng,
                center,
                heading,
                length,
                rng.uniform(0.12, 0.23),
                rng.choice(palette),
            )
            pile.settle(0.028)
    return pile.finish()


def larva(mesh, center, heading, curl, size):
    """A soft, segmented grub curled around a C-shaped spine."""
    along = angle(heading)
    side = cross(UP, along)
    across = shift(mul(side, cos(curl)), UP, sin(curl))
    back = cross(along, across)
    shell, crease, gut = color("fff3d7"), color("d39860"), color("e4a15a")
    rings = 22
    sides = 10
    rows = []
    for i in range(rings + 1):
        t = i / rings
        theta = (t - 0.5) * 3.98
        p = shift(
            shift(center, along, 0.205 * size * sin(theta)),
            across,
            0.149 * size * (cos(theta) - 0.43),
        )
        outward = normal(*shift(mul(along, 0.149 * sin(theta)), across, 0.205 * cos(theta)))
        end = i in (0, rings)
        # The back half of each segment bulges above its narrow collar.
        radius = (
            size * (0.096 - 0.042 * t * t + 0.009 * sin(tau * t)) * (0.88 if i % 2 == 0 else 1.0)
        )
        if i == 1:
            radius *= 0.78
        elif i == rings - 1:
            radius *= 0.71
        tint = mix(shell, crease, 0.35 if i % 2 == 0 else 0)
        if i >= rings - 1:
            tint = mix(tint, gut, 0.60)
        row = len(mesh.vertices)
        rows.append(row)
        if end:
            tangent = normal(*shift(mul(along, 0.205 * cos(theta)), across, -0.149 * sin(theta)))
            mesh.vertex(p, mul(tangent, -1 if i == 0 else 1), mul(tint, 0.67))
        else:
            for j in range(sides):
                a = tau * j / sides
                n = radial(outward, back, a)
                q = shift(p, n, radius)
                c = mix(tint, gut, 0.34 * max(0, -cos(a)))
                occlusion = (0.69 + 0.31 * n[1]) * (0.49 + 0.51 * clamp(q[1] / 0.41))
                mesh.vertex(q, n, mul(c, occlusion))
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j in range(sides):
            k = (j + 1) % sides
            if i == 0:
                mesh.indices.extend((a, b + k, b + j))
            elif i == rings - 1:
                mesh.indices.extend((a + j, a + k, b))
            else:
                mesh.quad(a + j, a + k, b + k, b + j)


def brood():
    """A shallow nest of curled larvae among clutches of eggs."""
    pile = Pile(-104)
    rng = Random(753)
    for x, y, z, heading, curl, size in (
        (-0.53, 0.14, -0.26, 0.51, 0.25, 0.97),
        (-0.05, 0.14, -0.44, -0.03, -0.46, 0.96),
        (0.47, 0.14, -0.34, 1.20, 0.61, 1.0),
        (0.38, 0.13, 0.01, 0.11, -0.27, 1.02),
        (-0.14, 0.13, -0.03, 2.18, 0.35, 1.05),
        (-0.62, 0.15, 0.14, 1.4, -0.37, 0.93),
        (-0.34, 0.14, 0.39, -0.12, 1.18, 1.15),
        (0.20, 0.16, 0.38, 0.42, -0.72, 1.11),
        (-0.41, 0.31, -0.18, 0.16, -0.52, 1.05),
        (0.19, 0.32, -0.21, 2.66, 0.52, 1.11),
        (0.47, 0.32, 0.15, 1.41, 0.40, 0.93),
        (-0.17, 0.33, 0.16, -0.39, -0.45, 0.98),
        (-0.13, 0.50, -0.19, -0.62, 0.41, 0.96),
        (0.19, 0.49, 0.11, 0.23, -1.36, 1.0),
    ):
        larva(pile.mesh, (x, y, z), heading, curl, size)
        pile.settle(0.022)
    for x, z, count in ((0.675, 0.41, 3), (-0.68, 0.43, 2), (-0.34, 0.29, 2), (0.32, 0.03, 2)):
        for layer in range(count):
            width = count - layer
            for j in range(width * width):
                u, v = j % width - (width - 1) / 2, j // width - (width - 1) / 2
                heading = rng.uniform(-0.58, 0.58)
                px = x + 0.136 * u + rng.uniform(-0.021, 0.021)
                pz = z + 0.091 * v + rng.uniform(-0.022, 0.022)
                p = (px, 0.045 + 0.064 * layer, pz)
                axis = normal(*shift(angle(heading), UP, rng.uniform(-0.22, 0.22)))
                tint = mix(color("ffdfab"), color("ffffeb"), rng.random())
                grain(pile.mesh, p, axis, 0.079, 0.045, mul(tint, 0.72 + 0.14 * layer), 1, 7, 3)
    return pile.finish()
