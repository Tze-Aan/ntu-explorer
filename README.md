# NTU Explorer

A campus guide you play in the browser. Pick a place, follow the arrows and learn the way before your first class.

A low-poly campus built from real building outlines, ground heights and public photos, with 19 places and guided walking routes. The levels are real too: The Hive's ground floor (B5) is about 20 m below North Spine Plaza (L1).

## Play it on your computer

The game has no build step. It only needs a small local web server:

```
npx serve
```

Then open the address it prints. On Vercel, import this repository, choose the "Other" preset and leave the build settings empty.

## Controls

| Do this | Keyboard | Phone |
|---|---|---|
| Walk, run, jump | WASD, Shift, Space | Left thumb, Run |
| Swing | Hold F | Hold Swing |
| Zip to a roof ahead, or dash | Q | Zip |
| Map | M | Tap the minimap |

Your character is Orbie, named after the golden orb-weaver spiders of Singapore's forests. The golden silk holds on to roofs and trees. In open ground it becomes a sail and Orbie glides. Guided routes wait while you are in the air and carry on from where you land, and new places are only found on foot.

## What to edit

| To change | Edit |
|---|---|
| The names of the game and character, speeds, first route | `src/config.js` (and `<title>` in `index.html`) |
| Places, their descriptions and positions | `data/places.json` |
| Shop signs | `data/shops.json` |
| Levels, stairs, floors and pillars | `tools/build_map.py`, then rebuild the map (below) |
| Colours and shapes of buildings and trees | `src/world.js` |
| Characters | `src/people.js` |
| Swinging, zipping and gliding | `src/swing.js` |
| How high roofs are, measured from the 3D scene at the start | `src/skyline.js` (nothing to edit when the map changes) |

Positions are in metres: `x` is east and `y` is north of a point near the middle of the North Spine. `z` is height above Level 1; one level is 4.3 m.

## Known limits

These parts are best guesses from photos and plans, and should be checked on site:

- Shops: positions come from NTU's official directory (December 2026). Shop fronts are generic.
- Entrances to LT19A and LT2A.
- The everyday covered route between the spines. The game uses Level 1.
- South Spine: the courtyard, the stairs by the Lee Kong Chian Lecture Theatre, and the canteen's stalls and tables.
- Small slopes and outdoor steps. The free height data has one point about every 30 m.
- The Arc's terraces.
- The outer halls: outlines, floors and positions are from map data, wall colours from Street View (2022 to 2024). Entrances, raised walkways between blocks and insides are missing, and only the outside can be visited.
- Forest: its edges are from map data, but single trees are placed at random. The satellites see treetops, so 7 m is taken off the ground height there.
- The Jurong Region Line: the route is from map data, but the height of the track and the look of the three stations are guesses. It is still being built.
- The medical school crosses Nanyang Drive in Street View, but not in the map data, so the shape of that bridge is a guess.
- The Hive has 11 towers here because its map outline shows 11. The real building has 12, and you can only visit its ground floor.

## Rebuilding the map

Only needed to refresh the map data or after changing the levels. Requires Python with `numpy shapely pillow pyarrow scipy tifffile imagecodecs`.

```
mkdir -p map-data
for t in "buildings building" "transportation segment" "base infrastructure" "base land_use" "base land" "base water"; do
  python3 tools/fetch_map.py $t map-data
done
python3 tools/fetch_terrain.py map-data
python3 tools/build_map.py map-data
```

The map is made only from the open data above. Photos and Street View were used to look and compare, never copied.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License, via [Overture Maps Foundation](https://overturemaps.org). Ground heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Also SRTM data via [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). 3D rendering by [three.js](https://threejs.org) (MIT, see `vendor/three.LICENSE`).
