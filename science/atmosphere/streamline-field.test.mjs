import assert from 'node:assert/strict';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalReference} from './spherical-reference.mjs';
import {flowSampler} from './flow-inspector.mjs';
import {streamlineField} from './streamline-field.mjs';
import {jetDiagnostics} from './jet-diagnostics.mjs';
let checks=0;const check=(x,m)=>{checks++;assert(x,m)},rows=[];
for(const axis of [[0,0,1],[1,2,3]]){let prev=Infinity;
for(const level of [3,4,5]){
 const mesh=sphericalMesh(level),ref=sphericalReference({axis}),sampler=flowSampler(mesh),engine=streamlineField(mesh,sampler),frame={h:Float64Array.from(mesh.cells,c=>ref.at(c.center).h),velocity:Float64Array.from(mesh.cells.flatMap(c=>ref.at(c.center).velocity))},rest={h:frame.h,velocity:new Float64Array(frame.velocity.length)},diagnostics=jetDiagnostics(mesh),q=diagnostics(frame,ref.omega,ref.axis),zero=diagnostics(rest,ref.omega,ref.axis);let e=0,b=0,d=0;
 for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],mu=c.center.reduce((s,x,k)=>s+x*ref.axis[k],0),exact=2*ref.U*mu/mesh.radius;e+=c.area*(q.zeta[i]-exact)**2;b+=c.area*exact**2;d+=c.area*q.divergence[i]**2;check(Math.abs(zero.pv[i]-2*ref.omega*mu/frame.h[i])<1e-19,'rest PV axis');check(zero.zeta[i]===0&&zero.divergence[i]===0,'rest diagnostics')}
 const err=Math.sqrt(e/b);check(err<prev,'vorticity refinement');prev=err;check(Math.abs(q.netCirculation)<.01&&Math.abs(q.netDivergence)<.01,'shared edge cancellation');
 const seed=[1,0,0],points=engine.trace(frame,seed,{steps:28,minSpeed:.001}),calm=engine.trace(rest,seed);check(points.length===29&&calm.length===1,'trace calm stop');
 let maxLatitudeDrift=0;const mu0=seed.reduce((s,x,k)=>s+x*ref.axis[k],0);for(const p of points){check(Math.abs(Math.hypot(...p.r)-1)<1e-12,'sphere constraint');maxLatitudeDrift=Math.max(maxLatitudeDrift,Math.abs(p.r.reduce((s,x,k)=>s+x*ref.axis[k],0)-mu0))}
 check(maxLatitudeDrift<.025,'streamline follows solid rotation');rows.push({axis,level,vorticityError:err,normalizedDivergence:Math.sqrt(d/b),maxLatitudeDrift});
}}
console.log(JSON.stringify({checks,rows},null,2));
