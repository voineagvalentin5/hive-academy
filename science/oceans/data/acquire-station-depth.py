"""Acquire local ETOPO source depth near the three built-in geographic stations."""
import csv,hashlib,io,json,pathlib,sys,urllib.parse,urllib.request,math
BASE="https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.csv"
STATIONS={"atlantic":(35.,305.),"pacific":(0.,180.),"indian":(-25.,80.)}
out={}
for key,(lat,lon) in STATIONS.items():
    query=f"z[({lat-.04}):1:({lat+.04})][({lon-.04}):1:({lon+.04})]"
    url=BASE+"?"+urllib.parse.quote(query,safe="(),:")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Hive Academy ocean station educational project"}),timeout=60) as response:
        raw=response.read(100000)
    rows=list(csv.reader(io.StringIO(raw.decode())))
    if rows[0]!=["latitude","longitude","z"] or "degree" not in rows[1][0] or "degree" not in rows[1][1] or rows[1][2].strip() not in ("m","meters","meter"):raise ValueError("Unexpected ETOPO CSV schema")
    points=[tuple(map(float,r)) for r in rows[2:] if len(r)==3 and all(r)]
    if len(points)<9 or not all(math.isfinite(x) for p in points for x in p):raise ValueError("Invalid ETOPO patch")
    # Nearest native sampled cell center; never interpolate land into water.
    a,b,z=min(points,key=lambda p:(p[0]-lat)**2+((p[1]-lon)*math.cos(math.radians(lat)))**2)
    if math.hypot(a-lat,b-lon)>.025 or z>=0 or z< -11000:raise ValueError("Unsupported station depth")
    out[key]={"lat":lat,"lon":lon,"sampleLat":a,"sampleLon":b,"depth":-z,"url":url,"sha256":hashlib.sha256(raw).hexdigest(),"method":"nearest native 60 arc-second ETOPO 2022 cell; depth from negative elevation"}
p={"schema":1,"source":"NOAA NCEI ETOPO 2022 v1 60 arc-second ice-surface relief","stations":out}
pathlib.Path(sys.argv[1]).write_text(json.dumps(p,separators=(",",":"))+"\n")
print("ETOPO_STATIONS "+json.dumps(p,separators=(",",":")))
