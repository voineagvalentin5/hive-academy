import {regionalGrid} from './coupled-region.mjs';
import {makeGrid} from './velocity-grid.mjs';
import {parseRelief} from './relief-data.mjs';
import {parseInitial,prepareInitial,initialHeader,teosInitialHeader} from './initial-data.mjs';
const valid=Number.isFinite,wrapNode=x=>((x%360)+360)%360;
// Lattice contains cell centers and internal face midpoints, at half the model spacing.
export function requestProfiles(reliefCSV,{region='atlantic',nx=24,ny=16}={}){
 const grid=regionalGrid({region,nx,ny,relief:makeGrid(parseRelief(reliefCSV),['z'])}),b=grid.b,dx=(b.east-b.west)/nx/2,dy=(b.north-b.south)/ny/2;
 const nodes=Array.from({length:(2*nx+1)*(2*ny+1)},(_,k)=>{const i=k%(2*nx+1),j=Math.floor(k/(2*nx+1));return {id:k,lat:b.south+j*dy,lon:wrapNode(b.west+i*dx),layers:null}});
 const node=(i,j)=>nodes[j*(2*nx+1)+i],set=(p,a,b)=>{p.layers=[[0,a],[a,a+b]]};
 for(const c of grid.cells)if(c.wet)set(node(2*c.i+1,2*c.j+1),c.upper,c.deep);
 for(const e of grid.edges){const a=grid.cells[e.a],b=grid.cells[e.b];set(node(a.i+b.i+1,a.j+b.j+1),Math.min(a.upper,b.upper),Math.min(a.deep,b.deep))}
 return {region,nx,ny,wet:grid.wet,faces:grid.edges.length,nodes,requested:nodes.filter(p=>p.layers).length};
}
// Piecewise-constant source depth cells; explicit bounds, no extrapolation or gap filling.
export function layerMean(bins,top,bottom){
 if(!valid(top)||!valid(bottom)||top<0||bottom<=top)throw Error('Invalid target layer');
 let prev=0,covered=0,integral=[0,0,0,0];
 for(const b of bins){if(!Array.isArray(b)||b.length!==6||!valid(b[0])||!valid(b[1])||b[0]<0||b[1]<=b[0]||b[0]<prev-1e-7)throw Error('Invalid/overlapping source depth bounds');prev=b[1];
 const w=Math.max(0,Math.min(bottom,b[1])-Math.max(top,b[0]));if(!w)continue;
 const v=b.slice(2);if(!v.every(valid)||v[0]<-5||v[0]>45||v[1]<=0||v[1]>=50||Math.abs(v[2])>5||Math.abs(v[3])>5)throw Error('Invalid or missing source value within layer');
 covered+=w;for(let k=0;k<4;k++)integral[k]+=w*v[k];
 }
 if(Math.abs(covered-(bottom-top))>1e-6)throw Error('Incomplete vertical coverage: '+covered+' / '+(bottom-top)+' m');
 return integral.map(x=>x/(bottom-top));
}
export function assembleInitial(reliefCSV,request,profiles){
 const rebuilt=requestProfiles(reliefCSV,request);if(JSON.stringify(rebuilt)!==JSON.stringify(request))throw Error('Request grid does not match relief');
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(profiles.time)||!valid(Date.parse(profiles.time)))throw Error('Invalid source timestamp');
 const byId=new Map();for(const p of profiles.profiles){if(byId.has(p.id))throw Error('Duplicate profile ID');if(!request.nodes[p.id]?.layers)throw Error('Unexpected profile ID');byId.set(p.id,p)}
 const kind=profiles.source?.tracerKind??'legacy';if(!['legacy','CT_SA'].includes(kind))throw Error('Unknown tracer convention');
 const lines=[kind==='CT_SA'?teosInitialHeader:initialHeader],errors=[];
 for(const p of request.nodes){let values=null;if(p.layers){try{const profile=byId.get(p.id);if(!profile)throw Error('Missing profile');values=p.layers.map(([a,b])=>layerMean(profile.bins,a,b));if(kind==='CT_SA'&&values.some(v=>v[0]<-2.5||v[0]>35||v[1]<20||v[1]>42))throw Error('CT/SA outside supported density domain')}catch(e){errors.push({id:p.id,lat:p.lat,lon:p.lon,reason:e.message})}}
 for(let l=0;l<2;l++)lines.push([profiles.time,p.lat,p.lon,l,...(values?values[l]:['','','',''])].join(','));
 }
 if(errors.length)return {ok:false,requested:request.requested,failed:errors.length,errors};
 const csv=lines.join('\n')+'\n',grid=regionalGrid({nx:request.nx,ny:request.ny,region:request.region,relief:makeGrid(parseRelief(reliefCSV),['z'])});
 prepareInitial(grid,parseInitial(csv));return {ok:true,csv,requested:request.requested,wet:grid.wet,faces:grid.edges.length};
}
