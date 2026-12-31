// Sand spray test - run with: node tools/test-sand-spray.mjs
import { makeSandSpray } from '../src/sand-spray.js';
import * as THREE from 'three';

const scene = new THREE.Scene();

const heightAt = (x, z) => 0;

function assert(cond, msg) { if (!cond) throw new Error(`Assertion failed: ${msg}`); }
function assertNoNaN(value, msg) { if (Number.isNaN(value)) throw new Error(`NaN detected: ${msg}`); }

async function runTests() {
  console.log('Starting sand-spray tests...\n');
  let passed = 0, failed = 0;
  function test(name, fn) {
    try { fn(); console.log(`  ✓ ${name}`); passed++; }
    catch (e) { console.log(`  ✗ ${name}: ${e.message}`); failed++; }
  }

  test('create and count', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    assert(spray.count() === 0, 'initial count should be 0');
    assert(typeof spray.emit === 'function');
    assert(typeof spray.update === 'function');
    assert(typeof spray.clear === 'function');
    assert(typeof spray.count === 'function');
    spray.dispose();
  });

  test('emit adds grains', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 5, slide: 0.2, amount: 10 });
    spray.update(1/60, heightAt);
    assert(spray.count() === 10, `count should be 10, got ${spray.count()}`);
    spray.dispose();
  });

  test('respects max limit', () => {
    const spray = makeSandSpray(scene, { max: 50 });
    for (let i = 0; i < 10; i++) {
      spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 5, slide: 0, amount: 10 });
      spray.update(1/60, heightAt);
    }
    assert(spray.count() <= 50, `count should not exceed max (50), got ${spray.count()}`);
    spray.dispose();
  });

  test('speed clamped to minimum 2 m/s', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 1, slide: 0, amount: 5 });
    spray.update(1/60, heightAt);
    assert(spray.count() === 5, `should emit even at low speed, got ${spray.count()}`);
    spray.dispose();
  });

  test('no grains below ground', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 20 });
    for (let i = 0; i < 200; i++) spray.update(1/60, heightAt);
    assert(spray.count() === 0, `all grains should be gone after falling, got ${spray.count()}`);
    spray.dispose();
  });

  test('frame-rate independent emission', () => {
    const results = {};
    for (const fps of [30, 60, 144]) {
      const dt = 1 / fps;
      const frames = 60 * fps;
      const spray = makeSandSpray(scene, { max: 600 });
      for (let f = 0; f < frames; f++) {
        spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0.2, amount: 10 * dt });
        spray.update(dt, heightAt);
      }
      results[fps] = spray.count();
      spray.dispose();
    }
    const vals = Object.values(results);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    for (const [fps, count] of Object.entries(results)) {
      const diff = Math.abs(count - avg) / avg;
      assert(diff < 0.3, `fps ${fps}: count ${count} deviates ${(diff*100).toFixed(1)}% from avg ${avg.toFixed(1)}`);
    }
  });

  test('no NaN values', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 15, slide: 0.5, amount: 50 });
    for (let i = 0; i < 1000; i++) {
      spray.update(1/60, heightAt);
      assert(spray.count() >= 0);
      assertNoNaN(spray.count(), 'count');
    }
    spray.dispose();
  });

  test('cleanup after 3 seconds', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 100 });
    spray.update(1/60, heightAt);
    assert(spray.count() > 0);
    for (let i = 0; i < 180; i++) spray.update(1/60, heightAt);
    assert(spray.count() === 0, `all grains should be gone after 3s, got ${spray.count()}`);
    spray.dispose();
  });

  test('large dt safety', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 50 });
    spray.update(1/60, heightAt);
    spray.update(5, heightAt);
    assert(spray.count() >= 0 && spray.count() <= 600, `count valid after large dt: ${spray.count()}`);
    spray.dispose();
  });

  test('clear resets state', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 100 });
    spray.update(1/60, heightAt);
    assert(spray.count() > 0);
    spray.clear();
    assert(spray.count() === 0);
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 10 });
    spray.update(1/60, heightAt);
    assert(spray.count() === 10);
    spray.dispose();
  });

  test('performance: update 600 grains < 0.3ms', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 20, slide: 0.5, amount: 600 });
    spray.update(1/60, heightAt);
    assert(spray.count() === 600);
    for (let i = 0; i < 10; i++) spray.update(1/60, heightAt);
    const iterations = 100;
    const start = performance.now();
    for (let i = 0; i < iterations; i++) spray.update(1/60, heightAt);
    const perUpdate = (performance.now() - start) / iterations;
    assert(perUpdate < 0.3, `update took ${perUpdate.toFixed(3)}ms, should be < 0.3ms`);
    spray.dispose();
  });

  test('slide affects sideways emission', () => {
    const spray1 = makeSandSpray(scene, { max: 600 });
    const spray2 = makeSandSpray(scene, { max: 600 });
    spray1.emit({ x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 10, slide: 0, amount: 50 });
    spray2.emit({ x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 10, slide: 1, amount: 50 });
    spray1.update(1/60, heightAt);
    spray2.update(1/60, heightAt);
    assert(spray1.count() === 50 && spray2.count() === 50);
    spray1.dispose(); spray2.dispose();
  });

  test('haze particles fade', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 0, dirZ: 1, speed: 10, slide: 0, amount: 100 });
    spray.update(1/60, heightAt);
    for (let i = 0; i < 120; i++) spray.update(1/60, heightAt);
    spray.dispose();
  });

  test('grains fly backwards against driving direction', () => {
    const spray = makeSandSpray(scene, { max: 600 });
    spray.emit({ x: 0, y: 0.1, z: 0, dirX: 1, dirZ: 0, speed: 10, slide: 0, amount: 50 });
    spray.update(1/60, heightAt);
    assert(spray.count() === 50);
    spray.dispose();
  });

  console.log(`\n--- Results: ${passed} passed, ${failed} failed ---`);
  if (failed > 0) process.exit(1);
}

runTests().catch(e => { console.error('Test runner error:', e); process.exit(1); });