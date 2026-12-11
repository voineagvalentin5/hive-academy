import assert from 'node:assert/strict';
import {basin} from '../basin-model.mjs';
import {fft,waveSpectrum} from '../wave-spectrum.mjs';
let a=basin(49,.035,1,1),b=basin(49,.035,0,1);
for(let i=0;i<300;i++){a.sweep(20);b.sweep(20);if(a.field().residual<1e-6&&b.field().residual<1e-6)break}
let A=a.field(),B=b.field();assert(A.residual<1e-5);assert(B.residual<1e-5);assert(A.west/A.east>2);assert(Math.abs(B.west-B.east)<1e-4);assert.equal(basin(33,.035,1,0).field().max,0);
for(const n of [8,32,64]){
 const re=Float64Array.from({length:n},(_,i)=>Math.sin(i)),im=new Float64Array(n),copy=re.slice();fft(re,im);fft(re,im,true);
 assert(re.every((x,i)=>Math.abs(x-copy[i])<1e-10));assert(im.every(x=>Math.abs(x)<1e-10));
 for(const t of [0,1,12,120]){const f=waveSpectrum(n,100,10,.4).frame(t);assert(f.maxImag<1e-9);assert(Math.abs(f.mean)<1e-9);assert(f.rms>0);assert(f.dx.every(Number.isFinite));assert(f.dy.every(Number.isFinite))}
 assert.equal(waveSpectrum(n,100,0).frame(1).rms,0)
}
console.log('Numerical models passed',A.residual,A.west/A.east);

import {parseVelocity,makeGrid,advect,EARTH_RADIUS} from '../velocity-grid.mjs';
const csv=['time,depth,latitude,longitude,u,v','UTC,m,degrees_north,degrees_east,meter/sec,meter/sec',...[-2,0,2].flatMap(lat=>[0,90,180,270].map(lon=>`2014-09-26T00:00:00Z,15,${lat},${lon},1,0`))].join('\n');
const vg=parseVelocity(csv),point=advect(vg,0,359.999,1000);
assert(vg.periodic);assert.equal(vg.sample(0,359)[0],1);assert.equal(vg.sample(0,-1)[0],1);
assert(point.lon<.02);assert(Math.abs((point.lon+360-359.999)*Math.PI/180*EARTH_RADIUS-1000)<1e-5);
assert.equal(advect(vg,5,0,1000),null);assert.equal(advect(vg,0,0,1801),null);
const masked=parseVelocity(csv.replace('0,90,1,0','0,90,NaN,NaN'));assert.equal(masked.sample(-1,45),null);
assert.throws(()=>parseVelocity(csv.replace('meter/sec,meter/sec','knots,knots')));
assert.throws(()=>parseVelocity(csv+'\n2014-09-27T00:00:00Z,15,2,270,1,0'));
assert.throws(()=>parseVelocity(csv+'\n2014-09-26T00:00:00Z,15,2,270,1,0'));
const rg=makeGrid([-2,0].flatMap(lat=>[358,0].map(lon=>({lat,lon,z:lon===358?-4000:-3000}))),['z']);
assert.equal(rg.sample(-1,359)[0],-3500);assert.equal(rg.sample(-1,-1)[0],-3500);assert.equal(rg.sample(-1,180),null);
console.log('Velocity snapshot and relief grid regressions passed (synthetic fixtures only)');

import {vorticityModel} from '../vorticity-model.mjs';
const inv=vorticityModel(32,{beta:0,nu:0,drag:0,wind:0}),d0=inv.diagnostics(),jac=inv.jacobian(d0.psi,inv.z);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*(b?b[i]:1),0);
assert(Math.abs(dot(jac))<1e-10);assert(Math.abs(dot(jac,inv.z))<1e-10);assert(Math.abs(dot(jac,d0.psi))<1e-10);assert(d0.residual<1e-10);
for(let i=0;i<200;i++)inv.step();
const d1=inv.diagnostics();assert(Math.abs(d1.energy/d0.energy-1)<1e-5);assert(Math.abs(d1.enstrophy/d0.enstrophy-1)<1e-5);assert(Math.abs(d1.mean)<1e-10);assert(d1.lastCFL<=.25);
const ross=vorticityModel(32,{beta:1,nu:0,drag:0,wind:0,initial:'rossby'});
for(let i=0;i<100;i++)ross.step();
const rd=ross.diagnostics(),h=ross.h,k=2,l=1,omega=-Math.sin(k*h)/h/(4*(Math.sin(k*h/2)**2+Math.sin(l*h/2)**2)/h**2);
assert(Math.max(...ross.z.map((v,i)=>Math.abs(v-Math.cos(k*(i%32)*h+l*Math.floor(i/32)*h-omega*rd.time))))<1e-5);
const damp=vorticityModel(16,{beta:0,nu:.01,drag:.1,wind:0,initial:'rossby'}),da=damp.diagnostics();
for(let i=0;i<100;i++)damp.step();
const db=damp.diagnostics();assert(db.energy<da.energy);assert(db.enstrophy<da.enstrophy);
const forced=vorticityModel(16,{beta:1,wind:.08,initial:'rest'});
for(let i=0;i<20;i++)forced.step();
assert(forced.diagnostics().energy>0);assert(forced.diagnostics().residual<1e-10);
assert.throws(()=>vorticityModel(15));assert.throws(()=>forced.step(-1));
console.log('Vorticity conservation, Rossby dispersion, damping and forcing benchmarks passed');

