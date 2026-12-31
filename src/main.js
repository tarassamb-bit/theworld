import * as THREE from 'three';
import * as w from './world.js';
import { loadAssets } from './assets.js';
import { makeLand } from './land.js';
import { makeWater } from './water.js';
import { makeSky } from './sky.js';
import { makePost } from './post.js';
import { makeNature } from './nature.js';
import { plan, buildPlaces, SQUARE, CART_START } from './places.js';
import { makeShow, eventAt, EVENTS } from './show.js';
import { Crowd } from './people.js';
import { residentJobs, makeLife, makeCar, makeBike, makeBoat, settle, buildPaths } from './life.js';
import { makeBuses } from './buses.js';
import { makePlayer } from './player.js';
import { makeSound } from './sound.js';
import { makeSand } from './sand.js';

const $ = id => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const tick = (n, s) => new Promise(r => { $('fill').style.width = n + '%'; $('status').textContent = s; setTimeout(r, 20); });
boot().catch(e => { console.error(e); $('status').textContent = 'The island could not load here: ' + (e.message || e) + '. Try Chrome, Edge or Safari on a computer.'; });

async function boot() {
  const u = v => ({ value: v }), U = { time: u(0), night: u(0), day: u(1), sun: u(new THREE.Vector3(0, 1, 0)), sunDir: u(new THREE.Vector3(0, 1, 0)), sunColor: u(new THREE.Color()), zenith: u(new THREE.Color()), fog: u(new THREE.Color()), mist: u(.0002), focus: u(new THREE.Vector3()), eye: u(new THREE.Vector3()), fwd: u(new THREE.Vector3()), sunL: u(new THREE.Color()), hemiS: u(new THREE.Color()), hemiG: u(new THREE.Color()), px: u(600) };
  const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .3, 16000);
  await tick(8, 'Loading the island'); const pics = loadAssets(touch); plan(); await w.load(); const art = await pics; U.art = art;   await tick(22, 'Building the villages'); const places = buildPlaces(U, scene), sand = makeSand(U, scene, places);
  await tick(40, 'Raising the mountain'); const T = w.textures(), land = makeLand(T, U, art), sky = makeSky(scene, U), post = makePost(gl, cam, U, sky), water = makeWater(T, U, post.U); scene.add(land.group);
  await tick(56, 'Setting up events'); const show = makeShow(U, scene, SQUARE);
  await tick(68, 'Planting the forests'); const nature = makeNature(T, U, art, gl); scene.add(nature.group);
  await tick(84, 'Waking everyone up'); buildPaths([[...SQUARE, 9], [...w.map(891, 497), 3.5], [...w.map(178, 670), 3.5]]);
  const jobs = residentJobs(places), crowd = new Crowd(jobs.length + 1); scene.add(crowd.mesh); const life = makeLife(U, places, crowd, scene, show, jobs), vehicles = [];
  const colors = ['#e2725b', '#4f9d8f', '#f2b84b', '#5b86b8', '#c9606f', '#7a9e57', '#9b7cc8'];
  places.start.cars.forEach(([x, z, r], i) => { const v = makeCar(U, colors[i % 7]); v.yaw = r; scene.add(v.g); settle(v, x, z, r, 1e9); vehicles.push(v); });
  places.start.bikes.forEach(([x, z, r], i) => { const v = makeBike(U, colors[(i + 1) % 7]); v.yaw = r; scene.add(v.g); settle(v, x, z, r, 1e9); vehicles.push(v); });
  { const v = makeCar(U, '#ff2d6f', true); v.yaw = CART_START[2]; scene.add(v.g); settle(v, ...CART_START, 1e9); vehicles.push(v); }
  places.start.boats.forEach(([x, z, r, k]) => { const v = makeBoat(U, k); v.yaw = r; v.level = w.waterAt(x, z) > 100 ? w.D.lake.y : 0; scene.add(v.g); v.g.position.set(x, v.level, z); vehicles.push(v); });
  const me = makePlayer(crowd, cam, vehicles, life), I = me.inp, C = me.cam, snd = makeSound(); vehicles.forEach(v => { v.v = 0; if (v.type === 'boat') me.float(v, v.g.position.x, v.g.position.z, 0); });
  // warm light from the nearest lamps at night
  const glow = [0, 1].map(() => { const l = new THREE.PointLight('#ffb765', 0, 24, 1.6); scene.add(l); return l; });
  let hour = 17, day = true, playing = false, q = 1, now = 0, paused = false;
  const transit = makeBuses(scene, U, me, cam, crowd, life);
  me.goto(...w.map(577, 520), 2.6);

  // ---------------------------------------------------------- quality
  const LV = [{ n: 'Low', pr: .75, sh: 60, g: .3, l: .55, p: { ao: false, rays: false, msaa: 0 }, w: 0, c: 6 }, { n: 'Medium', pr: 1, sh: 90, g: .65, l: .8, p: { ao: true, rays: true, msaa: 2 }, w: 1, c: 8 }, { n: 'High', pr: 1.25, sh: 115, g: 1, l: 1, p: { ao: true, rays: true, msaa: 4 }, w: 1, c: 12 }, { n: 'Best', pr: 2, sh: 140, g: 1, l: 1.35, p: { ao: true, rays: true, msaa: 4 }, w: 1, c: 16 }]; let lv = touch ? 1 : 2, auto = true;
  const quality = i => { lv = w.clamp(i, 0, 3); const s = LV[lv]; gl.setPixelRatio(Math.min(devicePixelRatio, s.pr)); sky.sun.castShadow = s.sh > 0; if (s.sh) sky.size(s.sh); nature.quality = s.g * (lv === 3 ? 1.2 : 1); land.quality = s.l; post.set(s.p); water.ssr.value = s.w; sky.steps.value = s.c; size(); $('q').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === (auto ? 0 : lv + 1))); };
  const size = () => { gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); U.px.value = gl.domElement.height * .9; }; addEventListener('resize', size);
  ['Auto', ...LV.map(l => l.n)].forEach((n, i) => { const b = el('button', '', n); b.onclick = () => { auto = !i; quality(i ? i - 1 : lv); }; $('q').append(b); }); quality(lv);

  // ---------------------------------------------------------- map
  const PL = [['Main village', 566, 497], ['Harbor', 664, 368], ['Your villa', 402, 742], ['Lighthouse', 1083, 224], ['Mountain top', 235, 515], ['High lake', 330, 476], ['Waterfall', 416, 560], ['Mine', 236.6, 614.5], ['South beach', 600, 703], ['Desert', 716, 570], ['Lookout tower', 809, 500], ['Tree houses', 469, 401], ['West village', 176, 676], ['East village', 897, 499], ['Sea wall', 464, 291], ['Farms', 474, 643]];
  const mc = $('mapc'), mw = 1025, mh = 705; mc.width = mw; mc.height = mh; const pic = document.createElement('canvas'); pic.width = mw; pic.height = mh;
  { const g = pic.getContext('2d'), im = g.createImageData(mw, mh), pal = [[0, 0, 0], [233, 128, 108], [84, 150, 84], [240, 202, 120], [168, 158, 170], [168, 206, 102], [250, 230, 172]]; for (let k = 0, j = 0; j < mh; j++) for (let i = 0; i < mw; i++, k++) { const h = w.H[k]; let c; const x = w.X0 + i * w.CELL, z = w.Z0 + j * w.CELL; if (h < .05 || w.inLake(x, z) || w.RIVD[k] < 8) { const d = h < .05 ? w.clamp(-h / 34) : .1; c = [w.lerp(112, 38, d), w.lerp(206, 126, d), w.lerp(226, 186, d)]; } else { const s = 1 + w.clamp((w.H[k] - w.H[k + mw + 1]) * -.05, -.38, .3), r = w.roadAt(x, z) > 120 ? .75 : 0, sn = w.clamp((h - 400) / 60); c = pal[w.MAT[k]].map((v, n) => w.lerp(w.lerp(v, [255, 244, 222][n], r), 250, sn) * s); } im.data.set([c[0], c[1], c[2], 255], k * 4); } g.putImageData(im, 0, 0); }
  const toMap = (x, z) => [(x - w.X0) / w.CELL, (z - w.Z0) / w.CELL], arrow = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(Math.PI - a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .72, s * .8); g.lineTo(0, s * .4); g.lineTo(-s * .72, s * .8); g.closePath(); g.fillStyle = '#d6127e'; g.strokeStyle = '#fff'; g.lineWidth = s * .28; g.stroke(); g.fill(); g.restore(); };
  function drawMap() { const g = mc.getContext('2d'); g.drawImage(pic, 0, 0); for (const r of life.list) if (!r.hidden) { const [a, b] = toMap(r.x, r.z); g.fillStyle = '#17324a'; g.beginPath(); g.arc(a, b, 3.2, 0, 7); g.fill(); } arrow(g, ...toMap(me.pos.x, me.pos.z), me.yaw, 15); }
  for (const [n, x, y] of PL) { const b = el('button', 'pin', n), [a, c] = toMap(...w.map(x, y)); b.style.left = a / mw * 100 + '%'; b.style.top = c / mh * 100 + '%'; if (n === 'Lookout tower') b.style.marginTop = '-24px'; b.onclick = e => { e.stopPropagation(); travel(x, y); }; $('pins').append(b); const l = el('button', '', n); l.onclick = () => travel(x, y); $('list').append(l); }
  const travel = (x, y) => { if (transit.riding) transit.leave(); const p = w.map(x, y); me.p; if (me.mode === 'fly') me.fly(false); me.goto(p[0], p[1], Math.atan2(w.map(560, 520)[0] - p[0], w.map(560, 520)[1] - p[1])); C.pitch = .18; land.update(me.pos, true); open(null); };
  for (const bus of transit.buses) {
    const button = el('button', '', 'Bus ' + bus.name);
    button.onclick = () => {
      if (transit.riding) transit.leave();
      if (me.mode === 'fly') me.fly(false);
      const {sx, sz, yaw} = bus.stops[0];
      me.goto(sx + Math.sin(yaw)*1.5, sz + Math.cos(yaw)*1.5, yaw + Math.PI/2);
      land.update(me.pos, true);
      open(null);
    };
    $('list').append(button);
  }
  mc.onclick = e => { if (transit.riding) transit.leave(); const r = mc.getBoundingClientRect(), x = w.X0 + (e.clientX - r.left) / r.width * w.W, z = w.Z0 + (e.clientY - r.top) / r.height * w.L; if (me.mode === 'fly') me.fly(false); me.goto(x, z); land.update(me.pos, true); open(null); };
  const mini = $('mini'), mg = mini.getContext('2d'); mini.width = mini.height = 260;
  function drawMini() { const [x, y] = toMap(me.pos.x, me.pos.z), r = me.mode === 'fly' ? 130 : 58; mg.imageSmoothingEnabled = true; mg.fillStyle = '#267eba'; mg.fillRect(0, 0, 260, 260); mg.drawImage(pic, x - r, y - r, r * 2, r * 2, 0, 0, 260, 260); for (const p of life.list) if (!p.hidden) { const [a, b] = toMap(p.x, p.z); mg.fillStyle = '#17324a'; mg.beginPath(); mg.arc(130 + (a - x) / r * 130, 130 + (b - y) / r * 130, 4, 0, 7); mg.fill(); } arrow(mg, 130, 130, me.yaw, 15); }
  mini.onclick = () => open('map');

  // ---------------------------------------------------------- panels, talking, hints
  function open(n) { for (const k of ['map', 'menu', 'album']) $(k).hidden = k !== n; paused = !!n; if (n) { document.exitPointerLock?.(); clearInput(); if (n === 'map') drawMap(); } else if (playing) $('view').focus(); }
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => open(null)); $('bmenu').onclick = () => open('menu'); $('bmap').onclick = () => open('map');
  $('time').oninput = e => { hour = +e.target.value; }; $('run').onclick = () => { day = !day; $('run').textContent = day ? 'Time is moving' : 'Time is stopped'; $('run').setAttribute('aria-pressed', day); }; $('snd').onclick = () => { $('snd').textContent = snd.toggle() ? 'Sound is on' : 'Sound is off'; };
  let talkT = 0, who = null; const say = p => { who = p; p.talk = 7; talkT = 7; $('who').textContent = p.name; $('job').textContent = p.title; $('line').textContent = life.say(p, hour); $('talk').hidden = false; };
  const use = () => { if (transit.use()) { clearInput(); me.vel.set(0, 0, 0); return; } const wasRiding = !!me.ride, p = me.use(); if (wasRiding || me.ride) clearInput(); if (p) say(p); }; let toastT = 0; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); toastT = 3; };
  sand.onBreak = () => toast('Sandcastle knocked over! It will be rebuilt in a while.');
  const flyT = () => { if (transit.riding) return; clearInput(); me.fly(me.mode !== 'fly'); toast(me.mode === 'fly' ? 'Flying' : 'Walking'); }, view = () => { if (transit.riding) return transit.sit(); C.first = !C.first; };
  $('bfly').onclick = flyT; $('buse').onclick = use; $('prompt').onclick = use;

  // ---------------------------------------------------------- keys, mouse, touch
  const keys = new Set(), KEYS = { KeyF: flyT, KeyE: use, KeyC: view, KeyM: () => open($('map').hidden ? 'map' : null), KeyP: () => photo ? endPhoto() : startPhoto(), KeyV: () => watch ? endWatch() : startWatch(), Escape: () => photo && !paused ? endPhoto() : watch && !paused ? endWatch() : open(paused ? null : 'menu'), KeyN: () => $('snd').click() };
  addEventListener('keydown', e => { if (e.metaKey || e.altKey) { clearInput(); return; } if (!playing) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); play(); } return; } if (e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return; if (paused && !['KeyM', 'Escape'].includes(e.code)) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { if (photo && !['KeyP', 'Escape', 'KeyN'].includes(e.code)) { if (e.code === 'Space' || e.code === 'Enter') { if (e.target.tagName !== 'BUTTON' || e.target.id === 'snap') { e.preventDefault(); snap(); } return; } } else if (watch && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) return nextWatch(e.code === 'ArrowRight' ? 1 : -1); else if (watch && ['KeyF', 'KeyE', 'KeyC'].includes(e.code)) endWatch(); else if (!e.ctrlKey && !e.metaKey) KEYS[e.code]?.(); } if (watch && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) endWatch(); keys.add(e.code); });
  addEventListener('keyup', e => { if (e.code.startsWith('Meta')) clearInput(); else keys.delete(e.code); });
  let dragT = 0; const cv = $('view'), rot = (x, y, k) => { dragT = 4; if (photo) { const z = photo.fov / 58; photo.yaw -= x * k * z; photo.pitch = w.clamp(photo.pitch - y * k * z, -1.5, 1.5); return; } C.yaw -= x * k; C.pitch = w.clamp(C.pitch + y * k * .85, C.first ? -1.4 : -.62, 1.45); me.dragged(); };
  let stick = null, look = null, pinch = 0; const pts = new Map();
  cv.addEventListener('pointerdown', e => { if (!playing || paused) return; cv.focus(); if (e.pointerType === 'mouse') { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); try { const p = cv.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } return; } cv.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * .42 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.hidden = false; } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', e => { if (document.pointerLockElement === cv) return rot(w.clamp(e.movementX, -150, 150), w.clamp(e.movementY, -150, 150), .0023); if (stick?.id === e.pointerId) { let x = (e.clientX - stick.x) / 56, y = (e.clientY - stick.y) / 56; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.vx = x; stick.vy = -y; stick.run = l > 1.45; $('knob').style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (look?.id === e.pointerId) { rot(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? .0042 : .0058); look.x = e.clientX; look.y = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => { if (stick?.id === e.pointerId) { stick = null; $('stick').hidden = true; $('knob').style.transform = 'translate(0px,0px)'; } if (look?.id === e.pointerId) look = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); if (photo) { photo.fov = w.clamp(photo.fov * Math.exp(e.deltaY * .0009), 10, 95); $('zoom').value = photo.fov; return; } C.dist = w.clamp(C.dist * Math.exp(e.deltaY * .0011), 2.2, 32); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
  let up = 0;
  const clearInput = () => { keys.clear(); up = 0; stick = look = null; $('stick').hidden = true; $('knob').style.transform = 'translate(0px,0px)'; I.x = I.y = I.up = 0; I.run = I.jump = false; };
  for (const [id, v] of [['bup', 1], ['bdown', -1]]) { const b = $(id); b.addEventListener('pointerdown', e => { up = v; b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => up = 0); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
  addEventListener('blur', clearInput); addEventListener('pagehide', clearInput);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== cv) clearInput(); });
  function input() { const k = (...a) => a.some(c => keys.has(c)) ? 1 : 0; I.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); I.y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'); I.run = !!k('ShiftLeft', 'ShiftRight'); I.jump = !!k('Space') || up > 0; I.up = k('Space') - k('ControlLeft', 'KeyQ') + up; if (stick?.vx !== undefined) { I.x = stick.vx; I.y = stick.vy; I.run = stick.run; } if (photo) { photo.in = [I.x, I.y, k('Space', 'KeyE') * 0 + k('KeyE') - k('KeyQ') + up, I.run]; } if (paused || watch || photo) I.x = I.y = I.up = I.jump = 0; }

  // ---------------------------------------------------------- watching people
  let watch = null; const wat = new THREE.Vector3(); let rank = 0;
  const startWatch = p => { if (photo) endPhoto(); if (!playing) play(); clearInput(); const ev = eventAt(hour); watch = p?.name ? p : [...life.list].filter(q => !q.hidden).sort((a, b) => ((b.goal?.ev === ev && ev ? 4 : 0) + (b.path ? 0 : 2) + (b.goal?.pl !== undefined ? 1 : 0)) - ((a.goal?.ev === ev && ev ? 4 : 0) + (a.path ? 0 : 2) + (a.goal?.pl !== undefined ? 1 : 0)) || (a.goal?.pl < 2) - (b.goal?.pl < 2) || (b.goal?.pl === show.F.own) - (a.goal?.pl === show.F.own))[0] || life.list[0]; wat.set(watch.x, watch.y, watch.z); C.dist = 6.4; C.pitch = .2; C.yaw = watch.ry + 2.5; C.first = false; document.body.classList.add('watching'); $('help').classList.add('off'); bar(); };
  const endWatch = () => { watch = null; C.dist = 5.6; document.body.classList.remove('watching'); };
  const nextWatch = d => { const l = life.list.filter(q => !q.hidden); if (!l.length) return; const i = l.indexOf(watch); watch = l[(i + d + l.length) % l.length]; wat.set(watch.x, watch.y, watch.z); C.yaw = watch.ry + 2.5; bar(); };
  const bar = () => { if (!watch) return; if ($('wname').textContent !== watch.name) $('wname').textContent = watch.name; if ($('wdo').textContent !== watch.doing) $('wdo').textContent = watch.doing || ''; };
  $('bwatch').onclick = () => watch ? endWatch() : startWatch(); $('go2').onclick = () => startWatch(); $('wprev').onclick = () => nextWatch(-1); $('wnext').onclick = () => nextWatch(1); $('wstop').onclick = endWatch; $('wjoin').onclick = () => { const p = watch; endWatch(); if (me.mode === 'fly') me.fly(false); me.goto(p.x + Math.sin(p.ry) * 2.6, p.z + Math.cos(p.ry) * 2.6, p.ry + Math.PI); }; $('nowgo').onclick = () => { const e = eventAt(hour); if (e) startWatch(); else { const n = EVENTS.find(q => q.from > hour) || EVENTS[0]; hour = n.from + .02; } };
  function watchCam(dt) { wat.lerp(v.set(watch.x, watch.y, watch.z), wat.distanceTo(v) > 40 ? 1 : 1 - Math.exp(-dt * 6)); if ((dragT -= dt) < 0 && !calm) C.yaw += dt * .10; const d = C.dist, cp = Math.cos(C.pitch), hy = wat.y + 1.25; let q = d; for (let i = 2; i <= 10; i++) { const s = d * i / 10; if (w.inside(wat.x - Math.sin(C.yaw) * cp * s, hy + Math.sin(C.pitch) * s, wat.z - Math.cos(C.yaw) * cp * s)) { q = Math.max(1.8, d * (i - 1) / 10); break; } } cam.position.set(wat.x - Math.sin(C.yaw) * cp * q, hy + Math.sin(C.pitch) * q, wat.z - Math.cos(C.yaw) * cp * q); cam.position.y = Math.max(cam.position.y, w.heightAt(cam.position.x, cam.position.z) + .5, w.waterAt(cam.position.x, cam.position.z) + .4); cam.lookAt(wat.x, hy, wat.z); if (Math.abs(cam.fov - 52) > .1) cam.fov = w.lerp(cam.fov, 52, Math.min(1, dt * 3)); }

  // ---------------------------------------------------------- the camera: stop time, frame it, keep it
  let photo = null; let saver = null, shots = 0; window.claude?.use?.('downloads').then(d => { saver = d; }, () => {}); const album = [], LOOKS = { Natural: [1.16, 1, 1, 1], Warm: [1.2, 1.1, 1, .86], Cool: [1.08, .92, 1, 1.12], Vivid: [1.5, 1.03, 1.02, 1], 'Black and white': [0, 1.06, 1, .96] }, PU = post.last.uniforms;
  const film = n => { const [s, r, g, b] = LOOKS[n]; PU.uSat.value = s; PU.uTint.value.set(r, g, b); $('looks').querySelectorAll('button').forEach(e => e.setAttribute('aria-pressed', e.textContent === n)); };
  for (const n of Object.keys(LOOKS)) { const b = el('button', '', n); b.onclick = () => film(n); $('looks').append(b); }
  const startPhoto = () => { if (!playing) return; clearInput(); cam.getWorldDirection(v); photo = { pos: cam.position.clone(), yaw: Math.atan2(v.x, v.z), pitch: Math.asin(v.y), fov: cam.fov, far: 8, in: [0, 0, 0, 0] }; document.body.classList.add('photo'); $('zoom').value = photo.fov; film('Natural'); $('blur').value = 25; };
  const endPhoto = () => { photo = null; post.lens.uAp.value = 0; film('Natural'); document.body.classList.remove('photo'); };
  function photoCam(dt) { const [x, y, z, r] = photo.in, s = (r ? 26 : 6) * dt, cp = Math.cos(photo.pitch), d = v.set(Math.sin(photo.yaw) * cp, Math.sin(photo.pitch), Math.cos(photo.yaw) * cp), o = photo.pos; o.addScaledVector(d, y * s); o.x -= Math.cos(photo.yaw) * x * s; o.z += Math.sin(photo.yaw) * x * s; o.y += z * s; o.y = Math.max(o.y, w.heightAt(o.x, o.z) + .25, w.waterAt(o.x, o.z) + .15); cam.position.copy(o); cam.lookAt(o.x + d.x, o.y + d.y, o.z + d.z); cam.fov = photo.fov;
    let f = 400; for (let t = .8; t < 400; t *= 1.05) { const a = o.x + d.x * t, b = o.y + d.y * t, c = o.z + d.z * t; if (w.heightAt(a, c) > b || w.waterAt(a, c) > b || w.inside(a, b, c)) { f = t; break; } } for (const p of life.list.concat({ x: me.pos.x, y: me.pos.y, z: me.pos.z })) { if (p.hidden) continue; const a = p.x - o.x, b = p.y + 1.1 - o.y, c = p.z - o.z, t = a * d.x + b * d.y + c * d.z; if (t > .5 && t < f && Math.hypot(a - d.x * t, c - d.z * t) < .5 + t * .03 && Math.abs(b - d.y * t) < 1.2) f = t; } photo.far = w.lerp(photo.far, f, 1 - Math.exp(-dt * 9)); post.lens.uFo.value = photo.far; post.lens.uAp.value = +$('blur').value * .0011 * 58 / photo.fov; }
  function snap() { if (!photo) return; draw(); gl.domElement.toBlob(b => { if (!b) return; album.unshift({ blob: b, url: URL.createObjectURL(b), n: ++shots }); if (album.length > 40) URL.revokeObjectURL(album.pop().url); $('balbum').textContent = `Album (${album.length})`; }, 'image/jpeg', .94); $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); snd.click(); }
  const showAlbum = () => { $('pics').replaceChildren(...album.map(a => { const f = el('a', 'pic'), i = el('img'); i.src = a.url; i.alt = 'Photo ' + a.n; f.href = a.url; f.download = `dranlandia-${a.n}.jpg`; const q = el('span', '', 'Save'); f.onclick = e => { if (saver) { e.preventDefault(); saver.save({ filename: f.download, data: a.blob }).then(() => { q.textContent = 'Saved'; }, () => { q.textContent = 'Not saved. Try again'; }); } }; f.append(i, q); return f; })); $('nopics').hidden = album.length > 0; open('album'); };
  $('bphoto').onclick = startPhoto; $('snap').onclick = snap; $('pback').onclick = endPhoto; $('balbum').onclick = showAlbum; $('zoom').oninput = e => { if (photo) photo.fov = +e.target.value; };


  function play() { if (playing) return; playing = true; document.body.classList.add('play'); snd.start(); C.yaw = 2.6; C.pitch = .2; C.at.copy(me.pos); cv.focus(); toast('Main village'); land.update(me.pos, true); setTimeout(() => $('help').classList.add('off'), 14000); }
  $('go').onclick = play;

  // ---------------------------------------------------------- every frame
  const FAR = new THREE.Vector3(1e6, 0, 1e6), names = life.list.map(p => { const e = el('div', 'name'), b = el('i'), n = el('b', '', p.name); e.append(b, n); e.b = b; $('names').append(e); return e; }), v = new THREE.Vector3(); let last = 0, area = '', slow = 0, fast = 0, n = 0, acc = 0, sec = 0; const near = [];
  function frame(ms) {
    requestAnimationFrame(frame); const raw = (ms - last) / 1000; last = ms; if (D.hold) return; step(Math.min(.05, Math.max(.001, raw))); acc += raw; n++;
    if (acc > 2) { const f = n / acc; $('fps').textContent = Math.round(f) + ' frames per second'; if (auto && playing && !document.hidden && f > 3) { if (f < 34) { slow++; fast = 0; } else if (f > 57) fast++; else slow = fast = 0; if (slow > 1 && lv > 0) { quality(lv - 1); slow = fast = 0; auto = true; D.down = true; } else if (fast > 6 && lv < 2 && !D.down) { quality(lv + 1); fast = 0; } } acc = n = 0; }
  }
  function step(dt) {
    input(); const real = dt; if (photo) dt = 0; now += dt; U.time.value = now; if (day && !paused) hour = (hour + dt / 75) % 24; if (!photo) { transit.update(paused || !playing ? 0 : dt); if (!transit.riding) me.update(paused ? 0 : dt, now); } $('mineFade').style.opacity=me.mineFade>0?'1':'0';
    if (!playing && !D.free) { const a = calm ? 2.2 : 2.2 + now * .035, r = 1500; cam.position.set(-250 + Math.sin(a) * r * 1.35, 560, 60 + Math.cos(a) * r); cam.lookAt(-150, 60, 40); if (innerWidth > 800) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * .16, 0, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .14, innerWidth, innerHeight); } else if (cam.view?.enabled) cam.clearViewOffset();
    if (watch && !photo && !D.free) watchCam(real); if (photo && !D.free) photoCam(real);
    if (D.free) { cam.position.set(...D.free[0]); cam.lookAt(...D.free[1]); }
    cam.near = cam.position.y - w.heightAt(cam.position.x, cam.position.z) > 160 ? 3 : .3; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const foc = D.free ? cam.position.clone().lerp(v.set(...D.free[1]), Math.min(1, 14 / cam.position.distanceTo(v))) : photo ? cam.position : watch ? wat : playing ? me.pos : cam.position; U.focus.value.copy(foc); life.update(dt, now, hour, watch || photo || transit.riding ? FAR : me.pos, foc); show.update(dt, now, hour, foc, life); { const c = cam.position, s = Math.min(1, w.shadeAt(c.x, c.z) * 1.9) * (c.y - w.heightAt(c.x, c.z) < 9 ? 1 : 0); post.eye.v += (s - post.eye.v) * (D.hold ? 1 : Math.min(1, real * 1.5)); } crowd.flush(); places.update(dt, now); if(places.mineInterior){const inside=w.mine.containsBody(me.pos.x,me.pos.y,me.pos.z,.4,1.8);places.mineInterior.visible=inside;if(places.minePortalCap)places.minePortalCap.visible=!inside;} sand.update(dt, now, { me, vehicles, life, camera: cam }); sky.update(hour, now, foc); land.update(cam.position, D.hold); water.update(cam.position); U.eye.value.copy(cam.position); cam.getWorldDirection(U.fwd.value); nature.update(cam, foc);
    if ((sec -= dt) < 0) { sec = .22; near.length = 0; if (U.night.value > .05) { for (const l of places.lamps) { const d = (l[0] - foc.x) ** 2 + (l[2] - foc.z) ** 2; if (d < 4900) near.push([d, l]); } near.sort((a, b) => a[0] - b[0]); } glow.forEach((g, i) => { g.intensity = near[i] ? U.night.value * 42 : 0; if (near[i]) g.position.set(near[i][1][0] + .3, near[i][1][1], near[i][1][2]); }); if (playing) hud(); }
    if (playing) labels(); if ((talkT -= dt) < 0 && !$('talk').hidden) $('talk').hidden = true; if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
    const h = w.heightAt(me.pos.x, me.pos.z), m = w.matAt(me.pos.x, me.pos.z), lo = Math.max(0, 1 - me.pos.y / 60); snd.update(dt, now, { high: w.clamp(me.pos.y / 500), speed: me.speed, sea: h < 6 || m === w.BEACH ? lo : lo * .22, water: Math.max(w.clamp(1 - Math.hypot(me.pos.x - w.POOL.x, me.pos.y - 150, me.pos.z - w.POOL.z) / 260), w.riverDist(me.pos.x, me.pos.z) < 40 ? .3 : 0), motor: me.ride && me.ride.type !== 'bike', birds: U.day.value > .6 && (m === w.FOREST || m === w.VILLAGE || m === w.FARM) && me.pos.y - h < 60, party: hour > 19.2 && hour < 23.5 ? w.clamp(1 - Math.hypot(foc.x - show.P.party.x, foc.z - show.P.party.z) / 130) : 0, boom: show.boom, step: !me.ride && (me.act === 'walk' || me.act === 'run') ? me.speed : 0 });
    draw();
  }
  const draw = () => post.render(scene, water.group);
  function hud() {
    const ev = eventAt(hour), nx = EVENTS.find(q => q.from > hour) || EVENTS[0], tm = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`, line = ev ? ev.name + (ev.id === 'match' ? '  ' + show.score() : ev.id === 'party' && hour < 20.8 ? '  Fireworks at 20:50' : '') : `${nx.name} at ${tm(nx.from)}`; if ($('nowt').textContent !== line) { $('nowt').textContent = line; $('nowl').textContent = ev ? 'Happening now' : 'Next'; $('nowgo').textContent = ev ? 'Watch' : 'Skip to it'; } if (watch) { if (watch.hidden) nextWatch(1); bar(); }
    const { x, y, z } = me.pos;
    $('coords').textContent = `X ${Math.round(x)} · Y ${Math.round(y)} · Z ${Math.round(z)}`;
    drawMini(); const hh = Math.floor(hour), mm = Math.floor((hour % 1) * 6) * 10; $('clock').textContent = `${hh}:${String(mm).padStart(2, '0')}`; if (document.activeElement !== $('time')) $('time').value = hour; $('alt').textContent = me.mode === 'fly' || me.pos.y > 90 ? Math.round(me.pos.y) + ' m high' : me.ride ? Math.round(me.speed * 3.6) + ' km/h' : '';
    if (touch) {
      const label = me.ride?.type === 'car' ? 'Brake' : 'Up';
      if ($('bup').textContent !== label) $('bup').textContent = label;
    }
    const t = me.nearest(), pr = $('prompt'); pr.hidden = !(t || me.ride); const k = touch ? '' : 'E  '; const busHint = transit.prompt(); if (busHint) { pr.hidden = false; pr.textContent = (transit.riding || busHint.startsWith("Board ") ? k : "") + busHint; } else if (me.ride) pr.textContent = k + 'Get out' + (!touch && me.ride.type === 'car' ? '   ·   Space  Brake' : ''); else if (t) pr.textContent = k + (t.g ? { car: 'Drive', bike: 'Ride the bike', boat: 'Take the boat' }[t.type] : 'Talk to ' + t.name); document.body.classList.toggle('fly', me.mode === 'fly'); $('bfly').setAttribute('aria-pressed', me.mode === 'fly'); $('buse').disabled = pr.hidden;
    let b = '', d = 105; for (const [nm, x, y] of PL) { const p = w.map(x, y), q = Math.hypot(p[0] - me.pos.x, p[1] - me.pos.z); if (q < d) { d = q; b = nm; } } if (b && b !== area && me.mode !== 'fly') toast(b); if (b) area = b;
  }
  function labels() { life.list.forEach((p, i) => { const e = names[i], d = Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); const bub = p.bub > 0 && !(p.wait > 0); if (e.on !== (bub ? p.txt : '')) { e.on = bub ? p.txt : ''; e.b.textContent = e.on; e.classList.toggle('say', bub); } if (p.hidden || d > (bub ? 44 : watch ? 0 : 13) || paused || photo) { if (e.style.display !== 'none') e.style.display = 'none'; return; } v.set(p.x, p.y + 2.2, p.z).project(cam); if (v.z > 1) { e.style.display = 'none'; return; } e.style.display = 'block'; e.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px)`; e.style.opacity = w.clamp(((bub ? 44 : 13) - d) / 4); }); }
  const validateMineTraversal = () => {
    const m=w.mine, p=me, dt=1/60, route=[
      [0,32,20],[39,32,40],[39,36,40],[0,36,40],[0,64,40],[39,64,60],[39,68,60],[0,68,60],
      [0,96,60],[39,96,80],[39,100,80],[0,100,80],[0,92,80],[39,92,80],[39,96,80],[5,96,60],
      [5,92,60],[5,68,60],[39,68,60],[39,64,60],[5,64,40],[0,64,40],[0,36,40],[39,36,40],
      [39,32,40],[5,32,20],[0,32,20],[0,-40,0,true]
    ];
    const saved={pos:p.pos.clone(),vel:p.vel.clone(),yaw:p.yaw,mode:p.mode,air:p.air,speed:p.speed,act:p.act,ph:p.ph,tilt:p.tilt,
      camYaw:p.cam.yaw,camPitch:p.cam.pitch,camAt:{...p.cam.at},fade:p.mineFade,cooldown:p.mineTransitionCooldown,
      inp:{x:p.inp.x,y:p.inp.y,up:p.inp.up,run:p.inp.run,jump:p.inp.jump}};
    const walk=[]; let time=now;
    try {
      for(const run of [false,true]) for(const entryU of [-4,0,4]) {
        const [sx,,sz]=m.toWorld(entryU,-40,0); p.pos.set(sx,w.heightAt(sx,sz)+.1,sz); p.vel.set(0,0,0); p.mode='walk'; p.air=0; p.mineTransitionCooldown=0; p.cam.pitch=0;
        p.inp.x=0; p.inp.y=0; p.inp.run=run; p.inp.up=0; p.inp.jump=false;
        let reached=0, failed=null;
        for(const [u,v,depth,out] of route) {
          let ok=false;
          for(let frame=0;frame<3600;frame++,time+=dt) {
            const q=m.toLocal(p.pos.x,p.pos.z,p.pos.y),du=u-q.u,dv=v-q.v,
              dx=du*Math.cos(m.yaw)-dv*Math.sin(m.yaw),dz=-du*Math.sin(m.yaw)-dv*Math.cos(m.yaw),dist=Math.hypot(dx,dz);
            if(out ? q.v < -35 && Math.abs(p.pos.y-w.heightAt(p.pos.x,p.pos.z))<1.6 : dist<.8 && Math.abs(q.depth-depth)<1.2) { ok=true; break; }
            p.cam.yaw=Math.atan2(dx,dz); p.inp.y=1; p.update(dt,time);
          }
          p.inp.y=0;
          if(!ok) { const q=m.toLocal(p.pos.x,p.pos.z,p.pos.y); failed={goal:[u,v,depth],at:[q.u,q.v,q.depth]}; break; }
          reached++; for(let frame=0;frame<24;frame++,time+=dt) p.update(dt,time);
        }
        walk.push({style:run?'run':'walk',portalU:entryU,reached,of:route.length,failed});
      }
      const fly=[];
      const flight=(u,v,depth,startY,yaw,pitch,direction,frames) => {
        const [x,,z]=m.toWorld(u,v,depth); p.pos.set(x,startY,z); p.vel.set(0,0,0); p.mode='fly'; p.air=0; p.mineTransitionCooldown=0;
        p.cam.yaw=yaw; p.cam.pitch=pitch; p.inp.x=0; p.inp.y=direction; p.inp.up=0; p.inp.run=false; p.inp.jump=false;
        for(let i=0;i<frames;i++,time+=dt) p.update(dt,time);
        p.inp.y=0; return m.toLocal(p.pos.x,p.pos.z,p.pos.y);
      };
      const [entryX,,entryZ]=m.toWorld(0,-15,0), inbound=flight(0,-15,0,w.heightAt(entryX,entryZ)+1.3,m.yaw-Math.PI,Math.atan2(20,30),1,100);
      fly.push({direction:'in',u:inbound.u,v:inbound.v,depth:inbound.depth,passed:inbound.v>30&&inbound.depth>17});
      const rampDepth=25*20/30, exit=flight(0,25,rampDepth,m.y-rampDepth+1,m.yaw,-Math.atan2(20,30),1,100);
      fly.push({direction:'out',u:exit.u,v:exit.v,depth:exit.depth,passed:exit.v < -20});
      return {walk,fly,passed:walk.every(x=>!x.failed&&x.reached===x.of)&&fly.every(x=>x.passed)};
    } finally {
      p.pos.copy(saved.pos); p.vel.copy(saved.vel); p.yaw=saved.yaw; p.mode=saved.mode; p.air=saved.air; p.speed=saved.speed; p.act=saved.act; p.ph=saved.ph; p.tilt=saved.tilt;
      p.cam.yaw=saved.camYaw; p.cam.pitch=saved.camPitch; Object.assign(p.cam.at,saved.camAt); p.mineFade=saved.fade; p.mineTransitionCooldown=saved.cooldown;
      Object.assign(p.inp,saved.inp); p.update(0,time);
    }
  };
  const D = { transit, hold: false, free: null, post, step, me, cam, life, show, startWatch, endWatch, startPhoto, endPhoto, snap, get photo() { return photo; }, get watch() { return watch; }, land, nature, gl, places, vehicles, scene, sand, w, play, open, validateMineTraversal, get hour() { return hour; }, set hour(h) { hour = h; }, quality: i => { auto = false; quality(i); } }; window.dranlandia = D;
  await tick(96, 'Opening the island'); land.update(cam.position, true); step(.016); await tick(100, ''); document.body.classList.add('ready'); $('go').disabled = false; if (!touch) $('go').focus({ focusVisible: false }); requestAnimationFrame(t => { last = t; frame(t); });
}
