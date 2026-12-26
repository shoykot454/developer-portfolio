# Toy Race

A 3D toy-car runner built with three.js. No build step: serve this folder over HTTP and open `index.html`.

- Steer: drag left/right, turn the on-screen wheel, tilt the phone, or use arrow keys / A D. Wheel and tilt (`js/steer.js`) are chosen on the settings page, listed in `js/settings.js`. Tilt needs HTTPS and the viewer's permission; on claude.ai it also needs the `motion` capability and works in a browser, not in the Claude app. `P` or `Esc` pauses.
- `js/track.js` holds the course modules (`W1` greenhouse, `W2` creek). Add a function there and list it in `WORLDS` to add a set piece.
- `js/scenery.js` surroundings, `js/car.js` car, driver, tracks and particles, `js/core.js` materials and post-processing, `js/audio.js` synthesised sound.
- `js/vehicles.js` the garage: `CARS` lists price, perk and engine sound; the rickshaw, CNG and truck are modelled there (the first car is in `js/car.js`). Stars, owned cars and the chosen car are kept in `localStorage`.
- `js/chasers.js` the hen, cat and robot vacuum that hunt the car on the last stretch of every course (`chase()` in `js/track.js`). `chaseStep()` in `js/main.js` holds the rules: a red circle marks the next strike, one hit is a warning, a second within six seconds costs a car.
- Plants, soil, pebbles and moss in `tex/` are 3D models rendered with Blender Cycles (`tools/render/`: `leaves.py` and `skin.py` draw single leaves, `plants.py <name>` and `tiles.py <name>` render them with matching normal maps; needs `pip install bpy scipy pillow OpenEXR`). A few smaller textures come from `tools/make_textures.py`.
- Wood, stone, clay, paving and the skies are made by `tools/render/photo.py` from CC0 scans by [Poly Haven](https://polyhaven.com): brown_planks_04, rock_05, mossy_rock, floor_tiles_08, plaster_grey_04, coast_sand_01 and kloofendal_48d_partly_cloudy_puresky. CC0 needs no credit; it is given here anyway. The script reads them from the npm packages `aframe-enviropacks` and `com.mavrodiev.asset-library`, unpacked in `../dl/`; `ship.py` then converts the renders to webp.
- The creek mirrors its banks, sky and car: `mirror()` in `js/core.js` draws the scene upside down at 40% size. It is off in Fast mode and when the frame rate drops.
- Reflections are captured from the scene itself when a world loads. The game aims for the screen's own pixels up to a budget (`resize()` in `js/core.js`) and steps down only while that really makes frames faster (`adapt()`). The settings page switches between HD and fast.
- Plants close to the track are modelled leaf by leaf (`sprig()`, `basil()`, `blades()` in `js/props.js`) from one sheet, `tex/leafs.webp`, made by `tools/render/atlas.py`. They are drawn only near the car.
- Engine, landing, squeal, crash and rain levels in `js/audio.js` were set by comparing band levels with a reference recording.
- three.js r180 is vendored in `lib/` (MIT).
