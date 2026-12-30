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

// ---------- starting up on phones that are short on memory or signal ----------
const store = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); return true; } catch (e) { return false; } },
};
// choices that belong to this phone or computer, not to the golfer
export const prefs = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* kept until the page closes */ } },
};
export const LITE = store.get('muni.lite') === '1'; // smaller pictures, after a start that failed
// Reload once or twice in the lighter mode. False when that has been tried already.
export function reloadLite() {
  const n = +(store.get('muni.tries') || 0);
  if (n >= 2 || !store.set('muni.tries', n + 1) || !store.set('muni.lite', '1')) return false;
  setTimeout(() => location.reload(), 500);
  return true;
}
export const started = () => store.set('muni.tries', 0);

export const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
export class LoadError extends Error {}
const again = async (url, once) => {
  for (let i = 0; ; i++) {
    try {
      return await once(i);
    } catch (e) {
      if (i >= 3) throw new LoadError(`${url.split('/').slice(-2).join('/')}: ${e.message || e}`);
      await wait(300 * 3 ** i);
    }
  }
};

export const fetchJson = (url) => again(url, async (i) => {
  const r = await fetch(url, i ? { cache: 'reload' } : undefined);
  if (!r.ok) throw new Error(`status ${r.status}`);
  return r.json();
});

// Image.decode() can reject for no good reason on iPhones, so wait for onload instead and try again when it fails.
export const loadImage = (url) => again(url, (i) => new Promise((ok, no) => {
  const im = new Image(), t = setTimeout(() => no(new Error('timed out')), 45000);
  im.onload = () => { clearTimeout(t); im.naturalWidth ? ok(im) : no(new Error('empty picture')); };
  im.onerror = () => { clearTimeout(t); no(new Error('picture did not load')); };
  im.src = i ? `${url}?r=${i}` : url;
}));

// Some hosts will not hand out raw binary files, so fall back to a base64 text copy beside it.
export const fetchBin = (url) => again(url, async (i) => {
  let why = '';
  try {
    const r = await fetch(url, i ? { cache: 'reload' } : undefined);
    if (r.ok && !/html/.test(r.headers.get('content-type') || '')) return await r.arrayBuffer();
    why = `status ${r.status}`;
  } catch (e) {
    why = e.message;
  }
  const r = await fetch(url + '.txt').catch(() => null);
  if (!r || !r.ok) throw new Error(why);
  const t = atob((await r.text()).trim()), b = new Uint8Array(t.length);
  for (let k = 0; k < t.length; k++) b[k] = t.charCodeAt(k);
  return b.buffer;
});
