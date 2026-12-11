"""Acquire a global historical HYCOM surface snapshot; no fabricated coverage."""
import base64,hashlib,json,pathlib,sys,urllib.parse,urllib.request
import numpy as np
import xarray as xr
START="2015-01-02T00:00:00Z"
BASE="https://ncss.hycom.org/thredds/ncss/grid/GLBv0.08/expt_53.X/data/2015"
def main(out,stamp=START,spacing=1.):
    if spacing not in (1.,.5,.25): raise ValueError('Unsupported sampling resolution')
    stride={1.:6,.5:3,.25:2}[spacing]
    import datetime
    if datetime.datetime.strptime(stamp,'%Y-%m-%dT%H:%M:%SZ').year!=2015: raise ValueError('Only 2015 source supported')
    out.mkdir(parents=True,exist_ok=False)
    query=urllib.parse.urlencode([("var","water_u"),("var","water_v"),("disableLLSubset","on"),("horizStride",stride),("time",stamp),("vertCoord",0),("accept","netcdf4"),("addLatLon","true")])
    url=BASE+"?"+query
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"HiveAcademy educational ocean atlas/1.0"}),timeout=120) as response:
        raw=response.read(45_000_001)
    if not raw or len(raw)>45_000_000: raise ValueError("Invalid payload size")
    nc=out/"global.nc";nc.write_bytes(raw)
    with xr.open_dataset(nc,decode_times=True,mask_and_scale=True) as ds:
        ds=ds.rename({k:v for k,v in {"lat":"latitude","lon":"longitude"}.items() if k in ds.dims})
        if ds.sizes.get("time")!=1 or np.datetime_as_string(np.datetime64(ds.time.values[0]),unit="s")+"Z"!=stamp: raise ValueError("Unexpected snapshot time")
        if "depth" in ds.coords and (ds.depth.size!=1 or abs(float(ds.depth.values[0]))>1e-6): raise ValueError("Expected surface layer only")
        for v in ("water_u","water_v"):
            if str(ds[v].attrs.get("units","")).strip().lower() not in ("m/s","m s-1","m s^-1","m s**-1"): raise ValueError("Unexpected current units")
        ds=ds.assign_coords(longitude=(ds.longitude%360)).sortby("longitude").sortby("latitude")
        lon=np.asarray(ds.longitude.values)
        if lon[-1]-lon[0]<358: raise ValueError("Source does not span globe")
        if np.any(np.diff(lon)<=0): raise ValueError("Duplicate source longitude")
        # Extend the periodic longitude seam from actual neighboring columns.
        ds=xr.concat([ds.isel(longitude=[-1]).assign_coords(longitude=[lon[-1]-360]),ds,ds.isel(longitude=[0]).assign_coords(longitude=[lon[0]+360])],dim="longitude")
        lat=np.arange(-80.,80.+spacing/2,spacing);lon=np.arange(0.,360.,spacing)
        fields=[]
        for v in ("water_u","water_v"):
            f=ds[v].isel(time=0)
            if "depth" in f.dims: f=f.isel(depth=0)
            fields.append(np.asarray(f.interp(latitude=lat,longitude=lon).transpose("latitude","longitude").values,dtype=float))
        u,v=fields;valid=np.isfinite(u)&np.isfinite(v)&(abs(u)<=3.2767)&(abs(v)<=3.2767)
        if int(valid.sum())<25000/spacing**2: raise ValueError("Insufficient global ocean coverage")
        packed=np.full((len(lat),len(lon),2),-32768,dtype="<i2")
        packed[:,:,0][valid]=np.rint(u[valid]*10000).astype("<i2");packed[:,:,1][valid]=np.rint(v[valid]*10000).astype("<i2")
    payload={"schema":1,"source":"HYCOM GOFS 3.1 historical global reanalysis","url":url,"time":stamp,"depth":0,"lat0":-80,"lon0":0,"dx":spacing,"dy":spacing,"nx":len(lon),"ny":len(lat),"wet":int(valid.sum()),"scale":.0001,"missing":-32768,"sourceSha256":hashlib.sha256(raw).hexdigest(),"method":f"native horizontal stride {stride} then bilinear remap to {spacing:g}-degree regular lattice; longitude periodic; masked land and unsupported values retained; signed int16 quantization","data":base64.b64encode(packed.tobytes()).decode()}
    (out/"global-2015.json").write_text(json.dumps(payload,separators=(",",":")))
    if spacing<1:
        # Four independently hashed byte bands, assembled without interpolation in browser.
        raw=packed.tobytes();bands=[];band_rows=81 if spacing==.5 else 41;prefix='global-hd' if spacing==.5 else 'global-qd'
        for i,start in enumerate(range(0,len(lat),band_rows)):
            count=min(band_rows,len(lat)-start);block=raw[start*len(lon)*4:(start+count)*len(lon)*4];name=f"{prefix}-band-{i}.json";entry={"file":name,"start":start,"count":count,"sha256":hashlib.sha256(block).hexdigest()};bands.append(entry)
            (out/name).write_text(json.dumps({"data":base64.b64encode(block).decode()},separators=(",",":")))
        manifest={**{k:v for k,v in payload.items() if k!="data"},"bands":bands};(out/f"{prefix}-manifest.json").write_text(json.dumps(manifest,separators=(",",":")))
        print("HD_META "+json.dumps(manifest,separators=(",",":")))
        for i,band in enumerate(bands):
            data=json.loads((out/band["file"]).read_text())["data"]
            for j in range(0,len(data),6000): print(f"HD_CHUNK {i} {j//6000} "+data[j:j+6000])
        return
    print("GLOBAL_META "+json.dumps({k:v for k,v in payload.items() if k!="data"},separators=(",",":")))
    for i in range(0,len(payload["data"]),6000): print("GLOBAL_CHUNK "+str(i//6000)+" "+payload["data"][i:i+6000])
if __name__=="__main__": main(pathlib.Path(sys.argv[1]),sys.argv[2] if len(sys.argv)>2 else START,float(sys.argv[3]) if len(sys.argv)>3 else 1.)
