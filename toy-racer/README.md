# খেলনা রেস (toy car racer)

A 3D toy-car runner built with three.js. No build step: serve this folder over HTTP and open `index.html`.

- Steer: drag left/right, or arrow keys / A D. `P` or `Esc` pauses.
- `js/track.js` holds the course modules (`W1` greenhouse, `W2` creek). Add a function there and list it in `WORLDS` to add a set piece.
- `js/scenery.js` surroundings, `js/car.js` car, driver, tracks and particles, `js/core.js` materials and post-processing, `js/audio.js` synthesised sound.
- Textures in `tex/` are generated procedurally by `tools/make_textures.py` (needs numpy, scipy, Pillow).
- three.js r180 is vendored in `lib/` (MIT).
