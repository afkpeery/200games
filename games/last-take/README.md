# Last Take

Race through five movie sets or take a walk between shoots. Last Take works with a keyboard or touchscreen.

## Running

**Start run** creates a new endless route. **Daily Take** gives everyone the same route for the day, with a new one at midnight in New York. Follow the lit gate signs to turn, dodge the dolly and get clear of floor gaps. A stumble lets the stunt enforcer catch up. A missed corner or a fall ends the take.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Turn at a cue | ← or → | Swipe sideways |
| Change lanes | A or D, or ← and → outside a turn cue | Tap ◁ or ▷, swipe outside a turn cue, or enable tilt |
| Jump | Space, W or ↑ | Swipe up |
| Slide | S or ↓ | Swipe down |
| Sprint | Hold Shift | Tap Sprint to toggle |
| Crouch | Hold C | Swipe down for a timed slide |
| Pause or resume | P or Escape | Tap Pause or Resume |

A sideways input near a corner locks the turn. A and D or the dedicated lane buttons still let you dodge while the turn is locked. Press jump just before landing to queue the next jump. A downward swipe or slide input in midair brings you down quickly and starts a slide on landing. Jumping during a slide stands you up into the jump.

Collect CDs and VHS tapes to build a streak. The tape-head magnet draws pickups closer, the megaphone gives a protected burst of speed, and the clapperboard doubles your points for a limited time. Each run has three bonus objectives for collecting CDs, collecting tapes and clearing obstacles with stunts. A stunt counts after you clear the full obstacle.

## Explore backlot

This is an untimed walk without the enforcer. Talk to Nia in the western street to start rebuilding a lost reel. Follow the gold diamond through the noir alley, spaceship, castle and rooftop. Record sound, aim the camera, choose the ending with Sol and take the finished tape to Edie. Completing the screening earns a crew pass. You can keep exploring and replay the sound effects.

- Walk with WASD, the arrow keys or the on-screen thumbstick. Hold Shift to sprint, C to crouch, or press Space to jump. Touch controls include sprint and crouch toggles and a jump button.
- Press E or tap the prompt near a crew member or recording station. Select a response with Tab and Enter or tap it. Escape closes a conversation.
- The call sheet tracks the current task, location and distance. Pause and choose **Main menu** to leave. Returning places you near the next job.
- If your browser blocks storage, the call sheet displays **Session only** and changes last until you reload the page.

## Saves and compatibility

Scores and errand progress stay in this browser. The original top-five distance tables remain separate for endless runs (`last-take.records`) and daily routes (`last-take.records.daily.YYYY-MM-DD`). Exploration uses its own checkpoint (`last-take.backlot.v1`) and never submits a run score. Keyboard, swipe, tap and tilt controls remain available. Reduced motion follows your device setting.

The movement update adds buffered actions, rapid lane changes, controlled acceleration and collision checks across the width and depth of each hazard. The backlot reuses the runner's five sets, actors and film equipment.

## Gameplay checks

Run `npm test` for movement and collision tests. With Playwright and Chromium installed, start the local server and run `node tests/last-take.play.cjs http://127.0.0.1:4300/` using the server's URL. The browser test uses fresh contexts and synthetic scores. It walks through the errand, reloads a checkpoint, checks score separation and exercises touch input. Pass `desktop` or `touch` after the URL to run one part.

<!-- Release notes -->

## Graphics

Select **Graphics · High** on the title or pause screen to load higher-resolution textures. Use **Weather** to choose sunset, rain, fog or night. **Cycle** moves through them in six minutes of active play. The operating system’s reduced-motion preference freezes the cycle and disables the moving rain. Both settings are stored locally.

The default **Auto** setting adapts pixel density and shadow quality to frame rate. High includes live planar reflections when surfaces are wet, depth-based ambient occlusion, screen-space diffuse light and atmospheric haze. It needs more GPU time and memory. Reflections sample flat ground. Indirect light and skin scattering are approximations. The game uses scanned surfaces, detailed MakeHuman character rigs, retargeted motion capture for walking and custom poses for other actions. See `THIRD-PARTY-NOTICES.txt` and `asset-register.csv` for credits.

## Playing offline

Extract the offline ZIP and open **Last Take.html** in a desktop browser with WebGL 2. The standalone HTML embeds all runtime assets. If your browser restricts local HTML, run `python3 -m http.server 4173` in the extracted folder and open the game from `http://localhost:4173/`. Browser saves belong to the address where you play. Moving between the website, a file and a local server gives you separate save slots.

## Building from source

Use Node.js 22 or newer and npm. Run these commands in the game directory.

```sh
npm ci
npm test
npm run build
npm run offline
```

`game.js` is the entry point. The web build writes `play.js` and loads local media from `actors/` and `maps/`. Keep these paths next to `index.html`. The offline build writes `standalone.html` with embedded scripts and assets. Both builds use the locally processed assets in this project. No model converter or external asset service is needed.

Run `npm run dev` for a local development server at `http://127.0.0.1:4300/`. The catalog navigation style and measurement script at the site root are optional when working from the source ZIP. The downloadable archives linked in the pause menu are generated separately for GitHub. The standalone page omits these links and the site script.
