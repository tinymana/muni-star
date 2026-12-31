// A dog. Built like the other animals, out of rings along a spine, then painted, then given fur: thin shells of the same shape, each one
// a little further out, with everything between the hairs thrown away. Every one of them is a mutt, and no two are alike.
import * as THREE from 'three';
import { loft } from './beasts.js';
import { makeRng, clamp, lerp, LITE } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c), hyp = Math.hypot, ease = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DARK = ['#241d1a', '#33251c', '#4a2f1f', '#5b3a24', '#2b2b30'], GOLD = ['#b0713a', '#c48a48', '#d6a35c', '#9c5428', '#caa06a'], PALE = ['#efe3cd', '#f5eee2', '#e6d3b0'], GREY = ['#83838a', '#6b6e76', '#9a968f'];
export const COLLARS = ['#c5281f', '#1f5fa8', '#2a9d4e', '#f2c230', '#8a3fa8', '#ff7a2f', '#1c1c20'];

// ---------- who he is ----------
export function rollDog(seed) {
  const r = makeRng(seed || 1), one = (L) => L[Math.floor(r() * L.length)], odds = (L) => { let x = r() * L.reduce((a, q) => a + q[1], 0); return L.find((q) => (x -= q[1]) < 0)[0]; };
  for (let i = 0; i < 5; i++) r();
  const d = { seed, coat: odds([['patch', 26], ['saddle', 18], ['plain', 14], ['tux', 14], ['points', 11], ['spots', 6], ['merle', 6], ['brindle', 5]]), ears: odds([['flop', 38], ['half', 26], ['odd', 20], ['prick', 16]]), tail: odds([['curl', 34], ['plume', 34], ['whip', 22], ['stub', 10]]), fur: odds([['short', 36], ['soft', 36], ['scruff', 28]]) };
  d.size = 0.88 + r() * 0.26;
  d.legs = r() < 0.2 ? 0.62 : 0.94 + r() * 0.1;
  d.snout = 0.84 + r() * 0.3;
  d.dark = one(DARK);
  d.gold = one(GOLD);
  d.pale = one(PALE);
  d.grey = one(GREY);
  d.main = d.coat === 'patch' ? one([d.gold, d.dark, d.grey, d.gold]) : one([d.gold, d.gold, d.dark, d.pale, d.grey]);
  d.eye = r() < 0.5 ? 1 : -1; // the side with the patch
  d.blue = r() < 0.09;
  d.nose = r() < 0.12 ? '#6b4038' : '#16110f';
  d.n = [r() * 40, r() * 40, r() * 40];
  return d;
}
// what kind of dog that is, as far as anybody can tell
export const looksLike = (d) => {
  const a = d.legs < 0.8 ? 'corgi' : d.ears === 'prick' ? 'shepherd' : d.fur === 'scruff' ? 'terrier' : d.coat === 'spots' ? 'dalmatian' : d.ears === 'flop' ? 'hound' : 'collie', b = { patch: 'sofa cushion', saddle: 'toast', plain: 'bath mat', tux: 'waiter', points: 'doorman', spots: 'domino', merle: 'rain cloud', brindle: 'tiger' }[d.coat];
  return `Part ${a}, part ${b}`;
};

