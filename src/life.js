// Residents and their day, animals, traffic, and the models of cars, bikes and boats
import * as THREE from 'three';
import * as w from './world.js';
import { eventAt } from './show.js';
import { Kit, mesh, paint, cyl, ball, orb, slab, ring, cone, dome, box, lathe } from './kit.js';
const { heightAt: Y, D } = w, PI = Math.PI, DARK = '#3b3947';
const WORLD_RADIUS = 6400;
const BARRIER_MARGIN = 200;
const BARRIER_RADIUS = WORLD_RADIUS - BARRIER_MARGIN;

// ---------------------------------------------------------- vehicles
const windshield = new THREE.PlaneGeometry(1.43, 1.02);
const windshieldMaterial = new THREE.MeshPhongMaterial({
  color: '#bfe6ee', transparent: true, opacity: .27, depthWrite: false, side: THREE.DoubleSide, shininess: 85
});
const exhaustCone = new THREE.ConeGeometry(1, 1, 12);
const exhaustGlow = new THREE.MeshBasicMaterial({
  color: '#60dfff', transparent: true, opacity: .74, blending: THREE.AdditiveBlending, depthWrite: false
});
const exhaustCore = new THREE.MeshBasicMaterial({ color: '#fff2bb' });
export function makeCar(U, c = '#e2725b', fast = false) {
  const g = new THREE.Group(), k = new Kit(), CREAM = '#fffaf0', TAN = '#c99a66', TRIM = '#d9b183';
  // chassis, axles and body tub
  k.add(slab(1.46, 3.5, .2, .28, .05), DARK, 0, .24, 0);
  for (const z of [1.2, -1.2]) k.beam(DARK, [-.74, .43, z], [.74, .43, z], .05);
  k.add(ball(1), DARK, 0, .43, -1.2, .14, .14, .17);
  k.add(slab(1.72, 3.5, .42, .34, .1), c, 0, .5, 0, 1, 1, 1, { dark: .22 });
  k.add(slab(1.76, 3.54, .44, .08, .03), CREAM, 0, .54, 0);
  for (const x of [-.88, .88]) for (const z of [1.2, -1.2]) k.add(slab(.32, 1.02, .22, .1, .04), c, x, .84, z, 1, 1, 1, { dark: .15 });
  // front hood, nose, bumper, grille and lights
  k.add(slab(1.5, 1.15, .32, .16, .05), c, 0, .82, 1.25, 1, 1, 1, { r: [.12, 0, 0], dark: .12 });
  k.add(slab(1.3, .78, .24, .035, .02), CREAM, 0, .975, 1.25, 1, 1, 1, { r: [.12, 0, 0] });
  k.add(slab(1.58, .32, .18, .3, .08), c, 0, .62, 1.76, 1, 1, 1, { dark: .1 });
  k.add(slab(1.6, .22, .1, .18, .06), CREAM, 0, .44, 1.83);
  k.add(slab(1.28, .04, .02, .06, .02), DARK, 0, .52, 1.925);
  k.add(box(), DARK, 0, .74, 1.922, .56, .14, .04);
  for (const y of [.745, .775, .805]) k.add(box(), CREAM, 0, y, 1.93, .44, .02, .04);
  k.add(orb(8), CREAM, 0, .855, 1.915, .05, .05, .025);
  for (const x of [-.6, .6]) { k.add(orb(10), CREAM, x, .82, 1.895, .19, .19, .06); k.add(orb(10), '#fff3c4', x, .82, 1.92, .145, .145, .07, { g: 1.6 }); k.add(orb(8), '#ffb03c', x * 1.22, .63, 1.905, .055, .045, .035); }
  // rear body, bumper, tail lights and plate
  k.add(slab(1.58, .32, .18, .3, .08), c, 0, .62, -1.76, 1, 1, 1, { dark: .1 });
  k.add(slab(1.6, .22, .1, .18, .06), CREAM, 0, .44, -1.83);
  for (const x of [-.6, .6]) { k.add(box(), CREAM, x, .72, -1.915, .34, .14, .04); k.add(box(), '#ff5a4a', x, .74, -1.925, .28, .1, .04, { g: 1.4 }); }
  k.add(box(), '#e9dcc0', 0, .49, -1.945, .32, .1, .02);
  // dashboard and controls
  k.add(slab(1.34, .34, .14, .2, .06), CREAM, 0, .84, .68);
  k.add(slab(1.28, .28, .1, .05, .02), DARK, 0, 1.03, .68);
  k.add(slab(.36, .2, .06, .03, .015), DARK, .38, 1.115, .64, 1, 1, 1, { r: [-1.05, 0, 0] });
  k.add(ring(.14, 12), CREAM, .32, 1.133, .651, .07, .07, .07, { r: [-2.62, 0, 0] });
  k.beam(DARK, [.32, 1.133, .654], [.34, 1.172, .675], .009);
  k.add(orb(8), '#8fe0a0', .45, 1.14, .666, .022, .022, .012); k.add(orb(8), '#ff5a4a', .51, 1.14, .666, .022, .022, .012);
  for (const x of [-.48, -.3]) { k.add(cyl(10, .85), DARK, x, 1.06, .64, .068, .09, .068); k.add(ring(.14, 10), CREAM, x, 1.15, .64, .072, .072, .072, { r: [PI / 2, 0, 0] }); }
  k.add(box(), DARK, -.42, 1.0, .507, .14, .03, .02);
  k.beam(DARK, [.63, .9, .62], [.63, 1.12, .54], .022); k.add(orb(8), CREAM, .63, 1.14, .535, .05, .05, .05);
  k.add(orb(8), DARK, -.1, .9, .52, .035, .035, .035); k.beam(DARK, [-.1, .9, .52], [-.1, 1.02, .44], .018);
  k.beam(DARK, [-.28, 1.08, .765], [.08, 1.27, .7], .012);
  // steering column and wheel
  k.beam(DARK, [.38, .84, .68], [.38, 1.22, .46], .045);
  k.add(cyl(10), DARK, .38, 1.238, .45, .065, .07, .065, { r: [-.524, 0, 0] });
  k.add(cyl(10), CREAM, .38, 1.238, .45, .03, .082, .03, { r: [-.524, 0, 0] });
  k.add(ring(.12, 16), DARK, .38, 1.238, .45, .2, .2, .2, { r: [-2.096, 0, 0] });
  for (const [a, b, d] of [[.38, 1.333, .614], [.215, 1.19, .368], [.545, 1.19, .368]]) k.beam(DARK, [.38, 1.238, .45], [a, b, d], .024);
  // windshield, roof posts, mirrors
  for (const s of [-1, 1]) k.beam(CREAM, [s * .72, 1.0, .78], [s * .73, 1.99, .54], .045);
  k.beam(CREAM, [-.73, 1.99, .54], [.73, 1.99, .54], .04);
  k.beam(CREAM, [-.72, 1.01, .78], [.72, 1.01, .78], .045);
  for (const s of [-1, 1]) { k.beam(DARK, [s * .73, 1.5, .665], [s * .89, 1.52, .67], .02); k.add(slab(.06, .12, .03, .16, .03), CREAM, s * .93, 1.44, .675); k.add(box(), '#bfe6ee', s * .93, 1.47, .611, .046, .1, .015); }
  k.add(slab(1.68, 2.5, .48, .15, .05), CREAM, 0, 1.97, -.17);
  k.add(slab(1.2, 1.44, .14, .035, .015), '#27406f', 0, 2.12, -.17);
  for (const s of [-1, 1]) k.beam(CREAM, [s * .75, .84, -1.28], [s * .73, 1.98, -1.28], .05);
  // side grab rails
  for (const s of [-1, 1]) { k.beam(DARK, [s * .8, .86, -.86], [s * .8, 1.15, -.86], .028); k.beam(DARK, [s * .8, .86, .2], [s * .8, 1.15, .2], .028); k.beam(CREAM, [s * .8, 1.15, -.86], [s * .8, 1.15, .2], .034); }
  // front bucket seats with stitched panels and rolled tops
  for (const x of [-.38, .38]) {
    k.add(slab(.6, .56, .12, .14, .04), DARK, x, .75, .05);
    k.add(slab(.64, .64, .16, .22, .07), TAN, x, .82, .06);
    k.add(box(), TRIM, x, 1.032, .08, .34, .03, .46);
    k.add(slab(.64, .18, .14, .66, .07), TAN, x, .98, -.29, 1, 1, 1, { r: [-.15, 0, 0] });
    k.add(box(), TRIM, x, 1.053, -.226, .34, .48, .035, { r: [-.15, 0, 0] });
    k.beam(TAN, [x - .29, 1.63, -.38], [x + .29, 1.63, -.38], .06, { n: 8 });
  }
  // rear-facing bench seat
  k.add(slab(1.2, .5, .12, .12, .04), DARK, 0, .8, -1.2);
  k.add(slab(1.36, .58, .16, .2, .07), TAN, 0, .9, -1.2);
  k.add(box(), TRIM, 0, 1.088, -1.2, .9, .03, .42);
  k.add(slab(1.36, .16, .12, .64, .06), TAN, 0, 1.0, -.9, 1, 1, 1, { r: [.15, 0, 0] });
  k.add(box(), TRIM, 0, 1.07, -.975, .9, .5, .035, { r: [.15, 0, 0] });
  k.beam(TAN, [-.66, 1.63, -.805], [.66, 1.63, -.805], .058, { n: 8 });
  // cooler and golf bag on the rear deck
  k.add(box(), TAN, -.34, .92, -1.66, .42, .28, .27);
  k.add(box(), CREAM, -.34, 1.2, -1.66, .45, .05, .3);
  k.add(box(), DARK, -.34, 1.25, -1.66, .3, .025, .18);
  k.beam(TAN, [.28, .92, -1.64], [.24, 1.62, -1.72], .11, { n: 10 });
  k.beam(CREAM, [.28, 1.42, -1.68], [.24, 1.63, -1.72], .118, { n: 10 });
  for (const [X, col, h] of [[.2, '#dfe5ea', 1.9], [.28, DARK, 1.86], [.36, '#dfe5ea', 1.92]]) {
    const a = [X * .85, 1.58, -1.715], b = [X, h, -1.78];
    k.beam(DARK, a, b, .014);
    k.add(orb(8), col === DARK ? CREAM : col, b[0], b[1], b[2], .05, .035, .035);
  }
  const exhaust = [];
  if (fast) {
    const along = { r: [PI / 2, 0, 0] };
    for (const x of [-1.03, 1.03]) {
      k.beam(DARK, [x * .71, .66, -1.37], [x, .93, -1.37], .06);
      k.add(cyl(14, .72), '#7d8c99', x, 1.04, -1.38, .24, 1.02, .24, along);
      k.add(cyl(14), c, x, 1.04, -1.27, .25, .48, .25, along);
      k.add(cyl(14), DARK, x, 1.04, -1.89, .245, .24, .245, along);
      k.add(ring(.19, 16), '#65defa', x, 1.04, -2.02, .165, .165, .16, { g: 1.35 });
      const plume = new THREE.Group();
      plume.position.set(x, 1.04, -2.03);
      for (const [material, radius, length] of [[exhaustGlow, .145, 1], [exhaustCore, .08, .55]]) {
        const flame = new THREE.Mesh(exhaustCone, material);
        flame.rotation.x = -PI / 2;
        flame.position.z = -length / 2;
        flame.scale.set(radius, length, radius);
        plume.add(flame);
      }
      plume.visible = false;
      exhaust.push(plume);
      g.add(plume);
    }
  }
  // wheels: 4 groups, first two steer, child mesh spins around x
  const wh = [], q = new Kit();
  q.add(cyl(16), DARK, 0, 0, 0, .43, .3, .43, { r: [0, 0, PI / 2] });
  q.add(cyl(16), '#2c2a33', 0, 0, 0, .399, .32, .399, { r: [0, 0, PI / 2] });
  q.add(cyl(12), CREAM, 0, 0, 0, .25, .33, .25, { r: [0, 0, PI / 2] });
  q.add(cyl(10), c, 0, 0, 0, .125, .35, .125, { r: [0, 0, PI / 2] });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) q.add(box(), DARK, s * .172, Math.sin(i * 1.257) * .178, Math.cos(i * 1.257) * .178, .02, .04, .04);
  g.add(mesh(k, U));
  const glass = new THREE.Mesh(windshield, windshieldMaterial);
  glass.position.set(0, 1.495, .66);
  glass.rotation.x = -.24;
  g.add(glass);
  for (const [x, z] of [[-.88, 1.2], [.88, 1.2], [-.88, -1.2], [.88, -1.2]]) { const m = mesh(q, U), p = new THREE.Group(); p.position.set(x, .43, z); p.add(m); g.add(p); wh.push(p); }
  return { type: 'car', g, fast, wheels: wh, exhaust, seat: [.38, .28, -.04], r: 1.35, len: 1.5, submerged: false, tire: { w: .3, at: [[-.88, 1.2], [.88, 1.2], [-.88, -1.2], [.88, -1.2]] } };
}
function bikeKit(c) { const k = new Kit(); for (const z of [-.55, .55]) { k.add(ring(.09, 22), DARK, 0, .36, z, .33, .33, .33, { r: [0, PI / 2, 0] }); for (let i = 0; i < 4; i++) k.add(box(), '#dfe5ea', 0, .36, z, .012, .64, .012, { r: [i * .785, 0, 0] }); } const f = (a, b, r = .028) => k.beam(c, a, b, r); f([0, .36, -.55], [0, .72, -.2]); f([0, .36, -.55], [0, .33, -.02]); f([0, .33, -.02], [0, .72, -.2]); f([0, .33, -.02], [0, .78, .38]); f([0, .7, -.2], [0, .82, .36]); f([0, .36, .55], [0, 1, .33]); k.beam(DARK, [-.26, 1.02, .28], [.26, 1.02, .28], .024); f([0, .7, -.2], [0, .88, -.25]); k.add(slab(.17, .28, .06, .07, .02), '#7a5638', 0, .87, -.26); k.add(slab(.34, .26, .05, .22, .03), '#c99a66', 0, .84, .52); k.add(orb(8), '#fff3c4', 0, .84, .68, .05, .05, .04, { g: 1.6 }); return k; }
export function makeBike(U, c = '#4f9d8f') { const g = new THREE.Group(); g.add(mesh(bikeKit(c), U)); return { type: 'bike', g, wheels: [], seat: [0, .02, -.16], r: .45, len: .55, tire: { w: .06, at: [[0, .55], [0, -.55]] } }; }
const hull = (L, B, Hh) => { const n = 14, P = [], sec = t => { const b = B * Math.pow(Math.sin(Math.min(1, (t + .16) * .86) * PI), .55) * (t > .97 ? .02 : 1), y = Hh * (1 + .35 * t * t); return [[0, -.35 * (1 - t * .5)], [b * .62, -.22 * (1 - t)], [b, y * .55], [b * 1.02, y]]; }; for (let i = 0; i < n; i++) { const a = sec(i / n), b = sec((i + 1) / n), z0 = -L / 2 + L * i / n, z1 = z0 + L / n; for (const s of [1, -1]) for (let j = 0; j < 3; j++) { const p = [s * a[j][0], a[j][1], z0], q = [s * a[j + 1][0], a[j + 1][1], z0], r = [s * b[j][0], b[j + 1][1], z1], u = [s * b[j + 1][0], b[j + 1][1], z1]; P.push(...p, ...q, ...r, ...q, ...u, ...r); } } const a = sec(0); for (const s of [1, -1]) for (let j = 0; j < 3; j++) P.push(0, a[3][1], -L / 2, s * a[j][0], a[j][1], -L / 2, s * a[j + 1][0], a[j + 1][1], -L / 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; };
export { makeBoat } from './boats.js';

// ---------------------------------------------------------- paths people walk on
const nodes = [], NG = 12, nh = new Map(), nk = (x, z) => Math.floor(x / NG) * 7919 + Math.floor(z / NG);
function addNode(x, z, line) { const n = { x, z, a: [], line, i: nodes.length }; nodes.push(n); const k = nk(x, z); nh.has(k) ? nh.get(k).push(n) : nh.set(k, [n]); return n; }
const link = (a, b) => { const d = Math.hypot(a.x - b.x, a.z - b.z); a.a.push([b, d]); b.a.push([a, d]); };
export function buildPaths(avoid) {
  D.lines.forEach((l, li) => { let p = null; for (let i = 0; i < l.p.length; i += 2) { let x = l.p[i], z = l.p[i + 1]; if (w.rounds.some(([a, b]) => Math.hypot(x - a, z - b) < w.ROUND.mid)) { p = null; continue; } for (const [a, b, r] of avoid) { const d = Math.hypot(x - a, z - b) || 1; if (d < r) { x = a + (x - a) / d * r; z = b + (z - b) / d * r; } } const n = addNode(x, z, li); if (p) link(p, n); p = n; } });
  w.rounds.forEach(([x, z], i) => { const n = 18, o = []; for (let j = 0; j < n; j++) { const a = j / n * 2 * PI; o.push(addNode(x + Math.sin(a) * w.ROUND.mid, z + Math.cos(a) * w.ROUND.mid, 950 + i)); if (j) link(o[j - 1], o[j]); } link(o[n - 1], o[0]); });
  for (const n of nodes) { const best = new Map(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const m of nh.get(nk(n.x + i * NG, n.z + j * NG)) || []) if (m.line < n.line) { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < 9 && d < (best.get(m.line)?.[1] ?? 99)) best.set(m.line, [m, d]); } for (const [m] of best.values()) link(n, m); }
  const seen = new Set(), walk = n => { const g = [n], q = [n]; seen.add(n); while (q.length) for (const [m] of q.pop().a) if (!seen.has(m)) { seen.add(m); g.push(m); q.push(m); } return g; }, parts = [];
  for (const n of nodes) if (!seen.has(n)) parts.push(walk(n)); parts.sort((a, b) => b.length - a.length);      // paths that touch nothing are joined to the rest
  for (const g of parts.slice(1)) { let best = [1e9]; for (const a of g) for (const b of parts[0]) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < best[0] && dry(a.x, a.z, b)) best = [d, a, b]; } if (best[1]) { link(best[1], best[2]); parts[0].push(...g); } }
  w.piers.forEach(([a, b, c, d], i) => { const o = nearest(a, b); let p = null; for (let k = 0; k <= 4; k++) { const n = addNode(a + (c - a) * k / 4, b + (d - b) * k / 4, 900 + i); link(p || o, n); p = n; } });
}
const dry = (x, z, n) => { for (let i = 1, m = Math.ceil(Math.hypot(n.x - x, n.z - z) / 9); i < m; i++) if (w.riverDist(x + (n.x - x) * i / m, z + (n.z - z) * i / m) < 9) return false; return true; };
export const nearest = (x, z) => { let b = null, d = 1e9, c = null, e = 1e9; for (const n of nodes) { const q = (n.x - x) ** 2 + (n.z - z) ** 2; if (q < e) { e = q; c = n; } if (q < d && (q < 100 || dry(x, z, n))) { d = q; b = n; } } return b || c; };   // the closest path on this side of the river
export function route(x0, z0, x1, z1, laneOffset = 0) {
  const s = nearest(x0, z0), e = nearest(x1, z1), dist = new Float32Array(nodes.length).fill(1e9), from = new Int32Array(nodes.length).fill(-1), heap = [[0, s]]; dist[s.i] = 0;
  const up = i => { while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  while (heap.length) { const [, n] = pop(); if (n === e) break; for (const [m, d] of n.a) { const q = dist[n.i] + d; if (q < dist[m.i]) { dist[m.i] = q; from[m.i] = n.i; heap.push([q + Math.hypot(m.x - e.x, m.z - e.z), m]); up(heap.length - 1); } } }
  const out = [[x1, z1]]; if (from[e.i] >= 0 || s === e) for (let i = e.i; i >= 0; i = from[i]) out.push([nodes[i].x, nodes[i].z]); out.reverse();
  // Apply lane offset (shift path points sideways) where the shifted point is free
  if (laneOffset !== 0) {
    for (let i = 1; i < out.length - 1; i++) {
      const prev = out[i - 1], cur = out[i], next = out[i + 1];
      const dx = next[0] - prev[0], dz = next[1] - prev[1], len = Math.hypot(dx, dz) || 1;
      const nx = cur[0] - dz / len * laneOffset;
      const nz = cur[1] + dx / len * laneOffset;
      // Check if shifted point is free (not in water, not on road middle, not near buildings)
      if (w.isFree(nx, nz, .5) && w.waterAt(nx, nz) < w.heightAt(nx, nz) + .5 && w.roadAt(nx, nz) < 200) {
        out[i][0] = nx;
        out[i][1] = nz;
      }
    }
  }
  return { p: out, len: dist[e.i] < 1e9 ? dist[e.i] : 0 };
}

// ---------------------------------------------------------- residents
const FIRST_NAMES = ['Mila', 'Theo', 'Nora', 'Luka', 'Ines', 'Oskar', 'Zoe', 'Emil', 'Aya', 'Hugo', 'Lena', 'Marco', 'Suki', 'Noah', 'Clara', 'Ravi', 'Elsa', 'Bruno', 'Freya', 'Tomas', 'Maya', 'Kenji', 'Rosa', 'Felix', 'Iris', 'Dario', 'Wren', 'Pablo', 'Olive', 'Sami'];
const LAST_NAMES = ['Vega', 'Rossi', 'Muller', 'Silva', 'Garcia', 'Martinez', 'Anderson', 'Taylor', 'Thomas', 'Hernandez', 'Moore', 'Martin', 'Jackson', 'Thompson', 'White', 'Lopez', 'Lee', 'Gonzalez', 'Harris', 'Clark', 'Lewis', 'Robinson', 'Walker', 'Perez', 'Hall', 'Young', 'Allen', 'Sanchez', 'Wright', 'King', 'Scott', 'Green', 'Baker', 'Adams', 'Nelson', 'Hill', 'Ramirez', 'Campbell', 'Mitchell', 'Roberts', 'Carter', 'Phillips', 'Evans', 'Turner', 'Torres', 'Parker', 'Collins', 'Edwards', 'Stewart', 'Flores', 'Morris', 'Nguyen', 'Murphy', 'Rivera', 'Cook', 'Rogers', 'Morgan', 'Peterson', 'Cooper', 'Reed', 'Bailey', 'Bell', 'Gomez', 'Kelly', 'Howard', 'Ward', 'Cox', 'Diaz', 'Richardson', 'Wood', 'Watson', 'Brooks', 'Bennett', 'Gray', 'James', 'Reyes', 'Cruz', 'Hughes', 'Price', 'Myers', 'Long', 'Foster', 'Sanders', 'Ross', 'Morales', 'Powell', 'Sullivan', 'Russell', 'Ortiz', 'Jenkins', 'Gutierrez', 'Perry', 'Butler', 'Barnes', 'Fisher'];
const JOB = { shop: 'Shop and market', cafe: 'Café', harbor: 'Harbor', build: 'Builder', farm: 'Farmer', mine: 'Miner', power: 'Power and water', free: 'New here, looking for work' };
const SAY = {
  shop: ['Fresh tomatoes today, straight from the farm.', 'The desert honey sells out every morning.', 'Need anything? The market is open until evening.'], cafe: ['Best coffee on the island. Also the only coffee.', 'Sit outside, you can hear the fountain.', 'I bake before sunrise. Worth it.'], harbor: ['Take a boat out, the bay is calm today.', 'The sea walls keep the big waves away.', 'There is a cave with glowing crystals under the south cliff.'], build: ['There is room for many more houses here.', 'I fixed the bridge railing this week.', 'Every roof gets its own solar panel.'],
  farm: ['The lavender field smells amazing right now.', 'My sheep keep escaping. Clever ones.', 'We grow almost everything we eat.'], mine: ['The crystals glow even without a lamp.', 'Watch your step near the rails.', 'Follow the trail up from here, it leads to the lake.'], power: ['Three turbines and the desert panels run the whole island.', 'Windy day, lots of power.', 'The river never runs dry, thanks to the lake.'], free: ['I just moved in. I am still finding my way around.', 'Have you walked all the way to the lighthouse yet?', 'I climbed to the summit. My legs hurt, but what a view.', 'I heard there will be a lot of work here soon.'],
  night: ['Late night? The lighthouse looks beautiful now.', 'I am heading home. Good night.'], morning: ['Good morning! The bay is so quiet right now.', 'Morning. Coffee first, then work.'], rest: ['Work is done. Time to relax.', 'I love sitting here in the evening.', 'Going for a swim later. Want to join?'] };
const TALK = [['Did you see the balloon this morning?', 'Yes! Right over the lake.'], ['Coffee?', 'Always.'], ['The match was wild today.', 'We only lost by one!'], ['I saw a deer by the tree houses.', 'Shh, do not scare it.'], ['Are you coming to the bonfire?', 'I am bringing the guitar.'], ['The view from the summit is unreal.', 'Take me with you next time.'], ['My tomatoes are finally red.', 'Then I am coming for dinner.'], ['Race you to the beach.', 'You always win.'], ['New clouds over the mountain.', 'Rain? Never. Not here.'], ['The bay is like glass today.', 'Perfect for the boats.'], ['Who took my hat?', 'It looks better on me.'], ['Fireworks tonight.', 'I will save you a seat.']];
const YELL = { match: ['Pass!', 'Here, here!', 'Shoot!', 'Mine!', 'Nice one!'], cheer: ['Goooal!', 'Yes!', 'What a shot!'], party: ['I love this song!', 'One more!', 'Dance with me!', 'What a night.', 'Look up!'], yoga: ['Breathe in...', 'And hold...', 'My legs are shaking.'], lunch: ['Pass the bread, please.', 'Who cooked this? Amazing.', 'Cheers!', 'More olives?'], kites: ['Look how high it is!', 'Good wind today.', 'Do not let go!'] };
export function residentJobs(places) {
  const [main,east] = places.spots.count;
  const local = 'shop shop cafe cafe harbor harbor harbor build build build farm farm free free free free free free'.split(' ');
  while (local.length < main) local.push(local.length % 3 ? 'free' : 'shop');
  const hillJobs = (roles, start, end) => {
    const jobs = roles.split(' ');
    while (jobs.length < end-start) jobs.push(jobs.length%4 ? 'free' : 'shop');
    return jobs.map(job => [job,start,end]);
  };
  return [
    ...local.map(job => [job,0,main]),
    ...hillJobs('power power farm farm free free free free',main,main+east),
    ...hillJobs('mine mine mine farm',main+east,places.homes.length)
  ];
}

export function makeLife(U, P, crowd, scene, show, jobs) {
  const R = w.rng(31), pick = a => a[R() * a.length | 0], S = P.spots, list = [], H = P.homes, bikes = new THREE.InstancedMesh(bikeKit('#e2725b').build(), paint(U), jobs.length + 1); bikes.frustumCulled = false; bikes.castShadow = true; scene.add(bikes);
  const used = {}; jobs.forEach(([job, a, b], i) => {
    const h = H[a + (used[a] = (used[a] ?? -1) + 1) % Math.max(1, b - a)] || H[0], work = S[job], female = i % 2; crowd.look(i + 1, pick(['#f6cfae', '#e8b48c', '#c98d63', '#a56b45', '#7d4d31', '#fbdcc4']), pick(['#e2725b', '#4f9d8f', '#f2b84b', '#5b86b8', '#c9606f', '#fffaf0', '#7a9e57', '#9b7cc8']), pick(['#4a5a78', '#7a6048', '#3f4a52', '#8a7a62', '#5a4a6a']), pick(['#2b2024', '#5a3825', '#8a5a34', '#d9a657', '#b8462f', '#d8d2cc']), job === 'farm' ? 4 : female ? pick([2, 2, 3]) : pick([1, 1, 4]));
    // Unique names: first 30 get original names, rest get first+last combos
    const name = i < FIRST_NAMES.length ? FIRST_NAMES[i] : FIRST_NAMES[i % FIRST_NAMES.length] + ' ' + LAST_NAMES[Math.floor(i / FIRST_NAMES.length) % LAST_NAMES.length];
    const walkSpeed = 2.0 + R() * 1.0;              // 2.0 - 3.0 m/s
    // Larger lane offset for better lane separation (1-3m)
    const laneOffset = (R() < .5 ? -1 : 1) * (1.0 + R() * 2.0);
    // Small per-activity offsets (0-2 hours), not one big 0-24 offset
    const offHome = R() * 2;      // when to leave/return home
    const offWork = R() * 2;      // when to leave/return work
    const offFun = R() * 2;       // when to go to fun
    const offEvent = R() * .5;    // when to leave for event (0-30 min early)
    list.push({ i: i + 1, name, job, title: JOB[job], h, work: work ? work[(used[job] = (used[job] ?? -1) + 1) % work.length] : null, x: h.x, z: h.z, y: 0, ry: 0, ph: R() * 6, path: null, state: '', offHome, offWork, offFun, offEvent, walkSpeed, laneOffset, size: .93 + R() * .12, said: 0, main: a === 0 });
  });
  const DOES = { shop: 'Selling at the market', cafe: 'Making coffee', harbor: 'Working on the boats', build: 'Building', farm: 'Working in the fields', mine: 'Digging for crystals', power: 'Looking after the power', free: 'Looking around' }, FUN = { sit: 'Sitting on a bench', eat: 'Having a snack', beach: 'Lying in the sun', hike: 'Enjoying the view', fish: 'Fishing' }; let chatT = 1; const chat = (dt, me) => { if ((chatT -= dt) > 0) return; chatT = 1.1 + R() * 1.4; const n = list.filter(p => !p.hidden && !p.path && !(p.bub > 0) && Math.hypot(p.x - me.x, p.z - me.z) < 45); if (!n.length) return; const p = pick(n), e = p.goal.ev; if (e && R() < .75) { const y = p.act === 'cheer' ? YELL.cheer : YELL[e.id]; if (y) { p.txt = pick(y); p.bub = 2.6; return; } } const o = n.find(q => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 4.5); if (!o) return; const c = pick(TALK); p.txt = c[0]; p.bub = 3.4; o.txt = c[1]; o.bub = 6.4; o.wait = 3; };
  const fun = ['sit', 'eat', 'beach', 'sit', 'hike', 'fish', 'beach'], plan = (p, hr) => {
    // Events: check with tiny departure offset (~10 min) to stagger, but event at real time
    const evTime = hr - p.offEvent * .16 + .22;
    const ev = p.main && eventAt(evTime);
    if (ev && (!ev.who || ev.who.includes(p.job))) return 'ev:' + ev.id + ev.from;
    const h = hr - p.offHome * 1.1;
    if (h < 6 || h >= 21.2) return 'home';
    if (h < 7.7) return 'garden';
    if (h < 16.6) return p.work ? 'work' : 'roam' + (h / 2.2 | 0);
    return h < 19.6 ? 'fun' : 'garden';
  };
  const goal = (p, s, hr) => {
    if (s.startsWith('ev:')) {
      // Use same time calculation as plan() for event lookup
      const evTime = hr - p.offEvent * .16 + .22;
      const e = eventAt(evTime);
      const eligible = list.filter(q => q.main && (!e.who || e.who.includes(q.job)));
      const n = eligible.indexOf(p);
      return { ...show.slotOf(e, n), ev: e };
    }
    if (s === 'home' || s === 'garden') return { x: p.h.x + (R() - .5) * 3, z: p.h.z + 1 + R() * 2, ry: R() * 6, act: 'idle' };
    if (s === 'work') return { ...p.work, act: p.job === 'farm' || p.job === 'build' || p.job === 'mine' ? 'work' : 'idle' };
    let k = pick(fun);
    if (!S[k].some(a => Math.hypot(a.x - p.x, a.z - p.z) < 900)) k = 'sit';
    const near = [...S[k]].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    const t = near[R() * Math.min(near.length, 5) | 0];
    return { k, x: t.x + (k === 'hike' ? (R() - .5) * 3 : 0), z: t.z, ry: t.ry, act: k === 'sit' || k === 'beach' || k === 'fish' ? 'sit' : k === 'eat' ? 'sit' : 'idle' };
  };
  let first = true; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(), V = new THREE.Vector3(), O = new THREE.Vector3(), pos = {};
  // animals
  const sk = new Kit(); sk.add(ball(2), '#fffaf0', 0, .62, 0, .38, .36, .55); for (let i = 0; i < 9; i++) sk.add(ball(1), '#fff6e8', Math.cos(i * 2.4) * .24, .72 + Math.sin(i * 1.7) * .13, -.42 + i * .1, .2, .2, .2); sk.add(ball(1), '#4a4048', 0, .82, .62, .16, .18, .22); sk.add(ball(1), '#fffaf0', 0, .98, .55, .16, .1, .14); for (const [x, z] of [[-.2, -.3], [.2, -.3], [-.2, .3], [.2, .3]]) sk.cyl('#4a4048', x, 0, z, .055, .4, { n: 6 }); for (const s of [-1, 1]) sk.add(ball(0), '#4a4048', s * .19, .87, .55, .09, .04, .05);
  const sheep = new THREE.InstancedMesh(sk.build(), paint(U), 36); sheep.castShadow = true; sheep.frustumCulled = false; scene.add(sheep); const flock = [...Array(36)].map((_, i) => { const p = S.pens[i % S.pens.length]; return { p, x: p.x + (R() - .5) * 17, z: p.z + (R() - .5) * 15, ry: R() * 6, t: R() * 9, go: 0, ph: 0 }; });
  const gk = new Kit(); gk.add(ball(1), '#ffffff', 0, 0, 0, .12, .11, .36); gk.add(ball(1), '#ffffff', 0, .07, .34, .09, .09, .11); gk.add(cone(5), '#ffb03c', 0, .05, .5, .035, .14, .035, { r: [PI / 2, 0, 0] }); for (const s of [-1, 1]) { gk.add(box(), '#f2f5f7', s * .35, .03, 0, .6, .03, .24, { x: s }); gk.add(box(), '#8f98a3', s * .85, .03, -.05, .45, .025, .15, { x: s }); }
  const gm = new THREE.MeshLambertMaterial({ vertexColors: true }); gm.onBeforeCompile = s => { s.uniforms.uT = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; uniform float uT;').replace('#include <begin_vertex>', 'vec3 transformed=position; { float g=instanceMatrix[3].x*.3; float f=sin(uT*7.+g*9.)*(.4+.6*smoothstep(-.2,.5,sin(uT*.6+g)))*.55+.12; transformed.y+=abs(part)*abs(position.x)*f; }'); };
  const gulls = new THREE.InstancedMesh(gk.build('part'), gm, 34); gulls.frustumCulled = false; scene.add(gulls); const gp = [...Array(34)].map((_, i) => { const c = i < 14 ? w.map(560, 330) : i < 24 ? w.map(1090, 210) : w.map(570, 730); return { x: c[0], z: c[1], r: 25 + R() * 120, h: 14 + R() * 38, v: (.07 + R() * .1) * (R() < .5 ? 1 : -1), a: R() * 6 }; });
  const dk = new Kit(); dk.add(lathe([[0, -1.2], [.1, -1], [.3, -.3], [.33, .2], [.24, .8], [.09, 1.15], [.05, 1.4], [0, 1.42]], 12), '#6f8fae', 0, 0, 0, 1, 1, 1, { r: [PI / 2, 0, 0] }); dk.add(cone(4), '#5d7c9c', 0, .42, -.1, .06, .4, .24, { r: [-.5, 0, 0] }); dk.add(box(), '#5d7c9c', 0, 0, -1.25, .8, .05, .28); for (const s of [-1, 1]) dk.add(box(), '#5d7c9c', s * .36, -.12, .35, .4, .04, .18, { r: [0, s * .5, -s * .5] }); const dol = [0, 1, 2, 3].map(i => { const m = mesh(dk, U); scene.add(m); return { m, i }; });
  // two buggies that drive around by themselves
  const loop = roadLoop(D.lines[0].p);
  const traffic = [['#f2b84b', .1], ['#5b86b8', .7]].map(([c, a]) => { const v = makeCar(U, c); scene.add(v.g); return { v, s: a * loop.length }; });
  return { list, traffic, job: JOB, say(p, hr) { const pool = hr > 20 || hr < 5.5 ? SAY.night : p.state === 'garden' && hr < 9 ? SAY.morning : p.state === 'fun' ? SAY.rest : SAY[p.job]; return pool[p.said++ % pool.length]; },
    update(dt, t, hr, me, eye = me) {
      chat(dt, eye); let nb = 0; for (const p of list) { if (p.bub > 0) p.bub -= dt; if (p.wait > 0) p.wait -= dt;
        const s = plan(p, hr); if (s !== p.state) { p.state = s; const g = p.goal = goal(p, s, hr); if (first) { p.x = g.x; p.z = g.z; p.path = null; } else { const r = route(p.x, p.z, g.x, g.z, p.laneOffset); p.path = r.p; p.k = 0; p.fast = r.len > 170; } }
        let act = p.goal.act, look = 0, sp = 0; const dm = Math.hypot(me.x - p.x, me.z - p.z);
        if (p.talk > 0) { p.talk -= dt; act = 'talk'; p.ry = turn(p.ry, Math.atan2(me.x - p.x, me.z - p.z), dt * 6); }
        else if (p.path) {
          const q = p.path[p.k], dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz), last = p.k === p.path.length - 1, wheels = p.fast && !w.walkOnly(p.x, p.z);
          sp = wheels ? 9 : p.walkSpeed;
          { const e = Math.hypot(eye.x - p.x, eye.z - p.z); if (e > 170) sp *= wheels ? 7 : 5; }
          if (d < (last ? .3 : 2.2)) { if (last) p.path = null; else p.k++; }
          else {
            const m = Math.min(d, sp * dt);
            // Lane keeping: small continuous sideways force toward path center
            const side = p.laneOffset * .3;
            const ndx = -dz / d * side, ndz = dx / d * side;
            p.x += dx / d * m + ndx * dt * sp * .2;
            p.z += dz / d * m + ndz * dt * sp * .2;
            p.ry = turn(p.ry, Math.atan2(dx, dz), dt * 5);
            // Restore 300m limit for collision checks
            if (Math.hypot(eye.x - p.x, eye.z - p.z) < 300) { pos.x = p.x; pos.z = p.z; pos.y = p.y + .2; w.collide(pos, .35); p.x = pos.x; p.z = pos.z; }
          }
          act = wheels && !w.walkOnly(p.x, p.z) ? 'bike' : 'walk';
          p.ph += dt * sp * (wheels ? .9 : 2.9);
        }
        else if (p.goal.live) { const q = p.goal.live(), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); act = q.act; if (q.slide) { const m = Math.min(1, dt * 3); p.x += dx * m; p.z += dz * m; p.ry = turn(p.ry, q.ry, dt * 5); } else if (d > (p.mv ? .25 : 1)) { p.mv = 1; const m = Math.min(d, (d > 6 ? 7.5 : q.sp) * dt); p.x += dx / d * m; p.z += dz / d * m; p.ry = turn(p.ry, Math.atan2(dx, dz), dt * 8); act = d > 1.2 || q.sp > 4 ? 'run' : 'walk'; sp = q.sp; p.ph += dt * (4 + sp * 1.2); } else { p.mv = 0; p.ry = turn(p.ry, q.ry, dt * 7); } }
        else { p.ry = turn(p.ry, p.goal.ry, dt * 4); if (dm < 5 && act === 'idle') { act = dm < 3.5 ? 'wave' : 'idle'; p.ry = turn(p.ry, Math.atan2(me.x - p.x, me.z - p.z), dt * 5); } }
        p.y = w.groundAt(p.x, p.z, (first ? 1e9 : p.y + .6)); const wl = w.waterAt(p.x, p.z); if (wl - p.y > 1.1) { p.y = wl - 1.18; if (act !== 'sit') act = 'swim'; } p.hidden = s === 'home' && !p.path; p.doing = p.talk > 0 ? 'Talking to you' : p.path ? (act === 'bike' ? 'Cycling' : 'Walking') + (p.goal.ev ? ' to the ' + p.goal.ev.name.toLowerCase() : s === 'work' ? ' to work' : s === 'home' || s === 'garden' ? ' home' : '') : p.goal.ev ? (act === 'watch' || act === 'cheer' && p.goal.pl === undefined ? 'Watching the match' : act === 'guitar' ? 'Playing the guitar' : act === 'dance' ? 'Dancing by the fire' : p.goal.ev.doing) : p.hidden ? 'Asleep' : s === 'work' ? DOES[p.job] : s === 'garden' ? 'In the garden' : p.goal.k ? FUN[p.goal.k] : 'Looking around'; p.act = act; crowd.pose(p.i, act, p.ph, 1, t, look); const bk = act === 'bike'; crowd.place(p.i, p.x, p.y + (act === 'sit' || act === 'eat' ? .02 : 0), p.z, p.ry, p.hidden ? 0 : p.size); if (bk) { Eu.set(0, p.ry, 0); M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(Eu), O.set(1, 1, 1)); bikes.setMatrixAt(nb++, M); }
      } bikes.count = nb; bikes.instanceMatrix.needsUpdate = true; first = false;
      flock.forEach((s, i) => { if ((s.t -= dt) < 0) { s.go = R() < .5 ? .7 : 0; s.t = 2 + R() * 6; if (s.go) s.to = Math.atan2(s.p.x + (R() - .5) * 15 - s.x, s.p.z + (R() - .5) * 13 - s.z); } if (s.go) { s.ry = turn(s.ry, s.to, dt * 2); const nx = s.x + Math.sin(s.ry) * s.go * dt, nz = s.z + Math.cos(s.ry) * s.go * dt; if (Math.hypot(nx - s.p.x, nz - s.p.z) < 10.5) { s.x = nx; s.z = nz; } s.ph += dt * 9; } Eu.set(s.go ? 0 : .16 * Math.max(0, Math.sin(t * .7 + i)), s.ry, 0); M.compose(V.set(s.x, Y(s.x, s.z) + Math.abs(Math.sin(s.ph)) * .06 * (s.go ? 1 : 0), s.z), Q.setFromEuler(Eu), O.setScalar(.85 + (i % 5) * .08)); sheep.setMatrixAt(i, M); }); sheep.instanceMatrix.needsUpdate = true;
      gp.forEach((g, i) => { const a = g.a + t * g.v; Eu.set(0, -a + (g.v > 0 ? PI : 0), g.v > 0 ? .3 : -.3); const x = g.x + Math.cos(a) * g.r, z = g.z + Math.sin(a) * g.r * .7; M.compose(V.set(x, Math.max(g.h, Y(x, z) + 9) + Math.sin(t * .4 + i) * 3, z), Q.setFromEuler(Eu), O.set(1.5, 1.5, 1.5)); gulls.setMatrixAt(i, M); }); gulls.instanceMatrix.needsUpdate = true;
      const [bx, bz] = w.map(545, 345); dol.forEach(({ m, i }) => { const a = t * .11 + i * .09, c = (t * .42 + i * .23) % 1, r = 78, x = bx + Math.cos(a) * r * 1.4, z = bz + Math.sin(a) * r * .5; m.position.set(x, Math.sin(c * PI * 2) * 1.7 - .8, z); m.rotation.set(-Math.cos(c * PI * 2) * .8, Math.atan2(-Math.sin(a) * 1.4, Math.cos(a) * .5), 0, 'YXZ'); });
      for (const c of traffic) { const block = Math.hypot(me.x - c.v.g.position.x, me.z - c.v.g.position.z) < 7; if (!block) c.s = (c.s + dt * 4.2) % loop.length; const at = s => { const i = Math.floor(s), f = s - i, a = loop[i % loop.length], b = loop[(i + 1) % loop.length]; return [w.lerp(a[0], b[0], f), w.lerp(a[1], b[1], f)]; }, [x, z] = at(c.s), b = at(c.s + 1.6), dx = b[0] - x, dz = b[1] - z; settle(c.v, x, z, Math.atan2(dx, dz), 1e9);

      // Barrier check for traffic cars
      const o = c.v.g.position;
      const dist = Math.hypot(o.x, o.z);
      if (dist > BARRIER_RADIUS) {
        const scale = BARRIER_RADIUS / dist;
        o.x *= scale;
        o.z *= scale;
      }

      if (!block) for (const q of c.v.wheels) q.children[0].rotation.x += dt * 19; }
    } };
}
export function turn(a, b, k) { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * Math.min(1, k); }
const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), MM = new THREE.Matrix4();
export function vehicleGround(v, x, z, ry, y, step, center, rotation) {
  const s = Math.sin(ry), c = Math.cos(ry), l = v.len, bike = v.type === 'bike', q = bike ? .01 : .85;
  const g = (a, b) => w.groundAt(x + s * a + c * b, z + c * a - s * b, y, step);
  let a = g(l, 0), b = g(-l, 0);
  // An axle past a ledge would otherwise pitch the chassis toward the lower surface.
  if (!bike && Math.abs(a + b - 2 * center) > .6) {
    if (a < center && center - a > Math.abs(b - center)) a = 2 * center - b;
    else if (b < center && center - b > Math.abs(a - center)) b = 2 * center - a;
  }
  const rise = a - b;
  f.set(s * 2 * l, rise, c * 2 * l).normalize();
  if (bike) r.set(c, 0, -s);
  else r.set(c * 2 * q, g(0, q) - g(0, -q), -s * 2 * q).normalize();
  u.crossVectors(f, r).normalize(); r.crossVectors(u, f);
  rotation.setFromRotationMatrix(MM.makeBasis(r, u, f));
  return { height: Math.max((a + b) / 2, center), rise };
}
export function settle(v, x, z, ry, y) {
  const { height, rise } = vehicleGround(v, x, z, ry, y, 1.4, w.groundAt(x, z, y, 1.4), v.g.quaternion);
  v.g.position.set(x, height, z);
  return rise;
}

