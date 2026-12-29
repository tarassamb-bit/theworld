# Dranlandia

An island country you can walk, climb, swim, fly, ride, drive and sail around, in the browser. Later, AI agents will live and work here.

The agreed design and map are in [docs/design.md](docs/design.md).

## Play it on your computer

Browsers only load this from a web address, so start a small server in this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. There is nothing to install or build.

| Key | What it does |
|---|---|
| W A S D | Move and drive |
| Mouse, scroll | Look around, zoom |
| Shift | Faster |
| Space | Jump, or fly up |
| Ctrl or Q | Fly down |
| F | Fly or land |
| E | Talk, drive, get out |
| C | See through your own eyes |
| M | Map: click a place to go there |
| V | Watch people. Left and right arrows switch person |
| P | Photo camera: stops time. Space takes the photo |

On a phone: left thumb moves, right thumb looks.

## How it is made

- `tools/bake.py` turns the approved 2D map into the land and writes `src/world-data.js`. Only needed when the shape of the island changes (needs numpy, scipy, numba).
- `src/world.js` answers questions about the land: height, ground type, water, walls.
- `src/land.js`, `water.js`, `sky.js`, `nature.js` draw the land, sea, sky and plants.
- `src/places.js` holds every building, built with the shapes in `src/kit.js`.
- `src/post.js` makes the look: sun shafts, soft shading, glow, colours and photo blur.
- `src/show.js` holds the daily events (yoga, football, lunch, kites, bonfire party), fireworks, balloons and wild animals.
- `src/people.js` is the body and its poses. `src/life.js` is the residents' day, animals and vehicles.
- `src/player.js` is you and the camera. `src/main.js` ties it together.

What the residents say is written in `src/life.js` (`SAY`). That, and their daily plan in the same file, is where the real AI agents will connect.
