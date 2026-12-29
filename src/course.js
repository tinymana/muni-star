// Course data and the hole builder.
// A hole is described with a handful of shapes (fairway path, green, bunkers, water).
// buildHole() turns that into a height grid, a surface lookup and a tree list that
// both the renderer and the physics use, so what you see is what the ball plays on.

import { clamp, lerp, smoothstep, makeNoise, makeRng, YD } from './util.js';

export const S = { ROUGH: 0, FAIRWAY: 1, FRINGE: 2, GREEN: 3, SAND: 4, WATER: 5, TEE: 6, OB: 7 };
export const SURFACE_NAMES = ['ROUGH', 'FAIRWAY', 'FRINGE', 'GREEN', 'BUNKER', 'WATER', 'TEE BOX', 'OUT OF BOUNDS'];

// Working names. Change them here and the whole game follows.
export const COURSE = {
  id: 'mulligan-muni',
  city: 'Mulligan',
  name: 'Mulligan Municipal',
  tagline: 'The city course. Everybody starts here.',
  holes: [
    {
      n: 1,
      par: 4,
      seed: 1101,
      len: 340,
      halfWidth: 125,
      path: [
        [0, -30, 16],
        [-6, -120, 21],
        [0, -200, 23],
        [22, -265, 19],
        [40, -310, 13],
      ],
      green: [
        { x: 46, z: -334, rx: 12, rz: 15, rot: 0.3 },
        { x: 52, z: -343, rx: 8, rz: 8, rot: 0 },
      ],
      pin: [45, -337],
      bunkers: [
        { x: 27, z: -222, rx: 7, rz: 11, rot: 0.35 },
        { x: -27, z: -160, rx: 6, rz: 9, rot: -0.2 },
        { x: 27, z: -322, rx: 5, rz: 8, rot: -0.2 },
        { x: 63, z: -328, rx: 5, rz: 7, rot: 0.3 },
      ],
      water: [],
      hills: [{ x: -60, z: -250, r: 60, h: 4 }],
      teeElev: 1.2,
      sunAz: -38,
      sunEl: 24,
      skylineAz: -5,
      wind: { mph: 4, dir: 70 },
    },
    {
      n: 2,
      par: 3,
      seed: 2207,
      len: 146,
      halfWidth: 115,
      path: [
        [-16, -116, 8],
        [-9, -132, 10],
      ],
      corridor: 24,
      green: [
        { x: 4, z: -143, rx: 13, rz: 11, rot: -0.3 },
        { x: 12, z: -148, rx: 8, rz: 7, rot: 0 },
      ],
      pin: [7, -146],
      bunkers: [
        { x: -13, z: -143, rx: 4.5, rz: 7, rot: 0.2 },
        { x: 8, z: -163, rx: 9, rz: 4.5, rot: 0.1 },
      ],
      water: [
        { x: 30, z: -85, rx: 42, rz: 38, rot: 0 },
        { x: 47, z: -140, rx: 24, rz: 34, rot: 0 },
        { x: -8, z: -72, rx: 30, rz: 24, rot: 0 },
      ],
      hills: [{ x: 0, z: 8, r: 30, h: 5.5 }],
      teeElev: 0.4,
      sunAz: 48,
      sunEl: 21,
      skylineAz: 6,
      wind: { mph: 7, dir: -60 },
    },
    {
      n: 3,
      par: 5,
      seed: 3313,
      len: 470,
      halfWidth: 130,
      path: [
        [0, -30, 17],
        [8, -130, 22],
        [4, -230, 24],
        [-10, -320, 21],
        [2, -400, 19],
        [16, -445, 13],
      ],
      green: [
        { x: 22, z: -468, rx: 14, rz: 12, rot: 0.2 },
        { x: 14, z: -476, rx: 8, rz: 7, rot: 0 },
      ],
      pin: [20, -471],
      bunkers: [
        { x: 34, z: -238, rx: 8, rz: 13, rot: 0.2 },
        { x: -24, z: -175, rx: 6, rz: 9, rot: 0 },
        { x: 26, z: -385, rx: 6, rz: 9, rot: -0.2 },
        { x: 4, z: -453, rx: 5, rz: 6, rot: 0 },
        { x: 41, z: -466, rx: 5, rz: 8, rot: 0.2 },
      ],
      water: [
        { x: -68, z: -330, rx: 34, rz: 62, rot: 0 },
        { x: -54, z: -415, rx: 30, rz: 40, rot: 0 },
      ],
      hills: [{ x: 70, z: -330, r: 70, h: 5 }],
      teeElev: 2.2,
      sunAz: -52,
      sunEl: 18,
      skylineAz: 6,
      wind: { mph: 9, dir: 150 },
    },
  ],
};

