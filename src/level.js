// Ten levels at every course, sixty in all. A little better each time, and something to show for it. All of it goes when you retire.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { COURSES } from './course.js';

export const TOP = 10, MOST = COURSES.length * TOP;
export const need = (n) => 60 + 20 * n; // to get from level n to the next. Twelve to fifteen good rounds for all ten
// what each course opens, and when
export const PERKS = {
  mulligan: { 3: ['lime', 'Lime tracer', 'Your ball draws a line through the air.'], 6: ['off', 'House discount', '10% off in both shops.'], 10: ['sun', 'Golden hour tracer', 'Gold, pink and purple, like the sky over the first tee.'] },
  coyote: { 3: ['candy', 'Candy finish', 'A deep shine for the cart.'], 6: ['howl', 'Coyote howl', 'A horn that carries.'], 10: ['fire', 'Fire tracer', 'Your ball leaves on fire.'] },
  harbor: { 3: ['fog', 'Foghorn', 'A horn they can hear across the bay.'], 6: ['waves', 'Wave paint', 'A paint job for the cart.'], 10: ['sea', 'Sea spray tracer', 'White water all the way down.'] },
  quarry: { 3: ['blast', 'Blasting horn', 'Two hoots and a bang.'], 6: ['copper', 'Raw copper', 'A finish straight out of the rock.'], 10: ['spin', 'Extra spin', 'One more mid-air spin on every shot, everywhere.'] },
  lagoon: { 3: ['duck', 'Duck call', 'A horn the ducks answer.'], 6: ['zebra', 'Zebra paint', 'A paint job for the cart.'], 10: ['rain', 'Rainbow tracer', 'Every color, every shot.'] },
  moon: { 3: ['ufo', 'Saucer horn', 'They come in peace.'], 6: ['stars', 'Starfield paint', 'A paint job for the cart.'], 10: ['moon', 'Moon dust tracer', 'Silver dust that hangs in the air.'] },
};
for (const c in PERKS) Object.assign(PERKS[c], {
  2: [`notes_${c}`, 'Hole notes', 'What is out there, and how far. On your watch when you raise it.'],
  5: [`pins_${c}`, 'Pin sheet', 'Today\u2019s pins, and how much green is around each one.'],
  8: [`tips_${c}`, 'A word from the regulars', 'How the people who play here every week play it.'],
});
export const GOLD = ['gold', 'Gold ball', 'Solid gold. Flies like any other ball, looks nothing like one.'];
export const TRACERS = [['lime', 'Lime'], ['sun', 'Golden hour'], ['fire', 'Fire'], ['sea', 'Sea spray'], ['rain', 'Rainbow'], ['moon', 'Moon dust']];
export const shortOf = (id) => ({ mulligan: 'Mulligan', coyote: 'Coyote', harbor: 'Harbor', quarry: 'Quarry', lagoon: 'Lagoon', moon: 'Moon' })[id];
const WHERE = {};
for (const c in PERKS) for (const n in PERKS[c]) WHERE[PERKS[c][n][0]] = [c, +n];
export const whereOf = (key) => (WHERE[key] ? `${shortOf(WHERE[key][0])} ${WHERE[key][1]}` : `Level ${MOST}`);
// golfers from the days of ten levels keep whatever they had opened
const OLD = { lime: 2, candy: 3, off: 4, fire: 5, duck: 6, spin: 7, zebra: 8, rain: 9, gold: 10 };

