// Compare model and persistence on identical pairs, including platform-balanced uncertainty.
export function pairedSkill(matched,field='velocity',{replicates=1000,seed=2601}={}){
 if(!['velocity','temperature','salinity'].includes(field)||!Number.isInteger(replicates)||replicates<0||replicates>10000)throw Error('Invalid scoring options');
 const groups=new Map();
 for(const r of matched){if(!r.prior)continue;let a,b;
 if(field==='velocity'){if(![r.obs.u,r.obs.v,r.model.u,r.model.v,r.prior.u,r.prior.v].every(Number.isFinite))continue;a=(r.model.u-r.obs.u)**2+(r.model.v-r.obs.v)**2;b=(r.prior.u-r.obs.u)**2+(r.prior.v-r.obs.v)**2}
 else{const k=field==='temperature'?'T':'S';if(![r.obs[k],r.model[k],r.prior[k]].every(Number.isFinite))continue;a=(r.model[k]-r.obs[k])**2;b=(r.prior[k]-r.obs[k])**2}
 const g=groups.get(r.obs.id)||{a:0,b:0,n:0};g.a+=a;g.b+=b;g.n++;groups.set(r.obs.id,g);
 }
 const g=[...groups.values()],n=g.reduce((s,r)=>s+r.n,0),calc=(a,b)=>({modelRMSE:Math.sqrt(a),persistenceRMSE:Math.sqrt(b),skill:b>0?1-a/b:null});
 if(!n)return {field,n:0,platforms:0,sampleWeighted:null,platformWeighted:null,interval:null};
 const sampleWeighted=calc(g.reduce((s,r)=>s+r.a,0)/n,g.reduce((s,r)=>s+r.b,0)/n);
 const platformWeighted=calc(g.reduce((s,r)=>s+r.a/r.n,0)/g.length,g.reduce((s,r)=>s+r.b/r.n,0)/g.length);
 const draws=[];let state=seed>>>0;
 // Resample whole platform IDs, not individual correlated hourly observations.
 if(g.length>=5&&platformWeighted.skill!==null)for(let j=0;j<replicates;j++){let a=0,b=0;for(let i=0;i<g.length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;const r=g[Math.floor(state/4294967296*g.length)];a+=r.a/r.n;b+=r.b/r.n}if(b>0)draws.push(1-a/b)}
 draws.sort((a,b)=>a-b);const interval=draws.length>=replicates*.9&&draws.length?{low:draws[Math.floor((draws.length-1)*.025)],high:draws[Math.floor((draws.length-1)*.975)],replicates:draws.length,method:'platform cluster bootstrap, descriptive; spatial dependence unresolved'}:null;
 return {field,n,platforms:g.length,sampleWeighted,platformWeighted,interval};
}
