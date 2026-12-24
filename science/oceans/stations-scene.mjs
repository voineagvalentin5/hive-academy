// Six drawn places for the observation stations.
// Only the shape of the sea surface is calculated (the 40 m wave tile of wave-spectrum.mjs). Water color, lamps,
// animals, mud and rock are drawn to show what such a depth is like; nothing here is survey data.
import * as THREE from 'three';
import {seabedHeight} from './immersion-model.mjs';

const TILE=40,EYE=1.7,FLOOR=-1.75;
const NOISE=`uniform float uTime;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;
const END=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

// What the open water (or sky) looks like in each direction. Everything else fades into this color with distance.
const SKY=`const vec3 SUN=vec3(-.2115,.2215,-.9520);
vec3 water(vec3 d){float h=max(d.y,0.),m=max(dot(d,SUN),0.);vec3 c=mix(vec3(.43,.53,.62),vec3(.035,.115,.31),pow(h,.40));
c=mix(c,vec3(.95,.60,.34),.50*pow(m,9.)*(1.-h));return c+vec3(1.,.70,.38)*(pow(m,60.)*.24+pow(m,1400.)*3.);}
`;
const WATER=[SKY,
`const vec3 SUN=vec3(-.30,.80,-.52);
vec3 water(vec3 d){float y=d.y,m=max(dot(d,SUN),0.);vec3 c=mix(vec3(.003,.045,.105),vec3(.012,.155,.265),smoothstep(-.65,.12,y));c=mix(c,vec3(.055,.40,.56),smoothstep(.0,.72,y));
float w=smoothstep(.62,.80,y+.07*(fbm(d.xz*5.+uTime*.12)-.5));c=mix(c,vec3(.42,.86,.98)*(.55+.9*fbm(d.xz*8.-uTime*.16)),w*.9);
vec3 a=normalize(cross(SUN,vec3(0.,0.,1.))),b=cross(SUN,a);vec2 q=normalize(vec2(dot(d,a),dot(d,b))+1e-5);
float ray=n2(q*5.+vec2(uTime*.05,1.7))*n2(q*13.+vec2(4.,-uTime*.07))*1.6;c+=vec3(.22,.62,.72)*pow(ray,2.)*pow(m,1.7)*1.25;return c+vec3(.55,.9,1.)*pow(m,22.)*.55;}
`,
`vec3 water(vec3 d){return mix(vec3(.0008,.005,.015),vec3(.010,.070,.150),pow(smoothstep(-.45,1.,d.y),1.7));}
`,
`vec3 water(vec3 d){return vec3(.0007,.0017,.0034)*(1.2+d.y);}
`,
`vec3 water(vec3 d){return vec3(.0009,.0022,.0036);}
`,
`vec3 water(vec3 d){return vec3(.0008,.0019,.0032);}
`];
// Lamps sit just above the viewer and point where the viewer looks. Water takes red light away first.
const WET=`uniform float uLamp,uFog;uniform vec3 uAmbient;varying vec3 vP,vV;
vec3 wet(vec3 albedo,vec3 N,float gloss,vec3 own){float d=length(vV);vec3 V=normalize(cameraPosition-vP),L=normalize(cameraPosition+vec3(.35,.75,.1)-vP);
float beam=uLamp*smoothstep(.60,.90,-vV.z/d)/(1.+.045*d*d);vec3 through=vec3(1.10,1.,.94)*exp(-d*vec3(.155,.046,.040)),lit=albedo*(uAmbient*(.62+.38*N.y)+beam*(.12+max(dot(N,L),0.))*through);
lit+=gloss*(beam*pow(max(dot(N,normalize(L+V)),0.),36.)*through+uAmbient*.6*pow(1.-max(dot(N,V),0.),3.));lit+=own*exp(-d*.12);
return mix(lit,water(normalize(vP-cameraPosition)),1.-exp(-d*uFog));}
`;

export function createStations({small,wave}){
  const time={value:0},group=new THREE.Group();let sea=null,index=-1;
  const water=(i,lamp,fog,ambient)=>({uTime:time,uLamp:{value:lamp},uFog:{value:fog},uAmbient:{value:new THREE.Color(...ambient)}});
  let seeded=7;const rnd=()=>{seeded=(Math.imul(seeded,1664525)+1013904223)>>>0;return seeded/4294967296},between=(a,b)=>a+(b-a)*rnd();
  const add=(geometry,material,order=0)=>{const m=new THREE.Mesh(geometry,material);m.frustumCulled=false;m.renderOrder=order;group.add(m);return m};
  const shader=(uniforms,vertexShader,fragmentShader,more={})=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,...more});

  function dome(i,extra=''){
    add(new THREE.SphereGeometry(30,48,32),shader({uTime:time},`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      `varying vec3 vD;${NOISE}${WATER[i]}void main(){vec3 d=normalize(vD),c=water(d);${extra}gl_FragColor=vec4(c,1.);${END}}`,{side:THREE.BackSide,depthWrite:false,depthTest:false}),-10);
  }

  // ---- the surface ----
  function surface(){
    dome(0,`if(d.y>.012){vec2 p=d.xz/(d.y+.10)*.85+vec2(uTime*.0025,3.);float c0=smoothstep(.47,.70,fbm(p)),to=smoothstep(.45,.76,fbm(p+SUN.xz*.16+vec2(0.,.05)));
vec3 lit=mix(vec3(.98,.90,.80),vec3(.20,.27,.37),clamp(to*.95+c0*.25-.12,0.,1.));lit+=vec3(1.,.66,.34)*pow(max(dot(d,SUN),0.),9.)*.60*(1.-to);c=mix(c,lit,c0*smoothstep(.012,.13,d.y)*.92);}`);
    const n=wave.size,data=new Uint16Array(n*n*4),texture=new THREE.DataTexture(data,n,n,THREE.RGBAFormat,THREE.HalfFloatType);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.minFilter=texture.magFilter=THREE.LinearFilter;sea={data,texture,n};
    const rings=small?110:170,spokes=small?120:200,at=[],index=[];
    for(let r=0;r<=rings;r++){const far=.25*Math.pow(4800,r/rings);for(let s=0;s<spokes;s++){const a=s/spokes*2*Math.PI;at.push(Math.sin(a)*far,0,Math.cos(a)*far)}}
    for(let r=0;r<rings;r++)for(let s=0;s<spokes;s++){const a=r*spokes+s,b=r*spokes+(s+1)%spokes;index.push(a,a+spokes,b,b,a+spokes,b+spokes)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setIndex(index);
    const LOOK=`uniform sampler2D uWave;varying vec3 vP;varying vec2 vQ;
vec3 tile(vec2 q){vec2 n=vec2(textureSize(uWave,0)),x=q/${TILE}.*n-.5,i=floor(x),f=x-i,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n;
return (texture2D(uWave,a).xyz*g0.x+texture2D(uWave,vec2(b.x,a.y)).xyz*g1.x)*g0.y+(texture2D(uWave,vec2(a.x,b.y)).xyz*g0.x+texture2D(uWave,b).xyz*g1.x)*g1.y;}
float calm(float r){return 1./(1.+r*r/9000.);}
`;
    add(g,shader({uTime:time,uWave:{value:texture}},`${LOOK}void main(){vQ=position.xz;float k=calm(length(vQ));vec3 w=tile(vQ)*k;vP=vec3(vQ.x+w.x,w.y-${EYE},vQ.y+w.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      `${NOISE}${WATER[0]}${LOOK}
vec2 ripple(vec2 q){const vec2 e=vec2(.09,0.);return vec2(n2(q+e.xy)-n2(q-e.xy),n2(q+e.yx)-n2(q-e.yx));}
void main(){float r=length(vP),k=calm(length(vQ)),e=.32+.004*r;vec3 a=tile(vQ+vec2(e,0.)),b=tile(vQ-vec2(e,0.)),c=tile(vQ+vec2(0.,e)),d=tile(vQ-vec2(0.,e));
vec3 dx=(a-b)*k/(2.*e),dz=(c-d)*k/(2.*e);vec2 s=vec2(dx.y,dz.y),near=ripple(vQ*2.3+vec2(uTime*.7,uTime*.2))*.24+ripple(vQ*6.1-vec2(uTime*.5,uTime*.9))*.16;s+=near*exp(-r*.030)+ripple(vQ*.55+uTime*.25)*.10*exp(-r*.004);
vec3 V=normalize(cameraPosition-vP),N=normalize(vec3(-s.x,1.,-s.y));if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));
float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);F*=mix(1.,.62,smoothstep(20.,260.,r));vec3 R=reflect(-V,N);R.y=abs(R.y)+.03;R=normalize(R);
float up=(vP.y+${EYE});vec3 deep=vec3(.0035,.034,.058)+vec3(.010,.105,.110)*(.35+max(up,0.)*1.5)*(.45+.55*pow(max(dot(-V,SUN),0.),3.))*(1.-exp(-6.*max(N.y-.55,0.)));
vec3 col=mix(deep,water(R)*.86,F);vec3 H=normalize(SUN+V);float tight=mix(1100.,70.,smoothstep(4.,150.,r));col+=vec3(1.,.80,.55)*pow(max(dot(N,H),0.),tight)*mix(5.,.9,smoothstep(4.,150.,r));
float J=(1.+dx.x)*(1.+dz.z)-dx.z*dz.x,foam=smoothstep(.80,.52,J)*smoothstep(.34,.72,fbm(vQ*2.6+uTime*.12))*exp(-r*.010);col=mix(col,vec3(.72,.78,.80),foam*.85);
vec3 h=normalize(vec3(vP.x,.6,vP.z));h.y=.012;col=mix(col,water(normalize(h))*.93,1.-exp(-r*.0035));gl_FragColor=vec4(col,1.);${END}}`,{side:THREE.DoubleSide}));
  }

  // ---- drifting specks ("marine snow") ----
  function snow(i,{count,lamp,ambient,tint,size=1}){
    const n=Math.round(count*(small?.5:1)),at=new Float32Array(n*3),own=new Float32Array(n);for(let k=0;k<n;k++){at.set([between(-5.5,5.5),between(-3.4,3.4),between(-9,3)],k*3);own[k]=rnd()}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('own',new THREE.BufferAttribute(own,1));
    const m=new THREE.Points(g,shader({uTime:time,uScale:{value:600}},`uniform float uTime,uScale;attribute float own;varying float vA;void main(){vec3 p=position;p.y=mod(p.y-uTime*(.02+.03*own)+3.4,6.8)-3.4;p.x+=.25*sin(uTime*.12+own*40.);p.z+=.2*cos(uTime*.10+own*23.);
vec4 v=viewMatrix*vec4(p,1.);float d=length(v.xyz);vA=(${lamp.toFixed(3)}*smoothstep(.55,.92,-v.z/d)/(1.+.16*d*d)+${ambient.toFixed(3)})*smoothstep(.25,.7,d)*(.35+.65*own);gl_PointSize=clamp(uScale*${(.0105*size).toFixed(4)}*(.45+own)/max(-v.z,.3),1.2,14.);gl_Position=projectionMatrix*v;}`,
      `varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,r)*vA;gl_FragColor=vec4(vec3(${tint}),a);${END}}`,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    m.frustumCulled=false;m.renderOrder=5;group.add(m);
  }

  // ---- bodies: a loft along x from the nose (+) to the tail (-); rows are [x, top, bottom, half width] ----
  function loft(rows,{around=14,fins=[],bend=null}={}){
    const at=[],along=[],across=[],fin=[],index=[],x0=rows[0][0],x1=rows.at(-1)[0];
    rows.forEach(([x,top,bottom,half],r)=>{for(let k=0;k<around;k++){const t=k/around*2*Math.PI;at.push(x,(top+bottom)/2+(top-bottom)/2*Math.cos(t),half*Math.sin(t));along.push((x0-x)/(x0-x1));across.push(.5+.5*Math.cos(t));fin.push(0)}
      if(r)for(let k=0;k<around;k++){const a=(r-1)*around+k,b=(r-1)*around+(k+1)%around;index.push(a,b,a+around,b,b+around,a+around)}});
    for(const points of fins){const start=at.length/3;for(const [x,y,z=0] of points){at.push(x,y,z);along.push(Math.min(1.15,(x0-x)/(x0-x1)));across.push(.5);fin.push(1)}for(let k=1;k<points.length-1;k++)index.push(start,start+k,start+k+1)}
    if(bend)for(let k=0;k<at.length;k+=3)[at[k],at[k+1]]=bend(at[k],at[k+1]);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('along',new THREE.Float32BufferAttribute(along,1));g.setAttribute('across',new THREE.Float32BufferAttribute(across,1));g.setAttribute('fin',new THREE.Float32BufferAttribute(fin,1));g.setIndex(index);g.computeVertexNormals();return g;
  }
  /** Animals on a loop. each: [distance from the loop, place on it, height, length]. path: [radius, turns, tail beats, sway, stretch x, stretch z]. */
  function swimmers(i,base,each,{center,path,light,skin,transparent=false}){
    const g=new THREE.InstancedBufferGeometry();g.index=base.index;for(const k in base.attributes)g.setAttribute(k,base.attributes[k]);g.setAttribute('one',new THREE.InstancedBufferAttribute(new Float32Array(each.flat()),4));g.instanceCount=each.length;
    const [R,speed,beat,sway,wide,deep]=path.map((v)=>v.toFixed(3));
    return add(g,shader({...light,uCenter:{value:new THREE.Vector3(...center)}},`uniform float uTime;uniform vec3 uCenter;attribute vec4 one;attribute float along,across,fin;varying vec3 vP,vV,vN,vL;varying float vAlong,vAcross,vFin,vOne;
