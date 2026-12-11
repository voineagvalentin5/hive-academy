import assert from 'node:assert/strict';
import {regionalGrid} from '../coupled-region.mjs';
import {verticalGrid,multilayerOcean,convectiveColumn} from '../multilayer-model.mjs';
import {multilayerRequests,assembleMultilayer} from '../multilayer-initial.mjs';
import {density} from '../thermohaline-model.mjs';
import {referenceProfile} from '../hydrostatic-reference.mjs';
const points=Array.from({length:5001},(_,z)=>[z,density(4+16*Math.exp(-z/300),35)]),profile=referenceProfile(points);
for(const [label,depth] of [['slope',(a,b)=>3000+2000*(b+80)/80],['shelf',(a,b)=>b<-40?73:4000]]){
 const grid=regionalGrid({nx:8,ny:6,relief:{sample:(a,b)=>[-depth(a,b)]}}),z=verticalGrid(grid),T=Float64Array.from(z.h,(h,j)=>h?10+(1-profile.mean(z.depths[Math.floor(j/z.N)],z.depths[Math.floor(j/z.N)]+h)/1025)/.0002:0),S=new Float64Array(z.h.length).fill(35),u=new Float64Array(z.face.length);
 for(let i=0;i<z.N;i++)assert(Math.abs(z.h.filter((v,j)=>j%z.N===i).reduce((a,b)=>a+b,0)-grid.cells[i].H)<1e-9);
 const m=multilayerOcean(grid,{initialData:{T,S,u,tracerKind:'legacy'},pressureReference:points,convection:false,rotation:0,dragDays:0});let left=432000;while(left>1e-7)left-=m.step(left);const d=m.diagnostics();assert.equal(d.seconds,432000);assert(d.peakFaceSpeed<1e-10&&d.maxEta<1e-10);assert(Math.abs(d.volumeResidual)<1e-12&&Math.abs(d.heatResidual)<1e-10&&Math.abs(d.saltResidual)<1e-10);console.log('R6 resting',label,'wet levels',z.h.filter(x=>x>0).length,'speed',d.peakFaceSpeed);
}
const c=convectiveColumn([10,20,30,40],[12,16,8,4],[35,35,35,35],density);assert.equal(c.merges,1);assert.deepEqual(c.T,[44/3,44/3,8,4]);
const grid=regionalGrid({nx:8,ny:6,relief:{sample:()=>[-1000]}}),z=verticalGrid(grid,[0,100,300,1000]),T=new Float64Array(z.h.length).fill(12),S=new Float64Array(z.h.length).fill(35),u=Float64Array.from(z.face,(f,k)=>f?.02*Math.sin(k):0);
const m=multilayerOcean(grid,{depths:z.depths,initialData:{T,S,u,tracerKind:'legacy'},convection:false,rotation:0,dragDays:0});let left=86400;while(left>1e-7)left-=m.step(left);const d=m.diagnostics();assert(d.maxEta>0.01);assert(d.T.every(x=>Math.abs(x-12)<1e-10));assert(d.S.every(x=>Math.abs(x-35)<1e-10));assert(Math.abs(d.volumeResidual)<1e-12&&Math.abs(d.heatResidual)<1e-10&&Math.abs(d.saltResidual)<1e-10);
const req=multilayerRequests(grid,z.depths),source={time:'2024-01-01T00:00:00Z',source:{tracerKind:'CT_SA'},profiles:req.nodes.map(n=>({id:n.id,bins:[[0,100,15,35,.01,.02],[100,300,10,35.1,.02,.03],[300,1000,5,35.2,.03,.04]]}))};
const init=assembleMultilayer(grid,req,source);assert.equal(init.T[0],15);assert.equal(init.T[z.N],10);assert.equal(init.T[2*z.N],5);assert.throws(()=>assembleMultilayer(grid,req,{...source,profiles:source.profiles.slice(1)}),/Missing profile/);
const teos=multilayerOcean(grid,{depths:z.depths,eos:'teos-sigma0',initialData:init,mixing:true});for(let i=0;i<24;i++)teos.step(600);const e=teos.diagnostics();assert(Math.abs(e.heatResidual)<1e-10&&Math.abs(e.saltResidual)<1e-10);
assert.throws(()=>verticalGrid(grid,[0,999,1000]),/Thin partial/);assert.throws(()=>verticalGrid(grid,[0,100,900]),/cover seabed/);
console.log('R6 moving-water tracer preservation, CT/SA initialization, mixing, and fail-closed geometry passed',d.volumeResidual,d.heatResidual,d.saltResidual);
