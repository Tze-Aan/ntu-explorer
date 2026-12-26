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
| Walk, run, jump | WASD, Shift, Space | Left thumb, Run, Jump |
| Look around, zoom | Drag, scroll | Swipe on the right, pinch |
| Swing | Hold F | Hold Swing, slide your thumb to turn |
| Shoot up above the rooftops for a view of campus | Q | Zip |
| Up there: pull yourself to a roof ahead, or dash | Q again | Zip again |
| Talk to someone, or join a conversation | E next to them, then Enter and 1 to 5 | The Talk or Join in button |
| See who performs where and when, cheer at a show | E at a show | What's on, then the Cheer button |
| Board a bus | Walk in at an open door, or E | Walk in at an open door, or the Board button |
| On the bus: press the bell, get off at a stop | E | The button that appears |
| Map | M, then drag and scroll | Tap the minimap, then drag and pinch |

Under Settings you can change how fast the camera turns, whether it follows by itself, and the colour of Orbie's shirt, turn the sound off, and hide the list of controls.

### On a phone

It plays upright or sideways. On Android, tap Settings, then Full screen, or use the browser menu to add it to the Home Screen. On an iPhone, use Share, then Add to Home Screen: it then opens without the browser bars.

Phones get softer shadows and simpler trees in the distance, and the picture gets less sharp by itself if the phone cannot keep up. The settings are the places that mention `PHONE` in `src/`.

Your character is Orbie, named after the golden orb-weaver spiders of Singapore's forests. The golden silk holds on to walls and trees ahead of him, never to a roof overhead, and a gold ring shows where it will hold next. In open ground it becomes a sail and Orbie glides. Guided routes wait while you are in the air and carry on from where you land, and new places are only found on foot.

## Campus life

72 students go about their day by themselves. Where they head depends on the time in Singapore and on whether it is term: canteens at lunch, halls at night, lecture theatres on a school day. They stop to talk, visit profs, and pass news on to each other, so what one of them tells you may have come from someone on the other side of campus. It carries on where you can't see it, and catches up (by up to 10 minutes) when you come back from another app.

Walk up to a group and join in, or stop someone on their own. Each student has a few topics they care about. Eight secrets are hidden around campus: people drop hints, and then you can go and look.

