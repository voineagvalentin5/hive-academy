/* Photonics Darkroom — shared 3D studio kit for the Optics & Light laboratories (Tab 03 lens, Tab 04 double slit).
 * Self-hosted Three.js r160 via the page import map. No network access, no external assets.
 * Visual language follows Photonics Engine · Darkroom v2.4: studio PMREM environment, curved cyclorama,
 * rim lighting, charcoal bench, Fresnel glass shell, luminous core+halo rays and atmospheric dust motes.
 */
import * as THREE from 'three';

export const BRASS = 0xc9a563;

/** High-contrast procedural studio PMREM environment for crisp glass and metal reflections. */
export function createDarkroomStudioEnv(glRenderer) {
    const pmrem = new THREE.PMREMGenerator(glRenderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x020408);
    const addStrip = (w, h, color, pos) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
        m.position.set(pos[0], pos[1], pos[2]);
        m.lookAt(0, 0, 0);
        envScene.add(m);
    };
    addStrip(16, 2.0, 0xffffff, [0, 11, -1]);
    addStrip(1.6, 10.0, 0xffffff, [-11, 4.5, -5]);
    addStrip(1.6, 8.5, 0xbae6fd, [11, 3.5, 6]);
    addStrip(10, 1.4, 0xe2e8f0, [0, 6, 11]);
    const rt = pmrem.fromScene(envScene, 0.025);
    pmrem.dispose();
    envScene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return rt.texture;
}

/** Curved darkroom cyclorama with a soft slate-blue halo for figure-ground separation. */
export function createBackgroundCyclorama(centerX = 1.5, centerY = 5.5, centerZ = -1.5, accent = 0.6) {
    const geo = new THREE.CylinderGeometry(16, 16, 14, 48, 1, true, Math.PI * 0.65, Math.PI * 0.75);
    const material = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uAccent: { value: accent } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
            'uniform float uAccent; varying vec2 vUv;',
            'void main() {',
            '  vec2 center = vec2(0.52, 0.28);',
            '  vec2 d = (vUv - center) * vec2(1.35, 1.85);',
            '  float dist = length(d);',
            '  float halo = 1.0 - smoothstep(0.05, 0.85, dist);',
            '  float core = 1.0 - smoothstep(0.0, 0.42, dist);',
            '  vec3 baseCol = vec3(0.012, 0.018, 0.032);',
            '  vec3 accentCol = vec3(0.08, 0.14, 0.26) * halo + vec3(0.10, 0.18, 0.34) * core * 0.65;',
            '  gl_FragColor = vec4(baseCol + accentCol * uAccent, 1.0);',
            '}'
        ].join('\n')
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(centerX, centerY, centerZ);
    mesh.renderOrder = -10;
    return { mesh, material };
}

/** Matte-charcoal bench texture: radial gradient, subtle millimetre grid and protractor ticks. */
export function createDarkBenchTexture(maxAniso = 1) {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#06090f';
    ctx.fillRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size / 2, size / 2, 100, size / 2, size / 2, size * 0.55);
    grad.addColorStop(0, 'rgba(22, 34, 52, 0.28)');
    grad.addColorStop(1, 'rgba(3, 5, 10, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(130, 160, 198, 0.065)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 64) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    const cx = size / 2, cy = size / 2;
    ctx.strokeStyle = 'rgba(155, 185, 220, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, 340, 0, Math.PI * 2); ctx.stroke();
    for (let deg = 0; deg < 360; deg += 5) {
        const rad = (deg * Math.PI) / 180;
        const isMajor = deg % 30 === 0;
        const rIn = isMajor ? 320 : 331;
        ctx.strokeStyle = isMajor ? 'rgba(190, 215, 245, 0.22)' : 'rgba(130, 160, 198, 0.10)';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
        ctx.lineTo(cx + Math.cos(rad) * 344, cy + Math.sin(rad) * 344);
        ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/** Radial glow sprite texture in any RGB colour. */
export function createGlowTexture(r = 220, g = 240, b = 255) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(' + r + ',' + g + ',' + b + ',0.68)');
    grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
}

/** Additive Fresnel shell used as the bright cyan-white rim layer of solid optical glass. */
export function createFresnelGlassShellMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.FrontSide,
        vertexShader: [
            'varying vec3 vNormal; varying vec3 vViewDir;',
            'void main() {',
            '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
            '  vNormal = normalize(normalMatrix * normal);',
            '  vViewDir = normalize(-mvPos.xyz);',
            '  gl_Position = projectionMatrix * mvPos;',
            '}'
        ].join('\n'),
        fragmentShader: [
            'varying vec3 vNormal; varying vec3 vViewDir;',
            'void main() {',
            '  float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);',
            '  float fresnel = pow(1.0 - ndotv, 2.3);',
            '  vec3 glassTint = mix(vec3(0.45, 0.72, 0.96), vec3(0.92, 0.98, 1.0), fresnel);',
            '  float alpha = 0.08 + fresnel * 0.42;',
            '  gl_FragColor = vec4(glassTint, alpha);',
            '}'
        ].join('\n')
    });
}

