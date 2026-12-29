import * as THREE from 'three';
import { noise, fbm, ridged, lerp, clamp, smooth } from './noise.js';
import { ISLAND, BAY, CHANNEL, LAKE, DESERT, FOREST, GROTTO, MOUNTAINS, PADS, RIVER, STREAM, PATHS } from './layout.js';

export const CELL = 6, N = 381, HALF = ((N - 1) * CELL) / 2;
export const heights = new Float32Array(N * N);
const waterLevel = new Float32Array(N * N);           // surface of any water above this point
export const pathDist = new Float32Array(N * N).fill(999);
export const riverDist = new Float32Array(N * N).fill(999);
export const decks = [];                              // bridges and piers you can walk on
const gx = (i) => i * CELL - HALF;

const wobble = (x, z) => noise(x * 0.004, z * 0.004) * 60 + noise(x * 0.016, z * 0.016) * 16;
export const coast = (x, z) =>
  Math.hypot((x + wobble(x, z)) / ISLAND.rx, (z + wobble(z + 500, x)) / ISLAND.rz);
export const bayDistance = (x, z) =>
  (Math.hypot((x - BAY.x) / BAY.rx, (z - BAY.z) / BAY.rz) - 1) * 215 + noise(x * 0.012, z * 0.012) * 16;
const desertWeight = (x, z) =>
  1 - smooth(0.72, 1.05, Math.hypot(x - DESERT.x, z - DESERT.z) / DESERT.r + noise(x * 0.01, z * 0.01) * 0.12);

// Where the cliff meets the sea, west side: the mouth of the Blue Grotto
let mouth = -1100;
while (coast(mouth, GROTTO.z) > 0.985) mouth += 2;
export const grottoMouth = mouth;

function baseHeight(x, z) {
  const e = coast(x, z);
  let h = 16 + fbm(x * 0.0035, z * 0.0035, 3) * 22;

  // A wall of high ground runs all the way around the coast
  h += (52 + noise(x * 0.006 + 9, z * 0.006) * 34) * smooth(0.6, 0.88, e);

  for (const m of MOUNTAINS) {
    const d = Math.hypot(x - m.x, z - m.z) / m.r;
    if (d < 1) h += m.h * Math.pow(1 - d, 1.45) * (0.72 + 0.42 * ridged(x * 0.006, z * 0.006, 4));
  }

  const dw = desertWeight(x, z);
  if (dw > 0) {
    let s = DESERT.level + Math.abs(Math.sin(x * 0.028 + z * 0.012 + noise(x * 0.01, z * 0.01) * 2.2)) * 7;
    for (const [mx, mz, mr, mh] of [[690, -345, 42, 44], [600, -400, 30, 32], [742, -245, 24, 26]]) {
      const d = Math.hypot(x - mx, z - mz) + noise(x * 0.05, z * 0.05) * 9;
      s += mh * (1 - smooth(mr - 9, mr, d)) * 0.62 + mh * (1 - smooth(mr * 0.62, mr * 0.62 + 8, d)) * 0.38;
    }
    h = lerp(h, s, dw);
  }

  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + p.blend) h = lerp(h, p.h + (p.tilt ? (p.z - z) * p.tilt : 0), 1 - smooth(p.r, p.r + p.blend, d));
  }

  // Cliff that carries the waterfall
  const S = STREAM.points, lip = S[S.length - 1], prev = S[S.length - 2];
  const len = Math.hypot(lip[0] - prev[0], lip[1] - prev[1]);
  const dx = (lip[0] - prev[0]) / len, dz = (lip[1] - prev[1]) / len;
  const along = (x - lip[0]) * dx + (z - lip[1]) * dz;
  const side = Math.abs((x - lip[0]) * dz - (z - lip[1]) * dx);

  const ld = Math.hypot(x - LAKE.x, z - LAKE.z) + noise(x * 0.02, z * 0.02) * 12;
  if (ld < LAKE.r + 90) {
    const shore = ld < LAKE.r ? LAKE.level - 9 * smooth(LAKE.r, LAKE.r - 40, ld) - (LAKE.r - ld) * 0.03 : LAKE.level + (ld - LAKE.r) * 0.06;
    h = lerp(h, shore, 1 - smooth(LAKE.r + 22, LAKE.r + 90, ld));
  }
  const bench = (1 - smooth(-4, 7, along + noise(x * 0.04, z * 0.04) * 4)) * (1 - smooth(55, 135, side)) * (1 - smooth(140, 230, -along));
  if (bench > 0) h = lerp(h, Math.max(h, STREAM.lip + 3 + noise(x * 0.03, z * 0.03) * 7), bench);

  // The hidden bay and its beaches
  const b = bayDistance(x, z);
  if (b < 130) {
    const t = b < 0 ? Math.max(-13, b * 0.17) : b * 0.075;
    h = lerp(h, t, 1 - smooth(42, 130, b));
  }
  if (z > 420) {
    const c = Math.abs(x - (CHANNEL.x + (z - CHANNEL.z) * CHANNEL.slope)) - CHANNEL.half + noise(x * 0.03, z * 0.03) * 7;
    h = lerp(h, Math.min(h, -12), 1 - smooth(0, 20, c));
  }

  // Blue Grotto: a slot in the western cliff, roofed over by rock (see places.js)
  const gd = Math.abs(z - GROTTO.z);
  if (x < mouth + 190 && gd < 110) {
    const k = (1 - smooth(45, 110, gd)) * (1 - smooth(110, 190, x - mouth));
    h = lerp(h, GROTTO.level + noise(x * 0.05, z * 0.05) * 4, k);
  }

  h = lerp(h, -26, smooth(0.965, 1.005, e));
  if (x < mouth + 84 && gd < 34) {
    const inside = Math.max(gd - 9, x - mouth - 58);
    const chamber = Math.hypot(x - mouth - 52, z - GROTTO.z) - 19;
    h = lerp(h, Math.min(h, -5), 1 - smooth(0, 9, Math.min(inside, chamber)));
  }
  return h;
}

