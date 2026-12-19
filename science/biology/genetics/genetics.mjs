import {complement,codingRNA,translateCoding,cross,helix} from './genetics-core.mjs';
const $=id=>document.getElementById(id);
const ORIGINAL='ATGGCTTGGTTCGGATAA';
const COLORS={A:'#e1b86f',T:'#78bada',C:'#a88ae0',G:'#76c8a5'};
const modes=['dna','code','inherit'];let mode='dna',seq=ORIGINAL,selected=0,yaw=.6,zoom=1,viewer=null,drag=null,inspectMark=false;
const ns='http://www.w3.org/2000/svg';
function el(tag,attrs={},value){let n=document.createElementNS(ns,tag);for(let [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(value!==undefined)n.textContent=value;return n}
function node(tag,cls,value){let n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n}
function pressed(b,on){b.setAttribute('aria-pressed',String(on))}
function metrics(id,vals){$(id).replaceChildren(...vals.map(([k,v])=>{let d=node('div');d.append(node('small','',k),node('b','',v));return d}))}
function state(){return {pairs:helix(seq),selected,yaw,zoom,spacing:+$('spread').value/100,backbones:$('backbones').checked,bases:$('bases').checked,bonds:$('bonds').checked}}
function fallback(){const svg=$('helix-fallback'),s=state();svg.replaceChildren();const scale=51*s.zoom,mid=(s.pairs.length-1)*.34/2,project=(angle,z,side)=>{let a=angle+s.yaw+side*Math.PI;return [240+Math.cos(a)*scale+ (side===0?-1:1)*s.spacing*45,220-(z-mid)*scale,Math.sin(a)]};let first=[],second=[],items=[];for(let p of s.pairs){let a=project(p.angle,p.z,0),b=project(p.angle,p.z,1);first.push(a);second.push(b);items.push({p,a,b})}
if(s.backbones)for(let pts of [first,second])svg.append(el('polyline',{points:pts.map(p=>p[0]+','+p[1]).join(' '),stroke:'#77c6d6','stroke-width':7,fill:'none','stroke-linecap':'round','stroke-linejoin':'round',opacity:.87}));for(let {p,a,b} of items){let active=p.i===s.selected,m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(s.bases){for(let [pt,base] of [[a,p.base],[b,p.partner]]){svg.append(el('line',{x1:pt[0],y1:pt[1],x2:pt[0]+.43*(m[0]-pt[0])*2,y2:pt[1],stroke:COLORS[base],'stroke-width':active?10:6,'stroke-linecap':'round'}));svg.append(el('circle',{cx:pt[0],cy:pt[1],r:active?7:4.5,fill:COLORS[base],stroke:active?'#fff3bd':'none','stroke-width':2}))}}if(s.bonds)for(let j=0;j<p.hydrogenBonds;j++){let f=.46+.08*j;svg.append(el('circle',{cx:a[0]+f*(b[0]-a[0]),cy:a[1]+(j-(p.hydrogenBonds-1)/2)*3,r:1.7,fill:'#f6e5ae'}))}}svg.append(el('text',{x:14,y:422,fill:'#b9d3df','font-size':12},'Projected schematic · rotate with buttons or drag'))}
function render(){if(viewer){try{if(seq===ORIGINAL&&inspectMark)viewer.showPart('base_pair',selected+1,-1,true);else viewer.showPart('base_pair',13,-1,false);viewer.redraw();return}catch(e){console.warn('DNA WebGL fallback',e);viewer=null;$('model').hidden=true;$('helix-fallback').hidden=false;const sc=$('spread-controls');if(sc)sc.hidden=false}}fallback()}
function select(i,mark){if(mark!==false)inspectMark=true;selected=Math.max(0,Math.min(seq.length-1,i));let p=helix(seq)[selected];$('pair-title').textContent=(p.i+1)+' · '+p.base+' – '+p.partner;$('pair-detail').textContent=p.hydrogenBonds+' canonical Watson–Crick hydrogen bonds. '+(p.hydrogenBonds===2?'Adenine pairs with thymine.':'Cytosine pairs with guanine.')+' Base stacking and other interactions also contribute to DNA stability.';for(let b of document.querySelectorAll('[data-pair]'))pressed(b,+b.dataset.pair===selected);render()}
function buildPairs(){let host=$('pairs');host.replaceChildren();for(let p of helix(seq)){let b=node('button','',String(p.i+1).padStart(2,'0')+' '+p.base+'–'+p.partner);b.type='button';b.dataset.pair=p.i;b.onclick=()=>select(p.i);host.append(b)}metrics('dna-metrics',[['Base pairs',String(seq.length)],['Axial span',((seq.length-1)*.34).toFixed(2)+' nm'],['G+C content',(100*[...seq].filter(b=>'GC'.includes(b)).length/seq.length).toFixed(1)+'%']]);select(selected,false)}
function row(label,content){let p=node('p');p.append(node('small','',label),document.createTextNode(content));return p}
function renderCode(){let t=translateCoding(seq),s=$('seq');s.replaceChildren(row("Coding DNA · 5′ → 3′",seq),row("Aligned template DNA · 3′ → 5′",complement(seq)),row("mRNA · 5′ → 3′",codingRNA(seq)));let c=$('codons');c.replaceChildren(...t.codons.map(p=>{let d=node('div');d.append(node('b','',p.codon),node('small','',p.amino==='*'?'STOP':p.amino));return d}));metrics('code-metrics',[['Start position',t.start<0?'None':String(t.start+1)],['Amino acids',String(t.peptide.length)],['Peptide (one-letter)',t.peptide||'None']]);$('code-note').textContent='Translation: '+t.status+'. '+(t.stop>=0?'Stop at nucleotide '+(t.stop+1)+'.':'No stop reached within this displayed reading frame.');$('mutpos-value').textContent=$('mutpos').value+' · '+seq[+$('mutpos').value-1]}
function mutate(){let i=+$('mutpos').value-1,b=$('mutbase').value,old=seq[i];if(old===b){$('mutation-result').textContent='No change: position '+(i+1)+' already contains '+b+'.';return}let before=translateCoding(seq);seq=seq.slice(0,i)+b+seq.slice(i+1);let after=translateCoding(seq),type=before.peptide===after.peptide?'Same translated fragment in this model':before.start!==after.start?'Start position changed':after.stop>=0&&(before.stop<0||after.stop<before.stop)?'Earlier stop in this model':'Translated fragment changed';$('mutation-result').textContent='Position '+(i+1)+': '+old+' → '+b+'. '+type+'. Original example: '+(translateCoding(ORIGINAL).peptide||'none')+'; current: '+(after.peptide||'none')+'.';renderCode();buildPairs()}
function inheritance(){let a=$('p1').value,b=$('p2').value,r=cross(a,b),p=$('punnett');let labels=['×',b[0],b[1],a[0],r.cells[0],r.cells[1],a[1],r.cells[2],r.cells[3]];p.replaceChildren(...labels.map((v,i)=>node('div',[0,1,2,3,6].includes(i)?'head':v==='aa'?'rec':'dom',v)));metrics('inherit-metrics',[['Dominant phenotype',(r.dominant*100)+'%'],['Recessive phenotype',(r.recessive*100)+'%']]);$('distribution').replaceChildren(...Object.entries(r.counts).map(([k,v])=>{let d=node('div');d.append(document.createTextNode(k+' · '+(v*25)+'%'));let bar=node('span');bar.style.width=(v*25)+'%';d.append(bar);return d}));$('inherit-note').textContent='Expected genotype proportions: '+Object.entries(r.counts).map(([k,v])=>k+' '+v*25+'%').join(', ')+'. Each square is an equally likely allele combination, not a prediction of a fixed number of children.'}
function control(id){if(viewer){viewer.control(id);return}if(id==='left')yaw-=.24;if(id==='right')yaw+=.24;if(id==='zoom-in')zoom=Math.min(1.6,zoom*1.12);if(id==='zoom-out')zoom=Math.max(.6,zoom/1.12);if(id==='reset-view'){yaw=.6;zoom=1}render()}
for(let id of ['left','right','zoom-in','zoom-out','reset-view'])$(id).onclick=()=>control(id);
for(let id of ['backbones','bases','bonds'])$(id).onchange=()=>{if(viewer)viewer.redraw();else render()};$('spread').oninput=()=>{$('spread-value').textContent=$('spread').value+'%';if(!viewer)render()};
const fallbackCanvas=$('helix-fallback');
fallbackCanvas.style.touchAction='none';
fallbackCanvas.addEventListener('pointerdown',e=>{drag=e.clientX;fallbackCanvas.setPointerCapture(e.pointerId)});
fallbackCanvas.addEventListener('pointermove',e=>{if(drag!==null){yaw+=(e.clientX-drag)*.01;drag=e.clientX;if(!viewer)render()}});
for(let evt of ['pointerup','pointercancel','lostpointercapture'])fallbackCanvas.addEventListener(evt,()=>drag=null)
for(let b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{mode=b.dataset.mode;for(let m of modes)$(m+'-mode').hidden=m!==mode;for(let t of document.querySelectorAll('[data-mode]'))pressed(t,t===b);if(mode==='dna')render()};
$('mutpos').oninput=renderCode;$('mutate').onclick=mutate;$('reset-seq').onclick=()=>{seq=ORIGINAL;$('mutation-result').textContent='Example reset.';renderCode();buildPairs()};$('p1').onchange=$('p2').onchange=inheritance;$('reset-cross').onclick=()=>{$('p1').value=$('p2').value='Aa';inheritance()};
buildPairs();renderCode();inheritance();
try{
  const {mountDnaPreview}=await import('./dna/dna-preview.js');
  viewer=await mountDnaPreview({
    stage:$('dna-preview'),
    canvas:$('model'),
    status:$('helix-status'),
    href:'/science/biology/genetics/dna/',
    xrButton:$('dna-vr'),xrStatus:$('dna-vr-status'),
    getLayers:()=>({backbones:$('backbones').checked,bases:$('bases').checked,bonds:$('bonds').checked}),
    onFallback:(msg)=>{viewer=null;$('model').hidden=true;$('helix-fallback').hidden=false;const sc=$('spread-controls');if(sc)sc.hidden=false;fallback();if($('helix-status'))$('helix-status').textContent=msg}
  });
  $('helix-fallback').hidden=true;
  const sc=$('spread-controls');if(sc)sc.hidden=true;
  render();
  new ResizeObserver(()=>{if(mode==='dna'&&viewer)viewer.redraw()}).observe($('dna-preview'));
}catch(e){console.warn('DNA 3D unavailable:',e);$('model').hidden=true;$('helix-fallback').hidden=false;const sc=$('spread-controls');if(sc)sc.hidden=false;fallback()}
