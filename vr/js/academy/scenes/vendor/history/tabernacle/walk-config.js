// Walk mode for the Tabernacle (lesson3d/walk.js). Everything here is in the model's own metres and axes
// (model/tabernacle-parts.json: x east, y up from the court's ground, z south); the model uses a cubit of 0.4445 m.
// Nothing here is new lesson text: the names and facts that walk mode shows are the lesson's own (parts.js, via sections.js).
const T = { x0: -17.78, x1: -4.445, veil: -13.335, half: 2.2225 }; // the tent
const C = { hx: 22.225, hz: 11.1125 }; // the court

import * as THREE from 'three';
export default {
  environment,
  eye: 1.6,          // metres from the floor to the eyes
  radius: 0.28,      // how close a walker can come to a wall
  stepUp: 0.45,      // the highest step a walker climbs without teleporting
  maxDrop: 2.0,      // the deepest drop a walker steps down
  speed: 1.6,        // metres a second (running eases up to 3.5 times this)
  bounds: { x: [-235, 235], z: [-235, 235] },
  // the nodes that are floor (walked on) and the ones a walker passes through (curtains and the tent's coverings)
  floors: /^(Ground)$/,
  pads: [{ x: [-22.3, 22.3], z: [-11.2, 11.2], y: 0, kind: 'sand', color: '#d8c39a' }], // the court's own ground, y = 0 in the model (the terrain mesh dips a little below it)
  passable: /^(Ground|Gate_screen|Tent_door_screen|In_veil|In_veil_hooks|Cover_.*|Tent_bars|.*_pillar_bases|.*_sockets|Camp_.*)$/,
  // the selections that are objects (shown as a floating hologram in HUD space); everything else is a place
  grid: { r: 30 }, // a fine floor grid round the walker
  objects: ['altar', 'laver', 'item:1', 'item:2', 'item:3', 'item:5', 'item:6', 'item:7', 'item:8', 'item:9', 'item:10'],
  approach: 1.4,     // metres from an object at which its hologram opens by itself
  // where a walker stands for each of the lesson's places to look from, and the point they face (x, z)
  spots: {
    camp: { x: 34, z: 0, look: [-10, 0] },
    court: { x: 13, z: 5, look: [-6, 0] },
    holy: { x: -5.3, z: 0, look: [-20, 0] },
    most: { x: -15.1, z: 1.84, look: [-15.55, 0] },
  },
  start: 'camp',
  // the Solid look: colours are the picture's choices (bronze outside, gold inside, linen hangings, the dark outer covering)
  solid: {
    ambient: 1.24, sunPower: 3.15,
    sky: '#6f9ad0', horizon: '#ece2cf', groundTint: '#a68d63', sun: [0.57, 0.65, -0.65], bounce: '#9a8460',
    parts: [
      [/^Ground$/, 'sand', '#c9a873'],
      [/^Court_hangings$/, 'cloth', '#efe9da'],
      [/^Court_pillar_(posts)$/, 'wood', '#7d5530'],
      [/^(Court|Gate)_pillar_(bases)$/, 'metal', '#9c6a3a'],
      [/^(Court|Gate)_pillar_(caps)$/, 'metal', '#c9c3b6'],
      [/^Gate_pillar_posts$/, 'wood', '#7d5530'],
      [/^Gate_screen$/, 'cloth', '#4a5f9c'],
      [/^Tent_door_screen$/, 'cloth', '#3e5596'],
      [/^In_veil$/, 'cloth', '#33498a'],
      [/^Cover_linen$/, 'cloth', '#dbcead'],
      [/^Cover_goat$/, 'cloth', '#594338'],
      [/^Cover_ram$/, 'plain', '#953a26'],
      [/^Cover_tachash$/, 'plain', '#4a3f36'],
      [/^Tent_(boards|bars)$/, 'metal', '#d2a43e'],
      [/^Tent_door_pillars$/, 'metal', '#d2a43e'],
      [/^In_veil_pillars$/, 'metal', '#d2a43e'],
      [/^(Tent_sockets|In_veil_sockets)$/, 'metal', '#c9c3b6'],
      [/^Tent_door_sockets$/, 'metal', '#9c6a3a'],
      [/^In_flames$/, 'glow', '#ffb347'],
      [/^In_bread$/, 'plain', '#d9b27a'],
      [/^In_frankincense$/, 'plain', '#efe7d2'],
      [/^In_/, 'metal', '#d8aa40'],
      [/^Altar_/, 'metal', '#9c6a3a'],
      [/^Laver$/, 'metal', '#a8743e'],
      [/^Camp_levites_/, 'cloth', '#5a4a3c'],
      [/^Camp_tribes_/, 'cloth', '#4e4237'],
    ],
  },
  region(x, z) { // the place a walker is in, by the lesson's own station names
    if (x > T.x0 && x < T.x1 && Math.abs(z) < T.half) return x < T.veil ? 'most' : 'holy';
    if (Math.abs(x) < C.hx && Math.abs(z) < C.hz) return 'court';
    return 'camp';
  },
};

