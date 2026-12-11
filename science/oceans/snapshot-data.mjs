import {makeGrid} from './velocity-grid.mjs';
// Packed source values are little-endian signed int16. Missing sentinels remain missing.
export function decodeSnapshot(p){return decodePacked(p,atob(p.data))}
function decodePacked(p,raw){
 if(p.schema!==1||typeof p.source!=='string'||typeof p.url!=='string'||!/^https:\/\//.test(p.url)||!Number.isFinite(Date.parse(p.time))||!Number.isFinite(p.depth)||!Number.isInteger(p.nx)||!Number.isInteger(p.ny)||p.nx<2||p.ny<2||p.nx*p.ny>1000000||![p.lat0,p.lon0,p.dx,p.dy,p.scale].every(Number.isFinite)||p.dx<=0||p.dy<=0||p.scale<=0||p.missing!==-32768||!/^[a-f0-9]{64}$/.test(p.sourceSha256))throw Error('Invalid bundled snapshot metadata');
 if(raw.length!==p.nx*p.ny*4)throw Error('Incorrect snapshot payload size');
 const rows=[],wet=[];
 for(let j=0;j<p.ny;j++)for(let i=0;i<p.nx;i++){const k=(j*p.nx+i)*4,read=k=>{const x=raw.charCodeAt(k)|raw.charCodeAt(k+1)<<8;return x>32767?x-65536:x},a=read(k),b=read(k+2),valid=a!==p.missing&&b!==p.missing,u=valid?a*p.scale:NaN,v=valid?b*p.scale:NaN,lat=p.lat0+j*p.dy,lon=p.lon0+i*p.dx;
 if(Math.abs(lat)>90||Math.abs(lon)>360||valid&&(Math.abs(u)>15||Math.abs(v)>15))throw Error('Invalid bundled snapshot value');
 const row={lat,lon,u,v};rows.push(row);if(valid)wet.push(row)}
 if(wet.length!==p.wet||wet.length<4)throw Error('Bundled wet count mismatch');
 return {...makeGrid(rows,['u','v']),time:p.time,depth:p.depth,wet,provenance:{source:p.source,url:p.url,sourceSha256:p.sourceSha256,method:p.method}};
}

// Latitude bands contain the original quantized bytes, with no seam interpolation.
export async function decodeBandedSnapshot(manifest,load){
 if(!Array.isArray(manifest.bands)||manifest.bands.length<2||manifest.bands.length>16||!((manifest.nx===720&&manifest.ny===321&&manifest.dx===.5&&manifest.dy===.5)||(manifest.nx===1440&&manifest.ny===641&&manifest.dx===.25&&manifest.dy===.25))||manifest.lat0!==-80||manifest.lon0!==0)throw Error('Invalid HD manifest geometry');
 let row=0;const names=new Set();for(const b of manifest.bands){if(!/^global-(hd|qd)-band-\d+\.json$/.test(b.file)||names.has(b.file)||b.start!==row||!Number.isInteger(b.count)||b.count<1||!(/^[a-f0-9]{64}$/).test(b.sha256))throw Error('Invalid HD band layout');names.add(b.file);row+=b.count}
 if(row!==manifest.ny)throw Error('Incomplete HD latitude coverage');
 const parts=await Promise.all(manifest.bands.map(async b=>{const p=await load(b.file);if(typeof p.data!=='string')throw Error('Invalid HD band payload');const raw=atob(p.data);if(raw.length!==b.count*manifest.nx*4)throw Error('Incorrect HD band byte count');const bytes=Uint8Array.from(raw,x=>x.charCodeAt(0));const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==b.sha256)throw Error('HD band checksum mismatch');return raw}));
 return decodePacked(manifest,parts.join(''));
}
