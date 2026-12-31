"""Bakes the approved 2D map (masks.npz) into the 3D land: src/world-data.js
Run:  python3 tools/bake.py     (needs numpy, scipy, numba, pillow)
Map coordinates are the ones of docs/dranlandia-map.png divided by two."""
import json, math, zlib, base64, os
import numpy as np
from scipy import ndimage as nd
from scipy.interpolate import splprep, splev, RBFInterpolator
from numba import njit
HERE = os.path.dirname(os.path.abspath(__file__))
S = 3.656            # metres per map unit
CX, CY = 600, 510              # map point that becomes (0, 0)
CELL, NX, NZ = 4, 1025, 705
gx = (np.arange(NX) - (NX - 1) / 2) * CELL
gz = (np.arange(NZ) - (NZ - 1) / 2) * CELL
X, Z = np.meshgrid(gx, gz)
MX, MY = X / S + CX, Z / S + CY
w = lambda x, y: ((x - CX) * S, (y - CY) * S)
rng = np.random.default_rng(11)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t

def value(freq, seed):
    r = np.random.default_rng(seed); n = 256; g = r.random((n, n)) * 2 * np.pi
    x, z = X * freq + 1000.3, Z * freq + 1000.7
    xi, zi = np.floor(x).astype(int), np.floor(z).astype(int); fx, fz = x - xi, z - zi
    f = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    def c(i, j):
        a = g[(zi + j) % n, (xi + i) % n]; return np.cos(a) * (fx - i) + np.sin(a) * (fz - j)
    u, v = f(fx), f(fz)
    return lerp(lerp(c(0, 0), c(1, 0), u), lerp(c(0, 1), c(1, 1), u), v) * 1.5
def fbm(freq, o, seed): return sum(value(freq * 2 ** i, seed + i) * .5 ** i for i in range(o)) / 1.6
def ridged(freq, o, seed):
    s, a, wt = 0, 1, 1
    for i in range(o):
        n = (1 - np.abs(value(freq * 2.05 ** i, seed + i))) ** 2 * wt; s = s + n * a; wt = np.clip(n * 1.6, 0, 1); a *= .48
    return s / 1.7

m = np.load(f'{HERE}/masks.npz'); ex = json.load(open(f'{HERE}/extra.json'))
def grid(a, order=1): return nd.map_coordinates(a.astype('float32'), [MY * 2, MX * 2], order=order, cval=0)
land0 = m['land']
blur = nd.gaussian_filter(land0.astype('float32'), 2)
landf = grid(blur); land = landf > .5
sea = grid(m['sea']) > .5
# signed distance to the coast in metres, measured on the fine map
sdf = (nd.distance_transform_edt(blur > .5) - nd.distance_transform_edt(blur <= .5)) / 2 * S
d = grid(np.pad(sdf, 0)); d[(MX < 1) | (MY < 1) | (MX > 1198) | (MY > 1198)] = -900
kinds = 'VFSMA'
kind = nd.map_coordinates(np.select([m['kind'] == k.encode() for k in kinds], range(1, 6), 0).astype('uint8'), [MY * 2, MX * 2], order=0, cval=0)
DZ = (MY > 480) & (MY < 640) & (MX > 650)   # the desert: a smaller box than before
kind = np.where((kind == 3) & ~DZ, 0, kind)
idx = nd.distance_transform_edt(kind == 0, return_distances=False, return_indices=True)
kind = np.where(land & (kind == 0), kind[tuple(idx)], kind)
bayd = nd.distance_transform_edt(~sea) * CELL

def curve(p, step, k=3):
    p = np.array([w(*q) for q in p]); t, _ = splprep(p.T, s=0, k=min(k, len(p) - 1))
    q = np.array(splev(np.linspace(0, 1, 4000), t)).T
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; n = max(2, int(round(L[-1] / step)))
    return np.array([np.interp(np.linspace(0, L[-1], n + 1), L, q[:, i]) for i in (0, 1)]).T

# ---------------------------------------------------------------- broad shape
ctrl = [  # map x, map y, height in metres of the land there
 (545,470,11),(580,500,11),(545,560,13),(600,560,13),(560,640,10),(520,690,8),(600,690,7),(480,640,24),(500,440,24),(500,540,14),(470,560,22),
 (440,400,46),(420,350,44),(440,310,34),(470,285,22),(660,300,36),(690,330,42),(630,285,22),(645,420,14),
 (330,360,62),(250,400,80),(150,520,70),(150,600,56),(160,680,42),(150,740,46),(250,760,60),(330,800,66),(400,770,60),(450,770,48),(490,745,16),
 (400,680,48),(330,680,74),(640,600,22),(715,575,28),(700,650,24),(760,690,46),(830,680,54),(890,620,50),
 (760,500,74),(810,500,132),(840,540,118),(780,440,92),(840,420,60),(905,480,30),(930,470,26),(930,560,40),(900,400,30),
 (950,400,38),(1000,340,44),(1050,280,48),(1100,215,56),(760,360,52),(700,440,46),(720,520,34)]
