// Dry hypsometric finite-layer approximation; geopotential meters, not exact geometric height.
export function hydrostaticColumn(thermo,wind,time,lat,lon){
 const R=287.05,g=9.80665,levels=[...thermo.levels].sort((a,b)=>b-a),samples=levels.map(p=>({pressure:p,scalar:thermo.sample(time,p,lat,lon),wind:wind.sample(time,p,lat,lon)}));
 const layers=samples.slice(1).map((b,i)=>{const a=samples[i],lo=a.scalar,hi=b.scalar,logp=Math.log(a.pressure/b.pressure),base={lower:a.pressure,upper:b.pressure,logp,observedThickness:null,dryPredictedThickness:null,residual:null,relativeResidual:null,meanTemperature:null,thetaGradient:null,N2:null,shearSquared:null,richardson:null,stability:'unavailable'};
 if(!lo||!hi)return base;
 const hasZ=Number.isFinite(lo.height)&&Number.isFinite(hi.height),hasT=Number.isFinite(lo.temperature)&&Number.isFinite(hi.temperature);
 if(hasZ)base.observedThickness=hi.height-lo.height;
 if(hasT){base.meanTemperature=(lo.temperature+hi.temperature)/2;base.dryPredictedThickness=R/g*base.meanTemperature*logp;}
 if(hasZ&&hasT){base.residual=base.observedThickness-base.dryPredictedThickness;base.relativeResidual=base.residual/base.dryPredictedThickness;}
 const dz=base.observedThickness;
 if(!(dz>0)){if(hasZ)base.stability='nonpositive thickness';return base;}
 if(hasT){base.thetaGradient=(hi.potentialTemperature-lo.potentialTemperature)/dz;base.N2=g/((lo.potentialTemperature+hi.potentialTemperature)/2)*base.thetaGradient;base.stability=base.N2>1e-8?'stable':base.N2< -1e-8?'unstable':'near-neutral';}
 if(a.wind&&b.wind){base.shearSquared=((b.wind.u-a.wind.u)**2+(b.wind.v-a.wind.v)**2)/dz**2;if(base.N2!==null&&base.shearSquared>1e-14)base.richardson=base.N2/base.shearSquared;}
 return base;
 });
 return {time,lat,lon,samples,layers};
}
export function hydrostaticSummary(thermo,wind,time,{step=5}={}){
 if(!Number.isFinite(step)||step<2.5||step>30||180%step!==0||360%step!==0)throw RangeError('Invalid summary grid step');
 const n=thermo.levels.length-1,rows=Array.from({length:n},()=>({count:0,weight:0,abs:0,sq:0,bias:0,stable:0,unstable:0,neutral:0,validStability:0,invalid:0,missing:0}));
 for(let lat=-90+step/2;lat<90;lat+=step)for(let lon=-180+step/2;lon<180;lon+=step){const q=hydrostaticColumn(thermo,wind,time,lat,lon),w=Math.cos(lat*Math.PI/180);for(let i=0;i<n;i++){const a=q.layers[i],r=rows[i];r.lower=a.lower;r.upper=a.upper;if(a.residual===null){r.missing++;continue;}if(!(a.observedThickness>0)){r.invalid++;continue;}r.count++;r.weight+=w;r.abs+=w*Math.abs(a.residual);r.sq+=w*a.residual**2;r.bias+=w*a.residual;if(a.N2!==null){r.validStability+=w;if(a.stability==='stable')r.stable+=w;else if(a.stability==='unstable')r.unstable+=w;else r.neutral+=w;}}}
 return rows.map(r=>({lower:r.lower,upper:r.upper,count:r.count,missing:r.missing,invalid:r.invalid,meanBias:r.weight?r.bias/r.weight:null,mae:r.weight?r.abs/r.weight:null,rmse:r.weight?Math.sqrt(r.sq/r.weight):null,stableFraction:r.validStability?r.stable/r.validStability:null,unstableFraction:r.validStability?r.unstable/r.validStability:null,neutralFraction:r.validStability?r.neutral/r.validStability:null}));
}
