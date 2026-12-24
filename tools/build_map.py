"""Turns open map data into data/campus.json, the file the game loads.

Run fetch_map.py first (see README). Units are metres; x is east, y is north,
measured from a point near the middle of the North Spine.
"""
import heapq, json, math, os, random, sys
import numpy as np
import shapely, shapely.affinity, shapely.geometry as g
from shapely.ops import unary_union
from shapely.prepared import prep
from PIL import Image, ImageDraw

SRC = sys.argv[1] if len(sys.argv) > 1 else 'map-data'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'campus.json')
LON0, LAT0 = 103.6812, 1.3455
W, S, E, N = -310, -440, 600, 510      # edges of the playable area
CELL = 2                                # route-finding grid size
random.seed(7)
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

# ---- Buildings -------------------------------------------------------------
# Buildings whose ground floor you can walk through, found by a point inside.
OPEN = {'North Spine': (-36, 100), 'North Spine Plaza': (-118, 189),
        'Admin link': (-60, -85), 'South Spine': (100, -315)}
STYLE = {'The Arc - Learning Hub North': 'glass', 'Nanyang Auditorium': 'glass',
         'Nanyang Business School at Wee Cho Yaw Plaza': 'timber', 'School of Art, Design and Media': 'grass',
         'Chinese Heritage Centre': 'heritage', 'New Innovation Centre': 'glass'}
FLOORS = {'School of Physical and Mathematical Sciences': 5, 'Research Techno Plaza': 4,
          'Tan Chin Tuan Lecture Theatre': 2, 'LT19A': 2, 'LT2A': 2, 'Chinese Heritage Centre': 2}
buildings, solids, opens, hive = [], [], [], None
for s, p, name in load('building'):
    for q in polys(s):
        q = g.Polygon(q.exterior, [h for h in q.interiors if g.Polygon(h).area > 60]).simplify(.35)
        if q.area < 12 or not area.contains(q.centroid): continue
        if name == 'The Hive': hive = q; continue
        fl = p.get('num_floors') or FLOORS.get(name) or (1 if q.area < 160 else 3)
        key = next((k for k, pt in OPEN.items() if q.contains(g.Point(pt))), None)
        style = STYLE.get(name, 'hall' if q.centroid.x > 280 or (name or '').startswith('Blk 16') else 'slab')
        if name and 'Pavilion' in name: style, fl = 'heritage', 1
        (opens if key else solids).append(q)
        buildings.append({'name': key or name, 'floors': fl, 'style': style, 'open': bool(key),
                          'rings': [[[round(a, 1), round(b, 1)] for a, b in r.coords[:-1]]
                                    for r in [g.polygon.orient(q).exterior, *g.polygon.orient(q).interiors]]})

# The Hive: one round tower for each lobe of its outline, around an open atrium.
hc = hive.centroid
ring = [hive.exterior.interpolate(i / 720, normalized=True) for i in range(720)]
d = [r.distance(hc) for r in ring]
peaks = [i for i in range(720) if d[i] == max(d[(i + k) % 720] for k in range(-22, 23))]
towers = []
for i in peaks:
    a = math.atan2(ring[i].y - hc.y, ring[i].x - hc.x); r = 6.2
    towers.append([round(hc.x + (d[i] - r) * math.cos(a), 1), round(hc.y + (d[i] - r) * math.sin(a), 1), r])
hive_block = unary_union([g.Point(x, y).buffer(r - 1.2) for x, y, r in towers])
print('hive towers', len(towers), 'radii', [round(d[i]) for i in peaks])

# ---- Ground ----------------------------------------------------------------
solid = unary_union(solids + [hive_block]); opened = unary_union(opens)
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
water = unary_union([s for s, p, _ in load('water') if polys(s) and p['class'] not in ('dam',)]).intersection(area)
pitch = pick(use, 'pitch').difference(built)
parking = pick(inf, 'parking').difference(built).difference(road)
plaza = unary_union([opened.buffer(3), hive.buffer(5), pick(use, 'pedestrian', 'plaza')]).intersection(area).difference(solid).difference(road)
wood = pick(lands, 'wood', 'forest').difference(built)

# ---- Pillars under the walk-through buildings --------------------------------
pillars = []
for q in opens:
    inner = q.buffer(-1.0); box = q.minimum_rotated_rectangle; c = list(box.exterior.coords)
    a = math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]); m = q.centroid
    for i in range(-30, 31):
        for j in range(-30, 31):
            u, v = i * 11 + 5, j * 11 + 5
            pt = g.Point(m.x + u * math.cos(a) - v * math.sin(a), m.y + u * math.sin(a) + v * math.cos(a))
            if inner.contains(pt) and solid.distance(pt) > 2: pillars.append([round(pt.x, 1), round(pt.y, 1)])

