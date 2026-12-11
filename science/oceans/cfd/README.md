# Island wake laboratory — numerical methods and reproducibility

This regional CFD laboratory is an educational, idealized two-dimensional low-Mach D2Q9 BGK experiment. It is not a full rotating or stratified regional ocean forecast. It does not reproduce real island bathymetry, tides, wind forcing or free-surface motion.

## Architecture
The live browser implementation is independent JavaScript, executed in a Web Worker. It solves collision and streaming with halfway link bounce-back at solids, equilibrium inlet, copied outlet populations and periodic transverse boundaries. The local laboratory uses lattice units (dx = dt = 1); the reference diameter is 30% of domain height, including twin and elongated presets. Effective viscosity is U D / Re, and tau = 0.5 + 3 nu. Inlet speed is 0.04 lattice units. Reynolds numbers are intentionally limited to 20–120 in the UI. Stability gates check finite positive density and bounded speed; displayed Mach and divergence let the learner inspect compressibility. Open boundaries do not conserve total domain mass, so the periodic test is the conservation benchmark. The dye is a bounded semi-Lagrangian illustrative passive scalar, not a conservative pollutant model. Pressure is a lattice kinematic anomaly (rho−1)/3, not seawater pressure in pascals.

Sharp field filaments are midpoint-integrated instantaneous streamlines, not evolving particle histories. Colors and line widths are rendering choices; interpolation does not increase the physical resolution. The live worker publishes complete field snapshots and supports reset, geometry, resolution, Re, pause, steps, injection and JSON export. Physical Quest headset and high-grid mobile performance are not certified.

## AeroJAX reference
AeroJAX by Arno Meijer: https://github.com/arriemeijer-creator/AeroJAX
Pinned revision: 9e4fa16d5faa7b711ed546be19afad5806562430 (LGPL v3).
The Python reference script imports the upstream, unmodified lattice, equilibrium, BGK collision, streaming and macroscopic routines from a separately checked-out repository. The independently written boundary adapter implements the exact same reflection and open-boundary rules as the browser. No upstream source is bundled into the web application. The reference is not a comparison to AeroJAX's entire GUI solver or an independent empirical validation.

```sh
git clone https://github.com/arriemeijer-creator/AeroJAX upstream-aerojax
git -C upstream-aerojax checkout 9e4fa16d5faa7b711ed546be19afad5806562430
python -m pip install 'jax[cpu]==0.9.2'
python science/oceans/cfd/aerojax-reference.py --upstream upstream-aerojax --output reference.json
node science/oceans/cfd/test-wake.mjs reference.json
```

Verified reference run: https://github.com/voineagvalentin5/hive-academy/actions/runs/48625514633
- Periodic 96×48 shear, 200 steps: relative mass residual −1.38e−15, analytic amplitude ratio error 0.0014174 (absolute); max velocity difference 1.846e−9 lattice units.
- Island 120×60, 500 steps: max |Δu| 3.714e−9, |Δv| 1.765e−9, |Δrho| 5.956e−8; max Mach 0.1220 and interior RMS divergence 1.546e−4 lattice units.
These are deterministic implementation checks, not demonstrated accuracy for turbulent ocean wakes. Larger grid and longer-run convergence, Strouhal validation, realistic geometry, rotation and stratification remain future research.
