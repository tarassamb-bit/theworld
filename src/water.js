// Sea, lake, river and waterfall
import * as THREE from 'three';
import * as w from './world.js';
import { HAZE } from './post.js';
import { SKYC } from './sky.js';
const HEAD = `precision highp float; varying vec3 vW; uniform sampler2D tC,tD; uniform mat4 uIP,uIV,uV,uP; uniform vec2 uRes; uniform float uT,uDay,uSSR; ${HAZE} ${SKYC} ${w.GLSL}
 vec3 vpos(vec2 uv,float z){ vec4 p=uIP*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }`;

export function makeWater(T, U, V) { // V: the finished picture of everything else, to look through and to mirror
  const group = new THREE.Scene(), D = w.D, ssr = { value: 1 };
  const uni = () => ({ ...V, tH: { value: T.height }, uT: U.time, uDay: U.day, uSSR: ssr, uSunL: U.sunColor, uL: U.sun });
  const frag = flow => `${HEAD} ${flow ? 'varying vec2 vF; varying float vS;' : ''} uniform vec3 uSunL,uL;
 vec2 gr(vec2 p,float t){ float e=.35; vec2 a=vec2(t*.55,t*.35),b=vec2(-t*.4,t*.6); float h=vn(p+a)+vn(p*1.9+b)*.5; return vec2(vn(p+vec2(e,0.)+a)+vn((p+vec2(e,0.))*1.9+b)*.5-h,vn(p+vec2(0.,e)+a)+vn((p+vec2(0.,e))*1.9+b)*.5-h)/e;}
 float caus(vec2 p,float t){ float a=vn(p+vec2(t*.5,t*.3)), b=vn(p*1.3-vec2(t*.4,-t*.45)+7.); return pow(1.-abs(a-b),9.); }
 void main(){ vec2 uv=gl_FragCoord.xy/uRes; float sz=texture2D(tD,uv).r; if(sz<gl_FragCoord.z-1e-7) discard; vec2 p=vW.xz; float dep=vW.y-landY(p); vec3 V0=cameraPosition-vW; float cd=length(V0); vec3 v=V0/cd; float far=smoothstep(90.,1400.,cd);
 ${flow ? 'float salt=1.-smoothstep(.12,2.4,vW.y); vec2 g1=mix(gr(vec2(vF.x*.7,vF.y*.35-uT*(1.1+vS*3.)),uT*.4)*(.45+vS*2.),gr(p*.20,uT)*.42*(1.-far)+gr(p*.045,uT*.35)*.40*(1.-far*.7)+gr(p*1.05,uT*1.3)*.24*(1.-smoothstep(15.,90.,cd)),salt);' : 'vec2 g1=gr(p*.20,uT)*.42*(1.-far)+gr(p*.045,uT*.35)*.40*(1.-far*.7)+gr(p*1.05,uT*1.3)*.24*(1.-smoothstep(15.,90.,cd));'}
 g1*=mix(1.,.42,step(1.,vW.y)); bool under=!gl_FrontFacing; vec3 n=normalize(vec3(-g1.x*.30,1.,-g1.y*.30)); if(under) n=-n;
 // what lies under the surface
 float vz=-(uV*vec4(vW,1.)).z; vec2 ru=uv+(uV*vec4(n.x,0.,n.z,0.)).xy*vec2(.9,1.2)*min(1.,dep*.7)/(1.+vz*.10)*.55; float rz=texture2D(tD,ru).r; if(rz<gl_FragCoord.z||ru.x<.002||ru.x>.998||ru.y<.002||ru.y>.998){ ru=uv; rz=sz; }
 vec3 Fl=(uIV*vec4(vpos(ru,rz),1.)).xyz; float t=min(distance(Fl,vW),400.), fd=max(0.,vW.y-Fl.y); vec3 bed=texture2D(tC,ru).rgb; if(under) t=2.;
 bed*=1.+caus(Fl.xz*.55,uT*1.4)*1.1*uDay*smoothstep(9.,.4,fd)*smoothstep(.05,.5,fd)*(1.-smoothstep(60.,160.,cd));
 vec3 dpC=${flow ? 'mix(vec3(.012,.16,.19),mix(vec3(.018,.30,.33),vec3(.004,.070,.155),smoothstep(1.5,22.,fd)),salt)' : 'mix(vec3(.018,.30,.33),vec3(.004,.070,.155),smoothstep(1.5,22.,fd))'}*(.05+.95*uDay)*(uSunL*.55+.45); vec3 col=bed*exp(-t*${flow ? 'mix(vec3(.55,.17,.16),vec3(.34,.055,.05),salt)' : 'vec3(.34,.055,.05)'})+dpC*(1.-exp(-t*.16));
 // the mirror: walk along the reflected ray through the picture, else show the sky
 float fr=pow(1.-max(0.,dot(n,v)),5.); fr=.02+.98*fr*(1.-.25*far); vec3 r=reflect(-v,n); if(!under) r.y=abs(r.y); vec3 re=skyC(r,uT);
 if(uSSR>.5&&!under&&fr>.04){ vec3 o=(uV*vec4(vW,1.)).xyz, d=(uV*vec4(r,0.)).xyz; float s=.4+cd*.012, pt=0., tt=s*(.6+.6*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))); vec2 h=vec2(-1.);
  for(int i=0;i<22;i++){ vec3 q=o+d*tt; if(q.z>-.3) break; vec4 c=uP*vec4(q,1.); vec2 k=c.xy/c.w*.5+.5; if(k.y<0.||k.y>1.||abs(k.x-.5)>.8) break; k.x=clamp(k.x,.002,.998); float z=vpos(k,texture2D(tD,k).r).z; if(z>q.z&&z<-.5){ if(z-q.z<(tt-pt)*2.5+1.){ float a=pt,b=tt; for(int j=0;j<5;j++){ float m=(a+b)*.5; vec3 e=o+d*m; vec4 f=uP*vec4(e,1.); k=f.xy/f.w*.5+.5; k.x=clamp(k.x,.002,.998); if(vpos(k,texture2D(tD,k).r).z>e.z) b=m; else a=m; } h=k; } break; } pt=tt; tt+=s; s*=1.33; }
  if(h.x>=0.&&texture2D(tD,h).r<.99999){ vec2 e=vec2(1.,smoothstep(0.,.09,h.y)*smoothstep(0.,.09,1.-h.y)); vec3 hc=texture2D(tC,h).rgb; re=mix(re,haze(hc,cameraPosition,(uIV*vec4(vpos(h,texture2D(tD,h).r),1.)).xyz),e.x*e.y); } }
 col=mix(col,re,fr); vec3 hv=normalize(uL+v); float sp=pow(max(0.,dot(hv,n)),mix(700.,160.,far)); col+=uSunL*sp*mix(7.,2.2,far);
 float fo=0.; ${flow
      ? 'float st=vn(vec2(vF.x*1.6,vF.y*.45-uT*(1.6+vS*5.))); st=st*.6+vn(vec2(vF.x*4.6,vF.y*1.5-uT*(2.6+vS*7.)))*.4; fo=smoothstep(.64-vS*.55,.88-vS*.55,st)*clamp(.04+vS*3.2,0.,.75); fo=max(fo,(1.-smoothstep(.0,.6,dep+vn(p*1.1+uT)*.35))*.6); fo*=1.-salt*.7;'
      : 'float w1=sin(dep*2.6+uT*.9+vn(p*.09)*7.)*.5+.5, la=vn(p*1.7+uT*.25)*.6+vn(p*4.1-uT*.3)*.4; fo=(1.-smoothstep(.0,1.9,dep))*smoothstep(.55,.95,w1*.62+la*.55); fo=max(fo,(1.-smoothstep(.03,.45,dep+(la-.5)*.5))); fo=max(fo,smoothstep(.80,.93,vn(p*.16+uT*.09)*vn(p*.5-uT*.12)*1.5)*.16*(1.-far)*smoothstep(8.,20.,dep));'}
 col=mix(col,(uSunL*.75+uFog*.35)*(.12+.88*uDay),clamp(fo,0.,1.)*.88); if(under) col=mix(col,dpC*1.6,.5);
 gl_FragColor=vec4(haze(col,cameraPosition,vW),1.); }`;
  // sea: rings that follow the camera
  const ring = new THREE.RingGeometry(.5, 1, 96, 60); { const p = ring.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), k = Math.max(0, (r - .5) * 2), R = 3 + 15000 * k ** 3.2; p.setXYZ(i, x / r * (k > .001 ? R : 0), 0, y / r * (k > .001 ? R : 0)); } const a = ring.index.array; for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; }
  const seaM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uni(), fragmentShader: frag(false), vertexShader: `varying vec3 vW; uniform float uT; void main(){ vec4 q=modelMatrix*vec4(position,1.); float a=.16*(1.-smoothstep(100.,500.,length(position.xz))); q.y+=a*(sin(q.x*.21+uT*1.1)+sin(q.z*.17-uT*.9)-.6); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }` });
  const sea = new THREE.Mesh(ring, seaM); sea.frustumCulled = false; sea.renderOrder = 1; group.add(sea);
  const still = (pts, y) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); const m = new THREE.Mesh(g, seaM); m.renderOrder = 1; group.add(m); return m; };
  const c = D.lake.c, sh = []; for (let i = 0; i < D.lake.shore.length; i += 2) sh.push([c[0] + (D.lake.shore[i] - c[0]) * 1.05, c[1] + (D.lake.shore[i + 1] - c[1]) * 1.05]); still(sh, D.lake.y);
  still([...Array(28)].map((_, i) => [w.POOL.x + Math.cos(i / 28 * 6.2832) * w.POOL.r, w.POOL.z + Math.sin(i / 28 * 6.2832) * w.POOL.r]), D.fall.bottom - .05);
  // ribbons: outlet of the lake and the river
  const flowM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: uni(), fragmentShader: frag(true), vertexShader: `attribute vec3 flow; varying vec3 vW; varying vec2 vF; varying float vS; void main(){ vF=flow.xy; vS=flow.z; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}` });
  const ribbon = (pts, wd) => { const P = [], F = [], I = []; let len = 0; const M = 10;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const hw = wd(i); if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1]); const s = w.clamp((a[2] - b[2]) / l, 0, .35);
      for (let k = 0; k <= M; k++) { const o = (k / M * 2 - 1) * hw; P.push(p[0] - dz / l * o, p[2], p[1] + dx / l * o); F.push(o, len, s); if (i && k) { const q = i * (M + 1) + k; I.push(q, q - 1, q - M - 1, q - M - 1, q - 1, q - M - 2); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); const m = new THREE.Mesh(g, flowM); m.renderOrder = 2; group.add(m); };
  const rv = []; for (let i = 0; i < D.river.length; i += 3) rv.push([D.river[i], D.river[i + 1], D.river[i + 2] + .06]); ribbon(rv.slice(1), i => D.wide[i + 1] + 4.6);
  const [lx, lz] = D.fall.lip, { dx, dz } = w.POOL; ribbon([-46, -32, -18, -8, -1, 3].map(t => [lx + dx * t, lz + dz * t, D.lake.y + .06 - w.smooth(-6, 3, t) * .5]), () => 14);
  // the fall itself: three curved sheets
  const top = D.lake.y - .3, bot = D.fall.bottom, fg = new THREE.PlaneGeometry(1, 1, 14, 30), fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uni(), vertexShader: `varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `${HEAD} varying vec2 vU;
 void main(){ if(texture2D(tD,gl_FragCoord.xy/uRes).r<gl_FragCoord.z) discard; float d=1.-vU.y, s=vn(vec2(vU.x*26.,d*7./(.35+d*.65)-uT*2.6))*.6+vn(vec2(vU.x*60.,d*11.-uT*4.4))*.4; float e=smoothstep(0.,.12+d*.1,vU.x)*smoothstep(0.,.12+d*.1,1.-vU.x);
 vec3 col=mix(vec3(.16,.42,.52),vec3(1.),smoothstep(.3,.62,s+d*.25))*(uSunC*.62+uFog*.35)*(.10+.90*uDay); float a=e*smoothstep(.12,.50,s+.22-d*.10)*(1.-smoothstep(.93,1.,d)*.6); gl_FragColor=vec4(haze(col,cameraPosition,vW),a*.95); }` });
  for (let k = 0; k < 3; k++) { const g = fg.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), d = .5 - p.getY(i), y = Math.max(bot - 1, top - d * (top - bot + 1)), out = 2 + k * 1.3 + Math.sqrt(d) * (17 + k * 3), sd = u * (25 + d * 9 + k * 3), sw = Math.cos(u * 3) * (1 + d * 3); p.setXYZ(i, lx + dx * (out + sw) - dz * sd, y, lz + dz * (out + sw) + dx * sd); } const m = new THREE.Mesh(g, fm); m.frustumCulled = false; m.renderOrder = 3; group.add(m); }
  // mist
  const nM = 130, mp = new Float32Array(nM * 3), ms = new Float32Array(nM), R = w.rng(4); for (let i = 0; i < nM; i++) { mp[i * 3] = w.POOL.x - dx * 8 + (R() - .5) * 40; mp[i * 3 + 1] = bot; mp[i * 3 + 2] = w.POOL.z - dz * 8 + (R() - .5) * 40; ms[i] = R(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('s', new THREE.BufferAttribute(ms, 1));
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...V, uT: U.time, uDay: U.day, uPx: U.px }, vertexShader: `attribute float s; uniform float uT,uPx; varying float a; void main(){ float t=fract(uT*.16+s*7.3); vec3 p=position; p.y+=t*(9.+s*16.); p.xz+=(s-.5)*t*18.; a=sin(t*3.14)*.24; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(280.,uPx*(5.+t*11.)/max(1.,-v.z)); }`, fragmentShader: `varying float a; uniform float uDay; uniform sampler2D tD; uniform vec2 uRes; void main(){ if(texture2D(tD,gl_FragCoord.xy/uRes).r<gl_FragCoord.z) discard; float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.95,.98,1.)*(.1+.9*uDay),a*pow(max(0.,1.-d),1.5)); }` })); mist.frustumCulled = false; mist.renderOrder = 4; group.add(mist);
  return { group, ssr, update(c) { sea.position.set(c.x, 0, c.z); } };
}
