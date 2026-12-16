// Warm-cloud parcel reference. Prescribed standard-atmosphere pressure,
// dry Poisson ascent followed by approximate saturated pseudoadiabatic ascent.
// Retained condensate is an adiabatic optical diagnostic, not a rain model.
import {atmosphere} from './standard-atmosphere.mjs';
const Rd=287.05287,cp=1004.67,eps=.622,L=2.5e6,rhow=1000;
export function saturationPressure(T){if(!Number.isFinite(T)||T<230||T>320)throw RangeError('Water saturation fit outside range');const c=T-273.15;return 611.2*Math.exp(17.67*c/(c+243.5))}
export function saturationMixing(T,p){const e=saturationPressure(T);if(!Number.isFinite(p)||p<=e)throw RangeError('Invalid parcel pressure');return eps*e/(p-e)}
export function cloudParcel({T0=298.15,rh=.75,top=3000,dz=20,radius=10,retained=1}={}){
 if(![T0,rh,top,dz,radius,retained].every(Number.isFinite)||T0<288.15||T0>308.15||rh<.2||rh>1||top<100||top>4000||dz<1||dz>100||radius<4||radius>30||retained<0||retained>1)throw RangeError('Invalid warm-cloud scenario');
 const p0=atmosphere(0).p,e0=rh*saturationPressure(T0),r0=eps*e0/(p0-e0),dry=p=>T0*(p/p0)**(Rd/cp),diff=z=>saturationMixing(dry(atmosphere(z).p),atmosphere(z).p)-r0;
 let base=null;if(rh===1)base=0;else if(diff(top)<=0){let a=0,b=top;for(let i=0;i<50;i++){const m=(a+b)/2;if(diff(m)>0)a=m;else b=m}base=(a+b)/2}
 const heights=Array.from({length:Math.ceil(top/dz)+1},(_,i)=>Math.min(top,i*dz));if(base!==null&&!heights.some(z=>Math.abs(z-base)<1e-7))heights.push(base);heights.sort((a,b)=>a-b);
 const slope=(T,p)=>{const r=saturationMixing(T,p);return Rd*T/cp*(1+L*r/(Rd*T))/(1+L*L*eps*r/(cp*Rd*T*T))};
 let T=T0,prevZ=0,prevP=p0,LWP=0,prevL=0;const rows=[];
 for(const z of heights){const p=atmosphere(z).p;if(base===null||z<=base+1e-8)T=dry(p);else{const h=Math.log(p/prevP),k=slope(T,prevP);T+=h*slope(T+.5*h*k,Math.sqrt(prevP*p))}
 const rs=saturationMixing(T,p),vapor=Math.min(r0,rs),condensed=Math.max(0,r0-vapor),rhoDry=(p/(1+vapor/eps))/(Rd*T),lwc=retained*condensed*rhoDry;
 LWP+=(lwc+prevL)*.5*(z-prevZ);rows.push({z,p,T,rh:(vapor*p/(eps+vapor))/saturationPressure(T),vapor,condensed,lwc,LWP,tau:3*LWP/(2*rhow*radius*1e-6)});prevP=p;prevZ=z;prevL=lwc}
 const end=rows.at(-1);return {base,rows,end,initialMixing:r0,radius,retained,liquidOnly:end.T>=273.15,directTransmission:Math.exp(-end.tau)};
}
