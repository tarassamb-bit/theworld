// Sand dust: soft round puffs kicked up by wheels, camera-facing billboards
import * as THREE from 'three';

const DUST_COLORS = ['#e0c795', '#dbc08e', '#d6b987', '#d0b180', '#cdb084'];
const PI = Math.PI;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const dustVertexShader = `
attribute vec3 offset;
attribute float startSize;
attribute float life;
attribute float maxLife;
attribute float randSeed;
uniform float uTime;
uniform vec3 uCameraPos;
uniform float uLight;

varying float vAlpha;
varying float vLifeRatio;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  vUv = uv;
  vec3 pos = position * startSize + offset;

  // Camera-facing billboard
  vec3 camDir = normalize(uCameraPos - pos);
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(up, camDir));
  vec3 newUp = normalize(cross(camDir, right));
  mat3 billboard = mat3(right, newUp, camDir);
  pos = pos * billboard;

  // Rise slowly over life
  float lifeRatio = life / maxLife;
  pos.y += (1.0 - lifeRatio) * 0.8;

  // Drift with light wind
  float wind = sin(uTime * 0.7 + offset.x * 0.1 + randSeed * 100.0) * 0.3;
  pos.x += wind * (1.0 - lifeRatio);
  pos.z += wind * 0.5 * (1.0 - lifeRatio);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Size grows from 0.25 to ~1.2
  float size = mix(0.25, 1.2, 1.0 - lifeRatio);
  gl_PointSize = size * (300.0 / -mvPosition.z);

  // Fade in quickly, out softly, peak alpha 0.28
  float fadeIn = smoothstep(1.0, 0.9, lifeRatio);
  float fadeOut = smoothstep(0.3, 0.0, lifeRatio);
  vAlpha = 0.28 * fadeIn * fadeOut;
  vLifeRatio = lifeRatio;
}
`;

const dustFragmentShader = `
uniform float uLight;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

varying float vAlpha;
varying float vLifeRatio;
varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 c = vUv - 0.5;
  float dist = length(c) * 2.0;
  
  // Soft round falloff
  float shape = 1.0 - smoothstep(0.0, 1.0, dist);
  
  // Add subtle noise
  float n = noise(vUv * 8.0 + vLifeRatio * 10.0) * 0.15;
  shape = max(0.0, shape - n);
  
  // Sand color variation per puff
  float cseed = vLifeRatio * 100.0;
  vec3 color = mix(
    vec3(0.88, 0.78, 0.58),  // #e0c795
    vec3(0.80, 0.69, 0.52),  // #cdb084
    hash(vec2(cseed, cseed * 1.5))
  );
  
  // Apply light (0..1), darker at night
  color *= mix(0.35, 1.0, uLight);
  
  float alpha = vAlpha * shape;
  
  // Fog
  float fogDepth = (gl_FragCoord.z / gl_FragCoord.w - uFogNear) / (uFogFar - uFogNear);
  fogDepth = clamp(fogDepth, 0.0, 1.0);
  vec3 fogColor = mix(color, uFogColor, fogDepth);
  
  gl_FragColor = vec4(fogColor, alpha);
}
`;