vec3 place(float a){return uCenter+vec3(cos(a)*(${R}+one.x)*${wide},one.z+.10*sin(a*3.+one.x*5.),sin(a)*(${R}+one.x)*${deep});}
void main(){float a=one.y+uTime*${speed}*(.9+.2*fract(one.x*7.3+one.y));vec3 c=place(a),f=normalize(place(a+${speed.startsWith('-')?'-':''}.03)-c),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
vec3 p=position;float t=along*along;p.z+=${sway}*t*sin(along*5.5-uTime*${beat}+one.y*9.);vP=c+one.w*(f*p.x+u*p.y+r*p.z);vN=f*normal.x+u*normal.y+r*normal.z;vL=position;vAlong=along;vAcross=across;vFin=fin;vOne=fract(one.y*3.7);vec4 v=viewMatrix*vec4(vP,1.);vV=v.xyz;gl_Position=projectionMatrix*v;}`,
      `${NOISE}${WATER[i]}${WET}varying vec3 vN,vL;varying float vAlong,vAcross,vFin,vOne;void main(){vec3 N=normalize(vN),own=vec3(0.),skin=vec3(.5);if(dot(N,cameraPosition-vP)<0.)N=-N;float gloss=.3,alpha=1.;${skin}
gl_FragColor=vec4(wet(skin,N,gloss,own),alpha);${END}}`,{side:THREE.DoubleSide,transparent,depthWrite:!transparent}));
  }
  const eye=(x,y,r)=>`{float e=length(vL.xy-vec2(${x},${y}));skin=mix(skin,vec3(.55,.60,.62),smoothstep(${(r*1.35).toFixed(4)},${r.toFixed(4)},e)*(1.-vFin));skin=mix(skin,vec3(.004),smoothstep(${(r*.80).toFixed(4)},${(r*.66).toFixed(4)},e)*(1.-vFin));gloss=mix(gloss,1.6,smoothstep(${r.toFixed(4)},${(r*.8).toFixed(4)},e));}`;
  const fishBody=()=>loft([[.5,.006,-.006,.004],[.47,.034,-.030,.020],[.40,.074,-.062,.040],[.28,.112,-.098,.056],[.12,.128,-.118,.062],[-.04,.116,-.108,.054],[-.20,.082,-.076,.036],[-.32,.044,-.042,.018],[-.38,.032,-.032,.010]],
    {fins:[[[-.36,.030],[-.54,.135],[-.46,.0],[-.54,-.135],[-.36,-.030]],[[.16,.118],[.02,.185],[-.16,.150],[-.18,.080]],[[-.06,-.100],[-.12,-.150],[-.24,-.095],[-.22,-.066]],[[.24,-.03,.055],[.10,-.075,.105],[.12,-.02,.075]],[[.24,-.03,-.055],[.10,-.075,-.105],[.12,-.02,-.075]]]});

  function sunlight(){
    dome(1);const light=water(1,0,.085,[.62,1.05,1.12]),fish=[];
    for(let k=0;k<(small?90:190);k++)fish.push([between(-1.3,1.3)*Math.sqrt(rnd()),k/190*6.283*1.9+between(-.1,.1),between(-.95,.95)*Math.sqrt(rnd()),between(.24,.33)]);
    swimmers(1,fishBody(),fish,{center:[.9,-.1,-7.4],path:[2.7,-.16,8,.07,1.35,.95],light,
      skin:`skin=mix(vec3(.62,.70,.72),vec3(.035,.15,.23),smoothstep(.56,.80,vAcross));skin=mix(skin,vec3(.92,.96,.94),smoothstep(.30,.05,vAcross));skin=mix(skin,vec3(.78,.62,.20),.65*smoothstep(.05,.0,abs(vAcross-.60))*(1.-vFin));gloss=.75;if(vFin>.5){skin=vec3(.26,.40,.44);}${eye('.415','.012',.021)}`});
    snow(1,{count:1500,lamp:0,ambient:.13,tint:'.62,.90,.95',size:.8});
  }
  function twilight(){
    dome(2);const light=water(2,.42,.17,[.030,.095,.170]),fish=[];
    for(let k=0;k<(small?30:54);k++)fish.push([between(-.45,.95),between(0,6.283),between(-.62,.62),between(.10,.15)]);
    swimmers(2,fishBody(),fish,{center:[.05,.02,-1.75],path:[.85,.13,9,.06,1.45,.80],light,
      skin:`skin=mix(vec3(.34,.33,.30),vec3(.060,.062,.072),smoothstep(.45,.80,vAcross));gloss=1.1;if(vFin>.5)skin=vec3(.10,.11,.12);
