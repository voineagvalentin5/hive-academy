/* Hive Academy Universal Learning v1. Original guides; no account, tracking or remote service.
   The full lesson stays available. Only the guide's explanatory depth changes.
   On lesson pages the guide starts closed: one quiet row shows the basic depths (Seeds,
   Discoverer, Explorer) and "Open guide". Picking a depth there shows what it says in a
   line or two; "Open guide" shows the whole guide and all six depths. */
(function(){
'use strict';
const LEVELS=[['Seeds','Notice','#8dd8af'],['Discoverer','Describe','#75d8ed'],['Explorer','Explain','#93b9f1'],['Investigator','Measure','#c7a6ef'],['Scholar','Calculate','#e9c16e'],['Researcher','Evaluate','#efac77']];
const BASIC=[0,1,2];
const KEY='hive-academy-learning-depth-v1';
const EXPAND_KEY='hive-academy-depth-banner-v1';
const FILES=['matter.json','academy.json','stories.json','phonics.json'];
const KIDS=new Set(['phonics','bible']);
const host=document.getElementById('hive-depth');if(!host)return;
let lessonId=host.dataset.lesson||'',catalog=lessonId==='catalog',depth=1,data=[],active=null,reading=false,filter='',query='',synth=null,panel=null,focusTarget=null,picked=false;
function store(){try{return KIDS.has(lessonId)?sessionStorage:localStorage}catch(e){return null}}
function saved(){try{let s=store();if(!s)return null;let v=s.getItem(KEY);return v!==null&&/^[0-5]$/.test(v)?Number(v):null}catch(e){return null}}
function savedExpanded(){try{let s=store();if(!s)return catalog;let raw=s.getItem(EXPAND_KEY);if(!raw)return catalog;let map=JSON.parse(raw);if(map&&typeof map==='object'&&lessonId in map)return map[lessonId]===true;return catalog}catch(e){return catalog}}
const urlDepth=new URLSearchParams(location.search).get('depth');depth=/^[0-5]$/.test(urlDepth||'')?Number(urlDepth):saved()??1;
let expanded=catalog||savedExpanded();
function remember(){try{let s=store();if(s)s.setItem(KEY,String(depth))}catch(e){}try{let u=new URL(location.href);u.searchParams.set('depth',String(depth));history.replaceState(history.state,'',u.pathname+u.search+u.hash)}catch(e){}}
function rememberExpand(){try{let s=store();if(!s)return;let map={};try{map=JSON.parse(s.getItem(EXPAND_KEY)||'{}')||{}}catch(e){map={}}if(typeof map!=='object'||Array.isArray(map)||!map)map={};map[lessonId]=expanded;s.setItem(EXPAND_KEY,JSON.stringify(map))}catch(e){}}
function node(tag,text,cls){let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function add(p,tag,text,cls){let n=node(tag,text,cls);p.append(n);return n}
function button(p,text,fn,cls=''){let b=add(p,'button',text,cls);b.type='button';b.addEventListener('click',fn);return b}
function link(p,text,url,cls=''){let a=add(p,'a',text,cls);a.href=url;return a}
function stopVoice(){if(synth&&reading){try{synth.cancel()}catch(e){}reading=false}}
function route(d){let u=new URL(d.url,location.origin);u.searchParams.set('depth',String(depth));return u.pathname+u.search+u.hash}
function getLesson(){if(lessonId==='bible'){let m=location.hash.match(/^#\/?story\/([^/?]+)/);if(m){let s=data.find(x=>x.id==='bible-'+m[1]);if(s)return s}}return data.find(x=>x.id===lessonId)}
function opening(text){let parts=text.match(/[^.!?]+[.!?]+(?=\s|$)/g)||[text],out='';for(let s of parts){if(out&&(out+s).length>190)break;out+=s}return out.trim()}
function levelButton(group,i){let l=LEVELS[i],b=button(group,l[0],()=>{stopVoice();depth=i;picked=true;remember();focusTarget='level';render()});b.style.setProperty('--hd-color',l[2]);b.setAttribute('aria-pressed',String(depth===i));b.setAttribute('data-hd-level',String(i));b.append(' ');add(b,'small',l[1]);return b}
function makeHead(){
  host.replaceChildren();
  host.classList.toggle('hd-is-collapsed',!expanded);
  let banner=add(host,'div',null,'hd-banner');
  let left=add(banner,'div',null,'hd-banner-copy');
  if(expanded)add(left,'h2',catalog?'One universe. Every learner.':'Choose your learning depth');
  else add(left,'p','Learning depth','hd-label');
  if(!expanded){
    let basic=add(banner,'div',null,'hd-levels hd-levels-basic');
    basic.setAttribute('role','group');
    basic.setAttribute('aria-label','Basic learning depths');
    let shown=BASIC.slice();
    if(shown.indexOf(depth)<0)shown.push(depth);
    shown.forEach(i=>levelButton(basic,i));
  }
  if(!catalog){
    let toggle=button(banner,expanded?'Close guide':'Open guide',()=>{expanded=!expanded;rememberExpand();focusTarget='toggle';render()},'hd-toggle');
    toggle.id='hd-toggle';
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.setAttribute('aria-controls','hd-panel');
  }
  let d=!expanded&&picked&&getLesson();
  if(d){let l=d.levels[depth],g=add(host,'p',null,'hd-glance');g.setAttribute('role','status');add(g,'strong',l.title||LEVELS[depth][1]);g.append(document.createTextNode(' '+opening(l.explanation)))}
  panel=add(host,'div',null,'hd-panel');
  panel.id='hd-panel';
  if(!expanded){panel.hidden=true;panel.setAttribute('aria-hidden','true')}
  else{
    let h=add(panel,'div',null,'hd-head'),headLeft=add(h,'div');
    add(headLeft,'p','Same subject. Different depth. No age or grade restrictions.','hd-sub');
    if(!catalog)link(h,'All learning guides','/learning/');
    let group=add(panel,'div',null,'hd-levels hd-levels-full');
    group.setAttribute('role','group');
    group.setAttribute('aria-label','Learning depth');
    LEVELS.forEach((_,i)=>levelButton(group,i));
  }
}
function guide(p,d,inCatalog=false){let g=add(p,'section',null,'hd-guide');g.dataset.depth=String(depth);let l=d.levels[depth];
add(g,'p',LEVELS[depth][0]+' · '+LEVELS[depth][1]+' · '+d.subject,'hd-kicker');add(g,'h3',d.title);
if(l.title)add(g,'p',l.title,'hd-stage-title');
let body=add(g,'div',null,l.image?'hd-stage hd-stage--img':'hd-stage');let txt=add(body,'div',null,'hd-stage-text');
add(txt,'p',l.explanation,'hd-explanation');
if(l.example){let ex=add(txt,'p',null,'hd-example');add(ex,'strong','For example: ');ex.append(document.createTextNode(l.example))}
if(l.image){let im=l.image,fig=add(body,'figure',null,'hd-figure');let img=add(fig,'img');img.src=im.src;img.alt=im.alt||'';img.width=im.w;img.height=im.h;img.loading='lazy';img.decoding='async';let cap=add(fig,'figcaption',null,'hd-credit');if(im.caption)add(cap,'span',im.caption+' ','hd-cap');let c=add(cap,'span',null);c.append(document.createTextNode('Image: '+(im.credit||'')+(im.license?' · '+im.license:'')+' '));if(im.link&&!KIDS.has(lessonId)){let a=link(c,'source',im.link);a.rel='noopener'}}
if(d.source)add(g,'p','Source context: '+d.source,'hd-source');
if(Array.isArray(l.words)&&l.words.length){let w=add(g,'div',null,'hd-words');add(w,'p','Words for this stage','hd-kicker');let dl=add(w,'dl');for(let t of l.words){add(dl,'dt',t[0]);add(dl,'dd',t[1])}}
let q=add(g,'div',null,'hd-quest');add(q,'p','Your quest','hd-kicker');add(q,'p',l.quest);let det=add(q,'details');add(det,'summary','Reveal an explanation');add(det,'p',l.answer,'hd-answer');
if(!(Array.isArray(l.words)&&l.words.length))add(g,'p','Vocabulary · '+d.vocabulary.slice(0,Math.min(6,depth+2)).join(' · '),'hd-vocab');
if(l.grownups){let gd=add(g,'details',null,'hd-grownups');add(gd,'summary','For grown-ups: about this stage');add(gd,'p',l.grownups)}
if(Array.isArray(d.sources)&&d.sources.length){let s=add(g,'details',null,'hd-sources');add(s,'summary',KIDS.has(lessonId)?'For grown-ups: sources for this guide':'Sources for this guide');let ul=add(s,'ul');for(let x of d.sources){let li=add(ul,'li');let a=link(li,x.label,x.url);a.rel='noopener'}}
let actions=add(g,'div',null,'hd-actions');if(inCatalog){link(actions,d.companionOnly?'Open preliminary research (original page)':'Open original interactive lesson',route(d),'hd-button primary');if(d.companionOnly){add(g,'p','The original research page contains analytics; this guide does not.','hd-research-note')}}else{let a=link(actions,'Explore the original lesson','#hive-original-lesson','hd-button primary');a.addEventListener('click',stopVoice)}
if(depth<5)button(actions,'Explore deeper →',()=>{stopVoice();depth++;remember();focusTarget='level';render()});
if(depth>0)button(actions,'← Simpler explanation',()=>{stopVoice();depth--;remember();focusTarget='level';render()});
try{synth=window.speechSynthesis;if(synth&&typeof window.SpeechSynthesisUtterance==='function'){let b=button(actions,'Listen',()=>{if(reading){stopVoice();b.textContent='Listen';b.setAttribute('aria-pressed','false');return}let u=new window.SpeechSynthesisUtterance(d.title+'. '+(l.title?l.title+'. ':'')+l.explanation+(l.example?' For example: '+l.example:'')+' Your quest. '+l.quest);u.lang='en-US';let local=synth.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));if(local)u.voice=local;u.rate=depth<2?.82:.95;reading=true;b.textContent='Stop listening';b.setAttribute('aria-pressed','true');u.onend=u.onerror=()=>{reading=false;b.textContent='Listen';b.setAttribute('aria-pressed','false')};try{synth.speak(u)}catch(e){reading=false;b.textContent='Listen';b.setAttribute('aria-pressed','false')}},'hd-reader');b.setAttribute('aria-pressed','false')}}catch(e){}
add(g,'p','This guide supplements the original lesson. Every model, advanced control and source note remains available.','hd-foot')}
function catalogView(){let tools=add(panel,'div',null,'hd-catalog-tools');let search=add(tools,'input');search.type='search';search.placeholder='Find a subject or lesson';search.setAttribute('aria-label','Search learning guides');search.value=query;let select=add(tools,'select');select.setAttribute('aria-label','Subject');for(let s of ['','Science','History','Math','Literacy','Scripture','Research']){let opt=add(select,'option',s||'All subjects');opt.value=s}select.value=filter;let count=add(panel,'p',null,'hd-catalog-count');count.setAttribute('aria-live','polite');let detail=add(panel,'div');let grid=add(panel,'div',null,'hd-catalog');function populate(){grid.replaceChildren();let q=query.toLowerCase().trim(),results=data.filter(d=>(!filter||d.subject===filter)&&(!q||(d.title+' '+d.vocabulary.join(' ')+' '+d.subject).toLowerCase().includes(q)));count.textContent=results.length+' of '+data.length+' learning guides';for(let d of results){let c=add(grid,'article',null,'hd-card');add(c,'p',d.subject,'hd-kicker');add(c,'h3',d.title);add(c,'p',d.levels[depth].explanation);button(c,'Open guide',()=>{stopVoice();active=d.id;detail.replaceChildren();guide(detail,d,true);detail.scrollIntoView({block:'start',behavior:'auto'})});if(d.companionOnly)add(c,'p','Preliminary research companion','hd-research-note')}if(!results.length)add(grid,'p','No guides match that search.');}search.addEventListener('input',()=>{query=search.value;populate()});select.addEventListener('change',()=>{filter=select.value;populate()});populate();let d=data.find(d=>d.id===active);if(d)guide(detail,d,true)}
function restoreFocus(){if(focusTarget==='toggle')host.querySelector('#hd-toggle')?.focus();else if(focusTarget==='level'){let sel=(expanded?'.hd-levels-full':'.hd-levels-basic')+' [data-hd-level="'+depth+'"]';host.querySelector(sel)?.focus()}focusTarget=null}
function render(){makeHead();if(expanded){if(catalog)catalogView();else{let d=getLesson();if(d)guide(panel,d);else add(panel,'p','This lesson guide is not yet available. The original lesson remains below.','hd-error')}add(panel,'p','Your depth choice is saved only on this device when browser storage is available. This guide collects no age, name or learning history. Listen uses the browser speech service.','hd-foot')}restoreFocus()}
function load(){return Promise.all(FILES.map(f=>fetch('/learning/'+f).then(r=>{if(!r.ok)throw Error(f);return r.json()}))).then(parts=>{data=Array.from(new Map(parts.flat().map(x=>[x.id,x])).values());render()}).catch(()=>{host.replaceChildren();host.classList.remove('hd-is-collapsed');add(host,'p','Learning guides could not load. Your original lesson is still available. Try reloading when connected.','hd-error');button(host,'Retry',load)})}
if(lessonId==='bible')window.addEventListener('hashchange',()=>{stopVoice();if(data.length)render()});
window.addEventListener('pagehide',stopVoice);
host.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded&&!catalog){e.preventDefault();expanded=false;rememberExpand();focusTarget='toggle';render()}});
load();
if(!catalog&&!KIDS.has(lessonId)&&!document.querySelector('script[data-hive-path]')){let s=document.createElement('script');s.src='/learning/path.js';s.defer=true;s.dataset.hivePath='1';document.head.append(s)}
})();
