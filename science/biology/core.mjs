// Concentration: mM (= micromol/mL), volume: mL, conductance: mL/s, time: s.
export function diffusion(c1,c2,v1,v2,k,t){if(![c1,c2,v1,v2,k,t].every(Number.isFinite)||c1<0||c2<0||v1<=0||v2<=0||k<0||t<0)throw new RangeError("Invalid model parameters");const total=c1*v1+c2*v2,eq=total/(v1+v2),lambda=k*(1/v1+1/v2),delta=(c1-c2)*Math.exp(-lambda*t),a=eq+v2/(v1+v2)*delta,b=eq-v1/(v1+v2)*delta;return {a,b,total,eq,flux:k*delta,lambda}}
// Initial-rate Michaelis-Menten approximation; S, Km in mM; Vmax in micromol/min.
export function enzyme(s,km,vmax){if(![s,km,vmax].every(Number.isFinite)||s<0||km<=0||vmax<0)throw new RangeError("Invalid kinetics parameters");return vmax*s/(km+s)}
