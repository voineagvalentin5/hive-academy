# Earth Atlas layer contract (v1)

The Earth Atlas (`/science/earth/`) is one globe with many scientific layers. The **core** owns everything that must
exist only once; a **layer** is an ES module that plugs into it. Follow this contract and a layer works on desktop,
iPad, phone and Quest (WebXR) without touching the core.

## 1. What the core provides (`core/core.js`)

| Member | What it is |
| --- | --- |
| `core.THREE` | The vendored three.js r187 (`/tour/vendor/build/three.module.js`, import map name `three`). Never load another copy. |
| `core.renderer`, `core.scene`, `core.camera` | The single WebGL renderer (ACES tone mapping, sRGB output, WebXR enabled), scene and camera. |
| `core.earth` | **The Earth-fixed group. Add all of your objects here, never to `core.scene`.** In VR the core moves and scales this group into a tabletop globe, so anything attached to it stays aligned. |
| `core.globe` | The one shared globe surface (radius 1). `setImagery(day, night)`, `setAtmosphere(on)`, `setFlatLight(0..1)`, `uniforms`. Only imagery/atmosphere-type layers should call it. |
| `core.latLonToVector3(lat, lon, r = 1)` / `core.vector3ToLatLon(v)` | The shared coordinate system (also exported as pure functions in `core/coords.js`). |
| `core.kmToUnits(km)` | 1 world unit = 1 Earth radius = 6371.0088 km. |
| `core.clock` | Global clock: `ms` (UTC timestamp), `playing`, `rate` (sim seconds per real second), `set(ms)`, events `change`/`play`. |
| `core.sunDir`, `core.subsolar`, `core.gmst` | Sun unit vector in the Earth frame, subsolar point `{lat, lon}`, Greenwich mean sidereal time (deg), all updated from the clock. |
| `core.flyTo(lat, lon, d, ms)` | Fly the orbit camera; `d` is the camera distance from the Earth's centre in Earth radii (1.12–9). |
| `core.project(localVec3)` | Earth-local point → `{x, y, visible}` in CSS pixels on the canvas (hidden behind the globe). |
| `core.pickAt(clientX, clientY)` / `core.pickRay(o, d)` | Analytic globe hit → `{lat, lon, point, kmPerPx, distanceKm}`. |
| `core.addLabel(lat, lon, text, {cls, r, minD, maxD})` | DOM label that follows the globe; returns `{visible, remove()}`. Hidden automatically in VR. |
| `core.cameraLocal()` | Camera position in the Earth frame (correct in VR). |
| `core.quality` | `'low'` (phones, Quest), `'medium'` (tablets, VR on desktop-class), `'high'` (desktop). |
| `core.requestRender()` | The core renders on demand. Call this after you change something outside `update()`. |
| `core/draw.js` | Helpers: `loadJSON(rel, import.meta.url)`, `polylineGeometry`, `ribbonGeometry` + `ribbonMaterial` + `setRibbonWidth` (screen-constant line width), `dotTexture`, `esc`. |
| `core/geo-index.js` | `nearestOnLines`, `withBBox`, `polygonAt`, `nearestPoint` for picking. |

### Coordinate frame

Same convention as the Ocean Atlas `ll()` helper (`science/oceans/app.js`), so ocean code ports with no change:

```
x =  r cos(lat) cos(lon)      +Y = north pole
y =  r sin(lat)               +X = (0°, 0°)
z = -r cos(lat) sin(lon)      -Z = (0°, 90°E)
```

An equirectangular texture on `THREE.SphereGeometry` lines up with this frame without rotation
(`tests/coords.test.mjs` checks this texel by texel).

## 2. The layer module

```js
// layers/my-layer.js
import * as THREE from 'three';
let core, group;
export default {
  id: 'my-layer',                 // unique, matches the manifest entry
  title: 'My layer',
  category: 'geology',            // surface | atmosphere | geology | water | weather | ocean | reference
  dataMode: 'observed',           // schematic | analytical | numerical | observed   (REQUIRED, shown as a badge)
  modeNote: 'One honest sentence about what this is and is not.',
  source: { name: 'Who made the data, title, DOI', url: 'https://…', date: 'Snapshot 2026-12-09' }, // observed: name + date REQUIRED
  attribution: 'Short credit line shown under the globe while the layer is on.',
  license: 'Public domain / CC BY 4.0 / ODC-BY 1.0 …',
  quality: { low: {…}, medium: {…}, high: {…} },   // what changes per tier (particle counts, texture sizes, steps)

  async init(core_, { quality }) { core = core_; /* fetch bundled data, build geometry, add to core.earth, start hidden */ },
  enable()  { group.visible = true; },             // must be cheap and idempotent
  disable() { group.visible = false; },            // must stop all per-frame work
  update(ms, dt) { return false; },                // per frame while enabled; return true while animating
  onPick(hit) { return null; },                    // see §4
  legend(hostElement) {},                          // optional: fill the layer's legend/controls block, or return [{color,label}]
  setQuality(tier) {},                             // optional: called when the device tier changes (e.g. entering VR)
  dispose() {},                                    // free GPU memory and labels
};
```

