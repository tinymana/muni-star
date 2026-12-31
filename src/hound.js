// A dog. Seven kinds of them, sculpted, each with bones of his own, and every one a little different from the next.
// tools/dogs turns the big models into what is in assets/dog. Nothing here is keyframed: he works out where his feet go.
import * as THREE from 'three';
import { makeRng, clamp, lerp, fetchBin, loadImage, LITE } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, ease = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const COLLARS = ['#c5281f', '#1f5fa8', '#2a9d4e', '#f2c230', '#8a3fa8', '#ff7a2f', '#1c1c20'];

// ---------- who he is ----------
// bump: how deep the hair is carved. size: against a dog whose shoulders are at 0.55. coats: what it does to the light hair, what the dark hair turns into, and how much of it
const PLAIN = [1, 1, 1], C3 = (tint = PLAIN, dark = [0, 0, 0], k = 0) => ({ tint, dark, k });
const KINDS = {
  lab: { w: 20, size: 1, t: 'Labrador', coats: [['yellow', C3(), 5], ['red', C3([0.86, 0.56, 0.38]), 3], ['chocolate', C3([0.2, 0.125, 0.095]), 3], ['black', C3([0.034, 0.033, 0.038]), 4]], ears: 'flop' },
  wire: { w: 17, bump: 0.6, size: 0.72, t: 'terrier', coats: [['grizzled', C3(), 5], ['ginger', C3([1.02, 0.66, 0.42]), 3], ['silver', C3([0.72, 0.86, 1.12]), 2], ['dark', C3([0.36, 0.34, 0.36]), 2]], ears: 'half' },
  collie: { w: 15, bump: 0.6, size: 0.95, t: 'collie', coats: [['black', C3(), 5], ['red', C3(PLAIN, [0.2, 0.07, 0.028], 1), 3], ['blue', C3(PLAIN, [0.125, 0.145, 0.175], 1), 2]], ears: 'half' },
  shep: { w: 14, bump: 0.75, size: 1.12, t: 'shepherd', coats: [['black and tan', C3(), 5], ['dark', C3([0.5, 0.4, 0.33]), 2], ['silver', C3([0.8, 1.02, 1.4]), 2]], ears: 'prick' },
  doodle: { w: 12, bump: 0.7, size: 1.03, t: 'poodle', coats: [['apricot', C3(), 5], ['cream', C3([1.2, 1.38, 1.7]), 3], ['chocolate', C3([0.24, 0.17, 0.15]), 2], ['black', C3([0.05, 0.05, 0.058]), 2]], ears: 'flop' },
  dach: { w: 12, size: 0.5, t: 'dachshund', coats: [['black and tan', C3(), 5], ['red', C3([0.95, 0.85, 0.75], [0.235, 0.078, 0.026], 1), 4], ['chocolate', C3([1, 0.88, 0.75], [0.075, 0.03, 0.016], 1), 3]], ears: 'flop' },
  malt: { w: 10, bump: 0.55, size: 0.46, t: 'Maltese', coats: [['white', C3(), 6], ['cream', C3([0.98, 0.82, 0.6]), 2], ['silver', C3([0.42, 0.43, 0.47]), 2]], ears: 'flop' },
};
const REST = ['sofa cushion', 'toast', 'vacuum cleaner', 'waiter', 'burglar', 'wind', 'loaf', 'alarm clock', 'gym teacher', 'mop', 'lawyer', 'old rug', 'potato', 'mayor'];
export function rollDog(seed) {
  const r = makeRng(seed || 1), odds = (L) => { let x = r() * L.reduce((a, q) => a + q[1], 0); return L.find((q) => (x -= q[1]) < 0)[0]; };
  for (let i = 0; i < 5; i++) r();
  const kind = odds(Object.entries(KINDS).map(([k, q]) => [k, q.w])), K = KINDS[kind], coat = odds(K.coats.map((q, i) => [i, q[2]]));
  return { seed, kind, coat, size: K.size * (0.94 + r() * 0.12), tone: 0.93 + r() * 0.14, part: REST[Math.floor(r() * REST.length)] };
}
// what kind of dog that is, as far as anybody can tell
export const looksLike = (d) => `Part ${KINDS[d.kind].t}, part ${d.part}`;