import {thermohalineModel,density as thermoDensity} from '../thermohaline-model.mjs';
const closed=thermohalineModel({thermal:0,freshwater:0}),c0=closed.diagnostics();
for(let i=0;i<4000;i++)closed.step();const c1=closed.diagnostics();
assert(c0.q>0);assert(Math.abs(c1.heatResidual)<1e-8);assert(Math.abs(c1.saltResidual)<1e-8);
const baseline=thermohalineModel(),fresh=thermohalineModel({freshwater:1.5});
for(let i=0;i<2000;i++){baseline.step();fresh.step()}
const tb=baseline.diagnostics(),tf=fresh.diagnostics();
assert(tb.q>0);assert(tf.q<0);assert(Math.abs(tb.heatResidual)<1e-8);assert(Math.abs(tb.saltResidual)<1e-8);
assert(Math.abs(tf.heatResidual)<1e-8);assert(Math.abs(tf.saltResidual)<1e-8);
const uniform=thermohalineModel({thermal:0,freshwater:0,mixing:0,initialT:[10,10,10,10],initialS:[35,35,35,35]});uniform.step();
const tu=uniform.diagnostics();assert(tu.q===0);assert(tu.T.every(x=>x===10));assert(tu.S.every(x=>x===35));
assert(thermoDensity(5,35)>thermoDensity(20,35));assert(thermoDensity(10,36)>thermoDensity(10,34));
const rev=thermohalineModel({thermal:0,freshwater:0,initialT:[10,10,10,10],initialS:[36,34,35,35]});assert(rev.diagnostics().q<0);
const coarse=thermohalineModel(),fine=thermohalineModel(),refined=thermohalineModel();
for(let i=0;i<100;i++)coarse.step(.1);
for(let i=0;i<200;i++)fine.step(.05);
for(let i=0;i<400;i++)refined.step(.025);
const errC=Math.abs(coarse.diagnostics().q-refined.diagnostics().q),errF=Math.abs(fine.diagnostics().q-refined.diagnostics().q);
assert(errF<errC);assert(errC/errF>3);assert.throws(()=>uniform.step(0));
console.log('Thermohaline budgets and reversal passed:',{baseline:tb.q,fresh:tf.q,heatResidual:tb.heatResidual,saltResidual:tb.saltResidual,refinementRatio:errC/errF});

import {stations,stationPhysics,seabedHeight} from '../immersion-model.mjs';
assert.equal(stations.length,6);
for(let i=0;i<stations.length;i++){
 const p=stationPhysics(i);assert.equal(p.depth,stations[i].depth);assert(p.pressure>0);assert(p.irradiance>=0&&p.irradiance<=1);
 if(i){const q=stationPhysics(i-1);assert(p.pressure>q.pressure);assert(p.irradiance<q.irradiance)}
}
assert.equal(stationPhysics(0).irradiance,1);
assert(Math.abs(stationPhysics(5).pressure-80.515855)<.01);
assert(stationPhysics(1,'polar').temperature<stationPhysics(1,'tropical').temperature);
assert(seabedHeight(15,0,true)>seabedHeight(0,0,true));
assert.throws(()=>stationPhysics(6));
console.log('Immersive station reference physics passed');

import {regionalGrid,coupledRegion} from '../coupled-region.mjs';
const regionGrid=regionalGrid({nx:16,ny:12});
assert(regionGrid.wet<regionGrid.cells.length);
assert(regionGrid.edges.every(e=>regionGrid.cells[e.a].wet&&regionGrid.cells[e.b].wet));
const ocean=coupledRegion(regionGrid,{restorationDays:0}),o0=ocean.diagnostics();
assert(o0.maxSv>0);
for(let i=0;i<1000;i++)ocean.step();
const o1=ocean.diagnostics();
assert(o1.maxImbalance<1e-12);assert(Math.abs(o1.heatResidual)<1e-10);assert(Math.abs(o1.saltResidual)<1e-10);
const motionless=coupledRegion(regionGrid,{initial:'uniform',restorationDays:0,mixingDays:0});motionless.step();
assert.equal(motionless.diagnostics().maxSv,0);assert.equal(motionless.diagnostics().maxVerticalSv,0);
const coupledForced=coupledRegion(regionGrid,{freshening:.3});
for(let i=0;i<500;i++)coupledForced.step();
const of=coupledForced.diagnostics();
assert(Math.abs(of.heatResidual)<1e-10);assert(Math.abs(of.saltResidual)<1e-10);assert(of.lastCFL<=.35+1e-12);
const rl=[0,20,40,60,80].flatMap(lat=>[-100,-80,-60,-40,-20,0,20].map(lon=>({lat,lon,z:lon===-40?1000:-3000})));
const vl=rl.map(p=>({lat:p.lat,lon:p.lon,u:p.lon===-40?NaN:.2,v:p.lon===-40?NaN:.1}));
const imported=regionalGrid({nx:12,ny:8,relief:makeGrid(rl,['z']),velocity:makeGrid(vl,['u','v'])});
assert(imported.sourceRelief&&imported.sourceVelocity);assert(imported.wet<imported.cells.length);
assert(imported.velocityEdges>0&&imported.velocityEdges<imported.edges.length);
assert(imported.edges.every(e=>imported.cells[e.a].wet&&imported.cells[e.b].wet));
const fixed=coupledRegion(imported,{initial:'uniform',coupling:0,velocityScale:1,mixingDays:0,restorationDays:0});
const fixed0=fixed.diagnostics();assert(fixed0.maxSv>0);assert(fixed0.maxImbalance<1e-12);
for(let i=0;i<100;i++)fixed.step();
const fixed1=fixed.diagnostics();
assert(fixed1.T.every((x,i)=>!fixed1.V[i]||Math.abs(x-10)<1e-10));assert(fixed1.S.every((x,i)=>!fixed1.V[i]||Math.abs(x-35)<1e-10));
assert(Math.abs(fixed1.heatResidual)<1e-10);assert(Math.abs(fixed1.saltResidual)<1e-10);
assert.throws(()=>fixed.step(-1));
console.log('Coupled regional conservation and source-grid masking passed:',{wet:regionGrid.wet,edges:regionGrid.edges.length,closedDays:o1.time,heatResidual:o1.heatResidual,saltResidual:o1.saltResidual,importedFaces:imported.velocityEdges});

