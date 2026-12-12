import assert from 'node:assert/strict';
import {jetReference} from './jet-reference.mjs';
import {jetDiagnostics} from './jet-diagnostics.mjs';
import {sphericalMesh} from './spherical-mesh.mjs';
import {sphericalMomentum} from './spherical-momentum.mjs';
let checks=0;const check=(x,m)=>{checks++;assert(x,m)};
const ref=jetReference(),fine=jetReference({n:16384});
check(ref.speed(ref.mid)===80,'peak speed');check(ref.speed(ref.phi0)===0&&ref.speed(ref.phi1)===0,'compact jet');check(ref.height(Math.PI/2)>0,'positive depth');
let residual=0,mean=0,minPVGradient=Infinity,maxPVGradient=-Infinity,maxTableError=0;
for(let i=0;i<4096;i++){const p=-Math.PI/2+(i+.5)*Math.PI/4096,dp=.0002;mean+=ref.height(p)*Math.cos(p)*Math.PI/8192;residual=Math.max(residual,Math.abs((ref.height(p+dp)-ref.height(p-dp))/(2*dp)-ref.slope(p))*ref.g/ref.radius);maxTableError=Math.max(maxTableError,Math.abs(ref.height(p)-fine.height(p)));if(p>ref.phi0&&p<ref.phi1){const q=(ref.pv(p+1e-5)-ref.pv(p-1e-5))/2e-5;minPVGradient=Math.min(minPVGradient,q);maxPVGradient=Math.max(maxPVGradient,q)}}
check(Math.abs(mean/ref.H-1)<1e-6,'global mean');check(residual<1e-6,'gradient wind balance');check(maxTableError<.01,'quadrature convergence');check(minPVGradient<0&&maxPVGradient>0,'PV gradient reversal');
const rows=[];
for(const level of [3,4]){const mesh=sphericalMesh(level),diag=jetDiagnostics(mesh),control=sphericalMomentum({mesh,H:ref.H,order:2,initial:r=>ref.at(r,0)}),seeded=sphericalMomentum({mesh,H:ref.H,order:2,initial:r=>ref.at(r)}),a=control.diagnostics(),b=seeded.diagnostics();
 const q=diag(a);let e=0,z=0;for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],p=Math.asin(c.center[2]),v=ref.vorticity(p);e+=c.area*(q.zeta[i]-v)**2;z+=c.area*v*v}
 const zetaError=Math.sqrt(e/z);check(Number.isFinite(zetaError),'vorticity finite');check(Math.abs(q.netCirculation)<1e-3,'closed circulation');check(Math.abs(q.netDivergence)<1e-3,'closed divergence');
 function difference(a,b){let h=0,v=0,area=mesh.totalArea;for(let i=0;i<mesh.cells.length;i++){const w=mesh.cells[i].area;h+=w*(a.h[i]-b.h[i])**2;for(let j=0;j<3;j++)v+=w*(a.velocity[3*i+j]-b.velocity[3*i+j])**2}return {heightRMS:Math.sqrt(h/area),velocityRMS:Math.sqrt(v/area)}}
 rows.push({level,cells:mesh.cells.length,day:0,zetaError,...difference(a,b)});
 for(let day=1;day<= (level===3?3:2);day++){const a=control.advance(86400),b=seeded.advance(86400),qa=diag(a),qb=diag(b);for(const r of [a,b]){check(Math.abs(r.massError)<2e-12,'mass');check(r.minH>0&&r.maxRadial<1e-10,'positive/tangent');check(Number.isFinite(r.energyChange)&&Number.isFinite(r.relativeAxialMomentumDrift),'finite budgets')}
 rows.push({level,cells:mesh.cells.length,day,...difference(a,b),controlDrift:difference(control.diagnostics(),{h:Float64Array.from(mesh.cells,c=>ref.at(c.center,0).h),velocity:Float64Array.from(mesh.cells.flatMap(c=>ref.at(c.center,0).velocity))}),controlEnergy:a.energyChange,seededEnergy:b.energyChange,controlAxial:a.relativeAxialMomentumDrift,seededAxial:b.relativeAxialMomentumDrift,controlEnstrophy:qa.enstrophy/q.enstrophy-1,seededMaxVorticity:qb.maxZeta});
 }
}
check(rows.find(r=>r.level===4&&r.day===0).zetaError<rows[0].zetaError,'vorticity refinement');
console.log(JSON.stringify({checks,residual,mean,maxTableError,minPVGradient,maxPVGradient,rows},null,2));
