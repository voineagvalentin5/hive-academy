import assert from 'node:assert/strict';
import {niceTicks} from './line-chart.mjs';
// the axis covers the data, starts and ends on a tick, and uses steps of 1, 2 or 5
for(const [min,max,count] of [[0,1,4],[0,100,4],[-3.2,7.9,4],[.00012,.00047,4],[995,1012,5],[-.4,-.1,3],[12000,98000,4]]){
 const a=niceTicks(min,max,count),lead=Number((a.step/10**Math.floor(Math.log10(a.step)+1e-9)).toFixed(6)),near=(x,y)=>Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(y));
 assert(a.min<=min+1e-12&&a.max>=max-1e-12,'covers '+min+' to '+max);assert([1,2,5].includes(lead),'step '+a.step);assert(near(a.ticks[0],a.min)&&near(a.ticks.at(-1),a.max));
 assert(a.ticks.length>=3&&a.ticks.length<=count+3,a.ticks.length+' ticks');assert.equal(new Set(a.ticks.map(v=>v.toFixed(a.digits))).size,a.ticks.length,'every tick has its own text');
}
// a line that never changes still gets room on both sides
for(const flat of [0,5,-273.15]){const a=niceTicks(flat,flat);assert(a.min<flat&&a.max>flat)}
assert.throws(()=>niceTicks(NaN,1));console.log('Line chart axis passed');
