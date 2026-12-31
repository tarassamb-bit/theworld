// The land: decodes the baked map and answers "how high / what kind of ground / is there water here?"
import * as THREE from 'three';
import { DATA, HEIGHTS, AUX } from './world-data.js';
import { MINE } from './mine.js';

export const D = DATA, NX = D.nx, NZ = D.nz, CELL = D.cell;
export const X0 = -(NX - 1) / 2 * CELL, Z0 = -(NZ - 1) / 2 * CELL;
export const W = -X0 * 2, L = -Z0 * 2;
export const map = (mx, my) => [(mx - D.cx) * D.scale, (my - D.cy) * D.scale];       // map picture -> world metres
export const VILLAGE = 1, FOREST = 2, DESERT = 3, MOUNTAIN = 4, FARM = 5, BEACH = 6;
export let H, MAT, RIVD, ROAD, PAVE;                                                  // grids
export const RW = 4096, RH = Math.round(4096 * L / W);                                // road picture
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); }

async function inflate(b64) {
  const bin = atob(b64), a = new Uint8Array(bin.length); for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i);
  return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
export const mine = { ...MINE, levelFloor: lv => MINE.y - lv,
  depth: (x,z) => MINE.toLocal(x,z,MINE.y).v,
  side: (x,z) => MINE.toLocal(x,z,MINE.y).u,
  at: (u,v) => { const p=MINE.toWorld(u,v,0); return [p[0],p[2]]; } };
