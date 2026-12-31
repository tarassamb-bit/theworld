// Ore seams for the mine: an irregular branching streak of gold or coal embedded in the
// rock wall. Open shell pieces (rim + off-centre apex) packed by an area-filling grid over
// the band, a dark ribbon beneath them so no wall shows through, branch seams that join
// the main one, and a few tiny specks near the edges. z in [-.12, .16]. Same seed, same vein.
import * as THREE from 'three';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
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
    const k = .86 + rng() * .3;
    return new THREE.Color(Math.min(1, base.r * k), Math.min(1, base.g * k), Math.min(1, base.b * k));
  }
  if (rng() < .05) { const v = .05 + rng() * .03; return new THREE.Color(v * .78, v * .88, v); }                // the odd lifted facet
  const v = Math.min((.012 + rng() * .022) * shade, .0455);
  return new THREE.Color(v * .78, v * .88, v);
}
// Ribbon under the pieces: the darker half of the same ore colours
function ribbonColor(rng, ore) {
  if (ore === 'gold') return new THREE.Color().setHSL(.095 + rng() * .03, .6 + rng() * .16, .13 + rng() * .075);
  const v = .012 + rng() * .02; return new THREE.Color(v * .78, v * .88, v);
}
export function makeVein({ ore = 'gold', length = 6, height = 3, seed = 1, detail = 1 } = {}) {
  if (ore !== 'gold' && ore !== 'coal') throw new Error(`unknown ore: ${ore}`);
  if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(height) || height <= 0) throw new Error('length and height must be positive');
  detail = clamp(detail, .2, 3);
  const L = length, H = height, rng = mulberry(hashSeed(seed));
  const pieces = [];
  const xSpan = L * .94;
  const seams = [];
  // main seam: a diagonal streak with wobbled flanks, tapered tips, bulging middle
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
  const mainHalf = t => Math.pow(smooth(0, .18, t) * smooth(1, .82, t), .8) * (H * .058 + H * .058 * (wNoise(t) * .5 + .5));
  // branches split off the main seam and fade toward their tips, .15-.3 m wide
  const branches = [];
  const nB = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < nB; i++) {
    const t0 = .28 + rng() * .44, aSign = rng() < .5 ? 1 : -1;
    const ang = Math.atan(slope) + aSign * (.55 + rng() * .55);
    const len = L * (.16 + rng() * .18);
    const bwob = noise1D(rng, 5), bwn = noise1D(rng, 5);
    const start = mainInfo(t0), ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux;
    const bPath = s => { const d = s * len, w = bwob(s) * len * .17 * smooth(0, .25, s);
      return { x: clamp(start.x + ux * d + px * w, -L / 2, L / 2), y: clamp(start.y + uy * d + py * w, -H / 2, H / 2) }; };
    const bInfo = s => { const d = .02, a = bPath(clamp(s - d, 0, 1)), b = bPath(clamp(s + d, 0, 1));
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, p = bPath(s);
      return { x: p.x, y: p.y, tx: dx / l, ty: dy / l, nx: -dy / l, ny: dx / l }; };
    const bHalf = s => (H * .025 + H * .025 * (bwn(s) * .5 + .5)) * Math.pow(1 - .62 * s, .8);
    branches.push({ path: bInfo, half: bHalf, len });
  }
  seams.push({ main: 1, samples: [] });
  for (let i = 0; i <= 20; i++) { const t = i / 20, p = mainInfo(t); seams[0].samples.push({ x: p.x, y: p.y, halfW: mainHalf(t) }); }
  for (const b of branches) { const s = { samples: [] }; for (let i = 0; i <= 8; i++) { const t = i / 8, p = b.path(t); s.samples.push({ x: p.x, y: p.y, halfW: b.half(t) }); } seams.push(s); }
  // arc-length walk over a parametrice path: the band gets filled on a jittered area grid
  const walkSeam = (infoFn, halfFn, s0) => {
    const N = 96, tab = [0];
    let prev = infoFn(0);
    for (let i = 1; i <= N; i++) { const q = infoFn(i / N); tab.push(tab[i - 1] + Math.hypot(q.x - prev.x, q.y - prev.y)); prev = q; }
    const out = [];
    for (let s = s0 * .5; s < tab[N]; s += s0) {
      let lo = 0, hi = N; while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (tab[mid] < s) lo = mid; else hi = mid; }
      const f = (s - tab[lo]) / ((tab[lo + 1] - tab[lo]) || 1), t = (lo + f) / N;
      out.push({ ...infoFn(t), halfW: halfFn(t) });
    }
    return out;
  };
  const placeBand = (infoFn, halfFn, s0, rScale) => {
    for (const wp of walkSeam(infoFn, halfFn, s0)) {
      if (wp.halfW < .075) continue;
      for (let v = -wp.halfW + s0 * .45; v <= wp.halfW - s0 * .45; v += s0) {
        const off = v + (rng() - .5) * s0 * .75, f = Math.min(1, Math.abs(off) / wp.halfW);
        const base = lerp(.165, .065, Math.pow(f, 1.25));
        const r = clamp(base * rScale * (.8 + rng() * .42), .035, .165);
        if (r < .048 && rng() < .5) continue;                          // thin out the fringe
        const tj = (rng() - .5) * s0 * .8;
        pieces.push({ x: clamp(wp.x + wp.nx * off + wp.tx * tj, -L / 2, L / 2), y: clamp(wp.y + wp.ny * off + wp.ty * tj, -H / 2, H / 2), r, shade: .8 + rng() * .4, color: chunkColor(rng, ore) });
      }
    }
  };
  placeBand(mainInfo, mainHalf, .095 / Math.sqrt(detail), 1);
  for (const b of branches) placeBand(b.path, b.half, .095 / Math.sqrt(detail), .62);
  // tiny specks near the edges, capped at 25
  const nSpeck = Math.min(25, Math.round(24 * detail * (L * H) / 18));
  for (let i = 0; i < nSpeck; i++) {
    const t = rng();
    const useMain = rng() < .62 || branches.length === 0;
    let inf, hw;
    if (useMain) { inf = mainInfo(t); hw = mainHalf(t); } else { const b = branches[Math.floor(rng() * branches.length)]; inf = b.path(t); hw = b.half(t); }
    if (hw < .015) continue;
    const side = rng() < .5 ? 1 : -1, off = side * hw * (.9 + rng() * 1.25);
    pieces.push({ x: clamp(inf.x + inf.nx * off, -L / 2, L / 2), y: clamp(inf.y + inf.ny * off, -H / 2, H / 2), r: .012 + rng() * .025, shade: .8 + rng() * .4, color: chunkColor(rng, ore), speck: 1 });
  }
  // absolute ceiling: a 6x3 m vein never exceeds 2800 triangles
  const triOf = p => 8;
  let total = pieces.reduce((s, p) => s + triOf(p), 0);
  const cap = 2800;
  while (total > cap && pieces.length) {
    let worst = 0; for (let i = 1; i < pieces.length; i++) if (pieces[i].r < pieces[worst].r) worst = i;
    total -= triOf(pieces.splice(worst, 1)[0]);
  }
  // emit everything as loose triangles, flat-shaded per facet
  const pArr = [], nArr = [], cArr = [];
  const placeVec = (q, p, cos, sin) => [q[0] * cos - q[1] * sin + p.x, q[0] * sin + q[1] * cos + p.y, q[2]];
  const flushTri = (pa, pb, pc, col) => {
    const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2], vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2];
    const len = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (len < 1e-12) return;
    const nx = (uy * vz - uz * vy) / len, ny = (uz * vx - ux * vz) / len, nz = (ux * vy - uy * vx) / len;
    pArr.push(pa[0], pa[1], pa[2], pb[0], pb[1], pb[2], pc[0], pc[1], pc[2]);
    nArr.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    cArr.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
  };
  const emitShell = p => {
    // an open shell: irregular 5-6 point rim sunk below the wall plane, one off-centre apex
    // (sometimes a two-point ridge) proud of it
    const rimN = 5 + Math.floor(rng() * 2);
    const ang0 = rng() * TAU;
    const rim = [];
    for (let i = 0; i < rimN; i++) {
      const a = ang0 + i / rimN * TAU + (rng() - .5) * .4, rr = Math.min(p.r * (.72 + rng() * .4), .135);
      rim.push([Math.cos(a) * rr, Math.sin(a) * rr, -.055 - rng() * .02]);
    }
    const off = (rng() - .5) * .05, off2 = (rng() - .5) * .05;
    const az = .03 + Math.pow(rng(), 1.35) * .055;
    const ridge = rng() < .3;
    let apexes = [[off, off2, az]];
    if (ridge) {
      const dir = rng() * TAU, d = p.r * .22;
      apexes = [[off + Math.cos(dir) * d, off2 + Math.sin(dir) * d, az * .92 + rng() * .015], [off - Math.cos(dir) * d, off2 - Math.sin(dir) * d, az * .92 + rng() * .015]];
    }
    const tris = [];
    if (!ridge) for (let i = 0; i < rimN; i++) tris.push([rim[i], rim[(i + 1) % rimN], apexes[0]]);
    else {
      const [A, B] = apexes, split = Math.floor(rimN / 2);
      for (let i = 0; i < rimN; i++) tris.push([rim[i], rim[(i + 1) % rimN], i < split ? A : B]);
      tris.push([rim[split], A, B]);
      tris.push([rim[0], B, A]);
    }
    const cen = rim.concat(apexes).reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]).map(v => v / (rimN + apexes.length));
    const placed = tris.map(([a, b, c]) => {
      const cenT = [(a[0] + b[0] + c[0]) / 3 - cen[0], (a[1] + b[1] + c[1]) / 3 - cen[1], (a[2] + b[2] + c[2]) / 3 - cen[2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      return nx * cenT[0] + ny * cenT[1] + nz * cenT[2] < 0 ? [a, c, b] : [a, b, c];
    });
    const a0 = rng() * TAU, cos = Math.cos(a0), sin = Math.sin(a0);
    for (const [a, b, c] of placed) flushTri(placeVec(a, p, cos, sin), placeVec(b, p, cos, sin), placeVec(c, p, cos, sin), facetColor(p.color, rng, ore, p.shade));
  };
  for (const p of pieces) emitShell(p);
  const piecesTris = pArr.length / 9;
  // one dark ribbon under the shell pieces so no wall shows between them
  const emitRibbon = (infoFn, halfFn, nSeg) => {
    const prof = [];
    for (let i = 0; i <= nSeg; i++) {
      const t = i / nSeg, inf = infoFn(t), hw = halfFn(t) * (.88 + rng() * .24);
      prof.push([
        [inf.x + inf.nx * hw + (rng() - .5) * .05, inf.y + inf.ny * hw + (rng() - .5) * .05, -.07 - rng() * .02],
        [inf.x + (rng() - .5) * .07, inf.y + (rng() - .5) * .07, .012 + rng() * .02],
        [inf.x - inf.nx * hw + (rng() - .5) * .05, inf.y - inf.ny * hw + (rng() - .5) * .05, -.07 - rng() * .02],
      ]);
    }
    for (let i = 0; i < nSeg; i++) {
      const [L0, C0, R0] = prof[i], [L1, C1, R1] = prof[i + 1];
      for (const tri of [[L0, C0, C1], [L0, C1, L1], [C0, R0, R1], [C0, R1, C1]]) {
        const u = [tri[1][0] - tri[0][0], tri[1][1] - tri[0][1], tri[1][2] - tri[0][2]], v = [tri[2][0] - tri[0][0], tri[2][1] - tri[0][1], tri[2][2] - tri[0][2]];
        const nz = u[0] * v[1] - u[1] * v[0];
        const col = ribbonColor(rng, ore);
        if (nz >= 0) flushTri(tri[0], tri[1], tri[2], col); else flushTri(tri[0], tri[2], tri[1], col);
      }
    }
  };
  emitRibbon(mainInfo, mainHalf, 23);
  for (const b of branches) emitRibbon(b.path, b.half, 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pArr, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nArr, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cArr, 3));
  g.userData.seams = seams;                                    // main seam first, then branches
  g.userData.piecesTris = piecesTris;                           // how many leading triangles are shell pieces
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
