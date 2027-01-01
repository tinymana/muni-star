// The inside of a trunk: carpet, the rubber round the edge, the arms that hold the lid up, a lamp that mostly works, and whatever has been rolling around in there since March.
import * as THREE from 'three';
import { mergeGeometries } from './fuse.js';
import { makeRng } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = new THREE.Color();
// every piece one colour, so a whole trunkful can be a single mesh
const paint = (g, c) => {
  col.set(c);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
// a box with every edge sat on
const pillow = (w, h, d, n = 4, seg = 18) => {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), k = (Math.abs(X) ** n + Math.abs(Y) ** n + Math.abs(Z) ** n) ** (-1 / n);
    P.setXYZ(i, X * k * w, Y * k * h, Z * k * d);
  }
  g.computeVertexNormals();
  return g;
};
const tube = (pts, r, seg = 40, round = 8, shut = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), shut, 'catmullrom', 0.25), seg, r, round, shut);

// needle-punched carpet, the grey kind, with a few years of sand in it
function felt() {
  const n = 256, c = document.createElement('canvas'), x = c.getContext('2d'), q = x.createImageData(n, n), r = makeRng(77);
  c.width = c.height = n;
  for (let i = 0; i < n * n; i++) {
    const a = r(), v = 150 + (r() - 0.5) * 74 + (a > 0.985 ? 70 : a < 0.02 ? -60 : 0) + Math.sin((i % n) * 0.785) * 7;
    q.data.set([v, v * 0.985, v * 0.955, 255], i * 4);
  }
  x.putImageData(q, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// one side of the tub, cut fine enough to go dark in its corners
function panel(a, u, v, n, m, edge) {
  const p = [], uv = [], c = [], idx = [], U = V(...u), W = V(...v), lu = U.length(), lv = W.length();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const s = i / n, t = j / m, q = V(...a).addScaledVector(U, s).addScaledVector(W, t), k = edge(s, t, lu, lv);
    p.push(q.x, q.y, q.z);
    uv.push(s * lu * 3.4, t * lv * 3.4);
    c.push(k, k, k);
    if (i < n && j < m) { const o = i * (m + 1) + j; idx.push(o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// the tub itself. T: { w, y, z, d, lip }, and the loop is the edge of the hole in the back deck
export function tub(T, loop) {
  const { w, y, d, lip } = T, z1 = T.z - d / 2, z2 = T.z + d / 2, h = lip - y, near = (m, r = 0.16) => 0.42 + 0.58 * Math.min(1, m / r), L = [];
  L.push(panel([-w, y, z1], [2 * w, 0, 0], [0, 0, d], 26, 14, (s, t, a, b) => near(Math.min(s * a, (1 - s) * a, t * b, (1 - t) * b))));
  const up = (s, t, a, b) => near(Math.min(s * a, (1 - s) * a) + 0.03) * (0.5 + 0.4 * t) * near(t * b + 0.02);
  for (const s of [-1, 1]) L.push(panel([s * w, y, z1], [0, 0, d], [0, h, 0], 12, 8, up));
  for (const z of [z1, z2]) L.push(panel([-w, y, z], [2 * w, 0, 0], [0, h, 0], 26, 8, up));
  // over the wheels
  for (const s of [-1, 1]) {
    const g = pillow(0.13, 0.17, d * 0.36, 3.2, 22).translate(s * w, y + 0.06, z1 + d * 0.3), P = g.attributes.position, c = new Float32Array(P.count * 3), uv = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { c.fill(0.5 + 0.45 * Math.min(1, Math.max(0, (P.getY(i) - y) / 0.2)), i * 3, i * 3 + 3); uv.setXY(i, P.getZ(i) * 3.4, P.getY(i) * 3.4 + P.getX(i) * 3.4); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    L.push(g);
  }
  const carpet = mergeGeometries(L);
  L.forEach((g) => g.dispose());
  // black plastic from the edge of the paint down to the carpet, and a rubber bead where they meet
  const p = [], idx = [], n = loop.length;
  loop.forEach((q) => p.push(q.x, q.y - 0.002, q.z, Math.max(-w, Math.min(w, q.x)), lip - 0.012, Math.max(z1, Math.min(z2, q.z < T.z - d * 0.2 ? z1 : q.z))));
  for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1, a, a + 1, b, b, a + 1, b + 1); }
  const ring = new THREE.BufferGeometry();
  ring.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  ring.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 2));
  ring.setIndex(idx);
  ring.computeVertexNormals();
  const bead = tube(loop.map((q) => [q.x * 0.985, q.y - 0.004, q.z + (q.z > T.z ? -0.008 : 0.008)]), 0.0095, 150, 7, true);
  return { carpet, trim: [ring, bead] };
}

// the two arms. They live on the lid and swing with it
export const arms = (T) => {
  const L = [-1, 1].map((s) => tube([[s * (T.w - 0.05), -0.05, 0.34], [s * (T.w - 0.05), -0.055, 0.14], [s * (T.w - 0.05), -0.1, 0.0], [s * (T.w - 0.05), -0.22, -0.03], [s * (T.w - 0.05), -0.3, 0.05]], 0.0105, 26, 8)), g = mergeGeometries(L);
  L.forEach((q) => q.dispose());
  return g;
};

// what the last owner of everything left in there. Origin is the middle of the carpet
function junk(T) {
  const L = [], r = makeRng(9), F = T.d / 2, add = (c, g, x = 0, y = 0, z = 0, ry = 0) => { if (ry) g.rotateY(ry); L.push(paint(g, c).translate(x, y, z)); };
  // golf shoes: one standing, one that gave up
  const shoe = (x, z, yaw, roll) => {
    const P = [['#e9e6dc', pillow(0.049, 0.012, 0.142, 3).translate(0, 0.012, 0)], ['#f3f0e6', pillow(0.044, 0.034, 0.132, 2.7).translate(0, 0.046, 0)], ['#f3f0e6', pillow(0.038, 0.05, 0.068, 2.8).translate(0, 0.066, 0.058)], ['#6b4327', pillow(0.0455, 0.036, 0.036, 3).translate(0, 0.0475, -0.004)], ['#211c18', pillow(0.026, 0.01, 0.046, 2.4).translate(0, 0.112, 0.062)], ['#6b4327', pillow(0.03, 0.03, 0.012, 3).translate(0, 0.07, 0.124)]];
    for (let i = 0; i < 4; i++) P.push(['#fbfaf5', pillow(0.021, 0.0035, 0.0045, 3, 8).rotateX(-0.5).translate(0, 0.086 - i * 0.0052 + 0.004, 0.0 - i * 0.017)]);
    for (const [c, g] of P) L.push(paint(g, c).rotateZ(roll).translate(0, roll ? 0.05 : 0, 0).rotateY(yaw).translate(x, 0, z));
  };
  shoe(-0.4, F - 0.15, 1.25, 0);
  shoe(-0.33, F - 0.055, 1.72, 1.45);
  // a towel, folded by somebody who meant well
  for (let i = 0; i < 4; i++) add(i % 2 ? '#dfe7ea' : '#cfdbe0', pillow(0.105 - i * 0.003, 0.0085, 0.07 - i * 0.002, 7, 20), -0.085 + i * 0.004, 0.009 + i * 0.0155, F - 0.1, 0.16 + i * 0.03);
  for (const k of [-0.05, -0.036]) add('#3f6d8c', pillow(0.0035, 0.0012, 0.064, 6, 8), -0.073 + k, 0.0655, F - 0.1, 0.25);
  // one sleeve, open, and the ones that got away
  add('#f5f3ea', new THREE.BoxGeometry(0.135, 0.045, 0.045), 0.13, 0.023, F - 0.06, 0.35);
  add('#1f6a45', new THREE.BoxGeometry(0.05, 0.0462, 0.0462), 0.1, 0.0231, F - 0.049, 0.35);
  for (const [x, z, c] of [[0.2, F - 0.13, '#fdfdf9'], [0.06, F - 0.16, '#e9ef3a'], [-0.2, F - 0.03, '#fdfdf9'], [0.56, F - 0.05, '#fdfdf9']]) add(c, new THREE.SphereGeometry(0.0214, 16, 12), x, 0.0214, z);
  // a bucket that belongs to the range, and everybody knows it
  const bx = 0.42, bz = F - 0.125, R = [[0.07, 0], [0.072, 0.002], [0.088, 0.15], [0.094, 0.152], [0.094, 0.162], [0.084, 0.162], [0.069, 0.012], [0, 0.012]].map(([a, b]) => new THREE.Vector2(a, b));
  add('#1f6a45', new THREE.LatheGeometry(R, 28), bx, 0, bz);
  add('#f1ecd9', new THREE.CylinderGeometry(0.0842, 0.0792, 0.045, 28, 1, true), bx, 0.088, bz);
  for (let i = 0; i < 11; i++) { const a = i * 2.4, q = i ? 0.018 * Math.sqrt(i) : 0; add(i % 4 === 1 ? '#e9ef3a' : '#f4f1e4', new THREE.SphereGeometry(0.0214, 14, 10), bx + Math.cos(a) * q, 0.142 + (i < 4 ? 0.02 : 0), bz + Math.sin(a) * q); }
  add('#b9bec2', tube([[-0.092, 0.152, 0], [-0.085, 0.11, 0.05], [0, 0.078, 0.098], [0.085, 0.11, 0.05], [0.092, 0.152, 0]], 0.0028, 24, 6), bx, 0, bz);
  // lunch, from a while ago
  const bag = new THREE.BoxGeometry(0.11, 0.15, 0.075, 7, 9, 5), P = bag.attributes.position;
  for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), c = P.getZ(i), k = 1 - Math.max(0, b + 0.01) * 2.4, w = Math.sin(a * 70 + b * 50) * Math.cos(c * 80 + b * 64) * 0.005; P.setXYZ(i, a * (0.9 + k * 0.1) + w, b + w * 0.6, c * Math.max(0.25, k) + w); }
  bag.computeVertexNormals();
  add('#b98d58', bag.rotateX(-0.2), -0.6, 0.074, F - 0.08, 0.5);
  // old cards, and tees nobody will ever find again
  for (const [x, z, a] of [[0.27, F - 0.035, 0.5], [-0.22, F - 0.19, -0.35], [0.3, F - 0.03, 0.15]]) add('#f2ecd6', new THREE.BoxGeometry(0.1, 0.0012, 0.062), x, 0.002 + r() * 0.004, z, a);
  ['#d8402f', '#f4f1e4', '#2f6fb3', '#e9c33a', '#f4f1e4'].forEach((c, i) => add(c, new THREE.LatheGeometry([[0, 0], [0.0022, 0.008], [0.0024, 0.046], [0.006, 0.054], [0, 0.053]].map(([a, b]) => new THREE.Vector2(a, b)), 10).rotateZ(Math.PI / 2), -0.1 + i * 0.13 + r() * 0.05, 0.0045, F - 0.02 - r() * 0.16, r() * 6));
  const all = mergeGeometries(L);
  L.forEach((g) => g.dispose());
  return all;
}