// ---------- signed distance helpers (negative = inside) ----------

function sdBlob(px, pz, b) {
  const c = Math.cos(b.rot || 0);
  const s = Math.sin(b.rot || 0);
  const dx = px - b.x;
  const dz = pz - b.z;
  const lx = dx * c + dz * s;
  const lz = -dx * s + dz * c;
  const k = Math.hypot(lx / b.rx, lz / b.rz);
  if (k < 1e-4) return -Math.min(b.rx, b.rz);
  const g = Math.hypot(lx / (b.rx * b.rx), lz / (b.rz * b.rz));
  return ((k - 1) * k) / g;
}

function smin(a, b, k) {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return lerp(b, a, h) - k * h * (1 - h);
}

function sdBlobs(px, pz, blobs, k) {
  let d = 1e9;
  for (let i = 0; i < blobs.length; i++) {
    const v = sdBlob(px, pz, blobs[i]);
    d = d > 1e8 ? v : smin(d, v, k);
  }
  return d;
}

function sdSeg(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  return { d: Math.hypot(px - (ax + vx * t), pz - (az + vz * t)), t };
}

function sdPath(px, pz, path) {
  let d = 1e9;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const r = sdSeg(px, pz, a[0], a[1], b[0], b[1]);
    d = Math.min(d, r.d - lerp(a[2], b[2], r.t));
  }
  return d;
}

// ---------- hole builder ----------

