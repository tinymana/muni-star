// Ten levels. A little better each time, and something to show for it. All of it goes when you retire.
import * as THREE from 'three';
import { clamp } from './util.js';

export const TOP = 10, POINTS_EACH = 2;
export const need = (n) => 150 + 75 * (n - 1); // to get from level n to the next
export const UNLOCK = {
  2: ['Lime tracer', 'Your ball draws a line through the air.'],
  3: ['Candy paint', 'A deep finish for the cart. Free in the cart shop.'],
  4: ['House discount', '10% off in both shops.'],
  5: ['Fire tracer', 'Your ball leaves on fire.'],
  6: ['Duck call', 'A new horn for the cart.'],
  7: ['Extra spin', 'One more mid-air spin on every shot.'],
  8: ['Zebra paint', 'A new paint job for the cart.'],
  9: ['Rainbow tracer', 'Every color, every shot.'],
  10: ['Gold ball', 'Solid gold. Flies like any other ball, looks nothing like one.'],
};
export const TRACERS = [['off', 'Off', 1], ['lime', 'Lime', 2], ['fire', 'Fire', 5], ['rain', 'Rainbow', 9]];

export const Levels = {
  get lv() {
    const g = this.g;
    if (!g) return { n: 1, xp: 0, pts: 0 };
    return g.lv || (g.lv = { n: 1, xp: 0, pts: 0 });
  },
  get level() {
    return this.lv.n;
  },
  // parts is [[why, how much]]
  gain(parts) {
    const L = this.lv, from = L.n, xp = parts.reduce((a, q) => a + q[1], 0), ups = [];
    if (L.n >= TOP) return { xp: 0, from, ups, parts: [] };
    L.xp += xp;
    while (L.n < TOP && L.xp >= need(L.n)) {
      L.xp -= need(L.n);
      L.n++;
      L.pts += POINTS_EACH;
      ups.push(L.n);
      if (L.n === 2) this.g.tracer = 'lime';
      if (L.n === 5 && this.g.tracer !== 'off') this.g.tracer = 'fire';
    }
    if (L.n >= TOP) L.xp = 0;
    this.save();
    return { xp, from, ups, parts };
  },
  spend(k) {
    const L = this.lv, d = this.g.dna;
    if (!L.pts || d[k] >= 99) return false;
    d[k]++;
    L.pts--;
    this.save();
    return true;
  },
  // what something costs you today
  price(n) {
    return this.level >= 4 ? Math.round(n * 0.9) : n;
  },
};

// the line a ball leaves in the air
const MAX = 260;
export class Tracer {
  constructor(scene) {
    const g = (this.geo = new THREE.BufferGeometry()), I = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 8), 4));
    for (let i = 0; i < MAX - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 5;
    this.c = new THREE.Color();
    scene.add(this.mesh);
  }
  // path is a list of points, end is where the ball is now, age how long since it stopped mattering
  draw(kind, path, end, cam, fade = 1) {
    const n = Math.min(path.length, MAX - 1), P = this.geo.attributes.position.array, C = this.geo.attributes.color.array, s = path.length - n;
    this.mesh.visible = n > 2 && fade > 0;
    if (!this.mesh.visible) return;
    const at = (i) => (i >= n ? end : path[s + i]), px = Math.tan((cam.fov * Math.PI) / 360) * 0.0052;
    for (let i = 0; i <= n; i++) {
      const p = at(i), a = at(Math.max(0, i - 1)), b = at(Math.min(n, i + 1)), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], cx = cam.position.x - p[0], cy = cam.position.y - p[1], cz = cam.position.z - p[2];
      let sx = dy * cz - dz * cy, sy = dz * cx - dx * cz, sz = dx * cy - dy * cx;
      const l = Math.hypot(sx, sy, sz) || 1, far = Math.hypot(cx, cy, cz), t = i / n, w = Math.max(0.012, far * px) * (0.25 + 0.75 * t) / l;
      sx *= w;
      sy *= w;
      sz *= w;
      P.set([p[0] + sx, p[1] + sy, p[2] + sz, p[0] - sx, p[1] - sy, p[2] - sz], i * 6);
      const c = this.c;
      if (kind === 'lime') c.setRGB(0.95, 1.5, 0.02);
      else if (kind === 'fire') c.setRGB(1.9, 0.12 + 0.95 * t * t, 0.02 + 0.2 * t ** 6);
      else c.setHSL((t * 1.6 + 0.02) % 1, 1, 0.5).multiplyScalar(1.5);
      const e = Math.min(fade, 1) * clamp(0.25 + t, 0, 1) * clamp(i / 3, 0, 1);
      for (let k = 0; k < 2; k++) C.set([c.r, c.g, c.b, Math.min(1, e)], (i * 2 + k) * 4);
    }
    this.geo.setDrawRange(0, n * 6);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
  hide() {
    this.mesh.visible = false;
  }
}
