"""Build the three independent Satin Room performers from the bundled MRP2 rigs.

All costume pieces are generated in centimeters around the original joint frames.
The fitted bikini top and briefs share a closed shell with the visible waist.
There is no body underneath either piece to clip through during the revue.
Hands retain their finger topology, grouped under the opaque glove material.
"""

import io
import struct
from pathlib import Path

import numpy as np
from PIL import Image

PEOPLE = Path(__file__).resolve().parents[1] / "Content/Valley/People"
CAST = {"ruby": "founder", "pearl": "edie", "kit": "nia"}
# Velvet, satin, sequins, metallic trim, gloves, accent, lining, gemstones.
COLORS = {
    "ruby": ("3e0719", "a60730", "ee1644", "ffbf62", "390f24", "ff6576", "230c1e", "fff0c9"),
    "pearl": ("8e8694", "e8dac8", "fff5db", "b2bbcc", "ddd1bf", "a796ad", "312a3d", "fffcf5"),
    "kit": ("0b1851", "14358e", "335fe7", "dcecff", "11205e", "ac8bff", "121830", "f4fdff"),
}
# Individual pattern grading for the hips, waist, upper torso and thighs.
FIT = {"ruby": (1.16, 1.04, 1.13, 1.08), "pearl": (1.20, 1.11, 1.16, 1.12),
       "kit": (1.12, 1.02, 1.11, 1.06)}
# The first welded component is the continuous torso, ring-seamed at the back.
RINGS = 41
PANELS = 48
TAU = 2 * np.pi


def palette(role):
    return np.asarray([list(bytes.fromhex(c)) for c in COLORS[role]], float)


def complexion(role):
    """Match the skin already visible above the costume's necklace."""
    pivots, parts = read(CAST[role])
    _, vertices, _, colors, _ = parts[5]
    neck = vertices[:, 2] - pivots[2, 2]
    return np.median(colors[(neck > 0) & (neck < 4), :3], axis=0)


def cuts(role, angle):
    """Waist, lower edge of the top, and neckline in local fitting units."""
    side = np.sin(angle) ** 2
    if role == "ruby":
        return 9.1 + 2.1 * side, 30.2 - 1.4 * side, 44.9 + 2.5 * np.sin(2 * angle) ** 2
    if role == "pearl":
        flutes = np.sin(4 * angle) ** 2
        return 10.2 + 0.8 * flutes, 28.9 + 0.8 * flutes, 45.5 + 0.9 * flutes
    return 9.8 - 1.3 * np.sin(angle), 29.7 + 1.1 * np.sin(angle), 45.4 + 1.5 * side


