# Sand Sphere

`/science/sand-sphere/` is a 3D laboratory. Fine sand floats in a glass sphere, and sound pushes the grains into shapes.

## Model

The sphere is 22 cm from the middle to the glass, hard-walled, and filled with dry air at 20 °C (343 m/s). Small round speakers sit on the wall. The visitor chooses the pitch and the speakers; every shape follows from those two choices.

- **Sound (`cavity.mjs`).** The pressure is the exact series for a sphere driven by patches of its wall: spherical Bessel functions times Legendre polynomials around each speaker. A small wall loss (0.02) keeps it finite and lets nearby notes work. Real glass would ring much more sharply.
- **Push.** Gor'kov's potential for a grain much smaller than the wave, `U ~ f1 <p²> / (ρc²) − (3/2) f2 ρ <v²>`. Sand in air has f1 ≈ f2 ≈ 1, so both parts matter. Earlier drafts used only the pressure part on a coarse grid, which drew lines that exact math does not support.
- **Grains (`grains.mjs`).** Each grain drifts down the push, sped up. A grain keeps a small fixed offset from the spot it is pulled to, and the offsets grow until the sand is no denser than its share of the sphere (0.45%) allows. That is why clumps have a size.
- **Between ringing pitches** the true push can be a hundred times weaker. The page shows the true share under "Sphere rings" and speeds time up more, so the pattern can still be watched.

| Shape | Speakers | Pitch |
| --- | --- | --- |
| One ball | one | 516.5 Hz |
| Two rings | one | 829.3 Hz |
| Square, 4 clumps | four around the middle, taking turns | 829.3 Hz |
| Hexagon, 6 clumps | six around the middle, taking turns | 1120.1 Hz |
| Hollow ball | six, together | 1115.0 Hz |
| Cube, 12 clumps | eight at a cube's corners, taking turns | 1120.1 Hz |
| Six squares, 24 clumps | six, together | 1401.2 Hz |
| Twelve pentagons, 60 clumps | twelve, together | 1948.1 Hz |

One speaker can only make round patterns, because its sound is the same all the way around its own axis.

## Files

`sand-core.mjs` holds the shapes, labels and evidence. `field-worker.mjs` works out the sound off the main thread; the page falls back to doing it itself. `look.mjs` draws grains and glass and takes `THREE` as an argument, so Surround Studio uses it too. `stage.mjs` is the 3D stage, `sand.mjs` the page, `music.mjs` and `sand-audio.mjs` the music mode. The built-in demo is a 24-second tune generated in the page, with a melody, chords and a soft drum groove. In Color and music, the sand shows several palette colors at once. A demo kick follows the song clock and pushes the grains outward by about a tenth of the sphere, then they spring back. A file or the microphone still uses the heard beat. Reduced motion skips that jump.

## Sound and privacy

Nothing plays until a key, **Play tone** or a music button is pressed. The tone and the music pause while the tab is hidden or the sphere is scrolled away. The microphone is asked for only when its button is pressed, is never played back or recorded, and is turned off by Pause, Stop, leaving the mode, hiding the tab or scrolling away. No analytics, no CDN.

## Checks

- `node science/sand-sphere/sand-core.test.mjs`: Bessel zeros against published values, the wave equation, the textbook push in a flat standing wave, the grid against exact math at three sizes, and every shape grown from loose sand on two grids.
- `node science/sand-sphere/sand-audio.test.mjs`: pitch detection, shape matching, beats, and a limit on how fast the glow may change.
- `node science/sand-sphere/browser_check.cjs [layout|controls|sound|links]`: needs Playwright, a Chromium with WebGL, and the repository served on port 8000 (or `SAND_BASE`). The sound part also checks that a demo kick pushes the sand out and lets it settle.

## Limits

This is a calculation, not a measured glass sphere. Grains do not collide, still air does not start to flow, and drawn dots stand for many real grains. On Earth, holding the sand up would take about 175 dB, which is dangerous. For the twelve pentagons, some sand also gathers on an inner shell; the picture hides that inner sand and draws the wall clumps larger, so the sixty clumps and twelve faces can be read.

Source for the push: Settnes and Bruus, *Forces acting on a small particle in an acoustical field in a viscous fluid*, Phys. Rev. E 85, 016327 (2012), https://arxiv.org/abs/1110.6037.
