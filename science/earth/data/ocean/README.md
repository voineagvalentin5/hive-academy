# Baked ocean grids (static, loaded only when their layer is switched on)

| File | What | Source | Licence / credit |
| --- | --- | --- | --- |
| `etopo2022_30m.i16` (+ `.json`) | Sea-floor and land height, Int16 metres, 720 × 360, rows north → south from 89.51° N, columns east from 0.008° E, 0.5° spacing (point samples of every 30th 1′ cell) | NOAA National Centers for Environmental Information (2022): ETOPO 2022 60 Arc-Second Global Relief Model, ice surface. doi:10.25921/fd45-gt74. Fetched 2026-12-10 from the NOAA PIFSC OceanWatch ERDDAP (`ETOPO_2022_v1_60s`) | Public domain (U.S. Government work). Credit: “NOAA NCEI ETOPO 2022” |
| `oscar_2008_2017_mean_1deg.i16` (+ `.json`) | Mean surface current at 15 m, Int16 cm/s, plane 0 = u (east), plane 1 = v (north), 360 × 161, rows north → south from 80° N, columns east from 20° E, 1° spacing; −32768 = land, sea ice or < 50 % valid fields | ESR (Earth & Space Research) OSCAR third-degree 5-day surface currents (Bonjean & Lagerloef 2002, *J. Phys. Oceanogr.* 32:2938; NASA MEaSUREs). 130 fields (every 6th, ~monthly) from 1 Jan 2008 to 1 Jan 2018, averaged. Fetched 2026-12-10 from the NOAA PIFSC OceanWatch ERDDAP (`yearly_336c_0b32_9cd3`) | “The data may be used and redistributed for free but is not intended for legal use … no warranty” (dataset licence). Credit: “OSCAR, ESR / NASA, via NOAA OceanWatch” |

Each `.json` records the grid layout and the SHA-256 of its `.i16` file; `tests/ocean.test.mjs` checks both and
spot-checks the physics (Mariana Trench deeper than 7 km, Mid-Atlantic Ridge shallower than the basins, Gulf Stream
and Kuroshio flowing east, the South Equatorial Current flowing west, no currents on land).

Rebuild (from any working directory with network access, Python 3 + NumPy + SciPy):
`tools/ocean_data/fetch_etopo.sh && python3 tools/ocean_data/bake_etopo.py` and
`tools/ocean_data/fetch_oscar.sh && python3 tools/ocean_data/bake_oscar.py`, then copy the `.i16` + `.json` here.
Not used: the NOAA AOML drifter climatology (its site returned 403 to the build box) and the coastwatch ERDDAP
(TLS failure). GEBCO was not needed (ETOPO 2022 is public domain and already includes GEBCO).
