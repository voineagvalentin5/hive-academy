"""Acquire a historical regional HYCOM current snapshot for the educational globe."""
import base64, hashlib, json, pathlib, sys, urllib.parse, urllib.request
import numpy as np
import xarray as xr
START="2015-01-02T00:00:00Z"
BASE="https://ncss.hycom.org/thredds/ncss/grid/GLBv0.08/expt_53.X/data/2015"
def main(out):
    out.mkdir(parents=True,exist_ok=False)
    query=urllib.parse.urlencode([("var","water_temp"),("var","salinity"),("var","water_u"),("var","water_v"),("north",41),("south",29),("west",-61),("east",-49),("time",START),("accept","netcdf4"),("addLatLon","true")])
    url=BASE+"?"+query
    raw=out/"surface.nc"
    with urllib.request.urlopen(url,timeout=90) as r:
        data=r.read(120_000_001)
    if not data or len(data)>120_000_000: raise ValueError("Invalid source payload")
    raw.write_bytes(data)
    with xr.open_dataset(raw,mask_and_scale=True,decode_times=True) as ds:
        ds=ds.rename({k:v for k,v in {"lat":"latitude","lon":"longitude"}.items() if k in ds.dims})
        if ds.sizes.get("time")!=1 or np.datetime_as_string(np.datetime64(ds.time.values[0]),unit="s")+"Z"!=START: raise ValueError("Unexpected snapshot time")
        dep=float(ds.depth.values[0]) if "depth" in ds.coords else 0.
        if abs(dep)>1e-6: raise ValueError("Expected surface depth")
        for v in ("water_u","water_v"):
            if str(ds[v].attrs.get("units","")).strip().lower() not in ("m/s","m s-1","m s^-1","m s**-1"): raise ValueError("Unexpected current unit")
        ds=ds.assign_coords(longitude=((ds.longitude+180)%360)-180).sortby("longitude").sortby("latitude")
        lat=np.linspace(30,40,51);lon=np.linspace(-60,-50,51)
        fields=[]
        for v in ("water_u","water_v"):
            field=ds[v].isel(time=0)
            if "depth" in field.dims: field=field.isel(depth=0)
            fields.append(np.asarray(field.interp(latitude=lat,longitude=lon).transpose("latitude","longitude").values,dtype=float))
        u,v=fields;valid=np.isfinite(u)&np.isfinite(v)&(abs(u)<=3)&(abs(v)<=3)
        if int(valid.sum())<100: raise ValueError("Insufficient valid source support")
        packed=np.full((51,51,2),-32768,dtype="<i2")
        packed[:,:,0][valid]=np.rint(u[valid]*10000).astype("<i2");packed[:,:,1][valid]=np.rint(v[valid]*10000).astype("<i2")
    payload={"schema":1,"source":"HYCOM GOFS 3.1 historical reanalysis","url":url,"time":START,"depth":dep,"lat0":30,"lon0":-60,"dx":.2,"dy":.2,"nx":51,"ny":51,"wet":int(valid.sum()),"scale":.0001,"missing":-32768,"sourceSha256":hashlib.sha256(data).hexdigest(),"method":"bilinear remap to 0.2-degree regular lattice; no extrapolation; signed int16 quantization","data":base64.b64encode(packed.tobytes()).decode()}
    (out/"north-atlantic-2015.json").write_text(json.dumps(payload,separators=(",",":")))
    print("SNAPSHOT_META "+json.dumps({k:v for k,v in payload.items() if k!="data"},separators=(",",":")))
    for i in range(0,len(payload["data"]),3000): print("SNAPSHOT_CHUNK "+str(i//3000)+" "+payload["data"][i:i+3000])
if __name__=="__main__": main(pathlib.Path(sys.argv[1]))
