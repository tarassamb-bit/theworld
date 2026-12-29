// Sea, lake, river and waterfall
import * as THREE from 'three';
import * as w from './world.js';
const FOG = `float fd=length(cameraPosition-vW); col=mix(col,uFog,1.-exp(-uFogD*uFogD*fd*fd));`;

export function makeWater(T, U) {
  const group = new THREE.Group(), D = w.D;
  const uni = () => ({ tH: { value: T.height }, uT: U.time, uSun: U.sun, uSunC: U.sunColor, uSky: U.zenith, uFog: U.fog, uFogD: U.fogD, uDay: U.day });
  const frag = flow => `precision highp float; varying vec3 vW; ${flow ? 'varying vec2 vF; varying float vS;' : ''} uniform float uT,uFogD,uDay; uniform vec3 uSun,uSunC,uSky,uFog; ${w.GLSL}
 vec2 gr(vec2 p,float t){ float e=.35; vec2 a=vec2(t*.55,t*.35),b=vec2(-t*.4,t*.6); float h=vn(p+a)+vn(p*1.9+b)*.5; return vec2(vn(p+vec2(e,0.)+a)+vn((p+vec2(e,0.))*1.9+b)*.5-h,vn(p+vec2(0.,e)+a)+vn((p+vec2(0.,e))*1.9+b)*.5-h)/e;}
 void main(){ vec2 p=vW.xz; float g=landY(p), dep=vW.y-g; ${flow ? 'if(dep<-.3) discard;' : 'if(dep<-.6) discard;'}
 float cd=length(cameraPosition-vW), far=smoothstep(120.,1600.,cd);
 ${flow ? 'vec2 g1=gr(vec2(vF.x*.7,vF.y*.35-uT*(1.1+vS*3.)),uT*.4)*.8;' : 'vec2 g1=gr(p*.22,uT)*.5*(1.-far)+gr(p*.045,uT*.35)*.42*(1.-far*.75)+gr(p*1.1,uT*1.3)*.22*(1.-smoothstep(20.,120.,cd));'}
 vec3 n=normalize(vec3(-g1.x*.22,1.,-g1.y*.22)), v=normalize(cameraPosition-vW);
 bool under=!gl_FrontFacing; if(under) n=-n;
 vec3 sh=vec3(.075,.36,.34), md=vec3(.012,.155,.21), dp=vec3(.006,.050,.105);
 vec3 col=mix(sh,md,smoothstep(.3,7.,dep)); col=mix(col,dp,smoothstep(6.,34.,dep)); ${flow ? 'col=mix(vec3(.075,.21,.18),vec3(.02,.11,.11),smoothstep(.2,2.,dep));' : ''}
 col*=.07+.93*uDay; float fr=pow(1.-max(0.,dot(n,v)),4.); fr=.025+.72*fr;
 vec3 r=reflect(-v,n); vec3 sky=mix(uFog,uSky,smoothstep(-.04,.30,abs(r.y))); col=mix(col,sky,fr);
 float sp=pow(max(0.,dot(normalize(uSun+v),n)),mix(420.,130.,far)); col+=uSunC*sp*1.6;
 float fo=0.; ${flow
      ? 'float st=vn(vec2(vF.x*1.6,vF.y*.45-uT*(1.6+vS*5.))); st=st*.6+vn(vec2(vF.x*4.6,vF.y*1.5-uT*(2.6+vS*7.)))*.4; fo=smoothstep(.60-vS*.7,.86-vS*.7,st)*clamp(.10+vS*4.,0.,.85); fo=max(fo,(1.-smoothstep(.0,.7,dep+vn(p*1.1+uT)*.35))*.7);'
      : 'float w1=sin(dep*2.6+uT*.9+vn(p*.09)*7.)*.5+.5; fo=.7*(1.-smoothstep(.0,1.7,dep))*smoothstep(.66,1.0,w1*.7+vn(p*.55+uT*.2)*.5); fo=max(fo,1.-smoothstep(.05,.5,dep+(vn(p*.7+uT*.3)-.5)*.7)); fo=max(fo,smoothstep(.80,.93,vn(p*.16+uT*.09)*vn(p*.5-uT*.12)*1.5)*.18*(1.-far)*smoothstep(8.,20.,dep));'}
 col=mix(col,vec3(.93,.98,1.)*(.12+.88*uDay),clamp(fo,0.,1.)*.9);
 float al=mix(.42,.97,smoothstep(0.,6.5,dep)); al=max(max(al,fo),fr); if(under) al=.8;
 ${FOG} gl_FragColor=vec4(col,al*smoothstep(-.02,.22,dep));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`;
  // sea: rings that follow the camera
  const ring = new THREE.RingGeometry(.5, 1, 96, 60); { const p = ring.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = Math.max(0, (r - .5) * 2), R = 3 + 15000 * k ** 3.2; p.setXYZ(i, x / r * (k > .001 ? R : 0), 0, y / r * (k > .001 ? R : 0)); } const a = ring.index.array; for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; }
  const seaM = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: uni(), fragmentShader: frag(false), vertexShader: `varying vec3 vW; uniform float uT; void main(){ vec4 q=modelMatrix*vec4(position,1.); float a=.16*(1.-smoothstep(100.,500.,length(position.xz))); q.y+=a*(sin(q.x*.21+uT*1.1)+sin(q.z*.17-uT*.9)-.6); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }` });
  const sea = new THREE.Mesh(ring, seaM); sea.frustumCulled = false; sea.renderOrder = 1; group.add(sea);
  const still = (pts, y) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const m = new THREE.Mesh(g, seaM); m.renderOrder = 1; group.add(m); return m; };
  const c = D.lake.c, sh = []; for (let i = 0; i < D.lake.shore.length; i += 2) sh.push([c[0] + (D.lake.shore[i] - c[0]) * 1.05, c[1] + (D.lake.shore[i + 1] - c[1]) * 1.05]); still(sh, D.lake.y);
  still([...Array(28)].map((_, i) => [w.POOL.x + Math.cos(i / 28 * 6.2832) * w.POOL.r, w.POOL.z + Math.sin(i / 28 * 6.2832) * w.POOL.r]), D.fall.bottom - .05);
  // ribbons: outlet of the lake and the river
  const flowM = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: uni(), fragmentShader: frag(true), vertexShader: `attribute vec3 flow; varying vec3 vW; varying vec2 vF; varying float vS; void main(){ vF=flow.xy; vS=flow.z; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}` });
  const ribbon = (pts, hw) => { const P = [], F = [], I = []; let len = 0; const M = 6;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1]); const s = w.clamp((a[2] - b[2]) / l, 0, .35);
      for (let k = 0; k <= M; k++) { const o = (k / M * 2 - 1) * hw; P.push(p[0] - dz / l * o, p[2], p[1] + dx / l * o); F.push(o, len, s); if (i && k) { const q = i * (M + 1) + k; I.push(q, q - 1, q - M - 1, q - M - 1, q - 1, q - M - 2); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); const m = new THREE.Mesh(g, flowM); m.renderOrder = 2; group.add(m); };
  const rv = []; for (let i = 0; i < D.river.length; i += 3) rv.push([D.river[i], D.river[i + 1], D.river[i + 2] + .06]); ribbon(rv.slice(1), 13);
  const [lx, lz] = D.fall.lip, { dx, dz } = w.POOL; ribbon([-46, -32, -18, -8, -1, 3].map(t => [lx + dx * t, lz + dz * t, D.lake.y + .06 - w.smooth(-6, 3, t) * .5]), 9);
  // the fall itself: three curved sheets
  const top = D.lake.y - .3, bot = D.fall.bottom, fg = new THREE.PlaneGeometry(1, 1, 14, 30), fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uni(), vertexShader: `varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vW; uniform float uT,uFogD,uDay; uniform vec3 uFog; ${w.GLSL}
 void main(){ float d=1.-vU.y, s=vn(vec2(vU.x*26.,d*7./(.35+d*.65)-uT*2.6))*.6+vn(vec2(vU.x*60.,d*11.-uT*4.4))*.4; float e=smoothstep(0.,.12+d*.1,vU.x)*smoothstep(0.,.12+d*.1,1.-vU.x);
 vec3 col=mix(vec3(.30,.68,.80),vec3(.95,.99,1.),smoothstep(.3,.62,s+d*.25))*(.10+.95*uDay); float a=e*smoothstep(.12,.50,s+.22-d*.10)*(1.-smoothstep(.93,1.,d)*.6); ${FOG} gl_FragColor=vec4(col,a*.95);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` });
  for (let k = 0; k < 3; k++) { const g = fg.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), d = .5 - p.getY(i), y = Math.max(bot - 1, top - d * (top - bot + 1)), out = 2 + k * 1.3 + Math.sqrt(d) * (17 + k * 3), sd = u * (15 + d * 7 + k * 3), sw = Math.cos(u * 3) * (1 + d * 3); p.setXYZ(i, lx + dx * (out + sw) - dz * sd, y, lz + dz * (out + sw) + dx * sd); } const m = new THREE.Mesh(g, fm); m.frustumCulled = false; m.renderOrder = 3; group.add(m); }
  // mist
  const nM = 130, mp = new Float32Array(nM * 3), ms = new Float32Array(nM), R = w.rng(4); for (let i = 0; i < nM; i++) { mp[i * 3] = w.POOL.x - dx * 6 + (R() - .5) * 26; mp[i * 3 + 1] = bot; mp[i * 3 + 2] = w.POOL.z - dz * 6 + (R() - .5) * 26; ms[i] = R(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('s', new THREE.BufferAttribute(ms, 1));
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.time, uDay: U.day, uPx: U.px }, vertexShader: `attribute float s; uniform float uT,uPx; varying float a; void main(){ float t=fract(uT*.16+s*7.3); vec3 p=position; p.y+=t*(9.+s*16.); p.xz+=(s-.5)*t*18.; a=sin(t*3.14)*.24; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(280.,uPx*(5.+t*11.)/max(1.,-v.z)); }`, fragmentShader: `varying float a; uniform float uDay; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.95,.98,1.)*(.1+.9*uDay),a*pow(max(0.,1.-d),1.5)); }` })); mist.frustumCulled = false; mist.renderOrder = 4; group.add(mist);
  return { group, update(c) { sea.position.set(c.x, 0, c.z); } };
}
