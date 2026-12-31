// Checks the mine vein geometry and materials. Run: node tools/test-mine-veins.mjs
import { registerHooks } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return { url: pathToFileURL(path.join(root, 'vendor', 'three.module.js')).href, shortCircuit: true };
    return next(specifier, context);
  },
});
const THREE = await import('../vendor/three.module.js');
const { makeVein, veinMaterial } = await import('../src/mine-veins.js');

let failures = 0;
const ok = (cond, msg) => { if (cond) console.log(`  ok  ${msg}`); else { failures++; console.error(`  FAIL ${msg}`); } };
const bad = n => !Number.isFinite(n);

// 2 cm grid coverage of every triangle that pokes above the wall plane
const rasterize = g => {
  const p = g.attributes.position.array, cell = .02;
  const cells = new Set();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const inside = (px, py, ax, ay, bx, by, cx, cy) => {
    const s = (bx - px) * (ay - py) - (ax - px) * (by - py);
    const t = (cx - px) * (by - py) - (bx - px) * (cy - py);
    const u = (ax - px) * (cy - py) - (cx - px) * (ay - py);
    return (s <= 0 && t <= 0 && u <= 0) || (s >= 0 && t >= 0 && u >= 0);
  };
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] < minX) minX = p[i]; if (p[i] > maxX) maxX = p[i];
    if (p[i + 1] < minY) minY = p[i + 1]; if (p[i + 1] > maxY) maxY = p[i + 1];
  }
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
    if (Math.max(az, bz, cz) <= 0) continue;
    for (let gx = Math.floor(Math.min(ax, bx, cx) / cell); gx <= Math.floor(Math.max(ax, bx, cx) / cell); gx++)
      for (let gy = Math.floor(Math.min(ay, by, cy) / cell); gy <= Math.floor(Math.max(ay, by, cy) / cell); gy++) {
        const px = (gx + .5) * cell, py = (gy + .5) * cell;
        if (inside(px, py, ax, ay, bx, by, cx, cy)) cells.add(gx + ',' + gy);
      }
  }
  return { cells, cell, minX, maxX, minY, maxY };
};
const bandCheck = (cov, seams, L) => {
  // cells inside the core band: within .15 m of the main seam centre line, x within +/-40% of the length
  const pts = [];
  for (const s of seams) for (let i = 0; i < s.samples.length - 1; i++) pts.push([s.samples[i], s.samples[i + 1]]);
  const main = seams[0];
  const distToSeg = (px, py, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  };
  let region = 0, filled = 0;
  for (let gx = Math.floor(cov.minX / cov.cell); gx <= Math.floor(cov.maxX / cov.cell); gx++) {
    const px = (gx + .5) * cov.cell;
    if (Math.abs(px) > .4 * L) continue;
    for (let gy = Math.floor(cov.minY / cov.cell); gy <= Math.floor(cov.maxY / cov.cell); gy++) {
      const py = (gy + .5) * cov.cell;
      let inside = false;
      for (let i = 0; i < main.samples.length - 1 && !inside; i++) inside = distToSeg(px, py, main.samples[i], main.samples[i + 1]) <= .15;
      if (!inside) continue;
      region++;
      if (cov.cells.has(gx + ',' + gy)) filled++;
    }
  }
  return { region, filled, share: region ? filled / region : 1 };
};
const ascii = (cov, L, label) => {
  const rows = 44, cols = 100, yTop = cov.maxY, yBot = cov.minY;
  console.log(`\n${label} (${cols}x${rows}, #=ore, .=rock)`);
  for (let r = rows - 1; r >= 0; r--) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const px = cov.minX + (c + .5) / cols * (cov.maxX - cov.minX), py = yBot + (r + .5) / rows * (yTop - yBot);
      line += cov.cells.has(Math.floor(px / cov.cell) + ',' + Math.floor(py / cov.cell)) ? '#' : '.';
    }
    console.log(line);
  }
};
const scan = (g, label) => {
  const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array;
  const nTri = g.attributes.position.count / 3;
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], badP = 0, badC = 0, badN = 0, badArea = 0;
  let maxEdge = 0, maxEdgeShell = 0, maxEdgeRibbon = 0, buried = 0;
  const shellTris = g.userData?.piecesTris ?? nTri;
  for (let i = 0; i < p.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const v = p[i + j], n01 = n[i + j], c01 = c[i + j];
      if (bad(v)) badP++; else { if (v < min[j]) min[j] = v; if (v > max[j]) max[j] = v; }
      if (bad(n01)) badN++; else if (Math.hypot(n[i], n[i + 1], n[i + 2]) < .5) badN++;
      if (bad(c01) || c01 < -1e-6 || c01 > 1 + 1e-6) badC++;
    }
    if (p[i + 2] <= 0) buried++;
  }
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
    const u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az];
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(cross[0], cross[1], cross[2]);
    if (len < 1e-9) badArea++;
    else if (Math.abs(cross[0] / len - n[i]) + Math.abs(cross[1] / len - n[i + 1]) + Math.abs(cross[2] / len - n[i + 2]) > .01) badArea++;
    for (const [a, b] of [[[ax, ay, az], [bx, by, bz]], [[bx, by, bz], [cx, cy, cz]], [[cx, cy, cz], [ax, ay, az]]]) {
      const e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (e > maxEdge) maxEdge = e;
      if (i / 9 < shellTris) { if (e > maxEdgeShell) maxEdgeShell = e; } else if (e > maxEdgeRibbon) maxEdgeRibbon = e;
    }
  }
  console.log(`${label}: ${nTri} triangles, bounds x [${min[0].toFixed(2)}, ${max[0].toFixed(2)}], y [${min[1].toFixed(2)}, ${max[1].toFixed(2)}], z [${min[2].toFixed(3)}, ${max[2].toFixed(3)}], max piece edge ${maxEdgeShell.toFixed(3)} m, ribbon edge ${maxEdgeRibbon.toFixed(3)} m, buried verts ${(buried / nTri / 3 * 100).toFixed(0)}%`);
  return { nTri, min, max, badP, badC, badN, badArea, maxEdge: maxEdgeShell, maxEdgeRibbon, buriedFrac: buried / (nTri * 3) };
};
const eq = (a, b) => { const A = a.attributes.position.array, B = b.attributes.position.array; if (A.length !== B.length) return false; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) return false; return true; };
const coalStats = g => {
  const c = g.attributes.color.array;
  let maxAll = 0, dim = 0, blueBroken = 0, nVer = 0;
  for (let i = 0; i < c.length; i += 3) {
    nVer++;
    const m = Math.max(c[i], c[i + 1], c[i + 2]);
    if (m > maxAll) maxAll = m;
    if (m > .0455) dim++;
    if (c[i + 2] < c[i] - 1e-9) blueBroken++;
  }
  return { maxAll, brightFrac: dim / nVer, blueBroken };
};

