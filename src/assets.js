// Loads the picture files and the grown trees from assets/
import * as THREE from 'three';
const url = n => new URL('../assets/' + n, import.meta.url).href, SZ = 1024;
export const GROUND = ['grass', 'litter', 'sand', 'rock', 'moss', 'dirt', 'sandstone', 'hill', 'cobble'], BUILD = ['plaster', 'planks', 'tiles', 'stone', 'rock'];
const bitmap = async (n, up) => { const r = await fetch(url(n)); if (!r.ok) throw new Error('missing ' + n); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: up ? 'flipY' : 'none' }); };
async function stack(names, size, srgb, aniso) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(size * size * 4 * names.length), im = await Promise.all(names.map(n => bitmap(n)));
  im.forEach((b, i) => { g.drawImage(b, 0, 0, size, size); out.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); b.close(); });
  const t = new THREE.DataArrayTexture(out, size, size, names.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
async function flat(n, wrap) { const t = new THREE.Texture(await bitmap(n, 1)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; }
export async function loadAssets(small) {
  const s = small ? 512 : SZ, an = small ? 2 : 6, [list, bin] = await Promise.all([fetch(url('trees.json')).then(r => r.json()), fetch(url('trees.bin')).then(r => r.arrayBuffer())]);
  const names = [...new Set(list.map(t => t.leaf)), 'grass'], barks = [...new Set(list.map(t => t.bark))];
  const [gc, gn, bc, bn, lv, bk] = await Promise.all([stack(GROUND.map(n => n + '.jpg'), s, 1, an), stack(GROUND.map(n => n + '_n.jpg'), s, 0, an), stack(BUILD.map(n => n + '.jpg'), s, 1, an), stack(BUILD.map(n => n + '_n.jpg'), s, 0, an), Promise.all(names.map(n => flat('leaf_' + n + '.webp'))), Promise.all(barks.map(n => flat('bark_' + n + '.jpg', 1)))]);
  const leaf = {}, bark = {}; names.forEach((n, i) => leaf[n] = lv[i]); barks.forEach((n, i) => bark[n] = bk[i]);
  const trees = list.map(t => ({ ...t, geo: t.lods.map(l => { const g = new THREE.BufferGeometry(), n = l.n; const P = new THREE.InterleavedBuffer(new Int16Array(bin, l.p, n * 4), 4), Q = new THREE.InterleavedBuffer(new Int8Array(bin, l.q, n * 4), 4);
    // stored in millimetres; w holds shade (positions) and leaf tone (normals)
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), info = new Float32Array(n * 2), uv = new Float32Array(n * 2), U = new Int16Array(bin, l.u, n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P.array[i * 4 + k] / 1000; nor[i * 3 + k] = Q.array[i * 4 + k] / 127; } info[i * 2] = P.array[i * 4 + 3] / 1000; info[i * 2 + 1] = Q.array[i * 4 + 3] / 120; uv[i * 2] = U[i * 2] / 2048; uv[i * 2 + 1] = U[i * 2 + 1] / 2048; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('info', new THREE.BufferAttribute(info, 2)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, l.x, l.i), 1)); g.computeBoundingBox(); return g; }) }));
  return { ground: gc, groundN: gn, build: bc, buildN: bn, leaf, bark, trees };
}