// ---------- paint ----------
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// p is where it is on a dog standing still, part is what it belongs to: body, head, muzzle, ear, front, back or tail
function painter(d) {
  const main = C(d.main), dark = C(d.dark), gold = C(d.gold), pale = C(d.pale), grey = C(d.grey), [a, b, c] = d.n, n = (p, s) => noise(p.x * s + a, p.y * s + b, p.z * s + c), mix = (x, y, k) => x.clone().lerp(y, clamp(k, 0, 1));
  const belly = (p) => step(0.36, 0.28, p.y + (n(p, 14) - 0.5) * 0.05), blaze = (p, part) => (part === 'head' || part === 'muzzle' ? step(0.021, 0.012, Math.abs(p.x) + (n(p, 30) - 0.5) * 0.012) : 0), sock = (p, h) => step(h, h - 0.03, p.y + (n(p, 30) - 0.5) * 0.03);
  return (p, part) => {
    const face = part === 'head' || part === 'muzzle' || part === 'ear', leg = part === 'front' || part === 'back', side = Math.sign(p.x) || 1;
    if (d.coat === 'patch') {
      let k = step(0.5, 0.56, n(p, 5.2) + (n(p, 24) - 0.5) * 0.1 + (part === 'body' && p.y > 0.42 ? 0.05 : -0.05));
      if (part === 'ear') k = side === d.eye || n({ x: 0, y: 0, z: 0 }, 1) > 0.5 ? 1 : 0;
      if (part === 'head') k = side === d.eye && Math.abs(p.x) > 0.012 + (n(p, 30) - 0.5) * 0.012 ? 1 : 0;
      if (part === 'muzzle' || leg) k *= 0;
      if (leg && p.y > 0.24) k = step(0.52, 0.58, n(p, 5.2));
      return mix(pale, main, k);
    }
    if (d.coat === 'saddle') {
      const top = part === 'body' ? step(0.43, 0.49, p.y + (n(p, 12) - 0.5) * 0.07) : part === 'tail' ? step(0.42, 0.6, n(p, 9)) : part === 'ear' ? 0.85 : part === 'muzzle' ? step(0.4, 0.7, n(p, 18)) * 0.5 + 0.35 : part === 'head' ? step(0.03, 0.055, p.y - 0.665 + 0.03) * 0.3 : 0;
      return mix(mix(gold, pale, Math.max(belly(p) * 0.7, leg ? sock(p, 0.14) * 0.6 : 0)), dark, top);
    }
    if (d.coat === 'tux') {
      const chest = part === 'body' ? step(0.16, 0.24, p.z) * step(0.47, 0.41, p.y + Math.abs(p.x) * 0.5) : 0, w = Math.max(chest, belly(p) * 0.6, leg ? sock(p, 0.11) : 0, part === 'muzzle' ? 0.95 : blaze(p, part), part === 'tail' && p.z < -0.55 ? 1 : 0);
      return mix(d.main === d.pale ? dark : dark, pale, w);
    }
    if (d.coat === 'points') {
      const dot = part === 'head' ? step(0.017, 0.01, hyp(Math.abs(p.x) - 0.033, (p.y - 0.735) * 1.2, (p.z - 0.445) * 0.3)) : 0, w = Math.max(dot, part === 'muzzle' ? step(0.012, 0.026, Math.abs(p.x) + (0.67 - p.y) * 0.4) : 0, leg ? sock(p, 0.2) : 0, part === 'body' ? step(0.2, 0.26, p.z) * step(0.45, 0.4, p.y) * step(0.018, 0.04, Math.abs(p.x)) : 0);
      return mix(dark, gold, w);
    }
    if (d.coat === 'spots') return mix(pale, dark, part === 'ear' ? 0.9 : step(0.655, 0.7, n(p, 21)) * (part === 'muzzle' ? 0.4 : 1));
    if (d.coat === 'merle') return mix(mix(grey, pale, Math.max(belly(p) * 0.8, leg ? sock(p, 0.13) : 0, part === 'muzzle' ? 0.85 : blaze(p, part), part === 'body' ? step(0.19, 0.25, p.z) * step(0.47, 0.41, p.y) : 0)), dark, step(0.58, 0.66, n(p, 13)) * (part === 'muzzle' ? 0 : 0.85) + (part === 'ear' ? 0.5 : 0));
    if (d.coat === 'brindle') return mix(mix(gold, dark, step(0.45, 0.62, 0.5 + 0.5 * Math.sin(p.z * 95 + p.y * 40 + n(p, 9) * 11)) * (part === 'muzzle' ? 0 : 0.85)), part === 'muzzle' ? dark : pale, part === 'muzzle' ? 0.6 : Math.max(belly(p) * 0.4, part === 'body' ? step(0.22, 0.27, p.z) * step(0.44, 0.39, p.y) : 0));
    // plain, which nothing ever quite is
    return mix(mix(main, pale, Math.max(belly(p) * 0.45, part === 'muzzle' ? 0.35 : 0, leg ? sock(p, 0.09) * 0.4 : 0)), dark, part === 'ear' ? 0.28 : face ? 0 : step(0.5, 0.75, n(p, 6)) * 0.12);
  };
}

