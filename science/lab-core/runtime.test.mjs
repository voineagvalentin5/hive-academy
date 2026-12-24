import assert from 'node:assert/strict';
import {pixelRatio,fitViewport,orbitStep,createClock} from './runtime.mjs';
import {validateManifest} from './evidence.mjs';
import evidence from '../oceans/light-evidence.mjs';
assert.equal(pixelRatio(3,{cap:1.25}),1.25);assert.equal(pixelRatio(1,{scale:.65}),.65);assert.throws(()=>pixelRatio(0));
assert.deepEqual(orbitStep({yaw:0,pitch:.5},10,1000),{yaw:-.08,pitch:.9});
const canvas={clientWidth:390,clientHeight:480,width:0,height:0},camera={},renderer={getPixelRatio:()=>1.25,setSize:(w,h)=>{canvas.width=Math.floor(w*1.25);canvas.height=Math.floor(h*1.25)}};assert.equal(fitViewport(renderer,canvas,camera).aspect,390/480);assert.equal(canvas.width,487);
let next=0,queue=new Map(),enabled=true,hidden=false,steps=[];const clock=createClock({step:dt=>steps.push(dt),enabled:()=>enabled,hidden:()=>hidden,request:cb=>{queue.set(++next,cb);return next},cancel:id=>queue.delete(id)});function tick(now){assert.equal(queue.size,1);const [id,cb]=queue.entries().next().value;queue.delete(id);cb(now)}
clock.sync();clock.sync();tick(0);tick(40);tick(80);assert.deepEqual(steps,[.08]);tick(1000);assert.deepEqual(steps,[.08,.12]);hidden=true;tick(1100);assert.equal(queue.size,0);hidden=false;clock.sync();tick(9000);assert.equal(steps.length,2);enabled=false;clock.sync();assert.equal(queue.size,0);clock.stop();
assert.equal(validateManifest(evidence).id,'ocean-light');assert.throws(()=>validateManifest({...evidence,components:[{name:'x',kind:'verified'}]}));assert.throws(()=>validateManifest({...evidence,sources:[{label:'x',url:'javascript:alert(1)'}]}));console.log('Shared lab runtime and evidence schema passed');
// A slow device gets a rest between pictures, and full speed again once it keeps up.
{let cb=null,now=0;const at=[];const c=createClock({minInterval:.03,step:()=>at.push(now),enabled:()=>true,hidden:()=>false,request:f=>{cb=f;return 1},cancel:()=>{cb=null}});c.sync();
const run=(cost,count)=>{at.length=0;for(let i=0;i<count;i++){const n=at.length;const f=cb;f(now);now+=at.length>n?cost:16}return at.slice(1).map((t,i)=>t-at[i])};
run(100,20);const slow=run(100,40);assert(slow.every(g=>g>=250),'a slow device rests: '+slow);run(16,40);const quick=run(16,40);assert(quick.every(g=>g<=48),'full speed again: '+quick);c.stop()}
