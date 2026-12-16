"""Fetch NOAA PSL NCEP/NCAR pressure-level winds, Jan 2–4 2015.
Run: python3 -m pip install requests netCDF4 numpy; python3 fetch-historical-wind.py
Output is source-backed, never synthesized; validates time/grid/units and matching U/V.
"""
import json, pathlib, tempfile, hashlib
import numpy as np
import requests
from netCDF4 import Dataset, num2date
base="https://psl.noaa.gov/thredds/ncss/grid/Datasets/ncep.reanalysis/pressure/"
levels=[850,500,250]
expected=[f"2015-01-{d:02d}T{h:02d}:00:00Z" for d in (2,3,4) for h in (0,6,12,18) if d<4 or h==0]
frames=[]
provenance=[]
def read(var,level):
    url=base+var+".2015.nc"
    params=dict(var=var,north=90,south=-90,west=0,east=357.5,time_start=expected[0],time_end=expected[-1],vertCoord=level,accept="netcdf")
    response=requests.get(url,params=params,timeout=120); response.raise_for_status()
    with Dataset("subset.nc",memory=response.content) as ds:
        x=ds.variables[var]
        assert x.units in ("m/s","m s-1","m s**-1"), x.units
        lat=np.array(ds.variables["lat"][:]); lon=np.array(ds.variables["lon"][:]); time=ds.variables["time"]
        times=[t.strftime("%Y-%m-%dT%H:%M:%SZ") for t in num2date(time[:],time.units,getattr(time,"calendar","standard"))]
        assert times==expected, times
        assert np.allclose(lon,np.arange(0,360,2.5))
        assert np.allclose(np.sort(lat),np.arange(-90,90.1,2.5))
        values=np.ma.asarray(x[:]).reshape(len(times),len(lat),len(lon))[:,np.argsort(lat),:]
        assert np.isfinite(values.compressed()).all() and np.abs(values.compressed()).max()<300
        provenance.append({"url":response.url,"sha256":hashlib.sha256(response.content).hexdigest()})
        return values
for level in levels:
    u,v=read("uwnd",level),read("vwnd",level)
    for i,t in enumerate(expected):
        def clean(a):
            return [None if np.ma.is_masked(x) else round(float(x),3) for x in a[i].ravel()]
        frames.append(dict(time=t,level=level,u=clean(u),v=clean(v)))
data=dict(source=dict(name="NOAA PSL NCEP/NCAR Reanalysis 1",url="https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.html",requests=provenance),units="m/s",latitudes=np.arange(-90,90.1,2.5).tolist(),longitudes=np.arange(0,360,2.5).tolist(),times=expected,levels=levels,frames=frames)
out=pathlib.Path(__file__).with_name("historical-wind-2015.json")
out.write_text(json.dumps(data,separators=(",",":"),allow_nan=False))
print(out, out.stat().st_size, "bytes;",len(frames),"frames")
