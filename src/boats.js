// Boats: a sailing yacht, a fast motorboat and a little rowing boat.
// Built with the topology kit so they share the island's painterly palette.
import * as THREE from 'three';
import { Kit, mesh, box, cyl, orb, ring, slab } from './kit.js';

function hullGeo(L, B, H, n = 16) {
  const P = [], sec = t => {
    const b = B * Math.pow(Math.sin(Math.min(1, (t + .16) * .86) * Math.PI), .55) * (t > .97 ? .02 : 1);
    const y = H * (1 + .35 * t * t);
    return [[0, -.35 * (1 - t * .5)], [b * .62, -.22 * (1 - t)], [b, y * .55], [b * 1.02, y]];
  };
  for (let i = 0; i < n; i++) {
    const a = sec(i / n), b = sec((i + 1) / n), z0 = -L / 2 + L * i / n, z1 = z0 + L / n;
    for (const s of [1, -1]) for (let j = 0; j < 3; j++) {
      const p = [s * a[j][0], a[j][1], z0], q = [s * a[j + 1][0], a[j + 1][1], z0];
      const r = [s * b[j][0], b[j][1], z1], u = [s * b[j + 1][0], b[j + 1][1], z1];
      P.push(...p, ...q, ...r, ...q, ...u, ...r);
    }
  }
  const a = sec(0);
  for (const s of [1, -1]) for (let j = 0; j < 3; j++) P.push(0, a[3][1], -L / 2, s * a[j][0], a[j][1], -L / 2, s * a[j + 1][0], a[j + 1][1], -L / 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

// A cambered triangular sail: A tack, B clew, C head. The clue is the belly
// along x so the cloth reads as wind-filled from either side.
function sailGeo(A, B, C, camber = .35, side = 1, rows = 9, cols = 6) {
  const P = [], V = new THREE.Vector3(), W = new THREE.Vector3();
  const pt = (h, f) => {
    const lx = A[0] + (C[0] - A[0]) * h, ly = A[1] + (C[1] - A[1]) * h, lz = A[2] + (C[2] - A[2]) * h;
    const rx = B[0] + (C[0] - B[0]) * h, ry = B[1] + (C[1] - B[1]) * h, rz = B[2] + (C[2] - B[2]) * h;
    const x = lx + (rx - lx) * f, y = ly + (ry - ly) * f, z = lz + (rz - lz) * f;
    return [x + side * camber * Math.sin(Math.PI * f) * Math.pow(Math.sin(Math.PI * Math.min(1, h * 1.02 + .02)), .75), y, z];
  };
  for (let i = 0; i < rows; i++) {
    const h0 = i / rows, h1 = (i + 1) / rows;
    for (let j = 0; j < cols; j++) {
      const f0 = j / cols, f1 = (j + 1) / cols;
      const a = pt(h0, f0), b = pt(h0, f1), c = pt(h1, f0), d = pt(h1, f1);
      P.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

function sailboatKit(c, accent) {
  const k = new Kit();
  const hull = '#f7f4ec', wood = '#c99a66', dark = '#3b3947', steel = '#cfd8dc';
  // Hull, boot stripe and sheer band
  k.add(hullGeo(7.4, 1.32, .82), hull, 0, .08, 0);
  k.add(hullGeo(7.2, 1.25, .09), wood, 0, .79, 0, 1, .65, 1);
  k.add(hullGeo(7.43, 1.345, .1), accent, 0, .58, 0, 1, 1, 1);
  k.add(hullGeo(7.44, 1.35, .05), dark, 0, .25, 0);
  // Cockpit coaming and seats
  k.add(hullGeo(3.4, 1.02, .12), wood, 0, .86, -1.45, 1, .8, 1);
  k.add(hullGeo(3.2, .94, .1), '#e9dcc0', 0, .9, -1.5, 1, .5, 1);
  k.add(ring(.11, 10), '#a5544e', 0, 1.16, -1.55, .22, .22, .22, { r: [0, 0, 0] });
  k.add(ring(.12, 10), '#fff3c4', 0, 1.18, -2.25, .2, .2, .2);
  // Cabin trunk with portholes and sliding hatch
  k.add(ring(.11, 10), '#3b3947', 0, 1.3, -3.05, .55, .55, .55);
  k.add(slab(1.28, 2.35, .3, .52, .08), hull, 0, .86, .2);
  k.add(slab(1.05, 1.05, .26, .14, .05), dark, 0, 1.38, .62);
  k.add(slab(1, .35, .2, .09, .04), wood, 0, 1.37, -.1);
  for (const s of [-1, 1]) for (const z of [.95, .3]) k.add(ring(.085, 12), '#7fd6e8', s * .645, 1.1, z, .09, .09, .09, { r: [0, 0, s * Math.PI / 2], g: .3 });
  // Bow pulpit and toe rails
  for (const s of [-1, 1]) k.beam(steel, [s * .62, 1.0, 1.5], [s * .2, 1.05, 3.5], .022);
  for (const s of [-1, 1]) k.add(cyl(6), dark, s * .68, .82, 2.45, .028, .09, .09);
  // Rudder and tiller
  k.add(slab(.1, .55, .22, .62, .05), dark, 0, -.25, -3.78);
  k.beam(wood, [0, 1.05, -3.4], [0, 1.22, -2.6], .035);
  // Mast, boom and sails
  k.cyl('#e9dcc0', 0, .84, .62, .08, 9.0, { n: 10 });
  k.add(ring(.09, 10), dark, 0, 9.78, .62, .13, .13, .13);
  k.add(orb(10), '#fff3c4', 0, 9.9, .62, .07, .07, .07, { g: 1.3 });
  k.beam(wood, [0, 2.42, .62], [0, 2.16, -2.62], .05);
  k.beam(steel, [0, 5.1, .62], [0, 5.1, -.66], .022);
  k.beam(steel, [0, 8.35, .62], [0, 8.3, -.43], .022);
  k.add(sailGeo([0, 2.36, .58], [0, 2.2, -2.52], [0, 9.28, .58], .38, 1), '#fffaf0', 0, 0, 0, 1, 1, 1, { dark: .08 });
  k.add(sailGeo([0, 1.12, 3.42], [0, 1.38, -.5], [0, 8.72, .58], -.3, -1), '#ffe9c9', 0, 0, 0, 1, 1, 1);
  for (const s of [-1, 1]) {
    k.beam(steel, [0, 8.75, .62], [s * .6, 1.05, 1.0], .016);
    k.beam(steel, [0, 8.75, .62], [s * .5, 1.05, -2.3], .016);
  }
  k.beam(steel, [0, 8.75, .62], [0, 1.06, 3.47], .016);
  // Ensign at the masthead
  { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 9.32, .62, 0, 9.0, .62, 0, 9.16, .12], 3)); q.computeVertexNormals(); k.add(q, accent, 0, 0, 0); }
  // Lifebuoy, fenders, rope coil, nav lights on the pulpit
  k.add(ring(.16, 14), accent, 0, 1.5, -.75, .27, .27, .27, { r: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 4; i++) k.add(box(), '#fffaf0', Math.cos(i * Math.PI / 2) * .25, 1.5 + Math.sin(i * Math.PI / 2) * .25, -.75, .08, .08, .05, { r: [0, 0, i * Math.PI / 2] });
  for (const [s, z] of [[-1, .3], [1, -.6], [-1, -1.7]]) { k.cyl(dark, s * .84, .74, z, .012, .26, { n: 4 }); k.add(orb(10), '#fffaf0', s * .86, .96, z, .12, .17, .12); }
  k.add(ring(.16, 12), '#d9c9a8', 0, .99, 1.75, .25, .25, .25);
  k.add(ring(.11, 12), '#d9c9a8', 0, 1.01, 1.75, .22, .22, .22);
  k.add(orb(8), accent, .64, 1.1, 3.4, .05, .05, .05, { g: 1.6 });
  k.add(orb(8), '#7ff0c0', -.64, 1.1, 3.4, .05, .05, .05, { g: 1.6 });
  return k;
}

function motorboatKit(c, accent) {
  const k = new Kit();
  const hull = c, white = '#fffaf0', deck = '#d9c9a8', dark = '#3b3947', steel = '#cfd8dc';
  k.add(hullGeo(5.9, 1.26, .8), hull, 0, .08, 0);
  k.add(hullGeo(5.92, 1.28, .12), white, 0, .7, 0, 1, 1, 1);
  k.add(hullGeo(5.94, 1.3, .06), accent, 0, .9, 0, 1, 1, 1);
  k.add(hullGeo(5.8, 1.16, .07), deck, 0, .84, 0, 1, .7, 1);
  // Cockpit floor and seats
  k.add(hullGeo(3.6, 1.02, .1), white, 0, .9, -.75, 1, .6, 1);
  for (const z of [-.75, -1.85]) {
    k.box(white, 0, .9, z, 1.32, .34, .5);
    k.add(slab(1.3, .52, .36, .14, .05), accent, 0, 1.25, z);
    k.add(slab(1.3, .14, .4, .34, .05), '#e2725b', 0, 1.36, z - .28, 1, 1, 1, { r: [-.12, 0, 0] });
  }
  // Console and windscreen
  k.box(white, 0, .9, .42, 1.0, .68, .42);
  k.add(slab(.86, .34, .2, .08, .04), dark, 0, 1.56, .36);
  k.add(ring(.14, 12), dark, -.1, 1.68, .34, .2, .2, .2, { r: [-.45, 0, 0] });
  k.beam(steel, [-.1, 1.68, .34], [-.1, 1.68, .18], .024);
  k.beam(dark, [.18, 1.62, .34], [.18, 1.78, .48], .022);
  k.add(orb(8), '#ff7a6b', .18, 1.8, .49, .05, .05, .05, { g: 1.6 });
  k.add(box(), '#bfe6ee', 0, 1.58, 1.24, 1.36, .46, .04, { r: [-.62, 0, 0], g: .5 });
  for (const s of [-1, 1]) k.beam(steel, [s * .66, 1.42, .95], [s * .56, 2.0, 1.4], .026);
  k.beam(steel, [-.66, 2.0, 1.4], [.66, 2.0, 1.4], .028);
  // Bow rail and cleat
  for (const s of [-1, 1]) {
    k.beam(steel, [s * .62, 1.04, 1.75], [s * .34, 1.06, 2.9], .022);
    k.cyl(steel, s * .34, 1.03, 2.9, .022, .3, { n: 6 });
    k.cyl(steel, s * .62, 1.0, 1.75, .022, .3, { n: 6 });
  }
  k.add(ring(.05, 8), dark, 0, 1.02, 2.95, .3, .3, .3);
  // Outboard motor and stern
  k.box('#6a6f78', 0, .55, -2.95, .34, .55, .24);
  k.add(slab(.44, .36, .14, .36, .06), dark, 0, .62, -2.98);
  k.box('#8f97a1', 0, .2, -3.02, .12, .5, .16);
  k.add(ring(.13, 10), dark, 0, .14, -3.12, .18, .18, .18, { r: [0, 0, Math.PI / 2] });
  // Swim ladder and flag pole at the stern
  k.beam(steel, [0, 1.05, -2.9], [0, 1.55, -3.1], .02);
  { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.55, -3.1, 0, 1.32, -3.1, 0, 1.44, -3.55], 3)); q.computeVertexNormals(); k.add(q, accent, 0, 0, 0); }
  // Lifebuoy and fenders
  k.add(ring(.16, 14), accent, .63, 1.16, -.35, .26, .26, .26, { r: [Math.PI / 2, 0, Math.PI / 2] });
  for (let i = 0; i < 4; i++) k.add(box(), '#fffaf0', .66, 1.16 + Math.sin(i * Math.PI / 2) * .24, -.35 + Math.cos(i * Math.PI / 2) * .24, .05, .07, .07);
  for (const [s, z] of [[-1, -.9], [1, -1.7], [-1, 1.6]]) k.add(orb(10), '#fffaf0', s * .82, .95, z, .12, .17, .12);
  return k;
}

