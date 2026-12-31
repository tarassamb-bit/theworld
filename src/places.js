// Everything people built: villages, harbor, sea walls, lighthouse, mine, villa, farms, bridges and the small adventures
import * as THREE from 'three';
import * as w from './world.js';
import { Kit, mesh, box, cyl, cone, ball, orb, dome, ring, lathe, slab, vault, prism, TEX } from './kit.js';
import { makeRoundabouts } from './roundabouts.js';
import { makeCenter, fountainWater } from './center.js';
import { makeVillage } from './village.js';
const { map, heightAt: Y, D } = w, PI = Math.PI;
export const CART_START = [0, 5, .6];
export const SQUARE = map(572, 512), SQUARE_R = 40;
// The old streets stay as they are. New lanes, measured from the fountain: one that
// rings the big square behind the shops, one to the south, and one past the far gardens.
function planTown() {
  const [x, z] = SQUARE, ring = [];
  const lane = (w0, points) => {
    const p = [x + points[0][0], z + points[0][1]];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1], [c, d] = points[i], n = Math.ceil(Math.hypot(c - a, d - b) / 5);
      for (let j = 1; j <= n; j++) p.push(x + w.lerp(a, c, j / n), z + w.lerp(b, d, j / n));
    }
    D.lines.push({ t: 'street', w: w0, p });
  };
  for (let i = 0; i <= 60; i++) { const a = .95 - i / 60 * 5.45; ring.push([Math.sin(a) * 74, Math.cos(a) * 74]); }
  lane(2.8, [[79, 41], ...ring, [86, -11]]);
  lane(2.8, [[0, 0], [-16, 36], [-24, 70], [-26, 104]]);
  lane(2.6, [[-132, -10], [-134, 20], [-120, 52], [-94, 80], [-62, 98], [-26, 104], [12, 104], [44, 98], [72, 90]]);
}

export function plan() { planTown(); w.plazas.push([...SQUARE, SQUARE_R], [...map(891, 497), 9], [...map(178, 670), 8], [...map(402, 741.6), 8], [...map(402, 746.4), 16], [...map(665.8, 364), 9], [...map(236.4, 613), 10]); w.rounds.push([-.5, 182], [42, -70], [...map(905, 500)], [...map(168, 680)]); }

const GLASS = '#8fd0e2', WOOD = ['#a57b50', '#8d6741', '#b48d5f'], WALLS = ['#f1e8d8', '#ecd9b9', '#f4eee3', '#e6c79c', '#e2d3bb', '#eadfce'], ROOFS = ['#a85f47', '#4f736c', '#b08a50', '#5b7488', '#93564f', '#717f5c'], TILE = ['#b0745a', '#a5674d', '#b98468', '#9a6350', '#a97a5f'], GREEN = '#6c8f45', STONE = '#b8ad9c', DARK = '#33323a', METAL = '#cfd6db', FLOW = ['#d9587f', '#e8b83e', '#f4f1e8', '#9474cf', '#dd6a44'];
for (const [t, l] of [[1, [...WALLS, '#fffaf2', '#fffdf8', '#f6e8d6', '#f5efe4', '#fffaf0', '#f7e3cf', '#e6eef4']], [2, [...WOOD, '#8a6242', '#7d5a3f', '#7a5638']], [4, [STONE, '#e4dccf', '#f0e6d4', '#eadfcb', '#d8ccb8', '#f3eadb']], [5, ['#a08f86', '#8f8790', '#a59ca0', '#8f8492', '#a3979f', '#c39d80', '#b58f74', '#cfae8f', '#a98a76', '#9a909c']], [6, [GLASS]]]) for (const c of l) TEX.set(c, t);

