import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gild,weave} from './walk-config.js?v=study1';

const entries=[
 ['Ark',/^In_(ark|mercy|cherubim)$/,[
  ['Chest',[-15.557,.62,0],2.63,0.33,25,10,'An acacia chest, overlaid with gold inside and out, measures 2½ × 1½ × 1½ cubits. Look for the gold molding around its upper edge.'],
  ['Rings & poles',[-16.06,.14,.35],.38,-.58,25,12,'Two rings on each side receive the gold-covered carrying poles. The poles were to remain in their rings. The precise ring height is a reconstruction choice.'],
  ['Mercy seat',[-15.56,.99,0],1.42,.18,25,17,'The pure gold cover spans the chest. Two cherubim face inward toward the cover, their wings reaching above it. The kneeling posture and feather shapes are illustrative. Read verse 22 for the significance of the space between them.']
 ]],
 ['Lampstand',/^In_(lamp|lamps|flames)$/,[
  ['Branches',[-8.89,.68,1.3335],1.79,1.32,25,31,'Count three branches on each side of the central shaft. Exodus describes a single hammered work of pure gold. Its overall height and the curvature of the branches are artistic choices.'],
  ['Almond cups',[-8.89,.84,1.3335],.75,1.57,25,33,'The six branches each carry three almond-shaped cups. Four more decorate the central shaft. That gives 6 × 3 + 4 = 22 decorative cups. The flower profiles are illustrative.'],
  ['Seven lamps',[-8.93,1.27,1.3335],1.24,1.55,25,37,'The seven lamps sit above the shaft and branches. Each lamp holds oil. Compare these light sources with the decorative cups below. Exodus 27:20–21 describes tending the light.']
 ]],
 ['Veil',/^In_veil/,[
  ['Partition',[-13.335,2.24,0],5.45,1.48,26,31,'The veil separates the Holy Place from the Most Holy Place. Its blue, purple and scarlet yarn and fine twisted linen carry cherubim. The precise shades, border and wing design are interpretations.'],
  ['Gold hooks',[-13.225,4.165,2],.235,.8,26,32,'Four acacia pillars overlaid with gold support the veil. Inspect the gold hooks near the tops of the pillars. Their shape is reconstructed.'],
  ['Silver bases',[-13.33,.20,2],.67,1.24,26,32,'The veil stands on four silver sockets. Compare these with the five bronze sockets for the entrance screen in Exodus 26:36–37.']
 ]]
];
const $=s=>document.querySelector(s),dlg=$('#objects'),canvas=$('#artifact');
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,40);
const key=new T.DirectionalLight(0xffedcb,2.1),rim=new T.DirectionalLight(0xffcb81,1.8);
key.position.set(4,6,4);rim.position.set(-4,1,-3);
scene.add(key,rim,new T.HemisphereLight(0xfff5e9,0x968675,1.3));
let renderer,model,loading,current=0,focus=0,yaw,pitch,zoom;
function buttons(node,data,select){
 node.replaceChildren();
 data.forEach(([label],i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>select(i);node.append(b)});
}
function mark(node,i){[...node.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))}
function draw(){
 if(!renderer||!model||!dlg.open)return;
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const center=new T.Vector3(...entries[current][2][focus][1]);
 const half=entries[current][2][focus][2]/(2*zoom);
 const aspect=w/h;
 cam.top=half*Math.max(1,1/aspect);cam.right=cam.top*aspect;
 cam.bottom=-cam.top;cam.left=-cam.right;cam.updateProjectionMatrix();
 cam.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(10).add(center);
 cam.lookAt(center);renderer.setSize(w,h,false);renderer.render(scene,cam);
}
function choose(i,j=0){
 current=i;focus=j;
 const [,,details]=entries[i], [,,,angle,ch,v,body]=details[j];
 yaw=angle;pitch=i===2?.02:.16;zoom=1;
 mark($('#choose-object'),i);
 buttons($('#features'),details,k=>choose(i,k));mark($('#features'),j);
 $('#reading').innerHTML='<p>'+body+'</p><a target="_blank" rel="noopener" href="https://scribe.codex-hive.com/#exod.'+ch+'.'+v+'">Exodus '+ch+':'+v+' · Hive Scribe →</a>';
 if(model)model.traverse(m=>{if(m.isMesh)m.visible=entries[i][1].test(m.name)});
 draw();
}
async function load(){
 renderer??=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 const asset=await new GLTFLoader().loadAsync(new URL('./model/tabernacle-parts.glb',import.meta.url).href);
 const gold=gild(0xd6a43d);
 asset.scene.traverse(m=>{
  if(!m.isMesh||!entries.some(e=>e[1].test(m.name)))return;
  m.material=gold;
  if(m.name==='In_veil_hooks')m.position.x=.10;
  if(m.name==='In_flames')m.material=new T.MeshBasicMaterial({color:0xffca55});
  if(m.name==='In_veil_sockets')m.material=new T.MeshPhongMaterial({color:0xc6c7cb,specular:0xffffff});
  if(m.name==='In_veil'){
    const a=m.geometry.attributes.position,uv=[];
    for(let i=0;i<a.count;i++)uv.push(a.getZ(i)/1.11125+.5,a.getY(i)/1.11125);
    m.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    m.material=new T.MeshLambertMaterial({map:weave(true),side:T.DoubleSide});
  }
 });
 model=asset.scene;scene.add(model);choose(current,focus);
}
buttons($('#choose-object'),entries,i=>choose(i));
$('#inspect').onclick=async()=>{
 dlg.showModal();choose(current,focus);
 $('#object-status').textContent='Loading the sanctuary model…';
 try{await (loading??=load());$('#object-status').textContent='Drag to rotate. Bright inspection lighting is used here.'}
 catch{loading=null;$('#object-status').textContent='The model could not open. You can still select details and read the passages.'}
};
$('#leave-study').onclick=()=>dlg.close();
new ResizeObserver(draw).observe(canvas);
let last;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY]};
canvas.onpointermove=e=>{if(!canvas.hasPointerCapture(e.pointerId))return;yaw-=(e.clientX-last[0])*.012;pitch=Math.max(-1.45,Math.min(1.45,pitch+(e.clientY-last[1])*.01));last=[e.clientX,e.clientY];draw()};
$('#left-turn').onclick=()=>{yaw-=.36;draw()};$('#right-turn').onclick=()=>{yaw+=.36;draw()};
$('#nearer').onclick=()=>{zoom=Math.min(5,zoom*1.3);draw()};$('#farther').onclick=()=>{zoom=Math.max(.45,zoom/1.3);draw()};
$('#whole').onclick=()=>choose(current);
canvas.onkeydown=e=>{const id={ArrowLeft:'left-turn',ArrowRight:'right-turn','+':'nearer','-':'farther'}[e.key];if(id){e.preventDefault();$('#'+id).click()}};
