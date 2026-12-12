import assert from 'node:assert/strict';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalReference} from './spherical-reference.mjs';
import {sphericalMomentum} from './spherical-momentum.mjs';
let count=0;const rows=[];const check=(v,m)=>{count++;assert(v,m)};
const g=9.80616,H=3000,R=6371220;
function budgets(r){check(Math.abs(r.massError)<2e-12,'mass conservation');check(r.maxRadial<1e-10,'tangency');check(r.minH>0&&r.lastCFL<=.35000000001,'positive CFL');}
for(const level of [2,3,4])for(const h of [H,1.1*H]){
 const mesh=sphericalMesh(level),m=sphericalMomentum({mesh,H,initial:()=>({h,velocity:[0,0,0]})}),r=m.advance(21600);budgets(r);check(r.maxSpeed<1e-10&&r.h.every(x=>Math.abs(x-h)<1e-9),'uniform rest');
}
for(const axis of [[0,0,1],[1,2,3]]){
 let prev=Infinity;
 for(const level of [2,3,4]){
 const mesh=sphericalMesh(level),ref=sphericalReference({axis}),m=sphericalMomentum({mesh,g:ref.g,omega:ref.omega,H:ref.H,axis,initial:r=>ref.at(r)}),r=m.advance(21600);budgets(r);
 let d=0,b=0;for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],q=ref.at(c.center);d+=c.area*(g*(r.h[i]-q.h)**2+q.h*q.velocity.reduce((s,x,j)=>s+(r.velocity[3*i+j]-x)**2,0));b+=c.area*(g*(q.h-ref.H)**2+q.h*q.velocity.reduce((s,x)=>s+x*x,0))}
 const error=Math.sqrt(d/b);rows.push({type:'balanced',axis,level,cells:mesh.cells.length,error,energy:r.energyChange,mass:r.massError,radial:r.maxRadial});check(error<prev,'balanced-flow refinement');prev=error;
 }
}
// Linear nonrotating degree-one spherical gravity wave, independent analytical solution.
// A/H=1e-4 limits nonlinear departure; initial field samples rather than exact cell averages.
let prev=Infinity;const A=.3,w=Math.sqrt(2*g*H)/R,T=Math.PI/(2*w);
for(const level of [2,3,4]){
 const mesh=sphericalMesh(level),m=sphericalMomentum({mesh,H,omega:0,initial:r=>({h:H+A*r[2],velocity:[0,0,0]})}),r=m.advance(T);budgets(r);let d=0,b=0;
 for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],z=c.center[2],v=c.center.map((x,j)=>-g*A/(w*R)*((j===2?1:0)-z*x)),h=H+A*z*Math.cos(w*T);d+=c.area*(g*(r.h[i]-h)**2+H*v.reduce((s,x,j)=>s+(r.velocity[3*i+j]-x)**2,0));b+=c.area*(g*A*A*z*z)}
 const error=Math.sqrt(d/b);rows.push({type:'gravity-wave',level,cells:mesh.cells.length,error,energy:r.energyChange,mass:r.massError,radial:r.maxRadial});check(error<prev,'gravity-wave refinement');prev=error;
}
console.log(JSON.stringify(rows,null,2));console.log('Spherical momentum passed',count,'assertions');
