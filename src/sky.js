// Sun, moon, sky colours, clouds and the time of day
import * as THREE from 'three';
import { smooth, lerp } from './world.js';
const c = h => new THREE.Color(h);
const KEYS = [ // hour, top of the sky, horizon, sunlight, sun strength, ambient strength
  [0, '#0b1a48', '#1b3068', '#8fb0ff', .75, .8], [4.8, '#142358', '#44427a', '#9db4ff', .7, .8], [5.9, '#3560b0', '#ffa874', '#ffa25e', 1.6, .75], [7.4, '#2f7fdc', '#e9e4e4', '#ffe0b8', 3.6, .92], [9.5, '#1f72dc', '#bfe0f6', '#ffe6bd', 4.3, 1.0], [12.5, '#1b6cda', '#b4dcf8', '#fff0d2', 4.6, 1.05],
  [16, '#2674d6', '#bfe0f8', '#ffe8c6', 4.7, 1.12], [17.8, '#3a72c6', '#ecdcd6', '#ffd09c', 4.3, 1.2], [18.9, '#4560ac', '#ff9a68', '#ff9c60', 2.2, .85], [19.8, '#243778', '#b8648a', '#c0a4ff', .7, .75], [21, '#0d1c4c', '#22366e', '#8fb0ff', .75, .8], [24, '#0b1a48', '#1b3068', '#8fb0ff', .75, .8]].map(k => [k[0], c(k[1]), c(k[2]), c(k[3]), k[4], k[5]]);

