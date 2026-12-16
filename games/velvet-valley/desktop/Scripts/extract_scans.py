"""Derive game-ready source maps from the repository's CC0 texture archive."""
from io import BytesIO
from pathlib import Path
import zipfile
import argparse
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "ArtSource"
SCANS = dict(Asphalt="asphalt_02", Brick="brick_wall_001", Plaster="grey_plaster", Concrete="concrete_pavement")


def extract(source_zip):
    TARGET.mkdir(exist_ok=True)
    with zipfile.ZipFile(source_zip) as archive:
        for name, source in SCANS.items():
            for channel,kind in (("Diffuse","Color"),("nor_gl","Normal"),("Rough","Rough")):
                path = f"src/assets/pbr/{source}_{channel}.webp"
                image = Image.open(BytesIO(archive.read(path))).convert("RGB")
                if kind == "Normal":
                    red,green,blue = image.split()
                    image = Image.merge("RGB",(red,ImageOps.invert(green),blue))
                elif kind == "Rough":
                    image = image.getchannel("G")
                image.save(TARGET/f"T_{name}_{kind}.png", optimize=True)
                print(name,kind,image.size)


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Path to the CC0 source archive listed in CREDITS.md")
    extract(parser.parse_args().archive)
