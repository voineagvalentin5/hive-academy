# V26 — historical North Atlantic pilot

## Experiment frozen before inspecting scores
- Initialization: 2015-01-02 00:00 UTC; HYCOM GOFS 3.1 NRL reanalysis, 3-hourly archive, 2015. https://www.hycom.org/dataserver/gofs-3pt1/reanalysis
- Domain: 30–40°N, 60–50°W, 8×6 finite-volume cells.
- Duration: 6 h, end 2015-01-02 06:00 UTC. End-state matches ±3 h, using only later samples up to end time.
- Model: V17 active two-layer solver, V20 initialization, V21 zero wind/heat/freshwater flux for this deliberately unforced sensitivity experiment. Rest depth 1000 m everywhere; this is an explicitly truncated idealized column, not observed bathymetry or a full-depth forecast.
- Target: NOAA GDP hourly drifter current estimates, from https://data.pmel.noaa.gov/generic/erddap/info/gdp_hourly_velocities/index.html . Only attached/known drogue at sample time, finite velocity and error estimates, component uncertainty ≤0.15 m/s, location-fix gap ≤6 h, assigned 15 m sampling depth, fixed geographic window. These are additional screens, not a replacement for provider QC. Drifters estimate near-surface currents; the upper model layer averages up to 200 m, a major representativeness limitation.
- Baseline: persistence at identical observation locations, layers and matched sample support; zero-current metric also recorded by V18.
- Scores: vector RMSE and 1−MSE(model)/MSE(persistence), sample-weighted and equal-platform weighted. Descriptive 95% platform-cluster bootstrap, 1000 seeded replicates, at least 5 distinct platforms; no interval if denominator is zero or too many resamples invalid. Spatial and assimilation dependence remain unresolved.
- Do not change the selected dates or region after observing skill without marking a new exploratory experiment. HYCOM assimilates observations; later drifter data are held out from the local model fitting, but independence from reanalysis assimilation is not established. No actual atmospheric forcing, balanced initialization, open boundaries, or calibrated skill claims.

## Execute
```sh
python -m pip install numpy==2.2.6 xarray==2025.6.1 scipy==1.15.3 netCDF4==1.7.2
python science/oceans/data/historical-pilot.py v26-pilot
```
The command uses public HYCOM NCSS and NOAA ERDDAP endpoints, bounded download sizes and timeouts, without credentials. It attempts both sources independently, records acquisition failures and input hashes, and never substitutes manufactured data. The original archive data remain local; report.json and status.json describe the result. The separate GitHub Actions workflow uploads diagnostics even on failure. Network/provider failures are not numerical test failures, and no real-ocean skill may be claimed until a successful scored run with nonzero matched samples. Inferred midpoint depth bins are explicitly used for the archived HYCOM levels. For a more defensible predictive experiment, replace the idealized depth and zero forcing with reconciled measured bathymetry and historical forcing, use observations independent of the initialization/assimilation system, and test multiple frozen dates and domains.

## Deterministic checks
```sh
node science/oceans/tests/physics.mjs
python science/oceans/tests/preprocess-fixture.py
```
Synthetic fixtures verify the scoring, platform weighting, confidence gates and drifter screening, not real-ocean skill. Production V24 unchanged.
