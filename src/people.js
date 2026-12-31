// The body every person shares (drawn in one go), and the poses
import * as THREE from 'three';
import { Kit, orb, cyl, ball, slab, ring, lathe, dome, box } from './kit.js';
const SKIN = 0, SHIRT = 1, PANTS = 2, HAIR = 3, SHOE = 4, EYE = 5, BLUSH = 6;
function body() {
  const P = [], N = [], I = [], k = (part, ci, hv, f) => { const a = new Kit(); f(a); P.push(...a.p); N.push(...a.n); for (let i = 0; i < a.p.length / 3; i++) I.push(part, ci, hv); }, o = orb(12), limb = (r1, r0, h) => lathe([[0, 0], [r0 * .8, .01], [r0, .05], [r1, h - .05], [r1 * .8, h - .01], [0, h]], 9);
  k(0, SHIRT, 0, a => a.add(lathe([[.13, .84], [.185, .9], [.19, 1.05], [.215, 1.24], [.19, 1.37], [.09, 1.43], [0, 1.44]], 14), '#fff', 0, 0, 0, 1, 1, .74)); k(0, PANTS, 0, a => a.add(lathe([[0, .76], [.14, .78], [.19, .86], [.188, .95]], 14), '#fff', 0, 0, 0, 1, 1, .78)); k(0, SKIN, 0, a => a.cyl('#fff', 0, 1.4, 0, .062, .1, { n: 8 }));
  k(1, SKIN, 0, a => { a.add(orb(16), '#fff', 0, 1.65, 0, .205, .215, .2); a.add(o, '#fff', .2, 1.64, 0, .035, .05, .035); a.add(o, '#fff', -.2, 1.64, 0, .035, .05, .035); a.add(o, '#fff', 0, 1.615, .2, .026, .024, .03); });
  k(1, EYE, 0, a => { for (const s of [-1, 1]) { a.add(o, '#fff', s * .075, 1.665, .183, .022, .032, .016); a.beam('#fff', [s * .05, 1.725, .188], [s * .1, 1.722, .178], .007, { n: 4 }); } a.add(ring(.18, 10), '#fff', 0, 1.578, .176, .04, .022, .03); }); k(1, SKIN, 0, a => a.box('#fff', 0, 1.583, .186, .1, .03, .03)); k(1, BLUSH, 0, a => { for (const s of [-1, 1]) a.add(o, '#fff', s * .122, 1.61, .152, .03, .02, .014); });
  k(1, HAIR, 1, a => { a.add(orb(12), '#fff', 0, 1.72, -.035, .218, .165, .2); a.add(orb(12), '#fff', 0, 1.655, -.075, .19, .17, .15); a.add(ball(1), '#fff', .06, 1.82, .1, .12, .06, .1); a.add(ball(1), '#fff', -.07, 1.81, .09, .1, .06, .09); });
  k(1, HAIR, 2, a => { a.add(orb(12), '#fff', 0, 1.72, -.035, .222, .17, .205); a.add(slab(.36, .16, .07, .5, .03), '#fff', 0, 1.3, -.13); a.add(ball(1), '#fff', -.1, 1.79, .12, .1, .06, .08, { r: [0, 0, .5] }); });
  k(1, HAIR, 3, a => { a.add(orb(12), '#fff', 0, 1.7, -.03, .216, .16, .2); a.add(ball(1), '#fff', 0, 1.92, -.06, .095, .09, .095); });
  k(1, SHIRT, 4, a => { a.add(orb(12), '#fff', 0, 1.72, -.01, .222, .16, .215); a.cyl('#fff', 0, 1.73, .03, .33, .022, { n: 18 }); }); k(1, HAIR, 4, a => a.add(orb(10), '#fff', 0, 1.64, -.05, .21, .17, .17));
  [[2, 1], [4, -1]].forEach(([p, s]) => { k(p, SHIRT, 0, a => a.add(limb(.068, .06, .33), '#fff', s * .245, 1.06, 0)); k(p + 1, SKIN, 0, a => { a.add(limb(.05, .043, .25), '#fff', s * .245, .83, 0); a.add(ball(1), '#fff', s * .245, .81, .01, .056, .066, .056); }); });
  [[6, 1], [8, -1]].forEach(([p, s]) => { k(p, PANTS, 0, a => a.add(limb(.095, .078, .46), '#fff', s * .1, .43, 0)); k(p + 1, PANTS, 0, a => a.add(limb(.077, .062, .4), '#fff', s * .1, .09, 0)); k(p + 1, SHOE, 0, a => a.add(slab(.14, .27, .06, .13, .035), '#fff', s * .1, 0, .045)); });
  const g = new THREE.InstancedBufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('info', f(I, 3)); return g;
}
// A low-poly twin of the shared body, same parts, colours and pose logic,
// for people too far away to see the detail. Drawn beyond FAR_IN (see Crowd).
function bodyFar() {
  const P = [], N = [], I = [], k = (part, ci, hv, f) => { const a = new Kit(); f(a); P.push(...a.p); N.push(...a.n); for (let i = 0; i < a.p.length / 3; i++) I.push(part, ci, hv); }, limb = (r1, r0, h) => lathe([[0, 0], [r0, .03], [r1, h - .03], [0, h]], 6);
  k(0, SHIRT, 0, a => a.add(lathe([[.14, .84], [.19, 1.05], [.215, 1.24], [.1, 1.42], [0, 1.44]], 7), '#fff', 0, 0, 0, 1, 1, .74)); k(0, PANTS, 0, a => a.add(lathe([[0, .76], [.17, .85], [.185, .95]], 7), '#fff', 0, 0, 0, 1, 1, .78)); k(0, SKIN, 0, a => a.cyl('#fff', 0, 1.4, 0, .062, .1, { n: 6 }));
  k(1, SKIN, 0, a => a.add(orb(6), '#fff', 0, 1.65, 0, .205, .215, .2));
  k(1, HAIR, 1, a => { a.add(orb(4), '#fff', 0, 1.72, -.035, .218, .165, .2); a.add(orb(4), '#fff', 0, 1.655, -.075, .19, .17, .15); });
  k(1, HAIR, 2, a => { a.add(orb(4), '#fff', 0, 1.72, -.035, .222, .17, .205); a.add(box(), '#fff', 0, 1.3, -.13, .36, .16, .07); });
  k(1, HAIR, 3, a => { a.add(orb(4), '#fff', 0, 1.7, -.03, .216, .16, .2); a.add(ball(0), '#fff', 0, 1.92, -.06, .095, .09, .095); });
  k(1, SHIRT, 4, a => { a.add(orb(4), '#fff', 0, 1.72, -.01, .222, .16, .215); a.cyl('#fff', 0, 1.73, .03, .33, .022, { n: 8 }); }); k(1, HAIR, 4, a => a.add(orb(4), '#fff', 0, 1.64, -.05, .21, .17, .17));
  [[2, 1], [4, -1]].forEach(([p, s]) => { k(p, SHIRT, 0, a => a.add(limb(.07, .06, .33), '#fff', s * .245, 1.06, 0)); k(p + 1, SKIN, 0, a => { a.add(limb(.052, .043, .25), '#fff', s * .245, .83, 0); a.add(ball(0), '#fff', s * .245, .81, .01, .056, .066, .056); }); });
  [[6, 1], [8, -1]].forEach(([p, s]) => { k(p, PANTS, 0, a => a.add(limb(.095, .08, .46), '#fff', s * .1, .43, 0)); k(p + 1, PANTS, 0, a => a.add(limb(.078, .062, .4), '#fff', s * .1, .09, 0)); k(p + 1, SHOE, 0, a => a.add(box(), '#fff', s * .1, .065, .045, .14, .13, .27)); });
  const g = new THREE.InstancedBufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('info', f(I, 3)); return g;
}
const VS = `attribute vec3 info; attribute vec4 aLeg,aArm,aBod; attribute vec3 cSkin,cShirt,cPants,cHair; varying vec3 vC;
vec3 rx(vec3 p,vec3 o,float a){ p-=o; float c=cos(a),s=sin(a); return vec3(p.x,p.y*c+p.z*s,p.z*c-p.y*s)+o; } vec3 rz(vec3 p,vec3 o,float a){ p-=o; float c=cos(a),s=sin(a); return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)+o; }
vec3 bend(vec3 p,bool dir){ float q=info.x; vec3 z=vec3(0.);
 #define O(a) (dir?z:a)
 if(q>1.5&&q<5.5){ bool L=q<3.5; float s=L?1.:-1.; vec3 sh=vec3(s*.235,1.34,0.),el=vec3(s*.245,1.07,0.); if(q==3.||q==5.) p=rx(p,O(el),L?aArm.y:aArm.w); p=rz(p,O(sh),s*aBod.w); p=rx(p,O(sh),L?aArm.x:aArm.z); }
 if(q>5.5){ bool L=q<7.5; float s=L?1.:-1.; vec3 hp=vec3(s*.1,.87,0.),kn=vec3(s*.1,.47,0.); if(q==7.||q==9.) p=rx(p,O(kn),L?aLeg.y:aLeg.w); p=rx(p,O(hp),L?aLeg.x:aLeg.z); }
 if(q==1.){ float c=cos(aBod.y),s=sin(aBod.y); p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s); }
 return rx(p,O(vec3(0.,.87,0.)),-aBod.x)+(dir?z:vec3(0.,aBod.z,0.)); }`;
