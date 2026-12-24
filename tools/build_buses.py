"""Makes data/buses.json: the campus bus routes, as lines to drive along, and their stops.

    python3 tools/build_buses.py

The roads and stop positions come from OpenStreetMap. The stop names and the order of the
stops were checked against NTU's own route map (dated 30 June 2026). The whole of every
route is kept, even where the game's map does not reach yet: the game only shows the parts
inside its map, so when the map grows, the buses and stops appear there by themselves.
Uses only what comes with Python.
"""
import json, math, sys, urllib.parse, urllib.request
from pathlib import Path

LON0, LAT0 = 103.6812, 1.3455            # the same centre as build_map.py
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
OUT = Path(__file__).resolve().parent.parent / 'data' / 'buses.json'

# id, name, colour, days it runs, OpenStreetMap relation
ROUTES = [
    ('CL-R', 'Campus Loop Red', '#d9252a', 'daily', 2571769),
    ('CL-B', 'Campus Loop Blue', '#2b57a7', 'daily', 2571810),
    ('CR', 'Campus Rider', '#4fae3a', 'weekday', 2571820),
    ('CWR', 'Campus Weekend Rider', '#7d3f3a', 'weekend', 19791593),
]
# Stop names as NTU writes them, by OpenStreetMap node.
NAMES = {
    1864383301: 'Hall 11, Blk 55', 4903036625: 'Nanyang Crescent Halls', 410467785: 'Hall 12', 14085887216: 'Lee Wee Nam Library',
    2011798248: 'School of Biological Sciences', 410467797: 'WKWSCI', 410467809: 'SPMS', 410467804: 'Wee Cho Yaw Plaza', 410467801: 'Hall 4',
    410467789: 'Hall 1', 410467816: 'Hall 2', 410467772: 'Hall 8 and 9', 410467771: 'Hall 11', 5197288044: 'Opp. Nanyang Crescent Halls',
    2011836045: 'Nanyang Heights', 2011798251: 'Hall 6', 2011798247: 'Opp. Hall 4', 2011798243: 'Opp. Yunnan Garden', 2011798242: 'Opp. SPMS',
    2011798246: 'Opp. WKWSCI', 2011798240: 'Opp. School of CEE', 410467794: 'NIE Blk 2', 2011798244: 'Opp. Hall 16', 2011836048: 'Opp. Hall 14',
    410466720: 'Pioneer MRT Exit B', 2011850885: 'University Health Service', 13006627880: 'Tan Chin Tuan LT', 2011798250: 'Opp. Hall 2',
    2011798238: 'Opp. Hall 1', 3865151069: 'School of Art, Design and Media', 2011798245: 'Hall 5',
}


def fetch():
    ids = ','.join(str(r[4]) for r in ROUTES)
    q = f'[out:json][timeout:60];relation(id:{ids});out geom;way(r);out tags;'
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'campus-map-builder'})
    return json.load(urllib.request.urlopen(req, timeout=90))['elements']


def metres(p):
    return (p['lon'] - LON0) * KX, (p['lat'] - LAT0) * KY


def join(ways):
    """Joins the roads of a route end to end, turning them round where needed. Each point keeps how far left to drive."""
    line = []
    for i, (pts, side) in enumerate(ways):
        if i == 0:
            nxt = ways[1][0]
            if min(math.dist(pts[0], q) for q in (nxt[0], nxt[-1])) < min(math.dist(pts[-1], q) for q in (nxt[0], nxt[-1])):
                pts = pts[::-1]
        elif math.dist(pts[-1], line[-1][:2]) < math.dist(pts[0], line[-1][:2]):
            pts = pts[::-1]
        if line and math.dist(pts[0], line[-1][:2]) > 2:
            sys.exit(f'The roads do not join near {pts[0]}')
        line += [(*p, side) for p in pts[1 if line else 0:]]
    return line


def even(line, step=1.5):
    """Points at even distances along a closed loop."""
    line = line if math.dist(line[0][:2], line[-1][:2]) < .5 else line + [line[0]]
    out, left = [], 0.0
    for a, b in zip(line, line[1:]):
        d = math.dist(a[:2], b[:2])
        while left < d:
            t = left / d
            out.append(tuple(p + (q - p) * t for p, q in zip(a, b)))
            left += step
        left -= d
    return out


def smooth(line, reach):
    n = len(line)
    return [tuple(sum(line[(i + k) % n][c] for k in range(-reach, reach + 1)) / (2 * reach + 1) for c in range(len(line[0]))) for i in range(n)]


