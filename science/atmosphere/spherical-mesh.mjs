// Closed oriented geodesic triangular mesh; conservative prescribed solid-body tracer transport.
export function sphericalMesh(level=3,radius=6371220){
 if(!Number.isInteger(level)||level<0||level>6||!Number.isFinite(radius)||radius<=0)throw RangeError('Invalid mesh');
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const d=Math.hypot(...a);return a.map(x=>x/d)};
 const vertices=[[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]];
 let triangles=[];for(let i=0;i<4;i++){triangles.push([i,(i+1)%4,4],[(i+1)%4,i,5])}
 for(let k=0;k<level;k++){const cache=new Map(),next=[];function mid(a,b){const key=a<b?a+':'+b:b+':'+a;if(!cache.has(key)){cache.set(key,vertices.length);vertices.push(unit(vertices[a].map((x,i)=>x+vertices[b][i])))}return cache.get(key)}
 for(const [a,b,c] of triangles){const d=mid(a,b),e=mid(b,c),f=mid(c,a);next.push([a,d,f],[d,b,e],[f,e,c],[d,e,f])}triangles=next}
 const cells=[],edges=[],lookup=new Map();let totalArea=0;
 for(let i=0;i<triangles.length;i++){const ids=triangles[i], [a,b,c]=ids.map(k=>vertices[k]),det=dot(a,cross(b,c));if(!(det>0))throw Error('Invalid orientation');const area=2*Math.atan2(det,1+dot(a,b)+dot(b,c)+dot(c,a))*radius*radius;totalArea+=area;const center=unit(a.map((v,k)=>v+b[k]+c[k]));cells.push({ids,area,center});
 for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],key=a<b?a+':'+b:b+':'+a;if(lookup.has(key)){const e=edges[lookup.get(key)];if(e.right!==-1||e.a!==b||e.b!==a)throw Error('Nonmanifold edge');e.right=i}else{lookup.set(key,edges.length);edges.push({a,b,left:i,right:-1,length:radius*Math.acos(Math.max(-1,Math.min(1,dot(vertices[a],vertices[b]))))})}}}
 if(edges.some(e=>e.right<0))throw Error('Open mesh');return {level,radius,vertices,cells,edges,totalArea};
}
export function sphericalTransport({mesh,axis=[0,0,1],U=38.6,initial,cfl=.8,scheme='donor'}={}){
 if(!mesh||!Array.isArray(axis)||axis.length!==3||!axis.every(Number.isFinite)||!Number.isFinite(U)||!Number.isFinite(cfl)||cfl<=0||cfl>1||!['donor','limited'].includes(scheme)||typeof initial!=='function')throw RangeError('Invalid transport parameters');
 const norm=Math.hypot(...axis);if(!norm)throw RangeError('Zero axis');const a=axis.map(x=>x/norm),N=mesh.cells.length,areas=Float64Array.from(mesh.cells,c=>c.area),flux=Float64Array.from(mesh.edges,e=>U*mesh.radius*a.reduce((s,x,k)=>s+x*(mesh.vertices[e.b][k]-mesh.vertices[e.a][k]),0)),out=new Float64Array(N),div=new Float64Array(N);
 for(let j=0;j<flux.length;j++){const {left,right}=mesh.edges[j],q=flux[j];div[left]+=q;div[right]-=q;if(q>0)out[left]+=q;else out[right]-=q}
 let rate=0,maxDivergence=0;for(let i=0;i<N;i++){rate=Math.max(rate,out[i]/areas[i]);maxDivergence=Math.max(maxDivergence,Math.abs(div[i]/areas[i]))}
 let q=Float64Array.from(mesh.cells,c=>initial(c.center)),time=0,steps=0;
 if(q.some(x=>!Number.isFinite(x)||x<0))throw RangeError('Initial tracer must be finite and nonnegative');
 function totals(q){let mass=0,min=Infinity,max=-Infinity;for(let i=0;i<N;i++){mass+=q[i]*areas[i];min=Math.min(min,q[i]);max=Math.max(max,q[i])}return {mass,min,max}}
 const start=totals(q);
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const d=Math.hypot(...a);return a.map(x=>x/d)};
 const neighbors=Array.from({length:N},()=>[]);for(const e of mesh.edges){neighbors[e.left].push(e.right);neighbors[e.right].push(e.left)}
 const geometry=mesh.cells.map((c,i)=>{const r=c.center,x=unit(cross(Math.abs(r[2])<.9?[0,0,1]:[1,0,0],r)),y=cross(r,x);const points=neighbors[i].map(j=>({j,x:dot(mesh.cells[j].center,x),y:dot(mesh.cells[j].center,y)}));let xx=0,xy=0,yy=0;for(const p of points){xx+=p.x*p.x;xy+=p.x*p.y;yy+=p.y*p.y}return {x,y,points,xx,xy,yy,det:xx*yy-xy*xy}});
 const faces=mesh.edges.map(e=>{const r=unit(mesh.vertices[e.a].map((v,k)=>v+mesh.vertices[e.b][k])),l=geometry[e.left],h=geometry[e.right];return [dot(r,l.x),dot(r,l.y),dot(r,h.x),dot(r,h.y)]});
 function euler(v,dt){
 const d=new Float64Array(N);for(let j=0;j<flux.length;j++){const {left,right}=mesh.edges[j],F=flux[j]*v[flux[j]>=0?left:right];d[left]-=F;d[right]+=F}
 const low=v.map((x,i)=>x+dt*d[i]/areas[i]);if(scheme==='donor')return low;
 const lo=v.slice(),hi=v.slice(),gx=new Float64Array(N),gy=gx.slice(),pos=gx.slice(),neg=gx.slice(),cor=new Float64Array(flux.length);
 for(let i=0;i<N;i++){const g=geometry[i];let bx=0,by=0;for(const p of g.points){const a=v[p.j];lo[i]=Math.min(lo[i],a);hi[i]=Math.max(hi[i],a);bx+=p.x*(a-v[i]);by+=p.y*(a-v[i])}gx[i]=(g.yy*bx-g.xy*by)/g.det;gy[i]=(g.xx*by-g.xy*bx)/g.det}
 for(let j=0;j<flux.length;j++){const {left,right}=mesh.edges[j],up=flux[j]>=0?left:right,k=up===left?0:2,f=faces[j],value=v[up]+gx[up]*f[k]+gy[up]*f[k+1],bounded=Math.max(lo[up],Math.min(hi[up],value)),a=dt*flux[j]*(bounded-v[up]);cor[j]=a;if(a>=0){neg[left]+=a;pos[right]+=a}else{pos[left]-=a;neg[right]-=a}}
 const rp=pos.map((p,i)=>p?Math.min(1,Math.max(0,(hi[i]-low[i])*areas[i]/p)):1),rn=neg.map((p,i)=>p?Math.min(1,Math.max(0,(low[i]-lo[i])*areas[i]/p)):1);
 for(let j=0;j<flux.length;j++){const {left,right}=mesh.edges[j],a=cor[j],f=a>=0?Math.min(rn[left],rp[right]):Math.min(rp[left],rn[right]);low[left]-=f*a/areas[left];low[right]+=f*a/areas[right]}
 return low;
 }
 function advance(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>31*86400||time+seconds>366*86400)throw RangeError('Time outside range');const end=time+seconds;while(time<end-1e-8){const dt=Math.min(end-time,rate?cfl/rate:Infinity),p=euler(q,dt),v=euler(p,dt);q=q.map((x,i)=>.5*(x+v[i]));if(q.some(x=>!Number.isFinite(x)||x<-1e-13))throw Error('Tracer positivity failure');time+=dt;steps++}return diagnostics()}
 function diagnostics(){const t=totals(q);return {...t,mean:t.mass/mesh.totalArea,massError:start.mass?(t.mass-start.mass)/start.mass:0,time,steps,maxDivergence,values:q.slice()}}
 return {advance,diagnostics,rate,scheme};
}
