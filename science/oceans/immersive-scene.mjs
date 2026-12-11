import * as THREE from 'three';
import {Water} from './vendor/Water.js';
import {Sky} from './vendor/Sky.js';
import {Refractor} from './vendor/Refractor.js';
import {foamStep} from './foam-model.mjs';
import {traceCaustics} from './caustic-model.mjs';
import {opticalCoefficients} from './underwater-optics.mjs';
import {waterNormals} from './water-normals.mjs';
import {spectralSea,bands} from './spectral-sea.mjs';
// Local metric-coordinate optical experiment. The procedural sea state is not
// a reconstruction of historical winds, wave heights, bathymetry or visibility.
const skyGLSL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,n=0.;for(int i=0;i<5;i++){n+=a*noise2(p);p=mat2(.8,-.6,.6,.8)*p*2.03+13.1;a*=.5;}return n;}
uniform samplerCube atmosphereMap;uniform float atmosphereReady;
vec3 skyColor(vec3 d,vec3 sun){if(atmosphereReady>.5)return textureCube(atmosphereMap,normalize(vec3(d.x,max(.002,d.y),d.z))).rgb;float y=max(d.y,0.);vec3 c=mix(vec3(.63,.76,.82),vec3(.058,.27,.53),pow(y,.44));float s=max(0.,dot(d,sun));c+=vec3(1.,.74,.37)*(.21*pow(s,24.)+3.5*pow(s,950.));vec2 uv=d.xz/max(.045,d.y+.10);float cloud=fbm(uv*1.8+vec2(7.3,1.2));float a=smoothstep(.47,.70,cloud)*smoothstep(.02,.22,d.y);vec3 cl=mix(vec3(.47,.59,.65),vec3(.95,.94,.87),smoothstep(.43,.76,cloud));return mix(c,cl,a*.83);}
// Homogeneous single scattering from refracted directional sunlight, RGB bands.
uniform vec3 extinctionRGB,scatterRGB;
uniform float volumeSun,volumeBed;
vec3 sunInWater(vec3 s){return normalize(vec3(s.x/1.333,sqrt(max(0.,1.-dot(s.xz,s.xz)/(1.333*1.333))),s.z/1.333));}
vec3 waterTrans(float distance){return exp(-extinctionRGB*max(0.,distance));}
vec3 directAt(float depth,vec3 sun){return exp(-extinctionRGB*max(0.,depth)/sunInWater(sun).y)*volumeSun;}
float integralBand(float k,float z,float dy,float sy,float distance){float a=exp(-k*z/sy),q=k*(1.-dy/sy),b=exp(-k*(distance+max(0.,z-distance*dy)/sy));return max(0.,abs(q*distance)<1e-5?a*distance*(1.-q*distance*.5):(a-b)/q);}
vec3 waterScatter(vec3 d,float depth,float distance,vec3 sun){
 vec3 sw=sunInWater(sun);float g=.82,mu=clamp(dot(d,sw),-1.,1.);float phase=(1.-g*g)/(12.5663706*pow(1.+g*g-2.*g*mu,1.5));
 float top=d.y>1e-5?depth/d.y:1e6;float bottom=d.y< -1e-5?max(0.,volumeBed-depth)/(-d.y):1e6;
 float L=max(0.,min(distance,min(top,bottom)));
 vec3 I=vec3(integralBand(extinctionRGB.r,depth,d.y,sw.y,L),integralBand(extinctionRGB.g,depth,d.y,sw.y,L),integralBand(extinctionRGB.b,depth,d.y,sw.y,L));
 return scatterRGB*phase*I*volumeSun;
}
vec3 waterHaze(vec3 d,float atten,float depth,vec3 sun,float time){return waterScatter(d,depth,2000.,sun);}