import {momentumModel,GRAVITY} from '../momentum-model.mjs';
{

const mg=regionalGrid({nx:16,ny:12});
const pulse=momentumModel(mg,{windEast:0,dragDays:0,initial:'pulse'}),p0=pulse.diagnostics();
for(let i=0;i<1000;i++)pulse.step(150);
const p1=pulse.diagnostics();
assert(Math.abs(p1.massResidual)<1e-12);assert(Math.abs(p1.energyResidual/p0.energy)<1e-5);assert(p1.peakSpeed>0);assert(p1.lastDt<=p1.stableDt);
const lake=momentumModel(mg,{windEast:0,dragDays:0,initial:'uniform'});
for(let i=0;i<100;i++)lake.step();
assert.equal(lake.diagnostics().peakSpeed,0);assert.equal(lake.diagnostics().maxEta,.2);
const windModel=momentumModel(mg,{windEast:.1,dragDays:2});
for(let i=0;i<500;i++)windModel.step();
const wm=windModel.diagnostics();
assert(wm.peakSpeed>0);assert(wm.windWork>0);assert(wm.dragLoss>0);
assert(Math.abs(wm.energyResidual)/wm.windWork<1e-5);assert(Math.abs(wm.massResidual)<1e-12);
const initSnapshot=momentumModel(imported,{initial:'snapshot',windEast:0,dragDays:0});
assert(initSnapshot.diagnostics().peakSpeed>0);
assert(imported.edges.every(e=>imported.cells[e.a].wet&&imported.cells[e.b].wet));
assert.throws(()=>pulse.step(0));
// Two-cell analytical linear gravity oscillator; independently derived discrete frequency.
const length=100000,H=1000,A=length**2;
const twoGrid={nx:2,ny:1,cells:[{i:0,j:0,lat:0,H,wet:true,area:A},{i:1,j:0,lat:0,H,wet:true,area:A}],edges:[{a:0,b:1,axis:0,width:length,distance:length}]};
const osc=momentumModel(twoGrid,{rotation:0,dragDays:0,windEast:0,initial:'snapshot'});
// A nonzero initial face velocity produces eta difference with frequency sqrt(2gH)/L.
twoGrid.edges[0].observed=1;
const oscillator=momentumModel(twoGrid,{rotation:0,dragDays:0,windEast:0,initial:'snapshot',velocityScale:1});
const freq=Math.sqrt(2*GRAVITY*H)/length;
for(let i=0;i<100;i++)oscillator.step(20);
const os=oscillator.diagnostics(),expected=Math.cos(freq*os.seconds);
assert(Math.abs(os.u[0]-expected)<1e-6);assert(Math.abs(os.massResidual)<1e-12);
assert(Math.abs(os.eta[1]-H/length*Math.sin(freq*os.seconds)/freq)<1e-6);
console.log('Rotating momentum regression:',{energyRelative:p1.energyResidual/p0.energy,meanSeaLevelResidual:p1.massResidual,forcedBudgetRelative:wm.energyResidual/wm.windWork,oscillatorError:Math.abs(os.u[0]-expected)});

}

