# Through the Red Sea · Academy companion lesson

Preview only. Biblical narrative: Exodus 14–15. No selected location, surveyed dimensions, archaeological claims, or explanation of the miracle. The modeled 240 m transect and initial 8 m depth are invented teaching parameters (the widths are not the length of the crossing).

## Model and reuse
- `crossing-model.mjs`: flat-bed shallow-water variables h and q; prescribed water redistribution in symmetric shoulders; reflective boundary Rusanov flux on release with a CFL-limited step. The integral of depth is volume per metre of longitudinal length. Does not model wind forcing, actual topography, air entrainment, longitudinal current, or nonhydrostatic flow.
- `crossing-world.mjs`: original procedural geometry and shaders. Reuses the repository's pinned Three.js and Sky plus Ocean spectral surface detail, foam relaxation and optical extinction. These are illustrative surface effects, not a solution for lateral wall flow. Terrain and population are illustrative. The cross-section is exact at the unmodified model layer, not the visual wave crest.
- `crossing-app.mjs`: shared lab clock/evidence, keyboard/touch controls, six Scripture chapters, numerical profile independent of WebGL, graceful static poster. Supports reduced-motion mode. Scribe and Scripture Atlas are linked, not embedded. The poster illustration is a render of this scene.
- No new external runtime dependencies or trackers. Existing vendored assets retain their repository licenses. The cover is generated from this lesson's original renderer.

## Verification
```sh
node --test history/red-sea/crossing-model.test.mjs
# With the Academy lab workflow's pinned Playwright and local server:
node history/red-sea/crossing-browser.cjs
```
Browser checks assert usable opening, dry-path walk controls, return and reset, CSS overflow and fallback on blocked renderer at desktop, phone and tablet viewport sizes. Physical Apple-device/Safari and accessibility review remain release gates. Do not treat a desktop-size emulation as real-device validation.

Source integration base: 8b52ce68454c1d9830424dfbd25e37209b35a387. The Ancient Israel numbered lesson sequence is preserved; this is an unnumbered companion prior to Tabernacle.