export function makeSandDust(scene, { max = 160 } = {}) {
  const R = rng(314159);
  const pick = a => a[R() * a.length | 0];

  // --- Dust puffs ---
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.deleteAttribute('normal');
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0,0, 1,0, 0,1, 1,1]), 2));

  const mat = new THREE.ShaderMaterial({
    vertexShader: dustVertexShader,
    fragmentShader: dustFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: true,
    uniforms: {
      uTime: { value: 0 },
      uCameraPos: { value: new THREE.Vector3() },
      uLight: { value: 1 },
      uFogColor: { value: new THREE.Color(0x8fd0ec) },
      uFogNear: { value: 1 },
      uFogFar: { value: 2000 },
    },
  });

  const dust = new THREE.InstancedMesh(geo, mat, max);
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  dust.frustumCulled = false;
  dust.castShadow = false;
  dust.receiveShadow = false;
  dust.count = 0;
  dust.visible = false;
  scene.add(dust);

  // Per-instance attributes
  const offsetAttr = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('offset', offsetAttr);

  const startSizeAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  startSizeAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('startSize', startSizeAttr);

  const lifeAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  lifeAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('life', lifeAttr);

  const maxLifeAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  maxLifeAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('maxLife', maxLifeAttr);

  const randSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  randSeedAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('randSeed', randSeedAttr);

  // Pool
  const pool = new Array(max);
  const hideM = new THREE.Matrix4().makeScale(0, 0, 0);
  let next = 0;
  let liveCount = 0;
  let emitAccum = new Map(); // per wheel key

  for (let i = 0; i < max; i++) {
    pool[i] = { i, life: 0, maxLife: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
    dust.setMatrixAt(i, hideM);
    offsetAttr.setXYZ(i, 0, -1000, 0); // off-screen
  }
  dust.instanceMatrix.needsUpdate = true;
  offsetAttr.needsUpdate = true;

  function emit({ x, y, z, dirX, dirZ, speed, slide, amount, dt, wheelKey }) {
    if (max === 0 || dt <= 0) return;

    // Nothing below 2 m/s
    if (speed < 2) return;

    // Rate per wheel per second: (speed*0.25 + |slide|*1.6) * amount
    const rate = (speed * 0.25 + Math.abs(slide) * 1.6) * amount;
    const key = wheelKey || 0;
    const prev = emitAccum.get(key) || 0;
    const total = prev + rate * dt;
    const n = total | 0;
    emitAccum.set(key, total - n);
    if (n <= 0) return;

    // Backward direction (against driving)
    const bx = -dirX;
    const bz = -dirZ;
    // Sideways from slide
    const sx = -dirZ * slide;
    const sz = dirX * slide;

    for (let k = 0; k < n; k++) {
      const i = next;
      next = (next + 1) % max;
      if (liveCount < max) liveCount++;

      const p = pool[i];
      p.life = 0.8 + R() * 0.8; // 0.8-1.6s
      p.maxLife = p.life;
      p.x = x + (R() - 0.5) * 0.2;
      p.y = y + 0.05 + R() * 0.1;
      p.z = z + (R() - 0.5) * 0.2;

      // Initial velocity: backwards + sideways + slight upward
      const fan = (R() - 0.5) * 0.6;
      p.vx = bx * speed * (0.08 + R() * 0.12) + sx * (0.4 + R() * 0.4) + fan * speed * 0.1;
      p.vy = 0.3 + R() * 0.6;
      p.vz = bz * speed * (0.08 + R() * 0.12) + sz * (0.4 + R() * 0.4) + fan * speed * 0.1;

      dust.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
      offsetAttr.setXYZ(i, p.x, p.y, p.z);
      startSizeAttr.setX(i, 1.0);
      lifeAttr.setX(i, p.life);
      maxLifeAttr.setX(i, p.maxLife);
      randSeedAttr.setX(i, R());
    }
    dust.count = liveCount;
    dust.visible = liveCount > 0;
    dust.instanceMatrix.needsUpdate = true;
    offsetAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
    maxLifeAttr.needsUpdate = true;
  }

  function update(dt, camera) {
    if (dt <= 0 || max === 0) return;
    const safeDt = Math.min(dt, 0.05);

    mat.uniforms.uTime.value += safeDt;
    if (camera) mat.uniforms.uCameraPos.value.copy(camera.position);

    let dirty = false;
    let newLiveCount = 0;

    for (let i = 0; i < max; i++) {
      const p = pool[i];
      if (p.life <= 0) continue;

      p.life -= safeDt;

      if (safeDt > 0) {
        // Light drag
        const drag = Math.exp(-0.8 * safeDt);
        p.vx *= drag;
        p.vz *= drag;

        // Rise slowly
        p.vy += 0.15 * safeDt;

        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        // Update instance matrix for frustum culling
        dust.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
      }

      if (p.life <= 0) {
        dust.setMatrixAt(i, hideM);
        offsetAttr.setXYZ(i, 0, -1000, 0);
        p.life = 0;
        dirty = true;
        continue;
      }

      lifeAttr.setX(i, p.life);
      newLiveCount++;
      dirty = true;
    }

    if (dirty) {
      dust.count = newLiveCount;
      dust.visible = newLiveCount > 0;
      dust.instanceMatrix.needsUpdate = true;
      offsetAttr.needsUpdate = true;
      lifeAttr.needsUpdate = true;
    }
    liveCount = newLiveCount;
  }

  function clear() {
    for (let i = 0; i < max; i++) {
      dust.setMatrixAt(i, hideM);
      offsetAttr.setXYZ(i, 0, -1000, 0);
      pool[i].life = 0;
      pool[i].maxLife = 0;
    }
    dust.instanceMatrix.needsUpdate = true;
    offsetAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
    maxLifeAttr.needsUpdate = true;
    liveCount = 0;
    dust.count = 0;
    dust.visible = false;
    emitAccum.clear();
  }

  function count() {
    return liveCount;
  }

  function dispose() {
    scene.remove(dust);
    geo.dispose();
    mat.dispose();
  }

  return { emit, update, clear, count, dispose, mesh: dust };
}