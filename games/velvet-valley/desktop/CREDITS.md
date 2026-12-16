# Velvet Valley desktop assets

The district layout, period car, signage, venue dressing and radio are generated in C++. The following source data uses [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## Set surfaces

[Poly Haven](https://polyhaven.com/license) supplied the original texture scans.

* [Asphalt 02](https://polyhaven.com/a/asphalt_02) by Rob Tuytel
* [Brick Wall 001](https://polyhaven.com/a/brick_wall_001) by Dimitrios Savva and Rob Tuytel
* [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) by Charlotte Baglioni
* [Grey Plaster](https://polyhaven.com/a/grey_plaster) by Rob Tuytel

The desktop project uses 1K PNG color, DirectX normal and roughness maps. The conversion flips the green channel of the OpenGL normals.

## People

The [MakeHuman Community base data](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data) and [CC0 system asset pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) include the base mesh, morphs, rig weights, clothing, footwear, hair, eyebrows, eyes and skin maps. Contributors include Data Collection AB, Joel Palmius, Jonas Hauquier and Manuel Bastioni. The clothed figures were fitted and triangulated, then converted to MRP2 mesh streams with up to four weighted joints per vertex. Textures are encoded as PNG or JPEG. Only the CC0 data is included.

The three Satin Room stage variants use the bundled founder, edie and nia joint frames and selected head and hand data. They share hair and face textures with the corresponding original rigs. `Scripts/stage_wardrobe.py` generates the individually fitted figures, two-piece costumes, boots, opaque RGB color atlases and matching `*_finish.png` maps. The `M_SatinStage` material uses these maps to give the skin, satin, stockings and metallic trim different highlights.

## Recreating the source assets

The [pinned Aftermarket source archive](https://github.com/afkpeery/200games/blob/eaf6fdf78c1e44fce84485c9923fae7301e22365/games/aftermarket/aftermarket-source.zip) contains the processed CC0 data. To recreate the included files, run the commands below with Python 3, NumPy and Pillow with WebP support. Adjust the archive path if necessary.

```sh
python3 Scripts/extract_people.py --archive /path/to/aftermarket-source.zip
python3 Scripts/extract_scans.py /path/to/aftermarket-source.zip
python3 Scripts/stage_wardrobe.py
```

The standard game build uses the checked-in results. Unreal Engine and its basic meshes ship separately under Epic's license.
