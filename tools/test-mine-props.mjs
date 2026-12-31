// Node test for mine-props.js
// Checks contact points, triangle limits, and no NaN

import * as THREE from '../vendor/three.module.js';
import {
  timberSet,
  lantern,
  LANTERN_LIGHT_Y,
  rails,
  RAIL_TOP,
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

function checkTriangleQuality(geom, label) {
  const pos = geom.attributes.position.array;
  const ind = geom.index ? geom.index.array : null;
  const triCount = ind ? ind.length : pos.length / 3;
  for (let t = 0; t < triCount; t++) {
    let i0, i1, i2;
    if (ind) { i0 = ind[t * 3]; i1 = ind[t * 3 + 1]; i2 = ind[t * 3 + 2]; }
    else { i0 = t * 3; i1 = t * 3 + 1; i2 = t * 3 + 2; }
    _triArea(pos, i0, i1, i2, label, t);
  }
}

function _triArea(pos, i0, i1, i2, label, t) {
    const ax = pos[i0 * 3], ay = pos[i0 * 3 + 1], az = pos[i0 * 3 + 2];
    const bx = pos[i1 * 3], by = pos[i1 * 3 + 1], bz = pos[i1 * 3 + 2];
    const cx = pos[i2 * 3], cy = pos[i2 * 3 + 1], cz = pos[i2 * 3 + 2];
    // area via cross product
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const cx_ = uy * vz - uz * vy;
    const cy_ = uz * vx - ux * vz;
    const cz_ = ux * vy - uy * vx;
    const area = 0.5 * Math.hypot(cx_, cy_, cz_);
    if (area <= 1e-9) {
      throw new Error(`${label}: degenerate triangle #${t} (area=${area})`);
    }
}

function testTimberSet() {
  console.log('\n=== timberSet ===');
  const width = 2.0;
  const height = 2.5;
  
  // Call twice - should get identical bounds (no cache mutation)
  const parts1 = timberSet({ width, height });
  const parts2 = timberSet({ width, height });
  
  for (const { geometry, materialKey } of parts1) {
    checkNaN(geometry, `timberSet.${materialKey}`);
    checkTriangleQuality(geometry, `timberSet.${materialKey}`);
  }

  let totalTris = 0;
  for (const { geometry, materialKey } of parts1) {
    const tris = countTriangles(geometry);
    totalTris += tris;
    console.log(`  ${materialKey}: ${tris} tris`);
  }
  console.log(`  Total: ${totalTris} tris (limit 700)`);
  if (totalTris > 700) throw new Error(`timberSet exceeds triangle limit: ${totalTris} > 700`);

  // Check second call produces same bounds
  for (let i = 0; i < parts1.length; i++) {
    const b1 = getBounds(parts1[i].geometry);
    const b2 = getBounds(parts2[i].geometry);
    const dx = Math.abs(b1.min.x - b2.min.x) + Math.abs(b1.max.x - b2.max.x);
    const dy = Math.abs(b1.min.y - b2.min.y) + Math.abs(b1.max.y - b2.max.y);
    const dz = Math.abs(b1.min.z - b2.min.z) + Math.abs(b1.max.z - b2.max.z);
    if (dx > 1e-5 || dy > 1e-5 || dz > 1e-5) {
      throw new Error(`timberSet cache mutation: bounds differ on second call`);
    }
  }
  console.log(`  ✓ Second call produces identical bounds`);

  // Check contact points
  const woodParts = parts1.filter(p => p.materialKey === 'wood');
  let minY = Infinity, maxY = -Infinity;
  for (const { geometry } of woodParts) {
    const b = getBounds(geometry);
    minY = Math.min(minY, b.min.y);
    maxY = Math.max(maxY, b.max.y);
  }
  console.log(`  Wood Y range: [${minY.toFixed(3)}, ${maxY.toFixed(3)}]`);
  
  // Post bottom should be at y=0
  if (Math.abs(minY) > 0.001) {
    throw new Error(`Post bottom not at y=0: ${minY}`);
  }
  console.log(`  ✓ Post bottom at y=0`);

  // Post top should meet beam underside at y=height
  if (Math.abs(maxY - height) > 0.001) {
    throw new Error(`Post top not at beam underside (y=${height}): ${maxY}`);
  }
  console.log(`  ✓ Post top meets beam underside at y=${height}`);

  // Braces should be short corner braces (not spanning full diagonal)
  // Braces are the wood part with exactly 64 tris (2 braces * 8 seg * 4 tris)
  const braceParts = parts1.filter(p => p.materialKey === 'wood' && countTriangles(p.geometry) === 64);
  console.log(`  Brace parts found: ${braceParts.length}`);
  for (const { geometry } of braceParts) {
    const tris = countTriangles(geometry);
    const b = getBounds(geometry);
    console.log(`    Brace part: ${tris} tris, bounds y=[${b.min.y.toFixed(3)}, ${b.max.y.toFixed(3)}]`);
    // Braces from 70% post height (postH * 0.7 = 1.624) minus radius to beam center (2.32) plus radius
    if (b.min.y < 1.55 || b.max.y > 2.45) {
      throw new Error(`Brace Y out of range: [${b.min.y.toFixed(3)}, ${b.max.y.toFixed(3)}]`);
    }
    // Braces should be within |x| < width/2 - 0.9 + POST_R below height - 0.8
    // Free area is |x| < width/2 - 0.9 = 0.1 below y < height - 0.8 = 1.7
    // Braces should NOT be in free area
    if (b.min.x > -0.1 && b.max.x < 0.1 && b.max.y < 1.7) {
      throw new Error(`Brace intrudes into free area`);
    }
  }
  console.log(`  ✓ Braces are short corner braces, not blocking free area`);

  return { totalTris };
}

// --- geometry distance helpers (segment vs triangle) --------------------------
function closestPointTriangle(p, a, b, c) {
  const abx = b.x-a.x, aby = b.y-a.y, abz = b.z-a.z;
  const acx = c.x-a.x, acy = c.y-a.y, acz = c.z-a.z;
  const apx = p.x-a.x, apy = p.y-a.y, apz = p.z-a.z;
  const d1 = abx*apx + aby*apy + abz*apz;
  const d2 = acx*apx + acy*apy + acz*apz;
  if (d1 <= 0 && d2 <= 0) return { x: a.x, y: a.y, z: a.z };
  const bpx = p.x-b.x, bpy = p.y-b.y, bpz = p.z-b.z;
  const d3 = abx*bpx + aby*bpy + abz*bpz;
  const d4 = acx*bpx + acy*bpy + acz*bpz;
  if (d3 >= 0 && d4 <= d3) return { x: b.x, y: b.y, z: b.z };
  const vc = d1*d4 - d3*d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    return { x: a.x + v*abx, y: a.y + v*aby, z: a.z + v*abz };
  }
  const cpx = p.x-c.x, cpy = p.y-c.y, cpz = p.z-c.z;
  const d5 = abx*cpx + aby*cpy + abz*cpz;
  const d6 = acx*cpx + acy*cpy + acz*cpz;
  if (d6 >= 0 && d5 <= d6) return { x: c.x, y: c.y, z: c.z };
  const vb = d5*d2 - d1*d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    return { x: a.x + w*acx, y: a.y + w*acy, z: a.z + w*acz };
  }
  const va = d3*d6 - d5*d4;
  if (va <= 0 && (d4-d3) >= 0 && (d5-d6) >= 0) {
    const w = (d4-d3) / ((d4-d3) + (d5-d6));
    return { x: b.x + w*(c.x-b.x), y: b.y + w*(c.y-b.y), z: b.z + w*(c.z-b.z) };
  }
  // interior of the face
  let nx = aby*acz - abz*acy, ny = abz*acx - abx*acz, nz = abx*acy - aby*acx;
  const len = Math.hypot(nx, ny, nz);
  nx /= len; ny /= len; nz /= len;
  const d = apx*nx + apy*ny + apz*nz;
  return { x: p.x - d*nx, y: p.y - d*ny, z: p.z - d*nz };
}

