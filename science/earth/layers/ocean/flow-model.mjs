// Vendored unchanged from the Ocean Dynamics Atlas (science/oceans/flow-model.mjs), branch ocean-dynamics-atlas @ 7e46bd2 (PR #38). See UPSTREAM.md.
// Analytic classroom flow, not a measured ocean velocity product.
export const wrap01=x=>x-Math.floor(x);
export function hash(i){let x=Math.imul(i+1,0x9e3779b1);x^=x>>>16;x=Math.imul(x,0x85ebca6b);x^=x>>>13;return (x>>>0)/4294967296}
// Parametric ribbon tracers: equal-arc longitudinal coordinate and lane offset.
// The varying lane speed is illustrative. The boundary is a respawn, not conservation.
export function ribbonTracer(i,count,time,rate){
 const lane=2*hash(i*3+1)-1,phase=wrap01(i/count+hash(i*3+2)*.09);
 const u=wrap01(phase+time*rate*(.72+.28*(1-lane*lane)));
 return {u,lane:lane*.86+.09*Math.sin(6*Math.PI*u+hash(i*3+3)*2*Math.PI),fade:Math.min(1,u*18,(1-u)*18)};
}
// Incompressible planar analytic flow: uniform jet plus Gaussian vortex.
// x,y in km; velocities in km/hour; omega in radians/hour.
export function velocity(x,y,{jet=0,omega=.025,radius=50,cx=0,cy=0}={}){
 const dx=x-cx,dy=y-cy,k=omega*Math.exp(-(dx*dx+dy*dy)/(radius*radius));
 return [jet-k*dy,k*dx];
}
export function rk4(x,y,dt,params,out=[0,0]){
 const a=velocity(x,y,params),b=velocity(x+dt*a[0]/2,y+dt*a[1]/2,params),
 c=velocity(x+dt*b[0]/2,y+dt*b[1]/2,params),d=velocity(x+dt*c[0],y+dt*c[1],params);
 out[0]=x+dt*(a[0]+2*b[0]+2*c[0]+d[0])/6;
 out[1]=y+dt*(a[1]+2*b[1]+2*c[1]+d[1])/6;
 return out;
}