import {unifiedOcean} from '../unified-model.mjs';
{
 const ug=regionalGrid({nx:16,ny:12});
 const uniformFlow=unifiedOcean(ug,{windEast:0,dragDays:0,densityFeedback:0,initial:'pulse',tracers:'uniform'});
 for(let i=0;i<500;i++)uniformFlow.step();
 const a=uniformFlow.diagnostics();
 assert(a.T.every((x,i)=>!ug.cells[i].wet||Math.abs(x-10)<1e-10));
 assert(a.S.every((x,i)=>!ug.cells[i].wet||Math.abs(x-35)<1e-10));
 assert(Math.abs(a.volumeResidual)<1e-12);assert(Math.abs(a.heatResidual)<1e-10);assert(Math.abs(a.saltResidual)<1e-10);
 const active=unifiedOcean(ug,{windEast:0,dragDays:0,densityFeedback:.1,initial:'rest'});
 const passive=unifiedOcean(ug,{windEast:0,dragDays:0,densityFeedback:0,initial:'rest'});
 for(let i=0;i<500;i++){active.step();passive.step()}
 const b=active.diagnostics(),c=passive.diagnostics();
 assert(b.peakSpeed>0);assert.equal(c.peakSpeed,0);assert(b.densityWork>0);
 assert(Math.abs(b.energyResidual)/b.densityWork<1e-5);assert(Math.abs(b.heatResidual)<1e-10);assert(Math.abs(b.saltResidual)<1e-10);assert(Math.abs(b.volumeResidual)<1e-12);assert(b.lastCFL<=.2);
 const driven=unifiedOcean(imported,{initial:'snapshot',restoreDays:30,freshening:.5,windEast:.1});
 for(let i=0;i<300;i++)driven.step();
 const d=driven.diagnostics();
 assert(d.peakSpeed>0);assert(d.saltInput<0);assert(Math.abs(d.saltResidual)<1e-10);assert(Math.abs(d.heatResidual)<1e-10);assert(Math.abs(d.volumeResidual)<1e-12);
 assert.throws(()=>driven.step(-1));
 console.log('Unified momentum/tracer regression:',{hours:b.seconds/3600,speed:b.peakSpeed,volume:b.volumeResidual,heat:b.heatResidual,salt:b.saltResidual,mechanicalRelative:b.energyResidual/b.densityWork});
}

import {stratifiedOcean} from '../stratified-model.mjs';
{
 const sg=regionalGrid({nx:16,ny:12}),m=stratifiedOcean(sg,{wind:0,dragDays:0,shearDays:0,mixDays:0});
 for(let i=0;i<1000;i++)m.step();
 const d=m.diagnostics();assert(d.peakShear>0);assert(d.layerResidual.every(x=>Math.abs(x)<1e-12));assert(Math.abs(d.heatResidual)<1e-10);assert(Math.abs(d.saltResidual)<1e-10);assert(Math.abs(d.energyResidual/d.energy0)<1e-5);assert(d.lastCFL<=.2);
 const rest=stratifiedOcean(sg,{wind:0,dragDays:0,shearDays:0,mixDays:0,initial:'uniform'});rest.step();assert.equal(rest.diagnostics().peakSpeed,0);
 const forced=stratifiedOcean(imported,{wind:.1,dragDays:2,shearDays:2,mixDays:1,initial:'rest'});
 for(let i=0;i<500;i++)forced.step();
 const fd=forced.diagnostics();assert(fd.work>0);assert(fd.loss>0);assert(Math.abs(fd.energyResidual/fd.work)<1e-5);assert(Math.abs(fd.heatResidual)<1e-10);assert(Math.abs(fd.saltResidual)<1e-10);assert(fd.layerResidual.every(x=>Math.abs(x)<1e-12));
 // Independent two-cell modal solution: d'' = -M d, d is right minus left thickness.
 const L=100000,H1=200,H2=1000,area=L*L,g=9.80665,gp=g*2/1025;
 const two={nx:2,ny:1,cells:[0,1].map(i=>({i,j:0,lat:0,wet:true,area,H:H1+H2,upper:H1,deep:H2})),edges:[{a:0,b:1,axis:0,width:L,distance:L}]};
 const wave=stratifiedOcean(two,{jump:2,rotation:0,wind:0,dragDays:0,shearDays:0,mixDays:0,initial:'internal',amplitude:5});
 const a=wave.diagnostics(),x=a.h[0][1]-a.h[0][0],y=a.h[1][1]-a.h[1][0],k=2/(L*L),aa=k*H1*g,bb=aa,cc=k*H2*g,dd=k*H2*(g+gp);
 const disc=Math.sqrt((aa-dd)**2+4*bb*cc),fast=(aa+dd+disc)/2,slow=(aa+dd-disc)/2;
 const px=((aa-slow)*x+bb*y)/disc,py=(cc*x+(dd-slow)*y)/disc;
 for(let i=0;i<2000;i++)wave.step(30);
 const b=wave.diagnostics(),cf=Math.cos(Math.sqrt(fast)*b.seconds),cs=Math.cos(Math.sqrt(slow)*b.seconds);
 const err=Math.max(Math.abs(b.h[0][1]-b.h[0][0]-(px*cf+(x-px)*cs)),Math.abs(b.h[1][1]-b.h[1][0]-(py*cf+(y-py)*cs)));
 assert(err<1e-6);assert(slow>0&&slow<fast);assert(Math.abs(b.energyResidual/b.energy0)<1e-5);assert.throws(()=>wave.step(0));
 console.log('Stratified regression:',{hours:d.seconds/3600,relativeEnergy:d.energyResidual/d.energy0,layerResidual:d.layerResidual,heat:d.heatResidual,salt:d.saltResidual,modalError:err,internalSpeed:Math.sqrt(slow/k),externalSpeed:Math.sqrt(fast/k)});
}