# ---- Trees -------------------------------------------------------------------
free = area.difference(unary_union([built.buffer(4), hive.buffer(6), road.buffer(2.2), path.buffer(1.8), water.buffer(2), pitch, parking, plaza]))
fp, wp = prep(free), prep(wood.buffer(1)) if not wood.is_empty else None
trees, cells = [], {}
def add_tree(x, y, gap):
    k = (int(x // 9), int(y // 9))
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if any(math.dist((x, y), t[:2]) < gap for t in cells.get((k[0] + i, k[1] + j), [])): return
    t = [round(x, 1), round(y, 1), round(random.uniform(.75, 1.3), 2), random.choice([0, 0, 0, 1, 1, 2])]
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
    if b['style'] != 'slab' or q.area < 1500: continue
    c = list(q.minimum_rotated_rectangle.exterior.coords)
    k = max((0, 1), key=lambda i: math.dist(c[i], c[i + 1])); a = math.atan2(c[k + 1][1] - c[k][1], c[k + 1][0] - c[k][0])
    inner = prep(q.buffer(-5)); L = math.dist(c[k], c[k + 1]); m = q.centroid
    for u in np.arange(-L / 2, L / 2, 9):
        for v in (-4.5, 4.5):
            pt = g.Point(m.x + u * math.cos(a) - v * math.sin(a), m.y + u * math.sin(a) + v * math.cos(a))
            if inner.contains(pt): panels.append([round(pt.x, 1), round(pt.y, 1), round(a, 2), b['floors']])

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
for s, v in ((road, 5), (parking, 5), (plaza, 2), (path, 1), (opened, 1), (hive, 2),
             (unary_union([s for s, p, _ in inf if p['class'] == 'crossing'] or [g.Point(0, 0)]).buffer(4).intersection(road), 2)): paint(im, s, v)
grid = np.array(im)[K // 2::K, K // 2::K].copy()
stalls = [shapely.affinity.rotate(g.box(t['x'] - t['w'] / 2, t['y'] - t['d'] / 2, t['x'] + t['w'] / 2, t['y'] + t['d'] / 2), -t['rot'])
          for t in json.load(open(os.path.join(os.path.dirname(OUT), 'stalls.json')))]
pillars = [p for p in pillars if all(q.distance(g.Point(p)) > 1 for q in stalls)]
bl = Image.new('L', im.size, 0); paint(bl, unary_union(stalls).buffer(.9), 1); paint(bl, solid.buffer(.9), 1); paint(bl, water, 1)
for x, y in pillars: paint(bl, g.Point(x, y).buffer(1.0), 1)
b = np.array(bl).reshape(ny, K, nx, K).sum(axis=(1, 3)) >= 5
grid[b] = 0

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
    print(f"{p['name']:34} moved {math.dist(q, (p['x'], p['y'])):.0f} m to {q}")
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
def shapes(s, tol=.25):
    return [[[[round(a, 1), round(b, 1)] for a, b in r.coords[:-1]] for r in [p.exterior, *p.interiors]]
            for p in polys(s.simplify(tol)) if p.area > 2]
dashes = []
for s in centre:
    s = s.intersection(area)
    for l in ([s] if s.geom_type == 'LineString' else getattr(s, 'geoms', [])):
        for t in np.arange(2, l.length - 3, 8):
            p, q = l.interpolate(t), l.interpolate(t + 3)
            if not built.contains(p): dashes.append([round(v, 1) for v in (p.x, p.y, q.x, q.y)])
json.dump({'bounds': [W, S, E, N], 'cell': CELL, 'grid': [rle(r) for r in grid.tolist()], 'buildings': buildings,
           'hive': {'x': round(hc.x, 1), 'y': round(hc.y, 1), 'towers': towers}, 'pillars': pillars, 'trees': trees, 'panels': panels,
           'ground': {k: shapes(v) for k, v in dict(wood=wood, pitch=pitch, water=water, plaza=plaza, parking=parking, path=path, road=road).items()},
           'dashes': dashes, 'strolls': strolls}, open(OUT, 'w'), separators=(',', ':'))
print(len(buildings), 'buildings', len(pillars), 'pillars', len(trees), 'trees', len(panels), 'panels', os.path.getsize(OUT) // 1024, 'KB')
if len(sys.argv) > 2:   # optional debug picture
    col = np.array([[60, 60, 60], [90, 140, 255], [230, 200, 150], [0, 0, 0], [140, 200, 120], [170, 170, 170]], 'uint8')[grid][::-1]
    im = Image.fromarray(col).resize((nx * 2, ny * 2), 0); dr = ImageDraw.Draw(im)
    dr.line([((x - W), (N - y)) for x, y in r.coords], fill=(255, 0, 0), width=3); im.save(sys.argv[2])
