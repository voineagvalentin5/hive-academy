// Geometry uses measured C-alpha coordinates with an illustrative interpolated ribbon.
import {protein} from './protein-data.mjs';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
export const palette={helix:[.20,.68,.91],sheet:[.92,.66,.22],loop:[.63,.56,.86],bridge:[1,.76,.30],residue:[.89,.97,1]};
export const center=protein.residues.reduce((v,r)=>add(v,r.xyz),[0,0,0]).map(v=>v/protein.residues.length);
export const centered=p=>sub(p,center);
const points=protein.residues.map(r=>centered(r.xyz));
function cat(i,t){let p0=points[Math.max(0,i-1)],p1=points[i],p2=points[Math.min(45,i+1)],p3=points[Math.min(45,i+2)];return p1.map((v,j)=>.5*((2*v)+(-p0[j]+p2[j])*t+(2*p0[j]-5*v+4*p2[j]-p3[j])*t*t+(-p0[j]+3*v-3*p2[j]+p3[j])*t*t*t))}
export function ribbon(){const rings=[],tris=[],steps=8,sides=10;let prev=null;for(let k=0;k<=45*steps;k++){let i=Math.min(44,Math.floor(k/steps)),t=k/steps-i,p=cat(i,t),a=cat(i,Math.max(0,t-.002)),b=cat(i,Math.min(1,t+.002)),tangent=norm(sub(b,a));let nr=prev?sub(prev,mul(tangent,dot(prev,tangent))):cross(tangent,[0,1,0]);if(Math.hypot(...nr)<1e-5)nr=cross(tangent,[1,0,0]);nr=norm(nr);prev=nr;let bin=norm(cross(tangent,nr)),n=Math.min(46,Math.round(k/steps)+1),kind=protein.residues[n-1].kind;let w=kind==='helix'?.83:kind==='sheet'?1.12:.28,h=kind==='loop'?.28:.18;
if(kind==='sheet'){let end=n<=4?4:35,remaining=end-(k/steps+1);if(remaining<.9)w*=Math.max(.18,(remaining+.18)/1.08)*1.5}
let ring=[];for(let j=0;j<sides;j++){let angle=j*Math.PI*2/sides;ring.push(add(p,add(mul(nr,w*Math.cos(angle)),mul(bin,h*Math.sin(angle)))))}rings.push({ring,n,kind})}
for(let k=1;k<rings.length;k++){let a=rings[k-1],b=rings[k];for(let j=0;j<sides;j++){let jj=(j+1)%sides;for(let v of [[a.ring[j],b.ring[j],b.ring[jj]],[a.ring[j],b.ring[jj],a.ring[jj]]])tris.push({v,n:b.n,kind:b.kind})}}
return tris}
export const geometry=ribbon();
export function normal(v){return norm(cross(sub(v[1],v[0]),sub(v[2],v[0])))}
