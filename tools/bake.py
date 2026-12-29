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
 (545,470,11),(580,500,11),(545,560,13),(600,560,13),(560,640,10),(520,690,8),(600,690,7),(480,640,26),(500,440,24),
 (440,400,46),(420,350,44),(440,310,34),(470,285,22),(660,300,36),(690,330,42),(630,285,22),(645,420,14),
 (330,360,70),(250,400,110),(150,520,95),(150,600,60),(160,680,42),(150,740,46),(250,760,60),(330,800,66),(400,770,60),(450,770,48),(490,745,16),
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

# the great mountain
wx, wy = MX + fbm(1 / 700, 3, 40) * 26, MY + fbm(1 / 700, 3, 50) * 26
def peak(px, py, rx, ry, h, p):
    q = np.hypot((wx - px) / rx, (wy - py) / ry); return h * np.clip(1 - q, 0, 1) ** p
R = ridged(1 / 620, 5, 60)
M = np.maximum.reduce([peak(238, 512, 175, 160, 560, 1.25), peak(196, 560, 105, 100, 330, 1.2), peak(292, 440, 120, 90, 330, 1.2), peak(330, 600, 120, 85, 210, 1.2)])
H = T + M * (.62 + .55 * R)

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
before = H.copy(); erode(H, emask, 420000, 3); H = before + nd.gaussian_filter(H - before, 1.1) * .9

# ---------------------------------------------------------------- rocky detail: ledges, ribs and small bumps
def rocky(H, keep):
    gy_, gx_ = np.gradient(nd.gaussian_filter(H, 1.5), CELL); st = np.hypot(gx_, gy_); mk = smooth(.38, .85, st) * smooth(30, 110, H) * keep
    t = (H + fbm(1 / 170, 3, 210) * 26) / 26; fr = t - np.floor(t); step = (smooth(.18, .82, fr) - fr) * 26 * .62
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
    q, i = cKDTree(line).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=90, workers=-1); return np.minimum(q, 999).reshape(X.shape), np.minimum(i, len(line) - 1).reshape(X.shape)