`;
const waveGLSL=`
uniform sampler2D spectral0,spectral1,spectral2;
uniform float fftN,time;uniform vec2 drift;
vec4 spectral(vec2 p){
 vec2 q=p-drift*time;
 // Taper unresolved short waves in the far-field stretched mesh, not the source spectrum.
 float d=length(p);float m=1.-smoothstep(45.,150.,d),f=1.-smoothstep(12.,40.,d);
 vec4 a=texture2D(spectral0,q/256.+.5/fftN),b=texture2D(spectral1,q/64.+.5/fftN),c=texture2D(spectral2,q/16.+.5/fftN);
 return a+b*m+c*f;
}
vec3 displaced(vec2 p){vec4 a=spectral(p);return vec3(p.x+a.y,a.x,p.y+a.z);}
`;
export function expeditionScene(canvas){
 const small=matchMedia('(max-width:700px)').matches,renderer=new THREE.WebGLRenderer({canvas,antialias:!small,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,small?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(66,1,.08,4200),rig=new THREE.Group();rig.add(camera);scene.add(rig);
 const sun=new THREE.Vector3(-.48,.43,-.76).normalize(),uniforms={sun:{value:sun},time:{value:0},under:{value:0},atten:{value:.035},depth:{value:0},bedDepth:{value:1000},lamp:{value:0},fftN:{value:small?32:64},drift:{value:new THREE.Vector2()},spectral0:{value:null},spectral1:{value:null},spectral2:{value:null},atmosphereMap:{value:null},atmosphereReady:{value:0},windDetail:{value:1},causticMap:{value:null},causticExtent:{value:1},causticActive:{value:0},directLight:{value:1},extinctionRGB:{value:new THREE.Vector3(.169,.047,.033)},scatterRGB:{value:new THREE.Vector3(.009,.012,.018)},volumeSun:{value:1},volumeBed:{value:1000}};
 const fftN=uniforms.fftN.value, textures=bands.map((_,i)=>{const tex=new THREE.DataTexture(new Uint16Array(fftN*fftN*4),fftN,fftN,THREE.RGBAFormat,THREE.HalfFloatType);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.colorSpace=THREE.NoColorSpace;tex.generateMipmaps=false;uniforms['spectral'+i].value=tex;return tex});
 const atmosphereScene=new THREE.Scene(),physicalSky=new Sky();physicalSky.scale.setScalar(10000);physicalSky.frustumCulled=false;physicalSky.material.toneMapped=false;physicalSky.material.fragmentShader=physicalSky.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );','gl_FragColor = vec4( 1.0-exp(-max(texColor,vec3(0.0))*0.9), 1.0 );');atmosphereScene.add(physicalSky);
 const skySize=small?256:512,skyTarget=new THREE.WebGLCubeRenderTarget(skySize,{type:THREE.HalfFloatType,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});const skyCamera=new THREE.CubeCamera(.1,20000,skyTarget);atmosphereScene.add(skyCamera);uniforms.atmosphereMap.value=skyTarget.texture;
 const causticN=small?48:64,causticSpacing=1,causticTexture=new THREE.DataTexture(new Uint16Array(causticN*causticN*4),causticN,causticN,THREE.RGBAFormat,THREE.HalfFloatType);causticTexture.minFilter=causticTexture.magFilter=THREE.LinearFilter;causticTexture.colorSpace=THREE.NoColorSpace;causticTexture.needsUpdate=true;uniforms.causticMap.value=causticTexture;uniforms.causticExtent.value=causticN*causticSpacing;let causticKey='',causticTime=-Infinity,causticUpdates=0,causticResult=null;
 const foamFields=bands.map(()=>new Float64Array(fftN*fftN));let skyKey='',skyCaptures=0,sunElevation=25,weather='clear',windSpeed=10,foamCoverage=0,spectral=null,spectralFrame=null,seaKey='',lastSpectralTime=-Infinity,reflectionPasses=0,optics='reflective',modes=[],yaw=0,pitch=-.04,t=0,last=0,raf=0,moving=true,session=null,ready=false,w0=0,h0=0,sceneDepth=0,current=[0,0],lastError='';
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
 // Capture only the submerged scene using the official planar clipping camera.
 const refractor=new Refractor(new THREE.PlaneGeometry(1,1),{textureWidth:reflectionSize,textureHeight:reflectionSize,multisample:0,clipBias:.001});refractor.rotation.x=-Math.PI/2;refractor.updateMatrixWorld(true);const refractTarget=refractor.getRenderTarget();let refractionPasses=0,refractionEnabled=true;
 const originalMirror=water.onBeforeRender;const waterUniforms=water.material.uniforms;Object.assign(waterUniforms,uniforms,{useMirror:{value:1},useRefraction:{value:0},refractionMap:{value:refractTarget.texture},refractionMatrix:refractor.material.uniforms.textureMatrix});
 water.material.lights=false;water.material.toneMapped=false;
 water.material.vertexShader=`
 ${waveGLSL}
 uniform mat4 textureMatrix;varying vec3 wp;varying vec2 param;varying vec4 mirrorCoord;void main(){vec3 base=(modelMatrix*vec4(position,1.)).xyz;param=base.xz;wp=displaced(param);mirrorCoord=textureMatrix*vec4(wp,1.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
 water.material.fragmentShader=`
 ${skyGLSL}
 ${waveGLSL}
 varying vec3 wp;varying vec2 param;varying vec4 mirrorCoord;uniform sampler2D mirrorSampler,normalSampler,refractionMap;uniform mat4 refractionMatrix;uniform vec3 sun;uniform float under,atten,depth,lamp,useMirror,windDetail,useRefraction,bedDepth;
 void main(){float eps=.35;vec3 tx=displaced(param+vec2(eps,0.))-displaced(param-vec2(eps,0.)),tz=displaced(param+vec2(0.,eps))-displaced(param-vec2(0.,eps));vec3 macro=normalize(cross(tz,tx));if(macro.y<0.)macro=-macro;float foamMemory=clamp(spectral(param).w,0.,1.);float dist=length(cameraPosition-wp),fine=exp(-dist*.012);float warp=2.1*noise2(wp.xz*.19);vec2 micro=vec2(.045*sin(wp.x*4.7+wp.z*2.1-time*1.8+warp)+.022*sin(wp.z*10.1+wp.x*2.4-time*3.),.042*cos(wp.z*5.1-wp.x*2.7-time*1.5+warp)+.023*cos(wp.x*9.2+wp.z*3.1+time*3.4))*fine;
 if(useMirror>.5){vec2 p=wp.xz;vec2 n0=texture2D(normalSampler,p*.23+vec2(time*.029,time*.017)).rg*2.-1.;vec2 n1=texture2D(normalSampler,mat2(.8,-.6,.6,.8)*p*.51+vec2(-time*.021,time*.038)).rg*2.-1.;vec2 n2=texture2D(normalSampler,p*1.07+vec2(time*.071,-time*.046)).rg*2.-1.;micro=(n0*.19+n1*.12+n2*.075)*fine;}
 micro*=windDetail;vec3 N=normalize(macro+vec3(-micro.x,0.,-micro.y)),V=normalize(cameraPosition-wp);if(dot(N,V)<0.)N=-N;
 float ndv=max(0.,dot(N,V)),F=.0204+.9796*pow(1.-ndv,5.);vec3 refl=reflect(-V,N),col;
 if(under<.5){vec3 reflection=skyColor(refl,sun);if(useMirror>.5&&mirrorCoord.w>0.){vec2 uv=mirrorCoord.xy/mirrorCoord.w;vec2 bend=clamp(N.xz*vec2(.10,-.15),vec2(-.16),vec2(.16));uv+=bend;float edge=smoothstep(0.,.055,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));vec3 mirror=texture2D(mirrorSampler,clamp(uv,vec2(.002),vec2(.998))).rgb;reflection=mix(reflection,mirror,edge*smoothstep(-.04,.10,refl.y)*.95);}
 vec3 H=normalize(V+sun);float nh=max(dot(N,H),0.),rough=.067+.035*(1.-fine),a2=rough*rough;float D=a2/(3.14159*pow(max(.001,nh*nh*(a2-1.)+1.),2.));float glint=min(5.,D*max(dot(N,sun),0.)*.055/(.18+ndv));vec3 transmission=vec3(.003,.058,.085)+vec3(.004,.033,.034)*max(0.,dot(N,sun));if(useRefraction>.5){vec3 ray=refract(-V,N,1./1.333);if(ray.y<-.05){vec3 hit=wp+ray*((bedDepth+wp.y)/-ray.y);vec4 proj=refractionMatrix*vec4(hit.x,-hit.z,hit.y,1.);if(proj.w>0.){vec2 uv=proj.xy/proj.w;float edge=smoothstep(0.,.10,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));vec3 sub=texture2D(refractionMap,clamp(uv,vec2(.002),vec2(.998))).rgb;transmission=mix(transmission,sub,edge);}}}col=mix(transmission,reflection,F)+vec3(1.,.78,.44)*glint;float foam=foamMemory*mix(.35,1.,smoothstep(.28,.70,fbm(param*.95)))*exp(-dist*.0018);vec3 foamColor=mix(vec3(.58,.70,.72),vec3(.91,.94,.91),max(0.,dot(N,sun)));col=mix(col,foamColor,clamp(foam*1.35,0.,.94));float haze=1.-exp(-dist*.0015);col=mix(col,skyColor(normalize(vec3(-V.x,.003,-V.z)),sun),haze);}
 else{vec3 ray=refract(-V,N,1.333);float tir=1.-step(.0001,dot(ray,ray));vec3 above=skyColor(normalize(ray+vec3(0.,1e-5,0.)),sun);vec3 deep=vec3(.004,.053,.079);float Fwater=mix(F,1.,tir);col=mix(above,deep,Fwater);col=col*waterTrans(dist)+waterScatter(-V,depth,dist,sun);col+=vec3(.025,.033,.035)*lamp*exp(-dist*.20);}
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
 varying vec3 wp,n;uniform float time,atten,depth,bedDepth,lamp,causticExtent,causticActive,directLight;uniform sampler2D causticMap;uniform vec3 sun;
 void main(){float dist=length(cameraPosition-wp);float sand=fbm(wp.xz*2.7),terrainPatch=fbm(wp.xz*.12),ripples=.5+.5*sin(wp.x*4.3+wp.z*2.2+5.*noise2(wp.xz*.17));vec3 albedo=mix(vec3(.072,.085,.076),vec3(.42,.36,.25),clamp(terrainPatch*.8+sand*.33+ripples*.12,0.,1.));vec2 uv=wp.xz/causticExtent+.5;float edge=smoothstep(0.,.12,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));float focus=mix(1.,clamp(texture2D(causticMap,clamp(uv,vec2(0.),vec2(1.))).r,0.,5.),edge*causticActive);vec3 lighting=directAt(max(0.,-wp.y),sun)*(.32+.68*max(0.,dot(normalize(n),sunInWater(sun)))*focus)+vec3(lamp*2.2*exp(-dist*.13));vec3 col=albedo*lighting*waterTrans(dist)+waterScatter(normalize(wp-cameraPosition),depth,dist,sun);gl_FragColor=vec4(col,1.);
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
 function configure({wind,depth,bedDepth,atten,east,north,coupled,animate,lamp,opticsMode='reflective',direction=.48,chop=.7,sunAngle=25,skyWeather='clear',sceneRefraction=true}){if(!['reflective','analytic'].includes(opticsMode))throw Error('Invalid water optics mode');optics=opticsMode;sceneDepth=depth;refractionEnabled=!!sceneRefraction;windSpeed=wind;uniforms.windDetail.value=Math.min(1.6,wind/10);if(!Number.isFinite(sunAngle)||sunAngle<8||sunAngle>75||!['clear','hazy','cloudy'].includes(skyWeather))throw Error('Invalid atmosphere');sunElevation=sunAngle;weather=skyWeather;current=[east,north];moving=animate;uniforms.under.value=depth>0?1:0;uniforms.depth.value=depth;uniforms.bedDepth.value=bedDepth;uniforms.atten.value=atten;const coeff=opticalCoefficients(atten);uniforms.extinctionRGB.value.fromArray(coeff.extinction);uniforms.scatterRGB.value.fromArray(coeff.scattering);uniforms.volumeBed.value=bedDepth;uniforms.lamp.value=lamp?1:0;
 const ce=coupled?east:0,cn=coupled?north:0,key=[wind,bedDepth,ce,cn,direction,chop].join('|');if(key!==seaKey){spectral=spectralSea({n:fftN,wind,depth:bedDepth,east:ce,north:cn,direction,chop});seaKey=key;lastSpectralTime=-Infinity;foamFields.forEach(a=>a.fill(0));modes=spectral.peak?[spectral.peak]:[];}uniforms.drift.value.set(ce,-cn);
 rig.position.set(0,depth>0?-depth:2.1,0);sky.position.copy(rig.position);bed.position.y=rocks.position.y=-bedDepth;bed.visible=rocks.visible=depth>0&&bedDepth-depth<95;water.visible=depth<Math.min(150,5/atten);marine.visible=depth>0;marine.position.copy(rig.position);ready=true;render();return modes}
 function resize(){if(session)return;const w=canvas.clientWidth||600,h=canvas.clientHeight||400;if(w!==w0||h!==h0){w0=w;h0=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}}
 function refreshAtmosphere(){const key=sunElevation+'|'+weather;if(key===skyKey||session)return;const elev=sunElevation*Math.PI/180,az=Math.atan2(-.76,-.48);sun.set(Math.cos(elev)*Math.cos(az),Math.sin(elev),Math.cos(elev)*Math.sin(az));const u=physicalSky.material.uniforms,p={clear:[2.2,.35,.32],hazy:[7,.20,.28],cloudy:[4.5,.78,.65]}[weather];u.sunPosition.value.copy(sun).multiplyScalar(450000);u.turbidity.value=p[0];u.rayleigh.value=1.7;u.mieCoefficient.value=.004;u.mieDirectionalG.value=.82;u.cloudCoverage.value=p[1];u.cloudDensity.value=p[2];u.cloudScale.value=.0011;u.cloudElevation.value=.38;u.time.value=0;const xr=renderer.xr.enabled;try{renderer.xr.enabled=false;skyCamera.update(renderer,atmosphereScene)}finally{renderer.xr.enabled=xr}uniforms.atmosphereReady.value=1;skyCaptures++;skyKey=key;}
 function refreshCaustics(){const d=uniforms.bedDepth.value,active=(bed.visible||(sceneDepth===0&&refractionEnabled&&optics==='reflective'&&!session&&d<=60))&&d<=60&&!!spectralFrame;uniforms.causticActive.value=active?1:0;uniforms.directLight.value=weather==='cloudy'?.35:weather==='hazy'?.70:1;uniforms.volumeSun.value=uniforms.directLight.value;if(!active){causticKey='';return}const key=seaKey+'|'+skyKey+'|'+d;if(key===causticKey&&Math.abs(lastSpectralTime-causticTime)<.20)return;causticResult=traceCaustics({sample:(x,z)=>spectral.sample(spectralFrame,x,z,lastSpectralTime,{renderTaper:true}),depth:d,sun:sun.toArray(),n:causticN,spacing:causticSpacing});const a=causticTexture.image.data;for(let i=0;i<causticResult.field.length;i++){a[4*i]=THREE.DataUtils.toHalfFloat(causticResult.field[i]);a[4*i+1]=a[4*i+2]=0;a[4*i+3]=THREE.DataUtils.toHalfFloat(1)}causticTexture.needsUpdate=true;causticTime=lastSpectralTime;causticKey=key;causticUpdates++;}
 function refreshSpectrum(){if(!spectral||Math.abs(t-lastSpectralTime)<1/24)return;const dt=Number.isFinite(lastSpectralTime)?Math.max(0,t-lastSpectralTime):1;foamCoverage=0;spectralFrame=spectral.frame(t);for(let b=0;b<textures.length;b++){const f=spectralFrame.frames[b],a=textures[b].image.data,step=bands[b].tile/fftN,wrap=i=>(i+fftN)%fftN;for(let y=0;y<fftN;y++)for(let x=0;x<fftN;x++){const i=y*fftN+x,l=y*fftN+wrap(x-1),r=y*fftN+wrap(x+1),d=wrap(y-1)*fftN+x,u=wrap(y+1)*fftN+x;const xx=(f.dx[r]-f.dx[l])/(2*step),xz=(f.dx[u]-f.dx[d])/(2*step),zx=(f.dy[r]-f.dy[l])/(2*step),zz=(f.dy[u]-f.dy[d])/(2*step),J=(1+xx)*(1+zz)-xz*zx;const foam=foamFields[b][i]=foamStep(foamFields[b][i],Math.max(0,1-J),dt,windSpeed);foamCoverage+=foam/(3*fftN*fftN);for(const [k,v] of [[0,f.height[i]],[1,f.dx[i]],[2,f.dy[i]],[3,foam]])a[4*i+k]=THREE.DataUtils.toHalfFloat(v)}textures[b].needsUpdate=true}lastSpectralTime=t;}
 function probeRefraction(){if(waterUniforms.useRefraction.value!==1)return null;const size=refractTarget.width,buffer=new Uint16Array(16*16*4);renderer.readRenderTargetPixels(refractTarget,Math.floor(size/2)-8,Math.floor(size/2)-8,16,16,buffer);let lo=Infinity,hi=-Infinity;for(let i=0;i<buffer.length;i+=4){const v=THREE.DataUtils.fromHalfFloat(buffer[i]);lo=Math.min(lo,v);hi=Math.max(hi,v)}return {min:lo,max:hi,range:hi-lo};}
 function captureRefraction(){const active=sceneDepth===0&&!session&&optics==='reflective'&&refractionEnabled&&uniforms.bedDepth.value<=60&&water.visible;waterUniforms.useRefraction.value=active?1:0;if(!active)return;const visible=[water.visible,sky.visible,bed.visible,rocks.visible,marine.visible],bg=scene.background;try{water.visible=sky.visible=marine.visible=false;bed.visible=rocks.visible=true;scene.background=new THREE.Color(.003,.035,.055);scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);refractor.onBeforeRender(renderer,scene,camera);refractionPasses++;}finally{[water.visible,sky.visible,bed.visible,rocks.visible,marine.visible]=visible;scene.background=bg;}}
 function render(){if(!ready)return;refreshAtmosphere();refreshSpectrum();refreshCaustics();resize();if(!session){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}uniforms.time.value=t;captureRefraction();waterUniforms.useMirror.value=optics==='reflective'&&!session&&sceneDepth===0?1:0;renderer.render(scene,camera)}
 function advance(now){const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(moving&&!document.hidden)t+=dt;render()}
 function loop(now){raf=0;if(session)return;advance(now);if(!document.hidden&&moving)raf=requestAnimationFrame(loop)}
 function start(){if(!session&&!raf&&!document.hidden&&moving){last=0;raf=requestAnimationFrame(loop)}}
 function look(dx,dy){yaw+=dx;pitch=Math.max(-1.35,Math.min(1.35,pitch+dy));render();return yaw}
 function reset(){yaw=0;pitch=sceneDepth>0?.48:-.04;render()}
 function sync(){if(raf)cancelAnimationFrame(raf);raf=0;start()}
 new ResizeObserver(render).observe(canvas);document.addEventListener('visibilitychange',sync);
 async function enterXR(){if(session){await session.end();return false}if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr'))throw Error('Immersive VR unavailable');session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']});if(raf)cancelAnimationFrame(raf);raf=0;const active=session;active.addEventListener('end',()=>{session=null;renderer.setAnimationLoop(null);start();render();canvas.dispatchEvent(new Event('expedition-xr-ended'))},{once:true});camera.position.set(0,0,0);camera.rotation.set(0,0,0);await renderer.xr.setSession(active);renderer.setAnimationLoop(advance);return true}
 return {configure,render,start,sync,look,reset,enterXR,probeRefraction,stats:()=>({ready,depth:sceneDepth,time:t,modes:spectral?.count??0,spectralBands:3,fftN,skyCaptures,skySize,skyWeather:weather,sunElevation,foamCoverage,volumeModel:'RGB homogeneous single scattering',extinctionRGB:uniforms.extinctionRGB.value.toArray(),causticsActive:uniforms.causticActive.value===1,causticUpdates,causticContrast:causticResult?.rmsContrast??0,causticMean:causticResult?.mean??0,causticMax:causticResult?.max??0,causticGrid:causticN,significantHeight:4*(spectralFrame?.rms??0),spectralTime:lastSpectralTime,meshVertices:pos.count,optics,reflectionActive:waterUniforms.useMirror.value===1&&water.visible,reflectionPasses,reflectionSize,threeWater:water.isWater===true,threeRefractor:refractor.isRefractor===true,refractionActive:waterUniforms.useRefraction.value===1,refractionPasses,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,bed:bed.visible,water:water.visible,marine:marine.visible,session:!!session,yaw,pitch,current,error:lastError,crest:spectralFrame?spectral.sample(spectralFrame,0,0,t).height:0})};
}
