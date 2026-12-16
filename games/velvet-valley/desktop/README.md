# Velvet Valley for Unreal Engine 5.5

It's 1977. Meet Frankie outside the Starlight Lounge, drive a reel to Bell Pictures and help a film crew get to opening night. This standalone C++ desktop prototype opens beside the Palomino, about 195 meters south of the first contact. Visit Starlight's upstairs club to start a second eight-chapter story about the rights to an old film negative and the deed to the building.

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
| H, then E | Start a lobby courier job, then pick up cases |
| Q / Z | Take the lift up or down at the blue mat by the entrance |
| T / J | Switch the active map route / open the club journal |
| E, then 1 or 2 upstairs | Choose a contract or story response |
| E, then 3 or 4 upstairs | Book an artist or advance a request |
| E, then 5 or 6 at an artist on 2F | Talk one on one or watch a free solo |
| 1–4, then 5 in a personal chat | Choose a question and ask a follow-up |
| 6 in a personal chat or after a solo | Start a solo or request an encore |
| 5 or E during a solo | Switch audience views or return to chat |
| E in a personal chat, P or Esc at any point in a visit | Return to the artist's main choices or leave the visit |
| H at the 2F console | Start a booked shift |
| 1 / 2 / 3 during a shift | Music / lights / fan cue |
| C, 1–6, Enter | Open the wardrobe, cycle six options and save |
| M | Toggle 97.7 FM, an original electric piano and bass loop |
| P or Esc | Close the current panel, cancel wardrobe changes or pause |
| R, then Enter while paused | Confirm a new story and replace the local save |

The map points north. Pink marks the next contact, green marks the coupe and gold marks available side jobs. A rotating gold diamond appears above the active story contact. Each of the eight original film chapters pays once. Starting with $250, finish the story with $3,250 before optional jobs. The club, studio, motel and bank offer four extra jobs. Collect three cases inside, leave and travel 100 meters from the doorway within 90 seconds. Finish all four to earn another $4,300. Leaving early or running out of time allows a retry.

## The Satin Room

Press T to follow the club story. Enter Starlight Lounge, take Q at the blue lift mat and talk to Sal Russo on 2F. Choose a contract with 1 or 2. Talk to an artist with E, book with 3, then press H at the console across from the stage. Your first completed shift opens the second chapter. The journal records your decisions, the artists' earnings and the documents behind the cast's claim. Use T to switch between the film crew, club, current booking and current request.

The Satin Room is a fictional 1977 strip club. All three original adult artists negotiate their own contracts and stay in costume throughout each performance.

| Artist | Age | Act | Pace | Guaranteed artist fee |
| --- | --- | --- | --- | --- |
| Ruby Vale | 32 | Pleated fan dance | 96 BPM | $185 |
| Pearl West | 38 | Jazz | 116 BPM | $210 |
| Kit Lane | 29 | Disco | 124 BPM | $175 |

Each artist has a fuller, individually fitted figure and an opaque two-piece stage bikini with a visible midriff. Ruby wears scarlet with gold trim and a plume. Pearl's ivory costume has beaded fringe and silver sequins. Kit's sapphire disco outfit uses foil chevrons. All three have dark stockings, articulated gloves and fitted boots. The other residents and the player's wardrobe keep their original clothing. Running the build helper adds the new `M_SatinStage` material to an existing project.

### Personal visits

You can meet all three performers on Starlight 2F as soon as you arrive. Ruby stands left of the stage as you face it. Pearl and Kit stand on the other side. Press E near an artist, then 5 for a one-on-one conversation or 6 to go straight to a solo. You can visit before speaking to Sal, while a shift is booked and even when Kit or Pearl has a separate story meeting in the Green Room. Only the meeting upstairs advances those chapters.

Each artist has four personal stories with follow-ups. Ask Ruby about her fans, Pearl about learning to dance at the laundry or Kit about her matchbook collection. Press 6 for a sixteen-beat performance with an unobstructed view of the stage. Press 5 to switch between the front and aisle cameras. After the number, press 6 again for a second arrangement with different music, timing and lights. Repeat either arrangement as often as you like. Visits are non-contact and free. They leave cash, trust, reputation, contracts, requests and paid bookings unchanged.

### Paid shifts and story

After a four-beat count-in, press the highlighted number once in each of three cue windows. Each lasts one bar. The three original scores drive the choreography, with separate musical accents, moving stage lights and working floor fans. The order rotates on repeat bookings. The house pays the artist's guarantee plus $20 per matched cue. Your stagehand fee is $35 plus $45 per match, with an additional premium after certain endings.

The campaign follows Sal's contracts, Kit's call sheet, Ivy Rusk's editing notes, Bess Delgado's costume receipts, Nell Vance's ledger, Lou Benton's original recording, Pearl's vote and Ruby's final offer. The rooms occupy actual floors above the street.

| Address | Second floor | Third floor |
| --- | --- | --- |
| Starlight Lounge | The Satin Room | Green Room |
| Bell Pictures | Cutting Room | |
| Sunset Motor Inn | Suite 12 | |
| Valley Lighting | Lighting Booth | |
| Ventura Camera | Print Lab | |
| Valley Credit | Records Office | |
| Ventura Outfitters | Costume Loft | |

Ruby, Pearl, Kit, Ivy and Dot Palmer each offer a separate request. Press 4 in conversation to take one, collect the item from a supplier and return it to the client. J shows the current handoff. Completed requests earn $95–$135, raise reputation and build personal trust when the client is an artist.

