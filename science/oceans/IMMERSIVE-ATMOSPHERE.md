# Immersive optics development — atmosphere and persistent foam
Branch ocean-immersive-optics, based on the merged spectral release e9ea3d455da66efae4b07f335ea676b5b49b2cba. The prior release and post-conflict regression passed. The wind-axis and choppiness changes passed focused browser regression 48730432395.
 
## Atmosphere
Unmodified upstream Three.js r187 Sky addon (blob fcb405581b58e8594d3ed52045dc866bb087c9a5, MIT license in vendor/THREE-LICENSE.txt). Its Preetham analytic atmosphere supplies Rayleigh/Mie scattering and procedural clouds; a runtime exposure curve maps radiance into a display-oriented linear environment. A single cube camera captures this atmosphere to a 512px per-face desktop or 256px mobile half-float cube texture, refreshed when the illustrative weather or sun elevation changes. The visible sky, analytic reflected/refracted directions, horizon blend and scene mirror all use this environment. Solar direction is shared with water glints and underwater lighting. Clouds are a static capture at the selected settings, not meteorological observations or animated volumetric cloud dynamics.
 
## Whitecaps
Each of the three existing Phillips FFT bands maintains a bounded coverage memory at its periodic grid locations. Compression is estimated from the horizontal displacement Jacobian J; smooth thresholding of 1-J supplies the source, scaled by wind. Exact constant-source relaxation is dF/dt = 1.4 S(1-F) - 0.28 F, where S is the bounded source. At zero source the e-folding time is 3.57 s. Calm water clears foam and suppresses decorative micro-ripples. Coverage is advected by the same uniform-current coordinate shift as the corresponding band. The combined coverage is clamped in the shader. Diagnostic foamCoverage is a mean of band coverages, not measured fractional sea-surface coverage. These are optical proxies, not a resolved breaking-wave or bubble entrainment model. The independent spectral sea state and significant-height calculation remain unchanged.
 
## Verification
Tests: tests/foam-model.mjs (bounds, calm, relaxation decay, time composition); tests/spectral-sea.mjs; tests/immersive-browser.cjs (weather, solar elevation, screenshots, wind-axis and chop, prior optical paths). Latest focused workflow: https://github.com/voineagvalentin5/hive-academy/actions/runs/48731291240.
 
## Remaining
Above-water scene refraction of submerged objects, spectrally driven underwater caustic focusing, multi-distance mesh refinement, physically verified VR performance, GPU spectral integration into the immersive scene, coupled wave-current feedback and observational sea-state validation. No production merge in this stage.
