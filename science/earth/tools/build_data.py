#!/usr/bin/env python3
"""Rebuild the Earth Atlas data snapshots in science/earth/data/ from the raw downloads.

Raw inputs (not committed; fetched once at build time, never at runtime):
  pb2002_steps.json, pb2002_plates.json   github.com/fraxen/tectonicplates (GeoJSON/), ODC-BY 1.0
  quakes.geojson    USGS FDSN event service, minsig=600 ("significant"), 1990-01-01 .. snapshot date
  vol_*.json / volcanoes_ncei.json   NOAA NCEI Hazard Service volcanolocs (public domain)
  ne_50m_rivers.geojson, ne_50m_lakes.geojson   Natural Earth v5 (public domain), nvkelso/natural-earth-vector
  bsc5_stars.bin    Skyborne star binary (Yale BSC5) in its local ENU frame -> rotated back to J2000 equatorial

Usage: python3 build_data.py RAW_DIR SNAPSHOT_DATE(YYYY-MM-DD) SKYBORNE_STAR_BIN
"""
import json, sys, os, math, struct, glob, datetime

RAW, SNAP, STARBIN = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
os.makedirs(OUT, exist_ok=True)
r2 = lambda v: round(v, 2)

def dump(name, obj):
    p = os.path.join(OUT, name)
    with open(p, 'w') as f: json.dump(obj, f, separators=(',', ':'), ensure_ascii=False)
    print(name, os.path.getsize(p))

def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy) or 1e-12
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L
        if d > dmax: dmax, idx = d, i
    if dmax > eps:
        return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]

def rdp_ring(ring, eps):
    # closed rings: first == last makes the RDP baseline degenerate, so simplify two halves separately
    if len(ring) < 8: return ring
    h = len(ring) // 2
    return rdp(ring[:h + 1], eps)[:-1] + rdp(ring[h:], eps)

# ---------------------------------------------------------------- plates (PB2002 steps -> merged polylines)
CLS = ['SUB', 'OSR', 'OTF', 'CRB', 'CTF', 'CCB', 'OCB']
steps = json.load(open(os.path.join(RAW, 'pb2002_steps.json')))['features']
chains = []
cur = None
for f in steps:
    p = f['properties']; c = CLS.index(p['STEPCLASS'])
    a = (p['STARTLAT'], p['STARTLONG']); b = (p['FINALLAT'], p['FINALLONG'])
    if cur and cur['b'] == p['PLATEBOUND'] and cur['c'] == c and abs(cur['last'][0] - a[0]) < 1e-3 and abs(cur['last'][1] - a[1]) < 1e-3:
        cur['pts'].append(b); cur['v'].append(p['VELOCITYLE']); cur['last'] = b
    else:
        cur = {'b': p['PLATEBOUND'], 'c': c, 'pts': [a, b], 'v': [p['VELOCITYLE']], 'last': b}; chains.append(cur)
bounds = []
for ch in chains:
    flat = []
    for la, lo in ch['pts']: flat += [r2(la), r2(lo)]
    v = ch['v']; bounds.append([ch['b'], ch['c'], round(sum(v) / len(v), 1), round(min(v), 1), round(max(v), 1), flat])
plates = json.load(open(os.path.join(RAW, 'pb2002_plates.json')))['features']
polys = []
for f in plates:
    g = f['geometry']; rings = g['coordinates'] if g['type'] == 'Polygon' else [r for poly in g['coordinates'] for r in poly]
    out = []
    for ring in rings[:1] if g['type'] == 'Polygon' else rings:
        flat = []
        for lo, la in rdp_ring([tuple(c) for c in ring], 0.05): flat += [r2(la), r2(lo)]
        out.append(flat)
    polys.append([f['properties']['Code'], f['properties']['PlateName'], out])
dump('plates.json', {
    'source': 'Bird, P. (2003) An updated digital model of plate boundaries. G3 4(3), 1027, doi:10.1029/2001GC000252. GeoJSON conversion by Hugo Ahlenius, Nordpil (github.com/fraxen/tectonicplates).',
    'license': 'ODC-BY 1.0 (Open Data Commons Attribution License)',
    'classes': {'SUB': 'Subduction zone', 'OSR': 'Oceanic spreading ridge', 'OTF': 'Oceanic transform fault', 'CRB': 'Continental rift boundary', 'CTF': 'Continental transform fault', 'CCB': 'Continental convergent boundary', 'OCB': 'Oceanic convergent boundary'},
    'classOrder': CLS,
    'fields': ['plates (A-B, PB2002 codes)', 'class index', 'mean relative velocity mm/yr', 'min', 'max', 'flat [lat,lon,...]'],
    'boundaries': bounds, 'plates': polys})

# ---------------------------------------------------------------- earthquakes
q = json.load(open(os.path.join(RAW, 'quakes.geojson')))
rows = []
for f in q['features']:
    p = f['properties']; lo, la, dep = f['geometry']['coordinates']
    if p.get('type') != 'earthquake' or p.get('mag') is None: continue
    t = datetime.datetime.fromtimestamp(p['time'] / 1000, datetime.UTC).strftime('%Y-%m-%d')
    rows.append([r2(la), r2(lo), round(dep or 0, 1), round(p['mag'], 1), t, p.get('place') or '', p.get('sig') or 0, p.get('tsunami') or 0, f['id']])