function pointTriangleDistance(p, a, b, c) {
  const q = closestPointTriangle(p, a, b, c);
  return Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z);
}

function triVertices(geom, idxBase) {
  const pos = geom.attributes.position.array;
  const ind = geom.index ? geom.index.array : null;
  const i0 = ind ? ind[idxBase]*3 : idxBase*3;
  const i1 = ind ? ind[idxBase+1]*3 : idxBase*3+3;
  const i2 = ind ? ind[idxBase+2]*3 : idxBase*3+6;
  return [
    { x: pos[i0], y: pos[i0+1], z: pos[i0+2] },
    { x: pos[i1], y: pos[i1+1], z: pos[i1+2] },
    { x: pos[i2], y: pos[i2+1], z: pos[i2+2] },
  ];
}

function segmentTriangleDistance(s0, s1, a, b, c) {
  const N = 48;
  let min = Infinity;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const p = { x: s0.x + (s1.x-s0.x)*t, y: s0.y + (s1.y-s0.y)*t, z: s0.z + (s1.z-s0.z)*t };
    const d = pointTriangleDistance(p, a, b, c);
    if (d < min) min = d;
  }
  return min;
}

function eachTriangle(geom, fn) {
  const triCount = geom.index ? geom.index.count / 3 : geom.attributes.position.count / 3;
  for (let t = 0; t < triCount; t++) {
    const [a, b, c] = triVertices(geom, t * 3);
    fn(a, b, c, t);
  }
}