def atlas(role):
    """Sewing pattern in cylindrical UV space. All channels are opaque RGB."""
    pal = palette(role)
    skin = complexion(role)
    dim = 1024
    v, u = (np.indices((dim, dim), dtype=float) + 0.5) / dim
    angle = np.clip((u - 0.5) / 0.98, -0.5, 0.5) * TAU
    a = np.abs(angle)
    h = 59.0 - (v - 0.012) * 71.0 / 0.628
    waist, underband, neckline = cuts(role, angle)
    # High-waisted briefs over opaque stockings. All fabric and lining are
    # on the same continuous surface, including the concealed bottom cap.
    hem = -10.5 + 15.1 * np.sin(angle) ** 2
    bottom = (h >= hem) & (h <= waist)
    top = (h >= underband) & (h <= neckline)
    # These straps bend over the high point of each shoulder.
    reach = np.clip((h - 45) / 9, 0.0, 1.0)
    strap = np.abs(np.abs(a - np.pi / 2) - 0.88 * np.sqrt(1 - reach**2))
    straps = (strap < 0.145) & (h > neckline) & (h < 54.7)
    cloth = bottom | top | straps
    color = np.broadcast_to(pal[6], (*a.shape, 3)).copy()
    color[cloth] = pal[1]
    if role == "ruby":
        # Gold fan ribs radiate out from matching scarlet center panels.
        fan = a + 0.12 * np.sin((h - 35) * 0.21) * np.sin(2 * a)
        color[cloth & (np.cos(fan * 10) < -0.35)] = pal[0]
        color[cloth & (a < 0.3)] = pal[2]
        color[cloth & (np.abs(np.sin(fan * 10)) < 0.095)] = pal[3]
        diamond = np.abs(((h + 2) / 6) % 1 - 0.5) + a * 1.4
        color[cloth & (np.abs(diamond - 0.42) < 0.065)] = pal[3]
        color[cloth & (diamond < 0.15)] = pal[7]
    elif role == "pearl":
        # Nested Art Deco scallops in ivory, pewter and lilac.
        scallop = np.abs((h / 7 + 0.33 * np.cos(a * 8)) % 1 - 0.5)
        color[cloth & (scallop < 0.07)] = pal[3]
        color[cloth & (scallop < 0.23) & (scallop > 0.17)] = pal[5]
    else:
        # Broad foil chevrons follow the diagonal waistline.
        rays = (h / 13 - 0.69 * a) % 1
        for bound, index in ((1.0, 0), (0.86, 5), (0.64, 1), (0.46, 2), (0.19, 3)):
            color[cloth & (rays < bound)] = pal[index]
    band = np.minimum(np.abs(h - waist), np.abs(h - underband))
    color[cloth & (band < 2.1)] = pal[0]
    color[cloth & (np.abs(band - 1.83) < 0.25)] = pal[3]
    color[cloth & ((band < 0.55) | (h - hem < 0.55) | (np.abs(h - neckline) < 0.5))] = pal[3]
    color[straps & (strap > 0.095)] = pal[3]
    # StageFinish uses R for metallic, G for roughness and B for the weight
    # of that roughness over the material's per-section satin default.
    finish = np.empty_like(color)
    finish[:] = (0, 0.66, 0.92)
    finish[cloth] = (0.06, 0.31, 0.25)
    metal = (0.87, 0.22, 1)
    matte = (0, 0.56, 1)
    finish[np.all(color == pal[3], axis=-1)] = metal
    # Individually staggered, raised-looking sequin highlights over the weave.
    dx = ((u * 132 + np.floor(v * 142) * 0.5) % 1) - 0.5
    dy = (v * 142 % 1) - 0.5
    dist = np.sqrt(dx**2 + dy**2)
    shine = 0.5 + 0.5 * np.cos(np.floor(u * 132) * 19.91 + np.floor(v * 142) * 3.56)
    color *= (0.84 + 0.18 * np.cos(12 * a) ** 2)[..., None]
    paillette = np.clip((0.48 - dist) * 25, 0, 1) * cloth
    color *= (1 + paillette * (dx + dy) * 0.61)[..., None]
    fleck = paillette * shine**4 * np.clip((0.23 - np.hypot(dx + 0.16, dy + 0.07)) * 16, 0, 1)
    color += fleck[..., None] * pal[7] * 0.89
    finish[(paillette > 0.5) & (shine > 0.49)] = (0.64, 0.18, 1)
    # A diffuse waist with narrow contact shadows beneath the sewn edges.
    bare = (h > waist) & (h < underband)
    shade = 1.0 - 0.16 * np.exp(-band[bare] / 1.24)
    shade -= 0.31 * np.exp(-((h[bare] - 16.7) / 0.71) ** 2 - (a[bare] / 0.055) ** 2)
    shade -= 0.046 * np.exp(-((a[bare] - 0.48) / 0.13) ** 2)
    color[bare] = skin * shade[:, None]
    shoulders = (h > neckline) & ~straps
    color[shoulders] = skin
    finish[bare | shoulders] = matte
    necklace = (h > 55.6) & (h < 57.6)
    color[necklace] = pal[3]
    finish[necklace] = metal
    # Ribbed satin gloves, fine opaque stockings and a rear seam.
    leg = (v > 0.661) & (v < 0.816)
    rows = np.abs(np.sin(TAU * (u * 26 + v * 53)) * np.sin(TAU * (u * 26 - v * 53)))
    color[leg] = pal[6] * 0.71 + (11 + 27 * rows[leg])[:, None]
    color[leg & (np.abs(u - 0.5) > 0.475)] = pal[0] * 0.38
    color[leg & (v < 0.692)] = pal[0]
    ribbon = leg & (np.abs(v - 0.692) < 0.00085)
    color[ribbon] = pal[3]
    finish[ribbon] = metal
    arm = (v > 0.816) & (v < 0.918)
    color[arm] = (pal[4] + 9) * (0.85 + 0.4 * np.cos(5 * a[arm]) ** 4)[:, None]
    color[arm & (v < 0.843)] = skin
    finish[arm] = (0, 0.33, 0.25)
    finish[arm & (v < 0.843)] = matte
    cuffs = arm & ((np.abs(v - 0.843) < 0.001) | (np.abs(v - 0.904) < 0.001))
    color[cuffs] = pal[3]
    finish[cuffs] = metal
    for i, c in enumerate(pal):
        patch = (v > 0.918) & (u >= i / 8.0) & (u < (i + 1) / 8.0)
        color[patch] = c
        finish[patch] = {3: metal, 6: (0, 0.66, 1), 7: (0.15, 0.11, 1)}.get(i, (0.08, 0.27, 0.36))
    # Both PNGs load via Unreal's sRGB ImportFileAsTexture2D. Encode the
    # authored linear finish values so that the shader reads them correctly.
    finish = np.where(finish <= 0.0031308, 12.92 * finish, 1.055 * finish ** (1 / 2.4) - 0.055)
    return np.rint(color.clip(0, 255)).astype("u1"), np.rint(finish * 255).astype("u1")


