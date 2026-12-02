/* All energies in joules internally except water specific energy (kJ/kg). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Thermo=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const R=8.314462618,T0=300,V0=25,Cv=1.5*R,gamma=5/3;
function gas(process,r){if(!['isothermal','adiabatic','isochoric','isobaric'].includes(process)||!Number.isFinite(r)||r<=0)throw RangeError('Invalid gas process');let V=process==='isochoric'?V0:V0*r,T=process==='adiabatic'?T0*Math.pow(r,1-gamma):process==='isochoric'||process==='isobaric'?T0*r:T0;let dU=Cv*(T-T0),W=process==='isothermal'?R*T0*Math.log(r):process==='adiabatic'?-dU:process==='isobaric'?R*T0*(r-1):0,Q=dU+W;return {V,T,P:R*T/V,dU,W,Q,S:Cv*Math.log(T/T0)+R*Math.log(V/V0)}}
const ice=42,melt=334,water=418.6,boil=2256,steam=2.0;
const boundaries=[ice,ice+melt,ice+melt+water,ice+melt+water+boil];
function heating(h,mass){if(!Number.isFinite(h)||h<0||!Number.isFinite(mass)||mass<=0)throw RangeError('Invalid heating input');let T,phase,liquid=0,vapor=0;if(h<boundaries[0]){T=-20+h/2.1;phase='Ice'}else if(h<boundaries[1]){T=0;liquid=(h-ice)/melt;phase='Ice + water'}else if(h<boundaries[2]){T=(h-boundaries[1])/4.186;liquid=1;phase='Liquid water'}else if(h<boundaries[3]){T=100;vapor=(h-boundaries[2])/boil;liquid=1-vapor;phase='Water + vapor'}else{T=100+(h-boundaries[3])/steam;vapor=1;phase='Water vapor'}return {T,phase,liquid,vapor,ice:1-liquid-vapor,Q:h*mass}}
function exchange(a,b,G,t){const C1=500,C2=800;if(![a,b,G,t].every(Number.isFinite)||a<=-273.15||b<=-273.15||G<0||t<0)throw RangeError('Invalid exchange input');const eq=(C1*a+C2*b)/(C1+C2),d=(a-b)*Math.exp(-G*(1/C1+1/C2)*t),T1=eq+C2/(C1+C2)*d,T2=eq-C1/(C1+C2)*d,Q=C1*(a-T1),S=C1*Math.log((T1+273.15)/(a+273.15))+C2*Math.log((T2+273.15)/(b+273.15));return {T1,T2,eq,Q,S,rate:G*d,C1,C2}}
return {R,T0,V0,Cv,gamma,gas,heating,exchange,boundaries};
});
