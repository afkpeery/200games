# Last Take · Unreal Engine 5.5

Run from the stunt enforcer through five film sets, or leave the chase to help the crew between takes. This standalone desktop prototype includes the C++ game, seven clothed performers, scan textures, material generators and portable tests. It uses its own local saves. Browser scores and jobs stay separate.

## Launch

Install Unreal Engine 5.5 and its C++ build toolchain for Windows or Linux, plus Python 3.10 or later. The renderer targets a desktop GPU supporting DirectX 12 or Vulkan with Shader Model 6. Close any editor session for this project. From this directory, run one of the following commands.

On Windows with the standard Epic Games installation

```powershell
py -3 Scripts/build.py --engine "C:\Program Files\Epic Games\UE_5.5"
```

On Linux with the engine installed under `/opt`

```sh
python3 Scripts/build.py --engine /opt/UE_5.5
```

The engine path is the directory containing `Engine`. You can set `UE_ROOT` instead of passing `--engine`. The helper builds `LastTakeEditor`, runs Unreal's Python commandlet to import the surface scans and generate the materials, then starts a 1440 × 900 game window. The first launch can take time while shaders compile. PythonScriptPlugin and EditorScriptingUtilities run only on the editor target.

For a distributable Development build on the host platform, add `--package /path/to/output`. This calls Unreal Automation Tool to build, cook, stage, pack and archive the game. Use `--dry-run` to print the planned commands. Keep [the asset credits](CREDITS.md) with a distribution.

After generation, open `LastTake.uproject` to work in the editor. Start Play to see the backlot. The game mode populates the empty engine Entry map at runtime. The generated `Content/Materials` and `Content/Scans` directories are local build products. Generation preserves existing materials, so changes to a generator require regenerating the affected material through the editor.

## Controls

| Context | Keys | Action |
| --- | --- | --- |
| Main menu | Enter / Y / B | Endless chase / daily route / walk the backlot |
| Chase | A / D | Shift one lane left or right |
| Chase | Left / Right arrows | Commit to the indicated turn when the turn card appears |
| Chase | Space or Up / C or Down | Jump / slide |
| Backlot | WASD, mouse or Left / Right | Move, look or turn |
| Backlot | Left Shift, Space, C | Sprint, jump onto cases, crouch or skid while sprinting |
| Backlot | E, then 1 / 2 / 3 | Talk, then accept or hand over a job / hear a tip / leave |
| During play | P, Tab | Pause or resume, return to the main menu |
| Paused chase or result screen | R | Retry the current mode |
| Any screen | H, M | Toggle reduced camera motion and effects, mute or unmute cues |
| Main menu | Q | Quit |

## How a take works

Follow the CDs for a clear path. A CD is worth 5 points and an airborne VHS tape is worth 25. Jump stands, cables and gaps. Slide under booms, scaffold decks and hanging rigging. Change lanes around dollies, breakaway walls and fire jets. The enforcer closes in after a stumble and drifts back during clean running. Falling through a gap or missing a turn ends the take immediately.

The red magnet pulls in nearby items for eight seconds. The blue boost grants five seconds of speed and hazard protection. You still have to take corners. Violet doubles distance and pickup points for ten seconds. Earn extra points for 18 CDs, three tapes and five clean stunts. Records rank by distance, then points.

A daily course uses the New York production date, the browser's seed function and its first-turn convention. The native obstacle layout and scoring are local. Each day has its own five-entry table. Endless mode keeps a separate top five.

The walking route spans 100 m from the saloon to the rooftop. Amber markers identify available crew, teal marks your destination and grey marks completed calls. Finish one delivery at a time. The current assignment and completed calls persist between visits. Crew work never changes a ranked run.

## Rendering and movement

* The procedural route changes from timber storefronts to a rain-slick noir alley, a spaceship corridor, a castle and a studio roof. Instanced scenery rebuilds as the chase enters each ten-meter tile. A separate pass animates moving obstacles and pickups.
* The renderer enables Lumen lighting and reflections, virtual shadow maps, temporal super resolution, sky capture and volumetric fog. Set-specific light colors and exposure changes distinguish locations. Asphalt, brick and concrete use world-position UVs with base color, normal and roughness maps.
* `TakeCast.cpp` reads the included MRP2 streams and skins six mesh sections per actor with up to four bone weights per vertex. Joint targets drive runs, tucks, slides, head movement and gestures. Crew turn toward the player. Animation and sound cues are procedural.
* `Chase.h` and `Lot.h` run the same simulation in the game and portable tests at 120 steps per second. The backlot supports momentum, midair steering, buffered jumps, a short grace period after leaving a ledge, landing on equipment cases and collision with crew.

## Verify

From this directory on a machine with Python and a C++20 compiler

```sh
python3 Tests/content.py
g++ -std=c++20 -Wall -Wextra -Werror -pedantic -ISource/LastTake Tests/Chase.cpp -o /tmp/last-take-test
/tmp/last-take-test
```

The asset test reads all seven rigs and checks their geometry, skin indices and weights, referenced textures and nine scan maps. The simulation test checks 3,000 generated tiles, turn buffering, the five sets, all nine hazards, powers, score bonuses, collision, jumps, crew jobs and an automated 170-second chase.

These checks passed independently of Unreal. The development environment lacked the UE 5.5 SDK, so editor compilation, material baking, packaging, keyboard and mouse input, and rendered performance still require validation in Unreal. For a first engine check, launch the project, walk to Nia in the first set, take her delivery to Kit, reload to verify the record, then play a daily route through its first corner and retry.
