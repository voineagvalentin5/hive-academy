import assert from 'node:assert/strict';
import {regionalGrid} from '../coupled-region.mjs';
import {activeOcean} from '../active-model.mjs';
import {makeGrid} from '../velocity-grid.mjs';
import {density} from '../thermohaline-model.mjs';
import {referenceProfile,pressureFace} from '../hydrostatic-reference.mjs';
import {GRAVITY,RHO} from '../momentum-model.mjs';
const points=Array.from({length:5001},(_,z)=>[z,density(4+16*Math.exp(-z/300),35)]),profile=referenceProfile(points);
const configurations=[['flat',()=>4000],['slope',(a,b)=>3000+2000*(b+80)/80],['step1000',(a,b)=>b<-40?1000:4000],['step300',(a,b)=>b<-40?300:4000]];
function setup(depth){const grid=regionalGrid({nx:12,ny:8,relief:{sample:(a,b)=>[-depth(a,b)]}}),N=grid.cells.length,T=[new Float64Array(N),new Float64Array(N)],S=T.map(x=>new Float64Array(N).fill(35)),u=[0,1].map(()=>new Float64Array(grid.edges.length));for(let i=0;i<N;i++){const c=grid.cells[i];T[0][i]=10+(1-profile.mean(0,c.upper)/RHO)/.0002;T[1][i]=10+(1-profile.mean(c.upper,c.H)/RHO)/.0002}return {grid,opts:{initial:'data',initialData:{T,S,u},wind:0,mixDays:0}}}
for(const [label,depth] of configurations){const {grid,opts}=setup(depth),m=activeOcean(grid,{...opts,pressureReference:points});let elapsed=0;while(elapsed<432000-1e-7)elapsed+=m.step(432000-elapsed);const d=m.diagnostics();assert.equal(d.seconds,432000);assert(d.peakSpeed<1e-9);assert(d.maxEta<1e-9);assert(Math.abs(d.heatResidual)<1e-10&&Math.abs(d.saltResidual)<1e-10);assert(d.layerResidual.every(x=>Math.abs(x)<1e-12));console.log('Resting reference',label,d.peakSpeed,d.maxEta)}
const {grid,opts}=setup(configurations[3][1]),legacy=activeOcean(grid,opts);for(let i=0;i<12;i++)legacy.step(600);assert(legacy.diagnostics().peakSpeed>1e-4);
// A horizontal density perturbation must generate a nonzero force of correct sign.
const perturb=setup(()=>1000);for(let i=0;i<perturb.grid.cells.length;i++)if(perturb.grid.cells[i].lon>-40)perturb.opts.initialData.T[0][i]-=1;
const p=activeOcean(perturb.grid,{...perturb.opts,pressureReference:points,rotation:0,dragDays:0,shearDays:0});p.step(1);assert(p.diagnostics().peakSpeed>1e-9);const edge=perturb.grid.edges.findIndex(e=>e.axis===0&&perturb.grid.cells[e.a].lon<-40&&perturb.grid.cells[e.b].lon>-40);assert(p.diagnostics().u[0][edge]<0);
const col={top:[0,0],mid:[100,100],bottom:[500,500],a:[0,1],b:[0,0]};assert(Math.abs(pressureFace(col,0,1,0,GRAVITY,RHO,1000)+GRAVITY/RHO*.05)<1e-15);assert.throws(()=>pressureFace({...col,mid:[100,200],bottom:[150,500]},0,1,1,GRAVITY,RHO,1000),/overlap/);
assert.throws(()=>referenceProfile([[0,1025],[10,1024]]));assert.throws(()=>profile.mean(0,6000));
const g=regionalGrid({nx:8,ny:6}),N=g.cells.length,fill=x=>new Float64Array(N).fill(x),data={T:[fill(4),fill(12)],S:[fill(35),fill(35)],u:[0,1].map(()=>new Float64Array(g.edges.length))};
const o={initial:'data',initialData:data,wind:0,mixDays:0};assert.throws(()=>activeOcean(g,o),/Density inversion/);const m=activeOcean(g,{...o,convection:true}),d=m.diagnostics();assert.equal(d.convectiveEvents,g.wet);for(let i=0;i<N;i++)if(g.cells[i].wet){const c=g.cells[i],mean=(4*c.upper+12*c.deep)/c.H;assert(Math.abs(d.T[0][i]-mean)<1e-12&&Math.abs(d.T[1][i]-mean)<1e-12)}for(let i=0;i<24;i++)m.step(600);const e=m.diagnostics();assert(Math.abs(e.heatResidual)<1e-10&&Math.abs(e.saltResidual)<1e-10);assert(e.layerResidual.every(x=>Math.abs(x)<1e-12));assert.equal(activeOcean(g,{...o,initialData:{...data,T:[fill(12),fill(4)]},convection:true}).diagnostics().convectiveEvents,0);
const lons=Array.from({length:49},(_,i)=>280+i*80/48),lattice=makeGrid(lons.slice(1,48).flatMap(lon=>[10,13.4375].map(lat=>({lat,lon,z:1}))),['z']);assert(lattice.sample(10,lons[1])&&lattice.sample(10,lons[47]));assert.equal(lattice.sample(10,lons[1]-.01),null);assert.equal(lattice.sample(10,lons[47]+.01),null);console.log('Recovery: resting ocean, nonzero pressure, convection budgets and coordinate edges passed');
