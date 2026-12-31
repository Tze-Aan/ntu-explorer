"""Turns open map data into data/campus.json, the file the game loads.

Run fetch_map.py and fetch_terrain.py first (see README). Units are metres; x is
east, y is north, measured from a point near the middle of the North Spine.
Height 0 is Level 1, the level that the whole campus counts from. One storey in
the spines is taken as 4.3 m, so B5 (the ground floor of The Hive) is at -21.5.
"""
import heapq, json, math, os, random, sys
from shapely.ops import substring
import numpy as np
import shapely, shapely.affinity, shapely.ops, shapely.geometry as g
from shapely.ops import unary_union
from shapely.prepared import prep
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shapes as real
from parking import spaces

SRC = sys.argv[1] if len(sys.argv) > 1 else 'map-data'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'campus.json')
LON0, LAT0 = 103.6812, 1.3455
W, S, E, N = -520, -470, 1000, 1220      # edges of the playable area
CELL = 2                                # route-finding grid size
random.seed(7)
STOREY = 4.3
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574

def load(t):
    out = []
    for f in json.load(open(f'{SRC}/{t}.geojson'))['features']:
        s = shapely.transform(g.shape(f['geometry']),
                              lambda a: np.c_[(a[:, 0] - LON0) * KX, (a[:, 1] - LAT0) * KY])
        out.append((s, f['properties'], (f['properties'].get('names') or {}).get('primary')))
    return out

def polys(s):
    if s.is_empty: return []
    if s.geom_type == 'Polygon': return [s]
    return [p for q in getattr(s, 'geoms', []) for p in polys(q)]

area = g.box(W, S, E, N)
near = lambda s, x, y, r=12: s.distance(g.Point(x, y)) < r

# ---- Levels and shapes that open map data does not have ------------------------
# Worked out from NTU's own floor plan of the North Spine, photos, a student guide
# to the shortcuts between the spines, and satellite height data.
rect = lambda x0, y0, x1, y1: g.box(x0, y0, x1, y1)
raw = [(q, p, n) for s, p, n in load('building') for q in polys(s)]
outline = lambda x, y: max((q for q, _, _ in raw if q.contains(g.Point(x, y))), key=lambda q: q.area)
north, plaza_b, south = outline(-36, 100), outline(-118, 189), outline(100, -315)
admin_link = outline(-60, -85)
plaza_b = plaza_b.difference(north).buffer(0)
drum = max(polys(north.intersection(rect(-90, 190, 20, 270))), key=lambda q: q.area)
tct = outline(-11, -30)

u = 1 / 2 ** .5
ks = lambda k, t: ((k + t) * u, (t - k) * u)                 # along and across the South Spine, which runs diagonally
band = lambda k0, k1, t0=-400, t1=200: g.Polygon([ks(k0, t0), ks(k1, t0), ks(k1, t1), ks(k0, t1)])
L2, B2, B3, B4, B5 = STOREY, -2 * STOREY, -3 * STOREY, -4 * STOREY, -5 * STOREY
big = lambda q: [p for p in polys(q) if p.area > 6]
def tidy_loop(r):                                              # no doubled points: the browser then fills holes and leaves gaps
    q = [[round(a, 1), round(b, 1)] for a, b in r.coords[:-1]]
    return [p for i, p in enumerate(q) if p != q[i - 1]]
def rings(p):
    whole = polys(p.buffer(-.06, join_style=2).buffer(.06, join_style=2))       # hair-thin spikes confuse it as well
    p = g.polygon.orient(max(whole, key=lambda q: q.area) if whole else p)
    return [q for q in map(tidy_loop, [p.exterior, *p.interiors]) if len(q) > 2]
sector = lambda c, r0, r1, a0, a1: g.Polygon([(c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))
    for r, turn in ((r1, 1), (r0, -1)) for a in np.linspace(a0, a1, 40)[::turn]])

# North Spine, Level 1. Two wings of Block N2.1 with an open walkway between them, then a
# covered concourse and a car park, both underneath the Level 2 deck.
# Block N2.1 stands on a slope: Level 1 is at the plaza, four storeys above the road on its west side.
# On Level 1 an open lane with two light wells at its west end. Koufu is on Level 2, over the south wing.
WELLS = [rect(-143.5, 183.5, -135.3, 190.6), rect(-143.5, 174.6, -135.3, 181)]
WELL_STAIRS = [rect(-142.4, 183.5, -135.3, 185.5), rect(-142.4, 179, -135.3, 181)]
KOUFU = g.Polygon([(-94.6, 174.9), (-134.7, 174.9), (-140.3, 174.3), (-146.2, 172.6), (-150.8, 170.6), (-155.9, 167.2), (-160.2, 162.6), (-163.1, 162.3), (-163.1, 150.4), (-99, 150.4), (-99, 161.7), (-94.6, 161.7)])
STALLS, BACK_ROOM = rect(-140.3, 150.4, -101, 159.4), rect(-150.3, 152, -140.3, 159.4)
KOUFU_HALL = KOUFU.difference(STALLS).difference(BACK_ROOM).buffer(-.02)
KOUFU_DECK = rect(-107.2, 174.88, -92, 189.3)                        # the covered deck in front of its doors
LOOKOUT = rect(-146.2, 172.5, -143.5, 192).union(g.Point(-144.6, 182.2).buffer(3.1, 32).intersection(rect(-143.6, 170, -130, 200))).difference(KOUFU)
DRUM_ROUND = shapely.affinity.scale(g.Point(-136, 211.2).buffer(1, 48), 26.6, 20.4).intersection(rect(-200, 180, -136, 240))     # the round glass tower
walkway = plaza_b.intersection(rect(-146.2, 174.9, -72, 193)).union(rect(-150.8, 180.7, -146.1, 183.7)).difference(unary_union(WELLS)).difference(DRUM_ROUND)
seats = KOUFU.union(rect(-95, 161.7, -89, 174.9)).intersection(rect(-200, 162, -89, 174.92))              # in front of McDonald's, Subway, Starbucks and Blue Ocean
lt1a = plaza_b.intersection(sector((-124, 230), 0, 37, -90, 0))
# The AIA Canopy: an open court with a stage at its north end, timber steps on its east side and two stairs
# to Level 2. Laid out after the floor plan of NTU's homecoming fair of October 2025 and photos.
court = unary_union([rect(-90, 192.2, -71.5, 219.7), rect(-74.8, 219.7, -71.5, 224.6)]).difference(lt1a)
NORTH_EXIT = rect(-86.5, 225.4, -68, 233)                             # behind the stage: the way out to the road, past the Global Lounge
STAGE, STAGE_Z, LANDING = rect(-88.2, 219.7, -74.8, 224.6), 1.1, 2.4
lt1 = sector((-89.5, 142.2), 0, 27.8, 0, 90)
corner_shops = g.Polygon([(-89, 176), (-76.5, 175.6), (-76.5, 179.6), (-71.4, 179.6), (-61.8, 170), (-60.6, 163.8), (-68, 163.8)]).difference(lt1.buffer(1.2))   # Venture Drive Coffee, Soup Spoon Union, Paik's Bibim
near_lt1 = plaza_b.intersection(rect(-89, 150, -71, 175)).difference(lt1.buffer(.5)).difference(corner_shops)
concourse = rect(-61.5, 127, -13.5, 213).union(rect(-72, 151, -61.5, 214.2)).difference(lt1.buffer(.5)).difference(rect(-14.1, 174.9, -13, 214))
carpark_n = rect(-61.5, -49.4, -13.5, 127).intersection(north).difference(tct).difference(rect(-32, -60, 20, -4))
exits = [rect(-13.6, 148, 3, 156), rect(-13.6, 92, 3, 100), rect(-13.6, -2, 3, 8), rect(-73, 138, -61.4, 147), rect(-73, 42, -61.4, 52)]
SHOPS_1 = [g.Polygon([(-68.9, 186), (-68.9, 198), (-46.4, 198), (-46.4, 181), (-60.4, 181)]), rect(-61.9, 200.6, -46.4, 213), rect(-28.4, 175, -14, 213), rect(-56, 130, -43.6, 167), rect(-31, 130, -16.3, 167),
           rect(-89, 187.5, -83, 193.5), rect(-91.5, 181.6, -84.5, 187.4)]    # the last two are Boost and Bismillah Biryani
under = unary_union([concourse, carpark_n, *exits]).intersection(north.union(plaza_b))
MURAL = rect(-66.5, 204.6, -62, 214.2)                                # a tall white block behind the timber steps
bridge = rect(-92, 179.4, -71, 192.2).union(KOUFU_DECK).union(rect(-90, 192, -85.6, 195.3))   # Level 2 between the deck and the food court
terrace = g.Polygon([(-89, 175.3), (-63.7, 175.3), (-63.7, 166), (-60, 166), (-60, 142.2), (-89.5, 142.2)]).difference(lt1)      # on top of the shops round LT1
voids = [rect(-71.6, 199.4, -62, 214.2), rect(-42.8, 175, -31.5, 189.5), rect(-42.8, 128, -31.5, 166.7), rect(-42.8, 80, -31.5, 119), rect(-42.8, 34, -31.5, 72.6), rect(-42.8, -13.5, -31.5, 24.4)]
beds = [rect(-41.5, 82, -33, 117), rect(-41.5, 36, -33, 70), rect(-41.5, -11, -33, 7)]   # gardens in the car park, open to the sky

# South Spine: a Level B2 deck between two wings, a car park below it, and the round end: one white
# curved building with Lee Kong Chian LT inside it (B2 and up) on top of the tall canteen hall (B4).
RC = ks(313, -146.2)
upper = south.intersection(band(0, 100)).intersection(band(0, 400, -400, -140))
arms = south.intersection(band(96, 290)).difference(upper)
middle = g.Polygon([ks(*q) for q in ((100, -170), (100, -151), (112, -151), (112, -126), (146, -126), (146, -118), (290, -118), (290, -170))]).difference(south)
holes = [band(k0, k1, -154.5, -136.5) for k0, k1 in ((120, 130.5), (133, 161), (169, 209), (217, 256.5), (266, 289))]
arms = arms.difference(holes[-1])          # the last court lies inside the outline of the building
struts = [[*(round(float(v), 1) for v in ks(k, t)), way] for k0, k1 in ((120, 130.5), (133, 161), (169, 209), (217, 256.5), (266, 289)) for k in np.arange(k0 + 3.2, k1 - 1.5, 6.5) for t, way in ((-155, 1), (-136, -1))]      # slanted supports along the courts
tail = south.intersection(band(290, 400)).union(band(289.9, 300, -160, -128))
lkc = south.buffer(-1.6).intersection(sector(RC, 0, 31, -108, 14)).union(sector(RC, 0, 6, 0, 360))
foyer = tail.difference(lkc)
stall_ring = sector(RC, 14.5, 18.5, -140, 8)
kitchen = g.Point(RC).buffer(14.5, 32).union(band(289, 313, -160, -139)).union(stall_ring)
canteen = south.intersection(band(281, 400, -139, 0)).union(south.intersection(sector(RC, 14, 40, -142, 45))).difference(g.Point(RC).buffer(14.5, 32))
carpark_s = middle.intersection(band(104, 281)).buffer(-.2)
round_end = south.intersection(band(290, 400))
shell = max(polys(round_end.difference(round_end.buffer(-1.1)).intersection(band(291.2, 400))), key=lambda p: p.area)
lid = round_end.buffer(-1.05)
dining = outline(136.5, -349.5)           # the curved canopy over the seats outside the canteen
cheers = band(268, 281, -137.5, -120).intersection(middle.union(south))
CEIL = STOREY - .4                        # headroom under a deck