// ---------- fur ----------
const SHELLS = 9;
function furry(env, len) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMap: env, envMapIntensity: 0.32, side: THREE.FrontSide });
  m.userData.n = { value: SHELLS };
  m.onBeforeCompile = (s) => {
    s.uniforms.uShells = m.userData.n;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uShells; attribute vec3 aRest; attribute float aLen; varying vec3 vRest; varying float vShell;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvShell = (float(gl_InstanceID) + 1.0) / uShells; vRest = aRest;\n{ vec3 fn = normalize(normal); transformed += (fn + vec3(0.0, -0.45, -0.55) * vShell) * aLen * vShell * ${len.toFixed(4)}; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying float vShell;\nfloat fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 q = vRest * ${(len > 0.018 ? 290 : 340).toFixed(1)}, id = floor(q), f = fract(q) - 0.5; float h = fh(id), t = 0.42 + 0.58 * fh(id + 7.0); f += (vec3(fh(id + 1.0), fh(id + 2.0), fh(id + 3.0)) - 0.5) * 0.35; if (length(f) * 1.55 > 1.0 - vShell / t * 0.86) discard; diffuseColor.rgb *= mix(0.72, 1.12, vShell) * (0.84 + 0.32 * h); }`);
  };
  m.customProgramCacheKey = () => `fur${len}`;
  return m;
}

// ---------- the dog ----------
const FL = { short: 0.0075, soft: 0.016, scruff: 0.026 }, REST = 0.42, HZ = -0.215;
export class Hound {
  constructor(world, dna) {
    this.w = world;
    this.d = dna;
    this.g = new THREE.Group();
    this.g.scale.setScalar(dna.size);
    this.t = Math.random() * 9;
    this.x = this.z = this.yaw = this.v = this.y = this.p = 0;
    this.sit = this.sitK = this.nod = this.nodK = this.joy = this.joyK = this.pant = this.pantK = this.flap = this.alert = this.shy = this.cock = this.bark = this.bow = this.shakeT = 0;
    this.look = null;
    this.lx = this.ly = 0;
    this.build();
  }
  build() {
    const d = this.d, l = d.legs, drop = (1 - l) * 0.36, k = d.snout, len = FL[d.fur], sh = d.fur === 'scruff';
    this.l = l;
    this.hy = REST - drop;
    const env = this.w.env;
    this.skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, envMap: env, envMapIntensity: 0.32 });
    this.coat = LITE ? null : furry(env, len);
    const joint = (x, y, z, to) => { const j = new THREE.Bone(); j.position.set(x, y, z); to.add(j); return j; };
    // part names decide the paint, and fur says how long it grows there
    const add = (pts, to, name, fur, seg = 16) => {
      const m = new THREE.Mesh(loft(pts.map((q) => [...q, '#ffffff', '#ffffff']), seg, 4));
      m.userData = { name, fur };
      to.add(m);
      return m;
    };
    const ball = (r, color, to, at, sc = [1, 1, 1], o = {}) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 12, o.seg ? 6 : 9).scale(...sc));
      m.userData = { color, shine: 1, ...o };
      m.position.set(...at);
      to.add(m);
      return m;
    }, mat = (color, roughness = 0.4, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMap: env, envMapIntensity: 0.6, ...o });
    // everything hangs off the hips, so that he can sit
    const B = (this.body = joint(0, this.hy, HZ, this.g)), I = joint(0, -REST, -HZ, B);
    this.inner = I;
    add([[0, 0.448, -0.318, 0.03, 0.036], [0, 0.462, -0.272, 0.078, 0.082], [0, 0.46, -0.2, 0.093, 0.104], [0, 0.462, -0.1, 0.088, 0.092], [0, 0.446, 0.02, 0.105, 0.118], [0, 0.438, 0.12, 0.112, 0.138], [0, 0.448, 0.205, 0.102, 0.135], [0, 0.476, 0.272, 0.076, 0.1], [0, 0.505, 0.31, 0.04, 0.05]], I, 'body', 1, 24);
    const N = (this.neck = joint(0, 0.505, 0.215, I));
    add([[0, -0.03, -0.03, 0.082, 0.095], [0, 0.035, 0.035, 0.077, 0.085], [0, 0.1, 0.085, 0.067, 0.072], [0, 0.155, 0.115, 0.057, 0.06]], N, 'body', 1.25, 20);
    this.collar = new THREE.Mesh(new THREE.TorusGeometry(0.074 + len * 0.52, 0.0095, 10, 34).scale(1, 1.08, 1.35), mat('#c5281f', 0.55));
    this.collar.position.set(0, 0.07, 0.064);
    this.collar.rotation.x = -0.9;
    N.add(this.collar);
    this.tag = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 14, 8).scale(1, 1.1, 0.24), mat('#e3b93c', 0.25, { metalness: 0.8 }));
    this.tag.position.set(0, -0.008 - len * 0.55, 0.132 + len * 0.95);
    N.add(this.tag);
    const H = (this.head = joint(0, 0.17, 0.118, N)), S = 0.108 * k;
    H.scale.setScalar(1.17);
    add([[0, 0.0, -0.075, 0.03, 0.034], [0, 0.012, -0.045, 0.062, 0.06], [0, 0.016, -0.005, 0.0745, 0.0665], [0, 0.01, 0.035, 0.068, 0.059], [0, -0.004, 0.068, 0.05, 0.045], [0, -0.012, 0.088, 0.034, 0.032]], H, 'head', 0.62, 22);
    // the muzzle: a stop, a bridge, and lips that hang a little
    add([[0, -0.012, 0.045, 0.036, 0.036], [0, -0.013, 0.075, 0.038, 0.034], [0, -0.016, 0.075 + S * 0.42, 0.034, 0.0285], [0, -0.0185, 0.075 + S * 0.78, 0.031, 0.026], [0, -0.0185, 0.075 + S * 0.98, 0.022, 0.0195], [0, -0.0175, 0.075 + S * 1.06, 0.008, 0.008]], H, 'muzzle', sh ? 0.75 : 0.32, 20);
    const nz = 0.075 + S * 1.04;
    ball(0.0155, d.nose, H, [0, -0.004, nz], [1.12, 0.82, 0.78], { seg: 14 });
    for (const s of [-1, 1]) ball(0.0036, '#050404', H, [s * 0.0068, -0.005, nz + 0.0112], [0.8, 1.1, 0.6], { seg: 8 });
    // the lower jaw, and what is in it
    const J = (this.jaw = joint(0, -0.034, 0.03, H));
    add([[0, 0.004, 0, 0.026, 0.014], [0, 0.002, 0.045, 0.026, 0.0125], [0, 0.004, 0.045 + S * 0.5, 0.0215, 0.0105], [0, 0.007, 0.045 + S * 0.8, 0.012, 0.0065]], J, 'muzzle', sh ? 1.1 : 0.28, 14);
    ball(0.02, '#3a1518', J, [0, 0.012, 0.045 + S * 0.22], [1.02, 0.28, 2.1]);
    const T = (this.tongue = joint(0, 0.0145, 0.04, J)), tm = new THREE.Mesh(loft([[0, 0, 0, 0.013, 0.0035, '#d9707c'], [0, 0.001, S * 0.45, 0.0155, 0.0032, '#e07f8a'], [0, -0.004, S * 0.8, 0.0165, 0.003, '#e58b95'], [0, -0.026, S * 0.98, 0.0155, 0.0028, '#e58b95'], [0, -0.046, S * 1.0, 0.007, 0.0022, '#e58b95']], 10, 3));
    tm.userData = { shine: 1 };
    T.add(tm);
    // eyes: dark and wet, a rim round them, one light in each
    this.lids = [];
    for (const s of [-1, 1]) {
      const e = joint(s * 0.0355, 0.0185, 0.0665, H), blue = d.blue && s === d.eye;
      e.rotation.y = s * 0.46;
      e.scale.setScalar(1.22);
      ball(0.0148, '#17110e', e, [0, 0, -0.0035], [1.12, 0.92, 0.7]);
      ball(0.0128, blue ? '#8fb7d6' : '#3a2010', e, [0, 0, 0], [1, 1, 0.8]);
      ball(0.0078, '#050404', e, [0, 0, 0.0052], [1, 1, 0.75]);
      ball(0.0024, '#ffffff', e, [-s * 0.001 + 0.0035, 0.0052, 0.0098], [1, 1, 1], { seg: 6, k: 2.2 });
      const lid = joint(0, 0, 0, e), lm = new THREE.Mesh(new THREE.SphereGeometry(0.0152, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.08, 1, 0.86));
      lm.userData = { lid: s };
      lid.add(lm);
      this.lids.push(lid);
    }
    // ears, up, down, or one of each
    this.ears = [-1, 1].map((s) => {
      const kind = d.ears === 'odd' ? (s === d.eye ? 'prick' : 'flop') : d.ears, E = joint(s * 0.05, 0.052, -0.012, H);
      E.kind = kind;
      if (kind === 'flop') add([[-s * 0.008, 0.002, 0, 0.02, 0.026], [s * 0.02, 0.008, 0, 0.012, 0.031], [s * 0.034, -0.02, 0.005, 0.0075, 0.036], [s * 0.037, -0.062, 0.012, 0.0062, 0.037], [s * 0.033, -0.1, 0.018, 0.0055, 0.026], [s * 0.03, -0.12, 0.02, 0.003, 0.009]], E, 'ear', 0.55, 16);
      else {
        const fold = kind === 'half';
        const P = fold ? [[0, -0.014, 0, 0.034, 0.015], [s * 0.005, 0.018, -0.006, 0.033, 0.0115], [s * 0.009, 0.045, -0.007, 0.03, 0.0085], [s * 0.012, 0.058, 0.004, 0.027, 0.0075], [s * 0.015, 0.05, 0.021, 0.02, 0.0065], [s * 0.017, 0.032, 0.032, 0.011, 0.005], [s * 0.018, 0.02, 0.037, 0.003, 0.003]] : [[0, -0.014, 0, 0.032, 0.015], [s * 0.006, 0.025, -0.005, 0.03, 0.012], [s * 0.013, 0.066, -0.008, 0.021, 0.009], [s * 0.018, 0.1, -0.008, 0.009, 0.005], [s * 0.02, 0.114, -0.007, 0.003, 0.0025]];
        add(P, E, 'ear', 0.42, 16);
        const q = ball(0.02, '#c98f80', E, [s * 0.009, fold ? 0.016 : 0.04, fold ? 0.003 : 0.0065], [0.95, fold ? 1.15 : 2.1, 0.3], { shine: 0 });
        q.rotation.z = -s * 0.16;
        E.rotation.set(-0.08, s * 0.35, -s * 0.2);
      }
      return E;
    });
    // legs. Front ones bend back at the elbow, back ones go forward at the knee and back at the hock
    const paw = (to, y) => {
      add([[0, y + 0.012, -0.022, 0.018, 0.012], [0, y + 0.006, 0.0, 0.0265, 0.0185], [0, y + 0.002, 0.026, 0.027, 0.0165], [0, y - 0.002, 0.043, 0.016, 0.0105]], to, to.nm, 0.3, 14);
      for (const x of [-0.0165, -0.0056, 0.0056, 0.0165]) ball(0.0082, null, to, [x, y - 0.0005, 0.036 - Math.abs(x) * 0.42], [0.8, 0.85, 1.35], { seg: 8, shine: 0, name: to.nm, fur: 0.2 });
      for (const x of [-0.0165, -0.0056, 0.0056, 0.0165]) ball(0.0029, '#2a2320', to, [x, y - 0.0035, 0.0475 - Math.abs(x) * 0.42], [0.8, 0.8, 1.7], { seg: 6 });
    };
    this.legs = [[-1, 1], [1, 1], [-1, 0], [1, 0]].map(([s, f]) => {
      const L = { s, f, x: s * (f ? 0.063 : 0.066), H: V(s * (f ? 0.063 : 0.066), f ? 0.392 : 0.425, f ? 0.2 : HZ + 0.01), a: (f ? 0.18 : 0.168) * l, b: (f ? 0.172 : 0.168) * l, c: 0.112 * l, z: f ? 0.205 : -0.235, u: 0 }, nm = f ? 'front' : 'back';
      const A = (L.A = joint(L.H.x, L.H.y, L.H.z, I));
      if (f) add([[0, 0.075, -0.015, 0.02, 0.03], [0, 0.03, 0, 0.046, 0.07], [0, -L.a * 0.42, 0.002, 0.039, 0.052], [0, -L.a, 0, 0.029, 0.034]], A, nm, 0.9, 16);
      else add([[0, 0.06, -0.01, 0.022, 0.036], [0, 0.005, 0.0, 0.053, 0.084], [0, -L.a * 0.5, 0.004, 0.045, 0.065], [0, -L.a, 0, 0.03, 0.037]], A, nm, 0.95, 16);
      const D = (L.B = joint(0, -L.a, 0, A));
      if (f) {
        add([[0, 0.022, 0, 0.025, 0.029], [0, -L.b * 0.35, 0, 0.0255, 0.0275], [0, -L.b * 0.86, 0, 0.0205, 0.0215], [0, -L.b - 0.006, 0.004, 0.0215, 0.0215]], D, nm, 0.62, 14);
        L.C = joint(0, -L.b, 0, D);
        L.C.nm = nm;
        paw(L.C, -0.018);
      } else {
        add([[0, 0.02, 0, 0.025, 0.03], [0, -L.b * 0.4, -0.004, 0.0235, 0.03], [0, -L.b * 0.85, 0, 0.0155, 0.0195], [0, -L.b, 0, 0.0165, 0.02]], D, nm, 0.8, 14);
        const M = (L.C = joint(0, -L.b, 0, D));
        add([[0, 0.012, -0.006, 0.0145, 0.018], [0, -L.c * 0.45, 0, 0.0155, 0.017], [0, -L.c * 0.95, 0.002, 0.017, 0.018]], M, nm, 0.5, 14);
        L.E = joint(0, -L.c, 0, M);
        L.E.nm = nm;
        paw(L.E, -0.004);
      }
      return L;
    });
    // the tail, in four pieces, because all of him is in it
    const Tl = { curl: 0.075, plume: 0.085, whip: 0.08, stub: 0.022 }[d.tail], W = { curl: [0.022, 0.026, 0.024, 0.016], plume: [0.022, 0.031, 0.033, 0.02], whip: [0.0175, 0.0145, 0.011, 0.007], stub: [0.02, 0.018, 0.015, 0.012] }[d.tail], tf = { curl: 1.5, plume: 2, whip: 0.6, stub: 1 }[d.tail];
    this.tail = [];
    let at = joint(0, 0.492, -0.302, I);
    for (let i = 0; i < 4; i++) {
      this.tail.push(at);
      add([[0, 0, 0.012, W[i] * 0.86, W[i] * 0.86], [0, 0, -Tl * 0.5, (W[i] + (W[i + 1] || W[i] * 0.6)) / 2, (W[i] + (W[i + 1] || W[i] * 0.6)) / 2], [0, 0, -Tl, W[i + 1] || W[i] * 0.4, W[i + 1] || W[i] * 0.4]], at, 'tail', tf, 14);
      at = joint(0, 0, -Tl, at);
    }
    if (sh) {
      // eyebrows and a beard
      for (const s of [-1, 1]) add([[s * 0.022, 0.036, 0.056, 0.011, 0.007], [s * 0.034, 0.037, 0.066, 0.013, 0.009], [s * 0.045, 0.03, 0.062, 0.006, 0.005]], H, 'muzzle', 1.15, 10);
    }
    // stand him up straight, find out where every hair is, and paint it. Then all of it becomes one skin over the joints
    this.pose(0);
    this.g.scale.setScalar(1);
    this.g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.g.matrixWorld).invert(), col = painter(d), v = V(), n = V(), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), bones = [], bits = [];
    this.g.traverse((o) => { if (o.isBone) o.bi = bones.push(o) - 1; else if (o.isMesh && (o.userData.name || o.userData.lid || o.userData.shine !== undefined)) bits.push(o); });
    const eyeAt = this.lids.map((q) => q.getWorldPosition(V()).applyMatrix4(inv).add(V(0, drop, 0)));
    const bake = (L, hair) => {
      let nv = 0, ni = 0;
      for (const m of L) nv += m.geometry.attributes.position.count, ni += m.geometry.index.count;
      const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), K = new Float32Array(nv * 3), F = new Float32Array(nv), Rs = new Float32Array(nv * 3), B4 = new Uint16Array(nv * 4), W4 = new Float32Array(nv * 4), I3 = new Uint32Array(ni);
      let a = 0, b = 0;
      for (const m of L) {
        const G = m.geometry, p = G.attributes.position, nn = G.attributes.normal, cc = G.attributes.color, u = m.userData, own = u.color && C(u.color).multiplyScalar(u.k || 1), leg = u.name === 'front' || u.name === 'back';
        M.multiplyMatrices(inv, m.matrixWorld);
        N3.getNormalMatrix(M);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(M);
          n.fromBufferAttribute(nn, i).applyMatrix3(N3).normalize();
          v.toArray(P, (a + i) * 3);
          n.toArray(Q, (a + i) * 3);
          v.y += drop * (leg ? clamp(v.y / 0.3, 0, 1) : 1);
          const q = own || (u.lid ? col(V(u.lid * 0.04, 0.72, 0.42), 'head').multiplyScalar(0.62) : u.name ? col(v, u.name) : null);
          if (q) q.toArray(K, (a + i) * 3);
          else K.set([cc.getX(i), cc.getY(i), cc.getZ(i)], (a + i) * 3);
          v.toArray(Rs, (a + i) * 3);
          F[a + i] = !u.fur ? 0 : u.fur * (u.name === 'head' ? lerp(1, 0.4, step(0.4, 0.44, v.z)) * step(0.017, 0.036, v.distanceTo(eyeAt[v.x < 0 ? 0 : 1])) : u.name === 'body' ? lerp(0.8, 1.25, step(0.2, 0.3, v.z)) : 1);
          B4[(a + i) * 4] = m.parent.bi;
          W4[(a + i) * 4] = 1;
        }
        const X = G.index;
        for (let i = 0; i < X.count; i++) I3[b + i] = X.getX(i) + a;
        a += p.count;
        b += X.count;
      }
      const set = (g) => {
        g.setAttribute('position', new THREE.BufferAttribute(P, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(Q, 3));
        g.setAttribute('color', new THREE.BufferAttribute(K, 3));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(B4, 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(W4, 4));
        g.setIndex(new THREE.BufferAttribute(I3, 1));
        return g;
      };
      if (!hair) return set(new THREE.BufferGeometry());
      const g = set(new THREE.InstancedBufferGeometry());
      g.setAttribute('aRest', new THREE.BufferAttribute(Rs, 3));
      g.setAttribute('aLen', new THREE.BufferAttribute(F, 1));
      g.instanceCount = SHELLS;
      return g;
    };
    const wet = bits.filter((m) => m.userData.shine), dry = bits.filter((m) => !m.userData.shine), sk = new THREE.Skeleton(bones), wear = (g, m) => {
      const q = new THREE.SkinnedMesh(g, m);
      q.frustumCulled = false;
      q.receiveShadow = true;
      this.g.add(q);
      q.updateMatrixWorld(true);
      q.bind(sk, q.matrixWorld);
      return q;
    };
    this.hide = wear(bake(dry), this.skin);
    this.hide.castShadow = true;
    this.gloss = wear(bake(wet), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMap: env, envMapIntensity: 0.6 }));
    this.shell = this.coat ? wear(bake(dry.filter((m) => m.userData.fur), 1), this.coat) : null;
    bits.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); });
    this.g.scale.setScalar(d.size);
  }
  // he needs air too
  bubble(on) {
    if (this.bowl || !on) return;
    const b = (this.bowl = new THREE.Mesh(new THREE.SphereGeometry(0.187, 28, 20), new THREE.MeshStandardMaterial({ color: 0xdfefff, transparent: true, opacity: 0.13, roughness: 0.04, envMap: this.w.env, depthWrite: false }))), r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 10, 30), new THREE.MeshStandardMaterial({ color: '#d9d6cc', roughness: 0.4, metalness: 0.2, envMap: this.w.env }));
    b.position.set(0, 0.035, 0.045);
    b.renderOrder = 5;
    r.position.set(0, -0.1, -0.055);
    r.rotation.x = 0.9;
    this.head.add(b, r);
  }
  dressUp(c) {
    this.collar.visible = this.tag.visible = !!c;
    if (c) this.collar.material.color.set(c);
  }

  // ---------- holding himself ----------
  // put a foot somewhere, in his own space, and let the joints work it out
  reach(L, y, z, tilt, B, pitch) {
    const c = Math.cos(-pitch), s = Math.sin(-pitch), into = (Y, Z) => { const dy = Y - B.y, dz = Z - B.z; return [dy * c - dz * s + REST, dy * s + dz * c + HZ]; };
    const foot = into(y, z), th3 = tilt - pitch, hock = L.f ? foot : [foot[0] + Math.cos(th3) * L.c, foot[1] + Math.sin(th3) * L.c], dy = hock[0] - L.H.y, dz = hock[1] - L.H.z, D = clamp(hyp(dy, dz), 0.02, L.a + L.b - 0.0015), to = Math.atan2(-dz, -dy);
    const a = Math.acos(clamp((L.a * L.a + D * D - L.b * L.b) / (2 * L.a * D), -1, 1)), t1 = to + (L.f ? a : -a), ky = -Math.cos(t1) * L.a, kz = -Math.sin(t1) * L.a, ey = Math.cos(to) * -D, ez = Math.sin(to) * -D, t2 = Math.atan2(-(ez - kz), -(ey - ky));
    L.A.rotation.x = t1;
    L.B.rotation.x = wrap(t2 - t1);
    if (L.f) L.C.rotation.x = wrap(-t2 - pitch + tilt);
    else {
      L.C.rotation.x = wrap(th3 - t2);
      L.E.rotation.x = -tilt;
    }
  }
  pose(dt) {
    const v = this.v / this.d.size, run = clamp((v - 2.6) / 1.6, 0, 1), go = clamp(v / 0.5, 0, 1), k = this.sitK, l = this.l;
    const f = lerp(1.5, 2.9, clamp(v / 4.5, 0, 1)) / Math.sqrt(l), A = clamp(v / f / 2.1, 0, 0.17 * l + 0.03 * run);
    this.p = (this.p + f * dt * go) % 1;
    const b = this.p * Math.PI * 2, bound = Math.sin(b) * 0.13 * run, bob = Math.abs(Math.sin(b * (run > 0.5 ? 0.5 : 1))) * (0.008 + 0.035 * run) * go, breath = Math.sin(this.t * lerp(2.2, 15, this.pantK)) * 0.0028 * (1 - go);
    const pitch = lerp(bound, -0.62 * (l < 0.8 ? 0.72 : 1), k) + this.bow * -0.0, hy = lerp(this.hy + bob, 0.158, k) + breath, hz = lerp(HZ, HZ + 0.015, k), P = { y: hy, z: hz };
    this.body.position.set(0, hy, hz);
    this.body.rotation.set(pitch, 0, Math.sin(b) * 0.018 * go);
    const wag = Math.sin(this.t * lerp(5, 21, this.joyK)) * lerp(0.1, 0.62, this.joyK) * (1 - run * 0.7);
    this.body.rotation.y = wag * 0.07 * this.joyK * (1 - go);
    // where the shoulders have got to, so the front feet stay under them
    const sh = hz + (0.2 - HZ) * Math.cos(pitch) + (0.392 - REST) * Math.sin(pitch);
    for (const L of this.legs) {
      // two at a time at a trot, front pair then back pair when he means it
      const trot = L.f ? (L.s < 0 ? 0 : 0.5) : L.s < 0 ? 0.5 : 0, gal = L.f ? (L.s < 0 ? 0 : 0.1) : L.s < 0 ? 0.5 : 0.6, q = (this.p + (run > 0.5 ? gal : trot)) % 1, duty = lerp(0.58, 0.4, run), air = q > duty, u = air ? (q - duty) / (1 - duty) : q / duty;
      const z = L.z + (air ? -Math.cos(u * Math.PI) * A : lerp(A, -A, u)) * go, y = (air ? Math.sin(u * Math.PI) * (0.045 + 0.05 * run) * Math.sqrt(l) : 0) * go, base = L.f ? 0.024 : 0.012;
      const tilt = (L.f ? 0 : -0.28) + (air ? Math.sin(u * Math.PI) * 0.75 : 0) * go;
      if (L.f) this.reach(L, base + y, lerp(z, sh + 0.012, k), tilt * (1 - k), P, pitch);
      else this.reach(L, lerp(base + y, 0.02, k), lerp(z, HZ + 0.135 * l + 0.02, k), lerp(tilt, -1.42, k), P, pitch);
      L.A.rotation.z = L.f ? 0 : L.s * 0.2 * k;
      L.A.position.x = L.x + (L.f ? 0 : L.s * 0.016 * k);
    }
    // the head stays level whatever the rest of him is doing
    const n = this.nodK, lx = clamp(this.lx, -1.25, 1.25), sn = n > 0.5 ? Math.sin(this.t * 7) * 0.05 * n : 0;
    this.neck.rotation.set(lerp(-pitch * 0.72, 1.62 + 0.1 * (1 - l), n) + run * 0.42 + (1 - k) * 0.05 + sn, lx * 0.45, 0, 'YXZ');
    this.head.rotation.set(lerp(-pitch * 0.28, -0.78, n) - run * 0.38 + clamp(-this.ly, -0.7, 0.6) * (1 - n) + sn, lx * 0.55, (this.cock || 0) + (this.shakeT > 0 ? Math.sin(this.t * 34) * 0.5 * clamp(this.shakeT * 2, 0, 1) : 0), 'YXZ');
    if (this.shakeT > 0) this.body.rotation.z += Math.sin(this.t * 34 + 1) * 0.16 * clamp(this.shakeT * 2, 0, 1);
    // mouth
    const pk = this.pantK, open = Math.max(pk * (0.3 + 0.05 * Math.sin(this.t * 15)), this.bark > 0 ? 0.55 * Math.sin(clamp(this.bark / 0.24, 0, 1) * Math.PI) : 0);
    this.jaw.rotation.x = open;
    this.tongue.scale.set(1, 1, 0.55 + 0.45 * pk).multiplyScalar(pk > 0.15 ? 1 : 0.001);
    this.tongue.rotation.x = 0.05 + Math.sin(this.t * 15) * 0.05 * pk;
    // ears: back when he is happy, up when he is listening, flying when he runs
    this.ears.forEach((E, i) => {
      const s = i ? 1 : -1, fl = this.flap * 0.5 + run * 0.5 * Math.abs(Math.sin(b)) + (this.shakeT > 0 ? Math.sin(this.t * 34 + i) * 0.8 : 0);
      if (E.kind === 'flop') E.rotation.set(-fl * 0.3 - this.joyK * 0.12, 0, s * (fl * 1.1 + this.alert * 0.16 + 0.03 * Math.sin(this.t * 1.7 + i)));
      else E.rotation.set(-0.08 - this.joyK * 0.55 - fl * 0.6, s * (0.35 + this.joyK * 0.5 - this.alert * 0.25), -s * (0.2 + this.joyK * 0.3 - this.alert * 0.1));
    });
    // tail
    const up = { curl: 0.95, plume: 0.5, whip: 0.35, stub: 0.6 }[this.d.tail] + this.joyK * 0.2 - this.shy * 1.5, cu = { curl: 0.62, plume: 0.14, whip: 0.1, stub: 0.05 }[this.d.tail] * (1 - this.shy * 1.3);
    this.tail.forEach((q, i) => q.rotation.set((i ? cu : up - pitch * (k > 0.5 ? 0.75 : 0.4)) - run * (i ? 0.02 : 0.35), wag * (i ? 0.75 : 0.9) + (i ? Math.sin(this.t * lerp(5, 21, this.joyK) - i * 0.6) * 0.16 * this.joyK : 0), 0));
    // blinking
    const bl = this.blink > 0 ? 1 : 0;
    this.lids.forEach((q) => { q.rotation.x = lerp(-0.62 + this.joyK * 0.42 - this.shy * 0.1, 0.95, bl); });
  }
  // what he is looking at, in the world. null and he looks where he is going
  tick(dt, near = 3) {
    this.t += dt;
    const e = (k, to, r) => (this[k] = ease(this[k] || 0, to, r, dt));
    e('sitK', this.sit, 5.5);
    e('nodK', this.nod, 7);
    e('joyK', this.joy, 5);
    e('pantK', this.pant, 4);
    e('flap', this.wind || 0, 5);
    e('alert', this.hark || 0, 8);
    e('shy', this.scared || 0, 5);
    e('cock', this.tiltTo || 0, 6);
    this.bow = 0;
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.bark = Math.max(0, (this.bark || 0) - dt);
    this.blink = Math.max(0, (this.blink || 0) - dt);
    if (this.nextBlink === undefined || (this.nextBlink -= dt) < 0) [this.nextBlink, this.blink] = [1.6 + Math.random() * 4, 0.12];
    let lx = 0, ly = 0;
    if (this.look) {
      const dx = this.look.x - this.x, dz = this.look.z - this.z, D = hyp(dx, dz) || 0.1;
      lx = wrap(Math.atan2(dx, dz) - this.yaw);
      ly = Math.atan2((this.look.y ?? this.y0 + 0.6) - (this.y0 || 0) - 0.62 * this.d.size, D);
      if (Math.abs(lx) > 2.2) lx = 0;
    } else if (this.v < 0.2) [lx, ly] = [Math.sin(this.t * 0.31) * 0.5 * Math.max(0, Math.sin(this.t * 0.13)), Math.sin(this.t * 0.23) * 0.1];
    e('lx', lx, 6);
    e('ly', ly, 6);
    this.pose(dt);
    // hair by hair up close, and less of it the further off he is
    if (this.shell) {
      const N = near < 2.6 ? SHELLS : near < 5.5 ? 5 : near < 11 ? 3 : near < 20 ? 1 : 0;
      this.shell.geometry.instanceCount = N;
      this.coat.userData.n.value = Math.max(N, 1) + (N < 5 ? 1 : 0);
      this.shell.visible = N > 0;
    }
  }
  // on the ground, leaning with it
  stand(c) {
    const f = 0.22 * this.d.size, S = Math.sin(this.yaw), K = Math.cos(this.yaw), y = c.heightAt(this.x, this.z), a = c.heightAt(this.x + S * f, this.z + K * f) - c.heightAt(this.x - S * f, this.z - K * f), r = c.heightAt(this.x + K * 0.1, this.z - S * 0.1) - c.heightAt(this.x - K * 0.1, this.z + S * 0.1);
    this.y0 = y + this.y;
    this.g.position.set(this.x, this.y0, this.z);
    this.g.rotation.set(this.y > 0.1 ? this.air || 0 : -Math.atan2(a, f * 2) * 0.9, this.yaw, this.y > 0.1 ? 0 : Math.atan2(r, 0.2) * 0.5, 'YXZ');
  }
  // towards a place at a speed. True once there
  go(c, x, z, v, dt, turn = 6) {
    const dx = x - this.x, dz = z - this.z, d = hyp(dx, dz), a = wrap(Math.atan2(dx, dz) - this.yaw);
    if (d < 0.12) {
      this.v = ease(this.v, 0, 12, dt);
      return true;
    }
    this.yaw += a * (1 - Math.exp(-turn * dt));
    this.v = ease(this.v, Math.min(v, d * 2.6 + 0.25) * clamp(1.25 - Math.abs(a) * 0.55, 0.2, 1), 5, dt);
    const k = Math.min(this.v * dt, d);
    let nx = this.x + Math.sin(this.yaw) * k, nz = this.z + Math.cos(this.yaw) * k;
    if (d < 1.2) [nx, nz] = [lerp(nx, this.x + (dx / d) * k, 1 - d / 1.2), lerp(nz, this.z + (dz / d) * k, 1 - d / 1.2)];
    for (const t of c.treesNear(nx, nz)) {
      const ex = nx - t.x, ez = nz - t.z, e = hyp(ex, ez) || 1, r = t.tr + 0.28;
      if (e < r) [nx, nz] = [t.x + (ex / e) * r - (ez / e) * k * Math.sign(ex * dz - ez * dx || 1) * -1, t.z + (ez / e) * r + (ex / e) * k * Math.sign(ex * dz - ez * dx || 1) * -1];
    }
    // he does not care for deep water
    if (c.dist(nx, nz, 3) < 0.15 && c.dist(this.x, this.z, 3) > c.dist(nx, nz, 3)) return false;
    [this.x, this.z] = [nx, nz];
    return false;
  }
  still(dt) {
    this.v = ease(this.v, 0, 9, dt);
  }
  face(x, z, dt, k = 5) {
    const a = wrap(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += a * (1 - Math.exp(-k * dt));
    return Math.abs(a);
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
    if (this.hide) this.hide.skeleton.dispose();
  }
}
