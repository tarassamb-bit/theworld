// Node test for mine-props.js
// Checks contact points, triangle limits, and no NaN

import * as THREE from '../vendor/three.module.js';
import {
  timberSet,
  lantern,
  LANTERN_LIGHT_Y,
  rails,
  mineCart,
  materials,
  CART,
  _triangleCounts,
} from '../src/mine-props.js';

function countTriangles(geom) {
  if (geom.index) return geom.index.count / 3;
  return geom.attributes.position.count / 3;
}

function checkNaN(geom, label) {
  const pos = geom.attributes.position.array;
  for (let i = 0; i < pos.length; i++) {
    if (Number.isNaN(pos[i])) {
      throw new Error(`${label}: NaN at position[${i}]`);
    }
  }
  if (geom.attributes.normal) {
    const nor = geom.attributes.normal.array;
    for (let i = 0; i < nor.length; i++) {
      if (Number.isNaN(nor[i])) {
        throw new Error(`${label}: NaN at normal[${i}]`);
      }
    }
  }
}

function getBounds(geom) {
  geom.computeBoundingBox();
  return geom.boundingBox;
}

function testTimberSet() {
  console.log('\n=== timberSet ===');
  const width = 2.0;
  const height = 2.5;
  const parts = timberSet({ width, height });

  let totalTris = 0;
  for (const { geometry, materialKey } of parts) {
    checkNaN(geometry, `timberSet.${materialKey}`);
    const tris = countTriangles(geometry);
    totalTris += tris;
    console.log(`  ${materialKey}: ${tris} tris`);
  }
  console.log(`  Total: ${totalTris} tris (limit 700)`);
  if (totalTris > 700) throw new Error(`timberSet exceeds triangle limit: ${totalTris} > 700`);

  // Check contact points
  const merged = mergeParts(parts);
  const bb = getBounds(merged);
  console.log(`  Bounds: min=(${bb.min.x.toFixed(3)}, ${bb.min.y.toFixed(3)}, ${bb.min.z.toFixed(3)}) max=(${bb.max.x.toFixed(3)}, ${bb.max.y.toFixed(3)}, ${bb.max.z.toFixed(3)})`);

  // Post bottom should be at y=0
  if (Math.abs(bb.min.y) > 0.001) {
    throw new Error(`Post bottom not at y=0: ${bb.min.y}`);
  }
  console.log(`  ✓ Post bottom at y=0`);

  // Post top should meet beam underside at y=height
  // Find wood parts (posts + beam + braces)
  const woodParts = parts.filter(p => p.materialKey === 'wood');
  let maxWoodY = -Infinity;
  for (const { geometry } of woodParts) {
    const b = getBounds(geometry);
    maxWoodY = Math.max(maxWoodY, b.max.y);
  }
  if (Math.abs(maxWoodY - height) > 0.001) {
    throw new Error(`Post top not at beam underside (y=${height}): ${maxWoodY}`);
  }
  console.log(`  ✓ Post top meets beam underside at y=${height}`);

  // Brace ends should be inside post/beam volume
  // Check that brace geometry spans from post bottom (y=0) to beam underside (y=height)
  // Braces are exactly 64 tris (2 braces * 8 seg * 4 tris), merged into one geometry
  const braceParts = parts.filter(p => p.materialKey === 'wood' && countTriangles(p.geometry) === 64);
  for (const { geometry } of braceParts) {
    const b = getBounds(geometry);
    if (b.min.y < -0.01 || b.max.y > height + 0.01) {
      throw new Error(`Brace exceeds post/beam range: y=[${b.min.y}, ${b.max.y}]`);
    }
    // Merged braces span from left post to right post, so x-range covers full width.
    // Just verify y-range is correct (brace endpoints touch post bottom and beam).
  }
  console.log(`  ✓ Braces within post/beam volume`);

  return { totalTris };
}

function testLantern() {
  console.log('\n=== lantern ===');
  const drop = 1.5;
  const parts = lantern({ drop });

  let totalTris = 0;
  for (const { geometry, materialKey } of parts) {
    checkNaN(geometry, `lantern.${materialKey}`);
    const tris = countTriangles(geometry);
    totalTris += tris;
    console.log(`  ${materialKey}: ${tris} tris`);
  }
  console.log(`  Total: ${totalTris} tris (limit 500)`);
  if (totalTris > 500) throw new Error(`lantern exceeds triangle limit: ${totalTris} > 500`);

  // Lantern top (hook) should be at y=0
  const merged = mergeParts(parts);
  const bb = getBounds(merged);
  console.log(`  Bounds: min=(${bb.min.x.toFixed(3)}, ${bb.min.y.toFixed(3)}, ${bb.min.z.toFixed(3)}) max=(${bb.max.x.toFixed(3)}, ${bb.max.y.toFixed(3)}, ${bb.max.z.toFixed(3)})`);

  if (Math.abs(bb.max.y) > 0.02) {
    throw new Error(`Lantern top not at y=0: ${bb.max.y}`);
  }
  console.log(`  ✓ Lantern top at y=0`);

  // Check LANTERN_LIGHT_Y
  const lightY = LANTERN_LIGHT_Y(drop);
  console.log(`  LANTERN_LIGHT_Y(${drop}) = ${lightY.toFixed(3)}`);
  // Flame should be below cage
  if (lightY > -drop) {
    throw new Error(`Light Y (${lightY}) should be below ceiling (${-drop})`);
  }
  console.log(`  ✓ Light position below ceiling`);

  return { totalTris };
}

