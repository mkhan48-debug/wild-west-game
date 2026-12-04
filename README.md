# Wild West Game

A browser-based 3D Old West adventure set in a game-scale recreation of Tombstone, Arizona Territory, circa 1882.

## Play

https://mkhan48-debug.github.io/wild-west-game/

## Project structure

- `dist/index.html` — game page and menus
- `dist/styles.css` — interface and visual styling
- `dist/main.js` — gameplay, camera, controls, combat and saving
- `dist/js/world3d.js` — Tombstone, desert terrain, roads and buildings
- `dist/js/actors3d.js` — player, townspeople, horses and wagons
- `dist/js/content.js` — missions, dialogue and story content
- `dist/js/ambient3d.js` — ambient town and desert life
- `dist/js/frontierfx3d.js` — dust, smoke, heat haze and frontier effects
- `dist/assets/` — character and environment artwork
- `dist/vendor/` — bundled Three.js runtime

## Local play

Run a static server from the project directory:

```bash
python3 -m http.server 8000 --directory dist
```

Then open `http://localhost:8000`.
