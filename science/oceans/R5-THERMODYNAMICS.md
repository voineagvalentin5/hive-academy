# R5 — TEOS-10-compatible potential-density experiment

Opt-in `eos: "teos-sigma0"` on ocean-physics-recovery. The linear default is unchanged.

## Method
A separately written 12×12 tensor Chebyshev numerical surrogate fits numerical evaluations of the GSW-C zero-pressure specific-volume polynomial (28 nonzero terms at p=0). Source blob identifiers are recorded in seawater-thermo.mjs. No upstream source implementation is redistributed. Numerical box: SA 20–42 g/kg, CT −2.5–35 °C. This box is not itself the GSW oceanographic funnel or a freezing validity test. The fit is not a pressure-dependent EOS, Gibbs function, or full TEOS-10 implementation. It approximates sigma0+1000 in kg/m³. It preserves Boussinesq constant reference density for mass/momentum. Deep thermobaricity, cabbeling-driven dynamical adjustment, variable pressure, ice and true enthalpy budgets require further research. Convective homogenization conserves CT and SA inventories under the existing fixed reference-density approximation; it does not mix momentum or change layer thickness. The existing R3 reference-pressure correction remains experimental, with reference density supplied explicitly from CT/SA sigma0 data, not legacy temperature/salinity.

## Preprocessing
```sh
python -m pip install numpy==2.2.6 xarray==2025.6.1 scipy==1.15.3 gsw==3.6.20
python science/oceans/data/acquire.py --out teos-bundle --relief relief.csv --netcdf source.nc --region atlantic --teos-temperature potential
```
Use `in_situ` instead when CF metadata identifies sea_water_temperature. The raw source must explicitly declare sea_water_practical_salinity and the correct temperature standard_name. Uses unmodified GSW p_from_z, SA_from_SP, CT_from_pt or CT_from_t at source depth and geographic location before integrating layer means. Rejects missing/nonfinite/unsupported source values and zero-pressure out-of-funnel samples; does not fill gaps. Already averaged legacy CSVs cannot be converted by relabeling. CT_SA initialization uses header conservative_temperature_c,absolute_salinity_g_kg, with other columns unchanged. Ordinary legacy CSVs remain supported in linear mode.

## Experiment configuration
For tests/predict.mjs set "eos":"teos-sigma0", with converted CT/SA initial data. If validation contains temperature or salinity, explicitly set "validationTracerKind":"CT_SA" and convert the independent raw profiles before matching depth/layer support. The legacy validation CSV field names remain unchanged and convention is declared in the config/report. Velocity-only scoring can proceed without thermodynamic conversion of observations. The reference pressure option requires "referenceTracerKind":"CT_SA_sigma0" and an independently justified reference profile. This flag records a declaration, not automated proof of provenance. Surface heat input uses cp0=3991.86795711963 J/(kg K), virtual salt flux uses SA_REF=35.16504 g/kg. The latter remains a prescribed virtual flux, not real freshwater volume transport.

## Verification
```sh
python science/oceans/tests/teos-reference.py teos-reference.json
node science/oceans/tests/teos-thermo.mjs teos-reference.json
```
The independent GSW-Python workflow checks 10,005 points, source-level conversion, wrong-convention rejection, CT/SA conservation and surface heat flux. Preliminary fit check against numerical evaluations of the source polynomial: maximum 5.69e-12 kg/m³ over a 101×101 uniform grid. This is numerical approximation accuracy, NOT seawater density measurement accuracy or forecast skill. No historical skill claim. No production change. Official references: https://www.teos-10.org/pubs/gsw/v3_06/html/gsw_sigma0.html ; https://teos-10.github.io/GSW-Python/density.html .
