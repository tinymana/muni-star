// Loads a baked course and answers every question the game asks about the ground.
import { clamp, lerp, fetchBin, fetchJson, loadImage, LoadError, wait } from './util.js';

export const S = { ROUGH: 0, FAIRWAY: 1, FRINGE: 2, GREEN: 3, SAND: 4, WATER: 5, TEE: 6, OB: 7, PATH: 8 };
export const SURFACE_NAMES = ['Rough', 'Fairway', 'Fringe', 'Green', 'Bunker', 'Water', 'Tee box', 'Out of bounds', 'Cart path'];

export const COURSES = [
  { id: 'mulligan', name: 'Mulligan Municipal', tier: 'Easy', slope: 105, k: 1, about: 'Wide fairways, one lake, golden hour all day.' },
  { id: 'coyote', name: 'Coyote Wash', tier: 'Medium', slope: 120, k: 1.5, about: 'Desert hills with a dry riverbed through the middle of everything.' },
  { id: 'harbor', name: 'Fog Harbor Links', tier: 'Hard', slope: 135, k: 2, about: 'Pot bunkers, tall grass, and wind off the water that never quits.' },
  { id: 'quarry', name: 'The Old Quarry', tier: 'Very hard', slope: 145, k: 3, about: 'Cliffs for rough, a lake at the bottom, fast greens.', need: { text: 'Get your handicap down to 16.' } },
  { id: 'lagoon', name: 'Lost Ball Lagoon', tier: 'Insane', slope: 155, k: 4, about: 'Nine holes of islands. Miss the grass and it is gone. The drop zones see a lot of traffic.', need: { text: 'Get your handicap down to 11.' } },
  { id: 'moon', name: 'Tranquility Muni', tier: 'WTF', slope: '???', k: 5, about: 'No air, so nothing curves. Low gravity, so nothing stops. And you swing in a space suit.', need: { text: 'Get your handicap down to 4.' } },
];
export const courseInfo = (id) => COURSES.find((c) => c.id === id) || COURSES[0];

async function pixels(url) {
  const im = await loadImage(url);
  for (let i = 0; i < 3; i++) {
    const d = readPixels(im);
    if (d) return d;
    await wait(400);
  }
  throw new LoadError(`${url.split('/').pop()}: not enough memory to read the map`);
}
function readPixels(im) {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  if (!g) return null;
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  // an exhausted canvas comes back blank instead of failing
  let sum = 0;
  for (let i = 3; i < d.length; i += 40004) sum += d[i];
  c.width = c.height = 1;
  return sum ? d : null;
}

const TREE = {
  oak: { h: 9.6, cy: 5.9, r: 5.0, rv: 3.3, tr: 0.38 },
  euc: { h: 19, cy: 12.6, r: 4.6, rv: 6.2, tr: 0.42 },
  palm: { h: 18, cy: 16.8, r: 2.0, rv: 1.7, tr: 0.22 },
};

// where people park, [x, z, turned how far], and half of how big it is. Nothing grows in there
export const LOTS = { mulligan: [-87, 266, 0], coyote: [-17, 306, 0], harbor: [-112, 278.5, Math.PI / 2], quarry: [-112, 278.5, Math.PI / 2], lagoon: [-72, 276, Math.PI / 2] };
export const HALF = [10.55, 9.2];
const paved = (id, tee) => {
  const a = LOTS[id];
  if (!a) return () => false;
  const c = Math.cos(a[2]), s = Math.sin(a[2]), side = (tee[0] - a[0]) * c - (tee[1] - a[1]) * s > 0 ? 1 : -1;
  // the lot, and the patch of grass beside it where the carts wait
  return ([, x, z]) => { const dx = x - a[0], dz = z - a[1], u = dx * c - dz * s, v = dx * s + dz * c; return (Math.abs(u) < HALF[0] + 1 && Math.abs(v) < HALF[1] + 1) || (u * side > 0 && u * side < HALF[0] + 15 && v > -5.5 && v < 9.5); };
};

export async function loadCourse(id) {
  const base = `assets/courses/${id}/`;
  const [data, hb, p0, p1, p2] = await Promise.all([
    fetchJson(base + 'course.json'),
    fetchBin(base + 'height.bin'),
    pixels(base + 'surf0.png'),
    pixels(base + 'surf1.png'),
    pixels(base + 'surf2.png'),
  ]);
  return new Course(data, new Uint16Array(hb), p0, p1, p2);
}

