// What saving the muni looks like: the developer's sign by the first tee, and everything the pot has paid for so far.
import * as THREE from 'three';
import { S } from './course.js';
import { makeRng } from './util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PIX = [1024, 640];
const std = (color, roughness = 0.8, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.5, ...o });
const F = (px, w = 'italic 800') => `${w} ${px}px Kanit, "Arial Black", sans-serif`, B = (px) => `700 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`;

// ---------- the sign ----------
function condos(g) {
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#8fd0ee');
  sky.addColorStop(1, '#f6e7cf');
  g.fillStyle = sky;
  g.fillRect(0, 0, ...PIX);
  // two hundred and twelve units, all the same
  for (const [x, y, w, h, c] of [[-20, 250, 250, 300, '#d9cdb8'], [250, 190, 210, 360, '#e4d9c6'], [480, 270, 230, 280, '#d3c6b0']]) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#b7a98f';
    g.fillRect(x, y, w, 12);
    for (let j = 0; j < Math.floor(h / 48) - 1; j++) for (let i = 0; i < Math.floor(w / 46) - 1; i++) {
      g.fillStyle = '#7fa3b8';
      g.fillRect(x + 22 + i * 46, y + 30 + j * 48, 26, 24);
      g.fillStyle = '#f7f2e6';
      g.fillRect(x + 18 + i * 46, y + 56 + j * 48, 34, 5);
    }
  }
  g.fillStyle = '#5f8a3f';
  g.fillRect(0, 540, 1024, 100);
  // Chip, teeth first
  g.fillStyle = '#26406f';
  g.beginPath();
  g.ellipse(868, 610, 150, 120, 0, 0, 7);
  g.fill();
  g.fillStyle = '#f0c6a0';
  g.beginPath();
  g.ellipse(868, 400, 92, 116, 0, 0, 7);
  g.fill();
  g.fillStyle = '#e8c35c';
  g.beginPath();
  g.moveTo(770, 390);
  g.bezierCurveTo(740, 230, 900, 220, 975, 300);
  g.bezierCurveTo(980, 340, 968, 370, 960, 392);
  g.bezierCurveTo(930, 310, 830, 320, 770, 390);
  g.fill();
  g.fillStyle = '#2b2118';
  for (const x of [832, 904]) g.beginPath(), g.arc(x, 394, 8, 0, 7), g.fill();
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#9d5b45';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(816, 440);
  g.quadraticCurveTo(868, 510, 920, 440);
  g.closePath();
  g.fill();
  g.stroke();
}
export function paintSign(ch, o = {}) {
  const c = document.createElement('canvas');
  [c.width, c.height] = PIX;
  const g = c.getContext('2d'), r = makeRng(31 + ch);
  if (ch >= 6) {
    g.fillStyle = '#143a27';
    g.fillRect(0, 0, ...PIX);
    g.strokeStyle = '#e9dfc6';
    g.lineWidth = 12;
    g.strokeRect(26, 26, 972, 588);
    g.textAlign = 'center';
    g.fillStyle = '#dfff00';
    g.font = F(164);
    g.fillText('STILL', 512, 210, 900);
    g.fillText('A MUNI', 512, 370, 900);
    g.fillStyle = '#f8edd0';
    g.font = B(58);
    g.fillText(`Saved by ${o.by || 'the people who play here'}${o.by ? ` and ${o.n || 15} neighbors` : ''}`, 512, 470, 900);
    g.font = B(44);
    g.fillText('Not for sale. Do not ask.', 512, 540, 900);
  } else {
    condos(g);
    g.textAlign = 'left';
    g.fillStyle = '#26406f';
    g.fillRect(0, 0, 1024, 172);
    g.fillStyle = '#f6e7cf';
    g.font = B(46);
    g.fillText('COMING SOON TO THIS GOLF COURSE', 34, 58, 940);
    g.font = F(96);
    g.fillText('PEMBERTON PINES', 30, 150, 960);
    g.fillStyle = '#ffffff';
    g.font = B(54);
    g.fillText('212 luxury units. Zero golf holes.', 34, 608, 700);
    if (ch > 0) {
      // the neighbors have opinions
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = '#1b1410';
      g.lineWidth = 13;
      g.beginPath();
      g.moveTo(868, 428);
      g.bezierCurveTo(840, 408, 800, 430, 786, 404);
      g.moveTo(868, 428);
      g.bezierCurveTo(896, 408, 936, 430, 950, 404);
      g.stroke();
      g.strokeStyle = 'rgba(200, 24, 20, 0.93)';
      g.lineWidth = 40;
      g.beginPath();
      for (const [m, x, y] of [[1, 150, 520], [0, 150, 270], [0, 330, 520], [0, 330, 270]]) m ? g.moveTo(x, y) : g.lineTo(x, y);
      g.stroke();
      g.beginPath();
      g.ellipse(520, 396, 108, 126, 0, 0, 7);
      g.stroke();
      g.lineWidth = 8;
      for (const [x, y, l] of [[150, 520, 60], [330, 520, 84], [470, 516, 50], [566, 505, 74]]) g.beginPath(), g.moveTo(x, y), g.lineTo(x, y + l), g.stroke();
    }
    if (ch >= 2) for (const [x, y, a] of [[70, 200, -0.08], [620, 210, 0.07], [400, 440, -0.04]]) {
      // the petition, taped up
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = '#fbf8ee';
      g.fillRect(0, 0, 150, 190);
      g.fillStyle = '#c1281f';
      g.font = B(30);
      g.fillText('SAVE THE MUNI', 10, 34, 130);
      g.strokeStyle = '#3a4a78';
      g.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.moveTo(12, 58 + i * 18);
        for (let k = 1; k < 8; k++) g.lineTo(12 + k * (9 + r() * 7), 58 + i * 18 + (r() - 0.5) * 11);
        g.stroke();
      }
      g.fillStyle = 'rgba(240, 220, 150, 0.8)';
      g.fillRect(52, -12, 46, 24);
      g.restore();
    }
    if (ch >= 3) {
      g.save();
      g.translate(700, 560);
      g.rotate(-0.2);
      g.strokeStyle = g.fillStyle = '#c1281f';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(0, 0, 66, 0, 7);
      g.stroke();
      g.textAlign = 'center';
      g.font = F(92);
      g.fillText('A', 0, 32);
      g.restore();
    }
    if (ch >= 4) {
      g.fillStyle = '#fff36b';
      g.fillRect(210, 200, 420, 300);
      g.fillStyle = '#26406f';
      g.textAlign = 'center';
      g.font = F(62);
      g.fillText(ch === 4 ? 'YOU AND ME' : 'COUNCIL', 420, 282, 390);
      g.fillText(ch === 4 ? 'NINE HOLES' : 'MEETS TODAY', 420, 356, 390);
      g.font = B(50);
      g.fillText(ch === 4 ? 'Mulligan. Bring a towel. Chip' : 'Bring a chair', 420, 436, 390);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Works {
  constructor(world, course, moon) {
    this.w = world;
    this.c = course;
    this.moon = moon;
    this.taken = [];
    this.on = 0;
    this.sparks = [];
    this.t = 0;
    const q = course.holes[0], a = Math.atan2(q.tee[0] - q.cart[0], q.tee[1] - q.cart[1]), n = (q.tee[0] - q.cart[0]) * Math.cos(a) - (q.tee[1] - q.cart[1]) * Math.sin(a) < 0 ? -1 : 1;
    // where you are standing when a round begins: beside the bags, with the cart on the other hand (getOut in main.js)
    const L = [[1.45 * n, -1.3], [-1.45 * n, -1.3]].map(([d, f]) => ({ x: q.cart[0] + Math.cos(a) * d + Math.sin(a) * f, z: q.cart[1] - Math.sin(a) * d + Math.cos(a) * f, d }));
    this.from = L.find((p) => course.dist(p.x, p.z, 3) > 0.8 && !course.treesNear(p.x, p.z).some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.tr + 0.4)) || L[0];
    this.hand = Math.sign(this.from.d);
    const f = world.furniture || {};
    for (const k of ['bench', 'wash', 'bin', 'signs']) (f[k] || []).forEach((p) => this.taken.push([p[0], p[1], 1.4]));
    this.taken.push([q.cart[0], q.cart[1], 1.4]);
    for (const [k, x, z, z0] of course.data.small) if (k !== 'grass' && Math.hypot(x - q.tee[0], z - q.tee[1]) < 60) this.taken.push([x, z, (k === 'rock' ? 0.8 : 1.2) * z0]);
    this.spots = {};
  }
  // open, level, dry ground near the first tee, and never where a ball is about to go
  open(r, near, far, spread, wide = 0, beach = false) {
    const c = this.c, q = c.holes[0], [tx, tz] = q.tee, to = c.target(q, tx, tz, 150), hx = to.x - tx, hz = to.z - tz, hl = Math.hypot(hx, hz) || 1, F0 = this.from, base = Math.atan2(tx - F0.x, tz - F0.z);
    let best = null, low = 1e9;
    for (let d = near; d <= far; d += 1) for (let o = -spread; o <= spread; o += 0.09) {
      const x = F0.x + Math.sin(base + o) * d, z = F0.z + Math.cos(base + o) * d, u = ((x - tx) * hx + (z - tz) * hz) / hl, v = Math.abs((x - tx) * hz - (z - tz) * hx) / hl;
      if (u > -2 && v < 7 + wide + Math.max(0, u) * 0.35) continue;
      if (Math.hypot(x - tx, z - tz) < 5 + r) continue;
      let bad = false;
      for (let i = 0; i < 12 && !bad; i++) {
        const b = (i * Math.PI) / 6, X = x + Math.cos(b) * r, Z = z + Math.sin(b) * r, s = c.surfaceAt(X, Z);
        bad = s === S.PATH || s === S.TEE || s === S.WATER || (s === S.SAND && !beach) || s === S.GREEN || s === S.FRINGE || !c.inBounds(X, Z, 3) || Math.abs(c.heightAt(X, Z) - c.heightAt(x, z)) > (beach ? 0.36 : 0.16) * r + 0.1;
      }
      if (bad || c.surfaceAt(x, z) === S.PATH || c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + r + 0.6) || this.taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r)) continue;
      // what stands between you and it: the cart, a bin, a bench. And the side the cart is not on is the clear one
      const hid = this.taken.some((t) => { const p = (t[0] - F0.x) * Math.sin(base + o) + (t[1] - F0.z) * Math.cos(base + o); return p > 0.5 && p < d && Math.abs((t[0] - F0.x) * Math.cos(base + o) - (t[1] - F0.z) * Math.sin(base + o)) < 0.7 + r; });
      const k = Math.abs(o) * 15 + Math.abs(d - (near + far) / 2) * 0.35 + (hid ? 14 : 0) + (o * this.hand < 0 ? 5 : 0);
      if (k < low) [low, best] = [k, { x, z }];
    }
    // at the Lagoon there is nothing but beach, and it slopes
    if (!best && !beach) return this.open(r, near - 1, far + 4, spread + 1.3, wide, true);
    if (best) this.taken.push([best.x, best.z, r + 0.8]);
    return best;
  }
  // people and carts go round it. The ball does not know it is there, so nobody's record depends on the flowers
  solid(x, z, tr) {
    const G = this.c.grid, k = Math.floor(x / 14) * 4096 + Math.floor(z / 14);
    if (!G.has(k)) G.set(k, []);
    G.get(k).push({ sp: 'thing', x, z, y: 0, s: 1, rot: 0, tint: 1, h: 0, cy: -999, r: 0.01, rv: 0.01, tr });
  }
  add(o, x, z, y = 0) {
    o.position.set(x, this.c.heightAt(x, z) + y, z);
    o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = !m.userData.flat; });
    this.w.scene.add(o);
    return o;
  }

  // ---------- the sign ----------
  sign(ch, o) {
    const key = `${ch}|${(o && o.by) || ''}`;
    if (this.signKey === key) return;
    this.signKey = key;
    if (!this.board) {
      const at = this.open(1.6, 8, 19, 0.8);
      if (!at) return;
      const g = new THREE.Group(), wood = std('#8a6a48', 0.85), post = new THREE.BoxGeometry(0.13, 3.7, 0.13);
      for (const x of [-1.3, 1.3]) {
        const p = new THREE.Mesh(post, wood);
        p.position.set(x, 1.15, -0.06);
        g.add(p);
      }
      this.face = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.9375, 0.05), [0, 1, 2, 3].map(() => std('#d8d2c4', 0.7)).concat([std('#d6d6d6', 0.95), std('#b9b2a2', 0.8)]));
      this.face.position.y = 2.15;
      g.add(this.face);
      g.rotation.y = Math.atan2(this.from.x - at.x, this.from.z - at.z);
      this.board = this.add(g, at.x, at.z);
      this.taken.push([at.x, at.z, 6]);
      const A = g.rotation.y;
      for (const u of [-1.3, 1.3]) this.solid(at.x + Math.cos(A) * u, at.z - Math.sin(A) * u, 0.12);
    }
    const m = this.face.material[4];
    if (m.map) m.map.dispose();
    m.map = paintSign(ch, o);
    m.needsUpdate = true;
    // somebody has been at it
    this.face.rotation.z = ch > 0 && ch < 6 ? -0.055 : 0;
  }

  // ---------- what the pot has bought ----------
  build(n) {
    while (this.on < n) [this.boxes, this.flags, this.lights, this.fountain][this.on++]?.call(this);
  }
  boxes() {
    const c = this.c, L = [], r = makeRng(77);
    for (const h of c.holes) {
      const a = (h.heading * Math.PI) / 180, f = [Math.sin(a), -Math.cos(a)], s = [Math.cos(a), Math.sin(a)];
      let n = 0;
      for (const [u, v] of [[-3.6, -3.4], [3.6, -3.4], [-4.4, -1], [4.4, -1], [-5, -4], [5, -4]]) {
        const x = h.tee[0] + s[0] * u + f[0] * v, z = h.tee[1] + s[1] * u + f[1] * v;
        if (n > 1 || [[0.9, 0], [-0.9, 0], [0, 0.4], [0, -0.4], [0, 0]].some(([p, q]) => [S.PATH, S.WATER, S.SAND].includes(c.surfaceAt(x + s[0] * p + f[0] * q, z + s[1] * p + f[1] * q))) || c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + 1) || this.taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + 0.4)) continue;
        L.push([x, c.heightAt(x, z), z, -a]);
        (this.spots.boxes || (this.spots.boxes = [])).push([x, z]);
        this.taken.push([x, z, 0.9]);
        this.solid(x, z, 0.5);
        n++;
      }
    }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), inst = (geo, mat, list) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([p, q, s, col], i) => { im.setMatrixAt(i, M.compose(p, q, s)); if (col) im.setColorAt(i, col); });
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      this.w.scene.add(im);
      return im;
    };
    const one = V(1, 1, 1), leaf = [], bloom = [], box = [], cols = ['#f04a6a', '#ffd21f', '#ffffff', '#c86adf', '#ff7a3d'].map((q) => new THREE.Color(q));
    for (const [x, y, z, a] of L) {
      const q = new THREE.Quaternion().setFromAxisAngle(Y, a), put = (u, h, v) => V(u, h, v).applyQuaternion(q).add(V(x, y, z));
      box.push([put(0, 0.15, 0), q.clone(), one]);
      for (let i = 0; i < 5; i++) leaf.push([put(-0.48 + i * 0.24, 0.34, (r() - 0.5) * 0.06), new THREE.Quaternion().setFromAxisAngle(Y, r() * 6), V(0.19 + r() * 0.05, 0.13 + r() * 0.05, 0.17)]);
      const two = [cols[Math.floor(r() * 5)], cols[Math.floor(r() * 5)]];
      for (let i = 0; i < 26; i++) {
        const u = (r() - 0.5) * 1.12, v = (r() - 0.5) * 0.3, k = 0.032 + r() * 0.018;
        bloom.push([put(u, 0.42 + r() * 0.1 - Math.abs(v) * 0.25, v), Q.setFromAxisAngle(V(1, 0, 0), r()).clone(), V(k, k * 0.7, k), two[i % 2]]);
      }
    }
    inst(new THREE.BoxGeometry(1.25, 0.34, 0.42), std('#a8764a', 0.8), box);
    inst(new THREE.IcosahedronGeometry(1, 1), std('#3f6f33', 0.95), leaf);
    inst(new THREE.IcosahedronGeometry(1, 0), std('#ffffff', 0.7), bloom);
  }
  flags() {
    const c = document.createElement('canvas');
    [c.width, c.height] = [248, 168];
    const g = c.getContext('2d');
    g.fillStyle = '#c5281f';
    g.fillRect(0, 0, 248, 168);
    g.fillStyle = '#f8edd0';
    g.fillRect(0, 0, 34, 168);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const R = i % 2 ? 22 : 54, a = (i * Math.PI) / 5 - Math.PI / 2;
      g.lineTo(140 + Math.cos(a) * R, 88 + Math.sin(a) * R);
    }
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: 0x1c0302 });
    (this.w.pinFlags || []).forEach((f) => { const q = f.getObjectByName('cloth'); if (q) q.material = m; });
  }
  lights() {
    const c = this.c, q = c.holes[0], a = (q.heading * Math.PI) / 180, f = [Math.sin(a), -Math.cos(a)], s = [Math.cos(a), Math.sin(a)], at = (u, v) => ({ x: q.tee[0] + s[0] * u + f[0] * v, z: q.tee[1] + s[1] * u + f[1] * v });
    // four poles round the back of the tee, clear of the path and of anybody's backswing
    const P = [[-1, 2.5], [-1, -5.5], [1, -5.5], [1, 2.5]].map(([k, v]) => {
      for (const u of [5.6, 6.4, 7.2, 8, 9, 4.9]) {
        const p = at(k * u, v), sf = c.surfaceAt(p.x, p.z);
        if (![S.PATH, S.WATER, S.SAND, S.TEE].includes(sf) && !c.treesNear(p.x, p.z).some((t) => Math.hypot(t.x - p.x, t.z - p.z) < t.tr + 0.5) && !this.taken.some((t) => Math.hypot(t[0] - p.x, t[1] - p.z) < t[2] * 0.6)) return V(p.x, c.heightAt(p.x, p.z) + 3.5, p.z);
      }
      return null;
    }).filter(Boolean);
    if (P.length < 2) return;
    const pole = std('#3a2f26', 0.7), dots = [];
    P.forEach((p) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 3.7, 8), pole);
      this.add(m, p.x, p.z, 1.75);
    });
    for (let i = 0; i < P.length - (P.length > 2 ? 1 : 1); i++) {
      const A = P[i], Z = P[i + 1], mid = A.clone().add(Z).multiplyScalar(0.5), L = A.distanceTo(Z);
      mid.y -= L * 0.11;
      const k = new THREE.QuadraticBezierCurve3(A, mid, Z), w = new THREE.Mesh(new THREE.TubeGeometry(k, 20, 0.008, 4), pole);
      w.userData.flat = true;
      this.w.scene.add(w);
      const n = Math.max(6, Math.round(L / 0.62));
      for (let j = 1; j < n; j++) dots.push(k.getPoint(j / n));
    }
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.75, 0.8) }), dots.length), M = new THREE.Matrix4();
    dots.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p.x, p.y - 0.07, p.z)));
    im.computeBoundingSphere();
    this.w.scene.add(im);
  }
  fountain() {
    const at = this.open(1.7, 9, 24, 1.5, 2);
    if (!at) return;
    const g = new THREE.Group(), stone = std('#cfc6b2', 0.9), lathe = (pts) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40), stone);
    g.add(lathe([[1.5, -0.8], [1.5, 0], [1.56, 0.06], [1.46, 0.12], [1.42, 0.4], [1.54, 0.46], [1.54, 0.54], [1.36, 0.54], [1.3, 0.44], [1.28, 0.2], [0, 0.2]]), lathe([[0.3, 0.2], [0.2, 0.34], [0.13, 0.6], [0.16, 1.0], [0.24, 1.1], [0.62, 1.22], [0.68, 1.32], [0.6, 1.33], [0.5, 1.27], [0, 1.24]]), lathe([[0.1, 1.24], [0.07, 1.5], [0.12, 1.62], [0.3, 1.7], [0.32, 1.76], [0, 1.72]]));
    const wet = new THREE.MeshStandardMaterial({ color: '#7fb4c4', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, envMap: this.w.env, envMapIntensity: 1 });
    for (const [r, y] of [[1.33, 0.43], [0.56, 1.3]]) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), wet);
      m.position.y = y;
      m.userData.flat = true;
      g.add(m);
    }
    this.add(g, at.x, at.z, -0.04);
    this.spots.fountain = at;
    this.solid(at.x, at.z, 1.6);
    // drops on their way down, over and over
    const n = 420, P = new Float32Array(n * 3), D = [];
    const r = makeRng(9);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, k = i % 7 === 0 ? 0 : i % 3 ? 1 : 2;
      D.push([a, r(), k, r()]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(0.9, 1, 1.05), size: 0.035, transparent: true, opacity: 0.7, depthWrite: false }));
    m.frustumCulled = false;
    m.position.copy(g.position);
    this.w.scene.add(m);
    this.jet = { m, P, D, at, G: this.moon ? 1.6 : 9.8 };
  }

  // ---------- fireworks ----------
  fire(x, z, n = 5) {
    const y = this.c.heightAt(x, z);
    for (let i = 0; i < n; i++) this.sparks.push({ t: -i * 0.55 - Math.random() * 0.2, x: x + (Math.random() - 0.5) * 46, z: z + (Math.random() - 0.5) * 46, y: y + 24 + Math.random() * 16, y0: y, col: [[2.6, 0.7, 0.4], [2.4, 2.1, 0.5], [0.6, 1.9, 2.6], [2.3, 0.7, 2.2], [1.1, 2.5, 0.6]][Math.floor(Math.random() * 5)] });
  }
  burst(q) {
    const n = 130, geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3);
    q.v = Array.from({ length: n }, () => {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), k = 9 + Math.random() * 3.4;
      return [s * Math.cos(a) * k, u * k, s * Math.sin(a) * k];
    });
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    q.m = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(...q.col), size: 0.6, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    q.m.position.set(q.x, q.y, q.z);
    q.m.frustumCulled = false;
    this.w.scene.add(q.m);
    if (this.boom) this.boom(q);
  }
  step(dt, cam) {
    this.t += dt;
    const J = this.jet;
    if (J && Math.hypot(cam.x - J.at.x, cam.z - J.at.z) < 60) {
      const p = J.P;
      J.D.forEach(([a, o, k, e], i) => {
        // straight up out of the top, over the lip of the bowls, and down
        const [r0, y0, vx, vy, life] = k === 0 ? [0.02, 1.76, 0.22 + e * 0.12, 2.3, 0.62] : k === 1 ? [0.66, 1.32, 0.34 + e * 0.1, 0.15, 0.44] : [0.31, 1.75, 0.3 + e * 0.12, 0.2, 0.34], q = J.G < 5 ? 2.4 : 1, t = ((this.t / (life * q) + o) % 1) * life * q, R = r0 + (vx / q) * t;
        p[i * 3] = Math.cos(a) * R;
        p[i * 3 + 1] = Math.max(0.42, y0 + (vy / q) * t - 0.5 * J.G * t * t);
        p[i * 3 + 2] = Math.sin(a) * R;
      });
      J.m.geometry.attributes.position.needsUpdate = true;
    }
    this.sparks = this.sparks.filter((q) => {
      q.t += dt;
      if (q.t < 0) return true;
      if (!q.m) this.burst(q);
      const p = q.m.geometry.attributes.position, k = (1 - Math.exp(-1.7 * q.t)) / 1.7;
      q.v.forEach((v, i) => p.setXYZ(i, v[0] * k, v[1] * k - 1.5 * q.t * q.t, v[2] * k));
      p.needsUpdate = true;
      q.m.material.opacity = Math.max(0, 1 - (q.t / 2.3) ** 2.2);
      if (q.t < 2.3) return true;
      q.m.removeFromParent();
      q.m.geometry.dispose();
      q.m.material.dispose();
      return false;
    });
  }
}