import {activeOcean} from '../active-model.mjs';
{
 const g=regionalGrid({nx:12,ny:8}),opts={wind:0,dragDays:0,shearDays:0,mixDays:0,initial:'rest'};
 const a=activeOcean(g,opts),b=activeOcean(g,{...opts,active:false,nonlinear:false});
 for(let i=0;i<500;i++){a.step();b.step()}
 const d=a.diagnostics(),p=b.diagnostics();
 assert(d.peakSpeed>0);assert.equal(p.peakSpeed,0);assert(d.layerResidual.every(x=>Math.abs(x)<1e-12));
 assert(Math.abs(d.heatResidual)<1e-10);assert(Math.abs(d.saltResidual)<1e-10);
 assert(Math.abs(d.energyResidual/d.activeWork)<1e-5);assert(d.lastCFL<=.2);assert(Math.abs(d.nonlinearWork)>0);
 const rest=activeOcean(g,{...opts,initial:'uniform'});for(let i=0;i<10;i++)rest.step();assert.equal(rest.diagnostics().peakSpeed,0);
 const mix=activeOcean(g,{...opts,mixDays:1}),r0=mix.diagnostics();for(let i=0;i<500;i++)mix.step();const r1=mix.diagnostics();
 assert(Math.max(...r1.reduced)<Math.max(...r0.reduced));assert(Math.abs(r1.heatResidual)<1e-10);assert(Math.abs(r1.saltResidual)<1e-10);
 const linear=activeOcean(g,{...opts,initial:'internal',active:false,nonlinear:false}),reference=stratifiedOcean(g,{...opts,initial:'internal'});
 for(let i=0;i<100;i++){linear.step(30);reference.step(30)}
 const l=linear.diagnostics(),r=reference.diagnostics();
 assert(l.eta.every((x,i)=>Math.abs(x-r.eta[i])<1e-12));assert(l.u.every((a,j)=>a.every((x,i)=>Math.abs(x-r.u[j][i])<1e-12)));
 const coarse=activeOcean(g,opts),fine=activeOcean(g,opts),ref=activeOcean(g,opts);
 for(let i=0;i<100;i++)coarse.step(80);
 for(let i=0;i<200;i++)fine.step(40);
 for(let i=0;i<400;i++)ref.step(20);
 const refd=ref.diagnostics();
 const diff=m=>Math.max(...m.diagnostics().u.map((a,j)=>Math.max(...a.map((v,i)=>Math.abs(v-refd.u[j][i])))));
 const ec=diff(coarse),ef=diff(fine);assert(ef<ec);assert(ec/ef>5);
 assert.throws(()=>a.step(0));
 console.log('Active stratification regression:',{hours:d.seconds/3600,speed:d.peakSpeed,heat:d.heatResidual,salt:d.saltResidual,layerResidual:d.layerResidual,referenceEnergyRelative:d.energyResidual/d.activeWork,mixingReducedGravity:[Math.max(...r0.reduced),Math.max(...r1.reduced)],refinementRatio:ec/ef});
}

import {parseBenchmark,benchmark,captureSnapshot,template as benchTemplate} from '../benchmark-model.mjs';
{
 const time='2024-01-01T00:00:00Z',csv=[benchTemplate,'a,'+time+',20,-60,15,1,0,20,35','b,'+time+',20,-60,500,,,4,35','a,2024-01-02T00:00:00Z,20,-60,15,1,0,,','c,'+time+',80,-60,15,1,0,,'].join('\n');
 const rows=parseBenchmark(csv),snap={source:'synthetic',origin:'fixture',start:time,time,seconds:0,options:{},nx:1,ny:1,b:{west:-80,east:0,south:10,north:65},cells:[{wet:true,H:1200,h:[200,1000],u:[0,0],v:[1,0],T:[22,4],S:[34,35]}]};
 const r=benchmark(snap,rows);
 assert.equal(r.metrics.n,2);assert.equal(r.metrics.groups,2);assert.equal(r.excluded.time,1);assert.equal(r.excluded.spaceOrDepth,1);
 assert(Math.abs(r.metrics.velocity.vectorRMSE-Math.SQRT2)<1e-12);assert.equal(r.metrics.velocity.directionMAE,90);
 assert(Math.abs(r.metrics.velocity.skillVsZero+1)<1e-12);assert(Math.abs(r.metrics.temperature.rmse-Math.SQRT2)<1e-12);assert.equal(r.metrics.temperature.bias,1);assert.equal(r.metrics.salinity.bias,-.5);
 assert.throws(()=>benchmark(snap,rows,{kind:'observation',source:'test',heldOut:true}));
 const geographic={...snap,source:'imported'};assert.throws(()=>benchmark(geographic,rows,{kind:'observation',source:'test'}));
 const paired=benchmark({...geographic,seconds:3600,time:'2024-01-01T01:00:00Z'},rows,{kind:'estimate',source:'fixture',heldOut:true,baseline:geographic});
 assert.equal(paired.persistence.model.n,2);assert.equal(paired.persistence.baseline.velocity.vectorRMSE,paired.persistence.model.velocity.vectorRMSE);
 assert.throws(()=>benchmark(geographic,rows,{baseline:{...geographic,seconds:1}}));assert.throws(()=>parseBenchmark(csv+'\n'+csv.split('\n')[1]));assert.throws(()=>parseBenchmark(csv.replace(',1,0,20,35',',1,,20,35')));
 const g=regionalGrid({nx:12,ny:8}),m=activeOcean(g,{wind:0}),d=m.diagnostics(),captured=captureSnapshot(g,d,{source:'synthetic',start:time}),c=captured.cells.find(x=>x.wet);
 const fixture=parseBenchmark([benchTemplate,['f',time,c.lat,c.lon,15,c.u[0]+.1,c.v[0],c.T[0]+1,c.S[0]-.2].join(',')].join('\n'));
 const check=benchmark(captured,fixture);assert.equal(check.metrics.n,1);assert(Math.abs(check.metrics.velocity.vectorRMSE-.1)<1e-12);assert(Math.abs(check.metrics.temperature.rmse-1)<1e-12);assert(Math.abs(check.metrics.salinity.rmse-.2)<1e-12);
 console.log('V18 benchmark matching, baseline, provenance and known-offset metrics passed');
}