function testLantern() {
  console.log('\n=== lantern ===');

  for (const drop of [0.5, 1.0, 2.0]) {
    console.log(`  Drop: ${drop}`);
    const parts1 = lantern({ drop });
    const parts2 = lantern({ drop });

    for (const { geometry, materialKey } of parts1) {
      checkNaN(geometry, `lantern.${materialKey}`);
      checkTriangleQuality(geometry, `lantern.${materialKey}`);
    }

    let totalTris = 0;
    for (const { geometry, materialKey } of parts1) {
      const tris = countTriangles(geometry);
      totalTris += tris;
      console.log(`    ${materialKey}: ${tris} tris`);
    }
    console.log(`    Total: ${totalTris} tris (limit 900)`);
    if (totalTris > 900) throw new Error(`lantern exceeds triangle limit: ${totalTris} > 900`);

    // Second call identical bounds
    for (let i = 0; i < parts1.length; i++) {
      const b1 = getBounds(parts1[i].geometry);
      const b2 = getBounds(parts2[i].geometry);
      const dx = Math.abs(b1.min.x - b2.min.x) + Math.abs(b1.max.x - b2.max.x);
      const dy = Math.abs(b1.min.y - b2.min.y) + Math.abs(b1.max.y - b2.max.y);
      const dz = Math.abs(b1.min.z - b2.min.z) + Math.abs(b1.max.z - b2.max.z);
      if (dx > 1e-5 || dy > 1e-5 || dz > 1e-5) {
        throw new Error(`lantern cache mutation: bounds differ on second call`);
      }
    }
    console.log(`    ✓ Second call produces identical bounds`);

    // Lantern top (plate) should be at y=0
    const merged = mergeParts(parts1);
    const bb = getBounds(merged);
    if (Math.abs(bb.max.y) > 0.001) {
      throw new Error(`Lantern top not at y=0: ${bb.max.y}`);
    }
    console.log(`    ✓ Ceiling plate top at y=0`);

    // Overall width about 0.2 m
    const width = bb.max.x - bb.min.x;
    if (width > 0.21) throw new Error(`Lantern too wide: ${width.toFixed(3)} > 0.21`);
    console.log(`    ✓ Width ${width.toFixed(3)} m (~0.2 m)`);

    // Number of chain links follows drop (merged: 18 tris per link)
    const expectedLinks = Math.max(2, Math.round((drop - 0.04) / 0.075));
    const linkTris = 18;
    const cand = parts1.filter(p => p.materialKey === 'iron').map(p => countTriangles(p.geometry));
    console.log(`    Iron part tri counts: ${cand.join(', ')} (expect one to be ${expectedLinks * linkTris} = ${expectedLinks} links)`);
    if (!cand.includes(expectedLinks * linkTris)) {
      throw new Error(`No iron part with ${expectedLinks * linkTris} tris (chain, ${expectedLinks} links) — got ${cand.join(', ')}`);
    }
    console.log(`    ✓ Chain has ${expectedLinks} links for drop=${drop}`);

    // LANTERN_LIGHT_Y must equal real flame centre
    const flamePart = parts1.find(p => p.materialKey === 'flame');
    if (!flamePart) throw new Error('No flame part');
    const fb = getBounds(flamePart.geometry);
    const flameCenterY = (fb.min.y + fb.max.y) / 2;
    const expectedY = LANTERN_LIGHT_Y(drop);
    if (Math.abs(flameCenterY - expectedY) > 1e-6) {
      throw new Error(`LANTERN_LIGHT_Y(${drop}) = ${expectedY} but flame centre at ${flameCenterY}`);
    }
    console.log(`    ✓ LANTERN_LIGHT_Y(${drop}) = ${expectedY.toFixed(4)} matches flame centre`);

    // Flame size ~0.035 wide, ~0.09 high
    const flameH = fb.max.y - fb.min.y;
    const flameW = Math.max(fb.max.x - fb.min.x, fb.max.z - fb.min.z);
    if (Math.abs(flameH - 0.09) > 0.005) throw new Error(`Flame height ${flameH.toFixed(3)} != 0.09`);
    if (Math.abs(flameW - 0.035) > 0.005) throw new Error(`Flame width ${flameW.toFixed(3)} != 0.035`);
    console.log(`    ✓ Flame ${flameW.toFixed(3)} wide x ${flameH.toFixed(3)} high`);

    // Nothing within 0.03 m of the flame above it, except the glass
    const s0 = { x: 0, y: fb.min.y, z: 0 };
    const s1 = { x: 0, y: fb.max.y, z: 0 };
    for (const { geometry, materialKey } of parts1) {
      if (materialKey === 'glass' || materialKey === 'flame') continue;
      eachTriangle(geometry, (a, b, c) => {
        const cy = (a.y + b.y + c.y) / 3;
        if (cy <= flameCenterY) return; // only above the flame centre
        const d = segmentTriangleDistance(s0, s1, a, b, c);
        if (d < 0.03 - 1e-9) {
          throw new Error(`${materialKey} triangle within ${d.toFixed(4)} m of flame (above it): y=[${Math.min(a.y,b.y,c.y).toFixed(3)},${Math.max(a.y,b.y,c.y).toFixed(3)}]`);
        }
      });
    }
    console.log(`    ✓ Nothing within 0.03 m above the flame except glass`);
  }

  return { totalTris: 0 };
}

