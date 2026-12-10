// Spatially uniform, time-dependent forcing over a regional experiment.
export const forcingHeader='time,tau_east_pa,tau_north_pa,heat_w_m2,freshwater_m_day';
export function parseForcing(csv){
 const lines=csv.trim().split(/\r?\n/);if(lines.shift()!==forcingHeader)throw Error('Invalid forcing header');
 const rows=lines.filter(x=>x.trim()).map(line=>{const a=line.split(',');if(a.length!==5||a.some(x=>!x.trim()))throw Error('Incomplete forcing row');const [time,...nums]=a,v=nums.map(Number),ms=Date.parse(time);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(time)||!Number.isFinite(ms)||!v.every(Number.isFinite)||Math.abs(v[0])>1||Math.abs(v[1])>1||Math.abs(v[2])>2000||Math.abs(v[3])>.2)throw Error('Forcing outside supported range');return {time,ms,v}});
 if(rows.length<2||rows.length>100000||rows.some((r,i)=>i&&r.ms<=rows[i-1].ms))throw Error('Need ordered distinct forcing times');
 return rows;
}
export function forcingSeries(rows,start){
 const t0=Date.parse(start);if(!Number.isFinite(t0)||t0<rows[0].ms||t0>=rows.at(-1).ms)throw Error('Start outside forcing coverage');
 const duration=(rows.at(-1).ms-t0)/1000;
 function sample(seconds){const t=t0+seconds*1000;if(t<rows[0].ms||t>rows.at(-1).ms+.01)throw Error('Forcing coverage ended');let lo=0,hi=rows.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(rows[m].ms<=t)lo=m;else hi=m}const a=rows[lo],b=rows[hi],f=Math.max(0,Math.min(1,(t-a.ms)/(b.ms-a.ms)));return a.v.map((x,i)=>x+(b.v[i]-x)*f)}
 return {duration,sample,start,rows};
}
