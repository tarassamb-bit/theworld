// A little modelling kit: stack coloured shapes, get one mesh back
import * as THREE from 'three';
const cache = new Map(), get = (k, f) => { if (!cache.has(k)) { let g = f(); if (g.index) g = g.toNonIndexed(); cache.set(k, g); } return cache.get(k); };
export const box = () => get('b', () => new THREE.BoxGeometry(1, 1, 1));
export const cyl = (n = 12, top = 1) => { const g = get('c' + n + '_' + top, () => new THREE.CylinderGeometry(top, 1, 1, n)); g.userData.round = 1; return g; };
export const cone = (n = 8) => get('k' + n, () => new THREE.ConeGeometry(1, 1, n));
export const ball = (n = 1) => get('s' + n, () => new THREE.IcosahedronGeometry(1, n));
export const orb = (n = 14) => get('o' + n, () => new THREE.SphereGeometry(1, n, Math.round(n * .7)));
export const dome = (n = 16) => get('d' + n, () => new THREE.SphereGeometry(1, n, 7, 0, Math.PI * 2, 0, Math.PI / 2));
export const ring = (t = .1, n = 20) => get('t' + t + '_' + n, () => new THREE.TorusGeometry(1, t, 6, n));
export const lathe = (pts, n = 18) => { const g = get('l' + JSON.stringify(pts) + n, () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n)); g.userData.round = Math.max(...pts.map(p => p[0])) * .8; return g; };
// rounded slab: footprint w x d with corner radius r, height 1, soft top edge
export const slab = (W, D, r, h, bev = .12) => get(['r', W, D, r, h, bev].join(), () => {
  const s = new THREE.Shape(), a = W / 2 - bev, b = D / 2 - bev; r = Math.min(r, a, b); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.translate(0, bev, 0); return g;
});
// arch profile (vault): width W, wall height w, total height h, length D along z
export const vault = (W, wall, h, D, t = 0) => get(['v', W, wall, h, D, t].join(), () => {
  const s = new THREE.Shape(), a = W / 2; s.moveTo(-a, 0); s.lineTo(-a, wall); for (let i = 1; i <= 16; i++) { const q = Math.PI * (1 - i / 16); s.lineTo(Math.cos(q) * a, wall + Math.sin(q) * (h - wall)); } s.lineTo(a, 0);
  if (t) { s.lineTo(a - t, 0); for (let i = 0; i <= 16; i++) { const q = Math.PI * i / 16; s.lineTo(Math.cos(q) * (a - t), wall + Math.sin(q) * (h - wall - t)); } s.lineTo(-a + t, 0); }
  const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false }); g.translate(0, 0, -D / 2); return g;
});
export const prism = () => get('pr', () => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(Math.PI / 2); return g; });   // attic: ridge along x
// surfaces: 0 plain, 1 plaster, 2 planks, 3 roof tiles, 4 stone wall, 5 rock, 6 glass
export const TEX = new Map(), TS = [0, .28, .62, .36, .40, .16, 1];
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.x = []; this.t = []; this.m = new THREE.Matrix4(); this.st = []; }
  push(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(m4.compose(v1.set(x, y, z), q4.setFromEuler(e3.set(0, ry, 0)), v2.set(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  // o: r=[rx,ry,rz], g=glow at night, x=extra number for shaders, dark=shade towards the bottom
  add(geo, color, x, y, z, sx = 1, sy = 1, sz = 1, o = {}) {
    const r = o.r || [0, 0, 0], M = m4.compose(v1.set(x, y, z), q4.setFromEuler(e3.set(r[0], r[1], r[2])), v2.set(sx, sy, sz)).premultiply(this.m); nm.getNormalMatrix(M); col.set(color);
    const P = geo.attributes.position, N = geo.attributes.normal; let lo = 0, hi = 0; if (o.dark) { geo.computeBoundingBox(); lo = geo.boundingBox.min.y; hi = geo.boundingBox.max.y; }
    const t = o.t ?? TEX.get(color) ?? 0, ts = TS[t]; if (!t) for (let i = 0; i < P.count; i++) this.t.push(0, 0, 0); else for (let i = 0; i < P.count; i += 3) { let a0 = 0, nx = 0, ny = 0, nz = 0; for (let j = 0; j < 3; j++) { nx += N.getX(i + j) / sx; ny += N.getY(i + j) / sy; nz += N.getZ(i + j) / sz; } nx = Math.abs(nx); ny = Math.abs(ny); nz = Math.abs(nz); for (let j = 0; j < 3; j++) { const X = P.getX(i + j) * sx, Y = P.getY(i + j) * sy, Z = P.getZ(i + j) * sz; let u, v; if (geo.userData.round && ny < nx + nz) { let a = Math.atan2(X, Z); if (j) { if (a - a0 > 3.2) a -= 6.2832; if (a0 - a > 3.2) a += 6.2832; } else a0 = a; u = a * Math.max(.3, geo.userData.round * sx); v = Y; } else if (ny >= nx && ny >= nz) { u = X; v = Z; } else if (nx > nz) { u = Z; v = Y; } else { u = X; v = Y; } if (t === 2 && !geo.userData.round && sy > sx * 1.6 && sy > sz * 1.6 && sx < .7) [u, v] = [v, u]; this.t.push(u * ts, -v * ts, t); } }
    for (let i = 0; i < P.count; i++) { const k = o.dark ? 1 - o.dark * (1 - (P.getY(i) - lo) / (hi - lo)) : 1; v1.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(v1.x, v1.y, v1.z); v1.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v1.x, v1.y, v1.z); this.c.push(col.r * k, col.g * k, col.b * k); this.g.push(o.g || 0); this.x.push(o.x || 0); }
    return this;
  }
  box(c, x, y, z, a, b, d, o) { return this.add(box(), c, x, y + b / 2, z, a, b, d, o); }       // y = bottom
  cyl(c, x, y, z, r, h, o = {}) { return this.add(cyl(o.n || 12, o.top ?? 1), c, x, y + h / 2, z, r, h, r, o); }
  beam(c, a, b, r, o = {}) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(cyl(o.n || 6), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, l, r, { ...o, r: [e.x, e.y, e.z] }); }
  build(extra) { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('tx', f(this.t, 3)); if (extra !== 'x') g.setAttribute('glow', f(this.g, 1)); if (extra) g.setAttribute('part', f(this.x, 1)); return g; }
}
let MAT;
export function paint(U) {                                   // one material for everything that is built
  if (MAT) return MAT; MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  MAT.onBeforeCompile = s => { Object.assign(s.uniforms, { uNight: U.night, tT: { value: U.art.build }, tTN: { value: U.art.buildN }, uTop: U.zenith, uHor: U.fog });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; attribute vec3 tx; varying float vG; varying vec3 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=glow; vT=tx;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG; varying vec3 vT; uniform float uNight; uniform vec3 uTop,uHor; uniform highp sampler2DArray tT,tTN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
 int ti=int(vT.z+.5); vec2 tn=vec2(0.); if(ti>0&&ti<6){ vec3 q=vec3(vT.xy,float(ti-1)); vec3 c=texture(tT,q).rgb; tn=(texture(tTN,q).rg*2.-1.)*(ti==1?.5:1.); float big=texture(tT,vec3(vT.xy*.13+.3,0.)).r; diffuseColor.rgb*=(ti==5?c*3.2:c*(ti==1?1.12:1.45))*mix(.78,1.12,big); } if(ti==6) diffuseColor.rgb=vec3(.03,.045,.05);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
 if(dot(tn,tn)>1e-5){ vec3 p1=dFdx(-vViewPosition), p2=dFdy(-vViewPosition); vec2 u1=dFdx(vT.xy), u2=dFdy(vT.xy); vec3 a=cross(p2,normal), b=cross(normal,p1); vec3 Tg=a*u1.x+b*u2.x, Bt=a*u1.y+b*u2.y; float mx=max(dot(Tg,Tg),dot(Bt,Bt)); if(mx>1e-12) normal=normalize(normal+(Tg*tn.x+Bt*tn.y)*inversesqrt(mx)*.9); }`)
      .replace('#include <emissivemap_fragment>', `if(vG>0.&&ti!=6){ totalEmissiveRadiance+=mix(diffuseColor.rgb*.10,vec3(1.,.66,.30)*1.5,uNight)*min(vG,1.)+(vG>1.?diffuseColor.rgb*(vG-1.)*2.:vec3(0.)); }
 if(ti==6){ vec3 V=normalize(vViewPosition), rf=reflect(-V,normal); float ry=(vec4(rf,0.)*viewMatrix).y; float fr=.14+.86*pow(1.-abs(dot(V,normal)),4.); totalEmissiveRadiance+=mix(ry>0.?mix(uHor,uTop,smoothstep(0.,.6,ry)):uHor*vec3(.30,.33,.24),vec3(0.),0.)*fr*.95+vec3(1.,.62,.28)*uNight*min(vG,1.)*1.1; }`); };
  return MAT;
}
export function mesh(kit, U, shadow = true) { const m = new THREE.Mesh(kit.build(), paint(U)); m.castShadow = shadow; m.receiveShadow = true; return m; }
