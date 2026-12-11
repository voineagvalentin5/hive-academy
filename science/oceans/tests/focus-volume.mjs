import assert from 'node:assert/strict';
import {focusVolume,sampleFocus} from '../focus-volume.mjs';
import {spectralSea} from '../spectral-sea.mjs';
const sun=[.3,Math.sqrt(.75),.4],flat=()=>({height:0,dx:0,dz:0}),a=focusVolume({sample:flat,sun,n:24});
assert.deepEqual(a.depths,[4,12,24,48]);assert.deepEqual(focusVolume({sample:flat,sun,n:24,bedDepth:6}).depths,[4,6]);
const sea=spectralSea({n:64,wind:10,depth:1000}),calc=t=>{const f=sea.frame(t);return focusVolume({sample:(x,z)=>sea.sample(f,x,z,t,{renderTaper:true}),sun,n:24})},v=calc(0),b=calc(3);
let delta=0,count=0;for(let z=0;z<=60;z+=3)for(let x=-20;x<=20;x+=4){assert(Math.abs(sampleFocus(a,x,0,z)-1)<1e-6);const f=sampleFocus(v,x,0,z),g=sampleFocus(b,x,0,z);assert(f>=0&&f<=5);delta+=(f-g)**2;count++}
assert(v.slices.every(s=>s.rmsContrast>0));assert(Math.sqrt(delta/count)>.05);assert.equal(sampleFocus(v,0,0,60),1);assert.equal(sampleFocus(v,100,0,12),1);
console.log('Wave-focused volume',v.depths,'slice contrast',v.slices.map(s=>s.rmsContrast),'temporal RMS',Math.sqrt(delta/count));
