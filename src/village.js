// What makes a village feel lived in: parking, footpaths, a playground, a green, a market corner, a pitch
import * as THREE from 'three';
import * as w from './world.js';
import { box, cyl, cone, ball, orb, ring, slab } from './kit.js';
const rnd = w.rng(4242), { heightAt: Y, D } = w, PI = Math.PI, WHITE = '#f4f1e8', RED = '#c9503f', BLUE = '#3f78a8', SUN = '#e8b83e', LEAF = '#5f9e63';

export function makeVillage({ at, solid, spot, bench, lamp, pot, solar, roof, pick, start, homes, C }) {
  const { WOOD, STONE, DARK, ROOFS, TILE, FLOW } = C;
  const span = (c, n) => Array.from({ length: n + 1 }, (_, i) => -c + 2 * c * i / n);
  // a place on the ground with its own axes: x along the front, z towards the street
  const place = s => { const p = (x, z) => at(s.x, s.z, s.ry, x, z), y = (x, z) => Y(...p(x, z)); return { p, y, ...s }; };
  // model something standing on the ground of a place
  const put = (k, s, x, z, turn, f) => { const [a, b] = s.p(x, z), y = Y(a, b); k.push(a, y, b, s.ry + turn); f(y, a, b); k.pop(); };
  // a flat strip that follows the ground: bay markings, pitch lines
  const strip = (k, s, [x0, z0], [x1, z1], wide, color) => {
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.5)), turn = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) {
      const q = t => [w.lerp(x0, x1, t), w.lerp(z0, z1, t)], a = s.y(...q(i / n)), b = s.y(...q((i + 1) / n)), [c, d] = s.p(...q((i + .5) / n));
      k.add(box(), color, c, (a + b) / 2 + .035, d, wide, .05, l / n + .02, { r: [-Math.atan2(b - a, l / n), s.ry + turn, 0], t: 0 });
    }
  };
  const picket = (k, s, a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / .32), turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let i = 0; i <= n; i++) { const x = w.lerp(a[0], b[0], i / n), z = w.lerp(a[1], b[1], i / n), post = i % 7 === 0 || i === n; put(k, s, x, z, turn, () => { k.box(WHITE, 0, -.2, 0, post ? .11 : .07, post ? 1.2 : 1.02, post ? .11 : .035); if (post) k.add(ball(0), WHITE, 0, 1.03, 0, .08, .08, .08); }); }
    for (const h of [.3, .66]) for (let i = 0, m = Math.max(1, Math.round(l / 2.2)); i < m; i++) { const q = t => { const x = w.lerp(a[0], b[0], t), z = w.lerp(a[1], b[1], t), [c, d] = s.p(x, z); return [c, Y(c, d) + h, d]; }; k.beam(WHITE, q(i / m), q((i + 1) / m), .035, { n: 4 }); }
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, y = s.y(mx, mz); const [c, d] = s.p(mx, mz); w.addBox(c, d, l / 2, .08, s.ry + turn, y - 1.2, y + 1.1);
  };
  const flowerBed = (k, s, x, z, turn, a, b) => put(k, s, x, z, turn, (y, c, d) => {
    w.addBox(c, d, a / 2, b / 2, s.ry + turn, y - .5, y + .62);
    k.box(STONE, 0, -.4, 0, a, .62, b); k.box('#4b3727', 0, .2, 0, a - .2, .06, b - .2);
    for (let i = 0, n = Math.round(a * b * 9); i < n; i++) { const u = (rnd() - .5) * (a - .4), v = (rnd() - .5) * (b - .35), h = .2 + rnd() * .16; k.add(ball(0), '#4d7a35', u, .3, v, .13, .12, .13); k.add(ball(0), FLOW[(i + (u > 0 ? 2 : 0)) % FLOW.length], u, .26 + h, v, .075, .06, .075); }
  });
  const bin = (k, s, x, z, c = '#4f6f5a') => put(k, s, x, z, 0, (y, a, b) => { k.cyl(c, 0, 0, 0, .26, .78, { n: 10, top: 1.12 }); k.cyl(DARK, 0, .78, 0, .31, .07, { n: 10 }); w.addPole(a, b, .3, y, y + .9); });
  const picnic = (k, s, x, z, turn) => put(k, s, x, z, turn, (y, a, b) => {
    for (const i of [-1, 0, 1]) k.box(WOOD[i + 1], 0, .72, i * .27, 2, .06, .25);
    for (const i of [-1, 1]) { k.box(WOOD[0], 0, .42, i * .78, 2, .06, .28); k.beam(WOOD[1], [i * .75, 0, -.8], [i * .75, .74, -.15], .045, { n: 4 }); k.beam(WOOD[1], [i * .75, 0, .8], [i * .75, .74, .15], .045, { n: 4 }); k.box(WOOD[1], i * .75, .36, 0, .07, .07, 1.7); }
    k.cyl(RED, .3, .78, .1, .11, .16, { n: 8 }); k.cyl(WHITE, -.35, .78, -.05, .19, .025, { n: 12 });
    w.addBox(a, b, 1, .9, s.ry + turn, y, y + .8); for (const i of [-1, 1]) spot('eat', ...at(a, b, s.ry + turn, 0, i * .78), s.ry + turn + (i > 0 ? PI : 0));
  });
  const seat = (k, s, x, z, turn) => { const [a, b] = s.p(x, z); bench(k, a, Y(a, b), b, s.ry + turn); spot('sit', a, b, s.ry + turn); w.addBox(a, b, .85, .3, s.ry + turn, Y(a, b), Y(a, b) + .5); };
  const lampAt = (k, s, x, z) => { const [a, b] = s.p(x, z); if (w.roadAt(a, b) < 60) lamp(k, a, b); };
  const potAt = (k, s, x, z, size) => { const [a, b] = s.p(x, z); pot(k, a, Y(a, b), b, size); };
  const bush = (s, x, z, size, kind = 'bush') => w.wishes.push([kind, ...s.p(x, z), size]);
  const stall = (k, s, x, z, turn, c, goods) => {
    put(k, s, x, z, turn, () => {
      for (const [q, r] of [[-1.3, -.8], [1.3, -.8], [-1.3, .8], [1.3, .8]]) k.cyl(WOOD[0], q, -.3, r, .06, r > 0 ? 2.5 : 2.9, { n: 5 });
      k.box(WOOD[2], 0, 0, .5, 2.6, .9, .8); k.box(WOOD[1], 0, .9, .5, 2.75, .05, .95);
      for (let j = 0; j < 7; j++) { k.add(box(), j % 2 ? '#fff7ea' : c, -1.32 + j * .44, 2.42, 0, .44, .06, 2.3, { r: [.18, 0, 0], t: 0 }); k.box(j % 2 ? '#fff7ea' : c, -1.32 + j * .44, 1.98, 1.14, .42, .24, .04, { t: 0 }); }
      for (let j = 0; j < 4; j++) { k.box(WOOD[j % 3], -.96 + j * .64, .95, .5, .56, .12, .72); for (let q = 0; q < 9; q++) k.add(ball(0), goods[j % goods.length], -1.12 + j * .64 + (q % 3) * .16, 1.13, .28 + (q / 3 | 0) * .2, .09, .09, .09); }
    });
    const [a, b] = s.p(x, z), y = Y(a, b); solid(a, b, s.ry + turn, 0, .3, 1.4, .7, y, y + 1.5); spot('shop', ...at(a, b, s.ry + turn, 0, -.9), s.ry + turn); spot('shop', ...at(a, b, s.ry + turn, .4, 1.9), s.ry + turn + PI);
  };
  const cafeTable = (k, s, x, z, c) => put(k, s, x, z, 0, (y, a, b) => {
    k.cyl(WHITE, 0, -.2, 0, .045, 2.7, { n: 6 }); k.cyl(WHITE, 0, .72, 0, .62, .05, { n: 14 }); k.add(cone(8), c, 0, 2.6, 0, 1.6, .55, 1.6);
    for (const q of [.4, 2.5, 4.6]) { const u = Math.cos(q) * 1.1, v = Math.sin(q) * 1.1; k.cyl(WOOD[0], u, .42, v, .23, .05, { n: 10 }); for (const e of [-1, 1]) k.beam(DARK, [u + e * .16, 0, v - .12], [u + e * .1, .42, v + .1], .02, { n: 4 }); } spot('eat', a + Math.cos(.4) * 1.1, b + Math.sin(.4) * 1.1, -PI / 2); w.addPole(a, b, .6, y, y + 1);
  });
  // hanging flags and lights between two points
  const bunting = (k, a, b, sag = .8) => {
    const n = Math.max(4, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .62)), q = t => [w.lerp(a[0], b[0], t), w.lerp(a[1], b[1], t) - Math.sin(t * PI) * sag, w.lerp(a[2], b[2], t)], ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let i = 0; i < n; i++) { const c = q(i / n), d = q((i + 1) / n); k.beam(DARK, c, d, .012, { n: 3 }); const m = q((i + .5) / n); if (i % 3 === 2) k.add(orb(6), '#ffdf9a', m[0], m[1] - .07, m[2], .07, .08, .07, { g: 1.5 }); else k.add(cone(3), [RED, SUN, BLUE, WHITE, LEAF][i % 5], m[0], m[1] - .18, m[2], .17, .34, .03, { r: [PI, ry, 0], t: 0 }); }
  };

  // ---------------------------------------------------------- finding room
  const inYard = (x, z, more = 0) => homes.some(h => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry), a = dx * c - dz * s, b = dx * s + dz * c + 6.3; return Math.abs(a) < 9.6 + more && b > -14.5 - more && b < 9.6 + more; });
  const fits = (x, z, ry, hw, hd, steep) => {
    if (w.riverDist(x, z) < 34 || w.inLake(x, z)) return 0; let lo = 1e9, hi = -1e9;
    for (const a of span(hw, Math.ceil(hw / 2))) for (const b of span(hd, Math.ceil(hd / 2))) {
      const [c, d] = at(x, z, ry, a, b); if (w.roadAt(c, d) > 40 || w.paveAt(c, d) || !w.isFree(c, d, 2.5) || inYard(c, d)) return 0;
      const h = Y(c, d); lo = Math.min(lo, h); hi = Math.max(hi, h); if (lo < 3 || hi - lo > steep) return 0;
    }
    if (w.wishes.some(([, a, b]) => { const dx = a - x, dz = b - z; return Math.abs(dx * Math.cos(ry) - dz * Math.sin(ry)) < hw + 2 && Math.abs(dx * Math.sin(ry) + dz * Math.cos(ry)) < hd + 2; })) return 0;
    return 1 + hi - lo;
  };
  // lots that are already levelled
  const lots = [], inLot = (x, z, more = 0) => lots.some(l => { const dx = x - l.x, dz = z - l.z, c = Math.cos(l.ry), s = Math.sin(l.ry); return Math.abs(dx * c - dz * s) < l.hw + more && Math.abs(dx * s + dz * c) < l.hd + more; });
  const level = (s, hw, hd) => w.gradeRect(s.x, s.z, s.ry, hw, hd, (x, z, more) => inYard(x, z, more) || inLot(x, z, more));
  const claim = (s, hw, hd) => { level(s, hw, hd); lots.push({ x: s.x, z: s.z, ry: s.ry, hw, hd }); const n = Math.max(1, Math.round(hw / hd * 1.4)); for (let i = 0; i < n; i++) w.reserve(...at(s.x, s.z, s.ry, n > 1 ? w.lerp(-hw + hd * .7, hw - hd * .7, i / (n - 1)) : 0, 0), hd + 1); return place(s); };
  // the worst bump in a lot and its driveway once it is levelled; the land is put back afterwards
  const bump = (s, hw, hd) => { const undo = level(s, hw, hd); let m = 0; for (const a of span(hw, 12)) for (let b = -hd; b <= hd + 5; b++) { const p = (u, v) => Y(...at(s.x, s.z, s.ry, a + u, b + v)), h = 2 * p(0, 0); m = Math.max(m, Math.abs(p(3, 0) + p(-3, 0) - h) / 2, Math.abs(p(0, 3) + p(0, -3) - h) / 2); } undo(); return m; };
  // beside a street, facing it
  const beside = (cx, cz, rad, hw, hd, gap, steep = 4.2, even = 9) => {
    let best = null, score = 1e9; const all = [];
    for (const l of D.lines) if (l.t === 'road' || l.t === 'street') for (let i = 4; i < l.p.length - 6; i += 2) {
      const x = l.p[i], z = l.p[i + 1], far = Math.hypot(x - cx, z - cz); if (far > rad || even > 8 && far > score) continue; const dx = l.p[i + 2] - x, dz = l.p[i + 3] - z, q = Math.hypot(dx, dz);
      for (const e of [1, -1]) { const o = l.w + gap + hd, a = x - dz / q * e * o, b = z + dx / q * e * o, ry = Math.atan2(x - a, z - b), f = fits(a, b, ry, hw, hd, steep), s = { x: a, z: b, ry, road: [x, z], half: l.w }; if (f) all.push([far + f * 9, s]); if (f && far + f * 9 < score) { score = far + f * 9; best = s; } }
    }
    // paved lots take the nearest place that ends up even
    if (even < 8) best = all.sort((a, b) => a[0] - b[0]).map(a => a[1]).find(s => bump(s, hw, hd) < even) || best;
    return best && claim(best, hw, hd);
  };
  const street = (x, z) => { let b = null, d = 1e9; for (const l of D.lines) if (l.t === 'road' || l.t === 'street') for (let i = 0; i < l.p.length; i += 2) { const q = Math.hypot(l.p[i] - x, l.p[i + 1] - z); if (q < d) { d = q; b = [l.p[i], l.p[i + 1], l.w]; } } return [b, d]; };
  // anywhere near the middle of the village, joined to the street by a footpath
  const inside = (cx, cz, rad, hw, hd, steep = 4.2) => {
    let best = null, score = 1e9;
    for (let i = -rad; i <= rad; i += 6) for (let j = -rad; j <= rad; j += 6) { const x = cx + i, z = cz + j, far = Math.hypot(i, j); if (far > rad || w.matAt(x, z) !== w.VILLAGE) continue; const [r, d] = street(x, z); if (d < hd + 7 || d > 60 || far * .5 + d * 1.5 > score) continue; const ry = Math.atan2(r[0] - x, r[1] - z), f = fits(x, z, ry, hw, hd, steep); if (f && far * .5 + d * 1.5 + f * 9 < score) { score = far * .5 + d * 1.5 + f * 9; best = { x, z, ry, road: r, half: r[2] }; } }
    return best && claim(best, hw, hd);
  };
  // a paved footpath people really walk on; it bends a little so that it is not a ruler line
  const footpath = (a, b, half = 1.05, bend = 0) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 4));
    const route = bend => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n, o = Math.sin(t * PI) * bend; p.push(w.lerp(a[0], b[0], t) - (b[1] - a[1]) / l * o, w.lerp(a[1], b[1], t) + (b[0] - a[0]) / l * o); } return p; };
    // of a few bends, take the one with the smoothest ground that keeps clear of walls and gardens
    const rough = p => { let r = 0; for (let i = 2; i < p.length - 2; i += 2) { const x = p[i], z = p[i + 1]; r = Math.max(r, Math.abs(Y(x, z) - (Y(p[i - 2], p[i - 1]) + Y(p[i + 2], p[i + 3])) / 2), Math.abs(Y(x + 2, z) - Y(x - 2, z)) / 3, Math.abs(Y(x, z + 2) - Y(x, z - 2)) / 3) + (inYard(x, z) || w.near(x, z, half) ? 1 : 0); } return r; };
    let p = route(bend), least = rough(p) - .15; if (bend && l > 12) for (const o of [-1, 3, -3, 5, -5, 8, -8]) if (Math.abs(o) < l * .3) { const q = route(o), r = rough(q); if (r < least) { p = q; least = r; } }
    w.gradePath(p, half, (x, z, more) => inYard(x, z, more) || inLot(x, z, more)); w.pave(p, half); D.lines.push({ t: 'path', w: half, p }); return p;
  };

  // ---------------------------------------------------------- the places
  const parking = (k, cx, cz, rad, name) => {
    const s = beside(cx, cz, rad, 12.5, 7, 3, 4.2, .2) || beside(cx, cz, rad * 1.15, 12.5, 7, 3, 6, .2); if (!s) return null;
    const bay = 3, n = 7, x0 = -n * bay / 2;
    w.paveRect(s.x, s.z, s.ry, 12.3, 6.9); const [ex, ez] = s.p(0, 9); w.paveRect(ex, ez, s.ry, 4.6, 3);
    for (let i = 0; i <= n; i++) strip(k, s, [x0 + i * bay, -6.1], [x0 + i * bay, -1.4], .13, WHITE);
    strip(k, s, [x0, -6.1], [-x0, -6.1], .13, WHITE);
    for (let i = 0; i < n; i++) put(k, s, x0 + (i + .5) * bay, -5.6, 0, () => { k.add(slab(1.8, .26, .08, .2, .04), STONE, 0, -.04, 0); });
    // arrow that shows the way in
    strip(k, s, [0, 5.6], [0, 2.8], .16, WHITE); strip(k, s, [0, 2.6], [-.75, 3.5], .16, WHITE); strip(k, s, [0, 2.6], [.75, 3.5], .16, WHITE);
    // solar roof over three bays, with chargers between them
    const cx0 = x0 + 1.5 * bay, top = Math.max(s.y(cx0 - 4.4, -6), s.y(cx0 + 4.4, -6), s.y(cx0 - 4.4, -1.8), s.y(cx0 + 4.4, -1.8));
    for (const a of [-4.5, 4.5]) for (const [b, h] of [[-6.4, 2.75], [-1.7, 3.35]]) { const [c, d] = s.p(cx0 + a, b), y = Y(c, d); k.push(c, y, d, s.ry); k.box(WOOD[1], 0, -.4, 0, .2, top + h - y + .4, .2); k.pop(); w.addPole(c, d, .14, y, y + 3); }
    { const [c, d] = s.p(cx0, -4.05); k.push(c, top, d, s.ry); for (const a of [-4.5, 0, 4.5]) k.beam(WOOD[0], [a, 2.72, -2.7], [a, 3.42, 2.75], .09, { n: 4 }); for (const [y, z] of [[2.78, -2.35], [3.38, 2.35]]) k.box(WOOD[0], 0, y - .1, z, 9.6, .16, .14); solar(k, 0, 3.2, 0, 9.4, 5.6, -.128); k.pop(); }
    for (const i of [1, 2]) put(k, s, x0 + i * bay, -6.3, 0, (y, a, b) => { k.add(slab(.42, .3, .1, 1.35, .05), WHITE, 0, -.1, 0); k.box('#2b3a42', 0, .82, .15, .26, .2, .03); k.add(orb(6), '#7fe39a', 0, 1.13, .16, .045, .045, .02, { g: 1.6 }); k.add(ring(.2, 12), DARK, .2, .7, .1, .15, .19, .15); w.addPole(a, b, .22, y, y + 1.4); });
    // the big blue P at the entrance
    put(k, s, 6.1, 7.1, 0, (y, a, b) => { k.cyl(DARK, 0, -.4, 0, .055, 3.2, { n: 8 }); for (const f of [1, -1]) { k.add(slab(.95, .95, .12, .05, .015), BLUE, 0, 2.6, f * .03, 1, 1, 1, { r: [f * PI / 2, 0, 0] }); k.push(0, 2.6, f * .1, f > 0 ? 0 : PI); k.box(WHITE, -.17, -.33, 0, .13, .66, .03, { t: 0 }); k.box(WHITE, .02, .2, 0, .3, .12, .03, { t: 0 }); k.box(WHITE, .02, -.06, 0, .3, .12, .03, { t: 0 }); k.box(WHITE, .2, -.02, 0, .12, .3, .03, { t: 0 }); k.pop(); } w.addPole(a, b, .1, y, y + 3); });
    // bicycle stand
    for (let i = 0; i < 5; i++) put(k, s, 11.2, -5.4 + i * 1.05, 0, () => { k.add(ring(.07, 14), '#9fb0b8', 0, .32, 0, .42, .48, .42, { r: [0, 0, 0] }); });
    for (const i of [0, 2]) { const [a, b] = s.p(11.2, -4.9 + i * 1.05); start.bikes.push([a, b, s.ry + PI / 2]); }
    // carts to borrow, parked nose out so you can just drive away
    for (const i of [0, 1, 4]) { const [a, b] = s.p(x0 + (i + .5) * bay, -3.6); start.cars.push([a, b, s.ry]); }
    for (let i = 0; i < 17; i++) bush(s, -13 + i * 1.62, -9.4, .62); for (const e of [-1, 1]) for (let i = 0; i < 8; i++) bush(s, e * 14.8, -8 + i * 1.7, .58);
    for (const e of [-1, 1]) flowerBed(k, s, e * 9.2, 7.5, 0, 5, 1); lampAt(k, s, -11.9, 6.2); lampAt(k, s, 11.9, 6.2); bin(k, s, 11.9, 2.6); bin(k, s, 11.9, 3.4, BLUE); seat(k, s, -11.6, 2.4, PI / 2);
    return { name, kind: 'parking', x: s.x, z: s.z, ry: s.ry, hw: 12.5, hd: 7 };
  };

  const playground = (k, s) => {
    const [gx, gz] = s.p(0, 7); picket(k, s, [-8, 7], [-1.4, 7]); picket(k, s, [1.4, 7], [8, 7]); picket(k, s, [-8, -7], [8, -7]); picket(k, s, [-8, -7], [-8, 7]); picket(k, s, [8, -7], [8, 7]);
    // tower with a roof, a ladder and a slide
    put(k, s, -4.6, -3.4, 0, (y, a, b) => {
      for (const u of [-.85, .85]) for (const v of [-.85, .85]) k.box(WOOD[1], u, -.3, v, .14, 3.5, .14); k.box(WOOD[0], 0, 1.45, 0, 1.85, .1, 1.85); for (const [u, v, p, q] of [[0, -.85, 1.7, .06], [-.85, 0, .06, 1.7]]) k.box(BLUE, u, 1.6, v, p, .62, q, { t: 2 }); k.add(cone(4), RED, 0, 3.65, 0, 1.6, 1.1, 1.6, { r: [0, PI / 4, 0] });
      for (let i = 0; i < 5; i++) k.box(WOOD[2], 0, .25 + i * .28, .95 + (4 - i) * .1, .8, .06, .09); for (const e of [-.42, .42]) k.beam(WOOD[1], [e, 0, 1.45], [e, 2.1, .85], .04, { n: 4 });
      k.add(box(), SUN, 2.45, .82, 0, 3.45, .06, .62, { r: [0, 0, -.42], t: 0 }); for (const e of [-.33, .33]) k.add(box(), '#d99a3d', 2.45, .92, e, 3.45, .24, .05, { r: [0, 0, -.42], t: 0 }); k.box(SUN, 4.3, .1, 0, .5, .06, .62, { t: 0 }); w.addBox(a, b, .95, .95, s.ry, y, y + 3); const [c, d] = s.p(-2.1, -3.4); w.addBox(c, d, 1.6, .35, s.ry, y, y + .9);
    });
    // swings
    put(k, s, 4.2, -4, 0, (y, a, b) => { for (const u of [-2.2, 2.2]) { k.beam(RED, [u, -.2, -.95], [u, 2.6, 0], .06); k.beam(RED, [u, -.2, .95], [u, 2.6, 0], .06); const [c, d] = at(a, b, s.ry, u, 0); w.addBox(c, d, .1, .9, s.ry, y, y + 2.6); } k.beam(RED, [-2.3, 2.6, 0], [2.3, 2.6, 0], .06); for (const [u, z] of [[-1, .35], [1, -.3]]) { for (const e of [-.24, .24]) k.beam(DARK, [u + e, 2.6, 0], [u + e, .55, z], .014, { n: 4 }); k.box(u < 0 ? BLUE : SUN, u, .5, z, .58, .06, .26, { t: 0 }); } });
    // seesaw
    put(k, s, 4.6, 1.6, .25, (y, a, b) => { k.add(cone(4), DARK, 0, .25, 0, .35, .6, .35); k.add(box(), LEAF, 0, .56, 0, 3.4, .08, .28, { r: [0, 0, .16], t: 0 }); for (const e of [-1, 1]) { k.box(RED, e * 1.45, .62 + e * .24, 0, .3, .05, .3, { t: 0 }); k.beam(DARK, [e * 1.12, .55 + e * .2, -.18], [e * 1.12, .92 + e * .2, 0], .02, { n: 4 }); k.beam(DARK, [e * 1.12, .55 + e * .2, .18], [e * 1.12, .92 + e * .2, 0], .02, { n: 4 }); } w.addBox(a, b, 1.6, .2, s.ry + .25, y, y + .7); });
    // sandpit with a castle
    put(k, s, -4.4, 2.8, 0, () => { for (const e of [-1, 1]) { k.box(WOOD[0], 0, -.3, e * 1.5, 3.2, .55, .2); k.box(WOOD[2], e * 1.5, -.3, 0, .2, .55, 3.2); } k.box('#e6cf97', 0, -.35, 0, 2.9, .46, 2.9, { t: 0 }); for (const [u, v, h] of [[0, 0, .42], [.32, .1, .28], [-.3, .14, .3], [.05, -.32, .26]]) { k.cyl('#dcc181', u, .1, v, .15, h, { n: 8, top: .85 }); k.add(cone(8), '#dcc181', u, .1 + h + .06, v, .14, .14, .14); } k.cyl(RED, .9, .1, .8, .13, .2, { n: 8, top: 1.25 }); });
    seat(k, s, 6.8, 5.4, PI); seat(k, s, -.2, -6.1, 0); bin(k, s, 7.3, 3.6, SUN); return [gx, gz];
  };

  const green = (k, s) => {
    // bandstand in the middle
    w.paveRect(s.x, s.z, s.ry, 3.9, 3.9);
    put(k, s, 0, 0, 0, (y, a, b) => {
      k.cyl(STONE, 0, -1, 0, 2.7, 1.32, { n: 8 }); k.cyl(WOOD[0], 0, .32, 0, 2.55, .06, { n: 8 }); for (let i = 0; i < 8; i++) { const q = (i + .5) * PI / 4, u = Math.sin(q) * 2.35, v = Math.cos(q) * 2.35; k.cyl(WHITE, u, .36, v, .075, 2.4, { n: 8 }); if (i !== 7 && i !== 0) { const r = q + PI / 4; for (const h of [.7, 1.1]) if (i < 6) k.beam(WHITE, [u, h, v], [Math.sin(r) * 2.35, h, Math.cos(r) * 2.35], .03, { n: 4 }); } const [c, d] = at(a, b, s.ry, u, v); w.addPole(c, d, .1, y, y + 2.8); }
      k.cyl(WHITE, 0, 2.72, 0, 2.6, .14, { n: 8 }); k.add(cone(8), TILE[1], 0, 3.5, 0, 3.1, 1.35, 3.1, { t: 3 }); k.add(orb(8), SUN, 0, 4.25, 0, .15, .2, .15); k.add(orb(8), '#ffe6ad', 0, 2.5, 0, .15, .15, .15, { g: 1.5 }); k.box(STONE, 0, -.4, 2.9, 1.5, .56, .7);
      w.addDeck(a, b, 2, 2, s.ry, y + .38); const [c, d] = at(a, b, s.ry, 0, 2.6); w.addDeck(c, d, .75, .7, s.ry, y + .3, y + .05);
    }); spot('sit', ...s.p(0, 0), s.ry);
    for (const [x, z, t] of [[-6.6, 5.4, 0], [6.6, 5.4, 0], [-6.6, -5.4, 0], [6.6, -5.4, 0]]) flowerBed(k, s, x, z, t, 4.2, 1.5);
    picnic(k, s, -7.2, 0, PI / 2); picnic(k, s, 7.2, 0, PI / 2); seat(k, s, -3.4, -5.6, 0); seat(k, s, 3.4, -5.6, 0); lampAt(k, s, -3.2, 6.6); lampAt(k, s, 3.2, 6.6); bin(k, s, 4.6, 3.4);
    for (const [x, z] of [[-9.3, -7.3], [9.3, -7.3], [-9.3, 7.3], [9.3, 7.3]]) w.wishes.push([pick(['ash', 'oak2']), ...s.p(x, z), .55, 1]);
    const eave = i => { const [a, b] = s.p(Math.sin(i) * 2.9, Math.cos(i) * 2.9); return [a, s.y(0, 0) + 2.85, b]; };
    for (const [x, z] of [[-9, 3], [9, 3], [-9, -3], [9, -3]]) { const [a, b] = s.p(x, z), y = Y(a, b); k.cyl(WHITE, a, y - .4, b, .055, 3.6, { n: 6 }); w.addPole(a, b, .08, y, y + 3); bunting(k, eave(Math.atan2(x, z)), [a, y + 3.15, b], .7); }
  };

  const market = (k, s) => {
    w.paveRect(s.x, s.z, s.ry, 8.2, 4.8); stall(k, s, -5.4, -2.6, 0, RED, ['#c0452c', '#d9a02e', '#7fa348']); stall(k, s, -1.4, -2.9, 0, BLUE, ['#b9793e', '#e0b270', '#8d5a2c']); stall(k, s, 2.6, -2.6, 0, LEAF, ['#9474cf', '#e8b83e', '#d9587f']);
    cafeTable(k, s, 6.2, -1.6, SUN); cafeTable(k, s, 6, 2.2, RED); potAt(k, s, -7.6, 3.9, 1.6); potAt(k, s, 7.7, 4.1, 1.6);
    // noticeboard
    put(k, s, -7.2, .9, PI / 2, (y, a, b) => { for (const e of [-.8, .8]) k.box(WOOD[1], e, -.3, 0, .12, 2.3, .12); k.box(WOOD[0], 0, .8, 0, 1.6, 1.05, .08); k.add(box(), TILE[0], 0, 2.05, .02, 2, .08, .6, { r: [.25, 0, 0], t: 3 }); for (const [u, v, c, r] of [[-.5, 1, '#fff7ea', .05], [0, 1.15, '#ffe9a8', -.06], [.48, .95, '#d8ecf2', .04], [.1, .9, '#f7cfd6', .1]]) k.add(box(), c, u, v + .25, .05, .36, .46, .02, { r: [0, 0, r], t: 0 }); w.addBox(a, b, .9, .12, s.ry + PI / 2, y, y + 2); });
    const post = (x, z) => { const [a, b] = s.p(x, z), y = Y(a, b); k.cyl(WHITE, a, y - .4, b, .055, 4.1, { n: 6 }); w.addPole(a, b, .08, y, y + 3.4); return [a, y + 3.6, b]; }, a = post(-8, 4.6), b = post(8, 4.6), c = post(8, -4.6), d = post(-8, -4.6); bunting(k, a, c, 1); bunting(k, b, d, 1); bunting(k, d, c, .7);
  };

  const pitch = (k, s) => {
    const hw = 13, hd = 8, L = (a, b) => strip(k, s, a, b, .12, WHITE); L([-hw, -hd], [hw, -hd]); L([-hw, hd], [hw, hd]); for (const x of [-hw, 0, hw]) L([x, -hd], [x, hd]);
    for (let i = 0; i < 20; i++) L([Math.sin(i * PI / 10) * 2.6, Math.cos(i * PI / 10) * 2.6], [Math.sin((i + 1) * PI / 10) * 2.6, Math.cos((i + 1) * PI / 10) * 2.6]);
    for (const e of [-1, 1]) { L([e * hw, -4], [e * (hw - 3.6), -4]); L([e * hw, 4], [e * (hw - 3.6), 4]); L([e * (hw - 3.6), -4], [e * (hw - 3.6), 4]);
      put(k, s, e * hw, 0, e > 0 ? PI / 2 : -PI / 2, (y, a, b) => { for (const u of [-1.8, 1.8]) { k.cyl(WHITE, u, -.3, 0, .06, 2.4, { n: 8 }); k.beam(WHITE, [u, 2.05, 0], [u, 0, 1.2], .03, { n: 4 }); const [c, d] = at(a, b, s.ry + (e > 0 ? PI / 2 : -PI / 2), u, 0); w.addPole(c, d, .08, y, y + 2.1); } k.beam(WHITE, [-1.8, 2.07, 0], [1.8, 2.07, 0], .06); for (let i = 0; i <= 12; i++) k.beam('#e4e6e2', [-1.8 + i * .3, 2.05, .02], [-1.8 + i * .3, 0, 1.2], .008, { n: 3 }); for (let i = 1; i < 7; i++) k.beam('#e4e6e2', [-1.8, 2.05 - i * .3, i * .175], [1.8, 2.05 - i * .3, i * .175], .008, { n: 3 }); }); }
    put(k, s, 1.6, 1.1, 0, () => { k.add(ball(2), WHITE, 0, .13, 0, .13, .13, .13); for (const [a, b, c] of [[0, .13, 0], [.1, .05, .06], [-.08, .06, .08], [.02, .02, .12]]) k.add(ball(0), DARK, a, .13 + b * .93, c, .035, .035, .035); });
    seat(k, s, -4, 9, PI); seat(k, s, 4, 9, PI);
  };

  // a carved sign that greets you where the road comes into the village
  const welcome = (k, cx, cz, rad) => {
    for (const l of D.lines) if (l.t === 'road') for (let i = 4; i < l.p.length - 4; i += 2) {
      const d = j => Math.hypot(l.p[j] - cx, l.p[j + 1] - cz); if ((d(i) - rad) * (d(i + 2) - rad) > 0) continue;
      const x = l.p[i], z = l.p[i + 1], out = d(i + 2) > d(i) ? 1 : -1, ux = (l.p[i + 2] - x) * out, uz = (l.p[i + 3] - z) * out, ry = Math.atan2(ux, uz), s = place({ x, z, ry });
      const side = l.w + 4, [a, b] = s.p(side, 0); if (!w.isFree(a, b, 3) || w.roadAt(a, b) || w.riverDist(a, b) < 26 || inYard(a, b)) continue;
      flowerBed(k, s, side, .1, 0, 3.4, 1.4);
      put(k, s, side, 0, 0, y => { for (const e of [-1.15, 1.15]) { k.box(WOOD[1], e, -.4, 0, .17, 2.7, .17); k.add(cone(4), TILE[0], e, 2.4, 0, .17, .2, .17, { r: [0, PI / 4, 0] }); } k.box(WOOD[0], 0, 1.05, 0, 2.2, 1.05, .1); k.box(WHITE, 0, 1.13, 0, 2.02, .89, .13, { t: 0 });
        for (const f of [1, -1]) { k.push(0, 1.13, f * .08, f > 0 ? 0 : PI); k.box(LEAF, 0, .06, 0, 1.9, .16, .02, { t: 0 }); for (const [u, h, c] of [[-.45, .3, RED], [.1, .38, BLUE], [.6, .26, SUN]]) { k.box('#e6c79c', u, .2, 0, .34, h * .8, .03, { t: 0 }); k.add(cone(3), c, u, .2 + h * .8 + .1, 0, .27, .22, .02, { r: [0, 0, 0], t: 0 }); } k.add(cyl(14), '#ffd25e', -.8, .7, 0, .1, .03, .1, { r: [PI / 2, 0, 0], t: 0 }); k.pop(); } w.addBox(a, b, 1.3, .15, ry, y, y + 2.2); });
      w.reserve(a, b, 2.5);
    }
  };

  // ---------------------------------------------------------- one whole village
  const made = [];
  function furnish(k, name, cx, cz, rad) {
    const add = (kind, s, hw, hd) => s && made.push({ name, kind, x: s.x, z: s.z, ry: s.ry, hw, hd });
    const link = (s, front, bend = 1.5) => { const [a, b] = s.p(0, front), l = Math.hypot(s.road[0] - a, s.road[1] - b) || 1, t = Math.max(0, l - s.half - .9) / l; if (t) footpath([a, b], [w.lerp(a, s.road[0], t), w.lerp(b, s.road[1], t)], 1.1, bend); };
    const P = name === 'main' ? parking(k, cx+50, cz-80, rad, name) : parking(k, cx, cz, rad, name); if (P) made.push(P);
    const g = inside(cx, cz, rad, 10, 8); if (g) { link(g, 3); green(k, g); add('green', g, 10, 8); }
    const m = beside(cx, cz, rad, 8.4, 5, 3) || beside(cx, cz, rad, 8.4, 5, 3, 6); if (m) { link(m, 4.6, 0); market(k, m); add('market', m, 8.4, 5); }
    const p = inside(cx, cz, rad, 8.4, 7.4); if (p) { link(p, 5); playground(k, p); add('playground', p, 8.4, 7.4); }
    // from the green to the playground, if they are neighbours
    if (g && p && Math.hypot(g.x - p.x, g.z - p.z) < 70) { const a = g.p(0, 8.6), b = p.p(0, 8.2); let ok = 1; for (let t = .1; t < 1; t += .1) { const x = w.lerp(a[0], b[0], t), z = w.lerp(a[1], b[1], t); if (inYard(x, z) || w.near(x, z, 1)) ok = 0; } if (ok) footpath(a, b, 1, 2); }
    const f = inside(cx, cz, rad, 14.4, 9.6, 5); if (f) { link(f, 9.8); pitch(k, f); add('pitch', f, 14.4, 9.6); }
    welcome(k, cx, cz, rad * .92);
  }
  // a path to every door and flowers behind the garden walls; the streets keep their grassy edges
  function doorPaths(k, cx, cz, rad) {
    for (const h of homes) if (Math.hypot(h.x - cx, h.z - cz) < rad + 60) { const s = place(h); w.pave([...s.p(0, -.6), ...s.p(0, 4.6)], .85); for (const e of [-1, 1]) h.row ? flowerBed(k, s, e * 2.6, 1.9, 0, 2.1, .8) : flowerBed(k, s, e * 5, 1.9, 0, 4.6, .8); }
  }
  return { furnish, doorPaths, made, bunting };
}
