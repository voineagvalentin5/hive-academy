import assert from 'node:assert/strict';
import {betaChannel} from './beta-channel.mjs';
import {G} from './rotating-field.mjs';
let assertions=0,maxMass=0,maxMomentum=0;const samples=[];
function check(x,msg){assertions++;assert(x,msg)}
function budgets(r){maxMass=Math.max(maxMass,Math.abs(r.massError));maxMomentum=Math.max(maxMomentum,r.momentumError);check(Math.abs(r.massError)<2e-12,'mass');check(r.momentumError<1e-8,'momentum ledger');check(r.minH>0&&r.lastCFL<=.35000000001,'CFL and positivity')}
for(const latitude of [-45,45])for(const betaScale of [0,1]){
 const a=betaChannel({n:24,latitude,betaScale,initial:()=>({eta:0,u:0,v:0})}),r=a.advance(7200);budgets(r);check(r.eta.every(x=>Math.abs(x)<1e-10)&&r.peakSpeed<1e-10,'rest');check(r.energy<1e-16,'rest energy');
 const b=betaChannel({n:24,latitude,betaScale,initial:(x,y)=>({eta:.5*Math.cos(2*Math.PI*x/1e6)*Math.cos(Math.PI*y/1e6),u:.2,v:.1})}),q=b.advance(10800);budgets(q);check(q.energyChange<0&&q.energyChange>-1,'dissipation');
}
// QG channel eigenmode psi=A cos(kx) cos(ly), zero normal flow at y=±L/2.
for(const n of [32,64,96])for(const betaScale of [0,1]){
 const L=1e6,k=2*Math.PI/L,l=Math.PI/L,H=25,f=2*7.292115e-5*Math.sin(Math.PI/4),A=1e4;
 const a=betaChannel({n,H,betaScale,initial:(x,y)=>({eta:f*A*Math.cos(k*x)*Math.cos(l*y)/G,u:A*l*Math.cos(k*x)*Math.sin(l*y),v:-A*k*Math.sin(k*x)*Math.cos(l*y)})});
 function project(r){let re=0,im=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i+.5)*a.dx-L/2,y=(j+.5)*a.dx-L/2,p=j*n+i,w=r.eta[p]*Math.cos(l*y);re+=w*Math.cos(k*x);im+=w*Math.sin(k*x)}return {phase:Math.atan2(im,re),amp:Math.hypot(re,im)}}
 const p0=project(a.diagnostics()),r=a.advance(86400),p=project(r),expected=-a.beta*k/(k*k+l*l+f*f/(G*H))*86400;budgets(r);samples.push({n,betaScale,phase:p.phase,expected,amplitude:p.amp/p0.amp,energy:r.energyChange});
}
console.log(JSON.stringify({assertions,maxMass,maxMomentum,samples},null,2));
// Do not claim phase accuracy merely from matching direction. Report fractional errors.
const pairs=samples.filter(x=>x.betaScale===1);
check(pairs.every(x=>x.phase<0),'westward phase');
check(samples.filter(x=>x.betaScale===0).every(x=>Math.abs(x.phase)<.02),'constant f control');
check(pairs[2].amplitude>pairs[0].amplitude,'refinement reduces diffusion');
console.log('Beta channel passed',assertions,'assertions');