c = np.array(ctrl, float)
rbf = RBFInterpolator(c[:, :2], c[:, 2], kernel='thin_plate_spline', smoothing=4)
sub = np.c_[MX[::8, ::8].ravel(), MY[::8, ::8].ravel()]
T = np.clip(rbf(sub).reshape(MX[::8, ::8].shape), 4, 190)
T = nd.zoom(T, (NZ / T.shape[0], NX / T.shape[1]), order=1)
flat = np.exp(-(((MX - 565) / 75) ** 2 + ((MY - 540) / 95) ** 2) ** 2) + np.exp(-(((MX - 905) / 32) ** 2 + ((MY - 485) / 38) ** 2) ** 2) + np.exp(-(((MX - 170) / 34) ** 2 + ((MY - 685) / 34) ** 2) ** 2)
flat = np.clip(flat, 0, 1)
T = T + (fbm(1 / 520, 4, 5) * 26 + fbm(1 / 140, 3, 25) * 7) * (1 - flat * .93) * smooth(8, 45, T + 6)

# the great mountain: one summit, long ridges that run down from it, valleys in between, the lake held in their arms
RIDGES = [  # map x, map y, height of the crest there
 [(236,512,512),(262,486,408),(292,458,338),(330,432,276),(372,424,238),(410,430,214),(436,446,160),(466,474,50)],
 [(236,512,512),(214,540,420),(190,566,318),(162,594,180),(146,612,96)],
 [(236,512,512),(266,540,392),(296,560,316),(330,584,262),(368,590,222),(402,598,150),(440,620,44)],
 [(236,512,512),(214,480,412),(204,440,332),(214,400,240),(236,366,160)],
 [(236,512,512),(196,516,368),(150,512,236),(112,520,130)],
 [(266,540,392),(262,574,288),(246,602,196),(232,640,104)],
 [(330,584,262),(334,620,196),(322,660,122)], [(292,458,338),(286,420,262),(296,380,176)], [(190,566,318),(204,598,196),(200,620,104)],
 [(372,424,238),(384,392,158),(392,362,92)], [(204,440,332),(168,448,236),(134,462,140)], [(410,430,214),(414,470,196),(424,498,170),(444,516,110),(466,532,54)],
 [(368,590,222),(392,566,192),(408,562,162),(428,582,98),(446,600,56)]]
wx, wz = X + fbm(1 / 330, 3, 40) * 58, Z + fbm(1 / 330, 3, 50) * 58
rib = ridged(1 / 300, 3, 60); M = np.full(X.shape, -60.)
def smax(a, b, k): e = np.clip(.5 + .5 * (a - b) / k, 0, 1); return lerp(b, a, e) + k * e * (1 - e) * .5
for line in RIDGES:
    top = np.full(X.shape, -60.)
    for (ax, ay, ah), (bx, by, bh) in zip(line, line[1:]):
        a_, b_ = w(ax, ay), w(bx, by); ux, uz = b_[0] - a_[0], b_[1] - a_[1]
        t = np.clip(((wx - a_[0]) * ux + (wz - a_[1]) * uz) / (ux * ux + uz * uz), 0, 1); q = np.hypot(wx - a_[0] - ux * t, wz - a_[1] - uz * t)
        hr = ah + (bh - ah) * t; hr = hr + (rib - .45) * 34 * smooth(90, 300, hr); wide = np.maximum(hr - 14, 20) * 1.6
        f = np.clip(q * (1.10 - .26 * rib * smooth(0, 90, q)) / wide, 0, 1); top = np.maximum(top, 14 + (hr - 14) * (1 - f) ** 1.42)
    M = smax(M, top, 16)
H = smax(T, M, 30)

# ---------------------------------------------------------------- coast: cliffs or beaches
beach = np.clip(1.25 - bayd / 210, 0, 1) * (MY > 300)
south = land & (MY > 640) & (MX > 478) & (MX < 702)
sb = np.clip(np.minimum(MX - 476, 702 - MX) / 16, 0, 1) * smooth(640, 670, MY)
beach = np.maximum(beach, sb * (d > -500)); beach = nd.gaussian_filter(beach, 3)
rough = fbm(1 / 70, 3, 80) * 9
cliff = np.maximum(0, (d + rough * smooth(4, 30, d)) * 2.6 + 1.5)
shore = np.where(d < 62, d * .055, 3.4 + (d - 62) * .13)
lim = lerp(cliff, shore, beach)
k = 9.0; e = np.clip(.5 + .5 * (lim - H) / k, 0, 1); land_h = lerp(lim, H, e) - k * e * (1 - e) * .5
floor_open = np.maximum(-46, d * .30 - 1.2) + fbm(1 / 90, 3, 90) * 2.5 * smooth(5, 60, -d)
floor_bay = np.maximum(-9, d * .055)
under = np.where(d > -900, lerp(floor_open, floor_bay, np.maximum(nd.gaussian_filter(sea * 1., 13), np.clip(nd.gaussian_filter(beach, 6), 0, 1) * smooth(-420, -120, d))), -46)
H = np.where(d > 0, np.maximum(land_h, .05), np.minimum(under, -.05))

