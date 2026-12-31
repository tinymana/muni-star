// Cars. These are the ones from FREEWAY KINGS, by the same studio: every maker and model is invented, every size is real.
// The nose points down -z. The trunk opens.
import * as THREE from 'three';
import { mergeGeometries } from './fuse.js';

const P = {
  hatch: { nose: 0.66, hood: 0.9, cowl: 0.27, rf: 0.42, rr: 0.8, deckT: 0.965, deck: 0.95, tail: 0.93, belt: 0.9, roofW: 0.74, taperF: 0.83, taperR: 0.9, cp: 0.76, bulge: 0.018, clear: 0.2, crown: 0.045, rake: 0.25, rearRake: 0.08, doors: 2 },
  coupe: { nose: 0.64, hood: 0.9, cowl: 0.29, rf: 0.44, rr: 0.68, deckT: 0.85, deck: 0.95, tail: 0.93, belt: 0.9, roofW: 0.72, taperF: 0.8, taperR: 0.86, cp: 0.69, bulge: 0.022, clear: 0.19, crown: 0.05, rake: 0.3, rearRake: 0.14, doors: 2 },
  fastback: { nose: 0.6, hood: 0.87, cowl: 0.31, rf: 0.46, rr: 0.62, deckT: 0.93, deck: 0.92, tail: 0.89, belt: 0.87, roofW: 0.68, taperF: 0.79, taperR: 0.84, cp: 0.7, bulge: 0.03, clear: 0.17, crown: 0.055, rake: 0.36, rearRake: 0.14, doors: 2 },
  roadster: { nose: 0.58, hood: 0.84, cowl: 0.36, rf: 0.47, rr: 0.6, deckT: 0.7, deck: 0.87, tail: 0.8, belt: 0.84, roofW: 0.7, taperF: 0.76, taperR: 0.78, cp: 0.6, bulge: 0.03, clear: 0.17, crown: 0.05, rake: 0.34, rearRake: 0.2, doors: 2, soft: true },
  sedan: { nose: 0.68, hood: 0.94, cowl: 0.28, rf: 0.42, rr: 0.7, deckT: 0.84, deck: 1, tail: 0.98, belt: 0.94, roofW: 0.76, taperF: 0.84, taperR: 0.88, cp: 0.76, bulge: 0.014, clear: 0.2, crown: 0.04, rake: 0.22, rearRake: 0.1, doors: 4 },
  notch: { nose: 0.7, hood: 0.92, cowl: 0.32, rf: 0.45, rr: 0.66, deckT: 0.79, deck: 0.97, tail: 0.95, belt: 0.92, roofW: 0.74, taperF: 0.88, taperR: 0.93, cp: 0.69, bulge: 8e-3, clear: 0.2, crown: 0.03, rake: 0.2, rearRake: 0.08, doors: 2 },
  muscle: { nose: 0.78, hood: 0.92, cowl: 0.37, rf: 0.48, rr: 0.64, deckT: 0.84, deck: 0.97, tail: 0.92, belt: 0.91, roofW: 0.69, taperF: 0.9, taperR: 0.86, cp: 0.67, bulge: 0.035, clear: 0.21, crown: 0.05, rake: -0.12, rearRake: -0.06, doors: 2 },
  wedge: { nose: 0.5, hood: 0.8, cowl: 0.29, rf: 0.45, rr: 0.57, deckT: 0.8, deck: 0.9, tail: 0.87, belt: 0.82, roofW: 0.62, taperF: 0.78, taperR: 0.93, cp: 0.6, bulge: 0.035, clear: 0.13, crown: 0.04, rake: 0.42, rearRake: 0.1, doors: 2 },
  rear: { nose: 0.58, hood: 0.84, cowl: 0.3, rf: 0.42, rr: 0.6, deckT: 0.87, deck: 0.84, tail: 0.7, belt: 0.88, roofW: 0.66, taperF: 0.74, taperR: 0.82, cp: 0.72, bulge: 0.045, clear: 0.16, crown: 0.07, rake: 0.4, rearRake: 0.3, doors: 2 },
  suv: { nose: 0.9, hood: 1.12, cowl: 0.25, rf: 0.36, rr: 0.93, deckT: 0.985, deck: 1.1, tail: 1.08, belt: 1.12, roofW: 0.84, taperF: 0.9, taperR: 0.94, cp: 0.82, bulge: 0.01, clear: 0.28, crown: 0.03, rake: 0.1, rearRake: 0.06, doors: 4 },
  pickup: { nose: 0.92, hood: 1.12, cowl: 0.27, rf: 0.37, rr: 0.55, deckT: 0.575, deck: 1.1, tail: 1.1, belt: 1.12, roofW: 0.8, taperF: 0.92, taperR: 0.98, cp: 0.54, bulge: 6e-3, clear: 0.3, crown: 0.02, rake: 0.08, rearRake: 0, doors: 2, bed: true },
  van: { nose: 0.95, hood: 1.18, cowl: 0.13, rf: 0.27, rr: 0.95, deckT: 0.99, deck: 1.2, tail: 1.18, belt: 1.18, roofW: 0.88, taperF: 0.88, taperR: 0.97, cp: 0.42, bulge: 6e-3, clear: 0.24, crown: 0.03, rake: 0.16, rearRake: 0.03, doors: 4, box: true }
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sm = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function grid(rows, flip = false) {
  const n = rows.length, m = rows[0].length, p = new Float32Array(n * m * 3), uv = new Float32Array(n * m * 2), idx = [];
  rows.forEach((r, i) => r.forEach((v, j) => {
    p.set([v.x, v.y, v.z], (i * m + j) * 3);
    uv.set([j / (m - 1), i / (n - 1)], (i * m + j) * 2);
  }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  void flip;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  let dot = 0;
  const nn = g.attributes.normal;
  for (let i = 0; i < nn.count; i++) dot += nn.getX(i) * p[i * 3] + nn.getY(i) * (p[i * 3 + 1] - 0.45) + nn.getZ(i) * p[i * 3 + 2] * 0.3;
  if (dot < 0) {
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i];
      idx[i] = idx[i + 1];
      idx[i + 1] = t;
    }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  return g;
}
const box = (w, h, l, x, y, z, rx = 0, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, l);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
};
const cyl = (r, l, x, y, z, seg = 20, rx = Math.PI / 2) => {
  const g = new THREE.CylinderGeometry(r, r, l, seg);
  if (rx) g.rotateX(rx);
  g.translate(x, y, z);
  return g;
};
// a box with every edge sat on
const pebble = (w, h, d, x, y, z, n = 4) => {
  const g = new THREE.SphereGeometry(1, 20, 14), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), k = (Math.abs(X) ** n + Math.abs(Y) ** n + Math.abs(Z) ** n) ** (-1 / n);
    P.setXYZ(i, X * k * w, Y * k * h, Z * k * d);
  }
  g.computeVertexNormals();
  return g.translate(x, y, z);
};
const TIRE_R = 0.315;
function buildCar(d, o) {
  const p = P[d.body], out = [], add = (key, geo) => out.push({ key, geo }), hi = o.detail > 0, look = o.look, kit = look?.kit ?? 0, wide = kit === 2 ? 0.055 : 0;
  const L = d.L, W = d.W / 2, H = d.H, z0 = -L / 2, overF = (L - d.wb) * (d.body === 'rear' ? 0.52 : d.body === 'wedge' ? 0.56 : 0.47), zF = z0 + overF, zR = zF + d.wb, ar = TIRE_R + (d.body === 'suv' || d.body === 'pickup' ? 0.1 : 0.05), ay = TIRE_R, cz = (zF + zR) / 2;
  const tz = (t) => z0 + t * L - cz, F = zF - cz, R = zR - cz;
  const hs = H / { suv: 1.78, pickup: 1.8, van: 1.95 }[d.body] || 1;
  const yk = isFinite(hs) ? hs : H / 1.33 * 0.25 + 0.75;
  const nose = p.nose * yk, hood = p.hood * yk, belt = p.belt * yk, deck = p.deck * yk, tail = p.tail * yk;
  const top = (t) => t < p.cowl ? nose + (hood - nose) * Math.pow(sm(-0.12, p.cowl * 1.15, t), 0.8) / Math.pow(sm(-0.12, p.cowl * 1.15, p.cowl), 0.8) : t < p.deckT ? belt + (hood - belt) * (1 - sm(p.cowl, p.cowl + 0.08, t)) + (deck - belt) * sm(p.deckT - 0.12, p.deckT, t) : deck + (tail - deck) * sm(p.deckT, 1, t);
  const flare = (z) => Math.max(0, 1 - Math.abs(z - F) / (ar * 1.7)) ** 0.7 * (p.bulge + wide * 0.9) + Math.max(0, 1 - Math.abs(z - R) / (ar * 1.8)) ** 0.7 * (p.bulge * 1.15 + wide * 1.1);
  const wid = (t) => {
    const a = p.taperF + (1 - p.taperF) * Math.pow(sm(-0.02, 0.2, t), 0.6), b = p.taperR + (1 - p.taperR) * Math.pow(1 - sm(0.82, 1.02, t), 0.6);
    return (W - p.bulge * 0.6) * a * b * (1 - (t < 0.012 ? 0.035 : 0) - (t > 0.988 ? 0.03 : 0));
  };
  const arch = (z) => {
    let y = 0;
    for (const c of [F, R]) {
      const q = z - c;
      if (Math.abs(q) < ar) y = Math.max(y, ay + Math.sqrt(ar * ar - q * q));
    }
    return y;
  };
  const ts = [0, 6e-3, 0.02, 0.045];
  const N = hi ? 34 : 16;
  for (let i = 1; i < N; i++) ts.push(0.045 + 0.91 * i / N);
  ts.push(0.955, 0.98, 0.994, 1);
  for (const c of [F, R]) for (let k = 0; k <= (hi ? 14 : 8); k++) {
    const q = c + ar * 0.9995 * Math.cos(Math.PI * k / (hi ? 14 : 8));
    ts.push((q + cz - z0) / L);
  }
  for (const c of [F, R]) for (const e of [-1, 1]) ts.push((c + e * (ar + 6e-3) + cz - z0) / L);
  ts.sort((a, b) => a - b);
  const S = ts.filter((t, i) => i === 0 || t - ts[i - 1] > 8e-4), clear = p.clear * (kit ? 0.8 : 1);
  const prof = (t) => {
    const z = tz(t), w = wid(t) + flare(z), y1 = top(t), yb = clear + 0.05 * (1 - sm(0, 0.06, t)) + 0.1 * sm(0.9, 1, t), a = arch(z), up = (y) => Math.max(y, a), h = y1 - yb;
    return [[w * 0.93, up(yb)], [w * 0.985, up(yb + h * 0.13)], [w, up(yb + h * 0.42)], [w * 0.992, up(yb + h * 0.66)], [w * 0.972, Math.max(a + 0.01, y1 - h * 0.14)], [w * 0.945, Math.max(a + 0.015, y1 - h * 0.055)], [w * 0.885, Math.max(a + 0.018, y1 - h * 8e-3)], [w * 0.6, Math.max(a + 0.02, y1 + p.crown * 0.62)], [w * 0.3, Math.max(a + 0.022, y1 + p.crown * 0.92)], [0, Math.max(a + 0.022, y1 + p.crown)]];
  };
  const shear = (t, y) => p.rake * Math.max(0, y - 0.46) * (1 - sm(0, 0.11, t)) + 0.1 * Math.max(0, 0.36 - y) * (1 - sm(0, 0.08, t)) - p.rearRake * Math.max(0, y - 0.55) * sm(0.9, 1, t) - 0.25 * Math.max(0, 0.42 - y) * sm(0.92, 1, t);
  const pt = (t, [x, y], sg = 1, off = 0) => V((x + off) * sg, y, tz(t) + shear(t, y));
  const rows = S.map((t) => {
    const q = prof(t);
    return [...q.map((k) => pt(t, k)), ...q.slice(0, -1).reverse().map((k) => pt(t, k, -1))];
  });
  // the trunk lid is cut out of the back deck, so it can open
  const lidFrom = p.deckT + 0.016, open = o.trunk && lidFrom < 0.95;
  if (!open) add('paint', grid(rows));
  else {
    const g = grid(rows), I = [...g.index.array], keep = [], lift = [], m = rows[0].length, row = (v) => Math.floor(v / m), col = (v) => v % m;
    const a = S.findIndex((t) => t >= lidFrom), b = S.findIndex((t) => t >= 0.972);
    for (let i = 0; i < I.length; i += 3) {
      const T = [I[i], I[i + 1], I[i + 2]], r = Math.min(...T.map(row)), c = Math.min(...T.map(col));
      (r >= a && r < b && c >= 6 && c < 12 ? lift : keep).push(...T);
    }
    const lid = g.clone();
    g.setIndex(keep);
    lid.setIndex(lift);
    add('paint', g);
    add('lid', lid);
    out.hinge = { y: top(S[a]) + p.crown * 0.6, z: tz(S[a]) };
    // carpet, and the tub it is stuck to
    const w = wid(0.9) * 0.8, z1 = tz(S[a]) - 0.16, z2 = tz(S[b]) - 0.005, y0 = clear + 0.2, y1 = Math.min(top(S[a]), top(S[b])) - 0.025;
    const wall = (A, B) => { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute([...A[0], ...A[1], ...B[0], ...B[1]], 3)); e.setIndex([0, 1, 2, 1, 3, 2]); e.computeVertexNormals(); e.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); add('carpet', e); };
    wall([[-w, y0, z1], [w, y0, z1]], [[-w, y0, z2], [w, y0, z2]]);
    for (const s of [-1, 1]) wall([[s * w, y0, z1], [s * w, y0, z2]], [[s * w, y1, z1], [s * w, y1, z2]]);
    for (const z of [z1, z2]) wall([[-w, y0, z], [w, y0, z]], [[-w, y1, z], [w, y1, z]]);
    out.tub = { w, y: y0, z: (z1 + z2) / 2, d: z2 - z1, lip: y1 };
  }
  for (const t of [0, 1]) {
    const q = prof(t).map((k) => k), rr = q.map((k) => [-1, -0.5, 0, 0.5, 1].map((f) => {
      const v = pt(t, k);
      return V(v.x * f, v.y, v.z - (t ? -1 : 1) * 0.035 * (1 - f * f));
    }));
    add('paint', grid(rr, t === 1));
  }
  add('black', box(W * 1.6, 0.1, L * 0.84, 0, clear + 0.06, 0));
  for (const c of [F, R]) add('black', box(W * 1.7, ar + 0.12, ar * 2.1, 0, ay + ar * 0.42, c));
  const side = (t, f, sg, off = 3e-3) => {
    const q = prof(t), k = Math.min(q.length - 1.001, Math.max(0, f)), i = Math.floor(k), g = k - i;
    return pt(t, [q[i][0] + (q[i + 1][0] - q[i][0]) * g, q[i][1] + (q[i + 1][1] - q[i][1]) * g + (f > 5 ? off : 0)], sg, f > 5 ? 0 : off);
  };
  const ribbon = (key, a, b, n) => {
    const g = grid(Array.from({ length: n + 1 }, (_, i) => [a(i / n), b(i / n)]));
    g.setIndex([...Array.from(g.index.array), ...Array.from(g.index.array).reverse()]);
    add(key, g);
  };
  if (true) {
    const zc = p.cowl - 0.012, wt = (t) => wid(t) * 0.925, ez = [zc, p.rf, (p.rf + p.rr) / 2, p.rr, p.deckT + 8e-3], roofY = H - 0.012;
    const edgeY = (t) => t <= p.rf ? top(zc) - 0.02 + (roofY - top(zc) - 0.02) * Math.pow((t - zc) / (p.rf - zc), 0.92) : t <= p.rr ? roofY + 0.018 * Math.sin((t - p.rf) / (p.rr - p.rf) * Math.PI) - 0.02 * sm(p.rr - 0.08, p.rr, t) : roofY - 0.02 + (top(p.deckT) - 0.015 - roofY + 0.02) * Math.pow((t - p.rr) / (ez[4] - p.rr), 1.12);
    const xw = (t, y) => {
      const b = top(t) - 0.02, f = Math.max(0, Math.min(1, (y - b) / Math.max(0.05, roofY - b)));
      return wt(t) * (1 - (1 - p.roofW / 0.925) * (f * 0.82 + f * f * 0.18));
    };
    const us = [];
    for (let i = 0; i <= (hi ? 10 : 4); i++) us.push(zc + (p.rf - zc) * i / (hi ? 10 : 4));
    for (let i = 1; i <= (hi ? 8 : 3); i++) us.push(p.rf + (p.rr - p.rf) * i / (hi ? 8 : 3));
    for (let i = 1; i <= (hi ? 10 : 4); i++) us.push(p.rr + (ez[4] - p.rr) * i / (hi ? 10 : 4));
    const bow = (t, f) => (t <= p.rf ? -0.09 * (1 - (t - zc) / (p.rf - zc) * 0.45) : t >= p.rr ? 0.06 : -0.05 + 0.11 * ((t - p.rf) / (p.rr - p.rf))) * (1 - f * f);
    const topPt = (t, f, off = 0) => {
      const y = edgeY(t);
      return V(xw(t, y) * f, y + 0.035 * (1 - f * f) + off, tz(t) + bow(t, f));
    }, sidePt = (t, f, sg, off = 0) => {
      const b = top(t) - 0.02, y = b + (edgeY(t) - b) * f;
      return V((xw(t, y) + 0.012 * Math.sin(f * Math.PI) + off) * sg, y, tz(t));
    };
    const fs = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1], sv = [0, 0.33, 0.66, 1];
    const gm = p.soft ? 'interior' : 'glass';
    const glassTo = us.filter((t) => !p.box || t <= p.cp + 1e-3);
    void glassTo;
    add(gm, grid(us.map((t) => fs.map((f) => topPt(t, f))), true));
    for (const sg of [1, -1]) add('glass', grid(us.map((t) => sv.map((f) => sidePt(t, f, sg))), sg < 0));
    if (p.soft) {
      add('glass', grid(us.filter((t) => t <= p.rf + 1e-3).map((t) => fs.map((f) => topPt(t, f * 0.96, 4e-3))), true));
    }
    const paint = p.soft ? 'interior' : 'roof', seg = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
    add(paint, grid(seg(p.rf + 6e-3, p.rr - 4e-3, hi ? 8 : 3).map((t) => fs.map((f) => topPt(t, f * 1.004, 5e-3))), true));
    for (const sg of [1, -1]) {
      const pw = 0.052 / (W * 0.7);
      add(paint, grid(us.map((t) => [topPt(t, sg * 1.004, 4e-3), topPt(t, sg * (1 - pw * (t > p.rr ? 2.2 : 1)), 6e-3)]), sg > 0));
      add(paint, grid(us.map((t) => [sidePt(t, 1.004, sg, 4e-3), sidePt(t, Math.max(0, 1 - 0.05 / Math.max(0.06, edgeY(t) - top(t) + 0.02)), sg, 5e-3)]), sg > 0));
      const cs = seg(p.cp, ez[4], hi ? 8 : 4);
      add(paint, grid(cs.map((t, i) => [0, 0.33, 0.66, 1].map((f) => sidePt(t + (1 - f) * (i === 0 ? 0.025 : 0), f, sg, 6e-3))), sg < 0));
      for (const bp of p.doors === 4 ? [(p.cowl + p.cp) / 2 + 0.06] : [p.box ? 0.3 : p.cp - 0.045]) add('black', grid(seg(bp - 8e-3, bp + 8e-3, 1).map((t) => sv.map((f) => sidePt(t, f, sg, 4e-3))), sg < 0));
      if (hi) {
        ribbon('black', (u) => sidePt(p.cowl + (p.cp - p.cowl) * u, 0, sg, 8e-3), (u) => sidePt(p.cowl + (p.cp - p.cowl) * u, 0.05, sg, 8e-3), 10);
        const da = p.cowl + 0.045, db = p.doors === 4 ? (p.cowl + p.cp) / 2 + 0.055 : Math.min(p.cp - 0.02, (R - ar + cz - z0) / L + 0.01), dc = p.doors === 4 ? Math.min(p.cp, (R - ar * 0.3 + cz - z0) / L) : 0;
        for (const t of [da, db, dc].filter(Boolean)) ribbon('black', (u) => side(t, 0.3 + u * 5.4, sg), (u) => side(t + 22e-4, 0.3 + u * 5.4, sg), 14);
        ribbon('black', (u) => side(da + (Math.max(db, dc) - da) * u, 0.3, sg), (u) => side(da + (Math.max(db, dc) - da) * u, 0.36, sg), 16);
        for (const t of [db - 0.035, dc ? dc - 0.035 : 0].filter(Boolean)) {
          const v = side(t, 3.75, sg, 0.012);
          add('black', box(0.025, 0.03, 0.15, v.x, v.y, v.z));
        }
        const mv = sidePt(p.cowl + 0.055, 0.08, sg, 0.1);
        add('paint', pebble(0.105, 0.064, 0.062, mv.x, mv.y + 0.075, mv.z));
        add('black', box(0.17, 0.09, 0.012, mv.x, mv.y + 0.07, mv.z + 0.052));
        add('black', box(0.12, 0.03, 0.05, mv.x - sg * 0.09, mv.y, mv.z));
        // the rubber strip that saves you from other people's doors
        if (d.body !== 'wedge' && d.body !== 'muscle' && d.body !== 'rear') ribbon('black', (u) => side(da + 0.004 + (Math.max(db, dc || 0) - da - 0.008) * u, 2.2, sg, 0.009), (u) => side(da + 0.004 + (Math.max(db, dc || 0) - da - 0.008) * u, 2.42, sg, 0.012), 16);
        const sk = side(0.5, 0.2, sg);
        add(kit ? 'paint' : 'black', box(0.05, 0.09 + kit * 0.02, d.wb - ar * 2.2, sk.x, sk.y - 0.03, 0));
        for (const c of [F, R]) {
          const arcs = 14;
          ribbon('black', (u) => {
            const a = Math.PI * u, z = c - Math.cos(a) * (ar - 2e-3);
            const t = (z + cz - z0) / L;
            const x = wid(t) + flare(z) + 4e-3;
            return V(x * sg, ay + Math.sin(a) * (ar - 2e-3), z);
          }, (u) => {
            const a = Math.PI * u, z = c - Math.cos(a) * (ar + 0.018);
            const t = (z + cz - z0) / L;
            return V((wid(t) + flare(z) + 4e-3) * sg, ay + Math.sin(a) * (ar + 0.018), z);
          }, arcs);
        }
      }
    }
    if (hi && look?.stripe) for (const x of [-1, 1]) {
      const g = (t, e) => {
        const q = side(t, 9, 1, 4e-3);
        return V(x * (0.1 + e * 0.22), q.y - 2e-3 - (x * 0.2) ** 2 * p.crown, q.z);
      };
      ribbon('accent', (u) => g(0.02 + (p.cowl - 0.035) * u, 0), (u) => g(0.02 + (p.cowl - 0.035) * u, 1), 12);
      ribbon('accent', (u) => topPt(p.rf + 0.01 + (p.rr - p.rf - 0.02) * u, x * 0.1 / (W * 0.7), 0.01), (u) => topPt(p.rf + 0.01 + (p.rr - p.rf - 0.02) * u, x * 0.32 / (W * 0.7), 0.01), 8);
      ribbon('accent', (u) => g(p.deckT + 0.02 + (0.97 - p.deckT) * u, 0), (u) => g(p.deckT + 0.02 + (0.97 - p.deckT) * u, 1), 4);
    }
    if (hi) {
      const hx = (t, x) => {
        const q = side(t, 7, 1, 3e-3);
        return V(x, q.y + 4e-3, q.z);
      };
      for (const x of [-1, 1]) {
        const w = (t) => wid(t) * 0.8 * x;
        ribbon('black', (u) => {
          const t = 0.03 + (p.cowl - 0.05) * u;
          return V(w(t), top(t) + p.crown * 0.28 + 4e-3, tz(t) + shear(t, top(t)));
        }, (u) => {
          const t = 0.03 + (p.cowl - 0.05) * u;
          return V(w(t) + 7e-3 * x, top(t) + p.crown * 0.27 + 4e-3, tz(t) + shear(t, top(t)));
        }, 12);
      }
      void hx;
      if (look?.hood) {
        const t = p.cowl * 0.55, y = top(t) + p.crown;
        add(look.hood === 2 ? 'black' : 'paint', box(0.5, 0.06, 0.55, 0, y + 0.015, tz(t), 0.04));
        add('black', box(0.42, 0.035, 0.02, 0, y + 0.02, tz(t) - 0.28));
      }
      if (p.bed) add('black', box(W * 1.7, 0.03, L * 0.36, 0, top(0.8) + 0.03, tz(0.79)));
    }
  }
  const fy = nose, fz = (y) => tz(0) + shear(0, y) - 0.036, lx = wid(0) * 0.72, li = o.lights ?? 'square';
  add('black', box(wid(0) * 1.15, kit ? 0.17 : 0.12, 0.05, 0, clear + 0.17, fz(clear + 0.17) + 0.012));
  if (d.body !== 'wedge' && d.body !== 'roadster' && li !== 'pop') add('black', box(wid(0) * 0.8, fy * 0.11, 0.04, 0, fy * 0.86, fz(fy * 0.86) + 0.012));
  const lamp = (x, w, h, y) => {
    add('chrome', box(w + 0.03, h + 0.03, 0.05, x, y, fz(y) + 0.036));
    add('head', box(w, h, 0.05, x, y, fz(y) + 0.03));
  };
  for (const sg of [1, -1]) {
    if (li === 'square') lamp(sg * lx, 0.33, 0.125, fy * 0.87);
    else if (li === 'slim') lamp(sg * lx, 0.4, 0.085, fy * 0.9);
    else if (li === 'round') {
      const y = d.body === 'rear' ? fy + 0.05 : fy * 0.87;
      add('chrome', cyl(0.115, 0.1, sg * lx, y, fz(y) + (d.body === 'rear' ? 0.12 : 0.05)));
      add('head', cyl(0.095, 0.1, sg * lx, y, fz(y) + (d.body === 'rear' ? 0.108 : 0.038)));
    } else if (li === 'quad') for (const k of [0, 1]) {
      const y = fy * 0.86, x = sg * (lx + 0.08 - k * 0.2);
      add('chrome', cyl(0.088, 0.07, x, y, fz(y) + 0.036));
      add('head', cyl(0.073, 0.07, x, y, fz(y) + 0.026));
    }
    else {
      const t = 0.055, y = top(t) + 0.055;
      add('paint', box(0.3, 0.13, 0.2, sg * lx * 0.93, y, tz(t) + shear(t, y) + 0.03, 0.06));
      add('head', box(0.25, 0.095, 0.02, sg * lx * 0.93, y, tz(t) + shear(t, y) - 0.075, 0.06));
    }
    add('amber', box(0.16, 0.045, 0.03, sg * lx, clear + 0.3, fz(clear + 0.3) + 0.022));
  }
  if (hi && kit) add('black', box(wid(0) * 1.9, 0.025, 0.2, 0, clear + 0.02, tz(0) + 0.06));
  const ty = tail, bz = (y) => tz(1) + shear(1, y) + 0.036, rx = wid(1) * 0.7, tl = o.tails ?? 'block';
  if (tl === 'bar') {
    add('black', box(rx * 2.5, 0.13, 0.04, 0, ty * 0.87, bz(ty * 0.87) - 0.02));
    for (const s of [1, -1]) add('tail', box(rx * 0.72, 0.09, 0.04, s * rx * 0.82, ty * 0.87, bz(ty * 0.87) - 8e-3));
    add('tail', box(rx * 0.7, 0.022, 0.04, 0, ty * 0.87, bz(ty * 0.87) - 8e-3));
  } else for (const s of [1, -1]) {
    if (tl === 'round2' || tl === 'round3') {
      const n = tl === 'round2' ? 2 : 3, r = n === 2 ? 0.078 : 0.062;
      add('black', box(n * r * 2.5, r * 2.7, 0.03, s * (rx + 0.05 - (n - 1) * r * 1.15), ty * 0.86, bz(ty * 0.86) - 0.022));
      for (let k = 0; k < n; k++) {
        const x = s * (rx + 0.05 - k * r * 2.3);
        add('tail', cyl(r, 0.05, x, ty * 0.86, bz(ty * 0.86) - 0.015));
        if (hi) add('black', cyl(r * 0.42, 0.054, x, ty * 0.86, bz(ty * 0.86) - 0.015));
      }
    } else if (tl === 'tall') add('tail', box(0.12, 0.42, 0.05, s * wid(1) * 0.88, ty * 0.95, bz(ty * 0.8) - 0.02));
    else {
      add('black', box(0.4, 0.16, 0.03, s * rx, ty * 0.86, bz(ty * 0.86) - 0.022));
      add('tail', box(0.36, 0.125, 0.04, s * rx, ty * 0.86, bz(ty * 0.86) - 0.012));
    }
  }
  if (hi) {
    add('black', box(wid(1) * 1.5, 0.1, 0.04, 0, clear + 0.16, bz(clear + 0.16) - 0.01));
    const pg = new THREE.PlaneGeometry(0.31, 0.155);
    pg.translate(0, ty * 0.62, bz(ty * 0.62) + 6e-3);
    add('plate', pg);
    const ex = d.body === 'muscle' || d.body === 'sedan' || d.body === 'wedge' ? [1, -1] : [1];
    for (const s of ex) {
      add('chrome', cyl(0.048, 0.16, s * W * 0.55, clear + 0.09, tz(1) - 0.05));
      add('black', cyl(0.038, 0.162, s * W * 0.55, clear + 0.09, tz(1) - 0.046));
    }
  }
  const wing = look?.wing ?? 0;
  if (wing) {
    const y = top(0.95) + p.crown * 0.5, z = tz(0.955);
    if (wing === 1) {
      add('paint', box(W * 1.55, 0.035, 0.17, 0, y + 0.15, z, -0.1));
      for (const s of [1, -1]) add('paint', box(0.06, 0.16, 0.13, s * W * 0.72, y + 0.07, z));
    } else {
      add('black', box(W * 1.75, 0.03, 0.27, 0, y + 0.33, z - 0.02, -0.14));
      for (const s of [1, -1]) {
        add('black', box(0.03, 0.34, 0.14, s * W * 0.5, y + 0.16, z));
        add('black', box(0.015, 0.17, 0.3, s * W * 0.875, y + 0.33, z - 0.02));
      }
    }
  }
  return out;
}
// Wheel built around the X axis, the outside facing +X. 0: a hubcap off a parts shelf, 1: five spokes, 2: ten thin ones, 3: six
function buildWheel(style, w = 0.2) {
  const r = TIRE_R, rim = r * 0.68, out = [], lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateZ(-Math.PI / 2), add = (key, geo) => out.push({ key, geo }), h = w / 2;
  add('tire', lathe([[rim * 0.98, -h * 0.9], [r * 0.86, -h], [r * 0.955, -h * 0.94], [r * 0.99, -h * 0.76], [r, -h * 0.5], [r, h * 0.5], [r * 0.99, h * 0.76], [r * 0.955, h * 0.94], [r * 0.86, h], [rim * 1.06, h * 0.98], [rim * 0.98, h * 0.86]], 40));
  const turned = (depth, a) => { depth.rotateY(Math.PI / 2).rotateX(a); return depth; }, slab = (pts, d) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  if (!style) {
    // stamped plastic, silver once
    add('accent', lathe([[rim * 1.03, h * 0.82], [rim * 1.02, h * 0.95], [rim * 0.95, h], [rim * 0.86, h * 0.9], [rim * 0.55, h * 1.02], [rim * 0.28, h * 1.1], [rim * 0.22, h * 1.02], [0, h * 1.05]]));
    for (let i = 0; i < 9; i++) add('dark', turned(slab([[-0.013, rim * 0.6], [0.013, rim * 0.6], [0.02, rim * 0.84], [-0.02, rim * 0.84]], 0.002).translate(0, 0, h * 0.96), (i / 9) * Math.PI * 2));
    return out;
  }
  add('dark', lathe([[rim, h * 0.3], [rim * 0.9, -h * 0.1], [0, -h * 0.1]]));
  add('accent', lathe([[rim * 1.0, h * 0.2], [rim * 0.93, h * 0.3], [rim * 0.95, h * 0.86], [rim * 1.03, h * 0.96], [rim * 1.05, h * 0.84]]));
  const [n, a, b] = [0, [5, 0.03, 0.042], [10, 0.011, 0.014], [6, 0.02, 0.03]][style];
  for (let i = 0; i < n; i++) add('accent', turned(slab([[-a * 1.1, 0.02], [a * 1.1, 0.02], [b, rim * 0.95], [-b, rim * 0.95]], 0.018).translate(0, 0, h * 0.56), (i / n) * Math.PI * 2));
  add('accent', lathe([[rim * 0.24, h * 0.5], [rim * 0.23, h * 0.86], [rim * 0.17, h * 0.94], [0, h * 0.96]], 20));
  for (let i = 0; i < 5; i++) add('dark', turned(new THREE.CylinderGeometry(0.0075, 0.0075, 0.01, 8).rotateX(Math.PI / 2).translate(0, rim * 0.3, h * 0.8), (i / 5) * Math.PI * 2 + 0.3));
  return out;
}

