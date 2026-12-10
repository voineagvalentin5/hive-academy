// Classroom reference equation; no external runtime dependencies.
export const density = (t,s) => 1025*(1-.0002*(t-10)+.00076*(s-35));
export function ordering(a,b){return Math.abs(a-b)<.000001?'equal':a>b?'a':'b'}
if (typeof document !== 'undefined') {
 const $=id=>document.getElementById(id), keys=['ta','sa','tb','sb'];
 const presets={polar:[20,35,4,35],fresh:[20,35,4,30],equal:[10,35,10,35]};
 function update(){
   const values=keys.map(k=>Number($(k).value));
   keys.forEach((k,i)=>{$(k+'-out').textContent=values[i].toFixed(1)+(k[0]==='t'?' °C':' g/kg')});
   const a=density(...values.slice(0,2)),b=density(...values.slice(2)),order=ordering(a,b);
   $('rho-a').textContent=a.toFixed(2)+' kg/m³'; $('rho-b').textContent=b.toFixed(2)+' kg/m³';
   $('parcel-tank').dataset.order=order;
   const result=order==='equal'?'Equal estimated density; neither parcel is favored to sink relative to the other.':('Parcel '+order.toUpperCase()+' is denser by '+Math.abs(a-b).toFixed(2)+' kg/m³ and tends to lie beneath the other at equal pressure.');
   $('density-result').textContent=result;
   $('parcel-tank').setAttribute('aria-label',result);
 }
 keys.forEach(k=>$(k).addEventListener('input',update));
 document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>{presets[b.dataset.preset].forEach((v,i)=>{$(keys[i]).value=String(v)});update()}));
 update();
}
