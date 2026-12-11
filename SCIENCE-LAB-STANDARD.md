# Hive Academy scientific laboratory standard
Status: development guidance, with Ocean Observatory / Optical Lab v2 as the first reference implementation. This document does not certify existing lessons against the standard.
 
## Architecture
Separate domain solvers and numerical data from visualization and educational controls. Use established libraries and algorithms where they fit (e.g. the repository's pinned Three.js revision, Water, Sky, Refractor, FFT references); do not replace verified physics with decorative shaders. Share tested physical functions between lab modes. Keep independent analytic or numerical reference paths where possible.
 
## Acceptance gates
1. Scientific provenance: document equations, assumptions, units, source timestamps, data resolution, licensing and exclusions. Distinguish observations, reanalysis, simulated state and illustrative art direction.
2. Numerical integrity: validate dimensional consistency, analytic limits, conservation where applicable, convergence and independent references. Do not label forecast skill or empirical validation as established without corresponding held-out tests.
3. Interaction: controls change the actual solver or a clearly labeled optical/display parameter. Numeric readouts derive from the same physical state, not precomputed decorative values. Separate visual scaling from physical units.
4. Visual fidelity: real geometry, correct spatial relationships, physically motivated materials and lighting, coherent cutaway boundaries, consistent visual hierarchy. Reference artwork is an acceptance target, not a screenshot of the implementation. Review actual desktop and mobile browser captures.
5. Accessibility and teaching: intuitive Discover, controllable Investigate and documented Research modes may share one underlying model. Reduced motion, readable units, keyboard/touch navigation, useful fallback when hardware is unsupported.
6. Runtime performance: bound computation and memory, cap render resolution, throttle expensive updates, suspend animation when hidden, measure device performance. Browser viewport tests do not establish actual phone or headset frame rates. Validate WebGPU and XR separately before making those claims.
7. Release: isolate development in a branch, add numerical and interaction regressions, capture actual renders, disclose remaining limitations, and review changes against main before merging.
 
## Optical Lab v2 reference
The current light-penetration module uses the shared spectral sea and RGB extinction model, a real WebGL ray-marched cutaway, a dynamic height-matched rim, clarity-specific display colors, spreading test beams, measured slice grid and ray-derived caustics, and deterministic GPU point sprites. The volume is an optical illustration, not calibrated 3D radiative transfer. Tank walls constrain horizontal displacement; depth geometry is compressed. The quantitative transmission values remain physical-depth Beer–Lambert values and do not depend on display gain or particle density. The wave renderer uses the existing FFT, not an unrelated Gerstner replacement. The slice uses a local planar caustic receiver up to 60 m, faded out beyond 60–100 m. Reduced motion disables automatic animation. Current testing is browser-based, not a physical device benchmark.
 
## Adoption roadmap
Audit existing ocean, atmosphere, optics, matter, biology, geology and astronomy modules against the same gates before declaring compliance. Do not force a single physics solver onto different domains. Extract reusable components after the reference implementation is verified: viewport controls, provenance, measurement overlays, quality presets, benchmark harness and screenshot workflow. Each module retains its own scientific model and documentation.
