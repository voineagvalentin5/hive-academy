# Variable-Coriolis channel research baseline

The channel uses periodic zonal boundaries and reflecting meridional walls. The first-order Rusanov baseline remains the default; opt-in `order: 2` uses minmod-limited MUSCL reconstruction. Both integrate exact local Coriolis rotation with SSP RK2 and enforce positive layer thickness and CFL limits. The wall and Coriolis impulse ledger audits momentum rather than incorrectly asserting global momentum conservation.

GitHub comparison at 96×96, 24 hours: first-order amplitude retention 70.76%, energy retention 49.90%; order-two amplitude 99.09%, energy 98.24%. Rossby phase −0.08925175 rad compared with QG −0.09476538 rad (5.82% discrepancy). These are local-channel, idealized comparisons, not production weather forecasts or exact phase convergence. No user-facing laboratory is added. Original baseline assertions and additional 35 comparison assertions passed prior to retargeting; current CI required before merge.