import {oceanGeometry,fieldValue,cellReading} from '../digital-ocean-model.mjs';
{
 const g=regionalGrid({nx:12,ny:8}),m=activeOcean(g,{wind:0}),d=m.diagnostics(),i=g.cells.findIndex(c=>c.wet),raw=Array.from(d.interface);
 const rows=oceanGeometry(g,d),r=rows[i];
 assert.equal(rows.length,g.cells.length);assert(r.upper.visible&&r.lower.visible);assert(r.upper.top>r.upper.bottom);assert(r.lower.top>r.lower.bottom);
 assert(Math.abs(r.rawTop-d.eta[i]*20/2200)<1e-12);
 assert(Math.abs(r.rawInterface-(-g.cells[i].upper+20*d.interface[i])/2200)<1e-12);
 const exploded=oceanGeometry(g,d,{spacing:1})[i];assert(Math.abs(exploded.upper.bottom-r.upper.bottom-1)<1e-12);assert.equal(exploded.lower.top,r.lower.top);
 const lower=oceanGeometry(g,d,{mode:'lower'});assert(lower.filter(x=>x.wet).every(x=>!x.upper.visible&&x.lower.visible));
 const terrain=oceanGeometry(g,d,{mode:'terrain'});assert(terrain.filter(x=>x.wet).every(x=>!x.upper.visible&&!x.lower.visible));
 const cut=oceanGeometry(g,d,{cut:.5});assert(cut.every((x,k)=>x.visible===((g.cells[k].j+.5)/g.ny<=.5)));
 const reading=cellReading(g,d,i);assert.equal(reading.interfaceDepth,d.h[0][i]);assert.equal(reading.layers[1].temperature,d.T[1][i]);assert.equal(reading.depth,d.h[0][i]+d.h[1][i]);assert.equal(cellReading(g,d,-1),null);
 for(const field of ['temperature','salinity','density','speed','interface']){const a=fieldValue(d,i,0,field);assert(a.fraction>=0&&a.fraction<=1);assert(Number.isFinite(a.value))}
 assert(raw.every((x,k)=>x===d.interface[k]));assert.throws(()=>oceanGeometry(g,d,{spacing:-1}));
 console.log('V19 visualization transforms and shared cell readings passed');
}

import {parseInitial,prepareInitial,initialHeader} from '../initial-data.mjs';
import {parseForcing,forcingSeries,forcingHeader} from '../forcing-data.mjs';
{
 const g=regionalGrid({nx:12,ny:8}),start='2024-01-01T00:00:00Z';
 const csv=[initialHeader,...[0,1].flatMap(l=>[0,20,40,60,80].flatMap(lat=>[-100,-80,-60,-40,-20,0,20].map(lon=>[start,lat,lon,l,l?4:20,l?35.2:34.8,l?.02:.1,0].join(','))))].join('\n');
 const initial=prepareInitial(g,parseInitial(csv)),m=activeOcean(g,{initial:'data',initialData:initial,wind:0});
 const a=m.diagnostics();assert(a.T[0].every((x,i)=>!g.cells[i].wet||Math.abs(x-20)<1e-12));assert(a.T[1].every((x,i)=>!g.cells[i].wet||Math.abs(x-4)<1e-12));assert(a.u[0].some(x=>Math.abs(x-.1)<1e-12));assert.equal(initial.time,start);
 assert.throws(()=>activeOcean(g,{initial:'data'}));assert.throws(()=>parseInitial(csv+'\n'+csv.split('\n')[1]));
 const forcing=forcingSeries(parseForcing([forcingHeader,start+',0,0,100,0.001','2024-01-01T01:00:00Z,0.1,0.02,200,0.002'].join('\n')),start);
 assert.equal(forcing.duration,3600);assert(Math.abs(forcing.sample(1800)[0]-.05)<1e-12);assert.throws(()=>forcing.sample(3601));
 const forced=activeOcean(g,{initial:'data',initialData:initial,forcing});let left=3600;while(left>1e-7)left-=forced.step(left);const d=forced.diagnostics();
 assert.equal(d.seconds,3600);assert(d.heatInput>0&&d.saltInput<0);assert(Math.abs(d.heatResidual)<1e-10);assert(Math.abs(d.saltResidual)<1e-10);assert(d.layerResidual.every(x=>Math.abs(x)<1e-12));assert.throws(()=>forced.step(1));
 console.log('V20–21 initialization and forcing:',{heatInput:d.heatInput,saltInput:d.saltInput,heatResidual:d.heatResidual,saltResidual:d.saltResidual});
}

