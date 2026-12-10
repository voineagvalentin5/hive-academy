# Earth Atlas (`/science/earth/`)

One interactive Earth with layers you switch on and off. A shared core (globe, camera, time, layer manager,
inspector, WebXR) plus lazy-loaded layer plug-ins. See [`LAYER_CONTRACT.md`](LAYER_CONTRACT.md) to add a layer.

Everything is bundled: no outside requests at runtime, no trackers, `noindex` kept, three.js from `/tour/vendor/`.
The page is not linked from the Science hub yet.

## Layers (v1)

| Layer | Mode | Source | Licence | Size |
| --- | --- | --- | --- | --- |
| Blue Marble & night lights | observed | NASA Blue Marble (MODIS 2002) and Black Marble 2016 (Suomi NPP VIIRS); textures reused from the Skyborne preview | Public domain (NASA) | 2k (phones/tablets) or 4k (desktop) WebP |
| Atmosphere & sunlight | analytical | Codex Hive Labs Rayleigh + Mie single-scattering model, ported from Skyborne (coefficients after Bruneton & Neyret 2008) | © Codex Hive Labs | shader |
| Real stars | observed | Yale Bright Star Catalogue 5th ed. (Hoffleit & Warren 1991), J2000, converted from Skyborne's catalogue; rotated by GMST | Catalogue facts | 291 KB |
| Tectonic plate boundaries | observed | Bird (2003) PB2002, G³ 4(3):1027, GeoJSON by Hugo Ahlenius / Nordpil ([fraxen/tectonicplates](https://github.com/fraxen/tectonicplates)); velocities are PB2002 model values | ODC-BY 1.0 (attribution shown) | 216 KB |
| Significant earthquakes | observed | USGS ANSS ComCat, significance ≥ 600, 1990-01-01 → **snapshot 2026-12-09**, 4,103 events | Public domain (USGS) | 359 KB |
| Volcanoes | observed | NOAA NCEI / WDS Global Volcano Location Database (doi:10.7289/V5TB14V7), **snapshot 2026-12-09**, 1,609 volcanoes | Public domain (NOAA) | 126 KB |
| Rivers & lakes | observed | Natural Earth v5 1:50m rivers + lake centerlines, lakes + reservoirs | Public domain | 420 KB |
| Global winds & pressure belts | schematic | Three-cell teaching model; belts shift with the subsolar latitude; no weather data | © Codex Hive Labs | code |
| Latitude & longitude grid | analytical | Graticule, equator, tropics, polar circles (23.44°) | © Codex Hive Labs | code |
| Surface ocean currents | schematic | Ocean Dynamics Atlas current paths (22 currents, hand-drawn after textbook maps), vendored from PR #38 @ 7e46bd2 | © Codex Hive Labs | code |
| Thermohaline overturning (conveyor belt) | numerical | Ocean Dynamics Atlas **V11** four-box heat/salt model (after Stommel 1961) run live; conveyor path schematic after Broecker (1991) | © Codex Hive Labs | code |
| Ocean waves & sun glint | numerical | Ocean Dynamics Atlas V6 FFT spectrum + V10 WebGPU FFT (CPU fallback); Cox & Munk (1954) glint | © Codex Hive Labs | code |

### Data decisions

- **ETOPO relief/bathymetry: not included yet.** The NOAA ERDDAP/THREDDS endpoints failed from the build box
  (TLS errors, 503). It should come in with the Ocean Atlas adapter (`installTerrain`), which already handles ETOPO 2022.
- **Smithsonian GVP: not used.** Its terms page could not be fetched to confirm reuse terms, so volcanoes come from
  NOAA NCEI (public domain), which overlaps GVP for location and last-eruption fields.
- **HydroSHEDS: not used** (non-commercial licence). Natural Earth instead.
- **No live weather APIs.** The wind layer is schematic and says so.
- Snapshots are rebuilt with `tools/build_data.py` (raw downloads → simplified, rounded JSON). Rebuilding changes the
  snapshot date shown in the UI.

## Ocean layers (from the Ocean Dynamics Atlas, PR #38)

The ocean code is vendored, not imported, because `science/oceans/` is not on this branch yet: see
[`layers/ocean/UPSTREAM.md`](layers/ocean/UPSTREAM.md) for the exact upstream commit (7e46bd2, V11) and file hashes.
`CURRENTS` now lives in `layers/ocean/currents.mjs` (the export this README used to ask for).

- **Waves:** the V10 WebGPU FFT runs when `navigator.gpu` works; otherwise (Quest Browser, older iPhones, any GPU error)
  the V6 CPU FFT is used. Either way the result becomes a small WebGL texture, so drawing never needs WebGPU.
  `?waves=cpu` forces the CPU path. The globe shader gained one optional hook for this, `globe.setOceanWaves()`.
- **Overturning:** the box model starts from a 300-year spin-up of today-like forcing; presets: Today-like,
  Meltwater pulse (the loop weakens, then reverses within a few hundred model years), Reversed start.
- After PR #38 merges, swap the vendored copies for imports from `../../oceans/` (same file names) and add the
  observed OSCAR velocity and ETOPO relief layers described in LAYER_CONTRACT §6.

## URL options

`?layers=imagery,atmosphere,plates&view=35.7,139.7,2.2&time=2026-03-20T12:00:00Z&quality=low|medium|high`.
The current state is mirrored in the URL hash so a view can be shared.

## Controls

Drag/swipe to rotate, pinch or wheel to zoom, tap to inspect, arrow keys and +/− on desktop. The time bar plays the
clock (day/night, Sun, stars, wind belts, and optionally earthquakes up to the chosen date). In VR (Quest 3): the globe
appears on a table in front of you; thumbstick left/right turns it, up/down scales it, trigger inspects what you point at.

## Tests

```
python3 -m http.server 8931 --bind 127.0.0.1    # from the repo root
node science/earth/tests/coords.test.mjs        # 67 checks: frame, texture alignment, inverses, distances, Sun, GMST
node science/earth/tests/alignment.test.mjs     # 26 checks: quakes vs boundaries, plates, volcanoes, rivers
node science/earth/tests/ocean.test.mjs         # 66 checks: vendored ocean files unchanged, V11 budgets + reversal, waves, current paths
python3 science/earth/tests/browser.py http://127.0.0.1:8931/ OUT_DIR [desktop,ipad,phone]
python3 science/earth/tests/xr_quest.py http://127.0.0.1:8931/ OUT_DIR path/to/iwer.min.js   # iwer 2.x, test-only, not shipped
```

The browser test needs Playwright + Chrome; it fails on any console error or any request that leaves the server.
