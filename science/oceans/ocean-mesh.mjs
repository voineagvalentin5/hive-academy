// Concentric, stitched ocean grid centered on the fixed observation station.
// Local XY plane (+Z normal) for the official Three.js Water object.
export const earthRadius=6371000;
export function meshProfile(small=false){return Object.freeze({segments:small?128:192,near:small?.38:.25,growth:small?.05:.035,radius:6500})}
export function localSpacing(r,p){return Math.max(p.near+p.growth*r,2*r*Math.sin(Math.PI/p.segments))}
export function bandWeight(r,kMax,p){const samples=2*Math.PI/(kMax*localSpacing(r,p)),q=Math.max(0,Math.min(1,(samples-2)/2));return q*q*(3-2*q)}
// Blend the local tangent-plane experiment into Earth curvature outside the optical patch.
export function horizonSag(r){const q=Math.max(0,Math.min(1,(r-300)/300));return q*q*(3-2*q)*r*r/(earthRadius+Math.sqrt(earthRadius*earthRadius-r*r))}
export function oceanRings(p=meshProfile()){
 if(!Number.isInteger(p.segments)||p.segments<16||p.segments>256||!Number.isFinite(p.near)||p.near<=0||!Number.isFinite(p.growth)||p.growth<=0||!Number.isFinite(p.radius)||p.radius<10||p.radius>10000)throw Error('Invalid ocean mesh profile');
 const radii=[];let r=0;while(r<p.radius){r=Math.min(p.radius,r+p.near+p.growth*r);radii.push(r);if(radii.length>2000)throw Error('Excessive ocean rings')}
 const n=p.segments,position=new Float32Array((1+radii.length*n)*3),indices=new Uint32Array((2*radii.length-1)*n*3);let k=0;
 for(let j=0;j<radii.length;j++)for(let i=0;i<n;i++){const angle=2*Math.PI*i/n,idx=1+j*n+i;position[3*idx]=radii[j]*Math.cos(angle);position[3*idx+1]=-radii[j]*Math.sin(angle);}
 for(let i=0;i<n;i++){indices[k++]=0;indices[k++]=1+(i+1)%n;indices[k++]=1+i;}
 for(let j=1;j<radii.length;j++)for(let i=0;i<n;i++){const a=1+(j-1)*n+i,b=1+(j-1)*n+(i+1)%n,c=a+n,d=b+n;indices.set([a,b,c,b,d,c],k);k+=6}
 return {position,indices,radii,profile:p,vertices:position.length/3,triangles:indices.length/3};
}
