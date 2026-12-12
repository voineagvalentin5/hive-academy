// Galewsky, Scott & Polvani (2004) initial condition.
export function jetReference({radius=6371220,g=9.80616,omega=7.292e-5,H=10000,U=80,perturbation=120,n=8192}={}){
 if(![radius,g,omega,H,U,perturbation].every(Number.isFinite)||radius<=0||g<=0||H<=0||U<0||perturbation<0||!Number.isInteger(n)||n<1024||n>32768)throw RangeError('Invalid jet parameters');
 const phi0=Math.PI/7,phi1=Math.PI/2-phi0,mid=Math.PI/4,delta=phi1-phi0,alpha=1/3,beta=1/15,step=Math.PI/n;
 function speed(p){return p<=phi0||p>=phi1?0:U*Math.exp(1/((p-phi0)*(p-phi1))+4/(delta*delta))}
 function derivative(p){if(p<=phi0||p>=phi1)return 0;const a=(p-phi0)*(p-phi1);return speed(p)*(-(2*p-phi0-phi1)/(a*a))}
 function slope(p){const u=speed(p);return u===0?0:-radius*u*(2*omega*Math.sin(p)+u*Math.tan(p)/radius)/g}
 const table=new Float64Array(n+1);for(let i=1;i<=n;i++){const p=-Math.PI/2+(i-1)*step;table[i]=table[i-1]+step*(slope(p)+4*slope(p+step/2)+slope(p+step))/6}
 let mean=0;for(let i=0;i<n;i++){const p=-Math.PI/2+(i+.5)*step;mean+=(table[i]+table[i+1])*.25*Math.cos(p)*step}
 function height(p){const t=Math.max(0,Math.min(n,(p+Math.PI/2)/step)),i=Math.min(n-1,Math.floor(t)),a=t-i;return H-mean+table[i]*(1-a)+table[i+1]*a}
 function at(r,amplitude=perturbation){const p=Math.asin(Math.max(-1,Math.min(1,r[2]))),lon=Math.atan2(r[1],r[0]),u=speed(p),h0=height(p),dh=amplitude*Math.cos(p)*Math.exp(-((lon/alpha)**2)-((p-mid)/beta)**2);return {h:h0+dh,velocity:[-u*Math.sin(lon),u*Math.cos(lon),0],u,h0,dh}}
 function vorticity(p){return (speed(p)*Math.tan(p)-derivative(p))/radius}
 function pv(p){return (vorticity(p)+2*omega*Math.sin(p))/height(p)}
 if(height(Math.PI/2)<=0)throw RangeError('Nonpositive reference layer');
 return {radius,g,omega,H,U,perturbation,phi0,phi1,mid,alpha,beta,speed,height,slope,vorticity,pv,at};
}
