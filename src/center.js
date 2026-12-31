import * as w from './world.js';
import { ball, box, cone, lathe, ring } from './kit.js';

const tau = Math.PI * 2, cream = '#fff1d2', stone = '#e4dccf', iron = '#303d40', brass = '#c79249';
const wood = '#8a6242', teal = '#327773', foam = '#c2f6ff';
const polar = (a, r, h) => [Math.sin(a) * r, h, Math.cos(a) * r];

function fountain(k) {
  const turn = (color, profile) => k.add(lathe(profile, 48), color, 0, 0, 0);
  turn(stone, [[4.25,-.2],[4.25,.12],[4.12,.18],[4.05,.44],[4.22,.47],[4.22,.57],[4.16,.62],[3.62,.62],[3.57,.56],[3.57,.2]]);
  k.cyl(teal, 0, .22, 0, 4.1, .16, { n: 48 });
  k.cyl('#59bbca', 0, .39, 0, 3.64, .1, { n: 48, g: .018 });
  for (let i = 0; i < 48; i++) {
    k.push(0, 0, 0, i * tau / 48);
    k.box(i % 2 ? brass : cream, 0, .24, 4.1, .11, .11, .025, { r: [0,0,.785] });
    k.pop();
  }
  turn(stone, [[1,.45],[1,.68],[.74,.78],[.52,.98],[.39,1.52],[.56,1.64],[.55,1.8],[1.45,2.1],[1.75,2.39],[1.8,2.55],[1.62,2.55],[1.6,2.4],[.38,2.4],[.28,3.18],[.46,3.32],[.88,3.54],[.95,3.75],[.79,3.75],[.76,3.63],[0,3.63]]);
  for (const [r,h] of [[.61,1.64],[1.8,2.49],[.95,3.7],[.37,3.14]])
    k.add(ring(.034/r,32), brass, 0, h, 0, r, r, r, { r: [Math.PI/2,0,0] });
  k.add(ball(1), brass, 0, 3.88, 0, .21, .29, .21);
  for (const [r,h,end,count] of [[1.77,2.56,.5,12],[.92,3.77,2.54,8],[.05,4.14,3.76,6]]) {
    if (r > .1) k.cyl('#69ccd6', 0, h - .09, 0, r - .12, .07, { n: 32 });
    for (let i = 0; i < count; i++) {
      const a = i * tau / count, span = r > 1 ? 1.08 : .47;
      const jet = t => polar(a, r + span * t, h + (end - h) * t * t + .75 * t * (1 - t));
      for (let j = 0; j < 6; j++) k.beam(j % 2 ? foam : '#91ddea', jet(j/6), jet((j+1)/6), .052 - .004*j, { n: 5, g: .08 });
      k.add(ball(0), foam, ...jet(1), .14, .09, .14);
      if (r > 1) k.add(ring(.065, 12), foam, ...jet(1), .28, .28, .28, { r: [Math.PI/2,0,0] });
    }
  }
}

