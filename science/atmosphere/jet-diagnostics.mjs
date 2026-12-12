// Discrete circulation, divergence and potential vorticity for cell-centered tangent velocity.
export function jetDiagnostics(mesh){
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const d=Math.hypot(...a);return a.map(x=>x/d)},transport=(v,a,b)=>{const s=dot(v,b)/(1+dot(a,b));return v.map((x,i)=>x-s*(a[i]+b[i]))};
 const edges=mesh.edges.map(e=>{const a=mesh.vertices[e.a],b=mesh.vertices[e.b],r=unit(a.map((x,i)=>x+b[i])),n=unit(cross(b,a)),t=cross(r,n);return {...e,r,n,t}});
 return function fields(frame,omega=7.292e-5,axis=[0,0,1]){const ax=unit(axis),N=mesh.cells.length,zeta=new Float64Array(N),divergence=zeta.slice(),pv=zeta.slice();
 if(frame.h.length!==N||frame.velocity.length!==3*N)throw RangeError('Frame shape mismatch');
 for(const e of edges){const {left,right,r,n,t,length}=e,a=transport(Array.from(frame.velocity.subarray(3*left,3*left+3)),mesh.cells[left].center,r),b=transport(Array.from(frame.velocity.subarray(3*right,3*right+3)),mesh.cells[right].center,r),v=a.map((x,i)=>.5*(x+b[i])),circulation=length*dot(v,t),flux=length*dot(v,n);zeta[left]+=circulation;zeta[right]-=circulation;divergence[left]+=flux;divergence[right]-=flux}
 let enstrophy=0,netCirculation=0,netDivergence=0,maxZeta=0;for(let i=0;i<N;i++){const c=mesh.cells[i];netCirculation+=zeta[i];netDivergence+=divergence[i];zeta[i]/=c.area;divergence[i]/=c.area;pv[i]=(zeta[i]+2*omega*dot(ax,c.center))/frame.h[i];enstrophy+=.5*c.area*frame.h[i]*pv[i]**2;maxZeta=Math.max(maxZeta,Math.abs(zeta[i]))}
 return {zeta,divergence,pv,enstrophy,netCirculation,netDivergence,maxZeta};
 }
}
