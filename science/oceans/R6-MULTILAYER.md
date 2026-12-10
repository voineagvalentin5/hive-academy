# R6 — common-depth multilayer ocean reference

A separate experimental hydrostatic Boussinesq solver. The R1–R5 two-layer model remains available and unchanged. No production deployment.

## Vertical geometry
Default 15 layers with boundaries 0, 10, 30, 60, 100, 200, 350, 600, 1000, 1500, 2200, 3200, 4500, 6000, 8000 and 11000 m. Arbitrary 2–64 layers are supported. Partial bottom cells preserve the supplied bathymetry exactly; thin cells below 2 m (configurable) fail closed rather than being silently removed or merged. The parent geographic grid currently excludes depths below 50 m in magnitude (i.e. shallower than 50 m). Horizontal faces use common wet thickness. No wetting/drying or moving seabed.

## Discrete model
Surface elevation and tracer inventories are cell-centered; normal velocities are on internal faces at each depth. Only the surface layer changes thickness with elevation. Bottom-up discrete continuity diagnoses upward volume flux; bottom flux is zero, and top volume changes by the column-integrated horizontal transport. Identical horizontal/vertical upwind volume fluxes carry both tracers. Equal/opposite inventory transfers conserve temperature and salt under the fixed-reference-density approximation. Coriolis is skew-adjoint in the fixed face-mass metric; wind acts on the top, drag on the deepest common wet face. Explicit RK4 with wave and tracer transport bounds, retry on rejected stage. Closed horizontal boundaries. Horizontal/vertical momentum advection is NOT implemented; this is a weakly nonlinear tracer-transport/linear-momentum foundation, not a full primitive-equation ocean GCM. Optional bulk-Richardson tracer diffusivity uses neighboring-layer density and shear; vertical momentum diffusion remains absent in this version.

Pressure integrates piecewise constant density anomalies on the fixed depth grid and evaluates the two columns at the same physical face midpoint. With a supplied stable reference profile, layer-average anomalies are computed relative to reference means (including partial bottom cells); the prescribed reference equilibrium is exactly preserved. Without reference subtraction, partial cells can still introduce hydrostatic inconsistency due to unequal source averaging. This is a numerical reconstruction, not a general exact pressure gradient for arbitrary profiles. TEOS mode requires explicitly typed CT/SA input and reference provenance as in R5. Local convective adjustment merges neighboring unstable blocks, rechecks nonlinear density after each merge, conserves CT/SA inventories and leaves stable deeper layers untouched; no momentum homogenization.

## Controlled results
8×6 regional grid, default 15 layers, 120 h unforced reference density from T(z)=4+16exp(-z/300), S=35, exact reference-integrated layer means, mixing disabled:
- Slope 3000–5000 m: 582 wet layer cells. Reference mode max face speed=0 m/s; common-z mode without reference max face speed=9.36012e-5 m/s.
- 73 m shelf adjacent to 4000 m: 384 wet layer cells. Reference mode max face speed=0 m/s; common-z mode without reference max face speed=0.004577479 m/s.
- Moving uniform tracer, 1000 m basin, 3 layers, 24 h: peak face speed 0.0301352 m/s, max eta 0.435292 m; max T deviation 1.954e-14 °C, S deviation 3.553e-14 g/kg, volume/heat/salt residuals zero in direct execution.
- Four-layer convection [12,16,8,4] °C with thicknesses [10,20,30,40] m and uniform S: adjusts only top two layers to 14.6667°C; deeper layers unchanged.

Reproduce: node science/oceans/tests/multilayer.mjs

## Data interface
multilayerRequests(grid,depths) produces native-profile requests at wet cell centers and common-depth face midpoints. data/acquire.py extract() accepts the nodes schema; use explicitly converted CT/SA source profiles when selecting TEOS. assembleMultilayer(grid,request,source) integrates source depth intervals conservatively; missing/duplicate profiles, missing depth support and wrong conventions fail closed. Output arrays are flattened layer-major, zero at inactive indices. This interface is not yet wired into the two-layer historical scoring runner or the browser UI. Source profiles and requests must be produced from the exact same geometry. Full empirical validation requires spatial forcing, open boundary conditions, momentum transport, improved mixed-layer turbulence, independent data and resolution convergence. No forecast skill or operational readiness claimed.
