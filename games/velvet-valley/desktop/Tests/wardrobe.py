"""Check the packed stage-cast clothing, closures and motion without Unreal."""

import sys
from pathlib import Path

import numpy as np
from performers import sample
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "Scripts"))
import stage_wardrobe as wardrobe


def rotation(pitch, yaw, roll):
    """Unreal's left-handed rotator in column-vector form."""
    p, y, r = np.deg2rad([pitch, yaw, roll])
    cp, cy, cr = np.cos([p, y, r])
    sp, sy, sr = np.sin([p, y, r])
    return np.array(
        [
            [cp * cy, sr * sp * cy - cr * sy, -(cr * sp * cy + sr * sy)],
            [cp * sy, sr * sp * sy + cr * cy, sr * cy - cr * sp * sy],
            [sp, -sr * cp, cr * cp],
        ]
    ).transpose(2, 0, 1)


def check_closure(body):
    """Weld the duplicate UV seam, then check for a closed, oriented shell."""
    _, vertices, weights, _, faces = body
    rows, cols = wardrobe.RINGS, wardrobe.PANELS
    n = rows * (cols + 1)
    rings = vertices[:n, :3].reshape(rows, cols + 1, 3)
    skin = weights[:n].reshape(rows, cols + 1, 8)
    assert np.allclose(rings[:, 0], rings[:, -1], atol=1.0e-5)
    normals = vertices[:n, 3:6].reshape(rows, cols + 1, 3)
    assert np.array_equal(normals[:, 0], normals[:, -1])
    assert np.all(skin == skin[:, :1])
    assert np.all(skin[:, :, :4] == [0, 1, 0, 0])
    assert np.all(skin[:, :, 6:] == 0)
    assert np.allclose(rings[:, :, 2], rings[:, :1, 2])
    assert np.all(np.diff(rings[:, 0, 2]) > 0.0)
    seam = np.arange(n + 2)
    seam[cols : n : cols + 1] -= cols
    triangles = seam[faces[: 2 * rows * cols]]
    edges = np.concatenate([triangles[:, [i, (i + 1) % 3]] for i in range(3)])
    directed = {tuple(x) for x in edges}
    assert len(directed) == len(edges)
    assert all((b, a) in directed for a, b in directed)
    return rings[:, :-1], skin[:, 0, 5].astype(float) / 255.0


def check_costume(role, body, pivots):
    """Check the cut on the actual maps, including the underside of the briefs."""
    stem = wardrobe.PEOPLE / ("satin_" + role)
    with Image.open(stem.with_suffix(".png")) as base, Image.open(
        stem.with_name(stem.name + "_finish.png")
    ) as mask:
        assert mask.mode == "RGB" and mask.size == base.size == (1024, 1024)
        color = np.asarray(base)
        finish = np.asarray(mask, dtype=float) / 255
    # Decode the RGB finish the same way as a color texture sampler.
    finish = np.where(finish <= 0.04045, finish / 12.92, ((finish + 0.055) / 1.055) ** 2.4)
    metal, roughness, override = finish.transpose(2, 0, 1)
    skin = (metal == 0) & (roughness > 0.5) & (override == 1)
    v = (np.arange(1024) + 0.5) / 1024
    h = 59 - (v - 0.012) * 71 / 0.628
    waist = (h >= 13) & (h <= 27)
    upper = (h >= 31) & (h <= 44)
    lower = (h >= -12) & (h <= 8)
    # Require uninterrupted coverage across all angles and both sides of
    # the UV seam, including dark opaque stocking inserts at the leg cuts.
    assert not skin[lower | upper].any()
    assert (metal[upper] > 0.04).all()
    assert skin[waist].all() and skin[(v > 0.822) & (v < 0.841)].all()
    assert skin[(h > 48) & (h < 54), 512].all()
    assert np.allclose(np.median(color[waist], axis=(0, 1)), wardrobe.complexion(role), atol=2)
    # Both pieces carry the artist's identifying color, with contrasting trim.
    for rows in (upper, (h >= 5) & (h <= 8)):
        assert (metal[rows] > 0.5).any()
        r, g, b = np.median(color[rows], axis=(0, 1))
        if role == "ruby":
            assert r > max(g, b) + 50
        elif role == "pearl":
            assert min(r, g, b) > 135
        else:
            assert b > max(r, g) + 40

    rows, cols = wardrobe.RINGS, wardrobe.PANELS + 1
    vertices = body[1]
    rings = vertices[: rows * cols].reshape(rows, cols, 8)
    scale = (pivots[2, 2] - pivots[0, 2]) / 56
    heights = (rings[:, :, 2] - pivots[0, 2]) / scale
    # Since each side triangle interpolates these UVs affinely, the tested
    # fabric rows stay attached to their anatomical stations during skinning.
    assert np.allclose(heights, 59 - (rings[:, :, 7] - 0.012) * 71 / 0.628, atol=2e-5)
    assert vertices[rows * cols, 7] == rings[0, 0, 7]
    assert vertices[rows * cols + 1, 7] == rings[-1, 0, 7]
    widths = np.ptp(rings[:, :, 1], axis=1) / scale
    hips, waistline, chest = np.interp([2, 20, 40], heights[:, 0], widths)
    assert hips > 38 and hips > 1.45 * waistline
    assert chest > 31 and chest > 1.18 * waistline


