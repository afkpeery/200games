"""Bake CC0 VelvetValley characters into little-endian procedural mesh streams.

Run with Python 3, NumPy and Pillow (WebP enabled). See CREDITS.md for the source archive. The game loads the checked-in results directly.
"""
import argparse
import io
import json
from pathlib import Path
import struct
import zipfile

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "Content/Valley/People"
SRC = "src/assets/people/"
HEIGHTS = dict(nia=169, sol=176, edie=163, rafi=187, kit=165, lou=179,
               bea=171, amir=182, founder=174, banker=181, shark=177, courier=171)
PARENTS = [-1, 0, 1, 1, 3, 4, 0, 6, 7, 1, 9, 10, 0, 12, 13]


def rest_matrices(joints):
    """Reproduce the XYZ bone rotations in src/people.js before axis conversion."""
    angles = np.zeros_like(joints)
    for first, side in [(3, 1), (9, -1)]:
        angles[first:first+6, 2] = np.array([-.47, -.07, .16, -.09, 0, .09])*side
        angles[first+1, 0] = .49
    bones = []
    for i, (x, _, z) in enumerate(angles):
        cx, cz = np.cos(x), np.cos(z)
        sx, sz = np.sin(x), np.sin(z)
        m = np.eye(4)
        m[:3, :3] = [[cz, -sz, 0], [cx*sz, cx*cz, -sx], [sx*sz, sx*cz, cx]]
        m[:3, 3] = joints[i] - m[:3, :3] @ joints[i]
        bones.append(m if i == 0 else bones[PARENTS[i]] @ m)
    return np.array(bones)


def write_texture(archive, key, converted):
    if key not in converted:
        image = Image.open(io.BytesIO(archive.read(SRC + key + ".webp"))).convert("RGBA")
        # Preserve cutouts on brows, fabric and hair. Use JPEG on opaque surfaces.
        ext = ".png" if image.getextrema()[3][0] < 255 else ".jpg"
        path = OUT / (key + ext)
        if ext == ".png":
            image.save(path)
        else:
            image.convert("RGB").save(path, quality=94, subsampling=0)
        converted[key] = path.name, np.asarray(image)
    return converted[key]


