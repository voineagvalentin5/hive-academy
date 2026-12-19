import assert from 'node:assert/strict';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalReference} from './spherical-reference.mjs';
import {sphericalMomentum} from './spherical-momentum.mjs';
const g=9.80616,H=3000,R=6371220,A=.3,w=Math.sqrt(2*g*H)/R,T=Math.PI/(2*w);let count=0;const rows=[];const check=(x,m)=>{count++;assert(x,m)};
function budgets(r){check(Math.abs(r.massError)<2e-12,'mass');check(r.maxRadial<1e-10,'tangency');check(r.minH>0&&r.lastCFL<=.35000000001,'positive CFL');check(Number.isFinite(r.relativeAxialMomentumDrift),'finite angular momentum audit')}
for(const level of [2,3,4]){
 const mesh=sphericalMesh(level);
 for(const axis of [[0,0,1],[1,2,3]])for(const order of [1,2]){
 const ref=sphericalReference({axis}),m=sphericalMomentum({mesh,g:ref.g,omega:ref.omega,H:ref.H,axis,order,initial:r=>ref.at(r)}),r=m.advance(21600);budgets(r);let d=0,b=0;
 for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],q=ref.at(c.center);d+=c.area*(g*(r.h[i]-q.h)**2+q.h*q.velocity.reduce((s,x,j)=>s+(r.velocity[3*i+j]-x)**2,0));b+=c.area*(g*(q.h-ref.H)**2+q.h*q.velocity.reduce((s,x)=>s+x*x,0))}
 rows.push({type:'balance',axis,level,order,error:Math.sqrt(d/b),energy:r.energyChange,mass:r.massError,axialDrift:r.relativeAxialMomentumDrift});
 }
 for(const order of [1,2]){
 const m=sphericalMomentum({mesh,H,omega:0,order,initial:r=>({h:H+A*r[2],velocity:[0,0,0]})}),r=m.advance(T);budgets(r);let d=0,b=0;
 for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],z=c.center[2],v=c.center.map((x,j)=>-g*A/(w*R)*((j===2?1:0)-z*x)),h=H+A*z*Math.cos(w*T);d+=c.area*(g*(r.h[i]-h)**2+H*v.reduce((s,x,j)=>s+(r.velocity[3*i+j]-x)**2,0));b+=c.area*g*A*A*z*z}
 rows.push({type:'gravity',level,order,error:Math.sqrt(d/b),energy:r.energyChange,mass:r.massError,axialDrift:r.relativeAxialMomentumDrift});
 }
 const r=sphericalMomentum({mesh,H,order:2,initial:()=>({h:1.1*H,velocity:[0,0,0]})}).advance(21600);budgets(r);check(r.maxSpeed<1e-10&&r.h.every(x=>Math.abs(x-1.1*H)<1e-9),'rest');check(Math.abs(r.relativeAxialMomentumDrift)<1e-12,'rest axial momentum');
}
console.log(JSON.stringify(rows,null,2));
for(const a of rows.filter(x=>x.order===1)){const b=rows.find(x=>x.order===2&&x.level===a.level&&x.type===a.type&&JSON.stringify(x.axis)===JSON.stringify(a.axis));check(b.error<a.error,'reconstruction error improvement');check(Math.abs(b.energy)<Math.abs(a.energy),'energy improvement')}
console.log('Spherical order-two comparison passed',count,'assertions');

// Independently evaluate absolute axial momentum for aligned solid rotation.
{const mesh=sphericalMesh(4),ref=sphericalReference(),m=sphericalMomentum({mesh,g:ref.g,omega:ref.omega,H:ref.H,initial:r=>ref.at(r)}),r=m.diagnostics();const exact=4*Math.PI*mesh.radius**2*(mesh.radius*ref.U+ref.omega*mesh.radius**2)*(2*ref.H/3-2*ref.B/15);check(Math.abs(r.absoluteAxialMomentum/exact-1)<.002,'analytical angular momentum integral');console.log('Axial momentum quadrature relative error',r.absoluteAxialMomentum/exact-1);}
