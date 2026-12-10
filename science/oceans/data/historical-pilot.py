"""V26 preregistered historical pilot. Public endpoints, no credentials, no fabricated fallback."""
import csv, datetime as dt, io, json, pathlib, subprocess, sys, urllib.parse, urllib.request
import numpy as np
import xarray as xr
from acquire import extract, sha
START="2015-01-02T00:00:00Z"
END="2015-01-02T06:00:00Z"
HYCOM="https://ncss.hycom.org/thredds/ncss/grid/GLBv0.08/expt_53.X/data/2015"
GDP="https://data.pmel.noaa.gov/generic/erddap/tabledap/gdp_hourly_velocities.csv"
def fetch(url,path,limit):
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"HiveAcademy ocean research pilot/1.0"}),timeout=75) as response:
        data=response.read(limit+1)
    if len(data)>limit or not data: raise ValueError("Response empty or exceeds limit")
    path.write_bytes(data)
def normalize_hycom(raw,out):
    with xr.open_dataset(raw,mask_and_scale=True,decode_times=True) as ds:
        ds=ds.rename({k:v for k,v in {"lat":"latitude","lon":"longitude","water_temp":"thetao","salinity":"so","water_u":"uo","water_v":"vo"}.items() if k in ds.variables or k in ds.dims})
        ds=ds[["thetao","so","uo","vo"]].sortby("depth")
        if ds.sizes.get("time")!=1 or np.datetime_as_string(np.datetime64(ds.time.values[0]),unit="s")+"Z"!=START:
            raise ValueError("HYCOM returned a different timestamp")
        # Keep only the depth range needed for the explicitly truncated 1000 m pilot.
        ds=ds.sel(depth=slice(0,1250)).load()
        for v in ds.data_vars:
            unit=str(ds[v].attrs.get("units","")).lower()
            if unit in ("celsius","degree celsius","degrees celsius","degree_c","degrees_c"): ds[v].attrs["units"]="degrees_C"
            if v=="so" and unit in ("psu","pss","practical salinity unit","practical_salinity_unit"): ds[v].attrs["units"]="psu"
        ds.to_netcdf(out)
def drifters(raw,out):
    rows=list(csv.DictReader(io.StringIO(raw.read_text())))
    # ERDDAP first data row contains units; retain only attached drogue and finite error/gap estimates.
    accepted=[];excluded={"units":0,"drogue":0,"quality":0,"time":0}
    for r in rows:
        try: t=dt.datetime.fromisoformat(r["time"].replace("Z","+00:00"))
        except (ValueError,KeyError): excluded["units"]+=1;continue
        if not dt.datetime.fromisoformat(START.replace("Z","+00:00"))<t<=dt.datetime.fromisoformat(END.replace("Z","+00:00")): excluded["time"]+=1;continue
        lost=r["drogue_lost_date"].strip()
        if lost not in ("","NaN","nan"):
            try:
                loss=dt.datetime.fromisoformat(lost.replace("Z","+00:00"))
                if loss<=t: excluded["drogue"]+=1;continue
            except ValueError: excluded["drogue"]+=1;continue
        try:
            lat,lon,u,v,eu,ev,gap=[float(r[k]) for k in ("latitude","longitude","ve","vn","err_ve","err_vn","gap")]
            if not np.all(np.isfinite([lat,lon,u,v,eu,ev,gap])) or not(30<=lat<40 and -60<=lon<-50 and abs(u)<=5 and abs(v)<=5 and 0<=eu<=.15 and 0<=ev<=.15 and 0<=gap<=21600): raise ValueError()
        except (ValueError,KeyError): excluded["quality"]+=1;continue
        accepted.append([r["ID"],t.isoformat().replace("+00:00","Z"),lat,lon,15,u,v,"",""])
    with out.open("w",newline="") as f:
        w=csv.writer(f);w.writerow(["id","time","latitude","longitude","depth_m","u_m_s","v_m_s","temperature_c","salinity_g_kg"]);w.writerows(accepted)
    return {"accepted":len(accepted),"platforms":len(set(r[0] for r in accepted)),"excluded":excluded}