def read(name):
    src = io.BytesIO((PEOPLE / (name + ".rig")).read_bytes())
    assert src.read(4) == b"MRP2"
    joints = np.frombuffer(src.read(180), "<f4").reshape(15, 3).astype(float)
    parts = []
    for _ in range(6):
        key, n, indices = struct.unpack("<64sII", src.read(72))

        def arr(width, dtype, n=n):
            return np.frombuffer(src.read(n * width * np.dtype(dtype).itemsize), dtype).reshape(n, width)

        parts.append(
            (
                key,
                arr(8, "<f4"),
                arr(8, "u1"),
                arr(4, "u1"),
                np.frombuffer(src.read(indices * 2), "<u2").reshape(-1, 3),
            )
        )
    assert not src.read()
    return joints, parts


def pack(joints, parts):
    buf = io.BytesIO()
    buf.write(b"MRP2")
    buf.write(joints.astype("<f4").tobytes())
    for key, verts, weights, rgba, tris in parts:
        n = len(verts)
        assert 0 < n < 65536 and n == len(weights) == len(rgba)
        assert 0 <= tris.min() and tris.max() < n and tris.size < 500000
        assert np.all(weights[:, 4:].sum(1) == 255) and weights[:, :4].max() < 15
        buf.write(struct.pack("<64sII", key, n, tris.size))
        for a, t in ((verts, "<f4"), (weights, "u1"), (rgba, "u1"), (tris, "<u2")):
            buf.write(a.astype(t).tobytes())
    return buf.getvalue()


def subset(part, keep):
    key, verts, weights, colors, tris = part
    selected = tris[keep[tris].all(1)]
    ids, indices = np.unique(selected.reshape(-1), return_inverse=True)
    return key, verts[ids], weights[ids], colors[ids], indices.reshape(-1, 3)


def blend(first, second, amount):
    amount = round(255 * min(1.0, max(0.0, amount)))
    return (first, second, 0, 0, 255 - amount, amount, 0, 0)


def swatch(index):
    return ((index + 0.5) / 8.0, 0.96)


