/* Hive Academy · shared cinematic DNA viewer.
   Used by the DNA Double Helix lesson and by the Genetics Laboratory preview.
   Loads the lesson's own model at /science/biology/genetics/dna/model.glb.gz.b64 (never a second copy).
   WebGL2 with a software depth-buffered fallback. Preview mode autorotates gently, pauses when hidden
   or off-screen, and honours reduced motion. */
export const DNA_ASSET = '/science/biology/genetics/dna/model.glb.gz.b64';
export const DNA_SHA = '56e7eaae704a8548aaedf4e6bfa9bb5f8bcc864a2b5161708569fe508b578c9f';
export const DNA_BYTES = 686560;
export const SEQ = 'ATGGCTTGGTTCGGATAA';
export const COMP = {A:'T',T:'A',G:'C',C:'G'};

const deg = Math.PI / 180;

function role(name){let m=name.split('_'),type=m[0],p,s;if(type==='HBond'){p=+m[1];s=-1;return {role:4,layer:4,p,s,part:'hydrogen_bonds'}}if(type==='Letter'||type==='Base'){p=+m[2];s=+m[1];return {role:3,layer:2,p,s,part:'base_pair'}}p=+m[2];s=+m[1];if(type==='Sugar')return {role:1,layer:1,p,s,part:'sugar'};if(type==='Phosphate')return {role:2,layer:1,p,s,part:'phosphate'};if(type==='Glycosidic')return {role:5,layer:2,p,s,part:'nucleotide'};return {role:5,layer:1,p,s,part:'nucleotide'}}

const VS=`#version 300 es
precision highp float;precision highp int;in vec3 aPos;in vec3 aNorm;in vec3 aColor;in vec4 aInfo;in float aStrand;uniform vec3 uAngles;uniform vec4 uFrame;uniform int uRole;uniform int uPair;uniform int uStrand;uniform bool uHighlight;uniform int uBase0;uniform int uBase1;uniform int uBonds;uniform bool uShell;out vec3 vNorm;out vec3 vColor;flat out vec4 vInfo;flat out float vStrand;flat out float vOn;bool litOf(vec4 info,float strand){int role=int(info.y+.5),pair=int(info.w+.5),st=int(round(strand));bool picked=pair==uPair&&(uStrand<0||st==uStrand)&&((uRole==5&&role!=4)||(uRole==3&&(role==3||role==4))||(uRole==4&&(role==3||role==4))||role==uRole);bool baseLit=(uBase0|uBase1)!=0&&role==3&&pair>0&&(((st==0?uBase0:uBase1)>>(pair-1))&1)==1;bool bondLit=uBonds!=0&&role==4&&pair>0&&((uBonds>>(pair-1))&1)==1;return (uHighlight&&picked)||baseLit||bondLit;}vec3 rot(vec3 p){float c=cos(uAngles.x),s=sin(uAngles.x);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);c=cos(uAngles.y);s=sin(uAngles.y);p=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);c=cos(uAngles.z);s=sin(uAngles.z);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}void main(){bool on=litOf(aInfo,aStrand);vOn=on?1.0:0.0;vec3 p=aPos*(on?1.10:1.0)+aNorm*(uShell&&on?0.05:0.0);p=rot(p);gl_Position=vec4(p.x*uFrame.x+uFrame.z,p.y*uFrame.y+uFrame.w,-p.z/10.0,1.0);vNorm=rot(aNorm);vColor=aColor;vInfo=aInfo;vStrand=aStrand;}`;
const FS=`#version 300 es
precision highp float;precision highp int;in vec3 vNorm;in vec3 vColor;flat in vec4 vInfo;flat in float vStrand;flat in float vOn;uniform int uMask;uniform int uRole;uniform int uPair;uniform int uStrand;uniform bool uHighlight;uniform bool uIsolate;uniform bool uPick;uniform int uBase0;uniform int uBase1;uniform int uBonds;uniform bool uShell;uniform float uPulse;out vec4 frag;void main(){int layer=int(vInfo.z+.5),role=int(vInfo.y+.5),pair=int(vInfo.w+.5),strand=int(round(vStrand));if((uMask&layer)==0)discard;bool picked=pair==uPair&&(uStrand<0||strand==uStrand)&&((uRole==5&&role!=4)||(uRole==3&&(role==3||role==4))||(uRole==4&&(role==3||role==4))||role==uRole);if(uIsolate&&!picked)discard;if(uPick){int id=int(vInfo.x+.5);frag=vec4(float(id&255)/255.0,float((id>>8)&255)/255.0,0.0,1.0);return;}vec3 n=normalize(vNorm),L=normalize(vec3(-.35,.65,1.0)),F=normalize(vec3(.8,.15,.6)),B=normalize(vec3(-.3,.5,-1.0));float d=.24+.78*max(dot(n,L),0.0)+.36*max(dot(n,F),0.0)+.3*max(dot(n,B),0.0);float spec=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.0),role==2?68.0:35.0)*.47;float rim=pow(1.0-abs(n.z),1.7);vec3 c=vColor*d+vec3(spec)+vec3(.05,.24,.36)*rim*.26;if(role==4)c=mix(c,vec3(.95,.98,1.0),.68);bool on=vOn>0.5;/*HIVE_HIGHLIGHT_V2*/if(uShell){if(!on)discard;vec3 g=mix(vColor,vec3(1.0,.96,.78),.35)*(0.75+0.45*uPulse);if(role==4)g=vec3(.75,.92,1.0)*(0.8+0.4*uPulse);frag=vec4(g,1.0);return;}if(uHighlight||(uBase0|uBase1)!=0){if(on){vec3 glow=vColor*(0.50+0.38*uPulse);vec3 rimC=mix(vColor,vec3(1.0,.95,.75),.5)*(0.45+0.40*uPulse);c=c*1.08+glow+rimC*rim;if(role==4)c=c+vec3(.20,.35,.50)*(0.5+0.5*uPulse);}else{float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,.28)*.30;}}frag=vec4(clamp(c,0.0,1.0),1.0);}`;