Everyone is made up, and so is everything they say to each other. Conversations are written in `data/chatter.json`, not made by an AI while you play. The weather they mention is the real two-hour forecast from [data.gov.sg](https://data.gov.sg) ([licence](https://data.gov.sg/open-data-licence)). The facts behind the secrets come from [NTU's Campus Art Trail](https://www.ntu.edu.sg/life-at-ntu/museum/campus-art-trail) and [Roots.gov.sg](https://www.roots.gov.sg/places/places-landing/places/national-monuments/former-nanyang-university-library-and-administration-building-memorial-and-arch).

Profs have their name and module over their heads, such as `[MH1810] Prof Cal Culus`. Some mostly do research, look after a hall or run a school, and their tag says that instead.

## My classes, food, study spots and people

- **My classes** keeps your timetable on your own device and walks you to the next class. It knows 224 venues by the name on the timetable (`LHS-TR+12`, `LT19A`) and most blocks by unit number (`NS4-05-79`). Rooms inside buildings are not in the game, so the route ends at the block and the card says which level to go to.
- **Where to?** can show only food or study spots, by what is open now, halal certified, vegetarian or quiet. **Help** lists the clinic, gym, ATMs, toilets and prayer rooms. Search knows everyday words such as "macs", "canteen 9" and "printing".
- **Stall owners and profs** stand under a speech bubble. Everything they say comes from the data files. Real shops give their real hours and dietary information, without prices. The eight stalls in the South Spine canteen are samples with made-up menus and prices. The profs are made up, and their modules are real.

Sources, all from December 2026: NTU's outlet directory, facilities booking list, library pages, academic calendars and module pages (each prof links to theirs). The clinic's hours come from [NTU](https://www.ntu.edu.sg/life-at-ntu/health-safety-and-emergency/health-care), the gym from [NTU](https://ntu.edu.sg/life-at-ntu/recreational-spaces-facilities/sports-recreation-centre/sports-facilities/north-hill-gym), ATMs and toilets from OpenStreetMap, and the prayer rooms from a [community list](https://www.musollahsg.com/ntu.html) without a date.

## Performances

Twelve groups perform on four stages, and the audience claps along. Every stage has a new act every 3 minutes, and the stages take turns, so there is always something on. **What's on** lists what is playing and what comes next, and walks you there. The schedule follows the real clock, so everyone sees the same show at the same moment. See all twelve to complete the list.

The groups, their names and their members are made up, on purpose. The kinds of groups are kinds that NTU has (its [arts and culture clubs](https://www.ntu.edu.sg/life-at-ntu/student-life/find-your-tribe/arts-culture/arts---culture-clubs) and the Cultural Activities Club's yearly reports). Dikir barat is our own addition. The North Spine canopy is where the [2026 Welcome Week](https://www.ntususg.org/welcome-week) had 15-minute performances at lunchtime, and club reports also name the South Spine concourse, the green space at the North Spine and the walkway by Nanyang Auditorium. Exactly where each stage stands, and how often there are shows, is made up for the game. The music is made by code, and none of it is an existing song.

## What to edit

| To change | Edit |
|---|---|
| Student names, courses, personalities and greetings | `data/students.json` |
| Conversations, news and secrets. `A`, `B` and `C` are the speakers, `replies` is what you can say | `data/chatter.json` |
| The names of the game and character, speeds, first route | `src/config.js` (and `<title>` in `index.html`) |
| Places, their descriptions and positions | `data/places.json` |
| Spots compared with photos, and spots that still need filming. `?film` after the address shows pins on them | `data/checked.json` |
| Shop signs | `data/shops.json` |
| Food outlets and opening hours | `tools/build_food.py`, then run it to fetch the latest hours |
| Sample stalls, their menus and prices | `data/stalls.json` (the sign is in `data/shops.json`) |
| Profs and modules | `data/profs.json` |
| Study spots and library hours | `data/study.json` |
| Clinic, gym, ATMs, toilets and prayer rooms | `data/services.json` |
| Everyday words the search understands | `SAME` at the top of `src/guide.js` |
| Names of the performing groups, and where the stages are | `data/shows.json` |
| How often there are shows | `SLOT` at the top of `src/shows.js` |
| How each group moves, what they wear and carry | `src/acts.js` |
| The music at the shows | `src/music.js` |
| Sounds | `src/sound.js` (made by code, nothing to download) |
| Picture and words shown when the link is shared | `icons/share.jpg` and the `og:` lines in `index.html` |
| Class venues and where each block is | `data/venues.json` |
| Term dates and public holidays | `src/time.js` (add the new ones every year; 2027-28 is NTU's early version, to be confirmed in February 2027) |
| What people can be asked | `src/talk.js` |
| Bus routes and stops | `tools/build_buses.py`, then run it (below) |
| How buses look and drive, and the captains' names | `src/buses.js` (speed and gap between buses: `src/config.js`) |
| Levels, stairs, floors and pillars | `tools/build_map.py`, then rebuild the map (below) |
| Hall name boards, porches, palms and extra parking | `data/halls.json`, then rebuild the map (below) |
| How each hall is painted, its bridges and towers | `src/facades.js` (walls of the school buildings), `src/halls.js` |
| Small things at one spot: stair towers, garden walls, railings | `src/details.js` |
| Spaces and trees in the open car parks | `tools/parking.py`, then rebuild the map (below) |
| Corrections to the open map: courtyards, roofs, solar panels, sports grounds, hedges and site fences | `tools/shapes.py`, then rebuild the map (below) |
| Colours and shapes of buildings and trees | `src/world.js` |
| Landmarks drawn by hand: AIA Canopy, plaza roof, library ring, Yunnan Garden, sports centre, train stations | `src/landmarks.js` |
| Sun, sky, clouds, and how concrete, glass, leaves, grass and water look | `src/looks.js` |
| Touch and keyboard controls | `src/controls.js` (button positions: `style.css`) |
| Orbie: his shape, moves and the NUT shirt | `src/hero.js` (shirt colours: `src/settings.js`) |
| How the camera follows | `src/camera.js` |
| Everyone else on campus | `src/people.js` |
| Swinging, zipping and gliding | `src/swing.js` |
| How high roofs are, measured from the 3D scene at the start | `src/skyline.js` (nothing to edit when the map changes) |
| What is solid: every wall and ceiling you can see, taken from the 3D scene at the start | `src/solid.js` (nothing to edit when the map changes; leaves and signs have `userData.tree` or are sprites) |

Positions are in metres: `x` is east and `y` is north of a point near the middle of the North Spine. `z` is height above Level 1; one level is 4.3 m.

## Campus buses

Campus Loop Red and Blue run every day, the Campus Rider on weekdays and the Campus Weekend Rider on weekends (Singapore time). Buses stop at every stop and open their doors for a few seconds, with a green mat in front of each. You can only get on or off while the doors are open. In the game a bus comes about every 75 seconds; real ones come every 5 to 13 minutes in term.

`data/buses.json` holds the whole of every route, but the game only shows what is inside its map. While you ride, it skips the parts outside. When the map grows, the extra stops appear by themselves. To refresh the routes:

```
python3 tools/build_buses.py
```

Not in the game yet, or not certain:

- The Blue stops "Opp. Hall 11" and "Opp. S2" are on NTU's list but not in OpenStreetMap, so they are left out.
- The exact lane and stopping point at each stop, and where the shelters stand.
- Public holidays, when the Campus Weekend Rider really runs instead of the Campus Rider.
- Public buses 179 and 199 are not included.

## Known limits

These parts are best guesses from photos and plans, and should be checked on site:

- Shops: positions come from NTU's official directory (December 2026). Shop fronts are generic.
- Entrances to LT19A and LT2A.
- ATMs, toilets and prayer rooms: only the ones found in open sources are listed, and the prayer rooms may have moved.
- Where the food outlets outside the two spines stand. Their keepers wait near the right hall or building.
- Which stairs or lift lead to the tutorial rooms above the North and South Spine.
- The everyday covered route between the spines. The game uses Level 1.
- South Spine: the courtyard, the stairs by the Lee Kong Chian Lecture Theatre, and the canteen's stalls and tables.
- Small slopes and outdoor steps. The free height data has one point about every 30 m.
- The Arc's terraces.
- Zebra crossings come from map data. Their yellow blocks, striped poles and black and white kerbs follow the usual pattern seen in Street View, not each crossing. Street lamps stand at even gaps.
- Building sites for the new train line look as they did in July 2024 (Street View) and in Google Earth. They change often.
- The halls: outlines, floors and positions are from map data. Walls, colours, name boards, porches and link bridges were drawn by eye after the photos on NTU's housing pages and Street View (2018 for Halls 8 to 11, 2021 to 2024 for the rest). Which Hall 6 block is yellow and which is blue is a guess, and so is the exact spot of each name board. Only the outside can be visited. Hall 1 is being renovated from June 2026 for about a year.
- The AIA Canopy: laid out after an NTU event floor plan of October 2025 and photos. The steps up to the stage are a guess.
- Open car parks: their outlines are from map data. The marked spaces, parked cars and trees between the rows are filled in by a rule (`tools/parking.py`).
- Forest: its edges are from map data, but single trees are placed at random. The satellites see treetops, so 7 m is taken off the ground height there.
- Surface textures are drawn by code, not taken from photos. The drawings on the Hive's stair towers, the roof units and the pool in the art school's yard are only roughly like the real ones.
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
node tools/build_walks.mjs
```

The last step works out the walks that students take. Run it again after moving a place or a prof as well. If it is left out after the map changes, the students fall back to the shorter walks inside `campus.json`.

The map is made only from the open data above. Photos and Street View were used to look and compare, never copied.

## Credits

Bus routes and stop positions from OpenStreetMap; stop names and order checked against [NTU's campus shuttle page](https://www.ntu.edu.sg/about-us/visiting-ntu/internal-campus-shuttle) in December 2026. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License, via [Overture Maps Foundation](https://overturemaps.org). Ground heights: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Also SRTM data via [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). 3D rendering by [three.js](https://threejs.org) (MIT, see `vendor/three.LICENSE`). Font: [Overpass](https://overpassfont.org) (SIL Open Font License, see `vendor/fonts/overpass.LICENSE`).
