(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Fields=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// Dimensionless natural units: hbar=c=1. Periodic classical field, L=40.
const L=40,TAU=2*Math.PI;
const omega=(k,m)=>Math.hypot(k,m);
function modes(m,center,width,A){let a=[];for(let j=1;j<=64;j++){let k=TAU*j/L;let w=Math.exp(-.5*((k-center)/width)**2);a.push({k,w,omega:omega(k,m)})}let sum=a.reduce((s,x)=>s+x.w,0);return a.map(x=>({...x,A:A*x.w/sum}))}
function field(x,t,a){let v=0,dt=0,dx=0;for(let o of a){let phase=o.k*(x+10)-o.omega*t;v+=o.A*Math.cos(phase);dt+=o.A*o.omega*Math.sin(phase);dx-=o.A*o.k*Math.sin(phase)}return {v,dt,dx}}
function energy(a){return L/2*a.reduce((s,o)=>s+o.A**2*o.omega**2,0)}
function dispersion(k,m){let w=omega(k,m);return {w,group:w?k/w:null,phase:k?w/k:null,rest:m}}
function numberDensity(q,n){let p0=Math.PI**(-.25)*Math.exp(-q*q/2);if(n===0)return p0*p0;let prev=p0,p=Math.sqrt(2)*q*p0;for(let j=1;j<n;j++){let next=Math.sqrt(2/(j+1))*q*p-Math.sqrt(j/(j+1))*prev;prev=p;p=next}return p*p}
function oscillator(n,w){return {E:(n+.5)*w,excitation:n*w,mean:0,variance:n+.5,qVariance:(n+.5)/w}}
function coherent(q,alpha,theta){let mean=Math.sqrt(2)*alpha*Math.cos(theta);return Math.exp(-((q-mean)**2))/Math.sqrt(Math.PI)}
function poisson(n,mean){let p=Math.exp(-mean);for(let i=1;i<=n;i++)p*=mean/i;return p}
function potential(x,y,a,b){let r2=x*x+y*y;return .5*a*r2+.25*b*r2*r2}
function minima(a,b){let r=a<0?Math.sqrt(-a/b):0;return {r,V:potential(r,0,a,b),curvature:a<0?-2*a:a,angular:a<0?0:a,barrier:a<0?a*a/(4*b):0}}
return {L,TAU,omega,modes,field,energy,dispersion,numberDensity,oscillator,coherent,poisson,potential,minima};
});