class Sewing:
    def __init__(self, joints, role):
        self.j = joints
        self.role = role
        self.s = (joints[2, 2] - joints[0, 2]) / 56.0
        self.root = joints[0, 2]
        self.v = []
        self.w = []
        self.uv = []
        self.t = []
        self.seams = []

    def add(self, p, uv, weight):
        self.v.append(p)
        self.w.append(weight)
        self.uv.append(uv)
        return len(self.v) - 1

    def panel(self, a, b, c, d):
        self.t.extend(((a, b, c), (a, c, d)))

    def sew(self, start, rows, count):
        # Each horizontal loop has a duplicate UV seam on its back.
        for i in range(rows):
            left = start + i * (count + 1)
            self.seams.append((left, left + count))
        for i in range(rows - 1):
            for k in range(count):
                a = start + i * (count + 1) + k
                b = a + count + 1
                self.panel(a, b, b + 1, a + 1)
        for end in (0, 1):
            offset = start + end * (rows - 1) * (count + 1)
            centroid = np.mean(self.v[offset : offset + count], axis=0)
            # Keep a cap inside its own UV strip. Crossing atlas strips
            # would put unrelated colors on the underside during high kicks.
            mid = self.add(centroid, self.uv[offset + count // 2], self.w[offset])
            for k in range(count):
                self.t.append((mid, offset + k + end, offset + k + 1 - end))

    def dot(self, center, radii, index, weight):
        """Faceted studs, beads and stage jewelry catch the moving spotlights."""
        ids = []
        for unit in [(1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]:
            ids.append(self.add(center + np.array(unit) * radii, swatch(index), weight))
        for a in range(4):
            b = (a + 1) % 4
            self.t.extend(((ids[4], ids[b], ids[a]), (ids[5], ids[a], ids[b])))

    def trunk(self, h, angle, offset=0.0):
        # Centerline, front-to-back and lateral radii at the tailoring stations.
        z = [-12, -10, -7, -3, 2, 7, 12, 16, 20, 24, 29, 34, 38, 41, 44, 48, 50, 52, 54, 56, 59]
        cx = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2.6, 3, 3.7, 4, 3.8, 3.3, 3, 2.7, 2.35, 2.3, 2.7]
        rx = [
            3.4,
            6,
            9,
            11.3,
            11.7,
            11.3,
            10,
            8.85,
            8.15,
            8.55,
            9.1,
            10.1,
            10.8,
            11,
            10.3,
            9.3,
            8.4,
            7.8,
            6.9,
            6.4,
            6.25,
        ]
        ry = [
            4.6,
            10,
            14,
            16.5,
            17.9,
            17.35,
            15.4,
            13.3,
            11.8,
            12.3,
            13.1,
            13.8,
            14.35,
            14.5,
            14.8,
            15.7,
            16.6,
            15,
            11.3,
            7.6,
            6.1,
        ]
        hips, waist, bust, _ = FIT[self.role]
        grade = np.interp(h, [-12, -3, 4, 11, 19, 26, 35, 42, 46, 51],
                          [1, hips, hips, (hips + waist) / 2, waist, waist, bust, bust, (bust + 1) / 2, 1])
        # Move some of the extra hip volume toward the back. Shape the upper
        # panels forwards without inflating the back or the shoulder joints.
        hip_fit = (hips - 1) * np.exp(-((h - 1) / 9) ** 2)
        upper_fit = (bust - 1) * np.exp(-((h - 38) / 6.8) ** 2)
        center = np.interp(h, z, cx) - 4.7 * hip_fit + 12 * upper_fit
        depth = np.interp(h, z, rx) * (grade + 0.35 * upper_fit)
        x = center + (depth + offset) * np.cos(angle)
        # Distribute the shaping toward the side seams of the fitted top.
        # Matching the applied trim to the same profile keeps it seated.
        x -= 6.8 * upper_fit * np.exp(-(angle / 0.26) ** 2)
        y = (np.interp(h, z, ry) * grade + offset) * np.sin(angle)
        return np.array([x * self.s, y * self.s, self.root + h * self.s])

    def binding(self, edge):
        """A round metallic welt follows the exact cut and torso weights."""
        first = len(self.v)
        for k in range(8):
            phase = k * TAU / 8
            for j in range(PANELS):
                angle = (j / PANELS - 0.5) * TAU
                h = cuts(self.role, angle)[edge] + 0.32 * np.sin(phase)
                p = self.trunk(h, angle, 0.16 + 0.34 * np.cos(phase))
                self.add(p, swatch(3), blend(0, 1, (h - 6) / 17))
        for k in range(8):
            a = first + k * PANELS
            b = first + (k + 1) % 8 * PANELS
            for j in range(PANELS):
                nxt = (j + 1) % PANELS
                self.panel(a + j, b + j, b + nxt, a + nxt)

    def body(self):
        for i, h in enumerate(np.linspace(-12, 59, RINGS)):
            for u in np.linspace(0, 1, PANELS + 1):
                p = self.trunk(h, (u - 0.5) * TAU)
                self.add(p, (0.01 + 0.98 * u, 0.64 - 0.628 * i / (RINGS - 1)), blend(0, 1, (h - 6) / 17))
        self.sew(0, RINGS, PANELS)
        for edge in range(3):
            self.binding(edge)
        # Individual center clasps on the top, plus a matching collar.
        for h in [31, 34, 37, 40]:
            self.dot(self.trunk(h, 0, 0.37), [0.57, 0.92, 1.12], 3, blend(0, 1, (h - 6) / 17))
        for i in range(24):
            self.dot(
                self.trunk(56.4, i * TAU / 24, 0.52), 0.59, 7 if self.role == "pearl" else 3, blend(1, 1, 0)
            )

    def limb(self, first, arm):
        # Down the limb, in units of one bone. The knee and elbow loops blend
        # gradually across both joints. Both ends are closed inside the costume.
        if arm:
            stations = [
                (-0.20, 1.1),
                (-0.13, 4.8),
                (-0.05, 5.9),
                (0.06, 6.15),
                (0.22, 5.65),
                (0.42, 5.28),
                (0.64, 4.8),
                (0.83, 4.15),
                (0.94, 3.72),
                (1.0, 3.76),
                (1.09, 3.99),
                (1.24, 4.19),
                (1.39, 4.12),
                (1.57, 3.69),
                (1.74, 3.2),
                (1.86, 3.05),
                (1.93, 2.94),
                (2.0, 2.83),
                (2.04, 2.28),
            ]
        else:
            stations = [
                (-0.17, 4.0),
                (-0.08, 8.4),
                (0.03, 9.75),
                (0.17, 10.05),
                (0.27, 9.95),
                (0.4, 9.3),
                (0.55, 8.3),
                (0.69, 6.92),
                (0.79, 5.93),
                (0.9, 5.44),
                (0.99, 5.21),
                (1.08, 5.12),
                (1.22, 5.79),
                (1.34, 6.01),
                (1.49, 5.55),
                (1.63, 4.57),
                (1.78, 3.49),
                (1.93, 3.08),
                (2.03, 2.9),
            ]

        def station(t):
            joint = first + int(t >= 1)
            a = t - int(t >= 1)
            return self.j[joint] * (1.0 - a) + self.j[joint + 1] * a

        start = len(self.v)
        count = 22
        for t, r in reversed(stations):
            if t < 0.22:
                weight = blend(1 if arm else 0, first, (t + 0.16) / 0.36)
            elif t > 1.87:
                weight = blend(first + 1, first + 2, (t - 1.87) / 0.27)
            else:
                weight = blend(first, first + 1, (t - 0.82) / 0.36)
            center = station(t)
            for u in np.linspace(0.0, 1.0, count + 1):
                a = (u - 0.5) * TAU
                if arm:
                    radius = r * (1 + 0.045 * np.clip((0.86 - t) / 0.6, 0, 1))
                    p = center + self.s * radius * np.array([np.cos(a), 0.88 * np.sin(a), 0.0])
                    uv = (0.01 + 0.98 * u, 0.821 + 0.042 * (t + 0.20))
                else:
                    # Widen the outer thigh, keeping the inseam clear.
                    extra = (FIT[self.role][3] - 1) * np.clip((0.8 - t) / 0.48, 0, 1)
                    outer = (1 if center[1] > 0 else -1) * extra
                    p = center + self.s * r * np.array(
                        [(1 + extra) * np.cos(a), 0.883 * (outer + (1 + extra) * np.sin(a)), 0.0]
                    )
                    uv = (0.01 + 0.98 * u, 0.665 + 0.066 * (t + 0.17))
                self.add(p, uv, weight)
        self.sew(start, len(stations), count)
        # Cuffed stage gloves and paired garter ribbons over opaque stockings.
        if arm:
            bands = [(0.33, 5.98, 0.85), (0.39, 5.72, 0.35), (1.78, 3.68, 0.85), (1.90, 3.32, 0.38)]
            if self.role == "kit":
                bands.extend([(1.87, 5.3, 2.0), (1.96, 6.7, 1.85)])
        else:
            bands = [(0.24, 10.25, 0.55), (0.29, 10.07, 0.4)]
        for t, r, depth in bands:
            c = station(t)
            if not arm:
                c[1] += np.sign(c[1]) * self.s * r * 0.883 * (FIT[self.role][3] - 1)
                r *= FIT[self.role][3]
            elif t < 0.5:
                r *= 1.04
            start = len(self.v)
            for k in (-1, 1):
                for u in np.linspace(0, 1, count + 1):
                    a = (u - 0.5) * TAU
                    d = r - k * (0.85 if t > 1.83 and self.role == "kit" else 0)
                    p = c + self.s * np.array([d * np.cos(a), d * 0.9 * np.sin(a), k * depth])
                    self.add(p, swatch(3 if depth < 1.87 else 5), blend(first, first + 1, int(t > 1.0)))
            self.sew(start, 2, count)

    def trim(self):
        # Loops of faceted beads and a scalloped fringe. Offsets spread them
        # around the hips, independently weighted from the satin underlayer.
        num = {"ruby": 26, "pearl": 48, "kit": 29}[self.role]
        for i in range(num):
            a = TAU * i / num
            c = self.trunk(5, a, 0.79)
            length = {
                "ruby": 11 - 5 * np.cos(a),
                "pearl": 15 + 3 * np.cos(6 * a),
                "kit": 6 + 4 * np.sin(a) ** 2,
            }[self.role]
            n = int(length / 2) + 1
            for j in range(n):
                d = j / max(1, n - 1)
                p = c + np.array([2.35 * np.cos(a) * d, 2.8 * np.sin(a) * d, -d * length]) * self.s
                color = (
                    (3 if j == n - 1 else (5 if i % 2 == 0 else 2))
                    if self.role != "pearl"
                    else (7 if j % 2 == 0 else 5)
                )
                self.dot(p, [0.56, 0.56, 1.42], color, blend(0, 0, 0))
        if self.role == "pearl":
            for row in range(3):
                for a in np.linspace(-1.75, 1.75, 35):
                    p = self.trunk(47.4 - 2.0 * row - 5 * np.cos(a), a, 0.81)
                    self.dot(p, 0.83, 7, blend(1, 1, 0))
        if self.role == "kit":
            weight = blend(0, 0, 0)
            p = self.trunk(5.5, 0, 0.65)
            self.dot(p, [1.2, 3.3, 3.3], 3, weight)
            for i in range(8):
                a = i * TAU / 8
                self.dot(p + np.array([0.2, 3.2 * np.cos(a), 3.2 * np.sin(a)]), 0.76, 7, weight)

    def plume(self):
        # Ruby's three curved ostrich-style plumes follow her head, with
        # independently angled vanes and a line of stones on their brooch.
        if self.role != "ruby":
            return
        anchor = self.j[2] + np.array([6.0, 7.4, 17.2]) * self.s
        wt = blend(2, 2, 0)
        for k in (-1, 0, 1):

            def stem(t, k=k):
                return anchor + self.s * np.array(
                    [-9 * t**2, 8 * t + k * 10 * t, 22 * t + 6 * np.sin(t * 2.8) - abs(k) * 4 * t]
                )

            for t in np.linspace(0.02, 0.98, 32):
                self.dot(stem(t), [0.3, 0.33, 0.62], 3, wt)
                length = (0.6 + 3.3 * np.sin(np.pi * t) ** 0.64) * self.s
                for side in (-1, 1):
                    u = stem(t)
                    edge = stem(t + 0.07) + np.array([0.1, side * length, 1.4])
                    c = swatch(5 if k == 0 and side == 1 else 2 if side == 1 else 1)
                    a = self.add(u, c, wt)
                    b = self.add(u + np.array([0.0, 0.0, 0.94]), c, wt)
                    d = self.add(edge, c, wt)
                    self.t.append((a, d, b) if side == 1 else (a, b, d))
        self.dot(anchor, [1.95, 2.13, 2.65], 3, wt)
        self.dot(anchor + [1.36, 0.27, 0.0], 1.45, 7, wt)

    def boot(self, foot):
        # The original ankle joint controls the curved toe and two separate
        # contact pads. Shaft loops blend to the shin above the ankle crease.
        ankle = self.j[foot]
        knee = self.j[foot - 1]
        side = -1 if foot == 8 else 1
        scale = self.s
        count = 28

        def center(z):
            t = np.clip((z - ankle[2]) / (knee[2] - ankle[2]), 0.0, 1.0)
            return (ankle * (1 - t) + knee * t)[:2]

        def weight(z):
            return blend(foot, foot - 1, (z - ankle[2] + 2.8) / 6.0)

        def piece(rows, color, instep=False):
            start = len(self.v)
            for z, dx, rx, ry in rows:
                c = center(z)
                for u in np.linspace(0, 1, count + 1):
                    angle = (u - 0.5) * TAU
                    f = np.cos(angle)
                    # A subtly squared toe, with extra width at the ball.
                    px = dx + rx * np.sign(f) * abs(f) ** 0.86
                    py = ry * np.sin(angle) * (1.0 + 0.14 * f)
                    arch = (
                        np.clip((-f - 0.08) * 1.6, 0.0, 1.0) * max(0.0, min(1.0, (8.0 - z) * 0.27)) * 1.9
                        if instep
                        else 0.0
                    )
                    p = np.array([c[0] + px * scale, c[1] + py * scale, z + arch])
                    uv = swatch(color)
                    if color == 4 and self.role == "kit" and z > 14:
                        uv = swatch(3 if abs(angle) < 0.8 else 4)
                    self.add(p, uv, weight(z))
            self.sew(start, len(rows), count)

        piece([(0, -1.6, 2.8, 2.7), (0.75, -1.6, 2.91, 2.9), (4.6, -1.34, 3.68, 3.9), (5.6, -1.3, 4.1, 3.9)], 6)
        piece([(0, 11.5, 5.54, 3.97), (0.5, 11.5, 5.9, 4.3), (2.32, 11.5, 6.22, 4.55)], 6)
        piece([(1.84, 5.96, 11.82, 4.89), (2.6, 5.96, 12.03, 5.12)], 6, True)
        piece([(2.41, 5.96, 12.08, 5.19), (2.88, 5.96, 12.11, 5.2)], 3, True)
        piece(
            [
                (2.79, 5.96, 11.98, 5.11),
                (4.0, 5.9, 12.0, 5.06),
                (5.35, 5.8, 11.56, 4.94),
                (6.2, 5.16, 10.47, 4.76),
                (6.8, 3.36, 8.35, 4.53),
                (7.94, 1.72, 6.54, 4.29),
                (9.81, 0.78, 5.2, 3.97),
                (11.2, 0.22, 4.49, 3.63),
            ],
            4,
            True,
        )
        top = {"ruby": 21.5, "pearl": 13.4, "kit": 37.4}[self.role]

        def width(z):
            return np.interp(z, [8, 12, 15, 22, 29, 35, 39], [4.9, 4.4, 4.19, 4.97, 6.06, 6.39, 6.15])

        rows = np.linspace(10.0, top, 11)
        piece([(z, 0, width(z), width(z) * 0.89) for z in rows], 4)
        for z in (top, top - 1.64):
            r = width(z) + 0.24
            piece([(z - 0.35, 0, r, 0.89 * r), (z + 0.35, 0, r, 0.89 * r)], 3)
        for z in np.arange(12.0, top - 1.0, 2.5):
            c = center(z)
            self.dot(np.r_[c + [0.48, side * width(z) * 0.9], z], [0.64, 0.49, 0.64], 7, weight(z))
        # Strapped instep with a beveled buckle.
        self.dot(np.r_[ankle[:2] + [5.6, side * 3.3], 7.4], [1.53, 0.61, 1.13], 3, weight(7.4))

    def footwear(self, tex):
        self.boot(8)
        self.boot(14)
        vertices, tri = self.arrays()
        return self.finish(vertices, np.array(self.w), tri, tex)

    def arrays(self):
        positions = np.array(self.v)
        tri = np.array(self.t)
        a, b, c = positions[tri].transpose(1, 0, 2)
        n = np.zeros_like(positions)
        faces = np.cross(c - a, b - a)
        for col in tri.T:
            np.add.at(n, col, faces)
        # Duplicate UVs must still share a shading normal. Otherwise the
        # moving spotlight catches a vertical crease across the bare waist.
        for left, right in self.seams:
            n[left] = n[right] = n[left] + n[right]
        lens = np.linalg.norm(n, axis=1)
        assert np.all(lens > 1.0e-8)
        n /= lens[:, None]
        return np.c_[positions, n, np.array(self.uv)], tri

    def finish(self, vertices, weights, tri, tex):
        x, y = np.rint(vertices[:, 6:].T * 1023).astype(int)
        colors = np.c_[tex[y, x], np.full(len(x), 255)]
        return ("satin_" + self.role + ".png").encode(), vertices, weights, colors, tri

    def make(self, skin, tex):
        self.body()
        for joint in (3, 9):
            self.limb(joint, True)
            self.limb(joint + 3, False)
        self.trim()
        self.plume()
        vertices, tri = self.arrays()
        weights = np.asarray(self.w)
        # Keep the existing articulated fingers in the glove section.
        dominant = skin[2][np.arange(len(skin[1])), skin[2][:, 4:].argmax(1)]
        _, hands, hand_w, _, indices = subset(
            skin, np.isin(dominant, [4, 5, 10, 11]) & (skin[1][:, 2] < self.j[5, 2] + 3.0)
        )
        hands[:, 6:] = swatch(4)
        tri = np.concatenate((tri, len(vertices) + indices))
        vertices = np.concatenate((vertices, hands))
        weights = np.concatenate((weights, hand_w))
        return self.finish(vertices, weights, tri, tex)


def generate(role):
    joints, parts = read(CAST[role])
    texture, finish = atlas(role)
    parts[0] = Sewing(joints, role).make(parts[5], texture)
    parts[1] = Sewing(joints, role).footwear(texture)
    parts[5] = subset(parts[5], parts[5][1][:, 2] >= joints[2, 2] - 1.65)
    return texture, finish, pack(joints, parts)


if __name__ == "__main__":
    for role in CAST:
        texture, finish, rig = generate(role)
        stem = PEOPLE / ("satin_" + role)
        Image.fromarray(texture).save(stem.with_suffix(".png"), optimize=True)
        Image.fromarray(finish).save(stem.with_name(stem.name + "_finish.png"), optimize=True)
        stem.with_suffix(".rig").write_bytes(rig)
        print(f"{role}: {len(rig):,} bytes, opaque RGB stage bikini and weighted costume")
