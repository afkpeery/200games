# CHROMA

Play a first-person paintball duel against the computer or a second player on one keyboard. Each player can take three hits. The first to win three rounds wins the match.

## Play

Choose **VS Computer**, pick Recruit, Veteran or Elite, and enter the arena. The center bunker blocks the opening shot. Strafe into a side lane to get an angle on Ghost. The small overhead map shows the seven bunkers, live paintballs and each player's heading. Viper is lime and Ghost is orange.

| Input | Against the computer | Local 1v1 |
| --- | --- | --- |
| W A S D | Move relative to the view | Move Viper |
| Mouse | Turn, with a brief vertical glance | Automatic aim |
| Left click or Space | Fire, hold to repeat | Fire Viper's marker |
| Right mouse button | Hold to focus | |
| Arrow keys | Turn left or right if needed | Move Ghost |
| Enter | | Fire Ghost's marker |
| Esc | Pause or resume | Pause or resume |

Click the arena to recapture the mouse. If the browser blocks capture, move the pointer to either side to keep turning, or use the left and right arrows. Releasing the mouse with Esc also pauses the match. Select **Reset match** from pause or a result screen to return to the setup screen. Sound starts muted.

Both local views track the other player. Left and right move relative to each player's view, so a right strafe by Viper and a left strafe by Ghost take them into the same lane. The screens stack on narrower displays. Local play uses a keyboard. Touchscreen play against the computer keeps automatic aim and allows movement and firing together.

The sight follows the original level shot path. Looking up or down won't let you shoot over concrete. Focus changes the field of view and mouse sensitivity. Recoil and the marker's walking motion are visual. The system reduced-motion setting suppresses marker sway and softens recoil.

## Run and test

The hosted build uses the bundled Three.js r170 ES modules and WebGL 2. From the repository root, run `python3 -m http.server 4351 --bind 127.0.0.1` and open `http://127.0.0.1:4351/games/chroma/`. No package install is needed for play.

Run `node --test games/chroma/tests/*.mjs tests/*.mjs` from the repository root. The game tests exercise the same simulation as the browser, including collisions, input directions, shot timing, difficulty and a five-round local match.

To use the offline edition, extract `chroma-offline.zip` and open `CHROMA.html` in a browser with WebGL 2. If a browser blocks opening local HTML files, serve the extracted folder with the command above and open `http://127.0.0.1:4351/CHROMA.html`. The embedded build needs no external assets and omits the site counter.

To recreate the standalone file, run `node games/chroma/offline.mjs /tmp/CHROMA.html` with the esbuild CLI on the path (tested with 0.28.2). Include the license files below when distributing it.

## Assets

The Foundry, athletes, markers, gloves, paint effects and sounds use original procedural geometry, textures and synthesized audio. The wet floor approximates reflections of the building and floodlights. The renderer can reduce resolution and lighting on slower devices. A narrow phone screen may crop the outside edge of the hopper.

- [Three.js r170, MIT license](../../assets/three-LICENSE.txt)
- [Barlow Condensed, SIL Open Font License](../../assets/barlow-LICENSE.txt)