export function roadLoop(p) {
  // each buggy keeps to the right, and goes round a roundabout with the island on its left
  const round = (c, a, b, R = w.ROUND.mid) => { const [cx, cz] = c, from = Math.atan2(a[1] - cz, a[0] - cx); let by = from - Math.atan2(b[1] - cz, b[0] - cx); while (by < .3) by += 2 * PI; const n = Math.ceil(by * R / 2); return [...Array(n + 1)].map((_, i) => [cx + Math.cos(from - by * i / n) * R, cz + Math.sin(from - by * i / n) * R]); };
  const lane = way => {
    const q = []; for (let i = 0; i < p.length - 2; i += 2) for (let t = 0; t < 1; t += .25) q.push([w.lerp(p[i], p[i + 2], t), w.lerp(p[i + 1], p[i + 3], t)]); if (way < 0) q.reverse();
    const side = q.map(([x, z], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [x - dz / l * 1.8, z + dx / l * 1.8]; });
    for (const [cx, cz] of w.rounds) { const R = w.ROUND.mid, near = i => Math.hypot(q[i][0] - cx, q[i][1] - cz) < R + 3; let a = q.findIndex((_, i) => near(i)); if (a < 1) continue; let b = a; while (b < q.length - 1 && near(b + 1)) b++; if (b >= q.length - 1) continue;
      const arc = round([cx, cz], side[a], side[b]); q.splice(a, b - a + 1, ...arc); side.splice(a, b - a + 1, ...arc); }
    return side.filter(([x, z]) => ends.every(([a, b], i) => (i === 0 && !ring) || Math.hypot(x - a, z - b) > w.ROUND.mid + 3));
  };
  // even one-metre steps with the corners rounded off, so a buggy never snaps to a new heading
  const smooth = a => { let o = [], left = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); for (; left < d; left++) o.push([w.lerp(p[0], q[0], left / d), w.lerp(p[1], q[1], left / d)]); left -= d; } for (let n = 0; n < 4; n++) o = o.map((p, i) => { const u = o[(i + o.length - 1) % o.length], v = o[(i + 1) % o.length]; return [(u[0] + 2 * p[0] + v[0]) / 4, (u[1] + 2 * p[1] + v[1]) / 4]; }); return o; };
  // At the harbor the lanes join directly across the end of the road.
  const ring = w.rounds.some(([x,z]) => Math.hypot(x-p.at(-2),z-p.at(-1)) < 3);
  const ends = [p.slice(-2), p.slice(0, 2)], there = lane(1), back = lane(-1), last = a => a[a.length - 1], raw = [...there, ...round(ends[0], last(there), back[0], ring ? w.ROUND.mid : 1.8), ...back, ...round(ends[1], last(back), there[0])], loop = smooth(raw);
  return loop;
}