# Walkable floors: outline, height, ceiling height (None is open sky), floor look, what is above it.
# 'storeys' draws a building on top, 'deck' only a ceiling, because the floor above is drawn by itself.
linkway = rect(-66, -150, -56, -58.6).difference(unary_union([q.buffer(.5) for q, _, n in raw if n == 'Nanyang Auditorium'])).difference(south)
F = lambda q, z, c, look, above='deck', thin=False: [(p, z, c, look, above, thin) for p in big(q)]
west = rect(-200, 160, -92, 200)            # the food lane has pale stone and planks, the stripes start at the plaza
floors = F(unary_union([walkway, court]).difference(bridge).difference(west), 0, None, 'lines') + F(walkway.difference(bridge).intersection(west), 0, None, 'pale') + F(seats.intersection(west), 0, CEIL, 'plank') + F(unary_union([walkway, court]).intersection(bridge), 0, CEIL, 'lines') + F(STAGE, STAGE_Z, None, 'timber') + F(unary_union([seats.difference(west), near_lt1]).difference(walkway), 0, CEIL, 'lines')
floors += F(KOUFU_HALL, L2, L2 + 3.7, 'cocoa', 'deck', True) + F(LOOKOUT, L2, None, 'umber', thin=True)
for w, st in zip(WELLS, WELL_STAIRS): floors += F(w.difference(st), -STOREY, None, 'pale')
drum_low = drum.intersection(rect(-100, 213, 50, 300)).difference(rect(-72, 213, -68.5, 220.5)).difference(rect(-72, 213, -62, 214.2))
floors += F(concourse.difference(unary_union(voids)).difference(walkway).difference(court), 0, CEIL, 'lines') + F(unary_union([carpark_n, *exits]).intersection(north).difference(unary_union(voids)), 0, CEIL, 'tarmac')
for v in voids: floors += F(v.intersection(under), 0, None, 'lines' if v.centroid.y > 127 else 'tarmac')
floors += F(KOUFU_DECK, L2, L2 + 3.3, 'umber', 'deck', True)
floors += F(unary_union([north, bridge.difference(KOUFU_DECK), terrace]).difference(drum.difference(rect(-73, 186, -60, 213))).difference(tct).difference(lt1).difference(unary_union(voids)), L2, None, 'deck', thin=True)
floors += F(NORTH_EXIT.union(rect(-74.8, 224.5, -71.5, 225.5)).difference(drum.buffer(.05)), 0, None, 'lines')
floors += F(linkway, 0, STOREY - .1, 'stripe', 'link') + F(upper, 0, STOREY - .1, 'brick', 'storeys')
floors += F(arms, B2, B2 + STOREY - .1, 'brick', 'storeys') + F(middle.difference(unary_union(holes)), B2, None, 'deck', thin=True)
floors += F(foyer, B2, B2 + 2 * STOREY - .4, 'tile', 'deck', True) + F(canteen, B4, B2 - .5, 'cream') + F(dining.difference(canteen.buffer(.02)), B4, B4 + 4.1, 'slate', 'canopy') + F(carpark_s.difference(unary_union(holes)), B3, B3 + CEIL, 'tarmac')
for v in holes: floors += F(v.intersection(carpark_s).difference(band(266, 290)), B3, None, 'brick') + F(v.intersection(band(266, 290)).difference(cheers), B3, None, 'brick')
forecourt = unary_union([rect(-54, -66, -31.8, -58.6), rect(-31.8, -66, 12, -57), rect(-52.5, -58.7, -31.8, -49.3)])
TCT = 1.9
floors += F(forecourt, 0, None, 'bands') + F(rect(-31.8, -51, 8.5, -42.3), TCT, None, 'brick')
# The round landing of Koufu's stairs, and the spiral stairs in the north court
floors += F(g.Point(-115.6, 182.1).buffer(2.3, 24).intersection(rect(-120, 170, -115.6, 190)), 2.6, None, 'umber', thin=True)
SPIRAL = (-33.9, 178.4); SPIRAL_AT = lambda a: (SPIRAL[0] + 1.3 * math.cos(math.radians(a)), SPIRAL[1] + 1.3 * math.sin(math.radians(a)))
floors += F(rect(-36.1, 174.9, -34.3, 178.4), L2, None, 'umber', thin=True)
# Stairs: outline, start point and height, end point and height, ceiling, what is above it
stairs = [(rect(-73, 188, -68.9, 198.2), (-71, 198.2), 0, (-71, 188.3), L2, None, None),       # both sides of the AIA Canopy
          (rect(-90, 195.2, -85.6, 204.4), (-87.8, 204.4), 0, (-87.8, 195.5), L2, None, None),
          (rect(-71.6, 202, -66.5, 214.2), (-71.6, 208), 0, (-67.8, 208), LANDING, None, 'timber'),   # the big timber steps under the mural
          (rect(-77, 217.6, -75, 219.8), (-76, 217.6), 0, (-76, 219.6), STAGE_Z, None, 'timber'),
          (rect(-88, 217.6, -86, 219.8), (-87, 217.6), 0, (-87, 219.6), STAGE_Z, None, 'timber'),
          (rect(-115.6, 180, -107.2, 182), (-107.6, 181), 0, (-114.7, 181), 2.6, None, None),      # Koufu's stairs: up to a round landing, and back
          (rect(-115.6, 182.2, -107.2, 184.2), (-114.8, 183.2), 2.6, (-107.4, 183.2), L2, None, None),
          (WELL_STAIRS[0], (-135.5, 184.5), 0, (-142, 184.5), -STOREY, None, None), (WELL_STAIRS[1], (-135.5, 180), 0, (-142, 180), -STOREY, None, None),
          *[(sector(SPIRAL, .3, 2.1, a, a + 30.5), SPIRAL_AT(a), L2 * (a - 270) / 270, SPIRAL_AT(a + 30), L2 * (a - 240) / 270, None, 'spiral') for a in range(270, 540, 30)],
          (rect(-39.6, 10.5, -34.6, 24.5), (-37, 10.5), 0, (-37, 24.1), L2, None, None),
          (rect(-66, -58.6, -52.5, -47.5), (-60, -58.6), 0, (-60, -50), L2, None, None),
          (rect(-31.8, -57, 8.5, -51), (-12, -57), 0, (-12, -51.6), TCT, None, None),       # the wide steps to Tan Chin Tuan LT
          (band(100, 118, -178, -164), ks(100, -171), 0, ks(117.6, -171), B2, STOREY - .1, 'storeys'),
          (band(216.9, 227, -141.5, -137), ks(217, -139), B2, ks(226.5, -139), B3, None, None),
          (band(295, 313, -127, -121), ks(295.4, -124), B2, ks(312.6, -124), B4, B2 + 2 * STOREY - .4, 'deck')]
cut = unary_union([t[0] for t in stairs])
floors = [(q, *f[1:]) for f in floors for q in big(f[0].difference(cut))]

# ---- Buildings -------------------------------------------------------------
STYLE = {'BLK 4 (Canteen & Library)': 'fins', 'The Arc - Learning Hub North': 'arc', 'Nanyang Auditorium': 'auditorium', 'NTU Administration Building': 'admin',
         'Nanyang Business School at Wee Cho Yaw Plaza': 'gaia', 'School of Art, Design and Media': 'grass',
         'Chinese Heritage Centre': 'heritage', 'New Innovation Centre': 'slab', 'University Health Service': 'hall', 'Lee Kong Chian School of Medicine (Yunan Campus)': 'glass'}
# Roof heights read from the satellite surface model and photos, for the joined-up spine blocks.
TOP = {'Research Support Building': 5.5, 'Common block': -16.5, 'School of Mechnical and Aerospace Engineering': 13, 'College of Computing and Data Science': 13, 'Asian School of the Environment': 13,
       'School of Civil and Environmental Engineering': 13, 'LT19A': 9, 'LT2A': 9, 'Tan Chin Tuan Lecture Theatre': 11, 'Academic Block North': 7,
       'The Arc - Learning Hub North': 8, 'NTU Administration Building': 23, 'Nanyang Auditorium': 13,
       'S. Rajaratnam School of International Studies (S4)': .5, 'Nanyang Business School (S3)': 5, 'School of Humanities and Social Sciences': -3,
       'School of Electrical and Electronic Engineering (S1)': 6, 'School of Electrical and Electronic Engineering (S2)': -1.2,
       'Research Techno Plaza': 12, 'SIMTECH Valley Block': -4.7, 'The Wave Sport Hall': -11, 'SAF-NTU Academy': -4, 'S2.1': 1, 'S2.2': 1}
SIGN = {'School of Mechnical and Aerospace Engineering': 'N3', 'College of Computing and Data Science': 'N4', 'Asian School of the Environment': 'N2',
        'School of Civil and Environmental Engineering': 'N1', 'S. Rajaratnam School of International Studies (S4)': 'S4', 'Nanyang Business School (S3)': 'S3',
        'School of Electrical and Electronic Engineering (S1)': 'S1', 'School of Electrical and Electronic Engineering (S2)': 'S2'}
# Halls and the places round them, by where they stand and what they are called. Checked against Street View.
RED_BRICK = {f'Block {i}' for i in range(41, 57)} | {'Common block'}                       # Halls 8 to 11
TOWERS = {'Hall of Residence 7', 'Tamarind Hall', 'Saraca Hall', 'Graduate Hall 1', 'Graduate Hall 2'}
def hall_style(name, q, fl):
    n, x, y = name or '', q.centroid.x, q.centroid.y
    if n in RED_BRICK: return 'redhall'
    if n in TOWERS or n.startswith(('Blk 19', 'Blk 20', 'Blk 21', 'Block 100', 'Block 102')): return 'tower'
    if n.startswith(('Blk 16', 'Blk 3A', 'Blk 3B', 'Blk 3C', 'Blk 3D', 'Blk 3E', 'BLK 1 ')) and q.area < 900: return 'limehall'
    if n.startswith(('Blk 17', 'Blk 18')): return 'pinkhall'                                # Pioneer and Crescent Halls
    if n in real.BROWN: return 'brownhall'
    if any(q.contains(g.Point(p)) for p in real.OFFICE): return 'office'
    if 'Reservoir' in n: return 'reservoir'
    if n in ('Sport Hall', 'The Wave Sport Hall') or 'Swimming Complex' in n: return 'sports'
    if x < 280: return 'hall' if n.startswith(('Blk 5', 'Blk 6', 'Blk 7')) or (y > 540 and x > -130) else 'slab'
    if fl and fl >= 7: return 'tower'
    if n in ('Nanyang Executive Center', 'Nanyang House', 'Campus Club House', 'Learning Vision NTU') or (x > 600 and y < -280): return 'slab'
    return 'hall'
FLOORS = {'Common block': 2, 'Block 49': 4, 'Campus Club House': 2, 'The Wave Sport Hall': 4, 'BLK 4 (Canteen & Library)': 4, 'School of Physical and Mathematical Sciences': 5, 'Research Techno Plaza': 4}
# Roads and paths that pass underneath a building.
tunnels = []
# Nanyang Drive runs under the medical school. Street View shows it; the open map does not.
for s, p, name in load('segment'):
    if name == 'Nanyang Drive' and s.intersects(g.box(-310, -95, -285, -55)): tunnels += [s.intersection(g.box(-310, -96, -280, -50)).buffer(5.2, cap_style='square')]
# The white bridge from the medical school to Biological Sciences stands on round columns, open underneath.
tunnels.append(g.Polygon([(-294.2, -62.2), (-253.2, -62.6), (-252.3, -71.6), (-282, -71.1), (-282.7, -82.7), (-285.3, -84.4)]).buffer(.15))
# The elevated Jurong Region Line, still being built. Two tracks on concrete piers, with three stations.
tracks = [s.intersection(area) for s, p, _ in load('segment') if p['subtype'] == 'rail' and 'Jurong Region' in str(p.get('names')) and s.intersects(area)]
tracks = [q for s in tracks for q in ([s] if s.geom_type == 'LineString' else s.geoms) if q.length > 60]
on_rail = lambda q, name, p: name is None and p.get('class') is None and q.area > 1200 and unary_union(tracks).intersection(q).length > 60
for s, p, _ in load('segment'):
    for f in p.get('road_flags') or []:
        if 'is_tunnel' in f['values'] and s.length > 1:
            a, b = f.get('between') or (0, 1); c = substring(s, a, b, normalized=True)
            if c.length > 1: tunnels.append(c.buffer(2.2 if p['class'] == 'footway' else 4.6, cap_style='square'))
tunnels.append(g.Polygon([(389.1, 977.8), (402.4, 997.5), (388.5, 1006.9), (375.2, 987.2)]))           # the drive below Tamarind Hall
tunnels.append(g.Polygon([(-9.2, 665.4), (-2.9, 673.9), (6.9, 665.5), (.4, 658.6)]))     # the road below Hall 13
tunnels.append(g.box(-15, 612, -5, 629))          # the open study corner of Hall 12, between its two gardens
tunnels.append(g.box(721.5, 950, 746, 976))       # North Hill, Block 19A: an open floor on columns
tunnels.append(g.box(498.7, 1096, 531, 1117))     # Graduate Hall 2: the open corner between the wings
tunnels = unary_union(tunnels)
CLEAR = 4.6                                 # headroom under a building
stations = []
found, hive, shelters = [], None, []        # found: outline, name, storeys, style, base (None: ground), top
for q, p, name in raw:
    q = g.Polygon(q.exterior, [h for h in q.interiors if g.Polygon(h).area > 60]).simplify(.35)
    if q.area < 12 or not area.contains(q.centroid) or real.dropped(q): continue
    porch = q.contains(g.Point(645, 927))                                                          # the high open porch of the flats at Nanyang Crescent
    if p.get('class') == 'shelter' and not name or porch or q.contains(g.Point(880, 1149)) or q.contains(g.Point(562, 968)):       # an open roof on posts, most of them at bus stops
        c = list(q.minimum_rotated_rectangle.exterior.coords); i = max((0, 1), key=lambda i: math.dist(c[i], c[i + 1]))
        shelters.append([round(q.centroid.x, 1), round(q.centroid.y, 1), round(math.dist(c[i], c[i + 1]), 1), round(math.dist(c[i + 1], c[i + 2]), 1), round(math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0]), 3)] + [5.4] * porch)
        continue
    if on_rail(q, name, p):
        stations.append(q)
        if not q.intersects(real.PIT): found.append((q, 'JRL station (under construction)', 1, 'station', 'over', None))
        continue
    if name == 'The Hive': hive = q; continue
    if any(q.intersection(o).area > .5 * q.area for o in (north, plaza_b, south, admin_link)): continue
    fl = p.get('num_floors') or FLOORS.get(name) or (1 if q.area < 160 else 3)
    style = STYLE.get(name) or hall_style(name, q, fl)
    fl, style = real.seen(q, fl, style)
    if style == 'reservoir': fl = 1
    if name and 'Pavilion' in name and 'Lake' not in name: style, fl = 'pavilion', 1
    for q in big(real.opened(q).difference(unary_union([f[0] for f in floors] + [t[0] for t in stairs]).buffer(.05))):
        for whole, high in real.stepped(q, fl):
            for part in big(whole.difference(tunnels)): found.append((part, name, high, style, None, (TOP.get(name) if high == fl else None) or real.high(q)))
        for part in big(q.intersection(tunnels)): found.append((part, name, fl, style, 'over', TOP.get(name) or real.high(q)))
