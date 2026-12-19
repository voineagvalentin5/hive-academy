import assert from 'node:assert/strict';
import {twoLayerReference} from './two-layer-reference.mjs';
import {balancedState,linearPV,spectralReference} from './two-layer-balanced.mjs';
let checks=0;const check=(x,m)=>{checks++;assert(x,m)},max=a=>Math.max(...a.map(Math.abs)),diff=(a,b)=>a.map((x,i)=>x-b[i]),rows=[];
for(const n of [32,63,128])for(const f of [1e-4,-1e-4,0]){
 const opts={n,f,H1:3000,H2:5000,r:.86},s=twoLayerReference(opts);
 const ext=twoLayerReference({...opts,branch:'external',mode:3}),internal=twoLayerReference({...opts,branch:'internal',mode:2});
 const a=ext.exact(0),b=internal.exact(0),balance=f?balancedState(s,x=>2*Math.cos(2*Math.PI*x/s.length),x=>Math.sin(4*Math.PI*x/s.length)):new Float64Array(6*n);
 if(f){check(max(s.tendency(balance))<1e-15,'discrete geostrophic equilibrium');const stationary=twoLayerReference({...opts,initial:balance,reference:()=>balance}).advance(86400);check(stationary.energyNormError<1e-12,'stationary for one day');}
 const init=a.map((x,i)=>x+b[i]+balance[i]),ref=spectralReference(s,init),t=12345,expected=ext.exact(t).map((x,i)=>x+internal.exact(t)[i]+balance[i]);
 check(Math.sqrt(s.energy(diff(ref(0),init))/s.energy(init))<1e-12,'Fourier reconstruction');check(Math.sqrt(s.energy(diff(ref(t),expected))/s.energy(init))<1e-11,'independent traveling modes plus equilibrium');
 const initial=init.map((x,i)=>x+.01*Math.sin(i*1.731)+.003*Math.cos(i*.13)),exact=spectralReference(s,initial),p0=linearPV(s,initial),solver=twoLayerReference({...opts,initial,reference:exact}),coarse=twoLayerReference({...opts,initial,reference:exact}).advance(21600),q=solver.advance(21600,{dt:solver.dtMax/4});
 console.log('broadband timestep audit',JSON.stringify({n,f,coarseError:coarse.energyNormError,refinedError:q.energyNormError,coarseEnergy:coarse.energyDrift,refinedEnergy:q.energyDrift}));
 check(q.energyNormError<coarse.energyNormError/10,'broadband temporal refinement');
 check(q.energyNormError<.0005,'arbitrary broadband state vs exact semidiscrete evolution');check(Math.abs(q.energyDrift)<.001,'energy budget');check(max(diff(linearPV(s,q.state),p0))<1e-15,'layer linear PV invariant');
 check(Math.abs(s.energy(exact(21600))/s.energy(initial)-1)<1e-11,'spectral energy invariant');
 check(Math.abs(q.massAnomaly1-solver.dx*initial.slice(0,n).reduce((a,b)=>a+b,0))<1e-6,'upper mass');
 check(Math.abs(q.massAnomaly2-solver.dx*initial.slice(n,2*n).reduce((a,b)=>a+b,0))<1e-6,'lower mass');
 rows.push({n,f,energyNormError:q.energyNormError,energyDrift:q.energyDrift,maxPVDrift:max(diff(linearPV(s,q.state),p0))});
}
const s=twoLayerReference({n:32}),a=s.exact(0);check(twoLayerReference({n:32,initial:a}).diagnostics().energyNormError===null,'no invented exact reference');assert.throws(()=>twoLayerReference({n:32,initial:[0]}));checks++;assert.throws(()=>balancedState(twoLayerReference({f:0}),()=>0,()=>0));checks++;
console.log(JSON.stringify({checks,rows},null,2));
