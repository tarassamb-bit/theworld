// Coastline structures: masonry sea walls, a stone watchtower and two lighthouses.
// All add* helpers draw into a shared Kit in local space (base at y = 0, +x along
// a wall run, +z seaward) and return the heights the caller needs for collisions.
import * as THREE from 'three';
import { box, cyl, orb, ring, lathe, prism } from './kit.js';

const DARK = '#3b3947';
const STONE = ['#e4dccf', '#f5efe4', '#eadfcb', '#d8ccb8'];
function rng(seed) {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a |= 0; a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 2 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function opening(k, ang, y, r, w, h, opt = {}) {
  const x = Math.sin(ang) * r, z = Math.cos(ang) * r, ry = ang;
  k.add(box(), opt.col || '#2f3440', x, y, z, w, h, .16, { r: [0, ry, 0] });
  k.add(box(), opt.frame || '#f5efe4', x, y + h / 2 + .07, z, w + .24, .14, .22, { r: [0, ry, 0] });
  k.add(box(), opt.frame || '#f5efe4', x, y - h / 2 - .07, z, w + .3, .14, .26, { r: [0, ry, 0] });
  k.add(box(), opt.frame || '#f5efe4', x + Math.cos(ang) * (w / 2 + .05), y, z - Math.sin(ang) * (w / 2 + .05), .1, h, .14, { r: [0, ry, 0] });
  k.add(box(), opt.frame || '#f5efe4', x - Math.cos(ang) * (w / 2 + .05), y, z + Math.sin(ang) * (w / 2 + .05), .1, h, .14, { r: [0, ry, 0] });
  if (opt.sill !== false) k.add(box(), opt.frame || '#f5efe4', x, y - h / 2 - .14, z + Math.cos(ang) * .04, w + .36, .1, .32, { r: [0, ry, 0] });
}

// ---------------------------------------------------------------- sea wall
export function addSeawallSegment(k, opts = {}) {
  const R = rng(opts.seed ?? 1), l = (opts.l ?? 11) + .06, hw = 3.5;
  const h = opts.h ?? 2.6, deckY = h + .26;
  // Body reaching down to the sea bed, plus a rough footing course
  k.box(STONE[3], 0, -16, 0, l, h + 16 - .6, hw * 2);
  k.box(STONE[2], 0, -3.2, 0, l + .26, 3.9, hw * 2 + .56);
  k.box(STONE[0], 0, .45, 0, l + .1, .8, hw * 2 + .34);
  // Weathered waterline: algae skirt and barnacle speckles
  k.box('#667b70', 0, -.85, 0, l + .16, 1.8, hw * 2 + .44, { dark: .18 });
  k.box('#7c927f', 0, -.25, 0, l + .2, 1.0, hw * 2 + .48, { dark: .12 });
  for (const s of [-1, 1]) for (let i = 0; i < 3 + Math.round(l / 5); i++) {
    const x = -l / 2 + .5 + R() * (l - 1), y = .2 + R() * 1.1;
    k.add(orb(8), pick(R, ['#8fa392', '#9db0a0', '#5f7468']), x, y, s * (hw + .29), .13 + R() * .14, .09 + R() * .1, .13 + R() * .12, { dark: .15 });
  }
  // Horizontal string courses
  for (const y of [2.18, 4.9]) k.box(STONE[1], 0, y, 0, l + .16, .16, hw * 2 + .3);
  // Pilasters and little wedged buttresses along the seaward face (-z)
  const bays = Math.max(3, Math.round(l / 2.4));
  for (let i = 0; i <= bays; i++) {
    const x = -l / 2 + l * i / bays;
    k.box(STONE[i % 2 ? 0 : 1], x, .3, -hw - .16, .44, h - .4, .36);
    k.box(STONE[1], x, h - .34, -hw - .2, .62, .3, .44);
    if (i % 2 === 0) k.add(prism(), STONE[2], x, -.3, -hw - .4, .78, 1.5, .5, { dark: .1 });
    if (i > 0 && i < bays) for (const s of [-1, 1]) k.add(box(), '#cfc4b2', x, h - .76, s * (hw + .02), .3, .16, .2, { r: [0, 0, 0], dark: .2 });
  }
  // Cornice and seaward drain spouts
  k.box(STONE[1], 0, h - .18, 0, l + .32, .2, hw * 2 + .76);
  k.box(STONE[0], 0, h - .34, -hw - .22, l + .08, .2, .34, { dark: .1 });
  for (let i = 0; i < Math.max(1, Math.round(l / 5.5)); i++) {
    const x = -l / 2 + (i + .5) * l / Math.max(1, Math.round(l / 5.5));
    k.add(cyl(6), '#5f6b70', x, h - .3, -hw - .62, .1, .44, .1, { r: [Math.PI / 2, 0, 0] });
    k.add(ring(.035, 10), '#3b3947', x + 1.1, h * .48, -hw - .37, .2, .2, .2, { r: [0, 0, 0] });
    k.add(ring(.035, 10), '#3b3947', x + 1.1, h * .48 - .27, -hw - .37, .1, .1, .1, { r: [Math.PI / 2, 0, 0] });
  }
  // Deck / coping slab
  k.box(STONE[1], 0, h + .02, 0, l + .2, .26, hw * 2 + .7);
  for (let i = 0; i < Math.round(l / 2); i++) {
    const x = -l / 2 + (i + .5) * l / Math.round(l / 2);
    k.box(STONE[i % 3], x, h + .27, 0, l / Math.round(l / 2) - .04, .035, hw * 2 + .56, { dark: .12 });
  }
  // Seaward parapet with merlons and cap stones
  k.box(STONE[0], 0, deckY, -hw - .2, l, .82, .46, { dark: .08 });
  k.box(STONE[1], 0, deckY + .8, -hw - .2, l + .14, .12, .6);
  const mer = Math.max(2, Math.round(l / 1.8));
  for (let i = 0; i < mer; i++) {
    const x = -l / 2 + (i + .5) * l / mer;
    k.box(STONE[2], x, deckY + .92, -hw - .2, l / mer * .5, .36, .58, { dark: .12 });
    k.box(STONE[1], x, deckY + 1.28, -hw - .2, l / mer * .56, .08, .64);
  }
  // Landward kerb, bollards and a low chain rail
  k.box(STONE[0], 0, deckY, hw + .16, l, .34, .36);
  for (let i = 0; i <= Math.round(l / 2.2); i++) {
    const x = -l / 2 + .45 + i * (l - .9) / Math.max(1, Math.round(l / 2.2));
    k.cyl('#4b4f58', x, deckY + .3, hw + .46, .055, .68, { n: 6 });
    k.add(orb(8), '#4b4f58', x, deckY + 1.0, hw + .46, .075, .075, .075);
    if (i < Math.round(l / 2.2)) {
      const x2 = x + (l - .9) / Math.max(1, Math.round(l / 2.2));
      k.beam('#8b8f98', [x, deckY + .82, hw + .46], [x2, deckY + .82, hw + .46], .02);
      k.beam('#8b8f98', [x, deckY + .52, hw + .46], [x2, deckY + .52, hw + .46], .02);
    }
  }
  return { deckY: h + .26, top: deckY + 1.36 };
}

// ---------------------------------------------------------------- watchtower
export function addWatchtower(k, opts = {}) {
  const R = rng(opts.seed ?? 1), y0 = -4, top = 13.9;
  // Footing and battered stone shaft
  k.add(lathe([[4.6, -4], [4.35, -.6], [4.05, .4], [3.9, 1.1], [3.45, 8], [3.05, 12], [3.1, 12.9]], 16), '#e4dccf', 0, 0, 0, 1, 1, 1, { dark: .18 });
  k.add(lathe([[3.9, 1.0], [3.82, 1.5]], 16), '#f5efe4', 0, 0, 0);
  k.add(lathe([[3.2, 8.3], [3.12, 8.7]], 16), '#f5efe4', 0, 0, 0);
  k.add(lathe([[4.1, .35], [4.25, .5]], 16), '#d8ccb8', 0, 0, 0);
  // Corbelled gallery and parapet
  k.add(lathe([[3.05, 12.5], [3.9, 13.35], [4.45, 13.6], [4.45, 14.1], [0, 14.1]], 18), '#f0e6d4', 0, 0, 0, 1, 1, 1, { dark: .12 });
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * 6.283;
    k.box('#f0e6d4', Math.cos(a) * 4.2, 14.12, Math.sin(a) * 4.2, .95, .95, .78, { r: [0, -a, 0] });
    if (i % 2 === 0) k.box('#e4dccf', Math.cos(a) * 4.35, 15.07, Math.sin(a) * 4.35, 1.15, .32, .9, { r: [0, -a, 0] });
  }
  // Timber hoarding door and slit windows
  opening(k, 0, 1.45, 4.02, .98, 2.1, { col: '#7d5a3f', frame: '#c9b79a', sill: false });
  k.box(DARK, 0, 3.35, 3.86, 1.7, .22, .3);
  for (const [a, y] of [[1.2, 5.2], [3.5, 7.4], [5.1, 4.2], [2.4, 10.2], [4.4, 2.6], [0, 8.1]]) opening(k, a, y, 4.02 - y * .082 - .22, .34, .86, { frame: '#c9b79a' });
  // Banners and brazier
  for (const a of [.9, 2.5, 4.1, 5.7]) {
    const x = Math.sin(a) * 3.42, z = Math.cos(a) * 3.42, y = 12.85;
    k.beam('#7d5a3f', [x, y, z], [x * 1.24, y + 2.6, z * 1.24], .05);
    k.add(box(), opts.banner || '#7a5cc0', x * 1.22, y + 2.25, z * 1.22, .85, 1.35, .04, { r: [0, a, .08] });
  }
  k.cyl(DARK, 0, 14.1, 0, .55, .5, { n: 10, top: 1.5 });
  k.add(orb(10), '#ffb45e', 0, 14.8, 0, .4, .34, .4, { g: 1.6 });
  k.add(ring(.04, 12), DARK, 0, 15.4, 0, .42, .42, .42, { r: [Math.PI / 2, 0, 0] });
  // Window glow and wall lantern at the door
  k.add(orb(8), '#ffe6b0', 0, 4.85, 4.05, .14, .16, .14, { g: 1.35 });
  return { deckY: 14.1, deckR: 3.7, poleR: 4.2, wallTop: 13.8, top };
}

