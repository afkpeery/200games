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


def check_motion(body, pivots, poses):
    """Pose the actual corset loops at all sampled degrees of cue energy."""
    rings, upper = check_closure(body)
    assert rings[0, 0, 2] < pivots[0, 2] - 9.0
    assert rings[-1, 0, 2] > pivots[2, 2] + 2.0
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
    check_motion(parts[0], pivots, poses)
    print(
        f"{role.title()} passed {poses.size // 33:,} covered poses, closed bodice, opaque maps, gloves and boots."
    )


if __name__ == "__main__":
    for artist, motion in zip(wardrobe.CAST, sample()):
        check_artist(artist, motion)
