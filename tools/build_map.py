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

SRC = sys.argv[1] if len(sys.argv) > 1 else 'map-data'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'campus.json')
LON0, LAT0 = 103.6812, 1.3455
W, S, E, N = -310, -440, 600, 510      # edges of the playable area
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

south_s = lambda a, b: g.Polygon([((k + t) / 2 ** .5, (t - k) / 2 ** .5) for k, t in ((a, -400), (b, -400), (b, 200), (a, 200))])
bar_side = g.Polygon([(-300, 105), (105, -300), (-300, -300)])      # the south-west arm of the South Spine
L2, B2, CANTEEN, B5 = STOREY, -2 * STOREY, -19.3, -5 * STOREY
upper = south.intersection(south_s(0, 120)).intersection(bar_side.buffer(60))
flight1 = south.intersection(south_s(120, 137.2)).intersection(g.Polygon([(-300, 105), (105, -300), (-300, -300)]))
flight2 = south.intersection(south_s(276, 297.4))
canteen = south.intersection(south_s(297.4, 400))
arms = south.intersection(south_s(100, 276)).difference(unary_union([upper, flight1]))
big = lambda q: [p for p in polys(q) if p.area > 6]

# Walkable floors: outline, height, ceiling height (None is open sky), floor look
linkway = rect(-66, -150, -56, -58.6).difference(unary_union([q.buffer(.5) for q, _, n in raw if n == 'Nanyang Auditorium'])).difference(south)
floors = [(q, 0, None, 'brick') for q in big(plaza_b)] + [(q, L2, None, 'deck') for q in big(north.difference(drum).difference(tct))]
floors += [(q, 0, STOREY - .1, 'stripe') for q in big(linkway)]
floors += [(q, 0, STOREY - .1, 'brick') for q in big(upper)] + [(q, B2, B2 + STOREY - .1, 'brick') for q in big(arms)]
floors += [(q, CANTEEN, CANTEEN + 5.6, 'brick') for q in big(canteen)]
forecourt = unary_union([rect(-54, -66, -31.8, -58.6), rect(-31.8, -66, 12, -57)])
TCT = 1.9
floors += [(q, 0, None, 'bands') for q in big(forecourt)] + [(rect(-31.8, -51, 8.5, -42.3), TCT, None, 'brick')]
# Stairs: outline, start point and height, end point and height, ceiling
u = 1 / 2 ** .5
at = lambda k, t=-155: ((k + t) * u, (t - k) * u)
stairs = [(rect(-81, 174, -70, 190), (-81, 182), 0, (-72.4, 182), L2, None),
          (rect(-66, -58.6, -32, -47.5), (-49, -58.6), 0, (-49, -50), L2, None),
          (rect(-31.8, -57, 8.5, -51), (-12, -57), 0, (-12, -51.6), TCT, None)]     # the wide steps to Tan Chin Tuan LT
stairs += [(q, at(120), 0, at(137.2), B2, STOREY - .1) for q in big(flight1)] + [(q, at(276), B2, at(297.4), CANTEEN, B2 + STOREY - .1) for q in big(flight2)]
floors = [(q, z, c, k) for f, z, c, k in floors for q in big(f.difference(unary_union([t[0] for t in stairs])))]

# ---- Buildings -------------------------------------------------------------
STYLE = {'The Arc - Learning Hub North': 'arc', 'Nanyang Auditorium': 'auditorium', 'NTU Administration Building': 'admin',
         'Nanyang Business School at Wee Cho Yaw Plaza': 'gaia', 'School of Art, Design and Media': 'grass',
         'Chinese Heritage Centre': 'heritage', 'New Innovation Centre': 'glass', 'Lee Kong Chian School of Medicine (Yunan Campus)': 'glass'}
