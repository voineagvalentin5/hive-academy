import * as THREE from 'three';

// Hive Vision: the honeycomb laid over the world at its real depth, instead
// of on a sheet in front of your eyes. Three ways to draw the same lattice:
//
//  * surfaces (AR): the room mesh and planes the headset shares (from Space
//    Setup), drawn with the lattice in world space. Crisp, so preferred;
//  * depth pass (AR without room geometry): a full-screen pass that reads
//    the headset's depth map, rebuilds each pixel's position in the room and
//    draws the lattice there, in both eyes;
//  * dome (VR, desktop): a honeycomb dome around you, 9 m out.
//
// All three share one set of uniforms: a slow sensing wave sweeps outward
// from where you stand, lighting the cells it passes.

export const VISION_COLOR = 0xf4c26b;
const CELL = 0.22; // metres across a cell
const LINE = 0.03; // line half-width, in cell units
// The depth map that hides virtual things behind real ones is coarser and
// noisier than the surfaces the lattice is drawn on, so a lattice exactly on
// a surface flickers in and out behind it. It is drawn lifted toward your
// eye along the view ray: same place on screen, just in front of the noise.
const LIFT_GLSL = /* glsl */ `
  vec3 liftTowardEye(vec3 viewPos) {
    float d = length(viewPos);
    return viewPos * max(0.0, d - (0.02 + 0.03 * d)) / max(d, 1e-5);
  }
`;

// The same lift for everything else virtual: panels, icons, hands and rays
// built from three.js's own materials. Only their depth is pulled toward
// your eye, never their picture, so a panel pinned to a wall isn't
// swallowed by that wall's noisy depth. Whatever is a few centimetres from a
// real surface counts as in front of it; your hands and the furniture still
// hide what is properly behind them. (Patched once, before anything is
// compiled; the lattice's own shaders lift themselves.)
// Only for an eye: the sun draws its shadow map through this same code with a
// flat (orthographic) view, and lifted toward the sun a wall shades itself.
THREE.ShaderChunk.project_vertex += /* glsl */ `
if (projectionMatrix[2][3] != 0.0) {
  float liftD = length(mvPosition.xyz);
  gl_Position = projectionMatrix * vec4(mvPosition.xyz * (max(0.0, liftD - (0.02 + 0.03 * liftD)) / max(liftD, 1e-5)), 1.0);
}
`;

const uniforms = {
  uTime: { value: 0 },
  uHead: { value: new THREE.Vector3() },
  uColor: { value: new THREE.Color(VISION_COLOR) },
  uStrength: { value: 1 },
};

const HEX_GLSL = /* glsl */ `
  uniform float uTime;
  uniform vec3 uHead;
  uniform vec3 uColor;
  uniform float uStrength;

  // Distance from p (in cell units) to the nearest cell edge: 0 on an edge,
  // 0.5 at a cell centre.
  float hexEdgeDist(vec2 p) {
    const vec2 r = vec2(1.0, 1.7320508);
    vec2 a = mod(p, r) - r * 0.5;
    vec2 b = mod(p - r * 0.5, r) - r * 0.5;
    vec2 g = abs(dot(a, a) < dot(b, b) ? a : b);
    return 0.5 - max(dot(g, vec2(0.5, 0.8660254)), g.x);
  }

  // Lattice lines on a surface at world position p with normal n: projected
  // onto the plane the surface faces most (floors xz, walls xy or zy) and
  // blended where it turns, with lines anti-aliased to the pixel.
  float hexLines(vec3 p, vec3 n) {
    vec3 w = pow(abs(n), vec3(4.0));
    w /= max(w.x + w.y + w.z, 1e-4);
    vec3 e = vec3(hexEdgeDist(p.zy / ${CELL.toFixed(3)}), hexEdgeDist(p.xz / ${CELL.toFixed(3)}), hexEdgeDist(p.xy / ${CELL.toFixed(3)}));
    vec3 aa = fwidth(e) + 1e-4;
    vec3 l = 1.0 - smoothstep(vec3(${LINE.toFixed(3)}), vec3(${LINE.toFixed(3)}) + aa, e);
    return dot(l, w);
  }

  // A ring sweeping outward from you every few seconds: the hive sensing
  // the room.
  float sensingWave(vec3 p) {
    float front = mod(uTime * 1.4, 9.0);
    float d = (length(p.xz - uHead.xz) - front) / 0.35;
    return exp(-d * d) * smoothstep(9.0, 4.0, front);
  }

  // Cells glow faintly, edges glow more, the wave lights both. Near things
  // (your own hands) are left alone; far ones fade out.
  float visionAlpha(float lines, float wave, float dist) {
    float fade = smoothstep(8.0, 2.5, dist) * smoothstep(0.35, 0.7, dist);
    return (lines * (0.42 + 1.2 * wave) + 0.06 * wave) * fade * uStrength;
  }
`;