float k=(vL.x+.36)/.062,dx=(fract(k)-.5)*.062,dy=(vAcross-.115)*.20;float dots=exp(-(dx*dx+dy*dy)/.00011)*step(-.34,vL.x)*step(vL.x,.40);float k2=(vL.x+.22)/.13,ex=(fract(k2)-.5)*.13,ey=(vAcross-.40)*.20;dots+=.7*exp(-(ex*ex+ey*ey)/.00010)*step(-.2,vL.x)*step(vL.x,.30);
own=vec3(.10,.66,1.05)*dots*(1.-vFin)*2.3*(.85+.25*sin(uTime*1.3+vOne*30.));${eye('.405','.018',.030)}`});
    snow(2,{count:2000,lamp:.16,ambient:.05,tint:'.55,.80,.95'});jelly(2,[2.1,.35,-4.3],.34,[.10,.32,.55],.5,1);
  }

  // ---- a jelly that lights itself ----
  function jelly(i,at,size,tint,bright,seed){
    const ribs=16,around=ribs*4,down=22,pos=[],s=[],turn=[],index=[];
    for(let k=0;k<=down;k++){const u=k/down,a=u*1.62,r=Math.sin(Math.min(a,1.5708))*(a>1.5708?1-.10*(a-1.5708)/.05*.5:1),y=.72*Math.cos(a)+.05*Math.sin(u*9.4);for(let j=0;j<=around;j++){const t=j/around*2*Math.PI;pos.push(r*Math.cos(t),y,r*Math.sin(t));s.push(u);turn.push(t)}}
    for(let k=0;k<down;k++)for(let j=0;j<around;j++){const a=k*(around+1)+j;index.push(a,a+1,a+around+1,a+1,a+around+2,a+around+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('s',new THREE.Float32BufferAttribute(s,1));g.setAttribute('turn',new THREE.Float32BufferAttribute(turn,1));g.setIndex(index);g.computeVertexNormals();
    const uniforms={uTime:time,uAt:{value:new THREE.Vector3(...at)},uTint:{value:new THREE.Color(...tint)}},glow={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide};
    const BEAT=`uniform float uTime;uniform vec3 uAt;float beat(float u){float a=sin(uTime*1.15+${seed}.-u*.9);return .5+.5*a;}
