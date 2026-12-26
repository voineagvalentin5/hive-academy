# Sand Sphere

`/science/sand-sphere/` is a 3D laboratory: fine sand floats in a glass sphere, and a steady tone can gather the grains into a pattern.

## Model

The cavity is a rigid sphere of inner radius 22 cm, filled with dry air at 20 °C. The speed of sound is taken as 343 m/s. Standing waves are spherical Bessel functions times spherical harmonics, or a symmetry combination of those harmonics. The wall condition is that the radial slope of the pressure is zero.

Computed teaching pitches for this sphere:

| Pattern | Mode | Shared waves | Frequency |
| --- | --- | --- | --- |
| Two lobes | l=1, n=1 | 3 | 516.52 Hz |
| Belt | l=2, n=1 | 5 | 829.30 Hz |
| Tetrahedron | l=3, n=1 | 7 | 1120.12 Hz |
| Sphere shell | l=0, n=1 | 1 | 1114.98 Hz |
| Cube | l=6, n=2 | 13 | 3046.96 Hz |
| Dodecahedron | l=10, n=2 | 21 | 4212.76 Hz |

In a perfect sphere, pitch does not choose a cube. The cube belongs to the l = 6 family, thirteen waves at one pitch. A cubic picture needs a drive that matches that symmetry. One speaker at a random spot usually makes a mixture.

Grains drift down a pressure-node acoustic potential, the dense-sand limit of a Gor'kov-style force. Time is sped up. Gravity, when switched on, drops the sand to the bottom.

The cube shown here is a cubic combination of the l = 6 family, second radial order, about 3047 Hz. That mode has a nodal sphere, and the cubic nodal curves lie on it. Face-on, those curves close into rounded square faces. The curves lie on a sphere, so they are not straight machined edges, and a tilted camera opens them into loops. Pressure is small near the centre of this high-degree wave, so some grains gather there. The lowest cubic family, about 2442 Hz, draws a square frame and a ring, which is why the preset does not use it. The first radial cubic order has no nodal sphere: sand on those sheets fills the volume and projects as spokes. The dodecahedron is the icosahedral combination of the l = 10 family, second radial order, about 4213 Hz. The degree-6 icosahedral pattern shares the cube pitch, but its nodes are round cells. Degree 10 closes those nodes into pentagonal cells on a sphere.

A fuller Gor'kov potential, including the air-velocity term for dense sand, was checked on the same modes. For this cubic field that term gathers grains into isolated traps instead of the nodal square, so the displayed drift stays on the pressure-node potential.

The camera fits the glass sphere to both the width and the height of the canvas, and it refits when the canvas, the window, or the orientation changes. A visitor who has orbited or zoomed keeps that view.

The page opens in the single-note mode, with natural tan sand. Color and music is a separate mode. In that mode the strongest pitch is folded by octaves into the sphere’s range and matched to the nearest pattern, then held long enough for sand to gather. Loudness, bass and beats change motion and glow. A built-in demo is generated in the page. A chosen file and the microphone stay on the device. The microphone is asked for only when that button is pressed, and it is never played through the speakers.

The sphere preset uses the radial pressure itself, so a previous pattern can spread into a full shell. A Cartesian sample of that radial field slowly pulled grains toward the grid axes.

## Checks

`node science/sand-sphere/sand-core.test.mjs`

`node science/sand-sphere/sand-audio.test.mjs`

Serve the repository root on port 8000, then `node science/sand-sphere/browser_check.cjs`. The browser check needs Playwright and a WebGL-capable Chromium.

The page reuses the pinned Three.js r160 and OrbitControls from Optics, plus `science/lab-core` pixel-ratio and evidence helpers. No analytics, no CDN.

## Limits

The sphere is an ideal cavity, not a measured glass vessel. Grain collisions and real settling times are omitted. Drawn grains are larger than sand. Browser frame rates are not phone-hardware measurements.