export async function createDnaView(opts) {
  const canvas0 = opts.canvas;
  const stage = opts.stage;
  if (!canvas0 || !stage) throw Error('DNA view needs a canvas and a stage');
  const assetUrl = opts.assetUrl || DNA_ASSET;
  const mode = opts.mode || 'lesson';
  const preview = mode === 'preview';
  const href = opts.href || '/science/biology/genetics/dna/';
  const status = (t) => { if (opts.onStatus) opts.onStatus(t); const el = opts.status; if (el) el.textContent = t; };
  const getLayers = opts.getLayers || (() => ({ backbone: true, bases: true, bonds: true }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const spin = opts.spin || (preview ? Math.PI / 12000 : Math.PI / 5000);

  let canvas = canvas0;
  let yaw = Math.PI / 5, pitch = 0, zoom = 1, play = false, selected = 'base_pair', pair = 13, strand = -1;
  let highlight = false, isolate = false, baseSel = new Set();
  let meshList = [], gl = null, program = null, vao = null, nverts = 0, loc = {}, raf = 0, last = 0, drag = null;
  let initialized = false, renderError = false, software = null;
  let visible = !document.hidden, onScreen = true;

  function parseGLB(buf){let d=new DataView(buf),l=d.getUint32(12,true);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2)throw Error('Invalid GLB');let j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,l))),base=28+l;function acc(i){let a=j.accessors[i],v=j.bufferViews[a.bufferView],off=base+(v.byteOffset||0)+(a.byteOffset||0),n=a.count*({VEC3:3,SCALAR:1}[a.type]);let T={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType];return new T(buf,off,n)}let count=j.meshes.reduce((n,m)=>n+j.accessors[m.primitives[0].indices].count,0),out=new Float32Array(count*14),k=0;meshList=[];for(const [mi,m] of j.meshes.entries()){let pr=m.primitives[0],p=acc(pr.attributes.POSITION),idx=acc(pr.indices),info=role(m.name),col=j.materials[pr.material].pbrMetallicRoughness.baseColorFactor.map(v=>Math.pow(v,.7));meshList.push({...info,name:m.name});let normal=new Float32Array(p.length),faces=[];for(let a=0;a<idx.length;a+=3){let i=idx[a]*3,b=idx[a+1]*3,c=idx[a+2]*3,ux=p[b]-p[i],uy=p[b+1]-p[i+1],uz=p[b+2]-p[i+2],vx=p[c]-p[i],vy=p[c+1]-p[i+1],vz=p[c+2]-p[i+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz)||1;faces.push([nx/n,ny/n,nz/n]);for(let t of [i,b,c]){normal[t]+=nx;normal[t+1]+=ny;normal[t+2]+=nz}}let smooth=info.role===2||info.role===4||info.role===5||m.name.startsWith('Letter');for(let a=0;a<idx.length;a++){let i=idx[a]*3,n=faces[Math.floor(a/3)];if(smooth){let z=Math.hypot(normal[i],normal[i+1],normal[i+2])||1;n=[normal[i]/z,normal[i+1]/z,normal[i+2]/z]}out.set([p[i],p[i+1],p[i+2],...n,col[0],col[1],col[2],mi+1,info.role,info.layer,info.p,info.s],k);k+=14}}return {data:out,count}}
  function initGL(data){gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});if(!gl)throw Error('WebGL2 unavailable');function compile(t,s){let x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}let v=compile(gl.VERTEX_SHADER,VS),f=compile(gl.FRAGMENT_SHADER,FS);program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.deleteShader(v);gl.deleteShader(f);gl.useProgram(program);vao=gl.createVertexArray();gl.bindVertexArray(vao);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data.data,gl.STATIC_DRAW);for(const [name,size,off] of [['aPos',3,0],['aNorm',3,3],['aColor',3,6],['aInfo',4,9],['aStrand',1,13]]){let i=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,56,off*4)}for(const n of ['uAngles','uFrame','uMask','uRole','uPair','uStrand','uHighlight','uIsolate','uPick','uBase0','uBase1','uBonds','uShell','uPulse'])loc[n]=gl.getUniformLocation(program,n);nverts=data.count;gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);initialized=true;renderError=false;status('18 pairs · original 3D geometry');canvas.dataset.ready='true';requestDraw()}
  function initSoftware(data){let old=canvas;canvas=document.createElement('canvas');canvas.id='model';canvas.tabIndex=0;canvas.setAttribute('aria-label',old.getAttribute('aria-label'));old.replaceWith(canvas);bindControls(canvas);const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('Software canvas unavailable');software={ctx,data:data.data,count:data.count,pick:null,width:0,height:0};initialized=true;renderError=false;canvas.dataset.ready='true';status('18 pairs · original geometry · software 3D');requestDraw()}
  function renderSoftware(t){const softT=t==null?performance.now():t,f=framing();if(!f.w||!f.h)return;const sw=software,ratio=Math.min(1,(play||drag?960:1440)/f.w,(play||drag?760:1080)/f.h),w=Math.max(1,Math.round(f.w*ratio)),h=Math.max(1,Math.round(f.h*ratio));if(sw.width!==w||sw.height!==h){canvas.width=w;canvas.height=h;sw.width=w;sw.height=h;sw.image=sw.ctx.createImageData(w,h);sw.depth=new Float32Array(w*h);sw.pick=new Uint16Array(w*h)}const dst=sw.image.data,zbuf=sw.depth,ids=sw.pick,src=sw.data;dst.fill(0);zbuf.fill(-Infinity);ids.fill(0);const mask=layers(),rsel={sugar:1,phosphate:2,base_pair:3,hydrogen_bonds:4,nucleotide:5}[selected],cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(-50*deg),sz=Math.sin(-50*deg);const a=cz*cy-sz*sx*sy,b=-sz*cx,c=cz*sy+sz*sx*cy,d=sz*cy+cz*sx*sy,e=cz*cx,g=sz*sy-cz*sx*cy,j=-cx*sy,k=sx,l=cx*cy;const scale=f.scale*h/2,ox=(1+f.ox)*w/2,oy=(1-f.oy)*h/2;const proj=(i)=>{let x=src[i],y=src[i+1],z=src[i+2];return [ox+(a*x+b*y+c*z)*scale,oy-(d*x+e*y+g*z)*scale,j*x+k*y+l*z]};const norm=(i)=>{let x=src[i+3],y=src[i+4],z=src[i+5];return [a*x+b*y+c*z,d*x+e*y+g*z,j*x+k*y+l*z]};const dot=(v,x,y,z)=>Math.max(0,v[0]*x+v[1]*y+v[2]*z);for(let i=0;i<src.length;i+=42){const id=src[i+9],role=src[i+10],layer=src[i+11],p=src[i+12],st=src[i+13];if(!(mask&layer))continue;let selectedTri=p===pair&&(strand<0||strand===st)&&((rsel===5&&role!==4)||(rsel===3&&(role===3||role===4))||(rsel===4&&(role===3||role===4))||role===rsel);if(isolate&&!selectedTri)continue;let v0=proj(i),v1=proj(i+14),v2=proj(i+28),x0=v0[0],y0=v0[1],x1=v1[0],y1=v1[1],x2=v2[0],y2=v2[1],area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);if(Math.abs(area)<.02)continue;let minx=Math.max(0,Math.floor(Math.min(x0,x1,x2))),maxx=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2))),miny=Math.max(0,Math.floor(Math.min(y0,y1,y2))),maxy=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)));if(minx>maxx||miny>maxy)continue;let n0=norm(i),n1=norm(i+14),n2=norm(i+28),nn=[n0[0]+n1[0]+n2[0],n0[1]+n1[1]+n2[1],n0[2]+n1[2]+n2[2]],mag=Math.hypot(...nn)||1,n=nn.map(x=>x/mag),diff=.24+.78*dot(n,-.281,.522,.804)+.36*dot(n,.791,.148,.593)+.3*dot(n,-.259,.432,-.864),spec=Math.pow(dot(n,-.15,.279,.948),role===2?68:35)*.47,rim=Math.pow(Math.max(0,1-Math.abs(n[2])),2.8)*.26,col=[src[i+6]*diff+spec+.05*rim,src[i+7]*diff+spec+.24*rim,src[i+8]*diff+spec+.36*rim];if(role===4)col=col.map((x,k)=>x*.32+[.95,.98,1][k]*.68);{const pulse=pulseAt(softT),pairHit=p>0&&(baseSel.has(SEQ[p-1])||baseSel.has(COMP[SEQ[p-1]])),on=(highlight&&selectedTri)||(baseSel.size&&(role===3||role===4)&&pairHit);if(highlight||baseSel.size){if(on){col=col.map((x,k)=>{const vc=src[i+6+k];return Math.min(1,x*1.08+vc*(.50+.38*pulse)+(vc*.5+[1,.95,.75][k]*.5)*(.45+.40*pulse)*rim*3.8)});if(role===4)col=col.map((x,k)=>x+[.20,.35,.50][k]*(.5+.5*pulse));}else{const g=col[0]*.2126+col[1]*.7152+col[2]*.0722;col=col.map(x=>(g*.72+x*.28)*.30)}}}let cr=Math.min(255,Math.max(0,col[0]*255)),cg=Math.min(255,Math.max(0,col[1]*255)),cb=Math.min(255,Math.max(0,col[2]*255));for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){let px=x+.5,py=y+.5,t1=((px-x0)*(y2-y0)-(py-y0)*(x2-x0))/area,t2=((x1-x0)*(py-y0)-(y1-y0)*(px-x0))/area,t0=1-t1-t2;if(t0<-.00001||t1<-.00001||t2<-.00001)continue;let z=t0*v0[2]+t1*v1[2]+t2*v2[2],at=y*w+x;if(z<=zbuf[at])continue;zbuf[at]=z;ids[at]=id;let off=4*at;dst[off]=cr;dst[off+1]=cg;dst[off+2]=cb;dst[off+3]=255}}sw.ctx.putImageData(sw.image,0,0);}
  function pulseAt(t) {
    if (!(highlight || baseSel.size) || reduced.matches) return .85;
    return .5 + .5 * Math.sin((t || 0) * Math.PI * 2 * 1.25 / 1000);
  }
  function baseMasks() {
    let m = [0, 0], bonds = 0;
    if (!baseSel.size) return [0, 0, 0];
    for (let i = 0; i < 18; i++) {
      if (baseSel.has(SEQ[i]) || baseSel.has(COMP[SEQ[i]])) { m[0] |= 1 << i; m[1] |= 1 << i; bonds |= 1 << i; }
    }
    return [m[0], m[1], bonds];
  }
  function setBases(list) {
    baseSel = new Set(list);
    if (baseSel.size && highlight) highlight = false;
    requestDraw();
  }
  function showPart(id, p = 13, st = -1, mark = true) {
    selected = id; pair = p; strand = st; highlight = mark;
    if (opts.onPart) opts.onPart({ id, pair: p, strand: st, mark });
    requestDraw();
  }
  function setPlay(v) {
    play = !!v && initialized && !renderError && !reduced.matches && visible && onScreen;
    last = 0;
    requestDraw();
  }
  function control(id) {
    if (id === 'left') yaw -= .24;
    if (id === 'right') yaw += .24;
    if (id === 'up') pitch = Math.min(.95, pitch + .16);
    if (id === 'down') pitch = Math.max(-.95, pitch - .16);
    if (id === 'zin' || id === 'zoom-in') zoom = Math.min(2, zoom * 1.12);
    if (id === 'zout' || id === 'zoom-out') zoom = Math.max(.5, zoom / 1.12);
    if (id === 'reset' || id === 'reset-view') { yaw = Math.PI / 5; pitch = 0; zoom = 1; highlight = false; isolate = false; }
    requestDraw();
  }
  function layers() {
    const L = getLayers();
    return (L.backbone || L.backbones ? 1 : 0) | (L.bases ? 2 : 0) | (L.bonds ? 4 : 0);
  }
  function rotate(p) {
    let c = Math.cos(yaw), s = Math.sin(yaw), x = c * p[0] + s * p[2], y = p[1], z = -s * p[0] + c * p[2];
    c = Math.cos(pitch); s = Math.sin(pitch); let yy = c * y - s * z; z = s * y + c * z; y = yy;
    c = Math.cos(-50 * deg); s = Math.sin(-50 * deg);
    return [c * x - s * y, s * x + c * y, z];
  }
  function framing() {
    let w = canvas.clientWidth, h = canvas.clientHeight, a = w / Math.max(h, 1), mobile = w < 701;
    if (preview) {
      const scale = zoom / 2.05 * (mobile ? .72 : .82);
      return { w, h, a, scale, ox: 0, oy: mobile ? -.02 : 0 };
    }
    const scale = zoom / 2.41875 * (mobile ? .55 : 1);
    const ox = mobile ? .05 : (122 / 540 + .12 * scale) / a, oy = mobile ? -.10 : -86 / 540;
    return { w, h, a, scale, ox, oy };
  }
  function render(pick = false, t) {
    if (!initialized || renderError) return;
    if (software) { renderSoftware(t); return; }
    let f = framing(), d = Math.min(devicePixelRatio || 1, 2);
    if (f.w <= 0 || f.h <= 0) return;
    if (canvas.width !== Math.round(f.w * d) || canvas.height !== Math.round(f.h * d)) {
      canvas.width = Math.round(f.w * d); canvas.height = Math.round(f.h * d);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform3f(loc.uAngles, yaw, pitch, -50 * deg);
    gl.uniform4f(loc.uFrame, f.scale / f.a, f.scale, f.ox, f.oy);
    gl.uniform1i(loc.uMask, layers());
    gl.uniform1i(loc.uRole, { sugar: 1, phosphate: 2, base_pair: 3, hydrogen_bonds: 4, nucleotide: 5 }[selected]);
    gl.uniform1i(loc.uPair, pair);
    gl.uniform1i(loc.uStrand, strand);
    gl.uniform1i(loc.uHighlight, highlight ? 1 : 0);
    gl.uniform1i(loc.uIsolate, isolate ? 1 : 0);
    gl.uniform1i(loc.uPick, pick ? 1 : 0);
    const bm = baseMasks();
    gl.uniform1i(loc.uBase0, bm[0]);
    gl.uniform1i(loc.uBase1, bm[1]);
    gl.uniform1i(loc.uBonds, bm[2]);
    gl.uniform1f(loc.uPulse, pulseAt(t == null ? performance.now() : t));
    gl.uniform1i(loc.uShell, 0);
    gl.drawArrays(gl.TRIANGLES, 0, nverts);
    if (!pick && (highlight || baseSel.size)) {
      gl.uniform1i(loc.uShell, 1);
      gl.depthFunc(gl.LEQUAL);
      gl.drawArrays(gl.TRIANGLES, 0, nverts);
      gl.depthFunc(gl.LESS);
      gl.uniform1i(loc.uShell, 0);
    }
    if (!pick && opts.onDraw) opts.onDraw({ project, framing, yaw, pitch, zoom });
  }
  function project(p) {
    let f = framing(), v = rotate(p);
    return [(v[0] * f.scale / f.a + f.ox + 1) * f.w / 2, (1 - v[1] * f.scale - f.oy) * f.h / 2];
  }
  function requestDraw() {
    if (!raf) raf = requestAnimationFrame((t) => {
      raf = 0;
      if (play && last) yaw = (yaw + Math.min(100, t - last) * spin) % (2 * Math.PI);
      last = t;
      render(false, t);
      if ((play && visible && onScreen) || ((highlight || baseSel.size) && !reduced.matches)) requestDraw();
    });
  }
  function schedule() {
    if (play && (!visible || !onScreen || reduced.matches)) { play = false; last = 0; }
    else if (preview && initialized && !renderError && !reduced.matches && visible && onScreen) play = true;
    requestDraw();
  }
  function openLesson() {
    if (preview && href) location.assign(href);
  }
  function pick(e) {
    if (preview) { openLesson(); return; }
    if (!initialized || renderError) return;
    if (software) {
      let r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) * software.width / r.width), y = Math.floor((e.clientY - r.top) * software.height / r.height);
      if (x < 0 || y < 0 || x >= software.width || y >= software.height) return;
      let part = meshList[software.pick[y * software.width + x] - 1];
      if (part) showPart(part.part, part.p, part.part === 'base_pair' || part.part === 'hydrogen_bonds' ? -1 : part.s);
      return;
    }
    render(true);
    let r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) * canvas.width / r.width), y = canvas.height - 1 - Math.floor((e.clientY - r.top) * canvas.height / r.height);
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) { render(); return; }
    let pixel = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    let id = pixel[0] + pixel[1] * 256, part = meshList[id - 1];
    if (part) showPart(part.part, part.p, part.part === 'base_pair' || part.part === 'hydrogen_bonds' ? -1 : part.s);
    render();
  }
  function bindControls(c) {
    c.addEventListener('pointerdown', (e) => {
      if (!preview) setPlay(false);
      drag = { x: e.clientX, y: e.clientY, total: 0 };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag) return;
      let dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.total += Math.abs(dx) + Math.abs(dy);
      yaw += dx * .008;
      pitch = Math.max(-.95, Math.min(.95, pitch + dy * .007));
      drag.x = e.clientX; drag.y = e.clientY;
      requestDraw();
    });
    c.addEventListener('pointerup', (e) => {
      if (drag && drag.total < 6) pick(e);
      drag = null;
      if (preview && !reduced.matches && visible && onScreen) setPlay(true);
      requestDraw();
    });
    for (const k of ['pointercancel', 'lostpointercapture']) c.addEventListener(k, () => { drag = null; });
    c.addEventListener('wheel', (e) => {
      if (!initialized) return;
      e.preventDefault();
      zoom = Math.max(.5, Math.min(2, zoom * Math.exp(-e.deltaY * .001)));
      requestDraw();
    }, { passive: false });
    c.addEventListener('keydown', (e) => {
      let key = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'zin', '-': 'zout', Home: 'reset' }[e.key];
      if (key) { e.preventDefault(); control(key); }
      else if (preview && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLesson(); }
      else if (!preview && e.key === ' ') { e.preventDefault(); setPlay(!play); }
    });
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback('3D context lost. Reload to restore.'); });
  }
  function fallback(message) {
    renderError = true;
    setPlay(false);
    canvas.hidden = true;
    status(message);
    if (opts.onFallback) opts.onFallback(message);
  }

  bindControls(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; schedule(); });
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; schedule(); }).observe(stage);
  reduced.addEventListener?.('change', () => { if (reduced.matches) setPlay(false); else if (preview) setPlay(true); requestDraw(); });
  new ResizeObserver(() => { if (window.DNA_BACKDROP) window.DNA_BACKDROP.resize(); requestDraw(); }).observe(stage);

  async function load() {
    let buf;
    if (window.DNA_GLB_BASE64) {
      buf = Uint8Array.from(atob(window.DNA_GLB_BASE64), (c) => c.charCodeAt(0)).buffer;
    } else {
      let res = await fetch(assetUrl);
      if (!res.ok) throw Error('Model asset unavailable');
      let text = (await res.text()).replace(/\s/g, ''), g = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
      if (!window.DecompressionStream) throw Error('Model decompression unsupported');
      buf = await new Response(new Blob([g]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }
    if (buf.byteLength !== DNA_BYTES) throw Error('Unexpected model length');
    if (crypto.subtle) {
      let digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), (x) => x.toString(16).padStart(2, '0')).join('');
      if (digest !== DNA_SHA) throw Error('Model integrity mismatch');
    }
    let data = parseGLB(buf);
    if (meshList.length !== 742 || data.count !== 149760) throw Error('Model geometry mismatch');
    modelData = { data: data.data, count: data.count };
    try { initGL(data); }
    catch (e) { console.warn('WebGL unavailable; using software geometry renderer', e); initSoftware(data); }
    if (preview && !reduced.matches) setPlay(true);
    if (opts.onReady) opts.onReady(api);
  }

  let modelData = null;
  const api = {
    showPart, setBases, setPlay, control,
    setIsolate: (v) => { isolate = !!v; requestDraw(); },
    setHighlight: (v) => { highlight = !!v; requestDraw(); },
    redraw: requestDraw,
    fallback,
    data: () => modelData,
    view: () => ({ yaw, pitch, zoom, play, selected, pair, strand, highlight, isolate, bases: [...baseSel], initialized, renderError, software: !!software, preview }),
  };
  return load().then(() => api);
}
