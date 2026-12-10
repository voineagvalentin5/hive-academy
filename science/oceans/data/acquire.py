"""V25 acquisition adapter. Run outside the browser; no credentials stored in repository."""
import argparse, datetime as dt, hashlib, json, pathlib, subprocess, urllib.request
import numpy as np
import xarray as xr

DATASET = "cmems_mod_glo_phy_my_0.083deg_P1D-m"
ETOPO = "https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.csv?z%5B0:60:10740%5D%5B0:60:21540%5D"
VARIABLES = ("thetao", "so", "uo", "vo")
UNITS = ({"degrees_c", "degree_celsius", "degrees_celsius", "degree_c", "degc", "°c"}, {"1e-3", "psu", "1", "g/kg", "g kg-1", "0.001"}, {"m/s", "m s-1", "m s^-1", "m s**-1"}, {"m/s", "m s-1", "m s^-1", "m s**-1"})
def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1024*1024), b""):
            h.update(block)
    return h.hexdigest()

def depth_bounds(ds, allow_inferred=False):
    z = np.asarray(ds.depth.values, dtype=float)
    if len(z)<2 or not np.all(np.isfinite(z)) or z[0]<0 or not np.all(np.diff(z)>0):
        raise ValueError("Require increasing positive-down depth centers")
    if str(ds.depth.attrs.get("units","")).lower() not in ("m","meter","meters","metre","metres"):
        raise ValueError("Depth must be meters")
    if str(ds.depth.attrs.get("positive","down")).lower()!="down":
        raise ValueError("Depth must be positive down")
    name=ds.depth.attrs.get("bounds")
    if name and name in ds:
        b=np.asarray(ds[name].transpose("depth", ...).values,dtype=float)
        if b.shape!=(len(z),2): raise ValueError("Invalid CF depth bounds")
        method="CF explicit depth bounds"
    elif allow_inferred:
        e=np.r_[0,(z[1:]+z[:-1])/2,z[-1]+(z[-1]-z[-2])/2]
        if z[0]>(z[1]-z[0])/2+1: raise ValueError("No near-surface source level")
        b=np.column_stack((e[:-1],e[1:]))
        method="Inferred midpoint depth bounds; piecewise constant approximation"
    else: raise ValueError("No explicit depth bounds; use --infer-depth-bounds only if justified")
    if not np.all(np.isfinite(b)) or np.any(b[:,0]<0) or np.any(b[:,1]<=b[:,0]) or np.any(b[1:,0]<b[:-1,1]-1e-7) or np.any(z<b[:,0]) or np.any(z>b[:,1]):
        raise ValueError("Invalid depth bounds")
    return b,method

def extract(nc, request, allow_inferred=False, max_offset=.13, source_label="Local NetCDF; user supplied provenance",teos_temperature=None):
    with xr.open_dataset(nc,decode_times=True,mask_and_scale=True) as ds:
        if ds.sizes.get("time")!=1: raise ValueError("Require exactly one source time")
        for coord in ("latitude","longitude","depth"):
            if ds[coord].ndim!=1: raise ValueError("Require rectilinear source coordinates")
        for v,units in zip(VARIABLES,UNITS):
            if set(ds[v].dims)!={"time","depth","latitude","longitude"} or str(ds[v].attrs.get("units","")).strip().lower() not in units:
                raise ValueError("Unexpected dimensions or units: "+v)
        bounds,method=depth_bounds(ds,allow_inferred)
        if teos_temperature is not None:
            import gsw
            if teos_temperature not in ("potential","in_situ"): raise ValueError("Declare source temperature type")
            if str(ds["so"].attrs.get("standard_name","")) not in ("sea_water_practical_salinity","sea_water_salinity"): raise ValueError("TEOS conversion requires declared practical salinity source")
            expected={"potential":"sea_water_potential_temperature","in_situ":"sea_water_temperature"}[teos_temperature]
            if ds["thetao"].attrs.get("standard_name")!=expected: raise ValueError("Source temperature metadata disagrees with requested conversion")
        date=np.datetime_as_string(np.datetime64(ds.time.values[0]),unit="s")+"Z"
        lat=np.asarray(ds.latitude.values,dtype=float);lon=np.asarray(ds.longitude.values,dtype=float)
        if len(lat)<2 or len(lon)<2 or not np.all(np.isfinite(lat)) or not np.all(np.isfinite(lon)): raise ValueError("Invalid coordinates")
        profiles=[];offsets=[]
        for p in request["nodes"]:
            if p["layers"] is None: continue
            j=int(np.argmin(abs(lat-p["lat"])));delta=((lon-p["lon"]+180)%360)-180;i=int(np.argmin(abs(delta)))
            off=max(abs(lat[j]-p["lat"]),abs(delta[i]))
            if off>max_offset: continue
            # Nearest column only; never search farther for a wet substitute.
            col=ds[list(VARIABLES)].isel(time=0,latitude=j,longitude=i)
            vals=np.stack([np.asarray(col[v].values,dtype=float) for v in VARIABLES],axis=1)
            if teos_temperature is not None:
                # Convert native source levels, before any layer-mean operation.
                pressure=gsw.p_from_z(-np.asarray(ds.depth.values,dtype=float),float(lat[j]))
                SA=gsw.SA_from_SP(vals[:,1],pressure,float(lon[i]),float(lat[j]))
                CT=gsw.CT_from_pt(SA,vals[:,0]) if teos_temperature=="potential" else gsw.CT_from_t(SA,vals[:,0],pressure)
                good=np.isfinite(SA)&np.isfinite(CT)&(SA>=20)&(SA<=42)&(CT>=-2.5)&(CT<=35)&(gsw.infunnel(SA,CT,np.zeros_like(pressure))==1)
                vals[:,0]=np.where(good,CT,np.nan);vals[:,1]=np.where(good,SA,np.nan)
            bins=[[float(a),float(b),*[float(x) if np.isfinite(x) else None for x in row]] for (a,b),row in zip(bounds,vals)]
            profiles.append({"id":p["id"],"bins":bins,"sourceLat":float(lat[j]),"sourceLon":float(lon[i]),"offsetDeg":float(off)})
            offsets.append(float(off))
        return {"time":date,"profiles":profiles,"source":{"label":source_label,"sha256":sha(nc),"horizontal":"nearest source column; no wet substitution","maximumOffsetDegrees":max_offset,"largestMatchedOffsetDegrees":max(offsets,default=None),"vertical":method,"tracerKind":"CT_SA" if teos_temperature else "legacy","temperature":"GSW Conservative Temperature from "+teos_temperature if teos_temperature else "potential temperature treated as model temperature","salinity":"GSW Absolute Salinity from Practical Salinity at native pressure/location" if teos_temperature else "source practical salinity treated as model g/kg approximation","gswVersion":gsw.__version__ if teos_temperature else None}}