// `signal` (optional) is a host's way to take this scenery's page listener away again: the walk page keeps it, a headset scene that ends does not.
function environment({parts, renderer, signal}) {
  const group = parts.find(p => p.solid).solid.parent;
  const sun = group.children.find(m => m.isDirectionalLight);
  sun.target.position.set(0,0,0);
  sun.position.add(sun.target.position);
  Object.assign(sun.shadow.camera,{left:-28,right:28,bottom:-22,top:22,near:1,far:205});
  sun.shadow.camera.updateProjectionMatrix();
  const size = Math.min(innerWidth < 650 ? 1024 : 2048, renderer.capabilities.maxTextureSize);
  sun.shadow.mapSize.set(size,size);
  sun.shadow.normalBias = .014;
  sun.shadow.bias = -.00028;
  sun.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const dome=group.children.find(m=>m.material?.isShaderMaterial);
  dome.material.uniforms.lightDir={value:sun.position.clone().sub(sun.target.position).normalize()};
  dome.material.fragmentShader=`
    uniform float period; uniform vec3 lightDir;
    varying vec3 vD;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.54);}
    float noise2d(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 d=normalize(vD);
      float a=max(0.,dot(d,lightDir));
      vec3 c=mix(vec3(.96,.89,.76),vec3(.16,.41,.68),pow(max(d.y,0.),.42));
      vec2 p=d.xz/max(.08,d.y)*vec2(1.3,2.6);
      float n=noise2d(p)*.55+noise2d(p*2.3)*.27+noise2d(p*5.)*.12+noise2d(p*11.)*.06;
      c=mix(c,vec3(1.,.98,.91),smoothstep(.56,.82,n)*smoothstep(.08,.38,d.y)*.84);
      c+=vec3(1.,.84,.58)*(.24*pow(a,16.)+.6*pow(a,480.));
      if(period>.5 && period<1.5){
        float h=max(d.y,0.);
        c=mix(vec3(1.,.45,.2),vec3(.38,.21,.39),smoothstep(.0,.36,h));
        c=mix(c,vec3(.035,.065,.19),smoothstep(.22,.93,h));
        c=mix(c,vec3(1.,.57,.33),.55*smoothstep(.55,.83,n)*smoothstep(.03,.23,h));
        c+=vec3(1.,.54,.19)*(pow(a,48.)+.7*pow(a,500.))+vec3(1.,.93,.7)*smoothstep(.99972,.99981,a);
      }else if(period>1.5){
        c=mix(vec3(.10,.16,.27),vec3(.006,.012,.05),smoothstep(-.04,.65,d.y));
        vec2 s=d.xz/(1.+max(0.,d.y))*166.;
        float star=hash(floor(s));
        float rad=length(fract(s)-.5);
        c+=vec3(.85,.9,1.)*smoothstep(.945,1.,star)*(1.-smoothstep(.015,.19,rad))*smoothstep(.03,.24,d.y);
        c+=vec3(.26,.39,.62)*pow(a,140.)+vec3(.85,.92,1.)*smoothstep(.99977,.99986,a);
      }
      gl_FragColor=vec4(c,1.);
    }`;
  // Light from the lampstand is approximated by one warm source. The room
  // retains ambient fill so a learner can inspect objects even beyond the veil.
  const light=new THREE.PointLight(0xffbb67,3.2,6,2);
  light.position.set(-8.96,1.48,1.24);
  group.add(light);
  // Display fill only, not an additional modeled lamp.
  const fill=new THREE.PointLight(0xffedc9,3.3,3.9,2);
  fill.position.set(-14.8,2.15,1.3);
  group.add(fill);
  const hemi=group.children.find(x=>x.isHemisphereLight);
  const daySky=hemi.color.clone(),dayGround=hemi.groundColor.clone();
  const period=dome.material.uniforms.period={value:0};
  function updateTime(){
    const mode=document.documentElement.dataset.hour;
    const n=mode==='night'?2:mode==='evening'?1:0;
    period.value=n;
    const dir=dome.material.uniforms.lightDir.value;
    if(n===2)dir.set(-.84,.43,.32);
    else if(n===1)dir.set(-.96,.23,-.16);
    else dir.set(.57,.65,-.65);
    dir.normalize();
    sun.position.copy(dir).multiplyScalar(100);
    sun.color.setHex([0xfff1d6,0xff9e52,0x91baff][n]);
    sun.intensity=[3.15,2.85,.6][n];
    hemi.color.copy(daySky);hemi.groundColor.copy(dayGround);
    if(n){hemi.color.setHex(n===1?0xb19acf:0x718fcc);hemi.groundColor.setHex(n===1?0xc57b53:0x364164)}
    hemi.intensity=[1.24,.96,.66][n];
    light.intensity=[3.2,5.5,7][n];
    fill.intensity=[3.3,2.8,2.2][n];
    sun.shadow.needsUpdate=true;
  }
  updateTime();
  document.addEventListener('tent-light',updateTime,{signal});
  const previous=dome.onBeforeRender;
  dome.onBeforeRender=function(r,scene,camera){
    previous.call(this,r,scene,camera);
    if(scene.fog)scene.fog.color.setHex([0xece2cf,0xda8867,0x162743][period.value]);
  };

  for(const m of group.children){
    if(!m.isMesh||m===dome) continue;
    const name=m.userData.part?.name||'';
    // Place the hook rings on the face of the supports, clear of the solid posts.
    if(name==='In_veil_hooks')m.position.x=.10;
    m.receiveShadow=true;
    m.castShadow=!!name&&!/Ground|Camp_|flames/.test(name);
    if(/^(Gate_screen|Tent_door_screen|Cover_linen|In_veil)$/.test(name)){
      const inner=name==='In_veil'||name==='Cover_linen';
      const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,map:weave(inner)});
      const g=m.geometry, a=g.attributes.position, uv=[];
      for(let i=0;i<a.count;i++){
        const u=a.getZ(i),v=name==='Cover_linen'?a.getX(i):a.getY(i);
        uv.push(u/1.11125+.5,v/1.11125);
      }
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      m.material=mat;
    }else if(/^(In_|Altar_|Laver|Tent_|.*_pillar_(bases|caps))/.test(name)&&
      !/bread|frankincense|flames/.test(name)){
      const gold=!/sockets|Altar_|Laver|_pillar_(bases|caps)/.test(name);
      const mat=new THREE.MeshPhongMaterial({color:m.material.color,side:THREE.DoubleSide,
        specular:gold?0xffdc8b:0xbfb29b,shininess:gold?42:24});
      mat.onBeforeCompile=m.material.onBeforeCompile;
      mat.customProgramCacheKey=()=> 'tent-metal';
      m.material=gold?gild(m.material.color):mat;
    }
  }
  // Scenic desert horizon. No proposed campsite coordinates or terrain survey.
  const ridge=new THREE.CylinderGeometry(315,305,1,220,1,true);
  const p=ridge.attributes.position;
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getZ(i),p.getX(i));
    p.setY(i,p.getY(i)>0?22+10*Math.sin(a*6)+4*Math.cos(a*21)+3*Math.sin(a*59):-12);
  }
  ridge.computeVertexNormals();
  const hills=new THREE.Mesh(ridge,new THREE.MeshLambertMaterial({color:0xb28160,flatShading:true,side:THREE.DoubleSide}));
  hills.raycast=()=>{};
  group.add(hills);
  const select=document.querySelector('#cover-study');
  if(select){
    const layers=['tachash','ram','goat','linen'].map(k=>parts.find(p=>p.name==='Cover_'+k).solid);
    const update=()=>{
      layers.forEach((mesh,i)=>mesh.visible=i>=Number(select.value));
      sun.shadow.needsUpdate=true;
      document.querySelector('#cover-note').textContent=select.selectedOptions[0].dataset.note;
    };
    select.addEventListener("change",update);
    update();
  }
}