export function buildPlaces(U, scene) {
  let R = w.rng(77); const group = new THREE.Group(), spin = [], homes = [], spots = {}, start = { cars: [], bikes: [], boats: [] }, lampsAt = []; scene.add(group); for (const [x, z] of w.rounds) w.reserve(x, z, 13);
  const pick = a => a[R() * a.length | 0], out = k => { const m = mesh(k, U); group.add(m); return m; };
  const at = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  const solid = (x, z, ry, lx, lz, hx, hz, y0, y1) => { const [a, b] = at(x, z, ry, lx, lz); w.addBox(a, b, hx, hz, ry, y0, y1); };
  const deck = (x, z, ry, lx, lz, hx, hz, y, y2) => { const [a, b] = at(x, z, ry, lx, lz); w.addDeck(a, b, hx, hz, ry, y, y2); };
  const spot = (n, x, z, ry = 0) => (spots[n] = spots[n] || []).push({ x, z, ry });
  const level = (x, z, r) => { let h = -1e9; for (let i = 0; i < 8; i++) h = Math.max(h, Y(x + Math.cos(i * .785) * r, z + Math.sin(i * .785) * r)); return Math.max(h, Y(x, z)); };

  // ---------------------------------------------------------- small things
  const lamp = (k, x, z) => { const y = Y(x, z); k.push(x, y, z, R() * 6); k.cyl(DARK, 0, -.3, 0, .11, .8, { n: 8, top: .7 }); k.cyl(DARK, 0, .4, 0, .045, 2.75, { n: 8 }); k.add(ring(.35, 10), DARK, 0, 1.2, 0, .07, .07, .07, { r: [PI / 2, 0, 0] }); k.beam(DARK, [0, 3, 0], [.5, 3.2, 0], .022); k.beam(DARK, [0, 2.7, 0], [.36, 3.12, 0], .014); k.add(cone(6), DARK, .5, 3.13, 0, .2, .16, .2); k.cyl('#ffe2ac', .5, 2.76, 0, .115, .28, { n: 6, top: 1.25, g: 1.35 }); k.cyl(DARK, .5, 2.71, 0, .12, .05, { n: 6 }); k.pop(); w.addPole(x, z, .12, y, y + 3); lampsAt.push([x, y + 3, z]); };
  const LEAFY = ['#4b7033', '#5a8040', '#3f632d', '#6b8f49'], pot = (k, x, y, z, s = 1) => { k.cyl('#a5674d', x, y, z, .19 * s, .40 * s, { n: 10, top: 1.3, t: 1 }); k.cyl('#b0745a', x, y + .36 * s, z, .27 * s, .07 * s, { n: 10 }); k.cyl('#3d2c20', x, y + .38 * s, z, .24 * s, .04, { n: 10 }); { const v = new THREE.Vector3(x, y, z).applyMatrix4(k.m); if (Math.abs(v.y - Y(v.x, v.z)) < .5) w.wishes.push([R() < .5 ? 'bush' : 'bush2', v.x, v.z, .30 * s, 1]); } for (let i = 0; i < 8; i++) { const a = R() * 6.28, d = .12 + R() * .2; k.add(ball(0), pick(FLOW), x + Math.cos(a) * d * s, y + (.66 + R() * .18) * s, z + Math.sin(a) * d * s, .04 * s, .035 * s, .04 * s); } };
  const bench = (k, x, y, z, ry) => { k.push(x, y, z, ry); for (const i of [0, 1, 2]) k.box(WOOD[i], 0, .44, -.2 + i * .2, 1.7, .06, .17); k.box(WOOD[1], 0, .62, -.34, 1.7, .32, .06, { r: [-.2, 0, 0] }); for (const s of [-.65, .65]) k.box(DARK, s, -.2, 0, .08, .66, .5); k.pop(); };
  const window_ = (k, x, y, z, ry, r = .55) => { k.push(x, y, z, ry); k.add(cyl(16), GLASS, 0, 0, .02, r, .08, r, { r: [PI / 2, 0, 0], g: 1 }); k.add(ring(.14, 18), '#fffaf0', 0, 0, .06, r, r, r); k.box('#fffaf0', 0, -r, .06, .06, r * 2, .05); k.box('#fffaf0', 0, -.03, .06, r * 2, .06, .05); k.pop(); };
  const door = (k, x, y, z, ry, c) => { k.push(x, y, z, ry); k.add(vault(1.7, 1.5, 2.45, .22), '#fffaf0', 0, 0, 0); k.add(vault(1.35, 1.45, 2.25, .3), c, 0, 0, .02); k.add(cyl(12), GLASS, 0, 1.6, .18, .3, .05, .3, { r: [PI / 2, 0, 0], g: 1 }); k.add(ball(1), '#ffd98a', .45, 1, .22, .06, .06, .06); k.add(slab(1.9, 1.1, .3, .16, .03), STONE, 0, -.12, .55); k.pop(); };
  const solar = (k, x, y, z, a, b, rx, ry = 0) => { k.push(x, y, z, ry); k.add(box(), '#27406f', 0, 0, 0, a, .07, b, { r: [rx, 0, 0] }); for (let i = 1; i < a; i++) k.add(box(), '#6f93cc', -a / 2 + i, 0, 0, .04, .09, b, { r: [rx, 0, 0] }); k.add(box(), '#6f93cc', 0, 0, 0, a, .09, .04, { r: [rx, 0, 0] }); k.pop(); };
  const fence = (k, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2.6)); let p = null; for (let i = 0; i <= n; i++) { const x = w.lerp(a[0], b[0], i / n), z = w.lerp(a[1], b[1], i / n), y = Y(x, z); k.box(WOOD[1], x, y - .3, z, .13, 1.35, .13); if (p) for (const h of [.42, .85]) k.beam(WOOD[2], [p[0], p[1] + h, p[2]], [x, y + h, z], .05, { n: 4 }); p = [x, y, z]; } };
  const rockAt = (k, x, y, z, s, c = '#a08f86') => k.add(ball(2), c, x, y, z, s * (.8 + R() * .5), s * (.7 + R() * .5), s * (.8 + R() * .5), { r: [R() * 3, R() * 3, R()], dark: .3 });

  // ---------------------------------------------------------- houses
  // pitched roof: ridge along x, slopes to front and back
  const roof = (k, x, y, z, W, D, rise, o = {}) => { const c = o.c || TILE[0], ov = o.ov ?? .45, a = Math.atan2(rise, D / 2), d = D / 2 + ov, len = d / Math.cos(a), t = o.t ?? 3; k.push(x, y, z, o.ry || 0); if (o.wall) k.add(prism(), o.wall, 0, 0, 0, W, rise, D, { t: o.wt });
    for (const s of [1, -1]) { k.add(box(), c, 0, rise - Math.tan(a) * d / 2 + .1, s * d / 2, W + ov * 1.4, .16, len, { r: [s * a, 0, 0], t }); k.add(box(), WOOD[1], 0, rise - Math.tan(a) * d + .02, s * d, W + ov * 1.4, .14, .1); for (const e of [-1, 1]) k.add(box(), WOOD[1], e * (W / 2 + ov * .7), rise - Math.tan(a) * d / 2 - .02, s * d / 2, .07, .2, len, { r: [s * a, 0, 0] }); } k.add(cyl(8), c, 0, rise + .14, 0, .15, W + ov * 1.45, .15, { r: [0, 0, PI / 2], t: 0 }); k.pop(); };
  const win = (k, x, y, z, ry, W = .95, H = 1.25, o = {}) => { k.push(x, y, z, ry); k.box(o.f || '#ece4d4', 0, -H / 2 - .09, .02, W + .24, H + .18, .10, { t: 0 }); k.box(GLASS, 0, -H / 2, .05, W, H, .06, { g: 1 }); k.box(o.f || '#ece4d4', 0, -H / 2, .08, .05, H, .05, { t: 0 }); if (H > 1) k.box(o.f || '#ece4d4', 0, .08, .08, W, .05, .05, { t: 0 }); k.box(STONE, 0, -H / 2 - .17, .1, W + .4, .09, .28); if (o.s) for (const e of [-1, 1]) k.box(o.s, e * (W * .77 + .1), -H / 2 - .02, .05, W * .5, H + .04, .06, { t: 2 }); if (o.b) { k.box(WOOD[1], 0, -H / 2 - .34, .28, W + .1, .22, .24); for (let i = 0; i < 7; i++) k.add(ball(1), i % 3 ? '#4d7a35' : pick(FLOW), (i / 6 - .5) * W, -H / 2 - .06 + R() * .06, .28, .13, .11, .13); } k.pop(); };
  const porch = (k, x, y, z, ry, c, o = {}) => { k.push(x, y, z, ry); k.box(STONE, 0, -.04, .02, 1.5, 2.45, .16); k.box(c, 0, 0, .09, 1.06, 2.18, .1, { t: 2 }); k.add(ball(1), '#caa65c', .38, 1.02, .19, .05, .05, .05); k.box(GLASS, 0, 1.5, .13, .5, .42, .05, { g: 1 }); k.box(STONE, 0, -.5, .7, 2, .46, 1.3); k.add(orb(6), '#ffdfa6', .98, 1.95, .22, .1, .14, .1, { g: 1.4 }); if (o.roof) { for (const e of [-1.15, 1.15]) k.box(WOOD[1], e, -.3, 1.45, .13, 2.75, .13); k.add(box(), o.roof, 0, 2.72, .85, 2.9, .12, 1.9, { r: [.34, 0, 0], t: 3 }); } k.pop(); };
  const chimney = (k, x, y, z, h) => { k.box(STONE, x, y, z, .7, h, .7); k.box(STONE, x, y + h, z, .86, .12, .86); k.cyl('#a9563f', x, y + h + .1, z, .15, .42, { n: 8 }); };
  const glassWall = (k, x, y, z, ry, W, H, n) => { k.push(x, y, z, ry); k.box(GLASS, 0, 0, 0, W, H, .06, { g: .9 }); for (let i = 0; i <= n; i++) k.box(DARK, -W / 2 + i * W / n, 0, .03, .07, H, .1); k.box(DARK, 0, 0, .03, W, .08, .1); k.box(DARK, 0, H - .08, .03, W, .08, .1); k.pop(); };
  const vine = (k, x, y, z, W, D) => { for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.box(WOOD[1], x + a * W / 2, y, z + b * D / 2, .13, 2.5, .13); for (let i = 0; i <= 6; i++) k.box(WOOD[0], x - W / 2 + i * W / 6, y + 2.5, z, .08, .12, D + .5); for (let i = 0; i < W * D * 1.4; i++) k.add(ball(1), pick(['#56803a', '#48702f', '#6a9445']), x + (R() - .5) * (W + .3), y + 2.62 + R() * .12, z + (R() - .5) * (D + .3), .34 + R() * .22, .1, .34 + R() * .22, { r: [0, R() * 3, 0] }); };
  const HOUSES = [
    (k, wall, c, sh) => { // stone cottage
      k.box(STONE, 0, -3, 0, 8.7, 3.35, 6.7); k.box(STONE, 0, .35, 0, 8.4, 2.6, 6.4); roof(k, 0, 2.95, 0, 8.4, 6.4, 2.5, { c, wall: wall }); porch(k, .4, .35, 3.2, 0, sh, { roof: c }); for (const x of [-2.6, 3.1]) win(k, x, 1.75, 3.2, 0, 1, 1.2, { s: sh, b: 1 }); win(k, 4.2, 1.75, -.6, PI / 2, 1, 1.2, { s: sh }); win(k, 4.2, 4, 0, PI / 2, .8, .9); win(k, -4.2, 4, 0, -PI / 2, .8, .9); for (const x of [-2.4, 0, 2.4]) win(k, x, 1.75, -3.2, PI, .9, 1.1, { s: sh });
      k.box(wall, -5.5, -3, -.6, 2.6, 5.1, 4.4); k.add(box(), c, -5.55, 2.42, -.6, 3.2, .14, 5.1, { r: [0, 0, .3], t: 3 }); win(k, -6.8, 1.4, -.6, -PI / 2, .8, .8); chimney(k, 2.7, 3.6, -1.6, 2.7); solar(k, -1.2, 4.66, -1.75, 3.6, 2.2, -.663); for (let i = 0; i < 22; i++) k.add(cyl(6), WOOD[i % 3], -5.2 + (i % 8) * .24, .22 + (i / 8 | 0) * .23, 2.1, .11, .7, .11, { r: [PI / 2, 0, 0] }); pot(k, -.9, .3, 4.5, 1.1); pot(k, 1.7, .3, 4.5, 1.1); return [[0, 0, 4.2, 3.2], [-5.5, -.6, 1.3, 2.2]]; },
    (k, wall, c, sh) => { // two floors, balcony and a vine terrace
      k.box(STONE, 0, -3, 0, 7.9, 3.3, 6.9); k.box(wall, 0, .3, 0, 7.6, 5.5, 6.6); k.box('#ece4d4', 0, 3.02, 0, 7.72, .14, 6.72, { t: 0 }); roof(k, 0, 5.8, 0, 7.6, 6.6, 1.75, { c, wall, ov: .6 }); porch(k, -2.3, .3, 3.3, 0, sh); glassWall(k, 1.25, .32, 3.34, 0, 3.6, 2.35, 3); win(k, -2.3, 4.55, 3.3, 0, .95, 1.4, { s: sh });
      k.box(STONE, 1.25, 3.05, 3.95, 4.2, .16, 1.4); glassWall(k, 1.25, 3.25, 3.34, 0, 2.4, 2.1, 2); for (let i = 0; i <= 14; i++) k.box(DARK, -.8 + i * .293, 3.2, 4.58, .035, .92, .035); k.box(DARK, 1.25, 4.1, 4.58, 4.2, .05, .06); for (const e of [-.83, 3.33]) k.box(DARK, e, 4.1, 3.96, .05, .05, 1.3); for (const e of [-.6, 3.1]) k.box(WOOD[1], e, 2.5, 3.8, .14, .55, .8);
      for (const y of [1.75, 4.55]) { win(k, 3.8, y, 1.2, PI / 2, .9, 1.2, { s: sh }); win(k, 3.8, y, -1.6, PI / 2, .9, 1.2, { s: sh }); for (const x of [-2.3, 0, 2.3]) win(k, x, y, -3.3, PI, .9, 1.2, { s: sh }); win(k, -3.8, y, -1.7, -PI / 2, .9, 1.2, { s: sh }); }
      k.box(STONE, -6.1, -3, .5, 4.6, 3.12, 5.4); vine(k, -6.1, .1, .5, 4, 4.8); k.cyl(WOOD[0], -6.1, .75, .7, .75, .07, { n: 14 }); k.cyl(WOOD[1], -6.1, .1, .7, .08, .7, { n: 6 }); for (const a of [0, 2.1, 4.2]) k.cyl(WOOD[2], -6.1 + Math.cos(a) * 1.15, .1, .7 + Math.sin(a) * 1.15, .22, .46, { n: 8 }); chimney(k, -2.4, 6.4, -1.4, 1.9); solar(k, .6, 6.86, -1.95, 4, 2.4, -.488); pot(k, -1.2, .1, 4.3, 1.2); pot(k, 3.6, .1, 4.1, 1.3); return [[0, 0, 3.8, 3.3]]; },
    (k, wall, c, sh) => { // timber and glass house with a planted roof
      k.box(STONE, 0, -3, 0, 11.4, 3.3, 7.4); k.box(STONE, -3.6, .3, 0, 3.2, 3.1, 6.6); k.box(wall, 1.5, .3, -1, 7.2, 3.1, 4.8); glassWall(k, 1.5, .32, 2.2, 0, 7, 2.95, 5); glassWall(k, 5.06, .32, .9, PI / 2, 2.6, 2.95, 2); k.box(DARK, .6, 3.4, .4, 11.2, .1, 8.2); k.box('#ece4d4', .6, 3.5, .4, 11.4, .26, 8.4, { t: 0 }); k.box(WOOD[1], -1.6, 3.76, -.9, 6.4, 2.75, 5); for (let i = 0; i < 22; i++) k.box(WOOD[i % 3], -4.68 + i * .293, 3.78, 1.63, .1, 2.7, .08); glassWall(k, -1.3, 4.05, 1.69, 0, 3.2, 2.1, 3); k.box('#ece4d4', -1.6, 6.5, -.8, 7.2, .24, 5.9, { t: 0 });
      k.box('#5d4a35', -1.6, 6.7, -.8, 6.8, .12, 5.5); for (let i = 0; i < 60; i++) k.add(ball(1), pick(['#6c8f45', '#5c7f3a', '#809f55', '#9aa85a']), -1.6 + (R() - .5) * 6.4, 6.84, -.8 + (R() - .5) * 5.1, .3 + R() * .3, .12 + R() * .12, .3 + R() * .3, { r: [0, R() * 3, 0] }); solar(k, -1.6, 7.25, -1.3, 4, 2, .3); porch(k, -3.6, .3, 3.3, 0, sh); win(k, -5.2, 1.8, -.5, -PI / 2, .7, 1.7); for (const x of [-3.4, .6, 3.4]) win(k, x, 1.9, x < -2 ? -3.3 : -3.4, PI, 1.3, .9); win(k, 1.6, 5.1, -.9, PI / 2, 1.4, 1.2);
      for (let i = 0; i <= 12; i++) k.box(DARK, 2 + i * .33, 3.76, 4.35, .035, .9, .035); k.box(DARK, 4, 4.64, 4.35, 4.1, .05, .06); for (let i = 0; i < 14; i++) k.box(WOOD[i % 3], 1.5 + (i - 6.5) * .5, .12, 4.2, .46, .1, 2.6); pot(k, 5.4, .2, 5, 1.6); pot(k, 4.9, 3.76, 3.4, 1.4); pot(k, 2.6, 3.76, -2.6, 1.4); return [[-3.6, 0, 1.6, 3.3], [1.5, -.6, 3.6, 2.8]]; },
    (k, wall, c, sh) => { // L-shaped farmhouse
      k.box(STONE, 0, -3, -.8, 10, 3.35, 6); k.box(wall, 0, .35, -.8, 9.8, 2.75, 5.8); roof(k, 0, 3.1, -.8, 9.8, 5.8, 2, { c, wall }); k.box(STONE, 2.6, -3, 3.2, 4.6, 3.35, 3.6); k.box(wall, 2.6, .35, 3.1, 4.4, 2.75, 3.6); roof(k, 2.6, 3.1, 2.2, 5.6, 4.4, 1.75, { c, wall, ry: PI / 2 }); porch(k, -1, .35, 2.1, 0, sh, { roof: c }); win(k, -3.4, 1.8, 2.1, 0, 1, 1.25, { s: sh, b: 1 }); win(k, 2.6, 1.8, 4.9, 0, 1.6, 1.4, { s: sh, b: 1 }); win(k, 2.6, 3.95, 5, 0, .6, .7); win(k, 4.9, 1.8, -1.2, PI / 2, 1, 1.2, { s: sh }); win(k, -4.9, 1.8, -.8, -PI / 2, 1, 1.2, { s: sh }); for (const x of [-3, 0, 3]) win(k, x, 1.8, -3.7, PI, .95, 1.2, { s: sh }); chimney(k, -3.3, 3.8, -1.7, 2.4); solar(k, 1.2, 4.5, -2.5, 5, 2.1, -.604); k.cyl(WOOD[1], -4.5, .1, 2.6, .36, .95, { n: 10 }); pot(k, .1, .3, 3.3, 1.2); return [[0, -.8, 4.9, 2.9], [2.6, 3.1, 2.2, 1.9]]; },
  ];
  // other buildings: a shop front, a barn, a shed, a glasshouse and a tower hall
  const OTHER = {
    shop: (k, wall, c, sh, sign = '#e8d9b8') => { k.box(STONE, 0, -3, 0, 9.8, 3.25, 7.6); k.box(wall, 0, .25, 0, 9.5, 5, 7.2); roof(k, 0, 5.25, 0, 9.5, 7.2, 2, { c, wall }); glassWall(k, 1.1, .5, 3.64, 0, 5.8, 2.2, 4); porch(k, -3.2, .25, 3.6, 0, sh); for (let i = 0; i < 12; i++) k.add(box(), i % 2 ? '#efe6d6' : sh, -2 + i * .56, 2.95, 4.35, .56, .05, 1.6, { r: [.38, 0, 0], t: 0 }); k.box(sign, 1.1, 3.35, 3.66, 4.2, .55, .08, { t: 2 }); for (const x of [-3.2, -.6, 2, 4]) win(k, x, 4.5, 3.6, 0, .85, 1.1, { s: sh }); for (const x of [-2.6, 2.6]) for (const y of [1.7, 4.3]) win(k, x, y, -3.6, PI, .9, 1.1, { s: sh }); win(k, 4.75, 4.3, 0, PI / 2, .9, 1.1, { s: sh }); win(k, -4.75, 4.3, 0, -PI / 2, .9, 1.1, { s: sh }); chimney(k, -2.8, 6, -1.4, 2.2); pot(k, 4.6, .1, 4.5, 1.4); return [[0, 0, 4.75, 3.6]]; },
    barn: (k, wall, c) => { k.box(STONE, 0, -3, 0, 9.4, 3.9, 12.4); k.box('#8a5a48', 0, .9, 0, 9, 3.4, 12, { t: 2 }); roof(k, 0, 4.3, 0, 12, 9, 3.3, { c: '#8d7f74', wall: '#8a5a48', wt: 2, ry: PI / 2, ov: .6 }); k.box('#e4d9c6', 0, .1, 6.02, 4.4, 3.7, .1, { t: 2 }); k.box('#75473a', 0, .1, 6.07, 4, 3.5, .1, { t: 2 }); for (const s of [-1, 1]) k.add(box(), '#e4d9c6', 0, 1.8, 6.15, .15, 5, .05, { r: [0, 0, s * .85], t: 2 }); win(k, 0, 5.7, 6, 0, 1.1, 1.1); for (const z of [-3.5, 0, 3.5]) { win(k, 4.5, 2.7, z, PI / 2, .9, .9); win(k, -4.5, 2.7, z, -PI / 2, .9, .9); } solar(k, 2.75, 5.95, 0, 9, 3.6, .633, PI / 2); return [[0, 0, 4.5, 6]]; },
    shed: (k, wall, c, sh) => { k.box(STONE, 0, -2, 0, 5.2, 2.2, 4.2); k.box(WOOD[1], 0, .2, 0, 5, 2.3, 4); roof(k, 0, 2.5, 0, 5, 4, 1.35, { c, wall: WOOD[1] }); k.box(sh, -.9, .2, 2.02, 1.3, 2, .1, { t: 2 }); win(k, 1.3, 1.5, 2, 0, 1, .9); for (let i = 0; i < 18; i++) k.add(cyl(6), WOOD[i % 3], 2.75, .3 + (i / 6 | 0) * .24, -1.4 + (i % 6) * .25, .12, .5, .12, { r: [0, 0, PI / 2] }); k.cyl(WOOD[0], -2.1, .1, 2.6, .35, .85, { n: 10 }); return [[0, 0, 2.6, 2]]; },
    glass: k => { k.box(STONE, 0, -2, 0, 5.4, 2.6, 9.4); k.box(GLASS, 0, .6, 0, 5, 1.7, 9, { g: .5 }); roof(k, 0, 2.3, 0, 9, 5, 1.5, { c: GLASS, t: 6, wall: GLASS, wt: 6, ry: PI / 2, ov: .06 }); for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { k.box('#e9ece8', s * 2.52, .6, -4.5 + i * 1.5, .08, 1.75, .08); k.add(box(), '#e9ece8', s * 1.27, 3.16, -4.5 + i * 1.5, 2.98, .09, .08, { r: [0, 0, -s * .54] }); } k.box('#e9ece8', 0, .1, 4.56, 1.3, 2.2, .08); return [[0, 0, 2.7, 4.7]]; },
    hall: (k, wall, c, sh) => { k.box(STONE, 0, -3, 0, 12.6, 3.5, 8.6); k.box(wall, 0, .5, 0, 12, 5.8, 8); k.box(STONE, 0, 3.35, 0, 12.15, .22, 8.15); roof(k, 0, 6.3, 0, 12, 8, 2.2, { c, wall, ov: .6 }); for (const x of [-4.4, -2.3, 2.3, 4.4]) { win(k, x, 2, 4, 0, 1.1, 1.8); win(k, x, 4.9, 4, 0, 1.1, 1.5, { s: sh }); win(k, x, 2, -4, PI, 1.1, 1.6); } k.box(STONE, 0, -3, 3.6, 3.7, 14.2, 3.4); k.box(STONE, 0, 11.2, 3.6, 4.1, .3, 3.8); for (const [a, b] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) k.box(STONE, a, 11.5, 3.6 + b, .5, 2.2, .5); k.add(lathe([[.65, 0], [.52, .3], [.4, .8], [.12, 1], [0, 1]], 14), '#b98d3e', 0, 11.9, 3.6); k.add(cone(4), c, 0, 14.75, 3.6, 3.1, 2.3, 3.1, { r: [0, PI / 4, 0], t: 3 }); k.add(cyl(24), '#f4f1e8', 0, 9.2, 5.34, 1.1, .1, 1.1, { r: [PI / 2, 0, 0], g: .6, t: 0 }); k.add(ring(.07, 24), DARK, 0, 9.2, 5.4, 1.1, 1.1, 1.1); k.box(DARK, 0, 9.2, 5.4, .08, .8, .04); k.add(box(), DARK, .3, 9.2, 5.4, .6, .08, .04); porch(k, 0, .5, 5.3, 0, sh); for (let i = 0; i < 3; i++) k.box(STONE, 0, -.6, 6.6 + i * .45, 3.6 + i * .7, 1 - i * .28, .9); return [[0, 0, 6, 4], [0, 3.6, 1.85, 1.7]]; } };
  const cottage = (k, wall, c, trim, variant) => {
    const half = 3.9, eave = [2.95, 3.4, 3.15][variant];
    k.box(STONE, 0, -3, 0, half*2+.18, 3.38, 6.6);
    k.box(wall, 0, .38, 0, half*2, eave-.38, 6.4);
    roof(k, 0, eave, 0, half*2, 6.4, 2.15, { c, wall, ov: .6 });
    porch(k, 0, .2, 3.2, 0, trim, { roof: c });
    chimney(k, half-1, eave, -1.4, 2.6);
    for (const side of [-1,1]) {
      win(k, side*2.15, 1.65, 3.2, 0, 1.1, 1.25, { s: trim });
      win(k, side*1.7, 1.65, -3.2, PI);
      win(k, side*half, 1.65, 0, side*PI/2, 1.2, 1.3, { s: trim });
      win(k, side*half, eave+.65, 0, side*PI/2, .65, .7);
      pot(k, side*2.2, .05, 3.75, 1.15);
    }
    return [[0,0,half,3.3]];
  };
  const shopfront = (k, wall, c, trim, name) => {
    k.box(STONE,0,-3,0,8.6,3.25,6.6);
    k.box(wall,0,.25,0,8.4,3.45,6.4);
    roof(k,0,3.7,0,8.4,6.4,1.95,{c,wall});
    glassWall(k,1,.48,3.24,0,5.5,1.9,4);
    porch(k,-2.9,.18,3.2,0,trim);
    for (const side of [-1,1]) {
      win(k,side*4.2,1.7,0,side*PI/2,1.45,1.5,{s:trim});
      win(k,side*2,1.7,-3.2,PI);
    }
    for (let i=0;i<12;i++) {
      const col = i%2 ? '#fff1d2' : trim, x = -1.75+i*.5;
      k.add(box(),col,x,2.77,4.14,.5,.08,1.95,{r:[.28,0,0]});
      k.box(col,x,2.30,5.06,.5,.23,.08);
    }
    // Local lettering follows the same transform as the shop facade.
    const canvas = document.createElement('canvas');
    canvas.width=512; canvas.height=80;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=trim; ctx.fillRect(0,0,512,80);
    ctx.strokeStyle='#ffedc8'; ctx.lineWidth=3; ctx.strokeRect(5,5,502,70);
    ctx.fillStyle='#fff7dd'; ctx.font='bold 54px Georgia'; ctx.textAlign='center';
    ctx.fillText(name,256,58,476);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.8,.75),new THREE.MeshBasicMaterial({map}));
    sign.position.set(1,2.95,5.1).applyMatrix4(k.m);
    sign.quaternion.setFromRotationMatrix(k.m);
    group.add(sign);
    for (const x of [-.65,1,2.65]) {
      k.box(WOOD[1],x,-.15,4.25,1.5,.88,.86);
      if (name==='FLOWERS') pot(k,x,.73,4.25,1.45);
      else for (let i=0;i<6;i++) {
        const a=x+(i%3-1)*.43, z=4.05+.4*(i%2);
        if (name==='BOOKS') k.box(['#ad5535','#42605c','#c59145'][i%3],a,.73,z,.34,.12+.04*i,.35);
        else if (name==='BAKERY') k.add(ball(1),'#d89747',a,.86,z,.18,.14,.27);
        else if (name==='CAFÃ‰' || name==='TEA ROOM') k.cyl('#fff6de',a,.73,z,.12,.19);
        else k.add(ball(1),['#c64c35','#e9aa33','#83a04c'][i%3],a,.88,z,.17,.17,.17);
      }
    }
    return [[0,0,4.3,3.3],[1,4.25,2.4,.44]];
  };
  const build = (k, x, z, ry, fn, r, ...a) => {
    w.gradeSite(x, z, r);
    // Roadside vertices stay fixed. Allow for the uphill side of the footprint.
    const h = level(x, z, r * .78) + .12;
    k.push(x, h, z, ry);
    const b = fn(k, a[0] || pick(WALLS), a[1] || pick(TILE), a[2] || pick(ROOFS), a[3]);
    k.pop();
    for (const [p, q, hx, hz] of b) solid(x, z, ry, p, q, hx, hz, h - 3, h + 6);
    w.reserve(x, z, r);
    return h;
  };
  // dry stone wall between two spots, following the ground
  const dry = (k, a, b, h = .85) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 2.2)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = w.lerp(a[0], b[0], t), z = w.lerp(a[1], b[1], t); if (!w.clearOfRoads(x, z, l / n / 2 + .3)) continue; const y = Y(x, z), dy = Y(w.lerp(a[0], b[0], (i + 1) / n), w.lerp(a[1], b[1], (i + 1) / n)) - Y(w.lerp(a[0], b[0], i / n), w.lerp(a[1], b[1], i / n)); k.box(STONE, x, y - .5, z, l / n + .06, h + .5 + R() * .1, .46, { r: [0, ry, Math.atan2(dy, l / n)] }); w.addBox(x, z, l / n / 2, .24, ry, y - 1, y + h); } };
  const house = (k, x, z, ry, kind) => {
    const v = kind === undefined ? R() * 4 | 0 : kind % 4, h = build(k, x, z, ry, HOUSES[v], 8.5); deck(x, z, ry, 0, 4.6, 1.2, 1.4, h + .2);
    for (let i = 0; i < 6; i++) { const [a, c] = at(x, z, ry, Math.sin(i) * .25, 5.6 + i * 1.05); if (w.roadAt(a, c) > 90) break; k.add(slab(1.2, .85, .3, .16, .04), STONE, a, Y(a, c) - .07, c, 1, 1, 1, { r: [0, ry + i, 0] }); }
    // garden: wall in front, hedge at the sides, beds and fruit trees behind
    const c = [[-8.6, 9], [-8.6, -13], [8.6, -13], [8.6, 9]].map(p => at(x, z, ry, ...p)); dry(k, c[0], at(x, z, ry, -1.6, 9), .7); dry(k, at(x, z, ry, 1.6, 9), c[3], .7); if (R() < .5) { dry(k, c[0], c[1]); dry(k, c[2], c[3]); dry(k, c[1], c[2]); } else for (const s of [-1, 1]) for (let i = 0; i < 12; i++) w.wishes.push(['bush', ...at(x, z, ry, s * 8.6, -13 + i * 1.8), .62]);
    const [gx, gz] = at(x, z, ry, -3.2, -9.4), gy = Y(gx, gz); k.push(gx, gy, gz, ry); for (let r = 0; r < 3; r++) { k.box(WOOD[1], 0, -.4, r * 1.35 - 1, 4.6, .68, 1); k.box('#4b3727', 0, .2, r * 1.35 - 1, 4.4, .12, .84); for (let i = 0; i < 11; i++) k.add(ball(1), r === 1 ? pick(['#7fa348', '#8fb058']) : pick(['#4d7a35', '#c0452c', '#5f8f3f']), -2 + i * .4, .4, r * 1.35 - 1 + (R() - .5) * .3, .15 + R() * .07, .13 + R() * .16, .15 + R() * .07); } k.pop(); w.reserve(gx, gz, 4);
    for (const [a, b] of [[4.2, -8.2], [6.2, -11.2], [2.4, -11.4]]) w.wishes.push([pick(['oak2', 'olive', 'olive']), ...at(x, z, ry, a, b), pick([.42, .5, .8])]); if (R() < .6) w.wishes.push([pick(['cypress', 'birch', 'ash']), ...at(x, z, ry, pick([-7, 7]), 6.6), .6 + R() * .2]); for (const s of [-6.4, 6.4]) w.wishes.push([pick(['bush', 'bush2']), ...at(x, z, ry, s, 4.6), .6]);
    const [mx, mz] = at(x, z, ry, 2.1, 9.4), my = Y(mx, mz); k.push(mx, my, mz, ry); k.box(WOOD[1], 0, -.2, 0, .09, 1.2, .09); k.box(pick(ROOFS), 0, .98, 0, .28, .26, .42); k.pop();
    const [ax, az] = at(x, z, ry, 0, 6.3); homes.push({ x: ax, z: az, ry }); return h;
  };
  // walk along the streets and put houses, shops and barns beside them, facing the street
  const life = makeVillage({ at, solid, spot, bench, lamp, pot, solar, roof, pick: a => pick(a), start, homes, C: { WOOD, STONE, DARK, ROOFS, TILE, FLOW } });
  // Its own random numbers, so that nothing else on the island moves.
  const furnish = (f, seed) => { const old = R; R = w.rng(seed); const k = new Kit(); f(k); out(k); R = old; };
  // a picket fence around every cottage garden, with an open gate where the path comes in
  const spacing = 11.6, plots = [];
  const fences = k => {
    const fenced = [];
    const FRONT = 6.35, GATE = 1.4, PAINT = ['#f6f1e6', '#f6f1e6', '#e9dcc0', '#a57b50', '#8fb0a8'];
    // Divide the space between cottages at the perpendicular bisectors.
    // Cap the outer edges where a row borders open country.
    const half = 8, back = 13.5;
    const gardens = plots.map(([x,z,ry]) => {
      let corners = [[-half,FRONT],[-half,-back],[half,-back],[half,FRONT]].map(([u,v]) => at(x,z,ry,u,v));
      for (const [a,b] of plots) {
        const dx=a-x, dz=b-z, d2=dx*dx+dz*dz;
        if (!d2 || d2>4*(half*half+back*back)) continue;
        const side = ([u,v]) => (u-x)*dx+(v-z)*dz-d2/2;
        const clipped=[];
        for (let i=0;i<corners.length;i++) {
          const p=corners[i], q=corners[(i+1)%corners.length], s=side(p), t=side(q);
          if (s<=0) clipped.push(p);
          if ((s<=0)!==(t<=0)) clipped.push([w.lerp(p[0],q[0],s/(s-t)),w.lerp(p[1],q[1],s/(s-t))]);
        }
        corners=clipped;
      }
      return corners;
    });
    // Merge overlapping portions of the same boundary, including partial joins
    // where the rows turn or a garden ends before its neighbour.
    const drawn = new Map();
    function boundary(a,b,edges) {
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if (length<.05) return;
      let dx=(b[0]-a[0])/length, dz=(b[1]-a[1])/length;
      if (dx<-.00001 || (Math.abs(dx)<.00001 && dz<0)) { dx=-dx; dz=-dz; }
      const offset=a[1]*dx-a[0]*dz;
      const key=[dx,dz,offset].map(v=>Math.round(v*10000)).join(',');
      const u=a[0]*dx+a[1]*dz, v=b[0]*dx+b[1]*dz;
      const lo=Math.min(u,v), hi=Math.max(u,v), intervals=drawn.get(key)||[];
      const point=t=>[dx*t-dz*offset,dz*t+dx*offset];
      let start=lo;
      for (const [l,r] of intervals) {
        if (l>start+.05) edges.push([point(start),point(Math.min(l,hi))]);
        start=Math.max(start,r);
        if (start>=hi-.05) break;
      }
      if (start<hi-.05) edges.push([point(start),point(hi)]);
      intervals.push([lo,hi]);
      drawn.set(key,intervals.sort((a,b)=>a[0]-b[0]));
    }
    plots.forEach(([x, z, ry], own) => {
      const color = PAINT[own * 3 % 5], P = (u, v) => at(x, z, ry, u, v);
      const clear = (a,b) => w.roadAt(a,b)<130 && w.paveAt(a,b)<170 && !w.collide({x:a,z:b,y:Y(a,b)+.1},.1);
      const edges=[], corners=gardens[own];
      const depth=([u,v])=>(u-x)*Math.sin(ry)+(v-z)*Math.cos(ry);
      for (let i=0;i<corners.length;i++) {
        const a=corners[i], b=corners[(i+1)%corners.length];
        if (depth(a)>FRONT-.001 && depth(b)>FRONT-.001) {
          boundary(a,P(GATE,FRONT),edges);
          boundary(P(-GATE,FRONT),b,edges);
        } else boundary(a,b,edges);
      }
      for (const [a,b] of edges) {
        const length = Math.hypot(b[0]-a[0],b[1]-a[1]), n = Math.max(1,Math.round(length/1.95));
        const L = length/n, yaw = Math.atan2(a[1]-b[1],b[0]-a[0]);
        for (let i=0; i<n; i++) {
          const q = t => [w.lerp(a[0],b[0],(i+t)/n),w.lerp(a[1],b[1],(i+t)/n)];
          const p0=q(0), p1=q(1), m=q(.5);
          if (!clear(...q(.1)) || !clear(...m) || !clear(...q(.9))) continue;
          const y0 = Y(...p0), y1 = Y(...p1);
          for (const h of [.32, .72]) k.beam(color, [p0[0], y0 + h, p0[1]], [p1[0], y1 + h, p1[1]], .035, { n: 4 });
          for (const [p, y] of [[p0, y0], [p1, y1]]) k.box(color, p[0], y - .3, p[1], .13, 1.4, .13, { r: [0, yaw, 0] });
          for (let j=1, count=Math.round(L/.33); j<count; j++) { const [u,v]=q(j/count), y=w.lerp(y0,y1,j/count); k.box(color, u, y + .08, v, .11, .82, .03, { r: [0, yaw, 0] }); k.box(color, u, y + .845, v, .078, .078, .03, { r: [0, yaw, PI / 4] }); }
          fenced.push([...m, L / 2, yaw, Math.min(y0, y1)]);
        }
      }
      // gate posts, and the gate itself swung back into the garden
      if (clear(...P(-GATE, FRONT + .2)) || clear(...P(GATE, FRONT + .2))) {
        for (const e of [-GATE, GATE]) { const [a, b] = P(e, FRONT), y = Y(a, b); k.box(color, a, y - .3, b, .17, 1.6, .17, { r: [0, ry, 0] }); k.add(ball(1), color, a, y + 1.38, b, .11, .11, .11); }
        const [a, b] = P(-GATE, FRONT), [c, d] = P(-GATE - .25, FRONT - 1.15), y = Y(a, b); for (const h of [.3, .72]) k.beam(color, [a, y + h, b], [c, y + h, d], .035, { n: 4 });
        for (let j = 1; j < 5; j++) k.box(color, w.lerp(a, c, j / 4.4), y + .1, w.lerp(b, d, j / 4.4), .03, .8, .11, { r: [0, ry + .2, 0] });
      }
    });
    // only now make them solid, so that one garden's fence does not hide the next one's
    for (const [x, z, half, yaw, y] of fenced) w.addBox(x, z, half, .07, yaw, y - .5, y + .95);
  };
  // Detached cottages share garden boundaries along each side of the lane.
  const cottageRows = (k, max, ok, centre) => {
    const near = l => { let m = 1e9; for (let i = 0; i < l.p.length; i += 2) m = Math.min(m, Math.hypot(l.p[i] - centre[0], l.p[i + 1] - centre[1])); return m; };
    const lanes = D.lines.filter(l => (l.t === 'street' || l.t === 'road') && near(l) < 150).map(l => { let far = 0; for (let i = 0; i < l.p.length; i += 2) far = Math.max(far, Math.hypot(l.p[i] - centre[0], l.p[i + 1] - centre[1])); return [far < 100 ? 0 : 1, near(l), l]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(a => a[2]);
    let made = 0;
    for (const l of lanes) for (const side of [1, -1]) {
      const run = []; let last = null;
      for (let i = 0; i < l.p.length - 2; i += 2) {
        const px = l.p[i], pz = l.p[i + 1], dx = l.p[i + 2] - px, dz = l.p[i + 3] - pz, q = Math.hypot(dx, dz); if (!q) continue;
        // the direction turns smoothly from one stretch of the lane to the next
        const dir = j => { const a = Math.max(0, Math.min(l.p.length - 4, j)); return Math.atan2(l.p[a + 2] - l.p[a], l.p[a + 3] - l.p[a + 1]); }, d0 = dir(i - 2), d1 = dir(i), d2 = dir(i + 2), mid = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
        for (let t = 0; t < q; t += .1) {
          const f = t / q, h = f < .5 ? mid(d0, d1, .5 + f) : mid(d1, d2, f - .5), x0 = px + dx * f, z0 = pz + dz * f, o = side * (l.w + 9), x = x0 - Math.cos(h) * o, z = z0 + Math.sin(h) * o;
          if (last && Math.hypot(last[0] - x, last[1] - z) < spacing) continue;
          if (Math.hypot(x - centre[0], z - centre[1]) > 175 || !ok(x, z) || !w.isFree(x, z, 5.65) || w.riverDist(x, z) < 32 || used.some(u => Math.hypot(u[0] - x, u[1] - z) < spacing) || run.some(u => u !== last && Math.hypot(u[0] - x, u[1] - z) < spacing)) continue;
          let bad = 0, lo = 1e9, hi = -1e9;
          for (let j = 0; j < 12; j++) for (const r of [4, 5.4]) { const a = x + Math.cos(j * .524) * r, b = z + Math.sin(j * .524) * r, y = Y(a, b); bad += w.roadAt(a, b) + w.paveAt(a, b); lo = Math.min(lo, y); hi = Math.max(hi, y); }
          if (bad || hi - lo > 3.6 || lo < 2.5) continue;
          last = [x, z, Math.atan2(x0 - x, z0 - z)]; run.push(last);
        }
      }
      // Break at intersections and keep neighbouring plots paired.
      const joined = run.filter((a, i) => [run[i - 1], run[i + 1]].some(b => b && Math.hypot(a[0] - b[0], a[1] - b[1]) < spacing + 2));
      if (centre !== SQUARE && joined.length > 10) {
        const distance = ([x,z]) => Math.hypot(x-centre[0],z-centre[1]);
        let best=0;
        for (let i=1;i<=joined.length-10;i++) if (distance(joined[i+5])<distance(joined[best+5])) best=i;
        joined.splice(0,best);
        joined.length=10;
      }
      if (made + joined.length > max) joined.length = Math.max(0, max - made);
      for (const [x, z, ry] of joined) {
        used.push([x, z]); if (w.matAt(x, z) === w.FARM) w.clearPlot(x, z);
        build(k, x, z, ry, cottage, 5.8, ['#eee4d0', '#dbc9ab', '#f2ebdf', '#d4c6b6', '#e3cdb0'][made % 5], TILE[made % TILE.length], ['#365b52', '#72463d', '#375066', '#7a6a35'][made % 4], made % 3);
        const [hx, hz] = at(x, z, ry, 0, 5.2); homes.push({ x: hx, z: hz, ry, row: true });
        plots.push([x,z,ry]);
        w.pave([...at(x, z, ry, 0, 3.2), ...at(x, z, ry, 0, 8.8)], 1.1);
        if (made % 2) w.wishes.push([pick(['oak2', 'ash', 'umbrella']), ...at(x, z, ry, 0, -5.6), .6 + .07 * (made % 4)]);
        made++;
      }
    }
    return made;
  };
  const used = [], village = (k, cx, cz, rad, n, more, ok, types = ['street', 'road'], centre = null) => {
    const c = [];
    if (!centre) for (const l of D.lines) if (types.includes(l.t)) {
      for (let i = 4; i < l.p.length - 6; i += 2) {
        const dx = l.p[i+2]-l.p[i], dz = l.p[i+3]-l.p[i+1], q = Math.hypot(dx,dz);
        if (!q) continue;
        const x = l.p[i], z = l.p[i+1];
        if (Math.hypot(x-cx,z-cz) > rad) continue;
        for (const side of [1,-1]) {
          const offset = side*(l.w + 11)/q;
          const a = x-dz*offset, b = z+dx*offset;
          c.push([a,b,Math.atan2(x-a,z-b),Math.hypot(a-cx,b-cz)]);
        }
      }
    }
    c.sort((a, b) => a[3] - b[3]); let made = 0, ex = 0, tot = 0;
    for (const [x, z, ry] of c) { if (made >= n && ex >= more.length) break; if (used.some(o => Math.hypot(o[0] - x, o[1] - z) < 19.5) || !w.isFree(x, z, 8) || w.riverDist(x, z) < 32 || (ok && !ok(x, z))) continue; let bad = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < 12; i++) for (const r of [4,7]) { const a = x + Math.cos(i * .524) * r, b = z + Math.sin(i * .524) * r; bad += w.roadAt(a, b) + w.paveAt(a, b); const h = Y(a, b); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (bad || hi - lo > 3.6 || lo < 2.5) continue;
      used.push([x, z]); tot++;
      if ((tot % 5 < 3 || ex >= more.length) && made < n) house(k, x, z, ry, made++); else { const m = more[ex++]; if (!m) continue; build(k, x, z, ry, OTHER[m], m === 'shed' ? 6 : 8.5); if (m === 'shop') spot('shop', ...at(x, z, ry, 1, 6.4), ry); w.wishes.push([pick(['oak', 'ash', 'oak2', 'umbrella']), ...at(x, z, ry, pick([-8, 8]), -8), .7 + R() * .3], ['bush', ...at(x, z, ry, 6.5, 4), .7]); if (m !== 'shop') for (let i = 0; i < 5; i++) { const [a, b] = at(x, z, ry, 6.6 + R() * 1.6, -4 + i * 1.3), y = Y(a, b); if (!w.roadAt(a, b)) k.box(WOOD[i % 3], a, y - .1, b, 1, .8, 1, { r: [0, ry + R(), 0] }); } } }
    if (centre) made = cottageRows(k, n, ok, centre);
    if (n) furnish(q => life.furnish(q, centre === SQUARE ? 'main' : cx > 0 ? 'east' : 'west', cx, cz, Math.min(rad, 260)), 901);
    for (const l of D.lines) if (types.includes(l.t)) for (let i = 6; i < l.p.length - 2; i += 6) { const x = l.p[i], z = l.p[i + 1]; if (Math.hypot(x - cx, z - cz) > rad + 40) continue; const dx = l.p[i + 2] - x, dz = l.p[i + 3] - z, q = Math.hypot(dx, dz), s = i % 12 < 6 ? 1 : -1, a = x - dz / q * s * (l.w + 1.6), b = z + dx / q * s * (l.w + 1.6); if (w.isFree(a, b, 1) && w.roadAt(a, b) < 60 && w.paveAt(a, b) < 40 && w.riverDist(a, b) > 16) lamp(k, a, b); }
    if (n) furnish(q => life.doorPaths(q, cx, cz, Math.min(rad, 260)), 902);
    if (centre) { const f = new Kit(); fences(f); out(f); plots.length = 0; }
    if (centre === SQUARE) {
      // Sheltered walks between the neighbourhoods. Keep junctions and driveways open.
      for (const l of D.lines) {
        if (!types.includes(l.t)) continue;
        for (let i = 2; i < l.p.length; i += 2) {
          const x = l.p[i], z = l.p[i+1], d = Math.hypot(x-SQUARE[0],z-SQUARE[1]);
          if (d < SQUARE_R + 12 || d > 165) continue;
          const yaw = Math.atan2(x-l.p[i-2], z-l.p[i-1]);
          for (const side of [-1,1]) {
            const [a,b] = at(x,z,yaw,side*(l.w+4.5),0);
            if (!w.isFree(a,b,3.8) || !w.clearOfRoads(a,b,2.4) || w.paveAt(a,b)) continue;
            w.wishes.push([i%6 ? 'oak2' : 'ash', a,b,.76 + .05*(i%7)]);
            w.reserve(a,b,3.8);
          }
        }
      }
    }
    return made;
  };

  // ---------------------------------------------------------- fields around the villages: hedges, orchards, hay
  const country = () => {
    const k = new Kit(), nv = new THREE.Vector3(), P = w.plotPoint;
    const can = (x, z, r) => {
      const m = w.matAt(x, z);
      return Math.hypot(x - SQUARE[0], z - SQUARE[1]) > 155 && (m === w.VILLAGE || m === w.FARM) && Y(x, z) > 2 && w.clearOfRoads(x, z, r)
        && w.isFree(x, z, r) && w.riverDist(x, z) > 24 && !w.inLake(x, z) && w.normalAt(x, z, nv, 4).y > .88;
    };
    const limit = Math.ceil(Math.hypot(w.W, w.L) / (2 * Math.min(w.plotWidth, w.plotDepth)));
    for (let i = -limit; i <= limit; i++) for (let j = -limit; j <= limit; j++) {
      const [x, z] = P(i + .5, j + .5);
      if (Math.abs(x) > -w.X0 || Math.abs(z) > -w.Z0) continue;
      // Each plot owns two edges. Leave an entrance and room at corners.
      for (const [di, dj, length] of [[1, 0, w.plotWidth], [0, 1, w.plotDepth]]) {
        const t = R(), gap = .2 + R() * .6;
        if (t < .21 || t > .42) continue;
        const n = Math.round(length / 1.9);
        for (let m = 1; m < n - 1; m++) {
          const f = (m + .5) / n;
          if (Math.abs(f - gap) * length < 3) continue;
          const [a, b] = P(i + di * f, j + dj * f);
          if (!can(a, b, 2)) continue;
          w.wishes.push([R() < .8 ? 'bush' : 'bush2', a, b, .75 + R() * .5]);
        }
      }
      if (!can(x, z, 14) || Math.hypot(x - SQUARE[0], z - SQUARE[1]) < 60) continue;
      const t = R();
      if (t < .12) {
        w.clearPlot(x, z);
        w.groves.push({ x, z, a: 36, b: 24, r: -w.plotAngle, k: pick(['olive', 'olive', 'oak2']) });
      } else if (t < .22) {
        w.clearPlot(x, z);
        for (let m = 0; m < 7; m++) {
          const [a, b] = P(i + .14 + R() * .72, j + .14 + R() * .72);
          if (!can(a, b, 3)) continue;
          const y = Y(a, b);
          k.add(cyl(18), '#c9a75a', a, y + .68, b, .75, 1.3, .75, { r: [0, R() * 3, PI / 2] });
          w.addPole(a, b, .8, y, y + 1.4);
          w.reserve(a, b, 1.2, 0);
        }
      } else if (t < .26) {
        w.clearPlot(x, z);
        build(k, x, z, -w.plotAngle, OTHER[pick(['shed', 'barn', 'shed'])], 9);
      }
    }
    out(k);
  };

  // Jump lane in the meadow facing the pink cart. Leave the main road clear.
  {
    const k = new Kit(), [x, z, yaw] = CART_START;
    const run = 40, length = 12, width = 8, rise = 3;
    const point = distance => at(x, z, yaw, 0, distance);
    for (let d = 0; d <= 204; d += 6) w.reserve(...point(d), 6);
    const base = Y(...point(run)) - .05;
    const pitch = -Math.atan2(rise, length), span = Math.hypot(length, rise);
    const [rx, rz] = point(run);
    k.push(rx, base, rz, yaw);
    // Timber trestles and a continuous inclined deck with painted edge stripes.
    for (let i = 1; i <= 6; i++) {
      const h = rise * i / 6, d = length * i / 6 - .15;
      for (const side of [-1, 1]) k.box(WOOD[1], side * (width / 2 - .35), -.35, d, .32, h + .14, .3);
      k.box(WOOD[1], 0, h - .44, d, width - .24, .24, .28);
    }
    // A solid back keeps riders from driving through the high end in reverse.
    k.box(WOOD[1], 0, -.2, length - .16, width - .24, rise - .12, .28);
    solid(x, z, yaw, 0, run + length - .16, width / 2 - .12, .14, base - .2, base + rise - .32);
    const slope = { r: [pitch, 0, 0] };
    for (let i = 0; i < 24; i++) {
      const t = (i + .5) / 24;
      k.add(box(), WOOD[i % 3], 0, rise * t - .105, length * t, width, .2, span / 24, slope);
    }
    for (const side of [-1, 1]) {
      k.add(box(), '#ffcc48', side * (width / 2 - .24), rise / 2, length / 2, .28, .025, span, slope);
      for (const d of [3, 6, 9]) {
        k.add(box(), '#fff1cc', side * 1.05, rise * d / length + .018, d, 2.5, .03, .4,
          { r: [pitch, side * .56, 0] });
      }
    }
    k.pop();
    out(k);
    w.addDeck(...point(run + length / 2), width / 2, length / 2, yaw, base, base + rise);
  }

  // ---------------------------------------------------------- main village
  { const k = new Kit(), [sx, sz] = SQUARE, sy = Y(sx, sz);
    w.reserve(sx, sz, SQUARE_R + .5);
    // the directions in which streets leave the square
    const ways = [];
    for (const l of D.lines) for (let i = 0; i < l.p.length - 2; i += 2) for (let t = 0; t < 1; t += .05) {
      const x = w.lerp(l.p[i], l.p[i + 2], t) - sx, z = w.lerp(l.p[i + 1], l.p[i + 3], t) - sz, a = Math.atan2(x, z);
      if (Math.abs(Math.hypot(x, z) - SQUARE_R) < .3 && !ways.some(b => Math.abs(Math.sin((a - b.a) / 2)) < .1)) ways.push({ a, l });
    }
    ways.sort((a, b) => a.a - b.a);
    // a round blue walking sign where each street begins
    for (const { a, l } of ways) { const r = SQUARE_R + .9, b = a + (l.w + 1.5) / r, x = sx + Math.sin(b) * r, z = sz + Math.cos(b) * r, y = Y(x, z); k.push(x, y, z, a);
        k.cyl('#3b3947', 0, -.3, 0, .05, 3, { n: 8 }); for (const f of [1, -1]) { k.cyl('#f3eadb', 0, 2.55, f * .05, .47, .03, { n: 24, r: [PI / 2, 0, 0] }); k.add(ball(2), '#3f78a8', 0, 2.55, f * .06, .42, .42, .035); const q = f * .1; k.add(ball(1), '#ffffff', 0, 2.77, q, .065, .065, .02); k.beam('#ffffff', [0, 2.68, q], [0, 2.48, q], .05, { n: 5 }); for (const s of [-1, 1]) { k.beam('#ffffff', [0, 2.5, q], [s * .11, 2.28, q], .032, { n: 5 }); k.beam('#ffffff', [0, 2.66, q], [s * .13, 2.5, q], .024, { n: 5 }); } } k.pop(); w.addPole(x, z, .06, y, y + 2.6); }
    // one ring of small shops looks onto the square, open only where a street comes in
    const NAMES = ['BAKERY', 'BOOKS', 'CAFÃ‰', 'FLOWERS', 'TOYS', 'GROCER', 'TEA ROOM', 'POTTERY', 'SWEETS', 'GIFTS', 'CAFÃ‰', 'FRUIT'], cafes = []; let made = 0;
    ways.forEach(({ a }, i) => {
      const next = i + 1 < ways.length ? ways[i + 1].a : ways[0].a + 2 * PI, room = next - a - .47, n = Math.floor(room / .204) + 1, step = n > 1 ? Math.min(.222, room / (n - 1)) : 0;
      if (room > 0) for (let j = 0; j < n; j++) {
        const b = a + .235 + room / 2 + (j - (n - 1) / 2) * step, r = SQUARE_R + 3.6, x = sx + Math.sin(b) * r, z = sz + Math.cos(b) * r, ry = b + PI, name = NAMES[made % NAMES.length];
        build(k, x, z, ry, shopfront, 5.1, WALLS[made % WALLS.length], TILE[made * 2 % TILE.length], ['#34716b', '#8b4936', '#915271', '#3e6074', '#ac4732', '#6e7738'][made % 6], name);
        // fill the wedge towards the next shop, so that the row is closed
        if (j) { const m = b - step / 2, wide = step * (r + 3.2) - 7.9, fx = sx + Math.sin(m) * (r + .15), fz = sz + Math.cos(m) * (r + .15), y = level(x, z, 4) + .12, wall = WALLS[made % WALLS.length];
          k.push(fx, y, fz, m + PI); k.box(STONE, 0, -3, 0, wide, 3.25, 6.1); k.box(wall, 0, .25, 0, wide, 3.3, 5.9); roof(k, 0, 3.5, 0, wide, 5.9, 1.85, { c: TILE[made * 2 % TILE.length], wall }); k.pop(); w.addBox(fx, fz, wide / 2, 2.95, m + PI, y - 3, y + 6); }
        used.push([x, z]); made++;
        const cafe = name === 'CAFÃ‰' || name === 'TEA ROOM'; if (cafe) cafes.push(b);
        spot(cafe ? 'cafe' : 'shop', ...at(x, z, ry, -2.9, 5.6), ry);
      }
    });
    makeCenter(k, sx, sy, sz, { spot, at, lampsAt, ways: ways.map(o => o.a), cafes, R: SQUARE_R, plant(x, z) { pot(k, x, sy, z, 1.7); } });
    group.add(fountainWater(U, sx, sy, sz));
    // no house in the way of the cart the player starts in
    const ahead = (x, z) => { const [a, b, r] = CART_START, u = (x - a) * Math.sin(r) + (z - b) * Math.cos(r), v = (x - a) * Math.cos(r) - (z - b) * Math.sin(r); return u > -12 && u < 200 && Math.abs(v) < 18; };
    // workshop
    { const [x, z] = map(618, 545), ry = Math.atan2(map(600, 540)[0] - x, map(600, 540)[1] - z); build(k, x, z, ry, OTHER.barn, 10); for (let i = 0; i < 9; i++) { const [a, b] = at(x, z, ry, -6.2 - (i % 3) * .5, 3 + (i / 3 | 0) * .2); k.box(WOOD[i % 3], a, Y(a, b) + (i / 3 | 0) * .3, b, .32, .28, 3.4, { r: [0, ry, 0] }); } w.reserve(x, z, 11); used.push([x, z]); spot('build', ...at(x, z, ry, 0, 6.6), ry); spot('build', ...at(x, z, ry, -4, 7.6), ry); }
    // village tree with a swing
    { const [x, z] = map(556, 470); w.reserve(x, z, 9); const y = Y(x, z); k.push(x, y, z); w.wishes.push(['oak', x, z, 1.35]); for (const s of [2.6, 4.8]) { k.beam(WOOD[1], [s, -.3, -.9], [s, 3.4, .4], .08); k.beam(WOOD[1], [s, -.3, 1.7], [s, 3.4, .4], .08); } k.beam(WOOD[1], [2.4, 3.4, .4], [5, 3.4, .4], .08); for (const s of [3.3, 4.1]) k.beam('#e9dcc0', [s, 3.4, .4], [s, .7, .4], .03, { n: 4 }); k.box(WOOD[0], 3.7, .62, .4, 1, .07, .35); for (let i = 0; i < 12; i++) k.add(orb(8), '#ffdf9a', Math.cos(i) * (2 + i % 4), 3.6 + Math.sin(i * 2) * .5, Math.sin(i) * (2 + i % 4), .1, .1, .1, { g: 1.4 }); k.pop(); w.addPole(x, z, 1.1, y, y + 6); used.push([x, z]); spot('sit', x - 3, z + 3, 2); }
    out(k); const h = new Kit(), n = village(h, sx + 20, sz - 30, 225, 150, [], (x, z) => (w.matAt(x,z) === w.VILLAGE || Math.hypot(x-sx,z-sz) < 185 && w.matAt(x,z) === w.FARM) && Math.hypot(x - sx, z - sz) > SQUARE_R + 17 && !ahead(x, z), ['street','road'], SQUARE); out(h); spots.count = [n];
    for (const [a, b] of [[51, 4.4], [53.5, 4.4]]) start.bikes.push([sx + a, sz + b, .4]); start.cars.push([...map(596, 536), 2.9], [...map(606, 500), .4]); }
  { const k = new Kit(); makeRoundabouts(k); out(k); }
  // ---------------------------------------------------------- the two smaller villages
  for (const east of [true,false]) {
    const k = new Kit(), centre = east ? map(891,497) : map(178,670);
    const [x,z] = centre, y = Y(x,z);
    w.reserve(x,z,9);
    if (east) {
      k.cyl(STONE,x,y-.5,z,1.5,1.4,{n:14});
      k.cyl('#38889b',x,y+.8,z,1.15,.14,{n:14});
      for (const s of [-1.3,1.3]) k.box(WOOD[0],x+s,y,z,.16,3,.16);
      k.add(cone(4),'#c9606f',x,y+3.4,z,2.1,1,2.1,{r:[0,.785,0]});
      k.beam(WOOD[1],[x-1.4,y+2.55,z],[x+1.4,y+2.55,z],.09);
      k.beam(WOOD[0],[x,y+2.55,z],[x,y+1.35,z],.025);
      k.cyl(WOOD[1],x,y+1.1,z,.23,.36,{n:10});
    } else {
      k.cyl(STONE,x,y-.5,z,1.7,.9,{n:14});
      k.add(cone(7),'#e8653f',x,y+.9,z,.7,1.4,.7,{g:1.6});
      k.add(cone(6),'#ffc93f',x+.2,y+.8,z,.4,1,.4,{g:1.8});
      for (let i=0;i<16;i++) k.add(ball(1),STONE,x+1.45*Math.sin(i*PI/8),y+.5,z+1.45*Math.cos(i*PI/8),.32,.22,.32);
    }
    w.addPole(x,z,1.7,y,y+2);
    // Keep the side facing the through-road open for arrivals.
    const names = east ? ['BAKERY','CAFÃ‰','FLOWERS','GROCER'] : ['BOOKS','TEA ROOM','BAKERY','FRUIT'];
    const colors = east ? ['#a34835','#287267','#924368','#537745'] : ['#405e89','#854934','#ae682b','#477456'];
    const fronts = names.map((name,i) => {
      const a=(east ? 3.94 : 2.57)+i*.61;
      const [u,v]=at(x,z,a,0,16.3);
      return {name,a,u,v};
    });
    // Cut a shared shelf into the hill before building, keeping road vertices fixed.
    for (const {u,v} of fronts) w.gradeSite(u,v,8,y);
    for (const [shops,{name,a,u,v}] of fronts.entries()) {
      const face=a+PI;
      build(k,u,v,face,shopfront,5.1,WALLS[shops],TILE[shops%TILE.length],colors[shops],name);
      used.push([u,v]);
      w.paveRect(...at(x,z,a,0,9.6),a,4.7,3.2);
      spot(name==='CAFÃ‰'||name==='TEA ROOM'?'cafe':'shop',...at(u,v,face,-2.9,5.8),face);
      if (shops<3) {
        const [lx,lz]=at(x,z,a+.305,0,10.6);
        lamp(k,lx,lz);
        pot(k,lx,Y(lx,lz),lz+.65,1.35);
      }
    }
    for (let i=0;i<4;i++) {
      const a=.48+i*PI/2, [u,v]=at(x,z,a,0,5.6);
      bench(k,u,Y(u,v),v,a+PI);
      spot('sit',u,v,a+PI);
      const [lx,lz]=at(x,z,a,1.65,6);
      lamp(k,lx,lz);
      pot(k,lx-.6*Math.cos(a),Y(lx,lz),lz+.6*Math.sin(a),1.3);
    }
    const bike=at(x,z,east ? 1.55 : 1.15,0,9.8);
    w.reserve(...bike,1.2);
    start.bikes.push([...bike,1.55]);
    start.cars.push(east ? [...map(903,507),.4] : [...map(190,676),1.4]);
    spots.count.push(village(k,...centre,270,24,[],(a,b)=>w.matAt(a,b)!==w.FOREST,['street','road'],centre));
    out(k);
  }

  // ---------------------------------------------------------- harbor
  { const k = new Kit(); let i = 0;
    for (const my of [336, 352]) { let [x, z] = map(676, my); while (Y(x, z) > .5) x -= 1.5; const x0 = x + 9, len = 66, cx = x0 - len / 2; for (let q = 0; q < len; q += 1.1) k.box(WOOD[q * 10 % 3 | 0], x0 - q - .55, 1.35, z, 1, .14, 4.4); for (const s of [-2, 2]) { k.box('#8a6242', cx, 1.12, z + s, len, .24, .2); for (let q = 4; q < len; q += 7) { k.cyl('#7d5a3f', x0 - q, -9, z + s * 1.12, .2, 11.4, { n: 7 }); k.cyl('#fffaf0', x0 - q, 2.4, z + s * 1.12, .22, .14, { n: 7 }); } } w.addDeck(cx, z, len / 2, 2.2, 0, 1.49); for (const q of [14, 34, 54]) { k.cyl(DARK, x0 - q, 1.4, z + 1.9, .05, 2.4, { n: 5 }); k.add(orb(8), '#ffe6b0', x0 - q, 3.9, z + 1.9, .17, .17, .17, { g: 1.35 }); }
      spot('harbor', x0 - 20, z, 0); spot('harbor', x0 - 48, z, PI); start.boats.push([x0 - 44, z + 5.4, -PI / 2, i ? 'sail' : 'motor'], [x0 - 58, z - 5.4, -PI / 2, i ? 'motor' : 'sail'], [x0 - 36, z - 5, -PI / 2, 'motor']); i++; }
    w.reserve(...map(664, 372), 4); const [x, z] = map(675, 362), h = w.gradeSite(x, z, 8) + .18; k.push(x, h, z, -PI / 2); HOUSES[3](k, '#e2d3bb', TILE[1], '#56758f'); k.pop(); solid(x, z, -PI / 2, 0, 0, 3.7, 4.6, h - 2, h + 5); w.reserve(x, z, 8);
    for (let j = 0; j < 14; j++) { const a = x - 11 + (j % 5) * 1.3, b = z + 9 + (j / 5 | 0) * 1.4, y = Y(a, b); if (j < 10) k.box(WOOD[j % 3], a, y, b, 1, .9 + (j % 3) * .15, 1, { r: [0, j, 0] }); else k.cyl('#b0703f', a, y, b, .42, 1.1, { n: 10 }); } spot('harbor', x - 8, z + 6, 2); village(k, ...map(664, 366), 170, 0, ['shed', 'shop', 'shed', 'barn', 'shed', 'shop'], (a, b) => Y(a, b) > 2 && Y(a, b) < 30);
    for (let q = 0; q < 26; q++) { const a = map(664, 352)[0] + (R() - .5) * 90, b = map(664, 352)[1] + (R() - .5) * 150, y = Y(a, b); if (y < 1.6 || y > 6 || !w.isFree(a, b, 3) || w.roadAt(a, b)) continue; w.reserve(a, b, 2, 0); const t = R(); k.push(a, y, b, R() * 6); if (t < .35) { k.add(lathe([[0, 0], [.55, .1], [.8, .5], [.85, .75], [.75, .75], [.5, .2], [0, .15]], 12), pick(['#56758f', '#e2d3bb', '#93564f', '#4f736c']), 0, .12, 0, 1, 1, 2.9, { r: [0, 0, .16], t: 2 }); for (const s of [-.7, .7]) k.box(WOOD[1], 0, .5, s, 1.35, .06, .26, { r: [0, 0, .16] }); w.addPole(a, b, 1.2, y, y + 1); } else if (t < .7) for (let m = 0; m < 5; m++) k.box(WOOD[m % 3], (m % 3) * 1.05 - 1, m > 2 ? .72 : 0, m > 2 ? .1 : 0, .95, .72, .8, { r: [0, R() * .3, 0] }); else { for (let m = 0; m < 4; m++) k.cyl(WOOD[m % 3], Math.cos(m * 1.7) * .6, 0, Math.sin(m * 1.7) * .6, .34, .95, { n: 12, top: .94 }); } k.pop(); }
    out(k); start.bikes.push([x - 9, z - 6, 1]); start.cars.push([...map(664, 372), .2]); }

  // ---------------------------------------------------------- sea walls and watchtowers
  { const k = new Kit(), P = D.wall, S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = S.at(-1), pt = s => { let i = 1; while (i < S.length - 1 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1]); return [w.lerp(P[i - 1][0], P[i][0], t), w.lerp(P[i - 1][1], P[i][1], t)]; };
    for (const [a, b] of [[0, .295], [.355, .645], [.705, 1]]) { const n = Math.round((b - a) * len / 11); for (let i = 0; i < n; i++) { const p = pt((a + (b - a) * i / n) * len), q = pt((a + (b - a) * (i + 1) / n) * len), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]) + .3, ry = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); k.push(x, 0, z, ry); k.box('#e4dccf', 0, -16, 0, l, 18.6, 7); k.box('#f5efe4', 0, 2.6, 0, l, .25, 7.6); k.box('#f5efe4', 0, 2.8, -3.2, l, .9, .7); k.pop(); w.addBox(x, z, l / 2, 3.6, ry, -16, 2.6); w.addDeck(x, z, l / 2, 3.8, ry, 2.86); for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const [c, d] = at(x, z, ry, (R() - .5) * l, s * (5 + R() * 3.4)); rockAt(k, c, -1.2 + R() * 1.6, d, 1.2 + R() * 1.4, R() < .5 ? '#8f8790' : '#a59ca0'); } if (i % 3 === 1) { k.cyl(DARK, x, 2.8, z + 2.6, .07, 2.8, { n: 5 }); k.add(orb(8), '#ffe6b0', x, 5.7, z + 2.6, .22, .22, .22, { g: 1.4 }); } }
      for (const e of [a, b]) if (e > 0 && e < 1) { const [x, z] = pt(e * len); k.cyl(e === a ? '#e2725b' : '#4f9d8f', x, 2.6, z, .9, 3.4, { n: 12, top: .7 }); k.add(orb(10), e === a ? '#ff8a70' : '#7ff0c0', x, 6.4, z, .5, .5, .5, { g: 1.7 }); w.addPole(x, z, 1, 2, 7); } }
    for (const [mx, my] of [[464, 286], [642, 284]]) { const [x, z] = map(mx, my), y = Y(x, z); w.reserve(x, z, 8); k.push(x, y, z); k.add(lathe([[4.3, -4], [3.9, 0], [3.1, 9], [3.2, 12.5], [4.4, 13.6], [4.4, 14.1], [0, 14.1]], 14), '#f0e6d4', 0, 0, 0, 1, 1, 1, { dark: .22 }); for (let i = 0; i < 14; i++) k.box('#f0e6d4', Math.cos(i / 14 * 6.283) * 4.15, 14, Math.sin(i / 14 * 6.283) * 4.15, .9, .95, .9, { r: [0, -i / 14 * 6.283, 0] }); k.cyl('#fffaf0', 0, 14.1, 0, 2, 2.6, { n: 14 }); k.cyl(GLASS, 0, 14.9, 0, 2.05, 1.2, { n: 14, g: 1 }); k.add(lathe([[2.9, 16.4], [2.7, 17], [1, 19.8], [.12, 21.6], [0, 23.5]], 14), '#7a5cc0', 0, 0, 0); k.beam('#fffaf0', [0, 22, 0], [0, 26, 0], .06); k.add(box(), '#e2725b', 1, 25.3, 0, 1.9, 1.1, .05); door(k, 0, 0, 3.95, 0, '#7a5cc0'); for (const [a, h] of [[2, 5], [4.3, 8], [.4, 10.5], [3.1, 3]]) window_(k, Math.sin(a) * (3.85 - h * .085), h, Math.cos(a) * (3.85 - h * .085), a, .45); k.pop(); w.addPole(x, z, 4, y - 4, y + 13.8); w.addDeck(x, z, 3.1, 3.1, 0, y + 14.1); spot('guard', x, z + 7, 0); }
    out(k); }

  // ---------------------------------------------------------- lighthouse
  let beam; { const k = new Kit(), [x, z] = map(1090, 215), y = Y(x, z); w.reserve(x, z, 11); k.push(x, y, z); k.add(lathe([[5.4, -4], [5.2, .5], [4.3, .6], [3.9, 7], [3.3, 14], [2.9, 21], [3, 22.4], [4.1, 23.2], [4.1, 23.6], [0, 23.6]], 24), '#fffaf0', 0, 0, 0, 1, 1, 1, { dark: .15 }); k.add(lathe([[4.02, 6], [3.5, 12.2]], 24), '#e5483f', 0, 0, 0, 1.02, 1, 1.02); k.add(lathe([[3.26, 15.6], [2.98, 20]], 24), '#e5483f', 0, 0, 0, 1.02, 1, 1.02); k.cyl(GLASS, 0, 23.6, 0, 2, 3, { n: 14, g: .5 }); k.add(orb(12), '#ffe9a8', 0, 25.1, 0, .9, 1.1, .9, { g: 2 }); for (let i = 0; i < 7; i++) k.cyl(DARK, Math.cos(i * .9) * 2.03, 23.6, Math.sin(i * .9) * 2.03, .07, 3, { n: 4 }); k.add(lathe([[2.7, 26.5], [2.5, 27], [1.2, 28.4], [.2, 29.2], [0, 30.6]], 18), '#e5483f', 0, 0, 0); k.add(ring(.02, 24), DARK, 0, 24.7, 0, 3.95, 3.95, 3.95, { r: [PI / 2, 0, 0] }); for (let i = 0; i < 16; i++) k.cyl(DARK, Math.cos(i * .3927) * 3.95, 23.6, Math.sin(i * .3927) * 3.95, .04, 1.1, { n: 4 }); door(k, 0, .5, 4.35, 0, '#e5483f'); for (const [a, h] of [[2, 4.4], [4, 13.6], [0, 21], [1, 13.6]]) window_(k, Math.sin(a) * (4.2 - h * .055), h, Math.cos(a) * (4.2 - h * .055), a, .4); k.pop(); w.addPole(x, z, 4.6, y - 4, y + 23.3); w.addDeck(x, z, 2.9, 2.9, 0, y + 23.6);
    const hx = x - 13, hz = z + 8; k.push(hx, w.gradeSite(hx, hz, 7) + .18, hz, .5); HOUSES[0](k, '#f4eee3', TILE[0], '#a5544e'); k.pop(); w.addPole(hx, hz, 4.2, y - 4, y + 6); w.reserve(hx, hz, 8); bench(k, x + 8, Y(x + 8, z - 3), z - 3, 1.9); spot('light', x + 6, z + 5, 1); out(k); start.bikes.push([x - 4, z + 11, .4]);
    const g = new THREE.CylinderGeometry(1, 34, 520, 20, 1, true); g.translate(0, -260, 0); g.rotateX(-PI / 2 + .02); beam = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { n: U.night }, vertexShader: 'varying float d; void main(){ d=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float d; uniform float n; void main(){ gl_FragColor=vec4(vec3(1.,.88,.6)*n*.17*d*d,1.); }' })); beam.position.set(x, y + 25.1, z); group.add(beam); spin.push([beam, 'y', .45]); }

  // ---------------------------------------------------------- wind and sun power
  { const k = new Kit(); for (const [mx, my] of [[956, 408], [1006, 348], [1050, 300]]) { const [x, z] = map(mx, my), y = Y(x, z); w.reserve(x, z, 5); k.add(lathe([[2.4, -3], [1.9, .3], [1.25, .5], [.75, 40], [0, 40.2]], 14), '#f7f9fa', x, y, z); k.add(orb(12), '#f7f9fa', x, y + 40.4, z - .8, 1.05, 1, 2.6); w.addPole(x, z, 1.6, y - 3, y + 38); const b = new Kit(); b.add(orb(10), '#e2725b', 0, 0, .2, .75, .75, 1.1); for (let i = 0; i < 3; i++) { const g = lathe([[.15, 0], [.62, 2.4], [.42, 9], [.12, 17], [0, 17.4]], 8); b.m = new THREE.Matrix4().makeRotationZ(i * 2.0944); b.add(g, '#fbfcfd', 0, 0, 0, 1.25, 1, .26, { r: [0, .4, 0] }); b.add(g, '#e2725b', 0, 14.4, 0, .9, .16, .24); } const m = mesh(b, U); m.position.set(x, y + 40.4, z + 1.9); group.add(m); spin.push([m, 'z', .8 + R() * .3]); }
    const [x, z] = map(726, 556); w.reserve(x, z, 36); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const a = x - 24 + i * 9.4, b = z - 17 + j * 10.5, y = Y(a, b); k.cyl(METAL, a, y - .5, b, .12, 2.5, { n: 6 }); solar(k, a, y + 2.1, b, 7.6, 4.2, .5); solid(a, b, 0, 0, 0, 3.4, 1.4, y, y + 1.6); } const hx = x + 26, hz = z + 25, hy = w.gradeSite(hx, hz, 4) + .1; k.push(hx, hy, hz, 2.5); k.add(slab(6, 4, 1, 3, .1), '#e6eef4', 0, -.6, 0); k.add(slab(6.6, 4.6, 1.2, .3, .1), '#4f9d8f', 0, 2.35, 0); for (const q of [-1.6, 0, 1.6]) k.add(slab(1, .1, .1, 1.6, .02), '#7ff0c0', q, .3, 2.02, 1, 1, 1, { g: 1.25 }); k.pop(); solid(hx, hz, 2.5, 0, 0, 3, 2, hy, hy + 3); w.reserve(hx, hz, 5); spot('power', x + 20, z + 28, 1); spot('power', x - 14, z + 24, 3); out(k); }


  // ---------------------------------------------------------- mine
  {
    const k=new Kit(), m=w.mine, {x,y,z,yaw:ry}=m;
    const stone='#4a4042', woodD='#7a5d4a', woodL='#9c7a5a', rail='#3a3530', lantern='#ffd480';
    const goldCol='#ffd700', coalCol='#1a1a1a';
    w.reserve(x,z,25);
    k.push(x,y,z,ry);
    // ----- Surface: headframe over shaft
    const hf=y+1.5;
    for (const sign of [-1,1]) {
      k.box(woodD,sign*3.5,hf-1,z, .4,18,.4);                    // legs
      k.box(woodD,0,hf+16,sign*3.5, 3.5,.4,.4);                 // top beams
      k.box(woodD,sign*3.5,hf+8,z, .4,8,.4, {r:[0,0,sign*.35]}); // diagonal braces
    }
    k.cyl(METAL,0,hf+18.5,z, .6,1.5, {n:12});                  // sheave wheel
    k.cyl(METAL,0,hf+17.5,z, .35,1, {n:12});
    k.add(orb(8), lantern, 0, hf+19.5, z, .8, .8, .8, {g:2});   // beacon light
    // headframe roof
    k.add(slab(7,7,.5,1,.1), '#2a2522', 0, hf+18, 0);
    w.addPole(x,z, .15, y, y+20);
    // ----- Shaft: vertical cylinder with ladder & platforms at each level
    const shaftR=3, shaftDepth=80;
    for (let d=0; d<=shaftDepth; d+=1.2) {                     // shaft lining
      k.cyl(stone, 0, y-d, 0, shaftR+.1, 1.2, {n:12, t:4});
    }
    for (let L of m.levels) {                                   // level stations
      const fl = y - L;
      k.cyl(stone, 0, fl-.2, 0, shaftR, .4, {n:12, t:4});     // station floor ring
      // ladder rungs on shaft wall
      for (let a=0; a<4; a++) {
        const ang=a*1.57, ux=Math.cos(ang)*2.5, vz=Math.sin(ang)*2.5;
        k.beam(woodD, [ux,fl+1.8,vz], [ux,fl-.2,vz], .08, {n:4});
      }
    }
    // ----- Main drifts & cross-cuts on 4 levels
    const driftW=m.driftW, driftH=m.driftH, xcutW=m.xcutW, xcutH=m.xcutH;
    const chamberR=m.chamberR, chamberH=m.chamberH, step=m.timberStep;
    // Precompute vein colors
    const veinGold = (v) => v.ore==='gold' ? goldCol : coalCol;
    // For each level
    for (let li=0; li<m.levels.length; li++) {
      const L=m.levels[li], fl=y-L;
      // --- Main haulage drift (E-W along mine axis)
      const buildDrift = (u0,u1,v0,v1, halfW, halfH, name) => {
        const len = v1-v0, mid = (v0+v1)/2;
        // Floor (flat per level)
        k.add(box(), '#2d2824', 0, fl-.3, -mid, halfW*2, .6, len, {t:4});
        // Ceiling
        k.add(box(), '#1e1a18', 0, fl+halfH+.3, -mid, halfW*2+.4, .6, len+.4, {t:4});
        // Side walls
        for (const sign of [-1,1]) {
          k.box(stone, sign*(halfW+.3), fl-.5, -mid, .6, halfH+1, len, {t:4});
          solid(x,z,ry, sign*(halfW+.3), -mid, .3, len/2, y+fl-.5, y+fl+halfH+.5);
        }
        // Timber sets every 'step' metres
        for (let v=v0; v<=v1; v+=step) {
          const h=fl;
          for (const sign of [-1,1]) {
            k.box(woodD, sign*(halfW-.2), h-.2, -v, .35, halfH+.4, .35);
            k.beam(woodD, [sign*(halfW-.2), h+halfH-.3, -v], [sign*(halfW/2), h+halfH-.8, -v], .15, {n:4});
            solid(x,z,ry, sign*(halfW-.2), -v, .18, .18, y+h-.3, y+h+halfH);
          }
          k.box(woodD, 0, h+halfH-.1, -v, halfW*1.8, .35, .35);
          // Hanging lantern on center beam
          k.cyl(DARK, 0, h+halfH-.5, -v, .05, .6);
          k.cyl(DARK, 0, h+halfH-.55, -v, .25, .1);
          k.add(orb(8), lantern, 0, h+halfH-.7, -v, .2, .25, .2, {g:2});
          // Rails (two)
          k.box(rail, -1.1, h+.05, -v, .2, .15, step);
          k.box(rail,  1.1, h+.05, -v, .2, .15, step);
          // Sleepers
          for (let s=0; s<step; s+=.6) k.box(woodD, 0, h, -v-s, 2.5, .1, .6);
        }
        // Ore veins in walls (gold & coal)
        for (let v=v0+5; v<v1; v+=15) {
          const vein = (uOffset, vPos, side) => {
            const c = side==='gold' ? goldCol : coalCol;
            k.add(ball(1), c, uOffset, fl+1+R()*3, -vPos, .6+R()*.6, .4+R()*.4, .6+R()*.6, {t:5});
            k.add(cone(5), c, uOffset, fl+1+R()*3, -vPos, .4, .8, .4, {r:[0,R(),R()],g:1.5});
          };
          vein(-halfW-.5, v, 'gold');
          vein( halfW+.5, v, 'coal');
          vein( halfW+.5, v, 'gold');
          vein(-halfW-.5, v, 'coal');
        }
      };
      // Main drift: 240m long, 8m half-width, 5m tall
      buildDrift(-driftW, driftW, -120, 120, driftW, driftH, 'main');
      // Cross-cuts (N-S) at stations
      const stations = [-90,-60,-30,0,30,60,90];
      for (const V of stations) {
        // Cross-cut drift
        buildDrift(-xcutW, xcutW, V-xcutW, V+xcutW, xcutW, xcutH, 'xcut');
        // Chambers ("taverns") at ends of cross-cuts, both sides
        for (const side of [-1,1]) {
          const uc = side*(50+chamberR), vc = V;
          const cx = uc, cz = -vc;
          // Chamber floor
          k.add(box(), '#2d2824', cx, fl-.3, cz, chamberR*2, .6, chamberR*2, {t:4});
          // Chamber ceiling (arched)
          k.add(slab(chamberR*2+.4, chamberR*2+.4, 1, 1, .15), '#1e1a18', cx, fl+chamberH+.3, cz, 1,1,1,{t:4});
          // Chamber walls
          for (const sign of [-1,1]) {
            k.box(stone, cx+sign*(chamberR+.3), fl-.5, cz, .6, chamberH+1, chamberR*2, {t:4});
            k.box(stone, cx, fl-.5, cz+sign*(chamberR+.3), chamberR*2, chamberH+1, .6, {t:4});
            solid(x,z,ry, cx+sign*(chamberR+.3), cz, .3, chamberR, y+fl-.5, y+fl+chamberH+.5);
            solid(x,z,ry, cx, cz+sign*(chamberR+.3), chamberR, .3, y+fl-.5, y+fl+chamberH+.5);
          }
          // Timber posts in chamber corners
          for (const sx of [-1,1]) for (const sz of [-1,1]) {
            k.box(woodD, cx+sx*(chamberR-1), fl-.1, cz+sz*(chamberR-1), .4, chamberH+.2, .4);
          }
          // Chamber lanterns (4 corners + center)
          for (const [lx, lz] of [[-4,-4],[4,-4],[-4,4],[4,4],[0,0]]) {
            k.cyl(DARK, cx+lx, fl+chamberH-.5, cz+lz, .05, .6);
            k.cyl(DARK, cx+lx, fl+chamberH-.55, cz+lz, .25, .1);
            k.add(orb(8), lantern, cx+lx, fl+chamberH-.7, cz+lz, .2, .25, .2, {g:2});
          }
          // Rich ore veins in chamber walls
          for (let ki=0; ki<4; ki++) {
            const ang = ki*1.57 + R()*.3;
            const vr = chamberR*.7;
            const ux = cx + Math.cos(ang)*vr, vz = cz + Math.sin(ang)*vr;
            const c = R()<.5 ? goldCol : coalCol;
            k.add(ball(1), c, ux, fl+1+R()*5, vz, 1+R()*.8, .8+R()*.6, 1+R()*.8, {t:5});
            k.add(cone(5), c, ux, fl+1+R()*5, vz, .8, 1.5, .8, {r:[0,R(),R()],g:2});
          }
          // Wooden crates & barrels in chamber (miner stash)
          for (let i=0; i<6; i++) {
            const ox = cx + (R()-.5)*8, oz = cz + (R()-.5)*8, oy = fl + (i%2)*.6;
            k.box(woodD, ox, oy, oz, .6+.2*R(), .6+.2*R(), .6+.2*R());
          }
        }
      }
      // Shaft station platform at this level (already done in shaft loop)
      // Add mine carts on main drift
      for (let v=-100; v<=100; v+=40) {
        if (R()<.5) continue;
        const h=fl;
        // Cart body
        k.add(slab(1.5,2.2,.2,.9,.06), '#5b6472', 0, h+.54, -v);
        for (const b of [-.6,.6]) for (const a of [-.62,.62])
          k.add(cyl(10), DARK, a, h+.455, -v+b, .26, .12, .26, {r:[0,0,PI/2]});
        // Ore load
        for (let i=0;i<9;i++) k.add(ball(0), i%3?stone:goldCol, (i%3-1)*.44, h+1.48, -v+(Math.floor(i/3)-1)*.65, .28,.28,.28);
        solid(x,z,ry, 0, -v, .75, 1.1, y+h, y+h+1.6);
      }
    }
    // ----- Surface buildings at shaft collar: shed, ore bin, blacksmith
    k.push(0,0,8,.9); OTHER.shed(k,'#e2d3bb',TILE[3],'#74875a'); k.pop();
    solid(x,z,ry,0,8,3.8,3.8,y-1,y+5);
    // Ore bin
    k.push(-8,0,6,0); k.box(woodD,0,0,0,4,6,4); k.add(slab(4.4,4.4,1,.5,.1), '#2a2522', 0, 3, 0); k.pop();
    solid(x,z,ry,-8,6,2,2,y,y+6);
    // Blacksmith forge
    k.push(8,0,6,0); k.box(stone,0,-.5,0,3,1,3); k.add(slab(3,3,.5,.3,.1), '#e2725b', 0, .5, 0); k.pop();
    solid(x,z,ry,8,6,1.5,1.5,y-1,y+2);
    // Wood pile
    for (let i=0;i<8;i++) k.box(woodD, 10+i%4*1.15, Math.floor(i/4), 6, 1,1,1);
    solid(x,z,ry, 11.2, 6, 2.25, .5, y, y+2);
    // Reserve the area
    for (const [a,b] of [[2.6,6],[-3,9],[3,12]]) spot('mine',...at(x,z,ry,a,b),ry);
    out(k); start.cars.push([...map(238.6,613.6),2]);
  }
  // ---------------------------------------------------------- your villa
  { const k = new Kit(), [x, z] = map(402, 746), h = level(x, z, 18) + .5; w.reserve(x, z, 24); spots.villa = [{ x, z, y: h }]; k.push(x, h, z);
    k.add(slab(36, 30, 6, 6, .15), '#eadfcb', 0, -5.95, 2); // terrace
    k.add(slab(17, 9.4, 3, 3.5, .14), '#fffaf2', -5, .05, -5); k.add(slab(19.4, 12, 4, .4, .14), '#fffdf8', -5, 3.55, -4.2); k.add(slab(10.5, 7.6, 2.6, 3.1, .14), '#f6e8d6', -7, 3.95, -5.2); for (let i = 0; i < 16; i++) k.box(WOOD[i % 3], -11.6 + i * .6, 4.1, -1.38, .5, 2.8, .06); k.add(slab(13, 10.4, 3.6, .4, .14), '#fffdf8', -7, 7.05, -4.7); solar(k, -7, 7.6, -5, 8, 5, .06);
    k.add(slab(15, .16, .05, 2.7, .03), GLASS, -5, .35, -.27, 1, 1, 1, { g: .9 }); for (let i = 0; i < 7; i++) k.box('#fffdf8', -12.2 + i * 2.4, .3, -.18, .09, 2.8, .1); k.add(slab(7, .16, .05, 1.9, .03), GLASS, -7, 4.55, -1.3, 1, 1, 1, { g: 1 }); for (const q of [-12.8, -3, 3.4]) k.cyl('#fffdf8', q, .05, 1, .16, 3.5, { n: 10 }); door(k, -5, .05, -9.75, PI, '#4f9d8f'); window_(k, -10, 2, -9.72, PI, .8); window_(k, 0, 2, -9.72, PI, .8); window_(k, 3.52, 2, -5, PI / 2, .8);
    for (let i = 0; i < 12; i++) k.box(DARK, -2 + i * .55, 3.95, 1.5, .04, .95, .04); k.box(WOOD[0], 1, 4.9, 1.5, 6.4, .07, .1); pot(k, 2.6, 3.95, -1, 1.5); pot(k, .6, 3.95, -7, 1.5);
    k.add(slab(11.4, 5.4, 2, .5, .1), '#f5efe4', 8.6, -.2, 9.2); k.add(slab(10.4, 4.4, 1.7, .1, .02), '#45cfe0', 8.6, .24, 9.2, 1, 1, 1, { g: .35 }); // pool
    for (const q of [2.2, 4.6]) { k.box('#fffaf0', q + 4, .3, 13.6, .9, .12, 2.1); k.add(box(), '#fffaf0', q + 4, .7, 12.5, .9, .1, .9, { r: [.8, 0, 0] }); k.box('#e2725b', q + 4, .42, 14, .7, .06, 1.2); } k.cyl('#fffaf0', 7.4, 0, 13.4, .06, 2.8, { n: 6 }); k.add(cone(10), '#4f9d8f', 7.4, 2.95, 13.4, 2.1, .8, 2.1);
    k.add(slab(4.6, 1.3, .5, .5, .06), '#5b86b8', -8, .1, 6.4); k.box('#5b86b8', -8, .5, 5.9, 4.6, .55, .35); k.cyl(WOOD[0], -8, .05, 8.6, .8, .45, { n: 14 }); k.cyl(STONE, -2.4, .05, 9.8, .9, .4, { n: 12 }); k.add(cone(6), '#ff9a4a', -2.4, .9, 9.8, .45, .9, .45, { g: 1.7 }); for (let i = 0; i < 7; i++) pot(k, -16.4, .02, -8 + i * 3.4, 1.6); for (let i = 0; i < 9; i++) { k.cyl(DARK, -15 + i * 3.75, 0, 16.4, .05, 1, { n: 5 }); k.add(orb(8), '#ffe6b0', -15 + i * 3.75, 1.08, 16.4, .12, .12, .12, { g: 1.4 }); } k.add(slab(30.4, .06, .02, .8, .01), '#bfe6ee', 0, .1, 16.4);
    k.push(12.5, 0, -7); k.add(slab(8, 7, 2, 3.1, .12), '#fffaf2', 0, .05, 0); k.add(slab(8.8, 7.8, 2.2, .35, .12), GREEN, 0, 3.1, 0); k.add(slab(5, .12, .1, 2.4, .02), '#c9cfd6', 0, .1, -3.52); k.pop(); k.pop();
    solid(x, z, 0, -5, -5, 8.5, 4.6, h - 1, h + 3.9); solid(x, z, 0, 12.5, -7, 4, 3.5, h - 1, h + 3.4); w.addDeck(x, z + 2, 18, 15, 0, h + .02); deck(x, z, 0, -5, -4.2, 9.6, 6, h + 3.95); deck(x, z, 0, -4, -16.6, 3.4, 3.8, h - 2.6, h + .05); // ramp from the road
    const ramp = [at(x, z, 0, -4, -20.4), at(x, z, 0, -4, -12.8)]; k.push(x - 4, h - 1.35, z - 16.6); k.add(box(), '#d8ccb8', 0, -.02, 0, 6.8, .22, 8.05, { r: [-Math.atan2(2.65, 7.6), 0, 0] }); k.pop(); lamp(k, ramp[0][0] - 4.2, ramp[0][1]); lamp(k, ramp[0][0] + 4.2, ramp[0][1]); out(k); start.cars.push([...map(404, 740.6), 1.7]); start.bikes.push([x + 6, z - 18, 1.2]); }

  // ---------------------------------------------------------- farms
  { const k = new Kit(), pens = []; for (const [mx, my, fx, fy] of [[466, 630, 474, 642], [668, 628, 655, 634], [772, 628, 770, 611]]) { const [x, z] = map(mx, my), [a, b] = map(fx, fy), ry = Math.atan2(a - x, b - z), h = w.gradeSite(x, z, 10) + .18; k.push(x, h, z, ry); OTHER.barn(k, 0, TILE[1]); k.cyl('#dfe5ea', 7.6, -2, -2.5, 1.9, 10.4, { n: 16 }); k.add(dome(16), '#5b86b8', 7.6, 8.4, -2.5, 1.95, 1.4, 1.95); k.pop(); solid(x, z, ry, 0, 0, 4.6, 6.1, h - 3, h + 7); { const [c, d] = at(x, z, ry, 7.6, -2.5); w.addPole(c, d, 1.9, h - 2, h + 9); } w.reserve(x, z, 13); used.push([x, z]); spot('farm', ...at(x, z, ry, 2, 8.6), ry); spot('farm', ...at(x, z, ry, -9, 4), ry); spot('farm', ...at(x, z, ry, -12, -6), ry);
      for (let i = 0; i < 6; i++) { const [c, d] = at(x, z, ry, -7.6 - (i % 3) * 1.9, 9 + (i / 3 | 0) * 2.3), y = Y(c, d); if (w.roadAt(c, d)) continue; k.add(cyl(14), '#e3bf62', c, y + .8, d, .85, 1.5, .85, { r: [0, ry, PI / 2] }); }
      for (const s of [0, 1]) { const [c, d] = at(x, z, ry, 17 + s * 7.4, -4), y = w.gradeSite(c, d, 5) + .18; k.push(c, y, d, ry); OTHER.glass(k); k.pop(); solid(c, d, ry, 0, 0, 2.8, 7, y - 1, y + 3); w.reserve(c, d, 8); }
      const c = [[-16, -9], [-16, -31], [8, -31], [8, -9]].map(p => at(x, z, ry, ...p)); c.forEach((p, i) => fence(k, p, c[(i + 1) % 4])); w.reserve(...at(x, z, ry, -4, -20), 14); pens.push([...at(x, z, ry, -4, -20), ry]); } out(k); spots.pens = pens.map(p => ({ x: p[0], z: p[1], ry: p[2] })); }

  // ---------------------------------------------------------- bridge, beaches
  { const k = new Kit(); for (const [x0, z0, x1, z1, top, hw] of D.bridges) { const x = (x0 + x1) / 2, z = (z0 + z1) / 2, l = Math.hypot(x1 - x0, z1 - z0) + 8, ry = Math.atan2(x1 - x0, z1 - z0); k.push(x, top, z, ry); const n = Math.round(l / .8); for (let i = 0; i < n; i++) k.box(WOOD[i % 3], 0, -.2, -l / 2 + (i + .5) * l / n, hw * 2, .26, l / n * .94); for (const s of [-1, 1]) { k.box('#8a6242', s * hw * .8, -.7, 0, .5, .5, l); for (let i = 0; i <= 8; i++) k.box(WOOD[0], s * (hw - .15), 0, -l / 2 + i * l / 8, .2, 1.15, .2); k.box(WOOD[2], s * (hw - .15), 1.1, 0, .28, .12, l); k.box(WOOD[2], s * (hw - .15), .55, 0, .1, .1, l); solid(x, z, ry, s * (hw + .05), 0, .15, l / 2, top - .5, top + 1.2); for (const q of [-.3, .3]) k.cyl(STONE, s * hw * .6, -8, q * l * .6, .75, 7.6, { n: 9 }); } k.pop(); w.addDeck(x, z, hw, l / 2, ry, top + .06); }
    const beach = (mx, my, n) => { for (let i = 0; i < n; i++) { const [x, z] = map(mx + (R() - .5) * 50, my + (R() - .5) * 26), y = Y(x, z); if (y < 1 || y > 3.6 || w.matAt(x, z) !== w.BEACH || w.riverDist(x, z) < 24 || !w.isFree(x, z, 3) || w.roadAt(x, z)) continue; w.reserve(x, z, 3); const c = pick(ROOFS), ry = R() * 6; k.push(x, y, z, ry); k.cyl('#fffaf0', 0, -.4, 0, .05, 2.9, { n: 6 }); for (let j = 0; j < 8; j++) k.add(cone(3), j % 2 ? '#fffaf0' : c, Math.cos(j * .785) * .8, 2.35, Math.sin(j * .785) * .8, .82, .5, .5, { r: [0, -j * .785 + PI / 2, 0] }); k.add(slab(1, 2, .1, .06, .01), pick(FLOW), 1.3, .03, .3); k.add(slab(1, 2, .1, .06, .01), pick(ROOFS), -1.4, .03, .1); k.pop(); w.addPole(x, z, .1, y, y + 2); spot('beach', x + 1.2, z + 1.4, ry); } };
    for (const a of [[585, 706, 34], [612, 704, 34], [530, 728, 30], [500, 748, 22], [554, 420, 30], [590, 418, 30], [520, 404, 26]]) beach(...a);
    { const [x, z] = map(626, 697), h = level(x, z, 4); k.push(x, h, z, .2); k.add(slab(8, 6, .4, 2.4, .08), WOOD[2], 0, -2, 0); for (const [a, b] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) k.cyl(WOOD[1], a, 0, b, .12, 3, { n: 6 }); k.box(WOOD[0], 0, .4, 1, 5.4, 1.1, .7); k.box('#fffaf0', 0, 1.5, 1, 5.8, .1, 1); k.add(cone(8), '#d8b464', 0, 3.8, 0, 5.4, 2.2, 4.4, { dark: .3 }); k.pop(); solid(x, z, .2, 0, 1, 2.8, .5, h, h + 1.6); w.reserve(x, z, 6); spot('cafe', x, z - 1, .2); } out(k); start.boats.push([...map(596, 727), 0, 'motor']); start.bikes.push([...map(631, 690), 1]); }

  // ---------------------------------------------------------- small adventures
  { const k = new Kit();
    { const [x, z] = map(806, 494), y = Y(x, z); w.reserve(x, z, 9); // lookout tower you can walk up
      for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { k.beam(WOOD[1], [x + a * 1.15, y - 2, z + b * 1.15], [x + a, y + 17, z + b], .22); w.addPole(x + a * 1.1, z + b * 1.1, .25, y, y + 16); }
      for (let f = 0; f < 4; f++) { const y0 = y + .1 + f * 3.6, y1 = y0 + 3.6, s = f % 2 ? 1 : -1; const n = 14; for (let i = 0; i < n; i++) k.box(WOOD[i % 3], x + s * 1.75, w.lerp(y0, y1, i / n) + .05, z + (f % 2 ? -1 : 1) * w.lerp(2.6, -2.6, (i + .5) / n), 1.9, .12, .46); w.addDeck(x + s * 1.75, z, 1.1, 2.8, f % 2 ? 0 : PI, y0, y1); k.box(WOOD[0], x, y1 - .08, z + (f % 2 ? 1 : -1) * 3.5, 5.6, .14, 1.7); w.addDeck(x, z + (f % 2 ? 1 : -1) * 3.5, 2.8, .85, 0, y1 + .06); }
      const t = y + 14.6; k.box(WOOD[2], x - 1.75, t - .05, z, 2.9, .14, 8.6); w.addDeck(x - 1.75, z, 1.5, 4.3, 0, t + .1); for (const [a, b, c, d] of [[-3.2, -4.3, -3.2, 4.3], [-3.2, -4.3, 2.8, -4.3]]) { k.beam(WOOD[0], [x + a, t + 1.1, z + b], [x + c, t + 1.1, z + d], .06); for (let i = 0; i <= 5; i++) k.box(WOOD[1], x + w.lerp(a, c, i / 5), t, z + w.lerp(b, d, i / 5), .09, 1.1, .09); } k.add(cone(4), '#4f9d8f', x, t + 4, z, 6, 2.2, 6, { r: [0, .785, 0] }); spot('hike', x + 5, z + 6, 1); }
    { const [x, z] = map(236, 513), y = Y(x, z); for (let i = 0; i < 5; i++) k.add(ball(1), '#9a909c', x + 2, y + .3 + i * .55, z, .95 - i * .16, .42, .95 - i * .16); k.cyl('#fffaf0', x, y - 1, z, .07, 7, { n: 6 }); const f = new Kit(); f.add(box(), '#2f86c8', 1.3, 0, 0, 2.6, 1.6, .05); f.add(cyl(18), '#ffd25e', 1.1, 0, 0, .42, .09, .42, { r: [PI / 2, 0, 0] }); const m = mesh(f, U); m.position.set(x, y + 5.1, z); group.add(m); spin.push([m, 'wave', 1]); bench(k, x - 3, y, z + 2, .4); spot('hike', x - 2, z - 2, 2); }
    // Lakeside campsite, clear of the steep trail and above the waterline.
    { const [x, z] = map(363, 470);
      w.gradeSite(x, z, 10);
      w.reserve(x, z, 10);
      for (const [a, b, c] of [[-5, -1, '#e2725b'], [4, -5, '#d99a3d'], [5.5, 3, '#5b86b8']]) {
        const y = Y(x + a, z + b);
        k.push(x + a, y, z + b, Math.atan2(-a, -b));
        k.add(cone(4), c, 0, 1.05, 0, 2, 2.3, 2, { r: [0, PI / 4, 0] });
        k.add(cone(3), '#3a3346', 0, .75, 1, .55, 1.5, .5, { r: [-.5, PI, 0] });
        k.pop();
        w.addPole(x + a, z + b, 1.4, y, y + 2);
      }
      const y = Y(x, z);
      k.push(x, y, z);
      for (const side of [-1, 1]) {
        const b = side * 2.8;
        k.add(cyl(12), WOOD[1], 0, .22, b, .24, 2.6, .24, { r: [0, 0, PI / 2] });
        for (const end of [-1, 1]) k.add(cyl(12), '#d9ac75', end * 1.305, .22, b, .21, .02, .21, { r: [0, 0, PI / 2] });
        w.addBox(x, z + b, 1.3, .24, 0, y - .1, y + .46);
        spot('sit', x, z + b, side > 0 ? PI : 0);
      }
      for (let i = 0; i < 6; i++) {
        const row = i < 3 ? 0 : i < 5 ? 1 : 2;
        const col = i - [0, 3, 5][row];
        k.add(cyl(8), WOOD[i % 3], -2.6 + (col + row * .5) * .23, .11 + row * .19, 2.8, .115, 1.1, .115, { r: [PI / 2, 0, 0] });
      }
      for (let i = 0; i < 9; i++) k.add(ball(0), '#8f8790', Math.cos(i * .7) * .95, .1, Math.sin(i * .7) * .95, .26, .2, .26);
      k.add(cone(6), '#ff8a3c', 0, .6, 0, .5, 1.2, .5, { g: 1.8 });
      k.add(cone(5), '#ffd25e', 0, .5, 0, .28, .9, .28, { g: 2 });
      k.pop();
      lampsAt.push([x, y + 1.4, z]);
      spot('hike', x + 2, z + 2, 3);
      spot('hike', x - 2, z + 2, 2);
    }
    { let [x, z] = map(352, 480); const [cx, cz] = D.lake.c, l = Math.hypot(cx - x, cz - z), dx = (cx - x) / l, dz = (cz - z) / l; while (Y(x, z) > D.lake.y - .4) { x += dx; z += dz; } const ry = Math.atan2(dx, dz); k.push(x, D.lake.y + .5, z, ry); for (let i = 0; i < 30; i++) k.box(WOOD[i % 3], 0, 0, -6 + i * .8, 2.6, .12, .72); for (let i = 0; i < 5; i++) for (const s of [-1.2, 1.2]) k.cyl('#7d5a3f', s, -9, -2 + i * 4.4, .13, 9.8, { n: 6 }); k.pop(); w.addDeck(x + dx * 6, z + dz * 6, 1.3, 12.4, ry, D.lake.y + .62); start.boats.push([x + dx * 15 - dz * 4, z + dz * 15 + dx * 4, ry, 'motor']); spot('fish', x + dx * 15, z + dz * 15, ry); w.piers.push([x - dx * 7, z - dz * 7, x + dx * 15, z + dz * 15]); }
    // rock arches and a sea cave under the left cliff
    const arch = (x, z, ry, r, h, t, n = 24) => { for (let i = 0; i <= n; i++) { const a = PI * i / n; for (let q = 0; q < 2; q++) { const [c, d] = at(x, z, ry, Math.cos(a) * r + (R() - .5) * t * .4, (R() - .5) * t * .9); rockAt(k, c, Math.sin(a) * h - 1.5, d, t * (.85 + .3 * Math.abs(Math.cos(a))), pick(['#c39d80', '#b58f74', '#cfae8f', '#a98a76'])); } } for (const s of [-1, 1]) { const [c, d] = at(x, z, ry, s * r, 0); for (let q = 0; q < 5; q++) rockAt(k, c + (R() - .5) * t, -4 + R() * 3, d + (R() - .5) * t, t * 1.1, '#a98a76'); w.addPole(c, d, t * .95, -20, h * .5); } };
    const coast = (mx, my, dx, dz) => { let [x, z] = map(mx, my); while (Y(x, z) > -1) { x += dx; z += dz; } return [x, z]; };
    { const [x, z] = coast(330, 790, 0, 1.5); arch(x, z + 26, .35, 15, 19, 5); arch(x + 74, z + 30, -.5, 10, 13, 3.6); for (let i = 0; i < 9; i++) rockAt(k, x - 60 + i * 24 + R() * 10, -.5, z + 44 + R() * 40, 2.5 + R() * 3.5, '#b58f74'); }
    { const [x, z] = coast(440, 770, 0, 1.5); for (let i = 0; i < 6; i++) arch(x, z - 12 + i * 5, 0, 13 - i * .1, 14 + (i % 2), 4, 18); for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1; k.add(cone(5), ['#7ff0e0', '#9fd4ff', '#c7a6ff'][i % 3], x + s * (9 - R() * 1.2), .3 + R() * 5, z - 14 + R() * 24, .22, 1.2 + R(), .22, { r: [R() * .6, 0, s * 1.1], g: 1.7 }); } spots.cave = [{ x, z: z + 30 }]; }
    { const [x, z] = coast(1030, 300, 1.2, .9); arch(x + 14, z + 10, .9, 11, 15, 4); }
    { const c = [map(466, 398), map(461.6, 393.6)]; for (const [i, [x, z]] of c.entries()) { const y = Y(x, z); w.reserve(x, z, 6); k.push(x, y, z); w.wishes.push(['oak', x, z, 1.55]); k.cyl('#7a5638', 0, -1, 0, .55, 9, { n: 9, top: .7 }); k.add(slab(7, 7, 2, .3, .06), WOOD[2], 0, 5.8, 0); k.add(lathe([[2.4, 0], [2.4, 2.3], [3.2, 2.2], [1.4, 3.6], [0, 3.9]], 12), WOOD[1], 0, 6.1, 0); window_(k, 0, 7.3, 2.4, 0, .5); window_(k, 2.4, 7.3, 0, PI / 2, .5); k.pop(); w.addPole(x, z, .95, y, y + 5.6); w.addPole(x, z, 2.4, y + 5.8, y + 9); w.addDeck(x, z, 3.5, 3.5, 0, y + 6.1); }
      const [a, b] = c, ya = Y(...a) + 6.1, yb = Y(...b) + 6.1, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, n = Math.round((l - 6) / .7); for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + ux * (3 + t * (l - 6)), z = a[1] + uz * (3 + t * (l - 6)), y = w.lerp(ya, yb, t) - Math.sin(t * PI) * 1.2; k.box(WOOD[i % 3], x, y - .12, z, 1.5, .09, .56, { r: [0, Math.atan2(ux, uz), 0] }); if (i % 2 === 0) for (const s of [-.75, .75]) k.beam('#e9dcc0', [x - uz * s, y, z + ux * s], [x - uz * s, y + 1, z + ux * s], .03, { n: 4 }); w.addDeck(x, z, .8, .5, Math.atan2(ux, uz), y); }
      const ry = Math.atan2(-ux, -uz), rx = a[0] - ux * 8.4, rz = a[1] - uz * 8.4, y0 = Y(a[0] - ux * 13.4, a[1] - uz * 13.4); for (let i = 0; i < 24; i++) { const t = (i + .5) / 24, d = 3.4 + t * 10; k.box(WOOD[i % 3], a[0] - ux * d, w.lerp(ya, y0, t) - .1, a[1] - uz * d, 1.6, .1, .38, { r: [0, ry, 0] }); } w.addDeck(rx, rz, .85, 5.1, ry, ya, y0); spot('hike', rx - ux * 7, rz - uz * 7, 0); }
    out(k); }
  country();
  // Roadside shelters face the carriageway. Only use level, unoccupied verges.
  {
    const k = new Kit(), stops = [];
    for (const { t, p, w: half } of D.lines) {
      if (t !== 'road') continue;
      for (let i = 8; i < p.length - 4; i += 8) {
        const yaw = Math.atan2(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
        const side = i % 16 ? 1 : -1;
        const [x, z] = at(p[i], p[i + 1], yaw, side * (half + 10), 0);
        const ry = yaw - side * PI / 2;
        if (!w.clearOfRoads(x, z, 4) || !w.isFree(x, z, 6) || w.riverDist(x, z) < 30 ||
            w.inLake(x, z) || w.matAt(x, z) === w.FARM || Y(x, z) < 3 ||
            stops.some(([a, b]) => Math.hypot(a - x, b - z) < 370) ||
            w.wishes.some(([, a, b]) => Math.hypot(a - x, b - z) < 5)) continue;
        const corners = [-1, 1].flatMap(a => [-1, 1].map(b => Y(...at(x, z, ry, a * 2.5, b * 1.6))));
        if (Math.max(...corners) - Math.min(...corners) > .55) continue;
        const y = Math.max(...corners, Y(x, z)) + .07;
        stops.push([x, z]);
        w.reserve(x, z, 4);
        k.push(x, y, z, ry);
        k.box(STONE, 0, -.85, 0, 5, .85, 3.2);
        deck(x, z, ry, 0, 0, 2.5, 1.6, y);
        for (const a of [-2.15, 2.15]) {
          for (const b of [-1.2, 1.2]) {
            k.box(WOOD[1], a, 0, b, .18, 2.7, .18);
            solid(x, z, ry, a, b, .09, .09, y, y + 2.7);
          }
          k.box(WOOD[0], a, 2.52, 0, .22, .18, 2.7);
        }
        roof(k, 0, 2.7, 0, 4.7, 2.9, .8, { c: TILE[stops.length % TILE.length], wall: WOOD[1] });
        for (let n = 0; n < 5; n++) k.box(WOOD[n % 3], 0, .18 + n * .26, -1.2, 4.2, .22, .09);
        bench(k, -.75, 0, -.55, 0);
        spot('sit', ...at(x, z, ry, -.75, -.55), ry);
        k.box(WOOD[1], 1.15, 1.12, -1.14, 1.25, 1, .1);
        k.box('#f5e3b5', 1.15, 1.19, -1.08, 1.1, .86, .04);
        for (let n = 0; n < 4; n++) k.box(DARK, 1.1, 1.32 + n * .16, -1.05, .58 + n * .08, .04, .02);
        k.cyl(DARK, 0, 2.46, 0, .16, .24, { n: 8 });
        k.add(orb(8), '#ffe6ad', 0, 2.41, 0, .14, .14, .14, { g: 1.5 });
        k.pop();
      }
    }
    out(k);
  }
  start.bikes.push([...map(838, 581), 1], [...map(560, 452), 2]);
  // a cart whose spot ended up against a wall moves to the nearest clear ground
  const tight = (x, z) => w.near(x, z, 2.6) || w.collide({ x, z, y: Y(x, z) + .1 }, 1.3, 1.6);
  for (const c of start.cars) if (w.collide({ x: c[0], z: c[1], y: Y(c[0], c[1]) + .1 }, 1.3, 1.6)) search: for (let r = 2; r < 24; r += 1.5) for (let i = 0; i < 16; i++) { const x = c[0] + Math.sin(i * PI / 8) * r, z = c[1] + Math.cos(i * PI / 8) * r; if (!tight(x, z) && Math.abs(Y(x + 2, z) - Y(x - 2, z)) + Math.abs(Y(x, z + 2) - Y(x, z - 2)) < 1.2) { c[0] = x; c[1] = z; break search; } }
  return { group, homes, spots, civic: life.made, start, lamps: lampsAt, update(dt, t) { for (const [m, a, v] of spin) a === 'wave' ? m.rotation.y = .5 + Math.sin(t * 1.7) * .25 : m.rotation[a] += v * dt; } };
}