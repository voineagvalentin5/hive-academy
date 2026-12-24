import assert from 'node:assert/strict';
import {sci,signed} from './format.mjs';
assert.equal(sci(1.391e-5),'1.39 × 10⁻⁵');assert.equal(sci(-4.2e12,1),'−4.2 × 10¹²');assert.equal(sci(0),'0');assert.equal(sci(NaN),'–');
assert.equal(signed(-.04),'0.0');assert.equal(signed(-1.25,2),'−1.25');assert.equal(signed(3),'3.0');console.log('Lab number text passed');
