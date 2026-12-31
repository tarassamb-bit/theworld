// Terrain mesh with levels of detail, and its ground shader
import * as THREE from 'three';
import * as w from './world.js';
const { NX, NZ, CELL, X0, Z0, GLSL } = w;
const N = 64;

export function makeLand(T, U, art) {
  const group = new THREE.Group(), H = w.H, chunks = [], idx = {};
  const mat = new THREE.MeshLambertMaterial(), mine = w.mine;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tH: { value: T.height }, tN: { value: T.normal }, tA: { value: T.z1 }, tB: { value: T.z2 }, tR: { value: T.road }, uP: { value: new THREE.Vector3(...w.plazas[0]) }, tC: { value: T.cover }, tG: { value: art.ground }, tGN: { value: art.groundN }, uT: U.time, uNight: U.night });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform sampler2D tN,tA,tB,tR,tC; uniform highp sampler2DArray tG,tGN; uniform float uT,uNight; uniform vec3 uP; ${GLSL}
#define C(r,g,b) (pow(vec3(r,g,b)/255.,vec3(2.2)))
vec3 gN; vec3 aC; vec2 aN; float aS;
// one kind of ground: two sizes of the same photo so no repeat shows, blended by how high its bumps are
void lay(float l,float w,vec2 uv,vec2 dx,vec2 dy,float s,vec3 tint,float nf){ if(w<.02) return; vec2 u=uv*s, v=mat2(.8,.6,-.6,.8)*uv*s*.21+.37; vec3 c=textureGrad(tG,vec3(v,l),dx*s*.21,dy*s*.21).rgb; vec3 n=vec3(.5,.5,.5); if(nf>.02){ c=mix(c,textureGrad(tG,vec3(u,l),dx*s,dy*s).rgb,.62*nf); n=mix(n,textureGrad(tGN,vec3(u,l),dx*s,dy*s).rgb,nf); } float k=w*w*(.25+n.z*1.5); aC+=c*tint*k; aN+=(n.xy*2.-1.)*k; aS+=k; }
vec3 rockSide(float l,vec3 q,vec3 dx,vec3 dy,vec3 bw,float s,out vec3 nn){ vec3 c=vec3(0.); nn=vec3(0.); vec3 t;
 if(bw.x>.05){ vec3 u=vec3(q.zy*s,l); vec2 a=dx.zy*s,b=dy.zy*s; c+=textureGrad(tG,u,a,b).rgb*bw.x; t=textureGrad(tGN,u,a,b).rgb*2.-1.; nn+=vec3(0.,t.y,t.x)*bw.x; }
 if(bw.z>.05){ vec3 u=vec3(q.xy*s,l); vec2 a=dx.xy*s,b=dy.xy*s; c+=textureGrad(tG,u,a,b).rgb*bw.z; t=textureGrad(tGN,u,a,b).rgb*2.-1.; nn+=vec3(t.x,t.y,0.)*bw.z; }
 if(bw.y>.05){ vec3 u=vec3(q.xz*s,l); vec2 a=dx.xz*s,b=dy.xz*s; c+=textureGrad(tG,u,a,b).rgb*bw.y; t=textureGrad(tGN,u,a,b).rgb*2.-1.; nn+=vec3(t.x,0.,t.y)*bw.y; }
 return c; }`).replace('#include <color_fragment>', `
 vec2 p=vW.xz; vec3 Dx=dFdx(vW), Dy=dFdy(vW); vec2 dx=Dx.xz, dy=Dy.xz; float dist=distance(cameraPosition,vW), nearF=1.-smoothstep(70.,380.,dist);
 // Cut the entrance only where the terrain intersects the tunnel lining.
 vec2 mouth=p-vec2(${mine.x},${mine.z});
 vec2 axis=vec2(${Math.sin(mine.yaw)},${Math.cos(mine.yaw)});
 float tunnel=-dot(mouth,axis);
 if(tunnel>0. && tunnel<32. && abs(dot(mouth,vec2(axis.y,-axis.x)))<3.52 && vW.y<${mine.y+5.8}) discard;
 vec2 uv=((p-ORG)/${CELL}.+.5)/GRID; vec4 nt=texture2D(tN,uv); vec2 nx=nt.xy*2.-1.; vec3 sn=normalize(vec3(nx.x,sqrt(max(.02,1.-dot(nx,nx))),nx.y));
 float n1=fbm(p*.021), n2=vn(p*.13), n3=mix(.5,vn(p*.9),nearF), slope=1.-sn.y;
 vec2 wuv=uv+(vec2(vn(p*.045),vn(p*.045+40.))-.5)*30./${CELL}./GRID;
 vec4 a=texture2D(tA,wuv), b=texture2D(tB,wuv); a=pow(a,vec4(2.))+1e-4; b.xy=pow(b.xy,vec2(2.)); float sum=dot(a,vec4(1.))+b.x+b.y; a/=sum; b.xy/=sum; { float k=b.y*smoothstep(5.5,8.5,vW.y+n2*3.); b.y-=k; a.r+=k; }
 vec2 cov=texture2D(tC,(p-ORG)/vec2(${w.W.toFixed(1)},${w.L.toFixed(1)})).rg; float can=cov.r; vec4 r=texture2D(tR,(p-ORG)/vec2(${w.W.toFixed(1)},${w.L.toFixed(1)}));
 vec3 md=meadow(p); float yard=cov.g; md=mix(md,vec3(.95,1.12,.8),yard*.7);
 float high=smoothstep(150.,330.,vW.y), cliff=smoothstep(.24,.40,slope+(n2-.5)*.10+(n3-.5)*.06+a.a*.05+high*.05), river=1.-smoothstep(9.,17.,nt.a*63.75+n2*5.), shore=1.-smoothstep(.7,2.8,vW.y+n2*1.6);
 float lit=clamp(smoothstep(.16,.55,can+(n2-.5)*.3+(n3-.5)*.2)*.9*(a.g+a.r*.5+a.a*.6)+a.g*.12,0.,1.); float rd=smoothstep(.36,.62,r.r+(n3-.5)*.30+(n2-.5)*.10), pv=smoothstep(.4,.56,r.g+(n3-.5)*.12), crownF=smoothstep(.88,1.,r.r)*.15;
 vec2 ax; vec3 pc=parcel(p,ax); float fld=smoothstep(.45,.75,texture2D(tB,uv).r)*smoothstep(2.4,3.4,pc.y+n3*.35)*(1.-smoothstep(.05,.11,slope))*fieldClearance(r.rg,yard)*smoothstep(12.,22.,nt.a*63.75+n2*4.); float row=.5-.5*cos(pc.z*2.5133-1.5708); row=mix(.5,row,1.-smoothstep(90.,300.,dist));
 aC=vec3(0.); aN=vec2(0.); aS=1e-5;
 float open=(1.-cliff)*(1.-rd*.96)*(1.-pv)*(1.-river);
 float gw=(a.r+a.g+b.x+a.a*(1.-high))*(1.-lit)*open*(1.-shore)*(1.-fld*.9); lay(0.,gw,p,dx,dy,.42,md*vec3(1.08,1.0,.86)*(.90+.3*n3),nearF);
 lay(1.,lit*open*(1.-fld),p,dx,dy,.36,vec3(1.9,1.75,1.5),nearF);
 lay(7.,(a.a*.8+smoothstep(.10,.2,slope)*(1.-a.b-b.y)*.8+gw*smoothstep(.55,.75,n1)*.5)*open*(1.-lit)*(1.-fld),p,dx,dy,.11,vec3(1.5,1.55,1.2)*mix(vec3(1.),md,.5),nearF);
 lay(2.,(b.y+a.b*(1.-smoothstep(.10,.2,slope))+shore*(1.-b.y))*(1.-cliff*(1.-a.b*.4))*(1.-rd*.6),p,dx,dy,.30,mix(vec3(.92,.96,1.06),vec3(1.0,.93,.80),a.b)*(.92+.2*n1),nearF);
 lay(5.,rd*(1.-pv)*(1.-crownF*.8)+fld*.55,p,dx,dy,.40,mix(vec3(1.25,1.55,1.95),vec3(.9,.78,.68),fld),nearF); lay(0.,rd*crownF*.9,p,dx,dy,.5,md,nearF);
 lay(8.,pv,p,dx,dy,.30,vec3(.92,.86,.76),max(nearF,.3)); lay(4.,river*smoothstep(-1.6,1.2,vW.y),p,dx,dy,.5,vec3(1.3),nearF);
 vec3 col=aC/aS; vec3 tn=vec3(aN.x,0.,aN.y)/aS*1.15*nearF;
 // the main square: rings of slabs around the fountain, with darker bands
 float sd=distance(p,uP.xy), px=max(fwidth(sd),.02), sq=1.-smoothstep(-px,px,sd-uP.z-.35); if(sq>.01){ float close=1.-smoothstep(40.,160.,dist), row=floor(sd/.62), cnt=floor((row+.5)*3.9)+1.; vec2 e=p-uP.xy, f=vec2((atan(e.y,e.x)/6.28319+.5)*cnt,sd/.62); float id=h21(vec2(mod(floor(f.x),cnt),row)+7.); f=fract(f); f=min(f,1.-f)*vec2(6.28319*max(sd,1.)/cnt,.62); float seam=(1.-smoothstep(.014,.034+px*.6,min(f.x,f.y)))*close;
  // Pale limestone promenade with a narrow slate inlay at each edge.
  float border=min(min(abs(sd-9.2),abs(sd-20.6)),abs(sd-uP.z+1.15));
  vec3 S=mix(C(186.,168.,140.),C(219.,203.,174.),id);
  S=mix(S,mix(C(178.,112.,82.),C(203.,140.,104.),id),smoothstep(9.2-px,9.2+px,sd)*(1.-smoothstep(20.6-px,20.6+px,sd))*step(.5,fract(floor(sd/.62)/6.))*.55);
  S=mix(S,C(104.,123.,125.),1.-smoothstep(.15-px,.15+px,border));
  S*=.9+.2*mix(.5,vn(p*9.),close); col=mix(col,mix(S,C(120.,108.,92.),seam*.65)*.95,sq); tn*=1.-sq*.85; }
 // crops
 if(fld>.02){ float k=pc.x; vec3 cr=k<.26?mix(C(150.,112.,48.),C(206.,170.,88.),row):k<.42?mix(C(70.,92.,34.),C(112.,136.,52.),row):k<.54?mix(C(84.,62.,44.),C(122.,94.,68.),row):k<.70?mix(C(98.,96.,66.),C(118.,92.,150.),smoothstep(.3,.8,row)):k<.82?mix(C(84.,92.,36.),C(196.,162.,44.),row*.8):mix(C(120.,98.,68.),C(82.,104.,42.),smoothstep(.4,.8,row)); col=mix(col,cr*(.8+.4*n3)*(.85+.3*n2),fld*mix(.8,.45,nearF)); }
 // bare rock on steep ground, in three sizes
 float des=a.b; float rk=cliff*(1.-pv)*(1.-rd*.6); if(rk>.02){ vec3 bw=pow(abs(sn),vec3(4.)); bw/=bw.x+bw.y+bw.z; vec3 q=vW+vec3(n1,n2,n1)*3.; vec3 nA,nB,nC; float warm=(1.-smoothstep(60.,170.,vW.y)); float L=des>.3?6.:3.;
  vec3 c2=rockSide(L,q,Dx,Dy,bw,.045,nB), c3=rockSide(L,q*vec3(1.,.55,1.)+11.,Dx,Dy,bw,.0085,nC); vec3 rc=c2*.55+c3*.45; vec3 rn=nB*.9+nC*1.1; if(nearF>.02){ vec3 c1=rockSide(L,q,Dx,Dy,bw,.27,nA); rc=mix(rc,c1,.5*nearF); rn+=nA*.8*nearF; }
  float g=dot(rc,vec3(.33)); rc=mix(vec3(g),rc,des>.3?.38:.45); rc=pow(rc*3.2,vec3(1.25))/3.2; float band=sin(vW.y*(des>.3?.45:.16)+n1*7.+n2*(des>.3?4.:1.5))*.5+.5; rc*=mix(.82,1.16,band*.6+.2+n3*.2); if(des<.3){ float ly=vW.y+n1*26.+n2*5., st=vn(vec2(ly*.55,n1*3.)), cr=vn(vec2((p.x*.8+p.y*.6)*.13+n2*2.2+n1*9.+sin(vW.y*.07)*.5,(p.y*.8-p.x*.6)*.13+ly*.05)); rc*=mix(1.,mix(.72,1.16,smoothstep(.2,.75,st)),.35+.65*smoothstep(.35,.65,n1))*mix(1.,mix(.66,1.14,smoothstep(.2,.6,cr)),smoothstep(.28,.6,slope)); } vec3 tint=des>.3?mix(vec3(1.25,1.02,.84),vec3(1.5,1.28,1.05),band):mix(vec3(1.70,1.72,1.80),vec3(1.95,1.88,1.74),warm); rc*=tint;
  float mossy=smoothstep(.40,.66,n1+n3*.14+(n2-.5)*.2)*(1.-des)*smoothstep(.70,.34,slope)*(1.-smoothstep(230.,350.,vW.y)); rc=mix(rc,vec3(.075,.105,.032)*(.7+n3*.7),mossy*.8); col=mix(col,rc,rk); tn=mix(tn,rn*1.25,rk); }
 float snow=smoothstep(330.,410.,vW.y+(n1-.5)*150.+(n2-.5)*50.+(n3-.5)*14.)*(1.-smoothstep(.38,.58,slope)); col=mix(col,vec3(.80,.86,.93),snow); tn*=1.-snow*.75;
 // Unified sand mask: beach and desert map weights plus the exposed low-shore blend.
 // Keep this rule and the constants in sync with sandWeight() in src/sand.js.
 float sandW=clamp(b.y*2.6+a.b*1.6+shore*max(0.,1.-b.y-a.b),0.,1.)*smoothstep(.25,.6,nt.b);
 if(sandW>.01){
  float wet=1.-smoothstep(.12,1.35,vW.y+n2*1.1);
  float wx=vW.x+fbm(p*.009)*5., wz=vW.z+fbm(p*.009+31.)*5.;
  float ph=wx*.82+wz*.19+sin(wz*.34)*1.8;
  float rip=sin(ph), rip2=sin(wx*.27-wz*.82+fbm(p*.018)*2.);
  float dune=smoothstep(.30,.88,rip*.62+rip2*.38);
  float grain=vn(p*4.8+vec2(n1*13.,n2*11.)), grit=vn(p*31.+vec2(n2*19.,n1*17.));
  float drift=fbm(p*.055+11.);                     // broad, never-repeating colour patches
  vec3 dry=mix(C(150.,117.,72.),C(197.,161.,101.),.42+.42*n3)*(.93+.14*drift);
  float desert=smoothstep(.16,.42,a.b);
  dry=mix(dry,dry*vec3(1.1,.94,.75),desert*.42);
  col=mix(col,dry*(.94+.10*grain)*(1.+(.085*dune-.035)*(1.-wet)),sandW*.84);
  // Fine grains close up, wind ripple normals at two scales, broad drift at distance.
  float detail=nearF*(grain*.035+grit*.026);
  col*=1.+sandW*detail;
  col=mix(col,col*vec3(.60,.54,.48),wet*sandW*.68);
  float glint=pow(max(0.,grit),9.)*dune*(1.-wet);
  col+=vec3(1.,.92,.72)*glint*sandW*.16;
  tn.xz+=vec2(cos(ph)+cos(wx*5.3+wz*1.15+n2*2.8)*.5*nearF,cos(wx*.27-wz*.82+.4)*.5+cos(wx*2.1-wz*3.4+n1*3.6+1.2)*.3*nearF)*sandW*(.18+.26*nearF);
 }
 col*=mix(1.,.45,smoothstep(.0,.8,can)*(1.-.62*nearF)); col*=mix(1.,.72,shore*smoothstep(1.3,.1,vW.y)*step(.0,vW.y));
 if(vW.y<.1){ vec3 bed=mix(col*.8,C(58.,84.,60.),smoothstep(.5,.72,fbm(p*.03+9.))*smoothstep(-1.,-5.,vW.y)); col=bed*mix(1.,.40,smoothstep(-3.,-28.,vW.y)); }
 col*=.9+.2*n2; col*=mix(.55,1.1,smoothstep(.38,.95,nt.b));
 gN=normalize(sn+tn*vec3(1.,.6,1.)); diffuseColor.rgb=col;`)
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
  // The coarser triangles share the fine grid's diagonal. Their worst height
  // error occurs at a fine vertex, so check only the vertices supporting sites.
  function detailLimit(ci, cj) {
    let limit = 8;
    const x0 = X0 + ci * N * CELL, z0 = Z0 + cj * N * CELL;
    for (const { x, z, r } of w.buildingSites) {
      const left = Math.max(0, Math.floor((x - r - x0) / CELL));
      const top = Math.max(0, Math.floor((z - r - z0) / CELL));
      const right = Math.min(N, Math.ceil((x + r - x0) / CELL));
      const bottom = Math.min(N, Math.ceil((z + r - z0) / CELL));
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
        const px = x0 + i * CELL, pz = z0 + j * CELL, y = w.heightAt(px, pz);
        for (let step = 2; step <= limit; step *= 2) {
          if (Math.abs(w.heightAt(px, pz, step) - y) > .35) limit = step / 2;
        }
        if (limit === 1) return 1;
      }
    }
    return limit;
  }
  for (let j = 0; j < Math.ceil((NZ - 1) / N); j++) for (let i = 0; i < (NX - 1) / N; i++) {
    const limit = detailLimit(i, j);
    const [g, , hi] = geo(i, j, limit); if (hi < -40) continue;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); chunks.push({ m, i, j, x: X0 + (i + .5) * N * CELL, z: Z0 + (j + .5) * N * CELL, limit, lod: { [limit]: g }, cur: limit });
  }
  let q = 1;
  return { group, set quality(v) { q = v; }, update(c, now) {
    let made = 0;
    for (const k of chunks) {
      const d = Math.max(0, Math.hypot(c.x - k.x, c.z - k.z) - 270) + Math.max(0, c.y - 250) * .6, desired = d < 330 * q ? 1 : d < 1100 * q ? 2 : d < 2600 * q ? 4 : 8;
      const st = Math.min(desired, k.limit);
      k.m.castShadow = desired === 1;
      if (st === k.cur) continue;
      if (!k.lod[st]) { if (!now && made > 1) continue; made++; k.lod[st] = geo(k.i, k.j, st)[0]; }
      k.m.geometry = k.lod[st]; k.cur = st;
    }
  } };
}