# The viaduct stops where the station at Nanyang Crescent is still an open pit.
tracks = [q for c in [t.difference(real.GAP) for t in tracks] for q in ([c] if c.geom_type == 'LineString' else c.geoms) if q.length > 40]
for q, style, fl in real.EXTRA: found.append((q, None, fl, style, None, None))
def block(q, style, base, top, name=None):
    for q in big(q): found.append((q, name, 0, style, base, top))
for i, f in enumerate(found):
    if f[0].distance(g.Point(-11, -30)) < 1: found[i] = f[:3] + ('tct',) + f[4:]
# The square tower of Research Techno Plaza stands four storeys above the rest
tower = rect(-221.5, -303, -186.5, -270.2); rtp = next(i for i, f in enumerate(found) if f[1] == 'Research Techno Plaza')
found.append((max(polys(found[rtp][0].intersection(tower)), key=lambda p: p.area),) + found[rtp][1:5] + (30,)); found[rtp] = (max(polys(found[rtp][0].difference(tower)), key=lambda p: p.area),) + found[rtp][1:]
# The low west wing of the Nanyang Executive Centre has a red tiled roof
wing = g.Polygon([(680, 625), (694, 650), (711.5, 634.2), (722, 630), (722, 605)]); nec = next(i for i, f in enumerate(found) if f[1] == 'Nanyang Executive Center')
found.append((max(polys(found[nec][0].intersection(wing)), key=lambda p: p.area), 'Nanyang Executive Center, west wing', 2, 'hall', None, -12)); found[nec] = (max(polys(found[nec][0].difference(wing)), key=lambda p: p.area),) + found[nec][1:]
# The low half of the centre: a front wing with a red roof, a round hall under a glass roof and a terrace; only the hotel wing behind has six storeys
nec = next(i for i, f in enumerate(found) if f[1] == 'Nanyang Executive Center'); left = found[nec][0]
for part, name, top in ((g.Point(725, 644.3).buffer(17.3), 'round hall', -12), (rect(722, 600, 755.5, 630), 'front wing', -12), (rect(722, 630, 757, 672), 'terrace', -18)):
    found.append((max(polys(left.intersection(part)), key=lambda p: p.area), 'Nanyang Executive Center, ' + name, 3, 'slab', None, top)); left = left.difference(part)
found[nec] = (max(polys(left), key=lambda p: p.area),) + found[nec][1:5] + (-5.6,)
# The restaurant at the north end of the clubhouse, under one long roof that slopes down to the road
part = g.Polygon([(733.9, 579.4), (731, 600), (770, 600), (756, 572.9)]); club = next(i for i, f in enumerate(found) if f[1] == 'Campus Club House' and f[0].contains(g.Point(748, 560)))
found.append((max(polys(found[club][0].intersection(part)), key=lambda p: p.area), 'Campus Club House, restaurant', 1, 'slab', None, -23.2)); found[club] = (max(polys(found[club][0].difference(part)), key=lambda p: p.area),) + found[club][1:5] + (-18.7,)
# The round block at the entrance of Hall 4
i = next(i for i, f in enumerate(found) if f[0].intersects(g.Point(465, -140).buffer(2)))
found[i] = (found[i][0], 'Hall 4, round block', 3, 'drumlow', None, -14.5)
# 12 Nanyang Hill: plain cream walls and a flat roof
i = next(i for i, f in enumerate(found) if f[0].contains(g.Point(622, 442)))
found[i] = (found[i][0], '12 Nanyang Hill', 3, 'slab', None, None)
# N3 and N4 end in lower wings towards Faculty Avenue
for name, east, top in (('School of Materials Science and Engineering', rect(181, 80, 215, 160), 8.6), ('School of Mechnical and Aerospace Engineering', rect(166, 150, 215, 230), 6.5)):
    for i, f in enumerate(list(found)):
        if f[1] != name or f[0].intersection(east).area < 20: continue
        rest = polys(f[0].difference(east)); low = polys(f[0].intersection(east))
        if rest: found[i] = (max(rest, key=lambda p: p.area),) + f[1:]
        for k, part in enumerate(low if rest else low[1:]): found.append((part, name + ', east wing', 3, 'slab', None, top))
        if not rest: found[i] = (low[0], name + ', east wing', 3, 'slab', None, top)
# The front of 62 Nanyang Drive is lower than the blocks behind it
i = next(i for i, f in enumerate(found) if f[1] == 'School of Chemical and Biomedical Engineering (SCBE - CBE)' and f[0].distance(g.Point(-292, 0)) < 2); part = rect(-294, -22.2, -283, 20)
found.append((max(polys(found[i][0].intersection(part)), key=lambda p: p.area), '62 Nanyang Drive, front', 3, 'slab', None, 1.2)); found[i] = (max(polys(found[i][0].difference(part)), key=lambda p: p.area),) + found[i][1:]
# In front of Gaia stands an open timber porch, not a building
found = [f for f in found if not (f[1] is None and f[0].intersects(rect(255, -386, 278, -362)))]
# SIMTech's stair towers are round (drawn in src/details.js), not square; the neck beside Canteen 2 is an open walk between brick columns
for spot, part in (((165, 345), g.Polygon([(143.6, 334.6), (182.1, 402.2), (172, 408), (133, 340)])), ((475, 318), rect(463, 296.4, 472.4, 306.4))):
    i = next(i for i, f in enumerate(found) if f[0].contains(g.Point(spot))); found[i] = (max(polys(found[i][0].difference(part)), key=lambda p: p.area),) + found[i][1:]
block(drum_low, 'drum', None, L2, 'Lee Wee Nam Library')
block(drum.difference(rect(-73, 186, -60, 213)), 'drum', L2, 21, 'Lee Wee Nam Library')
# Block N2.1: shops on Level 1, the food court and offices above them, LT1A and LT1 beside them.
south_wing = KOUFU.union(rect(-99.1, 150.4, -89, 171))
PODIUM = -2 * STOREY                                                    # the top of the white base along the road
block(plaza_b.intersection(rect(-200, 140, -128, 260)).union(plaza_b.intersection(rect(-200, 170, -163, 200))).difference(plaza_b.intersection(rect(-146.2, 150, -100, 191))), 'base', None, PODIUM)
block(KOUFU, 'shops', None, -.6)
block(south_wing.difference(seats), 'shops', 0, L2 - .05)
block(south_wing.difference(KOUFU), 'shops', L2, 8); block(KOUFU, 'fascia', L2 + 3.72, 8.9)
block(KOUFU.difference(KOUFU.buffer(-.3)).intersection(rect(-200, 150, -89, 161.9)), 'shops', L2, L2 + 3.72)
block(DRUM_ROUND.buffer(-1.6), 'glass', None, 8.6); block(rect(-136.2, 192, -127.1, 232), 'plain', None, 9.8)
block(lt1a, 'drumlow', 0, 9, 'LT1A'); block(lt1, 'drumlow', 0, 10.5, 'LT1'); block(corner_shops, 'shops', 0, 4.1)
for q in SHOPS_1: block(q, 'shops', 0, 3.95 if q.bounds[0] > -72 else 3.6)
block(MURAL, 'mural', 0, 18.9); block(rect(-90.6, 192.2, -90, 219.7).difference(lt1a), 'mural', 0, 5.6)
# What closes off Level 1 under the deck
block(north.intersection(rect(-80, -60, 10, 213)).difference(unary_union([under, tct, lt1.buffer(1), *[t[0] for t in stairs]])), 'under', -1, L2 - .5)
block(kitchen, 'shops', B4, B4 + STOREY); block(lkc, 'lkc', B2, B2 + 2 * STOREY - .4, 'Lee Kong Chian Lecture Theatre')
luckin = sector(RC, 30.5, 33.8, -144, -122); block(luckin, 'shops', B4, B4 + STOREY - .2)
block(cheers, 'shops', B3, B3 + CEIL)
# Lecture theatres on both sides of the South Spine deck
for k0, k1, t0, t1 in ((138, 193, -182, -166), (236, 286, -182, -166), (186, 245, -127, -112), (278, 292, -121, -112)): block(south.intersection(band(k0, k1, t0, t1)), 'plain', B2, B2 + STOREY)
# The white walls round the round end: tall windows at the canteen, bands of windows above, and a dark roof
ends = lambda a0, a1: g.Polygon([(112, -321)] + [(112 + 80 * math.cos(math.radians(a)), -321 + 80 * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 9)])
ROAD_END = ends(38, 100)                                                # towards the Hive the round end is a plain panelled wall down to the road
block(shell.difference(ROAD_END), 'glass', B4 + 3.3, B2 - .5); block(shell.intersection(ROAD_END), 'base', None, B2 - .5, 'South Spine, road end'); block(shell, 'slab', B2 - .5, 5.2, 'South Spine'); block(lid, 'lid', -.35, 4.5)
block(south.buffer(.25, join_style=2).difference(south.buffer(-.9)).intersection(band(246, 291.4, -118, -100)), 'slab', None, 5.2, 'South Spine, road side')       # the wall on the side of Nanyang Avenue
# North Spine deck: two terraced bars with a long open court between them.
WEST, EAST = -55, -15
bars = [dict(x0=-72, x1=WEST, y0=-50, y1=146, lts=[['LT5', 98, 78], ['LT6', 72, 52], ['LT7', -4, -22], ['LT8', -26, -44]], towers=[139, 109, 45, 8, -47]),
        dict(x0=2, x1=EAST, y0=-14, y1=186, lts=[['LT3', 52, 34], ['LT4', 30, 12]], towers=[183, 160, 90, 62, 4])]
wall = []
for b in bars:
    inner = b['x1'] + (5 if b['x1'] > b['x0'] else -5) * -1
    gaps = unary_union([rect(-90, 74, 90, 76), rect(-20, 120, 90, 127)])
    wall += big(rect(min(b['x0'], inner), b['y0'], max(b['x0'], inner), b['y1']).difference(gaps).intersection(north))
    b['wall'] = inner
planters = beds
gardens = [rect(x, y, x + 4, y + 8) for x in (-51.8, -25.6) for y in (131, 143, 155)]      # beds with timber benches round them, on the deck under the glass roof
rounds = [[b['x1'], y, 4.2] for b in bars for y in b['towers']]
fins = [[b['x1'], y, .45] for b in bars for y in range(b['y0'] + 4, b['y1'], 8) if all(abs(y - t) > 5.5 for t in b['towers']) and not 118 < y < 129]

# The Hive: one round tower for each lobe of its outline, around an open atrium.
hc = hive.centroid
ring = [hive.exterior.interpolate(i / 720, normalized=True) for i in range(720)]
d = [r.distance(hc) for r in ring]
peaks = [i for i in range(720) if d[i] == max(d[(i + k) % 720] for k in range(-22, 23))]
towers = []
for i in peaks:
    a = math.atan2(ring[i].y - hc.y, ring[i].x - hc.x); r = 6.2
    towers.append([round(hc.x + (d[i] - r) * math.cos(a), 1), round(hc.y + (d[i] - r) * math.sin(a), 1), r])
# Twelve in real life. The outline shows eleven, because a stair tower hides the last one.
hive_block = unary_union([g.Point(x, y).buffer(4.4) for x, y, r in towers])
towers = sorted(towers, key=lambda t: math.atan2(t[1] - hc.y, t[0] - hc.x))
columns = []
for x, y, r in towers:
    a = math.atan2(hc.y - y, hc.x - x)
    for o in (-.7, .7):
        c = [round(x + 8.3 * math.cos(a + o), 1), round(y + 8.3 * math.sin(a + o), 1)]
        if math.dist(c, (hc.x, hc.y)) > 7 and all(math.dist(c, t[:2]) > 6.5 for t in towers) and all(math.dist(c, t) > 3.5 for t in columns): columns.append(c)
print('hive towers', len(towers), 'radii', [round(d[i]) for i in peaks])

# Long twin blocks: the middle is one storey lower. The block's name goes on its high part.
low_middle, whole = [], {}
for i, f in enumerate(found):
    halves = real.twin(f[0]) if f[4] is None and f[3] == 'slab' else None
    if not halves: continue
    whole[i] = f[0]; found[i] = (halves[0],) + f[1:]
    low_middle += [(p, None, f[2], 'slab', None, f[5] - STOREY) for p in big(halves[1])]
def pieces():                                # a block cut in two by its low middle becomes two buildings
    for i, f in enumerate(found):
        for k, q in enumerate(sorted(big(f[0]), key=lambda q: -q.area)): yield (q, *f[1:]), whole.get(i) if k == 0 else None, i in whole
