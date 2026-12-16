// US Standard Atmosphere 1976 lower atmosphere, geopotential altitude.
export const G0=9.80665,R=287.05287,EARTH=6356766;
export const levels=Object.freeze([0,11000,20000,32000,47000,51000,71000,84852]);
export const lapse=Object.freeze([-.0065,0,.001,.0028,0,-.0028,-.002]);
function pressureRatio(T,L,h){return L===0?Math.exp(-G0*h/(R*T)):Math.exp(-G0/(R*L)*Math.log1p(L*h/T))}
const bases=[{T:288.15,p:101325}];
for(let i=0;i<lapse.length;i++){const a=bases[i],h=levels[i+1]-levels[i];bases.push({T:a.T+lapse[i]*h,p:a.p*pressureRatio(a.T,lapse[i],h)})}
export function atmosphere(z){if(!Number.isFinite(z)||z<0||z>86000)throw RangeError('Geometric altitude must be 0–86000 m');const H=EARTH*z/(EARTH+z);let i=lapse.length-1;for(let k=0;k<lapse.length;k++)if(H<levels[k+1]){i=k;break}const b=bases[i],h=H-levels[i],T=b.T+lapse[i]*h,p=b.p*pressureRatio(b.T,lapse[i],h),rho=p/(R*T),gravity=G0*(EARTH/(EARTH+z))**2;return {z,H,T,p,rho,gravity,sound:Math.sqrt(1.4*R*T),layer:i}}
export function profile(n=173){if(!Number.isInteger(n)||n<2||n>2000)throw RangeError('Invalid sample count');return Array.from({length:n},(_,i)=>atmosphere(86000*i/(n-1)))}
