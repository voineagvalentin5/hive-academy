import assert from 'node:assert/strict';
import {oceanRings,meshProfile,localSpacing,bandWeight,horizonSag,earthRadius} from '../ocean-mesh.mjs';
import {spectralSea} from '../spectral-sea.mjs';
for(const small of [false,true]){
 const p=meshProfile(small),m=oceanRings(p),N=p.segments,edges=new Map();assert.equal(m.radii.at(-1),6500);assert.equal(m.vertices,1+m.radii.length*N);assert.equal(m.triangles,(2*m.radii.length-1)*N);
 for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3);assert(a<m.vertices&&b<m.vertices&&c<m.vertices);const x=m.position;assert((x[3*b]-x[3*a])*(x[3*c+1]-x[3*a+1])-(x[3*b+1]-x[3*a+1])*(x[3*c]-x[3*a])>0);for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=Math.min(u,v)+':'+Math.max(u,v);edges.set(key,(edges.get(key)||0)+1)}}
 assert([...edges.values()].every(v=>v===1||v===2));assert.equal([...edges.values()].filter(v=>v===1).length,N);
 for(let i=1;i<m.radii.length;i++){const r=m.radii[i];assert(r>m.radii[i-1]);assert(r-m.radii[i-1]<=localSpacing(r,p)+1e-9)}
 for(const k of [.3,1.2,4.5]){let prev=1;for(let r=0;r<=6500;r+=.5){const w=bandWeight(r,k,p);assert(w>=0&&w<=prev+1e-12);prev=w}assert.equal(prev,0)}
 const sea=spectralSea({n:small?32:64,wind:0}),frame=sea.frame(0);for(const r of [0,100,300,500,6500])assert(Math.abs(sea.sample(frame,r,0,0,{mesh:p}).height+horizonSag(r))<1e-10);
 console.log('Stitched ocean mesh',small?'mobile':'desktop',m.vertices,'vertices',m.triangles,'triangles',m.radii.length,'rings',p.near,'m near radial spacing');
}
assert.equal(horizonSag(300),0);assert(Math.abs(horizonSag(6500)-6500**2/(2*earthRadius))<.00001);assert(horizonSag(600)>0);
