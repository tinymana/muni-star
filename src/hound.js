// A dog. Built like the other animals, out of rings along a spine, then painted, then given fur: thin shells of the same shape, each one
// a little further out, with everything between the hairs thrown away. Every one of them is a mutt, and no two are alike.
import * as THREE from 'three';
import { loft } from './beasts.js';
import { Clay, lines } from './clay.js';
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
  d.legs = r() < 0.2 ? 0.95 : 0.94 + r() * 0.1; // no short ones until there is a proper model of one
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
  const belly = (p, part) => (part === 'body' ? step(0.37, 0.3, p.y + (n(p, 14) - 0.5) * 0.05) : 0), blaze = (p, part) => (part === 'head' || part === 'muzzle' ? step(0.021, 0.012, Math.abs(p.x) + (n(p, 30) - 0.5) * 0.012) : 0), sock = (p, h) => step(h, h - 0.03, p.y + (n(p, 30) - 0.5) * 0.03);
  return (p, part, h = p) => {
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
      const top = part === 'body' ? step(0.43, 0.49, p.y + (n(p, 12) - 0.5) * 0.07) : part === 'tail' ? step(0.42, 0.6, n(p, 9)) : part === 'ear' ? 0.85 : part === 'muzzle' ? step(0.4, 0.7, n(p, 18)) * 0.5 + 0.35 : part === 'head' ? step(0.022, 0.045, h.y) * 0.35 : 0;
      return mix(mix(gold, pale, Math.max(belly(p, part) * 0.7, leg ? sock(p, 0.14) * 0.6 : 0)), dark, top);
    }
    if (d.coat === 'tux') {
      const chest = part === 'body' ? step(0.16, 0.24, p.z) * step(0.47, 0.41, p.y + Math.abs(p.x) * 0.5) : 0, w = Math.max(chest, belly(p, part) * 0.6, leg ? sock(p, 0.11) : 0, part === 'muzzle' ? 0.95 : blaze(p, part), part === 'tail' && p.z < -0.55 ? 1 : 0);
      return mix(d.main === d.pale ? dark : dark, pale, w);
    }
    if (d.coat === 'points') {
      const dot = part === 'head' ? step(0.0098, 0.005, hyp(Math.abs(h.x) - 0.0165, h.y - 0.0325)) * step(0.01, 0.025, h.z) : 0, w = Math.max(dot, part === 'muzzle' ? step(0.012, 0.026, Math.abs(p.x) + (0.67 - p.y) * 0.4) : 0, leg ? sock(p, 0.2) : 0, part === 'body' ? step(0.2, 0.26, p.z) * step(0.45, 0.4, p.y) * step(0.018, 0.04, Math.abs(p.x)) : 0);
      return mix(dark, gold, w);
    }
    if (d.coat === 'spots') return mix(pale, dark, part === 'ear' ? 0.9 : step(0.655, 0.7, n(p, 21)) * (part === 'muzzle' ? 0.4 : 1));
    if (d.coat === 'merle') return mix(mix(grey, pale, Math.max(belly(p, part) * 0.8, leg ? sock(p, 0.13) : 0, part === 'muzzle' ? 0.85 : blaze(p, part), part === 'body' ? step(0.19, 0.25, p.z) * step(0.47, 0.41, p.y) : 0)), dark, step(0.58, 0.66, n(p, 13)) * (part === 'muzzle' ? 0 : 0.85) + (part === 'ear' ? 0.5 : 0));
    if (d.coat === 'brindle') return mix(mix(gold, dark, step(0.45, 0.62, 0.5 + 0.5 * Math.sin(p.z * 95 + p.y * 40 + n(p, 9) * 11)) * (part === 'muzzle' ? 0 : 0.85)), part === 'muzzle' ? dark : pale, part === 'muzzle' ? 0.6 : Math.max(belly(p, part) * 0.4, part === 'body' ? step(0.22, 0.27, p.z) * step(0.44, 0.39, p.y) : 0));
    // plain, which nothing ever quite is
    return mix(mix(main, pale, Math.max(belly(p, part) * 0.45, part === 'muzzle' ? 0.35 : 0, leg ? sock(p, 0.09) * 0.4 : 0)), dark, part === 'ear' ? 0.28 : face ? 0 : step(0.5, 0.75, n(p, 6)) * 0.12);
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
const FL = { short: 0.0055, soft: 0.0115, scruff: 0.019 }, REST = 0.42, HZ = -0.215, SY = 0.385, SZ = 0.222; // where the hips are, and the point of the shoulder
const SKINS = []; // the last few, because the one in the cart is also the one in the picture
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
    const d = this.d, l = d.legs, drop = (1 - l) * 0.36, len = FL[d.fur], sh = d.fur === 'scruff', big = 0.95 + (d.n[0] % 1) * 0.12, S = 0.086 * d.snout;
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
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, o.seg || 14, o.seg ? 6 : 10).scale(...sc));
      m.userData = { color, shine: 1, ...o };
      m.position.set(...at);
      to.add(m);
      return m;
    }, mat = (color, roughness = 0.4, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMap: env, envMapIntensity: 0.6, ...o });
    // ---- bones first. Everything hangs off the hips, so that he can sit
    const B = (this.body = joint(0, this.hy, HZ, this.g)), I = joint(0, -REST, -HZ, B), N = (this.neck = joint(0, 0.492, 0.178, I)), H = (this.head = joint(0, 0.16, 0.092, N)), J = (this.jaw = joint(0, -0.026, 0.022, H));
    this.inner = I;
    H.scale.setScalar(1.08);
    this.legs = [[-1, 1], [1, 1], [-1, 0], [1, 0]].map(([s, f]) => {
      const L = { s, f, x: s * (f ? 0.047 : 0.05), H: V(s * (f ? 0.047 : 0.05), f ? SY : 0.43, f ? SZ : HZ), a: (f ? 0.142 : 0.168) * l, b: (f ? 0.23 : 0.176) * l, c: 0.124 * l, z: f ? 0.19 : -0.268, u: 0 };
      L.A = joint(L.H.x, L.H.y, L.H.z, I);
      L.B = joint(0, -L.a, 0, L.A);
      L.C = joint(0, -L.b, 0, L.B);
      if (!f) L.E = joint(0, -L.c, 0, L.C);
      return L;
    });
    const Tl = { curl: 0.074, plume: 0.082, whip: 0.084, stub: 0.022 }[d.tail], W = { curl: [0.021, 0.018, 0.016, 0.013, 0.007], plume: [0.021, 0.018, 0.016, 0.013, 0.006], whip: [0.02, 0.0145, 0.011, 0.008, 0.0045], stub: [0.021, 0.018, 0.015, 0.012, 0.008] }[d.tail], tf = { curl: 1.6, plume: 2.3, whip: 0.6, stub: 1 }[d.tail];
    this.tail = [];
    for (let i = 0, at = joint(0, 0.494, -0.288, I); i < 4; i++) this.tail.push(at), (at = joint(0, 0, -Tl, at));
    // eyes are small on a dog, and sit where the forehead comes down to the muzzle
    const EX = 0.0258, EY = 0.0162, EZ = 0.0378;
    this.lids = [];
    for (const s of [-1, 1]) {
      const e = joint(s * EX, EY, EZ, H), blue = d.blue && s === d.eye;
      e.rotation.set(-0.1, s * 0.5, s * 0.12);
      ball(0.0112, '#120d0b', e, [0, 0, -0.0014], [1.2, 0.88, 0.78]);
      ball(0.0099, blue ? '#9cc0da' : '#5a3417', e, [0, 0, 0.0006], [1.04, 0.95, 0.86]);
      ball(0.0068, '#050404', e, [0, 0, 0.0048], [1, 1, 0.75]);
      ball(0.0017, '#ffffff', e, [0.0027, 0.0034, 0.0091], [1, 1, 0.7], { seg: 8, k: 2 });
      // a lid above and a lid below, so it is never quite round
      const lid = joint(0, 0, 0, e), dome = (up) => { const g = new THREE.SphereGeometry(0.0117, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.12, 1, 0.9); return up ? g : g.rotateX(Math.PI); }, lm = new THREE.Mesh(dome(1)), lo = new THREE.Mesh(dome(0));
      lm.userData = { lid: s };
      lo.userData = { lid: s };
      lo.rotation.x = 0.72;
      lid.add(lm);
      e.add(lo);
      this.lids.push(lid);
    }
    // ears, up, down, or one of each. They are too thin for clay
    this.ears = [-1, 1].map((s) => {
      const kind = d.ears === 'odd' ? (s === d.eye ? 'prick' : 'flop') : d.ears, E = joint(s * 0.0345, kind === 'flop' ? 0.036 : 0.0385, -0.027, H);
      E.kind = kind;
      // hung from the corner of the skull, folded once at the top, then down the cheek
      if (kind === 'flop') add([[-s * 0.012, -0.004, 0, 0.014, 0.018], [s * 0.004, 0.0065, 0.001, 0.0105, 0.026], [s * 0.0175, 0.0, 0.005, 0.0075, 0.031], [s * 0.0235, -0.022, 0.011, 0.0058, 0.0325], [s * 0.024, -0.05, 0.0165, 0.005, 0.029], [s * 0.0215, -0.074, 0.02, 0.0043, 0.0205], [s * 0.0195, -0.088, 0.0215, 0.003, 0.009], [s * 0.019, -0.092, 0.0215, 0.0012, 0.002]], E, 'ear', 0.5, 18);
      else {
        // a leaf with a hollow in the front of it. The half ones give up at the top and fold over
        const fold = kind === 'half', P = fold ? [[0, -0.014, 0, 0.025, 0.015], [0, 0.01, -0.003, 0.0275, 0.011], [s * 0.002, 0.034, -0.005, 0.0255, 0.0072], [s * 0.003, 0.0475, -0.0025, 0.0232, 0.0058], [s * 0.0035, 0.05, 0.0018, 0.0212, 0.0052], [s * 0.004, 0.04, 0.0052, 0.0172, 0.0044], [s * 0.0045, 0.0245, 0.0074, 0.0098, 0.0036], [s * 0.005, 0.0125, 0.0086, 0.0018, 0.0016]] : [[0, -0.014, 0, 0.025, 0.015], [0, 0.012, -0.003, 0.027, 0.0115], [s * 0.003, 0.038, -0.006, 0.0238, 0.0082], [s * 0.006, 0.064, -0.008, 0.0158, 0.0058], [s * 0.008, 0.084, -0.008, 0.0072, 0.0038], [s * 0.0085, 0.093, -0.0075, 0.0016, 0.0016]];
        add(P, E, 'ear', 0.4, 18);
        const q = ball(0.02, C('#7f5b51').lerp(C(['tux', 'points', 'spots'].includes(d.coat) ? d.dark : d.coat === 'merle' ? d.grey : d.main), 0.4), E, [s * 0.001, fold ? 0.008 : 0.028, fold ? 0.0036 : 0.0014], [0.7, fold ? 0.8 : 1.6, 0.22], { shine: 0 });
        q.rotation.x = -0.1;
      }
      return E;
    });
    this.tongue = joint(0, 0.0098, 0.03, J);
    // ---- then the clay, on a dog standing up straight
    this.pose(0);
    this.g.scale.setScalar(1);
    this.g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.g.matrixWorld).invert(), K = new Clay(inv);
    // a deep narrow chest down to the elbows, a waist, and a back that runs straight into the hips
    K.egg(I, [0, 0.411, 0.085], [0.077 * big, 0.134, 0.16], 0.05, 'body', 1);
    K.egg(I, [0, 0.352, 0.15], [0.047 * big, 0.08, 0.085], 0.045, 'body', 1.05);
    K.egg(I, [0, 0.432, 0.232], [0.042 * big, 0.06, 0.042], 0.045, 'body', 1.2);
    K.roll(I, [0, 0.503, 0.13], [0, 0.49, -0.06], 0.049, 0.05, 0.045, 'body', 1, 0.8);
    K.roll(I, [0, 0.455, -0.01], [0, 0.468, -0.18], 0.08 * big, 0.067 * big, 0.05, 'body', 1, 0.84);
    K.egg(I, [0, 0.462, -0.23], [0.06 * big, 0.076, 0.076], 0.045, 'body', 1);
    // the neck: deep from the side, narrow from the front, set on at a slope
    K.roll(N, [0, -0.045, -0.02], [0, 0.05, 0.036], 0.09, 0.066, 0.05, 'body', 1.15, 0.56);
    K.roll(N, [0, 0.05, 0.036], [0, 0.14, 0.066], 0.066, 0.05, 0.03, 'body', 1.0, 0.64);
    // the head is a wedge. A flat-topped skull, cheekbones, the stop, then a muzzle half as long again
    const ml = S * 0.98, MZ = 0.046;
    K.egg(H, [0, 0.0105, -0.03], [0.0465, 0.0385, 0.062], 0.024, 'head', 0.55);
    K.egg(H, [0, 0.0185, 0.014], [0.0395, 0.0295, 0.032], 0.018, 'head', 0.42);
    for (const s of [-1, 1]) {
      K.egg(H, [s * 0.0285, -0.0045, 0.004], [0.0225, 0.024, 0.037], 0.02, 'head', 0.55);
      K.egg(H, [s * 0.0235, -0.025, -0.008], [0.0195, 0.0215, 0.032], 0.022, 'head', 0.7);
      K.egg(H, [s * 0.0195, 0.0305, 0.031], [0.013, 0.0078, 0.0115], 0.012, 'head', 0.4); // brow
    }
    K.roll(H, [0, 0.0035, MZ - 0.008], [0, -0.0035, MZ + ml * 0.9], 0.0185, 0.0138, 0.014, 'muzzle', sh ? 0.7 : 0.25);
    for (const s of [-1, 1]) {
      K.roll(H, [s * 0.0128, -0.0125, MZ - 0.006], [s * 0.0092, -0.0135, MZ + ml * 0.86], 0.0225, 0.0166, 0.016, 'muzzle', sh ? 0.75 : 0.28);
      K.roll(H, [s * 0.0178, -0.0245, MZ - 0.002], [s * 0.0112, -0.0228, MZ + ml * 0.82], 0.0135, 0.0132, 0.009, 'muzzle', sh ? 1.0 : 0.28); // lips
      K.dig(H, [s * (EX + 0.0015), EY, EZ + 0.004], 0.0108, 0.009);
    }
    for (const L of this.legs) {
      const nm = L.f ? 'front' : 'back', s = L.s, paw = (to, y) => {
        K.egg(to, [0, y, 0.01], [0.0215, 0.0145, 0.027], 0.013, nm, 0.35);
        for (const x of [-0.0152, -0.0052, 0.0052, 0.0152]) {
          const z = 0.031 - Math.abs(x) * 0.55;
          K.egg(to, [x, y - 0.0015, z], [0.0079, 0.0098, 0.0135], 0.0035, nm, 0.15);
          ball(0.0025, '#2a2320', to, [x, y - 0.0055, z + 0.0128], [0.75, 0.75, 1.6], { seg: 6 });
        }
      };
      if (L.f) {
        K.roll(I, [s * 0.036, 0.5, 0.115], [s * 0.05, SY + 0.012, SZ - 0.006], 0.036, 0.04, 0.035, 'body', 0.95, 0.62); // shoulder blade
        K.roll(L.A, [0, 0.008, 0], [0, -L.a, 0.002], 0.042, 0.032, 0.035, nm, 0.85, 0.7);
        K.egg(L.B, [0, 0.008, -0.014], [0.013, 0.017, 0.016], 0.016, nm, 0.7); // elbow
        K.roll(L.B, [0, 0, 0], [0, -L.b * 0.62, 0.002], 0.0265, 0.0162, 0.024, nm, 0.6, 0.8);
        K.roll(L.B, [0, -L.b * 0.62, 0.002], [0, -L.b * 0.86, 0], 0.0162, 0.0152, 0.014, nm, 0.45, 0.88);
        K.roll(L.C, [0, 0.026, -0.001], [0, -0.004, 0.004], 0.0148, 0.0155, 0.014, nm, 0.35, 0.92);
        paw(L.C, -0.0095);
      } else {
        // a drumstick, seen from the side: broad at the top, the knee in front, the point of the hock behind
        K.roll(L.A, [s * -0.004, 0.022, -0.034], [0, -L.a * 0.8, -0.014], 0.056, 0.027, 0.04, nm, 0.95, 0.66);
        K.roll(L.A, [s * -0.004, 0.02, 0.026], [0, -L.a, 0.003], 0.056, 0.0295, 0.04, nm, 0.95, 0.66);
        K.roll(L.B, [0, 0, 0], [0, -L.b * 0.8, 0.002], 0.0295, 0.0145, 0.026, nm, 0.75, 0.8);
        K.roll(L.B, [0, -L.b * 0.16, -0.018], [0, -L.b * 0.98, -0.0125], 0.0185, 0.0078, 0.016, nm, 0.75, 0.75);
        K.egg(L.C, [0, 0.004, -0.0095], [0.0118, 0.0145, 0.0135], 0.011, nm, 0.4); // hock
        K.roll(L.C, [0, 0, 0], [0, -L.c * 0.94, 0.001], 0.0138, 0.0148, 0.012, nm, 0.4, 0.88);
        paw(L.E, 0.0015);
      }
    }
    this.tail.forEach((q, i) => K.roll(q, [0, 0, i ? 0 : 0.03], [0, 0, -Tl], W[i], W[i + 1], i ? 0.01 : 0.03, 'tail', tf * (i ? 1 : 0.7)));
    this.g.scale.setScalar(1);
    // ---- what is wet, what is thin, and what is on him
    const nz = MZ + ml * 0.9 + 0.0112, hm = new THREE.Matrix4().multiplyMatrices(inv, H.matrixWorld), hi = hm.clone().invert();
    ball(0.0122, d.nose, H, [0, -0.0012, nz], [1.18, 0.86, 0.74], { seg: 16 });
    ball(0.0066, d.nose, H, [0, -0.0092, nz + 0.0008], [0.7, 0.9, 0.66], { seg: 10 });
    for (const s of [-1, 1]) ball(0.003, '#050404', H, [s * 0.0064, -0.0026, nz + 0.0071], [0.85, 0.95, 0.6], { seg: 8 });
    // the line of his mouth, a little up at the corners
    for (const s of [-1, 1]) {
      const pts = [[0.0335, -0.0225, 0.026], [0.0325, -0.029, 0.036], [0.028, -0.0335, MZ + ml * 0.2], [0.0205, -0.0315, MZ + ml * 0.62], [0.0102, -0.028, MZ + ml * 0.95], [0.001, -0.0215, MZ + ml * 1.04], [0.0003, -0.0125, nz + 0.003]].map(([x, y, z]) => { const p = V(s * x, y, z).applyMatrix4(hm); K.snap(p, sh ? 0.0004 : 0.0011); return p.applyMatrix4(hi); });
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0013, 5));
      m.userData = { color: '#1d1210', shine: 0 };
      H.add(m);
    }
    // the lower jaw, and what is in it
    add([[0, 0.003, 0, 0.0205, 0.0105], [0, 0.0005, 0.026, 0.019, 0.0105], [0, 0.0018, 0.026 + ml * 0.5, 0.0152, 0.0088], [0, 0.0035, 0.024 + ml * 0.86, 0.01, 0.0062], [0, 0.0045, 0.024 + ml * 0.95, 0.0035, 0.003]], J, 'muzzle', sh ? 1.2 : 0.28, 16);
    ball(0.0148, '#3a1518', J, [0, 0.0078, 0.026 + ml * 0.24], [1.0, 0.26, 2.0]);
    const tm = new THREE.Mesh(loft([[0, 0, 0, 0.0102, 0.003, '#c9606d'], [0, 0.0012, ml * 0.5, 0.0118, 0.0028, '#d46f7b'], [0, -0.0016, ml * 0.92, 0.0127, 0.0028, '#dc7b86'], [0, -0.0106, ml * 1.12, 0.013, 0.0028, '#df828c'], [0, -0.022, ml * 1.16, 0.0116, 0.0026, '#df828c'], [0, -0.0295, ml * 1.165, 0.0077, 0.0023, '#df828c'], [0, -0.0325, ml * 1.165, 0.0023, 0.0015, '#df828c']], 14, 4));
    tm.userData = { shine: 1 };
    this.tongue.add(tm);
    if (sh) {
      // eyebrows and a beard
      for (const s of [-1, 1]) add([[s * 0.013, 0.033, 0.036, 0.0075, 0.0045], [s * 0.0235, 0.0345, 0.0425, 0.0092, 0.0055], [s * 0.034, 0.028, 0.038, 0.0045, 0.003]], H, 'head', 1.1, 10);
      add([[0, -0.002, 0.02, 0.013, 0.006], [0, -0.0095, 0.026 + ml * 0.5, 0.0135, 0.008], [0, -0.0095, 0.026 + ml * 0.86, 0.0062, 0.0055]], J, 'muzzle', 1.9, 12);
    }
    // a collar cut to fit: feel for his neck all the way round, and buckle it there
    const nm4 = new THREE.Matrix4().multiplyMatrices(inv, N.matrixWorld), ni = nm4.clone().invert(), mid = V(0, 0.062, 0.04), ax = V(0, 0.115, 0.055).normalize(), side = V(1, 0, 0), up = V().crossVectors(ax, side), ring = [], RN = 40;
    for (let i = 0; i < RN; i++) {
      const a = (i / RN) * Math.PI * 2, dir = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), p = mid.clone().applyMatrix4(nm4), q = dir.clone().transformDirection(nm4);
      ring.push([dir, K.out(p, q) + len * 0.45 + 0.0015]);
    }
    const CP = [], CI = [], cs = [[-0.0092, 0], [-0.0077, 0.0034], [0.0077, 0.0034], [0.0092, 0]];
    for (let i = 0; i <= RN; i++) { const [dir, r] = ring[i % RN]; for (const [u, o] of cs) { const p = mid.clone().addScaledVector(dir, r + o).addScaledVector(ax, u); CP.push(p.x, p.y, p.z); } }
    for (let i = 0; i < RN; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; CI.push(a, a + 1, b, a + 1, b + 1, b); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(CP, 3));
    cg.setIndex(CI);
    cg.computeVertexNormals();
    this.collar = new THREE.Mesh(cg, mat('#c5281f', 0.6, { side: THREE.DoubleSide }));
    N.add(this.collar);
    const low = ring.reduce((b, q) => (q[0].z > b[0].z ? q : b)), tp = mid.clone().addScaledVector(low[0], low[1] + 0.0065);
    this.tag = new THREE.Group();
    this.tag.add(new THREE.Mesh(new THREE.TorusGeometry(0.0048, 0.0011, 6, 16), mat('#cfd3d6', 0.3, { metalness: 0.85 })), new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.0022, 22).rotateX(Math.PI / 2), mat('#e3b93c', 0.25, { metalness: 0.8 })));
    this.tag.children[1].position.y = -0.0148;
    this.tag.position.copy(tp);
    this.tag.rotation.x = -0.12;
    N.add(this.tag);
    // ---- find out where every hair is, and paint it. Then all of it becomes one skin over the joints
    this.g.updateMatrixWorld(true);
    const top = 0.9, key = `${d.seed}:${sh}`, old = SKINS.find((q) => q.k === key), hide = old ? old.hide : K.skin(lines(-0.135, [0.135, 0.0092]), lines(-0.02, [0.045, 0.0082], [0.3, 0.0165], [0.57, 0.0165], [top, 0.0085]), lines(-0.7, [-0.33, 0.0135], [0.27, 0.0158], [0.52, 0.0085]));
    const col = painter(d), v = V(), n = V(), hv = V(), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), bones = [], bits = [], hinv = new THREE.Matrix4().multiplyMatrices(inv, H.matrixWorld).invert();
    this.g.traverse((o) => { if (o.isBone) o.bi = bones.push(o) - 1; else if (o.isMesh && (o.userData.name || o.userData.lid || o.userData.shine !== undefined)) bits.push(o); });
    if (!old) SKINS.push({ k: key, hide }), SKINS.length > 4 && SKINS.shift();
    const eyeAt = this.lids.map((q) => q.getWorldPosition(V()).applyMatrix4(inv)), nv0 = hide.P.length / 3;
    // the clay knows who it belongs to
    const mine = { P: new Float32Array(hide.P), N: new Float32Array(hide.N), I: hide.I, C: new Float32Array(nv0 * 3), R: new Float32Array(nv0 * 3), F: new Float32Array(nv0), B: new Uint16Array(nv0 * 4), W: new Float32Array(nv0 * 4) }, tall = (p, legs) => { p.y += drop * (legs ? clamp(p.y / 0.3, 0, 1) : 1); return p; };
    if (hide.mine) Object.assign(mine, hide.mine);
    else for (let i = 0; i < nv0; i++) {
      v.fromArray(mine.P, i * 3);
      const w = K.whose(v.x, v.y, v.z, hide.own[i]), legs = w.paint.reduce((a, [k, q]) => a + (k === 'front' || k === 'back' ? q : 0), 0), eye = Math.min(v.distanceTo(eyeAt[0]), v.distanceTo(eyeAt[1])), face = w.paint.reduce((a, [k, q]) => a + (k === 'head' || k === 'muzzle' ? q : 0), 0);
      hv.copy(v).applyMatrix4(hinv);
      mine.F[i] = lerp(w.fur, w.fur * (v.z > 0.2 && v.y > 0.3 ? 1.12 : 0.92), 1 - face) * lerp(1, step(0.015, 0.036, eye), face);
      tall(v, legs > 0.5);
      v.toArray(mine.R, i * 3);
      const c = C(0);
      c.setRGB(0, 0, 0);
      for (const [k, q] of w.paint) { const t = col(v, k, hv); c.r += t.r * q; c.g += t.g * q; c.b += t.b * q; }
      // a little dark round the eyes, and underneath
      c.multiplyScalar(lerp(1, lerp(0.42, 1, step(0.0125, 0.0185, eye)), face) * lerp(0.86, 1, step(-0.75, 0.2, mine.N[i * 3 + 1])));
      c.toArray(mine.C, i * 3);
      w.bones.forEach(([b, q], j) => { mine.B[i * 4 + j] = b.bi; mine.W[i * 4 + j] = q; });
    }
    hide.mine = mine;
    hide.own = null;
    const bake = (L, hair, base) => {
      let nv = base ? nv0 : 0, ni = base ? hide.I.length : 0;
      for (const m of L) nv += m.geometry.attributes.position.count, ni += m.geometry.index.count;
      const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), K3 = new Float32Array(nv * 3), F = new Float32Array(nv), Rs = new Float32Array(nv * 3), B4 = new Uint16Array(nv * 4), W4 = new Float32Array(nv * 4), I3 = new Uint32Array(ni);
      let a = 0, b = 0;
      if (base) {
        for (const [to, k] of [[P, 'P'], [Q, 'N'], [K3, 'C'], [F, 'F'], [Rs, 'R'], [B4, 'B'], [W4, 'W'], [I3, 'I']]) to.set(mine[k]);
        a = nv0;
        b = hide.I.length;
      }
      for (const m of L) {
        const G = m.geometry, p = G.attributes.position, nn = G.attributes.normal, cc = G.attributes.color, u = m.userData, own = u.color && C(u.color).multiplyScalar(u.k || 1);
        M.multiplyMatrices(inv, m.matrixWorld);
        N3.getNormalMatrix(M);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(M);
          n.fromBufferAttribute(nn, i).applyMatrix3(N3).normalize();
          v.toArray(P, (a + i) * 3);
          n.toArray(Q, (a + i) * 3);
          hv.copy(v).applyMatrix4(hinv);
          tall(v);
          const q = own || (u.lid ? col(V(u.lid * 0.04, v.y, v.z), 'head', hv).multiplyScalar(0.42) : u.name ? col(v, u.name, hv) : null);
          if (q) q.toArray(K3, (a + i) * 3);
          else K3.set([cc.getX(i), cc.getY(i), cc.getZ(i)], (a + i) * 3);
          v.toArray(Rs, (a + i) * 3);
          F[a + i] = u.fur || 0;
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
        g.setAttribute('color', new THREE.BufferAttribute(K3, 3));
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
    this.hide = wear(bake(dry, 0, 1), this.skin);
    this.hide.castShadow = true;
    this.gloss = wear(bake(wet), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMap: env, envMapIntensity: 0.6 }));
    this.shell = this.coat ? wear(bake(dry.filter((m) => m.userData.fur), 1, 1), this.coat) : null;
    bits.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); });
    this.g.scale.setScalar(d.size);
  }
  // he needs air too
  bubble(on) {
    if (this.bowl || !on) return;
    const b = (this.bowl = new THREE.Mesh(new THREE.SphereGeometry(0.178, 28, 20), new THREE.MeshStandardMaterial({ color: 0xdfefff, transparent: true, opacity: 0.13, roughness: 0.04, envMap: this.w.env, depthWrite: false }))), r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 10, 30), new THREE.MeshStandardMaterial({ color: '#d9d6cc', roughness: 0.4, metalness: 0.2, envMap: this.w.env }));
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
    // sat down, his front legs are straight and the rest of him is on the grass
    const n = this.nodK, low = 0.1, pitch = lerp(bound + n * 0.2, -Math.asin(clamp((0.372 * l + 0.056 - low) / 0.437, 0.1, 0.85)), k), hy = lerp(this.hy + bob - n * 0.02, low, k) + breath, hz = lerp(HZ, HZ + 0.015, k), P = { y: hy, z: hz };
    this.body.position.set(0, hy, hz);
    this.body.rotation.set(pitch, 0, Math.sin(b) * 0.018 * go);
    const wag = Math.sin(this.t * lerp(5, 21, this.joyK)) * lerp(0.1, 0.62, this.joyK) * (1 - run * 0.7);
    this.body.rotation.y = wag * 0.07 * this.joyK * (1 - go);
    // where the shoulders have got to, so the front feet stay under them
    const sh = hz + (SZ - HZ) * Math.cos(pitch) + (SY - REST) * Math.sin(pitch);
    for (const L of this.legs) {
      // two at a time at a trot, front pair then back pair when he means it
      const trot = L.f ? (L.s < 0 ? 0 : 0.5) : L.s < 0 ? 0.5 : 0, gal = L.f ? (L.s < 0 ? 0 : 0.1) : L.s < 0 ? 0.5 : 0.6, q = (this.p + (run > 0.5 ? gal : trot)) % 1, duty = lerp(0.58, 0.4, run), air = q > duty, u = air ? (q - duty) / (1 - duty) : q / duty;
      const z = L.z + (air ? -Math.cos(u * Math.PI) * A : lerp(A, -A, u)) * go, y = (air ? Math.sin(u * Math.PI) * (0.045 + 0.05 * run) * Math.sqrt(l) : 0) * go, base = L.f ? 0.024 : 0.012;
      const tilt = (L.f ? 0 : -0.28) + (air ? Math.sin(u * Math.PI) * 0.75 : 0) * go;
      if (L.f) this.reach(L, base + y, lerp(z, sh + 0.006, k), tilt * (1 - k), P, pitch);
      else this.reach(L, lerp(base + y, 0.02, k), lerp(z, HZ + 0.135 * l + 0.02, k), lerp(tilt, -1.42, k), P, pitch);
      L.A.rotation.z = L.f ? 0 : L.s * 0.2 * k;
      L.A.position.x = L.x + (L.f ? 0 : L.s * 0.016 * k);
    }
    // the head stays level whatever the rest of him is doing
    const lx = clamp(this.lx, -1.25, 1.25), sn = n > 0.5 ? Math.sin(this.t * 7) * 0.05 * n : 0;
    this.neck.rotation.set(lerp(-pitch * 0.72, 1.86, n) + run * 0.42 + (1 - k) * 0.05 + sn, lx * 0.45, 0, 'YXZ');
    this.head.rotation.set(lerp(-pitch * 0.28, -0.92, n) - run * 0.38 + clamp(-this.ly, -0.7, 0.6) * (1 - n) + sn, lx * 0.55, (this.cock || 0) + (this.shakeT > 0 ? Math.sin(this.t * 34) * 0.5 * clamp(this.shakeT * 2, 0, 1) : 0), 'YXZ');
    if (this.shakeT > 0) this.body.rotation.z += Math.sin(this.t * 34 + 1) * 0.16 * clamp(this.shakeT * 2, 0, 1);
    // mouth
    const pk = this.pantK, open = Math.max(pk * (0.3 + 0.05 * Math.sin(this.t * 15)), this.bark > 0 ? 0.55 * Math.sin(clamp(this.bark / 0.24, 0, 1) * Math.PI) : 0);
    this.jaw.rotation.x = open;
    this.tongue.scale.set(1, 1, 0.55 + 0.45 * pk).multiplyScalar(pk > 0.15 ? 1 : 0.001);
    this.tongue.rotation.x = 0.05 + Math.sin(this.t * 15) * 0.05 * pk;
    // ears: back when he is happy, up when he is listening, flying when he runs
    this.ears.forEach((E, i) => {
      const s = i ? 1 : -1, fl = this.flap * 0.5 + run * 0.5 * Math.abs(Math.sin(b)) + (this.shakeT > 0 ? Math.sin(this.t * 34 + i) * 0.8 : 0);
      if (E.kind === 'flop') E.rotation.set(-fl * 0.3 - this.joyK * 0.12, -s * 0.3, s * (fl * 1.1 + this.alert * 0.16 + 0.03 * Math.sin(this.t * 1.7 + i)));
      else E.rotation.set(-0.04 - this.joyK * 0.4 - fl * 0.6, s * (0.55 + this.joyK * 0.35 - this.alert * 0.3), -s * ((E.kind === 'half' ? 0.42 : 0.24) + this.joyK * 0.25 - this.alert * 0.12));
    });
    // tail
    const up = { curl: 0.95, plume: 0.5, whip: 0.35, stub: 0.6 }[this.d.tail] + this.joyK * 0.2 - this.shy * 1.5, cu = { curl: 0.62, plume: 0.14, whip: 0.1, stub: 0.05 }[this.d.tail] * (1 - this.shy * 1.3);
    this.tail.forEach((q, i) => q.rotation.set((i ? cu : up - pitch * (k > 0.5 ? 0.75 : 0.4)) - run * (i ? 0.02 : 0.35), wag * (i ? 0.75 : 0.9) + (i ? Math.sin(this.t * lerp(5, 21, this.joyK) - i * 0.6) * 0.16 * this.joyK : 0), 0));
    // blinking
    const bl = this.blink > 0 ? 1 : 0;
    this.lids.forEach((q) => { q.rotation.x = lerp(-0.72 + this.joyK * 0.16 - this.shy * 0.2, 0.7, bl); });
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
