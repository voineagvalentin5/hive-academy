// Exact pressure/time matching; reuse validated scalar interpolation with an affine humidity encoding.
import {historicalThermodynamics} from './historical-thermodynamics.mjs';
import {hydrostaticColumn} from './hydrostatic-validation.mjs';
export function historicalHumidity(data,wind){
 if(data.units!=='kg/kg'||!Array.isArray(data.levels)||data.levels.length<1||new Set(data.levels).size!==data.levels.length||data.levels.some(p=>!wind.levels.includes(p))||!Array.isArray(data.frames)||!Array.isArray(data.times)||data.frames.length!==data.levels.length*data.times.length)throw Error('Invalid humidity archive');
 const N=data.latitudes?.length*data.longitudes?.length;
 for(const f of data.frames)if(!Array.isArray(f.q)||f.q.length!==N||f.q.some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>.08)))throw Error('Invalid specific humidity');
 // Height channel is used as a numerically lossless scalar carrier in kg/kg × 100000.
 const encoded={...data,units:{temperature:'K',height:'m'},frames:data.frames.map(f=>({time:f.time,level:f.level,temperature:Array(N).fill(null),height:f.q.map(q=>q===null?null:q*100000)}))};
 const a=historicalThermodynamics(encoded,{...wind,levels:data.levels});
 return {levels:a.levels,times:a.times,source:a.source,sample(t,p,lat,lon){const h=a.sample(t,p,lat,lon)?.height;return Number.isFinite(h)?h/100000:null}};
}
export function virtualTemperature(T,q){if(!Number.isFinite(T)||T<=0||!Number.isFinite(q)||q<0||q>.08)return null;return T*(1+(461.5/287.05-1)*q)}
export function moistColumn(thermo,wind,humidity,time,lat,lon){
 const dry=hydrostaticColumn(thermo,wind,time,lat,lon),samples=dry.samples.map(s=>{const q=humidity.sample(time,s.pressure,lat,lon),Tv=virtualTemperature(s.scalar?.temperature,q);return {...s,q,Tv,virtualTheta:Tv===null?null:Tv*(1000/s.pressure)**(287.05/1004),moistDensity:Tv===null?null:s.pressure*100/(287.05*Tv)}});
 const layers=dry.layers.map((d,i)=>{const a=samples[i],b=samples[i+1],valid=a.Tv!==null&&b.Tv!==null,moistPredictedThickness=valid?287.05/9.80665*(a.Tv+b.Tv)/2*d.logp:null,moistResidual=moistPredictedThickness!==null&&Number.isFinite(d.observedThickness)?d.observedThickness-moistPredictedThickness:null;
 const virtualN2=valid&&d.observedThickness>0?9.80665/((a.virtualTheta+b.virtualTheta)/2)*(b.virtualTheta-a.virtualTheta)/d.observedThickness:null;
 return {...d,moistPredictedThickness,moistResidual,correction:moistPredictedThickness===null?null:moistPredictedThickness-d.dryPredictedThickness,virtualN2,virtualRi:virtualN2!==null&&d.shearSquared>1e-14?virtualN2/d.shearSquared:null};});
 return {...dry,samples,layers};
}
export function moistSummary(thermo,wind,humidity,time){
 const rows=Array.from({length:thermo.levels.length-1},()=>({count:0,missing:0,weight:0,dry:0,moist:0,bias:0,correction:0}));
 for(let lat=-87.5;lat<90;lat+=5)for(let lon=-177.5;lon<180;lon+=5){const q=moistColumn(thermo,wind,humidity,time,lat,lon),w=Math.cos(lat*Math.PI/180);q.layers.forEach((d,i)=>{const r=rows[i];r.lower=d.lower;r.upper=d.upper;if(d.moistResidual===null||d.residual===null||!(d.observedThickness>0)){r.missing++;return;}r.count++;r.weight+=w;r.dry+=w*d.residual**2;r.moist+=w*d.moistResidual**2;r.bias+=w*d.moistResidual;r.correction+=w*d.correction})}
 return rows.map(r=>({lower:r.lower,upper:r.upper,count:r.count,missing:r.missing,dryRMSE:r.weight?Math.sqrt(r.dry/r.weight):null,moistRMSE:r.weight?Math.sqrt(r.moist/r.weight):null,moistBias:r.weight?r.bias/r.weight:null,meanCorrection:r.weight?r.correction/r.weight:null}));
}
