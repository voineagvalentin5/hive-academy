import {baroclinicReference} from './baroclinic-reference.mjs';
function verify(make){
 let checks=0,rows=[];const check=(x,m)=>{if(!x)throw Error(m);checks++};
 for(const f of [0,1e-4,-1e-4]){let prev=Infinity;for(const n of [32,64,128]){const s=make({n,f}),a=s.exact(0),b=s.tendency(a),p=s.exact(.01),m=s.exact(-.01),e=b.map((v,i)=>v-(p[i]-m[i])/.02);check(Math.sqrt(s.energy(e)/s.energy(b))<1e-7,"analytic tendency");const w=s.pressureVelocity(a);check(w.every((v,i)=>Math.abs(s.B*v-b[i])<1e-15),"adiabatic thermodynamic coupling");const q=s.advance(2*Math.PI/s.omega);check(q.energyNormError<1e-4,"mode accuracy");check(Math.abs(q.energyDrift)<1e-5,"energy");check(q.maxContinuityResidual<1e-14&&Math.abs(q.meanPressureVelocity)<1e-14,"closed column continuity");check(q.maxPVDrift<1e-14,"linear PV");const err=Math.abs(s.omega/s.continuousOmega-1);check(err<prev,"frequency refinement");prev=err;rows.push({n,f,c:s.c,frequencyError:err,energyNormError:q.energyNormError,energyDrift:q.energyDrift});}}
 for(const f of [1e-4,-1e-4]){const s=make({n:32,f,balanced:true});check(s.advance(86400).energyNormError<1e-12,"geostrophy");}
 const s=make({n:32}),a=s.exact(0),b=s.tendency(a),zero=make({n:32,amplitude:0});check(zero.advance(3600).state.every(x=>x===0),"rest");let rejected=false;try{make({dTdp:.01})}catch(e){rejected=true}check(rejected,"unstable reference rejected");return {checks,rows};
}
console.log(JSON.stringify(verify(baroclinicReference),null,2));
