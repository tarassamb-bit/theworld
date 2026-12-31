// The sand: destructible sandcastles that scatter and drift like real sand,
// loose grains kicked up by wheels and feet, and footprints / tyre tracks.
import * as THREE from 'three';
import * as W from './world.js';
import { Kit, mesh, box, cyl, ball, slab, ring, cone, lathe, orb } from './kit.js';
const { clamp, lerp } = W, PI = Math.PI;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// ---- one shared sand rule ---------------------------------------------------
// The land shader (src/land.js) paints a sand layer where the blurred beach /
// desert map weights are strong, plus a low-shore blend where neither is strong.
// Both places use the same weights (same blur as the baked map), the same
// shore curve and the same coefficients. The shader's last factor, the baked
// ambient-occlusion term (it only darkens the tint but the ground still looks
// like sand) is not mirrored here; marks need the geometric mask only.
// Marks are laid only on beach, desert, or the low shore right by the sea.
// Village, forest, mountain and farm ground never takes marks; a road or
// paved stone only wins where it would look like a road / paved stone.
const sstep = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const frac = x => x - Math.floor(x);
function h21(px, py) {
  const qx = frac(px * .1031), qy = frac(py * .1031), qz = qx;
  const d = qx * (qy + 33.33) + qy * (qz + 33.33) + qz * (qx + 33.33);
  return frac((qx + d + qy + d) * (qz + d));
}
function vn(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = h21(ix, iy), b = h21(ix + 1, iy), c = h21(ix, iy + 1), d = h21(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
// separable box blur with the same clamped sliding window the map bake uses
function blurGrid(ch, r) {
  const { NX, NZ } = W, n = ch.length, tmp = new Float32Array(n), out = new Float32Array(ch);
  for (const [st, cnt, step, len] of [[1, NZ, NX, NX], [NX, NX, 1, NZ]]) {
    for (let q = 0; q < cnt; q++) {
      const o = q * step; let s = 0;
      for (let i = -r; i <= r; i++) s += out[o + W.clamp(i, 0, len - 1) * st];
      for (let i = 0; i < len; i++) { tmp[o + i * st] = s / (2 * r + 1); s += out[o + Math.min(len - 1, i + r + 1) * st] - out[o + Math.max(0, i - r) * st]; }
    }
    out.set(tmp);
  }
  return out;
}
// blurred beach / desert weights, squared and normalised exactly like the map
// bake (pow 2, renorm across all six materials), so the numbers match the shader
let sandGrids = null;
function buildSandGrids() {
  if (sandGrids) return sandGrids;
  const { NX, NZ, CELL, X0, Z0 } = W, n = NX * NZ;
  const mats = new Uint8Array(n);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) mats[j * NX + i] = W.matAt(X0 + i * CELL, Z0 + j * CELL);
  const pick = (pred, r) => { const c = new Float32Array(n); for (let k = 0; k < n; k++) c[k] = pred(mats[k]) ? 1 : 0; return blurGrid(c, r); };
  const v = pick(m => m === W.VILLAGE, 2), f = pick(m => m === W.FOREST, 2), d = pick(m => m === W.DESERT, 2);
  const mo = pick(m => m === W.MOUNTAIN, 2), fm = pick(m => m === W.FARM, 2), b = pick(m => m === W.BEACH, 1);
  const beach = new Float32Array(n), desert = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const a0 = v[k] * v[k] + 1e-4, a1 = f[k] * f[k] + 1e-4, a2 = d[k] * d[k] + 1e-4, a3 = mo[k] * mo[k] + 1e-4, b0 = fm[k] * fm[k], b1 = b[k] * b[k];
    const s = a0 + a1 + a2 + a3 + b0 + b1;
    beach[k] = b1 / s; desert[k] = a2 / s;
  }
  sandGrids = { beach, desert };
  return sandGrids;
}
// chamfer distance (in cells) to the nearest sea cell; sea = waterAt === 0
let seaDist = null;
function buildSeaDist() {
  if (seaDist) return seaDist;
  const { NX, NZ, CELL } = W, n = NX * NZ, INF = 1e9;
  const d = new Float32Array(n);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = W.X0 + i * CELL, z = W.Z0 + j * CELL;
    d[j * NX + i] = W.waterAt(x, z) === 0 ? 0 : INF;
  }
  const ort = 1, dia = 1.41421;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {   // forward pass
    const k = j * NX + i; let v = d[k];
    if (i > 0) v = Math.min(v, d[k - 1] + ort);
    if (j > 0) { v = Math.min(v, d[k - NX] + ort); if (i > 0) v = Math.min(v, d[k - NX - 1] + dia); if (i < NX - 1) v = Math.min(v, d[k - NX + 1] + dia); }
    d[k] = v;
  }
  for (let j = NZ - 1; j >= 0; j--) for (let i = NX - 1; i >= 0; i--) {   // backward pass
    const k = j * NX + i; let v = d[k];
    if (i < NX - 1) v = Math.min(v, d[k + 1] + ort);
    if (j < NZ - 1) { v = Math.min(v, d[k + NX] + ort); if (i < NX - 1) v = Math.min(v, d[k + NX + 1] + dia); if (i > 0) v = Math.min(v, d[k + NX - 1] + dia); }
    d[k] = v;
  }
  seaDist = { grid: d, cell: CELL };
  return seaDist;
}
const SEA_REACH_CELLS = 30;   // ~120 m from the sea still counts as shore right by the sea
function seaDistance(x, z) {
  const { NX, NZ, CELL, X0, Z0 } = W, sd = buildSeaDist();
  const i = W.clamp(Math.round((x - X0) / CELL), 0, NX - 1), j = W.clamp(Math.round((z - Z0) / CELL), 0, NZ - 1);
  return sd.grid[j * NX + i] * sd.cell;
}
// bilinear sample of a cell grid, same convention as the linear textures in the shaders
function bilin(g, x, z) {
  const { NX, NZ, CELL, X0, Z0 } = W;
  const fx = (x - X0) / CELL - .5, fz = (z - Z0) / CELL - .5;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const at = (ii, jj) => g[W.clamp(jj, 0, NZ - 1) * NX + W.clamp(ii, 0, NX - 1)];
  return at(i, j) * (1 - u) * (1 - v) + at(i + 1, j) * u * (1 - v) + at(i, j + 1) * (1 - u) * v + at(i + 1, j + 1) * u * v;
}
const SAND_MARK_MIN = .16;   // below this the sand tint is too faint to read as sand
function sandWeight(x, z, y) {
  const g = buildSandGrids();
  const bw = bilin(g.beach, x, z), dw = bilin(g.desert, x, z);
  const shore = 1 - sstep(.7, 2.8, y + vn(x * .13, z * .13) * 1.6);
  return bw * 2.6 + dw * 1.6 + shore * Math.max(0, 1 - bw - dw);
}
export function isSand(x, z) {
  const m = W.matAt(x, z);
  // village, forest, mountain and farm ground never takes marks
  if (m === W.VILLAGE || m === W.FOREST || m === W.MOUNTAIN || m === W.FARM) return false;
  const y = W.heightAt(x, z), water = W.waterAt(x, z);
  if (y - water < .03) return false;
  const shoreOk = m === W.BEACH || m === W.DESERT || (seaDistance(x, z) <= SEA_REACH_CELLS * W.CELL && y < 2.8 + vn(x * .13, z * .13) * 1.6);
  if (!shoreOk) return false;
  if (sandWeight(x, z, y) < SAND_MARK_MIN) return false;
  // a road or paved stone that actually reads as one is not sand (faint shoulders still count)
  if (W.roadAt(x, z) > 100 || W.paveAt(x, z) > 100) return false;
  return true;
}

