"""Sample the production choreography against checked-in rigs without Unreal.

Requires NumPy and a C++20 compiler, the same tools as Tests/verify.py.
"""
from pathlib import Path
import subprocess
import tempfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
PEOPLE = ROOT / "Content/Valley/People"
SHOWS = [("Ruby", "satin_ruby", 96), ("Pearl", "satin_pearl", 116), ("Kit", "satin_kit", 124)]


def sample():
    # Only the C++ target generator is engine independent. Compile that exact
    # namespace, leaving UE component creation and skinning for an editor test.
    cpp = (ROOT / "Source/VelvetValley/ValleyPeople.cpp").read_text()
    start = cpp.index("namespace ValleyDance")
    end = cpp.index("\n}", start) + 2
    driver = """
#include <cmath>
#include <iostream>
#include "Satin.h"
""" + cpp[start:end] + """
int main()
{
    std::cout.precision(15);
    for (int artist=0; artist<3; ++artist)
    {
        std::cout << ValleyDance::Tempo[artist] << ' ';
        for (int energy=0; energy<=4; ++energy)
            for (int frame=0; frame<=512; ++frame)
            {
                const double seconds = (frame/64.)*60./ValleyDance::Tempo[artist];
                const auto p = ValleyDance::Sample(seconds,artist,energy*.25);
                for (double x : {p.Shift,p.Drop,p.Twist,p.Tilt,p.Lean,p.Look,p.Nod})
                    std::cout << x << ' ';
                for (const auto& l : p.Sides)
                    for (double x : {l.Step,l.Out,l.Lift,l.Toe,l.Turn,l.Forward,l.Lateral,l.High,
                                     l.Reach,l.Wrist,l.FanTilt,l.Spread,l.FanYaw})
                        std::cout << x << ' ';
            }
    }
}
"""
    with tempfile.TemporaryDirectory() as folder:
        exe = str(Path(folder) / "choreography")
        subprocess.run(["g++", "-std=c++20", "-Wall", "-Wextra", "-Werror", "-pedantic",
                        "-I", str(ROOT/"Source/VelvetValley"), "-x", "c++", "-", "-o", exe], input=driver, text=True, check=True)
        output = subprocess.check_output([exe], text=True)
    rows = np.fromstring(output, sep=" ").reshape(3, -1)
    assert list(rows[:, 0]) == [show[2] for show in SHOWS]
    return rows[:, 1:].reshape(3, 5, 513, 33)


def check(artist, frames):
    title, rig, bpm = SHOWS[artist]
    with (PEOPLE / f"{rig}.rig").open("rb") as stream:
        assert stream.read(4) == b"MRP2"
        pivots = np.frombuffer(stream.read(180), "<f4").reshape(15, 3)
    assert np.isfinite(frames).all()
    assert np.allclose(frames[:, 0], frames[:, -1]), "eight-count loop has a seam"
    assert not np.allclose(frames[0], frames[-1]), "energy must affect the motion"
    # Both soles are never off the ground at once. Weight moves over the support.
    assert np.allclose(frames[..., 9] * frames[..., 22], 0.)
    flat = frames.reshape(-1, 33)
    shift, drop, twist = flat[:, :3].T
    yaw = np.radians(twist*.32)
    for side, hip in enumerate((6, 12)):
        sign = side*2 - 1
        limb = flat[:, 7+13*side:20+13*side]
        ankle = pivots[hip+2] + limb[:, :3]
        dx, dy, _ = pivots[hip] - pivots[0]
        start = np.column_stack([pivots[0, 0] + dx*np.cos(yaw) - dy*np.sin(yaw),
                                shift + dx*np.sin(yaw) + dy*np.cos(yaw), pivots[hip, 2] - drop])
        distance = np.linalg.norm(ankle-start, axis=1)
        upper, lower = np.linalg.norm(np.diff(pivots[hip:hip+3], axis=0), axis=1)
        assert np.all(distance < upper+lower-.01) and np.all(distance > abs(upper-lower)+.01)
        assert np.all(limb[:, 2] >= 0.) and np.all(shift*sign*limb[:, 2] <= 1.e-7)
        assert np.allclose(limb[limb[:, 2]==0, :5], 0.), "planted feet must stay fixed"
        arm = limb[:, 5:8]
        assert np.all(arm[:, 1]*sign > 0)
        arm = arm/np.linalg.norm(arm, axis=1)[:, None]
        pole = [-.59, sign*.7, -1.]
        assert np.linalg.norm(np.cross(arm,pole), axis=1).min() > .45, "unstable elbow"
        assert limb[:, 8].min() > .5 and limb[:, 8].max() < 1.
        # Bound shoulder-relative wrist travel to catch a pole flip or abrupt
        # change of lead arm across an otherwise valid series of reaches.
        lengths = np.linalg.norm(np.diff(pivots[hip-3:hip], axis=0), axis=1)
        wrist = (arm * limb[:, 8:9]*sum(lengths)).reshape(5, 513, 3)
        speed = np.linalg.norm(np.diff(wrist, axis=1), axis=-1) * (64*bpm/60)
        assert speed.max() < 550, f"{title} wrist reached {speed.max()} cm/s"
        if artist == 0:
            assert limb[:, 11].min() >= 18 and limb[:, 11].max() > 72
            assert np.min(limb[:, 10]*sign) < 28. and np.max(limb[:, 10]*sign) > 90.
        elif artist == 1:
            assert limb[:, 0].min() < -15. and limb[:, 0].max() > 25.
        else:
            assert arm[:, 2].max() > .7 and arm[:, 2].min() < -.7
            assert np.abs(limb[:, 1]).max() > 17
    print(f"{title} at {bpm} BPM passed 2,565 poses with planted feet and reachable targets.")


if __name__ == "__main__":
    for index, timeline in enumerate(sample()):
        check(index, timeline)
