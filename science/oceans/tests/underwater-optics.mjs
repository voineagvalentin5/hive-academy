import assert from 'node:assert/strict';
import {opticalCoefficients,transmission,phaseHG,directScatter} from '../underwater-optics.mjs';
const c=opticalCoefficients(),T=transmission(30,c);assert(T[0]<T[1]&&T[1]<T[2]);assert.deepEqual(transmission(0,c),[1,1,1]);assert(transmission(30,opticalCoefficients(.16)).every((x,i)=>x<T[i]));
let max=0;for(const dy of [-.5,0,.6,.8,1])for(const depth of [6,30,100]){const L=Math.min(20,dy>0?depth/dy:20),a=directScatter({depth,distance:L,viewY:dy,sunY:.8,mu:.4}),ref=[0,0,0],N=4096;for(let j=0;j<N;j++){const t=(j+.5)*L/N;for(let i=0;i<3;i++)ref[i]+=Math.exp(-c.extinction[i]*(t+(depth-dy*t)/.8))*L/N*c.scattering[i]*phaseHG(.4)}max=Math.max(max,...ref.map((v,i)=>Math.abs(v-a[i])));assert(a.every(v=>v>=0&&Number.isFinite(v)))}
assert(max<1e-8);assert.deepEqual(directScatter({depth:10,distance:0,viewY:0,sunY:.8,mu:0}),[0,0,0]);assert.throws(()=>directScatter({depth:1,distance:2,viewY:1,sunY:.8,mu:0}));let norm=0;for(let i=0;i<16384;i++)norm+=phaseHG(-1+2*(i+.5)/16384)*4*Math.PI/16384;assert(Math.abs(norm-1)<1e-5);
console.log('RGB optical transport: analytic vs quadrature max error',max,'phase normalization',norm,'30m transmission',T);
