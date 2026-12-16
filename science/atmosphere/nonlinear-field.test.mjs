import assert from 'node:assert/strict';
import {nonlinearField} from './nonlinear-field.mjs';
import {rotatingField,gaussianInitial} from './rotating-field.mjs';
let previous=Infinity;
for(const n of [21,41,81]){
 const initial=x=>({eta:.01*Math.cos(2*Math.PI*x/1e6),u:0,v:0}),a=nonlinearField({n,initial}),r=a.advance(3600),b=rotatingField({n:Math.min(n,65),initial});
 const k=2*Math.PI/1e6,w=Math.hypot(a.f,a.c*k);let err=0,norm=0;
 for(let i=0;i<n*n;i++){const x=(i%n)*a.dx-a.length/2,eta=.01*(a.f*a.f+(a.c*k)**2*Math.cos(w*3600))/(w*w)*Math.cos(k*x);err+=(r.eta[i]-eta)**2;norm+=eta**2}
 const rel=Math.sqrt(err/norm);assert(rel<previous*.65);previous=rel;assert(Math.abs(r.massError)<1e-11);assert(r.energyChange<0&&r.energyChange>-.25);assert(r.lastCFL<=.35+1e-12);assert(r.minH>0);assert(r.momentumError<1e-9);console.log('Nonlinear refinement',n,rel,r.massError,r.energyChange);
 if(n<=41){const exact=b.at(3600);assert(exact.eta.every((v,i)=>Math.abs(v-r.eta[i])<.002))}
}
for(const latitude of [-45,0,45]){
 const a=nonlinearField({n:21,latitude,initial:()=>({eta:0,u:1,v:2})}),r=a.advance(3600),c=Math.cos(a.f*3600),s=Math.sin(a.f*3600);
 assert(Math.abs(r.u[0]-c-2*s)<1e-11);assert(Math.abs(r.v[0]-2*c+s)<1e-11);assert(Math.abs(r.energyChange)<1e-11);assert(Math.abs(r.massError)<1e-11);
 const g=nonlinearField({n:41,latitude,H:25,initial:gaussianInitial(1e6,8e4,5)}),d=g.advance(10800);assert(d.minH>0&&d.lastCFL<=.35+1e-12);assert(Math.abs(d.massError)<1e-11);assert(d.energyChange<0&&d.energyChange>-1);
}
const still=nonlinearField({n:21,initial:()=>({eta:0,u:0,v:0})}).advance(3600);assert(still.eta.every(x=>x===0));assert(still.peakSpeed===0);assert.throws(()=>nonlinearField({initial:()=>({eta:-100,u:0,v:0})}));console.log('Nonlinear circulation reference passed');