import {linearOperator,applyOperator} from '../momentum-gpu.mjs';
import {spatialStudy} from '../spatial-benchmark.mjs';
{
 const rows=spatialStudy();assert(rows.slice(1).every(r=>r.order>1.8&&r.order<2.2));assert(rows.every(r=>Math.abs(r.massResidual)<1e-12));
 const g=regionalGrid({nx:24,ny:16}),opts={initial:'pulse',windEast:.06,windNorth:.02,rotation:1,dragDays:5},op=linearOperator(g,opts),ref=momentumModel(g,opts),state=Float64Array.from(op.initial),b=ref.tendency(state.slice(0,op.N),state.slice(op.N)),a=applyOperator(op,state),expected=[...b.dh,...b.dv];
 assert(a.every((v,i)=>Math.abs(v-expected[i])<1e-9));assert.equal(op.offset.length,op.n+1);assert(op.indices.every(i=>i<op.n));
 console.log('V22 spatial order:',rows.map(r=>r.order),'V23 operator max error:',Math.max(...a.map((x,i)=>Math.abs(x-expected[i]))));
}

import {requestProfiles,assembleInitial,layerMean} from '../preprocess-data.mjs';
import {parseRelief} from '../relief-data.mjs';
import {regionalForcing} from '../forcing-preprocess.mjs';
{
 const relief=['latitude,longitude,z','degrees_north,degrees_east,m',...[0,20,40,60,80].flatMap(lat=>[260,280,300,320,340,0,20].map(lon=>[lat,lon,lon===320?1000:-3000].join(',')))].join('\n');
 const request=requestProfiles(relief,{nx:24,ny:16}),profiles={time:'2024-01-01T00:00:00Z',profiles:request.nodes.filter(p=>p.layers).map(p=>({id:p.id,bins:[[0,200,20,34.8,.1,0],[200,3000,4,35.2,.02,0]]}))};
 assert.equal(request.requested,request.wet+request.faces);
 const result=assembleInitial(relief,request,profiles);assert(result.ok);assert.equal(result.wet,320);assert.equal(result.faces,588);
 const g=regionalGrid({nx:24,ny:16,relief:makeGrid(parseRelief(relief),['z'])}),initial=prepareInitial(g,parseInitial(result.csv));
 assert(initial.T[0].every((x,i)=>!g.cells[i].wet||x===20));assert(initial.u[0].some(x=>Math.abs(x-.1)<1e-12));
 const mean=layerMean([[0,100,20,35,.1,0],[100,300,10,36,.2,0]],50,200);
 assert(Math.abs(mean[0]-40/3)<1e-12);assert(Math.abs(mean[2]-1/6)<1e-12);
 assert.throws(()=>layerMean([[0,100,20,35,.1,0],[110,300,10,36,.2,0]],0,200));
 assert.throws(()=>layerMean([[0,100,20,35,.1,0],[100,300,null,36,.2,0]],0,200));
 const missing=assembleInitial(relief,request,{...profiles,profiles:profiles.profiles.slice(1)});assert(!missing.ok);assert.equal(missing.failed,1);
 const masked=makeGrid([{lat:0,lon:0,z:1},{lat:0,lon:1,z:NaN},{lat:1,lon:0,z:NaN},{lat:1,lon:1,z:NaN}],['z']);assert.equal(masked.sample(0,0)[0],1);assert.equal(masked.sample(.1,.1),null);
 const samples=[0,1].flatMap(h=>[1,3].map(area=>({time:'2024-01-01T0'+h+':00:00Z',latitude:30,area,oceanFraction:1,east:.1*area,north:0,shortwave:200,longwave:-50,sensible:-20,latent:-30,precip:.00002,evaporation:-.00001})));
 const a=parseForcing(regionalForcing(samples));assert(Math.abs(a[0].v[0]-.25)<1e-12);assert.equal(a[0].v[2],100);assert(Math.abs(a[0].v[3]-.000864)<1e-12);
 assert.throws(()=>regionalForcing(samples.map(r=>({...r,east:null}))));
 console.log('V25 preprocessor: complete coverage',result.requested,'nodes; missing profile rejected; forcing units verified');
}

import {pairedSkill} from '../validation-skill.mjs';
{
 const pair=(id,a,b)=>({obs:{id,u:0,v:0,T:10,S:null},model:{u:a,v:0,T:11,S:35},prior:{u:b,v:0,T:12,S:35}});
 const rows=[...Array.from({length:10},()=>pair('a',1,2)),pair('b',3,2)];
 const r=pairedSkill(rows);assert.equal(r.n,11);assert.equal(r.platforms,2);assert(Math.abs(r.sampleWeighted.skill-(1-19/44))<1e-12);assert.equal(r.platformWeighted.skill,-.25);assert.equal(r.interval,null);
 assert.equal(pairedSkill(rows,'temperature').sampleWeighted.skill,.75);assert.equal(pairedSkill(rows,'salinity').n,0);
 const many=Array.from({length:6},(_,i)=>pair(String(i),1,2));const c=pairedSkill(many);assert.equal(c.interval.low,.75);assert.equal(c.interval.high,.75);assert.equal(c.interval.replicates,1000);
 assert.equal(pairedSkill([pair('a',1,0)]).sampleWeighted.skill,null);
 assert.equal(pairedSkill([{...pair('a',1,2),prior:null}]).n,0);
 console.log('V26 paired skill and whole-platform uncertainty verified');
}

