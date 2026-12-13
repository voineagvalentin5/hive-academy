"""Retrieve NOAA specific humidity at supported matched levels (850 and 500 hPa). No 250 hPa extrapolation."""
import json, pathlib, tempfile, hashlib
import numpy as np
import requests
from netCDF4 import Dataset, num2date
base="https://psl.noaa.gov/thredds/ncss/grid/Datasets/ncep.reanalysis/pressure/"
levels=[850,500]
expected=[f"2015-01-{d:02d}T{h:02d}:00:00Z" for d in (2,3,4) for h in (0,6,12,18) if d<4 or h==0]
frames=[]
provenance=[]
def read(var,level):
    url=base+var+".2015.nc"
    params=dict(var=var,north=90,south=-90,west=0,east=357.5,time_start=expected[0],time_end=expected[-1],vertCoord=level,accept="netcdf")
    response=requests.get(url,params=params,timeout=120); response.raise_for_status()
    with Dataset("subset.nc",memory=response.content) as ds:
        x=ds.variables[var]
        assert x.units in ("kg/kg","kg kg-1","kg kg**-1"), x.units
        lat=np.array(ds.variables["lat"][:]); lon=np.array(ds.variables["lon"][:]); time=ds.variables["time"]
        times=[t.strftime("%Y-%m-%dT%H:%M:%SZ") for t in num2date(time[:],time.units,getattr(time,"calendar","standard"))]
        assert times==expected, times
        assert np.allclose(lon,np.arange(0,360,2.5))
        assert np.allclose(np.sort(lat),np.arange(-90,90.1,2.5))
        values=np.ma.asarray(x[:]).reshape(len(times),len(lat),len(lon))[:,np.argsort(lat),:]
        lo,hi=-0.0001,0.08
        assert np.isfinite(values.compressed()).all() and values.compressed().min()>=lo and values.compressed().max()<=hi
        provenance.append({"url":response.url,"sha256":hashlib.sha256(response.content).hexdigest()})
        return values
for level in levels:
    u=read("shum",level)
    for i,t in enumerate(expected):
        def clean(a):
            return [None if np.ma.is_masked(x) else round(float(x),8) if float(x)>=0 else None for x in a[i].ravel()]
        frames.append(dict(time=t,level=level,q=clean(u)))
data=dict(source=dict(name="NOAA PSL NCEP/NCAR Reanalysis 1",url="https://psl.noaa.gov/data/gridded/data.ncep.reanalysis.html",requests=provenance),units="kg/kg",latitudes=np.arange(-90,90.1,2.5).tolist(),longitudes=np.arange(0,360,2.5).tolist(),times=expected,levels=levels,frames=frames)
out=pathlib.Path(__file__).with_name("historical-humidity-2015.json")
out.write_text(json.dumps(data,separators=(",",":"),allow_nan=False))
print(out, out.stat().st_size, "bytes;",len(frames),"frames")
