import assert from 'node:assert/strict';
import {hydrostaticColumn,hydrostaticSummary} from './hydrostatic-validation.mjs';
const R=287.05,g=9.80665,levels=[850,500,250],T=270,z=p=>1500+R*T/g*Math.log(850/p),sample=(t,p,lat,lon)=>({temperature:T,height:z(p),potentialTemperature:T*(1000/p)**(287.05/1004)});
const thermo={levels,sample},wind={sample:(t,p)=>({u:(850-p)/100,v:2*(850-p)/100})};let checks=0;const check=(x,m)=>{checks++;assert(x,m)},near=(a,b,tol=1e-9)=>Math.abs(a-b)<tol;
for(const q of hydrostaticColumn(thermo,wind,0,0,0).layers){check(near(q.residual,0),'isothermal hydrostatic exact');check(q.N2>0&&q.stability==='stable','stable isothermal column');check(q.richardson>0,'finite bulk Ri');check(near(q.shearSquared,5*((q.lower-q.upper)/100)**2/q.observedThickness**2),'vector shear');}
const calm={sample:()=>({u:0,v:0})};check(hydrostaticColumn(thermo,calm,0,0,0).layers.every(q=>q.richardson===null),'zero shear Ri undefined');
const neutral={levels,sample:(t,p)=>({...sample(t,p),potentialTemperature:300})};check(hydrostaticColumn(neutral,wind,0,0,0).layers.every(q=>q.stability==='near-neutral'),'neutral');
const unstable={levels,sample:(t,p)=>({...sample(t,p),potentialTemperature:250+p/10})};check(hydrostaticColumn(unstable,wind,0,0,0).layers.every(q=>q.N2<0&&q.stability==='unstable'),'unstable');
const missing={levels,sample:(t,p)=>p===500?{temperature:null,height:null,potentialTemperature:null}:sample(t,p)};check(hydrostaticColumn(missing,wind,0,0,0).layers.every(q=>q.residual===null&&q.N2===null),'missing no fabrication');
const reversed={levels,sample:(t,p)=>({...sample(t,p),height:-z(p)})};check(hydrostaticColumn(reversed,wind,0,0,0).layers.every(q=>q.stability==='nonpositive thickness'&&q.N2===null),'invalid thickness');
const rows=hydrostaticSummary(thermo,wind,0);for(const q of rows){check(q.count===2592&&q.missing===0&&q.invalid===0,'global coverage');check(near(q.rmse,0),'global exact');check(near(q.stableFraction,1),'stable area');}
const absent=hydrostaticSummary(missing,wind,0);check(absent.every(q=>q.count===0&&q.missing===2592&&q.rmse===null),'global missing');assert.throws(()=>hydrostaticSummary(thermo,wind,0,{step:7}));checks++;
console.log(JSON.stringify({checks},null,2));
