// Beach furniture: striped parasols, towels, coolers, baskets, balls and toys.
// Every set is deterministic from a seed and fits in a ~5 m circle.
import * as THREE from 'three';
import { Kit, mesh, orb, box, cyl, slab, ring, lathe } from './kit.js';

const hex = n => n.toString(16).padStart(6, '0');
function rng(seed) {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a |= 0; a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 2 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const PALETTES = [
  ['#e2725b', '#fffaf0'], ['#4f9d8f', '#fffaf0'], ['#e8a33d', '#fffaf0'],
  ['#c7a6ff', '#fffaf0'], ['#e5483f', '#f7e3b5'], ['#2f8f8f', '#ffd98e']
];
const TOWELS = ['#ffd98e', '#7fd6e8', '#e2725b', '#4f9d8f', '#c7a6ff', '#f4a7b9', '#fffaf0'];

function panelGeo(cx, cy, r, ry, a0, a1, sag) {
  const P = [], n = 3;
  const pt = (a, f) => {
    const rr = r * f, y = cy - ry * f - (f > .98 ? sag * (Math.sin((a - a0) / (a1 - a0) * Math.PI)) : 0);
    return [Math.cos(a) * rr, y, Math.sin(a) * rr];
  };
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
    for (let j = 0; j < 3; j++) {
      const f0 = j / 3, f1 = (j + 1) / 3;
      const p = pt(a, f0), q = pt(b, f0), u = pt(a, f1), v = pt(b, f1);
      P.push(...p, ...u, ...q, ...q, ...u, ...v);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

export function beachSet(k, opts = {}) {
  const R = rng(opts.seed ?? 1);
  const c = opts.colors || PALETTES[(opts.seed ?? 0) % PALETTES.length];
  const style = opts.style || 'stripe';
  const white = '#fffaf0', wood = '#b98552', dark = '#3b3947', steel = '#cfd8dc';
  const H = 2.62 + (opts.h ?? 0), Rr = 1.72 + R() * .22;

  // --- parasol base, pole and canopy
  k.add(latheBase(), '#7a7a80', 0, 0, 0);
  k.cyl(wood, 0, 0, 0, .045, H + .5, { n: 8 });
  k.add(ring(.055, 10), steel, 0, 1.4, 0, .1, .1, .1);
  const apex = H + .56, rimY = H - .02, sag = .14;
  const n = 8, baseA = R() * Math.PI;
  for (let i = 0; i < n; i++) {
    const a0 = baseA + i / n * Math.PI * 2, a1 = baseA + (i + 1) / n * Math.PI * 2;
    const col = style === 'solid' ? c[0] : style === 'scallop' ? (i % 2 ? c[1] : c[0]) : (i % 2 ? c[1] : c[0]);
    k.add(panelGeo(0, apex, Rr, apex - rimY, a0, a1, style === 'scallop' ? sag * 2 : sag), col, 0, 0, 0, 1, 1, 1, { dark: .06 });
    // hanging valance: every second panel gets a little flap
    if (style !== 'solid' || i % 2 === 0) {
      const am = (a0 + a1) / 2, rr = Rr * .97;
      k.add(box(), i % 2 ? c[0] : c[1], Math.cos(am) * rr, rimY - .13, Math.sin(am) * rr, .42, .2, .03, { r: [0, -(am + Math.PI / 2), 0] });
    }
    k.beam(wood, [Math.cos(a0) * .08, apex - .06, Math.sin(a0) * .08], [Math.cos(a0) * Rr * .985, rimY - .02, Math.sin(a0) * Rr * .985], .014);
  }
  k.beam(wood, [Math.cos(baseA) * Rr, rimY, Math.sin(baseA) * Rr], [Math.cos(baseA + Math.PI) * Rr, rimY, Math.sin(baseA + Math.PI) * Rr], .015);
  k.add(orb(10), steel, 0, apex + .05, 0, .075, .11, .075);
  k.beam(steel, [0, apex + .03, 0], [0, apex + .24, 0], .012);

  // --- two towels
  const t1 = { x: 1.35, z: .35, ry: .3 + R() * .3 }, t2 = { x: -.6, z: -1.5, ry: 1.2 + R() * .5 };
  const tc1 = opts.towel || TOWELS[(opts.seed ?? 0) % TOWELS.length], tc2 = TOWELS[((opts.seed ?? 0) + 3) % TOWELS.length];
  for (const [t, col] of [[t1, tc1], [t2, tc2]]) {
    k.push(t.x, .02, t.z, t.ry);
    k.add(slab(1.02, 2.0, .08, .045, .015), col, 0, 0, 0, 1, 1, .96);
    k.add(slab(1.04, .16, .08, .012, .004), white, 0, .044, .62);
    k.add(slab(1.04, .16, .08, .012, .004), white, 0, .044, -.62);
    k.add(slab(1.02, .06, .08, .01, .003), white, 0, .042, .32);
    k.pop();
  }

  // --- cooler with drinks
  k.push(-.55, 0, 1.15, -.35 + R() * .5);
  k.box('#eef3f5', 0, 0, 0, .72, .38, .44);
  k.box('#4f9d8f', 0, .12, .222, .72, .1, .012);
  k.box('#4f9d8f', 0, .12, -.222, .72, .1, .012);
  k.box('#4f9d8f', 0, .38, 0, .74, .09, .46);
  k.box('#eef3f5', 0, .47, 0, .77, .04, .49);
  k.beam(steel, [-.3, .52, 0], [.3, .52, 0], .025);
  k.cyl(dark, .2, .53, .08, .045, .16, { n: 8 });
  k.cyl('#7fd6e8', .2, .69, .08, .04, .14, { n: 8 });
  k.cyl('#e2725b', .2, .53, -.08, .045, .16, { n: 8 });
  k.beam('#fffaf0', [.2, .71, .08], [.2, .78, .02], .018);
  k.pop();

  // --- straw basket with rolled blanket and a beach ball beside it
  k.push(.45, 0, -.95, R());
  k.add(lathe([[.11, 0], [.23, .04], [.27, .28], [.29, .3], [.26, .3], [.22, .08], [0, .06]], 14), '#c99a66', 0, 0, 0);
  k.add(ring(.28, 14), '#a77b4e', 0, .29, 0, .09, .09, .09);
  k.beam('#c99a66', [-.27, .3, 0], [0, .62, 0], .025);
  k.beam('#c99a66', [.27, .3, 0], [0, .62, 0], .025);
  k.cyl('#7fd6e8', 0, .34, 0, .14, .44, { n: 10 });
  k.add(ring(.14, 10), '#fffaf0', 0, .5, .2, .14, .14, .14, { r: [Math.PI / 2, 0, 0] });
  k.pop();
  k.push(.95, 0, 1.0, .3);
  k.add(orb(14), white, 0, .19, 0, .21, .21, .21);
  for (let i = 0; i < 3; i++) k.add(ring(.13, 14), i % 2 ? c[0] : '#4f9d8f', 0, .19, 0, .215, .19, .215, { r: [i * .6, i * .9, 0] });
  k.pop();

  // --- bucket, spade and flip-flops
  k.push(1.85, 0, -.55, R() * 6);
  k.cyl(c[0], 0, 0, 0, .12, .28, { n: 12, top: 1.28 });
  k.add(cyl(12), '#fffaf0', 0, .27, 0, .15, .025, .15);
  k.beam(steel, [-.15, .28, 0], [-.12, .44, 0], .012);
  k.beam(steel, [.15, .28, 0], [.12, .44, 0], .012);
  k.beam(steel, [-.12, .44, 0], [.12, .44, 0], .012);
  k.pop();
  k.push(2.15, 0, .25, .7);
  k.add(slab(.18, .4, .07, .03, .01), '#ffd98e', 0, .02, 0);
  k.beam('#b98552', [0, .03, -.18], [0, .03, .32], .022);
  k.beam('#b98552', [0, .03, .32], [0, .55, .38], .02);
  k.add(slab(.22, .2, .08, .035, .012), '#ffd98e', 0, .55, .4);
  k.pop();
  for (const [x, z, ry] of [[-.05, 2.1, .3], [.28, 2.16, -.4]]) {
    k.push(x, .01, z, ry);
    k.add(slab(.26, .52, .12, .035, .03), c[0], 0, 0, 0);
    k.beam('#fffaf0', [-.05, .035, .16], [.02, .035, -.02], .018);
    k.beam('#fffaf0', [.05, .035, .16], [.02, .035, -.02], .018);
    k.pop();
  }
}

function latheBase() {
  const pts = [[.3, 0], [.33, .04], [.26, .12], [.1, .2], [.065, .24]];
  const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 14);
  g.computeVertexNormals();
  return g;
}

export function makeBeachSet(U, opts = {}) {
  const g = new THREE.Group(), k = new Kit();
  beachSet(k, opts);
  const m = mesh(k, U);
  g.add(m);
  if (opts.tilt) { g.rotation.x = opts.tilt[0] || 0; g.rotation.z = opts.tilt[1] || 0; }
  return g;
}
