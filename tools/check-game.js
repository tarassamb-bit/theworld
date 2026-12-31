// Dranlandia merge check. Plain JavaScript, no installs, no imports.
// Paste into the browser console (or run with any evaluate-on-the-page tool) on the game page.
// It starts by itself, stores a JSON report in window.__check when it is done, and restores the game afterwards.
//   window.__check = { running: true, done: false } while it works
//   window.__check = { running: false, done: true, report: { ...full JSON... } } when it stops
// Read it with:  JSON.stringify(window.__check.report, null, 2)
//
// How it works: the game's own loop is held (D.hold = true) and the player is stepped manually with
// window.dranlandia.me.update(dt, t). No other system ticks, so residents, buses, the clock and the sand
// are left untouched. The input object me.inp is scripted directly and restored after the run.
// No game files are changed and nothing is monkey-patched.

'use strict';

if (window.__check && window.__check.running) {
  console.log('Dranlandia check is already running. Read window.__check when it is done.');
} else {

window.__check = { running: true, done: false, report: null, startedAt: Date.now() };

const DT = 1 / 60;
const simWait = () => new Promise(r => setTimeout(r, 0));

let D = null;                       // window.dranlandia, set once the game is loaded

// ───────────────────────────────────────────────────────────── state snapshot: the player + every vehicle
const snapshot = () => {
  const me = D.me;
  const cars = D.vehicles.map(v => ({
    v, pos: v.g.position.clone(), quat: v.g.quaternion.clone(), yaw: v.yaw,
    speed: v.v, st: v.st, slide: v.slide, drift: v.drift, yr: v.yr, gap: v.gap,
    submerged: v.submerged, fall: v.fall, hold: v.hold, open: v.open,
    wheels: (v.wheels || []).map(wk => wk.children && wk.children[0] ? wk.children[0].rotation.x : null)
  }));
  return {
    me: { pos: me.pos.clone(), vel: me.vel.clone(), yaw: me.yaw, mode: me.mode, act: me.act, ride: me.ride, air: me.air, ph: me.ph,
          inp: { x: me.inp.x, y: me.inp.y, up: me.inp.up, run: me.inp.run, jump: me.inp.jump },
          cam: { yaw: me.cam.yaw, pitch: me.cam.pitch, dist: me.cam.dist, d: me.cam.d, first: me.cam.first, at: me.cam.at.clone() } },
    cars,
    hold: D.hold,
    ready: document.body.classList.contains('ready')
  };
};
const restoreMeCars = (s) => {
  const me = D.me;
  me.pos.copy(s.me.pos); me.vel.copy(s.me.vel); me.yaw = s.me.yaw; me.mode = s.me.mode; me.act = s.me.act;
  me.ride = s.me.ride; me.air = s.me.air; me.ph = s.me.ph;
  me.inp.x = s.me.inp.x; me.inp.y = s.me.inp.y; me.inp.up = s.me.inp.up; me.inp.run = s.me.inp.run; me.inp.jump = s.me.inp.jump;
  me.cam.yaw = s.me.cam.yaw; me.cam.pitch = s.me.cam.pitch; me.cam.dist = s.me.cam.dist; me.cam.d = s.me.cam.d; me.cam.first = s.me.cam.first; me.cam.at.copy(s.me.cam.at);
  for (const c of s.cars) {
    const v = c.v;
    v.g.position.copy(c.pos); v.g.quaternion.copy(c.quat); v.yaw = c.yaw;
    v.v = c.speed; v.st = c.st; v.slide = c.slide; v.drift = c.drift; v.yr = c.yr; v.gap = c.gap;
    v.submerged = c.submerged; v.fall = c.fall; v.hold = c.hold; v.open = c.open;
    (v.wheels || []).forEach((wk, i) => { if (wk.children && wk.children[0] && c.wheels[i] !== null) wk.children[0].rotation.x = c.wheels[i]; });
  }
};

// zero the state that makes a script-placed car produce NaN
const placeCar = (v, x, y, z, ry) => {
  v.v = 0; v.st = 0; v.slide = 0; v.drift = 0; v.yr = 0; v.gap = 0; v.submerged = false; v.fall = 0; v.hold = 0; v.open = false;
  v.yaw = ry || 0;
  v.g.position.set(x, y, z);
  v.g.rotation.set(0, v.yaw, 0);
};

const enterCar = (car) => {
  const me = D.me;
  const offsets = [[2.0, 0], [-2.0, 0], [0, 2.0], [0, -2.0], [2.6, 1.3], [-2.6, -1.3], [2.6, -1.3], [-2.6, 1.3]];
  const fx = car.g.position.x, fz = car.g.position.z;
  for (const [dx, dz] of offsets) {
    me.goto(fx + dx, fz + dz, Math.atan2(fx - (fx + dx), fz - (fz + dz)));
    const near = me.nearest();
    if (near === car) { me.use(); if (me.ride === car) return true; }
    if (me.ride === car) return true;
  }
  return false;
};

const zeroInp = () => { const inp = D.me.inp; inp.x = 0; inp.y = 0; inp.up = 0; inp.run = false; inp.jump = false; };

const isFlat = (x, z) => {
  const h = D.w.heightAt(x, z);
  if (!(h > 2)) return false;
  if (D.w.waterAt(x, z) !== -99) return false;
  if (D.w.inLake(x, z)) return false;
  const mat = D.w.matAt(x, z);
  if (mat === D.w.BEACH || mat === D.w.DESERT) return false;
  if (D.w.mine && Math.hypot(x - D.w.mine.x, z - D.w.mine.z) < 150) return false;
  if (D.w.isFree && !D.w.isFree(x, z, 16)) return false;    // no building or reserved plot there
  const probe = [[14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]];
  for (const [dx, dz] of probe) {
    if (Math.abs(D.w.heightAt(x + dx, z + dz) - h) > 0.6) return false;
  }
  return true;
};
const findFlatSpot = () => {
  const step = Math.max(4, (D.w.CELL || 4) * 4);
  for (let z = D.w.Z0 + 80; z < D.w.Z0 + D.w.L - 80; z += step) {
    for (let x = D.w.X0 + 80; x < D.w.X0 + D.w.W - 80; x += step) {
      if (isFlat(x, z)) return { x, z, y: D.w.heightAt(x, z), mat: D.w.matAt(x, z) };
    }
  }
  return null;
};

const normalCar = () => D.vehicles.find(v => v.type === 'car' && !v.fast) || null;

const waitReady = async () => {
  const t0 = Date.now();
  while (!window.dranlandia) {
    if (Date.now() - t0 > 90000) throw new Error('window.dranlandia never appeared (game not loaded?)');
    await new Promise(r => setTimeout(r, 250));
  }
};

const runAll = async () => {
  const t0 = performance.now();
  await waitReady();
  D = window.dranlandia;

  const snap = snapshot();
  const report = {
    tool: 'tools/check-game.js',
    url: String(location.href),
    date: new Date().toISOString(),
    note: 'check 2 (car on water) is expected to FAIL on this version; the car is supposed to sink instead of floating.',
    setup: { heldGameLoop: true, drivePath: 'D.me.update(dt, t) with D.hold = true', simSecondsReportedPerCheck: true, flatSpot: null },
    checks: {}
  };
  try {
    D.hold = true;                       // the game comes to a full stop; only me.update() runs below
    const spot = findFlatSpot();
    report.setup.flatSpot = spot;
    const car = normalCar();
    if (!spot) throw new Error('no flat ground found for the drive test');
    if (!car) throw new Error('no normal (non-fast) car vehicle found');

    report.checks['1'] = await checkLandDrive(spot, car);
    restoreMeCars(snap);                  // back to the original game state between checks
    zeroInp();
    report.checks['2'] = await checkCarOnWater(car);
    restoreMeCars(snap);                  // back to the original game state between checks
    zeroInp();
    report.checks['7'] = checkLoadedModules();
  } catch (e) {
    report.error = String((e && e.stack) || e);
  } finally {
    restoreMeCars(snap);
    const holdErr = [];
    try { D.hold = snap.hold; } catch (e) { holdErr.push(String(e)); }
    if (holdErr.length) report.restoreError = holdErr.join('; '); else report.restored = true;
    report.elapsedMs = Math.round(performance.now() - t0);
  }
  return report;
};

// ────────────────────────────────────────────────────────── check 1: land drive
// A fixed script of throttle, steering and hard braking on flat ground.
// Records t/x/y/z/speed/yaw/slide every 0.5 s so two versions of the game can be compared.
const checkLandDrive = async (spot, car) => {
  const me = D.me;
  const base = { name: 'land drive', status: 'fail' };
  const script = [
    { until: 0.5, inp: {} },                       // settle
    { until: 3.5, inp: { y: 1 } },                 // throttle, straight
    { until: 4.5, inp: { y: 1, x: 1 } },           // throttle and steer right
    { until: 5.0, inp: { y: 1 } },                 // throttle, straight
    { until: 7.0, inp: { jump: true, x: -1 } },    // hard braking in a left turn
    { until: 7.5, inp: {} }                        // stopped
  ];
  placeCar(car, spot.x, spot.y, spot.z, 0);
  if (!enterCar(car)) return Object.assign(base, { detail: 'could not enter the parked car' });
  const samples = [];
  let odo = 0, prevX = car.g.position.x, prevZ = car.g.position.z, t = 0;
  let i = 0;
  for (const seg of script) {
    zeroInp();
    Object.assign(me.inp, { x: 0, y: 0, up: 0, run: false, jump: false }, seg.inp);
    const end = Math.round(seg.until / DT);
    while (i < end) {
      t = (i + 1) * DT;
      me.update(DT, t);
      const p = car.g.position;
      odo += Math.hypot(p.x - prevX, p.z - prevZ);
      prevX = p.x; prevZ = p.z;
      if (t >= samples.length * 0.5 + 0.5 - 1e-9) {
        samples.push({ t: +t.toFixed(2), x: p.x, y: p.y, z: p.z, speed: car.v, speedMs: me.speed, yaw: car.yaw, slide: car.slide });
      }
      i++;
      if (i % 120 === 0) await simWait();
    }
  }
  zeroInp();
  const hasNaN = samples.some(s => ![s.x, s.y, s.z, s.speed, s.speedMs, s.yaw, s.slide].every(Number.isFinite));
  const maxSpeed = samples.reduce((a, s) => Math.max(a, Math.abs(s.speed)), 0);
  return Object.assign(base, {
    status: !hasNaN && odo > 40 ? 'pass' : 'fail',
    detail: !hasNaN ? (odo > 40 ? 'no NaN in samples; odometer ' + odo.toFixed(1) + ' m' : 'the car travelled only ' + odo.toFixed(1) + ' m (expected more than 40 m)') : 'NaN in at least one sample',
    hasNaN, odometer: +odo.toFixed(2), maxSpeed: +maxSpeed.toFixed(3),
    samples
  });
};

// ────────────────────────────────────────────────────────── check 2: car on water
// A normal car is put in the sea at (0, 840). After 5 s it must stay within 0.3 m of the surface,
// with at most 1 change of the submerged state.
const checkCarOnWater = async (car) => {
  const me = D.me;
  const base = { name: 'car on water', status: 'fail' };
  const x = 0, z = 840;
  const wl = D.w.waterAt(x, z);
  const ground = D.w.heightAt(x, z);
  placeCar(car, x, wl, z, 0);
  if (!enterCar(car)) return Object.assign(base, { detail: 'could not enter the car', waterLevel: wl, ground });
  zeroInp();                                    // no driver input for 20 s
  const samples = [];
  let flipsTotal = 0, flipsAfter5 = 0, lastSub = !!car.submerged, maxDevAfter5 = 0;
  let t = 0;
  const steps = Math.round(20 / DT);
  for (let i = 0; i < steps; i++) {
    t = (i + 1) * DT;
    me.update(DT, t);
    const sub = !!car.submerged;
    if (sub !== lastSub) { flipsTotal++; if (t > 5) flipsAfter5++; lastSub = sub; }
    if (t >= 5 && Number.isFinite(car.g.position.y)) maxDevAfter5 = Math.max(maxDevAfter5, Math.abs(car.g.position.y - wl));
    if (Math.abs(t - Math.round(t)) < DT / 2 || i === steps - 1) {
      samples.push({ t: +t.toFixed(2), y: car.g.position.y, aboveSurface: +(car.g.position.y - wl).toFixed(3), submerged: sub, speed: car.v });
    }
    if (i % 120 === 0) await simWait();
  }
  zeroInp();
  const pass = maxDevAfter5 <= 0.3 && flipsAfter5 <= 1;
  return Object.assign(base, {
    status: pass ? 'pass' : 'fail',
    detail: pass ? 'car floats within 0.3 m of the surface' : 'car did not hold the surface after 5 s',
    waterLevel: wl, ground, maxDevAfter5s: +maxDevAfter5.toFixed(3),
    submergedChangesTotal: flipsTotal, submergedChangesAfter5s: flipsAfter5,
    samples
  });
};

// ────────────────────────────────────────────────────────── check 7: loaded modules
const checkLoadedModules = () => {
  const base = { name: 'loaded modules', status: 'fail' };
  let entries = [];
  try { entries = performance.getEntriesByType('resource').map(e => e.name); } catch (e) { /* ignore */ }
  const modules = [];
  for (const name of entries) {
    if (!/\.m?js(\?|#|$)/.test(name)) continue;
    let url;
    try { url = new URL(name); } catch { continue; }
    const m = url.pathname.match(/(?:^|\/)([^/?#]+\.m?js)$/);
    if (!m) continue;
    if (!/\/(src|vendor)\//.test(url.pathname) && m[1] !== 'main.js') continue;
    modules.push({ src: url.pathname.replace(/^\//, ''), v: url.searchParams.get('v') });
  }
  const byPath = {};
  for (const m of modules) (byPath[m.src] = byPath[m.src] || new Set()).add(m.v === null ? '' : m.v);
  const duplicates = Object.keys(byPath).filter(k => byPath[k].size > 1).map(k => ({ src: k, versions: [...byPath[k]] }));
  modules.sort((a, b) => a.src.localeCompare(b.src));
  const entry = document.querySelector('script[type="module"][src]');
  return Object.assign(base, {
    status: duplicates.length === 0 ? 'pass' : 'fail',
    detail: duplicates.length === 0 ? 'no module loaded under two different ?v= values' : 'a module was loaded under two different ?v= values',
    moduleCount: modules.length,
    duplicates,
    modules,
    entryScript: entry ? entry.getAttribute('src') : null
  });
};

runAll().then(report => {
  window.__check.report = report;
  window.__check.done = true;
  window.__check.running = false;
  console.log('Dranlandia check finished. JSON report:');
  console.log(JSON.stringify(report, null, 2));
}, err => {
  window.__check.report = { error: String((err && err.stack) || err) };
  window.__check.done = true;
  window.__check.running = false;
  console.error('Dranlandia check failed to run:', err);
});

}
