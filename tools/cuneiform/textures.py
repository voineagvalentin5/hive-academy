"""Clay and wood for /languages/cuneiform/: made here from noise, so there is no photograph and nothing to credit.
  python -m venv v && v/bin/pip install numpy pillow
  v/bin/python tools/cuneiform/textures.py
clay.webp  red and green: small bumps as a normal map (x right, y up the face); blue: how light or dark the clay is. Repeats without a seam.
wood.webp  the table top, grain along x. Repeats along x.
"""
import numpy as np
from PIL import Image
OUT = 'languages/cuneiform/img/'
rng = np.random.default_rng(11)

def noise(h, w, slope, ax=1.0, ay=1.0, lo=0.0):
    """Noise that repeats at its edges, with less of the fine grain the larger `slope` is; ax, ay stretch it; lo drops the slowest waves."""
    fy, fx = np.fft.fftfreq(h)[:, None] * h, np.fft.fftfreq(w)[None, :] * w
    r = np.hypot(fx * ax, fy * ay); r[0, 0] = 1
    f = np.fft.fft2(rng.standard_normal((h, w))) * np.where(r > lo, r ** -slope, 0); f[0, 0] = 0
    n = np.fft.ifft2(f).real
    return n / n.std()

def save(name, rgb, q): Image.fromarray(np.clip(np.rint(rgb), 0, 255).astype('uint8')).save(OUT + name, quality=q, method=6)

# --- clay: slow swells from the hands that shaped it, a fine grain, a few pits and bits of straw
N = 512
height = 1.5 * noise(N, N, 1.9, lo=3) + .42 * noise(N, N, 1.15, lo=20) + .9 * np.minimum(0, noise(N, N, 1.9, 2.2, .5, lo=8) + .3)
yy, xx = np.mgrid[0:N, 0:N]
tone = .55 * noise(N, N, 1.7, lo=1) + .3 * noise(N, N, .9, lo=30)
def dab(cx, cy, a, b, turn, depth, dark):
    dx, dy = (xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2
    u, v = dx * np.cos(turn) + dy * np.sin(turn), -dx * np.sin(turn) + dy * np.cos(turn)
    m = np.exp(-((u / a) ** 2 + (v / b) ** 2) ** 1.5); return depth * m, dark * m
for _ in range(150):  # pits
    r = rng.uniform(1.2, 3.6); h, t = dab(*rng.uniform(0, N, 2), r, r * rng.uniform(.6, 1), rng.uniform(0, 3.1), -rng.uniform(1.4, 3.2), -.9); height += h; tone += t
for _ in range(34):  # straw
    h, t = dab(*rng.uniform(0, N, 2), rng.uniform(7, 18), rng.uniform(.8, 1.5), rng.uniform(0, 3.1), -rng.uniform(.8, 1.6), rng.choice([-1.1, 1.0])); height += h; tone += t
gx, gy = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2, (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
k = 1.15; n = np.stack([-gx * k, gy * k, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)  # rows run down the picture, y runs up
save('clay.webp', np.stack([127.5 + 127.5 * n[..., 0], 127.5 + 127.5 * n[..., 1], 206 + 17 * np.clip(tone, -3, 2.4)], -1), 68)

# --- wood: three boards, each with its own grain
H, W = 512, 1024
rows = []
for b, (top, bottom) in enumerate(((0, 168), (168, 352), (352, 512))):
    h = bottom - top; y = np.linspace(-1, 1, h)[:, None]
    bend = .55 * noise(h, W, 1.9, 1.0, 3.0, lo=0)
    rings = np.sin((y * rng.uniform(5, 8) + bend * 1.6 + rng.uniform(0, 6)) * 3.2)
    grain = noise(h, W, .75, 7.0, .5, lo=6)
    t = .47 + .13 * rings + .085 * grain + .07 * rng.uniform(-1, 1)
    edge = np.minimum(np.arange(h), np.arange(h)[::-1])[:, None]
    rows.append(t * (1 - .75 * np.exp(-(edge / 2.2) ** 2)))
t = np.clip(np.vstack(rows), 0, 1)[..., None]
save('wood.webp', 255 * (np.array([.16, .092, .05]) * (1 - t) + np.array([.66, .44, .27]) * t), 80)