LAKE, FOOT = 212.0, 96.0
lc = np.array(w(366, 500)); lq = np.hypot((X - lc[0]) / 205, (Z - lc[1]) / 140); ang = np.arctan2(Z - lc[1], X - lc[0])
lq = lq * (1 + .07 * np.sin(3 * ang + 1) + .05 * np.sin(5 * ang)); ld = (lq - 1) * 165        # ~metres outside the shore
basin = np.where(ld < 0, LAKE - np.minimum(14, -ld * .16) - .3, LAKE + .5 + ld * .12)
H = lerp(H, basin, 1 - smooth(16, 150, ld))
lip, pool = np.array(w(404.5, 527.5)), np.array(w(409.5, 534))
fdir = (pool - lip) / np.hypot(*(pool - lip)); al = (X - lip[0]) * fdir[0] + (Z - lip[1]) * fdir[1]; ac = np.abs((X - lip[0]) * fdir[1] - (Z - lip[1]) * fdir[0])
jag = fbm(1 / 70, 2, 140) * 14 * smooth(14, 50, ac); al2 = al + jag + ac * ac / 420
low = FOOT + 1 + ac * .22 + np.maximum(0, -al) * 0
fallw = (1 - smooth(45, 190, ac)) * (1 - smooth(60, 230, al)) * smooth(-120, -50, al)
H = lerp(H, np.maximum(H, LAKE + 1.4 + ac * .05 + fbm(1 / 45, 2, 150) * 5 * smooth(16, 50, ac)), (1 - smooth(55, 170, ac)) * smooth(-190, -70, al) * (al2 <= 0))   # the ledge the water runs over
H = np.where(al2 > -3, lerp(H, lerp(H + (1 - smooth(10, 60, ac)) * np.maximum(0, LAKE + 1 - H), np.minimum(H, low), smooth(-3, 24, al2)), fallw), H)
fl_ = np.hypot(X - w(407, 531)[0], Z - w(407, 531)[1]); H = rocky(H, smooth(10, 60, d) * smooth(20, 70, ld) * smooth(26, 80, np.where(al > -40, ac, 999)) * (1 - desert * .9))
RIV = [(409.5, 534), (425, 556), (470, 580), (520, 585), (556, 610), (572, 655), (561, 690), (566, 712)]
RIV[0] = tuple((lip + fdir * 27) / S + (CX, CY)); riv = curve(RIV, 6); t = np.linspace(0, 1, len(riv))
rl = np.interp(t, [0, .06, .22, .40, .55, .72, .9, .97, 1], [FOOT, FOOT - 3, 62, 17, 8.6, 5.2, 1.6, .15, 0])
land_r = nd.map_coordinates(H, [(riv[:, 1] - gz[0]) / CELL, (riv[:, 0] - gx[0]) / CELL], order=1)
rl = np.minimum(rl, nd.gaussian_filter1d(land_r, 5, mode='nearest') - 1.2); rl[:4] = FOOT; rl = np.maximum(rl, np.interp(t, [0, .9, .97, 1], [6, 1.6, .15, 0]))
rl = nd.gaussian_filter1d(rl, 3, mode='nearest'); rl = np.minimum.accumulate(rl)
rd, ri = dist_to(riv); lev = rl[ri]; half = 8.5
bed = np.where(rd < half, lev - 2.0 + (rd / half) ** 2 * .7, lerp(lev - 1.3, lev + 1.5, smooth(half, half + 7, rd)))
H = np.where((rd < half + 60) & ~((al2 < 5) & (ac < 170) & (al > -220)), lerp(bed, H, smooth(half + 7, half + 60, rd)), H)
pool = lip + fdir * 27
pq = np.hypot(X - pool[0], Z - pool[1]); H = np.where(pq < 24, np.minimum(H, FOOT - 3.5 + smooth(12, 24, pq) * 4), H)
chan = curve([(394, 516), (404.8, 527.8)], 4); cd, _ = dist_to(chan); H = np.where((cd < 16) & (al2 < 3), np.minimum(H, LAKE - 1.6 + smooth(7, 16, cd) * 3.4), H)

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
  [(545,600),(500,604),(462,596),(430,570),(420,552)], [(402,742),(440,740),(486,742),(520,728),(552,712)],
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
        dr, ir = cKDTree(riv).query(ln); wet = dr < half + 6
        if wet.any() and typ != 'trail' or (wet.any() and typ == 'trail' and (dr < 3).any()):
            a, b = np.flatnonzero(wet)[[0, -1]]; a = max(0, a - 2); b = min(len(ln) - 1, b + 2)
            top = max(y[a], y[b], rl[ir[(a + b) // 2]] + 2.2); y[a:b + 1] = top
            bridges.append([*ln[a].tolist(), *ln[b].tolist(), float(top), hw + .8])
        y = nd.gaussian_filter1d(y, sm, mode='nearest') if len(y) > 8 else y
        y = np.maximum(y, 1.6)
        q, i = dist_to(ln); yy = y[i]
        edge = hw + 1; bl = 26 if typ == 'road' else 15 if typ == 'street' else 9
        a_ = (1 - smooth(edge + 2, edge + bl, q)) * smooth(half + 1, half + 9, rd) * (1 - (ld < 6))
        H = lerp(H, yy, np.where(q < edge + bl, a_, 0)); roadd = np.minimum(roadd, q - hw)
        lines.append(dict(t=typ, w=hw, p=np.round(ln[::2] if (len(ln) % 2) else np.r_[ln[::2], ln[-1:]], 1).ravel().tolist()))
for br in bridges:   # settle bridge height on the finished land
    br[4] = round(float(max(sample(br[0], br[1])[0], sample(br[2], br[3])[0])) + .12, 2)

# levelled spots for places
PADS = [(572,512,24,None),(402,745,30,None),(905,500,20,None),(1090,215,13,None),(726,556,34,None),(668,366,17,3.2),(464,286,9,None),(642,284,9,None),(600,560,12,None),(236,612,16,None),(236,513,7,None),(806,494,9,None),(168,680,16,None)]
for px, py, r, h in PADS:
    q = np.hypot(X - w(px, py)[0], Z - w(px, py)[1]); lv = h or float(sample(*w(px, py))[0])
    H = lerp(H, lv, (1 - smooth(r, r * 2 + 6, q)))
H = np.where(d <= 0, np.minimum(H, -.05), np.maximum(H, .08))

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
    rr = 1 / (1 + .07 * np.sin(3 * a + 1) + .05 * np.sin(5 * a)); shore_l += [round(lc[0] + 205 * rr * math.cos(a), 1), round(lc[1] + 140 * rr * math.sin(a), 1)]
data = dict(cell=CELL, nx=NX, nz=NZ, scale=S, cx=CX, cy=CY, lake=dict(y=LAKE, c=lc.round(1).tolist(), shore=shore_l), fall=dict(lip=lip.round(2).tolist(), foot=pool.round(2).tolist(), top=LAKE - .3, bottom=FOOT),
  river=np.c_[riv, rl].round(2)[::2].ravel().tolist(), lines=lines, bridges=[[round(v, 2) for v in b] for b in bridges],
  wall=[[round(v, 1) for v in w(*p)] for p in ex['wall']])
open(f'{HERE}/../src/world-data.js', 'w').write('// Baked by tools/bake.py from the approved map. Do not edit by hand.\nexport const DATA = ' + json.dumps(data, separators=(',', ':')) + ';\nexport const HEIGHTS = "' + z(raw) + '";\nexport const AUX = "' + z(aux) + '";\n')
print('peak', H.max(), 'bridges', bridges, os.path.getsize(f'{HERE}/../src/world-data.js') // 1024, 'KB')
if os.environ.get('PREVIEW'):
    from PIL import Image
    gy, gx_ = np.gradient(H, CELL); sh = np.clip(.65 - .45 * gx_ - .45 * gy, .15, 1.3)
    pal = np.array([[70, 160, 200], [235, 120, 110], [70, 150, 80], [240, 200, 110], [160, 150, 160], [160, 205, 100], [250, 225, 150]])
    im = pal[mat] * sh[..., None]; im = np.where((H < 0)[..., None], np.array([40, 110, 160]) + np.clip(H, -40, 0)[..., None] * 1.5 + 30, im)
    im[(rd < half) & land] = [60, 180, 230]; im[ld < 0] = [60, 180, 230]; im[(roadd < 0) & land] = [150, 100, 60]
    Image.fromarray(np.clip(im, 0, 255).astype('uint8')).resize((2050, 1410)).save(os.environ['PREVIEW'])