def fetch_relief(path):
    if path.exists(): raise FileExistsError(path)
    with urllib.request.urlopen(ETOPO,timeout=120) as response:
        data=response.read(12_000_001)
    if len(data)>12_000_000 or not data.startswith(b"latitude,longitude,z"):
        raise ValueError("Unexpected NOAA response")
    path.write_bytes(data)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--out",required=True,type=pathlib.Path)
    p.add_argument("--region",choices=["atlantic","pacific","indian"],default="atlantic")
    p.add_argument("--nx",type=int,default=24);p.add_argument("--ny",type=int,default=16)
    p.add_argument("--date",help="UTC ISO timestamp for Copernicus daily subset")
    p.add_argument("--relief",type=pathlib.Path);p.add_argument("--netcdf",type=pathlib.Path)
    p.add_argument("--download",action="store_true")
    p.add_argument("--infer-depth-bounds",action="store_true")
    p.add_argument("--max-offset",type=float,default=.13)
    p.add_argument("--teos-temperature",choices=["potential","in_situ"],help="Explicit source temperature convention; requires CF practical salinity metadata and GSW")
    p.add_argument("--source-label",default="Local NetCDF; user supplied provenance")
    a=p.parse_args()
    if not 0<a.max_offset<=.5: p.error("max offset must be >0 and <=0.5 degrees")
    a.out.mkdir(parents=True,exist_ok=False)
    relief=a.relief;nc=a.netcdf;label=a.source_label
    if a.download:
        if not a.date or a.region=="pacific" or nc: p.error("Download needs --date, Atlantic/Indian, and no --netcdf; Pacific requires local seam-aware NetCDF")
        import copernicusmarine
        b={"atlantic":(-81,1,9,66),"indian":(24,116,-46,16)}[a.region]
        copernicusmarine.subset(dataset_id=DATASET,variables=list(VARIABLES),minimum_longitude=b[0],maximum_longitude=b[1],minimum_latitude=b[2],maximum_latitude=b[3],start_datetime=a.date,end_datetime=a.date,output_directory=str(a.out),output_filename="ocean.nc")
        nc=a.out/"ocean.nc";label=DATASET+" | https://doi.org/10.48670/moi-00021"
        if relief is None: relief=a.out/"relief.csv";fetch_relief(relief)
    if not relief or not nc: p.error("Provide --relief and --netcdf or use --download")
    # Preserve original relief bytes; requested sampling follows the JS solver exactly.
    if relief.resolve()!=(a.out/"relief.csv").resolve():
        (a.out/"relief.csv").write_bytes(relief.read_bytes())
    relief=a.out/"relief.csv"
    cfg=a.out/"grid.json";cfg.write_text(json.dumps({"region":a.region,"nx":a.nx,"ny":a.ny}))
    cli=pathlib.Path(__file__).resolve().parents[1]/"tests"/"prepare-data.mjs"
    req=a.out/"requests.json"
    subprocess.run(["node",str(cli),"request",str(relief),str(req),str(cfg)],check=True)
    payload=extract(nc,json.loads(req.read_text()),a.infer_depth_bounds,a.max_offset,label,a.teos_temperature)
    payload["source"]["reliefURL"]=ETOPO if a.download and not a.relief else None
    profiles=a.out/"profiles.json";profiles.write_text(json.dumps(payload,allow_nan=False))
    subprocess.run(["node",str(cli),"assemble",str(relief),str(req),str(profiles),str(a.out/"initial.csv")],check=True)
    print("Prepared bundle:",a.out)

if __name__=="__main__": main()
