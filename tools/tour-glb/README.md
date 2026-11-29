# Tour GLB pipeline (academy /tour/)

Source: Claude's walkable route export `hive_route.glb` (38.4 MB, 893,742 triangles, uncompressed).
Output: `tour/assets/hive_route.glb` (5.25 MB, 345,372 triangles, meshopt + quantized + WebP).

1. `blender -b --python decimate.py` (Blender 5.3; edit SRC/OUT at the top)
   - Merges coplanar faces everywhere except doors and walkable surfaces (exact, keeps UV islands).
   - Lossy collapse only on repeats and distant/organic parts: seats 28%, seat ends 35%, planting clumps 30%,
     ridges 25%, rocks 50%, ground 45%, walnut slats 33%, graphite/ceiling backing/diffusers/inlay 55%, brass/stone walls 70%.
   - Untouched: DOOR_* nodes and children, StoneFloor, StoneTier, StepDiffuser, Glass, GeoGlass, Screen, Soil, CharcoalStone.
2. `NOSIMP=1 node opt.mjs decimated.glb hive_route.glb` (needs @gltf-transform/{core,functions,extensions}@4, meshoptimizer, sharp)
   - dedup (materials kept separate so MAT_Ridge_0..3 keep their own haze colours), weld, prune,
     WebP textures (q85, sizes unchanged), quantize, EXT_meshopt_compression.
3. `node stats.mjs hive_route.glb` prints per-mesh and total triangles.

`route.json` is copied unchanged: walking, doors and collision come from it, not from the render mesh.
The viewer loads the GLB with three's MeshoptDecoder (`tour/vendor/jsm/libs/meshopt_decoder.module.js`).