# ---------------------------------------------------------------- weathering: rain carves gullies
@njit(cache=False)
def erode(h, mask, n, seed):
    np.random.seed(seed); nz, nx = h.shape
    for _ in range(n):
        x = np.random.random() * (nx - 3) + 1; z = np.random.random() * (nz - 3) + 1
        if mask[int(z), int(x)] < np.random.random(): continue
        vx = vz = 0.; v = 1.; wat = 1.; sed = 0.
        for _s in range(48):
            i, j = int(x), int(z); u, t = x - i, z - j
            a, b, c_, e_ = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
            sx = (b - a) * (1 - t) + (e_ - c_) * t; sz = (c_ - a) * (1 - u) + (e_ - b) * u
            old = a * (1 - u) * (1 - t) + b * u * (1 - t) + c_ * (1 - u) * t + e_ * u * t
            vx = vx * .25 - sx * .75; vz = vz * .25 - sz * .75; L = math.sqrt(vx * vx + vz * vz)
            if L < 1e-6: break
            vx /= L; vz /= L; x += vx; z += vz
            if x < 2 or z < 2 or x > nx - 4 or z > nz - 4: break
            i2, j2 = int(x), int(z); u2, t2 = x - i2, z - j2
            new = h[j2, i2] * (1 - u2) * (1 - t2) + h[j2, i2 + 1] * u2 * (1 - t2) + h[j2 + 1, i2] * (1 - u2) * t2 + h[j2 + 1, i2 + 1] * u2 * t2
            dh = new - old; cap = max(-dh, .05) * v * wat * 1.6
            if new < 1: break
            if sed > cap or dh > 0:
                q = min(dh, sed) if dh > 0 else (sed - cap) * .3
                sed -= q
                h[j, i] += q * (1 - u) * (1 - t); h[j, i + 1] += q * u * (1 - t); h[j + 1, i] += q * (1 - u) * t; h[j + 1, i + 1] += q * u * t
            else:
                q = min((cap - sed) * .28, -dh); sed += q
                for dj in range(-1, 3):
                    for di in range(-1, 3):
                        g = max(0., 1.9 - math.hypot(di - u, dj - t)) / 7.0
                        h[j + dj, i + di] -= q * g
            v = math.sqrt(max(0., v * v - dh * .4)); wat *= .975
emask = smooth(60, 200, H) * .9 + .06; emask[(d < 25) | (flat > .3)] = 0
@njit(cache=False)
def slide(h, lim, n):          # loose rock slides until no slope is steeper than lim (metres per metre)
    nz, nx = h.shape
    for _ in range(n):
        g = h.copy()
        for j in range(1, nz - 1):
            for i in range(1, nx - 1):
                if h[j, i] < 12: continue
                for dj, di, L in ((0, 1, 1.), (1, 0, 1.), (0, -1, 1.), (-1, 0, 1.), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
                    e = h[j, i] - h[j + dj, i + di] - lim[j, i] * L * CELL
                    if e > 0 and h[j + dj, i + di] > 6: g[j, i] -= e * .11; g[j + dj, i + di] += e * .11
        h[:] = g
steep = .95 + .42 * smooth(-.25, .35, fbm(1 / 240, 2, 170)) + .25 * smooth(300, 430, H)
slide(H, steep, 90)
before = H.copy(); erode(H, emask, 520000, 3); H = before + nd.gaussian_filter(H - before, 1.2) * .8; slide(H, steep + .1, 60)

# ---------------------------------------------------------------- rocky detail: ledges, ribs and small bumps
def rocky(H, keep):
    gy_, gx_ = np.gradient(nd.gaussian_filter(H, 1.5), CELL); st = np.hypot(gx_, gy_); mk = smooth(.38, .85, st) * smooth(30, 110, H) * keep
    t = (H + fbm(1 / 170, 3, 210) * 26) / 26; fr = t - np.floor(t); step = (smooth(.18, .82, fr) - fr) * 26 * .26
    rib = (ridged(1 / 95, 4, 220) - .42) * 26 + fbm(1 / 34, 2, 230) * 4
    return H + mk * (step + rib) + (1 - flat) * keep * smooth(3, 14, H) * (fbm(1 / 58, 3, 240) * 2.4)
# ---------------------------------------------------------------- desert dunes and rock tables
desert = nd.gaussian_filter(((kind == 3) & DZ).astype(float), 4)
dune = np.abs(np.sin((X * .8 + Z * .55) / 34 + fbm(1 / 160, 2, 120) * 3.2)) ** 1.4 * 8
H += desert * (dune - 2)
MESAS = [(752, 548, 34, 40), (738, 522, 20, 26), (686, 478, 24, 30), (768, 590, 17, 20), (668, 585, 14, 14)]
for px, py, r, h in MESAS:
    q = np.hypot(X - w(px, py)[0], Z - w(px, py)[1]) + fbm(1 / 38, 2, 130) * 13
    H += h * .6 * (1 - smooth(r - 6, r + 7, q)) + h * .4 * (1 - smooth(r * .6, r * .6 + 9, q))

# ---------------------------------------------------------------- lake, waterfall, river
def dist_to(line, limit=1e9):
    from scipy.spatial import cKDTree
    q, i = cKDTree(line).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=310, workers=-1); return np.minimum(q, 999).reshape(X.shape), np.minimum(i, len(line) - 1).reshape(X.shape)
