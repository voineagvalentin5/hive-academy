import assert from 'node:assert/strict';
import {fresnelUnpolarized} from './underwater-optics.mjs';
let checks=0;
function eq(a,b,t=1e-12){assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=t,`${a} != ${b}`);checks++}
eq(fresnelUnpolarized(1).reflectance,((1-1.333)/(1+1.333))**2);
eq(fresnelUnpolarized(0).reflectance,1);
eq(fresnelUnpolarized(1,1.333,1).reflectance,fresnelUnpolarized(1).reflectance);
eq(fresnelUnpolarized(.5,1.333,1).reflectance,1);
eq(fresnelUnpolarized(0,1,1).reflectance,0);
for(let i=1;i<=20;i++){const a=fresnelUnpolarized(i/20),b=fresnelUnpolarized(a.cosTransmitted,1.333,1);eq(a.reflectance+b.transmittance,1);eq(a.reflectance,b.reflectance)}
console.log('Fresnel interface: '+checks+' assertions passed');
