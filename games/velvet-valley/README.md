# Velvet Valley

Los Angeles, 1977. Start on foot beside your Palomino coupe. Follow the gold marker to the Starlight Club, park near Frankie Bell and talk to him on foot. Blue doors mark places you can enter. A violet star marks the destination of a favor you have accepted.

## Controls

| Input | On foot | In the Palomino |
| --- | --- | --- |
| W / S or ↑ / ↓ | Walk forward or backward | Accelerate or slow down. Hold S after stopping to reverse. |
| A / D | Step left or right relative to your view | Steer left or right |
| ← / → | Turn your view | Steer left or right |
| Drag the view | Look around | Orbit the car. The view recenters as you drive. |
| Scroll | Zoom in or out | Zoom in or out |
| Shift | Hold to run outdoors | |
| X | Hold to crouch | |
| Space | Jump outdoors | Hold the handbrake. Turn while braking to slide. |
| F | Enter your nearby Palomino | Stop and get out |
| L | | Switch headlights on or off |
| E | Talk, collect an item or use a nearby object | |
| B | Enter a marked building or leave through its south doorway | |
| H | Start an available job indoors | |
| C | Customize your character | Customize your character |
| Esc | Pause or resume | Pause or resume |
| R | Return to the boulevard | Return to the boulevard on foot |

On touchscreens, hold the direction buttons to move and drag the scene to look around. Combine a direction with **Run** or **Low** for faster movement or a low crouch. Tap **F** by the car. **Jump** becomes **Brake**, and **Lamps** becomes available.

Drag the portrait in the character editor to inspect your outfit. Skin tone and clothing update as you make a selection. **Save & Play** applies the changes to your character and the seated driver.

## Driving and exploration

The coupe has a vinyl roof, a chrome grille, five-spoke wheels and a rear-view mirror. The driver's outfit follows the character editor. Headlights turn on at dusk while driving unless you override them with **L**. Press **R** to restore automatic lighting and reset the car.

Traffic slows for pedestrians, other cars and crossing traffic. The Palomino needs space for its bumpers when turning. If the driver's door is blocked, the passenger side is checked before you get out. Move the car if neither side is clear.

The game stores your character, story chapter and money in the current browser. **R** returns you to the starting point and ends any timed job in progress. **Restart Story** in the pause menu starts the story and neighborhood favors over.

<!-- Release notes -->

## Street stories

Alongside the eight story chapters, nine people walk, chat or stop for a coffee. Approach Jo Mercer on the left sidewalk where you start. Press **E** to hear her story and take a repair ticket to Ventura Outfitters. The minimap shows a violet star. Use **B** at the cyan entrance, then **E** near the host. You can take the fee or donate it. Visit the guest again to hear how the delivery turned out.

There are five favors, with one active at a time. Try the store display, jukebox, desk lamp, vacancy sign or studio projector. Each keeps its own switch state. The new neighborhood save is separate from the original story and character records. The editor previews wardrobe and skin changes before **Save & Play**.

## Graphics

Select **Graphics · High** on the title or pause screen to load higher-resolution textures. Use **Weather** to choose sunset, rain, fog or night. **Cycle** moves through them in six minutes of active play. The operating system’s reduced-motion preference freezes the cycle and disables the moving rain. Both settings are stored locally.

The default **Auto** setting adapts pixel density and shadow quality to frame rate. High includes live planar reflections when surfaces are wet, depth-based ambient occlusion, screen-space diffuse light and atmospheric haze. It needs more GPU time and memory. Reflections sample flat ground. Indirect light and skin scattering are approximations. The game uses scanned surfaces, detailed MakeHuman character rigs, retargeted motion capture for walking and custom poses for other actions. See `THIRD-PARTY-NOTICES.txt` and `asset-register.csv` for credits.

## Playing offline

Extract the offline ZIP and open **Velvet Valley.html** in a desktop browser with WebGL 2. The standalone HTML embeds all runtime assets. If your browser restricts local HTML, run `python3 -m http.server 4173` in the extracted folder and open the game from `http://localhost:4173/`. Browser saves belong to the address where you play. Moving between the website, a file and a local server gives you separate save slots.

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
