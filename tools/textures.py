"""Makes the picture files in assets/ from free source packs.
Run:  python3 tools/textures.py <folder with unpacked npm packages: af = aframe-enviropacks, ez = @dgreenheck/ez-tree>
Sources: Poly Haven and ambientCG (CC0), EZ-Tree (MIT). See assets/CREDITS.md"""
import sys, io, json, struct, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
SRC = sys.argv[1]; A = f'{SRC}/af/package/asset/'; Z = f'{SRC}/ez/package/src/'; OUT = 'assets/'; N = 1024
rng = np.random.default_rng(5)
rd = lambda p, n=N: np.asarray(Image.open(p).convert('RGB').resize((n, n), Image.LANCZOS)).astype('float32') / 255
lum = lambda c: c @ np.array([.3, .59, .11], 'float32')
def tone(c, mean, contrast=1., sat=1.):
    l = lum(c)[..., None]; c = l + (c - l) * sat; m = c.mean((0, 1)); return np.clip((c - m) * contrast + np.array(mean), 0, 1)
def level(c, s=90): # take out big light and dark patches so the repeat does not show
    b = np.stack([nd.gaussian_filter(c[..., i], s, mode='wrap') for i in range(3)], -1); return np.clip(c - b + b.mean((0, 1)), 0, 1)
def nor(h, k):
    gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; l = np.sqrt(gx * gx + gy * gy + 1); return gx / l * .5 + .5, gy / l * .5 + .5
def save(name, c, nx, ny, h): # colour, and slope x / slope y / height packed in a second picture
    h = (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1) + 1e-6)
    Image.fromarray((np.clip(c, 0, 1) * 255).astype('uint8')).save(OUT + name + '.jpg', quality=82)
    Image.fromarray((np.clip(np.stack([nx, ny, h], -1), 0, 1) * 255).astype('uint8')).save(OUT + name + '_n.jpg', quality=84)
def photo(name, d, n, mean=None, contrast=1., sat=1., ao=None, flat=90):
    c = level(rd(d), flat); m = rd(n); l = lum(c); a = rd(ao)[..., 0] if ao else 1
    if mean: c = tone(c, mean, contrast, sat)
    c = c * (np.asarray(a)[..., None] ** .8 if ao else 1); save(name, c, m[..., 0], 1 - m[..., 1], nd.gaussian_filter(l, 1.5, mode='wrap') * a)
def tilenoise(f, seed, o=4):
    r = np.random.default_rng(seed); s = 0
    for i in range(o):
        k = f * 2 ** i; g = r.random((k, k)); s = s + nd.zoom(np.pad(g, 2, mode='wrap'), N / k, order=3, mode='nearest', grid_mode=True)[int(2 * N / k):int(2 * N / k) + N, int(2 * N / k):int(2 * N / k) + N] * .5 ** i
    return s / 2
