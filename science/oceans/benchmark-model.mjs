// Reproducible point-to-cell comparisons. No implicit calibration or data assimilation.
const finite=Number.isFinite,wrap=x=>((x%360)+360)%360,rad=Math.PI/180;
export function parseBenchmark(csv){
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/),header=lines.shift()?.split(',').map(x=>x.trim());
 const expected=['id','time','latitude','longitude','depth_m','u_m_s','v_m_s','temperature_c','salinity_g_kg'];
 if(!header||header.join(',')!==expected.join(','))throw Error('Use the exact normalized CSV header; missing values must be blank');
 if(lines.length>100000)throw Error('At most 100,000 rows');
 const number=x=>x.trim()===''?null:Number(x),rows=[],seen=new Set();
 for(const line of lines){if(!line.trim())continue;const a=line.split(',');if(a.length!==9)throw Error('Invalid CSV row; IDs must not contain commas');
 const [id,time]=a,lat=number(a[2]),lon=number(a[3]),depth=number(a[4]),u=number(a[5]),v=number(a[6]),T=number(a[7]),S=number(a[8]),ms=Date.parse(time);
 if(!id.trim()||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(time)||!finite(ms)||!finite(lat)||Math.abs(lat)>90||!finite(lon)||Math.abs(lon)>360||!finite(depth)||depth<0||depth>12000)throw Error('Invalid ID, UTC timestamp or coordinate');
 if([u,v,T,S].some(x=>x!==null&&!finite(x))||(u===null)!==(v===null)||[u,v].some(x=>x!==null&&Math.abs(x)>15)||(T!==null&&(T< -5||T>45))||(S!==null&&(S<=0||S>=50))||(u===null&&T===null&&S===null))throw Error('Invalid measurement or incomplete velocity pair');
 const key=[id,ms,lat,wrap(lon),depth].join('|');if(seen.has(key))throw Error('Duplicate sample');seen.add(key);rows.push({id,time,ms,lat,lon,depth,u,v,T,S});
 }if(!rows.length)throw Error('No samples');return rows;
}
export function captureSnapshot(grid,d,{source,origin='',start,options={}}){
 const ms=Date.parse(start);if(!finite(ms)||!finite(d.seconds)||d.seconds<0)throw Error('Set a valid model start time');
 if(!['synthetic','imported'].includes(source))throw Error('Invalid model geography');
 return {source,origin,start:new Date(ms).toISOString(),time:new Date(ms+d.seconds*1000).toISOString(),seconds:d.seconds,options:{...options},nx:grid.nx,ny:grid.ny,b:{...grid.b},
 cells:grid.cells.map((c,i)=>({lat:c.lat,lon:c.lon,wet:c.wet,H:c.H,h:[d.h[0][i],d.h[1][i]],u:[d.ux[0][i],d.ux[1][i]],v:[d.uy[0][i],d.uy[1][i]],T:[d.T[0][i],d.T[1][i]],S:[d.S[0][i],d.S[1][i]]}))};
}
function locate(s,o){
 const b=s.b,lon=b.west+wrap(o.lon-b.west);if(lon<b.west||lon>=b.east||o.lat<b.south||o.lat>=b.north)return null;
 const i=Math.floor((lon-b.west)/(b.east-b.west)*s.nx),j=Math.floor((o.lat-b.south)/(b.north-b.south)*s.ny),k=j*s.nx+i,c=s.cells[k];
 if(!c?.wet||o.depth>c.h[0]+c.h[1])return null;
 const l=o.depth<c.h[0]?0:1;return {k,l,u:c.u[l],v:c.v[l],T:c.T[l],S:c.S[l]};
}
function scalar(pairs){if(!pairs.length)return null;const errors=pairs.map(([m,o])=>m-o),n=errors.length;return {n,bias:errors.reduce((s,x)=>s+x,0)/n,mae:errors.reduce((s,x)=>s+Math.abs(x),0)/n,rmse:Math.sqrt(errors.reduce((s,x)=>s+x*x,0)/n)}}
function metrics(rows){
 const vel=rows.filter(r=>r.obs.u!==null),temp=rows.filter(r=>r.obs.T!==null),salt=rows.filter(r=>r.obs.S!==null);
 const vm=vel.map(r=>Math.hypot(r.model.u-r.obs.u,r.model.v-r.obs.v)),zero=vel.map(r=>Math.hypot(r.obs.u,r.obs.v)),dir=[];
 for(const r of vel){const a=Math.hypot(r.model.u,r.model.v),b=Math.hypot(r.obs.u,r.obs.v);if(a>=.02&&b>=.02)dir.push(Math.acos(Math.max(-1,Math.min(1,(r.model.u*r.obs.u+r.model.v*r.obs.v)/(a*b))))/rad)}
 const rms=a=>a.length?Math.sqrt(a.reduce((s,x)=>s+x*x,0)/a.length):null,vr=rms(vm),zr=rms(zero);
 return {n:rows.length,groups:new Set(rows.map(r=>r.obs.id)).size,velocity:{n:vel.length,vectorRMSE:vr,zeroRMSE:zr,skillVsZero:zr>0?1-vr*vr/(zr*zr):null,u:scalar(vel.map(r=>[r.model.u,r.obs.u])),v:scalar(vel.map(r=>[r.model.v,r.obs.v])),directionN:dir.length,directionMAE:dir.length?dir.reduce((s,x)=>s+x,0)/dir.length:null},temperature:scalar(temp.map(r=>[r.model.T,r.obs.T])),salinity:scalar(salt.map(r=>[r.model.S,r.obs.S]))};
}
export function benchmark(snapshot,rows,{kind='synthetic',source='',heldOut=false,toleranceHours=3,baseline=null}={}){
 if(!['synthetic','observation','estimate'].includes(kind)||!finite(toleranceHours)||toleranceHours<0||toleranceHours>48)throw Error('Invalid comparison settings');
 if(kind!=='synthetic'&&(snapshot.source!=='imported'||!heldOut||!source.trim()))throw Error('Real-data comparison requires imported relief, source identification and held-out confirmation');
 if(baseline&&(baseline.nx!==snapshot.nx||baseline.ny!==snapshot.ny||baseline.origin!==snapshot.origin||baseline.source!==snapshot.source||JSON.stringify(baseline.b)!==JSON.stringify(snapshot.b)||JSON.stringify(baseline.options)!==JSON.stringify(snapshot.options)||baseline.start!==snapshot.start||baseline.seconds!==0||baseline.cells.some((c,i)=>c.wet!==snapshot.cells[i]?.wet||c.H!==snapshot.cells[i]?.H)))throw Error('Persistence baseline must be time zero of the same configuration and grid');
 const matched=[],excluded={time:0,spaceOrDepth:0,invalidModel:0},ts=Date.parse(snapshot.time);
 for(const obs of rows){if(Math.abs(obs.ms-ts)>toleranceHours*3600000){excluded.time++;continue}const model=locate(snapshot,obs);if(!model){excluded.spaceOrDepth++;continue}if(![model.u,model.v,model.T,model.S].every(finite)){excluded.invalidModel++;continue}const prior=baseline?locate(baseline,obs):null;matched.push({obs,model,prior})}
 const result=metrics(matched),paired=matched.filter(r=>r.prior&&[r.prior.u,r.prior.v,r.prior.T,r.prior.S].every(finite));
 const persistence=baseline?{model:metrics(paired),baseline:metrics(paired.map(r=>({...r,model:r.prior})))}:null;
 return {kind,source,heldOut,modelTime:snapshot.time,modelOrigin:snapshot.origin,modelOptions:snapshot.options,toleranceHours,total:rows.length,excluded,metrics:result,persistence,matched};
}
export const template='id,time,latitude,longitude,depth_m,u_m_s,v_m_s,temperature_c,salinity_g_kg';