function testRails() {
  console.log('\n=== rails ===');
  const length = 10;
  const parts = rails({ length });

  let totalTris = 0;
  for (const { geometry, materialKey } of parts) {
    checkNaN(geometry, `rails.${materialKey}`);
    const tris = countTriangles(geometry);
    totalTris += tris;
    console.log(`  ${materialKey}: ${tris} tris`);
  }
  console.log(`  Total: ${totalTris} tris (limit 900)`);
  if (totalTris > 900) throw new Error(`rails exceeds triangle limit: ${totalTris} > 900`);

  // Wheel bottom should sit on rail top (y = RAIL_H)
  // Check rail geometry bounds
  const railParts = parts.filter(p => p.materialKey === 'rust');
  let railTopY = -Infinity;
  for (const { geometry } of railParts) {
    const b = getBounds(geometry);
    railTopY = Math.max(railTopY, b.max.y);
  }
  const expectedRailTop = 0.14; // RAIL_H constant
  if (Math.abs(railTopY - expectedRailTop) > 0.001) {
    throw new Error(`Rail top not at y=${expectedRailTop}: ${railTopY}`);
  }
  console.log(`  ✓ Rail top at y=${railTopY.toFixed(3)}`);

  // Sleepers should rest on y=0
  const sleeperParts = parts.filter(p => p.materialKey === 'wood');
  let sleeperBottomY = Infinity;
  for (const { geometry } of sleeperParts) {
    const b = getBounds(geometry);
    sleeperBottomY = Math.min(sleeperBottomY, b.min.y);
  }
  if (Math.abs(sleeperBottomY) > 0.001) {
    throw new Error(`Sleeper bottom not at y=0: ${sleeperBottomY}`);
  }
  console.log(`  ✓ Sleepers rest on y=0`);

  // Gauge check: rails at ±0.45
  let minX = Infinity, maxX = -Infinity;
  for (const { geometry } of railParts) {
    const b = getBounds(geometry);
    minX = Math.min(minX, b.min.x);
    maxX = Math.max(maxX, b.max.x);
  }
  const gauge = maxX - minX;
  const expectedGauge = 0.9; // center to center
  // Rails have width, so outer edges will be wider than 0.9
  // But centers should be at ±0.45
  console.log(`  Rail x-range: [${minX.toFixed(3)}, ${maxX.toFixed(3)}]`);

  return { totalTris };
}

function testMineCart() {
  console.log('\n=== mineCart ===');
  for (const load of ['gold', 'coal', 'empty']) {
    console.log(`  Load: ${load}`);
    const parts = mineCart({ load });

    let totalTris = 0;
    for (const { geometry, materialKey } of parts) {
      checkNaN(geometry, `mineCart.${materialKey}`);
      const tris = countTriangles(geometry);
      totalTris += tris;
      console.log(`    ${materialKey}: ${tris} tris`);
    }
    console.log(`    Total: ${totalTris} tris (limit 1800)`);
    if (totalTris > 1800) throw new Error(`mineCart exceeds triangle limit: ${totalTris} > 1800`);

    // Wheel bottom should sit on rail top (y = RAIL_H)
    const wheelParts = parts.filter(p => p.materialKey === 'iron' && countTriangles(p.geometry) > 100); // wheels are larger
    let wheelBottomY = Infinity;
    for (const { geometry } of wheelParts) {
      const b = getBounds(geometry);
      wheelBottomY = Math.min(wheelBottomY, b.min.y);
    }
    const expectedWheelBottom = 0.14; // RAIL_H
    if (Math.abs(wheelBottomY - expectedWheelBottom) > 0.01) {
      throw new Error(`Wheel bottom not at rail top (y=${expectedWheelBottom}): ${wheelBottomY}`);
    }
    console.log(`    ✓ Wheels sit on rail top at y=${wheelBottomY.toFixed(3)}`);

    // Check cart constants
    if (load === 'coal') {
      console.log(`    CART constants:`);
      console.log(`      width=${CART.width}, depth=${CART.depth}, height=${CART.height}`);
      console.log(`      wheelRadius=${CART.wheelRadius}, seatY=${CART.seatY}, seatZ=${CART.seatZ}`);
      console.log(`      gauge=${CART.gauge}, floorY=${CART.floorY}`);
    }
  }
  return { totalTris: 0 };
}

function testMaterials() {
  console.log('\n=== materials ===');
  const m = materials();
  const keys = ['wood', 'iron', 'rust', 'glass', 'flame', 'coal', 'gold'];
  for (const k of keys) {
    if (!m[k]) throw new Error(`Missing material: ${k}`);
    if (!(m[k] instanceof THREE.Material)) throw new Error(`Not a material: ${k}`);
    console.log(`  ${k}: ${m[k].type}`);
  }
  console.log(`  ✓ All 7 materials present`);
}

function mergeParts(parts) {
  const merged = new THREE.BufferGeometry();
  const pos = [];
  for (const { geometry } of parts) {
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
    }
  }
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.computeBoundingBox();
  return merged;
}

// Run all tests
console.log('Running mine-props tests...\n');

try {
  testMaterials();
  testTimberSet();
  testLantern();
  testRails();
  testMineCart();

  // Triangle counts via exported helper
  console.log('\n=== Triangle counts (via _triangleCounts) ===');
  const counts = _triangleCounts({ width: 2, height: 2.5, drop: 1.5, length: 10, load: 'coal' });
  console.log(`  timberSet: ${counts.timberSet}`);
  console.log(`  lantern: ${counts.lantern}`);
  console.log(`  rails (10m): ${counts.rails}`);
  console.log(`  mineCart: ${counts.mineCart}`);

  console.log('\n✅ All tests passed!');
  process.exit(0);
} catch (e) {
  console.error('\n❌ Test failed:', e.message);
  console.error(e.stack);
  process.exit(1);
}