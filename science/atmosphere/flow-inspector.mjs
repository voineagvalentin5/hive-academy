// Display-only velocity interpolation and spherical tracer trajectories; no solver feedback.
export function flowSampler(mesh){
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=r=>{const d=Math.hypot(...r);if(!d)throw RangeError('Zero direction');return r.map(x=>x/d)},transport=(v,a,b)=>{const d=dot(v,b)/(1+dot(a,b));return v.map((x,i)=>x-d*(a[i]+b[i]))};
 const centers=mesh.cells.map(c=>c.center),adj=Array.from({length:centers.length},()=>[]);for(const e of mesh.edges){adj[e.left].push(e.right);adj[e.right].push(e.left)}
 function nearest(r){let best=0,score=-Infinity;for(let i=0;i<centers.length;i++){const d=dot(r,centers[i]);if(d>score){best=i;score=d}}return best}
 function local(r,hint){let i=hint;if(!Number.isInteger(i)||i<0||i>=centers.length)return nearest(r);for(let count=0;count<centers.length;count++){let k=i,d=dot(r,centers[i]);for(const j of adj[i]){const t=dot(r,centers[j]);if(t>d+1e-14){k=j;d=t}}if(k===i)return i;i=k}return nearest(r)}
 function sample(frame,r,hint){const i=local(r,hint),ids=[i,...adj[i]],v=[0,0,0];let total=0,h=0;
 for(const j of ids){const c=centers[j],d=Math.max(1e-12,2*(1-dot(r,c))),w=1/d,a=transport(Array.from(frame.velocity.subarray(3*j,3*j+3)),c,r);total+=w;h+=w*frame.h[j];for(let k=0;k<3;k++)v[k]+=w*a[k]}
 return {cell:i,velocity:v.map(x=>x/total),h:h/total}}
 function advance(r,frame0,frame1,dt,hint){const a=sample(frame0,r,hint),mid=unit(r.map((x,k)=>x+.5*dt*a.velocity[k]/mesh.radius)),b=sample(frame0,mid,a.cell),c=sample(frame1,mid,b.cell),v=b.velocity.map((x,k)=>.5*(x+c.velocity[k])),next=unit(r.map((x,k)=>x+dt*v[k]/mesh.radius));return {r:next,cell:c.cell}}
 function inspect(frame,r,omega,axis=[0,0,1]){const i=nearest(r),c=centers[i],v=Array.from(frame.velocity.subarray(3*i,3*i+3)),lon=Math.atan2(c[1],c[0]),lat=Math.asin(c[2]),east=[-Math.sin(lon),Math.cos(lon),0],north=cross(c,east),u=dot(v,east),n=dot(v,north),speed=Math.hypot(...v);return {cell:i,lat:lat*180/Math.PI,lon:lon*180/Math.PI,h:frame.h[i],east:u,north:n,speed,direction:speed<1e-10?null:(Math.atan2(u,n)*180/Math.PI+360)%360,coriolis:2*omega*dot(axis,c)}}
 return {nearest,sample,advance,inspect};
}