ph = lambda n: (A + f'{n}_2k_jpg/{n}_diff_2k.jpg', A + f'{n}_2k_jpg/{n}_nor_2k.jpg')
# ---- ground
g = level(rd(Z + 'app/public/grass.jpg')); h = nd.gaussian_filter(lum(g), 1, mode='wrap'); save('grass', tone(g, (.30, .37, .15), 1.5, 1.1), *nor(h, 9), h)
photo('litter', *ph('forrest_ground_03'), (.36, .27, .18), 1.25, 1.1, A + 'forrest_ground_03_2k_jpg/forrest_ground_03_AO_2k.jpg')
yy, xx = np.mgrid[0:N, 0:N] / N * 2 * np.pi; wv = (tilenoise(4, 1) - .5) * 5
rip = np.sin(xx * 0 + yy * 22 + np.sin(xx * 2) * 1.2 + wv * 2.4) * .5 + .5; grain = rng.random((N, N)); grain = nd.gaussian_filter(grain, .7, mode='wrap'); h = rip ** 1.4 * .55 + (grain - .5) * .9 + tilenoise(8, 3) * .5
save('sand', np.clip(np.array([.80, .69, .52])[None, None] * (.86 + .13 * rip + (grain - .5) * .55 + (tilenoise(10, 6) - .5) * .12)[..., None], 0, 1), *nor(h, 3.2), h)
photo('rock', *ph('rock_05'), (.47, .44, .42), 1.45, .55, A + 'rock_05_2k_jpg/rock_05_ao_2k.jpg')
photo('moss', *ph('mossy_rock'), (.38, .39, .30), 1.0, .8, A + 'mossy_rock_2k_jpg/mossy_rock_ao_2k.jpg')
d = level(rd(Z + 'app/public/dirt_color.jpg')); m = rd(Z + 'app/public/dirt_normal.jpg'); save('dirt', tone(d, (.50, .39, .28), 1.15, .9), m[..., 0], 1 - m[..., 1], nd.gaussian_filter(lum(d), 1.2, mode='wrap'))
photo('sandstone', *ph('sandstone_cracks'), (.70, .47, .30), 1.35, 1.0, A + 'sandstone_cracks_2k_jpg/sandstone_cracks_AO_2k.jpg')
photo('hill', *ph('aerial_grass_rock'), (.33, .34, .17), 1.0, .85, A + 'aerial_grass_rock_2k_jpg/aerial_grass_rock_ao_2k.jpg', 160)
# ---- building materials: grey, tinted by the model's own colours
gray = lambda c, k, mean=.72: tone(np.repeat(lum(c)[..., None], 3, 2), (mean,) * 3, k)
c = level(rd(ph('sandstone_cracks')[0])); m = rd(ph('sandstone_cracks')[1]); save('plaster', np.clip(gray(c, .55, .86) + (tilenoise(5, 9)[..., None] - .5) * .12, 0, 1), .5 + (m[..., 0] - .5) * .45, .5 + (.5 - m[..., 1]) * .45, lum(c))
c = rd(ph('brown_planks_04')[0]); m = rd(ph('brown_planks_04')[1]); save('planks', tone(c, (.72, .68, .64), 1.5, .7), m[..., 0], 1 - m[..., 1], lum(c))
u = xx / (2 * np.pi) * 12; v = yy / (2 * np.pi) * 8; row = np.floor(v); fu = u % 1; fv = v % 1  # clay tiles
barrel = np.sqrt(np.clip(1 - ((fu - .5) * 2) ** 2, 0, 1)); h = barrel * .8 + (fv) * .45; tint = rng.random((9, 13))[(row % 8).astype(int), (np.floor(u) % 12).astype(int)]
shade = (.55 + .45 * barrel) * (.55 + .45 * np.clip(fv * 6, 0, 1)) * (.80 + .34 * tint) * (.9 + .25 * (tilenoise(16, 12) - .5)); save('tiles', np.repeat(np.clip(shade * .9, 0, 1)[..., None], 3, 2), *nor(nd.gaussian_filter(h, 1.5, mode='wrap'), 14), h)
def stones(cnt, seed, gap, sq=1.):
    r = np.random.default_rng(seed); p = r.random((cnt, 2))
    for _ in range(4): # even them out
        q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); s = r.random((40000, 2)); i = cKDTree(q * [1, sq]).query(s * [1, sq])[1] % cnt; p = np.array([((s[i == k] - p[k] + .5) % 1 - .5).mean(0) + p[k] if (i == k).any() else p[k] for k in range(cnt)]) % 1
    q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); ax, ay = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N); wob = (tilenoise(24, seed + 1) - .5) * .012; d, i = cKDTree(q * [1, sq]).query(np.c_[(ax + wob).ravel(), (ay - wob).ravel()] * [1, sq], k=2)
    e = ((d[:, 1] - d[:, 0]) / gap).reshape(N, N); return np.clip(e, 0, 1), r.random(cnt)[i[:, 0] % cnt].reshape(N, N), r.random(cnt)[i[:, 0] % cnt].reshape(N, N)
rk = level(rd(ph('rock_05')[0])); rl = gray(rk, 1.1, 0)
for name, cnt, seed, gap, sq in (('stone', 90, 3, .022, 1.7), ('cobble', 230, 8, .013, 1.)):
    e, t1, t2 = stones(cnt, seed, gap, sq); f = e * e * (3 - 2 * e); c = (.60 + .30 * t1)[..., None] * np.stack([1 + .06 * (t2 - .5), np.ones((N, N)), 1 - .16 * (t2 - .3)], -1) + rl * .8; c = c * (.34 + .66 * f)[..., None]; h = f + lum(rl) * .5 + t1 * .2; save(name, np.clip(c, 0, 1), *nor(nd.gaussian_filter(h, 1.2, mode='wrap'), 7), h)
