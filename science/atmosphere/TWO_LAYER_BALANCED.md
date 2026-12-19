# V2: general initial states and balanced modes

Preserves the V1 linear, inviscid two-layer shallow-water reference. Arbitrary finite six-field arrays may be supplied with thickness anomalies limited to 1% of reference thickness. Analytical error is null unless an explicit reference is supplied.

For nonzero f, exact discrete geostrophy is u_j=0, v1=g G(a+b)/f, v2=g G(r a+b)/f, with G the existing periodic staggered pressure gradient. The layer linear PV anomaly invariant (scaled by layer depth) is D v_j − f h'_j/H_j. It is conserved by the linear semidiscrete equations and RK4 to roundoff.

The spectral audit decomposes arbitrary real periodic states into Fourier harmonics (including mean and Nyquist) and two vertical eigenspaces of the pressure coupling matrix. In each eigenspace A³=−ω²A, so exp(tA)x=x+sin(ωt)Ax/ω+(1−cos(ωt))A²x/ω². Zero-frequency limit is evaluated separately. The audit uses the same spatial operator, so it isolates time integration and is not an independent spatial discretization validation. Maximum 256 cells for the quadratic-cost reference. The solver remains a linear incompressible analogue, not a compressible atmospheric solver or operational forecast.

Next: 2D staggered rotating dynamics with an energy-compatible Coriolis operator, discrete balanced modes and directional dispersion tests.
