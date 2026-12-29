import * as THREE from 'three';
import * as w from './world.js';
import { loadAssets } from './assets.js';
import { makeLand } from './land.js';
import { makeWater } from './water.js';
import { makeSky } from './sky.js';
import { makeNature } from './nature.js';
import { plan, buildPlaces, SQUARE } from './places.js';
import { Crowd } from './people.js';
import { makeLife, makeCar, makeBike, makeBoat, settle, buildPaths } from './life.js';
import { makePlayer } from './player.js';
import { makeSound } from './sound.js';

const $ = id => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
const touch = matchMedia('(pointer:coarse)').matches, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const tick = (n, s) => new Promise(r => { $('fill').style.width = n + '%'; $('status').textContent = s; setTimeout(r, 20); });
boot().catch(e => { console.error(e); $('status').textContent = 'The island could not load here: ' + (e.message || e) + '. Try Chrome, Edge or Safari on a computer.'; });

async function boot() {
  const u = v => ({ value: v }), U = { time: u(0), night: u(0), day: u(1), sun: u(new THREE.Vector3(0, 1, 0)), sunDir: u(new THREE.Vector3(0, 1, 0)), sunColor: u(new THREE.Color()), zenith: u(new THREE.Color()), fog: u(new THREE.Color()), fogD: u(.000135), focus: u(new THREE.Vector3()), eye: u(new THREE.Vector3()), fwd: u(new THREE.Vector3()), sunL: u(new THREE.Color()), hemiS: u(new THREE.Color()), hemiG: u(new THREE.Color()), px: u(600) };
  const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, .3, 16000); scene.fog = new THREE.FogExp2('#fff', U.fogD.value);
  await tick(8, 'Loading the island'); const pics = loadAssets(touch); plan(); await w.load(); const art = await pics; U.art = art; await tick(22, 'Raising the mountain'); const T = w.textures();
  await tick(34, 'Filling the sea'); const land = makeLand(T, U, art), water = makeWater(T, U), sky = makeSky(scene, U); scene.add(land.group, water.group);
  await tick(52, 'Building the villages'); const places = buildPlaces(U, scene);
  await tick(68, 'Planting the forests'); const nature = makeNature(T, U, art, gl); scene.add(nature.group);
  await tick(84, 'Waking everyone up'); buildPaths([[...SQUARE, 6.4], [...w.map(891, 497), 3.5], [...w.map(178, 670), 3.5]]);
  const crowd = new Crowd(31); scene.add(crowd.mesh); const life = makeLife(U, places, crowd, scene), vehicles = [];
  const colors = ['#e2725b', '#4f9d8f', '#f2b84b', '#5b86b8', '#c9606f', '#7a9e57', '#9b7cc8'];
  places.start.cars.forEach(([x, z, r], i) => { const v = makeCar(U, colors[i % 7]); v.yaw = r; scene.add(v.g); settle(v, x, z, r, 1e9); vehicles.push(v); });
  places.start.bikes.forEach(([x, z, r], i) => { const v = makeBike(U, colors[(i + 1) % 7]); v.yaw = r; scene.add(v.g); settle(v, x, z, r, 1e9); vehicles.push(v); });
  places.start.boats.forEach(([x, z, r, k]) => { const v = makeBoat(U, k); v.yaw = r; v.level = w.waterAt(x, z) > 100 ? w.D.lake.y : 0; scene.add(v.g); v.g.position.set(x, v.level, z); vehicles.push(v); });
  const me = makePlayer(crowd, cam, vehicles, life), I = me.inp, C = me.cam, snd = makeSound(); vehicles.forEach(v => { v.v = 0; if (v.type === 'boat') me.float(v, v.g.position.x, v.g.position.z, 0); });
  // warm light from the nearest lamps at night
  const glow = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffb765', 0, 24, 1.6); scene.add(l); return l; });
  let hour = 8.6, day = true, playing = false, q = 1, now = 0, paused = false;
  me.goto(...w.map(577, 520), 2.6);

  // ---------------------------------------------------------- quality
  const LV = [{ n: 'Low', pr: .8, sh: 0, g: .3, l: .55 }, { n: 'Medium', pr: 1, sh: 90, g: .65, l: .8 }, { n: 'High', pr: 1.5, sh: 125, g: 1, l: 1 }, { n: 'Best', pr: 2, sh: 150, g: 1, l: 1.35 }]; let lv = touch ? 1 : 2, auto = true;
  const quality = i => { lv = w.clamp(i, 0, 3); const s = LV[lv]; gl.setPixelRatio(Math.min(devicePixelRatio, s.pr)); sky.sun.castShadow = s.sh > 0; if (s.sh) sky.size(s.sh); nature.quality = s.g * (lv === 3 ? 1.2 : 1); land.quality = s.l; size(); $('q').querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === (auto ? 0 : lv + 1))); };
  const size = () => { gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); U.px.value = gl.domElement.height * .9; }; addEventListener('resize', size);
  ['Auto', ...LV.map(l => l.n)].forEach((n, i) => { const b = el('button', '', n); b.onclick = () => { auto = !i; quality(i ? i - 1 : lv); }; $('q').append(b); }); quality(lv);

  // ---------------------------------------------------------- map
  const PL = [['Main village', 566, 497], ['Harbor', 664, 368], ['Your villa', 402, 742], ['Lighthouse', 1083, 224], ['Mountain top', 235, 515], ['High lake', 330, 476], ['Waterfall', 414, 548], ['Mine', 236.6, 614.5], ['South beach', 600, 703], ['Desert', 716, 570], ['Lookout tower', 809, 500], ['Tree houses', 469, 401], ['West village', 176, 676], ['East village', 897, 499], ['Sea wall', 464, 291], ['Farms', 474, 643]];
  const mc = $('mapc'), mw = 1025, mh = 705; mc.width = mw; mc.height = mh; const pic = document.createElement('canvas'); pic.width = mw; pic.height = mh;
  { const g = pic.getContext('2d'), im = g.createImageData(mw, mh), pal = [[0, 0, 0], [233, 128, 108], [84, 150, 84], [240, 202, 120], [168, 158, 170], [168, 206, 102], [250, 230, 172]]; for (let k = 0, j = 0; j < mh; j++) for (let i = 0; i < mw; i++, k++) { const h = w.H[k]; let c; const x = w.X0 + i * w.CELL, z = w.Z0 + j * w.CELL; if (h < .05 || w.inLake(x, z) || w.RIVD[k] < 8) { const d = h < .05 ? w.clamp(-h / 34) : .1; c = [w.lerp(112, 38, d), w.lerp(206, 126, d), w.lerp(226, 186, d)]; } else { const s = 1 + w.clamp((w.H[k] - w.H[k + mw + 1]) * -.05, -.38, .3), r = w.roadAt(x, z) > 120 ? .75 : 0, sn = w.clamp((h - 400) / 60); c = pal[w.MAT[k]].map((v, n) => w.lerp(w.lerp(v, [255, 244, 222][n], r), 250, sn) * s); } im.data.set([c[0], c[1], c[2], 255], k * 4); } g.putImageData(im, 0, 0); }
  const toMap = (x, z) => [(x - w.X0) / w.CELL, (z - w.Z0) / w.CELL], arrow = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(Math.PI - a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .72, s * .8); g.lineTo(0, s * .4); g.lineTo(-s * .72, s * .8); g.closePath(); g.fillStyle = '#d6127e'; g.strokeStyle = '#fff'; g.lineWidth = s * .28; g.stroke(); g.fill(); g.restore(); };
  function drawMap() { const g = mc.getContext('2d'); g.drawImage(pic, 0, 0); for (const r of life.list) if (!r.hidden) { const [a, b] = toMap(r.x, r.z); g.fillStyle = '#17324a'; g.beginPath(); g.arc(a, b, 3.2, 0, 7); g.fill(); } arrow(g, ...toMap(me.pos.x, me.pos.z), me.yaw, 15); }
  for (const [n, x, y] of PL) { const b = el('button', 'pin', n), [a, c] = toMap(...w.map(x, y)); b.style.left = a / mw * 100 + '%'; b.style.top = c / mh * 100 + '%'; if (n === 'Lookout tower') b.style.marginTop = '-24px'; b.onclick = e => { e.stopPropagation(); travel(x, y); }; $('pins').append(b); const l = el('button', '', n); l.onclick = () => travel(x, y); $('list').append(l); }
  const travel = (x, y) => { const p = w.map(x, y); me.p; if (me.mode === 'fly') me.fly(false); me.goto(p[0], p[1], Math.atan2(w.map(560, 520)[0] - p[0], w.map(560, 520)[1] - p[1])); C.pitch = .18; land.update(me.pos, true); open(null); };
  mc.onclick = e => { const r = mc.getBoundingClientRect(), x = w.X0 + (e.clientX - r.left) / r.width * w.W, z = w.Z0 + (e.clientY - r.top) / r.height * w.L; if (me.mode === 'fly') me.fly(false); me.goto(x, z); land.update(me.pos, true); open(null); };
  const mini = $('mini'), mg = mini.getContext('2d'); mini.width = mini.height = 260;
  function drawMini() { const [x, y] = toMap(me.pos.x, me.pos.z), r = me.mode === 'fly' ? 130 : 58; mg.imageSmoothingEnabled = true; mg.fillStyle = '#267eba'; mg.fillRect(0, 0, 260, 260); mg.drawImage(pic, x - r, y - r, r * 2, r * 2, 0, 0, 260, 260); for (const p of life.list) if (!p.hidden) { const [a, b] = toMap(p.x, p.z); mg.fillStyle = '#17324a'; mg.beginPath(); mg.arc(130 + (a - x) / r * 130, 130 + (b - y) / r * 130, 4, 0, 7); mg.fill(); } arrow(mg, 130, 130, me.yaw, 15); }
  mini.onclick = () => open('map');

  // ---------------------------------------------------------- panels, talking, hints
  function open(n) { for (const k of ['map', 'menu']) $(k).hidden = k !== n; paused = !!n; if (n) { document.exitPointerLock?.(); keys.clear(); if (n === 'map') drawMap(); } else if (playing) $('view').focus(); }
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => open(null)); $('bmenu').onclick = () => open('menu'); $('bmap').onclick = () => open('map');
  $('time').oninput = e => { hour = +e.target.value; }; $('run').onclick = () => { day = !day; $('run').textContent = day ? 'Time is moving' : 'Time is stopped'; $('run').setAttribute('aria-pressed', day); }; $('snd').onclick = () => { $('snd').textContent = snd.toggle() ? 'Sound is on' : 'Sound is off'; };
  let talkT = 0, who = null; const say = p => { who = p; p.talk = 7; talkT = 7; $('who').textContent = p.name; $('job').textContent = p.title; $('line').textContent = life.say(p, hour); $('talk').hidden = false; };
  const use = () => { const p = me.use(); if (p) say(p); }; let toastT = 0; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); toastT = 3; };
  const flyT = () => { me.fly(me.mode !== 'fly'); toast(me.mode === 'fly' ? 'Flying' : 'Walking'); }, view = () => { C.first = !C.first; };
  $('bfly').onclick = flyT; $('buse').onclick = use; $('prompt').onclick = use;

  // ---------------------------------------------------------- keys, mouse, touch
  const keys = new Set(), KEYS = { KeyF: flyT, KeyE: use, KeyC: view, KeyM: () => open($('map').hidden ? 'map' : null), Escape: () => open(paused ? null : 'menu'), KeyN: () => $('snd').click() };
  addEventListener('keydown', e => { if (!playing) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); play(); } return; } if (e.target.tagName === 'INPUT' && e.code.startsWith('Arrow')) return; if (paused && !['KeyM', 'Escape'].includes(e.code)) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat && !e.ctrlKey && !e.metaKey) KEYS[e.code]?.(); keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  const cv = $('view'), rot = (x, y, k) => { C.yaw -= x * k; C.pitch = w.clamp(C.pitch + y * k * .85, C.first ? -1.4 : -.62, 1.45); me.dragged(); };
  let stick = null, look = null, pinch = 0; const pts = new Map();
  cv.addEventListener('pointerdown', e => { if (!playing || paused) return; cv.focus(); if (e.pointerType === 'mouse') { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); try { const p = cv.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } return; } cv.setPointerCapture(e.pointerId); if (e.clientX < innerWidth * .42 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.hidden = false; } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', e => { if (document.pointerLockElement === cv) return rot(w.clamp(e.movementX, -150, 150), w.clamp(e.movementY, -150, 150), .0023); if (stick?.id === e.pointerId) { let x = (e.clientX - stick.x) / 56, y = (e.clientY - stick.y) / 56; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.vx = x; stick.vy = -y; stick.run = l > 1.45; $('knob').style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (look?.id === e.pointerId) { rot(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? .0042 : .0058); look.x = e.clientX; look.y = e.clientY; } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (stick?.id === e.pointerId) { stick = null; $('stick').hidden = true; } if (look?.id === e.pointerId) look = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); C.dist = w.clamp(C.dist * Math.exp(e.deltaY * .0011), 2.2, 32); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
  let up = 0; for (const [id, v] of [['bup', 1], ['bdown', -1]]) { const b = $(id); b.addEventListener('pointerdown', e => { up = v; b.setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => up = 0); }
  function input() { const k = (...a) => a.some(c => keys.has(c)) ? 1 : 0; I.x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); I.y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'); I.run = !!k('ShiftLeft', 'ShiftRight'); I.jump = !!k('Space') || up > 0; I.up = k('Space') - k('ControlLeft', 'KeyQ') + up; if (stick?.vx !== undefined) { I.x = stick.vx; I.y = stick.vy; I.run = stick.run; } if (paused) I.x = I.y = I.up = I.jump = 0; }

  function play() { if (playing) return; playing = true; document.body.classList.add('play'); snd.start(); C.yaw = 2.6; C.pitch = .2; C.at.copy(me.pos); cv.focus(); toast('Main village'); land.update(me.pos, true); setTimeout(() => $('help').classList.add('off'), 14000); }
  $('go').onclick = play;

  // ---------------------------------------------------------- every frame
  const names = life.list.map(p => { const e = el('div', 'name', p.name); $('names').append(e); return e; }), v = new THREE.Vector3(); let last = 0, area = '', slow = 0, fast = 0, n = 0, acc = 0, sec = 0; const near = [];
  function frame(ms) {
    requestAnimationFrame(frame); const raw = (ms - last) / 1000; last = ms; if (D.hold) return; step(Math.min(.05, Math.max(.001, raw))); acc += raw; n++;
    if (acc > 2) { const f = n / acc; $('fps').textContent = Math.round(f) + ' frames per second'; if (auto && playing && !document.hidden && f > 3) { if (f < 34) { slow++; fast = 0; } else if (f > 57) fast++; else slow = fast = 0; if (slow > 1 && lv > 0) { quality(lv - 1); slow = fast = 0; auto = true; D.down = true; } else if (fast > 6 && lv < 2 && !D.down) { quality(lv + 1); fast = 0; } } acc = n = 0; }
  }
  function step(dt) {
    now += dt; U.time.value = now; if (day && !paused) hour = (hour + dt / 75) % 24; input(); me.update(paused ? 0 : dt, now);
    if (!playing && !D.free) { const a = calm ? 2.2 : 2.2 + now * .035, r = 1500; cam.position.set(-250 + Math.sin(a) * r * 1.35, 560, 60 + Math.cos(a) * r); cam.lookAt(-150, 60, 40); if (innerWidth > 800) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * .16, 0, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .14, innerWidth, innerHeight); } else if (cam.view?.enabled) cam.clearViewOffset();
    if (D.free) { cam.position.set(...D.free[0]); cam.lookAt(...D.free[1]); }
    cam.near = cam.position.y - w.heightAt(cam.position.x, cam.position.z) > 160 ? 3 : .3; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const foc = D.free ? cam.position.clone().lerp(v.set(...D.free[1]), Math.min(1, 14 / cam.position.distanceTo(v))) : playing ? me.pos : cam.position; U.focus.value.copy(D.free ? foc : playing ? me.pos : cam.position); life.update(dt, now, hour, me.pos); crowd.flush(); places.update(dt, now); sky.update(hour, now, foc); land.update(cam.position, D.hold); water.update(cam.position); U.eye.value.copy(cam.position); cam.getWorldDirection(U.fwd.value); nature.update(cam, foc);
    if ((sec -= dt) < 0) { sec = .22; near.length = 0; if (U.night.value > .05) { for (const l of places.lamps) { const d = (l[0] - foc.x) ** 2 + (l[2] - foc.z) ** 2; if (d < 4900) near.push([d, l]); } near.sort((a, b) => a[0] - b[0]); } glow.forEach((g, i) => { g.intensity = near[i] ? U.night.value * 42 : 0; if (near[i]) g.position.set(near[i][1][0] + .3, near[i][1][1], near[i][1][2]); }); if (playing) hud(); }
    if (playing) labels(); if ((talkT -= dt) < 0 && !$('talk').hidden) $('talk').hidden = true; if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
    const h = w.heightAt(me.pos.x, me.pos.z), m = w.matAt(me.pos.x, me.pos.z), lo = Math.max(0, 1 - me.pos.y / 60); snd.update(dt, now, { high: w.clamp(me.pos.y / 500), speed: me.speed, sea: h < 6 || m === w.BEACH ? lo : lo * .22, water: Math.max(w.clamp(1 - Math.hypot(me.pos.x - w.POOL.x, me.pos.y - 150, me.pos.z - w.POOL.z) / 260), w.riverDist(me.pos.x, me.pos.z) < 40 ? .3 : 0), motor: me.ride && me.ride.type !== 'bike', birds: U.day.value > .6 && (m === w.FOREST || m === w.VILLAGE || m === w.FARM) && me.pos.y - h < 60, step: !me.ride && (me.act === 'walk' || me.act === 'run') ? me.speed : 0 });
    gl.render(scene, cam);
  }
  function hud() {
    drawMini(); const hh = Math.floor(hour), mm = Math.floor((hour % 1) * 6) * 10; $('clock').textContent = `${hh}:${String(mm).padStart(2, '0')}`; if (document.activeElement !== $('time')) $('time').value = hour; $('alt').textContent = me.mode === 'fly' || me.pos.y > 90 ? Math.round(me.pos.y) + ' m high' : me.ride ? Math.round(me.speed * 3.6) + ' km/h' : '';
    const t = me.nearest(), pr = $('prompt'); pr.hidden = !(t || me.ride); const k = touch ? '' : 'E  '; if (me.ride) pr.textContent = k + 'Get out'; else if (t) pr.textContent = k + (t.g ? { car: 'Drive', bike: 'Ride the bike', boat: 'Take the boat' }[t.type] : 'Talk to ' + t.name); document.body.classList.toggle('fly', me.mode === 'fly'); $('bfly').setAttribute('aria-pressed', me.mode === 'fly'); $('buse').disabled = pr.hidden;
    let b = '', d = 105; for (const [nm, x, y] of PL) { const p = w.map(x, y), q = Math.hypot(p[0] - me.pos.x, p[1] - me.pos.z); if (q < d) { d = q; b = nm; } } if (b && b !== area && me.mode !== 'fly') toast(b); if (b) area = b;
  }
  function labels() { life.list.forEach((p, i) => { const e = names[i], d = Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); if (p.hidden || d > 26 || paused) { if (e.style.display !== 'none') e.style.display = 'none'; return; } v.set(p.x, p.y + 2.2, p.z).project(cam); if (v.z > 1) { e.style.display = 'none'; return; } e.style.display = 'block'; e.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px)`; e.style.opacity = w.clamp((26 - d) / 7); }); }
  const D = { hold: false, free: null, step, me, cam, life, land, nature, gl, places, vehicles, scene, w, play, open, get hour() { return hour; }, set hour(h) { hour = h; }, quality: i => { auto = false; quality(i); } }; window.dranlandia = D;
  await tick(96, 'Opening the island'); land.update(cam.position, true); step(.016); await tick(100, ''); document.body.classList.add('ready'); $('go').disabled = false; if (!touch) $('go').focus({ focusVisible: false }); requestAnimationFrame(t => { last = t; frame(t); });
}