# ---- bark and leaves
for b in ('oak', 'birch', 'pine', 'willow'): Image.fromarray((np.clip(rd(Z + f'lib/assets/bark/{b}_color_1k.jpg', 512) * rd(Z + f'lib/assets/bark/{b}_ao_1k.jpg', 512)[..., :1] * 1.15, 0, 1) * 255).astype('uint8')).save(OUT + f'bark_{b}.jpg', quality=80)
n2 = 512; y2, x2 = np.mgrid[0:n2, 0:n2] / n2; rb = np.cos(x2 * 2 * np.pi * 8) * .5 + .5; c = (.55 + .45 * rb)[..., None] * np.array([.36, .47, .26]) * (.9 + .2 * nd.gaussian_filter(rng.random((n2, n2)), 2, mode='wrap'))[..., None]; dots = (np.abs((x2 * 8) % 1 - .02) < .06) & (np.abs((y2 * 26) % 1 - .5) < .18); c[dots] = (.80, .76, .62); Image.fromarray((np.clip(c, 0, 1) * 255).astype('uint8')).save(OUT + 'bark_cactus.jpg', quality=80)
def leaf(name, im, n=512):
    a = np.asarray(im.convert('RGBA').resize((n, n), Image.LANCZOS)).astype('float32') / 255; al = a[..., 3]; i = nd.distance_transform_edt(al < .6, return_distances=False, return_indices=True); c = a[..., :3][tuple(i)]; o = np.dstack([c, al]); Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8'), 'RGBA').save(OUT + name + '.webp', quality=84, exact=True, method=6)
for k in ('ash', 'oak', 'pine'): leaf('leaf_' + k, Image.open(Z + f'lib/assets/leaves/{k}_color.png'))
a = np.asarray(Image.open(Z + 'lib/assets/leaves/aspen_color.png').convert('RGBA')).astype('float32') / 255; l = lum(a[..., :3])[..., None]; a[..., :3] = np.clip(l * np.array([.72, 1.0, .36]) * 1.05, 0, 1); leaf('leaf_birch', Image.fromarray((a * 255).astype('uint8'), 'RGBA'))
W = 1024; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); dr = ImageDraw.Draw(im) # palm frond, drawn
for i in range(150):
    t = i / 149; y = W * (.985 - t * .93); s = 1 if i % 2 else -1; L = W * .47 * math.sin(math.pi * min(1, .10 + t * .86)) ** .6 * (1 - .15 * rng.random()); an = .35 + t * .55 + rng.normal() * .05; x0 = W / 2; x1 = x0 + s * L * math.cos(an); y1 = y - L * math.sin(an) * .8; px, py = -(y1 - y), x1 - x0; q = math.hypot(px, py); wd = 7.5; px, py = px / q * wd, py / q * wd; mx, my = x0 + (x1 - x0) * .35, y + (y1 - y) * .35; g = .75 + rng.random() * .4
    dr.polygon([(x0, y), (mx + px, my + py), (x1, y1), (mx - px, my - py)], fill=(int(92 * g), int(128 * g), int(46 * g), 255)); dr.line([(x0, y), (x1, y1)], fill=(int(132 * g), int(158 * g), int(70 * g), 255), width=2)
dr.polygon([(W / 2 - 9, W), (W / 2 + 9, W), (W / 2 + 2, W * .05), (W / 2 - 2, W * .05)], fill=(150, 150, 84, 255)); leaf('leaf_palm', im)
b = open(Z + 'app/public/grass.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); v = j['bufferViews'][j['images'][0]['bufferView']]; o = 28 + n + v.get('byteOffset', 0); gi = Image.open(io.BytesIO(b[o:o + v['byteLength']])); print('grass card', gi.size, gi.mode); gi.convert('RGBA').save('/tmp/claude-0/s/242949834540/scratchpad/gc.png') if 0 else None; leaf('leaf_grass', gi)
