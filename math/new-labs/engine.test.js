'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {labs,evaluate,tips}=require('./engine');
const read=file=>fs.readFileSync(path.resolve(__dirname,'../..',file),'utf8');
const catalog=JSON.parse(read('learning/academy.json'));
const answers=['3/6','3/4','4/5','2','−1','2','24 square units','The square','12 square units','3/10','About 30 gold draws, not necessarily exactly 30','1/4','5','5','1','48','8','133.1','11','3x + 2','3x + 6','(0, 3)','2','−2 liters'];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, a+' != '+b);
let states=0,rounds=0;
function visit(r,v=[]){
 if(v.length<r.controls.length){
  let c=r.controls[v.length];
  for(let x=c.min;x<=c.max;x+=c.step)visit(r,[...v,x]);
  return;
 }
 const [a,b,n]=v,m=evaluate(r.mode,v),stats=Object.fromEntries(m.stats);
 assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(m)));
 switch(r.mode){
 case 'tiles':assert.equal(m.total,2*a+3);break;
 case 'collect':assert.equal(m.total,2*a+a+2);break;
 case 'packs':assert.equal(m.total,3*(a+2));break;
 case 'line':assert.equal(m.y,a*n+b);close(m.y-m.intercept,m.slope*m.x);break;
 case 'equal': assert.deepEqual(m.bars,[[1,2],[a,2*a]]);break;
 case 'compare':assert.ok(m.summary.includes(a/4>b/3?' > ':a/4<b/3?' < ':' = '));break;
 case 'add':assert.deepEqual(m.bars[2],[a+b,5]);break;
 case 'signed':assert.equal(m.end,a+b);break;
 case 'subtract':assert.equal(m.end,a-b);break;
 case 'triangle':case 'rect':case 'perim':
   if(r.mode==='perim')assert.equal(Number(stats['Perimeter (units)']),20);
   assert.equal(Number(stats['Area (units²)']),a*(r.mode==='perim'?10-a:b)/(m.triangle?2:1));break;
 case 'sample':case 'twice':case 'chance':
   close(m.p,a/(a+b));
   if(n){assert.ok(Number.isInteger(m.hits)&&m.hits>=0&&m.hits<=n);assert.equal(m.hits,evaluate('sample',v,17).hits);}
   if(r.mode==='twice'){const [x,y]=stats['Two gold draws'].split('/').map(Number);close(x/y,m.p*m.p);}
   break;
 case 'trig':close(m.adj**2+m.op**2,b*b);close(m.op/m.adj,Math.tan(a*Math.PI/180));break;
 case 'growth':case 'decay':case 'compound':{
   const start=r.mode==='compound'?100:a,ratio=r.mode==='decay'?.5:r.mode==='growth'?2:1+a/100;
   assert.equal(m.series.length,b+1);let current=start;
   for(let i=0;i<=b;i++){close(current,m.series[i]);close(start+i*start*(ratio-1),m.linear[i]);current*=ratio;}
   break;}
 default:throw Error('Missing mode '+r.mode);
 }
 states++;
}
const order=['times-tables','fractions','geometry','ratios','integers','expressions','balance','probability','graphs','linear','growth','trigonometry'];
for(const file of ['math/index.html','explore/index.html','learning/path.js']){
 const content=read(file),links=order.map(id=>content.indexOf('/math/'+id+'/'));
 assert.ok(links.every((n,i)=>n>=0&&(!i||n>links[i-1])),file);
}
for(const [id,lab] of Object.entries(labs)){
 const guide=catalog.filter(d=>d.id===id);
 assert.equal(guide.length,1);assert.equal(guide[0].levels.length,6);
 assert.ok(guide[0].levels.every(x=>x.title&&x.example&&x.quest&&x.answer&&x.words.length&&x.explanation));
 const route='/math/'+id+'/';
 assert.equal(guide[0].url,route);
 assert.ok(read('.'+route+'index.html').includes('data-math-lab="'+id+'"'));
 assert.ok(read('math/sw.js').includes('"'+route+'"'));
 assert.equal(new Set(lab.rounds.map(r=>r.id)).size,3);
 assert.equal(new Set(lab.rounds.map(r=>r.explain.findIndex(e=>e[0]===r.right))).size,3);
 for(const r of lab.rounds){
  assert.equal(r.answers[r.correct],answers[rounds++]);assert.equal(new Set(r.answers).size,3);
  assert.equal(r.explain.filter(x=>x[0]===r.right).length,1);assert.ok(tips[r.id]);
  for(const c of r.controls)for(const x of [c.start,c.target])assert.ok(x>=c.min&&x<=c.max&&(x-c.min)%c.step===0);
  assert.ok(r.controls.some(c=>c.start!==c.target));visit(r);
 }
}
assert.equal(rounds,24);assert.notEqual(evaluate('sample',[3,7,100],17).hits,evaluate('sample',[3,7,100],7936).hits);
console.log('Passed '+states+' control settings, '+rounds+' round definitions, navigation and 48 guide entries.');
