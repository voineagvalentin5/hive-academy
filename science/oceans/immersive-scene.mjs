import * as THREE from 'three';
import {seaModes,surfaceAt} from './wave-current.mjs';
// Local metric-coordinate optical experiment. The procedural sea state is not
// a reconstruction of historical winds, wave heights, bathymetry or visibility.
const skyGLSL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,n=0.;for(int i=0;i<5;i++){n+=a*noise2(p);p=mat2(.8,-.6,.6,.8)*p*2.03+13.1;a*=.5;}return n;}
vec3 skyColor(vec3 d,vec3 sun){float y=max(d.y,0.);vec3 c=mix(vec3(.63,.76,.82),vec3(.058,.27,.53),pow(y,.44));float s=max(0.,dot(d,sun));c+=vec3(1.,.74,.37)*(.21*pow(s,24.)+3.5*pow(s,950.));vec2 uv=d.xz/max(.045,d.y+.10);float cloud=fbm(uv*1.8+vec2(7.3,1.2));float a=smoothstep(.47,.70,cloud)*smoothstep(.02,.22,d.y);vec3 cl=mix(vec3(.47,.59,.65),vec3(.95,.94,.87),smoothstep(.43,.76,cloud));return mix(c,cl,a*.83);}
`;
const waveGLSL=`
uniform vec4 modeA[12];uniform vec4 modeB[12];uniform float time;
vec3 surface(vec2 p){vec3 v=vec3(0.);for(int i=0;i<12;i++){vec4 a=modeA[i],b=modeB[i];float q=a.z*dot(a.xy,p)-b.x*time+b.y;v.x+=a.w*sin(q);v.yz+=a.w*a.z*a.xy*cos(q);}return v;}
`;
export function expeditionScene(canvas){
 const small=matchMedia('(max-width:700px)').matches,renderer=new THREE.WebGLRenderer({canvas,antialias:!small,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,small?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(66,1,.08,4200),rig=new THREE.Group();rig.add(camera);scene.add(rig);
 const sun=new THREE.Vector3(-.48,.43,-.76).normalize(),uniforms={sun:{value:sun},time:{value:0},under:{value:0},atten:{value:.035},depth:{value:0},bedDepth:{value:1000},lamp:{value:0},modeA:{value:Array.from({length:12},()=>new THREE.Vector4())},modeB:{value:Array.from({length:12},()=>new THREE.Vector4())}};
 let modes=[],yaw=0,pitch=-.04,t=0,last=0,raf=0,moving=true,session=null,ready=false,w0=0,h0=0,sceneDepth=0,current=[0,0],lastError='';
 const sky=new THREE.Mesh(new THREE.SphereGeometry(3400,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,toneMapped:false,uniforms,vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 p;uniform vec3 sun;uniform float under,atten,depth;
 ${skyGLSL}
 void main(){vec3 d=normalize(p),c=skyColor(d,sun);if(under>.5){float light=exp(-atten*depth);c=vec3(.0008,.006,.013)+vec3(.011,.115,.18)*light*(.38+.62*max(d.y,0.));}gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}));
 sky.renderOrder=-20;sky.frustumCulled=false;scene.add(sky);
 // Nonuniform metric grid: fine at the station, coarse toward the horizon.
 const N=small?112:180,geo=new THREE.PlaneGeometry(1,1,N,N);geo.rotateX(-Math.PI/2);
 const pos=geo.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i)*2,z=pos.getZ(i)*2;const stretch=a=>Math.sign(a)*(32*Math.abs(a)+1900*Math.pow(Math.abs(a),4.7));pos.setXYZ(i,stretch(x),0,stretch(z))}pos.needsUpdate=true;
 const water=new THREE.Mesh(geo,new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,uniforms,vertexShader:`
 ${waveGLSL}
 varying vec3 wp;void main(){vec3 p=position;p.y=surface(p.xz).x;wp=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`
 ${skyGLSL}
 ${waveGLSL}
 varying vec3 wp;uniform vec3 sun;uniform float under,atten,depth,lamp;
 void main(){vec3 w=surface(wp.xz);float dist=length(cameraPosition-wp),fine=exp(-dist*.012);vec2 micro=vec2(.045*sin(wp.x*4.7+wp.z*2.1-time*1.8)+.022*sin(wp.z*10.1-time*3.),.042*cos(wp.z*5.1-wp.x*2.7-time*1.5)+.023*cos(wp.x*9.2+time*3.4))*fine;
 vec3 N=normalize(vec3(-w.y-micro.x,1.,-w.z-micro.y)),V=normalize(cameraPosition-wp);if(dot(N,V)<0.)N=-N;
 float ndv=max(0.,dot(N,V)),F=.0204+.9796*pow(1.-ndv,5.);vec3 refl=reflect(-V,N),col;
 if(under<.5){vec3 reflection=skyColor(refl,sun);vec3 H=normalize(V+sun);float nh=max(dot(N,H),0.),rough=.067+.035*(1.-fine),a2=rough*rough;float D=a2/(3.14159*pow(max(.001,nh*nh*(a2-1.)+1.),2.));float glint=min(5.,D*max(dot(N,sun),0.)*.055/(.18+ndv));vec3 transmission=vec3(.003,.058,.085)+vec3(.004,.033,.034)*max(0.,dot(N,sun));col=mix(transmission,reflection,F)+vec3(1.,.78,.44)*glint;float foam=smoothstep(.30,.64,length(w.yz))*smoothstep(.50,.78,fbm(wp.xz*.9+time*.03))*fine;col=mix(col,vec3(.65,.78,.78),foam*.52);float haze=1.-exp(-dist*.0015);col=mix(col,vec3(.55,.69,.76),haze);}
 else{vec3 ray=refract(-V,N,1.333);float tir=1.-step(.0001,dot(ray,ray));vec3 above=skyColor(normalize(ray+vec3(0.,1e-5,0.)),sun);vec3 deep=vec3(.004,.053,.079);float Fwater=mix(F,1.,tir);col=mix(above,deep,Fwater);float trans=exp(-atten*dist);col=col*trans+deep*exp(-atten*depth)*(.45+.55*max(V.y,0.))*(1.-trans);col+=vec3(.025,.033,.035)*lamp*exp(-dist*.20);}
 gl_FragColor=vec4(max(col,vec3(0.)),1.);
 #include <colorspace_fragment>
 }`}));
 water.frustumCulled=false;scene.add(water);
 const bedGeo=new THREE.PlaneGeometry(160,160,small?80:130,small?80:130);bedGeo.rotateX(-Math.PI/2);const bp=bedGeo.attributes.position;
 for(let i=0;i<bp.count;i++){const x=bp.getX(i),z=bp.getZ(i);bp.setY(i,.36*Math.sin(x*.30+z*.22)+.21*Math.cos(z*.63+x*.17)+.065*Math.sin(x*2.7+Math.cos(z*1.9)))}bedGeo.computeVertexNormals();
 const bed=new THREE.Mesh(bedGeo,new THREE.ShaderMaterial({uniforms,side:THREE.FrontSide,toneMapped:false,vertexShader:`varying vec3 wp,n;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`
 ${skyGLSL}
 varying vec3 wp,n;uniform float time,atten,depth,bedDepth,lamp;uniform vec3 sun;
 void main(){float dist=length(cameraPosition-wp);float sand=fbm(wp.xz*2.7),ripples=.5+.5*sin(wp.x*4.3+wp.z*2.2+2.*noise2(wp.xz*.34));vec3 albedo=mix(vec3(.12,.105,.071),vec3(.44,.38,.26),sand*.7+ripples*.3);float ambient=exp(-atten*bedDepth),caustic=pow(max(0.,sin(wp.x*1.7+sin(wp.z*1.3+time*.65))*sin(wp.z*2.1+cos(wp.x*1.2-time*.5))),6.);float lighting=ambient*(.32+.68*max(0.,dot(normalize(n),sun))+.85*caustic)+lamp*2.2*exp(-dist*.13);vec3 fog=vec3(.003,.035,.057)*exp(-atten*depth);vec3 col=albedo*lighting*exp(-dist*atten)+fog*(1.-exp(-dist*atten));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`}));
 scene.add(bed);
 const count=small?420:1000,pbuf=new Float32Array(count*3);let rng=19;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};for(let i=0;i<count;i++){pbuf[i*3]=(random()-.5)*58;pbuf[i*3+1]=(random()-.5)*36;pbuf[i*3+2]=(random()-.5)*58}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pbuf,3));const marine=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,vertexShader:`uniform float time;varying float dist;void main(){vec3 p=position;p.y+=.12*sin(time*.17+p.x);vec4 q=modelViewMatrix*vec4(p,1.);dist=length(q.xyz);gl_Position=projectionMatrix*q;gl_PointSize=clamp(8./max(1.,-q.z),1.,3.5);}`,fragmentShader:`uniform float depth,atten,lamp;varying float dist;void main(){float a=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));float l=exp(-depth*atten)*.65+lamp*.6*exp(-dist*.16);gl_FragColor=vec4(.57,.77,.83,a*l*exp(-dist*.075));}`}));
 marine.frustumCulled=false;scene.add(marine);
 function configure({wind,depth,bedDepth,atten,east,north,coupled,animate,lamp}){sceneDepth=depth;current=[east,north];moving=animate;uniforms.under.value=depth>0?1:0;uniforms.depth.value=depth;uniforms.bedDepth.value=bedDepth;uniforms.atten.value=atten;uniforms.lamp.value=lamp?1:0;
 modes=seaModes({wind,depth:bedDepth,east:coupled?east:0,north:coupled?north:0,direction:.48,count:12});modes.forEach((m,i)=>{uniforms.modeA.value[i].set(m.dx,m.dz,m.k,m.a);uniforms.modeB.value[i].set(m.omega,m.phase,m.sigma,0)});
 rig.position.set(0,depth>0?-depth:2.1,0);sky.position.copy(rig.position);bed.position.y=-bedDepth;bed.visible=depth>0&&bedDepth-depth<95;water.visible=depth<Math.min(150,5/atten);marine.visible=depth>0;marine.position.copy(rig.position);ready=true;render();return modes}
 function resize(){if(session)return;const w=canvas.clientWidth||600,h=canvas.clientHeight||400;if(w!==w0||h!==h0){w0=w;h0=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}}
 function render(){if(!ready)return;resize();if(!session){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}uniforms.time.value=t;renderer.render(scene,camera)}
 function advance(now){const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(moving&&!document.hidden)t+=dt;render()}
 function loop(now){raf=0;if(session)return;advance(now);if(!document.hidden&&moving)raf=requestAnimationFrame(loop)}
 function start(){if(!session&&!raf&&!document.hidden&&moving){last=0;raf=requestAnimationFrame(loop)}}
 function look(dx,dy){yaw+=dx;pitch=Math.max(-1.35,Math.min(1.35,pitch+dy));render();return yaw}
 function reset(){yaw=0;pitch=sceneDepth>0?.14:-.04;render()}
 function sync(){if(raf)cancelAnimationFrame(raf);raf=0;start()}
 new ResizeObserver(render).observe(canvas);document.addEventListener('visibilitychange',sync);
 async function enterXR(){if(session){await session.end();return false}if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr'))throw Error('Immersive VR unavailable');session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});if(raf)cancelAnimationFrame(raf);raf=0;const active=session;active.addEventListener('end',()=>{session=null;renderer.setAnimationLoop(null);start();render();canvas.dispatchEvent(new Event('expedition-xr-ended'))},{once:true});camera.position.set(0,0,0);camera.rotation.set(0,0,0);await renderer.xr.setSession(active);renderer.setAnimationLoop(advance);return true}
 return {configure,render,start,sync,look,reset,enterXR,stats:()=>({ready,depth:sceneDepth,time:t,modes:modes.length,meshVertices:pos.count,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,bed:bed.visible,water:water.visible,marine:marine.visible,session:!!session,yaw,pitch,current,error:lastError,crest:surfaceAt(modes,0,0,t).height})};
}