console.log('— vein geometry');
const cases = [['gold', 6, 3, 1, 1], ['coal', 6, 3, 1, 1], ['gold', 6, 3, 7, 1], ['coal', 2.5, 1.2, 3, 1], ['gold', 4, 2, 11, .75], ['gold', 6, 3, 5, 2]];
const results = [];
for (const [ore, L, H, seed, detail] of cases) {
  const g = makeVein({ ore, length: L, height: H, seed, detail });
  const r = scan(g, `${ore} ${L}x${H} seed=${seed} detail=${detail}`);
  results.push({ ore, L, H, seed, detail, g, ...r });
  ok(g.isBufferGeometry, `${ore}: returns a BufferGeometry`);
  ok(g.attributes.position && g.attributes.normal && g.attributes.color, `${ore}: has position, normal and color attributes`);
  ok(g.attributes.position.count === g.attributes.normal.count && g.attributes.position.count === g.attributes.color.count, `${ore}: attribute counts match`);
  ok(g.attributes.position.count % 3 === 0, `${ore}: position count is a multiple of 3`);
  ok(r.badP === 0, `${ore}: no NaN/Infinity positions`);
  ok(r.badC === 0, `${ore}: colors finite and in the 0..1 range`);
  ok(r.badN === 0, `${ore}: normals finite and unit length`);
  ok(r.badArea === 0, `${ore}: no degenerate or inconsistent faces (normals match the winding)`);
  ok(r.max[2] <= .16 + 1e-6, `${ore}: stays at or below the .16 m protrusion limit (got ${r.max[2].toFixed(3)})`);
  ok(r.min[2] >= -.12 - 1e-6, `${ore}: nothing behind the -.12 m burial limit (got ${r.min[2].toFixed(3)})`);
  ok(Math.abs(r.min[0]) <= L / 2 + .3 && Math.abs(r.max[0]) <= L / 2 + .3 && Math.abs(r.min[1]) <= H / 2 + .3 && Math.abs(r.max[1]) <= H / 2 + .3, `${ore}: stays near the wall bounds`);
  ok(r.maxEdge <= .245, `${ore}: max piece facet edge ${r.maxEdge.toFixed(3)} m ≤ .24 m`);
  ok(r.buriedFrac > .3, `${ore}: about half the chunks sit behind or at the wall (${(r.buriedFrac * 100).toFixed(0)}% of vertices at z<=0)`);
}
const sixThree = results.find(r => r.L === 6 && r.H === 3 && r.detail === 1);
for (const r of results) if (r.L === 6 && r.H === 3) ok(r.nTri <= 2800, `${r.ore} 6x3: ${r.nTri} triangles ≤ 2800`);
const sumN = g => { const a = g.attributes.normal.array; let z = 0; for (let i = 2; i < a.length; i += 3) z += a[i]; return z; };
ok(sumN(sixThree.g) > 0, 'gold 6x3: normals lean out of the wall rather than into it');