// Original illustrative embroidery. Exodus specifies the yarns and where
// cherubim occur, but gives no surviving stitch diagram or color swatches.
export function weave(inner){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d');
  const palette=['#233c7e','#582957','#a42c35','#f4dfb4'];
  g.fillStyle=palette[0];g.fillRect(0,0,512,512);
  for(const side of [0,512]){
    g.save();g.translate(side,0);if(side)g.scale(-1,1);
    for(const [x,w,k] of [[0,14,2],[14,5,3],[19,53,1],[72,5,3],[77,11,2],[92,3,3]]){
      g.fillStyle=palette[k];g.fillRect(x,0,w,512);
    }
    for(let y=0;y<512;y+=64){
      g.save();g.translate(45,y+32);g.rotate(Math.PI/4);
      g.strokeStyle=palette[3];g.lineWidth=3;g.strokeRect(-12,-12,24,24);g.restore();
    }
    g.restore();
  }
  if(inner){
    // Woven lozenges framing the winged motif.
    for(const [scale,color,width] of [[1,'#efe0c0',4],[.95,'#b03945',8],[.90,'#e3bd88',3]]){
      g.save();g.translate(256,256);g.scale(scale,scale);
      g.beginPath();g.moveTo(0,-251);g.lineTo(154,-40);g.lineTo(154,40);g.lineTo(0,251);
      g.lineTo(-154,40);g.lineTo(-154,-40);g.closePath();g.strokeStyle=color;g.lineWidth=width;g.stroke();g.restore();
    }
    g.fillStyle=palette[3];
    for(const sign of [-1,1]){
      g.save();g.translate(256,250);g.scale(sign,1);
      for(let k=0;k<7;k++){
        g.beginPath();g.moveTo(13,15+k*10);g.quadraticCurveTo(95,2+k*15,144-k*6,-142+k*35);
        g.quadraticCurveTo(65,-15+k*14,13,7+k*10);g.fill();
      }
      g.restore();
    }
    g.beginPath();g.arc(256,227,19,0,Math.PI*2);g.fill();
    g.beginPath();g.moveTo(256,250);g.lineTo(228,377);g.lineTo(284,377);g.fill();
  }
  for(let i=0;i<512;i+=3){
    g.fillStyle='#00000032';g.fillRect(i,0,1,512);
    g.fillStyle='#ffffff24';g.fillRect(0,i,512,1);
  }
  for(let x=0;x<512;x++){
    const v=Math.sin(x*Math.PI/32);
    g.fillStyle=v<0?'rgba(0,0,0,'+(-v*.23)+')':'rgba(255,255,255,'+(v*.065)+')';
    g.fillRect(x,0,1,512);
  }
  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  return tex;
}

// Broad reflected highlights stand in for the light bouncing off gilded panels.
export function gild(color){
  const m=new THREE.MeshPhongMaterial({color,side:THREE.DoubleSide,specular:0xffdc99,shininess:52});
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float ribbon=pow(max(0.,1.-abs(ray.y+.21*ray.z-.24)),14.);
      float edge=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      outgoingLight+=vec3(1.,.59,.15)*(.045+.35*ribbon+.29*edge);
      #include <opaque_fragment>`);
  };
  return m;
}
