"""Marked spaces, tree strips and parked cars for the open car parks.

A space stands square to every edge that meets a road. What is left in the middle
of a wide car park is a strip of grass with trees, as it is on campus.
"""
import math
import shapely.geometry as g
from shapely.affinity import rotate
from shapely.ops import unary_union

DEEP, WIDE = 5.0, 2.5


def spaces(area, road, keep):
    """area: car park surface; road: carriageways; keep: shapes to stay clear of.
    Returns the spaces (x, y, angle in radians) and the middle strips."""
    out, strips = [], []
    for q in getattr(area, 'geoms', [area]):
        if q.area < 40: continue
        q = q.buffer(-.4).buffer(.4).simplify(.6)
        for part in getattr(q, 'geoms', [q]):
            if part.is_empty: continue
            taken, room = [], part.buffer(.5)
            ring = list(part.exterior.coords)
            if not part.exterior.is_ccw: ring = ring[::-1]
            edges = sorted(zip(ring, ring[1:]), key=lambda e: -math.dist(*e))
            for a, b in edges:
                L = math.dist(a, b)
                if L < 5: break
                u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (-u[1], u[0]); way = math.atan2(n[1], n[0])      # n points into the car park
                count = int((L + .3) // WIDE)
                for k in range(count):
                    t = (L - count * WIDE) / 2 + (k + .5) * WIDE; e = (a[0] + u[0] * t, a[1] + u[1] * t)
                    if road.distance(g.Point(e)) > 2: continue
                    x, y = e[0] + n[0] * (DEEP / 2 + .1), e[1] + n[1] * (DEEP / 2 + .1)
                    box = rotate(g.box(x - DEEP / 2, y - WIDE / 2, x + DEEP / 2, y + WIDE / 2), math.degrees(way))
                    if not room.contains(box) or keep.distance(box) < .3 or any(box.intersection(o).area > .2 for o in taken): continue
                    taken.append(box); out.append((round(x, 1), round(y, 1), round(way, 2)))
            if len(taken) > 3:
                core = part.difference(unary_union(taken).buffer(.35, join_style='mitre')).buffer(-.9).buffer(.9)
                strips += [s for s in getattr(core, 'geoms', [core]) if s.area > 12]
    return out, strips
