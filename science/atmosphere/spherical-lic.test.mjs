import assert from 'node:assert/strict';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalReference} from './spherical-reference.mjs';
import {flowSampler} from './flow-inspector.mjs';
import {sphericalLIC} from './spherical-lic.mjs';
const mesh=sphericalMesh(3),ref=sphericalReference(),sampler=flowSampler(mesh),width=192,height=96,engine=sphericalLIC(mesh,sampler,{width,height}),frame={h:Float64Array.from(mesh.cells,c=>ref.at(c.center).h),velocity:Float64Array.from(mesh.cells.flatMap(c=>ref.at(c.center).velocity))};
let checks=0;const check=(x,m)=>{checks++;assert(x,m)};
const calm=engine.texture({...frame,velocity:new Float64Array(frame.velocity.length)}),a=engine.texture(frame,{minSpeed:.001,speedScale:ref.U}),b=engine.texture(frame,{minSpeed:.001,speedScale:ref.U}),reverse=engine.texture({...frame,velocity:Float64Array.from(frame.velocity,v=>-v)},{minSpeed:.001,speedScale:ref.U});
check(calm.active===0,'calm mask');check(calm.rgba.every((x,i)=>i%4!==3||x===0),'calm transparent');check(a.active>width*height*.98,'global coverage');check(a.rgba.every((x,i)=>x===b.rgba[i]),'deterministic RGBA');
let reversalError=0;for(let i=0;i<a.intensity.length;i++){check(Number.isFinite(a.intensity[i])&&a.intensity[i]>=0&&a.intensity[i]<=1,'bounded intensity');reversalError=Math.max(reversalError,Math.abs(a.intensity[i]-reverse.intensity[i]))}
check(reversalError<1e-6,'bidirectional LIC sign invariance');
let parallel=0,normal=0,rawParallel=0,rawNormal=0,n=0;
for(let y=height*3/8;y<height*5/8;y++)for(let x=0;x<width;x++){const i=y*width+x,j=y*width+(x+1)%width,k=i+width;parallel+=(a.intensity[i]-a.intensity[j])**2;normal+=(a.intensity[i]-a.intensity[k])**2;rawParallel+=(calm.intensity[i]-calm.intensity[j])**2;rawNormal+=(calm.intensity[i]-calm.intensity[k])**2;n++}
check(parallel<normal*.7,'zonal texture aligned with flow');check(parallel/normal<rawParallel/rawNormal,'alignment improvement over raw noise');check(engine.noise([-1,1e-12,0])-engine.noise([-1,-1e-12,0])<1e-8,'continuous seam noise');
console.log(JSON.stringify({checks,active:a.active,parallelRMS:Math.sqrt(parallel/n),crossFlowRMS:Math.sqrt(normal/n),anisotropy:parallel/normal,rawAnisotropy:rawParallel/rawNormal,reversalError},null,2));
