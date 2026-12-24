# Earth pictures

Shared by the Academy's globes through `science/lab-core/earth.mjs`. Rebuild them with `tools/earth/build_textures.py`.

| File | What it is | Source |
|---|---|---|
| `blue-marble-relief-4k.webp`, `-2k.webp` | The Earth's surface with land relief and the sea floor, 4096 × 2048 and 2048 × 1024 | NASA Blue Marble Next Generation with topography and bathymetry ([NASA Visible Earth](https://visibleearth.nasa.gov/collection/1484/blue-marble)), public domain, taken from the PyPI package `basemap-data` 2.0.0. South of 55° S the sea floor is filled in from the ETOPO heights, because the picture has a dark patch there. |
| `relief-normal.webp` | Slopes of the land, for shading | NOAA ETOPO 2022, half-degree samples already in `science/earth/data/ocean/` ([doi:10.25921/fd45-gt74](https://doi.org/10.25921/fd45-gt74)), public domain |
| `water.webp` | White where there is water, so that only water shines | Worked out from the two sources above |

NASA and NOAA do not endorse Hive Academy. The pictures are for looking at: no lesson reads a number from them.