# Roof heights read from the satellite surface model and photos, for the joined-up spine blocks.
TOP = {'School of Mechnical and Aerospace Engineering': 13, 'College of Computing and Data Science': 13, 'Asian School of the Environment': 13,
       'School of Civil and Environmental Engineering': 13, 'LT19A': 9, 'LT2A': 9, 'Tan Chin Tuan Lecture Theatre': 11, 'Academic Block North': 7,
       'The Arc - Learning Hub North': 8, 'NTU Administration Building': 23, 'Nanyang Auditorium': 13,
       'S. Rajaratnam School of International Studies (S4)': .5, 'Nanyang Business School (S3)': 5, 'School of Humanities and Social Sciences': -3,
       'School of Electrical and Electronic Engineering (S1)': 6, 'School of Electrical and Electronic Engineering (S2)': 5,
       'SAF-NTU Academy': -4, 'S2.1': 1, 'S2.2': 1}
SIGN = {'School of Mechnical and Aerospace Engineering': 'N3', 'College of Computing and Data Science': 'N4', 'Asian School of the Environment': 'N2',
        'School of Civil and Environmental Engineering': 'N1', 'S. Rajaratnam School of International Studies (S4)': 'S4', 'Nanyang Business School (S3)': 'S3',
        'School of Electrical and Electronic Engineering (S1)': 'S1', 'School of Electrical and Electronic Engineering (S2)': 'S2'}
FLOORS = {'School of Physical and Mathematical Sciences': 5, 'Research Techno Plaza': 4}
# Roads and paths that pass underneath a building.
tunnels = []
for s, p, _ in load('segment'):
    for f in p.get('road_flags') or []:
        if 'is_tunnel' in f['values'] and s.length > 1:
            a, b = f.get('between') or (0, 1); c = substring(s, a, b, normalized=True)
            if c.length > 1: tunnels.append(c.buffer(2.2 if p['class'] == 'footway' else 4.6, cap_style='square'))
tunnels = unary_union(tunnels)
CLEAR = 4.6                                 # headroom under a building
found, solids, hive = [], [], None        # found: outline, name, storeys, style, base (None: ground), top
for q, p, name in raw:
    q = g.Polygon(q.exterior, [h for h in q.interiors if g.Polygon(h).area > 60]).simplify(.35)
    if q.area < 12 or not area.contains(q.centroid): continue
    if name == 'The Hive': hive = q; continue
    if any(q.intersection(o).area > .5 * q.area for o in (north, plaza_b, south, admin_link)): continue
    fl = p.get('num_floors') or FLOORS.get(name) or (1 if q.area < 160 else 3)
    hall = q.centroid.x > 280 or (name or '').startswith(('Blk 16', 'BLK 1 ')) and q.area < 900
    style = STYLE.get(name, 'hall' if hall else 'slab')
    if name and 'Pavilion' in name and 'Lake' not in name: style, fl = 'pavilion', 1
    for q in big(q.difference(unary_union([f[0] for f in floors] + [t[0] for t in stairs]).buffer(.05))):
        for part in big(q.difference(tunnels)): solids.append(part); found.append((part, name, fl, style, None, TOP.get(name)))
        for part in big(q.intersection(tunnels)): found.append((part, name, fl, style, 'over', TOP.get(name)))
def block(q, style, base, top, name=None):
    for q in big(q): solids.append(q); found.append((q, name, 0, style, base, top))
for i, f in enumerate(found):
    if f[0].distance(g.Point(-11, -30)) < 1: found[i] = f[:3] + ('tct',) + f[4:]
block(drum, 'drum', None, 21, 'Lee Wee Nam Library')
# North Spine Plaza: shops on both sides and the round LT1 in the corner.
block(plaza_b.intersection(rect(-200, 204, -72, 260)), 'shops', 0, 9.5)
block(plaza_b.intersection(rect(-200, 140, -104, 163)), 'shops', 0, 9.5)
block(plaza_b.intersection(g.Point(-72, 150).buffer(25)), 'drumlow', 0, 11, 'LT1')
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
block(rect(-46, 168, -24, 181), 'shops', L2, L2 + 5); block(rect(-46, 110, -24, 160), 'shops', L2, L2 + 5)
# The canteen: one kitchen block with stalls on both sides, and tables around it.
ck = canteen.representative_point() if canteen.is_empty else canteen.centroid
kc, tc = (ck.x - ck.y) * .5 ** .5, (ck.x + ck.y) * .5 ** .5
kitchen = g.Polygon([((k + t) * .5 ** .5, (t - k) * .5 ** .5) for k, t in ((kc - 3, tc - 13), (kc + 3, tc - 13), (kc + 3, tc + 13), (kc - 3, tc + 13))])
print('kitchen', round(ck.x, 1), round(ck.y, 1), canteen.bounds)
block(kitchen, 'shops', CANTEEN, CANTEEN + 5.6)
planters = [rect(-44, y, -26, y + 15) for y in (76, 53, 30)]
solids += wall + planters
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

