// Sand spray: grains kicked up by wheels + a soft dust haze
import * as THREE from 'three';

const GRAIN_COLORS = ['#f2dfae', '#e8cb8e', '#dcb978', '#d2ac6b', '#c8a463'];
const HAZE_COLOR = 0xc8b8a0;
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

export function makeSandSpray(scene, { max = 600 } = {}) {
  const R = rng(314159);
  const pick = a => a[R() * a.length | 0];

  // --- Grains ---
  const grainGeo = new THREE.IcosahedronGeometry(1, 0);
  const grainMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
  });
  const grains = new THREE.InstancedMesh(grainGeo, grainMat, max);
  grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (grains.instanceColor) grains.instanceColor.setUsage(THREE.DynamicDrawUsage);
  else {
    const colorArray = new Float32Array(max * 3);
    grains.instanceColor = new THREE.InstancedBufferAttribute(colorArray, 3);
    grains.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  grains.frustumCulled = false;
  grains.castShadow = false;
  grains.receiveShadow = false;
  scene.add(grains);

  // Grain pool (ring buffer)
  const gPool = new Array(max);
  const gM = new THREE.Matrix4();
  const gQ = new THREE.Quaternion();
  const gE = new THREE.Euler();
  const gP = new THREE.Vector3();
  const gS = new THREE.Vector3();
  const hideM = new THREE.Matrix4().makeScale(0, 0, 0);
  const col = new THREE.Color();
  let gNext = 0;
  let gCount = 0;
  let gDirty = false;
  let emitAccum = 0;

  for (let i = 0; i < max; i++) {
    gPool[i] = {
      i, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      size: 0.04, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0,
    };
    col.set(pick(GRAIN_COLORS));
    grains.setColorAt(i, col);
    grains.setMatrixAt(i, hideM);
  }
  grains.instanceColor.needsUpdate = true;
  grains.instanceMatrix.needsUpdate = true;

  // --- Haze ---
  const hazeGeo = new THREE.PlaneGeometry(1, 1);
  const hazeMat = new THREE.MeshBasicMaterial({
    color: HAZE_COLOR,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haze = new THREE.InstancedMesh(hazeGeo, hazeMat, max);
  haze.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  haze.frustumCulled = false;
  haze.castShadow = false;
  haze.receiveShadow = false;
  scene.add(haze);

  const hPool = new Array(max);
  const hM = new THREE.Matrix4();
  const hQ = new THREE.Quaternion();
  const hP = new THREE.Vector3();
  const hS = new THREE.Vector3();
  let hNext = 0;
  let hCount = 0;
  let hDirty = false;

  for (let i = 0; i < max; i++) {
    hPool[i] = { i, life: 0, x: 0, y: 0, z: 0, size: 0, alpha: 0 };
    haze.setMatrixAt(i, hideM);
  }
  haze.instanceMatrix.needsUpdate = true;

  function emit({ x, y, z, dirX, dirZ, speed, slide, amount }) {
    if (amount <= 0 || max === 0) return;

    // Frame-rate independent: accumulate fractional grains
    emitAccum += amount;
    const n = emitAccum | 0;
    emitAccum -= n;
    if (n <= 0) return;

    // Nothing below 2 m/s
    const spd = Math.max(2, speed);
    const invSpd = 1 / spd;

    // Backward direction (against driving)
    const bx = -dirX;
    const bz = -dirZ;
    // Sideways from slide
    const sx = -dirZ * slide;
    const sz = dirX * slide;

    for (let k = 0; k < n; k++) {
      // Low fan spread
      const fan = (R() - 0.5) * 0.8;
      const vx = bx * spd * (0.12 + R() * 0.18) + sx * (0.5 + R() * 0.5) + fan * spd * 0.15;
      const vy = 0.7 + R() * (1.1 + spd * 0.03);
      const vz = bz * spd * (0.12 + R() * 0.18) + sz * (0.5 + R() * 0.5) + fan * spd * 0.15;

      const g = gPool[gNext];
      gNext = (gNext + 1) % max;
      if (gCount < max) gCount++;

      g.life = 0.8 + R() * 1.2;
      g.x = x + (R() - 0.5) * 0.15;
      g.y = y + 0.08 + R() * 0.05;
      g.z = z + (R() - 0.5) * 0.15;
      g.vx = vx;
      g.vy = vy;
      g.vz = vz;
      g.size = 0.02 + R() * 0.04; // 2-6 cm
      g.rx = R() * 6;
      g.ry = R() * 6;
      g.rz = R() * 6;
      g.sx = (R() - 0.5) * 9;
      g.sy = (R() - 0.5) * 9;
      g.sz = (R() - 0.5) * 9;

      // Haze particle (less frequent, larger, shorter life)
      if (R() < 0.3) {
        const h = hPool[hNext];
        hNext = (hNext + 1) % max;
        if (hCount < max) hCount++;

        h.life = 0.6 + R() * 0.5; // ~1s
        h.x = g.x;
        h.y = g.y + 0.05;
        h.z = g.z;
        h.size = 0.15 + R() * 0.25;
        h.alpha = 0.12 + R() * 0.08;
      }
    }
    gDirty = true;
    hDirty = true;
  }

  function update(dt, heightAt) {
    if (dt <= 0 || max === 0) return;
    // Clamp large dt (tab in background)
    const safeDt = Math.min(dt, 0.05);

    // --- Grains ---
    gDirty = false;
    for (const g of gPool) {
      if (g.life <= 0) continue;

      g.life -= safeDt;

      if (safeDt > 0) {
        // Gravity
        g.vy -= 14 * safeDt;
        // Light air drag
        const drag = Math.exp(-1.5 * safeDt);
        g.vx *= drag;
        g.vz *= drag;

        g.x += g.vx * safeDt;
        g.y += g.vy * safeDt;
        g.z += g.vz * safeDt;

        g.rx += g.sx * safeDt;
        g.ry += g.sy * safeDt;
        g.rz += g.sz * safeDt;

        const gy = heightAt(g.x, g.z);
        if (g.y < gy + 0.015) {
          g.y = gy + 0.015;
          if (g.vy < 0) g.vy *= -0.22;
          g.vx *= 0.5;
          g.vz *= 0.5;
          g.sx *= 0.6;
          g.sy *= 0.6;
          g.sz *= 0.6;
        }
      }

      if (g.life <= 0 || g.y < heightAt(g.x, g.z) - 1) {
        grains.setMatrixAt(g.i, hideM);
        g.life = 0;
        if (gCount > 0) gCount--;
        gDirty = true;
        continue;
      }

      // Size falls off with distance (handled in vertex shader via instance scale)
      const s = g.size * Math.min(1, g.life / 0.3);
      gM.compose(gP.set(g.x, g.y, g.z), gQ.setFromEuler(gE.set(g.rx, g.ry, g.rz)), gS.set(s, s, s));
      grains.setMatrixAt(g.i, gM);
      gDirty = true;
    }
    if (gDirty) grains.instanceMatrix.needsUpdate = true;

    // --- Haze ---
    hDirty = false;
    for (const h of hPool) {
      if (h.life <= 0) continue;

      h.life -= safeDt;

      if (h.life <= 0) {
        haze.setMatrixAt(h.i, hideM);
        h.life = 0;
        if (hCount > 0) hCount--;
        hDirty = true;
        continue;
      }

      // Fade out
      const fade = h.life / 1.0;
      const s = h.size * fade;
      const a = h.alpha * fade;
      // Recreate material opacity per instance via scale trick (uniform scale, alpha via material not per-instance)
      // Since MeshBasicMaterial doesn't support instance alpha, we use scale for fade
      hM.compose(hP.set(h.x, h.y, h.z), hQ, hS.set(s, s, s));
      haze.setMatrixAt(h.i, hM);
      hDirty = true;
    }
    if (hDirty) haze.instanceMatrix.needsUpdate = true;
  }

  function clear() {
    for (let i = 0; i < max; i++) {
      grains.setMatrixAt(i, hideM);
      haze.setMatrixAt(i, hideM);
      gPool[i].life = 0;
      hPool[i].life = 0;
    }
    grains.instanceMatrix.needsUpdate = true;
    haze.instanceMatrix.needsUpdate = true;
    gCount = 0;
    hCount = 0;
    gNext = 0;
    hNext = 0;
    emitAccum = 0;
  }

  function count() {
    return gCount;
  }

  // Cleanup on remove
  function dispose() {
    scene.remove(grains);
    scene.remove(haze);
    grainGeo.dispose();
    grainMat.dispose();
    hazeGeo.dispose();
    hazeMat.dispose();
  }

  return { emit, update, clear, count, dispose, grains, haze };
}