const blendSettings = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
};

/* -- AR with depth sensing ---------------------------------------------------- */
// The depth map arrives as one texture layer per eye, aligned with that eye's
// view and storing window-space depth for the projection three renders with
// (three keeps the two in step). Each eye's frame lands side by side in one
// framebuffer, so the right eye starts at viewportSize.x.

export function createDepthVision() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      depthColor: { value: null },
      viewportSize: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2DArray depthColor;
      uniform vec2 viewportSize;
      uniform mat4 projectionMatrix; // three declares it for vertex shaders only
      ${HEX_GLSL}
      ${LIFT_GLSL}

      // Window depth at uv -> this eye's view space.
      vec3 viewFromDepth(vec2 uv, float zw) {
        vec2 ndc = uv * 2.0 - 1.0;
        float zv = -projectionMatrix[3][2] / (zw * 2.0 - 1.0 + projectionMatrix[2][2]);
        return vec3(
          -zv * (ndc.x + projectionMatrix[2][0]) / projectionMatrix[0][0],
          -zv * (ndc.y + projectionMatrix[2][1]) / projectionMatrix[1][1],
          zv
        );
      }

      void main() {
        float eye = step(viewportSize.x, gl_FragCoord.x);
        vec2 uv = vec2(gl_FragCoord.x / viewportSize.x - eye, gl_FragCoord.y / viewportSize.y);
        int layer = int(eye);

        // The depth map is far coarser than the screen. Filter it between
        // texels, or the lattice turns to stair-steps; and take the surface
        // normal from texels two apart, because per-pixel derivatives of a
        // blocky depth map are mostly zero and point anywhere.
        ivec2 size = textureSize(depthColor, 0).xy;
        vec2 texel = 1.0 / vec2(size);
        vec2 st = uv * vec2(size) - 0.5;
        ivec2 i0 = ivec2(floor(st));
        vec2 f = fract(st);
        ivec2 hi = size - 1;
        float d00 = texelFetch(depthColor, ivec3(clamp(i0, ivec2(0), hi), layer), 0).r;
        float d10 = texelFetch(depthColor, ivec3(clamp(i0 + ivec2(1, 0), ivec2(0), hi), layer), 0).r;
        float d01 = texelFetch(depthColor, ivec3(clamp(i0 + ivec2(0, 1), ivec2(0), hi), layer), 0).r;
        float d11 = texelFetch(depthColor, ivec3(clamp(i0 + ivec2(1, 1), ivec2(0), hi), layer), 0).r;
        if (min(min(d00, d10), min(d01, d11)) <= 0.0) discard; // no reading here
        float zw = mix(mix(d00, d10, f.x), mix(d01, d11, f.x), f.y);
        if (zw >= 1.0) discard;

        vec3 viewPos = viewFromDepth(uv, zw);
        ivec2 c = clamp(i0, ivec2(2), hi - 2);
        vec2 cuv = (vec2(c) + 0.5) * texel;
        vec3 pl = viewFromDepth(cuv - vec2(2.0 * texel.x, 0.0), texelFetch(depthColor, ivec3(c - ivec2(2, 0), layer), 0).r);
        vec3 pr = viewFromDepth(cuv + vec2(2.0 * texel.x, 0.0), texelFetch(depthColor, ivec3(c + ivec2(2, 0), layer), 0).r);
        vec3 pd = viewFromDepth(cuv - vec2(0.0, 2.0 * texel.y), texelFetch(depthColor, ivec3(c - ivec2(0, 2), layer), 0).r);
        vec3 pu = viewFromDepth(cuv + vec2(0.0, 2.0 * texel.y), texelFetch(depthColor, ivec3(c + ivec2(0, 2), layer), 0).r);
        vec3 nv = cross(pr - pl, pu - pd);
        float len = length(nv);
        nv = len > 1e-8 ? nv / len : vec3(0.0, 0.0, 1.0);

        // View space -> the room (the view matrix is a rigid transform).
        mat3 toWorld = transpose(mat3(viewMatrix));
        vec3 world = toWorld * (viewPos - viewMatrix[3].xyz);
        vec3 n = toWorld * nv;

        float a = visionAlpha(hexLines(world, n), sensingWave(world), -viewPos.z);
        // Calmer where you look, fuller toward the edges of your view.
        a *= mix(0.45, 1.0, smoothstep(0.15, 0.75, length(uv * 2.0 - 1.0)));
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColor, a);
        // At the nearest surface under this pixel, lifted toward the eye, so
        // it never falls behind the occlusion depth (written from the same
        // map) while virtual things in front still cover it.
        vec3 nearest = liftTowardEye(viewFromDepth(uv, min(min(d00, d10), min(d01, d11))));
        vec4 clip = projectionMatrix * vec4(nearest, 1.0);
        gl_FragDepth = clamp(0.5 * clip.z / clip.w + 0.5, 0.0, 1.0);
      }
    `,
    depthTest: true,
    ...blendSettings,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 990;
  mesh.visible = false;
  mesh.name = 'hive-vision-depth';
  return {
    mesh,
    // Call each frame before rendering. Returns whether depth is drawing.
    update(renderer, wanted) {
      const texture = wanted && renderer.xr.isPresenting && renderer.xr.hasDepthSensing?.() ? renderer.xr.getDepthTexture() : null;
      mesh.visible = Boolean(texture);
      if (texture) {
        material.uniforms.depthColor.value = texture;
        const vp = renderer.xr.getCamera().cameras[0]?.viewport;
        if (vp) material.uniforms.viewportSize.value.set(vp.z, vp.w);
      }
      return mesh.visible;
    },
  };
}

/* -- AR without depth: room meshes and planes --------------------------------- */

export function createSurfaceMaterial() {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${LIFT_GLSL}
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * vec4(liftTowardEye((viewMatrix * world).xyz), 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${HEX_GLSL}
      void main() {
        float a = visionAlpha(hexLines(vWorld, normalize(vNormal)), sensingWave(vWorld), distance(vWorld, cameraPosition));
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    side: THREE.DoubleSide,
    ...blendSettings,
  });
}

/* -- VR and desktop: a dome ------------------------------------------------------ */

const DOME_RADIUS = 9;

export function createDome() {
  // The lattice wraps the dome along its own uv; a whole number of cells
  // around it, so the seam doesn't show.
  const around = Math.round((2 * Math.PI * DOME_RADIUS) / 0.9);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      ${HEX_GLSL}
      void main() {
        vec2 p = vec2(vUv.x * ${around.toFixed(1)}, vUv.y * ${(around / 2).toFixed(1)});
        float e = hexEdgeDist(p);
        float l = 1.0 - smoothstep(0.03, 0.03 + fwidth(e) + 1e-4, e);
        // Above the horizon only (the floor has its own honeycomb), fading
        // before the top, where the lattice bunches up.
        float band = smoothstep(0.47, 0.6, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float wave = sensingWave(vWorld);
        float a = (l * (0.12 + 0.8 * wave)) * band * uStrength;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    side: THREE.BackSide,
    ...blendSettings,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 64, 32), material);
  mesh.name = 'hive-vision-dome';
  mesh.renderOrder = -1;
  return mesh;
}

// three r187's real-world occlusion mesh writes depth but declares no color
// output, and Chromium (the Quest Browser included) rejects that draw
// outright ("active draw buffers with missing fragment shader outputs"), so
// nothing virtual was ever hidden behind anything real. Give the shader a
// color output and mask color writes off. Call once depth is available.
export function fixOcclusion(renderer) {
  const mesh = renderer.xr.getDepthSensingMesh?.();
  if (!mesh) return false;
  if (!mesh.userData.combosFixed) {
    const m = mesh.material;
    m.fragmentShader = m.fragmentShader.replace(/\}\s*$/, '\tgl_FragColor = vec4( 0.0 );\n}');
    m.colorWrite = false;
    m.needsUpdate = true;
    mesh.userData.combosFixed = true;
  }
  return true;
}

// Once per frame, for every Hive Vision material.
export function updateVision(timeSeconds, headPosition, strength = 1) {
  uniforms.uTime.value = timeSeconds;
  uniforms.uHead.value.copy(headPosition);
  uniforms.uStrength.value = strength;
}

/* -- room geometry from WebXR ------------------------------------------------------ */

// Detected planes and room meshes, kept in sync with what the frame reports
// and drawn with the surface material.
export function createRoomSurfaces(scene) {
  const material = createSurfaceMaterial();
  const tracked = new Map(); // XRPlane | XRMesh -> { mesh, changed }
  const group = new THREE.Group();
  group.name = 'hive-vision-surfaces';
  scene.add(group);

  function planeGeometry(plane) {
    const shape = new THREE.Shape(plane.polygon.map((p) => new THREE.Vector2(p.x, -p.z)));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2); // plane space is y-up; the polygon lies in x/z
    return geo;
  }

  function meshGeometry(xrMesh) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(xrMesh.vertices), 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(xrMesh.indices), 1));
    // Flat normals: room meshes are mostly big flat walls, and the lattice
    // picks its projection from the normal.
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    geo.dispose();
    return flat;
  }

  function sync(items, space, make, frame, refSpace, seen) {
    if (!items) return;
    items.forEach((item) => {
      seen.add(item);
      const pose = frame.getPose(item[space], refSpace);
      if (!pose) return;
      let entry = tracked.get(item);
      if (!entry || entry.changed !== item.lastChangedTime) {
        if (entry) {
          group.remove(entry.mesh);
          entry.mesh.geometry.dispose();
        }
        const mesh = new THREE.Mesh(make(item), material);
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
        entry = { mesh, changed: item.lastChangedTime };
        tracked.set(item, entry);
      }
      entry.mesh.matrix.fromArray(pose.transform.matrix);
      entry.mesh.matrixWorldNeedsUpdate = true;
    });
  }

  return {
    group,
    // Prefers room meshes (furniture too) over planes when both exist.
    update(frame, refSpace, visible) {
      const seen = new Set();
      const meshes = frame.detectedMeshes;
      const useMeshes = Boolean(meshes && meshes.size);
      if (useMeshes) sync(meshes, 'meshSpace', meshGeometry, frame, refSpace, seen);
      else sync(frame.detectedPlanes, 'planeSpace', planeGeometry, frame, refSpace, seen);
      for (const [item, entry] of tracked) {
        if (!seen.has(item)) {
          group.remove(entry.mesh);
          entry.mesh.geometry.dispose();
          tracked.delete(item);
        }
      }
      group.visible = visible;
      return { planes: frame.detectedPlanes?.size ?? 0, meshes: meshes?.size ?? 0 };
    },
    clear() {
      for (const entry of tracked.values()) {
        group.remove(entry.mesh);
        entry.mesh.geometry.dispose();
      }
      tracked.clear();
    },
  };
}