def shift(line):
    """Moves the line to the left-hand lane."""
    n, out = len(line), []
    for i, (x, y, side) in enumerate(line):
        a, b = line[i - 2], line[(i + 2) % n]
        d = math.dist(a[:2], b[:2]) or 1
        out.append((x - (b[1] - a[1]) / d * side, y + (b[0] - a[0]) / d * side))
    return out


def simplify(pts, tol=.08):
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        (ax, ay), (bx, by) = pts[i], pts[j]
        d = math.hypot(bx - ax, by - ay)
        far, at = max(((abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / d if d > 1e-6 else math.dist((x, y), (ax, ay))), k) for k, (x, y) in enumerate(pts[i + 1:j], i + 1)) if j > i + 1 else (0, 0)
        if far > tol:
            keep.add(at)
            stack += [(i, at), (at, j)]
    return [pts[k] for k in sorted(keep)]


def place(pts, nodes):
    """Finds where along the loop each stop is: the next pass, on the side of the road the stop is on."""
    n, stops, at = len(pts), [], None
    for m in nodes:
        if stops and m['ref'] == stops[0][2]:           # the end of the loop is its start again
            continue
        x, y = metres(m)
        best = None
        for k in range(n if at is None else n - 8):
            i = k if at is None else (at + 8 + k) % n
            px, py = pts[i]
            qx, qy = pts[(i + 1) % n]
            left = (qx - px) * (y - py) - (qy - py) * (x - px) > 0
            d = math.dist((x, y), (px, py)) + (0 if left else 12)
            cost = d + (0 if at is None else k * .006)
            if best is None or cost < best[0]:
                best = cost, i, d
        at = best[1]
        stops.append((NAMES[m['ref']], at, m['ref'], best[2]))
    return pts, stops


def borrow(pts, stops, others):
    """Where a route passes a stop on the wrong strip of road, follows another route that does call there."""
    for name, at, ref, far in stops:
        if far < 9:
            continue
        for q, qstops in others:
            t = next((s for s in qstops if s[2] == ref and s[3] < 9), None)
            if not t:
                continue
            n, m = len(pts), len(q)
            meet = lambda way: next(((i, j) for k in range(4, 80) for j in [(t[1] + way * k) % m] for i in range(n)
                                     if math.dist(pts[i], q[j]) < 1 and min((i - at) % n, (at - i) % n) < 100), None)
            a, b = meet(-1), meet(1)
            if a and b and (b[0] - a[0]) % n < 200:
                new = [q[(a[1] + k) % m] for k in range((b[1] - a[1]) % m)]
                keep = [pts[(b[0] + k) % n] for k in range((a[0] - b[0]) % n)]
                print('  borrowed the road at', name)
                return keep + new
    return None


def main():
    data = fetch()
    oneway = {e['id']: e['tags'].get('oneway') == 'yes' or e['tags'].get('junction') == 'roundabout' for e in data if e['type'] == 'way'}
    out, done = [], []
    for ref, name, color, days, rid in ROUTES:
        rel = next(e for e in data if e['type'] == 'relation' and e['id'] == rid)
        ways = [([metres(p) for p in m['geometry']], .8 if oneway.get(m['ref']) else 1.9) for m in rel['members'] if m['type'] == 'way']
        mid = smooth(even(join(ways)), 3)
        nodes = [m for m in rel['members'] if m['type'] == 'node']
        # The map does not always list the roads in the order they are driven, so try both ways round.
        pts, stops = min((place(shift(way), nodes) for way in (mid, mid[::-1])), key=lambda r: sum(s[3] for s in r[1]))
        fixed = borrow(pts, stops, done)
        if fixed:
            pts, stops = place(fixed, nodes)
        done.append((pts, stops))
        n = len(pts)
        order = [s[1] for s in stops]
        turns = sum(b < a for a, b in zip(order, order[1:] + order[:1]))
        print(ref, f'{n * 1.5 / 1000:.1f} km', f'{len(stops)} stops', '' if turns == 1 else 'STOPS OUT OF ORDER', [(s[0], round(s[3], 1)) for s in stops if s[3] > 9])
        line = simplify(pts + pts[:1])
        out.append({'id': ref, 'name': name, 'color': color, 'days': days, 'line': [[round(x, 1), round(y, 1)] for x, y in line],
                    'stops': [{'name': s[0], 'x': round(pts[s[1]][0], 1), 'y': round(pts[s[1]][1], 1), 'far': round(s[1] / n, 5)} for s in stops]})
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    print(OUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
