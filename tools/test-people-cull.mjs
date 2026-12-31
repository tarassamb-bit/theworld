// Node test for people.js culling and the far body. No browser, no GPU:
// builds a Crowd, places people, flushes, reads back what would be drawn.
// Run from the repo root:  node tools/test-people-cull.mjs
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`import { pathToFileURL } from 'node:url';
import path from 'node:path';
import process from 'node:process';
export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: pathToFileURL(path.join(process.cwd(), 'vendor', 'three.module.js')).href, shortCircuit: true };
  return next(spec, ctx);
}`));
// dynamic imports: the loader hook above must be registered first
const THREE = await import('three');
const { Crowd } = await import('../src/people.js');

const FULL_TRI = 4956, FAR_TRI = 656; // measured from the geometries; sanity-checked below
const tests = [], ok = (name, cond) => { tests.push([name, cond]); console.log((cond ? 'PASS' : 'FAIL') + '  ' + name); };
const positions = (mesh) => { const a = mesh.instanceMatrix.array, out = []; for (let i = 0; i < mesh.count; i++) out.push([+a[i * 16 + 12].toFixed(2), +a[i * 16 + 13].toFixed(2), +a[i * 16 + 14].toFixed(2)]); return out; };
const near = c => positions(c.mesh), far = c => positions(c.far);
const camAt = (x, y, z, tx, ty, tz) => { const c = new THREE.PerspectiveCamera(58, 16 / 9, .1, 2000); c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(); return c; };
const crowdWith = list => { const c = new Crowd(list.length); list.forEach((p, i) => { const col = new THREE.Color().setHSL((i * 37 % 360) / 360, .8, .5); c.look(i, col, '#888', '#444', '#222', (i % 4) + 1); c.place(i, p[0], p[1], p[2], 0, p[3] ?? 1); }); return c; };
const has = (list, p) => list.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < .01);
const tris = c => c.mesh.count * FULL_TRI + c.far.count * FAR_TRI;
{ // triangle counts are what body() and bodyFar() actually build
  const c = new Crowd(1);
  ok('full body triangle count is 4956', c.mesh.geometry.attributes.position.count / 3 === FULL_TRI);
  ok('far body triangle count is 656', c.far.geometry.attributes.position.count / 3 === FAR_TRI);
}
{ // camera looking down +z; a spread of people around it
  const list = [
    [0, 0, -300, 1],  // 0 player, far behind the camera: must still be drawn (full body)
    [3, 0, 20],       // 1 in view, near
    [-4, 0, 50],      // 2 in view, near
    [6, 0, 80],       // 3 in view, beyond 65 m: far body
    [0, 0, -80],      // 4 well behind the camera (beyond the safe margin): culled
    [1, 0, 18, 0],    // 5 hidden (scale 0): culled
    [7, 0, 62],       // 6 just inside the 65 m switch: near
    [-6, 0, 66],      // 7 just beyond the switch: far
  ];
  const c = crowdWith(list); c.cam = camAt(0, 1.7, 0, 0, 1.5, 100); c.flush();
  const n = near(c), f = far(c);
  ok('player drawn with the full body even behind the camera and > 65 m away', has(n, [0, 0, -300]));
  ok('near people in near mesh', has(n, [3, 0, 20]) && has(n, [-4, 0, 50]) && has(n, [7, 0, 62]));
  ok('far people in far mesh', has(f, [6, 0, 80]) && has(f, [-6, 0, 66]));
  ok('behind-camera person culled', !has(n, [0, 0, -80]) && !has(f, [0, 0, -80]));
  ok('hidden (scale 0) person culled', !has(n, [1, 0, 18]) && !has(f, [1, 0, 18]));
  ok('player is always instance 0 (full body slot 0)', Math.hypot(c.mesh.instanceMatrix.array[12] - 0, c.mesh.instanceMatrix.array[13] - 0, c.mesh.instanceMatrix.array[14] - (-300)) < .01);
  const before = list.length * FULL_TRI, after = tris(c);
  console.log(`     triangles before=${before} after=${after} (near x${c.mesh.count} full, far x${c.far.count} simple)`);
  ok('after is fewer triangles than before', after < before);
}
{ // same people, camera turned around: the previously hidden become visible
  const list = [[0, 0, -300], [3, 0, 60], [0, 0, -25], [-5, 0, -70]];
  const c = crowdWith(list); c.cam = camAt(0, 1.7, 0, 0, 1.5, -100); c.flush();
  const n = near(c), f = far(c);
  ok('near person now behind the camera is culled', !has(n, [3, 0, 60]) && !has(f, [3, 0, 60]));
  ok('behind-camera person visible after 180° turn (far, 70 m)', has(f, [-5, 0, -70]));
  ok('player kept after turn', has(n, [0, 0, -300]));
}
{ // sideways margin: near-behind people are kept, far-aside people culled
  const list = [[0, 0, -300], [20, 0, -6], [150, 0, 5]];
  const c = crowdWith(list); c.cam = camAt(0, 1.7, 0, 0, 1.5, 100); c.flush();
  const n = near(c), f = far(c);
  ok('close to the camera but behind it: kept (safe margin)', has(n, [20, 0, -6]));
  ok('far outside the frustum to the side: culled', !has(n, [150, 0, 5]) && !has(f, [150, 0, 5]));
}
{ // hysteresis on the near/far switch
  const list = [[0, 0, 0], [3, 0, 100]];
  const c = crowdWith(list); c.cam = camAt(0, 1.7, 0, 0, 1.5, 100); c.flush();
  const seq = [[100, 'far'], [62, 'far'], [54, 'near'], [64, 'near'], [66, 'far'], [55, 'far'], [54, 'near']];
  let hyst = true;
  for (const [d, want] of seq) {
    c.place(1, 3, 0, d, 0, 1); c.flush();
    const isFar = has(far(c), [3, 0, d]), isNear = has(near(c), [3, 0, d]);
    const got = isFar ? 'far' : isNear ? 'near' : 'culled';
    console.log(`     distance ${d}m -> ${got} (want ${want})`);
    if (got !== want) hyst = false;
  }
  ok('near/far switch uses hysteresis (65 m out, 55 m back)', hyst);
  ok('player kept through the whole hysteresis sequence', has(near(c), [0, 0, 0]));
}
{ // packed instances carry their own pose/colour data
  const list = [[0, 0, -100], [2, 0, 10], [3, 0, 90]];
  const c = crowdWith(list); c.cam = camAt(0, 1.7, 0, 0, 1.5, 100); c.flush();
  const want = { 0: 0, 1: 37, 2: 74 };
  const aF = c.mesh.geometry.getAttribute('cSkin'), aR = c.far.geometry.getAttribute('cSkin');
  const hueAt = (a, slot) => { const h = {}; return new THREE.Color(a.getX(slot), a.getY(slot), a.getZ(slot)).getHSL(h).h * 360; };
  const drawn = [];
  for (let i = 0; i < c.mesh.count; i++) drawn.push(hueAt(aF, i));
  for (let i = 0; i < c.far.count; i++) drawn.push(hueAt(aR, i));
  const close = (h, w) => Math.abs(h - w) < 2 || Math.abs(h - w - 360) < 2;
  ok('player colour survives packing into near mesh', drawn.some(h => close(h, want[0])));
  ok('near person colour survives packing', drawn.some(h => close(h, want[1])));
  ok('far person colour survives packing', drawn.some(h => close(h, want[2])));
}
{ // a person who walks out of view and back in is drawn again
  const list = [[0, 0, -100], [2, 0, 15]];
  const c = crowdWith(list); c.cam = camAt(0, 1.7, 0, 0, 1.5, 100); c.flush();
  c.place(1, 0, 0, -80, 0, 1); c.flush(); const out = !has(near(c), [0, 0, -80]) && !has(far(c), [0, 0, -80]);
  c.place(1, 2, 0, 15, 0, 1); c.flush(); const back = has(near(c), [2, 0, 15]);
  ok('person culled behind camera, drawn again when back in view', out && back);
}
{ // no camera at all (first frame): everyone drawn as near, none lost
  const list = [[0, 0, -100], [2, 0, 400], [3, 0, 10]];
  const c = crowdWith(list); c.flush();
  ok('without a camera everyone is drawn as a near person', c.mesh.count === 3 && c.far.count === 0);
}
const failed = tests.filter(t => !t[1]).length;
console.log(`\n${tests.length - failed}/${tests.length} checks passed`);
process.exit(failed ? 1 : 0);
