// Seeded random numbers and noise, so Dranlandia is identical on every load.
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const perm = new Uint8Array(512);
{
  const r = rng(1907);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}
const GX = [1, -1, 1, -1, 1.4, -1.4, 0, 0];
const GZ = [1, 1, -1, -1, 0, 0, 1.4, -1.4];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Gradient noise, roughly -1..1
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const X = xi & 255, Z = zi & 255;
  const g = (ix, iz, fx, fz) => {
    const h = perm[perm[(X + ix) & 255] + ((Z + iz) & 255)] & 7;
    return GX[h] * fx + GZ[h] * fz;
  };
  const u = fade(xf), v = fade(zf);
  const a = g(0, 0, xf, zf), b = g(1, 0, xf - 1, zf);
  const c = g(0, 1, xf, zf - 1), d = g(1, 1, xf - 1, zf - 1);
  return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v;
}

export function fbm(x, z, octaves = 4) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, z) * amp;
    x = x * 2.03 + 17.1; z = z * 2.03 + 5.7; amp *= 0.5;
  }
  return sum;
}

// Sharp crests, 0..1
export function ridged(x, z, octaves = 4) {
  let sum = 0, amp = 0.5;
  for (let i = 0; i < octaves; i++) {
    sum += (1 - Math.abs(noise(x, z))) * amp;
    x = x * 2.1 + 31.3; z = z * 2.1 + 11.9; amp *= 0.5;
  }
  return sum;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