function nearest(points, x, z) {
  let best = 1e9, t = 0, total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const vx = bx - ax, vz = bz - az, L = Math.hypot(vx, vz);
    const k = clamp(((x - ax) * vx + (z - az) * vz) / (L * L), 0, 1);
    const d = Math.hypot(x - ax - vx * k, z - az - vz * k);
    if (d < best) { best = d; t = total + k * L; }
    total += L;
  }
  return [best, t / total];
}

export function spline(pts, step) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
  return c.getSpacedPoints(Math.max(2, Math.round(c.getLength() / step))).map((p) => [p.x, p.z]);
}

export const riverLine = spline(RIVER, 5);
export const streamLine = spline(STREAM.points, 5);
export const riverSurface = (t) => lerp(LAKE.level - 0.2, 0.05, smooth(0.02, 0.93, t));
export const streamSurface = (t) => lerp(STREAM.top, STREAM.lip, t);

export function sample(x, z) {
  const fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
  const b = heights[k + 1], c = heights[k + N];
  if (u + v < 1) { const a = heights[k]; return a + (b - a) * u + (c - a) * v; }
  const d = heights[k + N + 1];
  return d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
const pick = (arr, x, z) =>
  arr[clamp(Math.round((z + HALF) / CELL), 0, N - 1) * N + clamp(Math.round((x + HALF) / CELL), 0, N - 1)];
export const waterAt = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) > HALF ? 0 : pick(waterLevel, x, z));
export const pathAt = (x, z) => pick(pathDist, x, z);
export const riverAt = (x, z) => pick(riverDist, x, z);

export function deckAt(x, z, y = 1e9) {
  let best = -1e9;
  for (const d of decks) {
    const vx = d.b[0] - d.a[0], vz = d.b[1] - d.a[1], L = Math.hypot(vx, vz);
    const t = ((x - d.a[0]) * vx + (z - d.a[1]) * vz) / (L * L);
    const s = Math.abs((x - d.a[0]) * vz - (z - d.a[1]) * vx) / L;
    if (t < 0 || t > 1 || s > d.w / 2) continue;
    const h = lerp(d.ya, d.yb, t) + (d.arch || 0) * Math.sin(Math.PI * t);
    if (h <= y + 1.2 && h > best) best = h;
  }
  return best;
}
export const groundAt = (x, z, y) => Math.max(sample(x, z), deckAt(x, z, y));
export const slopeAt = (x, z) => Math.hypot(sample(x + 3, z) - sample(x - 3, z), sample(x, z + 3) - sample(x, z - 3)) / 6;

export const pathLines = PATHS.map((p) => spline(p.pts, 3));