// ---------- the skins ----------
const cache = {}, pic = (url, srgb) => loadImage(url).then((im) => {
  const t = new THREE.Texture(im);
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
});
function skinOf(kind) {
  if (!cache[kind]) {
    const u = `assets/dog/${kind}`;
    cache[kind] = Promise.all([fetchBin(`${u}.bin`), pic(`${u}.webp`, true), pic(`${u}_m.webp`), LITE ? null : pic(`${u}_n.webp`)]).then(([b, map, mask, bumps]) => {
      const n = new Uint32Array(b, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), N = H.nv, q = new Uint16Array(b, 4 + n, N * 4), P = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = H.lo[k] + (q[i * 4 + k] / 65535) * (H.hi[k] - H.lo[k]);
      let o = 4 + n + N * 8;
      const g = new THREE.BufferGeometry(), take = (T, c, norm) => { const a = new THREE.BufferAttribute(new T(b, o, N * c), c, norm); o += N * c * T.BYTES_PER_ELEMENT; return a; };
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', take(Int8Array, 4, true));
      g.setAttribute('uv', take(Uint16Array, 2, true));
      g.setAttribute('skinIndex', take(Uint8Array, 4));
      g.setAttribute('skinWeight', take(Uint8Array, 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, H.ni), 1));
      return { H, g, map, mask, bumps, P };
    });
    cache[kind].catch(() => delete cache[kind]);
  }
  return cache[kind];
}
// his hair, dyed; eyes that shut; and a nose that shines
function coatOf(S, d, env) {
  const K = KINDS[d.kind].coats[d.coat][1], m = new THREE.MeshStandardMaterial({ map: S.map, normalMap: S.bumps, normalScale: new THREE.Vector2(1, 1).multiplyScalar(KINDS[d.kind].bump || 1), roughness: 1, envMap: env, envMapIntensity: 0.34 }), u = (m.userData.u = {
    uDogM: { value: S.mask }, uDogT: { value: V(...K.tint).multiplyScalar(d.tone) }, uDogD: { value: V(...K.dark).multiplyScalar(d.tone) }, uDogK: { value: K.k }, uDogB: { value: 0 },
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDogM; uniform vec3 uDogT, uDogD; uniform float uDogK, uDogB; vec3 dogM;')
      .replace('#include <map_fragment>', `#include <map_fragment>
{ dogM = texture2D(uDogM, vMapUv).rgb; vec3 c = diffuseColor.rgb; float L = dot(c, vec3(0.3, 0.59, 0.11)), k = uDogK * smoothstep(0.2, 0.055, L);
  vec3 h = mix(c * uDogT, uDogD * (0.55 + L * 26.0), k);
  c = mix(c, min(h, vec3(0.94)), dogM.r);
  // shut: the lid is the colour of the hair round about, with a dark line where they meet
  vec3 lid = textureLod(map, vMapUv, 5.0).rgb * uDogT * 0.62;
  diffuseColor.rgb = mix(c, lid, dogM.g * uDogB); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1.0, 0.22, dogM.b * (1.0 - dogM.g * uDogB));');
  };
  m.customProgramCacheKey = () => 'dog';
  return m;
}

// ---------- the dog ----------
const XX = V(1, 0, 0), QQ = new THREE.Quaternion();
// straight down is nothing, and further back is more
const slant = (a, b) => Math.atan2(a[2] - b[2], a[1] - b[1]);
const turn = (y, z, a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
export class Hound {
  constructor(world, dna) {
    this.w = world;
    this.d = dna;
    this.g = new THREE.Group();
    this.g.scale.setScalar(dna.size);
    this.t = Math.random() * 9;
    this.x = this.z = this.yaw = this.v = this.y = this.p = 0;
    this.sit = this.sitK = this.nod = this.nodK = this.joy = this.joyK = this.pant = this.pantK = this.flap = this.alert = this.shy = this.cock = this.bark = this.shakeT = 0;
    this.look = null;
    this.lx = this.ly = 0;
    this.bin = [];
    this.live = false;
    this.ready = skinOf(dna.kind).then((S) => this.gone || this.build(S)).catch((e) => console.warn('dog', e));
  }
  build(S) {
    const H = S.H, L = H.bones, W = [], J = (this.J = {}), leg = (n) => /^[FB][RL]/.test(n), at = (i) => L[i].h;
    // legs hang down their own length. Everything else sits square
    L.forEach((b, i) => {
      const j = (J[b.n] = W[i] = new THREE.Bone()), up = b.p;
      if (up < 0) {
        j.position.set(...b.h);
        return this.g.add(j);
      }
      if (leg(b.n) && leg(L[up].n)) j.position.set(b.h[0] - at(up)[0], -hyp(b.h[1] - at(up)[1], b.h[2] - at(up)[2]), 0);
      else j.position.set(b.h[0] - at(up)[0], b.h[1] - at(up)[1], b.h[2] - at(up)[2]);
      W[up].add(j);
    });
    const inv = L.map((b) => new THREE.Matrix4().makeRotationX(leg(b.n) ? slant(b.h, b.t) : 0).setPosition(...b.h).invert());
    this.sk = new THREE.Skeleton(W, inv);
    this.mat = coatOf(S, this.d, this.w.env);
    this.bin.push(this.mat);
    const m = (this.hide = new THREE.SkinnedMesh(S.g, this.mat));
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.g.add(m);
    m.bind(this.sk, new THREE.Matrix4());
    // the lengths of him
    const bone = (n) => L.find((b) => b.n === n), pel = bone('pelvis').h, mid = bone('chest').h, K = (this.K = { pel, mid, neck: bone('neck').h, head: bone('head').h, nose: H.nose });
    this.legs = ['BR', 'BL', 'FR', 'FL'].map((n) => {
      const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((q) => bone(n + q)), f = n[0] === 'F', root = f ? mid : pel;
      // what stands on the grass: under the wrist in front, the toes behind
      return { f, s: n[1] === 'R' ? -1 : 1, A: J[`${n}a`], B: J[`${n}b`], C: J[`${n}c`], E: J[`${n}d`], a: hyp(b.h[1] - a.h[1], b.h[2] - a.h[2]), b: hyp(c.h[1] - b.h[1], c.h[2] - b.h[2]), H: [a.h[1] - root[1], a.h[2] - root[2]], g: [c.t[1], c.t[2]], w: [c.h[1] - c.t[1], c.h[2] - c.t[2]], c: hyp(c.h[1] - c.t[1], c.h[2] - c.t[2]), c0: slant(c.h, c.t), e0: d ? slant(d.h, d.t) : 0, x0: J[`${n}a`].position.x };
    });
    const F = this.legs.filter((q) => q.f), B = this.legs.filter((q) => !q.f), mean = (a, k) => (k(a[0]) + k(a[1])) / 2;
    K.fz = mean(F, (q) => q.g[1]);
    K.bz = mean(B, (q) => q.g[1]);
    this.l = (pel[1] + B[0].H[0]) / 0.42;
    // how he sits: the end of him on the grass, and the front of him held up by straight legs
    const dy = mid[1] - pel[1] + F[0].H[0], dz = mid[2] - pel[2] + F[0].H[1], end = [-(pel[1] - B[0].g[0]) * 0.34, bone('tail0').h[2] - pel[2] + 0.02], tall = F[0].g[0] + F[0].w[0] + (F[0].a + F[0].b) * 0.975;
    let lo = -1.15, hi = 0;
    for (let i = 0; i < 24; i++) {
      const p = (lo + hi) / 2, y = 0.012 - turn(...end, p)[0] + turn(dy, dz, p)[0];
      if (y > tall) lo = p;
      else hi = p;
    }
    K.sp = lo;
    K.sy = 0.012 - turn(...end, lo)[0];
    K.sz = pel[2];
    // and how far down his neck has to go before his nose is in the grass
    const nk = [K.head[1] - K.neck[1], K.head[2] - K.neck[2]], ns = [K.nose[1] - K.head[1], K.nose[2] - K.head[2]];
    K.nh = 0.74;
    for (K.bow = 0.16; K.bow < 0.62; K.bow += 0.04) {
      const base = pel[1] + turn(K.neck[1] - pel[1], K.neck[2] - pel[2], K.bow)[0] - 0.02;
      for (K.na = 0.4; K.na < 1.85 && base + turn(...nk, K.na)[0] + turn(...ns, K.nh)[0] > 0.04; ) K.na += 0.02;
      if (K.na < 1.8) break;
    }
    // tail
    this.tail = [0, 1, 2, 3].map((i) => J[`tail${i}`]);
    const t0 = bone('tail0').h, t3 = bone('tail3').t;
    K.down = Math.atan2(t0[1] - t3[1], t0[2] - t3[2]);
    this.tail.forEach((q, i) => { const b = bone(`tail${i}`), e = hyp(b.t[1] - b.h[1], b.t[2] - b.h[2]) || 1; q.ax = V(0, -(b.t[2] - b.h[2]) / e, (b.t[1] - b.h[1]) / e); });
    this.neck = J.neck;
    this.head = J.head;
    this.jaw = J.jaw;
    this.ears = [J.ear0, J.ear1];
    this.buckle(S, K);
    this.live = true;
    if (this.want !== undefined) this.dressUp(this.want);
    if (this.air_) this.bubble(true);
    this.pose(0);
  }
  std(color, roughness, more = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, envMap: this.w.env, envMapIntensity: 0.6, ...more });
    this.bin.push(m);
    return m;
  }
  // a collar cut to fit: feel for his neck all the way round, a little above the shoulders
  buckle(S, K) {
    const n = [K.head[1] - K.neck[1], K.head[2] - K.neck[2]], l = hyp(...n), u = [n[0] / l, n[1] / l], c = [K.neck[1] + n[0] * 0.62, K.neck[2] + n[1] * 0.62], N = 64, R = new Float32Array(N), P = S.P;
    const jn = S.g.attributes.skinIndex, own = S.H.bones.map((b) => /neck|head|chest/.test(b.n));
    for (let i = 0; i < P.length; i += 3) {
      if (!own[jn.getX(i / 3)]) continue;
      const y = P[i + 1] - c[0], z = P[i + 2] - c[1];
      if (Math.abs(y * u[0] + z * u[1]) > 0.016) continue;
      const x = P[i], q = z * u[0] - y * u[1], r = hyp(x, q), a = Math.floor(((Math.atan2(x, q) / 6.2832 + 1) % 1) * N);
      if (r < 0.17) R[a] = Math.max(R[a], r);
    }
    for (let k = 0; k < 9; k++) for (let i = 0; i < N; i++) if (!R[i]) R[i] = Math.max(R[(i + 1) % N], R[(i + N - 1) % N]) * 0.98;
    const s = Float32Array.from(R, (_, i) => { let v = 0; for (let k = -5; k <= 5; k++) v += R[(i + k + N) % N] / 11; return Math.max(v, R[i] * 0.985) + 0.003; }), w = 0.0095, pos = [], idx = [];
    // four corners all the way round, so that it has a thickness
    for (let i = 0; i <= N; i++) {
      const a = ((i + 0.5) / N) * 6.2832, r = s[i % N];
      for (const [d, h] of [[0, -w], [0.004, -w], [0.004, w], [0, w]]) { const q = Math.cos(a) * (r + d), x = Math.sin(a) * (r + d); pos.push(x, c[0] - K.neck[1] + u[0] * h - u[1] * q, c[1] - K.neck[2] + u[1] * h + u[0] * q); }
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    this.collar = new THREE.Mesh(g, this.std('#c5281f', 0.55, { side: THREE.DoubleSide }));
    this.collar.castShadow = true;
    // his name, in brass, under his chin
    const f = s[0] + 0.006, t = (this.tag = new THREE.Group()), brass = this.std('#d8b04a', 0.28, { metalness: 0.9 }), disc = new THREE.CylinderGeometry(0.0115, 0.0115, 0.0024, 22).rotateX(Math.PI / 2).translate(0, -0.0165, 0), ring = new THREE.TorusGeometry(0.0052, 0.0012, 6, 16).translate(0, -0.003, 0);
    t.add(new THREE.Mesh(disc, brass), new THREE.Mesh(ring, brass));
    t.position.set(0, c[0] - K.neck[1] - u[0] * w - u[1] * f, c[1] - K.neck[2] - u[1] * w + u[0] * f);
    this.bin.push(g, disc, ring);
    this.neck.add(this.collar, t);
    this.collar.visible = t.visible = false;
  }
  // he needs air too
  bubble(on) {
    this.air_ = on;
    if (this.bowl || !on || !this.live) return;
    const K = this.K, r = hyp(K.nose[1] - K.head[1], K.nose[2] - K.head[2]) * 0.86 + 0.02, g = new THREE.SphereGeometry(r, 28, 20), q = new THREE.TorusGeometry(r * 0.62, 0.012, 8, 28);
    const b = (this.bowl = new THREE.Mesh(g, this.std('#dfefff', 0.04, { transparent: true, opacity: 0.13, depthWrite: false }))), rim = new THREE.Mesh(q, this.std('#c9ced3', 0.35, { metalness: 0.6 }));
    b.position.set(0, (K.nose[1] - K.head[1]) * 0.5 + 0.02, (K.nose[2] - K.head[2]) * 0.46);
    b.renderOrder = 5;
    rim.position.set(0, b.position.y - r * 0.66, b.position.z - r * 0.42);
    rim.rotation.x = 1.0;
    this.bin.push(g, q);
    this.head.add(b, rim);
  }
  dressUp(c) {
    this.want = c;
    if (!this.live) return;
    this.collar.visible = this.tag.visible = !!c;
    if (c) this.collar.material.color.set(c);
  }

  // ---------- holding himself ----------
  // put a foot down at y, z, tipped forward by tilt, and let the joints work it out. o, a: where the bone it hangs from is, and which way that leans
  reach(L, y, z, tilt, o, a) {
    const [wy, wz] = turn(L.w[0], L.w[1], tilt), [dy, dz] = turn(y + wy - o[0], z + wz - o[1], -a), Y = dy - L.H[0], Z = dz - L.H[1], D = clamp(hyp(Y, Z), 0.02, L.a + L.b - 0.0008), to = Math.atan2(-Z, -Y);
    const q = Math.acos(clamp((L.a * L.a + D * D - L.b * L.b) / (2 * L.a * D), -1, 1)), t1 = to + (L.f ? q : -q), ky = -Math.cos(t1) * L.a, kz = -Math.sin(t1) * L.a, t2 = Math.atan2(-(-Math.sin(to) * D - kz), -(-Math.cos(to) * D - ky));
    L.A.rotation.x = t1;
    L.B.rotation.x = wrap(t2 - t1);
    L.C.rotation.x = wrap(L.c0 + tilt - a - t2);
    // toes stay on the grass for as long as they can
    if (L.E) L.E.rotation.x = L.e0 - L.c0 - tilt * (L.up ? 0.55 : 1);
  }
  pose(dt) {
    if (!this.live) return;
    const K = this.K, J = this.J, v = this.v / this.d.size, run = clamp((v - 2.6) / 1.6, 0, 1), go = clamp(v / 0.5, 0, 1), k = this.sitK, l = this.l, e = k * k * (3 - 2 * k);
    const f = lerp(1.5, 2.9, clamp(v / 4.5, 0, 1)) / Math.sqrt(l), A = clamp(v / f / 2.1, 0, 0.17 * l + 0.03 * run);
    this.p = (this.p + f * dt * go) % 1;
    const b = this.p * Math.PI * 2, bound = Math.sin(b) * 0.13 * run, bob = Math.abs(Math.sin(b * (run > 0.5 ? 0.5 : 1))) * (0.006 + 0.035 * run) * go, breath = Math.sin(this.t * lerp(2.2, 15, this.pantK)) * 0.0024 * (1 - go), n = this.nodK * (1 - e * 0.8);
    const P = J.pelvis, sh = this.shakeT > 0 ? clamp(this.shakeT * 2, 0, 1) : 0, wag = Math.sin(this.t * lerp(5, 21, this.joyK)) * lerp(0.1, 0.62, this.joyK) * (1 - run * 0.7);
    // sat down, his front legs are straight and the rest of him is on the grass
    const pitch = lerp(bound + n * K.bow, K.sp, e), flex = lerp(-Math.sin(b + 0.9) * 0.16 * run, 0.06, e), hy = lerp(K.pel[1] - 0.012 * go - 0.03 * run + bob - n * 0.02, K.sy, e) + breath + Math.sin(e * Math.PI) * 0.02, hz = lerp(K.pel[2], K.sz, e);
    P.position.set(0, hy, hz);
    P.rotation.set(pitch, wag * 0.07 * this.joyK * (1 - go), Math.sin(b) * 0.018 * go + Math.sin(this.t * 34 + 1) * 0.16 * sh);
    J.chest.rotation.set(flex, Math.sin(b) * 0.03 * go * (1 - run) - wag * 0.05 * this.joyK * (1 - go), Math.sin(this.t * 34) * 0.12 * sh);
    const [cy, cz] = turn(K.mid[1] - K.pel[1], K.mid[2] - K.pel[2], pitch), O = [hy + cy, hz + cz], hip = [hy, hz];
    for (const L of this.legs) {
      const o = L.f ? O : hip, a = L.f ? pitch + flex : pitch, root = turn(L.H[0], L.H[1], a), under = o[1] + root[1];
      // two at a time at a trot, front pair then back pair when he means it
      const trot = L.f ? (L.s < 0 ? 0 : 0.5) : L.s < 0 ? 0.5 : 0, gal = L.f ? (L.s < 0 ? 0 : 0.1) : L.s < 0 ? 0.5 : 0.6, q = (this.p + (run > 0.5 ? gal : trot)) % 1, duty = lerp(0.58, 0.4, run), air = q > duty, u = air ? (q - duty) / (1 - duty) : q / duty;
      // stood still, every foot is where he happened to leave it
      const home = lerp(L.g[1], L.f ? K.fz : K.bz, go), lift = air ? Math.sin(u * Math.PI) : 0, z = home + (air ? -Math.cos(u * Math.PI) * A : lerp(A, -A, u)) * go, y = L.g[0] + lift * (0.045 + 0.05 * run) * Math.sqrt(l) * go;
      const push = air ? 0 : clamp((u - 0.72) / 0.28, 0, 1) * 0.45, tilt = (lift * (L.f ? 0.95 : 0.75) + push * (L.f ? 0.5 : 1)) * go;
      L.up = air && go > 0.1;
      if (L.f) this.reach(L, y, lerp(z, under - L.w[1] - 0.022, e), tilt * (1 - e), o, a);
      else this.reach(L, lerp(y, L.g[0] * 0.75, e), lerp(z, under + 0.03 + L.c, e), lerp(tilt, -1.36 - L.c0, e), o, a);
      L.A.rotation.z = L.f ? 0 : L.s * 0.2 * e;
      L.A.position.x = L.x0 + (L.f ? 0 : L.s * 0.012 * e);
    }
    // the head stays level whatever the rest of him is doing
    const lx = clamp(this.lx, -1.25, 1.25), sn = n > 0.5 ? Math.sin(this.t * 7) * 0.05 * n : 0, lean = pitch + flex, woof = this.bark > 0 ? Math.sin(clamp(this.bark / 0.24, 0, 1) * Math.PI) : 0;
    const nk = lerp(-lean * 0.75 + run * 0.4 - 0.03 * go, K.na - lean, n) + sn, hd = lerp(-lean * 0.25 - run * 0.36, K.nh - K.na, n) + clamp(-this.ly, -0.7, 0.6) * (1 - n) + sn - woof * 0.16;
    this.neck.rotation.set(nk, lx * 0.45, 0, 'YXZ');
    this.head.rotation.set(hd, lx * 0.55, (this.cock || 0) + Math.sin(this.t * 34) * 0.5 * sh, 'YXZ');
    // mouth: he was sculpted with it open, so this is mostly about shutting it
    const pk = this.pantK, open = Math.max(pk * (0.92 + 0.1 * Math.sin(this.t * 15)), woof * 1.9);
    this.jaw.rotation.x = lerp(-0.155, 0.02, open);
    // ears: back when he is happy, up when he is listening, flying when he runs
    const kind = KINDS[this.d.kind].ears;
    this.ears.forEach((E, i) => {
      const s = i ? -1 : 1, fl = this.flap * 0.5 + run * 0.5 * Math.abs(Math.sin(b)) + (sh ? Math.sin(this.t * 34 + i) * 0.8 * sh : 0);
      if (kind === 'prick') E.rotation.set(-(0.42 * this.joyK + 0.8 * this.shy + fl * 0.6) + 0.12 * this.alert, -s * 0.35 * this.joyK, -s * (0.16 * this.joyK + 0.3 * this.shy));
      else E.rotation.set(-fl * 0.3 - this.joyK * 0.12, -s * 0.12 * this.joyK, s * ((kind === 'half' ? 0.6 : 1) * (fl * 0.95 + this.alert * 0.16) + 0.025 * Math.sin(this.t * 1.7 + i)));
    });
    // tail: out behind him when he sits, up when he is pleased, and under him when he is not
    const hang = Math.max(0, K.down), sat = hang ? hang - pitch - 0.1 : -pitch * 0.55, up = lerp(this.joyK * 0.3 + run * hang * 0.75 + go * 0.12, sat, e) - this.shy * (hang ? 0.45 : 1.3);
    this.tail.forEach((q, i) => {
      const w = wag * (i ? 0.42 : 0.62) + (i ? Math.sin(this.t * lerp(5, 21, this.joyK) - i * 0.7) * 0.14 * this.joyK : 0);
      q.quaternion.setFromAxisAngle(XX, up * [0.62, 0.24, 0.1, 0.04][i]).multiply(QQ.setFromAxisAngle(q.ax, w));
    });
    this.mat.userData.u.uDogB.value = this.blink > 0 ? 1 : 0;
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
    this.gone = true;
    this.g.removeFromParent();
    // the skin and the paint belong to every dog like him
    this.bin.forEach((o) => o.dispose());
    if (this.sk) this.sk.dispose();
  }
}
