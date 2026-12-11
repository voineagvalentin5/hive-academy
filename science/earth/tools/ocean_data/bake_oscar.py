# Bake a 2008-2017 mean of OSCAR 5-day surface currents (every 6th field ~ monthly, 1-degree stride) into Int16 cm/s.
import numpy as np, glob, json, hashlib
from scipy.io import netcdf_file
us, vs, n = None, None, 0; times = []
import os
done = [l.split()[0] for l in open('oscar.log') if l.split()[1:2] == ['200']] if os.path.exists('oscar.log') else [str(y) for y in range(2008, 2018)]
for f in [f'oscar/oscar_{y}.nc' for y in done]:
    nc = netcdf_file(f, 'r', mmap=False); lat = nc.variables['latitude'][:].copy(); lon = nc.variables['longitude'][:].copy()
    u = nc.variables['u'][:].astype('f8')[:, 0]; v = nc.variables['v'][:].astype('f8')[:, 0]; t = nc.variables['time'][:].copy(); nc.close()
    for arr in (u, v): arr[~np.isfinite(arr)] = np.nan; arr[np.abs(arr) > 10] = np.nan
    if us is None: us, vs, cnt = np.zeros(u.shape[1:]), np.zeros(u.shape[1:]), np.zeros(u.shape[1:])
    ok = np.isfinite(u) & np.isfinite(v); us += np.where(ok, u, 0).sum(0); vs += np.where(ok, v, 0).sum(0); cnt += ok.sum(0); n += u.shape[0]; times += list(t)
    print(f, u.shape, lat[0], lat[-1], lon[0], lon[-1])
good = cnt >= 0.5 * n; um = np.where(good, us / np.maximum(cnt, 1), np.nan); vm = np.where(good, vs / np.maximum(cnt, 1), np.nan)
if lat[0] < lat[-1]: lat, um, vm = lat[::-1], um[::-1], vm[::-1]   # rows north -> south
q = lambda a: np.where(np.isfinite(a), np.clip(np.round(a * 100), -32000, 32000), -32768).astype('<i2')
out = np.concatenate([q(um).ravel(), q(vm).ravel()]); out.tofile('oscar_2008_2017_mean_1deg.i16')
sp = np.hypot(um, vm); import datetime as dt
meta = dict(file='oscar_2008_2017_mean_1deg.i16', type='int16-le cm/s, plane 0 = u (eastward), plane 1 = v (northward), -32768 = land/ice/no data',
            width=int(len(lon)), height=int(len(lat)), lat0=float(lat[0]), dlat=float(lat[1] - lat[0]), lon0=float(lon[0]), dlon=float(lon[1] - lon[0]),
            fields=int(n), first=dt.datetime.utcfromtimestamp(min(times)).strftime('%Y-%m-%d'), last=dt.datetime.utcfromtimestamp(max(times)).strftime('%Y-%m-%d'),
            maxSpeed=round(float(np.nanmax(sp)), 3), meanSpeed=round(float(np.nanmean(sp)), 3), wet=int(np.isfinite(sp).sum()), sha256=hashlib.sha256(out.tobytes()).hexdigest())
json.dump(meta, open('oscar_2008_2017_mean_1deg.json', 'w'), indent=1); print(meta)
