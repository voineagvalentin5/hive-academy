"""Independent R5 numerical reference and raw-profile conversion fixture."""
import json, pathlib, sys, tempfile
import numpy as np
import xarray as xr
import gsw
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"data"))
from acquire import extract
rng=np.random.default_rng(5201)
SA=np.r_[rng.uniform(20,42,10000),[20,20,42,42,35]]
CT=np.r_[rng.uniform(-2.5,35,10000),[-2.5,35,-2.5,35,10]]
rho=gsw.sigma0(SA,CT)+1000
assert np.isfinite(rho).all()
out=pathlib.Path(sys.argv[1])
out.write_text(json.dumps({"gsw":gsw.__version__,"rows":np.column_stack((CT,SA,rho)).tolist()},separators=(",",":")))
# Verify conversions of raw SP and either potential or in-situ T at native pressure.
with tempfile.TemporaryDirectory() as tmp:
    coords={"time":np.array(["2024-01-01"],dtype="datetime64[ns]"),"depth":[100.,600.,2000.],"latitude":[34.,35.],"longitude":[-55.,-54.]}
    shape=(1,3,2,2); dims=("time","depth","latitude","longitude")
    data=lambda a:np.broadcast_to(np.array(a)[None,:,None,None],shape).copy()
    ds=xr.Dataset({"thetao":(dims,data([15,8,4]),{"units":"degrees_C","standard_name":"sea_water_potential_temperature"}),"so":(dims,data([35,35.1,35.2]),{"units":"1e-3","standard_name":"sea_water_practical_salinity"}),"uo":(dims,data([.1,.05,.01]),{"units":"m s-1"}),"vo":(dims,data([0,0,0]),{"units":"m s-1"})},coords=coords)
    ds.depth.attrs.update(units="m",positive="down",bounds="depth_bnds")
    ds["depth_bnds"]=(("depth","bnds"),[[0,200],[200,1000],[1000,3000]])
    req={"nodes":[{"id":0,"lat":35,"lon":-55,"layers":[[0,200],[200,3000]]}]}
    file=pathlib.Path(tmp)/"test.nc";ds.to_netcdf(file,engine="scipy")
    pres=gsw.p_from_z(-ds.depth.values,35);sa=gsw.SA_from_SP([35,35.1,35.2],pres,-55,35)
    payload=extract(file,req,False,.13,"fixture","potential")
    assert payload["source"]["tracerKind"]=="CT_SA"
    bins=np.array(payload["profiles"][0]["bins"])
    assert np.max(abs(bins[:,2]-gsw.CT_from_pt(sa,[15,8,4])))<1e-12
    assert np.max(abs(bins[:,3]-sa))<1e-12
    ds["thetao"].attrs["standard_name"]="sea_water_temperature"
    ds.to_netcdf(file,engine="scipy")
    payload=extract(file,req,False,.13,"fixture","in_situ")
    assert np.max(abs(np.array(payload["profiles"][0]["bins"])[:,2]-gsw.CT_from_t(sa,[15,8,4],pres)))<1e-12
    try:
        extract(file,req,False,.13,"fixture","potential")
        raise AssertionError("Wrong temperature convention accepted")
    except ValueError as e: assert "metadata" in str(e)
print("GSW reference rows",len(rho),"native-level SP/PT/in-situ conversion passed")