// Vein seeding runs after mine.y is known (in levelMineYard)
let veinsSeeded = false;
function seedVeins() {
  if (veinsSeeded) return;
  veinsSeeded = true;
  const rngV = rng(20250714);
  mine.goldVeins = [];
  mine.coalVeins = [];
  for (const level of mine.levels) for (const v of [36, 64, 96, 112]) for (const u of [-5.7, 5.7]) {
    const fl = mine.levelFloor(level);
    mine.goldVeins.push({u, v, y:fl+1.6+rngV()*1.8, size:.9+rngV()*.5, ore:'gold'});
    mine.coalVeins.push({u:-u, v, y:fl+1.2+rngV()*2.2, size:.9+rngV()*.5, ore:'coal'});
  }
  mine.allVeins = [...mine.goldVeins, ...mine.coalVeins];
}
export function mineFloor(x,z,y) {
  const { u, v, depth } = mine.toLocal(x,z,y);
  const floor = mine.floorAt(u,v,depth);
  return floor === null ? null : mine.y - floor.floorDepth;
}
export function mineCollision(p, previous, radius=.4, tall=1.8) {
  const wasInside=mine.containsBody(previous.x,previous.y,previous.z,radius,tall), isInside=mine.containsBody(p.x,p.y,p.z,radius,tall);
  if (wasInside===isInside) return false;
  const a=mine.toLocal(previous.x,previous.z,previous.y), b=mine.toLocal(p.x,p.z,p.y);
  // The portal is the only boundary where the player may cross the mine shell.
  const inMouth=Math.abs(a.u)<=5-radius && Math.abs(b.u)<=5-radius;
  if (inMouth && wasInside && a.v>=-.5 && a.v<=8 && b.v<a.v && b.v<=.5) return false;
  if (inMouth && !wasInside && a.v<=.5 && b.v>a.v && b.v<=8) return false;
  p.x=previous.x; p.y=previous.y; p.z=previous.z;
  return true;
}
export function validateMine() {
  const terrain={samples:0,failures:[],minimumClearance:Infinity};
  const roof=(u,v,depth,part,height=mine.height)=>{
    if(v<=7.2)return;
    const [x,,z]=mine.toWorld(u,v,depth), y=mine.y-depth+height, clearance=heightAt(x,z)-y;
    terrain.samples++; terrain.minimumClearance=Math.min(terrain.minimumClearance,clearance);
    if(clearance<3) terrain.failures.push({u,v,depth,part,clearance});
  };
  for(let v=7.5;v<=30;v+=.5) for(let u=-6;u<=6;u+=.5) roof(u,v,v*20/30,'entry');
  for(const L of mine.levels) {
    const first=L===20?30:0;
    for(let v=first;v<=120;v+=1) for(let u=-6;u<=6;u+=1) roof(u,v,L,'haulage');
    for(const s of mine.stations) {
      for(let v=s-6;v<=s+6;v+=1) for(let u=-62;u<=62;u+=1) roof(u,v,L,'crosscut');
      for(let u=-72;u<=72;u+=1) for(let v=s-10;v<=s+10;v+=1) roof(u,v,L,'chamber');
    }
  }
  for(const cave of mine.caverns) for(let u=cave.u0;u<=cave.u1;u+=.5) for(let v=cave.station-cave.halfV;v<=cave.station+cave.halfV;v+=.5)
    roof(u,v,cave.level,'cavern',cave.height);
  for(let i=0;i<3;i++) { const L=mine.levels[i], station=32+i*32;
    for(let u=5;u<=39;u+=.5) for(let v=station-3;v<=station+3;v+=.5) roof(u,v,L+(u-5)/34*20,'ramp');
  }
  const collisions={tested:0,failures:[],highSpeedStops:[]};
  const reject=(label,level,from,to)=>{
    const previous={x:from[0],y:from[1]+.2,z:from[2]}, p={x:to[0],y:to[1]+.2,z:to[2]};
    const hit=mineCollision(p,previous,.4,1.8); collisions.tested++;
    if(!hit)collisions.failures.push({label,level});
  };
  for(const L of mine.levels) {
    const v=L===20?88:82, floor=mine.y-L, from=mine.toWorld(0,v,L);
    reject('walk-side-wall',L,from,mine.toWorld(9,v,L));
    reject('walk-cross-wall',L,mine.toWorld(40,64,L),mine.toWorld(40,74,L));
    reject('walk-floor',L,from,mine.toWorld(0,v,L+.8));
    reject('walk-ceiling',L,from,mine.toWorld(0,v,L-3));
    for(const sign of [-1,1]) {
      let p={x:from[0],y:floor+.2,z:from[2]}, blocked=false;
      for(let d=0;d<65;d+=.3) { const prev={...p}, q=mine.toWorld(sign*(d+.3),v,L); p={x:q[0],y:floor+.2,z:q[2]}; if(mineCollision(p,prev,.4,1.8)){blocked=true;break;} }
      collisions.tested++; collisions.highSpeedStops.push({level:L,sign,blocked,u:mine.toLocal(p.x,p.z,p.y).u});
      if(!blocked)collisions.failures.push({label:'fly-130m/s-side-wall',level:L,sign});
    }
    for(const sign of [-1,1]) {
      let p={x:from[0],y:floor+.2,z:from[2]}, blocked=false;
      for(let d=0;d<65;d+=.3) { const prev={...p}; p={x:from[0],y:floor+.2+sign*(d+.3),z:from[2]}; if(mineCollision(p,prev,.4,1.8)){blocked=true;break;} }
      collisions.tested++; collisions.highSpeedStops.push({level:L,axis:'y',sign,blocked,y:p.y});
      if(!blocked)collisions.failures.push({label:'fly-130m/s-floor-ceiling',level:L,sign});
    }
  }
  for(const cave of mine.caverns) {
    const side=Math.sign((cave.u0+cave.u1)/2), center=mine.toWorld((cave.u0+cave.u1)/2,cave.station,cave.level), outer=mine.toWorld(side>0?cave.u1+2:cave.u0-2,cave.station,cave.level);
    reject('cavern-wall',cave.level,center,outer);
    reject('cavern-ceiling',cave.level,center,mine.toWorld((cave.u0+cave.u1)/2,cave.station,cave.level-cave.height+1));
  }
  const boundary=(label,from,to,expectedBlocked)=>{
    const previous={x:from[0],y:from[1],z:from[2]}, p={x:to[0],y:to[1],z:to[2]};
    const blocked=mineCollision(p,previous,.4,1.8); collisions.tested++;
    if(blocked!==expectedBlocked)collisions.failures.push({label,blocked,expectedBlocked});
  };
  boundary('enter-through-portal',mine.toWorld(0,-.2,0),mine.toWorld(0,.2,0),false);
  boundary('exit-through-portal',mine.toWorld(0,.2,0),mine.toWorld(0,-.2,0),false);
  boundary('enter-through-rock',mine.toWorld(10,82,20),mine.toWorld(5.5,82,20),true);
  return {terrain,collisions};
}
function levelMineYard() {
  seedVeins();
  for (let z=Math.floor((mine.z-12)/CELL)*CELL;z<mine.z+28;z+=CELL) for (let x=Math.floor((mine.x-28)/CELL)*CELL;x<mine.x+28;x+=CELL) {
    const d=mine.depth(x,z), side=Math.abs(mine.side(x,z)), k=cell(x,z);
    const blend=Math.max(smooth(14,22,side),smooth(16,24,-d),smooth(3,10,d));
    H[k]=lerp(mine.y,H[k],blend);
  }
}

