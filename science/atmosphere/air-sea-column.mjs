// Conservative reduced air-sea heat/water exchange, fixed heat capacities.
import {saturationAdjustment,saturationMixingRatio} from './cloud-adjustment.mjs';
export function airSeaColumn({airTemperature=285,oceanTemperature=297,vapor=.006,liquid=0,pressure=100000,dryAirMass=1000,oceanDepth=10,oceanDensity=1025,cpAir=1004,cpOcean=3990,Lv=2.5e6,dryAirDensity=1.15,wind=8,CH=.0012,CE=.0012}={}){
 const all=[airTemperature,oceanTemperature,vapor,liquid,pressure,dryAirMass,oceanDepth,oceanDensity,cpAir,cpOcean,Lv,dryAirDensity,wind,CH,CE];
 if(!all.every(Number.isFinite)||Math.min(dryAirMass,oceanDepth,oceanDensity,cpAir,cpOcean,Lv,dryAirDensity)<=0||wind<0||wind>50||CH<0||CH>.01||CE<0||CE>.01||oceanTemperature<250||oceanTemperature>320)throw RangeError("Invalid air-sea reference configuration");
 const Ca=dryAirMass*cpAir,Co=oceanDepth*oceanDensity*cpOcean,kH=dryAirDensity*cpAir*CH*wind,kE=dryAirDensity*CE*wind,initial=saturationAdjustment({temperature:airTemperature,vapor,liquid,pressure,cp:cpAir,Lv});
 let Ta=initial.temperature,To=oceanTemperature,Mv=dryAirMass*initial.vapor,Ml=dryAirMass*initial.liquid,Mo=oceanDepth*oceanDensity,time=0,steps=0,cumulativeSensible=0,cumulativeLatent=0,cumulativeWater=0;
 const energy=()=>Ca*Ta+Co*To+Lv*Mv,water=()=>Mo+Mv+Ml,E0=energy(),W0=water();
 function diagnostics(){const sat=saturationMixingRatio(Ta,pressure,{Lv});return {time,steps,airTemperature:Ta,oceanTemperature:To,vapor:Mv/dryAirMass,liquid:Ml/dryAirMass,relativeHumidity:Number.isFinite(sat)?Mv/dryAirMass/sat:0,oceanWaterMass:Mo,water:water(),energy:energy(),energyBudget:energy()-E0,waterBudget:water()-W0,sensibleFlux:kH*(To-Ta),evaporationFlux:kE*(saturationMixingRatio(To,pressure,{Lv})-Mv/dryAirMass),latentFlux:Lv*kE*(saturationMixingRatio(To,pressure,{Lv})-Mv/dryAirMass),cumulativeSensible,cumulativeLatent,cumulativeWater};}
 function advance(seconds,{dt=60}={}){if(!Number.isFinite(seconds)||seconds<0||seconds>86400||!Number.isFinite(dt)||dt<=0||dt>60||Math.ceil(seconds/dt)>100000)throw RangeError("Invalid timestep");const count=Math.ceil(seconds/dt);if(!count)return diagnostics();const h=seconds/count;
 for(let i=0;i<count;i++){const Q=(To-Ta)/(1/Ca+1/Co)*(-Math.expm1(-kH*(1/Ca+1/Co)*h)),a=Ta+Q/Ca,b=To-Q/Co;
 const raw=kE*(saturationMixingRatio(b,pressure,{Lv})-Mv/dryAirMass)*h,dm=Math.max(-Mv,Math.min(Mo,raw)),nextOcean=b-Lv*dm/Co;
 if(nextOcean<250||nextOcean>320)throw RangeError("Ocean leaves reduced model domain");
 const q=saturationAdjustment({temperature:a,vapor:(Mv+dm)/dryAirMass,liquid:Ml/dryAirMass,pressure,cp:cpAir,Lv});
 Ta=q.temperature;To=nextOcean;Mv=q.vapor*dryAirMass;Ml=q.liquid*dryAirMass;Mo-=dm;cumulativeSensible+=Q;cumulativeLatent+=Lv*dm;cumulativeWater+=dm;time+=h;steps++;}
 return diagnostics();}
 return {Ca,Co,kH,kE,advance,diagnostics};
}
