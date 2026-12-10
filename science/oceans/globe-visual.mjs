import * as THREE from 'three';
// Visual-only Earth treatment. Blue Marble and ocean mask are existing Academy assets.
// Clouds are an illustrative texture, not current weather. No inferred bathymetry.
const vertex=`
varying vec2 vTex;varying vec3 vWorld;varying vec3 vNormal;
#include <clipping_planes_pars_vertex>
void main(){vTex=uv;vWorld=(modelMatrix*vec4(position,1.)).xyz;vNormal=normalize(mat3(modelMatrix)*normal);
vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`;
export function createEarthVisual(radius,small,onLoad){
 const q=small?'1k':'2k',loader=new THREE.TextureLoader(),root='/science/atmosphere/textures/';
 const day=loader.load(root+'earth-day-'+q+'.jpg',onLoad);day.colorSpace=THREE.SRGBColorSpace;day.anisotropy=small?4:8;
 const mask=loader.load(root+'earth-spec-'+q+'.jpg',onLoad,undefined,()=>{material.uniforms.hasMask.value=0;onLoad()});mask.anisotropy=4;
 const cloud=loader.load(root+'clouds-'+q+'.jpg',onLoad,undefined,()=>{clouds.visible=false;clouds.userData.available=false;onLoad()});
 const geometry=new THREE.SphereGeometry(radius,small?80:112,small?48:72);
 const material=new THREE.ShaderMaterial({vertexShader:vertex,clipping:true,toneMapped:false,uniforms:{day:{value:day},mask:{value:mask},hasMask:{value:1},sun:{value:new THREE.Vector3(1,1,1)},opacity:{value:1},reflection:{value:1}},fragmentShader:`
 varying vec2 vTex;varying vec3 vWorld;varying vec3 vNormal;
 uniform sampler2D day,mask;uniform vec3 sun;uniform float opacity,reflection,hasMask;
 #include <clipping_planes_pars_fragment>
 void main(){
 #include <clipping_planes_fragment>
 vec3 N=normalize(vNormal),V=normalize(cameraPosition-vWorld),L=normalize(sun);
 float ndl=max(0.,dot(N,L)),facing=max(0.,dot(N,V));vec3 tex=texture2D(day,vTex).rgb;
 float ocean=texture2D(mask,vTex).r*hasMask;
 // Keep NASA surface detail and geographic colors; only shade and grade the surface.
 vec3 land=tex*vec3(1.08,1.06,1.00);
 vec3 water=tex*vec3(.69,.95,1.20)+vec3(.0018,.012,.024);
 vec3 albedo=mix(land,water,ocean);
 vec3 H=normalize(V+L);float highlight=pow(max(0.,dot(N,H)),68.);
 float broad=pow(max(0.,dot(N,H)),13.);
 float fres=pow(1.-facing,3.);
 vec3 color=albedo*(.43+.69*ndl)+ocean*reflection*(vec3(.46,.65,.82)*highlight*.27+vec3(.035,.08,.12)*broad*.35);
 color+=vec3(.045,.12,.24)*fres*(.25+.75*ndl);
 gl_FragColor=vec4(color,opacity);
 #include <colorspace_fragment>
 }`});
 const globe=new THREE.Mesh(geometry,material);
 const clouds=new THREE.Mesh(new THREE.SphereGeometry(radius*1.008,small?64:88,48),new THREE.ShaderMaterial({vertexShader:vertex,transparent:true,depthWrite:false,toneMapped:false,uniforms:{cloud:{value:cloud},sun:material.uniforms.sun},fragmentShader:`
 varying vec2 vTex;varying vec3 vWorld;varying vec3 vNormal;uniform sampler2D cloud;uniform vec3 sun;
 void main(){float c=smoothstep(.20,.86,texture2D(cloud,vTex).r);float light=.48+.52*max(0.,dot(normalize(vNormal),normalize(sun)));gl_FragColor=vec4(vec3(.83,.91,1.)*light,c*.24);
 #include <colorspace_fragment>
 }`}));
 clouds.renderOrder=1;clouds.userData.available=true;
 const rim=new THREE.Mesh(new THREE.SphereGeometry(radius*1.025,80,48),new THREE.ShaderMaterial({vertexShader:vertex,transparent:true,side:THREE.FrontSide,depthWrite:false,toneMapped:false,uniforms:{sun:material.uniforms.sun},fragmentShader:`
 varying vec3 vWorld;varying vec3 vNormal;uniform vec3 sun;
 void main(){vec3 N=normalize(vNormal),V=normalize(cameraPosition-vWorld);float edge=pow(1.-max(0.,dot(N,V)),4.1);float illumination=.55+.45*max(0.,dot(N,normalize(sun)));gl_FragColor=vec4(.12,.36,.82,edge*.78*illumination);
 #include <colorspace_fragment>
 }`}));
 rim.renderOrder=0;
 return {globe,clouds,rim,assetsReady:()=>Boolean(day.image?.width&&(!material.uniforms.hasMask.value||mask.image?.width)&&(!clouds.userData.available||cloud.image?.width)),updateLight(position){material.uniforms.sun.value.copy(position).normalize()},setMode({xray,cutaway,terrain,reflections,showClouds,plane}){globe.visible=!terrain;material.transparent=xray;material.depthWrite=!xray;material.uniforms.opacity.value=xray?(cutaway?.52:.27):1;material.uniforms.reflection.value=reflections?1:0;material.clippingPlanes=cutaway&&xray?[plane]:[];if(material.userData.xray!==xray){material.needsUpdate=true;material.userData.xray=xray}clouds.visible=!xray&&!terrain&&showClouds&&clouds.userData.available;rim.visible=!xray&&!terrain}};
}