# ---- Ground ----------------------------------------------------------------
solid = unary_union(solids + [hive_block] + [g.Point(x, y).buffer(r) for x, y, r in rounds])
opened = unary_union([f[0] for f in floors] + [t[0] for t in stairs])
roads, paths, centre = [], [], []
for s, p, name in load('segment'):
    if p['subtype'] != 'road': continue
    c = p.get('class')
    if c in ('footway', 'steps', 'path', 'pedestrian', 'cycleway'): paths.append(s.buffer(1.5, cap_style='square'))
    elif c in ('residential', 'unclassified', 'tertiary', 'secondary', 'motorway'):
        roads.append(s.buffer(4)); centre.append(s)
    elif c in ('service', 'unknown', 'track'): roads.append(s.buffer(2.6))
built = unary_union([solid, opened])
road = unary_union(roads).intersection(area).difference(built)
path = unary_union(paths).intersection(area).difference(built).difference(road)
use = load('land_use'); lands = load('land'); inf = load('infrastructure')
pick = lambda layer, *cl: unary_union([s for s, p, _ in layer if p['class'] in cl and polys(s)] or [g.Polygon()]).intersection(area)
pool = shapely.affinity.rotate(rect(22, -52, 62, -42), 45)      # reflecting pool by Tan Chin Tuan LT
water = unary_union([pool] + [s for s, p, _ in load('water') if polys(s) and p['class'] not in ('dam',)]).intersection(area)
pitch = pick(use, 'pitch').difference(built)
parking = pick(inf, 'parking').difference(built).difference(road)
plaza = unary_union([hive.buffer(5), pool.buffer(5), pick(use, 'pedestrian', 'plaza')]).intersection(area).difference(built).difference(road)
wood = pick(lands, 'wood', 'forest').difference(built)

# ---- Terrain -------------------------------------------------------------------
import terrain
flush = [(q, z) for q, z, c, k in floors if z in (0, CANTEEN)] + [(hive.convex_hull.buffer(3), B5)]
cliff = [(q, z) for q, z, c, k in floors if z not in (0, CANTEEN)] + [(t[0], min(t[2], t[4])) for t in stairs]
# Heights known from the level numbers: x, y, height, how far the correction reaches
KNOWN = [(-118, 190, 0, 45), (-10, -72, 0, 25), (14, -66, .2, 15), (12, 40, 0, 25), (0, 0, 0, 30), (40, -40, .5, 40), (-20, -75, 0, 35), (-60, -100, 0, 35), (-60, -150, 0, 25), (-19, -113, 0, 25),
         (-25, -165, -.5, 18), (20, -150, -6, 22), (60, -205, -12, 22), (110, -255, -17, 22), (150, -285, -20.4, 25), (168, -251, B5, 40), (170, -330, -20, 30),
         (50, -250, B2 - 1, 25), (130, -150, -20.5, 40), (215, -262, -21.7, 25), (40, -215, B2 - 1, 20), (10, -330, -14, 25), (80, -355, -18, 25),
         (150, -20, 1, 30), (100, 0, .5, 25), (-20, 25, 0, 40), (-118, 145, 0, 22)]
buildings = []
land = terrain.Terrain(SRC, (W, S, E, N), [(q, (n or 0)) for q, _, n, *_ in found], KNOWN, flush, cliff, [s for s, p, _ in load('water') if polys(s) and p['class'] != 'dam'])

for q, name, fl, style, base, top in found:
    q = g.polygon.orient(q)
    around = [land.at(x, y) for x, y in q.exterior.coords]
    over = base == 'over'
    if over: base = None
    low = max(around) + CLEAR if over else min(around) - 1.5 if base is None else base
    if top is None: top = float(np.mean(around)) + max(1, fl) * (3.4 if style in ('hall', 'pavilion') else 3.8)
    buildings.append({'name': name, 'style': style, 'low': round(low, 1), 'ground': round(float(np.mean(around)) if base is None else base, 1), 'top': round(top, 1), 'sign': None if over else SIGN.get(name), 'over': over,
                      'rings': [[[round(a, 1), round(b, 1)] for a, b in r.coords[:-1]] for r in [q.exterior, *q.interiors]]})

