import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplifyPrimitive, quantize, meshopt, textureCompress, resample } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [src, out] = process.argv.slice(2);
const doc = await io.read(src);
// ratio, error (relative to mesh extent). Walkable surfaces (floor, tiers, steps), doors, glass, screen untouched.
const plan = process.env.NOSIMP ? [] : [
  [/^SEAT_Master$/, 0.30, 0.004],
  [/^SEAT_EndArm$/, 0.4, 0.004],
  [/^STATIC_MAT_Walnut$/, 0.35, 0.0006],
  [/^Clump_[ABC]$/, 0.35, 0.03],
  [/^STATIC_MAT_Ridge_\d$/, 0.3, 0.003],
  [/^Boulder_/, 0.5, 0.03],
  [/^STATIC_MAT_(Graphite|CeilingBacking|Brass|BrassPolished|Diffuser|InlayJoint|StoneWall)$/, 0.5, 0.0004],
  [/^STATIC_MAT_Ground$/, 0.4, 0.0015],
];
await doc.transform(dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), weld());
for (const mesh of doc.getRoot().listMeshes()) {
  const name = mesh.getName();
  const rule = plan.find(([re]) => re.test(name));
  if (!rule) continue;
  for (const p of mesh.listPrimitives()) {
    const before = p.getIndices().getCount() / 3;
    simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: rule[1], error: rule[2] });
    console.log(name, before, '->', p.getIndices().getCount() / 3);
  }
}
await doc.transform(
  prune({ keepLeaves: true, keepAttributes: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 85 }),
  quantize({ quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 12 }),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }),
);
await io.write(out, doc);
