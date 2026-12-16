import assert from 'node:assert/strict';
import {windModel} from './wind-reference.mjs';
const eq=windModel({latitude:0,gradientX:-.001});const a=eq.at(1000);assert(Math.abs(a.u-eq.ax*1000)<1e-12);assert(Math.abs(a.x-.5*eq.ax*1e6)<1e-9);assert.equal(a.v,0);assert.equal(eq.equilibrium,null);
const north=windModel(),south=windModel({latitude:-45});assert(north.at(3600).v<0);assert(south.at(3600).v>0);assert(Math.abs(north.at(3600).u-south.at(3600).u)<1e-12);
const geo=windModel({u0:north.equilibrium.u,v0:north.equilibrium.v});assert(Math.abs(geo.at(43200).v-north.equilibrium.v)<1e-12);
const free=windModel({gradientX:0,u0:10});assert(Math.abs(free.at(free.inertialPeriod).u-10)<1e-10);assert(Math.hypot(free.at(free.inertialPeriod).x,free.at(free.inertialPeriod).y)<1e-8);
let max=0,energy=0,count=0;
for(const latitude of [-90,-45,0,45,90])for(const drag of [0,1e-9,1e-5,1e-4])for(const t of [0,1,60,3600,43200,86400]){
 const m=windModel({latitude,drag,u0:2,v0:3}),r=m.at(t);assert(Math.abs(r.u*r.coriolis[0]+r.v*r.coriolis[1])<1e-12);assert(r.u*r.friction[0]+r.v*r.friction[1]<=1e-15);if(!drag)energy=Math.max(energy,Math.abs(r.kinetic-6.5-r.pressureWork));if(t>0){const a=m.at(t-.01),b=m.at(t+.01);max=Math.max(max,Math.abs((b.u-a.u)/.02-r.acceleration[0]),Math.abs((b.v-a.v)/.02-r.acceleration[1]),Math.abs((b.x-a.x)/.02-r.u)/100,Math.abs((b.y-a.y)/.02-r.v)/100)}count++;
}
assert(max<1e-8);assert(energy<1e-10);assert.throws(()=>windModel({latitude:91}));console.log('Wind reference',count,'cases, scaled derivative error',max,'energy residual',energy);
