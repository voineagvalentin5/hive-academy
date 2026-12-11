import {sphericalMesh,sphericalTransport} from './spherical-mesh.mjs';
function meshChecks(sphericalMesh,sphericalTransport){
 let assertions=0,maxArea=0,maxMass=0,maxConstant=0,maxDivergence=0;const rows=[];
 const check=(c,m)=>{assertions++;if(!c)throw Error(m)};
 const R=6371220,U=2*Math.PI*R/(12*86400),T=3*86400;
 for(const level of [1,2,3,4,5]){const mesh=sphericalMesh(level,R),area=Math.abs(mesh.totalArea/(4*Math.PI*R*R)-1);maxArea=Math.max(maxArea,area);check(mesh.cells.length===8*4**level,'cell count');check(mesh.vertices.length-mesh.edges.length+mesh.cells.length===2,'Euler characteristic');check(area<1e-12,'global area');check(mesh.edges.length===mesh.cells.length*1.5,'edge count');
 for(const axis of [[0,0,1],[0,1,0],[1,2,3]]){const a=sphericalTransport({mesh,axis,U,initial:()=>1}),r=a.advance(T),err=Math.max(...r.values.map(x=>Math.abs(x-1)));maxConstant=Math.max(maxConstant,err);maxDivergence=Math.max(maxDivergence,r.maxDivergence);check(err<1e-11,'constant field');check(Math.abs(r.massError)<1e-12,'constant mass');}}
 for(const axis of [[0,0,1],[0,1,0]]){let prev=Infinity;for(const level of [3,4,5]){const mesh=sphericalMesh(level,R),bell=(r,center)=>{const d=Math.acos(Math.max(-1,Math.min(1,r.reduce((s,x,i)=>s+x*center[i],0))));return d<.5?.5*(1+Math.cos(Math.PI*d/.5)):0},center=[1,0,0],target=axis[2]?[0,1,0]:[0,0,-1],a=sphericalTransport({mesh,axis,U,initial:r=>bell(r,center)}),v=a.advance(T);let e=0,z=0;for(let i=0;i<mesh.cells.length;i++){const c=mesh.cells[i],ref=bell(c.center,target);e+=c.area*(v.values[i]-ref)**2;z+=c.area*ref*ref}const error=Math.sqrt(e/z);rows.push({axis,level,cells:mesh.cells.length,error,massError:v.massError,peak:v.max,steps:v.steps});maxMass=Math.max(maxMass,Math.abs(v.massError));check(error<prev,'refinement');prev=error;check(Math.abs(v.massError)<1e-12,'bell conservation');check(v.min>=-1e-13&&v.max<=1+1e-12,'bounds');}}
 return {assertions,maxArea,maxMass,maxConstant,maxDivergence,rows};
}
console.log(JSON.stringify(meshChecks(sphericalMesh,sphericalTransport),null,2));
