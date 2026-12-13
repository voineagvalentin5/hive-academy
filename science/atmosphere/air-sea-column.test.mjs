import {airSeaColumn} from './air-sea-column.mjs';
import {saturationMixingRatio} from './cloud-adjustment.mjs';
function verify(make,sat){
 let checks=0,rows=[];const check=(x,m)=>{if(!x)throw Error(m);checks++};
 const s=make({CE:0}),a=s.diagnostics(),t=86400,b=s.advance(t),difference=(a.oceanTemperature-a.airTemperature)*Math.exp(-s.kH*(1/s.Ca+1/s.Co)*t);check(Math.abs((b.oceanTemperature-b.airTemperature)-difference)<1e-8,"exact sensible relaxation");check(Math.abs(b.energyBudget)<.01,"heat-only energy budget");check(Math.abs(b.waterBudget)<1e-8,"heat-only water budget");
 for(const config of [{airTemperature:285,oceanTemperature:297,vapor:.006},{airTemperature:300,oceanTemperature:285,vapor:.02},{airTemperature:290,oceanTemperature:298,vapor:.012,oceanDepth:2}]){const q=make(config),start=q.diagnostics(),out=q.advance(86400);check(Math.abs(out.energyBudget)<.05,"coupled enthalpy");check(Math.abs(out.waterBudget)<1e-7,"coupled water");check(out.vapor>=0&&out.liquid>=0&&out.relativeHumidity<=1+1e-10,"moist bounds");check(Math.abs(out.cumulativeWater+out.oceanWaterMass-start.oceanWaterMass)<1e-7,"paired water transfer");rows.push({config,initial:start,final:out});}
 const calm=make({wind:0}),c=calm.diagnostics(),d=calm.advance(86400);check(Math.abs(d.airTemperature-c.airTemperature)<1e-10&&d.oceanTemperature===c.oceanTemperature,"no wind no exchange");
 const eq=make({airTemperature:290,oceanTemperature:290,vapor:sat(290,100000)}),e=eq.advance(86400);check(Math.abs(e.airTemperature-290)<1e-9&&Math.abs(e.oceanTemperature-290)<1e-9,"saturated equilibrium");
 const x=make(),y=make(),z=make(),ref=make(),A=x.advance(21600,{dt:60}),B=y.advance(21600,{dt:30}),C=z.advance(21600,{dt:15}),R=ref.advance(21600,{dt:3.75}),err=q=>Math.hypot(q.airTemperature-R.airTemperature,q.oceanTemperature-R.oceanTemperature,1000*(q.vapor-R.vapor));check(err(A)>err(B)&&err(B)>err(C),"split exchange convergence");rows.push({timeRefinement:[err(A),err(B),err(C)]});
 return {checks,rows};
}
console.log(JSON.stringify(verify(airSeaColumn,saturationMixingRatio),null,2));