/** Studio rig: ambient, key, rim directional and rim spotlight. setAccent() scales the back-light separation. */
export function addStudioLights(parent, { spotPos = [1.2, 5.2, -7.2], spotTarget = [1.0, 1.2, 0.2] } = {}) {
    parent.add(new THREE.AmbientLight(0x647a96, 0.18));
    const key = new THREE.DirectionalLight(0xdbeafe, 0.48);
    key.position.set(-5, 9, 6);
    parent.add(key);
    const rimDir = new THREE.DirectionalLight(0x7dd3fc, 1.35);
    rimDir.position.set(2.5, 6.5, -8.5);
    parent.add(rimDir);
    const rimSpot = new THREE.SpotLight(0x93c5fd, 14.0, 28, Math.PI / 3.2, 0.65, 1.2);
    rimSpot.position.set(spotPos[0], spotPos[1], spotPos[2]);
    rimSpot.target.position.set(spotTarget[0], spotTarget[1], spotTarget[2]);
    parent.add(rimSpot);
    parent.add(rimSpot.target);
    return { key, rimDir, rimSpot };
}

let SHARED_TUBE_GEO = null;

/** Luminous volumetric ray: soft additive halo around a hot core. Unit cylinder, oriented with placeRayTube(). */
export function createRayTube(colorHex, opacity = 1.0, softness = 0.35) {
    if (!SHARED_TUBE_GEO) {
        SHARED_TUBE_GEO = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
        SHARED_TUBE_GEO.userData.shared = true;
    }
    const mat = new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
            uColor: { value: new THREE.Color(colorHex) },
            uOpacity: { value: opacity },
            uSoftness: { value: softness },
            uEnd: { value: 0.05 }
        },
        vertexShader: [
            'varying vec3 vNormal; varying vec3 vViewDir; varying vec2 vUv;',
            'void main() {',
            '  vUv = uv;',
            '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
            '  vNormal = normalize(normalMatrix * normal);',
            '  vViewDir = normalize(-mvPos.xyz);',
            '  gl_Position = projectionMatrix * mvPos;',
            '}'
        ].join('\n'),
        fragmentShader: [
            'uniform vec3 uColor; uniform float uOpacity; uniform float uSoftness; uniform float uEnd;',
            'varying vec3 vNormal; varying vec3 vViewDir; varying vec2 vUv;',
            'void main() {',
            '  float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));',
            '  float r = sqrt(max(0.0, 1.0 - ndotv * ndotv));',
            '  float w = mix(0.24, 0.58, uSoftness);',
            '  float core = exp(-2.0 * (r * r) / (w * w * 0.32));',
            '  float halo = exp(-2.0 * (r * r) / (w * w));',
            '  float endFade = smoothstep(0.0, uEnd, vUv.y) * (1.0 - smoothstep(1.0 - uEnd, 1.0, vUv.y));',
            '  vec3 col = uColor * (1.0 + core * 0.85);',
            '  gl_FragColor = vec4(col, (halo * 0.65 + core * 0.55) * endFade * uOpacity);',
            '}'
        ].join('\n')
    });
    return new THREE.Mesh(SHARED_TUBE_GEO, mat);
}

const _Y = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
/** Stretch a ray tube between two world points (any orientation). */
export function placeRayTube(mesh, p1, p2, radius = 0.09, fadeLen = 0.14) {
    _dir.subVectors(p2, p1);
    const len = _dir.length();
    if (!Number.isFinite(len) || len < 1e-4) { mesh.visible = false; return false; }
    mesh.visible = true;
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(_Y, _dir.multiplyScalar(1 / len));
    mesh.scale.set(radius, len, radius);
    mesh.material.uniforms.uEnd.value = Math.min(0.06, fadeLen / len);
    return true;
}

