import assert from 'node:assert/strict';
import {rotatingField,gaussianInitial,G} from './rotating-field.mjs';
const L=1e6,H=100,A=.5,k=2*Math.PI/L,n=25;
let checks=0,maxEnergy=0,maxMean=0,maxPV=0,maxMode=0;
for(const latitude of [-45,0,45])for(const n of [17,25,41]){
 const a=rotatingField({n,length:L,H,latitude,initial:gaussianInitial(L,80000,A)}),z=a.at(0);
 for(const t of [-21600,0,3600,10800,21600,43200]){const b=a.at(t);maxEnergy=Math.max(maxEnergy,Math.abs(b.energy/z.energy-1));maxMean=Math.max(maxMean,Math.abs(b.mean-z.mean));maxPV=Math.max(maxPV,b.pvError);assert(b.imaginary<1e-11);checks++}
}
for(const latitude of [-45,0,45]){
 const a=rotatingField({n,length:L,H,latitude,initial:x=>({u:0,v:0,eta:A*Math.cos(k*x)})}),w=Math.hypot(a.f,a.c*k);
 for(const t of [0,1800,7200,21600]){const b=a.at(t);for(let i=0;i<n*n;i++){const x=(i%n)*a.dx-L/2,s=Math.sin(k*x),c=Math.cos(k*x),u=G*k*A/w*Math.sin(w*t)*s,v=-a.f*G*k*A/(w*w)*(1-Math.cos(w*t))*s,eta=A*(a.f*a.f+(a.c*k)**2*Math.cos(w*t))/(w*w)*c;maxMode=Math.max(maxMode,Math.abs(b.u[i]-u),Math.abs(b.v[i]-v),Math.abs(b.eta[i]-eta));checks+=3}}
}
const f=rotatingField({n,initial:()=>({u:1,v:2,eta:.1})}),r=f.at(1234);assert(Math.abs(r.u[0]-(Math.cos(f.f*1234)+2*Math.sin(f.f*1234)))<1e-11);assert(Math.abs(r.eta[0]-.1)<1e-11);
const geo=rotatingField({n,length:L,H,latitude:45,initial:x=>({u:0,v:-G*k*A/f.f*Math.sin(k*x),eta:A*Math.cos(k*x)})}),g0=geo.at(0),g1=geo.at(43200);assert(Math.max(...g0.eta.map((v,i)=>Math.abs(v-g1.eta[i])))<1e-11);assert(Math.max(...g0.v.map((v,i)=>Math.abs(v-g1.v[i])))<1e-11);
assert(maxEnergy<1e-11);assert(maxMean<1e-11);assert(maxPV<1e-15);assert(maxMode<1e-10);assert.throws(()=>rotatingField({n:32,initial:()=>({u:0,v:0,eta:0})}));console.log('Rotating field reference',checks,'sample checks', {maxEnergy,maxMean,maxPV,maxMode});
