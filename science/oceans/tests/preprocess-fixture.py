"""End-to-end synthetic NetCDF acquisition fixture; no remote service or credentials required."""
import json, pathlib, subprocess, sys, tempfile
import numpy as np
import xarray as xr
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"data"))
from acquire import extract, depth_bounds

def main():
    with tempfile.TemporaryDirectory() as tmp:
        root=pathlib.Path(tmp)
        nc=root/"ocean.nc";relief=root/"source-relief.csv"
        # Uniform synthetic depth and fields; full coverage for the model's Atlantic grid.
        lat=np.arange(9.,67.);lon=np.arange(-81.,2.);depth=np.array([100.,600.,2000.])
        coords={"time":np.array(["2024-01-01"],dtype="datetime64[ns]"),"depth":depth,"latitude":lat,"longitude":lon}
        shape=(1,len(depth),len(lat),len(lon))
        ds=xr.Dataset({v:(("time","depth","latitude","longitude"),np.broadcast_to(np.array(values)[None,:,None,None],shape).copy(),{"units":unit}) for v,values,unit in [
            ("thetao",[20,4,4],"degrees_C"),("so",[34.8,35.2,35.2],"1e-3"),("uo",[.1,.02,.02],"m s-1"),("vo",[0,0,0],"m s-1")]},coords=coords)
        ds["depth"].attrs.update(units="m",positive="down",bounds="depth_bnds")
        ds["depth_bnds"]=(("depth","bnds"),[[0,200],[200,1000],[1000,3000]])
        ds.to_netcdf(nc,engine="scipy")
        relief.write_text("latitude,longitude,z\ndegrees_north,degrees_east,m\n"+"\n".join(f"{a},{b},-3000" for a in [0,20,40,60,80] for b in [260,280,300,320,340,0,20])+"\n")
        out=root/"bundle";script=pathlib.Path(__file__).resolve().parents[1]/"data"/"acquire.py"
        subprocess.run([sys.executable,str(script),"--out",str(out),"--relief",str(relief),"--netcdf",str(nc),"--nx","8","--ny","5","--max-offset",".5","--source-label","Manufactured fixture"],check=True)
        manifest=json.loads((out/"initial.csv.manifest.json").read_text())
        assert manifest["ok"] and manifest["wet"]==40 and manifest["faces"]==67
        assert manifest["requested"]==107 and manifest["source"]["label"]=="Manufactured fixture"
        assert len(manifest["hashes"]["initial"])==64
        request=json.loads((out/"requests.json").read_text())
        with xr.open_dataset(nc) as source:
            bad=source.load().drop_vars("depth_bnds")
        badfile=root/"no-bounds.nc";bad.to_netcdf(badfile,engine="scipy")
        try:
            extract(badfile,request,max_offset=.5)
            raise AssertionError("Missing depth bounds should fail")
        except ValueError as e:
            assert "depth bounds" in str(e)
        with xr.open_dataset(nc) as source:
            bad=source.load()
        bad["uo"].values[:]=np.nan
        badfile=root/"missing.nc";bad.to_netcdf(badfile,engine="scipy")
        payload=extract(badfile,request,max_offset=.5)
        assert payload["profiles"][0]["bins"][0][4] is None
        print("V25 NetCDF-to-CSV fixture passed: 40 cells, 67 faces; missing data not invented")

if __name__=="__main__": main()
