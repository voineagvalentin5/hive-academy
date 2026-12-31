import test from 'node:test';import assert from 'node:assert/strict';
import {opening,advance,volume,dryWidth,maxDepth,depthAt,N,BASE,LENGTH} from './crossing-model.mjs';
test('opening conserves water and mirrors the two banks at every slider setting',()=>{
  for(let i=0;i<=100;i++){const s=opening(i/100);assert.ok(Math.abs(volume(s)-LENGTH*BASE)<1e-8);assert.ok(s.h.every(h=>h>=0&&Number.isFinite(h)));for(let j=0;j<N;j++)assert.ok(Math.abs(s.h[j]-s.h[N-1-j])<1e-10)}
});
test('full opening creates a genuine dry central path',()=>{const s=opening(1);assert.equal(depthAt(s,0),0);assert.ok(dryWidth(s)>=24);assert.ok(maxDepth(s)>BASE);assert.equal(dryWidth(opening(0)),0)});
test('still water remains at rest under the return solver',()=>{let s=opening(0);for(let i=0;i<100;i++)s=advance(s,.1);assert.ok(s.h.every(h=>Math.abs(h-BASE)<1e-10));assert.ok(s.q.every(q=>Math.abs(q)<1e-10))});
test('wet/dry return stays nonnegative, symmetric and volume-conserving for 90 seconds',()=>{let s=opening(1);for(let i=0;i<900;i++){s=advance(s,.1);assert.ok(Math.abs(volume(s)-LENGTH*BASE)<1e-7);assert.ok(s.h.every(h=>h>=0&&Number.isFinite(h)));assert.ok(s.q.every(Number.isFinite));for(let j=0;j<N;j++)assert.ok(Math.abs(s.h[j]-s.h[N-1-j])<1e-7)}assert.equal(dryWidth(s),0);assert.ok(depthAt(s,0)>0)});
test('reject invalid stepping and inputs',()=>{assert.throws(()=>opening(NaN));assert.throws(()=>advance(opening(0),-1));assert.throws(()=>advance(opening(0),2))});