export function generate() {
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = baseHeight(gx(i), gx(j));

  const stampWater = (line, surf, half, isLip) => {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = gx(i), z = gx(j), k = j * N + i;
      if (x < -420 || x > -80 || z < -420 || z > 360) continue;
      const [d, t] = nearest(line, x, z);
      if (d > 60 || (isLip && t >= 1 && d > 2)) continue;
      const s = surf(t);
      const bed = d < half ? s - 2.4 : lerp(s - 2.4, s + 1.4, smooth(half, half + 7, d));
      heights[k] = Math.min(lerp(bed, heights[k], smooth(half + 7, half + 42, d)), d < half ? s - 1.6 : 1e9);
      riverDist[k] = Math.min(riverDist[k], d);
      if (d < half + 6) waterLevel[k] = s;
    }
  };
  stampWater(streamLine, streamSurface, 5, true);
  stampWater(riverLine, riverSurface, 7, false);

  // Smooth every path so that it climbs evenly, then press it into the ground
  const near = new Float32Array(N * N).fill(1e9), level = new Float32Array(N * N);
  for (const line of pathLines) {
    let prof = line.map(([x, z]) => sample(x, z));
    line.forEach(([x, z], i) => { if (riverAt(x, z) < 16) prof[i] = NaN; });
    for (let i = 0; i < prof.length; i++) if (Number.isNaN(prof[i])) {
      let e = i; while (Number.isNaN(prof[e])) e++;
      const a = prof[i - 1], b = prof[e];
      for (let q = i; q < e; q++) prof[q] = lerp(a, b, (q - i + 1) / (e - i + 1));
    }
    for (let pass = 0; pass < 60; pass++)
      prof = prof.map((v, i) => (i && i < prof.length - 1 ? (prof[i - 1] + v * 2 + prof[i + 1]) / 4 : v));
    line.forEach(([x, z], q) => {
      const ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL);
      for (let j = cj - 4; j <= cj + 4; j++) for (let i = ci - 4; i <= ci + 4; i++) {
        const d = Math.hypot(gx(i) - x, gx(j) - z), k = j * N + i;
        if (d < near[k]) { near[k] = d; level[k] = prof[q]; }
      }
    });
  }
  for (let k = 0; k < N * N; k++) {
    pathDist[k] = Math.min(999, near[k]);
    if (near[k] > 24) continue;
    const w = (1 - smooth(6, 22, near[k])) * smooth(12, 17, riverDist[k]);
    heights[k] = lerp(heights[k], level[k], w);
  }

  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++)
    if (Math.hypot(gx(i) - LAKE.x, gx(j) - LAKE.z) < LAKE.r + 14) waterLevel[j * N + i] = LAKE.level;

  // Bridges wherever a path crosses the river
  for (const line of pathLines) {
    let start = -1;
    line.forEach(([x, z], i) => {
      const wet = riverAt(x, z) < 14;
      if (wet && start < 0) start = i;
      if (!wet && start >= 0) {
        const a = line[Math.max(0, start - 3)], b = line[Math.min(line.length - 1, i + 2)];
        decks.push({ a, b, w: 5, ya: sample(...a) + 0.15, yb: sample(...b) + 0.15, arch: 2.2, kind: 'bridge' });
        start = -1;
      }
    });
  }
  decks.push({ a: [66, 737], b: [202, 737], w: 7, ya: 62.3, yb: 62.3, arch: 5, kind: 'gate' });
  decks.push({ a: [60, 112], b: [60, 186], w: 6, ya: 2.6, yb: 1.6, kind: 'pier' });
  decks.push({ a: [32, 172], b: [88, 172], w: 5, ya: 1.6, yb: 1.6, kind: 'pier' });
}

