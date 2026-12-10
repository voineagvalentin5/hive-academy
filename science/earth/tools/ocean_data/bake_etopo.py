# Bake NOAA NCEI ETOPO 2022 (60 arc-second, ice-surface) sampled every 30 cells (0.5 deg) into Int16 metres.
import numpy as np, json, hashlib
raw = open('etopo_2022_60s_stride30.csv').read().splitlines()
assert raw[0] == 'latitude,longitude,z' and raw[1] == 'degrees_north,degrees_east,meters', raw[:2]
a = np.array([[float(x) for x in l.split(',')] for l in raw[2:] if l.strip()])
lat = np.unique(a[:, 0]); lon = np.unique(a[:, 1]); ny, nx = len(lat), len(lon)
print(ny, nx, a.shape, lat[:2], lat[-1], lon[:2], lon[-1], a[:, 2].min(), a[:, 2].max())
z = np.full((ny, nx), np.nan); iy = np.searchsorted(lat, a[:, 0]); ix = np.searchsorted(lon, a[:, 1]); z[iy, ix] = a[:, 2]
assert not np.isnan(z).any()
# rows north -> south, columns from lon[0] eastward (lon in -180..180 from this server)
z = z[::-1]; out = np.clip(np.round(z), -32767, 32767).astype('<i2')
out.tofile('etopo2022_30m.i16')
meta = dict(file='etopo2022_30m.i16', type='int16-le metres (negative = below sea level)', width=nx, height=ny,
            lat0=float(lat[-1]), dlat=-float(lat[1]-lat[0]), lon0=float(lon[0]), dlon=float(lon[1]-lon[0]),
            min=int(out.min()), max=int(out.max()), sha256=hashlib.sha256(out.tobytes()).hexdigest())
json.dump(meta, open('etopo2022_30m.json', 'w'), indent=1); print(meta)
