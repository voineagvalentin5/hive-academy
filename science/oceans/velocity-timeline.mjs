import {EARTH_RADIUS,makeGrid} from './velocity-grid.mjs';
const D=Math.PI/180,wrap=x=>((x%360)+360)%360;
// Strict temporal interpolation between source fields. No extrapolation or gap filling.
export function velocityTimeline(frames){
 if(!Array.isArray(frames)||frames.length<2||frames.length>32)throw Error('Require 2–32 historical frames');
 const first=frames[0],times=frames.map(f=>Date.parse(f.time)/1000),start=times[0],duration=times.at(-1)-start;
 if(!Number.isFinite(start)||times.some((t,i)=>!Number.isFinite(t)||(i&&t<=times[i-1])))throw Error('Unordered historical frames');
 for(const f of frames){if(f.nx!==first.nx||f.ny!==first.ny||f.depth!==first.depth||f.periodic!==first.periodic||f.lat.some((x,i)=>x!==first.lat[i])||f.lon.some((x,i)=>x!==first.lon[i])||f.provenance?.source!==first.provenance?.source)throw Error('Incompatible historical frame geometry/source')}
 function bracket(t){if(!Number.isFinite(t)||t<0||t>duration)throw Error('Time outside historical coverage');const x=start+t;let i=times.findIndex(v=>v>=x);if(times[i]===x)return [i,i,0];return [i-1,i,(x-times[i-1])/(times[i]-times[i-1])]}
 function sample(lat,lon,t){const [i,j,a]=bracket(t),u=frames[i].sample(lat,lon);if(!u)return null;if(i===j)return u;const v=frames[j].sample(lat,lon);return v?u.map((x,k)=>x+(v[k]-x)*a):null}
 function frame(t){const [i,j,a]=bracket(t);if(i===j)return frames[i];const A=frames[i],B=frames[j],rows=[];for(let y=0;y<A.ny;y++)for(let x=0;x<A.nx;x++){const k=y*A.nx+x,vals=A.arrays.map((v,l)=>Number.isFinite(v[k])&&Number.isFinite(B.arrays[l][k])?v[k]+a*(B.arrays[l][k]-v[k]):NaN);rows.push({lat:A.lat[y],lon:A.lon[x],u:vals[0],v:vals[1]})}const wet=rows.filter(p=>Number.isFinite(p.u)&&Number.isFinite(p.v));return {...makeGrid(rows,['u','v']),wet,time:new Date((start+t)*1000).toISOString(),depth:A.depth,provenance:{source:A.provenance?.source,method:'Linear interpolation between historical reanalysis frames',bracket:[A.time,B.time],sourceHashes:[A.provenance?.sourceSha256,B.provenance?.sourceSha256]}}}
 function advect(lat,lon,t,dt){if(!Number.isFinite(dt)||dt<=0||dt>1800||t<0||t+dt>duration)return null;const rate=(a,b,c)=>{if(Math.abs(a)>85)return null;const v=sample(a,b,c);return v?[v[1]/EARTH_RADIUS/D,v[0]/(EARTH_RADIUS*Math.cos(a*D))/D]:null};
 const a=rate(lat,lon,t);if(!a)return null;const b=rate(lat+a[0]*dt/2,lon+a[1]*dt/2,t+dt/2);if(!b)return null;const nextLat=lat+b[0]*dt,nextLon=wrap(lon+b[1]*dt),v=sample(nextLat,nextLon,t+dt);return v?{lat:nextLat,lon:nextLon,speed:Math.hypot(...v)}:null}
 return {duration,start,frames,bracket,sample,frame,advect};
}
