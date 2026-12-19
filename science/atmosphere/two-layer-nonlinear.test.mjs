import {twoLayerNonlinear} from './two-layer-nonlinear.mjs';
function verify(make){
 const check=(x,m)=>{if(!x)throw Error(m);checks++};let checks=0,rows=[];
 const base={nx:24,ny:20,Lx:2e6,Ly:1.5e6,H1:3000,H2:5000,r:.86},init=(x,y)=>{const X=2*Math.PI*x/base.Lx,Y=2*Math.PI*y/base.Ly;return [20*Math.cos(X+Y),-15*Math.cos(2*X-Y),2*Math.sin(X),1*Math.cos(Y),-1.5*Math.cos(X+Y),.8*Math.sin(2*X-Y)]};
 for(const f of [0,1e-4,-1e-4]){const s=make({...base,f,initial:init}),a=s.diagnostics();check(Math.abs(s.energyRate(a.state))<1e-12*a.energy,"semi-discrete energy cancellation");const q=s.advance(21600);check(q.minDepth.every(x=>x>0),"positive depth");check(Math.abs(q.energyDrift)<1e-4,"nonlinear RK4 energy drift");check(q.meanThicknessAnomaly.every((v,i)=>Math.abs(v-a.meanThicknessAnomaly[i])<1e-11),"layer mass");rows.push({f,energyDrift:q.energyDrift,minDepth:q.minDepth,steps:q.steps});}
 const a=make({...base,initial:init}),b=make({...base,initial:init}),c=make({...base,initial:init}),ref=make({...base,initial:init}),A=a.advance(3600,{dt:40}).state,B=b.advance(3600,{dt:20}).state,C=c.advance(3600,{dt:10}).state,R=ref.advance(3600,{dt:2.5}).state,norm=x=>Math.hypot(...x.map((v,i)=>v-R[i]));check(norm(A)>10*norm(B)&&norm(B)>10*norm(C),"fourth order time convergence");rows.push({timeRefinement:[norm(A),norm(B),norm(C)]});
 const rest=make(base);check(rest.advance(3600).state.every(x=>x===0),"rest equilibrium");let rejected=false;try{make({...base,initial:()=>[-3000,0,0,0,0,0]})}catch(e){rejected=true}check(rejected,"invalid depth rejected");
 return {checks,rows};
}
console.log(JSON.stringify(verify(twoLayerNonlinear),null,2));