vec3 body(vec3 p,float u){float k=beat(u);p.xz*=1.-.20*k*u*u;p.y+=.12*k*u;return p;}
vec3 put(vec3 p){p.xy=mat2(.966,.259,-.259,.966)*p.xy;return uAt+vec3(.10*sin(uTime*.13+${seed}.),.12*sin(uTime*.21),0.)+p*${size.toFixed(3)};}
`;
    add(g,shader(uniforms,`${BEAT}attribute float s,turn;varying float vS,vT;varying vec3 vN,vP;void main(){vS=s;vT=turn;vP=put(body(position,s));vN=mat3(.966,.259,0.,-.259,.966,0.,0.,0.,1.)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      `uniform float uTime;uniform vec3 uTint;varying float vS,vT;varying vec3 vN,vP;void main(){vec3 V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(normalize(vN),V)),1.7),rib=pow(.5+.5*cos(vT*${ribs}.),22.)*smoothstep(.12,.55,vS),edge=smoothstep(.90,1.,vS),lamp=edge*pow(.5+.5*cos(vT*${ribs}.+3.1416),6.);
float wave=.55+.45*sin(uTime*1.15-vS*5.);vec3 c=uTint*(.045+f*.80+rib*.42*wave+edge*.40)+vec3(.62,.90,1.)*lamp*(.55+.45*sin(uTime*2.+vT*3.))*1.3+vec3(.62,.12,.20)*.20*smoothstep(.55,.0,vS);gl_FragColor=vec4(c*${bright.toFixed(2)},1.);${END}}`,glow),3);
    // tentacles from the rim, and four frilled arms from the middle
    const at2=[],root=[],long=36;for(let j=0;j<ribs*2;j++){const t=(j+.5)/(ribs*2)*2*Math.PI,l=2.2+1.5*((j*7)%5)/5;for(let k=0;k<long;k++)for(const e of [k,k+1]){at2.push(Math.cos(t),e/long,Math.sin(t));root.push(l,t)}}
    const t2=new THREE.BufferGeometry();t2.setAttribute('position',new THREE.Float32BufferAttribute(at2,3));t2.setAttribute('root',new THREE.Float32BufferAttribute(root,2));
    const lines=new THREE.LineSegments(t2,shader(uniforms,`${BEAT}attribute vec2 root;varying float vA;void main(){float u=position.y;vec3 p=body(vec3(position.x*.98,-.03,position.z*.98),1.);p.y-=u*root.x;p.x+=(.22*sin(uTime*.5+root.y*2.+u*3.)+.10*sin(uTime*1.1-u*7.+root.y))*u*(1.+u)-.25*u*u;p.z+=.20*cos(uTime*.45+root.y*3.+u*3.5)*u*(1.+u);p.xz*=1.-.35*u;vA=pow(1.-u,1.4);gl_Position=projectionMatrix*viewMatrix*vec4(put(p),1.);}`,
      `uniform vec3 uTint;varying float vA;void main(){gl_FragColor=vec4((uTint+.10)*vA*${(bright*.75).toFixed(2)},1.);${END}}`,glow));lines.frustumCulled=false;lines.renderOrder=3;group.add(lines);
    const p3=[],u3=[],i3=[],n3=44;for(let a=0;a<4;a++){const start=p3.length/3;for(let k=0;k<=n3;k++)for(const w of [-1,1]){p3.push(a*1.5708+.6,k/n3,w);u3.push(k/n3)}for(let k=0;k<n3;k++){const b=start+k*2;i3.push(b,b+1,b+2,b+1,b+3,b+2)}}
    const g3=new THREE.BufferGeometry();g3.setAttribute('position',new THREE.Float32BufferAttribute(p3,3));g3.setIndex(i3);
    add(g3,shader(uniforms,`${BEAT}varying float vU,vW;void main(){float t=position.x,u=position.y,w=position.z;vU=u;vW=w;vec3 out3=vec3(cos(t),0.,sin(t)),side=vec3(-sin(t),0.,cos(t));float wide=.17*(1.-u*.75)*(.75+.25*sin(u*46.+t*5.));vec3 p=out3*(.10+.10*u)+side*w*wide+out3*w*w*.05*sin(u*52.+uTime*.9);p.y=.18-u*2.1;p.x+=(.16*sin(uTime*.55+u*4.+t)-.18*u)*u;p.z+=.14*cos(uTime*.5+u*4.4+t)*u;gl_Position=projectionMatrix*viewMatrix*vec4(put(p),1.);}`,
      `uniform vec3 uTint;varying float vU,vW;void main(){float e=pow(abs(vW),3.);gl_FragColor=vec4((uTint*.55+vec3(.24,.05,.10))*(.25+.9*e)*pow(1.-vU,.9)*${(bright*.62).toFixed(2)},1.);${END}}`,glow),3);
  }
  // a chain of small lights, as a colony of a siphonophore shows when it glows
  function chain(){
    const n=small?90:150,at=new Float32Array(n*3),own=new Float32Array(n);for(let k=0;k<n;k++){const u=k/n,a=u*5.2;at.set([-2.7+3.4*u+.30*Math.sin(a*1.7),1.05-.75*u+.34*Math.sin(a),-3.9+.9*Math.cos(a*.8)],k*3);own[k]=u}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('own',new THREE.BufferAttribute(own,1));
    const m=new THREE.Points(g,shader({uTime:time,uScale:{value:600}},`uniform float uTime,uScale;attribute float own;varying float vA;void main(){vec3 p=position;p.y+=.10*sin(uTime*.35+own*9.);p.z+=.10*cos(uTime*.3+own*7.);vec4 v=viewMatrix*vec4(p,1.);float run=fract(own*2.-uTime*.16);vA=.16+.95*exp(-run*7.);gl_PointSize=clamp(uScale*.050*(.55+.45*sin(own*400.))/max(-v.z,.3),2.,26.);gl_Position=projectionMatrix*v;}`,
      `varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(exp(-r*r*9.)+.25*exp(-r*r*2.2))*smoothstep(1.,.7,r)*vA;gl_FragColor=vec4(vec3(.16,.62,1.)*a,1.);${END}}`,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.frustumCulled=false;m.renderOrder=3;group.add(m);
  }
  function midnight(){dome(3);jelly(3,[.42,.30,-1.95],.30,[.12,.46,.85],1.15,1);jelly(3,[-2.4,-.7,-5.2],.30,[.40,.16,.62],.60,4);chain();snow(3,{count:2600,lamp:.34,ambient:.004,tint:'.80,.88,.90'})}

  // ---- the seabed ----
  const smoothNoise=(x,z)=>{const h=(i,j)=>{const s=Math.sin(i*127.1+j*311.7)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v};
  const rock=(x,z)=>{let s=0,a=1,f=.55;for(let k=0;k<4;k++){s+=a*(1-Math.abs(2*smoothNoise(x*f+7,z*f+3)-1));a*=.5;f*=2.1}return s/1.9};
  const bed=(x,z,trench)=>{const soft=.5*seabedHeight(x,z,false)+.05*smoothNoise(x*2.3,z*2.3);if(!trench)return FLOOR+soft;const off=Math.abs(x-.6*Math.sin(z*.22)),wall=Math.max(0,Math.min(1,(off-2.3)/6)),steps=wall*wall*(3-2*wall);return FLOOR+soft+.16*(seabedHeight(x,z,true)-seabedHeight(x,z,false))+steps*(13+3*smoothNoise(z*.15,4))*(.72+.28*rock(x*.7,z*.55))+Math.min(1,wall*5)*.85*(rock(x,z)-.5)};
  function floor(i,trench,light){
    const n=small?120:200,g=new THREE.PlaneGeometry(26,30,n,n);g.rotateX(-Math.PI/2);g.translate(0,0,-9);const a=g.attributes.position;for(let k=0;k<a.count;k++)a.setY(k,bed(a.getX(k),a.getZ(k),trench));g.computeVertexNormals();
    add(g,shader(light,`varying vec3 vP,vV,vN;void main(){vP=position;vN=normal;vec4 v=viewMatrix*vec4(position,1.);vV=v.xyz;gl_Position=projectionMatrix*v;}`,`${NOISE}${WATER[i]}${WET}varying vec3 vN;
float mud(vec2 p){float grain=n2(p*46.)*.0016+n2(p*19.)*.0045+fbm(p*3.1)*.030;vec2 c=floor(p*1.7),q=fract(p*1.7)-.5,o=vec2(h21(c),h21(c+7.))*.6-.3;float r=length(q-o),live=step(.72,h21(c+3.));return grain+live*(.050*exp(-r*r*60.)-.075*exp(-r*r*900.));}
void main(){vec3 N=normalize(vN);vec2 p=vP.xz;const float e=.006;float h=mud(p),hx=mud(p+vec2(e,0.)),hz=mud(p+vec2(0.,e));float flat_=smoothstep(.45,.85,N.y);vec3 M=normalize(N-vec3(hx-h,0.,hz-h)/e*.85*flat_);
vec3 silt=mix(vec3(.30,.235,.165),vec3(.44,.365,.27),fbm(p*1.3))*(.84+.32*n2(p*31.));${trench?`vec2 w=vec2(vP.z*1.1+vP.x*.6,vP.y*2.6);float strata=.55+.45*n2(vec2(vP.y*7.+n2(w)*2.,1.));vec3 stone=mix(vec3(.10,.095,.09),vec3(.25,.225,.20),fbm(w*1.4))*strata;silt=mix(stone,silt*vec3(.86,.84,.80),flat_);M=normalize(M+(1.-flat_)*.55*vec3(n2(w*5.)-.5,n2(w*5.+9.)-.5,n2(w*5.+4.)-.5));`:''}
gl_FragColor=vec4(wet(silt,M,.03,vec3(0.)),1.);${END}}`));
  }
  const still=(i,light,skin,gloss)=>shader(light,`varying vec3 vP,vV,vN,vL;void main(){mat4 m=modelMatrix;\n#ifdef USE_INSTANCING\nm=modelMatrix*instanceMatrix;\n#endif\nvec4 w=m*vec4(position,1.);vP=w.xyz;vL=position;vN=mat3(m)*normal;vec4 v=viewMatrix*w;vV=v.xyz;gl_Position=projectionMatrix*v;}`,`${NOISE}${WATER[i]}${WET}varying vec3 vN,vL;void main(){vec3 N=normalize(vN),skin;if(dot(N,cameraPosition-vP)<0.)N=-N;${skin}gl_FragColor=vec4(wet(skin,N,${gloss.toFixed(2)},vec3(0.)),1.);${END}}`,{side:THREE.DoubleSide});
  function scatter(i,geometry,material,count,place){const m=new THREE.InstancedMesh(geometry,material,count),o=new THREE.Object3D();for(let k=0;k<count;k++){place(o,k);o.updateMatrix();m.setMatrixAt(k,o.matrix)}m.frustumCulled=false;group.add(m)}
  function cucumber(i,light,x,z,turn,size){
    const rows=[];for(let k=0;k<=34;k++){const u=k/34,r=Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,u*.96+.02))),.42)*(1-.16*u);rows.push([.5-u,.150*r,-.085*r,.125*r])}
    const g=loft(rows,{around:28}),a=g.attributes.position;for(let k=0;k<a.count;k++){const px=a.getX(k),t=Math.atan2(a.getZ(k),a.getY(k)),b=1+.10*Math.pow(Math.max(0,Math.sin(px*58+t*2)*Math.cos(t*7)),2)+.03*Math.sin(px*21);a.setY(k,a.getY(k)*b);a.setZ(k,a.getZ(k)*b)}g.computeVertexNormals();
    const m=still(i,light,`skin=mix(vec3(.50,.17,.27),vec3(.80,.46,.46),smoothstep(.10,-.06,vL.y));skin*=.82+.30*n2(vL.xz*42.);`,.40),body=add(g,m);body.position.set(x,bed(x,z,false)+.080*size,z);body.rotation.y=turn;body.scale.setScalar(size);
    const horn=new THREE.ConeGeometry(.013,.13,7);horn.translate(0,.065,0);const o=new THREE.Object3D(),spikes=new THREE.InstancedMesh(horn,m,24);
    for(let k=0;k<24;k++){const u=(Math.floor(k/2)+.5)/12,side=k%2?1:-1,top=u<.9;o.position.set(.45-u*.9,top?.095:.06,side*.070);o.rotation.set(side*.75,0,.25-.5*u);o.scale.setScalar(.65+.5*((k*5)%7)/7);o.updateMatrix();spikes.setMatrixAt(k,o.matrix)}
    spikes.frustumCulled=false;body.add(spikes);
  }
  function star(i,light,x,z,size,turn){
    const at=[],index=[],arms=5,seg=22,ring=6;for(let a=0;a<arms;a++){const base=a/arms*2*Math.PI+turn,curl=.9*Math.sin(a*2.1+turn);for(let k=0;k<=seg;k++){const u=k/seg,t=base+curl*u*u,r=.10+u,cx=Math.cos(base)*.1+Math.cos(t)*u,cz=Math.sin(base)*.1+Math.sin(t)*u,w=.078*(1-.85*u)*(1+.14*(k%2)),px=x+cx*size,pz=z+cz*size,y=bed(px,pz,false)+w*size*.8;for(let j=0;j<ring;j++){const q=j/ring*2*Math.PI;at.push(px-Math.sin(t)*Math.cos(q)*w*size,y+Math.sin(q)*w*size,pz+Math.cos(t)*Math.cos(q)*w*size)}if(k)for(let j=0;j<ring;j++){const s=(a*(seg+1)+k-1)*ring;index.push(s+j,s+(j+1)%ring,s+ring+j,s+(j+1)%ring,s+ring+(j+1)%ring,s+ring+j)}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setIndex(index);g.computeVertexNormals();const m=still(i,light,`skin=vec3(.66,.42,.24)*(.75+.5*n2(vP.xz*60.));`,.12);add(g,m);
    const disc=new THREE.SphereGeometry(.15*size,20,12);disc.scale(1,.42,1);add(disc,m).position.set(x,bed(x,z,false)+.05*size,z);
  }
  const lump=()=>{const g=new THREE.SphereGeometry(1,small?14:20,small?10:14),a=g.attributes.position;for(let k=0;k<a.count;k++){const x=a.getX(k),y=a.getY(k),z=a.getZ(k),b=1+.16*Math.sin(x*4.1+y*2.3)*Math.cos(z*3.7)+.07*Math.sin(x*11+z*9)*Math.cos(y*10);a.setXYZ(k,x*b,y*b*.72,z*b)}g.computeVertexNormals();return g};
  function abyss(){
    dome(4);const light=water(4,2.7,.105,[.0035,.007,.010]);floor(4,false,light);
    scatter(4,lump(),still(4,light,`skin=vec3(.070,.052,.042)*(.70+.55*n2(vP.xz*60.+vP.y*50.));skin=mix(skin,vec3(.34,.28,.21),.42*smoothstep(.70,1.,N.y)*smoothstep(.30,.85,n2(vP.xz*17.)));`,.14),small?240:560,(o)=>{const near=Math.pow(rnd(),1.6),z=-1.25-near*11,x=between(-1,1)*(1.6+near*8),s=between(.022,.062)*(1+.25*near);o.position.set(x,bed(x,z,false)+s*.18,z);o.rotation.set(rnd()*.7,rnd()*6.28,rnd()*.7);o.scale.set(s*between(.85,1.25),s,s*between(.85,1.2))});
    cucumber(4,light,-.42,-1.72,.42,.50);cucumber(4,light,1.75,-3.7,2.5,.46);star(4,light,.78,-1.95,.24,.4);star(4,light,-1.7,-3.3,.24,1.7);snow(4,{count:2300,lamp:.30,ambient:0,tint:'.82,.84,.80'});
  }
  function trench(){
    dome(5);const light=water(5,3.0,.075,[.003,.006,.009]);floor(5,true,light);
    const tail=[];for(let k=0;k<=26;k++){const u=k/26,head=Math.sin(Math.min(1,u/.30)*1.5708),thin=u<.24?1:Math.pow(1-(u-.24)/.80,1.35);tail.push([.5-u,.100*head*thin+.004,-.110*head*thin-.004,.090*head*Math.pow(thin,1.5)+.002])}
    const body=loft(tail,{around:18,fins:[[[.20,.085],[.02,.120],[-.24,.080],[-.52,.018],[-.52,-.018],[-.24,-.075],[.0,-.105],[.10,-.080]],[[.24,-.03,.075],[.06,-.105,.190],[.05,-.02,.130]],[[.24,-.03,-.075],[.06,-.105,-.190],[.05,-.02,-.130]]]});
    swimmers(5,body,[[0,1.75,.06,.36],[.30,5.2,-.20,.29],[1.5,3.7,.34,.27]],{center:[.12,-.72,-1.72],path:[.52,.10,3.6,.11,1.35,.70],light,
      skin:`skin=mix(vec3(.62,.36,.34),vec3(.60,.47,.46),vAlong);skin=mix(skin,vec3(.55,.13,.14),.55*exp(-pow((vAlong-.20)/.10,2.))*(1.-vAcross));gloss=.45;if(vFin>.5)skin=vec3(.42,.29,.29);${eye('.385','.030',.017)}`});
    const curve=loft([[.5,.05,-.05,.03],[.42,.12,-.10,.06],[.25,.16,-.12,.08],[.05,.17,-.10,.08],[-.15,.14,-.07,.065],[-.33,.09,-.04,.04],[-.48,.03,-.02,.012]],{around:10,fins:[[[.10,-.10],[.06,-.24],[.00,-.10]],[[-.02,-.09],[-.08,-.22],[-.12,-.08]],[[-.16,-.06],[-.24,-.17],[-.26,-.04]],[[.46,.03],[.72,.14],[.50,.0]]],bend:(x,y)=>[x,y-.55*x*x]}),each=[];
    for(let k=0;k<(small?14:30);k++)each.push([between(-.5,2.6),between(0,6.283),between(-.45,.35),between(.028,.055)]);
    swimmers(5,curve,each,{center:[.1,-1.05,-2.3],path:[.7,.20,16,.03,1.25,.8],light,skin:'skin=vec3(.66,.48,.34);gloss=.5;'});snow(5,{count:2300,lamp:.28,ambient:0,tint:'.80,.84,.82'});
  }

  const build=[surface,sunlight,twilight,midnight,abyss,trench];
  return {
    group,
    show(i){for(const child of [...group.children]){child.traverse((o)=>{o.geometry?.dispose();o.material?.dispose()});group.remove(child)}sea?.texture.dispose();sea=null;index=i;seeded=7+i;build[i]()},
    /** seconds of model time; the sea surface is worked out again for that moment */
    update(t){time.value=t;if(!sea)return;const f=wave.frame(t),{data,n}=sea,half=THREE.DataUtils.toHalfFloat;for(let k=0;k<n*n;k++){data[k*4]=half(f.dx[k]);data[k*4+1]=half(f.height[k]);data[k*4+2]=half(f.dy[k]);data[k*4+3]=0}sea.texture.needsUpdate=true},
    scale(height,fov){for(const child of group.children)if(child.material?.uniforms?.uScale)child.material.uniforms.uScale.value=height/(2*Math.tan(fov*Math.PI/360))},
    get station(){return index},
  };
}
