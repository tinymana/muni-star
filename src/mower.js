// The city owns one mower and Merle has been on it since 1991. You hear him a hole before you see him. Then he is cutting your fairway.
// He gets out of the way once he notices you, he goes around your ball most of the time, and nothing he does ever changes where a shot ends up.
import * as THREE from 'three';
import { S } from './course.js';
import { Mate } from './mates.js';
import { clamp, damp, lerp, smoothstep } from './util.js';

const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pick = (a) => a[Math.floor(Math.random() * a.length)];
export const MOWN = ['mulligan', 'coyote', 'harbor'];
const PAINT = { mulligan: '#d8571f', coyote: '#c9952b', harbor: '#2f6f8f' };
const LOOK = { sex: 'male', build: 0.35, face: 3, age: 0.85, skin: '#c98d6c', hair: 'short', hairColor: '#d9d6cf', eyes: '#5d7f94', beard: 0.8, hat: 'cap', hatColor: '#4f6b3a', shirt: '#7d8a5c', shirt2: '#f4efe2', pattern: 'solid', pants: '#4a4438', shoes: '#5a4632', glove: false, height: 0.97 };
// what he says. The recordings are in call_merle, in this order
export const MERLE = {
  hi0: "Morning! Or afternoon. I've been out here a while.",
  hi1: "You play on through! I'll go around you!",
  hi2: "The grass don't stop, so I don't stop.",
  sorry0: "Oh! Didn't see you there! Go ahead!",
  sorry1: "Go ahead, go ahead! I'll shut her down!",
  duck0: 'Hey! I got a hard hat, but I do not like to use it!',
  duck1: 'Close one! The last fella got the windshield. I used to have a windshield.',
  chop: 'Uh oh. Was that yours? I got most of it.',
  horn: "I can't hear you! I'm on a mower!",
  bye0: 'Fix your divots! I count them!',
  bye1: "Watch your feet, it's wet. The sprinkler guy fell asleep again. I'm the sprinkler guy.",
  bye2: 'Thirty five years, one mower. We do not talk about the other mower.',
};
const FRONT = 0.265, BACK = 0.21, AX = 0.52, REAR = -0.92, WIDE = 0.6;

