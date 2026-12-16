import assert from 'node:assert/strict';
import {cloudParcel,saturationPressure} from './cloud-parcel.mjs';
assert(Math.abs(saturationPressure(273.15)-611.2)<1e-8);
const a=cloudParcel(),b=cloudParcel({dz:5}),dry=cloudParcel({rh:.2,top:1000}),humid=cloudParcel({rh:1}),d=cloudParcel({radius:20});
assert(a.base>500&&a.base<1000);assert.equal(humid.base,0);assert.equal(dry.base,null);assert.equal(dry.end.LWP,0);assert.equal(dry.directTransmission,1);
assert(a.rows.every(r=>r.rh<=1+1e-10&&Math.abs(r.vapor+r.condensed-a.initialMixing)<1e-12&&r.lwc>=0));
assert(a.rows.every((r,i)=>!i||r.LWP>=a.rows[i-1].LWP));assert(a.end.tau>0);assert(Math.abs(d.end.tau/a.end.tau-.5)<1e-12);
assert(Math.abs(a.end.LWP/b.end.LWP-1)<.002);assert.equal(cloudParcel({retained:0}).end.tau,0);
assert(cloudParcel({rh:.45}).base>a.base);assert.throws(()=>cloudParcel({rh:1.2}));
console.log('Cloud parcel reference passed',a.base,a.end.LWP,a.end.tau);

// Exercise the full control envelope, including supercooled-liquid scenarios.
// Convergence is checked only for non-negligible optical columns.
let scenarios=0,maxRelative=0,maxAbsolute=0;
for(const T0 of [288.15,298.15,308.15])for(const rh of [.2,.35,.5,.75,.95,1])for(const top of [100,1500,3000,4000])for(const retained of [0,.35,1]){
 const options={T0,rh,top,retained},a=cloudParcel({...options,dz:20}),b=cloudParcel({...options,dz:5});scenarios++;
 assert.equal(a.end.z,top);
 for(let i=0;i<a.rows.length;i++){const r=a.rows[i];
  assert(Object.values(r).every(Number.isFinite));
  assert(r.rh>=0&&r.rh<=1+1e-10&&r.lwc>=0&&r.tau>=0);
  assert(Math.abs(r.vapor+r.condensed-a.initialMixing)<1e-12);
  if(i){assert(r.z>a.rows[i-1].z&&r.p<a.rows[i-1].p&&r.T<=a.rows[i-1].T+1e-9);assert(r.LWP>=a.rows[i-1].LWP);}
 }
 assert(a.directTransmission>=0&&a.directTransmission<=1);
 assert.equal(a.liquidOnly,a.end.T>=273.15);
 if(a.base===null||retained===0){assert.equal(a.end.LWP,0);assert.equal(a.directTransmission,1)}
 if(a.base!==null){const base=a.rows.find(r=>Math.abs(r.z-a.base)<1e-7);assert(base&&Math.abs(base.rh-1)<1e-9);}
 maxAbsolute=Math.max(maxAbsolute,Math.abs(a.end.LWP-b.end.LWP));
 if(b.end.LWP>.001)maxRelative=Math.max(maxRelative,Math.abs(a.end.LWP/b.end.LWP-1));
}
assert(maxRelative<.001);assert(maxAbsolute<.001);
console.log('Cloud parameter envelope',scenarios,'scenarios, max LWP relative refinement difference',maxRelative,'absolute kg/m²',maxAbsolute);
