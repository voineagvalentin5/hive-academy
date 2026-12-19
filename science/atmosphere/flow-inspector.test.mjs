import assert from 'node:assert/strict';
import {sphericalMesh} from './spherical-mesh.mjs';
import {flowSampler} from './flow-inspector.mjs';
import {sphericalReference} from './spherical-reference.mjs';
let checks=0;const check=(x,m)=>{checks++;assert(x,m)};
const ref=sphericalReference(),rows=[];
for(const level of [3,4,5]){
 const mesh=sphericalMesh(level),sampler=flowSampler(mesh),frame={h:Float64Array.from(mesh.cells,c=>ref.at(c.center).h),velocity:Float64Array.from(mesh.cells.flatMap(c=>ref.at(c.center).velocity))},rest={h:frame.h,velocity:new Float64Array(frame.velocity.length)};
 for(const r of [[1,0,0],[0,0,1],[0,1,0],[0,0,-1]]){const q=sampler.sample(frame,r),v=q.velocity;check(Math.abs(v.reduce((s,x,k)=>s+x*r[k],0))<1e-10,'tangent');const a=sampler.advance(r,rest,rest,600,q.cell);check(Math.hypot(...a.r.map((x,k)=>x-r[k]))<1e-14,'zero velocity');const p=sampler.inspect(frame,r,ref.omega,ref.axis);check(p.cell===sampler.nearest(r)&&p.h===frame.h[p.cell],'nearest cell inspector');}
 let r=[1,0,0],hint=sampler.nearest(r);for(let t=0;t<86400;t+=600){const q=sampler.advance(r,frame,frame,600,hint);r=q.r;hint=q.cell;check(Math.abs(Math.hypot(...r)-1)<1e-12,'sphere constraint');}const exact=ref.rotate([1,0,0],86400),err=Math.acos(Math.max(-1,Math.min(1,r.reduce((s,x,i)=>s+x*exact[i],0))));rows.push({level,errorRadians:err});check(err<.035,'solid rotation trajectory');
 const i=sampler.nearest([1,0,0]),q=sampler.inspect(rest,[1,0,0],0);check(q.direction===null&&q.speed===0,'undefined calm direction');
}
console.log(JSON.stringify({checks,rows},null,2));
