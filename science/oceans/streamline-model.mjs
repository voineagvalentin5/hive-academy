import {EARTH_RADIUS} from './velocity-grid.mjs';
const rad=Math.PI/180,wrap=x=>((x%360)+360)%360;
// Frozen-field streamlines, not time-evolving ocean trajectories. Arc-length stepping
// uses local vector direction; stop at data gaps, slow/stagnant points and domain edges.
export function streamline(grid,lat,lon,{stepKm=12,steps=32,minSpeed=.025}={}){
 if(!Number.isFinite(stepKm)||stepKm<=0||stepKm>50||!Number.isInteger(steps)||steps<1||steps>128)throw Error('Invalid streamline controls');
 function direction(a,b){if(Math.abs(a)>85)return null;const v=grid.sample(a,b);if(!v)return null;const speed=Math.hypot(...v);return speed>=minSpeed?[v[1]/speed/(EARTH_RADIUS*rad),v[0]/speed/(EARTH_RADIUS*rad*Math.cos(a*rad)),speed]:null}
 const start=direction(lat,lon);if(!start)return [];
 function march(sign){let a=lat,b=lon,out=[];for(let i=0;i<steps;i++){const d=direction(a,b);if(!d)break;const ds=sign*Math.min(stepKm*1000,.40*EARTH_RADIUS*rad*Math.min(grid.dy,grid.dx*Math.cos(a*rad))),m=direction(a+d[0]*ds/2,b+d[1]*ds/2);if(!m)break;const x=a+m[0]*ds,y=wrap(b+m[1]*ds),v=direction(x,y);if(!v)break;out.push({lat:x,lon:y,speed:v[2]});a=x;b=y}return out}
 return [...march(-1).reverse(),{lat,lon:wrap(lon),speed:start[2]},...march(1)];
}
export function streamlineSet(grid,{limit=700,steps=24,stepKm=12,seed=42}={}){
 if(!Number.isInteger(limit)||limit<1||limit>3000)throw Error('Invalid seed limit');
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 const paths=[],used=new Set();
 const valid=grid.wet.filter(p=>Math.abs(p.lat)<=85);
 if(!valid.length)return paths;
 // Stratify on native lattice; reject seeds in previously covered visual bins.
 const bin=Math.max(.15,Math.min(grid.dx,grid.dy,2)*.75);
 for(let k=0;k<limit*12&&paths.length<limit;k++){const p=valid[Math.floor(rand()*valid.length)],la=p.lat+(rand()-.5)*grid.dy,lo=wrap(p.lon+(rand()-.5)*grid.dx),key=Math.floor((la+90)/bin)+':'+Math.floor(lo/bin);
 if(used.has(key)||rand()>Math.cos(la*rad))continue;
 const path=streamline(grid,la,lo,{steps,stepKm});if(path.length<5)continue;used.add(key);paths.push(path)}
 return paths;
}
// Relative vertical vorticity on the sphere, centered finite differences, no gap filling.
export function relativeVorticity(grid,lat,lon){
 if(Math.abs(lat)>84)return null;const a=grid.dy,b=grid.dx,n=grid.sample(lat+a,lon),s=grid.sample(lat-a,lon),e=grid.sample(lat,lon+b),w=grid.sample(lat,lon-b);
 if(!n||!s||!e||!w)return null;
 const c=Math.cos(lat*rad);
 return ((e[1]-w[1])/(2*b*rad)-(n[0]*Math.cos((lat+a)*rad)-s[0]*Math.cos((lat-a)*rad))/(2*a*rad))/(EARTH_RADIUS*c);
}
