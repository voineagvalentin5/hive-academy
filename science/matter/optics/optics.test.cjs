'use strict';const O=require('./optics-core.js'),assert=require('node:assert/strict');let n=0;const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),a+' != '+b),check=(s,f)=>{f();n++;console.log('PASS '+s)};
check('normal incidence Fresnel',()=>{let a=O.interfaceRay(1,1.5,0);near(a.r,0);near(a.R,.04);near(a.T,.96)});
check('Snell law and flux conservation',()=>{for(let i=0;i<=85;i++){let a=O.interfaceRay(1,1.5,i);near(Math.sin(i*O.rad),1.5*Math.sin(a.r*O.rad));near(a.R+a.T,1);assert.ok(a.R>=0&&a.R<=1)}});
check('total internal reflection',()=>{let a=O.interfaceRay(1.5,1,50);assert.ok(a.tir&&a.r===null);near(a.critical,41.8103148958);near(a.T,0)});
check('equal indices',()=>{let a=O.interfaceRay(1.2,1.2,45);near(a.r,45);near(a.R,0)});
check('prism dispersion',()=>{let b=O.prism(450,48),r=O.prism(650,48);assert.ok(b.n>r.n&&b.deviation>r.deviation);near(b.r1+b.r2,60)});
check('prism no dispersion',()=>{near(O.prism(450,48,0).deviation,O.prism(650,48,0).deviation)});
check('prism exit Snell law',()=>{let p=O.prism(550,48);near(p.n*Math.sin(p.r2*O.rad),Math.sin((30-p.exit)*O.rad))});
check('prism TIR',()=>{assert.ok(O.prism(400,25,2).tir)});
check('converging lens real image',()=>{let a=O.lens(10,30,4);near(a.image,15);near(a.m,-.5);near(a.height,-2)});
check('virtual and diverging lenses',()=>{let a=O.lens(10,5,4),b=O.lens(-10,30,4);near(a.image,-10);near(a.m,2);near(b.image,-7.5);near(b.m,.25)});
check('focal plane',()=>{assert.ok(O.lens(10,10,4).image===null)});
check('diffraction center and symmetry',()=>{near(O.diffraction(550,80,200,1,0,true),1);near(O.diffraction(550,80,200,1,.003,true),O.diffraction(550,80,200,1,-.003,true))});
check('single slit first null',()=>{let s=550e-9/80e-6,y=s/Math.sqrt(1-s*s);near(O.diffraction(550,80,200,1,y,false),0)});
check('double slit minimum',()=>{let s=550e-9/(2*200e-6),y=s/Math.sqrt(1-s*s);near(O.diffraction(550,80,200,1,y,true),0)});
check('fringe spacing and photon energy',()=>{near(O.fringe(500,200,1),.0025);near(O.photon(500).ev,2.4796839687);near(O.photon(500).frequency,599584916000000,1e-12)});
check('Fresnel s/p split, Brewster and TIR',()=>{for(let i=0;i<=89;i+=0.5){let a=O.fresnel(1,1.517,i),b=O.interfaceRay(1,1.517,i);near(a.R,b.R);near(a.r,b.r);near(a.R,(a.Rs+a.Rp)/2);near(a.Rs+a.Ts,1);near(a.Rp+a.Tp,1);assert.ok(a.Rs>=a.Rp-1e-12)}
let n=O.fresnel(1,1.5,0);near(n.Rs,.04);near(n.Rp,.04);let b=O.fresnel(1,1.5,Math.atan(1.5)*O.deg);near(b.brewster,56.309932474);assert.ok(b.Rp<1e-20);let g=O.fresnel(1.5,1,Math.atan(1/1.5)*O.deg);assert.ok(g.Rp<1e-20&&!g.tir);
let t=O.fresnel(1.517,1,50);assert.ok(t.tir&&t.r===null&&t.Rs===1&&t.Rp===1&&t.T===0);near(t.critical,Math.asin(1/1.517)*O.deg);assert.ok(O.fresnel(1,1.517,60).critical===null);
let w=O.fresnel(1.333,1,48.5);assert.ok(!w.tir&&w.r>80);assert.ok(O.fresnel(1.333,1,48.7).tir)});
check('evanescent penetration depth',()=>{near(O.evanescentDepth(1.5,1,60,532),532/(2*Math.PI*Math.sqrt(1.5*1.5*.75-1)));assert.ok(O.evanescentDepth(1.5,1,30,532)===null);assert.ok(O.evanescentDepth(1.5,1,80,532)<O.evanescentDepth(1.5,1,45,532))});
check('pack 01: snellAndFresnel matches Snell, Fresnel and TIR',()=>{for(let i=0;i<=85;i++){let a=O.snellAndFresnel(i*O.rad,1,1.52);near(Math.sin(i*O.rad),1.52*Math.sin(a.refractedAngleRad));near(a.reflectance+a.transmittance,1);assert.ok(!a.isTIR&&a.criticalAngleRad===null)}
let n=O.snellAndFresnel(0,1,1.5);near(n.reflectance,.04);let c=O.snellAndFresnel(0.5,1.52,1);near(c.criticalAngleRad,Math.asin(1/1.52));let t=O.snellAndFresnel(c.criticalAngleRad+1e-3,1.52,1);assert.ok(t.isTIR&&t.refractedAngleRad===null&&t.reflectance===1&&t.transmittance===0);assert.ok(!O.snellAndFresnel(c.criticalAngleRad-1e-3,1.52,1).isTIR);near(O.snellAndFresnel(.3,1,1.5).brewsterAngleRad,Math.atan(1.5))});
check('pack 02: Sellmeier catalogue nd, normal dispersion and spectrum helpers',()=>{near(O.sellmeierIndex(587.5618,'SF11'),1.78472,2e-6);near(O.sellmeierIndex(587.5618,'BK7'),1.5168,2e-6);near(O.sellmeierIndex(587.5618,'FUSED_SILICA'),1.4585,1e-4);
for(const g of ['SF11','BK7','FUSED_SILICA']){let prev=Infinity;for(const nm of O.sampleSpectrum(400,700,31)){const v=O.sellmeierIndex(nm,g);assert.ok(v<prev,g+' n falls with wavelength');prev=v}}
assert.ok(O.sellmeierIndex(450,'SF11')-O.sellmeierIndex(650,'SF11')>O.sellmeierIndex(450,'BK7')-O.sellmeierIndex(650,'BK7'),'flint disperses more than crown');
near(O.sellmeierIndex(550,'nsf11'),O.sellmeierIndex(550,'SF11'));near(O.sellmeierIndex(550,'silica'),O.sellmeierIndex(550,'FUSED_SILICA'));
const s=O.sampleSpectrum(400,700,21);assert.ok(s.length===21);near(s[0],400);near(s[20],700);near(s[1]-s[0],15);
const red=O.wavelengthToRGB(650),grn=O.wavelengthToRGB(530),blu=O.wavelengthToRGB(450);assert.ok(red[0]>red[1]&&red[0]>red[2]);assert.ok(grn[1]>grn[0]&&grn[1]>grn[2]);assert.ok(blu[2]>blu[0]&&blu[2]>blu[1]);for(const c of [red,grn,blu])for(const v of c)assert.ok(v>=0&&v<=1)});
check('pack 03: thin lens equation, magnification and image type',()=>{for(const [f,d] of [[1,1.8],[1,0.5],[0.4,2.8],[1.8,0.3],[-1,1.5]]){const r=O.solveThinLens(f,d);near(1/d+1/r.imageDistance,1/f);near(r.magnification,-r.imageDistance/d);const o=O.lens(f,d,1);near(r.imageDistance,o.image)}
let a=O.solveThinLens(1,1.8);near(a.imageDistance,2.25);near(a.magnification,-1.25);assert.ok(a.isReal&&!a.isVirtual);let v=O.solveThinLens(1,.5);near(v.imageDistance,-1);near(v.magnification,2);assert.ok(v.isVirtual);let z=O.solveThinLens(1,1);assert.ok(z.isAtFocus&&!Number.isFinite(z.imageDistance));let t=O.solveThinLens(1,2);near(t.magnification,-1)});
check('pack 04: Fraunhofer single and double slit',()=>{const l=532e-9,a=50e-6,d=250e-6;near(O.fraunhoferIntensity(0,l,a,d),1);near(O.fraunhoferIntensity(0,l,a,0),1);
near(O.fraunhoferIntensity(Math.asin(l/a),l,a,0),0);near(O.fraunhoferIntensity(Math.asin(2*l/a),l,a,0),0);near(O.fraunhoferIntensity(Math.asin(l/(2*d)),l,a,d),0);
const th=Math.asin(l/d);near(O.fraunhoferIntensity(th,l,a,d),O.fraunhoferIntensity(th,l,a,0));near(O.fraunhoferIntensity(.002,l,a,d),O.fraunhoferIntensity(-.002,l,a,d));
for(let y=-.01;y<=.01;y+=.0005){const L=1.5,t=Math.atan2(y,L);near(O.fraunhoferIntensity(t,l,a,d),O.diffraction(532,50,250,L,y,true));near(O.fraunhoferIntensity(t,l,a,null),O.diffraction(532,50,250,L,y,false));assert.ok(O.fraunhoferIntensity(t,l,a,d)<=O.fraunhoferIntensity(t,l,a,null)+1e-12)}});
check('pack 05: Malus law through Jones calculus',()=>{for(let P=0;P<=180;P+=15)for(let A=0;A<=180;A+=5){const r=O.solvePolarization({mode:'linear',polarizerDeg:P,analyzerDeg:A});near(r.transmittance,O.malus(A-P),1e-12);near(r.eFieldAmplitude,Math.abs(Math.cos((A-P)*O.rad)),1e-9)}
near(O.malus(0),1);near(O.malus(90),0,1e-12);near(O.malus(60),.25);near(O.solvePolarization({mode:'linear',polarizerDeg:0,analyzerDeg:45,intensity:.5}).transmittedPowerPct,25);near(O.solvePolarization({}).brewsterAngleDeg,Math.atan(1.5)*O.deg)});
check('pack 05: quarter-wave plate makes circular light',()=>{for(let P=0;P<180;P+=20)for(let A=0;A<=180;A+=10){const r=O.solvePolarization({mode:'circular',polarizerDeg:P,analyzerDeg:A});near(r.transmittance,.5,1e-12);assert.ok(r.polarizationState==='Circular')}
for(let P=0;P<=90;P+=30)for(let A=0;A<=180;A+=15){near(O.solvePolarization({mode:'circular',polarizerDeg:P,qwpDeg:P,analyzerDeg:A}).transmittance,O.malus(A-P),1e-12);near(O.solvePolarization({mode:'circular',polarizerDeg:P,qwpDeg:P+90,analyzerDeg:A}).transmittance,O.malus(A-P),1e-12)}
for(const [P,Q,A] of [[0,20,70],[10,40,100],[30,5,135]]){const u=Math.cos((P-Q)*O.rad),v=Math.sin((P-Q)*O.rad),c=Math.cos((A-Q)*O.rad),s=Math.sin((A-Q)*O.rad),r=O.solvePolarization({mode:'circular',polarizerDeg:P,qwpDeg:Q,analyzerDeg:A});near(r.transmittance,u*u*c*c+v*v*s*s,1e-12);assert.ok(r.polarizationState==='Elliptical')}
const M=O.jonesRetarder(0,Math.PI/2);near(M[1][1].im,1);near(M[0][0].re,1);near(M[0][1].re,0)});
const fs=require('node:fs'),path=require('node:path'),rd=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
check('Tab 05 polarization bench is self-hosted, noindex and wired',()=>{const h=rd('polarization.html'),i=rd('index.html'),j=rd('optics.js');
assert.ok(!/<(script|link)[^>]+(src|href)=["']https?:/i.test(h),'no remote script/link');assert.ok(!/cdn\.tailwindcss|cdnjs|googleapis|gstatic/i.test(h));
assert.ok(/name="robots" content="noindex, nofollow"/.test(h)&&/name="googlebot" content="noindex, nofollow"/.test(h));
assert.ok(h.includes('./vendor/three-0.160.0/three.module.min.js')&&h.includes("requestSession('immersive-vr'"));
assert.ok(i.includes('id="polarization3d"')&&i.includes('data-src="polarization.html?embed=1"')&&i.includes('allow="xr-spatial-tracking; fullscreen"'));
assert.ok(j.includes("'wave','polarization3d','polarization3dFrame'")&&j.includes('hive-polarization-height'));});
check('Tab 01 interface bench is self-hosted, noindex and wired',()=>{const h=rd('interface.html'),i=rd('index.html'),j=rd('optics.js'),c=rd('optics.css');
assert.ok(!/<(script|link|img|iframe)[^>]+(src|href)=["']https?:/i.test(h),'no remote script/link');assert.ok(!/cdn\.tailwindcss|cdnjs|unpkg|jsdelivr|googleapis|gstatic/i.test(h));
assert.ok(/name="robots" content="noindex, nofollow"/.test(h)&&/name="googlebot" content="noindex, nofollow"/.test(h));
assert.ok(h.includes('href="interface.css"')&&fs.existsSync(path.join(__dirname,'interface.css'))&&rd('interface.css').length>4000);
assert.ok(h.includes('./vendor/three-0.160.0/three.module.min.js')&&h.includes("from './photonics-darkroom.js'")&&h.includes('O.fresnel('));
assert.ok(h.includes("isSessionSupported('immersive-vr')")&&h.includes("requestSession('immersive-vr'")&&h.includes("'local-floor', 'bounded-floor', 'hand-tracking'")&&h.includes('Enter VR (Quest 3S)')&&h.includes('VR Unavailable'));
assert.ok(h.includes("type: 'hive-interface-height'")&&h.includes('controls.enableZoom = false')&&h.includes('touch-action: pan-y'));
assert.ok(h.includes('&larr; Back to Optics &amp; Light')&&h.includes('Hive Academy'));
assert.ok(i.includes('id="interface3d"')&&i.includes('id="interface3dFrame"')&&i.includes('data-src="interface.html?embed=1"')&&i.includes('href="interface.html"'));
assert.ok((i.match(/allow="xr-spatial-tracking; fullscreen"/g)||[]).length===5);
assert.ok(j.includes("['interface','interface3d','interface3dFrame']")&&j.includes("'hive-interface-height':'interface3dFrame'")&&c.includes('.interface3d__frame'));});
check('Tab 01 air/water presets and water surface',()=>{const h=rd('interface.html');
for(const k of ['air-glass','air-water','water-air','water-air-tir','glass-air-tir','glass-air-brewster'])assert.ok(h.includes('data-preset="'+k+'"'),'preset button '+k);
assert.ok(h.includes("'air-water':          { m1: 'air',   m2: 'water', theta: 45 }"));
assert.ok(h.includes("'water-air':          { m1: 'water', m2: 'air',   theta: 30 }"));
assert.ok(h.includes("const PRESET_CYCLE = ['air-glass', 'air-water', 'water-air', 'water-air-tir', 'glass-air-tir', 'glass-air-brewster'];"));
assert.ok(h.includes('function buildWaterSurface(')&&h.includes("const water = key === 'water';"));
assert.ok(h.includes('waterSurfaces.forEach((w) => { w.mat.uniforms.uTime.value = evTime; });'));
assert.ok(/!reduceMotion && !document\.hidden[\s\S]{0,400}waterSurfaces\.forEach/.test(h),'ripples animate only when motion is allowed');
let a=O.fresnel(1,1.333,45);near(a.r,Math.asin(Math.sin(45*O.rad)/1.333)*O.deg);assert.ok(!a.tir&&a.R>0&&a.T<1);
let b=O.fresnel(1.333,1,30);near(b.r,Math.asin(1.333*Math.sin(30*O.rad))*O.deg);assert.ok(!b.tir);near(b.critical,Math.asin(1/1.333)*O.deg);
assert.ok(O.fresnel(1.333,1,60).tir);});
check('Tabs 02-05: pack physics wired, shared XR helper, grabbable registry, self-hosted and noindex',()=>{const x=rd('optics-xr.js');assert.ok(!/https?:\/\//.test(x)&&!/fetch\(|XMLHttpRequest|import\(/.test(x),'optics-xr.js makes no network calls');
assert.ok(x.includes("group.name = 'opticsGrabbables'")&&x.includes('obj.userData.grabbable = true')&&x.includes('window.HiveOpticsLab = api')&&x.includes("'selectstart'")&&x.includes("'squeezestart'")&&x.includes('0xe8c78b'));
for(const f of ['prism.html','lens.html','diffraction.html','polarization.html']){const h=rd(f);
 assert.ok(!/<(script|link|img|iframe)[^>]+(src|href)=["']https?:/i.test(h),f+' no remote script/link');assert.ok(!/cdn\.tailwindcss|cdnjs|unpkg|jsdelivr|googleapis|gstatic|googletagmanager|gtag\(/i.test(h),f+' no CDN or GA');
 assert.ok(/name="robots" content="noindex, ?nofollow"/.test(h)&&/name="googlebot" content="noindex, ?nofollow"/.test(h),f+' noindex');
 assert.ok(h.includes('./vendor/three-0.160.0/three.module.min.js'),f+' vendored three r160');
 assert.ok(h.includes("from './optics-xr.js'")&&h.includes('registerOpticsGrabbables(')&&h.includes('getState: getLabState, setState: setLabState'),f+' grabbable registry');
 assert.ok(h.includes("requestSession('immersive-vr'")&&h.includes("'local-floor', 'bounded-floor', 'hand-tracking'")&&h.includes("'VR Unavailable'")&&!h.includes('VR Session Unavailable'),f+' XR session');
 assert.ok(h.includes('Enter VR (Quest 3S)')&&h.includes('controls.enableZoom = false'),f+' VR button and embed zoom off');
 assert.ok(!h.includes('<\\/script>'),f+' no escaped script tags')}
const P=rd('prism.html'),L=rd('lens.html'),D=rd('diffraction.html'),Z=rd('polarization.html');
const arr=(src,key)=>{const m=src.match(new RegExp(key+":\\s*\\{[\\s\\S]*?B:\\s*\\[([^\\]]+)\\],\\s*C:\\s*\\[([^\\]]+)\\]"));return [m[1].split(',').map(Number),m[2].split(',').map(Number)]};
for(const [k,g] of [['nsf11','SF11'],['nbk7','BK7'],['silica','FUSED_SILICA']]){const [B,C]=arr(P,k);assert.deepEqual(B,O.SELLMEIER[g].B,k+' B');assert.deepEqual(C,O.SELLMEIER[g].C,k+' C')}
assert.ok(P.includes('id="n450-readout"')&&P.includes('id="dn-readout"')&&P.includes('id="prism-flat"')&&P.includes('function drawFlat(trace)')&&P.includes('createXRPanel(THREE'),'prism readouts, flat fallback, XR panel');
assert.ok(L.includes('<script src="optics-core.js"><\/script>')&&L.includes('O.solveThinLens(state.f, state.d_o)')&&L.includes('createXRPanel(THREE')&&L.includes("objects: { lens: lensAssembly, object: objectGroup, screen: screenGroup }"),'lens wiring');
assert.ok(D.includes('O.fraunhoferIntensity(')&&D.includes('id="btn-slits"')&&D.includes('createXRPanel(THREE')&&D.includes("objects: { laser: laserGroup, slits: slitGroup, screen: screenGroup }"),'diffraction wiring');
assert.ok(Z.includes('<script src="optics-core.js"><\/script>')&&Z.includes("O.solvePolarization({ mode: 'circular'")&&Z.includes('id="sliderAnalyzer2"')&&Z.includes('id="sliderDust"')&&Z.includes("objects: { polarizer: polarizerGroup, analyzer: analyzerGroup, analyzer2: analyzer2Group }"),'polarization wiring');
assert.ok(Z.includes("controller.addEventListener('selectstart', () => labActions.trigger());")&&Z.includes("attachXRHands(THREE, renderer, scene, camera")&&Z.includes("window.HiveOpticsLab.actions.grip()")&&!Z.includes("squeezestart"));});
console.log(n+' tests passed');