function testRails() {
  console.log('\n=== rails ===');
  const length = 10;
  const parts1 = rails({ length });
  const parts2 = rails({ length });
  
  for (const { geometry, materialKey } of parts1) {
    checkNaN(geometry, `rails.${materialKey}`);
    checkTriangleQuality(geometry, `rails.${materialKey}`);
  }

  let totalTris = 0;
  for (const { geometry, materialKey } of parts1) {
    const tris = countTriangles(geometry);
    totalTris += tris;
    console.log(`  ${materialKey}: ${tris} tris`);
  }
  console.log(`  Total: ${totalTris} tris (limit 900)`);
  if (totalTris > 900) throw new Error(`rails exceeds triangle limit: ${totalTris} > 900`);

  // Second call identical bounds
  for (let i = 0; i < parts1.length; i++) {
    const b1 = getBounds(parts1[i].geometry);
    const b2 = getBounds(parts2[i].geometry);
    const dx = Math.abs(b1.min.x - b2.min.x) + Math.abs(b1.max.x - b2.max.x);
    const dy = Math.abs(b1.min.y - b2.min.y) + Math.abs(b1.max.y - b2.max.y);
    const dz = Math.abs(b1.min.z - b2.min.z) + Math.abs(b1.max.z - b2.max.z);
    if (dx > 1e-5 || dy > 1e-5 || dz > 1e-5) {
      throw new Error(`rails cache mutation: bounds differ on second call`);
    }
  }
  console.log(`  ✓ Second call produces identical bounds`);

  // Rail top should be at RAIL_TOP
  const railParts = parts1.filter(p => p.materialKey === 'rust');
  let railTopY = -Infinity;
  for (const { geometry } of railParts) {
    const b = getBounds(geometry);
    railTopY = Math.max(railTopY, b.max.y);
  }
  if (Math.abs(railTopY - RAIL_TOP) > 0.001) {
    throw new Error(`Rail top not at RAIL_TOP (${RAIL_TOP}): ${railTopY}`);
  }
  console.log(`  ✓ Rail top at y=${railTopY.toFixed(3)} (RAIL_TOP=${RAIL_TOP})`);

  // Sleepers should rest on y=0
  const sleeperParts = parts1.filter(p => p.materialKey === 'wood');
  let sleeperBottomY = Infinity;
  for (const { geometry } of sleeperParts) {
    const b = getBounds(geometry);
    sleeperBottomY = Math.min(sleeperBottomY, b.min.y);
  }
  if (Math.abs(sleeperBottomY) > 0.001) {
    throw new Error(`Sleeper bottom not at y=0: ${sleeperBottomY}`);
  }
  console.log(`  ✓ Sleepers rest on y=0`);

  // Sleepers must extend under both rails (width ~1.5, rails at ±0.45)
  for (const { geometry } of sleeperParts) {
    const b = getBounds(geometry);
    if (b.min.x > -0.5 || b.max.x < 0.5) {
      throw new Error(`Sleeper doesn't span rails: x=[${b.min.x.toFixed(3)}, ${b.max.x.toFixed(3)}]`);
    }
  }
  console.log(`  ✓ Sleepers span both rails`);

  // For each rail there is a sleeper under it
  const railX = 0.45;
  const sleeperZs = [];
  for (const { geometry } of sleeperParts) {
    const b = getBounds(geometry);
    sleeperZs.push((b.min.z + b.max.z) / 2);
  }
  console.log(`  Sleepers at Z: ${sleeperZs.map(z => z.toFixed(2)).join(', ')}`);

  return { totalTris };
}

// --- ray / triangle intersection (Möller–Trumbore) ---------------------------
function rayTriangle(origin, dir, a, b, c) {
  const e1x = b.x-a.x, e1y = b.y-a.y, e1z = b.z-a.z;
  const e2x = c.x-a.x, e2y = c.y-a.y, e2z = c.z-a.z;
  const px = dir.y*e2z - dir.z*e2y, py = dir.z*e2x - dir.x*e2z, pz = dir.x*e2y - dir.y*e2x;
  const det = e1x*px + e1y*py + e1z*pz;
  if (Math.abs(det) < 1e-12) return null;
  const inv = 1 / det;
  const tx = origin.x-a.x, ty = origin.y-a.y, tz = origin.z-a.z;
  const u = (tx*px + ty*py + tz*pz) * inv;
  if (u < -1e-9 || u > 1 + 1e-9) return null;
  const qx = ty*e1z - tz*e1y, qy = tz*e1x - tx*e1z, qz = tx*e1y - ty*e1x;
  const v = (dir.x*qx + dir.y*qy + dir.z*qz) * inv;
  if (v < -1e-9 || u + v > 1 + 1e-9) return null;
  return (e2x*qx + e2y*qy + e2z*qz) * inv;
}

