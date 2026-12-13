import assert from 'node:assert/strict';
import {twoLayerReference} from './two-layer-reference.mjs';
let checks=0;const check=(ok,m)=>{checks++;assert(ok,m)},rows=[];
for(const branch of ['internal','external'])for(const f of [0,1e-4]){
 let prev=Infinity;
 for(const n of [32,64,128]){
 const s=twoLayerReference({n,branch,f}),d=s.diagnostics(),a=s.exact(0),b=s.tendency(a),delta=.01,plus=s.exact(delta),minus=s.exact(-delta);
 const e=b.map((v,i)=>v-(plus[i]-minus[i])/(2*delta));
 check(Math.sqrt(s.energy(e)/s.energy(b))<1e-7,'exact discrete wave satisfies ODE');
 check(Math.abs(d.energyRate)<1e-10*d.energy,'semi-discrete energy conservation');
 check(s.internalSpeed<s.externalSpeed&&s.internalSpeed>0,'distinct physical modes');
 check(branch==='internal'?s.ratio<0:s.ratio>0,'mode polarization');
 const spatial=Math.abs(s.omega/s.continuousOmega-1);check(spatial<prev,'spatial dispersion convergence');prev=spatial;
 const period=2*Math.PI/s.omega,q=s.advance(period);check(q.energyNormError<.002,'one period discrete reference');check(Math.abs(q.energyDrift)<.002,'energy drift bound');check(Math.abs(q.massAnomaly1)<1e-6&&Math.abs(q.massAnomaly2)<1e-6,'separate layer mass conservation');
 rows.push({branch,f,n,externalSpeed:s.externalSpeed,internalSpeed:s.internalSpeed,period,spatialFrequencyError:spatial,energyNormError:q.energyNormError,energyDrift:q.energyDrift});
 }
}
for(const branch of ['internal','external']){
 const opts={n:32,branch},a=twoLayerReference(opts),b=twoLayerReference(opts),c=twoLayerReference(opts),period=2*Math.PI/a.omega,x=a.advance(period,{dt:a.dtMax}),y=b.advance(period,{dt:b.dtMax/2}),z=c.advance(period,{dt:c.dtMax/4});
 check(x.energyNormError>y.energyNormError*10&&y.energyNormError>z.energyNormError*10,'RK4 convergence');
}
const zero=twoLayerReference({amplitude:0});check(zero.advance(3600).state.every(v=>v===0),'zero equilibrium');assert.throws(()=>zero.advance(10,{dt:2*zero.dtMax}));checks++;assert.throws(()=>twoLayerReference({r:1.01}));checks++;
console.log(JSON.stringify({checks,rows},null,2));
