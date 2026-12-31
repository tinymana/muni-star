// Soft shapes. A heap of lumps hung on bones, melted into each other, and then one skin pulled over the lot: no seams, and it bends where the bones do.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, FAR = 0.056;
// a run of grid lines: from, then [to, step] over and over
export const lines = (from, ...L) => { const o = [from]; for (const [to, d] of L) { const a = o[o.length - 1], n = Math.max(1, Math.round((to - a) / d)); for (let i = 1; i <= n; i++) o.push(a + ((to - a) * i) / n); } return o; };

export class Clay {
  constructor(space) {
    this.inv = space; // turns the world into his own space
    this.L = [];
    this.D = [];
  }
  at(bone) {
    const M = new THREE.Matrix4().multiplyMatrices(this.inv, bone.matrixWorld);
    return [M, M.getMaxScaleOnAxis()];
  }
  // a tapered roll from a to b. k: how far it melts into its neighbours. nm: what paint. fur: how much of it. w: flattened side to side,
  // because hardly anything on a dog is round
  roll(bone, a, b, r1, r2, k, nm, fur, w = 1) {
    const [M, s] = this.at(bone), A = V(...a).applyMatrix4(M), B = V(...b).applyMatrix4(M).sub(A), l2 = B.lengthSq() || 1e-9, R1 = r1 * s, R2 = r2 * s, rr = R1 - R2;
    this.L.push({ t: 0, bone, k, nm, fur, ax: A.x, ay: A.y, az: A.z, bx: B.x, by: B.y, bz: B.z, l2, rr, a2: l2 - rr * rr, il2: 1 / l2, r1: R1, r2: R2, w });
  }
  // an egg
  egg(bone, c, r, k, nm, fur, tilt = 0) {
    const [M, s] = this.at(bone), T = M.clone().multiply(new THREE.Matrix4().makeTranslation(...c)).multiply(new THREE.Matrix4().makeRotationX(tilt)), e = T.clone().invert().elements;
    this.L.push({ t: 1, bone, k, nm, fur, e, r: r.map((q) => 1 / q), s });
  }
  // a thumb pressed in
  dig(bone, c, r, k) {
    const [M, s] = this.at(bone), p = V(...c).applyMatrix4(M);
    this.D.push({ x: p.x, y: p.y, z: p.z, r: r * s, k });
  }
  one(q, x, y, z) {
    if (q.t) {
      const e = q.e, [a, b, c] = q.r, X = (e[0] * x + e[4] * y + e[8] * z + e[12]) * a, Y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * b, Z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * c, k0 = hyp(X, Y, Z), k1 = hyp(X * a, Y * b, Z * c);
      return k1 < 1e-6 ? -q.s / Math.max(a, b, c) : ((k0 * (k0 - 1)) / k1) * q.s;
    }
    if (q.w < 1) {
      const u = Math.max(0, Math.min(1, ((x - q.ax) * q.bx + (y - q.ay) * q.by + (z - q.az) * q.bz) * q.il2)), m = q.ax + q.bx * u;
      x = m + (x - m) / q.w;
    }
    const px = x - q.ax, py = y - q.ay, pz = z - q.az, W = q.w, Y = px * q.bx + py * q.by + pz * q.bz, Z = Y - q.l2, vx = px * q.l2 - q.bx * Y, vy = py * q.l2 - q.by * Y, vz = pz * q.l2 - q.bz * Y, x2 = vx * vx + vy * vy + vz * vz, y2 = Y * Y * q.l2, z2 = Z * Z * q.l2, k = Math.sign(q.rr) * q.rr * q.rr * x2;
    if (Math.sign(Z) * q.a2 * z2 > k) return (Math.sqrt(x2 + z2) * q.il2 - q.r2) * W;
    if (Math.sign(Y) * q.a2 * y2 < k) return (Math.sqrt(x2 + y2) * q.il2 - q.r1) * W;
    return ((Math.sqrt(x2 * q.a2 * q.il2) + Y * q.rr) * q.il2 - q.r1) * W;
  }
  sdf(x, y, z, L = this.L, D = this.D) {
    let d = 1e3;
    for (const q of L) {
      const e = this.one(q, x, y, z), h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
      d = Math.min(d, e) - h * h * q.k * 0.25;
    }
    for (const q of D) {
      const e = q.r - hyp(x - q.x, y - q.y, z - q.z), h = Math.max(q.k - Math.abs(d - e), 0) / q.k;
      d = Math.max(d, e) + h * h * q.k * 0.25;
    }
    return d;
  }
  // which way is out. Four feelers, set like the corners of a box
  slope(p, L, D, out) {
    const e = 0.0022, a = this.sdf(p.x + e, p.y - e, p.z - e, L, D), b = this.sdf(p.x - e, p.y - e, p.z + e, L, D), c = this.sdf(p.x - e, p.y + e, p.z - e, L, D), d = this.sdf(p.x + e, p.y + e, p.z + e, L, D);
    out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
    this.g = Math.max(0.25, out.length() / (4 * e));
    return out.normalize();
  }
  // the nearest bit of skin
  snap(p, off = 0) {
    const n = V();
    for (let i = 0; i < 5; i++) this.slope(p, this.L, this.D, n), p.addScaledVector(n, (off - this.sdf(p.x, p.y, p.z)) / this.g);
    return n;
  }
  // how far out the skin is, going this way from here
  out(p, dir, most = 0.3) {
    let t = 0;
    for (let i = 0; i < 60 && t < most; i++) {
      const d = this.sdf(p.x + dir.x * t, p.y + dir.y * t, p.z + dir.z * t);
      if (d > -4e-4) break;
      t += Math.max(-d * 0.8, 5e-4);
    }
    return t;
  }
  // pull the skin over. X, Y and Z are the grid lines, closer together where there is more to see
  skin(X, Y, Z) {
    const nx = X.length, ny = Y.length, nz = Z.length, id = (i, j, k) => i + nx * (j + ny * k), F = new Float32Array(nx * ny * nz).fill(1), done = new Uint8Array(F.length), bx = Math.ceil((nx - 1) / 4), by = Math.ceil((ny - 1) / 4), bz = Math.ceil((nz - 1) / 4), near = new Map(), top = (n, a) => Math.min(n - 1, a * 4 + 4);
    for (let c = 0; c < bz; c++) for (let b = 0; b < by; b++) for (let a = 0; a < bx; a++) {
      const x0 = X[a * 4], x1 = X[top(nx, a)], y0 = Y[b * 4], y1 = Y[top(ny, b)], z0 = Z[c * 4], z1 = Z[top(nz, c)], x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2, R = hyp(x1 - x0, y1 - y0, z1 - z0) / 2, L = this.L.filter((q) => this.one(q, x, y, z) < R + FAR), D = this.D.filter((q) => hyp(x - q.x, y - q.y, z - q.z) < q.r + R + FAR), d = L.length ? this.sdf(x, y, z, L, D) : 1;
      if (d < R * 1.15 && d > -R * 1.15) near.set(a + bx * (b + by * c), [L, D]);
      else if (d < 0) for (let k = c * 4; k <= top(nz, c); k++) for (let j = b * 4; j <= top(ny, b); j++) for (let i = a * 4; i <= top(nx, a); i++) F[id(i, j, k)] = -1;
    }
    near.forEach(([L, D], n) => {
      const a = n % bx, b = Math.floor(n / bx) % by, c = Math.floor(n / (bx * by));
      for (let k = c * 4; k <= top(nz, c); k++) for (let j = b * 4; j <= top(ny, b); j++) for (let i = a * 4; i <= top(nx, a); i++) {
        const q = id(i, j, k);
        if (!done[q]) (done[q] = 1), (F[q] = this.sdf(X[i], Y[j], Z[k], L, D));
      }
    });
    const cell = new Int32Array(F.length).fill(-1), P = [], N = [], I = [], own = [], p = V(), g = V(), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    near.forEach((ld, n) => {
      const a = n % bx, b = Math.floor(n / bx) % by, c = Math.floor(n / (bx * by));
      for (let k = c * 4; k < top(nz, c); k++) for (let j = b * 4; j < top(ny, b); j++) for (let i = a * 4; i < top(nx, a); i++) {
        const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]), m = v.reduce((s, q) => s + (q < 0 ? 1 : 0), 0);
        if (!m || m === 8) continue;
        let w = 0;
        p.set(0, 0, 0);
        for (const [s, t] of E) if (v[s] < 0 !== v[t] < 0) {
          const f = v[s] / (v[s] - v[t]);
          p.x += (s & 1) + f * ((t & 1) - (s & 1));
          p.y += ((s >> 1) & 1) + f * (((t >> 1) & 1) - ((s >> 1) & 1));
          p.z += (s >> 2) + f * ((t >> 2) - (s >> 2));
          w++;
        }
        p.set(X[i] + (p.x / w) * (X[i + 1] - X[i]), Y[j] + (p.y / w) * (Y[j + 1] - Y[j]), Z[k] + (p.z / w) * (Z[k + 1] - Z[k]));
        this.slope(p, ld[0], ld[1], g);
        p.addScaledVector(g, -Math.max(-0.006, Math.min(0.006, this.sdf(p.x, p.y, p.z, ld[0], ld[1]) / this.g)));
        this.slope(p, ld[0], ld[1], g);
        cell[id(i, j, k)] = P.length / 3;
        P.push(p.x, p.y, p.z);
        N.push(g.x, g.y, g.z);
        own.push(ld[0]);
      }
    });
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = F[id(i, j, k)] < 0;
      if (s !== F[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !s);
      if (s !== F[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !s);
      if (s !== F[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !s);
    }
    return { P, N, I, own };
  }
  // whose skin this is: bones for bending, names for paint, and how long the hair grows
  whose(x, y, z, L, bend = 0.013, tint = 0.007) {
    let lo = 1e9;
    const e = L.map((q) => { const d = this.one(q, x, y, z); lo = Math.min(lo, d); return d; }), B = new Map(), T = new Map();
    let fur = 0, w = 0;
    L.forEach((q, i) => {
      const a = Math.exp((lo - e[i]) / bend), b = Math.exp((lo - e[i]) / tint);
      if (a > 0.02) B.set(q.bone, Math.max(B.get(q.bone) || 0, a));
      if (b > 0.03) T.set(q.nm, Math.max(T.get(q.nm) || 0, b));
      fur += q.fur * a;
      w += a;
    });
    const b4 = [...B].sort((p, q) => q[1] - p[1]).slice(0, 4), s = b4.reduce((p, q) => p + q[1], 0), t = [...T].reduce((p, q) => p + q[1], 0);
    return { bones: b4.map(([k, v]) => [k, v / s]), paint: [...T].map(([k, v]) => [k, v / t]), fur: fur / w };
  }
}
