"""Shared Earth textures for the Academy globes. Needs Pillow and NumPy.

  python tools/earth/build_textures.py <bmng.jpg>

Input 1: NASA Blue Marble Next Generation with topography and bathymetry (public domain, NASA Visible Earth), as shipped in
         the PyPI package basemap-data 2.0.0 (mpl_toolkits/basemap_data/bmng.jpg, 5400 x 2700).
Input 2: science/earth/data/ocean/etopo2022_30m.i16, NOAA ETOPO 2022 point samples every 0.5 degrees (public domain).
Output:  assets/earth/blue-marble-relief-4k.webp and -2k.webp, assets/earth/relief-normal.webp (land heights only) and
         assets/earth/water.webp (white where there is water, so that only water shines).
"""
import sys, pathlib
import numpy as np
from PIL import Image

root = pathlib.Path(__file__).resolve().parents[2]; out = root / 'assets/earth'; out.mkdir(parents=True, exist_ok=True)
src = Image.open(sys.argv[1]).convert('RGB'); assert src.size == (5400, 2700), src.size
grid = np.fromfile(root / 'science/earth/data/ocean/etopo2022_30m.i16', dtype='<i2').reshape(360, 720).astype(np.float32)
grid = np.roll(grid, 360, axis=1)  # the file starts at Greenwich, the picture at the date line
W, H = 1440, 720
# bicubic, wrapped east-west so there is no seam at the date line
pad = np.concatenate([grid[:, -8:], grid, grid[:, :8]], axis=1)
z = np.asarray(Image.fromarray(pad, mode='F').resize(((720 + 16) * 2, H), Image.BICUBIC))[:, 16:-16]
z = np.roll(np.roll(z, -1, 1), 1, 0)  # samples sit on grid corners (89.51 N, 0.01 E), not cell centres: a quarter degree
z = np.maximum(z, 0) ** 0.8  # lift low hills a little; the sea stays flat
lat = (90 - (np.arange(H) + .5) / H * 180) * np.pi / 180
m = np.pi * 6.371e6 / H
dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * m * np.maximum(np.cos(lat), .12)[:, None])
dy = np.zeros_like(z); dy[1:-1] = (z[:-2] - z[2:]) / (2 * m)
# water: blue in the picture, or deep sea in the height grid (the picture is nearly black over the deepest sea floor)
px = np.asarray(src.resize((2048, 1024), Image.BOX)).astype(np.float32); r, g, b = px[..., 0], px[..., 1], px[..., 2]
deep = np.asarray(Image.fromarray(np.where(grid < -400, 255, 0).astype(np.uint8)).resize((2048, 1024), Image.BILINEAR)).astype(np.float32) / 255
blue = np.clip((b - np.maximum(r * 1.22, g * 1.0)) / 10, 0, 1); water = np.maximum(blue, np.clip(deep * 1.6 - .5, 0, 1))
Image.fromarray(np.uint8(water * 255 + .5), 'L').save(out / 'water.webp', quality=60, method=6)
# The picture has no sea-floor detail in a band around Antarctica (a dark patch with a hard edge). There the sea takes the
# colour the picture itself gives to each depth farther north, blended in between 55 and 61 degrees south.
full = np.asarray(src).astype(np.float32); fh, fw = full.shape[:2]
depth = np.asarray(Image.fromarray(grid, mode='F').resize((fw, fh), Image.BICUBIC)); wet = np.asarray(Image.fromarray(np.uint8(water * 255), 'L').resize((fw, fh), Image.BILINEAR)).astype(np.float32) / 255
flat = (90 - (np.arange(fh) + .5) / fh * 180); mid = (flat < 55) & (flat > -54); edges = np.linspace(-6500, 0, 27); mean = []
for lo, hi in zip(edges[:-1], edges[1:]):
    pick = (depth[mid] > lo) & (depth[mid] <= hi) & (wet[mid] > .98); mean.append(full[mid][pick].mean(0) if pick.sum() > 500 else mean[-1] if mean else np.array([4, 10, 40.]))
mean = np.array(mean); at = (edges[:-1] + edges[1:]) / 2
fill = np.dstack([np.interp(depth, at, mean[:, c]) for c in range(3)]); w = (np.clip((-55 - flat) / 6, 0, 1)[:, None] * np.clip(wet * 1.4 - .4, 0, 1))[..., None]
done = Image.fromarray(np.uint8(np.clip(full * (1 - w) + fill * w, 0, 255) + .5), 'RGB')
for name, size, q in (('4k', (4096, 2048), 82), ('2k', (2048, 1024), 82)):
    done.resize(size, Image.LANCZOS).save(out / f'blue-marble-relief-{name}.webp', quality=q, method=6)
k = 150.0; n = np.dstack([-dx * k, -dy * k, np.ones_like(z)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(np.uint8(np.clip(n * .5 + .5, 0, 1) * 255 + .5), 'RGB').save(out / 'relief-normal.webp', quality=88, method=6)
for f in sorted(out.glob('*.webp')): print(f.relative_to(root), Image.open(f).size, f.stat().st_size)
