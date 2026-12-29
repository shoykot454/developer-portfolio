# Toy Race

A 3D toy-car runner built with three.js. No build step: serve this folder over HTTP and open `index.html`.

- Steer: drag left/right, turn the on-screen wheel, tilt the phone, or use arrow keys / A D. Wheel and tilt (`js/steer.js`) are chosen on the settings page, listed in `js/settings.js`. Tilt needs HTTPS and the viewer's permission; on claude.ai it also needs the `motion` capability and works in a browser, not in the Claude app. A Gyro button sits on the start and pause screens. Phones without a gyroscope steer by gravity (`devicemotion`). `P` or `Esc` pauses.
- `js/track.js` holds the course modules (`W1` greenhouse, `W2` creek). Add a function there and list it in `WORLDS` to add a set piece.
- `js/scenery.js` surroundings, `js/car.js` car, driver, tracks and particles, `js/core.js` materials and post-processing, `js/audio.js` synthesised sound.
- `js/vehicles.js` the garage: `CARS` lists price, perk and engine sound; the rickshaw, CNG and truck are modelled there (the first car is in `js/car.js`). Stars, owned cars and the chosen car are kept in `localStorage`.
- `js/driver.js` Auto mode: the computer drives like a skilled person, with a short reaction time, separate hand corrections and a wander that shrinks near danger. The Auto button and the settings page switch it. The player can take over at any moment by steering. Stars it collects are not saved, and a run it helped with sets no record and completes no goal.
- `js/extras.js` prize capsules (shield, magnet, double stars), goals, butterflies, falling leaves and sunlit dust. `prize()` in `js/main.js` puts a capsule on every third road piece.
- `js/toad.js` the toad: one skinned mesh from `js/toad-mesh.js`, legs solved from where the feet stand, and `hop()` for the leap. `tools/toad.py` models it (needs `numpy scikit-image pillow`); `tools/soil.py` and `tools/lettuce.py` draw the soil and lettuce leaf.
- `js/chasers.js` the hen, cat and robot vacuum that hunt the car on the last stretch of every course (`chase()` in `js/track.js`). `chaseStep()` in `js/main.js` holds the rules: a red circle marks the next strike, one hit is a warning, a second within six seconds costs a car.
- Plants, soil, pebbles and moss in `tex/` are 3D models rendered with Blender Cycles (`tools/render/`: `leaves.py` and `skin.py` draw single leaves, `plants.py <name>` and `tiles.py <name>` render them with matching normal maps; needs `pip install bpy scipy pillow OpenEXR`). A few smaller textures come from `tools/make_textures.py`.
- Wood, stone, clay, paving and the skies are made by `tools/render/photo.py` from CC0 scans by [Poly Haven](https://polyhaven.com): brown_planks_04, rock_05, mossy_rock, floor_tiles_08, plaster_grey_04, coast_sand_01 and kloofendal_48d_partly_cloudy_puresky. CC0 needs no credit; it is given here anyway. The script reads them from the npm packages `aframe-enviropacks` and `com.mavrodiev.asset-library`, unpacked in `../dl/`; `ship.py` then converts the renders to webp.
- The creek mirrors its banks, sky and car: `mirror()` in `js/core.js` draws the scene upside down at 40% size, in HD only.
- Reflections are captured from the scene itself when a world loads.
- Quality has three levels: HD (computers), Medium and Low. Phones start at Medium, or Low with little memory or a small graphics chip, and `adapt()` in `js/core.js` steps down until the game runs smoothly and remembers the level. Medium and Low also load lighter models and textures (`QUALITY.slim`), chosen when the game opens. The settings page offers Auto, HD, Medium and Low.
- The road ahead is built in small queued pieces (`Mod.later()` in `js/track.js`) so that no frame has to wait for it.
- Plants close to the track are modelled leaf by leaf (`sprig()`, `basil()`, `blades()` in `js/props.js`) from one sheet, `tex/leafs.webp`, made by `tools/render/atlas.py`. They are drawn only near the car.
- Engine, landing, squeal, crash and rain levels in `js/audio.js` were set by comparing band levels with a reference recording.
- three.js r180 is vendored in `lib/` (MIT).
