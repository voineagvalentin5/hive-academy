const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[1].split('</script>')[0];
const values={'#depth':2,'#ratio':2,'#customRatio':2.25,'#cut':0};
let draws=0;
const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createRadialGradient:()=>({addColorStop(){}}),arc:(x,y,r)=>{assert(Number.isFinite(x+y+r)&&r>=0);draws++},ellipse:(x,y,r1,r2)=>assert(Number.isFinite(x+y+r1+r2)&&r1>=0&&r2>=0)}, {get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>{if(k==='globalAlpha')assert(Number.isFinite(v)&&v>=0&&v<=1);t[k]=v;return true}});
const elements=new Map(),elem=id=>{
 if(!elements.has(id))elements.set(id,{value:values[id]??'',selectedIndex:id==='#material'?1:0,previousElementSibling:{},classList:{toggle(){},remove(){},contains(){return false}},setAttribute(){},getContext:()=>ctx});
 return elements.get(id)
};
const inputs=[{value:2},{value:100},elem('#zoom')],outputs=[{},{},{}];
const document={querySelector:elem,querySelectorAll:s=>s.includes('output')?outputs:inputs,createElement:()=>elem('new'),body:elem('body')};
const env=vm.createContext({document,matchMedia:()=>({matches:true}),ResizeObserver:class{observe(){}},requestAnimationFrame(){},assert,console});
vm.runInContext(code,env);
vm.runInContext(`
W=393;H=455;
assert.equal(motif.length,13)
for(const r of [1.5,1.618033988749895,2,Math.E,4]){
 let p=[2,-3,4,7,0],cs=children(p,r)
 assert.equal(cs.length,13)
 for(const c of cs){assert(Math.hypot(c[0]-p[0],c[1]-p[1],c[2]-p[2])+c[3]<=p[3]+1e-10);assert(Math.abs(c[3]-7/r)<1e-9)}
}
assert.equal(cutRadius(0,1,0),1)
assert(Math.abs(cutRadius(0,1,.6)-.8)<1e-12)
assert.equal(cutRadius(0,1,1),0)
assert.equal(cutRadius(0,1,2),0)
let t=triangleSection([[0,0,-1],[2,0,1],[0,2,1]],0)
assert.equal(t.length,2);assert(t.every(p=>p[2]===0))
assert.equal(triangleSection([[0,0,1],[2,0,1],[0,2,1]],0).length,0)
let r=visibleSpheres([[0,0,0,1,0]],2,2,()=>true,1800)
assert.equal(r.all.length,183)
assert.equal(r.limited,false)
assert(visibleSpheres([[0,0,0,1,0]],4,2,()=>true,1800).all.length<=1800)
let cases=0
for(const n of [1,2,4])for(const m of [0,1,2]){
 rings.value=n;pat.selectedIndex=m;view(false)
 for(let style=0;style<4;style++){
  material.selectedIndex=style;draw();cases++
  sectionButton.onclick();cutInput.value=35;draw();cases++
  sectionButton.onclick()
 }
 view(true);draw();cases++
}
pat.selectedIndex=0;rings.value=2;view(false);fractal.onclick()
assert(recursive);assert(zoomPercent()>=145)
for(const r of [2,Math.E,1.618033988749895,'custom']){
 ratioSelect.value=r;depthInput.value=4;syncAdvanced();build()
 for(const slider of [0,500,1000]){
  zoom.value=slider;zoom.oninput()
  assert(zoomPercent()>=40&&zoomPercent()<=zoomMax()+1e-8)
  if(slider===1000)assert(Math.abs(zoomPercent()-zoomMax())<1e-7)
  for(const z of [0,25,-67]){
   for(let style=0;style<4;style++){material.selectedIndex=style;draw();cases++;sectionButton.onclick();cutInput.value=z;draw();cases++;sectionButton.onclick()}
  }
 }
}
pat.selectedIndex=1;pat.onchange();assert(!recursive&&fractal.disabled)
console.log('geometry assertions and '+cases+' render/interaction cases passed')
`,env);
console.log('Finite projected circles:',draws);
