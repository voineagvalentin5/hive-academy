import assert from 'node:assert/strict';
import {LOW_HIGH,TWO_SIDED,rampColor,rampCss,rampGLSL} from './ramp.mjs';
const light=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
assert.deepEqual(rampColor(LOW_HIGH,0),LOW_HIGH[0]);assert.deepEqual(rampColor(LOW_HIGH,1),LOW_HIGH.at(-1));assert.deepEqual(rampColor(LOW_HIGH,-3),LOW_HIGH[0]);assert.deepEqual(rampColor(LOW_HIGH,.25),LOW_HIGH[1]);
for(let i=1;i<=100;i++)assert(light(rampColor(LOW_HIGH,i/100))>=light(rampColor(LOW_HIGH,(i-1)/100))-.6,'one direction: more is always lighter');
for(let i=1;i<=50;i++){assert(light(rampColor(TWO_SIDED,.5+i/100))>light(TWO_SIDED[2]));assert(light(rampColor(TWO_SIDED,.5-i/100))>light(TWO_SIDED[2]))}
assert.match(rampCss(LOW_HIGH),/^linear-gradient\(90deg,rgb\(16,34,84\),/);assert.equal((rampGLSL('heat',LOW_HIGH).match(/mix/g)||[]).length,4);console.log('Shared color scales passed');