export async function load() {
  const [r, a] = await Promise.all([inflate(HEIGHTS), inflate(AUX)]), n = NX * NZ;
  H = new Float32Array(n); const up = new Int32Array(NX);
  for (let j = 0, k = 0; j < NZ; j++) { let s = 0; for (let i = 0; i < NX; i++, k++) { up[i] = up[i] + (r[k] << 8 | r[k + n]) & 0xffff; s = s + up[i] & 0xffff; H[k] = s * .02 - 60; } }
  MAT = a.subarray(0, n); RIVD = a.subarray(2 * n, 3 * n);
  levelMineYard();
  paintRoads();
}

// ---- ground queries
export function heightAt(x, z, stride = 1) {
  const fx = (x - X0) / (CELL * stride), fz = (z - Z0) / (CELL * stride);
  const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i * stride >= NX - 1 || j * stride >= NZ - 1) return -46;
  const u = fx - i, v = fz - j, k = (j * NX + i) * stride;
  const b = H[k + stride], c = H[k + NX * stride], d = H[k + (NX + 1) * stride];
  return u + v <= 1 ? H[k] + (b - H[k]) * u + (c - H[k]) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export function normalAt(x, z, out, e = 2) { return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); }
const cell = (x, z) => clamp(Math.round((z - Z0) / CELL), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / CELL), 0, NX - 1);
export const matAt = (x, z) => MAT[cell(x, z)];
export const riverDist = (x, z) => RIVD[cell(x, z)];
const px = (x, z) => clamp((z - Z0) / L * RH | 0, 0, RH - 1) * RW + clamp((x - X0) / W * RW | 0, 0, RW - 1);
export const roadAt = (x, z) => ROAD[px(x, z) * 2];       // 0 none .. 255 middle of the road
export const paveAt = (x, z) => ROAD[px(x, z) * 2 + 1];

// Test the whole footprint against both channels, including the painted shoulders.
export function clearOfRoads(x, z, radius) {
  const x0 = Math.max(0, Math.floor((x - radius - X0) * RW / W));
  const x1 = Math.min(RW - 1, Math.floor((x + radius - X0) * RW / W));
  const z0 = Math.max(0, Math.floor((z - radius - Z0) * RH / L));
  const z1 = Math.min(RH - 1, Math.floor((z + radius - Z0) * RH / L));
  for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
    const k = (j * RW + i) * 2;
    if (ROAD[k] || ROAD[k + 1]) return false;
  }
  return true;
}

// Grade the actual height grid before building the terrain mesh and normal map.
// Keep every vertex supporting a road, plaza or water edge at its baked height.
export function gradeSite(x, z, radius, floor = heightAt(x, z)) {
  const outer = radius + 2 * CELL;
  const i0 = Math.max(0, Math.ceil((x - outer - X0) / CELL));
  const i1 = Math.min(NX - 1, Math.floor((x + outer - X0) / CELL));
  const j0 = Math.max(0, Math.ceil((z - outer - Z0) / CELL));
  const j1 = Math.min(NZ - 1, Math.floor((z + outer - Z0) / CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const a = X0 + i * CELL, b = Z0 + j * CELL, d = Math.hypot(a - x, b - z), k = j * NX + i;
    if (d >= outer || H[k] < 1.5 || RIVD[k] < 24 || inLake(a, b) || !clearOfRoads(a, b, CELL)) continue;
    H[k] = lerp(floor, H[k], smooth(radius - 1, outer, d));
  }
  return floor;
}

// ---- water levels
const RV = D.river, LK = D.lake;
export const POOL = (() => { const [a, b] = D.fall.lip, dx = D.fall.foot[0] - a, dz = D.fall.foot[1] - b, l = Math.hypot(dx, dz); return { x: a + dx / l * 27, z: b + dz / l * 27, dx: dx / l, dz: dz / l, r: 34 }; })();
export function inLake(x, z) { const dx = (x - LK.c[0]) / LK.rx, dz = (z - LK.c[1]) / LK.rz, a = Math.atan2(z - LK.c[1], x - LK.c[0]); return Math.hypot(dx, dz) * (1 + .07 * Math.sin(3 * a + 1) + .05 * Math.sin(5 * a)) < 1.06; }
export function waterAt(x, z) {                            // surface height of the water here, or -99
  if (inLake(x, z)) return LK.y;
  if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r) return D.fall.bottom;
  if (riverDist(x, z) < 14) { let b = 1e9, y = -99; for (let i = 0; i < RV.length; i += 3) { const d = (RV[i] - x) ** 2 + (RV[i + 1] - z) ** 2; if (d < b) { b = d; y = RV[i + 2]; } } return y; }
  return heightAt(x, z) < .4 ? 0 : -99;
}

