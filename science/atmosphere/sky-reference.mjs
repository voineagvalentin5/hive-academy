// Spherical single-scattering reference (dry molecular air and optional illustrative aerosols).
import {atmosphere} from './standard-atmosphere.mjs';
export const radius=6371000,top=86000,wavelengths=Object.freeze([650,550,450]);
export function rayleighOD(nm){if(!Number.isFinite(nm)||nm<400||nm>700)throw RangeError('Visible wavelengths 400–700 nm only');const l=nm/1000,x=1/(l*l);return .008569*x*x*(1+.0113*x+.00013*x*x)}
const rho=Float64Array.from({length:861},(_,i)=>atmosphere(i*100).rho);
function density(z){if(z<0||z>top)return 0;const i=Math.min(859,Math.floor(z/100)),f=z/100-i;return rho[i]*(1-f)+rho[i+1]*f}
function distance(r,mu,R){return (R*R-r*r)/(Math.sqrt(Math.max(0,R*R-r*r*(1-mu*mu)))+r*mu)}
function altitude(r,mu,s){return (r*r-radius*radius+2*r*mu*s+s*s)/(Math.sqrt(r*r+2*r*mu*s+s*s)+radius)}
function column(z,mu,n){const r=radius+z;if(mu<0&&r*r*(1-mu*mu)<radius*radius)return null;if(z===top&&mu>=0)return [0,0];const end=distance(r,mu,radius+top);let air=0,aer=0;for(let i=0;i<n;i++){const a=end*(i/n)**2,b=end*((i+1)/n)**2,h=altitude(r,mu,(a+b)/2);air+=density(h)*(b-a);aer+=Math.exp(-h/1500)*(b-a)}return [air,aer]}
const norm=column(0,1,1024);
const phaseR=mu=>3*(1+mu*mu)/(16*Math.PI),phaseA=mu=>{const g=.7;return (1-g*g)/(4*Math.PI*(1+g*g-2*g*mu)**1.5)};
export function skyReference({z=0,sun=25,aod=.05,n=40}={}){
 if(![z,sun,aod].every(Number.isFinite)||z<0||z>top||sun<0||sun>90||aod<0||aod>1||!Number.isInteger(n)||n<16||n>256)throw RangeError('Invalid sky reference');
 const sr=Math.sin(sun*Math.PI/180),cr=Math.cos(sun*Math.PI/180),kr=wavelengths.map(w=>rayleighOD(w)/norm[0]),ka=wavelengths.map(w=>aod*(w/550)**-1.3/norm[1]);
 const direct=column(z,sr,n*2),transmission=kr.map((k,i)=>Math.exp(-k*direct[0]-ka[i]*direct[1]));
 function sample(elev,az){if(![elev,az].every(Number.isFinite)||elev<0||elev>90)throw RangeError('Sky above local horizon only');const el=elev*Math.PI/180,mu=Math.sin(el),nu=Math.cos(el)*cr*Math.cos(az*Math.PI/180)+mu*sr,r=radius+z,end=z===top?0:distance(r,mu,radius+top);let air=0,aer=0,L=[0,0,0];for(let j=0;j<n;j++){const a=end*(j/n)**2,b=end*((j+1)/n)**2,s=(a+b)/2,ds=b-a,h=altitude(r,mu,s),d=density(h),q=Math.exp(-h/1500),solarMu=(r*sr+s*nu)/(radius+h),light=column(h,Math.max(-1,Math.min(1,solarMu)),n);if(light){for(let i=0;i<3;i++){const tau=kr[i]*(air+d*ds/2+light[0])+ka[i]*(aer+q*ds/2+light[1]);L[i]+=Math.exp(-tau)*(kr[i]*d*phaseR(nu)+ka[i]*q*phaseA(nu))*ds}}air+=d*ds;aer+=q*ds}return L}
 return {transmission,sample,verticalOD:kr.map((k,i)=>k*norm[0]+ka[i]*norm[1]),z,sun,aod};
}
