import {zones,profiles,temperature,pressure,light,zoneAt} from './depth-model.mjs';
const $=id=>document.getElementById(id),svg=$('depth-svg'),ns='http://www.w3.org/2000/svg';
function elem(tag,attrs={},txt){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt!==undefined)n.textContent=txt;return n}
const y=z=>36+380*z/11000,x=t=>220+200*(t+2)/32;
function draw(){
 const z=+$('water-depth').value,profile=$('water-profile').value,k=+$('water-light').value,T=temperature(z,profile),P=pressure(z),L=light(z,k),zone=zoneAt(z);
 $('water-depth-out').textContent=z.toLocaleString()+' m';$('water-light-out').textContent=k.toFixed(3)+' m⁻¹';
 $('water-zone').textContent=zone.name;$('water-temp').textContent=T.toFixed(1)+' °C';$('water-pressure').textContent=P.toFixed(2)+' MPa';$('water-light-value').textContent=L<.000001?'<0.0001%':(100*L).toPrecision(3)+'%';
 svg.replaceChildren();
 svg.append(elem('rect',{x:0,y:0,width:470,height:450,rx:12,fill:'#101a29'}));
 for(const q of zones){svg.append(elem('rect',{x:20,y:y(q.a),width:170,height:y(q.b)-y(q.a),fill:q.color}));svg.append(elem('text',{x:25,y:(y(q.a)+y(q.b))/2+4,fill:'#dce9f5','font-size':q.a===0?9:11},q.name.split(' · ')[0]))}
 for(const d of [0,1000,4000,6000,11000]){svg.append(elem('line',{x1:190,y1:y(d),x2:420,y2:y(d),stroke:'#40536c','stroke-dasharray':'3 4'}));svg.append(elem('text',{x:426,y:y(d)+4,fill:'#b9c9da','font-size':10},String(d)))}
 for(const t of [0,10,20,30]){svg.append(elem('line',{x1:x(t),y1:36,x2:x(t),y2:416,stroke:'#263b50'}));svg.append(elem('text',{x:x(t),y:24,fill:'#b9c9da','font-size':11,'text-anchor':'middle'},t+'°'))}
 svg.append(elem('polyline',{points:profiles[profile].map(([d,t])=>x(t)+','+y(d)).join(' '),fill:'none',stroke:'#f0b96a','stroke-width':3,'stroke-linejoin':'round'}));
 svg.append(elem('line',{x1:20,y1:y(z),x2:420,y2:y(z),stroke:'#9be4ff','stroke-width':1.5}));svg.append(elem('circle',{cx:x(T),cy:y(z),r:5,fill:'#9be4ff',stroke:'#101a29','stroke-width':1.5}));
 svg.setAttribute('aria-label',zone.name+', '+z+' meters, '+T.toFixed(1)+' degrees Celsius, '+P.toFixed(2)+' megapascals');
}
for(const id of ['water-depth','water-profile','water-light'])$(id).addEventListener('input',draw);
document.querySelectorAll('[data-water-depth]').forEach(b=>b.addEventListener('click',()=>{$('water-depth').value=b.dataset.waterDepth;draw()}));draw();