// ---- collisions and things you can stand on
const G = 16, solid = new Map(), decks = new Map(), key = (i, j) => i * 4099 + j;
function put(m, o, r) { for (let i = Math.floor((o.x - r) / G); i <= Math.floor((o.x + r) / G); i++) for (let j = Math.floor((o.z - r) / G); j <= Math.floor((o.z + r) / G); j++) { const k = key(i, j); m.has(k) ? m.get(k).push(o) : m.set(k, [o]); } }
export const addBox = (x, z, hx, hz, rot, y0, y1) => put(solid, { x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y0, y1 }, Math.hypot(hx, hz) + 2);
export const addPole = (x, z, r, y0, y1) => put(solid, { x, z, r, y0, y1 }, r + 2);
export const addDeck = (x, z, hx, hz, rot, y, y2 = y) => put(decks, { x, z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), y, y2 }, Math.hypot(hx, hz) + 1);   // y at local -z, y2 at +z
export function groundAt(x, z, y = 1e9, step = 1.1) {
  const floor = mineFloor(x,z,y);
  if (floor !== null) return floor;
  let h = heightAt(x, z); const a = decks.get(key(Math.floor(x / G), Math.floor(z / G)));
  if (a) for (const o of a) { const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; if (Math.abs(lx) <= o.hx && Math.abs(lz) <= o.hz) { const t = lerp(o.y, o.y2, (lz + o.hz) / (2 * o.hz)); if (t > h && t <= y + step) h = t; } }
  return h;
}
export function collide(p, r, tall = 1.7) {
  const a = solid.get(key(Math.floor(p.x / G), Math.floor(p.z / G))); let hit = false; if (!a) return hit;
  for (const o of a) {
    if (p.y > o.y1 - .3 || p.y + tall < o.y0) continue;
    const dx = p.x - o.x, dz = p.z - o.z;
    if (o.r !== undefined) { const d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; hit = true; } continue; }
    let lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; const ex = o.hx + r - Math.abs(lx), ez = o.hz + r - Math.abs(lz);
    if (ex > 0 && ez > 0) { if (ex < ez) lx += Math.sign(lx) * ex; else lz += Math.sign(lz) * ez; p.x = o.x + lx * o.c + lz * o.s; p.z = o.z - lx * o.s + lz * o.c; hit = true; }
  }
  return hit;
}
export function inside(x, y, z) {                          // is this point in a wall? (keeps the camera out of houses)
  const a = solid.get(key(Math.floor(x / G), Math.floor(z / G))); if (!a) return false;
  return a.some(o => { if (y > o.y1 || y < o.y0) return false; const dx = x - o.x, dz = z - o.z; return o.r !== undefined ? o.r > .8 && Math.hypot(dx, dz) < o.r + .2 : Math.abs(dx * o.c - dz * o.s) < o.hx + .2 && Math.abs(dx * o.s + dz * o.c) < o.hz + .2; });
}
const taken = new Map();                                    // ground reserved by buildings, so nothing grows through them
export const buildingSites = [];
export function reserve(x, z, r, yard = 1) {
  const site = { x, z, r };
  put(taken, site, r);
  if (yard) {
    stamp(x, z, r * 1.5 + 5, 255, 1);
    if (r >= CELL) buildingSites.push(site);
  }
}
// A query can span several cells, especially for barns and entire farm plots.
export function near(x, z, r, sx, sz) {
  for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++)
    for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) {
      const objects = taken.get(key(i, j));
      if (!objects) continue;
      for (const o of objects) {
        if (sx !== undefined && Math.abs(o.x - sx) < 1 && Math.abs(o.z - sz) < 1) continue;
        if ((o.x - x) ** 2 + (o.z - z) ** 2 <= (o.r + r) ** 2) return true;
      }
    }
  return false;
}
export const isFree = (x, z, r = 0) => !near(x, z, r);

