import assert from 'node:assert/strict';
import fs from 'node:fs';
import {decodeSnapshot,decodeBandedSnapshot} from '../snapshot-data.mjs';
import {streamline,relativeVorticity} from '../streamline-model.mjs';
const read=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f,import.meta.url),'utf8')),manifest=read('global-hd-manifest.json'),grid=await decodeBandedSnapshot(manifest,read);
assert.equal(grid.nx,720);assert.equal(grid.ny,321);assert.equal(grid.wet.length,154154);assert(grid.periodic);assert.deepEqual(grid.sample(0,-180),grid.sample(0,180));assert(grid.sample(0,180));assert.equal(grid.sample(85,180),null);
assert.throws(()=>decodeSnapshot({...manifest,data:''}),/payload size/);
await assert.rejects(()=>decodeBandedSnapshot({...manifest,bands:manifest.bands.slice(1)},read),/layout/);
await assert.rejects(()=>decodeBandedSnapshot(manifest,f=>{const p=read(f);return f===manifest.bands[0].file?{data:(p.data[0]==='A'?'B':'A')+p.data.slice(1)}:p}),/checksum/);
const coarse=decodeSnapshot(read('global-2015.json'));let both=0,delta=0,hdOnly=0;
for(let j=0;j<coarse.ny;j++)for(let i=0;i<coarse.nx;i++){const k=j*coarse.nx+i,l=2*j*grid.nx+2*i,a=coarse.arrays[0][k],b=coarse.arrays[1][k],c=grid.arrays[0][l],d=grid.arrays[1][l];if([a,b,c,d].every(Number.isFinite)){both++;delta+=(a-c)**2+(b-d)**2}else if(Number.isFinite(c)&&!Number.isFinite(a))hdOnly++}
assert(both>35000&&delta>0);const path=streamline(grid,0,180,{stepKm:40,steps:24});assert(path.length>10);assert(path.every(p=>grid.sample(p.lat,p.lon)));assert(Number.isFinite(relativeVorticity(grid,0,180)));
console.log('HD actual grid',grid.wet.length,'coincident wet nodes',both,'vector RMS difference',Math.sqrt(delta/both),'HD wet only at coincident nodes',hdOnly,'path length',path.length);
