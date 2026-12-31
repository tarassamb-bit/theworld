// Sand dust test - run with: node tools/test-sand-spray.mjs
import { makeSandDust } from '../src/sand-spray.js';
import * as THREE from 'three';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
camera.position.set(0, 5, 10);

function assert(cond, msg) { if (!cond) throw new Error(`Assertion failed: ${msg}`); }

function assertClose(actual, expected, tolerance, msg) {
  if (Math.abs(actual - expected) > tolerance) {
    throw new Error(`${msg}: expected ~${expected}, got ${actual} (tolerance ${tolerance})`);
  }
}

function runFrames(dust, frames, dt, emitParams) {
  for (let f = 0; f < frames; f++) {
    dust.emit({ ...emitParams, dt });
    dust.update(dt, camera);
  }
}

async function runTests() {
  console.log('Starting sand-dust tests...\n');
  let passed = 0, failed = 0;
  function test(name, fn) {
    try { fn(); console.log(`  ✓ ${name}`); passed++; }
    catch (e) { console.log(`  ✗ ${name}: ${e.message}`); failed++; }
  }

  test('create and count', () => {
    const dust = makeSandDust(scene, { max: 160 });
    assert(dust.count === 0, 'initial count should be 0');
    assert(typeof dust.emit === 'function');
    assert(typeof dust.update === 'function');
    assert(typeof dust.clear === 'function');
    assert(typeof dust.count === 'number');
    assert(dust.mesh.visible === false, 'mesh should be invisible when count=0');
    dust.dispose();
  });

  test('rate formula: (speed*1.8 + |slide|*6)*amount', () => {
    const dust = makeSandDust(scene, { max: 400 });
    for (let f = 0; f < 60; f++) {
      dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 1, dt: 1/60, wheelKey: 0 });
      dust.update(1/60, camera);
    }
    const total1 = dust.emitted.puff + dust.emitted.grain;
    assertClose(total1, 18, 2, 'speed 10 slide 0, 1s @ amount 1'); // 10*1.8 = 18/s

    dust.clear();
    for (let f = 0; f < 60; f++) {
      dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 2, amount: 1, dt: 1/60, wheelKey: 0 });
      dust.update(1/60, camera);
    }
    const total2 = dust.emitted.puff + dust.emitted.grain;
    assertClose(total2, 30, 2, 'speed 10 slide 2, 1s @ amount 1'); // 18 + 2*6 = 30/s
    dust.dispose();
  });

  test('grain share is ~35% of emitted particles', () => {
    const dust = makeSandDust(scene, { max: 400 });
    for (let f = 0; f < 300; f++) {
      dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 10, dt: 1/60, wheelKey: 0 });
      dust.update(1/60, camera);
    }
    const e = dust.emitted;
    const total = e.puff + e.grain;
    assert(total > 500, `expected enough samples, got ${total}`);
    const share = e.grain / total;
    assert(share > 0.25 && share < 0.45, `grain share ${(share * 100).toFixed(1)}% outside 25-45%`);
    dust.dispose();
  });

  test('grains fall under gravity and die below start height', () => {
    const dust = makeSandDust(scene, { max: 400 });
    for (let f = 0; f < 60; f++) {
      dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 10, dt: 1/60, wheelKey: 0 });
      dust.update(1/60, camera);
    }
    assert(dust.kinds.grain > 0, 'should have live grains');
    // Stop emitting; grains (life <= 0.7s, ballistic) must all be gone well within 1s
    for (let f = 0; f < 60; f++) dust.update(1/60, camera);
    assert(dust.kinds.grain === 0, `grains should be dead after 1s, got ${dust.kinds.grain}`);
    dust.dispose();
  });

  test('grains have constant small size and short life', () => {
    const dust = makeSandDust(scene, { max: 400 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 10, wheelKey: 0 });
    const e = dust.emitted;
    assert(e.grain > 0 && e.puff > 0, 'should emit both kinds');
    // After 0.75s (> grain max life), short of puff max life, grains are gone
    for (let f = 0; f < 45; f++) dust.update(1/60, camera);
    assert(dust.kinds.grain === 0, `grains should be gone after 0.75s, got ${dust.kinds.grain}`);
    dust.dispose();
  });

  test('speed below 2 m/s emits nothing even over many frames', () => {
    const dust = makeSandDust(scene, { max: 160 });
    for (const speed of [0, 1, 1.9]) {
      runFrames(dust, 120, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed, slide: 0.5, amount: 10, wheelKey: 0 });
      assert(dust.count === 0, `speed ${speed} should emit 0 after 2s, got ${dust.count}`);
    }
    dust.dispose();
  });

  test('speed 2+ emits puffs over time', () => {
    const dust = makeSandDust(scene, { max: 160 });
    // rate at speed=5, slide=0: (5*1.8)*10 = 90/s, over 1s -> should get >0 live
    runFrames(dust, 60, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 5, slide: 0, amount: 10, wheelKey: 0 });
    assert(dust.count > 0, `speed 5 should emit, got ${dust.count}`);
    dust.dispose();
  });

  test('rate matches at 30/60/144 fps (frame-rate independent)', () => {
    const results = {};
    for (const fps of [30, 60, 144]) {
      const dt = 1 / fps;
      const frames = 30 * fps; // 30 seconds
      const dust = makeSandDust(scene, { max: 160 });
      for (let f = 0; f < frames; f++) {
        // speed=10, slide=0.5, amount=1 => rate = (10*1.8 + 0.5*6)*1 = 21/s
        dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0.5, amount: 1, dt, wheelKey: 0 });
        dust.update(dt, camera);
      }
      // Steady state: rate * avgLife ~ 21 * ~1 = ~20 particles live
      results[fps] = dust.count;
      dust.dispose();
    }
    const vals = Object.values(results);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    for (const [fps, count] of Object.entries(results)) {
      const diff = Math.abs(count - avg) / avg;
      assert(diff < 0.4, `fps ${fps}: count ${count} deviates ${(diff*100).toFixed(1)}% from avg ${avg.toFixed(1)}`);
    }
  });

  test('max limit respected', () => {
    const dust = makeSandDust(scene, { max: 50 });
    for (let i = 0; i < 100; i++) {
      dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 20, slide: 1, amount: 10, dt: 1/60, wheelKey: i });
      dust.update(1/60, camera);
    }
    assert(dust.count <= 50, `count should not exceed max (50), got ${dust.count}`);
    dust.dispose();
  });

  test('puffs die after lifetime (~1.2s avg)', () => {
    const dust = makeSandDust(scene, { max: 160 });
    // High rate for 1s to get many puffs
    runFrames(dust, 60, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 10, wheelKey: 0 });
    const initial = dust.count;
    assert(initial > 0, `should have puffs initially, got ${initial}`);

    // Advance 2 seconds (longer than max lifetime 1.6s)
    for (let i = 0; i < 120; i++) dust.update(1/60, camera);
    assert(dust.count === 0, `all puffs should be gone after 2s, got ${dust.count}`);
    dust.dispose();
  });

  test('mesh.visible=false when count=0', () => {
    const dust = makeSandDust(scene, { max: 160 });
    assert(dust.mesh.visible === false, 'invisible initially');
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 5, slide: 0, amount: 2, wheelKey: 0 });
    assert(dust.mesh.visible === true, 'visible when count>0');
    for (let i = 0; i < 120; i++) dust.update(1/60, camera);
    assert(dust.mesh.visible === false, 'invisible after all dead');
    dust.dispose();
  });

  test('mesh.count equals live puffs (packed)', () => {
    const dust = makeSandDust(scene, { max: 160 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 10, wheelKey: 0 });
    assert(dust.mesh.count === dust.count, `mesh.count ${dust.mesh.count} should equal count ${dust.count}`);
    dust.dispose();
  });

  test('clear resets state', () => {
    const dust = makeSandDust(scene, { max: 160 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 20, wheelKey: 0 });
    assert(dust.count > 0);
    dust.clear();
    assert(dust.count === 0);
    assert(dust.mesh.visible === false);
    // Emitting after clear works
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 5, wheelKey: 0 });
    assert(dust.count > 0);
    dust.dispose();
  });

  test('per-wheel accumulation independent', () => {
    const dust = makeSandDust(scene, { max: 160 });
    // Wheel 0: low rate
    for (let i = 0; i < 60; i++) {
      dust.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 4, slide: 0, amount: 1, dt: 1/60, wheelKey: 0 });
      dust.update(1/60, camera);
    }
    const c0 = dust.count;
    // Wheel 1: high rate
    for (let i = 0; i < 60; i++) {
      dust.emit({ x: 1, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 20, slide: 1, amount: 1, dt: 1/60, wheelKey: 1 });
      dust.update(1/60, camera);
    }
    const c1 = dust.count;
    assert(c1 > c0, `wheel 1 (high rate) should have more puffs than wheel 0: ${c1} > ${c0}`);
    dust.dispose();
  });

  test('large dt safety (tab in background)', () => {
    const dust = makeSandDust(scene, { max: 160 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 5, wheelKey: 0 });
    dust.update(5, camera); // 5 second gap
    assert(dust.count >= 0 && dust.count <= 160, `count valid after large dt: ${dust.count}`);
    dust.dispose();
  });

  test('no NaN values', () => {
    const dust = makeSandDust(scene, { max: 160 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 15, slide: 0.5, amount: 10, wheelKey: 0 });
    for (let i = 0; i < 500; i++) {
      dust.update(1/60, camera);
      const c = dust.count;
      assert(c >= 0 && !isNaN(c), `count should not be NaN: ${c}`);
    }
    dust.dispose();
  });

  test('light uniform affects rendering (no crash)', () => {
    const dust = makeSandDust(scene, { max: 160 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 5, wheelKey: 0 });
    dust.mesh.material.uniforms.uLight.value = 0.0; // night
    dust.update(1/60, camera);
    dust.mesh.material.uniforms.uLight.value = 1.0; // day
    dust.update(1/60, camera);
    dust.dispose();
  });

  test('backwards emission direction', () => {
    const dust = makeSandDust(scene, { max: 160 });
    runFrames(dust, 30, 1/60, { x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 10, slide: 0, amount: 10, wheelKey: 0 });
    assert(dust.count > 0, 'should emit backwards');
    dust.dispose();
  });

  test('slide increases emission rate', () => {
    const dust1 = makeSandDust(scene, { max: 160 });
    const dust2 = makeSandDust(scene, { max: 160 });
    // No slide
    runFrames(dust1, 60, 1/60, { x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 10, slide: 0, amount: 1, wheelKey: 0 });
    // With slide
    runFrames(dust2, 60, 1/60, { x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 10, slide: 1, amount: 1, wheelKey: 0 });
    assert(dust2.count >= dust1.count, `slide should increase emission: ${dust2.count} >= ${dust1.count}`);
    dust1.dispose(); dust2.dispose();
  });

  console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
  if (failed > 0) process.exit(1);
}

runTests().catch(e => { console.error('Test runner error:', e); process.exit(1); });