// ---- roads painted at 1.5 m per pixel
export const piers = [];                                    // walks over water: [land x, z, end x, z]
export const wishes = []; // trees requested by buildings
export const groves = [];                                   // orchards: { x, z, a, b half sizes, r turn, k tree }
export const plazas = [];                                   // [x, z, radius]
export const rounds = [], ROUND = { mid: 11, half: 3.6 };     // roundabouts [x, z]; the ring road's middle and half width
// The main square is for walking: nothing on wheels goes in.
export const walkOnly = (x, z) => { for (let i=0; i<3; i++) { const [a,b,r]=plazas[i]; if (Math.hypot(x-a,z-b)<r-.6) return true; } return false; };
function paintRoads() {
  const c = document.createElement('canvas'); c.width = RW; c.height = RH; const g = c.getContext('2d', { willReadFrequently: true }), k = RW / W;
  g.fillStyle = '#000'; g.fillRect(0, 0, RW, RH); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighten';
  const P = D.lines.map(l => { const p = new Path2D(); for (let i = 0; i < l.p.length; i += 2) p[i ? 'lineTo' : 'moveTo']((l.p[i] - X0) * k, (l.p[i + 1] - Z0) * k); return p; });
  for (const [ex, v] of [[2.6, 50], [1.3, 95], [0, 140], [-.9, 200], [-2, 255]]) D.lines.forEach((l, i) => { const w = l.w + ex; if (w < .5) return; g.lineWidth = w * 2 * k; g.strokeStyle = `rgb(${v},0,0)`; g.stroke(P[i]); });
  // a roundabout: clear the crossing, then draw the ring
  for (const [x, z] of rounds) {
    const ring = r => { g.beginPath(); g.arc((x - X0) * k, (z - Z0) * k, r * k, 0, 7); };
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; ring(ROUND.mid); g.fill(); g.globalCompositeOperation = 'lighten';
    for (const [ex, v] of [[2.6, 50], [1.3, 95], [0, 140], [-.9, 200], [-2, 255]]) { g.lineWidth = (ROUND.half + ex) * 2 * k; g.strokeStyle = `rgb(${v},0,0)`; ring(ROUND.mid); g.stroke(); }
  }
  for (const [x, z, r] of plazas) for (const [e, v] of [[1.4, 90], [0, 170], [-1.5, 255]]) { g.fillStyle = `rgb(0,${v},0)`; g.beginPath(); g.arc((x - X0) * k, (z - Z0) * k, (r + e) * k, 0, 7); g.fill(); }
  ROAD = new Uint8Array(RW * RH * 2);
  for (let y = 0; y < RH; y += 256) { const h = Math.min(256, RH - y), d = g.getImageData(0, y, RW, h).data; for (let i = 0, o = y * RW * 2; i < d.length; i += 4) { ROAD[o++] = d[i]; ROAD[o++] = d[i + 1]; } }
  // Stroke the original curves at cover resolution for smooth grass verges.
  c.width = CW; c.height = CH;
  g.scale(CW / RW, CH / RH);
  g.lineCap = g.lineJoin = 'round';
  D.lines.forEach((line, i) => {
    g.lineWidth = (line.w + 5.5) * 2 * k;
    g.stroke(P[i]);
  });
  for (const [x, z, r] of [...plazas, ...rounds.map(([a, b]) => [a, b, ROUND.mid + ROUND.half])]) {
    g.beginPath();
    g.arc((x - X0) * k, (z - Z0) * k, (r + 5) * k, 0, Math.PI * 2);
    g.fill();
  }
  const verge = g.getImageData(0, 0, CW, CH).data;
  for (let i = 0; i < CW * CH; i++) cover[i * 2 + 1] = verge[i * 4 + 3];
}

