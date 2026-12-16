(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Optics=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const C=299792458,H=6.62607015e-34,E=1.602176634e-19,rad=Math.PI/180,deg=180/Math.PI;
function interfaceRay(n1,n2,i){let a=i*rad,s=n1/n2*Math.sin(a),critical=n1>n2?Math.asin(n2/n1)*deg:null;if(s>1+1e-12)return {i,r:null,R:1,T:0,critical,tir:true};let b=Math.asin(Math.min(1,s)),ci=Math.cos(a),ct=Math.cos(b),rs=(n1*ci-n2*ct)/(n1*ci+n2*ct),rp=(n2*ci-n1*ct)/(n2*ci+n1*ct),R=(rs*rs+rp*rp)/2;return {i,r:b*deg,R,T:1-R,critical,tir:false}}
function fresnel(n1,n2,i){let a=i*rad,s=n1/n2*Math.sin(a),critical=n1>n2?Math.asin(n2/n1)*deg:null,brewster=Math.atan(n2/n1)*deg;if(s>1+1e-12)return {i,reflect:i,r:null,rs:null,rp:null,Rs:1,Rp:1,R:1,Ts:0,Tp:0,T:0,critical,brewster,tir:true};let b=Math.asin(Math.min(1,s)),ci=Math.cos(a),ct=Math.cos(b),rs=(n1*ci-n2*ct)/(n1*ci+n2*ct),rp=(n2*ci-n1*ct)/(n2*ci+n1*ct),Rs=rs*rs,Rp=rp*rp,R=(Rs+Rp)/2;return {i,reflect:i,r:b*deg,rs,rp,Rs,Rp,R,Ts:1-Rs,Tp:1-Rp,T:1-R,critical,brewster,tir:false}}
function evanescentDepth(n1,n2,i,lambda){let q=(n1*Math.sin(i*rad))**2-n2*n2;return q>0?lambda/(2*Math.PI*Math.sqrt(q)):null}
function glass(lambda,dispersion=1){return 1.50+dispersion*.004/(lambda/1000)**2}
function prism(lambda,i,dispersion=1){let n=glass(lambda,dispersion),r1=Math.asin(Math.sin(i*rad)/n)*deg,r2=60-r1,s=n*Math.sin(r2*rad),inside=r1-30,exit=s>1?null:30-Math.asin(s)*deg;return {n,r1,r2,inside,incident:i-30,exit,deviation:exit===null?null:i-30-exit,tir:exit===null}}
function lens(f,d,h){if(Math.abs(d-f)<1e-8)return {f,d,h,image:null,m:null,height:null,kind:'At infinity'};let image=f*d/(d-f),m=-image/d;return {f,d,h,image,m,height:m*h,kind:image>0?'Real, inverted':'Virtual, upright'}}
function sinc(x){return Math.abs(x)<1e-10?1:Math.sin(x)/x}
function diffraction(lambda,width,spacing,L,y,double){let a=width*1e-6,d=spacing*1e-6,l=lambda*1e-9,st=y/Math.hypot(L,y),beta=Math.PI*a*st/l,alpha=Math.PI*d*st/l;return sinc(beta)**2*(double?Math.cos(alpha)**2:1)}
function fringe(lambda,spacing,L){return lambda*1e-9*L/(spacing*1e-6)}
function photon(lambda){let l=lambda*1e-9;return {frequency:C/l,energy:H*C/l,ev:H*C/l/E}}
return {C,H,E,rad,deg,interfaceRay,fresnel,evanescentDepth,glass,prism,lens,diffraction,fringe,photon};
});