console.log('— coverage rasterizer (2 cm grid)');
for (const [ore, seed] of [['gold', 1], ['coal', 1], ['gold', 5], ['coal', 5], ['gold', 7], ['coal', 7], ['gold', 11], ['coal', 11]]) {
  const g = makeVein({ ore, length: 6, height: 3, seed });
  const cov = rasterize(g);
  const area = cov.cells.size * cov.cell * cov.cell;
  const bc = bandCheck(cov, g.userData.seams, 6);
  console.log(`${ore} seed=${seed}: ${cov.cells.size} filled cells, area ${area.toFixed(2)} m2, core band ${(bc.share * 100).toFixed(1)}% filled (${bc.filled}/${bc.region})`);
  ok(area >= 1.6, `${ore} seed=${seed}: covered area ${area.toFixed(2)} m2 ≥ 1.6 m2`);
  ok(bc.share >= .97, `${ore} seed=${seed}: core band ${(bc.share * 100).toFixed(1)}% filled ≥ 97%`);
}
for (const ore of ['gold', 'coal']) {
  const g = makeVein({ ore, length: 6, height: 3, seed: 1 });
  ascii(rasterize(g), 6, `${ore} 6x3 seed=1`);
}

console.log('— determinism and seed variety');
const a = makeVein({ ore: 'gold', length: 6, height: 3, seed: 42 });
const b = makeVein({ ore: 'gold', length: 6, height: 3, seed: 42 });
const c = makeVein({ ore: 'gold', length: 6, height: 3, seed: 43 });
const d = makeVein({ ore: 'coal', length: 5, height: 2, seed: 42, detail: 2 });
const e = makeVein({ ore: 'coal', length: 5, height: 2, seed: 42, detail: .5 });
ok(eq(a, b), 'same seed produces byte-identical geometry');
ok(!eq(a, c), 'different seed produces different geometry');
ok(d.attributes.position.count > e.attributes.position.count, `detail scales the work (${e.attributes.position.count / 3} tris at .5, ${d.attributes.position.count / 3} at 2)`);
ok(makeVein().attributes.position.count > 0, 'makeVein() works with defaults');

console.log('— colors');
const lum = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
const avgLum = g => { const c = g.attributes.color.array; let s = 0; for (let i = 0; i < c.length; i += 3) s += lum([c[i], c[i + 1], c[i + 2]]); return s / (c.length / 3); };
const warm = g => { const c = g.attributes.color.array; let r = 0, b = 0; for (let i = 0; i < c.length; i += 3) { r += c[i]; b += c[i + 2]; } return r / (c.length / 3) - b / (c.length / 3); };
ok(warm(a) > 0, `gold leans warm (r-b = ${warm(a).toFixed(3)})`);
ok(avgLum(results[1].g) < avgLum(results[0].g), `coal is darker than gold (coal ${avgLum(results[1].g).toFixed(3)} vs gold ${avgLum(results[0].g).toFixed(3)})`);
{
  const s = coalStats(results[1].g);
  ok(s.maxAll <= .0805, `coal: no facet brighter than .08 (max ${s.maxAll.toFixed(4)})`);
  ok(s.brightFrac <= .07, `coal: rare lifted facets stay around 5% (got ${(s.brightFrac * 100).toFixed(1)}%)`);
  ok(s.blueBroken === 0, `coal: blue stays >= red on every facet (${s.blueBroken} violations)`);
}

console.log('— materials');
const g1 = veinMaterial('gold'), g2 = veinMaterial('gold'), c1 = veinMaterial('coal');
ok(g1 === g2 && g1 !== c1, 'veinMaterial is cached, one material per ore');
ok(g1.isMeshStandardMaterial && c1.isMeshStandardMaterial, 'both are MeshStandardMaterial');
ok(g1.metalness === .8 && Math.abs(g1.roughness - .35) < 1e-9, `gold: metalness .8, roughness .35 (metal ${g1.metalness}, rough ${g1.roughness})`);
ok(g1.color.r === 1 && g1.color.g === 1 && g1.color.b === 1, 'gold material color is white');
ok(c1.metalness === 0 && Math.abs(c1.roughness - .38) < 1e-9, `coal: metalness 0, roughness .38 (metal ${c1.metalness}, rough ${c1.roughness})`);
ok(c1.color.r === 1 && c1.color.g === 1 && c1.color.b === 1, 'coal material color is white');
ok(c1.emissive.r === 0 && c1.emissive.g === 0 && c1.emissive.b === 0, 'coal has no emissive');
ok(g1.vertexColors && c1.vertexColors && g1.flatShading && c1.flatShading, 'both have vertexColors and flatShading');
ok(g1.emissive && (g1.emissive.r + g1.emissive.g + g1.emissive.b) > 0 && g1.emissiveIntensity > 0, 'gold has a slight emissive');
try { veinMaterial('chrome'); ok(false, 'unknown ore throws'); } catch { ok(true, 'unknown ore throws'); }
try { makeVein({ ore: 'silver' }); ok(false, 'makeVein rejects an unknown ore'); } catch { ok(true, 'makeVein rejects an unknown ore'); }
try { makeVein({ length: 0 }); ok(false, 'makeVein rejects a zero-length vein'); } catch { ok(true, 'makeVein rejects a zero-length vein'); }

console.log(failures ? `\n${failures} failure(s)` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
