// Trees, bushes, rocks, cactus, palms, grass and flowers
import * as THREE from 'three';
import * as w from './world.js';
import { Kit, ball, cone, cyl } from './kit.js';

function blob(seed, n = 1, squash = .85) { // lumpy leaf ball
  const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .86 + .3 * w.noise(x * 1.7 + seed * 9 + 50, y * 1.7 + z * 2.3 + 50); p.setXYZ(i, x * k, y * k * squash, z * k); } g.computeVertexNormals(); return g;
}
function soften(g, cy, k = .55) { // rounder light on leaves
  const p = g.attributes.position, n = g.attributes.normal, x = g.attributes.part, v = new THREE.Vector3(), u = new THREE.Vector3(); for (let i = 0; i < p.count; i++) if (x.getX(i) > 0) { v.set(p.getX(i), p.getY(i) - cy, p.getZ(i)).normalize(); u.fromBufferAttribute(n, i).lerp(v, k).normalize(); n.setXYZ(i, u.x, u.y, u.z); } return g;
}
const TR = '#7a5638', leaf = { x: 1, dark: .38 };
const MODELS = {
  pine() { const a = new Kit(), f = new Kit(); a.cyl(TR, 0, -.6, 0, .26, 3.2, { n: 6, top: .7 }); [[2.5, 3.3, 1.5], [2.05, 3.0, 3.5], [1.5, 2.6, 5.4], [.9, 2.1, 7.2]].forEach(([r, h, y], i) => { const g = new THREE.ConeGeometry(1, 1, 9, 1).toNonIndexed(), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) { const q = Math.atan2(p.getZ(j), p.getX(j)), k = 1 + .16 * Math.sin(q * 4.5 + i); p.setXYZ(j, p.getX(j) * k, p.getY(j) - .1 * Math.sin(q * 9 + i), p.getZ(j) * k); } g.computeVertexNormals(); a.add(g, ['#3f7d4a', '#478a50', '#509658', '#5ba561'][i], 0, y + h / 2 - .4, 0, r, h, r, { x: 1, dark: .42, r: [0, i, 0] }); }); f.add(cone(5), '#48864f', 0, 5, 0, 2.2, 8.6, 2.2, { x: 1, dark: .4 }); return [soften(a.build('x'), 3, .35), soften(f.build('x'), 3, .35)]; },
  oak() { const a = new Kit(), f = new Kit(); a.cyl(TR, 0, -.6, 0, .36, 3.6, { n: 7, top: .62 }); a.beam(TR, [0, 2, 0], [1.3, 3.9, .3], .13); a.beam(TR, [0, 2.2, 0], [-1.1, 3.8, -.6], .12); a.add(blob(1), '#69a647', 0, 5.3, 0, 2.7, 2.7, 2.7, leaf); a.add(blob(2), '#5f9a42', 1.8, 4.3, .5, 1.7, 1.7, 1.7, leaf); a.add(blob(3), '#73b04c', -1.6, 4.4, -.7, 1.8, 1.7, 1.8, leaf); a.add(blob(4), '#7cba52', .2, 6.6, -.5, 1.7, 1.5, 1.7, leaf); f.add(blob(1, 0), '#69a647', 0, 5, 0, 3.1, 3, 3.1, leaf); f.cyl(TR, 0, -.6, 0, .4, 3.5, { n: 3 }); return [soften(a.build('x'), 4.4), soften(f.build('x'), 4.4)]; },
  birch() { const a = new Kit(), f = new Kit(); a.cyl('#e9e2d6', 0, -.6, 0, .2, 5, { n: 6, top: .6 }); for (const y of [.8, 1.7, 2.9]) a.cyl('#4d4540', 0, y, 0, .205, .12, { n: 6 }); a.add(blob(5, 1, 1.2), '#93bd4e', 0, 5.6, 0, 1.6, 2.1, 1.6, leaf); a.add(blob(6), '#a5cb5c', .7, 4.4, .3, 1.1, 1.2, 1.1, leaf); a.add(blob(7), '#88b348', -.5, 7.4, -.1, 1, 1.2, 1, leaf); f.add(blob(5, 0, 1.3), '#95bf50', 0, 5.7, 0, 1.7, 2.5, 1.7, leaf); f.cyl('#e9e2d6', 0, -.6, 0, .22, 5, { n: 3 }); return [soften(a.build('x'), 5.4), soften(f.build('x'), 5.4)]; },
  palm() { const a = new Kit(), f = new Kit(); let x = 0; for (let i = 0; i < 6; i++) { const n = x + .1 + i * .05; a.beam(i % 2 ? '#a07b52' : '#8f6c47', [x, i * 1.15 - .6, 0], [n, i * 1.15 + .62, 0], .24 - i * .02, { n: 6 }); x = n; }
    for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283 + .2, c = Math.cos(t), s = Math.sin(t), g = new THREE.BufferGeometry(), P = []; const at = (d, o, dy) => [x + c * d - s * o, 6.3 + Math.sin(d * .85) * .95 - d * d * .13 + dy, s * d + c * o]; for (let k = 0; k < 5; k++) { const d0 = k * .62, d1 = d0 + .62, o0 = [.12, .5, .56, .46, .28][k], o1 = [.5, .56, .46, .28, .02][k]; for (const q of [-1, 1]) P.push(...at(d0, 0, 0), ...at(d1, 0, 0), ...at(d0, q * o0, -.22), ...at(d1, 0, 0), ...at(d1, q * o1, -.22), ...at(d0, q * o0, -.22)); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let j = 0; j < n.count; j++) if (n.getY(j) < 0) n.setXYZ(j, -n.getX(j), -n.getY(j), -n.getZ(j)); a.add(g, i % 2 ? '#5fa84a' : '#78bd55', 0, 0, 0, 1, 1, 1, { x: 1 }); if (i % 2) f.add(g, '#69b04e', 0, 0, 0, 1, 1, 1, { x: 1 }); }
    for (const t of [0, 2, 4]) a.add(ball(0), '#7d5836', x + Math.cos(t) * .3, 5.95, Math.sin(t) * .3, .2, .2, .2); f.beam('#977349', [0, -.6, 0], [x, 6.2, 0], .22, { n: 3 }); return [a.build('x'), f.build('x')]; },
  cactus() { const a = new Kit(), C = '#5c9a5a', D = '#6cab64'; a.cyl(C, 0, -.4, 0, .34, 3.4, { n: 8, top: .9 }); a.add(ball(1), D, 0, 3, 0, .31, .3, .31); a.beam(C, [0, 1.3, 0], [.95, 1.5, 0], .2, { n: 7 }); a.beam(D, [.95, 1.4, 0], [1, 2.6, 0], .2, { n: 7 }); a.add(ball(1), D, 1, 2.6, 0, .2, .2, .2); a.beam(C, [0, 1.8, 0], [-.8, 2, .1], .17, { n: 7 }); a.beam(D, [-.8, 1.9, .1], [-.82, 2.8, .1], .17, { n: 7 }); a.add(ball(1), '#ff7fa5', 0, 3.32, 0, .13, .1, .13); const g = a.build('x'); return [g, g]; },
  bush() { const a = new Kit(), f = new Kit(); a.add(blob(8), '#6da04a', 0, .5, 0, 1, .95, 1, leaf); a.add(blob(9), '#7fb256', .75, .35, .3, .65, .62, .65, leaf); a.add(blob(3), '#639744', -.6, .35, -.35, .7, .6, .7, leaf); f.add(blob(8, 0), '#6da04a', 0, .45, 0, 1.3, 1, 1.3, leaf); return [soften(a.build('x'), .2), soften(f.build('x'), .2)]; },
  rock() { const mk = n => { const a = new Kit(), g = blob(11, n, .72); g.computeVertexNormals(); a.add(g, '#a59ca4', 0, .3, 0, 1.2, 1, 1, { dark: .3 }); if (n) a.add(blob(13, 0, .7), '#948b96', 1, .1, .5, .55, .5, .5, { dark: .3 }); return a.build('x'); }; return [mk(1), mk(0)]; },
};
export function leaves(U) { // shared sway for plants
  const sway = s => { s.uniforms.uT = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
 #ifdef USE_INSTANCING
 { vec3 o=instanceMatrix[3].xyz; float g=sin(uT*1.1+o.x*.03+o.z*.021)*.6+sin(uT*2.3+o.x*.2+position.y)*.4; transformed.x+=g*position.y*position.y*.0028; transformed.z+=g*position.y*position.y*.0017; transformed+=part*.035*sin(uT*3.+position.yzx*3.+o.x); }
 #endif`); };
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = sway; d.onBeforeCompile = sway; return [m, d];
}

export function makeNature(T, U) {
  const group = new THREE.Group(), R = w.rng(2024), cells = new Map(), CS = 192, types = Object.keys(MODELS), counts = types.map(() => 0);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), nn = new THREE.Vector3();
  const plant = (t, x, z, s, tint = 1, tilt = 0) => {
    const k = types.indexOf(t), i = Math.floor(x / CS), j = Math.floor(z / CS), id = i * 999 + j; let c = cells.get(id); if (!c) cells.set(id, c = { x: (i + .5) * CS, z: (j + .5) * CS, y: 0, m: types.map(() => []), c: types.map(() => []) });
    const y = w.heightAt(x, z); Q.setFromAxisAngle(up, R() * 6.283); if (tilt) { w.normalAt(x, z, nn); Q.premultiply(new THREE.Quaternion().setFromUnitVectors(up, nn)); }
    M.compose(V.set(x, y, z), Q, S.set(s * (.9 + R() * .2), s * (.85 + R() * .3), s * (.9 + R() * .2))); c.y = Math.max(c.y, y); c.m[k].push(...M.elements); C.setRGB(tint * (.86 + R() * .26), tint * (.9 + R() * .16), tint * (.84 + R() * .2)); c.c[k].push(C.r, C.g, C.b); counts[k]++;
    if (k < 4) w.addPole(x, z, .3 * s, y - 1, y + 4 * s); else if (t === 'cactus') w.addPole(x, z, .35 * s, y - 1, y + 3 * s); else if (t === 'rock' && s > 1) w.addPole(x, z, .95 * s, y - 1, y + .8 * s);
  };
  const clear = (x, z, r) => w.roadAt(x, z) + w.paveAt(x, z) === 0 && w.roadAt(x + r, z) === 0 && w.roadAt(x - r, z) === 0 && w.roadAt(x, z + r) === 0 && w.roadAt(x, z - r) === 0 && w.isFree(x, z, r);
  const ST = 10.5;
  for (let gz = w.Z0; gz < -w.Z0; gz += ST) for (let gx = w.X0; gx < -w.X0; gx += ST) {
    const x = gx + (R() - .5) * ST * .95, z = gz + (R() - .5) * ST * .95, h = w.heightAt(x, z); if (h < 1) continue;
    const m = w.matAt(x, z), p = R(), sl = 1 - w.normalAt(x, z, nn, 4).y, n = w.noise(x * .008 + 90, z * .008 + 90), n2 = w.noise(x * .03 + 30, z * .03 + 70);
    if (w.riverDist(x, z) < 15 || w.inLake(x, z) || !clear(x, z, 2.4)) continue;
    if (m === w.FOREST && sl < .3) { if (p < .50 + n * .45 && n2 > .2) { const q = R(), pine = w.clamp((h - 25) / 90 + n * .7 - .2, .12, .85); plant(q < pine ? 'pine' : q < pine + (1 - pine) * .72 ? 'oak' : 'birch', x, z, .8 + R() * .65); if (R() < .3) { const a = x + 3, b = z + 2.6; if (clear(a, b, 1.5)) plant('bush', a, b, .5 + R() * .6, .9); } } else if (p > .965) plant('rock', x, z, .5 + R() * 1.4, .9, 1); else if (p > .87) plant('bush', x, z, .6 + R() * .7); }
    else if (m === w.VILLAGE && sl < .25) { if (p < .055 + n * .05) plant(R() < .62 ? 'oak' : 'birch', x, z, .75 + R() * .45, 1.06); else if (p > .95) plant('bush', x, z, .5 + R() * .5, 1.08); }
    else if (m === w.FARM && sl < .25) { if (p < .022 + (n > .68 ? .3 : 0)) plant(R() < .7 ? 'oak' : 'birch', x, z, .8 + R() * .5, 1.05); }
    else if (m === w.MOUNTAIN) { if (h < 330 && sl < .22 && p < (n2 > .5 ? .34 : .07)) plant('pine', x, z, .6 + R() * .5, .95); else if (p > .93 && sl < .4) plant('rock', x, z, .6 + R() ** 3 * 3.4, 1.05, 1); }
    else if (m === w.DESERT) { if (p < .055 && sl < .2) plant('cactus', x, z, .7 + R() * .8); else if (p > .975) { plant('rock', x, z, .5 + R() ** 2 * 2, 1, 1); } }
    else if (m === w.BEACH) { if (h > 2.2 && p < .16) plant('palm', x, z, .85 + R() * .45); else if (p > .985) plant('rock', x, z, .4 + R() * .7, 1.1, 1); }
  }
  // packed arrays: near models close to the camera, simple ones far away, only the visible part of the island
  for (const c of cells.values()) { c.m = c.m.map(a => new Float32Array(a)); c.c = c.c.map(a => new Float32Array(a)); c.s = new THREE.Sphere(new THREE.Vector3(c.x, c.y * .5, c.z), 150 + c.y * .5); }
  const [mat, dep] = leaves(U), list = [...cells.values()], sets = types.map((t, k) => { const [near, far] = MODELS[t](); return [near, far].map((g, i) => { const cap = Math.min(counts[k], i ? 1e6 : 6500) || 1, m = new THREE.InstancedMesh(g, mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = dep; m.castShadow = !i; m.receiveShadow = !i; m.frustumCulled = false; m.count = 0; group.add(m); return m; }); });
  // grass and flowers, planted around the camera by the graphics card
  const field = (n, tile, flower) => {
    const g = new THREE.InstancedBufferGeometry(), P = [], B = [], r = w.rng(flower ? 7 : 5);
    if (flower) { const st = .34; for (const q of [0, 1.57]) { const c = Math.cos(q) * .012, s = Math.sin(q) * .012; P.push(-c, 0, -s, c, 0, s, 0, st, 0); B.push(0, 0, 0); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = a + 1.0; P.push(0, st + .01, 0, Math.cos(b) * .1, st + .045, Math.sin(b) * .1, Math.cos(a) * .1, st + .045, Math.sin(a) * .1); B.push(2, 1, 1); } }
    else for (let i = 0; i < 7; i++) { const a = r() * 6.283, d = r() * .22, x = Math.cos(a * 3) * d, z = Math.sin(a * 3) * d, h = .26 + r() * .30, c = Math.cos(a) * .035, s = Math.sin(a) * .035, lx = Math.cos(a + 1.5) * .15, lz = Math.sin(a + 1.5) * .15; P.push(x - c, 0, z - s, x + c, 0, z + s, x + lx, h, z + lz); B.push(0, 0, 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('b', new THREE.Float32BufferAttribute(B, 1));
    const o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = r(); g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'grass' + flower; m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tH: { value: T.height }, tN: { value: T.normal }, tA: { value: T.z1 }, tB: { value: T.z2 }, tR: { value: T.road }, uT: U.time, uCam: U.focus });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
 attribute vec4 o; attribute float b; uniform sampler2D tN,tA,tB,tR; uniform vec3 uCam; uniform float uT; varying vec3 vCol; ${w.GLSL}`).replace('#include <begin_vertex>', `
 vec2 of=o.xy*${tile}.; vec2 p=floor((uCam.xz-of)/${tile}.+.5)*${tile}.+of; vec2 uv=((p-ORG)/${w.CELL}.+.5)/GRID; vec4 A=texture2D(tA,uv),B=texture2D(tB,uv); vec4 rr=texture2D(tR,(p-ORG)/vec2(${w.W.toFixed(1)},${w.L.toFixed(1)})); vec4 nt=texture2D(tN,uv);
 float y=landY(p), n1=fbm(p*.021); float dens=A.r*${flower ? '.75' : '1.1'}+A.g*${flower ? '.35' : '.6'}+A.a*(1.-smoothstep(120.,260.,y))*.7+B.r*${flower ? '.12' : '.22'}; vec2 nx=nt.xy*2.-1.; dens*=1.-smoothstep(.10,.22,dot(nx,nx));
 ${flower ? 'dens*=smoothstep(.45,.65,vn(p*.06+50.))*1.4;' : ''}
 float k=step(o.z,dens)*step(rr.r+rr.g,.16)*step(.9,y)*step(18.,nt.a*63.75); float d=distance(p,uCam.xz); k*=1.-smoothstep(${tile * .33 | 0}.,${tile * .49 | 0}.,d);
 float sz=k*(.7+o.w*.8); float an=o.w*40.; mat2 rot=mat2(cos(an),sin(an),-sin(an),cos(an)); vec3 transformed=position*sz; transformed.xz=rot*transformed.xz; float wv=sin(uT*1.8+p.x*.25+p.y*.18)+.5*sin(uT*3.7+p.x*.9); transformed.xz+=vec2(.05,.03)*wv*min(1.,position.y*3.)*sz; transformed+=vec3(p.x,y-.02,p.y);
 #define CC(r,g,b) (pow(vec3(r,g,b)/255.,vec3(2.2)))
 vec3 base=mix(CC(120.,174.,74.),CC(164.,204.,98.),smoothstep(.3,.7,n1)); base=mix(base,CC(82.,130.,56.),A.g); vec3 tip=mix(base*1.35,CC(206.,214.,110.),o.w*.4); vCol=mix(base*.8,tip,min(b,1.));
 ${flower ? 'float f=fract(o.w*7.3); vec3 pc=f<.25?CC(255.,238.,120.):f<.5?CC(255.,150.,180.):f<.7?CC(190.,150.,255.):f<.88?vec3(1.):CC(255.,110.,90.); vCol=b<.5?base*.8:b>1.5?CC(255.,214.,80.):pc;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', 'diffuseColor.rgb=vCol;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 nonPerturbedNormal=normal;'); };
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; group.add(me); return me;
  };
  const grass = field(26000, 96, 0), flowers = field(5200, 110, 1), F = new THREE.Frustum(), PM = new THREE.Matrix4(); let last = '', q = 1;
  return { group, counts, grass, set quality(v) { q = v; grass.geometry.instanceCount = 26000 * Math.min(1, v) | 0; flowers.geometry.instanceCount = 5200 * Math.min(1, v) | 0; last = ''; }, update(cam) {
    F.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const show = []; let id = '';
    list.forEach((c, i) => { const d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z, Math.max(0, cam.position.y - c.y - 40)); if (d > 230 && !F.intersectsSphere(c.s)) return; const n = d < 165 * q ? 0 : d < 700 * q ? 1 : 2; show.push([c, n]); id += i * 3 + n + ','; });
    if (id === last) return; last = id;
    sets.forEach((s, k) => { const n = [0, 0]; for (const [c, l] of show) { const m = c.m[k], cnt = m.length / 16; if (!cnt || (l === 2 && k > 3)) continue; let i = l ? 1 : 0; if (!i && n[0] + cnt > s[0].instanceMatrix.count) i = 1; s[i].instanceMatrix.array.set(m, n[i] * 16); s[i].instanceColor.array.set(c.c[k], n[i] * 3); n[i] += cnt; }
      s.forEach((m, i) => { m.count = n[i]; for (const [a, z] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n[i] * z); a.needsUpdate = n[i] > 0; } }); });
  } };
}
