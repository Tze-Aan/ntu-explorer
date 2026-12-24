# NTU Explorer

A campus guide you play in the browser. Pick a place, follow the arrows and learn the way before your first class.

This is the first test version: one character, a low-poly campus built from real building outlines, 15 places and a guided route from North Spine Plaza to The Hive.

## Play it on your computer

The game has no build step. It only needs a small local web server:

```
npx serve
```

Then open the address it prints. On Vercel, import this repository, choose the "Other" preset and leave the build settings empty.

## What to edit

| To change | Edit |
|---|---|
| The game's name, speeds, first route | `src/config.js` (and `<title>` in `index.html`) |
| Places, their descriptions and positions | `data/places.json` |
| Food stalls | `data/stalls.json`, then rebuild the map (below) |
| Colours and shapes of buildings and trees | `src/world.js` |
| Characters | `src/people.js` |

Positions are in metres: `x` is east and `y` is north of a point near the middle of the North Spine.

## Known limits

- The campus is flat. Real NTU has slopes and many building levels, which the map data does not capture.
- The ground floors of the North Spine, North Spine Plaza and South Spine are shown as open covered walkways. This is a simplification.
- Building heights use the number of floors in the map data, or a guess where it is missing.
- The Hive has 11 towers here because its map outline shows 11 lobes. The real building has 12.
- The stalls and their positions are made up for atmosphere.

## Rebuilding the map

Only needed to refresh the map data or after moving stalls. Requires Python with `numpy shapely pillow pyarrow`.

```
mkdir -p map-data
for t in "buildings building" "transportation segment" "base infrastructure" "base land_use" "base land" "base water"; do
  python3 tools/fetch_map.py $t map-data
done
python3 tools/build_map.py map-data
```

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License, via [Overture Maps Foundation](https://overturemaps.org). 3D rendering by [three.js](https://threejs.org) (MIT, see `vendor/three.LICENSE`).
