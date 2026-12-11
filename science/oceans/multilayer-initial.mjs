// R6 initialization from native, explicitly bounded profiles. No missing-depth extrapolation.
import {verticalGrid,DEFAULT_DEPTHS} from './multilayer-model.mjs';
import {layerMean} from './preprocess-data.mjs';
export function multilayerRequests(grid,depths=DEFAULT_DEPTHS,options={}){
 const z=verticalGrid(grid,depths,options),nodes=[];
 for(let i=0;i<z.N;i++)if(z.area[i]){const c=grid.cells[i];nodes.push({id:'c'+i,lat:c.lat,lon:c.lon,layers:Array.from({length:z.levels[i]},(_,k)=>[z.depths[k],z.depths[k]+z.h[k*z.N+i]])})}
 for(let e=0;e<z.E;e++){const q=grid.edges[e],a=grid.cells[q.a],b=grid.cells[q.b],L=Math.min(z.levels[q.a],z.levels[q.b]);nodes.push({id:'f'+e,lat:(a.lat+b.lat)/2,lon:(a.lon+b.lon)/2,layers:Array.from({length:L},(_,k)=>[z.depths[k],z.depths[k]+z.face[k*z.E+e]/q.width])})}
 return {schema:1,depths:z.depths,nx:grid.nx,ny:grid.ny,region:grid.region,nodes};
}
export function assembleMultilayer(grid,request,source,options={}){
 if(JSON.stringify(multilayerRequests(grid,request.depths,options))!==JSON.stringify(request))throw Error('Multilayer request mismatch');
 const z=verticalGrid(grid,request.depths,options),kind=source.source?.tracerKind;
 if(!['legacy','CT_SA'].includes(kind)||!Number.isFinite(Date.parse(source.time)))throw Error('Explicit tracer convention and source time required');
 const ids=new Set(request.nodes.map(x=>x.id)),byId=new Map();for(const q of source.profiles){if(!ids.has(q.id)||byId.has(q.id))throw Error('Unexpected/duplicate profile');byId.set(q.id,q)}
 const T=new Float64Array(z.h.length),S=T.slice(),u=new Float64Array(z.face.length);
 for(const node of request.nodes){const profile=byId.get(node.id);if(!profile)throw Error('Missing profile '+node.id);const i=Number(node.id.slice(1));
 for(let k=0;k<node.layers.length;k++){const [a,b]=node.layers[k],v=layerMean(profile.bins,a,b);if(kind==='CT_SA'&&(v[0]<-2.5||v[0]>35||v[1]<20||v[1]>42))throw Error('CT/SA outside supported domain');
 if(node.id[0]==='c'){T[k*z.N+i]=v[0];S[k*z.N+i]=v[1]}else u[k*z.E+i]=v[2+grid.edges[i].axis]}}
 return {T,S,u,tracerKind:kind,time:source.time};
}