rows.sort(key=lambda r: r[4])
dump('earthquakes.json', {
    'source': 'U.S. Geological Survey, ANSS Comprehensive Earthquake Catalog (ComCat), FDSN event web service, significance >= 600 (the USGS "significant earthquakes" threshold), 1990-01-01 to ' + SNAP + '.',
    'query': q['metadata']['url'], 'snapshot': SNAP, 'license': 'Public domain (U.S. Government work); credit USGS',
    'fields': ['lat', 'lon', 'depth km', 'magnitude', 'date UTC', 'place', 'sig', 'tsunami flag', 'USGS event id'], 'events': rows})

# ---------------------------------------------------------------- volcanoes (NOAA NCEI)
items = []
for fn in [os.path.join(RAW, 'volcanoes_ncei.json')] + sorted(glob.glob(os.path.join(RAW, 'vol_*.json'))):
    items += json.load(open(fn))['items']
seen = set(); vrows = []
for v in items:
    if v['id'] in seen or v.get('latitude') is None: continue
    seen.add(v['id'])
    vrows.append([r2(v['latitude']), r2(v['longitude']), v.get('elevation'), v.get('name') or '', v.get('country') or '', v.get('morphology') or '', v.get('status') or '', v.get('timeErupt') or ''])
dump('volcanoes.json', {
    'source': 'NOAA National Centers for Environmental Information (NCEI/WDS) Global Volcano Location Database, via the NCEI Hazard Service API (volcanolocs). doi:10.7289/V5TB14V7',
    'snapshot': SNAP, 'license': 'Public domain (U.S. Government work); credit NOAA NCEI',
    'timeEruptCodes': {'D1': 'Last known eruption 1964 or later', 'D2': '1900-1963', 'D3': '1800-1899', 'D4': '1700-1799', 'D5': '1500-1699', 'D6': 'A.D. 1-1499', 'D7': 'B.C. (Holocene)', 'U': 'Undated, but probable Holocene eruption', 'Q': 'Quaternary eruption(s) with the only known Holocene activity being hydrothermal', '?': 'Uncertain Holocene eruption'},
    'fields': ['lat', 'lon', 'elevation m', 'name', 'country', 'morphology', 'dating status', 'last eruption code'], 'volcanoes': vrows})

# ---------------------------------------------------------------- rivers + lakes (Natural Earth 1:50m)
def lines(geom):
    if geom['type'] == 'LineString': return [geom['coordinates']]
    if geom['type'] == 'MultiLineString': return geom['coordinates']
    return []
rv = json.load(open(os.path.join(RAW, 'ne_50m_rivers.geojson')))['features']
rrows = []
for f in rv:
    p = f['properties']
    for ln in lines(f['geometry']):
        s = rdp([tuple(c[:2]) for c in ln], 0.015)
        flat = []
        for lo, la in s: flat += [r2(la), r2(lo)]
        if len(flat) >= 4: rrows.append([p.get('name_en') or p.get('name') or '', p.get('scalerank', 9), p.get('featurecla', ''), flat])
lk = json.load(open(os.path.join(RAW, 'ne_50m_lakes.geojson')))['features']
lrows = []
for f in lk:
    p = f['properties']; g = f['geometry']
    polys_ = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
    for poly in polys_:
        rings = []
        for ring in poly:
            flat = []
            for lo, la in rdp_ring([tuple(c[:2]) for c in ring], 0.01): flat += [r2(la), r2(lo)]
            if len(flat) >= 6: rings.append(flat)
        if rings: lrows.append([p.get('name') or '', p.get('scalerank', 9), rings])
dump('water.json', {
    'source': 'Natural Earth 1:50m Rivers + lake centerlines and Lakes + Reservoirs (v5), naturalearthdata.com, via github.com/nvkelso/natural-earth-vector. Simplified (RDP ~1-2 km) for the web.',
    'license': 'Public domain (Natural Earth)', 'snapshot': SNAP,
    'riverFields': ['name', 'scalerank (0 = most important)', 'feature class', 'flat [lat,lon,...]'], 'lakeFields': ['name', 'scalerank', 'rings [flat lat,lon]'],
    'rivers': rrows, 'lakes': lrows})

# ---------------------------------------------------------------- stars: local ENU -> J2000 equatorial
LAT0, LON0 = math.radians(43.3), math.radians(5.37)
e = (-math.sin(LON0), math.cos(LON0), 0)
u = (math.cos(LAT0) * math.cos(LON0), math.cos(LAT0) * math.sin(LON0), math.sin(LAT0))
nn = (-math.sin(LAT0) * math.cos(LON0), -math.sin(LAT0) * math.sin(LON0), math.cos(LAT0))
buf = open(STARBIN, 'rb').read(); assert buf[:4] == b'SBS1'
n = struct.unpack('<I', buf[4:8])[0]; out = bytearray(b'SBE1' + struct.pack('<I', n))
for i in range(n):
    x, y, z, mag, cr, cg, cb, hr = struct.unpack('<fffffffI', buf[8 + i * 32: 8 + (i + 1) * 32])
    eq = [e[k] * x + u[k] * y - nn[k] * z for k in range(3)]  # M = [e, u, -n]; eq = M @ loc
    out += struct.pack('<fffffffI', eq[0], eq[1], eq[2], mag, cr, cg, cb, hr)
os.makedirs(os.path.join(OUT, '..', 'assets', 'stars'), exist_ok=True)
open(os.path.join(OUT, '..', 'assets', 'stars', 'bsc5_eq.bin'), 'wb').write(out)
print('stars', n, len(out))
