import assert from 'node:assert/strict';
import {foamStep} from '../foam-model.mjs';
assert.equal(foamStep(.8,.9,1,0),0);
assert.equal(foamStep(.4,.9,0,18),.4);
assert(Math.abs(foamStep(.8,0,3,18)-.8*Math.exp(-.28*3))<1e-12);
assert(Math.abs(foamStep(foamStep(.2,.8,1,18),.8,2,18)-foamStep(.2,.8,3,18))<1e-12);
for(let w of [0,5,10,20])for(let c of [0,.1,.3,.8,2])for(let p of [0,.5,1])for(let t of [.01,1,100]){let a=foamStep(p,c,t,w);assert(a>=0&&a<=1)}
assert.throws(()=>foamStep(-1,0,1,10));assert.throws(()=>foamStep(0,1,-1,10));
console.log('Foam relaxation: bounded coverage, source, decay, calm limit and timestep composition passed');
