import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder});
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
const inst = new Map();
for (const n of root.listNodes()) { const m=n.getMesh(); if(!m) continue; const g=n.getExtension('EXT_mesh_gpu_instancing'); const c=g? g.getAttribute('TRANSLATION').getCount():1; inst.set(m,(inst.get(m)||0)+c); }
let tot=0; const rows=[];
for (const m of root.listMeshes()) { let t=0; for (const p of m.listPrimitives()) { const i=p.getIndices(); t+= (i?i.getCount():p.getAttribute('POSITION').getCount())/3; } const c=inst.get(m)||0; tot+=t*c; rows.push([m.getName(),t,c,t*c, m.listPrimitives().map(p=>p.getMaterial()?.getName()).join(',')]); }
rows.sort((a,b)=>b[3]-a[3]); for (const r of rows) console.log(r.join(' | '));
console.log('TOTAL tris', tot, 'meshes', rows.length, 'textures', root.listTextures().map(t=>t.getName()+':'+t.getMimeType()+':'+(t.getImage()?.byteLength)+':'+JSON.stringify(t.getSize())).join(' '));