// put it all in a car that opens. o.full: it has been yours for years
export function fitOut(car, o = {}) {
  const T = car.tub, env = car.M.paint.envMap, M = car.M, S = (c, roughness, k, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness, envMap: env, envMapIntensity: k, ...x }), mesh = (g, m, to = car.g) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; to.add(q); return q; };
  const map = felt(), { carpet, trim } = tub(T, T.loop);
  M.tub = S('#8d877c', 1, 0.45, { map, vertexColors: true, side: THREE.DoubleSide, emissive: '#ffcf94', emissiveMap: map, emissiveIntensity: 0 });
  M.seal = S('#161618', 0.95, 0.12);
  M.liner = S('#4b4741', 1, 0.3, { map: map.clone(), side: THREE.DoubleSide });
  M.lamp = new THREE.MeshBasicMaterial({ color: '#fff1d2' });
  mesh(carpet, M.tub);
  trim.forEach((g) => mesh(g, M.seal));
  // the underside of the lid
  const in_ = car.lid.geometry.clone().scale(0.968, 1, 0.972).translate(0, -0.016, 0.008), P = in_.attributes.position, uv = in_.attributes.uv;
  for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) * 3.4, P.getZ(i) * 3.4);
  mesh(in_, M.liner, car.lid);
  mesh(arms(T), M.seal, car.lid).castShadow = true;
  mesh(new THREE.BoxGeometry(0.075, 0.02, 0.03).translate(0, T.lip - 0.006, T.z + T.d / 2 - 0.03), M.chrome);
  mesh(pillow(0.045, 0.01, 0.014, 4, 12).translate(0.34, T.lip - 0.05, T.z - T.d / 2 + 0.012), M.lamp);
  if (!o.full) return;
  M.junk = S('#ffffff', 0.72, 0.5, { vertexColors: true, side: THREE.DoubleSide });
  const q = mesh(junk(T), M.junk);
  q.castShadow = true;
  q.position.set(0, T.y + 0.004, T.z - 0.1); // the back lip hides the last few inches
}
