import {makeGrid} from './velocity-grid.mjs';
// Packed source values are little-endian signed int16. Missing sentinels remain missing.
export function decodeSnapshot(p){
 if(p.schema!==1||typeof p.source!=='string'||typeof p.url!=='string'||!/^https:\/\//.test(p.url)||!Number.isFinite(Date.parse(p.time))||!Number.isFinite(p.depth)||!Number.isInteger(p.nx)||!Number.isInteger(p.ny)||p.nx<2||p.ny<2||p.nx*p.ny>1000000||![p.lat0,p.lon0,p.dx,p.dy,p.scale].every(Number.isFinite)||p.dx<=0||p.dy<=0||p.scale<=0||p.missing!==-32768||!/^[a-f0-9]{64}$/.test(p.sourceSha256))throw Error('Invalid bundled snapshot metadata');
 const raw=atob(p.data);if(raw.length!==p.nx*p.ny*4)throw Error('Incorrect snapshot payload size');
 const rows=[],wet=[];
 for(let j=0;j<p.ny;j++)for(let i=0;i<p.nx;i++){const k=(j*p.nx+i)*4,read=k=>{const x=raw.charCodeAt(k)|raw.charCodeAt(k+1)<<8;return x>32767?x-65536:x},a=read(k),b=read(k+2),valid=a!==p.missing&&b!==p.missing,u=valid?a*p.scale:NaN,v=valid?b*p.scale:NaN,lat=p.lat0+j*p.dy,lon=p.lon0+i*p.dx;
 if(Math.abs(lat)>90||Math.abs(lon)>360||valid&&(Math.abs(u)>15||Math.abs(v)>15))throw Error('Invalid bundled snapshot value');
 const row={lat,lon,u,v};rows.push(row);if(valid)wet.push(row)}
 if(wet.length!==p.wet||wet.length<4)throw Error('Bundled wet count mismatch');
 return {...makeGrid(rows,['u','v']),time:p.time,depth:p.depth,wet,provenance:{source:p.source,url:p.url,sourceSha256:p.sourceSha256,method:p.method}};
}