parts = list(pieces()); found = [f for f, *_ in parts]; whole = {id(f): w for f, w, _ in parts if w}; halves = {id(f) for f, _, t in parts if t}; second = {id(f) for f, w, t in parts if t and not w}
found += low_middle; middles = {id(f) for f in low_middle}

# ---- Ground ----------------------------------------------------------------
solid = unary_union([f[0] for f in found if f[4] not in ('over', 'raised')] + wall + [hive_block] + [g.Point(x, y).buffer(r) for x, y, r in rounds])
opened = unary_union([f[0] for f in floors] + [t[0] for t in stairs])
roads, motorways, paths, centre = [], [], [], []
for s, p, name in load('segment'):
    if p['subtype'] != 'road': continue
    c = p.get('class')
    if c in ('footway', 'steps', 'path', 'pedestrian', 'cycleway'): paths.append(s.buffer(1.5, cap_style='square'))
    elif c in ('residential', 'unclassified', 'tertiary', 'secondary', 'motorway'):
        (motorways if c == 'motorway' else roads).append(s.buffer(7 if c == 'motorway' else 4)); centre.append(s)
    elif c in ('service', 'unknown', 'track'): roads.append(s.buffer(2.6))
built = unary_union([solid, opened])
motorway = unary_union(motorways).intersection(area).difference(built)
islands = unary_union([g.Point(x, y).buffer(r) for x, y, r in real.HALLS['islands']])       # planted, in the middle of the road
road = unary_union(roads + motorways).intersection(area).difference(built).difference(islands)
# The blue cycling path runs along the outer, forest side of Nanyang Crescent and Nanyang Drive (Street View, July 2024).
def road_named(*names): return unary_union([s for s, p, n in load('segment') if p['subtype'] == 'road' and n in names]).intersection(area)
loop = shapely.line_merge(road_named('Nanyang Crescent', 'Nanyang Drive').intersection(unary_union([g.box(-330, 95, 545, 1200), g.box(545, 1080, 722, 1200), g.box(700, 370, 1000, 1100)])))
hub = g.Point(80, 560)                       # inside the loop, to tell its outer side from its inner side
lines_of = lambda q: [k for k in getattr(shapely.line_merge(q) if q.geom_type == 'MultiLineString' else q, 'geoms', [q]) if k.length > 25]
sides = [s.parallel_offset(10.5, k) for s in (loop.geoms if loop.geom_type == 'MultiLineString' else [loop]) if s.length > 40 for k in ('left', 'right')
         if s.parallel_offset(10.5, k).interpolate(.5, normalized=True).distance(hub) > s.interpolate(.5, normalized=True).distance(hub)]
# It goes on along the north side of Nanyang Avenue, and past the sport hall
for street, part in (('Nanyang Avenue', g.box(768, 1085, 1000, 1220)), ('Nanyang Green', g.box(640, 340, 745, 400))):
    for s in lines_of(road_named(street).intersection(part)):
        sides.append(max((s.parallel_offset(7.5, k) for k in ('left', 'right')), key=lambda q: q.centroid.y - (q.centroid.x if street == 'Nanyang Avenue' else 0)))
cycle = unary_union(sides).buffer(1.2, cap_style='flat').difference(built.buffer(1)).difference(road)
paths = [q.difference(cycle.buffer(.2)) for q in paths]
path = unary_union(paths).intersection(area).difference(built).difference(road)
use = load('land_use'); lands = load('land'); inf = load('infrastructure')
pick = lambda layer, *cl: unary_union([s for s, p, _ in layer if p['class'] in cl and polys(s)] or [g.Polygon()]).intersection(area)
pool = real.POOL
swim = unary_union(real.SWIM)
water = unary_union([pool, real.CHC_POOL, swim] + [s for s, p, _ in load('water') if polys(s) and p['class'] not in ('dam',) and not s.intersects(swim) and not any(s.intersects(g.Point(p)) for p in ((845, 10), (775, 58)))]).intersection(area)
trail = unary_union([p for p in polys(water) if p.bounds[1] > 600 and p.area > 400 and p.length ** 2 / p.area > 90])       # drawn as water in the open map, an earth trail in photos
water = water.difference(trail).union(real.POND)
pitch = pick(use, 'pitch').difference(unary_union([built, real.track_out, *[q for _, q in real.PADS]]).buffer(3)).union(real.field)
parking = pick(inf, 'parking').union(unary_union(real.CAR_PARKS)).difference(built).difference(road).difference(real.NO_PARKING)
bands = unary_union(real.BANDS).difference(built).difference(road).difference(water)
pads = [(c, q.difference(built).difference(road)) for c, q in real.PADS + real.GRASS_STRIPES]
sporty = unary_union([q for _, q in real.PADS] + [real.track_out])
plaza = unary_union([hive.buffer(5), real.CHC_YARD, *real.ROUND, real.NORTH_HILL, *real.SWIM_DECK, pick(use, 'pedestrian', 'plaza')]).difference(bands).difference(water).intersection(area).difference(built).difference(road)
dirt = real.PIT.difference(built).difference(road.buffer(3)).difference(path.buffer(1.5))
works = unary_union([t.buffer(15, cap_style='flat') for t in tracks]).intersection(real.WORKS).union(trail).difference(unary_union([built, path, plaza]).buffer(.5)).difference(road.buffer(2)).difference(cycle)
wood = pick(lands, 'wood', 'forest').difference(built).difference(dirt).difference(works)

# Hedges, site fences and crash barriers beside the roads, with gaps for side roads and paths.
def along_roads():
    every = unary_union([built.buffer(1), water.buffer(1), *[t.buffer(2.2) for t in tracks]])
    gaps, open_road, out = every.union(unary_union([road.buffer(.8), path.buffer(1), cycle.buffer(.6)])), every.union(road), []
    for kind, name, a, b, far, side in real.ROADSIDE:
        line = road_named(name); line = shapely.line_merge(line) if line.geom_type == 'MultiLineString' else line
        a, b = g.Point(a), g.Point(b); line = min(getattr(line, 'geoms', [line]), key=lambda l: l.distance(a) + l.distance(b))
        part = shapely.ops.substring(line, *sorted((line.project(a), line.project(b))))
        def drawn(d):
            l = min((part.parallel_offset(d, k) for k in ('left', 'right')), key=lambda l: l.distance(g.Point(side)))
            return l.difference(open_road if kind == 'rail' else gaps)
        best = max((drawn(far + d) for d in ((0,) if kind == 'rail' else (0, 1, 2, 3, 4, 5, 6))), key=lambda l: l.length)      # behind the footpath, if there is one
        out += [(kind, l.simplify(.3)) for l in getattr(best, 'geoms', [best]) if l.length > 6]
        print('beside', kind, name, round(part.length), 'm of road,', round(best.length), 'm drawn')
    return out
beside = along_roads() + [('tall', g.LineString(l)) for l in real.TALL]
# Zebra crossings: where, which way the road runs, half the width of the road, and whether it has striped poles.
def crossings():
    lit = unary_union([s for s, p, _ in inf if p['class'] == 'traffic_signals'] or [g.Point(9e3, 9e3)]).buffer(12)
    lines = [(s, 4) for s in centre if s.length > 1] + [(s, 2.6) for s, p, _ in load('segment') if p['subtype'] == 'road' and p.get('class') == 'service']
    out = []
    for s, p, _ in inf:
        if p['class'] != 'crossing' or not area.buffer(-6).contains(s) or built.contains(s): continue
        line, half = min(lines, key=lambda l: l[0].distance(s))
        if line.distance(s) > 2.5 or motorway.distance(s) < 3: continue
        d = line.project(s); m, n, c = line.interpolate(max(0, d - 2)), line.interpolate(min(line.length, d + 2)), line.interpolate(d)
        if any(math.dist(z[:2], (c.x, c.y)) < 7 for z in out): continue
        out.append([round(c.x, 1), round(c.y, 1), round(math.atan2(n.y - m.y, n.x - m.x), 3), half, int(not lit.contains(s) and half > 3)])
    return out
zebras = [z for z in crossings() if abs(z[0] + 492.2) + abs(z[1] - 524.3) > 3]      # no crossing at the way in to NIE Block 5
# Black and white kerbs on both sides of them, and the striped poles, which must not stand on the road.
near = unary_union([g.Point(z[:2]).buffer(14).difference(g.Point(z[:2]).buffer(1.7)) for z in zebras if z[4]])
kerb = shapely.line_merge(road.buffer(.05).simplify(.1).boundary.intersection(near).difference(built.buffer(.5)))
kerbs = [[[round(x, 1), round(y, 1)] for x, y in l.coords] for l in getattr(kerb, 'geoms', [kerb]) if l.length > 2]
poles = []
for x, y, a, half, main in zebras:
    for k in (-1, 1) if main else ():
        q = g.Point(x + k * 1.9 * math.cos(a) - k * (half + .7) * math.sin(a), y + k * 1.9 * math.sin(a) + k * (half + .7) * math.cos(a))
        if not road.contains(q) and not built.intersects(q.buffer(.3)): poles.append([round(q.x, 1), round(q.y, 1)])
# Street lamps along the main roads, on alternating sides, clear of paths: x, y, and the way their arm points.
lamps, busy = [], unary_union([road.buffer(.5), path.buffer(.3), cycle.buffer(.3), built.buffer(1.5), *[l.buffer(.8) for _, l in beside], *[t.buffer(4) for t in tracks]])
main_ = shapely.line_merge(road_named('Nanyang Avenue', 'Nanyang Drive', 'Nanyang Crescent', 'Lien Ying Chow Drive'))
for l in getattr(main_, 'geoms', [main_]):
    for i, d in enumerate(np.arange(14, l.length, 32)):
        c, n = l.interpolate(d), l.interpolate(min(l.length, d + 1)); h = math.atan2(n.y - c.y, n.x - c.x) + math.pi / 2
        for k in ((1, -1) if i % 2 else (-1, 1)):
            q = next((q for w in (4.9, 5.6, 7, 8) if not busy.contains(q := g.Point(c.x + k * w * math.cos(h), c.y + k * w * math.sin(h)))), None)
            if q and all(math.dist(p[:2], (q.x, q.y)) > 18 for p in lamps): lamps.append([round(q.x, 1), round(q.y, 1), round(h + (math.pi if k > 0 else 0), 2)]); break
print(len(lamps), 'lamps')
print(len(zebras), 'crossings', len(kerbs), 'striped kerbs', len(poles), 'poles')

# ---- Terrain -------------------------------------------------------------------
import terrain
LOWEST = [f for f in floors if not f[5]]
flush = [(f[0].difference(rect(-200, 100, -104, 260)), f[1]) for f in LOWEST if f[1] in (0, B3, B4)] + [(hive.convex_hull.buffer(3), B5)]
cliff = [(f[0], f[1]) for f in floors if f[1] not in (0, B3, B4)] + [(t[0], min(t[2], t[4])) for t in stairs]
# Heights known from the level numbers: x, y, height, how far the correction reaches
KNOWN = [(-10, -72, 0, 25), (14, -66, .2, 15), (12, 40, 0, 25), (0, 0, 0, 30), (40, -40, .5, 40), (-20, -75, 0, 35), (-60, -100, 0, 35), (-60, -150, 0, 25), (-19, -113, 0, 25),
         (-25, -165, -.5, 18), (20, -150, -6, 22), (60, -205, -12, 22), (110, -255, -17, 22), (150, -285, -20.4, 25), (168, -251, B5, 40), (172, -330, -18.6, 25),
         (50, -250, B2 - 1, 25), (130, -150, -20.5, 40), (215, -262, -21.7, 25), (40, -215, B2 - 1, 20), (10, -330, -14, 25), (80, -360, -16, 25), (4, -186, B3, 10),
         (150, -20, 1, 30), (100, 0, .5, 25), (-20, 25, 0, 40), (-92, 140, -2, 9),
         (544, 80, -18.4, 11), (573, 72, -15, 8),
         (217, 98, 6.8, 12), (217, 116, 8.2, 13), (217, 134, 8.2, 13), (218, 152, 8.2, 13), (218, 173, 8.4, 13), (222, 188, 8, 12), (240, 180, 6.4, 18), (240, 150, 6.2, 18), (240, 120, 5.8, 18), (262, 140, 5.6, 18), (205, 173, 9, 6),
         (-283, 49, -16.6, 7), (-275, 47, -14.6, 7), (-267, 46, -13, 6),
         (112, 362, -18.4, 8), (103, 352, -18, 7), (122, 371, -19.4, 7)]     # Faculty Avenue lies level with the roofs of N3 and N4 behind it      # the road behind the food hall lies level with its floor
