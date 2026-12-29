// Sun, moon, sky colours, clouds and the time of day
import * as THREE from 'three';
import { smooth, lerp } from './world.js';
const c = h => new THREE.Color(h);
const KEYS = [ // hour, top of the sky, horizon, sunlight, sun strength, ambient strength
  [0, '#0a1433', '#1d2b52', '#9db4ff', .95, 1.25], [4.8, '#14204a', '#3b3f6b', '#9db4ff', .9, 1.2], [6, '#3d6ab0', '#ffb98a', '#ffb37a', 1.3, .85], [7.6, '#3f8fe0', '#d5e6ee', '#ffe2b5', 2.6, 1.15], [12, '#2f86e4', '#c2e2f6', '#fff3dc', 3.2, 1.3],
  [16.5, '#3a86dc', '#dbe4e4', '#ffe4b4', 2.9, 1.2], [18.6, '#4866b4', '#ff9e6b', '#ff9a58', 1.8, .95], [19.8, '#27356f', '#b0688a', '#c4adff', .9, 1.05], [21, '#0d1838', '#25325f', '#9db4ff', .95, 1.25], [24, '#0a1433', '#1d2b52', '#9db4ff', .95, 1.25]].map(k => [k[0], c(k[1]), c(k[2]), c(k[3]), k[4], k[5]]);

export function makeSky(scene, U) {
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#bcdcff', '#8a7f5c', 1.2); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; const s = sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0006; s.normalBias = .35; s.camera.near = 1; s.camera.far = 900;
  const size = r => { s.camera.left = s.camera.bottom = -r; s.camera.right = s.camera.top = r; s.camera.updateProjectionMatrix(); s.r = r; }; size(120);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { uTop: U.zenith, uHor: U.fog, uSun: U.sunDir, uSunC: U.sunColor, uNight: U.night, uT: U.time, uDay: U.day },
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position*100.,1.); gl_Position=p.xyww; }`,
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uTop,uHor,uSun,uSunC; uniform float uNight,uT,uDay;
 float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float f(vec2 p){ return n(p)*.5+n(p*2.03+5.)*.27+n(p*4.1+9.)*.15+n(p*8.3)*.08; }
 void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 col=mix(uHor,uTop,pow(smoothstep(0.,.62,y),.62));
 float a=max(0.,dot(d,uSun)); col+=uSunC*(pow(a,900.)*6.+pow(a,60.)*.18+pow(a,8.)*.10)*(1.-uNight); float m=max(0.,dot(d,normalize(vec3(-uSun.x,abs(uSun.y)+.25,-uSun.z)))); col+=vec3(.9,.95,1.)*(smoothstep(.99955,.9997,m)*1.1+pow(m,300.)*.12)*uNight;
 vec2 g=floor(d.xz/(abs(d.y)+.35)*170.); float st=step(.9965,h(g))*(.4+.6*sin(uT*2.+h(g+3.)*40.)); col+=st*uNight*smoothstep(.02,.3,d.y)*.8;
 if(d.y>.01){ float hz=smoothstep(.01,.16,d.y);
 vec2 p=d.xz/(d.y+.10)*1.25+uT*.0045, sd=normalize(uSun.xz+1e-4)*.055; float D=f(p)+(n(p*17.)-.5)*.045+(n(p*37.)-.5)*.02, cv=.545; float k=smoothstep(cv,cv+.13,D);
 if(k>.004){ float s1=f(p+sd), s2=f(p+sd*2.6); float lt=exp(-max(0.,(s1-cv)*5.+(s2-cv)*3.5)); lt*=.55+.45*smoothstep(.30,0.,D-cv); vec3 sh=mix(uTop,uHor,.62)*.80, li=uHor*.30+uSunC*(.86+.5*pow(a,6.)); vec3 cc=mix(sh,li,clamp(lt*1.25,0.,1.)); cc=mix(uHor,cc,smoothstep(.02,.30,d.y)); col=mix(col,cc,k*hz); } }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` })); dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);
  const dir = new THREE.Vector3(), v = new THREE.Vector3(), sunC = c('#fff');
  return { sun, size, update(hour, t, f) {
    let i = 0; while (KEYS[i + 1][0] < hour) i++; const a = KEYS[i], b = KEYS[i + 1], k = (hour - a[0]) / (b[0] - a[0]);
    U.zenith.value.lerpColors(a[1], b[1], k); U.fog.value.lerpColors(a[2], b[2], k); sunC.lerpColors(a[3], b[3], k); U.sunColor.value.copy(sunC).multiplyScalar(lerp(a[4], b[4], k) / 3);
    const day = smooth(5.2, 7, hour) * (1 - smooth(18.4, 20, hour)); U.day.value = .10 + .90 * day; U.night.value = 1 - smooth(5.4, 6.6, hour) * (1 - smooth(18.5, 19.7, hour));
    const an = (hour - 6) / 12.8 * Math.PI, up = hour > 5.4 && hour < 19.4; dir.set(Math.cos(an) * .95, Math.max(.07, Math.sin(an)), .48).normalize(); U.sunDir.value.copy(dir); if (!up) dir.set(-.45, .75, .35).normalize(); U.sun.value.copy(dir);
    sun.color.copy(sunC); sun.intensity = lerp(a[4], b[4], k); hemi.intensity = lerp(a[5], b[5], k) * 1.55; hemi.color.copy(U.zenith.value).lerp(U.fog.value, .55); hemi.groundColor.set('#b7a680').multiplyScalar(.35 + .65 * U.day.value);
    U.sunL.value.copy(sunC).multiplyScalar(sun.intensity); U.hemiS.value.copy(hemi.color).multiplyScalar(hemi.intensity); U.hemiG.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity); scene.fog.color.copy(U.fog.value);
    // shadow box follows the player in whole-pixel steps so edges do not crawl
    const st = s.r * 2 / s.mapSize.x * 8; v.set(Math.round(f.x / st) * st, Math.round(f.y / st) * st, Math.round(f.z / st) * st); sun.target.position.copy(v); sun.position.copy(v).addScaledVector(dir, 420); sun.target.updateMatrixWorld();
  } };
}
