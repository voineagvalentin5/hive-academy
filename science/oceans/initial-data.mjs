import {makeGrid} from './velocity-grid.mjs';
// Normalized QC-screened layer means, not raw Argo profiles or OSCAR surface samples.
export const initialHeader='time,latitude,longitude,layer,temperature_c,salinity_g_kg,u_m_s,v_m_s';
export const teosInitialHeader='time,latitude,longitude,layer,conservative_temperature_c,absolute_salinity_g_kg,u_m_s,v_m_s';
export function parseInitial(csv){
 const lines=csv.trim().split(/\r?\n/);const header=lines.shift(),tracerKind=header===teosInitialHeader?'CT_SA':'legacy';if(header!==initialHeader&&header!==teosInitialHeader)throw Error('Expected normalized two-layer CSV header');if(lines.length>200000)throw Error('Too many rows');
 let time=null;const rows=[[],[]];
 for(const line of lines){if(!line.trim())continue;const a=line.split(',');if(a.length!==8||a.slice(0,4).some(x=>!x.trim()))throw Error('Incomplete initial row');
 const [t,...nums]=a,[lat,lon,l,T,S,u,v]=nums.map(x=>x.trim()===''?NaN:Number(x)),masked=a.slice(4).every(x=>!x.trim());
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(t)||!Number.isFinite(Date.parse(t))||time!==null&&t!==time||![lat,lon,l].every(Number.isFinite)||(!masked&&![T,S,u,v].every(Number.isFinite))||Math.abs(lat)>90||Math.abs(lon)>360||![0,1].includes(l)||(!masked&&(T< -5||T>45||S<=0||S>=50||Math.abs(u)>5||Math.abs(v)>5)))throw Error('Invalid initial row or multiple timestamps');
 time=t;rows[l].push({lat,lon,T,S,u,v});
 }return {time,tracerKind,layers:rows.map(r=>makeGrid(r,['T','S','u','v']))};
}
export function prepareInitial(grid,input){
 const n=grid.cells.length,T=[new Float64Array(n),new Float64Array(n)],S=T.map(a=>a.slice()),u=[new Float64Array(grid.edges.length),new Float64Array(grid.edges.length)];
 for(let l=0;l<2;l++){const f=input.layers[l];for(let i=0;i<n;i++){const c=grid.cells[i];if(!c.wet)continue;const p=f.sample(c.lat,c.lon);if(!p)throw Error('Missing layer '+l+' coverage at wet cell '+i);T[l][i]=p[0];S[l][i]=p[1]}
 for(let k=0;k<grid.edges.length;k++){const e=grid.edges[k],a=grid.cells[e.a],b=grid.cells[e.b],p=f.sample((a.lat+b.lat)/2,(a.lon+b.lon)/2);if(!p)throw Error('Missing initial velocity face '+k);u[l][k]=p[2+e.axis]}}
 return {T,S,u,time:input.time,tracerKind:input.tracerKind??'legacy'};
}
