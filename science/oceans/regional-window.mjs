// Extract a strictly supported native geographic window, preserving source time and provenance.
import {makeGrid} from './velocity-grid.mjs';
export function localWindow(g,lat,lon,radius=5){
 if(!g||!Number.isFinite(lat)||!Number.isFinite(lon)||radius<1||radius>20||!g.sample(lat,lon))throw Error('Select a supported ocean point');
 const wrap=x=>((x+540)%360)-180,rows=[];
 for(let j=0;j<g.ny;j++){if(Math.abs(g.lat[j]-lat)>radius+1e-9)continue;
 for(let i=0;i<g.nx;i++){if(Math.abs(wrap(g.lon[i]-lon))>radius+1e-9)continue;const k=j*g.nx+i;rows.push({lat:g.lat[j],lon:g.lon[i],u:g.arrays[0][k],v:g.arrays[1][k]})}}
 const wet=rows.filter(r=>Number.isFinite(r.u)&&Number.isFinite(r.v));if(wet.length<4)throw Error('Insufficient regional support');
 return {...makeGrid(rows,['u','v']),wet,time:g.time,depth:g.depth,provenance:{...g.provenance,window:[lat,lon,radius]}};
}
