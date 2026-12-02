(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EM=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const K=8.9875517923e9,MU=4*Math.PI*1e-7; // conventional approximate vacuum permeability
function electric(x,y,charges){let Ex=0,Ey=0,V=0;for(const c of charges){let dx=x-c.x,dy=y-c.y,r=Math.hypot(dx,dy);if(r<1e-8)return null;Ex+=K*c.q*dx/r**3;Ey+=K*c.q*dy/r**3;V+=K*c.q/r}return {x:Ex,y:Ey,V,mag:Math.hypot(Ex,Ey)}}
function wire(x,y,wires){let Bx=0,By=0;for(const c of wires){let dx=x-c.x,dy=y-c.y,r2=dx*dx+dy*dy;if(r2<1e-16)return null;let s=MU*c.I/(2*Math.PI*r2);Bx-=s*dy;By+=s*dx}return {x:Bx,y:By,mag:Math.hypot(Bx,By)}}
function loop(N,B,A,f,t,R,I){let w=2*Math.PI*f,theta=w*t,flux=N*B*A*Math.cos(theta),emf=N*B*A*w*Math.sin(theta),peak=N*B*A*w,torque=N*I*A*B*Math.sin(theta);return {theta,flux,emf,peak,current:emf/R,power:emf*emf/R,torque,torquePeak:N*I*A*B}}
function circuit(V,R1,R2,parallel){let R=parallel?1/(1/R1+1/R2):R1+R2,I=V/R,V1=parallel?V:I*R1,V2=parallel?V:I*R2,I1=V1/R1,I2=V2/R2;return {R,I,V1,V2,I1,I2,P1:V1*I1,P2:V2*I2,P:V*I}}
return {K,MU,electric,wire,loop,circuit};
});