// a seamless picture of cloud shapes: big billows (red) and wisps (green)
function cloudPic() {
  const N = 512, d = new Uint8Array(N * N * 4), h = (x, y, p, s) => { x = (x % p + p) % p; y = (y % p + p) % p; let n = Math.imul(x + s * 57, 374761393) ^ Math.imul(y + s * 131, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const vn = (u, v, p, s) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a *= a * (3 - 2 * a); b *= b * (3 - 2 * b); return lerp(lerp(h(i, j, p, s), h(i + 1, j, p, s), a), lerp(h(i, j + 1, p, s), h(i + 1, j + 1, p, s), a), b); };
  const cell = (u, v, p, s) => { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = i + a + h(i + a, j + b, p, s) - x, r = j + b + h(i + a, j + b, p, s + 9) - y; m = Math.min(m, q * q + r * r); } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) { const u = i / N, v = j / N, a = vn(u, v, 4, 1) * .5 + vn(u, v, 9, 2) * .3 + vn(u, v, 19, 3) * .2, b = cell(u, v, 11, 4) * .55 + cell(u, v, 26, 5) * .3 + cell(u, v, 58, 6) * .15, w = cell(u, v, 40, 7) * .5 + cell(u, v, 90, 8) * .3 + vn(u, v, 128, 9) * .2; d[k] = Math.min(255, (a * .62 + b * .46) * 255); d[k + 1] = w * 255; d[k + 2] = (vn(u * 1, v, 6, 11) * .4 + vn(u, v, 24, 12) * .3 + vn(u, v, 64, 13) * .3) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// one flat layer of the same clouds, used by the reflections in the water
export const SKYC = /* glsl */`uniform sampler2D tCl; vec3 skyC(vec3 d,float t){ d.y=abs(d.y); vec3 c=mix(uFog,uZen,pow(smoothstep(0.,.55,d.y),.6)); float a=max(0.,dot(d,uSunD)); c+=uSunC*(pow(a,350.)*4.+pow(a,9.)*.12); float k=smoothstep(.54,.66,texture2D(tCl,(cameraPosition.xz+d.xz/(d.y+.05)*1000.)/9000.+t*vec2(.0011,.0004)).r)*smoothstep(.03,.2,d.y); return mix(c,uFog*.35+uSunC*.75,k*.8); }`;

export function makeSky(scene, U) {
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#bcdcff', '#8a7f5c', 1.2), clouds = cloudPic(); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0006; s.normalBias = .3; s.camera.near = 1; s.camera.far = 900;
  const size = r => { s.camera.left = s.camera.bottom = -r; s.camera.right = s.camera.top = r; s.camera.updateProjectionMatrix(); s.r = r; }; size(120); const N = { value: 12 };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { uZen: U.zenith, uFog: U.fog, uSunD: U.sunDir, uSunC: U.sunColor, uNight: U.night, uT: U.time, uDay: U.day, tCl: { value: clouds }, uN: N },
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.); gl_Position=p.xyww; }`,
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uZen,uFog,uSunD,uSunC; uniform float uNight,uT,uDay; uniform int uN; uniform sampler2D tCl;
  float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);} float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float dens(vec2 p,float t,float l){ vec2 u=p/9000.+uT*vec2(.0011,.0004); vec4 a=textureLod(tCl,u,l), b=textureLod(tCl,u*4.3+t*.05,l+2.); float th=.552+.10*(1.-smoothstep(.50,.60,textureLod(tCl,u,4.5).r))+.20*t*t+.06*smoothstep(.15,0.,t); return clamp((a.r-th-(1.-b.g)*.085+.03)*7.,0.,1.); }
  void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 col=mix(uFog,uZen,pow(smoothstep(0.,.55,y),.6)); float a=max(0.,dot(d,uSunD)); col+=uSunC*(pow(a,1600.)*26.+pow(a,120.)*.30+pow(a,9.)*.13)*(1.-uNight);
  float m=max(0.,dot(d,normalize(vec3(-uSunD.x,abs(uSunD.y)+.25,-uSunD.z)))); col+=vec3(.9,.95,1.)*(smoothstep(.99955,.9997,m)*2.2+pow(m,300.)*.16)*uNight;
  vec2 g=floor(d.xz/(abs(d.y)+.35)*230.); float r=h(g), st=step(.9955,r)*(.5+.5*sin(uT*2.+h(g+3.)*40.))*(.4+1.6*h(g+7.)); col+=st*uNight*smoothstep(.02,.3,d.y)*.9; float mw=texture2D(tCl,d.xz/(d.y+.6)*.35+.2).b; col+=vec3(.10,.12,.24)*uNight*smoothstep(.45,.75,mw)*smoothstep(.5,.0,abs(d.x*.6+d.z*.8))*smoothstep(.05,.5,d.y);
  if(d.y>.012){ // cirrus, then puffy clouds with a lit side and a shaded belly
   float ci=texture2D(tCl,(cameraPosition.xz+d.xz/d.y*2600.)*vec2(.00003,.00005)+uT*.0004).b; col=mix(col,uFog*.5+uSunC*.7,smoothstep(.50,.85,ci)*.24*smoothstep(.05,.35,d.y));
   float lo=760.-min(cameraPosition.y,600.)*.6, hi=lo+560., nz=ign(gl_FragCoord.xy), T=1.; vec3 S=vec3(0.); vec2 sd=uSunD.xz/max(.3,uSunD.y); float l=clamp(log2(lo/d.y/2600.),0.,4.), ph=.62+.9*pow(a,7.)+.10*a;
   for(int i=0;i<26;i++){ if(i>=uN||T<.04) break; float t=(float(i)+nz)/float(uN), hh=mix(lo,hi,t); vec2 p=cameraPosition.xz+d.xz/d.y*mix(lo,hh,mix(.24,1.,smoothstep(.12,.6,d.y))); float k=dens(p,t,l); if(k<.01) continue; float up=dens(p+sd*110.,min(1.,t+.22),l+.5), up2=dens(p+sd*260.,min(1.,t+.5),l+1.); float li=exp(-up*1.5-up2*1.1)*(.45+.55*t); vec3 cc=mix(uZen,uFog,.55)*(.42+.5*t)+uSunC*li*ph*1.15; float al=1.-exp(-k*22./float(uN)); S+=T*al*cc; T*=1.-al; }
   float hz=smoothstep(.012,.14,d.y); vec3 cl=col*T+S; col=mix(col,cl,hz); }
  gl_FragColor=vec4(col,1.);
  }` })); dome.frustumCulled = false; dome.renderOrder = 999; scene.add(dome);
  const dir = new THREE.Vector3(), v = new THREE.Vector3(), sunC = c('#fff');
  return { sun, size, clouds, steps: N, update(hour, t, f) {
    let i = 0; while (KEYS[i + 1][0] < hour) i++; const a = KEYS[i], b = KEYS[i + 1], k = (hour - a[0]) / (b[0] - a[0]);
    U.zenith.value.lerpColors(a[1], b[1], k); U.fog.value.lerpColors(a[2], b[2], k); sunC.lerpColors(a[3], b[3], k); U.sunColor.value.copy(sunC).multiplyScalar(lerp(a[4], b[4], k) / 3.4);
    const day = smooth(5.2, 7, hour) * (1 - smooth(18.4, 20, hour)); U.day.value = .10 + .90 * day; U.night.value = 1 - smooth(5.4, 6.6, hour) * (1 - smooth(18.5, 19.7, hour)); U.mist.value = .00010 + .00026 * smooth(4.5, 6.4, hour) * (1 - smooth(7.2, 9.4, hour)) + .00005 * smooth(17, 19, hour) * (1 - smooth(19.5, 21, hour));
    const an = (hour - 5.6) / 13.6 * Math.PI, up = hour > 5.4 && hour < 19.4; dir.set(Math.cos(an) * .95, Math.max(.05, Math.sin(an)), .62).normalize(); U.sunDir.value.copy(dir); if (!up) dir.set(-.45, .75, .35).normalize(); U.sun.value.copy(dir);
    sun.color.copy(sunC); sun.intensity = lerp(a[4], b[4], k); hemi.intensity = lerp(a[5], b[5], k) * 1.75; hemi.color.copy(U.zenith.value).lerp(U.fog.value, .5); hemi.groundColor.set('#a89468').multiplyScalar(.25 + .6 * U.day.value);
    U.sunL.value.copy(sunC).multiplyScalar(sun.intensity); U.hemiS.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.hemiG.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
    // shadow box follows the player in whole-pixel steps so edges do not crawl
    const st = s.r * 2 / s.mapSize.x * 8; v.set(Math.round(f.x / st) * st, Math.round(f.y / st) * st, Math.round(f.z / st) * st); sun.target.position.copy(v); sun.position.copy(v).addScaledVector(dir, 420); sun.target.updateMatrixWorld();
  } };
}
