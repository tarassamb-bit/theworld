// Roundabouts: a flower island in the middle, a kerb, and signs where each road comes in
import * as w from './world.js';
import { Kit, cone, ball, orb, ring } from './kit.js';
const PI = Math.PI, STONE = '#d8ccb8', WHITE = '#f4f1e8', RED = '#c9503f', BLUE = '#3f78a8', POST = '#3b3947', FLOWERS = ['#d9587f', '#e8b83e', '#f4f1e8', '#9474cf', '#dd6a44'], ISLAND = w.ROUND.mid - w.ROUND.half - .3;

export function makeRoundabouts(k) {
  const rnd = w.rng(6021);
  w.rounds.forEach(([x, z], id) => {
    const y = w.heightAt(x, z), at = (a, r) => [x + Math.sin(a) * r, z + Math.cos(a) * r];
    // kerb stones, laid one by one so that they follow the ground
    for (let i = 0, n = 44; i < n; i++) { const a = i / n * 2 * PI, [c, d] = at(a, ISLAND); k.push(c, w.heightAt(c, d), d, a); k.box(i % 2 ? STONE : WHITE, 0, -.25, 0, 2 * PI * ISLAND / n - .03, .45, .34); k.pop(); }
    // a round bed with rings of flowers, held by a low wall
    for (let i = 0, n = 28; i < n; i++) { const a = i / n * 2 * PI, [c, d] = at(a, 4.4); k.push(c, y, d, a); k.box(STONE, 0, -.4, 0, 2 * PI * 4.4 / n + .04, .85, .32); k.pop(); }
    k.cyl('#4b3727', x, y - .3, z, 4.3, .66, { n: 28 });
    for (let r = 1.7, j = 0; r < 4.1; r += .4, j++) { const c = FLOWERS[(id + (j / 2 | 0)) % FLOWERS.length], n = Math.round(2 * PI * r / .46); for (let i = 0; i < n; i++) { const [a, b] = at((i + rnd() * .5) / n * 2 * PI, r + (rnd() - .5) * .16), h = .24 + rnd() * .14; k.add(ball(0), '#4d7a35', a, y + .4, b, .21, .16, .21); k.add(ball(0), c, a, y + .36 + h, b, .14, .1, .14); } }
    w.addPole(x, z, 4.5, y - .5, y + 1.3);
    // something different to steer by in each one
    k.push(x, y + .3, z, id);
    if (id % 2) {                                             // a stone column with a lantern
      k.cyl(STONE, 0, 0, 0, 1.15, .45, { n: 8 }); k.cyl(WHITE, 0, .45, 0, .85, .3, { n: 8 }); k.cyl(STONE, 0, .75, 0, .42, 3.1, { n: 12, top: .84 }); k.cyl(WHITE, 0, 3.85, 0, .6, .22, { n: 8 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; k.cyl(POST, Math.sin(a) * .36, 4.07, Math.cos(a) * .36, .03, .75, { n: 5 }); } k.add(orb(8), '#ffdf9a', 0, 4.42, 0, .24, .3, .24, { g: 1.6 }); k.add(cone(6), '#b0745a', 0, 5.08, 0, .62, .55, .62, { t: 3 }); k.add(orb(6), '#e8b83e', 0, 5.4, 0, .09, .12, .09);
    } else {                                                  // a compass globe on a plinth
      k.cyl(STONE, 0, 0, 0, 1.2, .4, { n: 8 }); k.cyl(WHITE, 0, .4, 0, .62, 1.3, { n: 8, top: .8 }); k.cyl(STONE, 0, 1.7, 0, .66, .18, { n: 8 }); k.cyl('#a8793f', 0, 1.88, 0, .09, .5, { n: 8 });
      for (const r of [[0, 0, 0], [0, PI / 2, 0], [PI / 2, 0, 0], [PI / 2 - .4, 0, .3]]) k.add(ring(.05, 32), '#c79a4a', 0, 3.2, 0, .98, .98, .98, { r }); k.add(orb(10), '#5b9bb8', 0, 3.2, 0, .5, .5, .5); k.beam('#a8793f', [-.75, 2.35, 0], [.75, 4.05, 0], .035); k.add(cone(6), RED, .82, 4.13, 0, .1, .26, .1, { r: [0, 0, -.72] });
    }
    k.pop();
    // give way and turn right: seen on your right as you come in
    const out = w.ROUND.mid + w.ROUND.half + 2.2, seen = [];
    for (const l of w.D.lines) if (l.t === 'road' || l.t === 'street') for (let i = 0; i < l.p.length - 2; i += 2) {
      const a = Math.hypot(l.p[i] - x, l.p[i + 1] - z), b = Math.hypot(l.p[i + 2] - x, l.p[i + 3] - z); if ((a - out) * (b - out) > 0) continue;
      const t = (out - a) / (b - a), px = w.lerp(l.p[i], l.p[i + 2], t), pz = w.lerp(l.p[i + 1], l.p[i + 3], t), s = b > a ? -1 : 1, q = Math.hypot(l.p[i + 2] - l.p[i], l.p[i + 3] - l.p[i + 1]), dx = (l.p[i + 2] - l.p[i]) / q * s, dz = (l.p[i + 3] - l.p[i + 1]) / q * s;
      if (seen.some(([c, d]) => Math.hypot(c - px, d - pz) < 5)) continue; seen.push([px, pz]);
      const c = px - dz * (l.w + 1.7), d = pz + dx * (l.w + 1.7), h = w.heightAt(c, d); if (w.roadAt(c, d) > 120) continue;
      k.push(c, h, d, Math.atan2(-dx, -dz)); k.cyl(POST, 0, -.3, 0, .05, 3.15, { n: 8 });
      k.cyl(RED, 0, 2.52, .06, .52, .04, { n: 3, r: [PI / 2, 0, 0] }); k.cyl(WHITE, 0, 2.52, .085, .34, .04, { n: 3, r: [PI / 2, 0, 0] });
      k.cyl(WHITE, 0, 1.62, .06, .42, .04, { n: 24, r: [PI / 2, 0, 0] }); k.cyl(BLUE, 0, 1.62, .08, .38, .04, { n: 24, r: [PI / 2, 0, 0] });
      for (let j = 0; j < 3; j++) { const g = j / 3 * 2 * PI, e = g + 1.35, P = (v, r) => [Math.sin(v) * r, 1.64 + Math.cos(v) * r, .115]; k.beam(WHITE, P(g, .22), P((g + e) / 2, .235), .03, { n: 4 }); k.beam(WHITE, P((g + e) / 2, .235), P(e, .22), .03, { n: 4 }); k.beam(WHITE, P(e + .1, .21), P(e - .32, .31), .026, { n: 4 }); k.beam(WHITE, P(e + .1, .21), P(e - .28, .12), .026, { n: 4 }); }
      k.pop(); w.addPole(c, d, .07, h, h + 2.8);
    }
  });
}
