// Williamson-style solid-body advection and balanced spherical shallow water. Cartesian unit directions avoid pole singularities.
export function sphericalReference({radius=6371220,omega=7.292e-5,g=9.80616,U=2*Math.PI*6371220/(12*86400),H=29400/9.80616,axis=[0,0,1]}={}){
 if(![radius,omega,g,U,H].every(Number.isFinite)||radius<=0||g<=0||H<=0||!Array.isArray(axis)||axis.length!==3||!axis.every(Number.isFinite))throw RangeError('Invalid parameters');
 const norm=Math.hypot(...axis);if(!norm)throw RangeError('Invalid axis');const a=axis.map(x=>x/norm),B=(radius*omega*U+.5*U*U)/g;if(H-Math.max(B,0)<=0)throw RangeError('Nonpositive layer');
 const dot=(v,w)=>v.reduce((s,x,i)=>s+x*w[i],0),cross=(v,w)=>[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]];
 function unit(r){if(!Array.isArray(r)||r.length!==3||!r.every(Number.isFinite)||Math.abs(Math.hypot(...r)-1)>1e-10)throw RangeError('Expected unit direction');return r}
 function at(r){unit(r);const mu=dot(a,r),velocity=cross(a,r).map(x=>U*x),f=2*omega*mu,h=H-B*mu*mu,gradMu=a.map((x,i)=>(x-mu*r[i])/radius),pressure=gradMu.map(x=>2*g*B*mu*x),coriolis=cross(r,velocity).map(x=>-f*x),advection=gradMu.map(x=>U*U*mu*x);
 return {mu,velocity,f,h,pressure,coriolis,advection,residual:advection.map((x,i)=>x-pressure[i]-coriolis[i])}}
 function rotate(r,t){unit(r);if(!Number.isFinite(t))throw RangeError('Invalid time');const q=U*t/radius,c=Math.cos(q),s=Math.sin(q),b=cross(a,r),d=dot(a,r);return r.map((x,i)=>c*x+s*b[i]+(1-c)*d*a[i])}
 function tracer(r,t,{center=[1,0,0],width=.25}={}){unit(center);if(!Number.isFinite(width)||width<=0||width>Math.PI)throw RangeError('Invalid tracer width');const q=Math.acos(Math.max(-1,Math.min(1,dot(rotate(r,-t),center))));return q<width?.5*(1+Math.cos(Math.PI*q/width)):0}
 return {radius,omega,g,U,H,axis:a,B,at,rotate,tracer,meanDepth:H-B/3,meanKinetic:.5*U*U*(2*H/3-2*B/15),period:U===0?Infinity:2*Math.PI*radius/Math.abs(U)};
}
