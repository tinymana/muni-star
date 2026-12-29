// Small math helpers shared across the game.

export const YD = 0.9144; // metres per yard
export const FT = 0.3048; // metres per foot
export const toYards = (m) => m / YD;
export const toFeet = (m) => m / FT;

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOut = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (current, target, rate, dt) => lerp(current, target, 1 - Math.exp(-rate * dt));

// Deterministic random numbers (mulberry32).
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 2D value noise with fbm, deterministic per seed.
export function makeNoise(seed) {
  const rand = makeRng(seed);
  const N = 256;
  const table = new Float32Array(N * N);
  for (let i = 0; i < table.length; i++) table[i] = rand();
  const at = (ix, iy) => table[((iy & 255) << 8) | (ix & 255)];
  function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    let fx = x - ix;
    let fy = y - iy;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = at(ix, iy);
    const b = at(ix + 1, iy);
    const c = at(ix, iy + 1);
    const d = at(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(x, y, oct = 4) {
    let amp = 0.5;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += noise(x, y) * amp;
      norm += amp;
      x = x * 2.03 + 17.1;
      y = y * 2.03 + 9.7;
      amp *= 0.5;
    }
    return sum / norm;
  }
  return { noise, fbm };
}

export function formatDistance(m) {
  const yards = toYards(m);
  if (yards < 30) {
    const feet = toFeet(m);
    if (feet < 3) return `${Math.max(1, Math.round(feet * 12))} IN`;
    return `${Math.round(feet)} FT`;
  }
  return `${Math.round(yards)} YDS`;
}

export function scoreName(strokes, par) {
  const d = strokes - par;
  if (strokes === 1) return 'HOLE IN ONE!';
  if (d <= -3) return 'ALBATROSS!';
  if (d === -2) return 'EAGLE!';
  if (d === -1) return 'BIRDIE!';
  if (d === 0) return 'PAR';
  if (d === 1) return 'BOGEY';
  if (d === 2) return 'DOUBLE BOGEY';
  if (d === 3) return 'TRIPLE BOGEY';
  return `+${d}`;
}

export function toPar(n) {
  if (n === 0) return 'E';
  return n > 0 ? `+${n}` : `${n}`;
}

// Some hosts will not hand out raw binary files, so fall back to a base64 text copy beside it.
export async function fetchBin(url) {
  try {
    const r = await fetch(url);
    if (r.ok && !/html/.test(r.headers.get('content-type') || '')) return await r.arrayBuffer();
  } catch (e) {
    /* try the text copy */
  }
  const r = await fetch(url + '.txt');
  if (!r.ok) throw new Error(`Could not load ${url}`);
  const t = atob((await r.text()).trim()), b = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
  return b.buffer;
}
