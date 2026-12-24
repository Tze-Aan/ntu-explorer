"""Ground heights. Two satellite surface models see roofs and trees as ground, so the
building heights are partly taken off, and heights known from level numbers are used
to correct the result near the spines."""
import numpy as np, shapely, shapely.geometry as g
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates

C = 5            # metres between height points
LEVEL1 = 52.0    # height of Level 1 above sea level, read from the surface models

class Terrain:
    def __init__(self, src, bounds, footprints, known, flush, cliff, waters):
        self.b = bounds; W, S, E, N = bounds
        self.nx, self.ny = (E - W) // C + 1, (N - S) // C + 1
        d = np.load(f'{src}/dem.npz'); X, Y = np.meshgrid(W + np.arange(self.nx) * C, S + np.arange(self.ny) * C)
        pick = lambda a: map_coordinates(a, [(Y - d['Y'][0, 0]) / C, (X - d['X'][0, 0]) / C], order=1, mode='nearest')
        z = pick(d['cop'] - .7 * d['b']) * .6 + pick(d['srt'] - .5 * d['b']) * .4
        z = gaussian_filter(z, 18 / C) - LEVEL1 - 1.5
        w = np.full(z.shape, .25); r = np.zeros(z.shape)
        for x, y, h, reach in known:
            k = np.exp(-((X - x) ** 2 + (Y - y) ** 2) / (2 * reach ** 2)) * 4
            here = map_coordinates(z, [[(y - S) / C], [(x - W) / C]], order=1)[0]
            r += k * (h - here); w += k
        z += r / w
        pts = shapely.points(X, Y)
        for q in waters:                                  # lakes are level
            m = shapely.distance(q, pts) < 4
            if m.any(): z[m] = np.percentile(z[m], 15)
        for q, h in flush:                                # floors you step onto from outside
            t = np.clip((shapely.distance(q, pts) - 4) / 14, 0, 1)
            z = (h - .12) * (1 - t) + z * t
        for q, h in cliff:                                # raised or sunken floors: keep the ground below them
            z = np.minimum(z, h - .5 + np.maximum(0, shapely.distance(q, pts) - 6) * .8)
        self.z = z

    def heights(self, x, y):
        """Height on the triangles that the game draws."""
        W, S, *_ = self.b
        u, v = np.clip((np.asarray(x) - W) / C, 0, self.nx - 1.001), np.clip((np.asarray(y) - S) / C, 0, self.ny - 1.001)
        i, j = u.astype(int), v.astype(int); u, v = u - i, v - j; z = self.z
        a, b, c, d = z[j, i], z[j, i + 1], z[j + 1, i], z[j + 1, i + 1]
        return np.where(u + v < 1, a + (b - a) * u + (c - a) * v, d + (c - d) * (1 - u) + (b - d) * (1 - v))
    def at(self, x, y): return float(self.heights(x, y))

    def surface(self, X, Y, floors, stairs):
        """Height you would stand at, floors and stairs included."""
        z = self.heights(X, Y)
        def inside(q):
            x0, y0, x1, y1 = q.bounds
            box = (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1); m = np.zeros(X.shape, bool)
            m[box] = shapely.contains_xy(q, X[box], Y[box]); return m
        for q, h, *_ in floors: z[inside(q)] = h
        for q, a, za, b, zb, _ in stairs:
            m = inside(q); d = np.subtract(b, a)
            z[m] = za + (zb - za) * np.clip(((X[m] - a[0]) * d[0] + (Y[m] - a[1]) * d[1]) / (d @ d), 0, 1)
        return z
    def export(self):
        return {'x': self.b[0], 'y': self.b[1], 'step': C, 'nx': self.nx, 'ny': self.ny, 'cm': np.round(self.z * 100).astype(int).ravel().tolist()}
