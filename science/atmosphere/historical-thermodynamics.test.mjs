import assert from 'node:assert/strict';
import {historicalWind} from './historical-wind.mjs';
import {historicalThermodynamics,heightRadius} from './historical-thermodynamics.mjs';
import {data} from './pressure-section.test.mjs';
const {times,levels,latitudes,longitudes,source}=data;
const fixture={times,levels,latitudes,longitudes,source,units:{temperature:'K',height:'m'},frames:times.flatMap((time,i)=>levels.map(p=>({time,level:p,temperature:Array(12).fill(280-(850-p)/20+4*i),height:Array(12).fill(1500+(850-p)*15+100*i)})))};
let checks=0;const check=(x,m)=>{checks++;assert(x,m)},near=(a,b)=>Math.abs(a-b)<1e-9,wind=historicalWind(data),a=historicalThermodynamics(fixture,wind),t=Date.parse(times[0])+10800000;
for(const p of levels)for(const lat of [-90,-45,0,45,90])for(const lon of [-180,0,45,359,360]){const q=a.sample(t,p,lat,lon),T=282-(850-p)/20,Z=1550+(850-p)*15;check(near(q.temperature,T),'temperature interpolation');check(near(q.height,Z),'height interpolation');check(near(q.density,p*100/(287.05*T)),'dry density');check(near(q.potentialTemperature,T*(1000/p)**(287.05/1004)),'potential temperature');check(near(heightRadius(q.height),1+100*Z/6371220),'height radial proxy')}
check(a.sample(t-1e9,500,0,0)===null,'no extrapolation');const missing=structuredClone(fixture);for(const f of missing.frames)if(f.level===500)f.height.fill(null);const b=historicalThermodynamics(missing,wind).sample(t,500,0,0);check(b.height===null&&b.temperature!==null,'independent mask');for(const mutation of [d=>d.times.reverse(),d=>d.levels.pop(),d=>d.units.height='km',d=>d.frames[0].temperature[0]=900,d=>d.frames.pop()]){const d=structuredClone(fixture);mutation(d);assert.throws(()=>historicalThermodynamics(d,wind));checks++}console.log(JSON.stringify({checks},null,2));
