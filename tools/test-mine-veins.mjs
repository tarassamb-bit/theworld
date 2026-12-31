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
const scan = (g, label) => {
  const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array;
  const nTri = g.attributes.position.count / 3;
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], badP = 0, badC = 0, badN = 0, badArea = 0;
  let maxEdge = 0, buried = 0;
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
    }
  }
  console.log(`${label}: ${nTri} triangles, bounds x [${min[0].toFixed(2)}, ${max[0].toFixed(2)}], y [${min[1].toFixed(2)}, ${max[1].toFixed(2)}], z [${min[2].toFixed(3)}, ${max[2].toFixed(3)}], max facet edge ${maxEdge.toFixed(3)} m, buried verts ${(buried / nTri / 3 * 100).toFixed(0)}%`);
  return { nTri, min, max, badP, badC, badN, badArea, maxEdge, buriedFrac: buried / (nTri * 3) };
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
  return { maxAll, brightFrac: dim / nVer, blueBroken };   // colour is flat per facet, so vertices scale 1:1 with facets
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
  ok(Math.abs(r.min[0]) <= L / 2 + .25 && Math.abs(r.max[0]) <= L / 2 + .25 && Math.abs(r.min[1]) <= H / 2 + .25 && Math.abs(r.max[1]) <= H / 2 + .25, `${ore}: stays near the wall bounds`);
  ok(r.maxEdge <= .161, `${ore}: max facet edge ${r.maxEdge.toFixed(3)} m ≤ .16 m`);
  ok(r.buriedFrac > .4, `${ore}: about half the chunks sit behind or at the wall (${(r.buriedFrac * 100).toFixed(0)}% of vertices at z<=0)`);
  ok(r.min[2] <= -.04, `${ore}: chunks are genuinely embedded (min z ${r.min[2].toFixed(3)})`);
}
const sixThree = results.find(r => r.L === 6 && r.H === 3 && r.detail === 1);
for (const r of results) if (r.L === 6 && r.H === 3) ok(r.nTri <= 2400, `${r.ore} 6x3: ${r.nTri} triangles ≤ 2400`);
const sumN = g => { const a = g.attributes.normal.array; let z = 0; for (let i = 2; i < a.length; i += 3) z += a[i]; return z; };
ok(sumN(sixThree.g) > 0, 'gold 6x3: normals lean out of the wall rather than into it');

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
for (const [ore, g] of [['gold', results[0].g], ['coal', results[1].g]]) {
  if (ore !== 'coal') continue;
  const s = coalStats(g);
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