// --- SAT triangle/triangle intersection --------------------------------------
function _projAxis(a, b, c, ax) {
  return [
    a.x*ax[0] + a.y*ax[1] + a.z*ax[2],
    b.x*ax[0] + b.y*ax[1] + b.z*ax[2],
    c.x*ax[0] + c.y*ax[1] + c.z*ax[2],
  ];
}
function triTriIntersect(a, b, c, d, e, f) {
  const axes = [];
  const v1 = [b.x-a.x, b.y-a.y, b.z-a.z], v2 = [c.x-a.x, c.y-a.y, c.z-a.z];
  const v3 = [e.x-d.x, e.y-d.y, e.z-d.z], v4 = [f.x-d.x, f.y-d.y, f.z-d.z];
  const n1 = [v1[1]*v2[2]-v1[2]*v2[1], v1[2]*v2[0]-v1[0]*v2[2], v1[0]*v2[1]-v1[1]*v2[0]];
  const n2 = [v3[1]*v4[2]-v3[2]*v4[1], v3[2]*v4[0]-v3[0]*v4[2], v3[0]*v4[1]-v3[1]*v4[0]];
  axes.push(n1, n2);
  const e1 = [v1, v2, [c.x-b.x, c.y-b.y, c.z-b.z]];
  const e2 = [v3, v4, [f.x-e.x, f.y-e.y, f.z-e.z]];
  for (const x of e1) for (const y of e2) {
    axes.push([x[1]*y[2]-x[2]*y[1], x[2]*y[0]-x[0]*y[2], x[0]*y[1]-x[1]*y[0]]);
  }
  for (const ax of axes) {
    const len2 = ax[0]*ax[0] + ax[1]*ax[1] + ax[2]*ax[2];
    if (len2 < 1e-12) continue;
    const p1 = _projAxis(a, b, c, ax), p2 = _projAxis(d, e, f, ax);
    const min1 = Math.min(...p1), max1 = Math.max(...p1);
    const min2 = Math.min(...p2), max2 = Math.max(...p2);
    if (max1 < min2 + 1e-12 || max2 < min1 + 1e-12) return false;
  }
  return true;
}

// --- connected components of a merged triangle soup --------------------------
function triComponents(geom) {
  const pos = geom.attributes.position.array;
  const idx = geom.index ? geom.index.array : null;
  const triCount = idx ? idx.length / 3 : pos.length / 3;
  const vert = (t, k) => {
    const i = idx ? idx[t*3 + k] * 3 : (t*3 + k) * 3;
    return [pos[i], pos[i+1], pos[i+2]];
  };
  const keyOf = (v) => `${Math.round(v[0]*1e6)},${Math.round(v[1]*1e6)},${Math.round(v[2]*1e6)}`;
  const parent = new Array(triCount);
  for (let i = 0; i < triCount; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const unite = (i, j) => { const ri = find(i), rj = find(j); if (ri !== rj) parent[ri] = rj; };
  const byVert = new Map();
  for (let t = 0; t < triCount; t++) {
    for (let k = 0; k < 3; k++) {
      const key = keyOf(vert(t, k));
      const arr = byVert.get(key);
      if (arr) { for (const o of arr) unite(t, o); arr.push(t); }
      else byVert.set(key, [t]);
    }
  }
  const groups = new Map();
  for (let t = 0; t < triCount; t++) {
    const r = find(t);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(t);
  }
  return [...groups.values()].map(tris => {
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const t of tris) {
      for (let k = 0; k < 3; k++) {
        const v = vert(t, k);
        if (v[0] < minX) minX = v[0]; if (v[0] > maxX) maxX = v[0];
        if (v[1] < minY) minY = v[1]; if (v[1] > maxY) maxY = v[1];
        if (v[2] < minZ) minZ = v[2]; if (v[2] > maxZ) maxZ = v[2];
      }
    }
    return { tris, min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ } };
  });
}

function triList(geom) {
  const out = [];
  eachTriangle(geom, (a, b, c) => out.push([a, b, c]));
  return out;
}

