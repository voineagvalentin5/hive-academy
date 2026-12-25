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
| Cube | l=4, n=2 | 9 | 2441.78 Hz |
| Dodecahedron | l=6, n=2 | 13 | 3046.96 Hz |

In a perfect sphere, pitch does not choose a cube. The l = 4 family shares one frequency. A cubic picture needs a drive that matches that symmetry. One speaker at a random spot usually makes a mixture.

Grains drift down a pressure-node acoustic potential, the dense-sand limit of a Gor'kov-style force. Time is sped up. Gravity, when switched on, drops the sand to the bottom.

## Checks

`node science/sand-sphere/sand-core.test.mjs`

The page reuses the pinned Three.js r160 and OrbitControls from Optics, plus `science/lab-core` pixel-ratio and evidence helpers. No analytics, no CDN.

## Limits

The sphere is an ideal cavity, not a measured glass vessel. Grain collisions and real settling times are omitted. Drawn grains are larger than sand. Browser frame rates are not phone-hardware measurements.