buildings = []
def pitched(q, z, slope=.42, eave=.8, deepest=16, tidy=False):
    """A tiled roof for any outline: one flat face for every wall, rising to a ridge in the middle.

    The outline is drawn further and further in. The strip that each wall sweeps over becomes its face."""
    if tidy: q = max(polys(q.buffer(2, join_style='mitre').buffer(-2, join_style='mitre').simplify(2.4)), key=lambda p: p.area)      # sawtooth walls under a plain roof
    q = g.polygon.orient(q.simplify(.8))
    mitre = lambda d: polys(q.buffer(eave - d, join_style='mitre', mitre_limit=8).simplify(.02))
    walls = []                                                              # inward direction and offset of every wall
    for r in [q.exterior, *q.interiors]:
        for a, b in zip(r.coords, r.coords[1:]):
            l = math.dist(a, b)
            if l > .01: n = (-(b[1] - a[1]) / l, (b[0] - a[0]) / l); walls.append((n, n[0] * a[0] + n[1] * a[1] - eave))
    faces, step, d = {}, .4, 0
    while d < deepest:
        rings_, inner = mitre(d), unary_union(mitre(d + step))
        if not rings_: break
        for part in rings_:
            part = g.polygon.orient(part)
            for r in [part.exterior, *part.interiors]:
                c = [p for p, o in zip(r.coords, r.coords[1:]) if math.dist(p, o) > .005]; n = len(c)
                if n < 3: continue
                N = [(lambda e, l: (-e[1] / l, e[0] / l))(np.subtract(c[(i + 1) % n], c[i]), math.dist(c[(i + 1) % n], c[i])) for i in range(n)]
                def moved(i):                                               # where a corner is after one step
                    a, b = N[i - 1], N[i]; k = 1 + a[0] * b[0] + a[1] * b[1]
                    return (c[i][0] + step * (a[0] + b[0]) / max(k, .15), c[i][1] + step * (a[1] + b[1]) / max(k, .15))
                for i in range(n):
                    j = (i + 1) % n; a, b, e, f = c[i], c[j], moved(j), moved(i)
                    if (e[0] - f[0]) * (b[0] - a[0]) + (e[1] - f[1]) * (b[1] - a[1]) <= 0:      # the wall ends in a point here
                        x = g.LineString([a, f]).intersection(g.LineString([b, e])); strip = g.Polygon([a, b, x.coords[0]]) if x.geom_type == 'Point' else g.Polygon([a, b, np.add(np.add(a, b), np.multiply(N[i], 2 * step)) / 2])
                    else: strip = g.Polygon([a, b, e, f])
                    if strip.area < 1e-4: continue
                    m = np.add(a, b) / 2
                    k = min(range(len(walls)), key=lambda w: (1 - walls[w][0][0] * N[i][0] - walls[w][0][1] * N[i][1]) * 50 + abs(walls[w][0][0] * m[0] + walls[w][0][1] * m[1] - walls[w][1] - d))
                    faces.setdefault(k, []).append(strip.buffer(0).intersection(part))
        d += step
    out = []
    for k, strips in faces.items():
        (nx_, ny_), c = walls[k]
        for f in polys(unary_union([s.buffer(.03, join_style='mitre') for s in strips]).buffer(-.02).simplify(.12)):
            if f.area > .3: out.append([[[round(x, 1), round(y, 1), round(z + max(0, nx_ * x + ny_ * y - c) * slope, 2)] for x, y in r.coords[:-1]] for r in [f.exterior, *f.interiors] if g.Polygon(r).area > .3])
    for f in mitre(d):                                                      # very wide buildings end in a flat top
        out.append([[[round(x, 1), round(y, 1), round(z + d * slope, 2)] for x, y in r.coords[:-1]] for r in [f.exterior, *f.interiors]])
    return out
land = terrain.Terrain(SRC, (W, S, E, N), [(q, (n or 0)) for q, _, n, *_ in found], KNOWN, flush, cliff, [s for s, p, _ in load('water') if polys(s) and p['class'] != 'dam'], wood)
for q in [real.track_out, *real.SWIM_DECK, *[p for _, p in real.PADS]] + [p for p in polys(pitch) if p.area > 900]: land.level(q)      # sports grounds are flat

