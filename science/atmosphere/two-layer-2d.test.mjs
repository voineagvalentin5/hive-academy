import {twoLayer2D} from './two-layer-2d.mjs';
function verify(make){
 let checks=0,rows=[];const check=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 for(const branch of ["internal","external"])for(const [mx,my] of [[2,0],[0,2],[2,1],[-2,1]])for(const f of [0,1e-4]){
 const s=make({nx:24,ny:20,Lx:2e6,Ly:1.5e6,mx,my,f,branch,H1:3000,H2:5000,r:.86}),a=s.exact(0),b=s.tendency(a),delta=.01,p=s.exact(delta),m=s.exact(-delta),err=b.map((x,i)=>x-(p[i]-m[i])/(2*delta));
 check(Math.sqrt(s.energy(err)/s.energy(b))<1e-7,"exact mode derivative "+[branch,mx,my,f]);const q=s.advance(2*Math.PI/s.omega);check(q.energyNormError<.001,"one-period accuracy");check(Math.abs(q.energyDrift)<.001,"energy");check(q.meanThicknessAnomalies.every(x=>Math.abs(x)<1e-12),"mass");check(q.maxPVDrift<1e-14,"PV");rows.push({branch,mx,my,f,error:q.energyNormError,pv:q.maxPVDrift});}
 for(const branch of ["internal","external"])for(const f of [-1e-4,1e-4]){const s=make({nx:24,ny:20,branch,f,balanced:true});const q=s.advance(86400);check(q.energyNormError<1e-11,"balance");}
 let prior=Infinity;for(const n of [16,32,64]){const s=make({nx:n,ny:n}),e=Math.abs(s.omega/s.continuousOmega-1);check(e<prior,"dispersion convergence");prior=e;}
 return {checks,rows};
}
console.log(JSON.stringify(verify(twoLayer2D),null,2));
