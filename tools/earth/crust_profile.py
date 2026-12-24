"""Schematic crust thickness along the two cuts of the Geology globe (76 W and 8 E), printed as kilometres every 2 degrees
from the North Pole to the South Pole. Paste the lists into science/geology/interior.mjs.

A teaching sketch, not a crust model: 7 km under deep sea, 35 km under land at sea level, and a root under high ground
(Airy balance, 6.7 km of root for each km of height). Heights are NOAA ETOPO 2022 samples; over Antarctica they are the top
of the ice, so they count for less than half.
"""
import pathlib
import numpy as np

grid = np.fromfile(pathlib.Path(__file__).resolve().parents[2] / 'science/earth/data/ocean/etopo2022_30m.i16', dtype='<i2').reshape(360, 720).astype(float)
lat = 89.508 - .5 * np.arange(360); k = np.exp(-.5 * (np.arange(-5, 6) / 2.2) ** 2); k /= k.sum()
for lon in (-76, 8):
    j = round((lon % 360) / .5); z = grid[:, [(j + d) % 720 for d in (-2, -1, 0, 1, 2)]].mean(1)
    z = np.where((lat < -66) & (z > 0), z * .45, z); z = np.convolve(np.pad(z, 5, mode='edge'), k, 'valid')
    t = np.where(z > -200, 35 + 6.7 * np.maximum(z, 0) / 1000, np.interp(z, [-3200, -200], [7, 33]))
    print(lon, [int(round(np.interp(a, lat[::-1], t[::-1]))) for a in range(90, -91, -2)])
