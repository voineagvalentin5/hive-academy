// Illustrative RGB band coefficients (m^-1), not observed inherent optical properties.
// Homogeneous single-scattering reference; directional sunlight, no multiple scattering.
export function opticalCoefficients(clarity=.035){
 if(!Number.isFinite(clarity)||clarity<=0||clarity>.3)throw Error('Invalid optical clarity');
 const scale=clarity/.035,absorption=[.16,.035,.015].map(v=>v*scale),scattering=[.009,.012,.018].map(v=>v*scale);
 return {absorption,scattering,extinction:absorption.map((v,i)=>v+scattering[i])};
}
export function transmission(distance,coeff){if(!Number.isFinite(distance)||distance<0)throw Error('Invalid optical distance');return coeff.extinction.map(c=>Math.exp(-c*distance))}
export function phaseHG(mu,g=.82){if(!Number.isFinite(mu)||Math.abs(mu)>1||!Number.isFinite(g)||Math.abs(g)>=1)throw Error('Invalid phase');return (1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g*mu,1.5))}
export function directScatter({depth,distance,viewY,sunY,mu,clarity=.035,irradiance=1}){
 if(![depth,distance,viewY,sunY,irradiance].every(Number.isFinite)||depth<0||distance<0||Math.abs(viewY)>1||sunY<=0||sunY>1||irradiance<0||depth-distance*viewY< -1e-8)throw Error('Invalid submerged path');
 const c=opticalCoefficients(clarity),phase=phaseHG(mu);
 return c.extinction.map((k,i)=>{const a=Math.exp(-k*depth/sunY),q=k*(1-viewY/sunY),b=Math.exp(-k*(distance+Math.max(0,depth-distance*viewY)/sunY));const integral=Math.abs(q*distance)<1e-6?a*distance*(1-q*distance/2):(a-b)/q;return Math.max(0,irradiance*c.scattering[i]*phase*integral)});
}