import {streamline,streamlineSet,relativeVorticity} from '../streamline-model.mjs';
{
 const rows=[];for(let la=-4;la<=4;la++)for(let lo=-4;lo<=4;lo++)rows.push({lat:la,lon:lo,u:.5,v:0});
 const g={...makeGrid(rows,['u','v']),wet:rows};
 const p=streamline(g,0,0,{stepKm:20,steps:8});
 assert.equal(p.length,17);assert(p.every(x=>Math.abs(x.lat)<1e-12));assert(p.at(-1).lon>0&&p.at(-1).lon<2);assert(p[0].lon>358&&p[0].lon<360);
 assert(Math.abs(relativeVorticity(g,0,0))<1e-15);
 const vortex=rows.map(r=>({...r,u:-.1*r.lat,v:.1*r.lon})),vg={...makeGrid(vortex,['u','v']),wet:vortex};
 const expected=.1*(1+Math.cos(Math.PI/180))/(6371000*Math.PI/180);
 assert(Math.abs(relativeVorticity(vg,0,0)-expected)<1e-12);
 const arc=streamline(vg,1,0,{stepKm:8,steps:12});assert(arc.length>20);assert(arc.at(-1).lon>359);
 const masked=rows.map(r=>({...r,u:r.lon===1?NaN:r.u,v:r.lon===1?NaN:r.v})),mg={...makeGrid(masked,['u','v']),wet:masked.filter(x=>Number.isFinite(x.u))};
 assert(streamline(mg,0,0,{stepKm:20,steps:8}).every(x=>x.lon===0||x.lon>358));
 assert.equal(relativeVorticity(mg,0,0),null);assert.equal(streamline(g,0,10).length,0);
 const a=streamlineSet(g,{limit:15,seed:42}),b=streamlineSet(g,{limit:15,seed:42});assert.deepEqual(a,b);assert(a.length>0&&a.length<=15);
 console.log('Globe flow: analytical direction, vorticity, masks and deterministic seeding verified');
}

import {decodeSnapshot} from '../snapshot-data.mjs';
import {readFileSync as readSnapshotFile} from 'node:fs';
{
 const p=JSON.parse(readSnapshotFile(new URL('../data/north-atlantic-2015.json',import.meta.url),'utf8')),g=decodeSnapshot(p);
 assert.equal(g.wet.length,2601);assert.equal(g.nx,51);assert.equal(g.ny,51);assert.equal(g.depth,0);assert.equal(g.time,'2015-01-02T00:00:00Z');
 const speeds=g.wet.map(x=>Math.hypot(x.u,x.v));assert(Math.abs(Math.max(...speeds)-2.087454071351032)<1e-12);
 assert(g.sample(35,-55).every(Number.isFinite));assert.equal(g.sample(25,-55),null);
 assert.throws(()=>decodeSnapshot({...p,wet:2600}));assert.throws(()=>decodeSnapshot({...p,data:p.data.slice(0,-4)}));
 console.log('Historical globe snapshot: verified metadata, 2601 valid source nodes and packed speed range');
}

import {makeLIC} from '../lic-model.mjs';
{
 const grid={nx:5,ny:5,dx:1,dy:1,periodic:false,lat0:-2,lon0:0,u:new Float64Array(25).fill(.5),v:new Float64Array(25)},opt={width:128,height:128,steps:12};
 const a=makeLIC(grid,opt),b=makeLIC(grid,opt);assert.equal(a.wet,16384);assert.deepEqual(a.tex,b.tex);assert(Math.abs(a.mean-.5)<.02);
 const value=(t,k)=>(t[k*4]===203?1:-1)*t[k*4+3];let x=0,y=0;for(let j=20;j<108;j++)for(let i=20;i<108;i++){const k=j*128+i;x+=(value(a.tex,k)-value(a.tex,k+1))**2;y+=(value(a.tex,k)-value(a.tex,k+128))**2}assert(y/x>3);
 const masked={...grid,u:grid.u.slice()};masked.u[12]=NaN;const c=makeLIC(masked,opt);assert(c.wet<a.wet);assert.equal(c.tex[(64*128+64)*4+3],0);
 assert.equal(makeLIC({...grid,u:new Float64Array(25)},opt).wet,0);
 const global=decodeSnapshot(JSON.parse(readSnapshotFile(new URL('../data/global-2015.json',import.meta.url),'utf8')));
 assert.equal(global.wet.length,38097);assert.equal(global.nx,360);assert.equal(global.ny,161);assert(global.periodic);assert.equal(global.sample(85,0),null);
 const eq=global.sample(0,180);assert(eq&&eq.every(Number.isFinite));assert.deepEqual(global.sample(0,-180),eq);
 console.log('LIC direction/masking and global historical source verified; transverse/parallel roughness',y/x);
}