LAKE, FOOT, LRX, LRZ = 165.0, 62.0, 137.0, 94.0
lc = np.array(w(366, 500)); lq = np.hypot((X - lc[0]) / LRX, (Z - lc[1]) / LRZ); ang = np.arctan2(Z - lc[1], X - lc[0])
lq = lq * (1 + .07 * np.sin(3 * ang + 1) + .05 * np.sin(5 * ang)); ld = (lq - 1) * 110        # ~metres outside the shore
basin = np.where(ld < 0, LAKE - np.minimum(14, -ld * .16) - .3, LAKE + .5 + ld * .16)
H = lerp(H, basin, 1 - smooth(9, 74, ld))
lip, pool = np.array(w(404.5, 527.5)), np.array(w(409.5, 534))
fdir = (pool - lip) / np.hypot(*(pool - lip)); al = (X - lip[0]) * fdir[0] + (Z - lip[1]) * fdir[1]; ac = np.abs((X - lip[0]) * fdir[1] - (Z - lip[1]) * fdir[0])
jag = fbm(1 / 46, 3, 140) * 26 * smooth(12, 46, ac); al2 = al + jag + 7 * np.sin(ac / 9 + fbm(1 / 60, 2, 160) * 5) * smooth(14, 34, ac) - np.minimum(ac * ac / 210, 60)       # a horseshoe: the walls reach out on both sides of the pool
low = FOOT + 1.2 + np.maximum(0, ac - 26) * .42 - np.maximum(0, al - 40) * .10
fallw = (1 - smooth(60, 128, ac)) * (1 - smooth(70, 200, al)) * smooth(-120, -50, al)
H = lerp(H, np.maximum(H, LAKE + 1.4 + np.maximum(0, ac - 14) * .16 + fbm(1 / 45, 2, 150) * 9 * smooth(16, 50, ac)), (1 - smooth(60, 120, ac)) * smooth(-190, -70, al) * (al2 <= 0))   # the ledge the water runs over
H = np.where(al2 > -3, lerp(H, lerp(H + (1 - smooth(10, 60, ac)) * np.maximum(0, LAKE + 1 - H), np.minimum(H, low), smooth(-3, 20, al2) * .72 + smooth(16, 52, al2) * .28), fallw), H)
fl_ = np.hypot(X - w(407, 531)[0], Z - w(407, 531)[1]); H = rocky(H, smooth(10, 60, d) * smooth(20, 70, ld) * smooth(26, 80, np.where(al > -40, ac, 999)) * (1 - desert * .9))
RIV = [(409.5, 534), (424, 552), (446, 561), (472, 581), (505, 578), (535, 588), (556, 610), (573, 652), (560, 690), (566, 712)]
RIV[0] = tuple((lip + fdir * 27) / S + (CX, CY)); riv = curve(RIV, 6); t = np.linspace(0, 1, len(riv))
rl = np.interp(t, [0, .05, .14, .26, .40, .55, .72, .9, .97, 1], [FOOT, FOOT - 3, 46, 28, 14.5, 9, 5.4, 1.6, .15, 0])
land_r = nd.map_coordinates(H, [(riv[:, 1] - gz[0]) / CELL, (riv[:, 0] - gx[0]) / CELL], order=1)
rl = np.minimum(rl, nd.gaussian_filter1d(land_r, 5, mode='nearest') - 1.2); rl[:5] = FOOT; rl = np.maximum(rl, np.interp(t, [0, .9, .97, 1], [6, 1.6, .15, 0]))
rl = nd.gaussian_filter1d(rl, 3, mode='nearest'); rl = np.minimum.accumulate(rl)
rw = np.interp(t, [0, .1, .4, .75, .9, 1], [13, 12, 15, 18, 22, 30]); rw = rw * (1 + .12 * np.sin(np.arange(len(t)) * .21))        # half width of the water in metres
rd, ri = dist_to(riv); lev, half = rl[ri], rw[ri]
bed = np.where(rd < half, lev - 2.4 + (rd / half) ** 2 * 1.1, lerp(lev - 1.3, lev + 1.5, smooth(half, half + 7, rd)))
wall = (al2 < 14) & (ac < 170) & (al > -220)
H = np.where(~wall & (rd < 300), np.minimum(H, lev + 1.5 + np.maximum(0, rd - half - 7) * .10 + (np.maximum(0, rd - half - 12) / 13) ** 1.9), H)     # an open valley with gentle sides
H = np.where((rd < half + 60) & ~wall, lerp(bed, H, smooth(half + 7, half + 60, rd)), H)
rd = np.where(rd < half, rd / half * 8.5, rd - half + 8.5)       # from here on: as if the river were 8.5 m to each side
pool = lip + fdir * 27
pq = np.hypot(X - pool[0], Z - pool[1]); H = np.where(pq < 36, np.minimum(H, FOOT - 4 + smooth(18, 36, pq) * 5.2), H)
chan = curve([(394, 516), (404.8, 527.8)], 4); cd, _ = dist_to(chan); H = np.where((cd < 24) & (al2 < 3), np.minimum(H, LAKE - 1.8 + smooth(11, 24, cd) * 3.6), H)