// Paving added after the roads were painted: a line of points or a turned rectangle.
function paint(x0, z0, x1, z1, dist) {
  const put = (data, wide, high, ch, soft, grow) => {
    const kx = wide / W, kz = high / L;
    for (let j = Math.max(0, Math.floor((z0 - 5 - Z0) * kz)); j <= Math.min(high - 1, (z1 + 5 - Z0) * kz); j++) for (let i = Math.max(0, Math.floor((x0 - 5 - X0) * kx)); i <= Math.min(wide - 1, (x1 + 5 - X0) * kx); i++) {
      const v = clamp(.55 - (dist(X0 + (i + .5) / kx, Z0 + (j + .5) / kz) - grow) * soft) * 255, o = (j * wide + i) * 2 + ch;
      if (v > data[o]) data[o] = v;
    }
  };
  put(ROAD, RW, RH, 1, .6, 0); put(cover, CW, CH, 1, .4, 1.6);
}
export function pave(p, half) {
  for (let i = 0; i < p.length - 2; i += 2) {
    const [ax, az, bx, bz] = p.slice(i, i + 4), dx = bx - ax, dz = bz - az, q = dx * dx + dz * dz || 1;
    paint(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, (x, z) => { const t = clamp(((x - ax) * dx + (z - az) * dz) / q); return Math.hypot(x - ax - dx * t, z - az - dz * t) - half; });
  }
}
const rectDist = (x, z, ry, hw, hd) => { const c = Math.cos(ry), s = Math.sin(ry); return (a, b) => { const u = Math.abs((a - x) * c - (b - z) * s) - hw, v = Math.abs((a - x) * s + (b - z) * c) - hd; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); }; };
export function paveRect(x, z, ry, hw, hd) { const r = Math.hypot(hw, hd); paint(x - r, z - r, x + r, z + r, rectDist(x, z, ry, hw, hd)); }
// Land that must keep its height: under roads and squares, the shore, buildings, and whatever `keep` names.
const fixed = (a, b, k, keep) => H[k] < 1.5 || RIVD[k] < 24 || !clearOfRoads(a, b, CELL) || keep(a, b, 3) || near(a, b, 3);
const around = (x0, z0, x1, z1, f) => { for (let j = Math.max(0, Math.ceil((z0 - Z0) / CELL)); j < NZ && j <= (z1 - Z0) / CELL; j++) for (let i = Math.max(0, Math.ceil((x0 - X0) / CELL)); i < NX && i <= (x1 - X0) / CELL; i++) f(X0 + i * CELL, Z0 + j * CELL, j * NX + i); };
// Ease a rectangle of land to a gentle plane that meets the street beside it without a kink. Returns a way to undo it.
export function gradeRect(x, z, ry, hw, hd, keep) {
  const c = Math.cos(ry), s = Math.sin(ry), dist = rectDist(x, z, ry, hw, hd), reach = Math.hypot(hw, hd) + 14, cells = [], pin = [];
  around(x - reach, z - reach, x + reach, z + reach, (a, b, k) => { const d = dist(a, b); if (d >= 13) return; const o = { k, d, a, b, u: (a - x) * c - (b - z) * s, v: (a - x) * s + (b - z) * c }; fixed(a, b, k, keep) ? d < 6 && pin.push(o) : cells.push(o); });
  const before = cells.map(o => H[o.k]);
  // least squares: the street counts most, the slope is held down to what a parked cart does not notice
  let S = 1e-6, su = 0, sv = 0, sh = 0; const all = [...pin.map(o => [o, 6]), ...cells.filter(o => o.d < 2).map(o => [o, 1])];
  for (const [o, t] of all) { S += t; su += t * o.u; sv += t * o.v; sh += t * H[o.k]; } su /= S; sv /= S; sh /= S;
  let uu = 1, vv = 1, uv = 0, uh = 0, vh = 0; for (const [o, t] of all) { const p = o.u - su, q = o.v - sv, h = H[o.k] - sh; uu += t * p * p; vv += t * q * q; uv += t * p * q; uh += t * p * h; vh += t * q * h; }
  const det = uu * vv - uv * uv || 1, gu = clamp((uh * vv - vh * uv) / det, -.09, .09), gv = clamp((vh * uu - uh * uv) / det, -.07, .07), plane = o => sh + (o.u - su) * gu + (o.v - sv) * gv;
  // what the street differs from the plane is spread over the first metres of the lot
  const left = o => { let t = 0, r = 0; for (const p of pin) { const q = Math.hypot(p.a - o.a, p.b - o.b), e = Math.exp(-q * q / 72); t += e; r += e * (H[p.k] - plane(p)); } return r / (t + .1); };
  const next = cells.map(o => lerp(plane(o) + left(o), H[o.k], smooth(5, 13, o.d))); cells.forEach((o, i) => { H[o.k] = next[i]; });
  for (let n = 0; n < 4; n++) { const soft = cells.map(o => lerp(H[o.k], (H[o.k - 1] + H[o.k + 1] + H[o.k - NX] + H[o.k + NX]) / 4, .5 * (1 - smooth(6, 11, o.d)))); cells.forEach((o, i) => { H[o.k] = soft[i]; }); }
  return () => cells.forEach((o, i) => { H[o.k] = before[i]; });
}
// The same for a footpath: level across, one smooth line along.
export function gradePath(p, half, keep) {
  const q = []; for (let i = 0; i < p.length - 2; i += 2) { const n = Math.max(1, Math.round(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]))); for (let j = 0; j < n; j++) q.push([lerp(p[i], p[i + 2], j / n), lerp(p[i + 1], p[i + 3], j / n)]); } q.push(p.slice(-2));
  let y = q.map(([a, b]) => heightAt(a, b)); for (let r = 0; r < 60; r++) y = y.map((h, i) => i && i < y.length - 1 ? (y[i - 1] + 2 * h + y[i + 1]) / 4 : h);
  const xs = q.map(a => a[0]), zs = q.map(a => a[1]), m = half + 13, next = [];
  around(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m, (a, b, k) => {
    let t = 0, h = 0, d = 1e9; for (let i = 0; i < q.length; i++) { const e = Math.hypot(q[i][0] - a, q[i][1] - b); d = Math.min(d, e); } if (d > m || fixed(a, b, k, keep)) return;
    for (let i = 0; i < q.length; i++) { const e = Math.hypot(q[i][0] - a, q[i][1] - b), g = Math.exp(-((e - d) ** 2) / 8); t += g; h += g * y[i]; }
    next.push([k, lerp(h / t, H[k], smooth(half + 5, m, d))]);
  });
  for (const [k, h] of next) H[k] = h;
}