const SANDC = ['#ead098', '#e2c284', '#f1dba8', '#d6b273', '#cfaa68'];
const SANDD = '#b8935a';
const GRAINS = ['#f2dfae', '#e8cb8e', '#dcb978', '#d2ac6b', '#c8a463'];

function sandMaterial(U) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    s.uniforms.uNight = U.night;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSandP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSandP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSandP; uniform float uNight;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 sp = vSandP * 24.0;
        float coarse = fract(sin(dot(floor(sp), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 sp2 = vSandP * 71.0;
        float fine = fract(sin(dot(floor(sp2), vec3(39.346, 11.135, 83.155))) * 24634.6345);
        float damp = smoothstep(1.05, 0.1, vSandP.y);
        diffuseColor.rgb *= mix(0.90, 1.09, coarse) * mix(0.93, 1.06, fine) * (1.0 - 0.13 * damp);
      `);
  };
  return mat;
}

// ---------------------------------------------------------------- canvas textures
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4;
  return t;
}
function makeFootTex() {
  return canvasTex(64, 96, (g, Wd, H) => {
    g.clearRect(0, 0, Wd, H);
    let seed = 9; const rnd = () => ((seed = seed * 1664525 + 1013904223 >>> 0) / 4294967296);
    const blob = (cx, cy, rx, ry, a) => {
      g.save(); g.translate(cx, cy); g.beginPath();
      for (let i = 0; i <= 16; i++) { const t = i / 16 * PI * 2, k = 1 + Math.sin(t * 3 + cx) * .07 + Math.sin(t * 5 + cy) * .05; const x = Math.cos(t) * rx * k, y = Math.sin(t) * ry * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.closePath(); g.fillStyle = `rgba(74,52,28,${a})`; g.fill(); g.restore();
    };
    // canvas top is behind the foot, bottom is ahead (toes)
    blob(Wd * .5, H * .22, Wd * .19, H * .115, .46);
    blob(Wd * .5, H * .57, Wd * .265, H * .215, .46);
    for (let i = 0; i < 4; i++) blob(Wd * (.285 + i * .145), H * (.80 - Math.abs(i - 1.5) * .03), Wd * .085, H * .062, .42);
    g.fillStyle = 'rgba(74,52,28,.2)'; g.beginPath(); g.ellipse(Wd * .5, H * .39, Wd * .135, H * .13, 0, 0, 7); g.fill();
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(40,28,14,${.04 + rnd() * .08})`; g.fillRect(rnd() * Wd, rnd() * H, 2, 2); }
  });
}
// ---------------------------------------------------------------- castle builders
function towerPiece(k, y0, r, h, c, crenels, flag, bands) {
  k.add(lathe([[r * 1.22, y0], [r * 1.08, y0 + h * .16], [r * .88, y0 + h * .78], [r * .94, y0 + h * .93], [r * 1.18, y0 + h], [r * 1.18, y0 + h + .1], [r * .74, y0 + h + .1], [r * .74, y0 + h * .72], [r * .74, y0 + h * .5], [0, y0 + h * .5]], 14), c, 0, 0, 0);
  if (bands) for (const f of [.3, .58]) {
    const rr = r * lerp(1.16, .93, f / .8) + .006;
    k.add(lathe([[rr, y0 + h * f], [rr, y0 + h * (f + .045)]], 14), SANDD, 0, 0, 0);
  }
  for (let i = 0; i < crenels; i++) {
    const a = i / crenels * 2 * PI;
    k.box(c, Math.cos(a) * r * 1.05, y0 + h + .1, Math.sin(a) * r * 1.05, r * .48, .13, r * .4, { r: [0, PI / 2 - a, 0] });
  }
  if (flag) {
    k.beam('#f2e3c0', [0, y0 + h + .1, 0], [0, y0 + h + .72, 0], .018, { n: 4 });
    k.add(box(), '#e2725b', .135, y0 + h + .6, 0, .24, .15, .025, { r: [0, 0, -.08] });
  }
}
function basePiece(k) {
  k.add(lathe([[1.46, 0], [1.36, .1], [1.08, .23], [.62, .32], [0, .34]], 24), SANDC[1], 0, 0, 0, 1, 1, 1, { dark: .14 });
  for (let i = 0; i < 8; i++) {
    const a = i * .82 + .25, rr = .92 + (i % 3) * .17;
    k.add(ball(1), SANDC[2 + i % 2], Math.cos(a) * rr, .21 + (i % 2) * .04, Math.sin(a) * rr, .19 + (i % 3) * .05, .1, .17 + (i % 2) * .05, { r: [0, a, 0] });
  }
}
function wallPiece(k, len, h, y0, c, front) {
  k.box(c, 0, y0, 0, len, h, .17);
  k.box(SANDC[3], 0, y0 - .05, 0, len + .08, .09, .27);
  const n = 5;
  for (let i = 0; i < n; i++) if (i % 2 === 0) k.box(c, -len / 2 + (i + .5) * len / n, y0 + h, 0, len / n * .66, .14, .19);
  if (front) {
    k.box(SANDD, 0, y0, .092, .26, h * .74, .04);
    k.add(orb(8), SANDD, 0, y0 + h * .74, .092, .13, .13, .03);
    k.box(SANDD, 0, y0 + h * .84, .092, .09, .08, .03);
  }
  for (let i = 0; i < 3; i++) k.box(SANDD, -len * .3 + i * len * .3, y0 + .09 + (i % 2) * .14, .091, .11, .042, .02);
}