def bake(archive, name, converted):
    src = io.BytesIO(archive.read(SRC + name + ".bin"))
    header = json.loads(src.readline())
    joints = np.array(header["joints"], float)
    bones = rest_matrices(joints)
    # Three.js +Z forward, +Y up, +X actor left -> UE +X forward, +Z up.
    scale = HEIGHTS[name] / (joints[2, 1] + .26)

    def convert(v):
        return v[..., [2, 0, 1]] * [scale, -scale, scale]

    data = io.BytesIO()
    assert len(header["parts"]) == 6
    data.write(b"MRP2")
    for joint in range(len(bones)):
        pivot = bones[joint] @ np.r_[joints[joint], 1.]
        data.write(struct.pack("<3f", *convert(pivot[:3])))

    def read(dtype, count, stride):
        raw = src.read(np.dtype(dtype).itemsize * count * stride)
        return np.frombuffer(raw, dtype).reshape(count, stride)

    for key, n, size in header["parts"]:
        assert 0 < n < 65536 and size % 3 == 0 and 0 < size < 500000
        v = read("<i2", n, 3) / 10000.
        uv = read("<i2", n, 2) / 10000.
        uv[:, 1] = 1 - uv[:, 1]
        ids = read("u1", n, 4)
        weights = read("u1", n, 4).astype(float)
        assert np.all(weights.sum(1) > 0) and ids.max() < len(bones)
        weights /= weights.sum(1, keepdims=True)
        triangles = read("<u2", size//3, 3)
        assert triangles.max() < n
        matrices = np.einsum("ij,ijkl->ikl", weights, bones[ids])
        positions = convert(np.einsum("ijk,ik->ij", matrices[:, :3, :3], v) + matrices[:, :3, 3])
        a, b, c = positions[triangles].transpose(1, 0, 2)
        normals = np.zeros_like(positions)
        # The handedness change reverses the mathematical cross product.
        face = np.cross(c-a, b-a)
        for corner in triangles.T:
            np.add.at(normals, corner, face)
        lengths = np.linalg.norm(normals, axis=1)
        normals[lengths < 1.e-8] = [0., 0., 1.]
        normals /= np.linalg.norm(normals, axis=1)[:, None]
        assert np.isfinite(positions).all() and np.abs(positions).max() < 230
        assert np.isfinite(normals).all()
        filename, pixels = write_texture(archive, key, converted)
        y, x = pixels.shape[:2]
        texel = np.rint(uv.clip(0., 1.) * [x-1, y-1]).astype(int)
        sampled = pixels[texel[:, 1], texel[:, 0]]
        # Byte influences sum to exactly 255 for the runtime blend.
        quantized = np.rint(weights * 255.).astype(int)
        quantized[np.arange(n), weights.argmax(1)] += 255 - quantized.sum(1)
        assert quantized.min() >= 0 and quantized.max() <= 255
        data.write(struct.pack("<64sII", filename.encode("ascii"), n, size))
        data.write(np.c_[positions, normals, uv].astype("<f4").tobytes())
        data.write(np.c_[ids, quantized].astype("u1").tobytes())
        data.write(sampled.tobytes())
        data.write(triangles.tobytes())
    assert not src.read(1)
    (OUT / (name + ".rig")).write_bytes(data.getvalue())


def verify():
    """Round-trip the actual packed files, including reach throughout a 115 cm/s stride."""
    mapped = set()
    total = 0
    for name in HEIGHTS:
        src = io.BytesIO((OUT / (name + ".rig")).read_bytes())
        assert src.read(4) == b"MRP2"
        pivots = np.frombuffer(src.read(180), "<f4").reshape(15, 3)
        assert np.isfinite(pivots).all()
        weights = np.zeros(15)
        for section in range(6):
            raw, n, size = struct.unpack("<64sII", src.read(72))
            key = raw.rstrip(b"\0").decode("ascii")
            assert Path(key).name == key and 0 < n < 65536 and size % 3 == 0
            if key not in mapped:
                with Image.open(OUT / key) as image:
                    image.load()
                mapped.add(key)
            verts = np.frombuffer(src.read(32*n), "<f4").reshape(n, 8)
            assert np.isfinite(verts).all() and np.allclose(np.linalg.norm(verts[:,3:6],axis=1),1.)
            if section == 1:
                assert abs(verts[:,2].min()) < 1.
            skin = np.frombuffer(src.read(8*n), "u1").reshape(n, 8)
            assert skin[:,:4].max() < 15 and np.all(skin[:,4:].sum(axis=1) == 255)
            np.add.at(weights, skin[:,:4], skin[:,4:])
            assert len(src.read(4*n)) == 4*n
            indices = np.frombuffer(src.read(size*2), "<u2")
            assert len(indices) == size and indices.max() < n
            total += size//3
        assert np.all(weights > 0), (name, weights)
        assert not src.read()
        phase = np.arange(128) / 128.
        u = np.maximum(0., 2*phase-1.)
        dx = 55*np.where(phase <= .5, .5-2*phase, u*u*(3-2*u)+u*(1-u)*(2*u-1)-.5)
        dz = 11*np.sin(np.pi*u)**2
        assert np.allclose(np.diff(dx[:65])*128*115/110, -115)
        assert np.allclose(dz[:65], 0.)
        for i in [6,12]:
            hip, knee, ankle = pivots[i:i+3][:,[0,2]]
            a, b = np.linalg.norm(knee-hip), np.linalg.norm(ankle-knee)
            pelvis_drop = 1.5 + 5.7*np.cos(phase*2*np.pi)**2
            reach = np.hypot(dx+ankle[0]-hip[0],dz+ankle[1]-hip[1]+pelvis_drop)
            assert reach.min() > abs(a-b) and reach.max() < a+b, name
    print(f"Verified {len(HEIGHTS)} rigs, {total} triangles, {len(mapped)} maps and 128 gait phases per leg.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate checked-in files only")
    parser.add_argument("--archive",type=Path)
    args=parser.parse_args()
    if not args.check:
        if not args.archive:
            parser.error("Specify --archive with the source listed in CREDITS.md")
        OUT.mkdir(parents=True, exist_ok=True)
        textures = {}
        with zipfile.ZipFile(args.archive) as source:
            for resident in HEIGHTS:
                bake(source, resident, textures)
    verify()
