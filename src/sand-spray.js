// Sand dust: soft round puffs and thrown grains kicked up by wheels, camera-facing billboards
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
attribute float kind;

varying vec2 vUv;
varying float vAge;
varying float vSeed;
varying float vKind;

#include <fog_pars_vertex>

void main() {
  vUv = uv;
  float age = 1.0 - life / maxLife;
  vAge = age;
  vSeed = randSeed;
  vKind = kind;

  float sizePuff = mix(0.45, 2.8, sqrt(age));
  float sizeGrain = mix(0.05, 0.11, randSeed);
  float size = mix(sizePuff, sizeGrain, kind);

  vec4 mvPosition = viewMatrix * vec4(offset, 1.0);
  mvPosition.xy += position.xy * size;
  // Lift the drawn puff centre so most of it stays above the ground
  mvPosition.y += size * 0.3 * (1.0 - kind);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
`;

const dustFragmentShader = `
uniform float uLight;

varying vec2 vUv;
varying float vAge;
varying float vSeed;
varying float vKind;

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

  float shapePuff = max(1.0 - smoothstep(0.0, 1.0, dist), 0.0);
  shapePuff = pow(shapePuff, 0.9);
  shapePuff *= mix(0.72, 1.15, noise(vUv * 6.0 + vSeed * 43.7));
  float shapeGrain = 1.0 - smoothstep(0.62, 0.85, dist);
  float shape = mix(shapePuff, shapeGrain, vKind);

  vec3 puffCol = mix(vec3(0.80, 0.66, 0.46), vec3(0.66, 0.51, 0.33), hash(vec2(vSeed, vSeed * 1.5)));
  // Volume: darken the lower half of the puff by ~15%
  puffCol *= mix(0.85, 1.0, smoothstep(0.0, 0.5, vUv.y));
  vec3 grainCol = mix(vec3(0.42, 0.30, 0.17), vec3(0.60, 0.45, 0.27), hash(vec2(vSeed, vSeed * 1.5)));
  vec3 color = mix(puffCol, grainCol, vKind);
  color *= mix(0.35, 1.0, uLight);

  float aPuff = 0.7 * smoothstep(0.0, 0.05, vAge) * (1.0 - smoothstep(0.15, 1.0, vAge));
  float aGrain = 0.9 * (1.0 - smoothstep(0.75, 1.0, vAge));
  float alpha = mix(aPuff, aGrain, vKind) * shape;
  if (alpha < 0.004) discard;

  gl_FragColor = vec4(color, alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export function makeSandDust(scene, { max = 400 } = {}) {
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

  const kindAttr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  kindAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('kind', kindAttr);

  // Pool of puffs/grains, kept packed: live particles occupy pool[0..live-1]
  const pool = new Array(max);
  for (let i = 0; i < max; i++) pool[i] = { life: 0, maxLife: 0, x: 0, y: 0, z: 0, startY: 0, vx: 0, vy: 0, vz: 0, seed: 0, kind: 0 };
  let live = 0;
  let overwriteCursor = 0;
  let emitAccum = new Map(); // per wheel key
  let emittedPuffs = 0;
  let emittedGrains = 0;

  function sync() {
    for (let i = 0; i < live; i++) {
      const p = pool[i];
      offsetAttr.setXYZ(i, p.x, p.y, p.z);
      lifeAttr.setX(i, p.life);
      maxLifeAttr.setX(i, p.maxLife);
      randSeedAttr.setX(i, p.seed);
      kindAttr.setX(i, p.kind);
    }
    offsetAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
    maxLifeAttr.needsUpdate = true;
    randSeedAttr.needsUpdate = true;
    kindAttr.needsUpdate = true;
    dust.count = live;
    dust.visible = live > 0;
  }

  function emit({ x, y, z, dirX, dirZ, speed, slide, amount, dt, wheelKey }) {
    if (max === 0 || dt <= 0) return;

    // Nothing below 2 m/s
    if (speed < 2) return;

    // Rate per wheel per second: (speed*1.8 + |slide|*6) * amount
    const rate = (speed * 1.8 + Math.abs(slide) * 6) * amount;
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
      const grain = R() < 0.35;
      p.kind = grain ? 1 : 0;
      p.x = x + (R() - 0.5) * 0.2;
      p.y = y + 0.05 + R() * 0.1;
      p.startY = p.y;
      p.z = z + (R() - 0.5) * 0.2;
      p.seed = R();

      if (grain) {
        emittedGrains++;
        p.life = 0.35 + R() * 0.35; // 0.35-0.7s
        p.maxLife = p.life;
        p.vx = bx * speed * (0.15 + R() * 0.15) + sx * (0.4 + R() * 0.4);
        p.vy = 1.5 + R() * 2.0; // 1.5-3.5 m/s
        p.vz = bz * speed * (0.15 + R() * 0.15) + sz * (0.4 + R() * 0.4);
      } else {
        emittedPuffs++;
        p.life = 0.8 + R() * 0.8; // 0.8-1.6s
        p.maxLife = p.life;
        // Initial velocity: backwards + sideways + slight upward
        const fan = (R() - 0.5) * 0.6;
        p.vx = bx * speed * (0.08 + R() * 0.12) + sx * (0.4 + R() * 0.4) + fan * speed * 0.1;
        p.vy = 0.5 + R() * 1.3;
        p.vz = bz * speed * (0.08 + R() * 0.12) + sz * (0.4 + R() * 0.4) + fan * speed * 0.1;
      }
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

      if (p.kind === 1) {
        // Grains: ballistic
        p.vy -= 9.8 * safeDt;
      } else {
        // Puffs: rise slowly
        p.vy += 0.15 * safeDt;
      }

      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;

      const grainDead = p.kind === 1 && p.y < p.startY;
      if (p.life <= 0 || grainDead) {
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
    emittedPuffs = 0;
    emittedGrains = 0;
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
    get kinds() {
      let puff = 0, grain = 0;
      for (let i = 0; i < live; i++) {
        if (pool[i].kind === 1) grain++; else puff++;
      }
      return { puff, grain };
    },
    get emitted() { return { puff: emittedPuffs, grain: emittedGrains }; },
  };
}