Then add one line to `layers/manifest.js`:

```js
{ id: 'my-layer', title: 'My layer', category: 'geology', dataMode: 'observed', summary: 'One sentence for the layer list.', defaultOn: false, load: () => import('./my-layer.js') },
```

The manifest carries only what the layer list needs before any code loads. `load` is a lazy `import()`: **a layer's code
and data are downloaded only when a learner switches it on.** `core/layer-manager.js` validates the module on load
(required fields, a known `dataMode`, `source.name` + `source.date` for observed layers, and that `id`/`dataMode`
match the manifest) and refuses to enable a layer that fails.

## 3. Data modes: never present synthetic data as observed

| Mode | Use it for | Badge |
| --- | --- | --- |
| `observed` | Real measurements or a compiled scientific dataset. Needs a source and a date (snapshot date for downloaded data). | green |
| `analytical` | Closed-form physics or geometry (scattering model, Stommel analytic solution, graticule). | blue |
| `numerical` | Output of a numerical solver you run (time-stepped vorticity model, FFT waves, particle advection on a model field). | purple |
| `schematic` | Teaching drawings and idealised patterns (three-cell winds, hand-drawn current ribbons). | amber |

Rules:
- One layer, one mode. If a module has parts in different modes (say, observed OSCAR currents and synthetic test
  fixtures), split them into separate layers or switch the module's `dataMode` with the data and re-render the badge.
- Synthetic fixtures may exist for tests only and must never be offered as observed data in the UI.
- Mixed provenance inside an observed dataset (for example PB2002 boundaries are compiled from observations while its
  velocities are model values) goes in `modeNote` and in the inspector rows.

## 4. Picking and the inspector

On a tap/click (or a VR trigger), the core intersects the globe analytically and calls `onPick(hit)` on every enabled
layer. `hit = { lat, lon, point (Earth-local Vector3), kmPerPx, distanceKm }`. Return `null` or:

```js
{ score,            // distance in screen pixels from the tap to your feature (use km / hit.kmPerPx); Infinity = context only
  title, subtitle, color,
  rows: [['Label', 'value'], …],
  context: [['Label', 'value']] }   // optional rows added even when another layer wins (e.g. "Tectonic plate: Pacific")
```

The smallest `score` within ~16 px (26 px on touch) wins the inspector; context rows from the others are appended, then
the core adds latitude, longitude, local solar time and Sun altitude. The inspector always shows the winning layer's
data-mode badge and source.

## 5. Academy rules every layer must keep

- **No outside requests at runtime.** Bundle data under `science/earth/data/` (or your module folder) and load it with a
  relative URL (`loadJSON('../data/x.json', import.meta.url)`). Live APIs (OSCAR ERDDAP, ETOPO services, weather) are
  build-time inputs: snapshot them with a dated build script (see `tools/build_data.py`) and record the query and date.
- No trackers, analytics, cookies or unpinned remote code. Vendor libraries locally.
- Respect `core.quality`: keep `low` light enough for phones and Quest (fewer particles, smaller textures, fewer steps).
- Add objects to `core.earth`, make `disable()` stop all work, and keep `update()` allocation-free in hot loops.
- WebGL lines are 1 px; use `ribbonGeometry` for lines that must read on phones and in VR.
- Licences: record them in `source`/`license` and in the page's Sources list. Non-commercial data (e.g. HydroSHEDS)
  cannot be used.

## 6. Mounting the Ocean Dynamics Atlas as a layer (adapter plan)