// ---------- the ones that turn up at a golf course ----------
// maker, model, body, length, width, height, wheelbase, headlights, taillights
export const CARS = {
  camellia: ['Toshiro Camellia', 'sedan', 4.77, 1.77, 1.4, 2.62, 'square', 'bar'],
  cive: ['Hanabi Cive', 'hatch', 4.07, 1.7, 1.34, 2.57, 'slim', 'block'],
  rallye: ['Volker Rallye', 'hatch', 4.02, 1.7, 1.41, 2.47, 'quad', 'block'],
  stallion: ['Harlan Stallion', 'notch', 4.56, 1.73, 1.32, 2.55, 'square', 'block'],
  b328: ['Bergmann B28', 'sedan', 4.43, 1.7, 1.37, 2.7, 'quad', 'block'],
  wrz: ['Pleiad WRZ', 'sedan', 4.4, 1.73, 1.44, 2.52, 'round', 'block'],
  roadlet: ['Kitsune Roadlet', 'roadster', 3.95, 1.68, 1.22, 2.27, 'pop', 'round2'],
  magnum: ['Harlan Magnum', 'muscle', 4.87, 1.94, 1.29, 2.79, 'quad', 'bar'],
  m5: ['Bergmann Autobahn', 'sedan', 4.78, 1.8, 1.43, 2.83, 'quad', 'block'],
  corvo: ['Harlan Corvo', 'wedge', 4.57, 1.87, 1.21, 2.65, 'pop', 'round2'],
  zuffen: ['Zuffen Model 9', 'rear', 4.29, 1.78, 1.31, 2.27, 'round', 'bar'],
  vespero: ['Vespero Diavola', 'wedge', 4.46, 2.04, 1.12, 2.65, 'pop', 'round2'],
  truck: ['Harlan Hauler', 'pickup', 5.3, 1.96, 1.8, 3.3, 'square', 'block'],
  wagon: ['Harlan Trailhand', 'suv', 4.6, 1.84, 1.76, 2.7, 'square', 'block'],
  van: ['Harlan Cargo', 'van', 4.9, 1.95, 1.95, 2.9, 'square', 'block'],
};
export class Car {
  // o.trunk: it opens. o.rim: wheel style 0 to 3
  constructor(world, id, paint, o = {}) {
    const [, body, L, W, H, wb, lights, tails] = CARS[id], env = world.env, parts = buildCar({ body, L, W, H, wb }, { detail: 1, lights, tails, trunk: o.trunk }), g = (this.g = new THREE.Group());
    Object.assign(this, { id, L, W, H, wb, hinge: parts.hinge, tub: parts.tub, up: 0, want: 0 });
    const S = (color, roughness, metalness = 0, k = 0.6, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: k, ...x });
    const old = o.dull || 0, coat = new THREE.MeshPhysicalMaterial({ color: paint, roughness: 0.34 + old * 0.3, metalness: 0.12, clearcoat: 1 - old * 0.8, clearcoatRoughness: 0.08 + old * 0.3, envMap: env, envMapIntensity: 0.75 - old * 0.35 });
    const M = (this.M = { paint: coat, roof: coat, lid: coat.clone(), glass: S('#0b0e12', 0.06, 0.1, 1.1), black: S('#121316', 0.62), chrome: S('#c9ced2', 0.16, 0.95, 1), head: S('#ffffff', 0.1, 0.1, 1.1, { map: lens('#f4f7f8', '#aeb8bd') }), tail: S('#ffffff', 0.16, 0, 0.9, { map: lens('#b3161b', '#5e090c') }), tire: S('#1b1b1c', 0.92, 0, 0.2), dark: S('#0c0d0e', 0.8), amber: S('#d9791c', 0.25), accent: S(o.rim ? '#c2c7cb' : '#8f9599', o.rim ? 0.24 : 0.5, o.rim ? 0.85 : 0.5, 0.9), interior: S('#1d1c1b', 0.85), carpet: S('#3b3833', 1, 0, 0.1, { side: THREE.DoubleSide }), plate: S('#ffffff', 0.5, 0.1, 0.3, { map: plate(o.plate || 'MUNI 9') }) });
    M.lid.side = THREE.DoubleSide;
    const kinds = {};
    for (const q of parts) (kinds[q.key] || (kinds[q.key] = [])).push(q.geo);
    const wide = W / 2 - 0.1, spin = (k) => { const G = buildWheel(o.rim || 0); for (const [z, s] of [[-1, 1], [-1, -1], [1, 1], [1, -1]]) for (const q of G) (kinds[q.key] || (kinds[q.key] = [])).push(q.geo.clone().rotateX(k).rotateY(s < 0 ? Math.PI : 0).translate(s * wide, TIRE_R, z * wb / 2)); };
    spin(1.1);
    for (const k in kinds) {
      const q = new THREE.Mesh(mergeGeometries(kinds[k]), M[k] || M.black);
      kinds[k].forEach((e) => e.dispose());
      q.castShadow = !['glass', 'plate', 'carpet', 'dark', 'head', 'tail', 'amber'].includes(k);
      q.receiveShadow = true;
      if (k === 'lid') {
        q.geometry.translate(0, -this.hinge.y, -this.hinge.z);
        q.position.set(0, this.hinge.y, this.hinge.z);
        this.lid = q;
      }
      g.add(q);
    }
    // what the sun cannot get at
    const dim = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.34, L * 1.16).rotateX(-Math.PI / 2), (M.dim = new THREE.MeshBasicMaterial({ map: smudge(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, color: 0x000000 })));
    dim.position.y = 0.012;
    g.add(dim);
    if (this.lid) {
      // the underside, and the two arms that hold it up
      const in_ = new THREE.Mesh(this.lid.geometry.clone().scale(0.93, 1, 0.94).translate(0, -0.03, 0.02), M.carpet);
      this.lid.add(in_);
    }
  }
  // new tags
  tag(t) {
    if (t === this.tagged) return;
    this.tagged = t;
    this.M.plate.map.dispose();
    this.M.plate.map = plate(t);
  }
  place(x, z, yaw, y) {
    this.g.position.set(x, y, z);
    this.g.rotation.set(0, yaw, 0);
  }
  tick(dt) {
    if (!this.lid || Math.abs(this.up - this.want) < 1e-4) return;
    this.up += (this.want - this.up) * (1 - Math.exp(-(this.want ? 5 : 9) * dt));
    this.lid.rotation.x = -1.12 * this.up;
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((q) => q.isMesh && q.geometry.dispose());
    for (const k in this.M) { if (this.M[k].map) this.M[k].map.dispose(); this.M[k].dispose(); }
  }
}
// ribbed glass, the way lamps were
function lens(a, b) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  [c.width, c.height] = [128, 64];
  const g = x.createRadialGradient(64, 34, 4, 64, 34, 70);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 128; i += 6) {
    x.fillStyle = `rgba(0,0,0,${i % 12 ? 0.16 : 0.08})`;
    x.fillRect(i, 0, 2, 64);
    x.fillStyle = 'rgba(255,255,255,0.14)';
    x.fillRect(i + 2, 0, 1, 64);
  }
  x.strokeStyle = 'rgba(0,0,0,0.45)';
  x.lineWidth = 5;
  x.strokeRect(0, 0, 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function smudge() {
  const n = 64, c = document.createElement('canvas'), x = c.getContext('2d'), q = x.createImageData(n, n), e = (v) => Math.min(1, Math.max(0, (1 - Math.abs(v)) * 3.2));
  c.width = c.height = n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = e((i + 0.5) / n * 2 - 1), v = e((j + 0.5) / n * 2 - 1), k = u * u * (3 - 2 * u) * v * v * (3 - 2 * v);
    q.data.set([0, 0, 0, k * 190], (j * n + i) * 4);
  }
  x.putImageData(q, 0, 0);
  return new THREE.CanvasTexture(c);
}
function plate(t) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  [c.width, c.height] = [256, 128];
  x.fillStyle = '#f2f3ee';
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#b3262e';
  x.font = 'italic 700 26px Georgia, serif';
  x.textAlign = 'center';
  x.fillText('Mulligan', 128, 28);
  x.fillStyle = '#1d2b58';
  x.font = '700 66px "Barlow Condensed", "Arial Narrow", sans-serif';
  x.fillText(t, 128, 96);
  const q = new THREE.CanvasTexture(c);
  q.colorSpace = THREE.SRGBColorSpace;
  q.anisotropy = 8;
  return q;
}