# ---- Pillars that hold up the storeys above the covered floors --------------------
pillars = []
for q, z, c, k in floors:
    if c is None: continue
    a = math.pi / 2 if k == 'stripe' else -math.pi / 4; m = q.centroid; inner = q.buffer(-.9)
    for i in range(-40, 41):
        for j in range(-20, 21):
            u_, v_ = i * 9 + 4.5, j * (8.2 if k == 'stripe' else 9) + (4.1 if k == 'stripe' else 4.5)
            pt = g.Point(m.x + u_ * math.cos(a) - v_ * math.sin(a), m.y + u_ * math.sin(a) + v_ * math.cos(a))
            if inner.contains(pt) and solid.distance(pt) > 1.5 and all(t[0].distance(pt) > 2 for t in stairs): pillars.append([round(pt.x, 1), round(pt.y, 1), z, round(c - z, 1)])

# ---- Tables: x, y, height, seat colour ------------------------------------------
tables = [[x, y, 0, 'r'] for x, y in ((-146, 174), (-146, 192), (-124, 173), (-124, 193), (-100, 193), (-97, 174))]
tables += [[round(hc.x + a, 1), round(hc.y + b, 1), B5, 'g'] for a, b in ((-7, 3), (-3, -7), (6, 6), (8, -3), (-1, 9))]
for i in range(-9, 10):
    for j in range(-9, 10):
        k, t = kc + i * 4.5, tc + j * 4.5; pt = g.Point((k + t) * .5 ** .5, (t - k) * .5 ** .5)
        if canteen.buffer(-2).contains(pt) and kitchen.distance(pt) > 4 and i % 3 and j % 4 and min(math.dist(pt.coords[0], p[:2]) for p in pillars) > 1.9 and all(q.distance(pt) > 4 for q, *_ in stairs):
            tables.append([round(pt.x, 1), round(pt.y, 1), CANTEEN, 'n'])

# ---- Trees -------------------------------------------------------------------
free = area.difference(unary_union([built.buffer(4), hive.buffer(6), road.buffer(2.2), path.buffer(1.8), water.buffer(2), pitch, parking, plaza]))
fp, wp = prep(free), prep(wood.buffer(1)) if not wood.is_empty else None
trees, cells = [], {}
# Tall conifers on the lawn by the Administration Building
for x, y in ((-46, -92), (-44, -98), (-47, -103), (-42, -107), (-39, -94), (-45, -112)):
    if g.Point(x, y).distance(built) > 1.5: trees.append([x, y, 1.0, 3])
