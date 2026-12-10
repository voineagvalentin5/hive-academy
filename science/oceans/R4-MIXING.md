# R4 — stratification- and shear-responsive vertical mixing
Experimental opt-in on ocean-physics-recovery. Default legacy mixing is retained.

The closure is a two-layer bulk Richardson analogue inspired by Pacanowski–Philander (1981), not a resolved gradient Richardson closure or KPP. Reference: https://docs.e3sm.org/Omega/Omega/develop/design/VerticalMixingCoeff.html and https://glwagner.github.io/OceanTurb.jl/latest/models/pacanowskiphilander/.
Using centroid spacing dz=(h1+h2)/2, reconstructed cell-center vector interlayer shear dU, and linear-EOS density difference:
Ri=max(0,g*(rho2-rho1)*dz/(rho0*|dU|^2)).
No shear in a stable or neutral column gives Ri=infinity. Inversions are a separate convective process; enable convection independently. 
s=1/(1+alpha Ri); nu=backgroundNu+shearNu*s^2; K=backgroundK+shearNu*s^3.
Default SI parameters: backgroundK=1e-5 m²/s; backgroundNu=1e-4 m²/s; shearNu=0.005 m²/s; alpha=5. They are illustrative literature-scale choices, not tuned to the Claude dates. K uses only the shear-enhanced portion of viscosity, unlike some published PP variants.
Tracer exchange K/dz times layer-mean difference, equal and opposite on inventories. Momentum exchange rate nu/dz*(1/h1+1/h2) averaged across faces; equal/opposite forces in existing reference face-mass metric. This approximates variable-layer momentum diffusion; not a full nonlinear momentum conservation proof. Each RK4 stage recomputes coefficients and checks exchange stability. No mixed-layer depth prognostic, turbulent energy budget, wind-driven boundary-layer entrainment, or double diffusion.

## Controlled 120-hour experiment
1000 m flat water, top 200 m at 15°C, bottom 800 m at 5°C, zero motion and forcing. Legacy default mixing upper T=14.726989417928378°C; Richardson upper T=14.999568011663792°C; exact two-box solution 14.99956801166379°C. Heat inventory residual -2.66e-15°C, salt residual -4.97e-14 g/kg; layer volumes unchanged. This is an analytical verification, not a skill comparison.
Test: node science/oceans/tests/vertical-mixing.mjs.

## Historical comparisons
predict.mjs config supports "mixingMode":"richardson", optional "mixingOptions" object; legacy mixDays/shearDays are replaced by this closure when selected. Convection and pressureReference remain independent switches.
For Claude's supplied archive, unzip locally and run:
```sh
node science/oceans/tests/replay-mixing.mjs ocean_realdata_test/results mixing-replay.json
```
This compares legacy, no tracer mixing and Richardson on the exact supplied deep500 mask, active density disabled, all 3 dates and 5 leads, tolerance 12 hours. It uses raw persistence and reports separate buoy and Argo errors; failures are recorded and prevent a complete designation. This is a development replay only. The archive has no original shallow-water relief or raw profiles, so it cannot certify full active-density ocean performance. No historical skill gain is claimed here. Subsequent dates and full bathymetry with justified reference profiles must be independently evaluated.
