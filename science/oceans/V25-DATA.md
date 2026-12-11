# V25 — reproducible ocean-data preprocessing

V25 is on the experimental branch; V24 on main remains unchanged. The data pipeline converts external model state into V24's normalized inputs. No actual observation or reanalysis file is bundled. The default Copernicus source is an assimilative reanalysis, not independent validation observations.

## Sources
- Copernicus Marine Global Ocean Physics Reanalysis, GLOBAL_MULTIYEAR_PHY_001_030, daily dataset cmems_mod_glo_phy_my_0.083deg_P1D-m, DOI https://doi.org/10.48670/moi-00021. Variables thetao, so, uo, vo. https://data.marine.copernicus.eu/product/GLOBAL_MULTIYEAR_PHY_001_030/services
- NOAA NCEI ETOPO 2022 60 arc-second ice-surface relief, sampled at ~1 degree for the default download. https://oceanwatch.pifsc.noaa.gov/erddap/info/ETOPO_2022_v1_60s/index.html
- ERA5 mean-rate fields are a possible atmospheric source; https://confluence.ecmwf.int/pages/viewpage.action?pageId=212448915. No ERA5 automatic download in V25.

## Run (Python 3.12 and Node 22)
```sh
python -m pip install numpy==2.2.6 xarray==2025.6.1 scipy==1.15.3 netCDF4
# For remote acquisition only:
python -m pip install copernicusmarine
# Configure any required provider credentials locally; never commit them.
python science/oceans/data/acquire.py --out ocean-input-2024 --download --date 2024-01-01T00:00:00Z --region atlantic --infer-depth-bounds
```
Use an unused output directory. The CLI asks the provider for one daily time slice, obtains NOAA relief and preprocesses the data. No retry to a synthetic dataset. Remote downloads require internet/provider availability and may need account login; live access has not been tested in CI. Pacific remote acquisition is intentionally not implemented because the region crosses the antimeridian in the provider's longitude convention. Local rectilinear NetCDF is supported for all three regional domains.

Local inputs:
```sh
python science/oceans/data/acquire.py --out bundle --relief relief.csv --netcdf ocean.nc --region atlantic --nx 24 --ny 16 --source-label "Dataset version and URL"
```
NetCDF must contain one time, positive-down depth in meters, latitude, longitude, and variables thetao, so, uo, vo with supported units. Explicit CF depth bounds are required unless --infer-depth-bounds is supplied; inferred midpoint bounds are a documented piecewise-constant approximation. A nearest-column match must be within 0.13 degrees by default; no search for alternate wet columns. Every target layer is integrated by source-bin thickness overlap, with no extrapolation or missing-bin renormalization. Potential temperature and practical salinity are approximated as model temperature and g/kg salinity, respectively. The relief and reanalysis coast/bottom masks may differ; if any model wet cell or face has incomplete source support, assembly fails and writes a diagnostic manifest rather than a ready CSV. Coarse source relief, exact target resolution, unresolved coastal mismatch and lack of initial balance adjustment are limitations.

The output bundle contains relief.csv, grid.json, requests.json, profiles.json, initial.csv (only on success), and initial.csv.manifest.json with hashes and coverage. The initial CSV uses a half-grid lattice for exact centers and internal face midpoints, with explicit blanks at unused nodes. It is specific to the selected model region and resolution; do not reuse it at a different resolution. The V24 desktop viewer uses 24×16, mobile 18×12. On V25 branch the parser accepts masked nodes; released V24 main does not. Use this branch for the prepared files. V22 offline predict runner can consume these files with matching nx/ny. Depth means at internal faces use the smaller adjacent layer thickness for each layer. This is an approximation at stepped terrain, not a conservative horizontal remap.

## Atmospheric forcing preprocessing
```sh
node science/oceans/tests/prepare-forcing.mjs samples.json forcing.csv
```
Input JSON: source, convention (describe timestamp alignment, units, sign), samples. Each sample contains time (UTC ISO), latitude, area (m²), oceanFraction (0–1), east and north (surface stress N/m²), shortwave, longwave, sensible, latent (W/m², positive downward), precip and evaporation (kg/m²/s; precipitation positive, evaporation negative). Supply screened, nonduplicated samples on a consistent grid and time support; accumulated fields must be converted externally. The adapter computes ocean-area weighted means; freshwater conversion uses 1000 kg/m³ and 86400 s/day. V21 linearly interpolates the resulting timestamped rates and uses freshwater as virtual salt flux. This is regional uniform forcing, not a spatially resolved atmosphere.

## Validation
```sh
node science/oceans/tests/physics.mjs
python science/oceans/tests/preprocess-fixture.py
```
CI uses manufactured NetCDF and relief fixtures; it does not certify actual source acquisition or predictive accuracy. V26 should choose a real region/date, reconcile coast and bottom coverage, initialize from verified source data, and score independent later samples without using them for calibration.