/** Dispose children of a group (shared geometries are kept). */
export function clearGroup(grp) {
    while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        if (child.geometry && !(child.geometry.userData && child.geometry.userData.shared)) child.geometry.dispose();
        if (child.material) {
            if (child.material.map && child.material.userData && child.material.userData.ownsMap) child.material.map.dispose();
            child.material.dispose();
        }
    }
}

/** Darkroom atmospheric dust motes: drift gently and glow where they cross the optical beam. */
export function createDustMotes({ count = 500, x = [-7, 7], y = [-2.2, 2.6], z = [-3.4, 3.4], beamY = 0, density = 0.5, tint = [0.55, 0.78, 1.0] } = {}) {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const frac = new Float32Array(count);
    for (let i = 0; i < count; i++) {
        pos[i * 3] = x[0] + Math.random() * (x[1] - x[0]);
        pos[i * 3 + 1] = y[0] + Math.random() * (y[1] - y[0]);
        pos[i * 3 + 2] = z[0] + Math.random() * (z[1] - z[0]);
        seed[i] = Math.random() * Math.PI * 2;
        frac[i] = i / count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aFrac', new THREE.BufferAttribute(frac, 1));
    const material = new THREE.ShaderMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        uniforms: {
            uTime: { value: 0 },
            uDensity: { value: density },
            uBeamY: { value: beamY },
            uTint: { value: new THREE.Vector3(tint[0], tint[1], tint[2]) },
            uPx: { value: Math.min(window.devicePixelRatio || 1, 2) }
        },
        vertexShader: [
            'attribute float aSeed; attribute float aFrac;',
            'uniform float uTime; uniform float uDensity; uniform float uBeamY; uniform vec3 uTint; uniform float uPx;',
            'varying vec3 vColor; varying float vAlpha;',
            'void main() {',
            '  if (aFrac > uDensity) { vAlpha = 0.0; gl_PointSize = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }',
            '  vec3 p = position;',
            '  p.y += sin(uTime * 0.35 + aSeed) * 0.11;',
            '  p.x += cos(uTime * 0.22 + aSeed * 1.6) * 0.13;',
            '  p.z += sin(uTime * 0.18 + aSeed * 2.3) * 0.09;',
            '  float inBeam = exp(-abs(p.y - uBeamY) * 1.5) * exp(-abs(p.z) * 0.6);',
            '  vColor = mix(vec3(0.55, 0.65, 0.82), uTint * 1.5, inBeam);',
            '  vAlpha = (0.05 + inBeam * 0.6) * smoothstep(0.0, 0.15, uDensity);',
            '  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);',
            '  gl_PointSize = (22.0 + inBeam * 26.0) * uPx / max(0.5, -mvPos.z);',
            '  gl_Position = projectionMatrix * mvPos;',
            '}'
        ].join('\n'),
        fragmentShader: [
            'varying vec3 vColor; varying float vAlpha;',
            'void main() {',
            '  if (vAlpha <= 0.001) discard;',
            '  float d = length(gl_PointCoord - vec2(0.5));',
            '  if (d > 0.5) discard;',
            '  float soft = 1.0 - smoothstep(0.05, 0.5, d);',
            '  gl_FragColor = vec4(vColor, soft * vAlpha);',
            '}'
        ].join('\n')
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    return { points, material };
}

/** Maps a Background-accent slider (0-100) onto the cyclorama halo and both rim lights. */
export function applyBackgroundAccent(percent, cycloMat, lights) {
    const a = Math.max(0, Math.min(100, percent)) / 100;
    cycloMat.uniforms.uAccent.value = a;
    lights.rimDir.intensity = 0.25 + a * 1.75;
    lights.rimSpot.intensity = 2.0 + a * 20.0;
}

/** Machined anodised carriage block with a brass thumb-knob; origin on the rail top (y = railY). */
export function createMachinedCarriage(railY, { width = 0.48, depth = 0.94 } = {}) {
    const g = new THREE.Group();
    const anodized = new THREE.MeshStandardMaterial({ color: 0x161f30, metalness: 0.85, roughness: 0.28 });
    const bolt = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22 });
    const brass = new THREE.MeshStandardMaterial({ color: BRASS, metalness: 0.88, roughness: 0.28 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.26, depth), anodized);
    base.position.y = railY + 0.21;
    g.add(base);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.18, 16), anodized);
    collar.position.y = railY + 0.39;
    g.add(collar);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 10), bolt);
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0, railY + 0.21, depth * 0.5 + 0.01);
    g.add(stem);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.11, 16), brass);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0, railY + 0.21, depth * 0.5 + 0.09);
    g.add(knob);
    return g;
}