def check_motion(body, pivots, poses):
    """Pose the fitted torso loops at all sampled degrees of cue energy."""
    rings, upper = check_closure(body)
    assert rings[0, 0, 2] < pivots[0, 2] - 9.0
    assert rings[-1, 0, 2] > pivots[2, 2] + 2.0
    # Track the central 10 cm of the visible midriff throughout the dance.
    scale = (pivots[2, 2] - pivots[0, 2]) / 56
    heights = (rings[:, 0, 2] - pivots[0, 2]) / scale
    lower, upper_edge = np.searchsorted(heights, [14, 25])
    for batch in np.array_split(poses.reshape(-1, 33), 41):
        side, drop, twist, tilt, lean = batch[:, :5].T
        zeros = np.zeros_like(side)
        hips = rotation(zeros, twist * 0.32, zeros)
        chest = rotation(lean, twist, tilt)
        root = pivots[0] + np.column_stack((zeros, side, -drop))
        spine = root + hips @ (pivots[1] - pivots[0])
        low = (rings - pivots[0]) @ hips[:, None].transpose(0, 1, 3, 2) + root[:, None, None]
        high = (rings - pivots[1]) @ chest[:, None].transpose(0, 1, 3, 2) + spine[:, None, None]
        garment = low + (high - low) * upper[None, :, None, None]
        # Every longitudinal seam travels upward and each loop still encloses
        # an area. This catches a flipped joint or an inverted blend at the waist.
        assert np.diff(garment[..., 2], axis=1).min() > 0.65
        assert np.min(garment[:, upper_edge, :, 2] - garment[:, lower, :, 2]) > 8.0
        x, y = garment[..., 0], garment[..., 1]
        area = 0.5 * np.sum(x * np.roll(y, -1, -1) - y * np.roll(x, -1, -1), axis=-1)
        assert area.min() > 32.0
        assert area[:, 6:32].min() > 260.0


def check_artist(role, poses):
    model = "satin_" + role
    pivots, parts = wardrobe.read(model)
    base, _ = wardrobe.read(wardrobe.CAST[role])
    assert np.array_equal(pivots, base)
    for section, (key, vertices, weights, colors, faces) in enumerate(parts):
        assert np.isfinite(vertices).all()
        assert np.allclose(np.linalg.norm(vertices[:, 3:6], axis=1), 1.0)
        assert weights[:, :4].max() < 15
        assert np.all(weights[:, 4:].sum(axis=1) == 255)
        assert 0 < len(vertices) < 65536 and faces.max() < len(vertices)
        assert 0 < faces.size < 500000
        with Image.open(wardrobe.PEOPLE / key.decode().rstrip("\0")) as atlas:
            if section < 2:
                assert key.rstrip(b"\0") == (model + ".png").encode()
                assert atlas.size == (1024, 1024) and atlas.mode == "RGB"
                assert np.all(colors[:, 3] == 255)
                assert np.all((vertices[:, 6:] >= 0.0) & (vertices[:, 6:] <= 1.0))
                x, y = np.rint(vertices[:, 6:].T * 1023).astype(int)
                assert np.array_equal(np.asarray(atlas)[y, x], colors[:, :3])
        if section == 0:
            for joint in [5, 11]:
                # Preserve individual finger articulation in the glove material.
                assert np.count_nonzero((weights[:, :4] == joint) & (weights[:, 4:] >= 220)) > 1400
        if section == 1:
            assert vertices[:, 2].min() == 0.0
        if section == 5:
            # The body beneath the garment is not present in the stage asset.
            assert vertices[:, 2].min() > pivots[2, 2] - 1.66
    check_costume(role, parts[0], pivots)
    check_motion(parts[0], pivots, poses)
    print(
        f"{role.title()} passed {poses.size // 33:,} poses, opaque two-piece costume, matte midriff, gloves and boots."
    )


if __name__ == "__main__":
    for artist, motion in zip(wardrobe.CAST, sample()):
        check_artist(artist, motion)