function rowboatKit(c) {
  const k = new Kit();
  const wood = '#9c7a5a', dark = '#6f5238', trim = '#fffaf0';
  k.add(hullGeo(3.9, .82, .56, 14), c || '#4f9d8f', 0, .06, 0);
  k.add(hullGeo(3.94, .84, .08, 14), trim, 0, .55, 0);
  k.add(hullGeo(3.7, .74, .06, 14), wood, 0, .62, 0, 1, .7, 1);
  for (const z of [-.55, .55]) k.box(wood, 0, .58, z, .95, .07, .2);
  k.box(dark, 0, .58, -.04, 1, .07, .34);
  for (const s of [-1, 1]) {
    k.beam(wood, [s * .36, .58, .25], [s * .68, .52, -1.45], .035);
    k.add(slab(.34, .16, .08, .09, .02), wood, s * .7, .5, -1.6);
  }
  k.add(ring(.06, 10), trim, 0, .64, 1.82, .3, .3, .3);
  k.beam(dark, [0, .64, 1.82], [0, .5, 2.15], .02);
  return k;
}

export function boatKit(kind = 'motor', c) {
  if (kind === 'sail') return sailboatKit('#f7f4ec', c || '#e2725b');
  if (kind === 'row') return rowboatKit(c);
  return motorboatKit(c || '#2f8f8f', '#e2725b');
}

export function makeBoat(U, kind = 'motor', c) {
  const g = new THREE.Group();
  g.add(mesh(boatKit(kind, c), U));
  const seats = { sail: [0, .32, -1.9], motor: [0, .32, -.25], row: [0, .3, 0] };
  const lens = { sail: 7.4, motor: 5.9, row: 3.9 };
  const r = { sail: 1.6, motor: 1.5, row: 1.1 }[kind] || 1.5;
  return { type: 'boat', g, wheels: [], seat: seats[kind] || seats.motor, r, len: 2.4, ...(lens[kind] ? { length: lens[kind] } : {}) };
}