// A big open square: the fountain in the middle, a ring of lights around it, trees and seats
// further out, café tables by the cafés, a market and a bandstand. Street mouths stay clear.
export function makeCenter(k, sx, y, sz, { spot, at, lampsAt, plant, ways, cafes, R }) {
  const random = w.rng(751), point = (a, r, side = 0) => at(sx, sz, a, side, r);
  const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const open = (a, r, half) => ways.every(b => apart(a, b) > 1.5 || Math.sin(apart(a, b)) * r > 3.4 + half);
  k.push(sx, y, sz, 0, 1.7);
  fountain(k);
  k.pop();
  w.addPole(sx, sz, 7.2, y - 1, y + 7.4);

  // the two widest stretches between streets hold the market and the bandstand
  const gaps = ways.map((a, i) => { const b = i + 1 < ways.length ? ways[i + 1] : ways[0] + tau; return { mid: (a + b) / 2, size: b - a }; }).sort((a, b) => b.size - a.size);
  const band = gaps[0].mid, market = gaps[1].mid;

  const seat = (x, z, face) => {
    k.push(x, y, z, face);
    for (const s of [-.78, .78]) {
      k.box(iron, s, 0, 0, .075, .46, .54);
      k.beam(iron, [s, .39, -.24], [s, 1, -.38], .04);
      k.box(iron, s, .64, 0, .07, .06, .58);
    }
    for (let j = 0; j < 4; j++) k.box(wood, 0, .43, j * .145 - .21, 2, .065, .13);
    for (let j = 0; j < 3; j++) k.box('#a57b50', 0, .56 + j * .15, -.25 - j * .035, 2, .13, .06, { r: [-.22, 0, 0] });
    k.pop();
    w.addBox(x, z, 1, .35, face, y, y + 1);
    spot('sit', x, z, face);
  };
  for (let i = 0; i < 10; i++) { const a = i / 10 * tau + .2; if (open(a, 12.6, 1.2)) seat(...point(a, 12.6), a + Math.PI); }

  // trees in round flower beds, every other one with a bench in its shade
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * tau + .08;
    if (!open(a, 26.5, 1.8) || apart(a, band) < .34 || apart(a, market) < .62) continue;
    const [x, z] = point(a, 26.5), flower = ['#ef5461', '#ffbc45', '#fff3df'][i % 3];
    w.wishes.push([i % 2 ? 'ash' : 'oak2', x, z, .66, 1]);
    w.addPole(x, z, 1.36, y, y + .46);
    k.push(x, y, z);
    k.cyl(stone, 0, -.12, 0, 1.32, .5, { n: 20 });
    k.cyl('#604434', 0, .37, 0, 1.17, .03, { n: 20 });
    for (let j = 0; j < 14; j++) {
      const b = j * tau / 14;
      k.add(ball(0), j % 2 ? '#60863e' : '#46703d', ...polar(b, .9, .51), .36, .23, .36);
      for (let l = 0; l < 2; l++) k.add(ball(0), flower, ...polar(b + l * .2, .76 + random() * .31, .68 + random() * .1), .1, .09, .1);
    }
    k.pop();
    if (i % 2) seat(...point(a, 24.1), a + Math.PI);
  }

  // big pots on both sides of every street mouth
  for (const a of ways) for (const s of [-1, 1]) {
    const [x, z] = point(a, R - 3.4, s * 5);
    plant(x, z);
    w.addPole(x, z, .45, y, y + .75);
    k.add(ball(1), '#50783d', x, y + .94, z, .6, .39, .6);
    for (let j = 0; j < 12; j++) { const [u, v] = at(x, z, j * tau / 12, 0, .43); k.add(ball(0), j % 3 ? '#ed6075' : cream, u, y + 1.17 + random() * .08, v, .11, .11, .11); }
  }

  // lamps joined by one ring of string lights
  const posts = []; for (let i = 0; i < 12; i++) { let a = i / 12 * tau + .05; for (let q = 0; q < 12 && !open(a, 18.6, .3); q++) a += .03; posts.push(a); }
  posts.forEach((a, i) => {
    const [x, z] = point(a, 18.6), [u, v] = point(posts[(i + 1) % 12], 18.6);
    k.push(x, y, z, a + Math.PI / 2);
    k.add(lathe([[.22, -.1], [.22, .15], [.16, .22], [.13, .77], [.075, .94], [.057, 3.7]], 10), iron, 0, 0, 0);
    for (const h of [.73, 3.32, 3.65]) k.cyl(brass, 0, h, 0, .115, .09);
    for (const s of [-1, 1]) {
      k.beam(iron, [0, 3.22, 0], [s * .61, 3.62, 0], .035);
      k.cyl(iron, s * .68, 3.6, 0, .19, .09, { n: 6 });
      k.cyl('#ffdfa2', s * .68, 3.69, 0, .15, .46, { n: 6, top: 1.45, g: 1.65 });
      k.add(cone(6), iron, s * .68, 4.25, 0, .31, .23, .31);
    }
    k.pop();
    if (i % 2 === 0) lampsAt.push([x, y + 3.9, z]);
    w.addPole(x, z, .2, y, y + 3.7);
    const wire = t => [x + (u - x) * t, y + 3.7 - 2 * t * (1 - t), z + (v - z) * t], n = Math.ceil(Math.hypot(u - x, v - z) / 1.1);
    for (let j = 0; j < n; j++) {
      k.beam(iron, wire(j / n), wire((j + 1) / n), .014, { n: 3 });
      if (j) { const [p, h, q] = wire(j / n); k.add(ball(0), '#ffdf95', p, h - .12, q, .09, .115, .09, { g: 1.9 }); }
    }
  });

  // tables with parasols in front of each café
  for (const [i, a] of cafes.entries()) for (const side of [-3.6, 0, 3.6]) {
    if (!open(a + side / 32, 32, 1.8)) continue;
    const [x, z] = point(a, side ? 32.4 : 31, side), cloth = [teal, '#c45840', '#c79249'][i % 3];
    k.push(x, y, z, a);
    k.cyl(wood, 0, 0, 0, .06, 2.94);
    k.cyl(wood, 0, .71, 0, .73, .11, { n: 18 });
    k.cyl(cream, 0, .81, 0, .71, .04, { n: 18 });
    k.add(cone(12), cloth, 0, 2.67, 0, 1.7, .75, 1.7);
    for (let j = 0; j < 12; j++) { k.push(0, 0, 0, (j + .5) * tau / 12); k.box(j % 2 ? cloth : cream, 0, 2.12, 1.63, .87, .19, .045); k.pop(); }
    k.pop();
    w.addPole(x, z, .73, y, y + 2.9);
    for (const q of [a + Math.PI, a + .96, a - .96]) {
      const [u, v] = at(x, z, q, 0, 1.13);
      k.push(u, y, v, q);
      for (const s of [-.21, .21]) k.box(wood, s, 0, 0, .06, .46, .39);
      k.box(cloth, 0, .43, 0, .55, .09, .52);
      k.box(wood, 0, .51, .23, .54, .39, .06);
      k.pop();
      w.addBox(u, v, .28, .27, q, y, y + .9);
      if (q === a + Math.PI) spot('eat', u, v, a);
    }
  }

  // market stalls in a gentle arc
  for (let i = 0; i < 5; i++) {
    const a = market + (i - 2) * .2; if (!open(a, 25.5, 2)) continue;
    const [x, z] = point(a, 25.5), c = ['#c45840', teal, '#c79249', '#5b7f45', '#8a4f72'][i];
    k.push(x, y, z, a + Math.PI);
    for (const s of [-1.5, 1.5]) for (const t of [-.9, .9]) k.cyl(wood, s, 0, t, .06, t > 0 ? 2.4 : 2.8, { n: 6 });
    k.box('#75533a', 0, 0, .45, 3, .85, .95);
    k.box(wood, 0, .85, .45, 3.15, .06, 1.1);
    for (let j = 0; j < 8; j++) { k.add(box(), j % 2 ? cream : c, -1.505 + j * .43, 2.58, 0, .43, .06, 2.5, { r: [.16, 0, 0] }); k.box(j % 2 ? cream : c, -1.505 + j * .43, 2.14, 1.24, .43, .26, .04); }
    for (let j = 0; j < 4; j++) {
      const goods = ['#c64c35', '#e9aa33', '#83a04c', '#8a5a9c', '#e08a4a'][(i + j) % 5];
      k.box('#9a7449', -1.1 + j * .73, .91, .45, .64, .12, .8);
      for (let q = 0; q < 9; q++) k.add(ball(1), goods, -1.3 + j * .73 + (q % 3) * .2, 1.09, .22 + (q / 3 | 0) * .23, .11, .1, .11);
    }
    k.pop();
    { const [u, v] = at(x, z, a + Math.PI, 0, .45); w.addBox(u, v, 1.6, .6, a + Math.PI, y, y + 1.4); }
    spot('shop', ...at(x, z, a + Math.PI, 0, -.7), a + Math.PI);
    spot('shop', ...at(x, z, a + Math.PI, .5, 2.2), a);
  }

  // bandstand
  { const [x, z] = point(band, 27), n = 8;
    k.push(x, y, z, band);
    k.cyl(stone, 0, -.3, 0, 4.1, .8, { n: 8 }); k.cyl(wood, 0, .5, 0, 3.9, .06, { n: 8 });
    for (let i = 0; i < n; i++) {
      const p = polar(i / n * tau, 3.6, .5), q = polar((i + 1) / n * tau, 3.6, .5);
      k.cyl(cream, p[0], .5, p[2], .1, 3, { n: 8 });
      k.beam(cream, [p[0], 3.4, p[2]], [q[0], 3.4, q[2]], .09, { n: 5 });
      if (i !== 3 && i !== 4) for (const h of [.95, 1.35]) k.beam(teal, [p[0], h + .1, p[2]], [q[0], h + .1, q[2]], .045, { n: 5 });
      for (let j = 1; j < 5; j++) k.add(ball(0), '#ffdf95', p[0] + (q[0] - p[0]) * j / 5, 3.25, p[2] + (q[2] - p[2]) * j / 5, .08, .1, .08, { g: 1.8 });
    }
    k.add(cone(8), '#a85f47', 0, 4.3, 0, 4.6, 1.7, 4.6);
    k.add(ball(1), brass, 0, 5.25, 0, .2, .3, .2);
    k.pop();
    w.addPole(x, z, 4.1, y - 1, y + 5);
  }
}