> **Status (Earth Atlas v1.1):** steps for `ocean-currents` (schematic), the V11 overturning model
> (`ocean-overturning`, numerical) and the wave engine (`ocean-waves`, numerical, drawn on the globe surface through
> `globe.setOceanWaves()`) are done, using vendored copies in `layers/ocean/` (see `layers/ocean/UPSTREAM.md`).
> **v1.2 (Dec 10, 2026):** the observed layers are done too, as baked static grids rather than the upstream live
> loaders (`relief-data.mjs` / `velocity-grid.mjs` fetch NOAA at runtime, which the Academy's 0-external-request rule
> forbids): `ocean-observed-currents` (OSCAR 2008–2017 mean, 1°) and `ocean-seafloor` (ETOPO 2022, 0.5°, drawn through
> `globe.setBathymetry()`), both read by `layers/ocean/grids.js`. The V12 observation stations (`immersion-model.mjs`,
> `depth-model.mjs`, vendored @ c260a28) drive the VR ocean lab (`layers/ocean/xr-ocean-lab.js`), loaded by `core/xr.js`
> on the first VR session. V13 (two-layer regional model) and V14 (rotating shallow water) are not mounted yet.

The ocean branch (`ocean-dynamics-atlas`, PR #38, `science/oceans/`) can plug in **without rewriting its solvers**:

1. **Same frame, same radius unit.** Ocean's `ll(lat, lon, r)` is identical to `core.latLonToVector3`. Its globe uses
   `R = 1.4`; the adapter passes `R = 1` (or wraps its objects in a group scaled by `1/1.4`).
2. **`createDataGlobe(scene, R, ll, small)` already has the right seam** (`data-globe.mjs`). The adapter calls it with
   `core.earth` as the "scene", `R = 1`, `core.latLonToVector3` as `ll` and `small = core.quality !== 'high'`, then maps:
   - `enable()/disable()` → `show(velocity, relief, tracers)`
   - `update(ms, dt)` → `advance(dt * core.clock.rate)` while the clock plays (model seconds), else `advance(dt * 86400 * k)` for a steady preview
   - `onPick(hit)` → sample the installed grid (`makeGrid()` in `velocity-grid.mjs` returns `grid.sample(lat, lon)` → `[u, v]`, or `null` on land) and return speed/direction rows
3. **One Earth layer per data mode**, so the badge is always truthful:
   - `ocean-currents-schematic` (schematic) — the named current ribbons (the `CURRENTS` table in `app.js`, moved into an importable module, plus `ribbonTracer` from `flow-model.mjs`)
   - `ocean-velocity-observed` (observed) — OSCAR velocity snapshot **bundled at build time** with its ERDDAP query and date;
     the live `oscarSource` URL must not be fetched at runtime
   - `ocean-relief-observed` (observed) — ETOPO 2022 relief snapshot via `installTerrain(rows, source)`; this would also give
     the Earth globe its bathymetry
   - `ocean-waves-numerical`, `ocean-gyre-numerical` (numerical) — the Tessendorf FFT wave engine and the Stommel solver
     stay in their own lab panels; the Earth layer only links to them or shows a small inset, because they are basin-scale
     or local models, not global fields
4. **Rendering differences to resolve:** ocean creates its own renderer and lights in `init3D()` (`app.js`). The adapter must
   not call `init3D()`; it uses only the module factories. Materials built with `MeshStandardMaterial` need light: add a
   `THREE.DirectionalLight` that follows `core.sunDir` inside the adapter's group (not the scene), or switch to emissive/
   unlit materials for data overlays.
5. **Files:** `science/earth/layers/ocean-*.js` importing from `../../oceans/*.mjs`. Steps 1–3 need no solver changes; the only ocean-side change is exporting `CURRENTS` from a module instead of `app.js`, and any such hook (e.g. a `dispose()`) is proposed as a small follow-up PR after #38 merges, never pushed to the ocean branch from here.
6. **Tests:** reuse `science/oceans/tests/physics.mjs` unchanged; add an Earth browser check that enables each ocean layer
   with 0 console errors and 0 external requests.

## 7. Tests to run before committing a layer

```
node science/earth/tests/coords.test.mjs        # coordinate frame, texture alignment, astronomy
node science/earth/tests/alignment.test.mjs     # data alignment (quakes on PB2002 boundaries, plates, volcanoes, rivers)
python3 science/earth/tests/browser.py http://127.0.0.1:8931/   # desktop/iPad/phone: 0 errors, 0 external requests, picks, screenshots
python3 science/earth/tests/xr_quest.py http://127.0.0.1:8931/  # emulated Quest 3 (iwer, test-only)
```