def run(out):
    out.mkdir(parents=True,exist_ok=False)
    status={"experiment":"V26 historical pilot","start":START,"end":END,"phase":"acquisition","classification":"real-source pilot; unforced; truncated water column; not independent forecast validation"}
    try:
        # Prespecified fixed region and time. No reroll on a disappointing result.
        query=urllib.parse.urlencode([("var",v) for v in ["water_temp","salinity","water_u","water_v"]]+[("north",41),("south",29),("west",-61),("east",-49),("time",START),("accept","netcdf4"),("addLatLon","true")])
        hurl=HYCOM+"?"+query
        params="ID,time,latitude,longitude,ve,vn,drogue_lost_date,err_ve,err_vn,gap&time%3E="+START+"&time%3C="+END+"&latitude%3E=30&latitude%3C=40&longitude%3E=-60&longitude%3C=-50"
        gurl=GDP+"?"+params
        status["sources"]={"initial":hurl,"validation":gurl}
        raw=out/"hycom.nc";gdp=out/"gdp.csv"
        # Attempt both providers independently and preserve each failure.
        errors={}
        for name,url,file,limit in [("HYCOM",hurl,raw,120_000_000),("GDP",gurl,gdp,5_000_000)]:
            try: fetch(url,file,limit)
            except Exception as e: errors[name]=str(e)
        status["acquisitionErrors"]=errors
        status["downloadHashes"]={p.name:sha(p) for p in [raw,gdp] if p.exists()}
        if errors: raise RuntimeError("Provider acquisition failed: "+str(errors))
        status["phase"]="preprocessing"
        nc=out/"normalized.nc";normalize_hycom(raw,nc)
        relief=out/"relief.csv"
        # Explicit idealized 1000 m truncated column, not measured seabed.
        relief.write_text("latitude,longitude,z\ndegrees_north,degrees_east,m\n"+"\n".join(f"{lat},{lon},-1000" for lat in range(29,42) for lon in range(299,312))+"\n")
        cfg=out/"grid.json";cfg.write_text(json.dumps({"region":"validation","nx":8,"ny":6}))
        cli=pathlib.Path(__file__).resolve().parents[1]/"tests"/"prepare-data.mjs"
        req=out/"requests.json";subprocess.run(["node",str(cli),"request",str(relief),str(req),str(cfg)],check=True)
        payload=extract(nc,json.loads(req.read_text()),True,.13,"HYCOM GOFS 3.1 2015 reanalysis, in-situ temperature; not potential temperature")
        payload["source"]["temperature"]="HYCOM in-situ temperature used directly in linear EOS"
        profile=out/"profiles.json";profile.write_text(json.dumps(payload,allow_nan=False))
        subprocess.run(["node",str(cli),"assemble",str(relief),str(req),str(profile),str(out/"initial.csv")],check=True)
        status["drifters"]=drifters(gdp,out/"validation.csv")
        if status["drifters"]["accepted"]==0: raise ValueError("No qualifying drifter samples")
        (out/"forcing.csv").write_text("time,tau_east_pa,tau_north_pa,heat_w_m2,freshwater_m_day\n"+START+",0,0,0,0\n"+END+",0,0,0,0\n")
        config={"kind":"observation","source":"NOAA GDP later drogued samples; possible assimilation dependence not excluded","initialSource":"HYCOM GOFS 3.1 2015 reanalysis","reliefSource":"Idealized geographic 1000 m truncated column; not measured bathymetry","forcingSource":"Zero imposed fluxes; unforced sensitivity experiment","heldOut":True,"region":"validation","nx":8,"ny":6,"hours":6,"relief":"relief.csv","initial":"initial.csv","forcing":"forcing.csv","validation":"validation.csv","toleranceHours":3}
        (out/"experiment.json").write_text(json.dumps(config,indent=2))
        status["phase"]="simulation"
        subprocess.run(["node",str(cli.parent/"predict.mjs"),str(out/"experiment.json"),str(out/"report.json")],check=True)
        report=json.loads((out/"report.json").read_text())
        status["matched"]=report["result"]["metrics"]["n"]
        status["skill"]=report.get("skill")
        if not status["matched"]: raise ValueError("No observations matched in space, depth and time")
        status["phase"]="scored"
    except Exception as e:
        status["error"]=str(e)
    finally:
        (out/"status.json").write_text(json.dumps(status,indent=2));print(json.dumps(status,indent=2))
    return 0 if status["phase"]=="scored" else 1
if __name__=="__main__": sys.exit(run(pathlib.Path(sys.argv[1])))
