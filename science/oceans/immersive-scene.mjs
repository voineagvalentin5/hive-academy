import * as THREE from 'three';
import {Water} from './vendor/Water.js';
import {waterNormals} from './water-normals.mjs';
import {seaModes,surfaceAt} from './wave-current.mjs';
// Local metric-coordinate optical experiment. The procedural sea state is not
// a reconstruction of historical winds, wave heights, bathymetry or visibility.
const skyGLSL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,n=0.;for(int i=0;i<5;i++){n+=a*noise2(p);p=mat2(.8,-.6,.6,.8)*p*2.03+13.1;a*=.5;}return n;}
vec3 skyColor(vec3 d,vec3 sun){float y=max(d.y,0.);vec3 c=mix(vec3(.63,.76,.82),vec3(.058,.27,.53),pow(y,.44));float s=max(0.,dot(d,sun));c+=vec3(1.,.74,.37)*(.21*pow(s,24.)+3.5*pow(s,950.));vec2 uv=d.xz/max(.045,d.y+.10);float cloud=fbm(uv*1.8+vec2(7.3,1.2));float a=smoothstep(.47,.70,cloud)*smoothstep(.02,.22,d.y);vec3 cl=mix(vec3(.47,.59,.65),vec3(.95,.94,.87),smoothstep(.43,.76,cloud));return mix(c,cl,a*.83);}
vec3 waterHaze(vec3 d,float atten,float depth,vec3 sun,float time){float l=exp(-atten*depth),y=max(d.y,0.);vec3 base=vec3(.0008,.006,.013)+vec3(.011,.115,.18)*l*(.38+.62*y);vec3 incoming=normalize(vec3(sun.x/1.333,sqrt(max(0.,1.-dot(sun.xz,sun.xz)/(1.333*1.333))),sun.z/1.333));float glow=pow(max(0.,dot(d,incoming)),12.);vec2 p=d.xz/max(.08,d.y+.16);float shafts=pow(max(0.,1.-abs(2.*noise2(p*4.+vec2(time*.035,0.))-1.)),5.);return base+vec3(.025,.15,.19)*l*glow*(.35+.65*shafts)*smoothstep(.0,.3,y);}
`;
const waveGLSL=`
uniform vec4 modeA[12];uniform vec4 modeB[12];uniform float time;
vec3 surface(vec2 p){vec3 v=vec3(0.);for(int i=0;i<12;i++){vec4 a=modeA[i],b=modeB[i];float q=a.z*dot(a.xy,p)-b.x*time+b.y;v.x+=a.w*sin(q);v.yz+=a.w*a.z*a.xy*cos(q);}return v;}
`;
export function expeditionScene(canvas){
 const small=matchMedia('(max-width:700px)').matches,renderer=new THREE.WebGLRenderer({canvas,antialias:!small,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,small?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(66,1,.08,4200),rig=new THREE.Group();rig.add(camera);scene.add(rig);
 const sun=new THREE.Vector3(-.48,.43,-.76).normalize(),uniforms={sun:{value:sun},time:{value:0},under:{value:0},atten:{value:.035},depth:{value:0},bedDepth:{value:1000},lamp:{value:0},modeA:{value:Array.from({length:12},()=>new THREE.Vector4())},modeB:{value:Array.from({length:12},()=>new THREE.Vector4())}};
 let reflectionPasses=0,optics='reflective',modes=[],yaw=0,pitch=-.04,t=0,last=0,raf=0,moving=true,session=null,ready=false,w0=0,h0=0,sceneDepth=0,current=[0,0],lastError='';
 const sky=new THREE.Mesh(new THREE.SphereGeometry(3400,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,uniforms,vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 p;uniform vec3 sun;uniform float under,atten,depth,time;
 ${skyGLSL}
 void main(){vec3 d=normalize(p),c=skyColor(d,sun);if(under>.5)c=waterHaze(d,atten,depth,sun,time);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}));
 sky.renderOrder=-20;sky.frustumCulled=false;scene.add(sky);
 // Nonuniform metric grid: fine at the station, coarse toward the horizon.
 const N=small?112:180,geo=new THREE.PlaneGeometry(1,1,N,N);geo.rotateX(-Math.PI/2);
 const pos=geo.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i)*2,z=pos.getZ(i)*2;const stretch=a=>Math.sign(a)*(32*Math.abs(a)+1900*Math.pow(Math.abs(a),4.7));pos.setXYZ(i,stretch(x),0,stretch(z))}pos.needsUpdate=true;
 // Water expects a local +Z plane normal for its mirror camera. Keep the same metric XZ lattice after object rotation.
 geo.rotateX(Math.PI/2);const normalTexture=waterNormals(small?128:256),reflectionSize=small?512:1024;
 const water=new Water(geo,{textureWidth:reflectionSize,textureHeight:reflectionSize,clipBias:.001,waterNormals:normalTexture,sunDirection:sun,side:THREE.DoubleSide});water.rotation.x=-Math.PI/2;
 const originalMirror=water.onBeforeRender;const waterUniforms=water.material.uniforms;Object.assign(waterUniforms,uniforms,{useMirror:{value:1}});
 water.material.lights=false;water.material.toneMapped=false;
 water.material.vertexShader=`
 ${waveGLSL}
 uniform mat4 textureMatrix;varying vec3 wp;varying vec4 mirrorCoord;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;wp.y=surface(wp.xz).x;mirrorCoord=textureMatrix*vec4(wp,1.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
 water.material.fragmentShader=`
 ${skyGLSL}
 ${waveGLSL}
 varying vec3 wp;varying vec4 mirrorCoord;uniform sampler2D mirrorSampler,normalSampler;uniform vec3 sun;uniform float under,atten,depth,lamp,useMirror;
 void main(){vec3 w=surface(wp.xz);float dist=length(cameraPosition-wp),fine=exp(-dist*.012);float warp=2.1*noise2(wp.xz*.19);vec2 micro=vec2(.045*sin(wp.x*4.7+wp.z*2.1-time*1.8+warp)+.022*sin(wp.z*10.1+wp.x*2.4-time*3.),.042*cos(wp.z*5.1-wp.x*2.7-time*1.5+warp)+.023*cos(wp.x*9.2+wp.z*3.1+time*3.4))*fine;
 if(useMirror>.5){vec2 p=wp.xz;vec2 n0=texture2D(normalSampler,p*.23+vec2(time*.029,time*.017)).rg*2.-1.;vec2 n1=texture2D(normalSampler,mat2(.8,-.6,.6,.8)*p*.51+vec2(-time*.021,time*.038)).rg*2.-1.;vec2 n2=texture2D(normalSampler,p*1.07+vec2(time*.071,-time*.046)).rg*2.-1.;micro=(n0*.19+n1*.12+n2*.075)*fine;}
 vec3 N=normalize(vec3(-w.y-micro.x,1.,-w.z-micro.y)),V=normalize(cameraPosition-wp);if(dot(N,V)<0.)N=-N;
 float ndv=max(0.,dot(N,V)),F=.0204+.9796*pow(1.-ndv,5.);vec3 refl=reflect(-V,N),col;
 if(under<.5){vec3 reflection=skyColor(refl,sun);if(useMirror>.5&&mirrorCoord.w>0.){vec2 uv=mirrorCoord.xy/mirrorCoord.w;vec2 bend=clamp(N.xz*vec2(.10,-.15),vec2(-.16),vec2(.16));uv+=bend;float edge=smoothstep(0.,.055,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));vec3 mirror=texture2D(mirrorSampler,clamp(uv,vec2(.002),vec2(.998))).rgb;reflection=mix(reflection,mirror,edge*smoothstep(-.04,.10,refl.y)*.95);}
 vec3 H=normalize(V+sun);float nh=max(dot(N,H),0.),rough=.067+.035*(1.-fine),a2=rough*rough;float D=a2/(3.14159*pow(max(.001,nh*nh*(a2-1.)+1.),2.));float glint=min(5.,D*max(dot(N,sun),0.)*.055/(.18+ndv));vec3 transmission=vec3(.003,.058,.085)+vec3(.004,.033,.034)*max(0.,dot(N,sun));col=mix(transmission,reflection,F)+vec3(1.,.78,.44)*glint;float foam=smoothstep(.30,.64,length(w.yz))*smoothstep(.50,.78,fbm(wp.xz*.9+time*.03))*fine;col=mix(col,vec3(.65,.78,.78),foam*.52);float haze=1.-exp(-dist*.0015);col=mix(col,vec3(.55,.69,.76),haze);}
 else{vec3 ray=refract(-V,N,1.333);float tir=1.-step(.0001,dot(ray,ray));vec3 above=skyColor(normalize(ray+vec3(0.,1e-5,0.)),sun);vec3 deep=vec3(.004,.053,.079);float Fwater=mix(F,1.,tir);col=mix(above,deep,Fwater);float trans=exp(-atten*dist);col=col*trans+waterHaze(-V,atten,depth,sun,time)*(1.-trans);col+=vec3(.025,.033,.035)*lamp*exp(-dist*.20);}
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
 #include <colorspace_fragment>
 }`;
 water.material.needsUpdate=true;
 water.onBeforeRender=function(r,s,c){if(waterUniforms.useMirror.value>.5&&sceneDepth===0&&!session){originalMirror.call(this,r,s,c);reflectionPasses++}};
 water.frustumCulled=false;scene.add(water);
 const bedGeo=new THREE.PlaneGeometry(220,220,small?108:180,small?108:180);bedGeo.rotateX(-Math.PI/2);const bp=bedGeo.attributes.position;
 function terrainHeight(x,z){return 1.3*Math.sin(x*.055+Math.sin(z*.074))*Math.cos(z*.063)+.55*Math.sin(x*.16+z*.13)+.18*Math.cos(z*.63+x*.17)+.065*Math.sin(x*2.7+Math.cos(z*1.9))}for(let i=0;i<bp.count;i++){const x=bp.getX(i),z=bp.getZ(i);bp.setY(i,terrainHeight(x,z))}bedGeo.computeVertexNormals();
 const bed=new THREE.Mesh(bedGeo,new THREE.ShaderMaterial({uniforms,side:THREE.FrontSide,toneMapped:false,vertexShader:`varying vec3 wp,n;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`
 ${skyGLSL}
 varying vec3 wp,n;uniform float time,atten,depth,bedDepth,lamp;uniform vec3 sun;
 void main(){float dist=length(cameraPosition-wp);float sand=fbm(wp.xz*2.7),patch=fbm(wp.xz*.12),ripples=.5+.5*sin(wp.x*4.3+wp.z*2.2+5.*noise2(wp.xz*.17));vec3 albedo=mix(vec3(.072,.085,.076),vec3(.42,.36,.25),clamp(patch*.8+sand*.33+ripples*.12,0.,1.));float ambient=exp(-atten*bedDepth),a=abs(sin(wp.x*1.7+sin(wp.z*1.3+time*.65))),b=abs(sin(wp.z*2.1+cos(wp.x*1.2-time*.5))),caustic=pow(1.-min(a,b),9.);float lighting=ambient*(.32+.68*max(0.,dot(normalize(n),sun))+.85*caustic)+lamp*2.2*exp(-dist*.13);vec3 fog=waterHaze(normalize(wp-cameraPosition),atten,depth,sun,time);vec3 col=albedo*lighting*exp(-dist*atten)+fog*(1.-exp(-dist*atten));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`}));
 scene.add(bed);
 // Deterministic illustrative rocky outcrops, embedded into the procedural bed.
 const rockBase=new THREE.IcosahedronGeometry(1,1).toNonIndexed(),rp=rockBase.attributes.position,rockCoords=[];let rockSeed=71;const rr=()=>{rockSeed=(Math.imul(rockSeed,1664525)+1013904223)>>>0;return rockSeed/4294967296};
 for(let i=0;i<(small?100:230);i++){const x=(rr()-.5)*130,z=(rr()-.5)*130,s=.15+2.6*Math.pow(rr(),3),sy=s*(.45+.5*rr()),angle=rr()*6.283;for(let k=0;k<rp.count;k++){const a=rp.getX(k),b=rp.getY(k),c=rp.getZ(k),j=1+.14*Math.sin(a*11+b*7+c*13);rockCoords.push(x+s*j*(a*Math.cos(angle)+c*Math.sin(angle)),terrainHeight(x,z)+sy*.27+sy*b*j,z+s*j*(-a*Math.sin(angle)+c*Math.cos(angle)))}}
 const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.Float32BufferAttribute(rockCoords,3));rg.computeVertexNormals();const rocks=new THREE.Mesh(rg,bed.material);scene.add(rocks);rockBase.dispose();
 const count=small?420:1000,pbuf=new Float32Array(count*3);let rng=19;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};for(let i=0;i<count;i++){pbuf[i*3]=(random()-.5)*58;pbuf[i*3+1]=(random()-.5)*36;pbuf[i*3+2]=(random()-.5)*58}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pbuf,3));const marine=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,vertexShader:`uniform float time;varying float dist;void main(){vec3 p=position;p.y+=.12*sin(time*.17+p.x);vec4 q=modelViewMatrix*vec4(p,1.);dist=length(q.xyz);gl_Position=projectionMatrix*q;gl_PointSize=clamp(13./max(1.,-q.z),1.2,4.5);}`,fragmentShader:`uniform float depth,atten,lamp;varying float dist;void main(){float a=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));float l=exp(-depth*atten)*.95+lamp*.6*exp(-dist*.16);gl_FragColor=vec4(.57,.77,.83,a*l*exp(-dist*.075));}`}));
 marine.frustumCulled=false;scene.add(marine);
 function configure({wind,depth,bedDepth,atten,east,north,coupled,animate,lamp,opticsMode='reflective'}){if(!['reflective','analytic'].includes(opticsMode))throw Error('Invalid water optics mode');optics=opticsMode;sceneDepth=depth;current=[east,north];moving=animate;uniforms.under.value=depth>0?1:0;uniforms.depth.value=depth;uniforms.bedDepth.value=bedDepth;uniforms.atten.value=atten;uniforms.lamp.value=lamp?1:0;
 modes=seaModes({wind,depth:bedDepth,east:coupled?east:0,north:coupled?north:0,direction:.48,count:12});modes.forEach((m,i)=>{uniforms.modeA.value[i].set(m.dx,m.dz,m.k,m.a);uniforms.modeB.value[i].set(m.omega,m.phase,m.sigma,0)});
 rig.position.set(0,depth>0?-depth:2.1,0);sky.position.copy(rig.position);bed.position.y=rocks.position.y=-bedDepth;bed.visible=rocks.visible=depth>0&&bedDepth-depth<95;water.visible=depth<Math.min(150,5/atten);marine.visible=depth>0;marine.position.copy(rig.position);ready=true;render();return modes}
 function resize(){if(session)return;const w=canvas.clientWidth||600,h=canvas.clientHeight||400;if(w!==w0||h!==h0){w0=w;h0=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}}
 function render(){if(!ready)return;resize();if(!session){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}uniforms.time.value=t;waterUniforms.useMirror.value=optics==='reflective'&&!session&&sceneDepth===0?1:0;renderer.render(scene,camera)}
 function advance(now){const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(moving&&!document.hidden)t+=dt;render()}
 function loop(now){raf=0;if(session)return;advance(now);if(!document.hidden&&moving)raf=requestAnimationFrame(loop)}
 function start(){if(!session&&!raf&&!document.hidden&&moving){last=0;raf=requestAnimationFrame(loop)}}
 function look(dx,dy){yaw+=dx;pitch=Math.max(-1.35,Math.min(1.35,pitch+dy));render();return yaw}
 function reset(){yaw=0;pitch=sceneDepth>0?.48:-.04;render()}
 function sync(){if(raf)cancelAnimationFrame(raf);raf=0;start()}
 new ResizeObserver(render).observe(canvas);document.addEventListener('visibilitychange',sync);
 async function enterXR(){if(session){await session.end();return false}if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr'))throw Error('Immersive VR unavailable');session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});if(raf)cancelAnimationFrame(raf);raf=0;const active=session;active.addEventListener('end',()=>{session=null;renderer.setAnimationLoop(null);start();render();canvas.dispatchEvent(new Event('expedition-xr-ended'))},{once:true});camera.position.set(0,0,0);camera.rotation.set(0,0,0);await renderer.xr.setSession(active);renderer.setAnimationLoop(advance);return true}
 return {configure,render,start,sync,look,reset,enterXR,stats:()=>({ready,depth:sceneDepth,time:t,modes:modes.length,meshVertices:pos.count,optics,reflectionActive:waterUniforms.useMirror.value===1&&water.visible,reflectionPasses,reflectionSize,threeWater:water.isWater===true,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,bed:bed.visible,water:water.visible,marine:marine.visible,session:!!session,yaw,pitch,current,error:lastError,crest:surfaceAt(modes,0,0,t).height})};
}