# ---------------------------------------------------------------- roads and trails, pressed gently into the land
ROADS = {
 'road': [
  [(168,680),(225,668),(300,690),(400,672),(480,640),(545,600),(600,560),(680,590),(760,612),(840,578),(905,500)],
  [(600,560),(592,530),(612,490),(630,440),(655,400),(668,372)],
  [(400,672),(396,705),(402,742)], [(300,690),(262,655),(240,622),(236.5,614)], [(660,585),(655,640),(632,684)],
  [(905,500),(925,425),(975,352),(1035,288),(1083,226)], [(715,602),(722,580),(726,562)]],
 'street': [
  [(592,530),(572,512),(556,480),(560,455)], [(520,520),(546,508),(572,512),(612,490)], [(572,512),(578,478),(600,452),(626,452)],
  [(520,520),(530,486),(556,480),(578,478)], [(905,500),(912,474),(928,452)], [(905,500),(884,482),(880,455),(908,452),(918,456)],
  [(168,680),(160,658),(178,640)], [(168,680),(178,706),(200,718)]],
 'trail': [
  [(240,622),(292,592),(330,560),(338,532)], [(338,532),(318,508),(324,474),(366,462),(412,478),(408,512)],
  [(324,474),(290,442),(240,430),(196,452),(176,500),(190,545),(228,556),(262,540),(272,508),(256,482),(228,484),(222,506),(236,513)],
  [(535,607),(500,606),(470,604),(444,588),(428,572),(414,559)], [(402,742),(440,740),(486,742),(520,728),(552,712)],
  [(632,684),(610,700),(585,706)], [(560,455),(500,450),(462,420),(446,370),(440,322),(458,292)], [(668,372),(668,330),(655,298),(640,287)],
  [(840,578),(836,548),(812,520),(806,496)], ex['loop'][::4] + [ex['loop'][-1]]]}
