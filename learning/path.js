/* Hive Academy lesson paths: "Lesson X of N" tag and a Previous / Next bar in a set order per subject.
   No accounts, no tracking, no network requests. The only storage is one localStorage key on this device
   ("hive-academy-continue-v1") holding the last lesson opened, so the Academy home can offer "Continue".
   Kids pages (Hive Phonics, Hive Kids Bible) do not load this file. */
(function(){
'use strict';
var P={
 science:{label:'Science',hub:'/science/',lessons:[
  ['/science/atmosphere/','Layers of the atmosphere','Earth and space'],
  ['/science/geology/','Inside the Earth','Earth and space'],
  ['/science/oceans/','Rivers in the ocean','Earth and space'],
  ['/science/aqueduct/','Water that runs downhill','Earth and space'],
  ['/science/biology/','Cellular Atlas','Life Atlas'],
  ['/science/biology/genetics/','DNA and Genetics Laboratory','Life Atlas'],
  ['/science/biology/genetics/dna/','DNA Double Helix','Life Atlas'],
  ['/science/biology/proteins/','Protein Architecture','Life Atlas'],
  ['/science/biology/metabolism/','Cellular Metabolism and ATP','Life Atlas'],
  ['/science/biology/development/','Cellular Development','Life Atlas'],
  ['/science/matter/periodic/','Periodic table','Matter Explorer'],
  ['/science/matter/atomic/Quantum_Atomic_Explorer.html','Quantum Atomic Atlas','Matter Explorer'],
  ['/science/matter/molecular/Molecular_Atlas.html','Molecular Atlas','Matter Explorer'],
  ['/science/matter/materials/','Materials Atlas','Matter Explorer'],
  ['/science/matter/thermodynamics/','Thermodynamics','Matter Explorer'],
  ['/science/matter/mechanics/','Mechanics & Relativity','Matter Explorer'],
  ['/science/matter/electromagnetism/','Electromagnetism','Matter Explorer'],
  ['/science/matter/optics/','Optics & Light','Matter Explorer'],
  ['/science/matter/nuclear/Nuclear_Atlas.html','Nuclear Atlas','Matter Explorer'],
  ['/science/matter/particle/Particle_Atlas.html','Particle Atlas','Matter Explorer'],
  ['/science/matter/quantum-fields/','Quantum Field Atlas','Matter Explorer'],
  ['/science/matter/research/HL3_Explorer.html','HL-3 Fusion Laboratory','Matter Explorer']]},
 math:{label:'Math',hub:'/math/',lessons:[
  ['/math/times-tables/','Multiplication Trainer','Practice'],
  ['/math/fractions/','Fraction Lab','Concept labs'],
  ['/math/geometry/','Geometry Workshop','Concept labs'],
  ['/math/ratios/','Stretch the recipe (ratios)','Concept labs'],
  ['/math/integers/','Number Line Navigator','Concept labs'],
  ['/math/expressions/','Algebra tiles','Concept labs'],
  ['/math/balance/','Balance the scale (equations)','Concept labs'],
  ['/math/probability/','Probability Lab','Concept labs'],
  ['/math/graphs/','Graph stories','Concept labs'],
  ['/math/linear/','Linear functions','Concept labs'],
  ['/math/growth/','Growth & Decay Observatory','Concept labs'],
  ['/math/trigonometry/','Triangle & Trig Lab','Concept labs']]},
 history:{label:'History',hub:'/history/',lessons:[
  ['/history/uruk/','Uruk','Oldest first'],
  ['/history/great-pyramids/','The Great Pyramids','Oldest first'],
  ['/history/tabernacle/','The Tabernacle','Oldest first'],
  ['/history/jerusalem/','Jerusalem Through Time','Oldest first'],
  ['/history/solomons-temple/','Solomon\u2019s Temple','Oldest first'],
  ['/history/daniel/','Daniel in Babylon','Oldest first'],
  ['/history/pont-du-gard/','The Pont du Gard','Oldest first'],
  ['/history/machu-picchu/','Machu Picchu','Oldest first']]},
 ai:{label:'AI & Creativity',hub:'/ai/',lessons:[
  ['/ai/story-machine/','Story machine','Labs'],
  ['/ai/teach-a-machine/','Teach a machine','Labs'],
  ['/ai/noise-to-picture/','Picture from noise','Labs']]}
};
function norm(p){p=p.replace(/index\.html$/,'');if(!/\.html$/.test(p)&&p.slice(-1)!=='/')p+='/';return p}
var here=norm(location.pathname),key=null,idx=-1;
for(var k in P){for(var i=0;i<P[k].lessons.length;i++){if(P[k].lessons[i][0]===here){key=k;idx=i}}}
if(key===null)return;
var S=P[key],L=S.lessons,n=L.length,cur=L[idx];
function depthQ(){var m=/[?&]depth=([0-5])/.exec(location.search);if(m)return '?depth='+m[1];try{var v=localStorage.getItem('hive-academy-learning-depth-v1');if(v&&/^[0-5]$/.test(v))return '?depth='+v}catch(e){}return ''}
function el(t,c,txt){var e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e}
function card(item,cls,label){var a=el('a',cls);a.href=item[0]+depthQ();a.append(el('small',null,label),el('span',null,item[1]));return a}
var tagText=S.label+' \u00b7 Lesson '+(idx+1)+' of '+n;
var unitCount=L.filter(function(x){return x[2]===cur[2]}).length,unitPos=L.slice(0,idx+1).filter(function(x){return x[2]===cur[2]}).length;
var bar=el('nav','hp-bar');bar.setAttribute('aria-label',S.label+' lessons in order');
if(idx>0)bar.append(card(L[idx-1],'hp-prev','\u2190 Previous'));else{var sp=el('span','hp-empty');bar.append(sp)}
var mid=el('div','hp-mid');mid.append(el('span','hp-tag',tagText));if(cur[2]&&cur[2]!=='Oldest first')mid.append(el('span','hp-unit',cur[2]+' \u00b7 '+unitPos+' of '+unitCount));else if(cur[2])mid.append(el('span','hp-unit','In time order, oldest first'));var hub=el('a','hp-hub','All '+S.label+' lessons');hub.href=S.hub;mid.append(hub);bar.append(mid);
if(idx<n-1)bar.append(card(L[idx+1],'hp-next','Next lesson \u2192'));else{var done=el('a','hp-next');done.href=S.hub;done.append(el('small',null,'Path complete'),el('span',null,'Back to '+S.label+' \u2192'));bar.append(done)}
var foot=document.querySelector('footer'),strip=foot&&foot.previousElementSibling;if(strip&&strip.id==='hive-feedback')foot=strip;if(foot&&foot.parentNode)foot.parentNode.insertBefore(bar,foot);else document.body.append(bar);
var depthBox=document.getElementById('hive-depth');if(depthBox&&depthBox.parentNode){var row=el('div','hp-frame'),top=el('div','hp-top');top.append(el('span','hp-tag','Lesson '+(idx+1)+' of '+n));if(cur[2]&&cur[2]!=='Oldest first')top.append(el('span','hp-unit',cur[2]));depthBox.parentNode.insertBefore(row,depthBox);row.append(top,depthBox)}
try{localStorage.setItem('hive-academy-continue-v1',JSON.stringify({u:cur[0],t:cur[1],s:S.label,i:idx+1,n:n}))}catch(e){}
})();