const C = (hex) => new THREE.Color(hex);
const pal = {
  grass: C(0x7cc75a), grass2: C(0xa6d865), forest: C(0x4f9f50), sand: C(0xf8e2ab), wet: C(0xdcc48c), sea: C(0x4fa9a0),
  dune: C(0xf2b768), dune2: C(0xe89a55), mesa: C(0xcf6f47), mesa2: C(0xe39360),
  rock: C(0xb9ab9d), rock2: C(0x99908c), snow: C(0xffffff), plaza: C(0xefe3cb), pine: C(0x62ab5a),
};
const col = new THREE.Color();
function surfaceColor(x, y, z, ny) {
  const n = noise(x * 0.02, z * 0.02), dw = desertWeight(x, z);
  if (y < -1) col.copy(pal.wet).lerp(pal.sea, smooth(-1, -9, y));
  else if (dw > 0.45) {
    if (ny < 0.72) col.copy(Math.sin(y * 0.55) > 0 ? pal.mesa : pal.mesa2);
    else col.copy(pal.dune).lerp(pal.dune2, clamp(n * 0.6 + 0.3, 0, 1));
  } else if (bayDistance(x, z) < 44 + n * 8 && y < 5 && ny > 0.7) col.copy(pal.sand);
  else if (ny < 0.74) col.copy(pal.rock).lerp(pal.rock2, clamp(Math.sin(y * 0.22 + n * 2) * 0.5 + 0.5, 0, 1));
  else {
    const f = 1 - smooth(0.6, 1.1, Math.hypot(x - FOREST.x, z - FOREST.z) / FOREST.r);
    col.copy(pal.grass).lerp(pal.grass2, clamp(n * 0.9 + 0.35, 0, 1)).lerp(pal.forest, f * 0.75);
    col.lerp(pal.pine, smooth(60, 130, y) * 0.6).lerp(pal.rock, smooth(170, 235, y));
    if (y < 48 + 1.6 && Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 20) col.lerp(pal.sand, 0.75);
  }
  col.lerp(pal.snow, smooth(232, 262, y + n * 22) * smooth(0.5, 0.68, ny));
  const j = 1 + (Math.sin(x * 12.9 + z * 78.2) * 43758.5 % 1) * 0.035;
  return col.multiplyScalar(j);
}

export function buildTerrain(material) {
  const group = new THREE.Group(), S = 38;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
  for (let cj = 0; cj < N - 1; cj += S) for (let ci = 0; ci < N - 1; ci += S) {
    const pos = [], nor = [], colr = [];
    for (let j = cj; j < Math.min(cj + S, N - 1); j++) for (let i = ci; i < Math.min(ci + S, N - 1); i++) {
      const k = j * N + i;
      if (Math.max(heights[k], heights[k + 1], heights[k + N], heights[k + N + 1]) < -16) continue;
      const v = (di, dj, out) => out.set(gx(i + di), heights[k + di + dj * N], gx(j + dj));
      for (const tri of [[0, 0, 0, 1, 1, 0], [1, 0, 0, 1, 1, 1]]) {
        v(tri[0], tri[1], a); v(tri[2], tri[3], b); v(tri[4], tri[5], c);
        n.crossVectors(e.subVectors(b, a), c.clone().sub(a)).normalize();
        const q = surfaceColor((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3, n.y);
        for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); colr.push(q.r, q.g, q.b); }
      }
    }
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = m.castShadow = true;
    m.matrixAutoUpdate = false;
    group.add(m);
  }
  return group;
}

// Paths are thin ribbons that lie on the ground and on the bridges
export function buildPaths(material) {
  const pos = [], colr = [], idx = [];
  const edge = C(0xcdb994), mid = C(0xf3e6cb);
  for (const line of pathLines) {
    const base = pos.length / 3;
    line.forEach(([x, z], i) => {
      const p = line[Math.max(0, i - 1)], q = line[Math.min(line.length - 1, i + 1)];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L;
      for (let s = -3; s <= 3; s++) {
        const o = s * 0.72, X = x + nx * o, Z = z + nz * o;
        pos.push(X, Math.max(sample(X, Z), deckAt(X, Z)) + 0.14, Z);
        const cc = Math.abs(s) === 3 ? edge : mid, j = 1 - ((i * 7 + s * 3) % 5) * 0.018;
        colr.push(cc.r * j, cc.g * j, cc.b * j);
        if (i && s < 3) {
          const k = base + i * 7 + s + 3;
          idx.push(k, k + 1, k - 7, k + 1, k - 6, k - 7);
        }
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

export function heightTexture() {
  const d = new Uint16Array(N * N);
  for (let k = 0; k < N * N; k++) d[k] = THREE.DataUtils.toHalfFloat(heights[k]);
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function mapImage() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), deep = C(0x2f9bb8), shallow = C(0x7fdcd2);
  const out = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = gx(i), z = gx(j), y = heights[k], s = slopeAt(x, z);
    if (y < waterLevel[k]) out.copy(shallow).lerp(deep, smooth(0, 14, waterLevel[k] - y));
    else {
      out.copy(surfaceColor(x, y, z, 1 / Math.hypot(1, s)));
      out.multiplyScalar(clamp(1 + (sample(x + 5, z + 5) - sample(x - 5, z - 5)) * 0.035, 0.6, 1.25));
      if (pathDist[k] < 4.5) out.set(0xfff3d6);
    }
    out.convertLinearToSRGB();
    img.data.set([out.r * 255, out.g * 255, out.b * 255, 255], k * 4);
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
