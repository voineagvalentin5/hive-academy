import assert from 'node:assert/strict';
import {pressureShellLayout,pressureShellTexture} from './pressure-shells.mjs';
import {historicalWind} from './historical-wind.mjs';
import {data} from './pressure-section.test.mjs';
let checks=0;const check=(x,m)=>{checks++;assert(x,m)},near=(a,b)=>Math.abs(a-b)<1e-12;
for(const spacing of [.04,.18,.32]){const a=pressureShellLayout([250,850,500],spacing);check(a.map(x=>x.pressure).join(',')==='850,500,250','pressure order');check(near(a[0].radius,1.025)&&near(a[2].radius,1.025+spacing),'display bounds');check(near((a[1].radius-a[0].radius)/spacing,Math.log(850/500)/Math.log(850/250)),'log-pressure geometry');check(a[0].radius<a[1].radius&&a[1].radius<a[2].radius,'ordered surfaces')}
check(pressureShellLayout([500])[0].radius===1.025,'single level');
for(const bad of [[],[0],[500,500]]){assert.throws(()=>pressureShellLayout(bad));checks++}
const a=historicalWind(data),t=Date.parse(data.times[0])+10800000,q=pressureShellTexture(a,t,500,{width:36,height:18});check(q.valid===648,'full fixture coverage');check(Math.abs(q.peak-Math.hypot(15.5,1.75))<1e-10,'source-derived peak');for(let i=0;i<q.rgba.length;i+=4)check(q.rgba[i+3]>0,'valid alpha');
const bad=structuredClone(data);for(const f of bad.frames)if(f.level===500)f.u.fill(null);const missing=pressureShellTexture(historicalWind(bad),t,500,{width:36,height:18});check(missing.valid===0&&missing.rgba.every(x=>x===0),'no fabricated missing values');check(pressureShellTexture(a,t-1e10,500,{width:36,height:18}).valid===0,'no extrapolation');console.log(JSON.stringify({checks},null,2));