export class Course {
  constructor(d, h16, p0, p1, p2) {
    this.data = d;
    const inLot = paved(d.id, d.holes[0].tee);
    d.trees = d.trees.filter((t) => !inLot(t));
    d.small = d.small.filter((t) => !inLot(t));
    [this.x0, this.x1, this.z0, this.z1] = d.bounds;
    this.cell = d.cell;
    this.nx = d.nx;
    this.nz = d.nz;
    const H = (this.H = new Float32Array(h16.length));
    const k = (d.hhi - d.hlo) / 65535;
    for (let i = 0; i < H.length; i++) H[i] = d.hlo + h16[i] * k;
    const n = d.tw * d.th;
    // A: fairway, green, sand, water   B: path, litter, tee
    this.A = new Uint8Array(n * 4);
    this.B = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      this.A[o] = p0[o];
      this.A[o + 1] = p0[o + 1];
      this.A[o + 2] = p0[o + 2];
      this.A[o + 3] = p1[o];
      this.B[o] = p1[o + 1];
      this.B[o + 1] = p1[o + 2];
      this.B[o + 2] = p2[o];
      this.B[o + 3] = 255;
    }
    this.id = d.id;
    this.waterLevel = d.water;
    this.hasWater = d.water > -90;
    this.holes = d.holes;
    this.trees = d.trees.map((t) => {
      const s = TREE[t[0]], y = this.heightAt(t[1], t[2]);
      return { sp: t[0], x: t[1], z: t[2], y, s: t[3], rot: t[4], tint: t[5], h: s.h * t[3], cy: y + s.cy * t[3], r: s.r * t[3], rv: s.rv * t[3], tr: s.tr * t[3] };
    });
    this.grid = new Map();
    for (const t of this.trees) {
      const key = this.key(t.x, t.z);
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push(t);
    }
    this.near = [];
    this.pin = { x: 0, y: 0, z: 0 };
  }

  key(x, z) {
    return Math.floor(x / 14) * 4096 + Math.floor(z / 14);
  }

  setPin(p) {
    this.pin = { x: p[0], z: p[1], y: this.heightAt(p[0], p[1]) };
  }

  heightAt(x, z) {
    const { nx, nz, H } = this;
    let fx = clamp((x - this.x0) / this.cell, 0, nx - 1.001), fz = clamp((z - this.z0) / this.cell, 0, nz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz);
    fx -= i;
    fz -= j;
    const o = j * nx + i;
    const a = H[o], b = H[o + 1], c = H[o + nx], d = H[o + nx + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }

  gradAt(x, z, out) {
    const e = 0.5;
    out.x = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    out.z = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    return out;
  }

  // signed distance in metres, negative inside. ch 0-3 fairway, green, sand, water; 4-6 path, litter, tee
  dist(x, z, ch) {
    const { tw, th, tx } = this.data;
    const arr = ch > 3 ? this.B : this.A, c = ch & 3;
    const fx = clamp((x - this.x0) / tx - 0.5, 0, tw - 1.001), fz = clamp((z - this.z0) / tx - 0.5, 0, th - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = (j * tw + i) * 4 + c, w = tw * 4;
    const q = lerp(lerp(arr[o], arr[o + 4], u), lerp(arr[o + w], arr[o + w + 4], u), v);
    return ch === 5 ? q / 255 : (q / 255 - 0.5) * 16;
  }

  inBounds(x, z, m = 2) {
    return x > this.x0 + m && x < this.x1 - m && z > this.z0 + m && z < this.z1 - m;
  }

  isWater(x, z) {
    return this.dist(x, z, 3) < 0 && this.heightAt(x, z) < this.waterLevel;
  }

  // where every other shot is over water there is a drop zone: the nearest fairway to where it went in, no closer to the hole
  zone(at, from) {
    if (this.id !== 'lagoon') return null;
    const p = this.pin, D = Math.hypot(at.x - p.x, at.z - p.z), F = Math.hypot(from.x - p.x, from.z - p.z);
    let best = null, low = 1e9;
    for (let r = 0; r < 130 && r < low; r += 3) for (let i = 0, n = Math.max(1, Math.ceil(r * 2)); i < n; i++) {
      const a = (i / n) * 6.2832, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, d = Math.hypot(x - p.x, z - p.z);
      if (d < D - 3 || d > F - 12 || r >= low || !this.inBounds(x, z, 4) || this.dist(x, z, 0) > -2.5 || this.surfaceAt(x, z) !== S.FAIRWAY) continue;
      [low, best] = [r, { x, z }];
    }
    return best;
  }
  surfaceAt(x, z) {
    const m = this.mat; // somebody put a tee where there is not one
    if (m) {
      const dx = x - m.x, dz = z - m.z;
      if (Math.abs(dx * m.c - dz * m.s) < m.w && Math.abs(dx * m.s + dz * m.c) < m.d) return S.TEE;
    }
    if (!this.inBounds(x, z)) return S.OB;
    if (this.isWater(x, z)) return S.WATER;
    if (this.dist(x, z, 6) < 0) return S.TEE;
    if (this.dist(x, z, 4) < 0) return S.PATH;
    if (this.dist(x, z, 2) < 0) return S.SAND;
    const g = this.dist(x, z, 1);
    if (g < 0) return S.GREEN;
    if (g < 1.4) return S.FRINGE;
    if (this.dist(x, z, 0) < 0) return S.FAIRWAY;
    return S.ROUGH;
  }

  treesNear(x, z) {
    const n = this.near;
    n.length = 0;
    const cx = Math.floor(x / 14), cz = Math.floor(z / 14);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = this.grid.get((cx + a) * 4096 + cz + b);
        if (l) for (let i = 0; i < l.length; i++) n.push(l[i]);
      }
    return n;
  }

  // 0 = full shade, 1 = full sun, for things that move
  sunAt(x, y, z, sun) {
    let v = 1;
    for (let d = 2; d < 60; d += 3) {
      const px = x + sun.x * d, py = y + sun.y * d, pz = z + sun.z * d;
      for (const t of this.treesNear(px, pz)) {
        const dx = (px - t.x) / t.r, dz = (pz - t.z) / t.r, dy = (py - t.cy) / t.rv, q = dx * dx + dy * dy + dz * dz;
        if (q < 0.9) v = Math.min(v, t.sp === 'palm' ? 0.55 : 0.12 + q * 0.4);
      }
    }
    return v;
  }

  // point `dist` further along the hole than the closest point to (x, z)
  target(hole, x, z, dist) {
    const r = hole.route;
    let best = 1e9, bi = 0;
    for (let i = 0; i < r.length; i++) {
      const d = Math.hypot(r[i][0] - x, r[i][1] - z);
      if (d < best) [best, bi] = [d, i];
    }
    let left = dist;
    for (let i = bi; i < r.length - 1; i++) {
      const l = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
      if (left < l) return { x: lerp(r[i][0], r[i + 1][0], left / l), z: lerp(r[i][1], r[i + 1][1], left / l) };
      left -= l;
    }
    return { x: this.pin.x, z: this.pin.z };
  }
}
