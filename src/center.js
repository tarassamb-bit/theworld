import * as THREE from 'three';
import * as w from './world.js';
import { ball, box, cone, lathe, ring } from './kit.js';

const tau = Math.PI * 2, cream = '#fff1d2', stone = '#e4dccf', iron = '#303d40', brass = '#c79249';
const wood = '#8a6242', teal = '#327773', foam = '#c2f6ff';
const polar = (a, r, h) => [Math.sin(a) * r, h, Math.cos(a) * r];

// radius, height, where it lands, how many
const JETS = [[1.77, 2.56, .5, 14], [.92, 3.77, 2.54, 9], [.05, 4.14, 3.76, 6]], SIZE = 1.7;

// The moving part of the fountain: falling arcs with light running down them, spray, and rings on the pool.
export function fountainWater(U, sx, y, sz) {
  const P = [], F = [], I = [];
  const quad = (a, b, c, d, fa, fb, fc, fd) => { const n = P.length / 3; P.push(...a, ...b, ...c, ...d); F.push(...fa, ...fb, ...fc, ...fd); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const [r, h, end, count] of JETS) for (let i = 0; i < count; i++) {
    const a = i * tau / count, span = r > 1 ? 1.08 : .47, seed = (i * .37 + r) % 1;
    const jet = t => polar(a, r + span * t, h + (end - h) * t * t + .75 * t * (1 - t));
    // two crossed ribbons that widen as they fall
    for (const turn of [0, 1]) for (let j = 0; j < 10; j++) {
      const side = t => { const q = .045 + .06 * t; return turn ? [Math.sin(a) * q, q * .6, Math.cos(a) * q] : [Math.cos(a) * q, 0, -Math.sin(a) * q]; };
      const t0 = j / 10, t1 = (j + 1) / 10, p = jet(t0), q = jet(t1), u = side(t0), v = side(t1);
      quad(p.map((e, m) => e - u[m]), p.map((e, m) => e + u[m]), q.map((e, m) => e + v[m]), q.map((e, m) => e - v[m]), [0, t0, seed], [1, t0, seed], [1, t1, seed], [0, t1, seed]);
    }
    // the ring each one makes where it lands
    if (r > .1) { const [x, , z] = jet(1), e = r > 1 ? .62 : .3, b = end + .02; quad([x - e, b, z - e], [x + e, b, z - e], [x + e, b, z + e], [x - e, b, z + e], [0, 2, seed], [1, 2, seed], [1, 3, seed], [0, 3, seed]); }
  }
  // a gentle shimmer over the whole pool
  quad([-3.6, .495, -3.6], [3.6, .495, -3.6], [3.6, .495, 3.6], [-3.6, .495, 3.6], [0, 4, 0], [1, 4, 0], [1, 5, 0], [0, 5, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: U.time, uNight: U.night },
    vertexShader: 'attribute vec3 flow; varying vec3 vF; void main(){ vF=flow; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vF; uniform float uT,uNight;
      void main(){ vec3 c=mix(vec3(.62,.88,.95),vec3(.34,.42,.55),uNight); float a;
        if(vF.y<1.5){ float s=vF.y*5.-uT*2.6+vF.z*9.; float run=.5+.5*sin(s*6.2832)*sin(s*2.7+vF.x*4.); a=(1.-pow(abs(vF.x*2.-1.),2.))*(.42+.5*run); c+=run*run*.35*(1.-.6*uNight); }
        else if(vF.y<3.5){ vec2 q=vec2(vF.x,vF.y-2.)*2.-1.; float d=length(q), r=fract(d*1.5-uT*1.1+vF.z); a=smoothstep(1.,.35,d)*(smoothstep(.55,.9,r)*smoothstep(1.,.9,r)*.8+smoothstep(.3,0.,d)*.7); }
        else { vec2 q=(vec2(vF.x,vF.y-4.)*2.-1.)*3.6; float d=length(q), n=sin(q.x*5.+uT*1.7+sin(q.y*4.-uT))*sin(q.y*5.5-uT*1.3+sin(q.x*3.+uT*.8)); a=smoothstep(.55,.95,n)*.45*step(d,3.55); }
        if(a<.01) discard; gl_FragColor=vec4(c,a); }` }));
  m.position.set(sx, y, sz); m.scale.setScalar(SIZE); m.renderOrder = 3; return m;
}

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
  for (const [r, h] of JETS) if (r > .1) k.cyl('#69ccd6', 0, h - .09, 0, r - .12, .07, { n: 32 });
}

// A big open square: the fountain in the middle, a ring of lights around it, trees and seats
// further out, café tables by the cafés, a market and a bandstand. Street mouths stay clear.
export function makeCenter(k, sx, y, sz, { spot, at, lampsAt, plant, ways, cafes, R }) {
  const random = w.rng(751), point = (a, r, side = 0) => at(sx, sz, a, side, r);
  const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const open = (a, r, half) => ways.every(b => apart(a, b) > 1.5 || Math.sin(apart(a, b)) * r > 3.4 + half);
  k.push(sx, y, sz, 0, SIZE);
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

  // Curved gardens between the streets: a stone kerb, lawn, a clipped hedge behind and flowers in front.
  const IN = 21.8, OUT = 28.2, MID = (IN + OUT) / 2, FLOWERS = ['#ef5461', '#ffbc45', '#fff3df', '#b46ad0', '#f28ab0'];
  const garden = (a0, a1) => {
    const n = Math.max(2, Math.ceil((a1 - a0) * MID / .9)), step = (a1 - a0) / n, tone = random() * 5 | 0;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + .5) * step, [x, z] = point(a, 0);
      k.push(x, y, z, a);
      k.box(i % 2 ? '#55753a' : '#5a7b3d', 0, -.1, MID, step * OUT + .02, .43, OUT - IN);
      for (const r of [IN, OUT]) { k.box(stone, 0, -.1, r, step * r + .06, .55, .34); }
      if (i === 0 || i === n - 1) k.box(stone, (i ? 1 : -1) * step * MID / 2, -.1, MID, .34, .55, OUT - IN + .34);
      for (const s of [-.25, .25]) k.add(ball(1), i % 2 ? '#4f7a35' : '#47702f', s * step * OUT, .62, OUT - .75, .42, .42, .4);
      for (let j = 0; j < 7; j++) { const c = FLOWERS[(tone + (i / 4 | 0)) % 5], u = (random() - .5) * step * IN, v = IN + .5 + random() * 1.1; k.add(ball(0), j % 3 ? c : '#5c8a3c', u, .42 + random() * .12, v, .13, .13, .13); }
      k.pop();
      w.addBox(...point(a, MID), step * OUT / 2, (OUT - IN) / 2 + .17, a, y - .5, y + .5);
    }
    const trees = Math.max(1, Math.round((a1 - a0) * MID / 7.5));
    for (let i = 0; i < trees; i++) {
      const a = a0 + (i + .5) / trees * (a1 - a0), [x, z] = point(a, MID + .4);
      w.wishes.push([['ash', 'oak2', 'birch'][i % 3], x, z, .74 + random() * .14, 1]); w.addPole(x, z, .25, y, y + 4);
      if (trees === 1 || i) { const b = trees === 1 ? a : a - (a1 - a0) / trees / 2; seat(...point(b, IN - .95), b + Math.PI); }
    }
  };
  ways.forEach((a, i) => {
    const b = i + 1 < ways.length ? ways[i + 1] : ways[0] + tau, edge = 5.4 / IN;
    let parts = [[a + edge, b - edge]];
    for (const [m, half] of [[band, .27], [market, .56]]) parts = parts.flatMap(([p, q]) => { const c = m < p - .6 ? m + tau : m; return c - half > q || c + half < p ? [[p, q]] : [[p, c - half], [c + half, q]]; });
    // a long garden is cut in two so that you can walk through
    for (const [p, q] of parts) if (q - p > .62) { const c = (p + q) / 2; garden(p, c - .055); garden(c + .055, q); } else if (q - p > .1) garden(p, q);
  });

  // shade for the market
  for (const s of [-.33, .33]) {
    const a = market + s; if (!open(a, 31, 1.8)) continue; const [x, z] = point(a, 31);
    w.wishes.push(['oak2', x, z, .72, 1]); w.addPole(x, z, 1.36, y, y + .46);
    k.push(x, y, z); k.cyl(stone, 0, -.12, 0, 1.32, .5, { n: 20 }); k.cyl('#604434', 0, .37, 0, 1.17, .03, { n: 20 });
    for (let j = 0; j < 14; j++) { const b = j * tau / 14; k.add(ball(0), j % 2 ? '#60863e' : '#46703d', ...polar(b, .9, .51), .36, .23, .36); k.add(ball(0), FLOWERS[j % 3], ...polar(b, .85, .72), .11, .1, .11); }
    k.pop();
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
  const post = (a, r) => {
    const [x, z] = point(a, r);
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
    lampsAt.push([x, y + 3.9, z]);
    w.addPole(x, z, .2, y, y + 3.7);
  };
  posts.forEach((a, i) => {
    const [x, z] = point(a, 18.6), [u, v] = point(posts[(i + 1) % 12], 18.6);
    post(a, 18.6);
    const wire = t => [x + (u - x) * t, y + 3.7 - 2 * t * (1 - t), z + (v - z) * t], n = Math.ceil(Math.hypot(u - x, v - z) / 1.1);
    for (let j = 0; j < n; j++) {
      k.beam(iron, wire(j / n), wire((j + 1) / n), .014, { n: 3 });
      if (j) { const [p, h, q] = wire(j / n); k.add(ball(0), '#ffdf95', p, h - .12, q, .09, .115, .09, { g: 1.9 }); }
    }
  });

  // a second ring of lamps at the corners of the streets, with strings of flags across each entrance
  for (const a of ways) {
    const p = point(a, R - 5.4, -6), q = point(a, R - 5.4, 6);
    for (const s of [-1, 1]) post(a + s * Math.atan2(6, R - 5.4), Math.hypot(6, R - 5.4));
    const wire = t => [p[0] + (q[0] - p[0]) * t, y + 3.75 - 2.2 * t * (1 - t), p[1] + (q[1] - p[1]) * t], n = 18;
    for (let j = 0; j < n; j++) {
      k.beam(iron, wire(j / n), wire((j + 1) / n), .012, { n: 3 });
      const [u, h, v] = wire((j + .5) / n); k.add(cone(3), ['#d8493a', '#ffbc45', '#3f78a8', cream, '#5b7f45'][j % 5], u, h - .24, v, .22, .44, .03, { r: [Math.PI, a, 0], t: 0 });
    }
  }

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
