# The walls of Jericho · Academy companion lesson

Preview, noindex, no trackers. Scripture: Joshua 2 and 6, Hebrews 11:31. Archaeological context: UNESCO Ancient Jericho/Tell es-Sultan (https://whc.unesco.org/en/list/1687/). Archaeology documents many periods; this illustration is not a survey, reconstruction of a particular layer, or an explanation of the miracle. City plan, people, buildings, wall height, and wall change are invented teaching illustrations. No combat gameplay.

## Reuse and source
- `jericho-model.mjs`: independent day/circuit count, invented scale, and bounded visual interpolation. The biblical count is distinct from the model dimensions.
- `jericho-world.mjs`: original procedural geometry/textures; local pinned Three.js and existing Sky, shared lab runtime. Instanced houses and wall courses. Ground and aerial viewpoints, separate wireframe hologram part view (local adapter, not an extracted or released SDK). No additional remote runtime imports. The webp is generated from the scene.
- `jericho-app.mjs`: reusable Academy evidence panel, learning depth, chapter/circuit controls, reduced-motion, keyboard/touch orbit, explicit model labels, static poster when WebGL is unavailable. No reconstruction or validated structural/acoustic solver.
- Existing vendored dependencies keep their repository licenses.

## Verification
```sh
node --test history/jericho/jericho-model.test.mjs
# pinned Playwright, local server at 8000:
node history/jericho/jericho-browser.cjs
```
Tests cover numerical counting, invalid data, pose limits, desktop/narrow/mobile layouts, controls, holo selection, wall change and blocked-module fallback. Device-specific Safari and accessibility review remain release gates. Branch based on Academy 8b52ce68454c1d9830424dfbd25e37209b35a387. Red Sea PR #115 and Well preview #107 also touch catalog/depth files; reconcile concurrent edits rather than replacing them. Keeps existing numbered lessons unchanged.
