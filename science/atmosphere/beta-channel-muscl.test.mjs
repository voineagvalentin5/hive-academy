import assert from 'node:assert/strict';
import {betaChannel} from './beta-channel.mjs';
import {G} from './rotating-field.mjs';
const L=1e6,k=2*Math.PI/L,l=Math.PI/L,H=25,f=2*7.292115e-5*Math.sin(Math.PI/4),A=1e4;
const rows=[];let count=0;
function check(x,msg){count++;assert(x,msg)}
function project(a,r){let re=0,im=0;for(let j=0;j<a.n;j++)for(let i=0;i<a.n;i++){const x=(i+.5)*a.dx-L/2,y=(j+.5)*a.dx-L/2,p=j*a.n+i,w=r.eta[p]*Math.cos(l*y);re+=w*Math.cos(k*x);im+=w*Math.sin(k*x)}return {phase:Math.atan2(im,re),amp:Math.hypot(re,im)}}
for(const n of [32,64,96])for(const order of [1,2]){
 const a=betaChannel({n,H,order,initial:(x,y)=>({eta:f*A*Math.cos(k*x)*Math.cos(l*y)/G,u:A*l*Math.cos(k*x)*Math.sin(l*y),v:-A*k*Math.sin(k*x)*Math.cos(l*y)})});
 const start=project(a,a.diagnostics()),r=a.advance(86400),p=project(a,r),expected=-a.beta*k/(k*k+l*l+f*f/(G*H))*86400;
 const row={n,order,phase:p.phase,expected,amplitude:p.amp/start.amp,energyRetained:1+r.energyChange,mass:r.massError,momentum:r.momentumError,cfl:r.lastCFL};rows.push(row);
 check(Math.abs(r.massError)<2e-12,'mass');check(r.momentumError<1e-8,'momentum');check(r.minH>0&&r.lastCFL<=.35000000001,'positive CFL');check(p.phase<0,'propagation');
}
console.log(JSON.stringify(rows,null,2));
for(const n of [32,64,96]){const [a,b]=rows.filter(r=>r.n===n);check(b.amplitude>a.amplitude,'improved amplitude');check(b.energyRetained>a.energyRetained,'improved energy');}
check(rows.at(-1).amplitude>.9,'96 grid amplitude target');
for(const latitude of [-45,45]){
 const a=betaChannel({n:24,latitude,order:2,initial:()=>({eta:0,u:0,v:0})}),r=a.advance(7200);check(r.peakSpeed<1e-10&&r.eta.every(h=>Math.abs(h)<1e-10),'rest');
 const b=betaChannel({n:24,latitude,order:2,initial:(x,y)=>({eta:4*Math.cos(2*Math.PI*x/L)*Math.cos(l*y),u:.2,v:.1})}),q=b.advance(10800);check(Math.abs(q.massError)<2e-12&&q.momentumError<1e-8&&q.minH>0,'nonlinear budget');
}
console.log('MUSCL channel passed',count,'assertions');
