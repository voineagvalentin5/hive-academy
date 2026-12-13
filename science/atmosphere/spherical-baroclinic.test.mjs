import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalBaroclinic} from './spherical-baroclinic.mjs';
function verify(meshFactory,make){
 let checks=0,rows=[];const check=(ok,m)=>{if(!ok)throw Error(m);checks++};
 // Continuous nonrotating degree-one spherical harmonic standing wave.
 let previous=Infinity;for(const level of [2,3,4,5]){const mesh=meshFactory(level),s=make({mesh,omega:0,initial:r=>({temperature:.2*r[2],velocity:[0,0,0]})}),w=Math.sqrt(2)*s.speed/mesh.radius,t=Math.PI/(2*w),d0=s.diagnostics(),d=(()=>{let q,remaining=t;while(remaining>0){const h=Math.min(86400,remaining);q=s.advance(h,{dt:s.dtMax/2});remaining-=h;}return q})(),ref=new Float64Array(4*s.N);
 for(let i=0;i<s.N;i++){const r=mesh.cells[i].center;ref[i]=.2*r[2]*Math.cos(w*t);for(let k=0;k<3;k++)ref[s.N+3*i+k]=-s.A*.2*((k===2?1:0)-r[2]*r[k])/mesh.radius*Math.sin(w*t)/w;}
 const err=Math.sqrt(s.energy(d.state.map((x,i)=>x-ref[i]))/d0.energy);check(err<previous,"continuous spherical wave refinement");previous=err;check(Math.abs(d.energyDrift)<1e-5,"wave energy");check(Math.abs(d.meanTemperature-d0.meanTemperature)<1e-12,"global thermal anomaly integral");check(Math.abs(d.meanPressureVelocity)<1e-13&&d.maxContinuityResidual<1e-13,"pressure continuity");check(d.maxRadial<1e-10,"tangency");rows.push({level,cells:s.N,quarterPeriod:t,error:err,energyDrift:d.energyDrift});}
 for(const axis of [[0,0,1],[1,2,3]]){const mesh=meshFactory(3),s=make({mesh,axis,initial:r=>({temperature:.1*r[0],velocity:[-r[1],r[0],0]})}),a=s.diagnostics(),b=s.tendency(a.state);check(Math.abs(s.energyRate(a.state))<1e-11*a.energy,"semidiscrete energy");const d=s.advance(21600);check(d.maxWindDifference>0&&d.maxTemperature>0,"coupled evolution");check(Math.abs(d.energyDrift)<1e-5,"rotating energy");check(d.maxRadial<1e-10,"rotating tangent");const divergence=s.op.div(a.velocityDifference);for(let i=0;i<s.N;i++){const w=divergence[i]*(-s.dp/2);if(Math.abs(s.B*w-b[i])>1e-12)throw Error("adiabatic feedback");}checks++;rows.push({axis,energyDrift:d.energyDrift,maxWindDifference:d.maxWindDifference,maxTemperature:d.maxTemperature});}
 const rest=make({mesh:meshFactory(2)});check(rest.advance(21600).state.every(x=>x===0),"rest equilibrium");return {checks,rows};
}
console.log(JSON.stringify(verify(sphericalMesh,sphericalBaroclinic),null,2));
