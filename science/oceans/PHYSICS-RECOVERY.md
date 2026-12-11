# Physics recovery R1–R3 — experimental, not a forecast release

Based on Claude's supplied patch a9683db58c5fa567b13386e8892f028097783af6 (not accessible as a GitHub commit at integration time). Recreated the sampler fix and opt-in conservative convective adjustment; retained legacy defaults. No production changes.

## Pressure method

The reference density profile is supplied explicitly as a stable, piecewise-linear list of [depth_m, density_kg_m3] pairs, starting at zero and covering the entire wet depth. No profile is inferred from the historical validation target or silently inferred from local layer means. For each current layer interval, subtract its reference-profile mean from the actual layer-mean density. Represent the resulting density anomaly as constant within that layer. Compute hydrostatic pressure anomaly at the midpoint of the physical overlap of adjacent same-layer intervals; the pressure anomaly varies linearly across this overlap, so midpoint quadrature is exact for this reconstruction. The existing barotropic surface-pressure term is retained. The active mechanical-energy ledger remains a linear-reference diagnostic, not total nonlinear energy conservation.

This is a limited well-balanced reference-state experiment. It is not a general hydrostatic reconstruction, and it does not correct variable-depth transport metrics, cross-layer face exchange, closed boundaries, vertical resolution, the linear EOS, or initial momentum imbalance. The reference choice changes the approximation for perturbed fields. Faces with no same-layer physical overlap throw explicitly. A shallow shelf abutting a much deeper column can trigger this condition; do not remove such cells to claim success. Reference profile above zero depth uses constant surface density for small positive surface displacement; no deep extrapolation. Neither the two-layer convection parameterization nor the pressure option is enabled by default.

## Reproduce

```sh
node science/oceans/tests/physics-recovery.mjs
```

Coarse 12x8, 120 h, no forcing/mixing, initial zero velocity; prescribed density profile corresponding to T=4+16 exp(-z/300), S=35 under linear EOS, discretized every meter. Exact reference-integrated layer means used in both legacy and reference cases.

| Terrain | Legacy peak speed at end or failure (m/s) | Legacy elapsed hours | Reference peak speed (m/s) | Reference elapsed hours |
| --- | ---: | ---: | ---: | ---: |
| flat 4000 m | 0 | 120 | 0 | 120 |
| slope 3000–5000 m | 0.01471747 | 120 | 0 | 120 |
| step 1000–4000 m | 0.25236155 | 49.85549 | 0 | 120 |
| step 300–4000 m | 0.55177986 | 28.47206 | 0 | 120 |

Both legacy step runs stopped on the 15% layer thickness gate. These are controlled model tests, not measurements. Add a perturbation test to verify the pressure responds in the correct direction. Convective adjustment mixes full columns without changing thickness or momentum, conserves temperature and salinity inventories, and increments event count only on accepted states; intermediate stages still clamp negative reduced gravity, as in Claude's patch. This is not a physical mixed-layer closure.

## Historical runner
`tests/predict.mjs` accepts optional `convection: true` and `pressureReference: [[0,1023],...]` in the JSON config. A reference profile must be physically justified and selected from initialization-only or independent climatology data, never tuned against verification observations. The example is syntax only. Persistence uses unadjusted raw initial tracers even if convection changes the simulated initial state. Record the profile and options in report metadata. Compare baseline legacy, convection only, pressure only and both on frozen development windows where possible. Report failure time, mask coverage, heat/salt residuals, RMSE and matched sample counts. Do not interpret fitted-date improvements as independent validation. A held-out test with actual spatial atmospheric forcing, appropriate depth matching, and independent profiles is still required.
