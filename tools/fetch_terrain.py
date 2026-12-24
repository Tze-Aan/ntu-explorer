#!/usr/bin/env python3
"""Downloads ground heights for the campus and saves them as dem.npz.

Usage: python3 tools/fetch_terrain.py map-data
Run it after fetch_map.py, because it needs building.geojson. Two free height models are used
(Copernicus GLO-30 and SRTM through AWS Terrain Tiles). Both see rooftops, so the building
heights are saved too and build_map.py takes part of them away again.
Needs: numpy shapely pillow tifffile imagecodecs scipy
"""
import io, json, math, sys, urllib.request
import numpy as np, shapely, shapely.geometry as g, tifffile
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

SRC = sys.argv[1]
LON0, LAT0 = 103.6812, 1.3455
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110574
W, S, E, N, C = -560, -480, 1040, 1240, 5
TILE = 'Copernicus_DSM_COG_10_N01_00_E103_00_DEM'

get = lambda url: io.BytesIO(urllib.request.urlopen(url, timeout=120).read())
def sample(a, px, py):
    x0, y0 = np.floor(px).astype(int), np.floor(py).astype(int); fx, fy = px - x0, py - y0
    return a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x0 + 1] * fx * (1 - fy) + a[y0 + 1, x0] * (1 - fx) * fy + a[y0 + 1, x0 + 1] * fx * fy

nx, ny = (E - W) // C, (N - S) // C
X, Y = np.meshgrid(W + (np.arange(nx) + .5) * C, S + (np.arange(ny) + .5) * C)
lon, lat = LON0 + X / KX, LAT0 + Y / KY

cop = sample(tifffile.imread(get(f'https://copernicus-dem-30m.s3.amazonaws.com/{TILE}/{TILE}.tif')).astype(float), (lon - 103) * 3600, (2 - lat) * 3600)

tiles = np.zeros((768, 768))
for i in range(3):
    for j in range(3):
        a = np.array(Image.open(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/{25820 + i}/{16260 + j}.png')).convert('RGB')).astype(float)
        tiles[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
n = 2 ** 15
srt = sample(tiles, ((lon + 180) / 360 * n - 25820) * 256 - .5, ((1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - 16260) * 256 - .5)

im = Image.new('F', (nx, ny), 0); draw = ImageDraw.Draw(im)
for f in json.load(open(f'{SRC}/building.geojson'))['features']:
    s = shapely.transform(g.shape(f['geometry']), lambda a: np.c_[(a[:, 0] - LON0) * KX, (a[:, 1] - LAT0) * KY])
    for q in ([s] if s.geom_type == 'Polygon' else getattr(s, 'geoms', [])):
        if q.geom_type == 'Polygon':
            draw.polygon([((x - W) / C - .5, (y - S) / C - .5) for x, y in q.exterior.coords], fill=float((f['properties'].get('num_floors') or 3) * 3.7))
bh = np.array(im)
np.savez(f'{SRC}/dem.npz', cop=cop, srt=srt, bh=bh, b=gaussian_filter(bh, 18 / C), X=X, Y=Y)
print('saved', f'{SRC}/dem.npz')