export const Levels = {
  get lv() {
    const g = this.g;
    if (!g) return { pts: 0, c: { mulligan: { n: 1, xp: 0 } } };
    const o = g.lv;
    if (!o) g.lv = { pts: 0, c: { mulligan: { n: 1, xp: 0 } } };
    else if (!o.c) g.lv = { pts: o.pts || 0, had: o.n, c: { mulligan: { n: o.n, xp: o.n >= TOP ? 0 : Math.min(o.xp || 0, need(o.n) - 1) } } };
    return g.lv;
  },
  levelAt(id) {
    const q = this.lv.c[id];
    return q ? q.n : 0;
  },
  get level() {
    return Object.values(this.lv.c).reduce((a, q) => a + q.n, 0);
  },
  opened(key) {
    const L = this.lv, w = WHERE[key];
    return (OLD[key] && (L.had || 0) >= OLD[key]) || (w ? this.levelAt(w[0]) >= w[1] : this.level >= MOST);
  },
  // parts is [[why, how much]], earned at one course
  gain(parts, id) {
    const L = this.lv, q = L.c[id] || (L.c[id] = { n: 0, xp: 0 }), xp = parts.reduce((a, p) => a + p[1], 0), up = { id, ups: [], open: [], xp: 0, parts: [], pts: 0, was: this.level };
    if (q.n >= TOP) return { ...up, full: true };
    q.xp += xp;
    while (q.n < TOP && q.xp >= need(q.n)) {
      q.xp -= need(q.n);
      const p = PERKS[id] && PERKS[id][q.n + 1], had = p && this.opened(p[0]);
      q.n++;
      up.ups.push(q.n);
      // a stat point every second level, wherever you earned it
      if (this.level % 2 === 0) {
        L.pts++;
        up.pts++;
      }
      if (p && !had) {
        up.open.push(p);
        if (TRACERS.some((t) => t[0] === p[0]) && this.g.tracer !== 'off') this.g.tracer = p[0];
      }
    }
    if (q.n >= TOP) q.xp = 0;
    if (up.ups.length && this.level >= MOST) {
      up.open.push(GOLD);
      this.g.goldBall = 1;
    }
    this.save();
    return { ...up, xp, parts };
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
    return Math.round(n * (this.opened('off') ? 0.9 : 1) * (this.has('cheap') ? 0.9 : 1) * (this.has('spender') ? 1.15 : 1));
  },
  // what stays up after a golfer hangs it up
  plaque() {
    const g = this.g;
    return { name: g.name, rounds: g.rounds, best: g.best, hcp: this.handicap, step: this.rung, won: g.won, skill: g.skill, level: this.level, at: Date.now(), c: Object.fromEntries(Object.entries(this.lv.c).map(([k, q]) => [k, q.n])), look: { ...g.look } };
  },
};
// the line a ball leaves in the air
const MAX = 260;
const grain = (i, k) => { const v = Math.sin(Math.floor(i / k) * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); };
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
      const l = Math.hypot(sx, sy, sz) || 1, far = Math.hypot(cx, cy, cz), t = i / n, w = Math.max(0.012, far * px) * (kind === 'moon' ? (0.7 + 0.9 * (1 - t)) * (0.5 + grain(i + s, 1)) : kind === 'sea' ? (0.35 + 0.75 * t) * (0.6 + 0.7 * grain(i + s, 2)) : 0.25 + 0.75 * t) / l;
      sx *= w;
      sy *= w;
      sz *= w;
      P.set([p[0] + sx, p[1] + sy, p[2] + sz, p[0] - sx, p[1] - sy, p[2] - sz], i * 6);
      const c = this.c;
      if (kind === 'lime') c.setRGB(0.95, 1.5, 0.02);
      else if (kind === 'fire') c.setRGB(1.9, 0.12 + 0.95 * t * t, 0.02 + 0.2 * t ** 6);
      else if (kind === 'sun') {
        const a = clamp(t / 0.6, 0, 1), b = clamp((t - 0.6) / 0.35, 0, 1);
        c.setRGB(lerp(lerp(0.42, 1.35, a), 1.8, b), lerp(lerp(0.03, 0.1, a), 0.72, b), lerp(lerp(1.0, 0.42, a), 0.02, b));
      }
      else if (kind === 'sea') c.setRGB(...(grain(i + s, 3) > 0.42 ? [1.35, 1.5, 1.6] : [0.05, 0.85, 1.25]));
      else if (kind === 'moon') c.setRGB(1.15, 1.17, 1.28).multiplyScalar(0.45 + 1.1 * grain(i + s, 1));
      else c.setHSL((t * 1.6 + 0.02) % 1, 1, 0.5).multiplyScalar(1.5);
      const e = (kind === 'moon' ? 0.35 + 0.65 * grain(i + s, 1) : 1) * Math.min(fade, 1) * clamp(0.25 + t, 0, 1) * clamp(i / 3, 0, 1);
      for (let k = 0; k < 2; k++) C.set([c.r, c.g, c.b, Math.min(1, e)], (i * 2 + k) * 4);
    }
    this.geo.setDrawRange(0, n * 6);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
  hide() {
    this.mesh.visible = false;
  }
}
