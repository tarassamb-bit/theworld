import { makeTrack, makeCart } from '../src/mine-cart.js';

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`  OK: ${msg}`);
}

function approxEqual(a, b, tol = 0.02) {
  return Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * tol + 1e-9;
}

function vecEqual(a, b, tol = 1e-6) {
  return Math.abs(a.x - b.x) < tol && Math.abs(a.y - b.y) < tol && Math.abs(a.z - b.z) < tol;
}

function runTests() {
  console.log('\n=== makeTrack tests ===');

  const points = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
    { x: 10, y: 0, z: 10 },
    { x: 0, y: 0, z: 10 },
  ];
  const track = makeTrack(points, { closed: true, radius: 2 });

  console.log(`Track length: ${track.length.toFixed(3)}`);
  assert(track.length > 40 && track.length < 50, `closed track length ~44 (got ${track.length.toFixed(3)})`);

  const start = track.at(0);
  assert(vecEqual(start.pos, { x: 0, y: 0, z: 0 }), 'at(0) returns first point');
  assert(Math.abs(start.forward.x - 1) < 1e-6, 'at(0) forward is +X');
  assert(Math.abs(start.grade) < 1e-6, 'at(0) grade is 0');

  const quarter = track.at(track.length / 4);
  console.log(`Quarter pos: (${quarter.pos.x.toFixed(3)}, ${quarter.pos.y.toFixed(3)}, ${quarter.pos.z.toFixed(3)})`);
  assert(Math.abs(quarter.pos.x - 10) < 2.5, 'quarter pos x near 10');
  assert(Math.abs(quarter.pos.z - 0) < 2.5 || Math.abs(quarter.pos.z - 10) < 2.5, 'quarter pos z near corner');

  const half = track.at(track.length / 2);
  console.log(`Half pos: (${half.pos.x.toFixed(3)}, ${half.pos.y.toFixed(3)}, ${half.pos.z.toFixed(3)})`);

  const nearest = track.nearest({ x: 5, y: 0, z: 0 });
  console.log(`nearest(5,0,0): s=${nearest.s.toFixed(3)}, dist=${nearest.distance.toFixed(6)}`);
  assert(approxEqual(nearest.s, 5, 0.05), 'nearest on straight segment');
  assert(nearest.distance < 1e-6, 'nearest distance ~0');

  const nearestCorner = track.nearest({ x: 10, y: 0, z: 5 });
  console.log(`nearest(10,0,5): s=${nearestCorner.s.toFixed(3)}, dist=${nearestCorner.distance.toFixed(3)}`);
  assert(nearestCorner.distance < 3, 'nearest to corner within radius');

  console.log('\n=== makeTrack with grade ===');
  const rampPoints = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 5, z: 10 },
    { x: 0, y: 10, z: 20 },
  ];
  const rampTrack = makeTrack(rampPoints, { radius: 1 });
  const rampAt = rampTrack.at(rampTrack.length / 2);
  console.log(`Ramp grade at middle: ${rampAt.grade.toFixed(3)}`);
  assert(Math.abs(rampAt.grade) > 0.3 && Math.abs(rampAt.grade) < 0.6, `grade magnitude ~sin(30°)=0.5 (got ${rampAt.grade.toFixed(3)})`);

  console.log('\n=== makeCart tests ===');
  const cart = makeCart(track, { s: 0 });

  console.log('\n--- Gravity on slope ---');
  const slopePoints = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: -10, z: 17.32 },
  ];
  const slopeTrack = makeTrack(slopePoints, { radius: 0.5 });
  const slopeCart = makeCart(slopeTrack, { s: 0 });
  const grade = Math.sin(Math.PI / 6);
  console.log(`Slope grade: ${grade.toFixed(3)}`);

  slopeCart.update(1, { throttle: 0, brake: false });
  console.log(`After 1s free fall: v=${slopeCart.getState().v.toFixed(3)} m/s`);
  assert(slopeCart.getState().v > 0, 'accelerates downhill');
  assert(slopeCart.getState().v < 20, 'speed reasonable');

  console.log('\n--- Rolling resistance ---');
  const flatTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 1000, y: 0, z: 0 },
  ]);
  const flatCart = makeCart(flatTrack, { s: 10 });
  for (let i = 0; i < 200; i++) {
    flatCart.update(0.1, { throttle: 1, brake: false });
  }
  const vBefore = flatCart.getState().v;
  flatCart.update(1, { throttle: 0, brake: false });
  const vAfter = flatCart.getState().v;
  console.log(`After 1s on flat: v=${vAfter.toFixed(3)} m/s (was ${vBefore.toFixed(3)})`);
  assert(vAfter < vBefore, 'slows due to rolling resistance');
  assert(vAfter > vBefore - 0.5, 'rolling resistance small');

  console.log('\n--- Throttle climbs 30° ramp ---');
  const climbTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 200, z: 346.4 },
  ], { radius: 0.5 });
  const climbCart = makeCart(climbTrack, { s: 0 });
  for (let i = 0; i < 200; i++) {
    climbCart.update(0.1, { throttle: 1, brake: false });
  }
  console.log(`After 20s full throttle up 30°: s=${climbCart.getState().s.toFixed(1)}, v=${climbCart.getState().v.toFixed(3)}`);
  assert(climbCart.getState().s > 5, 'moves forward up ramp');
  assert(climbCart.getState().v > 0.1, 'has positive velocity while climbing');

  console.log('\n--- Top speed 9 m/s ---');
  const longTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 1000, y: 0, z: 0 },
  ]);
  const speedCart = makeCart(longTrack, { s: 0 });
  for (let i = 0; i < 500; i++) {
    speedCart.update(0.1, { throttle: 1, brake: false });
  }
  console.log(`Max speed reached: ${speedCart.getState().v.toFixed(3)} m/s`);
  assert(approxEqual(speedCart.getState().v, 9, 0.02), `top speed ~9 m/s (got ${speedCart.getState().v.toFixed(3)})`);

  console.log('\n--- Brake holds on 30° slope ---');
  const brakeTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 0, y: -5, z: 8.66 },
  ], { radius: 0.5 });
  const brakeCart = makeCart(brakeTrack, { s: 1 });
  brakeCart.getState().v = 0;
  for (let i = 0; i < 100; i++) {
    brakeCart.update(0.1, { throttle: 0, brake: true });
  }
  console.log(`After 10s brake on 30° down: v=${brakeCart.getState().v.toFixed(6)}, s=${brakeCart.getState().s.toFixed(3)}`);
  assert(Math.abs(brakeCart.getState().v) < 0.01, 'brake holds (v~0)');
  assert(Math.abs(brakeCart.getState().s - 1) < 0.1, 'position held');

  console.log('\n--- Bumpers at ends ---');
  const bumperTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ]);
  const bumperCart = makeCart(bumperTrack, { s: 9.5 });
  bumperCart.getState().v = 5;
  bumperCart.update(1, { throttle: 0, brake: false });
  console.log(`After hitting end: s=${bumperCart.getState().s.toFixed(3)}, v=${bumperCart.getState().v.toFixed(3)}`);
  assert(bumperCart.getState().s <= 10 + 1e-3, 'stopped at end');
  assert(bumperCart.getState().v >= -0.1, 'no backward bounce');

  const bumperCart2 = makeCart(bumperTrack, { s: 0.5 });
  bumperCart2.getState().v = -5;
  bumperCart2.update(1, { throttle: 0, brake: false });
  console.log(`After hitting start: s=${bumperCart2.getState().s.toFixed(3)}, v=${bumperCart2.getState().v.toFixed(3)}`);
  assert(bumperCart2.getState().s >= -1e-3, 'stopped at start');
  assert(bumperCart2.getState().v <= 0.1, 'no forward bounce');

  console.log('\n--- Never leaves track, never NaN ---');
  const crazyTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 5, z: 0 },
    { x: 10, y: 5, z: 10 },
    { x: 0, y: -5, z: 10 },
    { x: 0, y: -5, z: 0 },
  ], { closed: true, radius: 2 });
  const crazyCart = makeCart(crazyTrack, { s: 0 });
  for (let i = 0; i < 1000; i++) {
    crazyCart.update(0.016, { throttle: (Math.random() - 0.5) * 2, brake: Math.random() < 0.1 });
    const state = crazyCart.getState();
    assert(!isNaN(state.s) && !isNaN(state.v), 'no NaN in state');
    assert(state.s >= 0 && state.s <= crazyTrack.length + 1e-3, 's in bounds');
    const pose = crazyCart.pose();
    assert(!isNaN(pose.position.x), 'pose position valid');
  }
  console.log('  OK: 1000 random steps, no NaN, stays on track');

  console.log('\n--- Fixed sub-step consistency (30/60/144 fps) ---');
  function simulate(fps, duration) {
    const t = makeTrack([
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 5, z: 8.66 },
      { x: 10, y: 5, z: 18.66 },
    ], { radius: 1 });
    const c = makeCart(t, { s: 0 });
    const dt = 1 / fps;
    const steps = Math.round(duration * fps);
    for (let i = 0; i < steps; i++) {
      c.update(dt, { throttle: 1, brake: false });
    }
    return c.getState();
  }

  const r30 = simulate(30, 10);
  const r60 = simulate(60, 10);
  const r144 = simulate(144, 10);
  console.log(`  30 fps:  s=${r30.s.toFixed(3)}, v=${r30.v.toFixed(3)}`);
  console.log(`  60 fps:  s=${r60.s.toFixed(3)}, v=${r60.v.toFixed(3)}`);
  console.log(`  144 fps: s=${r144.s.toFixed(3)}, v=${r144.v.toFixed(3)}`);
  const sDiff30_60 = Math.abs(r30.s - r60.s) / r60.s;
  const sDiff60_144 = Math.abs(r60.s - r144.s) / r144.s;
  const vDiff30_60 = Math.abs(r30.v - r60.v) / Math.max(0.001, r60.v);
  const vDiff60_144 = Math.abs(r60.v - r144.v) / Math.max(0.001, r144.v);
  console.log(`  s diff 30-60: ${(sDiff30_60*100).toFixed(2)}%, 60-144: ${(sDiff60_144*100).toFixed(2)}%`);
  console.log(`  v diff 30-60: ${(vDiff30_60*100).toFixed(2)}%, 60-144: ${(vDiff60_144*100).toFixed(2)}%`);
  assert(sDiff30_60 < 0.02 && sDiff60_144 < 0.02, `position within 2% (got ${(Math.max(sDiff30_60, sDiff60_144)*100).toFixed(2)}%)`);
  assert(vDiff30_60 < 0.02 && vDiff60_144 < 0.02, `velocity within 2% (got ${(Math.max(vDiff30_60, vDiff60_144)*100).toFixed(2)}%)`);

  console.log('\n--- pose() ---');
  const poseTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ]);
  const poseCart = makeCart(poseTrack, { s: 5 });
  const pose = poseCart.pose();
  console.log(`  position: (${pose.position.x.toFixed(3)}, ${pose.position.y.toFixed(3)}, ${pose.position.z.toFixed(3)})`);
  console.log(`  heading: ${pose.heading.toFixed(3)}, pitch: ${pose.pitch.toFixed(3)}, wheelAngle: ${pose.wheelAngle.toFixed(3)}`);
  assert(Math.abs(pose.position.x - 5) < 1e-6, 'pose position correct');
  assert(Math.abs(pose.heading + Math.PI/2) < 1e-3, 'heading along +X (forward is +X)');
  assert(Math.abs(pose.pitch) < 1e-6, 'pitch 0 on flat');

  console.log('\n--- canEnter() ---');
  const enterTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ]);
  const enterCart = makeCart(enterTrack, { s: 5 });
  enterCart.setState({ v: 0.3 });
  assert(enterCart.canEnter({ x: 5, y: 0, z: 1 }), 'enter: within 2.2m and slow');
  enterCart.setState({ v: 1 });
  assert(!enterCart.canEnter({ x: 5, y: 0, z: 1 }), 'enter: too fast');
  enterCart.setState({ v: 0.3 });
  assert(!enterCart.canEnter({ x: 5, y: 0, z: 3 }), 'enter: too far');

  console.log('\n--- exitSide() ---');
  const exitTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ]);
  const exitCart = makeCart(exitTrack, { s: 5 });
  let result = exitCart.exitSide(() => true);
  console.log(`  both free: side=${result.side}, pos=(${result.position.x.toFixed(1)}, ${result.position.z.toFixed(1)})`);
  assert(result.side === 'left' || result.side === 'right', 'picks a side');

  result = exitCart.exitSide((x, y, z) => z < 0);
  console.log(`  only left free: side=${result.side}`);
  assert(result.side === 'left', 'picks free side');

  result = exitCart.exitSide((x, y, z) => z > 0);
  console.log(`  only right free: side=${result.side}`);
  assert(result.side === 'right', 'picks free side');

  console.log('\n--- rattle() ---');
  const rattleTrack = makeTrack([
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 5, z: 8.66 },
  ], { radius: 0.5 });
  const rattleCart = makeCart(rattleTrack, { s: 1 });
  rattleCart.getState().v = 5;
  rattleCart.update(0.1, { throttle: 0, brake: false });
  const r = rattleCart.rattle();
  console.log(`  rattle at v=5 on slope: ${r.toFixed(3)}`);
  assert(r >= 0 && r <= 1, 'rattle in [0,1]');

  rattleCart.getState().v = 0;
  rattleCart.update(0.1, { throttle: 0, brake: true });
  const r2 = rattleCart.rattle();
  console.log(`  rattle at v=0: ${r2.toFixed(3)}`);
  assert(r2 >= 0 && r2 <= 1, 'rattle in [0,1] when stopped');

  console.log('\n=== ALL TESTS PASSED ===');
}

runTests();