export function makeSand(U, scene, places, opts = {}) {
  const group = new THREE.Group(); group.name = 'sand'; scene.add(group);
  buildSandGrids(); buildSeaDist();                       // pay the mask cost once, during load
  const R = W.rng(9187), pick = a => a[R() * a.length | 0];
  const mat = sandMaterial(U);
  const castles = [];
  const vTmp = new THREE.Vector3();

  // ------------------------------------------------------------ place castles on the beaches
  const spots = [];
  if (places?.spots) for (const a of Object.values(places.spots)) if (Array.isArray(a)) for (const s of a) if (s && typeof s.x === 'number') spots.push(s);
  const clusters = [[600, 705], [585, 706], [612, 704], [633, 698], [530, 728], [500, 748], [554, 420], [590, 418], [520, 404]];
  const nrm = new THREE.Vector3();
  const freeSpot = (x, z, y) => {
    if (W.matAt(x, z) !== W.BEACH) return false;
    if (y < 1.0 || y > 2.8) return false;
    if (W.waterAt(x, z) > y - .9) return false;
    if (W.riverDist(x, z) < 24 || W.roadAt(x, z) || W.paveAt?.(x, z)) return false;
    if (!W.isFree(x, z, 1.9)) return false;
    if (spots.some(s => Math.hypot(s.x - x, s.z - z) < 4.4)) return false;
    if (castles.some(c => Math.hypot(c.x - x, c.z - z) < 11)) return false;
    W.normalAt(x, z, nrm, 1.5); if (nrm.y < .93) return false;
    for (const [a, b] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) {
      if (W.waterAt(x + a, z + b) > W.heightAt(x + a, z + b) - .5) return false;
      if (W.matAt(x + a, z + b) !== W.BEACH) return false;
    }
    return true;
  };
  for (const [mx, my] of clusters) {
    if (castles.length >= 7) break;
    for (let t = 0; t < 34; t++) {
      const [x, z] = W.map(mx + (R() - .5) * 42, my + (R() - .58) * 20), y = W.heightAt(x, z);
      if (!freeSpot(x, z, y)) continue;
      addCastle(x, z, y, R() * PI * 2, .9 + R() * .24);
      break;
    }
  }

  function addCastle(x, z, y, ry, scale) {
    const root = new THREE.Group();
    root.position.set(x, y - .04, z); root.rotation.y = ry; root.scale.setScalar(scale);
    group.add(root);
    const pieces = [];
    const piece = (build, lx, lz, lry, cy, rad, rest, mass) => {
      const k = new Kit(); k.push(0, -cy, 0); build(k); k.pop();
      const m = new THREE.Mesh(k.build('x'), mat);
      m.castShadow = true; m.receiveShadow = true;
      const home = new THREE.Vector3(lx, cy, lz), homeQ = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, lry);
      m.position.copy(home); m.quaternion.copy(homeQ); root.add(m);
      pieces.push({ mesh: m, home, homeQ, rad, rest, mass, vel: new THREE.Vector3(), av: new THREE.Vector3(), settled: false, gone: false, sink: 0 });
    };
    const baseC = pick([SANDC[0], SANDC[1], SANDC[2]]);
    const towerC = pick([SANDC[0], SANDC[1], SANDC[2], SANDC[3]]);
    piece(basePiece, 0, 0, 0, .15, .62, .13, 3.0);
    piece(k => {
      towerPiece(k, .26, .36, .95, baseC, 8, true, true);
      k.box(SANDD, 0, .26, .38, .19, .3, .05);
      k.add(orb(8), SANDD, 0, .56, .38, .1, .1, .04);
    }, 0, 0, 0, .79, .52, .3, 1.7);
    const corners = [[.84, .84], [-.84, .84], [.84, -.84], [-.84, -.84]];
    corners.forEach(([cx, cz], i) => piece(k => towerPiece(k, .26, .23, .7, towerC, 6, i < 2, false), cx, cz, R() * .3, .68, .32, .24, .85));
    piece(k => wallPiece(k, 1.2, .4, .24, towerC, true), 0, .84, 0, .48, .42, .11, 1.05);
    piece(k => wallPiece(k, 1.2, .4, .24, towerC, false), 0, -.84, 0, .48, .42, .11, 1.05);
    piece(k => wallPiece(k, 1.2, .4, .24, towerC, false), -.84, 0, PI / 2, .48, .42, .11, 1.05);
    piece(k => wallPiece(k, 1.2, .4, .24, towerC, false), .84, 0, PI / 2, .48, .42, .11, 1.05);

    // bucket, spade and shells: not sand, they stay put when the castle falls
    const dk = new Kit();
    const localY = (lx, lz) => { vTmp.set(lx, 0, lz).applyAxisAngle(Y_AXIS, ry); return W.heightAt(x + vTmp.x, z + vTmp.z) - y + .02; };
    const a1 = R() * PI * 2, b1 = Math.cos(a1) * 1.95, c1 = Math.sin(a1) * 1.95, y1 = localY(b1, c1);
    dk.push(b1, y1, c1, a1 + .4);
    { const col = pick(['#4f9d8f', '#e2725b', '#f2b84b']);
      dk.add(cyl(12, 1.14), col, 0, .13, 0, .15, .26, .15, { dark: .12 });
      dk.add(cyl(12), '#3d343a', 0, .255, 0, .125, .02, .125);
      dk.add(ring(.1, 14), '#fffaf0', 0, .265, 0, .15, .15, .15, { r: [PI / 2, 0, 0] });
      dk.add(ring(.11, 12), '#dfe5ea', 0, .3, 0, .17, .17, .17, { r: [.25, 0, 0] });
      dk.pop(); }
    const a2 = a1 + 2.1 + R(), b2 = Math.cos(a2) * 1.9, c2 = Math.sin(a2) * 1.9, y2 = localY(b2, c2);
    dk.push(b2, y2 + .015, c2, a2);
    { dk.beam('#c99a66', [0, .03, -.3], [0, .03, .22], .022, { n: 6 });
      dk.add(slab(.2, .36, .07, .035, .012), pick(['#e2725b', '#5b86b8', '#f2b84b']), 0, 0, .4, 1, 1, 1, { dark: .15 });
      dk.add(box(), '#c99a66', 0, .08, -.3, .13, .05, .055);
      dk.pop(); }
    for (let i = 0; i < 3; i++) {
      const a3 = a1 + .8 + i * .5, b3 = Math.cos(a3) * 1.7, c3 = Math.sin(a3) * 1.7;
      dk.add(ball(1), pick(['#fff2e2', '#f6d7c8', '#efe0c8']), b3, localY(b3, c3) + .02, c3, .07, .035, .09, { r: [0, a3, 0] });
    }
    root.add(mesh(dk, U));

    const c = {
      x, y, z, ry, scale, r: 1.15 * scale, root, pieces, broken: false, t: 0,
      rebuildIn: (opts.rebuild ?? 48) + R() * 30, grow: 1,
    };
    castles.push(c);
    W.reserve(x, z, 2.2, 0);
    return c;
  }

  // ------------------------------------------------------------ grain pool
  const GN = 640, hide = new THREE.Matrix4().makeScale(0, 0, 0);
  const grainGeo = new THREE.IcosahedronGeometry(1, 0);
  const grainMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const grains = new THREE.InstancedMesh(grainGeo, grainMat, GN);
  grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grains.frustumCulled = false; grains.castShadow = false; grains.receiveShadow = false;
  const col = new THREE.Color();
  for (let i = 0; i < GN; i++) { col.set(GRAINS[i % GRAINS.length]); grains.setColorAt(i, col); grains.setMatrixAt(i, hide); }
  grains.instanceColor.needsUpdate = true; grains.instanceMatrix.needsUpdate = true;
  group.add(grains);
  const gPool = [], gM = new THREE.Matrix4(), gQ = new THREE.Quaternion(), gE = new THREE.Euler(), gP = new THREE.Vector3(), gS = new THREE.Vector3();
  let gNext = 0;
  for (let i = 0; i < GN; i++) gPool.push({ i, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: .04, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0 });
  function emitGrain(x, y, z, vx, vy, vz, size, life) {
    const g = gPool[gNext]; gNext = (gNext + 1) % GN;
    g.life = life; g.x = x; g.y = y; g.z = z; g.vx = vx; g.vy = vy; g.vz = vz; g.size = size;
    g.rx = R() * 6; g.ry = R() * 6; g.rz = R() * 6;
    g.sx = (R() - .5) * 9; g.sy = (R() - .5) * 9; g.sz = (R() - .5) * 9;
    return g;
  }
  function emitBurst(x, y, z, dirx, dirz, power, n) {
    for (let i = 0; i < n; i++) {
      const a = R() * PI * 2, r = Math.sqrt(R()) * 1.1, rr = .5 + R() * 1.6;
      emitGrain(x + Math.cos(a) * r * .8, y + R() * .5, z + Math.sin(a) * r * .8,
        Math.cos(a) * rr + dirx * power * (1.5 + R() * 2.2), 1.2 + R() * 2.8 + power * .8, Math.sin(a) * rr + dirz * power * (1.5 + R() * 2.2),
        .022 + R() * .045, 1.4 + R() * 1.9);
    }
  }

  // ------------------------------------------------------------ footprints and tyre tracks
  const NF = 720;
  const footTex = makeFootTex();
  const decalMat = map => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-PI / 2);
  const footprints = new THREE.InstancedMesh(plane, decalMat(footTex), NF);
  for (const im of [footprints]) { im.frustumCulled = false; im.renderOrder = 2; im.castShadow = false; im.receiveShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < im.count; i++) im.setMatrixAt(i, hide); group.add(im); }
  const footIdx = { i: -1, dirty: false };
  const pM = new THREE.Matrix4(), pQ = new THREE.Quaternion(), pPos = new THREE.Vector3(), pScl = new THREE.Vector3(), pFwd = new THREE.Vector3(), pRight = new THREE.Vector3(), pN = new THREE.Vector3();

  function stampDecal(inst, idx, x, z, dx, dz, width, length, yOff, sideOff = 0, lift = 0) {
    W.normalAt(x, z, pN, 1.2);
    const l = Math.hypot(dx, dz); if (l < 1e-5) return;
    pFwd.set(dx / l, 0, dz / l);
    pFwd.addScaledVector(pN, -pFwd.dot(pN));
    if (pFwd.lengthSq() < 1e-4) return;
    pFwd.normalize();
    pRight.crossVectors(pN, pFwd).normalize();
    const px = x + pRight.x * sideOff, pz = z + pRight.z * sideOff;
    const py = W.heightAt(px, pz) + yOff + lift * .001;
    if (W.waterAt(px, pz) > py - .01) return;
    pM.makeBasis(pRight, pN, pFwd); pQ.setFromRotationMatrix(pM);
    pM.compose(pPos.set(px, py, pz), pQ, pScl.set(width, 1, length));
    idx.i = (idx.i + 1) % inst.count; inst.setMatrixAt(idx.i, pM); idx.dirty = true;
  }

  // Tyre marks: one ribbon per wheel, all in one mesh. Each wheel stretches its newest piece to the
  // spot it touches now, so the mark never trails behind. When all NT pieces are used, the oldest go.
  const NT = opts.marks ?? 16000, PIECE = 1, TOUCH = .1, TIRE_W = .30;
  // Six cross-section samples form one shallow pressed groove with soft raised shoulders.
  // Each vertex carries its own normal (ground tilt plus the groove's cross slope) and a
  // packed-centre / raised-shoulder colour, so the light reads the shape instead of a painted stripe.
  const tirePos = new THREE.BufferAttribute(new Float32Array(NT * 36), 3).setUsage(THREE.DynamicDrawUsage);
  const tireNor = new THREE.BufferAttribute(new Float32Array(NT * 36), 3).setUsage(THREE.DynamicDrawUsage);
  const tireCol = new THREE.BufferAttribute(new Float32Array(NT * 36), 3).setUsage(THREE.StaticDrawUsage);
  const tireGeo = new THREE.BufferGeometry(); tireGeo.setAttribute('position', tirePos); tireGeo.setAttribute('normal', tireNor); tireGeo.setAttribute('color', tireCol);
  { const ix = new Uint32Array(NT * 30); for (let i = 0; i < NT; i++) { const a = []; for (let j = 0; j < 5; j++) a.push(j, j + 1, j + 7, j, j + 7, j + 6); ix.set(a.map(k => i * 12 + k), i * 30); } tireGeo.setIndex(new THREE.BufferAttribute(ix, 1)); tireGeo.setDrawRange(0, 0); }
  const tireMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .97, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const tires = new THREE.Mesh(tireGeo, tireMat); tires.frustumCulled = false; tires.renderOrder = 2; tires.receiveShadow = true; group.add(tires);
  let tireN = 0;                                              // pieces laid so far, ever
  const markY = (x, z) => W.heightAt(x, z);
  const profile = [-TIRE_W / 2, -TIRE_W * .36, -TIRE_W * .18, TIRE_W * .18, TIRE_W * .36, TIRE_W / 2];
  const relief = [.002, .016, .006, .006, .016, .002];
  const slope = [.34, .045, -.05, .05, -.045, -.34];           // dr/ds at each sample, for the lighting
  const profCol = [[.78, .70, .55], [.86, .78, .61], [.56, .46, .33], [.56, .46, .33], [.86, .78, .61], [.78, .70, .55]];
  { const c = new THREE.Color(); for (let i = 0; i < NT; i++) for (let e = 0; e < 2; e++) for (let j = 0; j < 6; j++) { c.setRGB(profCol[j][0], profCol[j][1], profCol[j][2], THREE.SRGBColorSpace); tireCol.setXYZ(i * 12 + e * 6 + j, c.r, c.g, c.b); } tireCol.needsUpdate = true; }
  const gN = new THREE.Vector3();
  function edge(piece, end, x, z, ux, uz) {
    const base = (piece % NT) * 12 + end * 6;
    for (let j = 0; j < 6; j++) {
      const px = x + uz * profile[j], pz = z - ux * profile[j], i = base + j;
      tirePos.setXYZ(i, px, markY(px, pz) + relief[j], pz);
      W.normalAt(px, pz, gN, 1.2);
      const tilt = slope[j];
      tireNor.setXYZ(i, gN.x - uz * tilt, gN.y, gN.z + ux * tilt);
      const nl = Math.hypot(tireNor.getX(i), tireNor.getY(i), tireNor.getZ(i)) || 1;
      tireNor.setXYZ(i, tireNor.getX(i) / nl, tireNor.getY(i) / nl, tireNor.getZ(i) / nl);
    }
  }
  function layTo(m, x, z) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
    if (d < .01) return;
    const ux = dx / d, uz = dz / d;
    if (m.piece >= 0 && tireN - m.piece > NT - 8) m.piece = -1;             // parked so long that the piece was reused
    // carry on with the piece while it is short and straight, else start the next one where it ended
    if (m.piece < 0 || m.len + d > PIECE || m.ux * ux + m.uz * uz < .9995) {
      m.len = 0; m.piece = tireN++;
      edge(m.piece, 0, m.x, m.z, ux, uz);
      tireGeo.setDrawRange(0, Math.min(tireN, NT) * 30);
    }
    m.ux = ux; m.uz = uz; m.len += d; m.x = x; m.z = z;
    edge(m.piece, 1, x, z, ux, uz);
    const at = m.piece % NT;
    tirePos.addUpdateRange(at * 36, 36); tireNor.addUpdateRange(at * 36, 36); tirePos.needsUpdate = tireNor.needsUpdate = true;
  }
  const hub = new THREE.Vector3();
  // Returns how many wheels are on the sand.
  function trackWheels(v, st) {
    const at = v.tire.at; let down = 0;
    st.marks ??= at.map(() => ({ on: false, piece: -1, x: 0, z: 0, ux: 0, uz: 0, len: 0 }));
    for (let i = 0; i < at.length; i++) {
      const m = st.marks[i]; hub.set(at[i][0], 0, at[i][1]).applyQuaternion(v.g.quaternion).add(v.g.position);
      const { x, y, z } = hub, h = W.heightAt(x, z);
      const on = y - h < TOUCH && isSand(x, z) && W.waterAt(x, z) < h - .03;
      if (!on) { m.on = false; continue; }
      down++;
      if (!m.on) { m.on = true; m.piece = -1; m.x = x; m.z = z; continue; }
      const n = Math.ceil(Math.hypot(x - m.x, z - m.z) / PIECE), x0 = m.x, z0 = m.z;
      for (let j = 1; j <= n; j++) layTo(m, lerp(x0, x, j / n), lerp(z0, z, j / n));
    }
    return down;
  }

  const walks = new Map();
  function trackWalker(key, x, z, dirx, dirz, moving, step, sc, off, spray) {
    let st = walks.get(key);
    if (!st) { st = { x, z, acc: 0, side: 1, init: false }; walks.set(key, st); }
    if (!moving) { st.init = false; return; }
    if (!st.init) { st.init = true; st.x = x; st.z = z; st.acc = step * .55; }
    const dx = x - st.x, dz = z - st.z, moved = Math.hypot(dx, dz);
    if (moved > 4.5) { st.x = x; st.z = z; st.acc = 0; return; }
    if (moved > 1e-5) {
      const ux = dx / moved, uz = dz / moved;
      st.acc += moved;
      while (st.acc >= step) {
        st.acc -= step;
        const t = clamp(1 - st.acc / moved, 0, 1), ix = st.x + dx * t, iz = st.z + dz * t;
        if (isSand(ix, iz)) {
          if (W.heightAt(ix, iz) > W.waterAt(ix, iz) - .05) {
            st.side = -st.side;
            stampDecal(footprints, footIdx, ix, iz, ux, uz, .2 * sc, .32 * sc, .045, st.side * off, 1);
            if (spray) {
              const py = W.heightAt(ix, iz) + .06;
              for (let i = 0; i < 2; i++) emitGrain(ix + (R() - .5) * .2, py, iz + (R() - .5) * .2,
                -ux * (.6 + R() * 1.1) + (R() - .5) * .7, .6 + R() * 1.1, -uz * (.6 + R() * 1.1) + (R() - .5) * .7,
                .018 + R() * .026, .7 + R() * .8);
            }
          }
        }
      }
      st.x = x; st.z = z;
    } else if (!isSand(x, z)) { st.acc = Math.min(st.acc, step * .3); }
  }

  const vStates = new Map();
  const fwdV = new THREE.Vector3(), rightV = new THREE.Vector3(), upV = new THREE.Vector3(0, 1, 0);
  const vSet = new Set();
  function castCastle(cx, cz, cy, dirx, dirz, power, onFoot) {
    for (const c of castles) {
      if (c.broken) continue;
      if (Math.abs(cy - c.y) > 2.4) continue;
      const dx = cx - c.x, dz = cz - c.z, d = Math.hypot(dx, dz), lim = c.r + (onFoot ? .4 : .95);
      if (d < lim && d > 1e-4) { shatter(c, d < 1e-4 ? dirx : (dx / d * .35 + dirx), d < 1e-4 ? dirz : (dz / d * .35 + dirz), power); return true; }
    }
    return false;
  }
  function vehicleHit(v, x, z, y, ux, uz, speed, bike) {
    const reach = bike ? .5 : 1.85;
    for (const c of castles) {
      if (c.broken || Math.abs(y - c.y) > 2.6) continue;
      const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), lim = c.r + reach * c.scale + .15;
      if (d < lim) {
        if (speed > 1.7) shatter(c, ux || (dx / (d || 1)), uz || (dz / (d || 1)), clamp(.55 + speed / 17, .65, 1.65));
        return;
      }
    }
  }

  function shatter(c, dirx, dirz, power) {
    if (c.broken) return;
    c.broken = true; c.t = 0; c.grow = 1;
    const L = Math.hypot(dirx, dirz) || 1; dirx /= L; dirz /= L;
    c.root.updateMatrixWorld(true);
    const rq = new THREE.Quaternion().copy(rootQuat(c));
    for (const pc of c.pieces) {
      const wp = pc.home.clone().applyMatrix4(c.root.matrixWorld);
      group.add(pc.mesh);
      pc.mesh.position.copy(wp);
      pc.mesh.quaternion.copy(rq).multiply(pc.homeQ);
      pc.mesh.scale.setScalar(1);
      pc.mesh.visible = true;
      pc.settled = false; pc.gone = false; pc.sink = 0;
      const rx = wp.x - c.x, rz = wp.z - c.z, rl = Math.hypot(rx, rz) || 1;
      const k = (.75 + .75 / Math.max(.7, pc.mass)) * (.55 + power * .7);
      pc.vel.set(
        rx / rl * 1.2 * k + dirx * (1.5 + 1.5 * R()) * power + (R() - .5) * .8,
        (1.0 + 1.8 * R()) * k + power * .45,
        rz / rl * 1.2 * k + dirz * (1.5 + 1.5 * R()) * power + (R() - .5) * .8);
      pc.av.set((R() - .5) * 10, (R() - .5) * 5, (R() - .5) * 10).multiplyScalar(.45 + power * .55);
    }
    emitBurst(c.x, c.y + .4, c.z, dirx, dirz, power, 95);
    c.root.visible = false;
    api.onBreak?.(c);
  }
  const rqTmp = new THREE.Quaternion(); const rootQuat = c => rqTmp.setFromAxisAngle(Y_AXIS, c.ry);

  // ------------------------------------------------------------ per-frame
  const nrmP = new THREE.Vector3(), qSpin = new THREE.Quaternion(), axis = new THREE.Vector3(), gTmp = new THREE.Vector3();
  const api = { group, tires, get marks() { return tireN; }, maxMarks: NT, castles, update, onBreak: null, isSand };
  let prevAir = 0;
  function update(dt, now, ctx = {}) {
    const me = ctx.me, life = ctx.life;
    const safeDt = Math.max(0, Math.min(dt, .05));
    // ---- sand castle physics and rebuilds
    for (const c of castles) {
      if (!c.broken) {
        if (c.grow < 1) {
          c.grow = Math.min(1, c.grow + safeDt / .9);
          const e = 1 - Math.pow(1 - c.grow, 3);
          c.root.scale.setScalar(c.scale * Math.max(.015, e));
          if (c.grow >= 1) c.root.scale.setScalar(c.scale);
        }
        continue;
      }
      c.t += safeDt;
      for (const pc of c.pieces) {
        if (pc.gone) continue;
        const m = pc.mesh, p = m.position;
        if (pc.settled) continue;
        if (safeDt > 0) {
          pc.vel.y -= 15 * safeDt;
          // wind & grain drift
          pc.vel.x += Math.sin(now * .7 + c.x * .13) * .32 * safeDt;
          pc.vel.z += Math.cos(now * .55 + c.z * .11) * .24 * safeDt;
          p.addScaledVector(pc.vel, safeDt);
          const al = pc.av.length() * safeDt;
          if (al > 1e-5) { axis.copy(pc.av).normalize(); qSpin.setFromAxisAngle(axis, al); m.quaternion.premultiply(qSpin); }
        }
        const gy = W.heightAt(p.x, p.z), wl = W.waterAt(p.x, p.z);
        if (wl > -90 && gy < wl - .2) {
          // washed into the sea: the sand settles and dissolves
          pc.sink += safeDt;
          pc.vel.multiplyScalar(Math.exp(-3 * safeDt)); pc.av.multiplyScalar(Math.exp(-2 * safeDt));
          m.scale.setScalar(Math.max(0, 1 - pc.sink * 1.15));
          if (pc.sink > .9) { pc.gone = true; m.visible = false; }
          if (p.y < gy + pc.rest) { p.y = gy + pc.rest; pc.vel.y = Math.max(0, pc.vel.y); }
          continue;
        }
        m.scale.setScalar(1);
        const floor = gy + pc.rest;
        if (p.y <= floor) {
          p.y = floor;
          W.normalAt(p.x, p.z, nrmP, 1.2);
          const vn = pc.vel.dot(nrmP);
          if (vn < 0) pc.vel.addScaledVector(nrmP, -vn * 1.16);
          const damp = Math.exp(-2.8 * safeDt);
          pc.vel.x *= damp; pc.vel.z *= damp;
          // a rolling sandcastle piece does not stop dead on a slope: it creeps downhill
          const hs = Math.hypot(pc.vel.x, pc.vel.z);
          if (hs > .18 || nrmP.y < .93) {
            pc.vel.x += nrmP.x * 8.5 * safeDt;
            pc.vel.z += nrmP.z * 8.5 * safeDt;
          }
          // rolling follows the ground, angular velocity from cross(v, n) / r
          const ax = pc.vel.y * nrmP.z - pc.vel.z * nrmP.y, az = pc.vel.x * nrmP.y - pc.vel.y * nrmP.x;
          pc.av.x += ax * safeDt / pc.rad * .72;
          pc.av.z += az * safeDt / pc.rad * .72;
          pc.av.y *= Math.exp(-3.5 * safeDt);
          pc.av.x *= Math.exp(-1.4 * safeDt); pc.av.z *= Math.exp(-1.4 * safeDt);
          const sp2 = pc.vel.x * pc.vel.x + pc.vel.z * pc.vel.z;
          const settleV = Math.max(.16, 8.5 * Math.hypot(nrmP.x, nrmP.z) / 2.8 * 1.1);
          if (sp2 < settleV * settleV && nrmP.y > .94 && pc.av.lengthSq() < .06) {
            pc.settled = true; pc.vel.set(0, 0, 0); pc.av.set(0, 0, 0);
          }
        } else if (safeDt > 0) {
          pc.av.multiplyScalar(Math.exp(-.18 * safeDt));
          pc.vel.x *= Math.exp(-.06 * safeDt); pc.vel.z *= Math.exp(-.06 * safeDt);
        }
      }
      // rebuild once nobody is looking
      if (c.t > c.rebuildIn) {
        const mx = me ? me.pos.x : c.x, mz = me ? me.pos.z : c.z;
        let near = Math.hypot(mx - c.x, mz - c.z) < 24;
        if (!near) for (const v of vSet) if (Math.hypot(v.g.position.x - c.x, v.g.position.z - c.z) < 18) { near = true; break; }
        if (!near) {
          c.broken = false; c.t = 0; c.grow = 0;
          for (const pc of c.pieces) {
            c.root.add(pc.mesh);
            pc.mesh.position.copy(pc.home); pc.mesh.quaternion.copy(pc.homeQ); pc.mesh.scale.setScalar(1);
            pc.mesh.visible = true; pc.settled = false; pc.gone = false; pc.sink = 0; pc.vel.set(0, 0, 0); pc.av.set(0, 0, 0);
          }
          c.rebuildIn = (opts.rebuild ?? 48) + R() * 30;
          c.root.visible = true; c.root.scale.setScalar(.015);
        }
      }
    }

    // ---- people and vehicles: triggers, track marks and spray
    const activeVehicles = [];
    if (ctx.vehicles) for (const v of ctx.vehicles) activeVehicles.push(v);
    if (life?.traffic) for (const t of life.traffic) if (t?.v) activeVehicles.push(t.v);
    if (me?.ride && !activeVehicles.includes(me.ride)) activeVehicles.push(me.ride);
    vSet.clear();

    if (safeDt > 0) {
      for (const v of activeVehicles) {
        if (!v?.g || v.type === 'boat') continue;
        vSet.add(v);
        const p = v.g.position;
        let st = vStates.get(v);
        if (!st) { st = { x: p.x, z: p.z }; vStates.set(v, st); continue; }
        const dx = p.x - st.x, dz = p.z - st.z, moved = Math.hypot(dx, dz);
        if (moved > 160 * safeDt + 1.5) { st.x = p.x; st.z = p.z; st.marks = null; continue; }     // it was moved, not driven
        if (moved < .002) continue;
        const speed = moved / safeDt, ux = dx / moved, uz = dz / moved, bike = v.type === 'bike';
        const onS = isSand(p.x, p.z) && p.y - W.heightAt(p.x, p.z) < 1.2;
        const nearCastle = castles.some(c => !c.broken && Math.hypot(p.x - c.x, p.z - c.z) < c.r * c.scale + 3.2);
        if ((onS || nearCastle) && speed > 1.7) vehicleHit(v, p.x, p.z, p.y, ux, uz, speed, bike);
        const sandTravel = trackWheels(v, st) > 0;
        if (sandTravel && speed > 2.2) {
          v.g.quaternion ? fwdV.set(0, 0, 1).applyQuaternion(v.g.quaternion) : fwdV.set(ux, 0, uz);
          fwdV.y = 0; if (fwdV.lengthSq() < 1e-4) fwdV.set(ux, 0, uz); fwdV.normalize();
          rightV.set(fwdV.z, 0, -fwdV.x);
          // how sideways the car is sliding: sand sprays hardest while drifting
          const slip = Math.min(1, Math.abs(rightV.x * ux + rightV.z * uz));
          const drift = slip > .28 ? (slip - .28) * 1.6 : 0;
          st.spray = (st.spray || 0) + speed * safeDt * (bike ? .9 : .42) * (1 + drift * 2.4);
          while (st.spray >= 1) {
            st.spray -= 1;
            const side = R() < .5 ? -1 : 1, driftOut = drift * (R() < .5 ? -1 : 1) * .9;
            const hw = bike ? .05 : .8 + drift * .35, back = (bike ? .55 : 1.35) + R() * .3;
            const gx = p.x - fwdV.x * back + (rightV.x * side + driftOut) * hw, gz = p.z - fwdV.z * back + (rightV.z * side + driftOut) * hw;
            emitGrain(gx + (R() - .5) * (.15 + drift * .3), W.heightAt(gx, gz) + .08, gz + (R() - .5) * (.15 + drift * .3),
              -fwdV.x * speed * (.12 + R() * .16) + (R() - .5) * (.9 + drift * 1.6), .7 + R() * (1.1 + speed * .03) + drift * .5, -fwdV.z * speed * (.12 + R() * .16) + (R() - .5) * (.9 + drift * 1.6),
              .02 + R() * (.034 + drift * .02), .8 + R() * (1.1 + drift * .5));
          }
        } else st.spray = 0;
        st.x = p.x; st.z = p.z;
      }

      // player on foot
      if (me && !me.ride && me.mode !== 'fly') {
        const pos = me.pos, onFoot = (me.act === 'walk' || me.act === 'run') && me.air < .15;
        const speed = Math.hypot(me.vel.x, me.vel.z);
        const moving = onFoot && speed > .35;
        trackWalker('me', pos.x, pos.z, me.vel.x, me.vel.z, moving, .6, 1, .115, me.act === 'run');
        const landed = me.air < .1 && prevAir > .22;
        if (moving || landed) {
          // hop or slam on the sand: a little puff
          if (landed && isSand(pos.x, pos.z)) {
            for (let i = 0; i < 7; i++) { const a = R() * PI * 2, r = .45 + R() * .5; emitGrain(pos.x + Math.cos(a) * r * .4, W.heightAt(pos.x, pos.z) + .05, pos.z + Math.sin(a) * r * .4, Math.cos(a) * r * 2.2, .7 + R() * 1.2, Math.sin(a) * r * 2.2, .02 + R() * .03, .6 + R() * .7); }
            const dirL = Math.hypot(me.vel.x, me.vel.z) || 1;
            castCastle(pos.x, pos.z, pos.y, me.vel.x / dirL, me.vel.z / dirL, .8, true);
          } else if (moving) {
            castCastle(pos.x, pos.z, pos.y, me.vel.x / (speed || 1), me.vel.z / (speed || 1), .55 + clamp(speed / 10.5, 0, 1) * .6, true);
          }
        }
      } else if (me) { trackWalker('me', me.pos.x, me.pos.z, 0, 0, false, .6, 1, .115, false); }
      prevAir = me ? me.air : 0;

      // residents and other people
      if (life?.list) {
        for (const p of life.list) {
          const act = p.act, moving = !p.hidden && (act === 'walk' || act === 'run');
          trackWalker(p.i, p.x, p.z, Math.sin(p.ry), Math.cos(p.ry), moving, .68, p.size || 1, .095, false);
        }
      }
    }

    if (footIdx.dirty) { footprints.instanceMatrix.needsUpdate = true; footIdx.dirty = false; }

    // ---- grains
    let gDirty = false;
    for (const g of gPool) {
      if (g.life <= 0) continue;
      g.life -= safeDt;
      if (safeDt > 0) {
        g.vy -= 14 * safeDt;
        g.x += g.vx * safeDt; g.y += g.vy * safeDt; g.z += g.vz * safeDt;
        g.rx += g.sx * safeDt; g.ry += g.sy * safeDt; g.rz += g.sz * safeDt;
        const gy = W.heightAt(g.x, g.z);
        if (g.y < gy + .015) {
          g.y = gy + .015;
          if (g.vy < 0) g.vy *= -.22;
          g.vx *= .5; g.vz *= .5;
          g.vx += Math.sin(now * .8 + g.z * .2) * .12 * safeDt;
          g.vz += Math.cos(now * .6 + g.x * .17) * .09 * safeDt;
          g.sx *= .6; g.sy *= .6; g.sz *= .6;
        }
        if (W.waterAt(g.x, g.z) > g.y) g.life = 0;
      }
      if (g.life <= 0) { grains.setMatrixAt(g.i, hide); gDirty = true; continue; }
      const s = g.size * Math.min(1, g.life / .3);
      gM.compose(gP.set(g.x, g.y, g.z), gQ.setFromEuler(gE.set(g.rx, g.ry, g.rz)), gS.set(s, s, s));
      grains.setMatrixAt(g.i, gM); gDirty = true;
    }
    if (gDirty) grains.instanceMatrix.needsUpdate = true;
  }

  return api;
}
