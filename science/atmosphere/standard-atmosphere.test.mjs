import assert from 'node:assert/strict';
import {atmosphere,profile,levels,EARTH} from './standard-atmosphere.mjs';
const ref=[[0,288.15,101325],[11000,216.65,22632.06],[20000,216.65,5474.889],[32000,228.65,868.0187],[47000,270.65,110.9063],[51000,270.65,66.93887],[71000,214.65,3.95642],[84852,186.946,.37338]];
for(const [H,T,p] of ref){const z=H===84852?85999.95:H*EARTH/(EARTH-H),a=atmosphere(z);assert(Math.abs(a.T-T)<.002);assert(Math.abs(a.p/p-1)<.0003);if(H>0&&H<84852){const x=atmosphere(z-.001),y=atmosphere(z+.001);assert(Math.abs(x.T-y.T)<.0001);assert(Math.abs(x.p-y.p)/p<1e-6)}}
const sea=atmosphere(0);assert(Math.abs(sea.rho-1.225)<.00001);assert(Math.abs(sea.sound-340.294)<.002);
const a=profile();for(let i=1;i<a.length;i++){assert(a[i].p<a[i-1].p);assert(a[i].rho<a[i-1].rho)}
let max=0;for(let z=100;z<85900;z+=137){const a=atmosphere(z),dp=(atmosphere(z+.1).p-atmosphere(z-.1).p)/.2;max=Math.max(max,Math.abs(dp/(-a.rho*a.gravity)-1))}assert(max<.0001);assert.throws(()=>atmosphere(86001));assert.throws(()=>atmosphere(-1));console.log('Standard atmosphere reference, hydrostatic maximum relative residual',max);