def add_tree(x, y, gap):
    k = (int(x // 9), int(y // 9))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if any(math.dist((x, y), t[:2]) < gap for t in cells.get((k[0] + i, k[1] + j), [])): return
    t = [round(x, 1), round(y, 1), round(random.uniform(.75, 1.3), 2), random.choice([1, 1, 1, 0] if road.distance(g.Point(x, y)) < 9 else [0, 0, 0, 1, 1, 2])]
    if t[3] == 1: t[2] = round(t[2] * 1.25, 2)
    trees.append(t); cells.setdefault(k, []).append(t)
for s, p, _ in lands:
    if p['class'] == 'tree' and area.contains(s): add_tree(s.x, s.y, 2)
for _ in range(26000):
    x, y = random.uniform(W, E), random.uniform(S, N); pt = g.Point(x, y)
    if fp.contains(pt): add_tree(x, y, 6 if wp and wp.contains(pt) else 8.8)

# ---- Solar panels on long flat roofs -------------------------------------------
panels = []
for b in buildings:
    q = g.Polygon(b['rings'][0], b['rings'][1:])
    if b['style'] not in ('slab', 'gaia') or q.area < 1500: continue
    c = list(q.minimum_rotated_rectangle.exterior.coords)
    k = max((0, 1), key=lambda i: math.dist(c[i], c[i + 1])); a = math.atan2(c[k + 1][1] - c[k][1], c[k + 1][0] - c[k][0])
    inner = prep(q.buffer(-5)); L = math.dist(c[k], c[k + 1]); m = q.centroid
    for u in np.arange(-L / 2, L / 2, 9):
        for v in (-4.5, 4.5):
            pt = g.Point(m.x + u * math.cos(a) - v * math.sin(a), m.y + u * math.sin(a) + v * math.cos(a))
            if inner.contains(pt): panels.append([round(pt.x, 1), round(pt.y, 1), round(a, 2), b['top']])

# ---- Walking grid: 0 blocked, 1 path or covered walkway, 2 plaza, 4 grass, 5 road --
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
for s, v in ((road, 5), (parking, 5), (plaza, 2), (path, 1), (opened, 1), (hive, 1),
             (unary_union([s for s, p, _ in inf if p['class'] == 'crossing'] or [g.Point(0, 0)]).buffer(4).intersection(road), 2)): paint(im, s, v)
grid = np.array(im)[K // 2::K, K // 2::K].copy()
bl = Image.new('L', im.size, 0); paint(bl, solid.buffer(.9), 1); paint(bl, water, 1)
for x, y, r in [p[:2] + [.45] for p in pillars] + [c + [.45] for c in columns] + fins + [t[:2] + [.9] for t in tables]: paint(bl, g.Point(x, y).buffer(1.0), 1)
b = np.array(bl).reshape(ny, K, nx, K).sum(axis=(1, 3)) >= 5
grid[b] = 0
# Edges too high to step over: check every half metre, then block the squares beside them.
fine = np.arange(W + .25, E, .5), np.arange(S + .25, N, .5)
H = land.surface(*np.meshgrid(*fine), floors, stairs)
jump = np.zeros(H.shape, bool)
jump[:, 1:] |= np.abs(np.diff(H, axis=1)) > .5; jump[1:] |= np.abs(np.diff(H, axis=0)) > .5
from scipy.ndimage import binary_dilation
near_jump = binary_dilation(jump, iterations=1).reshape(ny, 4, nx, 4).sum(axis=(1, 3)) >= 3
grid[near_jump] = 0

# Keep only ground that is reachable on foot from North Spine Plaza.
def cell(x, y): return int((x - W) // CELL), int((y - S) // CELL)
def snap(x, y, ok):
    cx, cy = cell(x, y)
    return min(((i, j) for i in range(max(0, cx - 20), min(nx, cx + 21)) for j in range(max(0, cy - 20), min(ny, cy + 21)) if ok[j, i]),
               key=lambda c: math.dist(c, (cx, cy)))
start = snap(-118, 185, grid > 0); seen = np.zeros_like(grid, bool); seen[start[1], start[0]] = True; st = [start]
while st:
    x, y = st.pop()
    for i, j in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if 0 <= i < nx and 0 <= j < ny and grid[j, i] and not seen[j, i]: seen[j, i] = True; st.append((i, j))
print('reachable share', round(seen.sum() / (grid > 0).sum(), 3))
grid[~seen] = 0

COST = {1: 1.0, 2: 1.15, 4: 2.2, 5: 1.9}
def astar(a, z):
    q = [(0, a)]; best = {a: 0}; prev = {}
    while q:
        _, c = heapq.heappop(q)
        if c == z: break
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                n = (c[0] + i, c[1] + j)
                if (i or j) and 0 <= n[0] < nx and 0 <= n[1] < ny and grid[n[1], n[0]] and grid[c[1], n[0]] and grid[n[1], c[0]]:
                    w = best[c] + math.hypot(i, j) * COST[int(grid[n[1], n[0]])]
                    if w < best.get(n, 1e9): best[n] = w; prev[n] = c; heapq.heappush(q, (w + math.dist(n, z), n))
    out = [z]
    while out[-1] != a: out.append(prev[out[-1]])
    return out[::-1]
xy = lambda c: (W + (c[0] + .5) * CELL, S + (c[1] + .5) * CELL)

places = json.load(open(os.path.join(os.path.dirname(OUT), 'places.json')))
for p in places:
    c = snap(p['x'], p['y'], grid > 0); q = xy(c)
    print(f"{p['name']:34} moved {math.dist(q, (p['x'], p['y'])):.0f} m to {q}, height {float(H[int((q[1] - S) * 2), int((q[0] - W) * 2)]):.1f}")
strolls = []
for _ in range(26):
    a, z = random.sample(places, 2)
    r = [xy(c) for c in astar(snap(a['x'], a['y'], grid > 0), snap(z['x'], z['y'], grid > 0))]
    r = g.LineString(r).simplify(.9) if len(r) > 1 else None
    if r: strolls.append([[round(x, 1), round(y, 1)] for x, y in r.coords])
a, z = (next(p for p in places if p['id'] == i) for i in ('north-spine-plaza', 'the-hive'))
r = g.LineString([xy(c) for c in astar(snap(a['x'], a['y'], grid > 0), snap(z['x'], z['y'], grid > 0))]); print('Plaza to Hive', round(r.length), 'm')

def rle(row):
    out = ''; i = 0
    while i < len(row):
        j = i
        while j < len(row) and row[j] == row[i]: j += 1
        out += 'abcdef'[row[i]] + str(j - i); i = j
    return out
def rings(p):
    p = g.polygon.orient(p)
    return [[[round(a, 1), round(b, 1)] for a, b in r.coords[:-1]] for r in [p.exterior, *p.interiors]]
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
def shapes(s, tol=.25):
    return [[[[round(a, 1), round(b, 1)] for a, b in r.coords[:-1]] for r in [p.exterior, *p.interiors]]
            for p in polys(s.simplify(tol)) if p.area > 2]
edge = road.buffer(-.35); yellow = unary_union([edge.difference(edge.buffer(-.14)), edge.buffer(-.34).difference(edge.buffer(-.48))])
dashes = []
for s in centre:
    s = s.intersection(area)
    for l in ([s] if s.geom_type == 'LineString' else getattr(s, 'geoms', [])):
        for t in np.arange(2, l.length - 3, 8):
            p, q = l.interpolate(t), l.interpolate(t + 3)
            if not built.contains(p): dashes.append([round(v, 1) for v in (p.x, p.y, q.x, q.y)])
json.dump({'bounds': [W, S, E, N], 'cell': CELL, 'grid': [rle(r) for r in grid.tolist()], 'buildings': buildings,
           'hive': {'x': round(hc.x, 1), 'y': round(hc.y, 1), 'z': B5, 'towers': towers, 'columns': columns}, 'pillars': pillars,
           'terrain': land.export(), 'floors': [dict(rings=rings(q), z=round(z, 2), ceiling=c, look=k) for q, z, c, k in floors],
           'stairs': [dict(rings=rings(q), a=[round(v, 2) for v in a], za=round(za, 2), b=[round(v, 2) for v in b], zb=round(zb, 2), ceiling=c) for q, a, za, b, zb, c in stairs],
           'southTop': 5.2, 'bars': bars, 'rounds': rounds, 'fins': fins, 'walls': [rings(q)[0] for q in wall], 'planters': [rings(q)[0] for q in planters], 'tables': tables, 'covered': covered, 'trees': trees, 'panels': panels,
           'ground': {k: shapes(v) for k, v in dict(wood=wood, pitch=pitch, water=water, plaza=plaza.difference(hive.buffer(5)), flag=plaza.intersection(hive.buffer(5)), parking=parking, path=path, road=road, yellow=yellow).items()},
           'dashes': dashes, 'strolls': strolls}, open(OUT, 'w'), separators=(',', ':'))
print(len(buildings), 'buildings', len(pillars), 'pillars', len(trees), 'trees', len(panels), 'panels', os.path.getsize(OUT) // 1024, 'KB')
if len(sys.argv) > 2:   # optional debug picture
    col = np.array([[60, 60, 60], [90, 140, 255], [230, 200, 150], [0, 0, 0], [140, 200, 120], [170, 170, 170]], 'uint8')[grid][::-1]
    im = Image.fromarray(col).resize((nx * 2, ny * 2), 0); dr = ImageDraw.Draw(im)
    dr.line([((x - W), (N - y)) for x, y in r.coords], fill=(255, 0, 0), width=3); im.save(sys.argv[2])
