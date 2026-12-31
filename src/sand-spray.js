// Sand dust: soft round puffs kicked up by wheels, camera-facing billboards
import * as THREE from 'three';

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
attribute float life;
attribute float maxLife;
attribute float randSeed;

varying vec2 vUv;
varying float vAge;
varying float vSeed;

#include <fog_pars_vertex>

void main() {
  vUv = uv;
  float age = 1.0 - life / maxLife;
  vAge = age;
  vSeed = randSeed;

  float size = mix(0.25, 1.2, age);

  vec4 mvPosition = viewMatrix * vec4(offset, 1.0);
  mvPosition.xy += position.xy * size;
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
`;

const dustFragmentShader = `
uniform float uLight;

varying vec2 vUv;
varying float vAge;
varying float vSeed;

#include <fog_pars_fragment>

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

  float shape = 1.0 - smoothstep(0.0, 1.0, dist);
  shape = pow(shape, 1.4);
  shape *= mix(0.72, 1.15, noise(vUv * 6.0 + vSeed * 43.7));

  vec3 color = mix(vec3(0.878, 0.784, 0.584), vec3(0.804, 0.690, 0.502), hash(vec2(vSeed, vSeed * 1.5)));
  color *= mix(0.35, 1.0, uLight);

  float alpha = 0.28 * smoothstep(0.0, 0.12, vAge) * (1.0 - smoothstep(0.45, 1.0, vAge)) * shape;
  if (alpha < 0.004) discard;

  gl_FragColor = vec4(color, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export function makeSandDust(scene, { max = 160 } = {}) {
  const R = rng(314159);

  const geo = new THREE.PlaneGeometry(1, 1);
  geo.deleteAttribute('normal');

  const mat = new THREE.ShaderMaterial({
    vertexShader: dustVertexShader,
    fragmentShader: dustFragmentShader,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uLight: { value: 1 } },
    ]),
  });

  const dust = new THREE.InstancedMesh(geo, mat, max);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < max; i++) dust.setMatrixAt(i, identity);
  dust.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  dust.instanceMatrix.needsUpdate = true;
  dust.frustumCulled = false;
  dust.castShadow = false;
  dust.receiveShadow = false;
  dust.count = 0;
  dust.visible = false;
  scene.add(dust);

  const offsetAttr = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('offset', offsetAttr);

  const lifeAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  lifeAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('life', lifeAttr);

  const maxLifeAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  maxLifeAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('maxLife', maxLifeAttr);

  const randSeedAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  randSeedAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('randSeed', randSeedAttr);

  // Pool of puffs, kept packed: live puffs occupy pool[0..live-1]
  const pool = new Array(max);
  for (let i = 0; i < max; i++) pool[i] = { life: 0, maxLife: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seed: 0 };
  let live = 0;
  let overwriteCursor = 0;
  let emitAccum = new Map(); // per wheel key

  function sync() {
    for (let i = 0; i < live; i++) {
      const p = pool[i];
      offsetAttr.setXYZ(i, p.x, p.y, p.z);
      lifeAttr.setX(i, p.life);
      maxLifeAttr.setX(i, p.maxLife);
      randSeedAttr.setX(i, p.seed);
    }
    offsetAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
    maxLifeAttr.needsUpdate = true;
    randSeedAttr.needsUpdate = true;
    dust.count = live;
    dust.visible = live > 0;
  }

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
      let i;
      if (live < max) {
        i = live++;
      } else {
        i = overwriteCursor;
        overwriteCursor = (overwriteCursor + 1) % max;
      }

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
      p.seed = R();
    }
    sync();
  }

  function update(dt, camera) {
    if (dt <= 0 || max === 0) return;
    const safeDt = Math.min(dt, 0.05);

    for (let i = 0; i < live; i++) {
      const p = pool[i];
      p.life -= safeDt;

      // Light drag
      const drag = Math.exp(-0.8 * safeDt);
      p.vx *= drag;
      p.vz *= drag;

      // Rise slowly
      p.vy += 0.15 * safeDt;

      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;

      if (p.life <= 0) {
        // Swap-remove to keep the live range packed
        live--;
        const last = pool[live];
        pool[live] = pool[i];
        pool[i] = last;
        i--;
      }
    }

    sync();
  }

  function clear() {
    for (let i = 0; i < max; i++) {
      pool[i].life = 0;
      pool[i].maxLife = 0;
    }
    live = 0;
    emitAccum.clear();
    sync();
  }

  function dispose() {
    scene.remove(dust);
    geo.dispose();
    mat.dispose();
  }

  return {
    emit,
    update,
    clear,
    dispose,
    mesh: dust,
    get count() { return live; },
  };
}