export function buildHole(def) {
  const N = makeNoise(def.seed);
  const rand = makeRng(def.seed * 7 + 3);
  const hw = def.halfWidth;
  const B = { x0: -hw, x1: hw, z0: -(def.len + 85), z1: 55 };
  const W = B.x1 - B.x0;
  const L = B.z1 - B.z0;
  const hasWater = def.water.length > 0;
  const gC = def.green[0];
  const amp = 4.6;

  const wobLo = (x, z) => (N.fbm(x * 0.024 + 11.3, z * 0.024 + 4.1, 2) - 0.5) * 2;
  const wobHi = (x, z) => (N.fbm(x * 0.075 + 2.7, z * 0.075 + 31.9, 2) - 0.5) * 2;

  const dFair = (x, z) => sdPath(x, z, def.path) + wobLo(x, z) * 5;
  const dGreen = (x, z) => sdBlobs(x, z, def.green, 3) + wobHi(x, z) * 1.3;
  const dSand = (x, z) => {
    let d = 1e9;
    for (let i = 0; i < def.bunkers.length; i++) d = Math.min(d, sdBlob(x, z, def.bunkers[i]));
    return d + wobHi(x + 40, z - 17) * 1.4;
  };
  const dWater = (x, z) => (hasWater ? sdBlobs(x, z, def.water, 8) + wobLo(x + 90, z + 13) * 4 : 1e9);
  const dTee = (x, z) => Math.max(Math.abs(x) - 3.6, Math.abs(z - 1.5) - 5.2);

  function natural(x, z) {
    let h = (N.fbm(x * 0.0055 + 3.1, z * 0.0055 + 7.7, 4) - 0.5) * 2 * amp;
    h += (N.fbm(x * 0.021 + 40.3, z * 0.021 + 11.9, 3) - 0.5) * 2 * 0.7;
    for (let i = 0; i < def.hills.length; i++) {
      const hl = def.hills[i];
      const d2 = ((x - hl.x) * (x - hl.x) + (z - hl.z) * (z - hl.z)) / (hl.r * hl.r);
      h += hl.h * Math.exp(-d2);
    }
    const e = Math.min(x - B.x0, B.x1 - x, z - B.z0, B.z1 - z);
    return h * smoothstep(0, 45, e);
  }

  const waterLevel = hasWater ? natural(def.water[0].x, def.water[0].z) - 0.7 : -1000;
  const greenBase = Math.max(natural(gC.x, gC.z) + 0.45, waterLevel + 0.9);
  const tiltX = (rand() - 0.5) * 0.03;
  const tiltZ = 0.008 + rand() * 0.014; // greens tilt back to front
  const teeH = natural(0, 0) + (def.teeElev || 0) + 0.3;

  function heightRaw(x, z) {
    let h = natural(x, z);
    let dW = 1e9;
    if (hasWater) {
      dW = dWater(x, z);
      if (dW < 45) {
        const k = smoothstep(45, 4, dW);
        const base = waterLevel + 0.45;
        const flat = Math.max(base + (h - base) * 0.25, waterLevel + 0.4);
        h = lerp(h, flat, k);
        h = lerp(h, waterLevel - 1.1, smoothstep(1.5, -3, dW));
      }
    }
    const dG = dGreen(x, z);
    if (dG < 9) {
      const gh =
        greenBase +
        tiltX * (x - gC.x) +
        tiltZ * (z - gC.z) +
        (N.fbm(x * 0.05 + 5.5, z * 0.05 + 9.1, 2) - 0.5) * 2 * 0.22;
      h = lerp(h, gh, smoothstep(9, -1, dG));
    }
    const dB = dSand(x, z);
    if (dB < 1) h -= 0.7 * smoothstep(0.8, -2, dB);
    // only the lake itself may sit below the water line
    if (hasWater && dW > 1.5) h = Math.max(h, waterLevel + 0.12);
    const dT = dTee(x, z);
    if (dT < 7) h = lerp(h, teeH, smoothstep(7, 0.5, dT));
    return h;
  }

  // height grid (this is exactly what the terrain mesh renders)
  const cell = 1.25;
  const nx = Math.floor(W / cell) + 1;
  const nz = Math.floor(L / cell) + 1;
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    const z = B.z0 + j * cell;
    for (let i = 0; i < nx; i++) heights[j * nx + i] = heightRaw(B.x0 + i * cell, z);
  }

  function heightAt(x, z) {
    let fx = (x - B.x0) / cell;
    let fz = (z - B.z0) / cell;
    fx = clamp(fx, 0, nx - 1.001);
    fz = clamp(fz, 0, nz - 1.001);
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    fx -= i;
    fz -= j;
    const a = heights[j * nx + i];
    const b = heights[j * nx + i + 1];
    const c = heights[(j + 1) * nx + i];
    const d = heights[(j + 1) * nx + i + 1];
    // same triangle split as the mesh (diagonal b-c)
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  function gradAt(x, z, out) {
    const e = 0.6;
    out.x = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e);
    out.z = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    return out;
  }

  function inBounds(x, z, m = 3) {
    return x > B.x0 + m && x < B.x1 - m && z > B.z0 + m && z < B.z1 - m;
  }

  function isWater(x, z) {
    return hasWater && heightAt(x, z) < waterLevel - 0.02 && dWater(x, z) < 14;
  }

  function surfaceAt(x, z) {
    if (!inBounds(x, z)) return S.OB;
    if (isWater(x, z)) return S.WATER;
    if (dSand(x, z) < 0) return S.SAND;
    const dG = dGreen(x, z);
    if (dG < 0) return S.GREEN;
    if (dG < 1.6) return S.FRINGE;
    if (dTee(x, z) < 0) return S.TEE;
    if (dFair(x, z) < 0) return S.FAIRWAY;
    return S.ROUGH;
  }

  // surface distance field texture data (R fairway, G green+tee, B sand, A water)
  const texel = 0.5;
  const tw = Math.ceil(W / texel);
  const th = Math.ceil(L / texel);
  const sdf = new Uint8Array(tw * th * 4);
  const enc = (d) => clamp(Math.round((d / 16 + 0.5) * 255), 0, 255);
  for (let j = 0; j < th; j++) {
    const z = B.z0 + (j + 0.5) * texel;
    for (let i = 0; i < tw; i++) {
      const x = B.x0 + (i + 0.5) * texel;
      const o = (j * tw + i) * 4;
      sdf[o] = enc(dFair(x, z));
      sdf[o + 1] = enc(Math.min(dGreen(x, z), dTee(x, z)));
      sdf[o + 2] = enc(dSand(x, z));
      sdf[o + 3] = enc(hasWater ? dWater(x, z) : 8);
    }
  }

  // ---------- trees ----------
  const SPEC = {
    oak: { h: 11, cy: 7.2, r: 4.6, rv: 3.4, tr: 0.35 },
    euc: { h: 19, cy: 13.5, r: 4.6, rv: 5.5, tr: 0.4 },
    palm: { h: 16, cy: 15.6, r: 2.0, rv: 1.3, tr: 0.22 },
  };
  const first = def.path[0];
  const corridorW = def.corridor || 15;
  const corridorTo = def.corridor ? def.pin : [first[0], first[1]];
  const clearLine = (x, z) => sdSeg(x, z, 0, 0, corridorTo[0], corridorTo[1]).d - corridorW;
  const trees = [];
  const step = 11;
  for (let gz = B.z0 + 4; gz < B.z1 - 4; gz += step) {
    for (let gx = B.x0 + 4; gx < B.x1 - 4; gx += step) {
      const x = gx + rand() * step;
      const z = gz + rand() * step;
      const r1 = rand();
      const r2 = rand();
      const r3 = rand();
      const r4 = rand();
      const dF = Math.min(dFair(x, z), clearLine(x, z));
      if (dF < 9 + r1 * 9) continue;
      const dG = dGreen(x, z);
      const dW = dWater(x, z);
      if (dG < 15 || dSand(x, z) < 7 || dW < 6 || dTee(x, z) < 9) continue;
      const edge = Math.min(x - B.x0, B.x1 - x, z - B.z0, B.z1 - z);
      let p = 0.16 + 0.5 * smoothstep(12, 60, dF);
      if (edge < 26) p = 0.9;
      if (r2 > p) continue;
      const zone = N.noise(x * 0.013 + 50.5, z * 0.013 + 3.3);
      let sp = 'oak';
      if (zone > 0.63 || ((dG < 45 || dW < 28) && r3 < 0.3)) sp = 'palm';
      else if (zone < 0.4) sp = 'euc';
      const scale = sp === 'palm' ? 0.75 + r4 * 0.6 : 0.8 + r4 * 0.45;
      const base = SPEC[sp];
      const y = heightAt(x, z);
      trees.push({
        x,
        z,
        y,
        sp,
        s: scale,
        rot: r1 * Math.PI * 2,
        tint: r3,
        h: base.h * scale,
        cy: y + base.cy * scale,
        r: base.r * scale,
        rv: base.rv * scale,
        tr: base.tr * scale,
      });
    }
  }
  const tcell = 14;
  const tgrid = new Map();
  for (const t of trees) {
    const key = Math.floor(t.x / tcell) * 4096 + Math.floor(t.z / tcell);
    if (!tgrid.has(key)) tgrid.set(key, []);
    tgrid.get(key).push(t);
  }
  const near = [];
  function treesNear(x, z) {
    near.length = 0;
    const cx = Math.floor(x / tcell);
    const cz = Math.floor(z / tcell);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const list = tgrid.get((cx + a) * 4096 + (cz + b));
        if (list) for (let i = 0; i < list.length; i++) near.push(list[i]);
      }
    return near;
  }

  const pin = { x: def.pin[0], z: def.pin[1], y: heightAt(def.pin[0], def.pin[1]) };
  const tee = { x: 0, z: 0, y: heightAt(0, 0) };

  // yardage along the centre line
  let dist = 0;
  let px = 0;
  let pz = 0;
  const line = def.corridor ? [] : def.path.slice(1, -1);
  for (const p of line) {
    dist += Math.hypot(p[0] - px, p[1] - pz);
    px = p[0];
    pz = p[1];
  }
  dist += Math.hypot(pin.x - px, pin.z - pz);
  const yards = Math.round(dist / YD);

  // points to aim at when the pin is out of reach
  const route = [[0, 0], ...line.map((p) => [p[0], p[1]]), [pin.x, pin.z]];

  return {
    def,
    bounds: B,
    cell,
    nx,
    nz,
    heights,
    heightAt,
    gradAt,
    surfaceAt,
    inBounds,
    isWater,
    dGreen,
    dFair,
    dSand,
    dWater,
    waterLevel,
    hasWater,
    sdf,
    tw,
    th,
    trees,
    treesNear,
    pin,
    tee,
    yards,
    route,
    spec: SPEC,
  };
}

// Point on the hole's route that is `dist` metres further along than the spot
// nearest to (x, z). Used to pick a sensible aim line for lay-ups.
export function routeTarget(hole, x, z, dist) {
  const r = hole.route;
  let best = 1e9;
  let bi = 0;
  let bt = 0;
  for (let i = 0; i < r.length - 1; i++) {
    const s = sdSeg(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]);
    if (s.d < best) {
      best = s.d;
      bi = i;
      bt = s.t;
    }
  }
  let remaining = dist;
  let i = bi;
  let t = bt;
  while (i < r.length - 1) {
    const segLen = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
    const left = segLen * (1 - t);
    if (remaining <= left) {
      const tt = t + remaining / segLen;
      return { x: lerp(r[i][0], r[i + 1][0], tt), z: lerp(r[i][1], r[i + 1][1], tt) };
    }
    remaining -= left;
    i++;
    t = 0;
  }
  return { x: hole.pin.x, z: hole.pin.z };
}