// everything he rides on. It answers to the same names a cart does, so anybody can sit in it
class Rig {
  constructor(world, course, id) {
    this.w = world;
    this.c = course;
    this.x = this.z = this.y = this.yaw = this.v = this.steer = this.pitch = this.roll = this.up = this.turn = 0;
    this.lift = 1;
    this.g = new THREE.Group();
    this.g.userData.weight = [1.2, 0.6];
    this.body = new THREE.Group();
    this.g.add(this.body);
    this.seat = new THREE.Group();
    this.seat.position.set(0, 0.3, -0.33);
    this.body.add(this.seat);
    this.bin = [];
    this.build(PAINT[id] || PAINT.mulligan);
    world.scene.add(this.g);
  }
  std(color, roughness = 0.6, metalness = 0, more = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: this.w.env, envMapIntensity: 0.7, ...more });
    this.bin.push(m);
    return m;
  }
  put(to, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    this.bin.push(geo);
    return m;
  }
  build(paint) {
    const P = this.std(paint, 0.42, 0.05), K = this.std('#1d1e20', 0.7), D = this.std('#2b2d30', 0.55, 0.35), M = this.std('#a7abae', 0.35, 0.85), R = this.std('#17181a', 0.92), Y = this.std('#e8c33a', 0.5), C = this.std('#efe9da', 0.6), B = this.body;
    // a box with its edges eased, w by h by l, standing on y = 0
    const soft = (w, h, l, r = 0.04) => {
      const s = new THREE.Shape(), a = w / 2 - r, b = l / 2 - r;
      s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(a + r, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, b + r); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-a - r, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
      const e = Math.min(r * 0.7, 0.03), g = new THREE.ExtrudeGeometry(s, { depth: h - e * 2, bevelEnabled: true, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 3, curveSegments: 5 });
      return g.rotateX(-Math.PI / 2).translate(0, e, 0);
    }, rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 12);
    // frame, deck and the step up
    this.put(B, soft(0.44, 0.14, 1.9, 0.03), D, 0, 0.36, -0.28);
    this.put(B, soft(1.02, 0.045, 0.62, 0.05), K, 0, 0.285, 0.14);
    for (let i = 0; i < 5; i++) this.put(B, new THREE.BoxGeometry(0.88, 0.008, 0.018), D, 0, 0.334, -0.04 + i * 0.09);
    this.put(B, soft(0.66, 0.3, 0.44, 0.06), K, 0, 0.44, -0.4);
    // fenders over the front wheels
    for (const s of [-1, 1]) {
      this.put(B, new THREE.CylinderGeometry(0.33, 0.33, 0.27, 20, 1, true, -0.2, 1.95).rotateZ(Math.PI / 2), this.std(paint, 0.42, 0.05, { side: THREE.DoubleSide }), s * WIDE, 0.27, AX - 0.02);
      this.put(B, rod(0.018, 0.34), M, s * 0.42, 0.98, -0.42);
      this.put(B, rod(0.022, 0.26), K, s * 0.42, 1.14, -0.3, Math.PI / 2);
    }
    // the engine under its hood, with the city's name on it
    this.put(B, soft(0.74, 0.46, 0.78, 0.1), P, 0, 0.5, -1.0);
    this.put(B, soft(0.6, 0.05, 0.6, 0.08), C, 0, 0.945, -1.0);
    this.put(B, soft(0.52, 0.3, 0.03, 0.012), K, 0, 0.57, -1.4);
    for (let i = 0; i < 5; i++) this.put(B, new THREE.BoxGeometry(0.46, 0.014, 0.012), D, 0, 0.63 + i * 0.05, -1.42);
    this.put(B, rod(0.028, 0.34), M, 0.27, 1.1, -1.2);
    this.put(B, rod(0.034, 0.05), K, 0.27, 1.27, -1.2);
    const cv = document.createElement('canvas'), x = cv.getContext('2d');
    [cv.width, cv.height] = [512, 160];
    x.fillStyle = '#f6f0e0';
    x.textAlign = 'center';
    x.font = 'italic 800 74px Kanit, sans-serif';
    x.fillText('PARKS DEPT.', 256, 78);
    x.font = '700 38px "Barlow Condensed", sans-serif';
    x.fillText('CITY OF MULLIGAN  \u00b7  UNIT 1', 256, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.bin.push(t);
    const dm = this.std('#ffffff', 0.5, 0, { map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [-1, 1]) this.put(B, new THREE.PlaneGeometry(0.62, 0.194), dm, s * 0.3725, 0.75, -1.0, 0, (s * Math.PI) / 2).castShadow = false;
    // seat, somebody's old cushion on it, roll bar, and the light that goes round
    this.put(B, soft(0.5, 0.1, 0.46, 0.06), K, 0, 0.735, -0.38);
    this.put(B, soft(0.44, 0.035, 0.4, 0.06), this.std('#7a3d34', 0.95), 0, 0.828, -0.37);
    this.put(B, soft(0.48, 0.46, 0.09, 0.03), K, 0, 0.83, -0.63, -0.12);
    const bar = new THREE.CatmullRomCurve3([[-0.4, 0.5, -0.66], [-0.4, 1.4, -0.7], [-0.4, 1.9, -0.72], [-0.33, 1.99, -0.72], [0.33, 1.99, -0.72], [0.4, 1.9, -0.72], [0.4, 1.4, -0.7], [0.4, 0.5, -0.66]].map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.1);
    this.put(B, new THREE.TubeGeometry(bar, 60, 0.026, 10), K);
    this.put(B, rod(0.05, 0.04), K, 0, 2.03, -0.72);
    this.amber = this.std('#e8901c', 0.25, 0, { emissive: '#ff8a10', emissiveIntensity: 0.4 });
    this.put(B, new THREE.CapsuleGeometry(0.042, 0.05, 6, 14), this.amber, 0, 2.09, -0.72);
    // the wheel, its column, two levers, and coffee
    this.put(B, rod(0.03, 0.72), K, 0, 0.7, 0.3, -0.5);
    this.put(B, soft(0.3, 0.2, 0.12, 0.03), K, 0, 0.76, 0.3, -0.45);
    this.hand = new THREE.Group();
    this.hand.position.set(0, 1.045, 0.14);
    this.hand.rotation.x = 0.62;
    B.add(this.hand);
    this.spin = new THREE.Group();
    this.hand.add(this.spin);
    this.put(this.spin, new THREE.TorusGeometry(0.17, 0.014, 10, 30).rotateX(Math.PI / 2), K);
    for (let i = 0; i < 3; i++) this.put(this.spin, new THREE.BoxGeometry(0.16, 0.012, 0.03).translate(0.08, -0.01, 0), D, 0, 0, 0, 0, (i * Math.PI * 2) / 3 + 0.5);
    this.put(this.spin, rod(0.035, 0.03), K);
    for (const s of [0, 1]) this.put(B, rod(0.009, 0.3), M, 0.34 + s * 0.05, 0.86, -0.06, 0.25), this.put(B, new THREE.SphereGeometry(0.026, 12, 8), s ? Y : this.std('#c0392b', 0.4), 0.34 + s * 0.05, 1.01, -0.02);
    this.put(B, new THREE.CylinderGeometry(0.04, 0.033, 0.11, 16), C, -0.36, 0.99, -0.12);
    this.put(B, soft(0.12, 0.05, 0.12, 0.02), K, -0.36, 0.9, -0.12);
    this.put(B, rod(0.014, 0.5), K, -0.36, 0.66, -0.12);
    // wheels: two that pull, and one at the back that steers
    this.wheels = [[-WIDE, AX, FRONT, 0.24], [WIDE, AX, FRONT, 0.24], [0, REAR, BACK, 0.2]].map(([wx, wz, r, w]) => {
      const p = new THREE.Group(), s = new THREE.Group();
      p.position.set(wx, r, wz);
      p.add(s);
      this.g.add(p);
      this.put(s, new THREE.CylinderGeometry(r * 0.94, r * 0.94, w, 26).rotateZ(Math.PI / 2), R);
      for (const k of [-1, 1]) this.put(s, new THREE.TorusGeometry(r - 0.035, 0.036, 10, 26).rotateY(Math.PI / 2), R, k * (w / 2 - 0.03));
      this.put(s, new THREE.CylinderGeometry(r * 0.52, r * 0.52, w + 0.03, 20).rotateZ(Math.PI / 2), C);
      for (let i = 0; i < 5; i++) for (const k of [-1, 1]) this.put(s, new THREE.CylinderGeometry(0.012, 0.012, 0.012, 6).rotateZ(Math.PI / 2), D, k * (w / 2 + 0.018), Math.cos(i * 1.257) * r * 0.32, Math.sin(i * 1.257) * r * 0.32);
      return { p, s, r, back: wz < 0 };
    });
    this.put(B, rod(0.03, 1.1).rotateZ(Math.PI / 2), D, 0, 0.29, AX);
    // three reels: two out in front, one in the middle to catch what they miss
    this.reels = [[-0.62, 1.12], [0.62, 1.12], [0, -0.14]].map(([rx, rz]) => {
      const u = new THREE.Group(), s = new THREE.Group(), W = 0.68;
      u.position.set(rx, 0, rz);
      B.add(u);
      s.position.set(0, 0.125, 0);
      u.add(s);
      for (let i = 0; i < 8; i++) {
        const c = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => { const a = (i / 8) * 6.283 + k * 0.13; return new THREE.Vector3(((k - 3) / 6) * (W - 0.08), Math.cos(a) * 0.085, Math.sin(a) * 0.085); }));
        this.put(s, new THREE.TubeGeometry(c, 8, 0.007, 4), M);
      }
      this.put(s, rod(0.016, W).rotateZ(Math.PI / 2), M);
      for (const k of [-1, 1]) {
        this.put(s, rod(0.082, 0.01).rotateZ(Math.PI / 2), D, k * (W / 2 - 0.05));
        this.put(u, soft(0.035, 0.2, 0.4, 0.015), P, k * (W / 2), 0.05, 0);
        this.put(u, rod(0.036, W).rotateZ(Math.PI / 2), D, 0, 0.038, k * 0.17);
      }
      this.put(u, new THREE.CylinderGeometry(0.15, 0.15, W, 18, 1, true, Math.PI * 0.62, 1.5).rotateZ(Math.PI / 2), this.std(paint, 0.45, 0.05, { side: THREE.DoubleSide }), 0, 0.135, 0);
      // the arm that picks it up
      const link = (A, B2, r) => {
        const f = new THREE.Vector3(...A), d = new THREE.Vector3(...B2).sub(f), l = d.length(), e = this.put(u, rod(r, l), D);
        e.position.copy(f).addScaledVector(d, 0.5);
        e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      };
      if (rz > 0) {
        link([-rx * 0.55, 0.33, AX - rz + 0.02], [0, 0.29, -0.06], 0.026);
        link([-W / 2, 0.24, -0.02], [0, 0.29, -0.06], 0.016);
        link([W / 2, 0.24, -0.02], [0, 0.29, -0.06], 0.016);
      } else link([0, 0.2, 0], [0, 0.4, 0], 0.024);
      return { u, s };
    });
    // what comes out of them
    const N = 70, a = new Float32Array(N * 3).map(() => Math.random()), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('a', new THREE.BufferAttribute(a, 3));
    this.u = { uT: { value: 0 }, uK: { value: 0 }, uH: { value: innerHeight * 0.9 }, uL: { value: this.w.dir ? clamp(this.w.dir.intensity / 3, 0.15, 1) : 1 } };
    const pm = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 a; uniform float uT, uK, uH; varying float vA; varying float vC;
        void main() {
          float t = fract(a.x + uT * 1.7), i = floor(a.y * 3.0), x = i < 1.0 ? -0.62 : i < 2.0 ? 0.62 : 0.0, z = i < 2.0 ? 1.0 : -0.26;
          vec3 p = vec3(x + (fract(a.y * 3.0) - 0.5) * 0.6, 0.12 + t * (0.35 + a.z * 0.5) - t * t * 0.9, z - t * (0.35 + a.z * 0.7));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(0.017 * uH / -mv.z, 1.0, 5.0);
          vA = uK * smoothstep(1.0, 0.55, t) * smoothstep(60.0, 25.0, -mv.z);
          vC = a.z;
        }`,
      fragmentShader: 'uniform float uL; varying float vA; varying float vC; void main() { if (vA < 0.02) discard; gl_FragColor = vec4(mix(vec3(0.20, 0.34, 0.08), vec3(0.42, 0.56, 0.18), vC) * uL, vA); }',
    });
    this.bin.push(g, pm);
    this.chaff = new THREE.Points(g, pm);
    this.chaff.frustumCulled = false;
    this.g.add(this.chaff);
  }
  place(x, z, yaw) {
    [this.x, this.z, this.yaw, this.v] = [x, z, yaw, 0];
    this.settle(1);
  }
  settle(k, dt = 0) {
    const c = this.c, s = Math.sin(this.yaw), q = Math.cos(this.yaw), h = [[WIDE, AX], [-WIDE, AX], [0, REAR]].map(([x, z]) => c.heightAt(this.x + x * q + z * s, this.z - x * s + z * q)), f = (h[0] + h[1]) / 2;
    this.pitch += (Math.atan2(h[2] - f, AX - REAR) - this.pitch) * k;
    this.roll += (Math.atan2(h[0] - h[1], WIDE * 2) - this.roll) * k;
    this.y = f + ((h[2] - f) * AX) / (AX - REAR);
    this.g.position.set(this.x, this.y, this.z);
    this.g.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    if (!dt) return;
    this.t = (this.t || 0) + dt;
    // an old engine shakes, more when it is only idling
    this.body.position.y = Math.sin(this.t * 61) * 0.0016 * this.run + Math.sin(this.t * 7.3) * 0.004 * Math.min(1, Math.abs(this.v));
    this.body.rotation.z = Math.sin(this.t * 53) * 0.0012 * this.run;
    this.wheels.forEach((w) => {
      w.s.rotation.x += (this.v * dt) / w.r;
      if (w.back) w.p.rotation.y = this.steer * 0.8;
    });
    this.spin.rotation.y = -this.steer * 1.8;
    const cut = 1 - this.lift;
    this.reels.forEach(({ u, s }, i) => {
      u.position.y = this.lift * (i < 2 ? 0.24 : 0.07);
      u.rotation.x = -this.lift * (i < 2 ? 0.25 : 0);
      s.rotation.x += dt * 26 * cut * this.run;
    });
    this.u.uT.value = this.t;
    this.u.uK.value = cut * clamp(this.v / 1.5, 0, 1) * 0.9;
    this.amber.emissiveIntensity = 0.35 + 2.2 * Math.max(0, Math.sin(this.t * 5.5)) ** 6;
  }
  dispose() {
    this.g.removeFromParent();
    this.bin.forEach((o) => o.dispose());
  }
}

export class Mower {
  constructor(G) {
    this.G = G;
    const r = G.round;
    this.r = r.mow || (r.mow = { at: G.planned().mow ?? -1, hi: 0, chop: Math.random() < 0.4 ? 0 : 1, duck: 0 });
    if (this.r.at >= 0) G.sfx.line('merle');
  }
  dispose() {
    this.leave();
  }
  leave() {
    if (this.mate) this.mate.dispose();
    if (this.rig) this.rig.dispose();
    this.G.sfx.near('mower', 0);
    this.mate = this.rig = null;
  }
  hole(i) {
    this.leave();
    // the hole before, you only hear him
    this.far = this.r.at >= 0 && i === this.r.at - 1;
    if (this.r.at !== i || this.G.sky.r) return;
    const L = this.lanes();
    if (!L) return;
    this.L = L;
    this.i = Math.floor(L.length / 3);
    this.k = 2;
    const G = this.G, rig = (this.rig = new Rig(G.world, G.course, G.course.id)), m = (this.mate = new Mate(G, { name: 'Merle', look: LOOK, seat: 3, near: 70 })), a = L[this.i][1], b = L[this.i][2];
    rig.place(a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]));
    rig.lift = 0;
    rig.run = 1;
    this.mode = 'mow';
    this.seen = 0;
    this.said = this.met = this.waved = false;
    this.ask = 0;
    m.load().then(() => {
      if (!m.live || this.mate !== m) return;
      m.cart = rig;
      m.mode = 'drive';
      m.roll = () => { [m.x, m.z, m.yaw] = [rig.x, rig.z, rig.yaw]; };
      rig.seat.add(m.man.root);
      m.man.root.position.set(0, 0, 0);
      m.man.root.rotation.set(0, 0, 0);
      const drive = m.man.drive.bind(m.man);
      m.man.drive = (s) => (this.hat > 0 ? m.man.salute(s, smoothstep(0, 0.35, this.hat) * smoothstep(2, 1.65, this.hat)) : drive(s));
    });
  }
  // up and down the fairway where drives come down, one stripe at a time
  lanes() {
    const c = this.G.course, Q = this.G.hole.route, R = [], all = [];
    // the way the hole goes, a point every four paces
    for (let i = 1; i < Q.length; i++) {
      const [x, z] = Q[i - 1], [X, Z] = Q[i], n = Math.max(1, Math.round(hyp(X - x, Z - z) / 4));
      for (let k = 0; k < n; k++) R.push([lerp(x, X, k / n), lerp(z, Z, k / n)]);
    }
    let run = 0, W = [];
    for (let i = 3; i < R.length - 3; i++) {
      run += hyp(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]);
      const a = Math.atan2(R[i + 3][0] - R[i - 3][0], R[i + 3][1] - R[i - 3][1]), nx = Math.cos(a), nz = -Math.sin(a), at = (o) => c.surfaceAt(R[i][0] + nx * o, R[i][1] + nz * o) === S.FAIRWAY;
      let m = 0, lo, hi;
      while (Math.abs(m) < 14 && !at(m)) m = m > 0 ? -m : 1 - m;
      if (run < 100 || !at(m)) { W = []; continue; }
      for (lo = m; lo > -32 && at(lo - 0.5);) lo -= 0.5;
      for (hi = m; hi < 32 && at(hi + 0.5);) hi += 0.5;
      const last = W[W.length - 1];
      if (hi - lo < 9) { W = []; continue; }
      if (!W.length) all.push(W);
      // no sudden steps sideways from one point to the next
      if (last) [lo, hi] = [clamp(lo, last.lo - 1.5, last.lo + 1.5), clamp(hi, last.hi - 1.5, last.hi + 1.5)];
      W.push({ x: R[i][0], z: R[i][1], nx, nz, lo, hi, s: run });
    }
    W = all.sort((a, b) => b.length - a.length)[0] || [];
    if (W.length < 9) return null;
    // where a good drive finishes, if there is that much of it
    if (W.length > 24) {
      const k = clamp(W.reduce((m, q, i) => (Math.abs(q.s - 205) < Math.abs(W[m].s - 205) ? i : m), 0) - 12, 0, W.length - 24);
      W = W.slice(k, k + 24);
    }
    this.W = W;
    const N = clamp(Math.floor((W.reduce((s, q) => s + q.hi - q.lo, 0) / W.length - 2) / 1.8), 4, 14), h = Math.ceil(N / 2), O = [];
    for (let i = 0; i < h; i++) O.push(i), h + i < N && O.push(h + i);
    return O.map((k, j) => {
      const P = W.map((q) => { const o = lerp(q.lo + 1.3, q.hi - 1.3, N < 2 ? 0.5 : k / (N - 1)); return [q.x + q.nx * o, q.z + q.nz * o]; });
      return j % 2 ? P.reverse() : P;
    });
  }
  // off the short grass, on whichever side is nearer, and not into a tree or a lake
  verge() {
    const c = this.G.course, m = this.rig, q = this.W.reduce((a, b) => (hyp(b.x - m.x, b.z - m.z) < hyp(a.x - m.x, a.z - m.z) ? b : a)), o = (m.x - q.x) * q.nx + (m.z - q.z) * q.nz, S2 = o > (q.lo + q.hi) / 2 ? [1, -1] : [-1, 1];
    for (const s of S2) for (let d = 4; d < 10; d += 1) {
      const e = s > 0 ? q.hi + d : q.lo - d, x = q.x + q.nx * e, z = q.z + q.nz * e, sf = c.surfaceAt(x, z);
      if ((sf === S.ROUGH || sf === S.PATH) && c.inBounds(x, z, 5) && c.dist(x, z, 3) > 4 && !c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 2.4)) return [x, z];
    }
    return null;
  }
  say(k, gap = 0) {
    const G = this.G, t = MERLE[k], go = () => {
      if (!this.mate || !this.mate.live) return;
      const d = G.sfx.speak('merle', k, clamp(1.15 - this.mate.far() / 160, 0.25, 1));
      G.say(`Merle: ${t}`, Math.max(2200 + t.length * 45, d * 1000 + 500));
      if (this.mate.far() > 14) G.showFace('Merle', 3, this.mate);
    };
    if (gap) setTimeout(go, gap);
    else go();
  }
  // roll towards somewhere. Gives back how far off it still is
  steerTo(x, z, v, dt) {
    const m = this.rig, d = hyp(x - m.x, z - m.z), dy = wrap(Math.atan2(x - m.x, z - m.z) - m.yaw), cap = Math.abs(dy) > 0.5 ? 1.5 : v;
    m.v = damp(m.v, Math.min(cap, v), 1.6, dt);
    const y = clamp(dy * 2.2, -1, 1);
    m.steer = damp(m.steer, y, 6, dt);
    m.yaw += m.steer * (m.v / 1.75) * dt;
    m.x += Math.sin(m.yaw) * m.v * dt;
    m.z += Math.cos(m.yaw) * m.v * dt;
    return d;
  }
  halt(dt) {
    const m = this.rig;
    m.v = damp(m.v, 0, 4, dt);
    if (m.v < 0.02) m.v = 0;
    m.steer = damp(m.steer, 0, 3, dt);
    m.x += Math.sin(m.yaw) * m.v * dt;
    m.z += Math.cos(m.yaw) * m.v * dt;
  }
  mow(dt) {
    const G = this.G, m = this.rig, L = this.L[this.i];
    let p = L[this.k];
    while (p && ((p[0] - m.x) * Math.sin(m.yaw) + (p[1] - m.z) * Math.cos(m.yaw) < 1.2 && hyp(p[0] - m.x, p[1] - m.z) < 3.4)) p = L[++this.k];
    if (!p) {
      this.i = (this.i + 1) % this.L.length;
      this.k = 1;
      p = this.L[this.i][1];
    }
    let [x, z] = p;
    // most days he sees the ball in time and goes round it
    const b = G.ball;
    if (b && this.still && !(this.r.chop === 0 && this.lonely)) {
      const dx = b.x - m.x, dz = b.z - m.z, f = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw), s = dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw);
      if (f > -1.6 && f < 7 && Math.abs(s) < 1.9) {
        const o = (s > 0 ? -1 : 1) * 2.5;
        x = b.x + Math.cos(m.yaw) * o + Math.sin(m.yaw) * 1.5;
        z = b.z - Math.sin(m.yaw) * o + Math.cos(m.yaw) * 1.5;
      }
    }
    this.steerTo(x, z, 2.5, dt);
    const turning = this.k < 2 && Math.abs(wrap(Math.atan2(x - m.x, z - m.z) - m.yaw)) > 0.35;
    m.lift = damp(m.lift, turning ? 1 : 0, 3, dt);
  }
  // your ball, sitting on the grass with nobody near it
  get still() {
    const G = this.G;
    return !!G.ball && G.teed && ['walk', 'drive'].includes(G.state);
  }
  get lonely() {
    const b = this.G.ball, p = this.G.state === 'drive' ? this.G.cart : this.G.me;
    return !!b && hyp(p.x - b.x, p.z - b.z) > 16;
  }
  tick(dt) {
    const G = this.G, m = this.rig, w = this.mate, st = G.state;
    if (!m) return void (this.far && G.sfx.near('mower', 0.12));
    w.step(dt);
    m.g.visible = w.live && w.far() < 300;
    this.hat = Math.max(0, (this.hat || 0) - dt);
    const golf = ['aim', 'back', 'down', 'fly', 'done'].includes(st), p = st === 'drive' ? G.cart : G.me, near = hyp(p.x - m.x, p.z - m.z), b = G.ball;
    // is he where it is going?
    let way = false, d = 1e9;
    if (golf && b) {
      d = hyp(m.x - b.x, m.z - b.z);
      const a = Math.abs(wrap(Math.atan2(m.x - b.x, -(m.z - b.z)) - G.aim));
      way = G.club && G.club.head !== 'putter' && d < 290 && d > 6 && a * d < 34 && a < 0.7;
    }
    if (golf && (way || d < 45)) this.seen += dt;
    else if (!golf) this.seen = 0;
    if (this.mode === 'mow') {
      if (golf && this.seen > (way ? 3 : 1.2)) {
        this.at = way && d > 14 ? this.verge() : null;
        this.mode = this.at ? 'off' : 'stop';
        this.shot = G.strokes;
        if (way) {
          this.hat = 2;
          this.ask = 0;
          if (!this.said) this.said = true, this.say(pick(['sorry0', 'sorry1']), 250);
        }
      } else if (!golf && near < 9 && (p.x - m.x) * Math.sin(m.yaw) + (p.z - m.z) * Math.cos(m.yaw) > -1.5) {
        this.mode = 'stop';
        this.shot = -1;
      }
    }
    if (this.mode === 'mow') this.mow(dt);
    else {
      const got = this.mode === 'off' && this.at && this.steerTo(...this.at, 3.6, dt) < 1.4;
      if (got) this.mode = 'stop';
      if (this.mode === 'stop') this.halt(dt);
      m.lift = damp(m.lift, 1, 3, dt);
      // back to it once you have hit and gone, or got out of the way
      const done = !golf && (this.shot < 0 ? near > 12 : G.strokes > this.shot || st === 'drive' || near > 60) && near > 12;
      this.ask = done ? this.ask + dt : 0;
      if (this.ask > (this.shot < 0 ? 0.8 : 2.5)) {
        this.mode = 'mow';
        // carry on from the nearest bit of the stripe he was on
        const L = this.L[this.i];
        let q = 1e9;
        L.forEach((z, k) => { const e = hyp(z[0] - m.x, z[1] - m.z); if (e < q) [q, this.k] = [e, Math.min(k + 2, L.length - 1)]; });
      }
    }
    m.run = damp(m.run, this.mode === 'mow' ? 1 : 0.55, 2.5, dt);
    m.surface = S.FAIRWAY;
    m.settle(1 - Math.exp(-12 * dt), dt);
    G.sfx.near('mower', golf && this.mode !== 'mow' ? 0.04 : clamp(0.62 * m.run * (14 / Math.max(14, w.far())), 0.04, 0.6));
    // close enough to be neighborly
    if (!golf && w.live && near < 15 && !this.met && ['walk', 'drive'].includes(st) && !G.callOn && !G.sfx.talking && G.t > (G.sayEnd || 0)) {
      this.met = true;
      this.hat = 2;
      this.say(this.r.hi++ ? pick(['bye0', 'bye1', 'bye2']) : pick(['hi0', 'hi1', 'hi2']));
    }
    this.landed(st);
    this.chop();
    this.shove(G.cart, 1.95);
    if (st === 'walk') this.shove(G.me, 1.35);
  }
  // one that came down on top of him
  landed(st) {
    const G = this.G, m = this.rig, s = G.sim;
    if (!s || !['fly', 'done'].includes(st) || G.fly.putt || this.hit === G.shot || G.fly.t < 1) return;
    if (hyp(s.x - m.x, s.z - m.z) > 7 || s.y - m.y > 4) return;
    this.hit = G.shot;
    this.hat = 0;
    if (hyp(s.x - m.x, s.z - m.z) < 1.5 && s.y - m.y < 1.6) G.sfx.clack(1);
    this.say(this.r.duck++ % 2 ? 'duck1' : 'duck0', 500);
  }
  // and now and then he does not see it
  chop() {
    const G = this.G, m = this.rig, b = G.ball;
    if (this.r.chop !== 0 || this.mode !== 'mow' || !this.still || !this.lonely || m.lift > 0.3) return;
    const x = b.x - m.x, z = b.z - m.z, f = x * Math.sin(m.yaw) + z * Math.cos(m.yaw), s = x * Math.cos(m.yaw) - z * Math.sin(m.yaw);
    if (f < 0.5 || f > 1.3 || Math.abs(s) > 0.95) return;
    this.r.chop = 1;
    G.sfx.clack(1);
    setTimeout(() => G.sfx.clack(0.5), 90);
    G.world.burst(b.x, G.course.heightAt(b.x, b.z), b.z, { x: 0, z: 0 }, 'turf');
    this.shot = -1;
    this.mode = 'stop';
    this.ask = -3;
    this.say('chop', 900);
    const g = G.career.g, M = g.markers || (g.markers = []), fresh = !M.includes('half');
    if (fresh) M.push('half');
    G.keep();
    setTimeout(() => G.round && G.tell(fresh ? 'Free drop, and a new ball. He gives you half of the old one to mark it with.' : 'Free drop, and a new ball. He is sorry about this one too.', 4600), 3600);
  }
  honked() {
    if (!this.mate || !this.mate.live || this.mate.far() > 60 || this.G.t < (this.beep || 0)) return;
    this.beep = this.G.t + 20;
    this.say('horn', 700);
  }
  // there is a lot of it, and it does not move for you
  shove(o, r) {
    const m = this.rig;
    for (const z of [0.7, -0.6]) {
      const x0 = m.x + Math.sin(m.yaw) * z, z0 = m.z + Math.cos(m.yaw) * z, dx = o.x - x0, dz = o.z - z0, d = hyp(dx, dz) || 0.01;
      if (d >= r) continue;
      o.x = x0 + (dx / d) * r;
      o.z = z0 + (dz / d) * r;
      if (o === this.G.cart && Math.abs(o.v) > 0.6) o.v *= 0.86;
    }
  }
}
