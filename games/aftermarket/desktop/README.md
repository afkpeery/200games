# Aftermarket for Unreal Engine 5.5

This branch contains a native first-person desktop version of Meridian. The existing web release is still at the parent path. The native project builds the district at runtime on the engine Entry map. No binary project map or browser runtime is required.

## Build status

The environment used to write this branch had a C++ compiler but no Unreal Editor, Unreal Build Tool or licensed Unreal installation. The portable economy tests, source checks and data validation passed. Compilation against UE headers, Unreal's Python material import, lighting, frame rate, collision, editor play and package startup still require verification on an engine-equipped machine. This is a source project, with no prebuilt executable.

## Launch

Use Unreal Engine 5.5 with the corresponding C++ build toolchain and Python 3. Run this from the directory containing Aftermarket.uproject. The engine root is the folder that contains the Engine directory.

Windows example

```powershell
py Scripts/build.py --engine "C:/Program Files/Epic Games/UE_5.5"
```

Linux example

```bash
python3 Scripts/build.py --engine "$HOME/UnrealEngine-5.5"
```

The helper builds AftermarketEditor, runs Scripts/materials.py with the editor Python plugin, then launches the game. Shader compilation can take time on first launch. Generated material and texture packages are local build outputs under Content/Materials and Content/Scans. Subsequent runs reuse them. Run with `--package /path/to/output` for a native Development package, or `--dry-run` to inspect commands. A supported DX12 or Vulkan SM6 graphics device is needed for the configured Lumen and virtual shadow features.

## Play

Use WASD and the mouse. Hold Shift to run or C to crouch. Press Space to jump. Approach Nia at the starting point and press E. Select 1 for her delivery or 2 to decline. Follow the destination indicator to the Foundry and approach the counter. E opens and closes conversations. Use 1 and 2 for offers. N closes the day when outside dialogue. T changes rain, which also cycles automatically. R starts over after the final outcome. The ledger saves after each accepted action in the local Unreal save slot Aftermarket_Meridian_v1. Position and weather reset on launch.

Aim for $12,000 after twelve closes, starting with $0, 50 reputation and zero heat. The Foundry pays $725 on day one. The nightly investment settles when the market closes. Get a forecast before committing capital. A unit purchased at the auction house earns $350 per close. Reaching 100 heat immediately ends a run.

The street has eight walk-in businesses, four staffed counters and eight neighbors. Cars yield to pedestrians in their lane. Directional sunlight changes over time, with volumetric fog, lit shop signs, headlights and wet asphalt. The surface generator uses scanned material maps and the character importer animates weighted poses, a walking cycle and conversation gestures.

## Differences from the web game

The desktop project uses its own save format and a smaller district. It keeps the opening balance, initial meters, timing, wealth target, one-point neighbor rewards, Foundry work and initial bank terms. It simplifies bank interest and repayment, daily venture settlement, rentals, closing outcomes and navigation. The browser game's seeded deal negotiation, event deck, upper floors, tram, apartment furnishing editor, phone, audio, legacy council and touch UI are outside this native version. The rigs are derived from the existing MakeHuman data. The project does not include MetaHuman, motion-capture clips or a guarantee of photorealistic output.

## Checks and provenance

Run `python3 Tests/verify.py` with Python, NumPy, Pillow and g++ installed. The test compiles and executes the portable native ledger. It checks character streams and maps, sampled leg trajectories, scans, Python syntax and command construction. It does not invoke Unreal.

For editor verification, start a new run and confirm Nia and the Foundry sign appear. Accept the delivery, approach Mara, check reputation becomes 51, take a shift and confirm a second shift is unavailable. Fund a venture, close day one and reopen the game to confirm persistence. Check the other seven destinations, clear and rainy weather, crouching and a jump. In a packaged build verify the resident textures and material overrides load and UFS includes Meridian/People.

The CC0 sources and author credits are in [the parent notices](../THIRD-PARTY-NOTICES.txt). Scripts/extract_people.py converts twelve clothed rigs and their texture data from the parent source ZIP. Scripts/extract_scans.py converts three Poly Haven material sets to PNG and reverses the OpenGL normal map green channel for Unreal. These are reproducibility tools. Their output is committed, so the standard editor build does not require NumPy, Pillow or external downloads. No Epic SDK binaries, commercial assets or engine content have been copied into this project.
