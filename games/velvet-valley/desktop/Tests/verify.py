"""Run checks that do not depend on Unreal Engine. Requires Python, NumPy, Pillow and g++."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"Scripts"))
from build import commands
from extract_scans import SCANS

descriptor=json.loads((ROOT/"VelvetValley.uproject").read_text())
assert descriptor["EngineAssociation"]=="5.5"
assert descriptor["Modules"][0]["Name"]=="VelvetValley"
for host in ("Win64","Linux"):
    compile_step, material_step, package_step = list(commands(ROOT,host,ROOT/"Saved/TestStage"))
    assert compile_step[1:3]==["VelvetValleyEditor",host]
    assert material_step[1].endswith(".uproject")
    assert "-platform="+host in package_step and "-cook" in package_step
for kind in SCANS:
    for channel in ["Color","Normal","Rough"]:
        file=ROOT/"ArtSource"/f"T_{kind}_{channel}.png"
        with Image.open(file) as image:
            assert image.size==(1024,1024) and image.mode==("L" if channel=="Rough" else "RGB")
            image.verify()
for script in (ROOT/"Scripts").glob("*.py"):
    compile(script.read_text(),str(script),"exec")
subprocess.run([sys.executable, str(ROOT/"Scripts/extract_people.py"),"--check"],check=True)
subprocess.run([sys.executable,str(ROOT/"Tests/performers.py")],check=True)
subprocess.run([sys.executable,str(ROOT/"Tests/wardrobe.py")],check=True)
with tempfile.TemporaryDirectory() as tmp:
    for suite in ("story","satin","solo","locomotion"):
        executable=str(Path(tmp)/suite)
        subprocess.run(["g++","-std=c++20","-Wall","-Wextra","-Werror","-pedantic",str(ROOT/"Tests"/(suite+".cpp")),"-o",executable],check=True)
        subprocess.run([executable],check=True)
print("Desktop source checks passed. Editor, packaging, rendering and input require UE 5.5.")
