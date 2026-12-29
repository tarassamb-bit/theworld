// Terrain mesh with levels of detail, and its ground shader
import * as THREE from 'three';
import * as w from './world.js';
const { NX, NZ, CELL, X0, Z0, H, GLSL } = w;
const N = 64;

export function makeLand(T, U) {
  const group = new THREE.Group(), H = w.H, chunks = [], idx = {};
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tH: { value: T.height }, tN: { value: T.normal }, tA: { value: T.z1 }, tB: { value: T.z2 }, tR: { value: T.road }, uT: U.time, uNight: U.night });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform sampler2D tN,tA,tB,tR; uniform float uT,uNight; ${GLSL}
#define C(r,g,b) (pow(vec3(r,g,b)/255.,vec3(2.2)))
vec3 gN; `).replace('#include <color_fragment>', `
 vec2 p=vW.xz; float dist=distance(cameraPosition,vW), nearF=1.-smoothstep(60.,420.,dist);
 vec2 uv=((p-ORG)/${CELL}.+.5)/GRID; vec4 nt=texture2D(tN,uv); vec2 nx=nt.xy*2.-1.; vec3 sn=normalize(vec3(nx.x,sqrt(max(.02,1.-dot(nx,nx))),nx.y));
 vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); if(fn.y<0.) fn=-fn; gN=normalize(mix(sn,fn,.45*nearF));
 float n1=fbm(p*.021), n2=vn(p*.13), n3=mix(.5,vn(p*.9),nearF), slope=1.-sn.y;
 vec2 wuv=uv+(vec2(vn(p*.045),vn(p*.045+40.))-.5)*vec2(26.,26.)/${CELL}./GRID;
 vec4 a=texture2D(tA,wuv), b=texture2D(tB,wuv);
 a=pow(a,vec4(2.5))+1e-4; b.xy=pow(b.xy,vec2(2.5)); float sum=dot(a,vec4(1.))+b.x+b.y;
 // each kind of ground
 vec3 lawn=mix(C(132.,184.,84.),C(172.,208.,106.),smoothstep(.3,.7,n1)); lawn=mix(lawn,C(208.,216.,126.),smoothstep(.62,.85,n2)*.35);
 vec3 wood=mix(C(74.,122.,54.),C(108.,152.,66.),n1); wood=mix(wood,C(126.,104.,62.),smoothstep(.55,.8,n2)*.4);
 float dn=sin(p.x*.5+p.y*.9+vn(p*.05)*14.)*.5+.5; vec3 dune=mix(C(226.,176.,104.),C(246.,208.,140.),n1*.7+dn*.3*nearF+.1);
 dune=mix(dune,C(196.,118.,74.),smoothstep(.18,.42,slope)); if(slope>.2) dune=mix(dune,C(222.,150.,98.),smoothstep(.35,.65,sin(vW.y*1.15+n2*2.)*.5+.5)*smoothstep(.2,.4,slope));
 // farm parcels, each with its own crop and rows
 vec2 q=mat2(.92,.39,-.39,.92)*p+(vn(p*.008)-.5)*30.; vec2 cs=vec2(74.,52.); float ro=floor(q.y/cs.y); q.x+=h21(vec2(ro,3.))*60.; vec2 id=vec2(floor(q.x/cs.x),ro), lq=fract(q/cs)*cs; float ph=h21(id+.5);
 float edge=min(min(lq.x,cs.x-lq.x),min(lq.y,cs.y-lq.y)); float rows=ph>.5?lq.y:lq.x; rows=sin(rows*3.14159*.8)*.5+.5; rows=mix(.5,rows,1.-smoothstep(90.,260.,dist));
 vec3 crop=ph<.22?mix(C(214.,176.,74.),C(240.,208.,104.),rows):ph<.42?mix(C(96.,148.,56.),C(150.,192.,82.),rows):ph<.56?mix(C(122.,92.,58.),C(158.,122.,78.),rows):ph<.68?mix(C(92.,130.,64.),C(166.,130.,204.),rows):ph<.82?mix(C(120.,168.,64.),C(236.,206.,70.),rows*.8):lawn;
 vec3 farm=mix(lawn*.92,crop,smoothstep(1.2,2.4,edge+n3)*(1.-smoothstep(.05,.11,slope)));
 float hd=p.x*.7+p.y*.7; float strat=sin(vW.y*.21+n1*11.+vn(p*.03)*5.)*.5+.5; float gr=mix(.5,vn(vec2(hd*.35,vW.y*.5))*.6+vn(vec2(hd*1.4,vW.y*1.9))*.4,1.-smoothstep(150.,900.,dist)); strat=mix(gr,strat,.28); vec3 rock=mix(C(122.,112.,122.),C(168.,156.,158.),n1*.6+strat*.4); rock=mix(rock,C(96.,88.,104.),smoothstep(.6,.3,gr)*.55);
 vec3 alp=mix(C(116.,150.,80.),C(150.,168.,98.),n1); vec3 hill=mix(alp,rock,smoothstep(.10,.24,slope+(n2-.5)*.12+smoothstep(150.,330.,vW.y)*.12));
 vec3 sand=mix(C(238.,214.,160.),C(250.,232.,188.),n1*.6+n3*.4); sand=mix(C(196.,166.,118.),sand,smoothstep(.15,1.3,vW.y+n2*.5));
 vec3 col=(lawn*a.r+wood*a.g+dune*a.b+hill*a.a+farm*b.x+sand*b.y)/sum;
 // steep ground is always bare rock; the sea cliffs are warmer
 vec3 cl=mix(C(166.,134.,112.),C(212.,182.,150.),strat*.7+n2*.3); cl=mix(cl,rock,smoothstep(70.,170.,vW.y)); col=mix(col,cl,smoothstep(.24,.36,slope+(n2-.5)*.1)*(1.-a.b/sum));
 col=mix(col,mix(sand,rock,.35),(1.-smoothstep(.9,3.2,vW.y+n2*1.4))*(1.-b.y/sum)*smoothstep(14.,24.,nt.a*63.75));
 float snow=smoothstep(395.,450.,vW.y+(n1-.5)*150.+(n2-.5)*40.)*(1.-smoothstep(.34,.52,slope)); col=mix(col,C(240.,246.,255.),snow);
 // roads and paved squares
 vec2 ruv=(p-ORG)/vec2(${w.W.toFixed(1)},${w.L.toFixed(1)}); vec4 r=texture2D(tR,ruv); float rd=smoothstep(.40,.60,r.r+(n3-.5)*.22+(n2-.5)*.08);
 vec3 dirt=mix(C(176.,134.,88.),C(206.,166.,114.),n2*.6+n3*.4); dirt=mix(dirt,C(150.,160.,84.),smoothstep(.93,1.,r.r)*smoothstep(.45,.7,n3)*.45); col=mix(col,dirt,rd*.94);
 float pv=smoothstep(.4,.55,r.g); if(pv>0.){ vec2 t=p*.9; t.x+=floor(t.y)*.5; vec2 ft=fract(t); float gr=step(.06,ft.x)*step(.06,ft.y); vec3 st=mix(C(214.,198.,172.),C(236.,224.,202.),h21(floor(t))); col=mix(col,mix(st*.72,st,mix(.85,gr,nearF)),pv);}
 // river stones, sea floor
 float rv=1.-smoothstep(10.,17.,nt.a*63.75+n2*4.); col=mix(col,mix(C(128.,122.,112.),C(184.,174.,152.),step(.5,vn(p*1.6))),rv*step(.1,vW.y));
 if(vW.y<.1){ vec3 bed=mix(C(222.,204.,154.),C(96.,140.,120.),smoothstep(.5,.72,fbm(p*.03+9.))*smoothstep(-1.,-5.,vW.y)); col=mix(col,bed,smoothstep(.1,-1.,vW.y)); col*=mix(1.,.45,smoothstep(-4.,-30.,vW.y)); }
 col*=mix(.94,1.05,n3)*mix(.70,1.08,smoothstep(.4,.95,nt.b));
 diffuseColor.rgb=col;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;');
  };
  function index(st) {                                      // grid + a skirt that hides cracks between levels
    if (idx[st]) return idx[st]; const m = N / st, r = m + 1, a = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = j * r + i; a.push(k, k + r, k + 1, k + 1, k + r, k + r + 1); }
    const s = r * r, e = []; for (let i = 0; i < m; i++) e.push(i); for (let j = 0; j < m; j++) e.push(j * r + m); for (let i = m; i > 0; i--) e.push(m * r + i); for (let j = m; j > 0; j--) e.push(j * r);
    e.forEach((k, i) => { const n = (i + 1) % e.length; a.push(k, e[n], s + i, e[n], s + n, s + i); }); idx.e = idx.e || {}; idx.e[st] = e; return idx[st] = new THREE.BufferAttribute(new Uint16Array(a), 1);
  }
  function geo(ci, cj, st) {
    const m = N / st, r = m + 1, ix = index(st), e = idx.e[st], P = new Float32Array((r * r + e.length) * 3), Nn = new Float32Array(P.length); let lo = 1e9, hi = -1e9;
    for (let j = 0, k = 0; j < r; j++) for (let i = 0; i < r; i++, k += 3) { const gi = Math.min(NX - 1, ci * N + i * st), gj = Math.min(NZ - 1, cj * N + j * st), y = H[gj * NX + gi]; P[k] = X0 + gi * CELL; P[k + 1] = y; P[k + 2] = Z0 + gj * CELL; Nn[k + 1] = 1; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    e.forEach((k, i) => { const o = (r * r + i) * 3; P[o] = P[k * 3]; P[o + 1] = P[k * 3 + 1] - 5 * st; P[o + 2] = P[k * 3 + 2]; Nn[o + 1] = 1; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setIndex(ix); g.computeBoundingSphere(); return [g, lo, hi];
  }
  for (let j = 0; j < Math.ceil((NZ - 1) / N); j++) for (let i = 0; i < (NX - 1) / N; i++) {
    const [g, , hi] = geo(i, j, 8); if (hi < -40) continue;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); chunks.push({ m, i, j, x: X0 + (i + .5) * N * CELL, z: Z0 + (j + .5) * N * CELL, lod: { 8: g }, cur: 8 });
  }
  let q = 1;
  return { group, set quality(v) { q = v; }, update(c, now) {
    let made = 0;
    for (const k of chunks) {
      const d = Math.max(0, Math.hypot(c.x - k.x, c.z - k.z) - 270) + Math.max(0, c.y - 250) * .6, st = d < 330 * q ? 1 : d < 1100 * q ? 2 : d < 2600 * q ? 4 : 8;
      if (st === k.cur) continue;
      if (!k.lod[st]) { if (!now && made > 1) continue; made++; k.lod[st] = geo(k.i, k.j, st)[0]; }
      k.m.geometry = k.lod[st]; k.cur = st; k.m.castShadow = st === 1;
    }
  } };
}
