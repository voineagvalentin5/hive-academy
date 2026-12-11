// Experimental hydrostatic pressure anomaly relative to a prescribed, horizontally
// uniform reference density profile. Piecewise-linear reference, constant layer anomalies.
// Compare pressures at the SAME physical depth across each same-layer face.
export function referenceProfile(points){
 if(!Array.isArray(points)||points.length<2||points.length>20000||points[0][0]!==0||points.some((p,i)=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||p[1]<990||p[1]>1060||(i&&(p[0]<=points[i-1][0]||p[1]<points[i-1][1]-1e-10))))throw Error('Require stable reference density profile from zero depth');
 const z=points.map(p=>p[0]),r=points.map(p=>p[1]),I=[0];
 for(let i=1;i<z.length;i++)I.push(I[i-1]+(z[i]-z[i-1])*(r[i]+r[i-1])/2);
 function integral(x){if(x<0)return x*r[0];if(x>z.at(-1)+1e-8)throw Error('Reference profile does not cover water depth');let a=0,b=z.length-1;while(b-a>1){const m=(a+b)>>1;if(z[m]<=x)a=m;else b=m}const d=x-z[a];return I[a]+r[a]*d+.5*(r[b]-r[a])/(z[b]-z[a])*d*d}
 return {mean:(a,b)=>{if(!(b>a))throw Error('Invalid reference interval');return (integral(b)-integral(a))/(b-a)}};
}
export function hydrostaticColumns(grid,f,profile){
 const n=grid.cells.length,top=new Float64Array(n),mid=top.slice(),bottom=top.slice(),a=top.slice(),b=top.slice();
 for(let i=0;i<n;i++)if(grid.cells[i].wet){bottom[i]=grid.cells[i].H;mid[i]=bottom[i]-f.h[1][i];top[i]=mid[i]-f.h[0][i];a[i]=f.rho[0][i]-profile.mean(top[i],mid[i]);b[i]=f.rho[1][i]-profile.mean(mid[i],bottom[i]);}
 return {top,mid,bottom,a,b};
}
export function pressureFace(c,i,j,layer,gravity,rho0,distance){
 const l=layer===0?c.top:c.mid,h=layer===0?c.mid:c.bottom,lo=Math.max(l[i],l[j]),hi=Math.min(h[i],h[j]);
 if(!(hi>lo))throw Error('No same-layer physical overlap at pressure face; requires cross-layer transport');
 const z=(lo+hi)/2;
 const p=k=>c.a[k]*(Math.min(z,c.mid[k])-c.top[k])+c.b[k]*Math.max(0,z-c.mid[k]);
 return -gravity/rho0*(p(j)-p(i))/distance;
}
