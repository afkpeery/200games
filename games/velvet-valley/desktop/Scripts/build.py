"""Compile the desktop target, generate the UE assets, then launch or package."""
from pathlib import Path
import argparse
import os
import subprocess
import sys

PROJECT = Path(__file__).resolve().parents[1] / "VelvetValley.uproject"


def commands(root, host, package):
    engine = Path(root).expanduser().resolve() / "Engine"
    batch = engine / "Build" / "BatchFiles"
    windows = host == "Win64"
    build = batch / ("Build.bat" if windows else "Linux/Build.sh")
    editor = engine / "Binaries" / host / ("UnrealEditor-Cmd.exe" if windows else "UnrealEditor")
    uat = batch / ("RunUAT.bat" if windows else "RunUAT.sh")
    project = str(PROJECT)
    yield [build, "VelvetValleyEditor", host, "Development", "-Project="+project, "-WaitMutex"]
    yield [editor, project, "-run=pythonscript", "-script="+str(PROJECT.parent/"Scripts/materials.py"),
           "-unattended", "-nop4", "-nosplash", "-stdout", "-FullStdOutLogOutput"]
    if package:
        yield [uat, "BuildCookRun", "-project="+project, "-nop4", "-platform="+host,
               "-clientconfig=Development", "-build", "-cook", "-stage", "-pak", "-archive",
               "-archivedirectory="+str(Path(package).expanduser().resolve()), "-unattended"]
    else:
        yield [editor.with_name("UnrealEditor.exe") if windows else editor, project, "-game", "-windowed", "-ResX=1440", "-ResY=900"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", default=os.environ.get("UE_ROOT"))
    parser.add_argument("--package", metavar="OUTPUT_DIR")
    parser.add_argument("--dry-run",action="store_true")
    args=parser.parse_args()
    if not args.engine:
        parser.error("Supply --engine with your UE 5.5 installation root, the folder containing Engine.")
    if sys.platform not in ("win32","linux"):
        parser.error("This build helper targets Windows and Linux.")
    host = "Win64" if sys.platform=="win32" else "Linux"
    for step in commands(args.engine,host,args.package):
        print(subprocess.list2cmdline([str(token) for token in step]),flush=True)
        if not args.dry_run:
            if not step[0].is_file():
                parser.error(f"Missing UE tool {step[0]}")
            subprocess.run([str(token) for token in step], cwd=PROJECT.parent, check=True)


if __name__ == "__main__":
    main()