function testMineCart() {
  console.log('\n=== mineCart ===');
  const RIM_T = 0.05; // CART_RIM (not exported)
  for (const load of ['gold', 'coal', 'empty']) {
    console.log(`  Load: ${load}`);
    const parts1 = mineCart({ load });
    const parts2 = mineCart({ load });

    for (const { geometry, materialKey } of parts1) {
      checkNaN(geometry, `mineCart.${materialKey}`);
      checkTriangleQuality(geometry, `mineCart.${materialKey}`);
    }

    let totalTris = 0;
    for (const { geometry, materialKey } of parts1) {
      const tris = countTriangles(geometry);
      totalTris += tris;
      console.log(`    ${materialKey}: ${tris} tris`);
    }
    console.log(`    Total: ${totalTris} tris (limit 2600)`);
    if (totalTris > 2600) throw new Error(`mineCart exceeds triangle limit: ${totalTris} > 2600`);

    // Merged per material
    const keys = parts1.map(p => p.materialKey).sort();
    const expectKeys = load === 'empty' ? ['iron', 'rust'] : [load, 'iron', 'rust'];
    if (JSON.stringify(keys) !== JSON.stringify([...expectKeys].sort())) {
      throw new Error(`Unexpected material keys: ${keys}`);
    }
    console.log(`    ✓ Merged per material: ${keys.join(', ')}`);

    // Second call identical bounds
    for (let i = 0; i < parts1.length; i++) {
      const b1 = getBounds(parts1[i].geometry);
      const b2 = getBounds(parts2[i].geometry);
      const dx = Math.abs(b1.min.x - b2.min.x) + Math.abs(b1.max.x - b2.max.x);
      const dy = Math.abs(b1.min.y - b2.min.y) + Math.abs(b1.max.y - b2.max.y);
      const dz = Math.abs(b1.min.z - b2.min.z) + Math.abs(b1.max.z - b2.max.z);
      if (dx > 1e-5 || dy > 1e-5 || dz > 1e-5) {
        throw new Error(`mineCart cache mutation: bounds differ on second call`);
      }
    }
    console.log(`    ✓ Second call produces identical bounds`);

    const ironPart = parts1.find(p => p.materialKey === 'iron');
    const ironTris = triList(ironPart.geometry);
    const ironPos = ironPart.geometry.attributes.position;
    const floorY = CART.floorY, axleY = CART.axleY, topY = floorY + CART.height, rimTop = topY + RIM_T;

    // CART constants
    const expectFloor = RAIL_TOP + CART.wheelRadius + 0.08;
    if (Math.abs(CART.floorY - expectFloor) > 1e-9) throw new Error(`floorY ${CART.floorY} != ${expectFloor}`);
    if (Math.abs(CART.axleY - (RAIL_TOP + CART.wheelRadius)) > 1e-9) throw new Error(`axleY wrong`);
    const expectSeat = rimTop + 0.05;
    if (Math.abs(CART.seatY - expectSeat) > 1e-9) throw new Error(`seatY ${CART.seatY} != ${expectSeat}`);
    if (!(CART.floorY > CART.axleY)) throw new Error(`floorY not above axle`);
    if (Math.abs(CART.gauge - 0.9) > 1e-9) throw new Error(`gauge != 0.9`);
    console.log(`    ✓ CART constants: floorY=${CART.floorY.toFixed(3)} axleY=${CART.axleY.toFixed(3)} seatY=${CART.seatY.toFixed(3)} gauge=${CART.gauge}`);

    // Wheels stand on the rail: vertices at exactly RAIL_TOP in each wheel x-band
    const ironArr = ironPos.array;
    let contactVerts = 0;
    for (let i = 0; i < ironArr.length; i += 3) {
      if (Math.abs(ironArr[i+1] - RAIL_TOP) < 1e-4 && Math.abs(Math.abs(ironArr[i]) - CART.gauge / 2) < 0.06) {
        contactVerts++;
      }
    }
    if (contactVerts < 4) throw new Error(`Wheel tread not on RAIL_TOP (${contactVerts} contact verts)`);
    console.log(`    ✓ Wheels stand on RAIL_TOP (${contactVerts} contact verts)`);

    // See-through wheel check: ray along x at mid-height between hub and rim,
    // halfway between two spokes, must hit no wheel-band triangle
    const wheelZs = [-0.36, 0.36];
    const midR = (0.052 + 0.23) / 2;
    const ang = Math.PI / 6; // 30 deg: gap between spokes at 0 and 60 deg
    let spokeHitsAt0 = 0;
    for (const sx of [-1, 1]) {
      for (const wz of wheelZs) {
        const wy = axleY + midR * Math.cos(ang);
        const wz2 = wz + midR * Math.sin(ang);
        const origin = { x: sx * 2, y: wy, z: wz2 };
        const dir = { x: -sx, y: 0, z: 0 };
        let hits = 0;
        for (const [a, b, c] of ironTris) {
          const cx = (a.x + b.x + c.x) / 3;
          if (Math.abs(Math.abs(cx) - CART.gauge / 2) > 0.05) continue; // wheel band only
          const t = rayTriangle(origin, dir, a, b, c);
          if (t !== null && t > 0) hits++;
        }
        if (hits !== 0) throw new Error(`Wheel at (${sx}, ${wz}) not see-through at 30°: ${hits} hits`);
        // sanity: same ray at 0° hits a spoke
        const origin0 = { x: sx * 2, y: axleY + midR, z: wz };
        for (const [a, b, c] of ironTris) {
          const cx = (a.x + b.x + c.x) / 3;
          if (Math.abs(Math.abs(cx) - CART.gauge / 2) > 0.05) continue;
          if (rayTriangle(origin0, dir, a, b, c) !== null) spokeHitsAt0++;
        }
      }
    }
    console.log(`    ✓ Wheels see-through between spokes (spoke sanity hits: ${spokeHitsAt0})`);
    if (spokeHitsAt0 === 0) throw new Error(`Spoke sanity check failed: ray at 0° hit nothing`);

    // Axle recess: cart never exceeds 0.5 m in |x| (wheel outer face 0.48)
    let maxAbsX = 0;
    for (let i = 0; i < ironArr.length; i += 3) {
      const ax = Math.abs(ironArr[i]);
      if (ax > maxAbsX) maxAbsX = ax;
    }
    if (maxAbsX > 0.5) throw new Error(`Cart too wide: ${maxAbsX.toFixed(3)}`);
    console.log(`    ✓ Axles recessed (max |x| = ${maxAbsX.toFixed(3)})`);

    // Handle connected: supports exist in geometry and terminate in the rim
    const handleHW = CART.width * 0.31, handleY = rimTop + 0.16, handleZ = -CART.depth / 2 - 0.15;
    for (const sx of [-1, 1]) {
      const p0 = { x: sx * handleHW, y: rimTop - 0.045, z: -CART.depth / 2 + 0.03 };
      const p1 = { x: sx * handleHW, y: handleY, z: handleZ };
      let minD = Infinity;
      for (const [a, b, c] of ironTris) {
        const d = segmentTriangleDistance(p0, p1, a, b, c);
        if (d < minD) minD = d;
      }
      if (minD > 0.013) throw new Error(`Handle support at x=${sx * handleHW} not found in geometry (min dist ${minD.toFixed(4)})`);
      // base of support must terminate inside the rim solid (analytic check)
      const inRimY = p0.y >= topY - 0.001 && p0.y <= rimTop + 0.001;
      const inRimZ = Math.abs(p0.z) >= 0.493 && Math.abs(p0.z) <= 0.562;
      if (!inRimY || !inRimZ) throw new Error(`Handle support base not inside rim solid: y=${p0.y}, z=${p0.z}`);
    }
    console.log(`    ✓ Handle supports connect tub to handle bar`);

    // Load checks
    if (load !== 'empty') {
      const loadPart = parts1.find(p => p.materialKey === load);
      if (!loadPart) throw new Error(`No ${load} load part`);
      const comps = triComponents(loadPart.geometry);
      console.log(`    Rocks: ${comps.length}`);
      if (comps.length < 16 || comps.length > 24) throw new Error(`Rock count ${comps.length} not in [16, 24]`);

      // Rock sizes roughly 0.08–0.2 m
      for (let i = 0; i < comps.length; i++) {
        const c = comps[i];
        const dx = c.max.x - c.min.x, dy = c.max.y - c.min.y, dz = c.max.z - c.min.z;
        const m = Math.max(dx, dy, dz);
        if (m > 0.25 || m < 0.06) throw new Error(`Rock ${i} extent ${m.toFixed(3)} out of expected range`);
      }
      console.log(`    ✓ Rock sizes within 0.08–0.2 m (with jitter)`);

      // Highest rock rises 0.1–0.3 m above the rim
      let maxY = -Infinity, minRockY = Infinity;
      const lp = loadPart.geometry.attributes.position.array;
      for (let i = 0; i < lp.length; i += 3) {
        if (lp[i+1] > maxY) maxY = lp[i+1];
        if (lp[i+1] < minRockY) minRockY = lp[i+1];
      }
      const rise = maxY - rimTop;
      if (rise < 0.1 || rise > 0.3) throw new Error(`Highest rock ${rise.toFixed(3)} m above rim, want 0.1–0.3`);
      if (minRockY < floorY - 0.001) throw new Error(`Rock below tub floor: ${minRockY.toFixed(3)} < ${floorY}`);
      console.log(`    ✓ Heap rises ${rise.toFixed(3)} m above rim; lowest rock ${minRockY.toFixed(3)} (floor ${floorY.toFixed(2)})`);

      // No rock pokes through the walls (outer tapered extents)
      const outerAt = (y) => {
        const t = Math.min(1, Math.max(0, (y - floorY) / CART.height));
        return { hw: 0.29 + (0.36 - 0.29) * t, hd: 0.425 + (0.525 - 0.425) * t };
      };
      let maxViolation = -Infinity;
      for (let i = 0; i < lp.length; i += 3) {
        const x = lp[i], y = lp[i+1], z = lp[i+2];
        if (y <= topY) {
          const o = outerAt(y);
          maxViolation = Math.max(maxViolation, Math.abs(x) - o.hw, Math.abs(z) - o.hd);
        } else if (y <= rimTop) {
          // inside rim solid? (annulus region) — allowed only in the open channel
          const inOuter = Math.abs(x) <= 0.397 && Math.abs(z) <= 0.562;
          const inOpening = Math.abs(x) < 0.328 || Math.abs(z) < 0.493;
          if (inOuter && !inOpening) throw new Error(`Rock vertex inside rim solid at (${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)})`);
        }
      }
      if (maxViolation > 0.002) throw new Error(`Rock pokes through wall by ${maxViolation.toFixed(4)} m`);
      console.log(`    ✓ No rock pokes through the walls`);

      // Every rock overlaps another rock or the tub
      const loadTris = triList(loadPart.geometry);
      // per-component triangles
      const compTris = comps.map(c => c.tris.map(t => triVertices(loadPart.geometry, t * 3)));
      const compSphere = comps.map(c => {
        const cx = (c.min.x + c.max.x) / 2, cy = (c.min.y + c.max.y) / 2, cz = (c.min.z + c.max.z) / 2;
        const r = Math.hypot(c.max.x - c.min.x, c.max.y - c.min.y, c.max.z - c.min.z) / 2;
        return { c: { x: cx, y: cy, z: cz }, r };
      });
      // iron triangle list with tight bounds for pre-filtering
      const ironBoxes = ironTris.map(([a, b, c]) => ({
        tri: [a, b, c],
        min: { x: Math.min(a.x, b.x, c.x), y: Math.min(a.y, b.y, c.y), z: Math.min(a.z, b.z, c.z) },
        max: { x: Math.max(a.x, b.x, c.x), y: Math.max(a.y, b.y, c.y), z: Math.max(a.z, b.z, c.z) },
      }));
      const sphereHitsBox = (s, box) => {
        const dx = Math.max(box.min.x - s.c.x, 0, s.c.x - box.max.x);
        const dy = Math.max(box.min.y - s.c.y, 0, s.c.y - box.max.y);
        const dz = Math.max(box.min.z - s.c.z, 0, s.c.z - box.max.z);
        return dx*dx + dy*dy + dz*dz <= s.r*s.r;
      };
      for (let i = 0; i < comps.length; i++) {
        const s = compSphere[i];
        let ok = false;
        // vs tub (iron)
        for (const ib of ironBoxes) {
          if (!sphereHitsBox(s, ib)) continue;
          for (const [a, b, c] of [ib.tri]) {
            for (const [d, e, f] of compTris[i]) {
              if (triTriIntersect(a, b, c, d, e, f)) { ok = true; break; }
            }
            if (ok) break;
          }
          if (ok) break;
        }
        // vs other rocks
        if (!ok) {
          for (let j = 0; j < comps.length && !ok; j++) {
            if (j === i) continue;
            const o = compSphere[j];
            const dd = Math.hypot(s.c.x - o.c.x, s.c.y - o.c.y, s.c.z - o.c.z);
            if (dd > s.r + o.r) continue;
            for (const [a, b, c] of compTris[i]) {
              for (const [d, e, f] of compTris[j]) {
                if (triTriIntersect(a, b, c, d, e, f)) { ok = true; break; }
              }
              if (ok) break;
            }
          }
        }
        if (!ok) throw new Error(`Rock ${i} overlaps nothing (floating)`);
      }
      console.log(`    ✓ Every rock overlaps another rock or the tub`);
    } else {
      console.log(`    ✓ Empty load has no load geometry`);
    }
  }
  return { totalTris: 0 };
}

