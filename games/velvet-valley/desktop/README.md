# Velvet Valley for Unreal Engine 5.5

It's 1977. Meet Frankie outside the Starlight Club, drive a reel to Bell Pictures and help a film crew get to opening night. This standalone C++ desktop prototype opens beside the Palomino, about 195 meters south of the first contact.

## Build and launch

Install Unreal Engine 5.5 with its desktop C++ toolchain and Python 3.10 or later. Use a Windows or Linux machine with a Shader Model 6 GPU and DirectX 12 or Vulkan support. Close any editor session for this project. From this directory, choose the command for your host.

Windows with Epic's default installation

```powershell
py -3 Scripts/build.py --engine "C:\Program Files\Epic Games\UE_5.5"
```

Linux with UE installed under `/opt`

```sh
python3 Scripts/build.py --engine /opt/UE_5.5
```

The engine path is the directory containing `Engine`. Setting `UE_ROOT` also works. The helper compiles `VelvetValleyEditor`, runs the Unreal Python commandlet to import scans and generate material assets, then launches a 1440 × 900 game window. Allow time for shaders to finish compiling. The editor scripting plugins are enabled only on editor targets. All source art is included locally.

For a Development package, append `--package /path/to/output` to the command. This runs Unreal Automation Tool to compile, cook, stage and archive the host build. Use `--dry-run` to inspect the planned commands. The game starts from the empty engine Entry map. The game mode builds the city at play time, so use Play after opening `VelvetValley.uproject` in the editor. Material creation skips assets that already exist. Regenerate affected assets in the editor when changing an authoring script.

## Play

| Keys | Action |
| --- | --- |
| WASD, mouse | Move relative to the camera and look around |
| Left Shift, Space, Left Ctrl | Sprint, jump, crouch |
| F | Enter the Palomino on foot or exit at low speed |
| W / S, A / D, Space | Accelerate or reverse, steer, brake |
| E, then E or Enter | Talk and finish a conversation or chapter |
| 2 | Ask a local for a tip outside their story chapter |
| B | Step through a nearby doorway. Walking through also works. |
| H, then E | Start a side job inside an eligible venue, then pick up cases |
| C, 1–6, Enter | Open the wardrobe, cycle six options and save |
| M | Toggle 97.7 FM, an original electric piano and bass loop |
| P or Esc | Close the current panel, cancel wardrobe changes or pause |
| R, then Enter while paused | Confirm a new story and replace the local save |

The map points north. Pink marks the next contact, green marks the coupe and gold marks available side jobs. A rotating gold diamond appears above the active story contact. Each of the eight chapters pays once. Starting with $250, finish the story with $3,250 before optional jobs. The club, studio, motel and bank offer four extra jobs. Collect three cases inside, leave and travel 100 meters from the doorway within 90 seconds. Finish all four to earn another $4,300. Leaving early or running out of time allows a retry.

The local slot `VelvetValley_1977_v1` stores completed chapters, job flags, cash and confirmed appearance. Car and player positions, running jobs, radio and lighting restart at launch. Browser saves remain separate.

## Scene and movement

* The roughly 620-meter-square district has five roads in each direction, 25 signalized crossings, 15 traffic cars, sidewalk pedestrians, seven walk-in venues and fourteen contacts and hosts. Locations include a curtained stage, a two-story motel, projector rooms, a warehouse of film lamps, a ledger room and a wardrobe rack.
* The Palomino uses a 120 Hz bicycle model for speed-sensitive steering, braking, reversing, road boundaries and vehicle collision checks. The camera recenters after looking around. The body is generated from cross sections with chrome trim, tinted glass, wheel rotation, front-wheel steering and headlights.
* The character controller uses a collision-tested spring arm, sprinting, crouching, jumping and air control. Weighted mesh animation uses 15 joints, leg targets, arm swing, breathing and dialogue gestures. Nearby contacts face the driver. Four driver bodies can be tinted and paired with six paint colors and six driver names.
* Lumen illumination and reflections, virtual shadow maps, temporal super resolution, sky capture, volumetric haze and a changing sunset light the scene. Road, concrete, brick and plaster materials use 1K scanned base color, roughness and normal maps. Separate materials handle skin, glass, enamel, chrome and luminous signage.

This adaptation keeps the web game's chapter order, opening cash, payouts and timed case objectives. The street layout, dialogue, driving physics, radio and side-job framing are adapted for desktop. The compact district uses a single drivable car and preset names. It omits touch controls and the browser combat mode. Character motion and scenery are procedural. The project includes no MetaHuman or motion-capture assets.

## Checks

Run the portable validation with Python, NumPy, Pillow and a C++20-capable g++.

```sh
python3 Tests/verify.py
```

The tests exercise the same C++ story and driving code used in play. They cover all chapters and jobs, replay protection, timeout, departure, saved data validation, steering, braking, road limits and frame-rate independence. They check 12 rig streams, 34 texture maps, gait samples, 12 scan images, Python syntax and build commands. [Asset credits and regeneration instructions](CREDITS.md) explain how to recreate the source data.

Unreal Engine was unavailable in the development environment. Editor compilation, material generation, input, rendering, performance and packaging still require verification on a UE 5.5 host. For a first check, launch, press F and drive north along the opening road. Stop by the club, dismount and speak to Frankie. Confirm $400, walk inside, talk to Mara and complete the $900 job. Save a wardrobe change, restart and verify $1,300 with chapter two active. Check the packaged build for the scanned materials and all character textures.