Reputation begins at 50 and each artist's trust begins at 40. Contracts, completed requests and stage work influence the vote. For shared ownership, gather at least three records, reach 60 reputation and keep every artist at 45 trust or higher. Depending on the final offer and the cast's confidence, the outcome can also be a festival premiere, commercial distribution or a failed negotiation. The vote fixes your role, settlement and future shift premiums. You can continue exploring after either campaign.

### Local saves

The existing `VelvetValley_1977_v1` slot accepts saves from before the club expansion. It records both campaigns, confirmed appearance, earnings, jobs, the pending booking, artist payments, request progress and the final vote. Interrupted shifts retain the booking without paying either party twice. Player and car positions, active courier runs, radio and lighting restart at launch. Resetting from pause clears both stories. Browser saves remain separate.

## Scene and movement

* The roughly 620-meter-square district has five roads in each direction, 25 signalized crossings, 15 traffic cars, sidewalk pedestrians, seven walk-in venues, eight upper rooms and twenty-five contacts and hosts. Locations include a curtained stage, a two-story motel, projector rooms, a warehouse of film lamps, a ledger room and a wardrobe rack.
* The Palomino uses a 120 Hz bicycle model for speed-sensitive steering, braking, reversing, road boundaries and vehicle collision checks. The camera recenters after looking around. The body is generated from cross sections with chrome trim, tinted glass, wheel rotation, front-wheel steering and headlights.
* The driver walks at 1.8 m/s, sprints at 5.9 m/s and crouch-walks at 1 m/s. Ground acceleration builds over successive steps. Reversals brake before the new heading takes over. Unreal handles collision, steps, jumping and air control. The camera follows on a collision-tested spring arm.
* The gait measures actual travel and locks each support foot in world space. The ankle rolls over the heel and toe using the shape of the shoe. Ground probes and two-bone leg placement adapt the driver's stance to curbs. The hips shift toward the support leg and the shoulders counter-rotate. A stop finishes one step and brings in the trailing foot. Sidewalk pedestrians ease into a pivot at each end of the block.
* Weighted mesh animation uses 15 joints with arm swing, breathing and dialogue gestures. Nearby contacts face the driver. Four driver bodies can be tinted and paired with six paint colors and six driver names.
* Lumen illumination and reflections, virtual shadow maps, temporal super resolution, sky capture, volumetric haze and a changing sunset light the scene. Road, concrete, brick and plaster materials use 1K scanned base color, roughness and normal maps. Separate materials handle skin, glass, enamel, chrome and luminous signage.

This adaptation keeps the web game's chapter order, opening cash, payouts and timed case objectives. The street layout, dialogue, driving physics, radio, club economics and side jobs are adapted for desktop. The lifts transfer the player between floors at the marked doors. The compact district uses a single drivable car and preset names. It omits touch controls and the browser combat mode. Character motion and scenery are procedural. The project includes no MetaHuman or motion-capture assets.

## Checks

Run the portable validation with Python, NumPy, Pillow and a C++20-capable g++.

```sh
python3 Tests/verify.py
```

The tests exercise the same C++ story and driving code used in play. They cover all chapters and jobs, replay protection, timeout, departure, saved data validation, steering, braking, road limits and frame-rate independence. They exercise all 256 club decision paths, the four endings, the five requests, cue timing, artist guarantees, stage music and saved bookings. Personal visit checks cover each artist before, during and after every story path, including follow-ups, interruptions, repeat encores and the three alternate scores. Choreography and costume tests check 7,695 poses for reach, foot placement, loop continuity, seam closure and opaque coverage. Movement tests exercise all 15 rigs at 30, 60, 120 and 144 Hz. They check braking distance, support-foot drift, toe pivots, shoe clearance, jump recovery and lift resets. The suite also checks 40 character maps, 12 scan images, Python syntax and build commands. [Asset credits and regeneration instructions](CREDITS.md) explain how to recreate the source data.

Unreal Engine was unavailable in the development environment. Editor compilation, material generation, input, rendering, performance and packaging still require verification on a UE 5.5 host. For a first check, launch, press F and drive north along the opening road. Stop by the club, dismount and speak to Frankie. Confirm $400, walk inside, talk to Mara and complete the $900 job. Save a wardrobe change, restart and verify $1,300 with chapter two active. Check the packaged build for the scanned materials and all character textures.

On a UE host, check a walking start, a sprint to a stop, a reversal and a diagonal curb crossing. Verify that the support foot holds while the other leg swings. Jump, crouch, talk to someone behind the driver, then enter and exit the car to check that the feet recover cleanly.

Before taking a contract, visit each artist on 2F. Check that E then 5 offers different questions for each one, that the follow-up returns to the same topic and that 6 starts a solo. Check both camera angles and watch an encore. Verify the opaque fabric and matte midriff under the moving lights. Leave mid-dance with P and confirm normal movement, camera and radio resume.

Select Sal's first option, book Ruby, watch Pearl's free solo, reload and check the Ruby booking in J. Press H at the console, wait for the count-in, then press 3, 2 and 1 as highlighted. Expect $245 for Ruby and $170 for the player. Confirm Kit offers the story choice only on 3F and that Z returns to the club and lobby. Repeat shifts with Pearl and Kit to check the alternate music, camera, poses and cues. Check every upstairs room and complete a request interrupted by a reload.
