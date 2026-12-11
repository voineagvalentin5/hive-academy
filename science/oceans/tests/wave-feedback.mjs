import assert from 'node:assert/strict';
import {waveFeedback} from '../wave-feedback.mjs';
const uniform=waveFeedback({packet:0,currentVariation:0}).advance(120);assert(uniform.surface.every(x=>x===0));assert(uniform.current.every(x=>Math.abs(x-.3)<1e-12));
const a=waveFeedback(),b=waveFeedback({feedback:false}),r=a.advance(120),s=b.advance(120);assert(r.residual.every(v=>Math.abs(v)<1e-10));assert(s.residual.every(v=>Math.abs(v)<1e-10));assert(Math.max(...r.current.map((v,i)=>Math.abs(v-s.current[i])))>1e-4);assert(Math.max(...r.height.map((v,i)=>Math.abs(v-s.height[i])))>1e-5);
const c=waveFeedback({height:0}),d=waveFeedback({height:0,feedback:false});assert.deepEqual(c.advance(60).current,d.advance(60).current);
for(const n of [64,128,256]){const q=waveFeedback({n}).advance(60);assert(q.residual.every(v=>Math.abs(v)<1e-10));assert(q.height.every(v=>Number.isFinite(v)&&v>=0));console.log('Wave feedback grid',n,'steps',q.steps,'residual',q.residual)}
console.log('Radiation stress feedback max current difference',Math.max(...r.current.map((v,i)=>Math.abs(v-s.current[i]))),'m/s');
