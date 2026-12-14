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
// ---- Pack physics (Optics experiments 01-05), readable form ----
// Experiment 01: Snell + unpolarized Fresnel, angles in radians (pack contract).
function snellAndFresnel(thetaRad,n1,n2){const f=fresnel(n1,n2,thetaRad*deg);return {isTIR:f.tir,refractedAngleRad:f.tir?null:f.r*rad,criticalAngleRad:f.critical===null?null:f.critical*rad,brewsterAngleRad:f.brewster*rad,reflectance:f.R,transmittance:f.T,Rs:f.Rs,Rp:f.Rp}}
// Experiment 02: exact 3-term Sellmeier (SCHOTT / Malitson), lambda in um inside.
const SELLMEIER={
  SF11:{name:'SCHOTT N-SF11',nd:1.78472,B:[1.73759695,0.313747346,1.89878101],C:[0.013188707,0.0623068142,155.23629]},
  BK7:{name:'SCHOTT N-BK7',nd:1.51680,B:[1.03961212,0.231792344,1.01046945],C:[0.00600069867,0.0200179144,103.560653]},
  FUSED_SILICA:{name:'Fused Silica (Malitson)',nd:1.45850,B:[0.6961663,0.4079426,0.8974794],C:[0.00467914826,0.0135120631,97.9340025]}
};
const GLASS_ALIAS={SF11:'SF11',NSF11:'SF11','N-SF11':'SF11',nsf11:'SF11',BK7:'BK7',NBK7:'BK7','N-BK7':'BK7',nbk7:'BK7',FUSED_SILICA:'FUSED_SILICA',silica:'FUSED_SILICA',SIO2:'FUSED_SILICA'};
function sellmeierIndex(nm,glassKey){const g=SELLMEIER[GLASS_ALIAS[glassKey]||glassKey]||SELLMEIER.SF11,l2=(nm/1000)**2;let n2=1;for(let k=0;k<3;k++)n2+=g.B[k]*l2/(l2-g.C[k]);return Math.sqrt(Math.max(1,n2))}
function sampleSpectrum(minNm,maxNm,count){count=Math.max(1,Math.round(count));if(count===1)return [(minNm+maxNm)/2];const out=[];for(let k=0;k<count;k++)out.push(minNm+(maxNm-minNm)*k/(count-1));return out}
// CIE 1931 piecewise-Gaussian observer -> linear sRGB in [0,1] (same curve the prism bench uses).
function gauss(x,mu,s1,s2){const t=(x-mu)*(x<mu?s1:s2);return Math.exp(-.5*t*t)}
function wavelengthToRGB(nm){const x=1.056*gauss(nm,599.8,.0264,.0323)+.362*gauss(nm,442,.0624,.0374)-.065*gauss(nm,501.1,.049,.0382),y=.821*gauss(nm,568.8,.0213,.0247)+.286*gauss(nm,530.9,.0613,.0322),z=1.217*gauss(nm,437,.0845,.0278)+.681*gauss(nm,459,.0385,.0725);
  let r=Math.max(0,3.2406*x-1.5372*y-.4986*z),g=Math.max(0,-.9689*x+1.8758*y+.0415*z),b=Math.max(0,.0557*x-.204*y+1.057*z);const m=Math.max(r,g,b,1e-5),env=Math.min(1,Math.pow(Math.max(0,y+.22*z+.14*x),.42)),s=env/Math.pow(m,.8);return [Math.min(1,r*s),Math.min(1,g*s),Math.min(1,b*s)]}
// Experiment 03: thin lens 1/f = 1/do + 1/di (real-is-positive), M = -di/do.
function solveThinLens(f,dObj){if(Math.abs(dObj-f)<1e-9)return {isAtFocus:true,imageDistance:Infinity,magnification:Infinity,isVirtual:false,isReal:false};const di=f*dObj/(dObj-f),m=-di/dObj;return {isAtFocus:false,imageDistance:di,magnification:m,isVirtual:di<0,isReal:di>0}}
// Experiment 04: Fraunhofer I/I0 = sinc^2(beta) * cos^2(alpha); dM falsy -> single slit.
function fraunhoferIntensity(theta,lambdaM,aM,dM){const s=Math.sin(theta),beta=Math.PI*aM*s/lambdaM,env=sinc(beta)**2;if(!dM)return env;const alpha=Math.PI*dM*s/lambdaM;return env*Math.cos(alpha)**2}
// Experiment 05: Malus + Jones calculus (polarizer -> optional quarter-wave plate -> analyzer).
function malus(deltaDeg){return Math.cos(deltaDeg*rad)**2}
const cx=(re,im=0)=>({re,im}),cmul=(a,b)=>cx(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re),cadd=(a,b)=>cx(a.re+b.re,a.im+b.im);
function jonesApply(M,v){return [cadd(cmul(M[0][0],v[0]),cmul(M[0][1],v[1])),cadd(cmul(M[1][0],v[0]),cmul(M[1][1],v[1]))]}
function jonesRetarder(axisDeg,phase){const t=axisDeg*rad,c=Math.cos(t),s=Math.sin(t),e=cx(Math.cos(phase),Math.sin(phase));// R(t) diag(1,e^{i phase}) R(-t)
  return [[cadd(cx(c*c),cmul(e,cx(s*s))),cadd(cx(c*s),cmul(e,cx(-c*s)))],[cadd(cx(c*s),cmul(e,cx(-c*s))),cadd(cx(s*s),cmul(e,cx(c*c)))]]}
function jonesPolarizer(axisDeg){const t=axisDeg*rad,c=Math.cos(t),s=Math.sin(t);return [[cx(c*c),cx(c*s)],[cx(c*s),cx(s*s)]]}
function solvePolarization(st){st=st||{};const P=+st.polarizerDeg||0,A=st.analyzerDeg===undefined?45:+st.analyzerDeg,circ=st.mode==='circular',Q=st.qwpDeg===undefined?P+45:+st.qwpDeg,I0=st.intensity===undefined?1:+st.intensity,n2=st.n2||1.5;
  let E=[cx(Math.cos(P*rad)),cx(Math.sin(P*rad))];if(circ)E=jonesApply(jonesRetarder(Q,Math.PI/2),E);const out=jonesApply(jonesPolarizer(A),E),T=out[0].re**2+out[0].im**2+out[1].re**2+out[1].im**2;
  // ellipse after the wave plate: axial ratio |tan(P-Q)|, ellipticity angle chi = atan(ratio)
  const d=circ?(P-Q)*rad:0,ratio=circ?Math.min(Math.abs(Math.tan(d)),1/Math.max(1e-12,Math.abs(Math.tan(d)))):0,chi=Math.atan(ratio)*deg,state=!circ||chi<2.5?'Linear':chi>42.5?'Circular':'Elliptical';
  return {transmittance:T,transmittedPowerPct:T*I0*100,eFieldAmplitude:Math.sqrt(T*I0),brewsterAngleDeg:Math.atan(n2)*deg,polarizationState:state,ellipticityDeg:chi,qwpDeg:circ?Q:null}}
return {C,H,E,rad,deg,interfaceRay,fresnel,evanescentDepth,glass,prism,lens,diffraction,fringe,photon,snellAndFresnel,SELLMEIER,sellmeierIndex,sampleSpectrum,wavelengthToRGB,solveThinLens,fraunhoferIntensity,malus,jonesApply,jonesRetarder,jonesPolarizer,solvePolarization};
});