# Railway decks: x, y, height of the deck every 12 m. The deck stays level over dips in the ground.
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
rail = []
for t in tracks:
    P = [t.interpolate(d) for d in np.linspace(0, t.length, int(t.length // 12) + 1)]
    z = gaussian_filter1d(maximum_filter1d(land.heights([q.x for q in P], [q.y for q in P]), 25), 9, mode='nearest') + 10
    rail.append([[round(q.x, 1), round(q.y, 1), round(float(h), 1)] for q, h in zip(P, z)])

dug = []
for f in found:
    q, name, fl, style, base, top = f; key = id(f); q = g.polygon.orient(q)
    around = [land.at(x, y) for x, y in q.exterior.coords]
    raised = base == 'raised'; over = raised or base == 'over'
    if over: base = None
    low = .1 if raised else max(around) + CLEAR if over else min(around) - 1.5 if base is None else base
    if style == 'station': low = min((p for t in rail for p in t), key=lambda p: math.dist(p[:2], q.centroid.coords[0]))[2] - 3; top = low + 3.4
    if top is None: top = float(np.mean(around)) + (6 if style == 'reservoir' else 13 if style == 'sports' else max(1, fl) * (3.8 if style in ('slab', 'office') else 3.3))
    if f[5] is None and not over and base is None and top < max(around) + 2.6:      # a low building on a slope still stands out of the ground on the uphill side
        dug.append(name or tuple(round(v) for v in q.centroid.coords[0])); top = max(around) + 2.6
    if q.buffer(-.06).is_empty: continue                        # a sliver left over from cutting
    kind, colour = real.roof(q, style)
    if key in middles: colour = '#8a7a68'
    if name in ('Nanyang Executive Center, west wing', 'Nanyang Executive Center, front wing', 'Campus Club House, restaurant'): kind, colour = 'flat', '#9a5246'
    if q.contains(g.Point(572, 1052)): kind, colour = 'flat', '#cbbfb8'                      # the arcade wing of Hall 11
    if q.contains(g.Point(961, 1188)) or q.contains(g.Point(937, 1172)): kind, colour = 'flat', '#d3d6d3'    # service houses at the north gate
    if name in ('Nanyang Executive Center, terrace', 'Nanyang Executive Center, round hall'): kind, colour = 'flat', '#d8cfc0'
    m = list(whole[key].minimum_rotated_rectangle.exterior.coords) if key in whole else None
    buildings.append({'name': name, 'style': style, 'colour': colour, 'around': m and [[round(v, 1) for v in p] for p in m[:4]], 'roof': pitched(q, top, deepest=3.4 if real.mansard(q) else 16, tidy=style == 'brownhall') if kind == 'tile' and not over and q.area > 60 else None, 'low': round(low, 1), 'ground': round(float(np.mean(around)) if base is None else base, 1), 'top': round(top, 1), 'sign': None if over or key in second else SIGN.get(name), 'over': over, 'flat': any(-.2 < f[1] - top < 1 and f[0].intersection(q).area > 1 for f in floors),
                      'rings': rings(q)})

print(len(dug), 'low buildings raised out of the slope')
# White stair towers at the corners of the halls: x, y, direction, foot, top
lifts = []
for p in real.LIFTS:
    p = g.Point(p)
    near = [(g.Polygon(b['rings'][0]).buffer(0), b) for b in buildings if b['roof'] and b['top'] - b['ground'] > 8]
    q, b = min(near, key=lambda n: n[0].exterior.distance(p))
    if q.exterior.distance(p) > 9: print('no hall near the stair tower at', p); continue
    c = list(g.polygon.orient(q.simplify(1)).exterior.coords)[:-1]; n = len(c)
    k = min((i for i in range(n) if (c[i][0] - c[i - 1][0]) * (c[(i + 1) % n][1] - c[i][1]) > (c[i][1] - c[i - 1][1]) * (c[(i + 1) % n][0] - c[i][0])), key=lambda i: math.dist(c[i], p.coords[0]))
    e = np.subtract(c[(k + 1) % n], c[k]); e = e / math.hypot(*e); x, y = np.add(c[k], e * 2.6) + np.array([-e[1], e[0]]) * 2.6
    lifts.append([round(float(v), 2) for v in (x, y, math.atan2(e[1], e[0]), b['low'], b['top'] + 3.4)])

# ---- Pillars that hold up the storeys above the covered floors --------------------
solid_at = {}
def blocks(z):                              # everything solid at the height of someone who stands on z
    if z not in solid_at: solid_at[z] = unary_union([g.Polygon(b['rings'][0], b['rings'][1:]).buffer(0) for b in buildings if not b['over'] and b['low'] < z + 1.6 and b['top'] > z + .5] + (wall + [g.Point(x, y).buffer(r) for x, y, r in rounds] if z == L2 else []) + (beds if z == 0 else []))
    return solid_at[z]
pillars = []
for q, z, c, k, above, _ in floors:
    if c is None or above == 'low' or k in ('cream', 'cocoa', 'umber'): continue
    a = math.pi / 2 if k == 'stripe' else -math.pi / 4; m = q.centroid; inner = q.buffer(-.9)
    for i in range(-40, 41):
        for j in range(-20, 21):
            u_, v_ = i * 9 + 4.5, j * (8.2 if k == 'stripe' else 9) + (4.1 if k == 'stripe' else 4.5)
            pt = g.Point(m.x + u_ * math.cos(a) - v_ * math.sin(a), m.y + u_ * math.sin(a) + v_ * math.cos(a))
            if inner.contains(pt) and blocks(z).distance(pt) > 1.5 and all(t[0].distance(pt) > 2 for t in stairs): pillars.append([round(pt.x, 1), round(pt.y, 1), z, round(c - z, 1)])

# The tall columns along the windows of the canteen hall
edge = round_end.buffer(-2.1).exterior
for d_ in np.arange(0, edge.length, 8.5):
    pt = edge.interpolate(d_)
    if canteen.buffer(-.6).contains(pt) and blocks(B4).distance(pt) > 1.2 and all(t[0].distance(pt) > 2 for t in stairs) and pt.distance(g.Point(RC)) > 24: pillars.append([round(pt.x, 1), round(pt.y, 1), B4, round(B2 - .5 - B4, 1)])
# Along the food lane: columns with a planter and benches round them, and little trees in tubs on the open court
benches = [[p[0], p[1], p[2]] for p in pillars if p[2] == 0 and p[0] < -92 and 162 < p[1] < 175]
tubs = [[round(float(x), 1), y, 0] for x in np.arange(-134, -110, 5.6) for y in (181.6, 186.0)]
# ---- Tables: x, y, height, seat colour ------------------------------------------
tables = [[round(-132.4 + i * 3.7, 1), y, 0, 'y'] for i in range(6) for y in (177.4, 189.2)] + [[-146, 180, 0, 'y'], [-146, 188, 0, 'y'], [-125.5, 172.6, 0, 'y'], [-112.8, 172.6, 0, 'y'], [-100, 172.6, 0, 'y']]
tables += [[round(x, 1), round(y, 1), 0, 'l'] for x, y in ((-59, 150), (-59, 143), (-59, 136), (-40, 193), (-34, 193), (-50, 176), (-78.4, 196.6), (-78.4, 201.2), (-78.4, 205.8), (-82, 204),
                                      (-39.4, 178), (-39.4, 182.4), (-37, 187), *[(-37.6 + i % 2 * 1.2, 131 + i * 4.2) for i in range(9)])]
# Koufu: rows of long tables with pink chairs, and green columns
koufu_posts = [(x, y) for x in (-134.7, -125.5, -116.4, -107.2) for y in (173.9, 161.6)] + [(-146.5, 164.5), (-155.5, 160.5), (-105.9, 178.6), (-105.9, 186.2), (-98.6, 178.6), (-98.6, 186.2)]
for y in (164.4, 167.6, 170.8):
    for x in np.arange(-158, -98, 3.3):
        pt = g.Point(x, y)
        if KOUFU_HALL.buffer(-1.7).contains(pt) and min(math.dist((x, y), q) for q in koufu_posts) > 1.7 and not rect(-109, 166, -96.5, 176).contains(pt): tables.append([round(float(x), 1), y, L2, 'p'])
tables += [[x, y, L2, 'p'] for x in (-160, -156.7, -153.4) for y in (154, 157.4)]
tubs = [q for q in tubs if not rect(-120, 178, -107, 188).contains(g.Point(q[:2]))]
tables = [q for q in tables if not (q[2] == 0 and unary_union([*WELLS, rect(-120, 177.5, -92, 187)]).buffer(1.4).contains(g.Point(q[:2])))]
tables += [[round(hc.x + a, 1), round(hc.y + b, 1), B5, 'g'] for a, b in ((-7, 3), (-3, -7), (6, 6), (8, -3), (-1, 9))]
eating = [ks(k, t) for k in np.arange(284, 312, 4.5) for t in np.arange(-136, -114, 4.5)] + [(RC[0] + r * math.cos(math.radians(a + r)), RC[1] + r * math.sin(math.radians(a + r))) for r in (22, 26.5, 31) for a in np.arange(-155, 0, 540 / r / 2)]
for x, y in eating:
    pt = g.Point(x, y)
    if canteen.buffer(-1.6).contains(pt) and blocks(B4).distance(pt) > 2.6 and min(math.dist((x, y), p[:2]) for p in pillars if p[2] == B4) > 1.9 and all(t[0].distance(pt) > 2.4 for t in stairs): tables.append([round(x, 1), round(y, 1), B4, 'y'])
for deg in np.arange(-130, 20, 6.2):          # long white tables with blue seats under the curved canopy outside
    for out in (1.9, 5.3):
        a = math.radians(deg); ray = g.LineString([(RC[0] + r * math.cos(a), RC[1] + r * math.sin(a)) for r in (20, 45)]).intersection(dining)
        if ray.is_empty or ray.geom_type != 'LineString': continue
        c = min(ray.coords, key=lambda p: math.dist(p, RC)); pt = g.Point(c[0] + out * math.cos(a), c[1] + out * math.sin(a))
        if dining.buffer(-1.1).contains(pt) and path.distance(pt) > 1.6 and min(math.dist(pt.coords[0], p[:2]) for p in pillars if p[2] == B4) > 1.5: tables.append([round(pt.x, 1), round(pt.y, 1), B4, 'b', round(a, 2)])
# ---- Marked parking spaces under the decks: x, y, height, direction, whether a car stands there ----
bays = []
for q, z, x0, step in [(carpark_n.difference(unary_union(voids)), 0, None, None), (carpark_s.difference(unary_union(holes)), B3, None, None)]:
    spots = [(x, y, 0) for y in np.arange(-38, 122, 2.6) for x in (-57.6, -45.8, -28.4, -17.4)] if z == 0 else \
            [(*ks(k, t), math.pi / 4) for k in np.arange(122, 262, 2.6) for t in (-157.8, -133)]
    for x, y, a in spots:
        r_ = shapely.affinity.rotate(rect(x - 2.4, y - 1.15, x + 2.4, y + 1.15), math.degrees(a))
        if q.contains(r_) and blocks(z).distance(r_) > .2 and all(r_.distance(g.Point(p[:2])) > .5 for p in pillars if p[2] == z) and all(t[0].distance(r_) > 1.5 for t in stairs) and all(e.distance(r_) > 1 for e in exits[:3] + exits[3:]):
            bays.append([round(x, 1), round(y, 1), z, round(a, 2), int(random.random() < .55)])
for x0, y0, x1, y1, a in real.HALLS['bays']:       # open parking spaces at the halls
    for d in np.arange(0, math.dist((x0, y0), (x1, y1)) + .1, 2.6):
        t = d / math.dist((x0, y0), (x1, y1)); x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        c, w = math.cos(math.radians(a)), math.sin(math.radians(a))
        rise = max(land.at(x + c * u - w * v, y + w * u + c * v) for u in (-1.4, 1.4) for v in (-.8, .8)) - land.at(x, y)      # on a slope a car stands a little higher, so no wheel sinks in
        bays.append([round(x, 1), round(y, 1), round(land.at(x, y) + rise * .7, 2), round(math.radians(a), 2), int(random.random() < .6), 1])

marked, strips = spaces(parking, unary_union([road, real.CAR_PARKS[0].boundary]), unary_union([built.buffer(.6), path, cycle, real.CAR_AISLES]))
strips = unary_union(strips) if strips else g.Polygon()
parking = parking.difference(strips)
luck = random.Random(4)                     # its own dice, so the trees elsewhere stay where they are
for x, y, a in marked: bays.append([x, y, round(land.at(x, y), 2), a, int(luck.random() < .5), 1])
print(len(marked), 'open parking spaces', round(strips.area), 'm2 of planting between them')

# Covered walks with a tiled roof: the line in steps of about 2.4 m, the width, and the posts, none of them on a road
walks = []
for wide, pts, *color in real.HALLS['walks']:
    l = g.LineString(pts); n = max(2, round(l.length / 2.4)); line = [l.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]; posts = []
    for i in range(0, n + 1, 2):
        (ax, ay), (bx, by) = line[max(0, i - 1)], line[min(n, i + 1)]; d = math.dist((ax, ay), (bx, by))
        for s in (-1, 1):
            p = g.Point(line[i][0] - (by - ay) / d * s * (wide / 2 - .3), line[i][1] + (bx - ax) / d * s * (wide / 2 - .3))
            if p.distance(road) > .3 and p.distance(built) > .3: posts.append([round(p.x, 1), round(p.y, 1)])
    walks.append([wide, [[round(x, 1), round(y, 1)] for x, y in line], posts, *color])
    print('tiled walk', round(l.length), 'm,', len(posts), 'posts, in a building:', round(l.intersection(built).length, 1))

# ---- Trees -------------------------------------------------------------------
buslines = [g.LineString(r['line']).buffer(3.2) for r in json.load(open('data/buses.json'))]         # no trunks in the way of a bus
free = area.difference(unary_union([real.HALL_CLEAR, *buslines, *[g.LineString(w[1]).buffer(w[0] / 2 + 2.5) for w in walks], *[g.LineString([w[1:3], w[3:]]).buffer(1.5) for w in real.HALLS['walls']], real.LAYBY.buffer(1), built.buffer(4), hive.buffer(6), road.buffer(2.2), path.buffer(1.8), cycle.buffer(1.5), water.buffer(2), pitch, parking, plaza, bands, *[l.buffer(1.6) for _, l in beside], *[g.Point(p[:2]).buffer(2) for p in lamps], sporty.buffer(5), dirt, works, motorway.buffer(5), real.box(-323, 538, -263, 580), *real.LAWN, unary_union([t.buffer(6) for t in tracks] + [s.buffer(3) for s in stations if not s.intersects(real.PIT)])]))
fp, wp = prep(free), prep(wood.buffer(1)) if not wood.is_empty else None
trees, cells, FOREST = [], {}, 7.6
# Tall conifers on the lawn by the Administration Building
for x, y in ((-46, -92), (-44, -98), (-47, -103), (-42, -107), (-39, -94), (-45, -112)):
    if g.Point(x, y).distance(built) > 1.5: trees.append([x, y, 1.0, 3])
# and the thick trees behind the workshop yard at 73 Nanyang Drive
# and the clump at the corner of Hall 15, the wide trees by the car park at the Sport Hall
for x, y, k in ((781, 1032, 1), (776, 1040, 1), (786, 1024.5, 1), (793, 1012.5, 1), (790, 1004, 0), (784, 1011, 0), (777, 1009, 0), (771, 1012, 2), (766, 1015, 2), (761, 1018, 2), (757, 1022, 2), (815.4, 994.5, 0), (817.6, 989.5, 1), (820.2, 983.4, 0), (823.4, 976.6, 1), (827, 969.6, 0), (802.6, 1003.4, 0), (799.6, 1008, 1), (796, 1000.5, 0), (669.5, 1127.6, 0), (661, 1127.6, 1), (651, 1131.6, 1), (641, 1136.4, 1), (632, 1139, 1), (400, -399, 1), (405.5, -393.4, 0), (411, -390.6, 1), (416, -385.4, 0), (422, -382, 1), (428, -377, 0), (434, -373, 1), (440, -368, 0), (394, -402, 0), (408, -386, 0), (419, -378, 0), (217, 954.6, 0), (221.5, 957.8, 3), (226, 960.6, 3), (230.5, 963.6, 0), (235, 966.6, 3), (219.5, 951.8, 3), (224, 954.6, 0), (228.5, 957.4, 3), (233, 960.4, 3), (525.6, 292.7, 0), (526, 280.2, 0), (144, 903, 0), (148.5, 906, 0), (153.5, 909.5, 0), (158.5, 913, 0), (147, 899.5, 0), (152, 903, 0), (157, 907, 0), (149, 896, 0), (757, 338, 1), (762, 352, 1), (739, 345, 1), (224, 408, 3), (228, 402, 0), (229, 412, 1), (224, 416, 0), (233, 406, 3), (227, 394, 1), (232, 398, 0), (219, 417, 3), (236, 414, 0)):
    if g.Point(x, y).distance(built) > 1.5 and min(g.Point(x, y).distance(s) for s in (road, path, parking)) > 0.8: trees.append([x, y, 1.1, k])
for q in polys(strips):                      # shade trees between the rows of parked cars
    r = list(q.minimum_rotated_rectangle.exterior.coords); a, b = max(zip(r, r[1:]), key=lambda e: math.dist(*e)); L = math.dist(a, b)
    mid = (sum(p[0] for p in r[:4]) / 4, sum(p[1] for p in r[:4]) / 4); way = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    for t in np.arange(-L / 2 + 3, L / 2 - 2, 9.5):
        x, y = mid[0] + way[0] * t, mid[1] + way[1] * t
        if q.contains(g.Point(x, y).buffer(.8)) and luck.random() < .85: trees.append([round(x, 1), round(y, 1), round(luck.uniform(.5, .72), 2), 0])
for x, y in real.HALLS['palms']:
    if g.Point(x, y).distance(built.union(road)) > .8: trees.append([x, y, round(random.uniform(.8, 1.1), 2), 2])
def add_tree(x, y, gap):
    k = (int(x // 9), int(y // 9))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if any(math.dist((x, y), t[:2]) < gap for t in cells.get((k[0] + i, k[1] + j), [])): return
    t = [round(x, 1), round(y, 1), round(random.uniform(.75, 1.3), 2), random.choice([1, 1, 1, 0] if road.distance(g.Point(x, y)) < 9 else [0, 0, 0, 1, 1, 2])]
    if t[3] == 1: t[2] = round(t[2] * 1.25, 2)
    trees.append(t); cells.setdefault(k, []).append(t)
for v in holes:                              # tall trees between the wings of the South Spine
    L = max(math.dist(a, b) for a, b in zip(v.exterior.coords, v.exterior.coords[1:]))
    for t_ in np.arange(-L / 2 + 3, L / 2 - 2, 6): trees.append([round(v.centroid.x + t_ * u, 1), round(v.centroid.y + t_ * u, 1), round(random.uniform(1.3, 1.6), 2), 0])
for s, p, _ in lands:
    if p['class'] == 'tree' and area.contains(s) and not any(l.contains(s) for l in buslines): add_tree(s.x, s.y, 2)
# Street trees: Street View shows rain trees along nearly every campus road, a few steps from the kerb
near_road = prep(area.difference(unary_union([*buslines, rect(100, -310, 160, -262), real.HALL_CLEAR, built.buffer(4.5), hive.buffer(6), road.buffer(2.1), path.buffer(.9), cycle.buffer(.9), water.buffer(2), pitch, parking, plaza, bands, sporty.buffer(3), dirt, works, motorway.buffer(2.5), *[l.buffer(2.6) for _, l in beside], *[g.LineString(w[1]).buffer(w[0] / 2 + 2) for w in walks], *[g.Point(p[:2]).buffer(2.2) for p in lamps], *[t.buffer(6) for t in tracks]])))
kerbside = 0
for q in polys(road.buffer(2.9)) + polys(motorway.buffer(4)):
    for r in [q.exterior, *q.interiors]:
        for d_ in np.arange(luck.uniform(0, 6), r.length, 5.5):
            pt = r.interpolate(d_)
            if near_road.contains(pt):
                n_ = len(trees); add_tree(pt.x, pt.y, 10.5)
                if len(trees) > n_: trees[-1][2:4] = [round(luck.uniform(.85, 1.2), 2), 0]; kerbside += 1
print(kerbside, 'street trees')
# Thick belts of trees that hide what is behind them: the corner of Hall 15, the crescent north of it, the slope behind the Wave
for x0, y0, x1, y1 in ((108, 868, 152, 897), (180, 925, 262, 968), (925, 480, 952, 640)):
    for x in np.arange(x0, x1, 5.2):
        for y in np.arange(y0, y1, 5.2):
            pt = g.Point(x + luck.uniform(-1.6, 1.6), y + luck.uniform(-1.6, 1.6))
            if near_road.contains(pt):
                n_ = len(trees); add_tree(pt.x, pt.y, 4)
                if len(trees) > n_: trees[-1][2:4] = [round(luck.uniform(.95, 1.4), 2), 1]
# Forest: a tall, closed canopy, on a loose grid
for i in range(int((E - W) / FOREST)):
    for j in range(int((N - S) / FOREST)):
        x, y = W + (i + random.uniform(.12, .88)) * FOREST, S + (j + random.uniform(.12, .88)) * FOREST; pt = g.Point(x, y)
        if wp.contains(pt) and fp.contains(pt):
            t = [round(x, 1), round(y, 1), round(random.uniform(1.15, 1.75), 2), random.choice([0, 0, 0, 0, 1]), 1]      # the last 1 marks a forest tree
            trees.append(t); cells.setdefault((int(x // 9), int(y // 9)), []).append(t)
for _ in range(int(26000 * area.area / 864500)):
    x, y = random.uniform(W, E), random.uniform(S, N); pt = g.Point(x, y)
    if fp.contains(pt) and not wp.contains(pt): add_tree(x, y, 8.8)

for _ in range(9000):                        # Yunnan Garden is nearly a forest
    x, y = random.uniform(262, 500), random.uniform(S + 2, -195)
    if fp.contains(g.Point(x, y)): add_tree(x, y, 6)

# ---- Solar panels on long flat roofs -------------------------------------------
panels = []
for b, f in zip(buildings, found):
    if id(f) in middles or b['over'] or b['style'] == 'mural' or b['style'] == 'shops' and b['top'] < 5: continue      # no panels on shops that stand under the deck
    panels += [[x, y, a, b['top'], l, w] for x, y, a, l, w in real.solar(g.Polygon(b['rings'][0], b['rings'][1:]), b['style'], bool(b['roof']), 7 if id(f) in halves else 0)]
for q, z, c, k, above, _ in floors:         # the wings of the South Spine
    if above in ('storeys', 'low'): panels += [[x, y, a, 5.3 if above == 'storeys' else round(c + .7, 1), l, w] for x, y, a, l, w in real.solar(q, 'slab', False)]
for b in bars:                               # the flat roofs at the top of the North Spine
    x = (b['x0'] + b['x1'] + (-3.4 if b['x1'] > b['x0'] else 3.4)) / 2
    for y in np.arange(b['y0'] + 9, b['y1'] - 8, 15):
        if all(abs(y - t) > 11 for t in b['towers']): panels.append([round(x, 1), float(y), round(math.pi / 2, 3), 19.4, 13.6, 9.5])

# ---- Walking grid: 0 blocked, 1 covered walkway or deck, 2 open path or plaza, 4 grass, 5 road --
nx, ny = (E - W) // CELL, (N - S) // CELL; K = 4
def paint(im, s, v):
    dr = ImageDraw.Draw(im)
    for p in polys(s):
        f = lambda r: [((x - W) / CELL * K, (y - S) / CELL * K) for x, y in r.coords]
        if len(p.interiors):
            m = Image.new('1', im.size); md = ImageDraw.Draw(m); md.polygon(f(p.exterior), fill=1)
            for h in p.interiors: md.polygon(f(h), fill=0)
            im.paste(v, mask=m)
        else: dr.polygon(f(p.exterior), fill=v)
im = Image.new('L', (nx * K, ny * K), 4)
for s, v in ((road, 5), (parking, 5), (plaza, 2), (path, 2), (bands, 2), (sporty.difference(real.field), 2), (cycle, 2), (opened, 1), (hive, 1),
             (unary_union([s for s, p, _ in inf if p['class'] == 'crossing'] or [g.Point(0, 0)]).buffer(4).intersection(road), 2)): paint(im, s, v)
grid = np.array(im)[K // 2::K, K // 2::K].copy()
# Two layers: the top surface everywhere, and the floor below it where one floor lies under another.
fx, fy = np.arange(W + .25, E, .5), np.arange(S + .25, N, .5)
land_f = land.heights(*np.meshgrid(fx, fy)).astype('float32')
high, low = land_f.copy(), np.full(land_f.shape, np.nan, 'float32')
def window(q):
    x0, y0, x1, y1 = q.bounds
    i0, i1, j0, j1 = [int(np.clip(v, 0, m)) for v, m in (((x0 - W) * 2, len(fx)), ((x1 - W) * 2 + 1, len(fx)), ((y0 - S) * 2, len(fy)), ((y1 - S) * 2 + 1, len(fy)))]
    return slice(j0, j1), slice(i0, i1), shapely.contains_xy(q, *np.meshgrid(fx[i0:i1], fy[j0:j1]))
solid_floor = np.zeros(land_f.shape, bool)       # where the ground is covered by a floor
surfaces = sorted([(q, z) for q, z, *_ in floors], key=lambda f: f[1])
for q, z in surfaces:
    j, i, m = window(q); h, l, c = high[j, i], low[j, i], solid_floor[j, i]
    l[m & c] = h[m & c]; h[m] = z; c[m] = True
for q, a, za, b, zb, *_ in stairs:
    j, i, m = window(q); X, Y = np.meshgrid(fx[i], fy[j]); d = np.subtract(b, a)
    high[j, i][m] = (za + (zb - za) * np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / (d @ d), 0, 1))[m]; low[j, i][m] = np.nan
H = high
mid = lambda a: a[2::4, 2::4]
top_h, low_h = mid(high), mid(low)
def lacks(h):                                    # how much of the square's surroundings cannot be stepped onto
    n = np.zeros(h.shape, 'int16')
    pad = lambda a: np.pad(a, 4, mode='edge')
    ph, pl = pad(high), pad(low)
    for dj in range(-1, 5):
        for di in range(-1, 5):
            tol = .38 + .33 * math.hypot(dj - 2, di - 2)
            a, b_ = (p[4 + dj:4 + dj + h.shape[0] * 4:4, 4 + di:4 + di + h.shape[1] * 4:4] for p in (ph, pl))
            n += ~((np.abs(a - h) < tol) | (np.abs(b_ - h) < tol))
    return n >= 4
grid[lacks(top_h)] = 0
g2 = np.where(np.isnan(low_h) | lacks(low_h), 0, 1).astype(grid.dtype)
def block_out(q, lo, hi, r=.9):
    q = q.buffer(r); x0, y0, x1, y1 = q.bounds
    i0, i1, j0, j1 = [int(np.clip(v, 0, m)) for v, m in (((x0 - W) // CELL, nx), ((x1 - W) // CELL + 1, nx), ((y0 - S) // CELL, ny), ((y1 - S) // CELL + 1, ny))]
    if i0 >= i1 or j0 >= j1: return
    n = np.zeros((j1 - j0, i1 - i0), int); shapely.prepare(q)
    for a in (.25, .75, 1.25, 1.75):
        for b in (.25, .75, 1.25, 1.75): n += shapely.contains_xy(q, *np.meshgrid(W + np.arange(i0, i1) * CELL + a, S + np.arange(j0, j1) * CELL + b))
    for gr, h in ((grid, top_h), (g2, low_h)):
        z = h[j0:j1, i0:i1]; gr[j0:j1, i0:i1][(n >= 5) & (lo < z + 1.6) & (hi > z + .5)] = 0
for b in buildings:
    if not b['over']: block_out(g.Polygon(b['rings'][0], b['rings'][1:]), b['low'], b['top'])
for q in wall: block_out(q, L2, L2 + 3.9)
for q in planters: block_out(q, 0, 1)
for q in gardens: block_out(q, L2, L2 + 1)
for x, y in [(x, y) for x in (-41.9, -32.4) for y in (134, 150, 183)] + [(x, y) for x in (-82.3, -74.4) for y in (198.5, 209.5)]: block_out(g.Point(x, y).buffer(.5), 0, 4, .4)      # the tree-shaped columns of the glass roof
block_out(STALLS.union(BACK_ROOM), L2, L2 + 3.7, .3)
for x, y in koufu_posts: block_out(g.Point(x, y).buffer(.4), L2, L2 + 3.7, .6)
for a, b_ in (((-146.4, 172.7), (-163, 162.4)), ((-143.3, 174.2), (-104.8, 174.9)), ((-100.6, 174.9), (-94.6, 174.9)), ((-94.6, 174.9), (-94.6, 180)), ((-94.6, 186), (-94.6, 189.3)), ((-107.2, 189.3), (-94.6, 189.3)), ((-107.2, 175), (-107.2, 182.2))): block_out(g.LineString([a, b_]), L2, L2 + 3.3, .5)      # glass and walls round Koufu
block_out(g.Point(SPIRAL).buffer(2.2), 0, L2 + 1, .3)
for x, y, r in rounds: block_out(g.Point(x, y).buffer(r), L2, 30)
for x, y, r in fins: block_out(g.Point(x, y).buffer(r), L2, 9)
for x, y, z, h in pillars: block_out(g.Point(x, y).buffer(.4), z, z + h, .7)
for x, y, r in real.HALLS['islands']: block_out(g.Point(x, y).buffer(r - .3), -99, 99, .3)
for w in real.HALLS['walls']: block_out(g.LineString([w[1:3], w[3:]]).buffer(.3), -99, 99, .4)
for b in real.HALLS['boards']: block_out(g.Point(b[2], b[3]).buffer(.6), -99, 99, .4)
for x, y in columns: block_out(g.Point(x, y).buffer(.4), B5, B5 + 9, .7)
for x, y, z, *_ in tables: block_out(g.Point(x, y).buffer(.9), z, z + 1, .4)
for x, y, z in benches: block_out(rect(x - 1.5, y - 1.4, x + 1.5, y + 1.4), z, z + 1, .4)
block_out(g.Polygon([(-48, -160.5), (-56, -164), (-58.6, -171.5), (-46, -183), (-38, -174), (-38, -160.5)]), -99, 99, .3)      # a ledge along the South Spine that is too high to step up
struts = [q for q in struts if blocks(B3).distance(g.Point(q[:2])) > .6 and all(t[0].distance(g.Point(q[:2])) > 1 for t in stairs) and all(math.dist(q[:2], b[:2]) > 1.6 for b in bays if b[2] == B3)]
for x, y, _ in struts: block_out(g.Point(x, y).buffer(.6), B3, B2, .4)
for k, t in ((270.5, -150), (285.5, -150), (270.5, -138), (285.5, -138)): block_out(g.Point(ks(k, t)).buffer(.3), B3, 4, .5)      # columns of the glass roof over the last court
for x, y, z in tubs: block_out(g.Point(x, y).buffer(.45), z, z + 1, .4)
for x, y in real.UMBRELLAS: block_out(g.Point(x, y).buffer(.45), -99, 99, .4)
for x, y, z, a, car, *_ in bays:
    if car: block_out(shapely.affinity.rotate(rect(x - 2.2, y - .9, x + 2.2, y + .9), math.degrees(a)), z, z + 1.5, .5)
for q, a, za, b, zb, *_ in stairs:                # you get on and off a stair at its ends, not over its sides
    L = math.dist(a, b); d = np.subtract(b, a) / L; span = g.LineString([a, b]).buffer(200, cap_style='flat').intersection(q)
    lift = abs(zb - za)
    m0, m1 = (1.4 * L / lift * .4, L - .8) if zb > za else (.8, L - 1.4 * L / lift * .4)
    trimmed = g.Polygon([np.add(a, d * m) + np.array([-d[1], d[0]]) * w for m, w in ((m0, -99), (m1, -99), (m1, 99), (m0, 99))]).intersection(q)
    for r in polys(trimmed):
        for p0, p1 in zip(r.exterior.coords, r.exterior.coords[1:]):
            e = np.subtract(p1, p0); l = math.hypot(*e)
            if l > .3 and abs(e @ d) / l > .8: block_out(g.LineString([p0, p1]), min(za, zb), max(za, zb) + 1, .75)
# Tree trunks: routes over grass go round them.
# Two trunks so close that nobody fits between them make a trap for a walker: keep the first one (drawn by hand comes first)
kept, near = [], {}
for t in trees:
    c = (int(t[0] // 3), int(t[1] // 3))
    if all(math.dist(t[:2], o[:2]) > .35 * (t[2] + o[2]) + 1 for a in (-1, 0, 1) for b in (-1, 0, 1) for o in near.get((c[0] + a, c[1] + b), [])): kept.append(t); near.setdefault(c, []).append(t)
print(len(trees) - len(kept), 'trees too close to another one left out'); trees = kept
T = np.array([[t[0], t[1], .35 * t[2] + .55] for t in trees]); ci, cj = ((T[:, 0] - W) // CELL).astype(int), ((T[:, 1] - S) // CELL).astype(int)
for di in (-1, 0, 1):
    for dj in (-1, 0, 1):
        i, j = ci + di, cj + dj; n = np.zeros(len(T), int)
        for a in (.25, .75, 1.25, 1.75):
            for b in (.25, .75, 1.25, 1.75): n += np.hypot(W + i * CELL + a - T[:, 0], S + j * CELL + b - T[:, 1]) < T[:, 2]
        m = (n >= 3) & (i >= 0) & (i < nx) & (j >= 0) & (j < ny); i, j = i[m], j[m]; m = grid[j, i] == 4; grid[j[m], i[m]] = 0
for _, l in beside: block_out(l, -99, 99, .8)
for x, y, _ in lamps: block_out(g.Point(x, y).buffer(.2), -99, 99, .7)
block_out(rect(9, -56, 9.6, -51), -1, 4)     # the side of the wide steps to Tan Chin Tuan LT
block_out(hive_block, B5, 20); block_out(water, -99, 99, 0); block_out(dirt, -99, 99, 0)
# Never let a route step off a ledge: close the upper square wherever two open neighbours differ too much.
for gr, h in ((grid, top_h), (g2, low_h)):
    shut = np.zeros(gr.shape, bool); open_ = gr > 0
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = (slice(0, ny - dj), slice(max(0, -di), nx - max(0, di))); b_ = (slice(dj, ny), slice(max(0, di), nx + min(0, di)))
        d = np.where(open_[a] & open_[b_], h[a] - h[b_], 0); most = 1.45 * math.hypot(di, dj)
        shut[a] |= d > most; shut[b_] |= d < -most
    gr[shut] = 0
# Squares where you walk from one layer to the other, for example in from under the edge of a deck.
links = {}
def link(j, i, b, a):
    links.setdefault((j, i), []).append((b, a))
for j, i in zip(*np.nonzero(g2)):
    for dj, di in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        b, a = j + dj, i + di
        if 0 <= b < ny and 0 <= a < nx and grid[b, a] and not g2[b, a] and abs(top_h[b, a] - low_h[j, i]) < .75: link(int(j), int(i), int(b), int(a))

# Keep only ground that is reachable on foot from North Spine Plaza. A square is (column, row, layer).
grids = (grid, g2)
back = {}
for (j, i), out in links.items():
    for b, a in out: back.setdefault((b, a), []).append((j, i))
def cell(x, y): return int((x - W) // CELL), int((y - S) // CELL)
def snap(x, y, z=None):
    cx, cy = cell(x, y); best = None
    for l, (gr, h) in enumerate(((grid, top_h), (g2, low_h))):
        for i in range(max(0, cx - 20), min(nx, cx + 21)):
            for j in range(max(0, cy - 20), min(ny, cy + 21)):
                if not gr[j, i]: continue
                d = math.dist((i, j), (cx, cy)) + (0 if z is None else abs(float(h[j, i]) - z) * 3) + (l * .01)
                if best is None or d < best[0]: best = (d, (i, j, l))
    return best[1]
def across(c):
    i, j, l = c
    return [(a, b, 0) for b, a in links.get((j, i), [])] if l else [(a, b, 1) for b, a in back.get((j, i), [])]
start = snap(-118, 185, 0); seen = {start}; st = [start]
while st:
    c = st.pop(); x, y, l = c
    for n in [(i, j, l) for i, j in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= i < nx and 0 <= j < ny and grids[l][j, i]] + across(c):
        if n not in seen: seen.add(n); st.append(n)
keep = np.zeros((2, ny, nx), bool)
for i, j, l in seen: keep[l, j, i] = True
print('reachable share', round(len(seen) / ((grid > 0).sum() + (g2 > 0).sum()), 3), 'under a deck', int(keep[1].sum()))
grid[~keep[0]] = 0; g2[~keep[1]] = 0
links = {k: [q for q in v if grid[q]] for k, v in links.items() if g2[k]}

COST = {1: 1.0, 2: 1.3, 4: 2.2, 5: 1.9}
def astar(a, z):
    q = [(0, a)]; best = {a: 0}; prev = {}
    while q:
        _, c = heapq.heappop(q)
        if c == z: break
        gr = grids[c[2]]; near_ = [(n, best[c] + 1.0) for n in across(c)]
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                n = (c[0] + i, c[1] + j, c[2])
                if (i or j) and 0 <= n[0] < nx and 0 <= n[1] < ny and gr[n[1], n[0]] and gr[c[1], n[0]] and gr[n[1], c[0]]:
                    near_.append((n, best[c] + math.hypot(i, j) * COST[int(gr[n[1], n[0]])]))
        for n, w in near_:
            if w < best.get(n, 1e9): best[n] = w; prev[n] = c; heapq.heappush(q, (w + math.dist(n[:2], z[:2]), n))
    if z not in prev and z != a: return None
    out = [z]
    while out[-1] != a: out.append(prev[out[-1]])
    return out[::-1]
xy = lambda c: (W + (c[0] + .5) * CELL, S + (c[1] + .5) * CELL)
height_of = lambda c: float((low_h if c[2] else top_h)[c[1], c[0]])

places = json.load(open(os.path.join(os.path.dirname(OUT), 'places.json')))
for p in places:
    p['cell'] = c = snap(p['x'], p['y'], p.get('z')); q = xy(c)
    print(f"{p['name']:34} moved {math.dist(q, (p['x'], p['y'])):.0f} m to {q}, height {height_of(c):.1f}")
strolls = []
def stroll(a, z):                              # x, y, height of every turn
    c = astar(a['cell'], z['cell'])
    if not c or len(c) < 2: return None
    P = [(*xy(q), height_of(q)) for q in c]; line = g.LineString([p[:2] for p in P]).simplify(.9); out = []; k = 0
    for x, y in line.coords:
        while P[k][:2] != (x, y): k += 1
        out.append([round(x, 1), round(y, 1), round(P[k][2], 1)])
    return out, line.length
while len(strolls) < 44:
    a, z = random.sample(places, 2)
    r = stroll(a, z) if math.dist((a['x'], a['y']), (z['x'], z['y'])) < 420 else None
    if r: strolls.append(r[0])
a, z = (next(p for p in places if p['id'] == i) for i in ('north-spine-plaza', 'the-hive'))
r, l_ = stroll(a, z); print('Plaza to Hive', round(l_), 'm', r)

def rle(row):
    out = ''; i = 0
    while i < len(row):
        j = i
        while j < len(row) and row[j] == row[i]: j += 1
        out += 'abcdef'[row[i]] + str(j - i); i = j
    return out
# Covered walkways beside the roads, marked as such on the map.
covered = []
for s, p, _ in load('segment'):
    if p.get('class') != 'footway': continue
    for f in p.get('road_flags') or []:
        if 'is_covered' not in f['values']: continue
        a, b_ = f.get('between') or (0, 1)
        l = shapely.ops.substring(s, a, b_, normalized=True).intersection(area.buffer(-5)).difference(built.buffer(1.2))
        for q in ([l] if l.geom_type == 'LineString' else getattr(l, 'geoms', [])):
            if q.geom_type == 'LineString' and q.length > 8: covered.append([[round(x, 1), round(y, 1)] for x, y in q.simplify(.4).coords])
covered = [l for l in covered if g.LineString(l).distance(g.Point(82.6, -233.5)) > 1]      # a dark red porch stands there instead
# along Nanyang Circle the walk stands beside the road, not over it
BESIDE = {(551.8, 84.8): (554.4, 89.6), (561.6, 81.6): (564.2, 86.4), (581.9, 70.8): (584.6, 75.6), (599.3, 59.9): (602.2, 64.5), (608.2, 53.1): (611.6, 57.4), (618.7, 43.2): (622.8, 46.6), (623.5, 37.2): (628.4, 39.6), (631.5, 24.1): (635.4, 24.1), (638.3, 8.6): (642.2, 8.6)}
covered = [l for l in covered if g.LineString(l).distance(g.Point(-292, 72)) > 1]      # tall trees beside the bus stop, no roof
covered = [[list(BESIDE.get(tuple(p), p)) for p in l] for l in covered]
for l in [l for l in covered if g.LineString(l).intersects(rect(212, 112, 215, 150))]:          # sails instead of the flat roof in front of N4, drawn in src/details.js
    covered.remove(l); covered += [[[round(x, 1), round(y, 1)] for x, y in q.coords] for q in g.LineString(l).difference(rect(200, 111.6, 230, 150.6)).geoms]
covered += [[list(p) for p in l] for l in real.COVERED]
def shapes(s, tol=.25):
    s = s.simplify(tol)
    if tol > .1: s = s.buffer(-.06, join_style=2).buffer(.06, join_style=2)
    return [[q for q in map(tidy_loop, [p.exterior, *p.interiors]) if len(q) > 2]
            for p in polys(s) if p.area > (.3 if tol < .1 else 2)]
edge = road.buffer(-.35); quiet = motorway.buffer(1).union(road_named('Nanyang Crescent', 'Nanyang Drive', 'Nanyang Avenue', 'Lien Ying Chow Drive').buffer(6))     # no yellow lines here
yellow = unary_union([edge.difference(edge.buffer(-.14)), edge.buffer(-.34).difference(edge.buffer(-.48))]).difference(quiet)
# Thin rings round whole blocks are hard to fill, so the lines are cut into 60 m pieces.
yellow = unary_union([g.Polygon()]) if yellow.is_empty else g.MultiPolygon([q for x in range(W, E, 60) for y in range(S, N, 60) for q in polys(yellow.intersection(g.box(x, y, x + 60, y + 60)))])
BRICK = unary_union([g.box(-300, S, 420, 430), g.box(495, 270, 514, 345), g.box(560, 300, 668, 372), g.box(636, 610, 700, 735), real.BROWN_WALK])      # red brick paths on the main campus, grey ones round the halls
dashes = []; red = real.RED_ROAD.union(real.BRICK_ROAD)          # no centre line on the brick roads
for s in centre:
    s = s.intersection(area)
    for l in ([s] if s.geom_type == 'LineString' else getattr(s, 'geoms', [])):
        for t in np.arange(2, l.length - 3, 8):
            p, q = l.interpolate(t), l.interpolate(t + 3)
            if not built.contains(p) and not red.contains(p) and not red.contains(q): dashes.append([round(v, 1) for v in (p.x, p.y, q.x, q.y)])
# Piers stand clear of roads, paths and buildings where they can.
piers, keep_off = [], prep(unary_union([road.buffer(1.4), path.buffer(1), cycle.buffer(1.2), unary_union([f[0] for f in found if f[3] != 'station']).buffer(2)]))
for t, line in zip(tracks, rail):
    for d in np.arange(12, t.length, 36):
        for shift in (0, 5, -5, 10, -10, 15, -15):
            q = t.interpolate(d + shift)
            if not keep_off.intersects(q): piers.append([round(q.x, 1), round(q.y, 1), round(land.at(q.x, q.y), 1), line[min(len(line) - 1, int((d + shift) / t.length * (len(line) - 1)))][2]]); break
for x, y, *_ in piers: block_out(g.Point(x, y).buffer(1), -99, 99, .6)
roofs = shapely.union_all([g.Point(-299, 64).buffer(5), g.Point(-160, -115).buffer(9), g.Point(57, 722).buffer(7), real.P([(-204, -400), (-186, -400), (-186, -417), (-204, -417)]), g.LineString([(940, 448), (948, 451)]).buffer(4), g.LineString([(-296, 56), (-286, 50), (-265, 50)]).buffer(3.5), *[real.rect(x, y, l + 2, w + 2, math.degrees(a)) for x, y, l, w, a, *_ in shelters]])
trees = [t for t in trees if not roofs.contains(g.Point(t[0], t[1]))]
json.dump({'shelters': shelters, 'rail': rail, 'piers': piers, 'bounds': [W, S, E, N], 'cell': CELL, 'grid': [rle(r) for r in grid.tolist()], 'under': {str(j): rle(r) for j, r in enumerate(g2.tolist()) if any(r)},
           'links': [[j * nx + i, b * nx + a] for (j, i), out in links.items() for b, a in out], 'buildings': buildings,
           'hive': {'x': round(hc.x, 1), 'y': round(hc.y, 1), 'z': B5, 'towers': towers, 'columns': columns}, 'pillars': pillars, 'benches': benches, 'tubs': tubs, 'umbrellas': real.UMBRELLAS, 'struts': struts, 'courtsides': [[*ks(k0, t), *ks(k1, t)] for k0, k1 in ((120, 130.5), (133, 161), (169, 209), (217, 256.5), (266, 289)) for t in (-154.7, -136.3)],
           'terrain': land.export(), 'floors': [dict(rings=rings(q), z=round(z, 2), ceiling=c and round(c, 2), look=k, above=above, thin=thin) for q, z, c, k, above, thin in floors],
           'stairs': [dict(rings=rings(q), a=[round(v, 2) for v in a], za=round(za, 2), b=[round(v, 2) for v in b], zb=round(zb, 2), ceiling=c and round(c, 2), above=above) for q, a, za, b, zb, c, above in stairs],
           'southTop': 5.2, 'bars': bars, 'rounds': rounds, 'fins': fins, 'walls': [rings(q)[0] for q in wall], 'planters': [rings(q)[0] for q in planters], 'lifts': lifts, 'halls': {k: real.HALLS[k] for k in ('boards', 'porches', 'islands', 'walls')} | {'walks': walks}, 'gardens': [[round(v, 1) for v in q.bounds] for q in gardens], 'tables': tables, 'koufu': dict(outline=rings(KOUFU)[0], posts=koufu_posts, drum=rings(DRUM_ROUND)[0], spiral=SPIRAL), 'covered': covered, 'trees': trees, 'panels': panels,
           'ground': {k: shapes(v, .06 if k == 'yellow' else .25) for k, v in dict(wood=wood, pitch=pitch, water=water.difference(swim), swim=swim, plaza=plaza.difference(hive.buffer(5).union(real.NORTH_HILL)), flag=plaza.intersection(hive.buffer(5).union(real.NORTH_HILL)), parking=parking, path=path.intersection(BRICK), pavement=path.difference(BRICK), cycle=cycle, redpave=road.intersection(real.RED_ROAD.union(real.BRICK_ROAD)).union(real.BRICK_YARD.difference(unary_union([built, road]))).union(real.RED_YARD.difference(unary_union([built, islands, path]))), pavers=road.difference(motorway).intersection(real.PAVERS).union(real.LAYBY.difference(road).difference(path).difference(built)), road=road.difference(motorway), motorway=motorway, yellow=yellow, bands=bands, dirt=dirt, works=works).items()},
           'pads': [[c, shapes(q)] for c, q in pads], 'track': shapes(real.track_out.difference(real.field)), 'trackEnd': shapes(real.D_AREA), 'lanes': [[[round(v, 1) for v in p] for p in l] for l in real.LANES], 'lines': [[[round(v, 1) for v in p] for p in l] for l in real.LINES],
           'courts': real.COURTS, 'bays': bays, 'dashes': dashes, 'zebras': zebras, 'kerbs': kerbs, 'poles': poles, 'lamps': lamps, 'beside': [[k, [[round(x, 1), round(y, 1)] for x, y in l.coords]] for k, l in beside], 'strolls': strolls}, open(OUT, 'w'), separators=(',', ':'))
print(len(buildings), 'buildings', len(pillars), 'pillars', len(trees), 'trees', len(panels), 'panels', os.path.getsize(OUT) // 1024, 'KB')
if len(sys.argv) > 2:   # optional debug picture
    col = np.array([[60, 60, 60], [90, 140, 255], [230, 200, 150], [0, 0, 0], [140, 200, 120], [170, 170, 170]], 'uint8')[grid][::-1]
    im = Image.fromarray(col).resize((nx * 2, ny * 2), 0); dr = ImageDraw.Draw(im)
    dr.line([((x - W), (N - y)) for x, y, _ in r], fill=(255, 0, 0), width=3); im.save(sys.argv[2])
