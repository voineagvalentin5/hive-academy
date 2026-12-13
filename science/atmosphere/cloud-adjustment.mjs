// Fixed-pressure liquid-water saturation adjustment; quantities per kg dry air.
export function saturationMixingRatio(T,p,{Lv=2.5e6,Rv=461.5,Rd=287.05}={}){
 if(![T,p,Lv,Rv,Rd].every(Number.isFinite)||T<180||T>400||p<=0||Lv<=0||Rv<=0||Rd<=0)throw RangeError("Outside liquid-water saturation reference domain");
 const e=611.2*Math.exp(Lv/Rv*(1/273.15-1/T));return e>=p?Infinity:(Rd/Rv)*e/(p-e);
}
export function saturationAdjustment({temperature,vapor,liquid=0,pressure=85000,cp=1004,Lv=2.5e6}){
 if(![temperature,vapor,liquid,pressure,cp,Lv].every(Number.isFinite)||temperature<180||temperature>400||vapor<0||liquid<0||vapor+liquid>.08||pressure<20000||pressure>110000||cp<=0||Lv<=0)throw RangeError("Invalid moist parcel");
 const total=vapor+liquid,enthalpy=cp*temperature+Lv*vapor,rs=T=>saturationMixingRatio(T,pressure,{Lv}),dryT=(enthalpy-Lv*total)/cp;
 let T,q;
 if(dryT>=180&&dryT<=400&&total<=rs(dryT)){T=dryT;q=total;}else{
 let lo=Math.max(180,dryT),hi=Math.min(400,enthalpy/cp);const residual=t=>cp*t+Lv*Math.min(total,rs(t))-enthalpy;
 if(lo>hi||residual(lo)>1e-6||residual(hi)<-1e-6)throw RangeError("Equilibrium outside parcel reference domain");
 for(let i=0;i<64;i++){const m=(lo+hi)/2;if(residual(m)>0)hi=m;else lo=m;}T=(lo+hi)/2;q=Math.min(total,rs(T));}
 const cloud=total-q,sat=rs(T);return {temperature:T,vapor:q,liquid:cloud,totalWater:total,enthalpy:cp*T+Lv*q,enthalpyResidual:cp*T+Lv*q-enthalpy,waterResidual:q+cloud-total,relativeHumidity:Number.isFinite(sat)?q/sat:0,condensed:vapor-q};
}
export function moistParcel({temperature=290,vapor=.012,liquid=0,pressure=85000,cp=1004,Lv=2.5e6}={}){
 let state=saturationAdjustment({temperature,vapor,liquid,pressure,cp,Lv}),time=0,forcing=0;
 const h0=state.enthalpy,water0=state.totalWater;
 function diagnostics(){return {...state,time,pressure,heating:forcing,energyBudget:state.enthalpy-h0-forcing,totalWaterDrift:state.totalWater-water0};}
 function advance(seconds,heatingRate=0){if(!Number.isFinite(seconds)||seconds<0||seconds>86400||!Number.isFinite(heatingRate))throw RangeError("Invalid forcing");const heat=seconds*heatingRate;const next=saturationAdjustment({temperature:state.temperature+heat/cp,vapor:state.vapor,liquid:state.liquid,pressure,cp,Lv});state=next;time+=seconds;forcing+=heat;return diagnostics();}
 return {diagnostics,advance};
}
