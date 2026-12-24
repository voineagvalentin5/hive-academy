# Academy Science Lab Core v1
Development branch: academy-science-lab-core. Base: merged Ocean Observatory release fc8a113132193d6bcb781e824ed52cb2f5b89c3d.
## Implemented interfaces
- runtime.mjs: bounded render pixel ratio, viewport fitting, pure orbit step, pointer/keyboard orbit binding (arrows and Home), cancelable visibility-aware animation clock. These utilities do not depend on Three.js or a particular domain solver.
- evidence.mjs: structured component-level evidence classification (observation, reanalysis, analytical, numerical, illustrative) and limitations. Renders accessible details using text nodes; HTTPS source URLs only. Classification is a declaration to review, not a certification.
- runtime.test.mjs: deterministic clock and viewport tests, orbit bounds, evidence schema and rejected unsafe source scheme.
- line-chart.mjs: the line chart used by the Atmosphere and Ocean laboratories (one axis, named lines, pointer and keyboard reading). Text never takes a line's color.
- ramp.mjs, format.mjs: color scales for scenes and their legends, and number formatting (signs, whole numbers, places).
- stage.css: the framed scene, its buttons and its captions. /science/lab.css holds the page around it.
- earth.mjs: the lit Earth with NASA Blue Marble, night lights and a thin air rim. water.mjs: the sea surface and underwater light. Both draw context, not data.
- The globe pieces live next to the laboratories that use them, in science/atmosphere: globe-stage.mjs, globe-text.mjs, wind-lines.mjs, field-mesh.mjs, field-view.mjs, cloud-sky.mjs and globe.css.
## First adopters
Ocean optical laboratory adopts the viewport, orbit, animation clock and evidence panel. Physics, optical coefficients, display gain and measurements remain unchanged. Existing browser test is extended with keyboard operation and evidence disclosure. Atmosphere adopts only pixel-ratio policy; its existing globe controls and solver are retained. Actual desktop/mobile atmosphere smoke tests and captures are included. Full migration is incremental.
## Learning
Use existing /learning/depth.js and its six levels: Seeds, Discoverer, Explorer, Investigator, Scholar, Researcher. Do not introduce a second global preference system. Discover/investigate/research are broad laboratory experience categories, not replacement curriculum levels. Existing original lesson remains available at every learning depth.
## Next adoption
Inspect atmospheric physical model, Earth Atlas and Optics & Light Laboratory independently; inventory numerical equations, visualization, evidence and limits before changing them. Extract measurement formatting and benchmark fixtures only where genuinely shared. Build atmospheric quantitative reference (hydrostatic profile with explicit validity range) independently of the visual cutaway. No claim that all existing modules satisfy the new standard, and no production merge of this branch until its own validation passes.
