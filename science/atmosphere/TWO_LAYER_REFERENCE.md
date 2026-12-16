# Coupled two-layer rotating reference

Research-only idealized, linear, inviscid two-layer shallow-water analogue on a periodic one-dimensional f-plane. Constant reference depths H1,H2, stable density ratio r=ρ1/ρ2 in (0,1). This is a free-surface incompressible analogue, not a compressible atmospheric GCM or pressure-coordinate primitive-equation model. No claim of coupling to NOAA fields.

Thickness perturbations a,b are cell centered and both horizontal velocity components live on faces. Continuity: a_t=-H1 D u1, b_t=-H2 D u2. Momentum: u1_t=f v1-g G(a+b); u2_t=f v2-g G(r a+b); v_j,t=-f u_j. Periodic staggered gradient and divergence are negative adjoints. The positive quadratic energy per unit lower-layer density and unit transverse width is integral of [r H1 |V1|²+H2 |V2|²+g(r a²+2r ab+b²)]/2. Each layer volume anomaly is conserved semi-discretely. RK4 is not exactly energy conserving.

External/internal squared wave speeds are g/2 times [H1+H2 ± sqrt((H1-H2)²+4rH1H2)]. The discrete wavenumber is 2 sin(k dx/2)/dx; exact discrete inertia-gravity frequency squared is f²+c² kd². Tests compare both eigenmodes, with and without rotation, against the exact discrete solution and continuous frequency. A separate refinement test isolates time integration convergence. Default time step is conservative relative to the fastest resolved wave frequency.

Next: general initial conditions and balanced modes, then a 2D conservative extension before any nonlinear or spherical coupling. Atmospheric compressibility, hydrostatic pressure-coordinate thermodynamics, moisture and surface forcing require separate derivations and validation.
