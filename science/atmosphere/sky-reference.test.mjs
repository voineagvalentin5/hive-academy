import assert from 'node:assert/strict';
import {skyReference,rayleighOD} from './sky-reference.mjs';
assert(rayleighOD(450)>rayleighOD(550)&&rayleighOD(550)>rayleighOD(650));assert(Math.abs(rayleighOD(550)-.097275)<1e-6);
const a=skyReference({sun:90,aod:0,n:128}),b=skyReference({sun:5,aod:0,n:128}),c=skyReference({z:50000,sun:25,aod:0,n:128});
assert(a.transmission.every((v,i)=>Math.abs(v-Math.exp(-a.verticalOD[i]))<.0001));assert(b.transmission.every((v,i)=>v<a.transmission[i]));
const L=a.sample(45,90);assert(L[2]>L[1]&&L[1]>L[0]);assert(c.sample(45,90).every((v,i)=>v<L[i]/100));
const haze=skyReference({sun:25,aod:.25,n:64}),clear=skyReference({sun:25,aod:0,n:64});assert(haze.transmission.every((v,i)=>v<clear.transmission[i]));
const p=skyReference({sun:25,aod:.05,n:64}),q=skyReference({sun:25,aod:.05,n:128});let err=0;for(const el of [0,10,45,90])for(const az of [0,45,90,180]){const x=p.sample(el,az),y=q.sample(el,az);assert(x.every(v=>Number.isFinite(v)&&v>=0));err=Math.max(err,...x.map((v,i)=>Math.abs(v-y[i])/Math.max(y[i],1e-8)))}assert(err<.025);assert.deepEqual(skyReference({z:86000}).sample(45,0),[0,0,0]);assert.throws(()=>skyReference({z:-1}));console.log('Sky reference convergence maximum relative difference',err,'zenith transmission',a.transmission,'low sun',b.transmission);
