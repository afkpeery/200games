"""Verify each payload in the packaged backlot without an Unreal installation."""
import ast
import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
people = ROOT / "Content" / "Backlot" / "People"
cast = {"amir", "rafi", "edie", "sol", "nia", "kit", "lou"}
project = json.loads((ROOT / "LastTake.uproject").read_text())
assert project["EngineAssociation"] == "5.5"
assert project["Modules"][0]["Name"] == "LastTake"
for script in (ROOT / "Scripts").glob("*.py"):
    ast.parse(script.read_text())
for surface in ("Asphalt", "Brick", "Concrete"):
    for channel in ("Color", "Normal", "Rough"):
        data = (ROOT / "ArtSource" / f"T_{surface}_{channel}.png").read_bytes()
        assert data[:8] == b"\x89PNG\r\n\x1a\n"
        assert struct.unpack_from(">II", data, 16) == (1024, 1024)
assert {p.stem for p in people.glob("*.rig")} == cast
maps = set()
triangles = vertices = 0
for actor in sorted(cast):
    with (people / (actor + ".rig")).open("rb") as f:
        assert f.read(4) == b"MRP2"
        pivots = list(struct.iter_unpack("<3f", f.read(180)))
        assert len(pivots) == 15
        for hip in (6, 12):
            assert 20 < math.dist(pivots[hip], pivots[hip+1]) < 70
            assert 20 < math.dist(pivots[hip+1], pivots[hip+2]) < 70
        for section in range(6):
            raw, n, m = struct.unpack("<64sII", f.read(72))
            tex = raw.split(b"\0", 1)[0].decode("ascii")
            assert Path(tex).name == tex
            maps.add(tex)
            assert 0 < n < 65536 and 0 < m < 500000 and m % 3 == 0
            for v in struct.iter_unpack("<8f", f.read(n*32)):
                assert all(math.isfinite(c) for c in v)
            for skin in struct.iter_unpack("<8B", f.read(n*8)):
                assert max(skin[:4]) < 15 and sum(skin[4:]) == 255
            assert len(f.read(n*4)) == n*4
            indices = struct.unpack(f"<{m}H", f.read(m*2))
            assert max(indices) < n
            vertices += n
            triangles += m//3
        assert not f.read(1)
for tex in maps:
    assert (people / tex).read_bytes().startswith((b"\xff\xd8\xff", b"\x89PNG"))
assert {p.name for p in people.iterdir() if p.suffix in (".png", ".jpg")} == maps
print(f"{len(cast)} performers, {vertices:,} vertices, {triangles:,} triangles, "
      f"{len(maps)} cast textures and 9 scan maps verified.")