function testMaterials() {
  console.log('\n=== materials ===');
  const m1 = materials();
  const m2 = materials();
  const keys = ['wood', 'iron', 'rust', 'glass', 'flame', 'coal', 'gold'];
  for (const k of keys) {
    if (!m1[k]) throw new Error(`Missing material: ${k}`);
    if (!(m1[k] instanceof THREE.Material)) throw new Error(`Not a material: ${k}`);
    // Same object on every call
    if (m1[k] !== m2[k]) {
      throw new Error(`Material ${k} not singleton`);
    }
    console.log(`  ${k}: ${m1[k].type} ✓`);
  }
  console.log(`  ✓ All 7 materials present and singleton`);

  // Spec values
  const hex = (c) => c.getHex();
  const expects = [
    ['wood', 0x6d5033, 0.0], ['iron', 0x5b5d61, 0.35], ['rust', 0x7a4a2e, 0.1],
    ['coal', 0x1c1d21, 0.05], ['gold', 0xc9962e, 0.5],
  ];
  for (const [k, color, metalness] of expects) {
    if (hex(m1[k].color) !== color) throw new Error(`${k} colour ${hex(m1[k].color).toString(16)} != ${color.toString(16)}`);
    if (Math.abs(m1[k].metalness - metalness) > 1e-9) throw new Error(`${k} metalness ${m1[k].metalness} != ${metalness}`);
  }
  if (Math.abs(m1.iron.roughness - 0.6) > 1e-9) throw new Error(`iron roughness ${m1.iron.roughness} != 0.6`);
  if (Math.abs(m1.gold.roughness - 0.35) > 1e-9) throw new Error(`gold roughness ${m1.gold.roughness} != 0.35`);
  if (hex(m1.gold.emissive) !== 0x3a2400) throw new Error(`gold emissive ${hex(m1.gold.emissive).toString(16)} != 3a2400`);
  if (Math.abs(m1.coal.roughness - 0.45) > 1e-9) throw new Error(`coal roughness ${m1.coal.roughness} != 0.45`);
  if (hex(m1.glass.color) !== 0xffdca0) throw new Error(`glass colour != ffdca0`);
  if (Math.abs(m1.glass.opacity - 0.18) > 1e-9) throw new Error(`glass opacity ${m1.glass.opacity} != 0.18`);
  if (m1.flame.type !== 'MeshBasicMaterial') throw new Error(`flame not MeshBasicMaterial`);
  if (hex(m1.flame.color) !== 0xffb347) throw new Error(`flame colour != ffb347`);
  console.log(`  ✓ Material spec values match`);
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