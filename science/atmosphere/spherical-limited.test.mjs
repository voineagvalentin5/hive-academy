import assert from 'node:assert/strict';
import {sphericalMesh,sphericalTransport} from './spherical-mesh.mjs';
import {sphericalReference} from './spherical-reference.mjs';
const rows=[];let count=0;const check=(v,m)=>{count++;assert(v,m)};
for(const axis of [[0,0,1],[0,1,0],[1,2,3]]){
 const ref=sphericalReference({axis}),T=3*86400;
 for(const level of [3,4,5]){
  const mesh=sphericalMesh(level),initial=r=>ref.tracer(r,0,{width:.5}),runs=[];
  for(const scheme of ['donor','limited']){
   const m=sphericalTransport({mesh,axis,U:ref.U,initial,scheme}),r=m.advance(T);let e=0,z=0;
   for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],q=ref.tracer(c.center,T,{width:.5});e+=c.area*(r.values[i]-q)**2;z+=c.area*q*q}
   const row={axis,level,scheme,error:Math.sqrt(e/z),peak:r.max,mass:r.massError,min:r.min};rows.push(row);runs.push(row);check(Math.abs(r.massError)<1e-12,'mass');check(r.min>=-1e-13&&r.max<=1+1e-12,'bounds');
  }
  check(runs[1].error<runs[0].error,'limited reconstruction improves error');
  if(level===5)check(runs[1].error<.2,'fine-grid accuracy target');
 }
 const mesh=sphericalMesh(3),r=sphericalTransport({mesh,axis,U:ref.U,initial:()=>1,scheme:'limited'}).advance(12*86400);
 check(r.values.every(x=>Math.abs(x-1)<1e-12),'constant preservation');
}
console.log(JSON.stringify(rows,null,2));console.log('Limited spherical transport passed',count,'assertions');
