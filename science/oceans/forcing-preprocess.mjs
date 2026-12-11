import {forcingHeader,parseForcing} from './forcing-data.mjs';
// Input already converted to instantaneous or interval-mean SI rates; no accumulated fields.
export function regionalForcing(samples){
 if(!Array.isArray(samples)||!samples.length)throw Error('No forcing samples');
 const groups=new Map();
 for(const r of samples){
 const {time,latitude,area,oceanFraction,east,north,shortwave,longwave,sensible,latent,precip,evaporation}=r;
 if(![latitude,area,oceanFraction].every(Number.isFinite)||Math.abs(latitude)>90||area<=0||oceanFraction<0||oceanFraction>1)throw Error('Invalid cell geometry');
 if(!groups.has(time))groups.set(time,{weight:0,values:[0,0,0,0]});
 if(!oceanFraction)continue;
 const x=[east,north,shortwave,longwave,sensible,latent,precip,evaporation];if(!x.every(Number.isFinite))throw Error('Missing ocean forcing value');
 const w=area*oceanFraction,g=groups.get(time),v=[east,north,shortwave+longwave+sensible+latent,(precip+evaporation)*86.4];
 g.weight+=w;for(let k=0;k<4;k++)g.values[k]+=w*v[k];
 }
 const rows=[...groups].sort(([a],[b])=>Date.parse(a)-Date.parse(b)).map(([t,g])=>{if(!g.weight)throw Error('No ocean forcing coverage');return [t,...g.values.map(x=>x/g.weight)].join(',')});
 const csv=[forcingHeader,...rows].join('\n')+'\n';parseForcing(csv);return csv;
}