// ---- textures shared by the shaders
export function textures() {
  const n = NX * NZ, tex = (d, f, t, lin) => { const x = new THREE.DataTexture(d, NX, NZ, f, t); x.magFilter = x.minFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; x.needsUpdate = true; return x; };
  const height = tex(H, THREE.RedFormat, THREE.FloatType);
  // how much each kind of ground counts at a spot, blurred so borders melt
  const z1 = new Uint8Array(n * 4), z2 = new Uint8Array(n * 4), nor = new Uint8Array(n * 4);
  const ch = new Float32Array(n), tmp = new Float32Array(n);
  const blur = r => { for (const [st, cnt, step, len] of [[1, NZ, NX, NX], [NX, NX, 1, NZ]]) { for (let q = 0; q < cnt; q++) { const o = q * step; let s = 0; for (let i = -r; i <= r; i++) s += ch[o + clamp(i, 0, len - 1) * st]; for (let i = 0; i < len; i++) { tmp[o + i * st] = s / (2 * r + 1); s += ch[o + Math.min(len - 1, i + r + 1) * st] - ch[o + Math.max(0, i - r) * st]; } } ch.set(tmp); } };
  [[VILLAGE, z1, 0], [FOREST, z1, 1], [DESERT, z1, 2], [MOUNTAIN, z1, 3], [FARM, z2, 0], [BEACH, z2, 1]].forEach(([m, t, o]) => { for (let i = 0; i < n; i++) ch[i] = MAT[i] === m ? 255 : 0; blur(m === BEACH ? 1 : 2); for (let i = 0; i < n; i++) t[i * 4 + o] = ch[i]; });
  ch.set(H); blur(6); blur(6);                              // hollows are darker, ridges lighter
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const dx = (H[i ? k - 1 : k] - H[i < NX - 1 ? k + 1 : k]), dz = (H[j ? k - NX : k] - H[j < NZ - 1 ? k + NX : k]), l = Math.hypot(dx, dz, 2 * CELL);
    nor[k * 4] = (dx / l * .5 + .5) * 255; nor[k * 4 + 1] = (dz / l * .5 + .5) * 255; nor[k * 4 + 2] = clamp(.72 + (H[k] - ch[k]) * .022, .35, 1) * 255; nor[k * 4 + 3] = RIVD[k] * 4;
    z2[k * 4 + 2] = MAT[k] ? 255 : 0; z2[k * 4 + 3] = 255;
  }
  const road = new THREE.DataTexture(ROAD, RW, RH, THREE.RGFormat, THREE.UnsignedByteType); road.magFilter = THREE.LinearFilter; road.minFilter = THREE.LinearMipmapLinearFilter; road.generateMipmaps = true; road.anisotropy = 4; road.needsUpdate = true;
  const cov = new THREE.DataTexture(cover, CW, CH, THREE.RGFormat, THREE.UnsignedByteType); cov.magFilter = cov.minFilter = THREE.LinearFilter;
  return { cover: cov, height, normal: tex(nor, THREE.RGBAFormat, THREE.UnsignedByteType, 1), z1: tex(z1, THREE.RGBAFormat, THREE.UnsignedByteType, 1), z2: tex(z2, THREE.RGBAFormat, THREE.UnsignedByteType, 1), road };
}
// The same axes and plot sizes drive fences, orchards, ground and crop rows.
export const plotWidth = 88, plotDepth = 64, plotAngle = -.40;
const cos = Math.cos(plotAngle), sin = Math.sin(plotAngle);
export const plotPoint = (i, j) => [i * plotWidth * cos - j * plotDepth * sin, i * plotWidth * sin + j * plotDepth * cos];

