// The picture itself: haze, sun shafts, contact shadows, see-through water, glow and film colours
import * as THREE from 'three';

// air: thin far away, thicker near the ground, warm towards the sun
export const HAZE = /* glsl */`
uniform vec3 uFog,uZen,uSunD,uSunC; uniform float uMist;
vec3 hazeC(vec3 d){ float a=max(0.,dot(d,uSunD)); return mix(uFog,uZen,.42)*.95+uSunC*(pow(a,6.)*.16+pow(a,40.)*.22); }
float hazeK(vec3 ro,vec3 d,float L){ float h=1./170., y=d.y*h, k=abs(y)<1e-5?L:(1.-exp(-L*y))/y; float od=uMist*exp(-max(ro.y,0.)*h)*k+L*.000030; return 1.-exp(-od); }
vec3 haze(vec3 c,vec3 ro,vec3 p){ vec3 d=p-ro; float L=length(d); d/=L; return mix(c,hazeC(d),hazeK(ro,d,L)); }`;
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const IGN = 'float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';

export function makePost(gl, cam, U, sky) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(tri), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  const pass = (fs, un) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + fs, uniforms: un, depthTest: false, depthWrite: false });
  const u = v => ({ value: v }), Hf = THREE.HalfFloatType, rt = (w, h, o) => new THREE.WebGLRenderTarget(w, h, { type: Hf, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const S = { ao: true, rays: true, msaa: 4 }, air = { uFog: U.fog, uZen: U.zenith, uSunD: U.sunDir, uSunC: U.sunColor, uMist: U.mist };
  const C = { tC: u(null), tD: u(null), uIP: u(new THREE.Matrix4()), uIV: u(new THREE.Matrix4()), uV: u(new THREE.Matrix4()), uP: u(new THREE.Matrix4()), uVP: u(new THREE.Matrix4()), uEyeP: u(new THREE.Vector3()), uRes: u(new THREE.Vector2()), uNF: u(new THREE.Vector2(.3, 16000)) };
  const POS = `uniform sampler2D tD; uniform mat4 uIP,uIV; uniform vec2 uRes; vec3 vpos(vec2 uv,float z){ vec4 p=uIP*vec4(vec3(uv,z)*2.-1.,1.); return p.xyz/p.w; }`;
  // soft contact shadows (red) and light shafts through leaves (green), at half size
  const half = pass(`#define TAU 6.28318
${POS} ${IGN} uniform highp sampler2DShadow tS; uniform mat4 uSM,uP; uniform vec3 uEyeP; uniform float uAO,uRay; uniform float uT;
 void main(){ vec2 hv=(floor(gl_FragCoord.xy)*2.+.5)/uRes; float z=texture2D(tD,hv).r; float nz=ign(gl_FragCoord.xy), ao=1., ray=0.; vec3 P=vpos(hv,z); bool sky=z>.99999;
 if(uAO>.5&&!sky&&-P.z<260.){ vec2 e=1./uRes; vec3 a=vpos(hv+vec2(e.x,0.),texture2D(tD,hv+vec2(e.x,0.)).r)-P, b=P-vpos(hv-vec2(e.x,0.),texture2D(tD,hv-vec2(e.x,0.)).r), c=vpos(hv+vec2(0.,e.y),texture2D(tD,hv+vec2(0.,e.y)).r)-P, d=P-vpos(hv-vec2(0.,e.y),texture2D(tD,hv-vec2(0.,e.y)).r);
  vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); float R=clamp(-P.z*.045,.55,5.), px=R*uP[1][1]*.5/-P.z, o=0.; float asp=uRes.y/uRes.x;
  for(int i=0;i<10;i++){ float f=(float(i)+nz)/10., q=(float(i)*.618034+nz)*TAU; vec2 uv=hv+vec2(cos(q)*asp,sin(q))*px*f; uv=(floor(uv*uRes)+.5)/uRes; vec3 v=vpos(uv,texture2D(tD,uv).r)-P; float l2=dot(v,v); o+=max(0.,dot(v,N)-.02*R-.0015*-P.z)/(l2+.02*R)*sqrt(R)*smoothstep(R*R*1.6,0.,l2); }
  ao=mix(clamp(1.-o*.24,0.,1.),1.,smoothstep(160.,260.,-P.z)); }
 if(uRay>.01){ vec3 W=(uIV*vec4(P,1.)).xyz, D=W-uEyeP; float L=min(length(D),95.); D=normalize(D); float s=0.; for(int i=0;i<14;i++){ float f=(float(i)+nz)/14.; vec3 q=uEyeP+D*L*f*f; vec4 c=uSM*vec4(q,1.); vec3 k=c.xyz/c.w; float w=f*2./14.; float li=(k.x<.01||k.x>.99||k.y<.01||k.y>.99||k.z>1.)?1.:texture(tS,vec3(k.xy,k.z-.001)); s+=li*w; } ray=s*L/95.; }
 gl_FragColor=vec4(ao,ray,sky?1.:min(1.,-P.z/600.),1.); }`, { ...C, tS: u(null), uSM: u(new THREE.Matrix4()), uAO: u(1), uRay: u(1), uT: U.time });
  const blur = pass(`uniform sampler2D tH; uniform vec2 uE; void main(){ vec4 c=texture2D(tH,vUv); vec2 s=c.rg; float w=1.; for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){ if(i==0&&j==0) continue; vec4 q=texture2D(tH,vUv+vec2(float(i),float(j))*uE); float k=exp(-abs(q.b-c.b)*60./(c.b+.02)); s+=q.rg*k; w+=k; } gl_FragColor=vec4(s/w,c.b,1.); }`, { tH: u(null), uE: u(new THREE.Vector2()) });
  // the land with air, shade and drifting cloud shadows
  const mix = pass(`uniform sampler2D tC,tH,tCl; ${POS} ${HAZE} uniform vec3 uEyeP; uniform float uT,uDay,uOn;
 void main(){ vec4 c=texture2D(tC,vUv); float z=texture2D(tD,vUv).r; vec4 h=uOn>.5?texture2D(tH,vUv):vec4(1.,0.,0.,1.); vec3 col=c.rgb;
 vec3 W=(uIV*vec4(vpos(vUv,z),1.)).xyz; if(z<.99999){ float lum=dot(col,vec3(.3,.6,.1)); col*=mix(vec3(h.r),vec3(1.),smoothstep(.15,1.4,lum)*.45)*mix(vec3(.86,.93,1.1),vec3(1.),h.r); float s=texture2D(tCl,(W.xz+uSunD.xz/max(.25,uSunD.y)*900.)/9000.+uT*vec2(.0011,.0004)).r; col*=mix(1.,.62,smoothstep(.55,.66,s)*uDay*step(W.y,900.)); col=haze(col,uEyeP,W); }
 gl_FragColor=vec4(min(col,vec3(60.)),1.); }`, { ...C, ...air, tH: u(null), tCl: u(sky.clouds), uT: U.time, uDay: U.day, uOn: u(1) });
  const down = pass(`uniform sampler2D tA; uniform vec2 uE; uniform float uF; void main(){ vec3 s=texture2D(tA,vUv).rgb*4.; s+=texture2D(tA,vUv+uE).rgb+texture2D(tA,vUv-uE).rgb+texture2D(tA,vUv+uE*vec2(1.,-1.)).rgb+texture2D(tA,vUv-uE*vec2(1.,-1.)).rgb; s/=8.; if(uF>.5){ s=min(s,vec3(12.)); float l=max(s.r,max(s.g,s.b)); s*=smoothstep(.75,2.2,l); } gl_FragColor=vec4(s,1.); }`, { tA: u(null), uE: u(new THREE.Vector2()), uF: u(0) });
  const upm = pass(`uniform sampler2D tA,tB; uniform vec2 uE; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i<2?1.:-1.,(i&1)==0?1.:-1.); s+=texture2D(tA,vUv+d*uE).rgb*2.+texture2D(tA,vUv+vec2(d.x,0.)*uE*(i%2==0?2.:0.)+vec2(0.,d.y)*uE*(i%2==0?0.:2.)).rgb; } gl_FragColor=vec4(texture2D(tB,vUv).rgb+s/12.*.95,1.); }`, { tA: u(null), tB: u(null), uE: u(new THREE.Vector2()) });
  const last = pass(`uniform sampler2D tA,tB,tH; ${IGN} uniform vec3 uSunC,uTint; uniform vec2 uE; uniform float uNight,uOn,uExp,uRayK,uSat;
 vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
 void main(){ vec3 c=texture2D(tA,vUv).rgb; vec3 n=texture2D(tA,vUv+vec2(uE.x,0.)).rgb+texture2D(tA,vUv-vec2(uE.x,0.)).rgb+texture2D(tA,vUv+vec2(0.,uE.y)).rgb+texture2D(tA,vUv-vec2(0.,uE.y)).rgb; c=max(vec3(0.),c+clamp(c-n*.25,-.06,.06)*.55);
 if(uOn>.5) c+=uSunC*texture2D(tH,vUv).g*uRayK; c+=texture2D(tB,vUv).rgb*.17; vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; c*=uExp*uTint;
 float l=dot(c,vec3(.26,.62,.12)); c=max(vec3(0.),mix(vec3(l),c,uSat)); c=film(c*.92); c=mix(c,c*c*(3.-2.*c),.12); c=mix(c,c*vec3(1.05,1.0,.93),smoothstep(.35,.95,l)*(1.-uNight)); c+=vec3(-.004,.0,.012)*(1.-smoothstep(0.,.3,l));
 c=pow(max(c,vec3(0.)),vec3(1./2.2)); gl_FragColor=vec4(c+(ign(gl_FragCoord.xy)-.5)/255.,1.); }`, { tA: u(null), tB: u(null), tH: u(null), uE: u(new THREE.Vector2()), uSunC: U.sunColor, uTint: u(new THREE.Vector3(1, 1, 1)), uNight: U.night, uOn: u(1), uExp: u(1), uRayK: u(.1), uSat: u(1.16) });
  const lens = pass(`uniform sampler2D tA; ${POS} uniform float uFo,uAp; ${IGN} float coc(vec2 q){ float d=-vpos(q,texture2D(tD,q).r).z; return clamp(abs(1./uFo-1./max(d,.3))*uAp,0.,.022); } void main(){ float c=coc(vUv), a0=ign(gl_FragCoord.xy)*6.28; vec3 s=texture2D(tA,vUv).rgb; float w=1., R=.022, as=uRes.x/uRes.y; for(int i=1;i<64;i++){ float r=sqrt(float(i)/64.)*R, a=float(i)*2.39996+a0; vec2 q=vUv+vec2(cos(a),sin(a)*as)*r; float k=coc(q); k=min(k,max(c*2.,k*step(.0,k-r))); float g=smoothstep(r-.0012,r+.0012,k); s+=min(texture2D(tA,q).rgb,vec3(14.))*g; w+=g; } gl_FragColor=vec4(s/w,1.); }`, { ...C, tA: u(null), uFo: u(10), uAp: u(0) }); let Z = null;
  let A, B, H1, H2, M = [], W = 0, H = 0; const run = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(qs, qc); }, look = new THREE.Vector3();
  const make = (w, h) => { Z?.dispose(); Z = null; for (const t of [A, B, H1, H2, ...M]) { t?.depthTexture?.dispose(); t?.dispose(); } W = w; H = h; const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); A = rt(w, h, { depthBuffer: true, samples: S.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType), minFilter: THREE.LinearFilter }); B = rt(w, h); H1 = rt(hw, hh); H2 = rt(hw, hh); M = []; let a = hw, b = hh; for (let i = 0; i < 6 && b > 6; i++) { M.push(rt(a, b), rt(a, b)); a = Math.ceil(a / 2); b = Math.ceil(b / 2); } C.uRes.value.set(w, h); };
  const eye = { v: 0 }; return { S, eye, lens: lens.uniforms, U: { ...C, ...air, tCl: u(sky.clouds) }, last, set(o) { Object.assign(S, o); W = 0; }, render(scene, water) {
    const c = gl.domElement; if (c.width !== W || c.height !== H) make(c.width, c.height);
    C.uIP.value.copy(cam.projectionMatrixInverse); C.uIV.value.copy(cam.matrixWorld); C.uV.value.copy(cam.matrixWorldInverse); C.uP.value.copy(cam.projectionMatrix); C.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); C.uEyeP.value.setFromMatrixPosition(cam.matrixWorld);
    gl.info.autoReset = false; gl.info.reset(); gl.setRenderTarget(A); gl.render(scene, cam); C.tC.value = A.texture; C.tD.value = A.depthTexture;
    const sh = sky.sun.shadow, day = 1 - U.night.value, on = S.ao || S.rays, x = half.uniforms, ray = S.rays && sky.sun.castShadow && sh.map?.depthTexture; if (on) { x.uAO.value = S.ao ? 1 : 0; x.uRay.value = ray ? 1 : 0; if (ray) { x.tS.value = sh.map.depthTexture; x.uSM.value.copy(sh.matrix); } run(half, H1); blur.uniforms.tH.value = H1.texture; blur.uniforms.uE.value.set(1 / H1.width, 1 / H1.height); run(blur, H2); }
    mix.uniforms.uOn.value = last.uniforms.uOn.value = on ? 1 : 0; mix.uniforms.tH.value = last.uniforms.tH.value = H2.texture; run(mix, B);
    const ac = gl.autoClear, au = gl.shadowMap.autoUpdate; gl.autoClear = false; gl.shadowMap.autoUpdate = false; gl.setRenderTarget(B); gl.render(water, cam);
    let F = B; if (lens.uniforms.uAp.value > 0) { Z ||= rt(W, H); lens.uniforms.tA.value = B.texture; run(lens, Z); F = Z; } const n = M.length / 2; let src = F; for (let i = 0; i < n; i++) { down.uniforms.tA.value = src.texture; down.uniforms.uE.value.set(.75 / src.width, .75 / src.height); down.uniforms.uF.value = i ? 0 : 1; run(down, M[i * 2]); src = M[i * 2]; }
    for (let i = n - 2; i >= 0; i--) { upm.uniforms.tA.value = src.texture; upm.uniforms.tB.value = M[i * 2].texture; upm.uniforms.uE.value.set(.5 / src.width, .5 / src.height); run(upm, M[i * 2 + 1]); src = M[i * 2 + 1]; }
    const l = last.uniforms; l.tA.value = F.texture; l.tB.value = src.texture; l.uE.value.set(1 / W, 1 / H); cam.getWorldDirection(look); const k = Math.max(0, look.dot(U.sunDir.value)), low = 1 - Math.min(1, U.sunDir.value.y * 1.25); l.uRayK.value = ray ? day * (.03 + .05 * low + .22 * k * k * (.45 + low)) * (.55 + 1.5 * eye.v) : 0; l.uExp.value = (1.2 + U.night.value * .8 + low * day * .30) * (1 + eye.v * (1.25 + 1.5 * low * day)); run(last, null);
    gl.autoClear = ac; gl.shadowMap.autoUpdate = au;
  } };
}