// people past FAR_IN metres switch to the simple body, back inside FAR_OUT;
// the player (instance 0) is always drawn with the full body, always visible
const FAR_IN = 65, FAR_OUT = 55, MARGIN = 45, PRAD = 2.5, ZERO_M = new THREE.Matrix4();
export class Crowd {
  constructor(n) {
    this.n = n;
    const g = body(), gf = bodyFar();
    const patch = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=bend(normal,true);').replace('#include <begin_vertex>', `vec3 transformed=bend(position,false); { float hv=floor(aBod.w<-50.?0.:cSkin.x>=2.?0.:0.); }
 float ci=info.y; float style=floor(instanceMatrix[3][3]+.5); vC=ci==0.?cSkin:ci==1.?cShirt:ci==2.?cPants:ci==3.?cHair:ci==4.?cPants*.35+.03:ci==5.?vec3(.03,.02,.03):cSkin*vec3(1.05,.68,.62);`).replace('#include <common>', '#include <common>'); };
    const pick = `if(info.z>0.&&info.z!=aHv) transformed=vec3(0.);`;
    const full = s => { patch(s); s.vertexShader = s.vertexShader.replace('attribute vec3 info;', 'attribute vec3 info; attribute float aHv;').replace(/\{ float hv=.*?\}/, pick).replace('float style=floor(instanceMatrix[3][3]+.5);', ''); };
    const m = new THREE.MeshLambertMaterial(), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { full(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb=vC;'); }; d.onBeforeCompile = full;
    // instanced attributes live on two geometries: near (full) and far (simple).
    // pose/look/place write into plain staging arrays; flush() packs the
    // visible people into both. Person 0 (the player) is always full body, slot 0.
    const mk = geo => { const o = {}, attr = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); o[k] = a; }; attr('aLeg', 4); attr('aArm', 4); attr('aBod', 4); attr('cSkin', 3); attr('cShirt', 3); attr('cPants', 3); attr('cHair', 3); attr('aHv', 1); return o; };
    this.aF = mk(g); this.aR = mk(gf);
    const stg = {}, sattr = (k, s) => stg[k] = new Float32Array(n * s); sattr('aLeg', 4); sattr('aArm', 4); sattr('aBod', 4); sattr('cSkin', 3); sattr('cShirt', 3); sattr('cPants', 3); sattr('cHair', 3); stg.aHv = new Float32Array(n); this.stg = stg; this.hv = stg.aHv;
    const shim = (arr, s, k) => ({ array: arr, setXYZ(i, x, y, z) { arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z; }, needsUpdate: false });
    this.leg = shim(stg.aLeg, 4); this.arm = shim(stg.aArm, 4); this.bod = shim(stg.aBod, 4);
    this.c = ['cSkin', 'cShirt', 'cPants', 'cHair'].map(k => shim(stg[k], 3));
    this.mats = [...Array(n)].map(() => new THREE.Matrix4()); this.farFlag = new Uint8Array(n);
    this.cam = null; this.margin = MARGIN; this._pm = new THREE.Matrix4(); this._frustum = new THREE.Frustum(); this._p = new THREE.Vector3(); this._cv = new THREE.Vector3();
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.customDepthMaterial = d; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.far = new THREE.InstancedMesh(gf, m, n); this.far.customDepthMaterial = d; this.far.castShadow = this.far.receiveShadow = true; this.far.frustumCulled = false; this.far.count = 0; this.far.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.add(this.far);
    // the main render pass caches the camera here for the next flush; the
    // shadow pass renders the same packed meshes (never culls harder)
    this.mesh.onBeforeRender = (renderer, scene, camera) => { this.cam = camera; };
    // direct writes to the full mesh's matrices (player.js uses them for the
    // player) are captured into the staging matrices; flush() repacks
    this.mesh.setMatrixAt = (i, m) => { this.mats[i].copy(m); return this.mesh; };
    this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.m = new THREE.Matrix4();
  }
  look(i, skin, shirt, pants, hair, hv) { const c = new THREE.Color();[skin, shirt, pants, hair].forEach((h, k) => { c.set(h); this.c[k].setXYZ(i, c.r, c.g, c.b); this.c[k].needsUpdate = true; }); this.hv[i] = hv; }
  // act: what the body is doing, ph: step phase, a: how strongly
  pose(i, act, ph, a, t, look = 0) {
    const s = Math.sin(ph), c = Math.cos(ph), b = Math.sin(t * 1.7 + i) * .012; let L, A, B;
    switch (act) {
      case 'run': case 'walk': { const k = act === 'run' ? .95 : .55, u = act === 'run' ? 1.15 : .5; L = [s * k * a, -Math.max(0, c) * u * 1.25 * a - .05, -s * k * a, -Math.max(0, -c) * u * 1.25 * a - .05]; A = [-s * k * .85 * a, act === 'run' ? 1.4 : .25, s * k * .85 * a, act === 'run' ? 1.4 : .25]; B = [act === 'run' ? .2 * a : .03, look, Math.abs(c) * .05 * a - .02 * a + b, .07]; break; }
      case 'jump': L = [.7, -1, -.1, -.5]; A = [.6, .6, -.3, .6]; B = [.08, look, 0, .5]; break;
      case 'fly': L = [-.1 + s * .06, -.15, -.1 - s * .06, -.25]; A = [2.9 - a * .1, .05, -.2, .1]; B = [.35 + a * .95, -look, 0, .12]; break;
      case 'swim': L = [s * .4, -.2, -s * .4, -.2]; A = [1.6 + Math.sin(ph * .5) * 1.5, .3, 1.6 - Math.sin(ph * .5) * 1.5, .3]; B = [.25 + a * 1.05, 0, 0, .15]; break;
      case 'climb': L = [.75 + s * .5, -1.1 - s * .4, .75 - s * .5, -1.1 + s * .4]; A = [2.4 + s * .5, .5, 2.4 - s * .5, .5]; B = [0, 0, 0, .2]; break;
      case 'sit': L = [1.5, -1.45, 1.5, -1.45]; A = [.55, .7, .55, .7]; B = [-.03, look, -.42 + b, .06]; break;
      case 'drive': L = [1.45, -1.1, 1.45, -1.1]; A = [.95, .6, .95, .6]; B = [-.1, look, -.42, .1]; break;
      case 'bike': L = [.85 + s * .42, -1.25 - c * .4, .85 - s * .42, -1.25 + c * .4]; A = [1.0, .25, 1.0, .25]; B = [.38, look, .1, .08]; break;
      case 'work': L = [.1, -.1, -.1, -.1]; A = [1 + Math.sin(t * 5 + i) * .55, .7, .9 + Math.sin(t * 5 + i + .5) * .5, .7]; B = [.2 + Math.sin(t * 5 + i) * .08, look, 0, .05]; break;
      case 'talk': L = [.02, -.03, -.02, -.03]; A = [.3 + Math.sin(t * 3 + i) * .25, 1.2, .25 + Math.sin(t * 2.3 + i) * .3, 1.1]; B = [0, look, b, .1]; break;
      case 'dance': { const q = t * 5.2 + i * 1.3, k = Math.sin(q), v = i % 3; L = [k * .32, -.25 - Math.max(0, k) * .5, -k * .32, -.25 - Math.max(0, -k) * .5]; A = v === 0 ? [2.5 + k * .35, .5, 2.5 - k * .35, .5] : v === 1 ? [.9 + k * .8, 1.3, .9 - k * .8, 1.3] : [1.5 + Math.sin(q * .5) * 1.1, .4, 1.5 - Math.sin(q * .5) * 1.1, .4]; B = [Math.sin(q * .5) * .1, k * .3, Math.abs(Math.cos(q)) * .09, .28 + Math.sin(q * .5) * .2]; break; }
      case 'cheer': { const q = t * 7 + i * 2; L = [.05, -.2, -.05, -.2]; A = [2.8 + Math.sin(q) * .25, .25, 2.8 - Math.sin(q) * .25, .25]; B = [-.08, look, Math.abs(Math.sin(q)) * .22, .28]; break; }
      case 'yoga': { const q = Math.sin(t * .45), k = Math.floor(t / 13.96) % 3; if (k === 0) { L = [.02, -.02, -.02, -.02]; A = [1.5 + q * 1.5, .05, 1.5 + q * 1.5, .05]; B = [Math.max(0, -q) * .9, 0, 0, .1]; } else if (k === 1) { L = [.75, -1.05, -.6, -.05]; A = [0, .05, 0, .05]; B = [0, 0, -.18 + q * .02, 1.5]; } else { L = [.02, -.02, .9, -1.9]; A = [2.95, .15, 2.95, .15]; B = [q * .04, 0, 0, .14]; } break; }
      case 'kite': { const q = Math.sin(t * 1.3 + i); L = [.12, -.1, -.14, -.05]; A = [1.75 + q * .25, .45, 1.6 - q * .2, .6]; B = [-.14, 0, b, .05]; break; }
      case 'guitar': { const q = Math.sin(t * 8 + i); L = [.08, -.05, -.05, -.05]; A = [.95, 1.45, .55 + q * .1, 1.55 + q * .12]; B = [.06, .18 * Math.sin(t * 2), Math.abs(Math.sin(t * 2.6)) * .025, .12]; break; }
      case 'eat': { const q = Math.max(0, Math.sin(t * .9 + i * 1.9)); L = [1.5, -1.45, 1.5, -1.45]; A = [.75 + q * .7, 1.0 + q * .85, .7, .9]; B = [.08, look + Math.sin(t * .4 + i) * .5, -.42 + b, .08]; break; }
      case 'watch': { const q = Math.max(0, Math.sin(t * .6 + i * 2.3) - .5) * 2; L = [.02, -.03, -.02, -.03]; A = [.4 + q * 1.9, 1.5 - q, .35 + q * 1.9, 1.5 - q]; B = [.02, look + Math.sin(t * .7 + i) * .3, b, .08]; break; }
      case 'wave': L = [.02, -.03, -.02, -.03]; A = [2.7, .35 + Math.sin(t * 9) * .4, .05, .15]; B = [0, look, b, .12]; break;
      default: L = [.02, -.03, -.02, -.03]; A = [.04 + b, .15, .04 - b, .15]; B = [0, look + Math.sin(t * .5 + i * 3) * .25, b, .08];
    }
    this.leg.array.set(L, i * 4); this.arm.array.set(A, i * 4); this.bod.array.set(B, i * 4);
  }
  place(i, x, y, z, ry, s = 1, rx = 0, rz = 0) { this.e.set(rx, ry, rz); this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(s, s, s)); this.mats[i].copy(this.m); }
  // pack the visible people into the near/far meshes. The camera is cached
  // from the last render (or assigned directly, e.g. by tools); without one,
  // everyone is drawn as a near person.
  flush() {
    const cam = this.cam; this._cv.setFromMatrixPosition(cam ? cam.matrixWorld : ZERO_M); const cx = this._cv.x, cy = this._cv.y, cz = this._cv.z;
    let fr = null; if (cam) { this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this._frustum.setFromProjectionMatrix(this._pm); fr = this._frustum; }
    const MP = fr ? this.margin + PRAD : 0, planes = fr ? fr.planes : null, stag = this.stg, far = this.farFlag, mats = this.mats, mF = this.mesh.instanceMatrix.array, mR = this.far.instanceMatrix.array;
    let fn = 0, ff = 0;
    for (let i = 0; i < this.n; i++) {
      const e = mats[i].elements, x = e[12], y = e[13], z = e[14];
      let dest = 0;
      if (i !== 0) {
        const sx = Math.hypot(e[0], e[1], e[2]) + Math.hypot(e[4], e[5], e[6]) + Math.hypot(e[8], e[9], e[10]);
        if (sx < 1e-5) dest = -1;
        else {
          if (fr) { let vis = true; for (let j = 0; j < 6; j++) if (planes[j].distanceToPoint(this._p.set(x, y, z)) < -MP) { vis = false; break; } if (!vis) dest = -1; }
          if (cam && dest !== -1) { const dx = x - cx, dy = y - cy, dz = z - cz, d2 = dx * dx + dy * dy + dz * dz, was = far[i]; if (!was && d2 > FAR_IN * FAR_IN) far[i] = dest = 1; else if (was && d2 < FAR_OUT * FAR_OUT) far[i] = dest = 0; else dest = was; }
        }
      }
      if (dest === -1) continue;
      const t = dest === 0 ? this.aF : this.aR, slot = dest === 0 ? fn++ : ff++;
      (dest === 0 ? mF : mR).set(e, slot * 16);
      t.aLeg.array.set(stag.aLeg.subarray(i * 4, i * 4 + 4), slot * 4); t.aArm.array.set(stag.aArm.subarray(i * 4, i * 4 + 4), slot * 4); t.aBod.array.set(stag.aBod.subarray(i * 4, i * 4 + 4), slot * 4);
      t.cSkin.array.set(stag.cSkin.subarray(i * 3, i * 3 + 3), slot * 3); t.cShirt.array.set(stag.cShirt.subarray(i * 3, i * 3 + 3), slot * 3); t.cPants.array.set(stag.cPants.subarray(i * 3, i * 3 + 3), slot * 3); t.cHair.array.set(stag.cHair.subarray(i * 3, i * 3 + 3), slot * 3);
      t.aHv.array[slot] = stag.aHv[i];
    }
    this.mesh.count = fn; this.far.count = ff;
    for (const a of [this.aF, this.aR]) for (const k in a) a[k].needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = this.far.instanceMatrix.needsUpdate = true;
  }
}