export function clearPlot(x, z) {
  const radius = Math.hypot(plotWidth, plotDepth) / 2;
  for (let j = Math.max(0, Math.floor((z - radius - Z0) * CH / L)); j < CH && j <= (z + radius - Z0) * CH / L; j++)
    for (let i = Math.max(0, Math.floor((x - radius - X0) * CW / W)); i < CW && i <= (x + radius - X0) * CW / W; i++) {
      const dx = X0 + (i + .5) * W / CW - x, dz = Z0 + (j + .5) * L / CH - z;
      if (Math.abs(dx * cos + dz * sin) < plotWidth / 2 && Math.abs(dz * cos - dx * sin) < plotDepth / 2)
        cover[(j * CW + i) * 2 + 1] = 255;
    }
}

export const GLSL = /* glsl */`
#define GRID vec2(${NX}.0,${NZ}.0)
#define ORG vec2(${X0.toFixed(1)},${Z0.toFixed(1)})
uniform highp sampler2D tH;
float landY(vec2 p){ vec2 f=(p-ORG)/${CELL}.0; if(f.x<0.||f.y<0.||f.x>=GRID.x-1.||f.y>=GRID.y-1.) return -46.; ivec2 i=ivec2(f); f-=vec2(i);
 // Use the mesh diagonal, exactly as heightAt does for collision.
 float a=texelFetch(tH,i,0).r, b=texelFetch(tH,i+ivec2(1,0),0).r;
 float c=texelFetch(tH,i+ivec2(0,1),0).r, d=texelFetch(tH,i+ivec2(1,1),0).r;
 return f.x+f.y<=1. ? a+(b-a)*f.x+(c-a)*f.y : d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);}
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15; }
// broad colour changes of the meadows, used by the ground and by the grass that grows on it
vec3 meadow(vec2 p){ float a=fbm(p*.0045), b=fbm(p*.021+20.), c=fbm(p*.06+7.); vec3 g=mix(vec3(.66,.92,.60),vec3(.90,1.08,.66),smoothstep(.30,.70,c)); g=mix(g,vec3(1.28,1.16,.86),smoothstep(.34,.64,a)*.85); return mix(g,vec3(1.95,1.55,1.05),smoothstep(.56,.80,b)*.55); }
float tall(vec2 p){ return smoothstep(.36,.68,fbm(p*.013+31.)); }
float fieldClearance(vec2 road, float yard){
  return (1.-smoothstep(.15,.4,yard))*(1.-smoothstep(.0,.12,max(road.r,road.g)));
}
// farm parcels: x = kind of crop 0..1, y = metres from the edge, z = position across the rows
vec3 parcel(vec2 p,out vec2 ax){
  vec2 u=vec2(${cos},${sin}), v=vec2(-u.y,u.x);
  vec2 q=vec2(dot(p,u),dot(p,v)), size=vec2(${plotWidth}.,${plotDepth}.);
  vec2 id=floor(q/size), local=q-id*size, edge=min(local,size-local);
  bool across=h21(id+.5)>.5;
  ax=across?v:u;
  return vec3(h21(id+7.7),min(edge.x,edge.y),across?local.y:local.x);
}`;
// R: shade under tree crowns, G: verges, gardens and yards (short grass, no wild plants)
export const CW = 2048, CH = 1408, cover = new Uint8Array(CW * CH * 2);
export function stamp(x, z, r, v, ch = 0) { const k = CW / W, cx = (x - X0) * k, cy = (z - Z0) * CH / L, q = r * k; for (let j = Math.max(0, Math.floor(cy - q)); j <= Math.min(CH - 1, cy + q); j++) for (let i = Math.max(0, Math.floor(cx - q)); i <= Math.min(CW - 1, cx + q); i++) { const d = Math.hypot(i + .5 - cx, j + .5 - cy) / q; if (d >= 1) continue; const o = (j * CW + i) * 2 + ch, s = v * (1 - d * d); cover[o] = Math.min(255, ch ? Math.max(cover[o], s * 1.6) : cover[o] + s * (1 - cover[o] / 300)); } }
export const shadeAt = (x, z) => { const i = Math.floor((x - X0) / W * CW), j = Math.floor((z - Z0) / L * CH); return i < 0 || j < 0 || i >= CW || j >= CH ? 0 : cover[(j * CW + i) * 2] / 255; };
