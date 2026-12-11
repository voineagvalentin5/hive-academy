// Rendering-only foam coverage driven by horizontal displacement compression.
// A bounded relaxation model, not a resolved air entrainment or breaking model.
export function foamStep(previous,compression,dt,wind){
 if(![previous,compression,dt,wind].every(Number.isFinite)||previous<0||previous>1||dt<0||wind<0)throw Error('Invalid foam state');
 if(wind===0)return 0;
 const x=Math.max(0,Math.min(1,(compression-.22)/.55)),source=x*x*(3-2*x)*Math.min(1,wind/12),rate=.28+1.4*source,equilibrium=1.4*source/rate;
 return equilibrium+(previous-equilibrium)*Math.exp(-rate*dt);
}