// ---------------------------------------------------------------- lighthouses
export function addLighthouseClassic(k, opts = {}) {
  const white = opts.white || '#fffaf0', stripe = opts.stripe || '#e5483f';
  // Stone plinth with steps and storm door
  k.add(lathe([[6.2, -4], [6.0, 0], [5.4, .55], [5.2, 1.05]], 24), '#e4dccf', 0, 0, 0, 1, 1, 1, { dark: .2 });
  k.add(lathe([[5.7, .2], [5.5, .85]], 24), '#d8ccb8', 0, 0, 0);
  k.cyl('#cfc4b2', 0, 1.0, 5.9, 1.15, .2, { n: 12 });
  k.cyl('#d8ccb8', 0, 0, 6.35, 1.4, .14, { n: 12 });
  // Tower shaft with two painted bands
  k.add(lathe([[5.1, 1.0], [4.35, 2], [4.05, 6.5], [3.6, 12.5], [3.2, 18.5], [2.95, 21.5], [3.02, 22.4]], 24), white, 0, 0, 0, 1, 1, 1, { dark: .12 });
  k.add(lathe([[4.1, 6.0], [3.62, 12.2]], 24), stripe, 0, 0, 0, 1.03, 1, 1.03);
  k.add(lathe([[3.27, 15.6], [2.96, 20.2]], 24), stripe, 0, 0, 0, 1.03, 1, 1.03);
  k.add(lathe([[4.12, 5.8], [4.06, 6.1]], 24), '#f5efe4', 0, 0, 0);
  k.add(lathe([[3.3, 15.4], [3.25, 15.7]], 24), '#f5efe4', 0, 0, 0);
  // Lantern gallery: corbels, deck, rails
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.283;
    k.add(prism(), '#e9e2d6', Math.cos(a) * 3.05, 22.45, Math.sin(a) * 3.05, .5, .72, .75, { r: [0, -a + Math.PI / 2, 0] });
  }
  k.add(lathe([[3.0, 22.5], [4.15, 23.25], [4.15, 23.6], [0, 23.6]], 24), '#f5efe4', 0, 0, 0, 1, 1, 1, { dark: .1 });
  k.add(ring(.035, 28), DARK, 0, 24.72, 0, 3.95, 3.95, 3.95, { r: [Math.PI / 2, 0, 0] });
  k.add(ring(.025, 28), DARK, 0, 24.16, 0, 3.95, 3.95, 3.95, { r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 16; i++) {
    const a = i * .3927;
    k.cyl(DARK, Math.cos(a) * 3.95, 23.6, Math.sin(a) * 3.95, .04, 1.15, { n: 4 });
    k.add(orb(8), DARK, Math.cos(a) * 3.95, 24.78, Math.sin(a) * 3.95, .062, .062, .062);
  }
  // Lantern room: base, glass, mullions, cornice and cap
  k.cyl('#fffaf0', 0, 23.6, 0, 2.05, .75, { n: 16 });
  k.cyl('#bfe6ee', 0, 24.3, 0, 1.9, 2.45, { n: 16, top: 1.02 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283;
    k.cyl(DARK, Math.cos(a) * 1.93, 24.3, Math.sin(a) * 1.93, .07, 2.5, { n: 4 });
  }
  k.add(ring(.05, 24), DARK, 0, 25.5, 0, 1.98, 1.98, 1.98, { r: [Math.PI / 2, 0, 0] });
  k.add(orb(12), '#ffe9a8', 0, 25.1, 0, .9, 1.12, .9, { g: 2 });
  k.cyl('#fffaf0', 0, 26.7, 0, 2.75, .45, { n: 18 });
  k.add(lathe([[2.75, 27.15], [2.55, 27.5], [1.3, 29.0], [.25, 29.85], [.1, 30.25]], 20), stripe, 0, 0, 0, 1, 1, 1, { dark: .1 });
  k.add(orb(10), '#e2b04a', 0, 30.4, 0, .24, .24, .24);
  k.cyl(DARK, 0, 30.5, 0, .035, 1.2, { n: 4 });
  k.beam(DARK, [-.35, 31.5, 0], [.4, 31.5, 0], .025);
  k.add(box(), stripe, .45, 31.5, 0, .5, .3, .03, { r: [0, 0, 0] });
  // Door and windows spiralling up the tower
  k.add(box(), '#2f3440', 0, 2.05, 5.06, 1.05, 2.0, .26);
  k.add(box(), '#e4dccf', 0, 3.22, 5.1, 1.45, .26, .34);
  for (const s of [-1, 1]) k.add(box(), '#e4dccf', s * .64, 2.05, 5.08, .22, 2.1, .3);
  k.add(orb(8), '#ffe6b0', .72, 2.75, 5.12, .09, .13, .09, { g: 1.3 });
  for (const [a, y] of [[2.1, 4.2], [4.1, 8.4], [.4, 11.6], [2.6, 16.0], [4.8, 19.2], [1.1, 21.0], [3.6, 6.2], [5.5, 14.2]]) {
    opening(k, a, y, 4.02 - (y - 2) * .088 + .02, .34, .82, { frame: '#f5efe4' });
  }
  // Little roof vents around the base
  for (let i = 0; i < 4; i++) {
    const a = .78 + i * 1.5708;
    k.add(box(), '#cfc4b2', Math.sin(a) * 5.55, 1.08, Math.cos(a) * 5.55, .5, .16, .34, { r: [0, a, 0] });
  }
  return { lightY: 25.1, wallTop: 23.3, poleR: 4.55, deckY: 23.6, deckR: 2.9, top: 31.5 };
}

export function addLighthouseBay(k, opts = {}) {
  const body = opts.body || '#f2ead9', band = opts.band || '#2f8f8f', R = rng(opts.seed ?? 7);
  // Octagonal stone plinth and landward step
  k.add(lathe([[4.0, -4], [3.8, 0], [3.45, .6], [3.3, 1.2]], 16), '#d8ccb8', 0, 0, 0, 1, 1, 1, { dark: .2 });
  k.cyl('#e4dccf', 0, 1.1, 3.55, .95, .22, { n: 10 });
  k.cyl('#cfc4b2', 0, .35, 4.15, 1.1, .16, { n: 10 });
  // Tapered octagonal shaft with two teal bands
  k.add(lathe([[3.3, 1.1], [2.95, 2.2], [2.7, 6.5], [2.35, 10.5], [2.05, 13.5], [2.1, 14.2]], 8), body, 0, 0, 0, 1, 1, 1, { dark: .14 });
  k.add(lathe([[2.75, 5.4], [2.42, 8.1]], 8), band, 0, 0, 0, 1.035, 1, 1.035);
  k.add(lathe([[2.22, 11.2], [2.04, 13.1]], 8), band, 0, 0, 0, 1.035, 1, 1.035);
  k.add(lathe([[2.76, 5.2], [2.72, 5.52]], 8), '#e9e2d6', 0, 0, 0);
  // Galley gallery
  k.add(lathe([[2.05, 13.65], [2.8, 14.15], [2.9, 14.55], [0, 14.55]], 16), '#e9e2d6', 0, 0, 0, 1, 1, 1, { dark: .1 });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.283;
    k.cyl(DARK, Math.cos(a) * 2.72, 14.55, Math.sin(a) * 2.72, .045, .95, { n: 4 });
  }
  k.add(ring(.03, 20), DARK, 0, 15.48, 0, 2.72, 2.72, 2.72, { r: [Math.PI / 2, 0, 0] });
  // Lantern cage, lamp and striped roof
  k.cyl('#fffaf0', 0, 14.55, 0, 1.35, .5, { n: 12 });
  k.cyl('#bfe6ee', 0, 15.05, 0, 1.3, 1.5, { n: 12, top: 1.02 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * 6.283;
    k.cyl(DARK, Math.cos(a) * 1.32, 15.05, Math.sin(a) * 1.32, .055, 1.55, { n: 4 });
  }
  k.add(orb(12), '#ffe9a8', 0, 15.55, 0, .64, .78, .64, { g: 2 });
  k.cyl('#fffaf0', 0, 16.5, 0, 1.75, .32, { n: 14 });
  k.add(lathe([[1.75, 16.82], [1.55, 17.15], [.75, 18.35], [.16, 19.05], [.06, 19.35]], 16), band, 0, 0, 0, 1, 1, 1, { dark: .1 });
  k.add(orb(10), '#e2b04a', 0, 19.48, 0, .18, .18, .18);
  k.cyl(DARK, 0, 19.55, 0, .028, .8, { n: 4 });
  // Storm door, hanging lamp and slit windows
  k.add(box(), '#7d5a3f', 0, 2.0, 3.42, .9, 1.85, .24);
  k.add(box(), '#e4dccf', 0, 3.02, 3.44, 1.25, .22, .32);
  for (const s of [-1, 1]) k.add(box(), '#e4dccf', s * .53, 2.0, 3.43, .2, 1.95, .28);
  k.beam(DARK, [.62, 3.0, 3.55], [.62, 2.75, 3.85], .03);
  k.add(orb(8), '#ffe6b0', .62, 2.66, 3.88, .11, .15, .11, { g: 1.35 });
  for (const [a, y] of [[.9, 4.1], [2.4, 6.0], [4.0, 4.6], [5.3, 7.4], [1.5, 9.0], [3.3, 10.4], [5.0, 11.8], [2.1, 12.3]]) {
    const r = 3.0 - (y - 2.2) * .095 + .06;
    opening(k, a, y, r, .3, .72, { frame: '#f5efe4' });
  }
  // Little bench and ring buoy at the foot
  k.box('#c99a66', 0, .62, 3.72, 1.2, .08, .32);
  for (const s of [-.45, .45]) k.box('#9c7a5a', s, 0, 3.72, .12, .62, .28);
  k.add(ring(.22, 12), '#e2725b', 1.9, 1.55, 3.1, .26, .26, .26, { r: [Math.PI / 2, .7, 0] });
  return { lightY: 15.55, wallTop: 13.9, poleR: 3.2, deckY: 14.55, deckR: 2.45, top: 20.3 };
}

// The rotating additive beam mesh; caller positions it at the lantern and spins it.
export function makeLighthouseBeam(U) {
  const g = new THREE.CylinderGeometry(1, 34, 520, 20, 1, true);
  g.translate(0, -260, 0);
  g.rotateX(-Math.PI / 2 + .02);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { n: U.night },
    vertexShader: 'varying float d; void main(){ d=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float d; uniform float n; void main(){ gl_FragColor=vec4(vec3(1.,.88,.6)*n*.17*d*d,1.); }'
  }));
}

function pick(R, arr) { return arr[Math.floor(R() * arr.length) % arr.length]; }
