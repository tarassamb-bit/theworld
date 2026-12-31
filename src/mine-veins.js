// Ore seams for the mine: an irregular branching streak of gold or coal embedded in the
// rock wall. Many small angular slabs, half sunk behind the wall plane, plus tiny specks
// near the edges. Merged into one geometry, z in [-.12, .16]. Same seed gives the same vein.
import * as THREE from 'three';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  const s = String(seed); let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 1D value noise over a spine of seeded random nodes
function noise1D(rng, nodes) {
  const v = []; for (let i = 0; i <= nodes; i++) v.push(rng() * 2 - 1);
  return t => { const x = clamp(t, 0, 1) * nodes, i = Math.min(Math.floor(x), nodes - 1), f = x - i, u = f * f * (3 - 2 * f); return v[i] * (1 - u) + v[i + 1] * u; };
}
// Gold is a warm metal; per-facet jitter keeps it from reading flat. Coal is a
// dead near-black with a faintly blue cast; rare facets lift slightly.
function chunkColor(rng, ore) {
  if (ore === 'gold') return new THREE.Color().setHSL(.098 + rng() * .032, .74 + rng() * .16, .29 + rng() * .17);
  return new THREE.Color(.014 + rng() * .004, .014 + rng() * .004, .016 + rng() * .005);
}
function facetColor(base, rng, ore, shade = 1) {
  if (ore === 'gold') {
    if (rng() < .13) return new THREE.Color().setHSL(.09 + rng() * .025, .58 + rng() * .18, .47 + rng() * .13);
    return base.clone().multiplyScalar(.86 + rng() * .3);
  }
  if (rng() < .05) { const v = .05 + rng() * .03; return new THREE.Color(v * .78, v * .88, v); }                // the odd lifted facet
  const v = Math.min((.012 + rng() * .022) * shade, .0455);
  return new THREE.Color(v * .78, v * .88, v);
}
export function makeVein({ ore = 'gold', length = 6, height = 3, seed = 1, detail = 1 } = {}) {
  if (ore !== 'gold' && ore !== 'coal') throw new Error(`unknown ore: ${ore}`);
  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(height) || height <= 0) throw new Error('length and height must be positive');
  detail = clamp(detail, .2, 3);
  const L = length, H = height, rng = mulberry(hashSeed(seed));
  const pieces = [];
  const maxHalf = Math.min(H * .165, L * .14);
  const xSpan = L * .94;
  // main seam: a diagonal streak with wobbled flanks, tapered tips, wide bulges
  const sgn = rng() < .5 ? 1 : -1;
  const slope = sgn * (H / L) * (.68 + rng() * .32);
  const wobAmp = H * (.085 + rng() * .1);
  const wob = noise1D(rng, 9), wNoise = noise1D(rng, 7);
  const mainPath = t => ({ x: (t - .5) * xSpan, y: slope * (t - .5) * xSpan + wob(t) * wobAmp * smooth(0, .16, t) * smooth(1, .84, t) });
  const mainInfo = t => {
    const d = .012, a = mainPath(clamp(t - d, 0, 1)), b = mainPath(clamp(t + d, 0, 1));
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, p = mainPath(t);
    return { x: p.x, y: p.y, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l };
  };
  const pulses = [];
  for (let i = 0; i < 3; i++) pulses.push({ c: .26 + rng() * .5, w: .055 + rng() * .075, a: .34 + rng() * .55 });
  const mainHalf = t => {
    const taper = Math.pow(smooth(0, .18, t) * smooth(1, .82, t), .8);
    let s = .5 + .5 * (wNoise(t) * .5 + .5);
    for (const p of pulses) { const d = (t - p.c) / p.w; s += p.a * Math.exp(-d * d * 2); }
    return maxHalf * taper * Math.min(s, 1.8);
  };
  // branches split off the main seam and fade toward their tips
  const branches = [];
  const nB = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < nB; i++) {
    const t0 = .28 + rng() * .44, aSign = rng() < .5 ? 1 : -1;
    const ang = Math.atan(slope) + aSign * (.55 + rng() * .55);
    const len = L * (.16 + rng() * .18);
    const bwob = noise1D(rng, 5), bwn = noise1D(rng, 5);
    const bMax = maxHalf * (.42 + rng() * .25);
    const start = mainInfo(t0), ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux;
    const bPath = s => { const d = s * len, w = bwob(s) * len * .17 * smooth(0, .25, s);
      return { x: clamp(start.x + ux * d + px * w, -L / 2, L / 2), y: clamp(start.y + uy * d + py * w, -H / 2, H / 2) }; };
    const bInfo = s => { const d = .02, a = bPath(clamp(s - d, 0, 1)), b = bPath(clamp(s + d, 0, 1));
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, p = bPath(s);
      return { x: p.x, y: p.y, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l }; };
    const bHalf = s => bMax * (1 - .8 * s) * (.55 + .45 * (bwn(s) * .5 + .5));
    branches.push({ path: bInfo, half: bHalf, len });
  }
  // fill a streak with angular chunks from small flank pieces to fat bosses
  const emitSeam = (infoFn, halfFn, count) => {
    for (let i = 0; i < count; i++) {
      const t = clamp((i + .5) / count + (rng() - .5) * .9 / count, 0, 1);
      const hw = halfFn(t); if (hw < .04) continue;
      const inf = infoFn(t), off = (rng() * 2 - 1) * hw * .8;
      const boss = rng() < .06;
      const r = boss ? .125 + rng() * .035 : .028 + Math.pow(rng(), 1.7) * .088;
      pieces.push({ x: clamp(inf.x + inf.nx * off, -L / 2, L / 2), y: clamp(inf.y + inf.ny * off, -H / 2, H / 2), r, rot: rng() * TAU, sides: 5 + Math.floor(rng() * 3), shade: .8 + rng() * .4, color: chunkColor(rng, ore) });
    }
  };
  emitSeam(mainInfo, mainHalf, Math.round(48 * detail * Math.pow(L / 6, .8)));
  for (const b of branches) emitSeam(b.path, b.half, Math.max(4, Math.round(11 * detail * (b.len / 1.6))));
  // loose specks scattered just outside the fringes
  const nSpeck = Math.round(26 * detail * (L * H) / 18);
  for (let i = 0; i < nSpeck; i++) {
    const t = rng();
    const useMain = rng() < .62 || branches.length === 0;
    let inf, hw;
    if (useMain) { inf = mainInfo(t); hw = mainHalf(t); } else { const b = branches[Math.floor(rng() * branches.length)]; inf = b.path(t); hw = b.half(t); }
    if (hw < .015) continue;
    const side = rng() < .5 ? 1 : -1, off = side * hw * (.9 + rng() * 1.25);
    const r = .012 + rng() * .025;
    pieces.push({ x: clamp(inf.x + inf.nx * off, -L / 2, L / 2), y: clamp(inf.y + inf.ny * off, -H / 2, H / 2), r, rot: rng() * TAU, sides: 3 + Math.floor(rng() * 2), shade: .8 + rng() * .4, color: chunkColor(rng, ore) });
  }
  // absolute ceiling: a 6x3 m vein never exceeds 2400 triangles
  const triOf = p => 5 * p.sides;
  let total = pieces.reduce((s, p) => s + triOf(p), 0);
  const cap = 2400;
  while (total > cap && pieces.length) {
    let worst = 0; for (let i = 1; i < pieces.length; i++) if (pieces[i].r < pieces[worst].r) worst = i;
    total -= triOf(pieces.splice(worst, 1)[0]);
  }
  // emit every piece as loose triangles, flipped outward, flat-shaded by facet
  const pArr = [], nArr = [], cArr = [];
  const placeVec = (q, p, cos, sin) => [q[0] * cos - q[1] * sin + p.x, q[0] * sin + q[1] * cos + p.y, q[2]];
  const flushTri = (pa, pb, pc, col) => {
    if (pa[2] < -.05 && pb[2] < -.05 && pc[2] < -.05) return;               // never seen inside the rock
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2], vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    const len = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (len < 1e-12) return;
    const nx = (uy * vz - uz * vy) / len, ny = (uz * vx - ux * vz) / len, nz = (ux * vy - uy * vx) / len;
    pArr.push(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2]);
    nArr.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    cArr.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };
  for (const p of pieces) {
    // angular slabs centred behind the wall: deeper backs than faces, sides split at z=0
    const back = .05 + Math.pow(rng(), 1.3) * .048,                     // .05-.098 m behind the wall
      front = .02 + Math.pow(rng(), 1.2) * .07;                         // .02-.09 m proud of it
    const edgeCap = .125 / (2 * Math.sin(Math.PI / p.sides));           // no facet edge grows past ~.125 m
    const ring = [];
    for (let i = 0; i < p.sides; i++) {
      const a = i / p.sides * TAU, rr = Math.min(p.r * (.7 + rng() * .55), edgeCap);
      ring.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const zh = ring.map(() => Math.max(.012, front * (.55 + rng() * .45)));
    const topR = .7 + rng() * .16;
    const tops = ring.map(([x, y], i) => [x * topR, y * topR, zh[i]]);
    const apexZ = Math.min(.16, Math.max(...zh) + p.r * (.08 + rng() * .18));
    const bottoms = ring.map(([x, y]) => [x, y, -back]);
    const mids = ring.map(([x, y]) => [x, y, 0]);
    const verts = bottoms.concat(mids, tops, [[0, 0, apexZ]]);
    const cen = verts.reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]).map(v => v / verts.length);
    const tris = [];
    const addTri = (a, b, c) => {
      const cenT = [(a[0] + b[0] + c[0]) / 3 - cen[0], (a[1] + b[1] + c[1]) / 3 - cen[1], (a[2] + b[2] + c[2]) / 3 - cen[2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      tris.push(nx * cenT[0] + ny * cenT[1] + nz * cenT[2] < 0 ? [a, c, b] : [a, b, c]);
    };
    for (let i = 0; i < p.sides; i++) {
      const j = (i + 1) % p.sides;
      addTri(bottoms[i], bottoms[j], mids[j]);                          // below-rock band, two tris
      addTri(bottoms[i], mids[j], mids[i]);
      addTri(mids[i], mids[j], tops[j]);                                // above-rock band, two tris
      addTri(mids[i], tops[j], tops[i]);
      addTri(tops[i], tops[j], [0, 0, apexZ]);                          // roof facet
    }
    const cos = Math.cos(p.rot), sin = Math.sin(p.rot);
    for (const [a, b, c] of tris) flushTri(placeVec(a, p, cos, sin), placeVec(b, p, cos, sin), placeVec(c, p, cos, sin), facetColor(p.color, rng, ore, p.shade));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cArr, 3));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
const MATS = {};
// Two shared materials: gold is warm and metallic with a faint self-glow, coal a matte near-black
export function veinMaterial(ore) {
  if (ore !== 'gold' && ore !== 'coal') throw new Error(`unknown ore: ${ore}`);
  if (MATS[ore]) return MATS[ore];
  MATS[ore] = ore === 'gold'
    ? new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, metalness: .8, roughness: .35, emissive: '#3a2206', emissiveIntensity: .55 })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, metalness: 0, roughness: .38 });
  return MATS[ore];
}