near = np.full(H.shape, 1e9); wt = np.zeros_like(H); tgt = np.zeros_like(H); roadd = np.full(H.shape, 255.)
lines = []
sample = lambda x, z: nd.map_coordinates(H, [(np.atleast_1d(z) - gz[0]) / CELL, (np.atleast_1d(x) - gx[0]) / CELL], order=1)
bridges = []
for typ, hw, sm in (('road', 4.2, 34), ('street', 3.2, 16), ('trail', 1.5, 9)):
    for pts in ROADS[typ]:
        ln = curve(pts, 4); y = sample(ln[:, 0], ln[:, 1]); rdist, ridx = dist_to(riv)
        from scipy.spatial import cKDTree
        dr, ir = cKDTree(riv).query(ln); wet = dr < rw[ir] + 6
        if wet.any() and typ != 'trail' or (wet.any() and typ == 'trail' and (dr < 3).any()):
            a, b = np.flatnonzero(wet)[[0, -1]]; a = max(0, a - 2); b = min(len(ln) - 1, b + 2)
            top = max(y[a], y[b], rl[ir[(a + b) // 2]] + 2.2); y[a:b + 1] = top
            bridges.append([*ln[a].tolist(), *ln[b].tolist(), float(top), hw + .8])
        original = y
        y = nd.gaussian_filter1d(y, sm, mode='nearest') if len(y) > 8 else y
        # Tie each branch to the existing road elevation before grading its approach.
        previous = nd.map_coordinates(roadd, [(ln[:, 1] - gz[0]) / CELL, (ln[:, 0] - gx[0]) / CELL], order=1)
        along = np.arange(len(ln)) * CELL
        for end in (0, -1):
            if previous[end] < 2:
                distance = abs(along - along[end])
                approach = 140 if typ == 'road' else 90
                # Follow the local grade at the junction, fading back to the
                # route profile before the next hill instead of cutting through it.
                run = min(8, len(y) - 1)
                other = run if end == 0 else -1 - run
                grade = np.clip((y[other] - y[end]) / (run * CELL), -.12, .12)
                y = lerp(original[end] + grade * distance, y, smooth(0, approach, distance))
        y = np.maximum(y, 1.6)
        q, i = dist_to(ln)
        # Interpolate along the tangent instead of stamping a staircase of 4 m samples.
        tangent = np.gradient(ln, axis=0)
        delta = ((X - ln[i, 0]) * tangent[i, 0] + (Z - ln[i, 1]) * tangent[i, 1]) / (tangent**2).sum(axis=1)[i]
        yy = np.interp(i + delta, np.arange(len(y)), y)
        edge = hw + 1; bl = 38 if typ == 'road' else 24 if typ == 'street' else 15
        a_ = (1 - smooth(edge + 2, edge + bl, q)) * smooth(9.5, 17.5, rd) * (1 - (ld < 6))
        # A later road or trail must not cut a new bank across an earlier carriageway.
        a_ *= smooth(1, 10, roadd)
        H = lerp(H, yy, np.where(q < edge + bl, a_, 0)); roadd = np.minimum(roadd, q - hw)
        lines.append(dict(t=typ, w=hw, p=np.round(ln[::2] if (len(ln) % 2) else np.r_[ln[::2], ln[-1:]], 1).ravel().tolist()))
for br in bridges:   # settle bridge height on the finished land
    br[4] = round(float(max(sample(br[0], br[1])[0], sample(br[2], br[3])[0])) + .12, 2)

# levelled spots for places
PADS = [(572,512,24,None),(402,745,30,None),(905,500,20,None),(1090,215,13,None),(726,556,34,None),(668,366,17,3.2),(464,286,9,None),(642,284,9,None),(600,560,12,None),(236,612,16,None),(236,513,7,None),(806,494,9,None),(168,680,16,None)]
for px, py, r, h in PADS:
    q = np.hypot(X - w(px, py)[0], Z - w(px, py)[1]); lv = h or float(sample(*w(px, py))[0])
    # A short radial blend creates a steep step where a road meets a level site.
    # Ease the road profile over the approach, keeping the site itself flat.
    for line in lines:
        if line['t'] == 'trail': continue
        path = np.array(line['p']).reshape(-1, 2)
        radius = np.linalg.norm(path - w(px, py), axis=1)
        if radius.min() > r + 8: continue
        center = radius.argmin()
        for side in (path[center:], path[:center + 1][::-1]):
            if len(side) < 10: continue
            run = np.linalg.norm(side - w(px, py), axis=1) - r
            end = min(np.searchsorted(run, 110), len(side) - 1)
            if run[end] < 60: continue
            rise = sample(*side[end])[0] - lv
            if abs(rise) < 3: continue
            # Project to the approach so the two edges have the same height.
            section = side[:end + 1]
            close = (q < r + run[end]) & (q > r) & (d > 3) & (rd > 24)
            points = np.c_[X[close], Z[close]]
            dist, idx = cKDTree(section).query(points)
            axis = np.gradient(section, axis=0)
            axis /= np.linalg.norm(axis, axis=1)[:, None]
            station = run[idx] + ((points - section[idx]) * axis[idx]).sum(axis=1)
            t = np.clip(station / run[end], 0, 1)
            weight = (1 - smooth(line['w'] + 2, 22, dist)) * (1 - smooth(.65, 1, t))
            H[close] = lerp(H[close], lv + t * rise, weight)
    H = lerp(H, lv, 1 - smooth(r, r + 5 + (r + 1) * smooth(2, 15, roadd), q))
md_, _ = dist_to(curve([(562, 684), (566, 712), (569, 728), (572, 748)], 4))      # the river mouth stays open to the sea
mouth = (md_ < 60) & (MY > 684); H = np.where(mouth, np.minimum(H, -2.2 + (1 - smooth(684, 710, MY)) * 5 + smooth(16, 34, md_) * 3.2 + np.maximum(0, md_ - 34) * .12), H)
wetb = (rd < 13) | (mouth & (md_ < 40))
H = np.where(d <= 0, np.minimum(H, -.05), np.where(wetb, H, np.maximum(H, .08)))

# ---------------------------------------------------------------- hill villages: no banks between the houses
# Level junctions and road cuts left drops of several metres beside houses.
# Ease the land around the fixed streets until every slope is gentle enough to build on.
@njit(cache=False)
def ease(h, lim, free, n):
    nz, nx = h.shape
    for _ in range(n):
        g = h.copy(); worst = 0.
        for j in range(1, nz - 1):
            for i in range(1, nx - 1):
                for dj, di, L in ((0, 1, 1.), (1, 0, 1.), (1, 1, 1.4142), (1, -1, 1.4142)):
                    a, b = free[j, i], free[j + dj, i + di]
                    if not (a or b): continue
                    dh = h[j, i] - h[j + dj, i + di]; e = abs(dh) - min(lim[j, i], lim[j + dj, i + di]) * L * CELL
                    if e <= 0: continue
                    worst = max(worst, e); e *= .12 if dh > 0 else -.12
                    if a: g[j, i] -= e
                    if b: g[j + dj, i + di] += e
        h[:] = g
        if worst < .02: break
# Level sites left hard steps where a road or trail runs onto them. Average the height along the way there,
# using only ground that carries the way, so that the hillside does not leak in.
def bend(h):
    c = np.zeros_like(h)
    for ax in (0, 1): c = np.maximum(c, abs(h - (np.roll(h, 1, ax) + np.roll(h, -1, ax)) / 2))
    return c
for _ in range(12):
    way = (roadd < 5) & (rd > 34) & (d > 8); rough = (bend(H) > .16) & (roadd < 2) & way
    if not rough.any(): break
    spot = 1 - smooth(8, 26, nd.distance_transform_edt(~rough) * CELL)
    avg = nd.gaussian_filter(np.where(way, H, 0), 2.) / np.maximum(nd.gaussian_filter(way.astype(float), 2.), 1e-6)
    H = lerp(H, avg, spot * way)
    # carry the change into the verge
    ring_ = (roadd >= 5) & (roadd < 18) & (rd > 34) & (d > 8); idx_ = nd.distance_transform_edt(~way, return_distances=False, return_indices=True)
    H = np.where(ring_, lerp(H, H[idx_[0], idx_[1]], (1 - smooth(5, 18, roadd)) * spot * .35), H)
# A level shelf beside the village streets, wide enough that no triangle under the pavement reaches into the bank.
from scipy.spatial import cKDTree
near_v = nd.distance_transform_edt(~((kind == 1) & land)) * CELL < 70
pts, tan, hgt, wid = [], [], [], []
for line in lines:
    if line['t'] == 'trail': continue
    p = np.array(line['p']).reshape(-1, 2); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    t = np.arange(0, L[-1], 1.); c = np.c_[np.interp(t, L, p[:, 0]), np.interp(t, L, p[:, 1])]
    pts.append(c); tan.append(np.gradient(c, axis=0)); wid.append(np.full(len(c), line['w'])); hgt.append(nd.gaussian_filter1d(sample(c[:, 0], c[:, 1]), 7, mode='nearest'))
pts, tan, hgt, wid = map(np.concatenate, (pts, tan, hgt, wid)); tree = cKDTree(pts)
zone = near_v & (roadd < 26) & (rd > 40) & (d > 8); at_ = np.c_[X[zone], Z[zone]]
# Average the closest stations, so that the height stays smooth where streets meet.
q, i = tree.query(at_, k=24); g_ = np.exp(-((q - q[:, :1]) / 2.5) ** 2); level = (hgt[i] * g_).sum(1) / g_.sum(1); off = q[:, 0] - wid[i[:, 0]]
H[zone] = lerp(level, H[zone], smooth(8.5, 24, off))
for side, slope, reach, wild in ((MX > 820, .29, 220, .5), (MX < 235, .25, 70, 3)):      # the west one ends at the mountain
    out = nd.distance_transform_edt(~((kind == 1) & land & side)) * CELL
    # Slopes vary a little so the hillside is not a flat ramp, and grow back to the wild land and the sea cliffs.
    lim = slope + .04 * np.clip(fbm(1 / 110, 2, 310), -1, 1) + np.maximum((wild - slope) * smooth(0, reach, out), 3 * (1 - smooth(25, 60, d)))
    free = (out < reach) & (d > 25) & (roadd > 8.5) & (rd > 40)
    jj, ii = np.nonzero(out < reach + 10); box = np.s_[max(jj.min() - 1, 0):jj.max() + 2, ii.min() - 1:ii.max() + 2]
    part = H[box].copy(); ease(part, lim[box], free[box], 6000); H[box] = part

# Paved squares lie on one gentle plane that reaches past the paving; keep in step with plan() in places.js.
for px, py, r in ((891, 497, 9), (178, 670, 8), (665.8, 364, 9), (402, 741.6, 8), (402, 746.4, 16), (236.4, 613, 10), (572, 512, 21),
                  (599.86, 559.78, 15), (611.49, 490.85, 15), (905, 500, 15), (168, 680, 15)):      # the last four are roundabouts
    cx_, cz_ = w(px, py); q = np.hypot(X - cx_, Z - cz_); inn = q < r + 6
    A = np.c_[X[inn] - cx_, Z[inn] - cz_, np.ones(inn.sum())]; f = np.linalg.lstsq(A, H[inn], rcond=None)[0]
    f[:2] *= min(1, .06 / max(np.hypot(*f[:2]), 1e-6)); plane = f[0] * (X - cx_) + f[1] * (Z - cz_) + f[2]
    H = lerp(H, plane, (1 - smooth(r + 6, r + 30, q)) * smooth(2, 10, d) * smooth(14, 26, rd))

# ---------------------------------------------------------------- write
q = np.clip(np.round((H + 60) / .02), 0, 65535).astype(np.uint16)
dl = np.diff(q.astype(np.int32), axis=1, prepend=0); dl[1:] = dl[1:] - np.vstack([dl[:-1]])[...]; dl = (dl & 0xffff).astype(np.uint16)
raw = np.concatenate([(dl >> 8).astype(np.uint8).ravel(), (dl & 255).astype(np.uint8).ravel()]).tobytes()
mat = kind.copy(); mat[(beach > .45) & (d < 85) & (d > -40) & land] = 6
sd = np.clip(np.round(np.where(rd < 60, rd, 60)), 0, 60).astype(np.uint8)
aux = np.concatenate([mat.astype(np.uint8).ravel(), np.clip(np.round((roadd + 8) * 4), 0, 255).astype(np.uint8).ravel(), sd.ravel(), (sea | (beach > .5) & (d < 0) & (MY < 460)).astype(np.uint8).ravel()]).tobytes()
z = lambda b: base64.b64encode(zlib.compress(b, 9)).decode()
shore_l = []
for a in np.linspace(0, 2 * np.pi, 60, endpoint=False):
    rr = 1 / (1 + .07 * np.sin(3 * a + 1) + .05 * np.sin(5 * a)); shore_l += [round(lc[0] + LRX * rr * math.cos(a), 1), round(lc[1] + LRZ * rr * math.sin(a), 1)]
data = dict(cell=CELL, nx=NX, nz=NZ, scale=S, cx=CX, cy=CY, lake=dict(y=LAKE, rx=LRX, rz=LRZ, c=lc.round(1).tolist(), shore=shore_l), fall=dict(lip=lip.round(2).tolist(), foot=pool.round(2).tolist(), top=LAKE - .3, bottom=FOOT),
  river=np.c_[riv, rl].round(2)[::2].ravel().tolist(), wide=rw[::2].round(1).tolist(), lines=lines, bridges=[[round(v, 2) for v in b] for b in bridges],
  wall=[[round(v, 1) for v in w(*p)] for p in ex['wall']])
open(f'{HERE}/../src/world-data.js', 'w').write('// Baked by tools/bake.py from the approved map. Do not edit by hand.\nexport const DATA = ' + json.dumps(data, separators=(',', ':')) + ';\nexport const HEIGHTS = "' + z(raw) + '";\nexport const AUX = "' + z(aux) + '";\n')
print('peak', H.max(), 'bridges', bridges, os.path.getsize(f'{HERE}/../src/world-data.js') // 1024, 'KB')
if os.environ.get('PREVIEW'):
    from PIL import Image
    gy, gx_ = np.gradient(H, CELL); sh = np.clip(.65 - .45 * gx_ - .45 * gy, .15, 1.3)
    pal = np.array([[70, 160, 200], [235, 120, 110], [70, 150, 80], [240, 200, 110], [160, 150, 160], [160, 205, 100], [250, 225, 150]])
    im = pal[mat] * sh[..., None]; im = np.where((H < 0)[..., None], np.array([40, 110, 160]) + np.clip(H, -40, 0)[..., None] * 1.5 + 30, im)
    im[(rd < 8.5) & land] = [60, 180, 230]; im[ld < 0] = [60, 180, 230]; im[(roadd < 0) & land] = [150, 100, 60]
    Image.fromarray(np.clip(im, 0, 255).astype('uint8')).resize((2050, 1410)).save(os.environ['PREVIEW'])
