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
| Observed surface currents (OSCAR) | observed | ESR/NASA OSCAR 5-day surface currents (15 m), **mean of 130 fields, Jan 2008 – Jan 2018**, 1° grid, via NOAA PIFSC OceanWatch ERDDAP; baked 2026-12-10 | Free use and redistribution (OSCAR/ERDDAP terms, no warranty) | 232 KB |
| Seafloor depth (ETOPO 2022) | observed | NOAA NCEI ETOPO 2022 60″ ice-surface relief (doi:10.25921/fd45-gt74), 0.5° point samples, via NOAA PIFSC OceanWatch ERDDAP; baked 2026-12-10 | Public domain (NOAA) | 518 KB |

### Data decisions

- **ETOPO 2022 relief: included** (Dec 10, 2026). NOAA's coastwatch/THREDDS servers still fail from the build box
  (TLS errors), but the PIFSC OceanWatch ERDDAP mirror answered. 0.5° point samples (every 30th 1′ cell) as Int16
  metres in `data/ocean/etopo2022_30m.i16` (+ `.json` with grid layout and SHA-256). Point samples, not block averages,
  so narrow trenches and seamounts can be missed (the grid's deepest value is 10,511 m; Challenger Deep is ~10,935 m).
  GEBCO was not needed: ETOPO 2022 is public domain and already folds GEBCO in.
- **Observed currents: OSCAR, included** (Dec 10, 2026). The NOAA AOML drifter climatology page and the coastwatch
  ERDDAP refused the box (403 / TLS), so the mean is computed from OSCAR on the OceanWatch ERDDAP: every 6th 5-day field
  (~monthly) for 2008–2017, 1° stride, averaged where at least half the fields have data. Stored as Int16 cm/s
  (`data/ocean/oscar_2008_2017_mean_1deg.i16`, u plane then v plane, −32768 = no data). Rebuild with
  `tools/ocean_data/` scripts (see `data/ocean/README.md`).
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
- **Observed layers:** *Seafloor depth* tints the sea by ETOPO 2022 depth through a second optional globe hook,
  `globe.setBathymetry()` (coastlines still follow the imagery); tapping gives depth, the V12 depth zone and the
  hydrostatic pressure there. *Observed surface currents* draws 4k–14k tracer trails (by quality) advected through the
  OSCAR 2008–2017 mean field (about 4.6 days of real drift per second); trails are denser where currents are faster.
- **VR ocean lab (V12):** in WebXR a console appears beside the tabletop globe (`layers/ocean/xr-ocean-lab.js`, loaded
  only when a VR session starts). Controller ray + trigger, hand ray + pinch, or an index-finger poke on a button:
  toggle the four ocean layers, run the V11 model (Today / Meltwater / Reversed, freshwater −/+), change the wind, or
  leave the globe for the sea surface (FFT waves with a Cox–Munk-matched glint) and dive through the six V12 stations
  (0, 40, 500, 2,000, 4,500 and 8,000 m) with V12's reference temperature, pressure and light. Station scenery is
  conceptual, as upstream; there is no artificial locomotion.
- After PR #38 merges, swap the vendored copies for imports from `../../oceans/` (same file names).

## Topics and Hive Astra handoff (`embed.js`, `embed.css`)

A **Learn about** chooser above the globe (Geology, Atmosphere, Oceans, Water, Weather) switches on the matching layers (it selects by manifest category, so new layers in a category appear automatically) on top of the base look (imagery, atmosphere, stars). `?topic=geology` does the same on load.
**Oceans slot:** the Oceans topic switches on the ids in `OCEAN_ON` at the top of `embed.js` (currently empty, so the currents stay off by default and the user turns them on in the Layers list; only ids that exist in the manifest are used). To feature a new ocean layer, add its id there or set `window.EarthAtlasTopics = { oceans: [...] }`. The ocean layer code itself is untouched.
Hive Astra (astra.codex-hive.com) opens this page in a frame with `?embed=astra&from=<hive astra url>&view=lat,lon,d&time=ISO`. `embed=astra` hides the Academy chrome and shows **Back to Hive Astra**; `view` and `time` (already supported) match the camera and the sun direction. The page tells the parent `hive-astra:atlas-ready` and, on Back, `hive-astra:back` with its state, and posts only to the origin of `from`. Without a parent frame, Back navigates to `from`.

## URL options

`?layers=imagery,atmosphere,plates&view=35.7,139.7,2.2&time=2026-03-20T12:00:00Z&quality=low|medium|high`.
The current state is mirrored in the URL hash so a view can be shared.

## Controls

Drag/swipe to rotate, pinch or wheel to zoom, tap to inspect, arrow keys and +/− on desktop. The time bar plays the
clock (day/night, Sun, stars, wind belts, and optionally earthquakes up to the chosen date). In VR (Quest 3): the globe
appears on a table in front of you; thumbstick left/right turns it, up/down scales it, trigger inspects what you point at.
The ocean lab console sits to the right of the globe (see above); hands work by pinching or by pressing its buttons.

## Tests

```
python3 -m http.server 8931 --bind 127.0.0.1    # from the repo root
node science/earth/tests/coords.test.mjs        # 67 checks: frame, texture alignment, inverses, distances, Sun, GMST
node science/earth/tests/alignment.test.mjs     # 26 checks: quakes vs boundaries, plates, volcanoes, rivers
node science/earth/tests/ocean.test.mjs         # 91 checks: vendored V11/V12 files unchanged, V11 budgets + reversal, waves, current paths, V12 stations, ETOPO + OSCAR grids
python3 science/earth/tests/browser.py http://127.0.0.1:8931/ OUT_DIR [desktop,ipad,phone]
python3 science/earth/tests/xr_quest.py http://127.0.0.1:8931/ OUT_DIR path/to/iwer.min.js   # iwer 2.x, test-only, not shipped
python3 science/earth/tests/xr_ocean_lab.py http://127.0.0.1:8931/ OUT_DIR path/to/iwer.min.js  # VR ocean lab: trigger, hand poke, pinch, V12 dive
```

The browser test needs Playwright + Chrome; it fails on any console error or any request that leaves the server.
