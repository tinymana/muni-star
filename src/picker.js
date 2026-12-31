// The cart that picks up the range balls. It goes back and forth all day in a cage, and everybody who has ever stood on a range
// has tried to hit it. The pro says to stop. The pro also pays.
import * as THREE from 'three';
import { Mate } from './mates.js';
import { STOCK } from './garage.js';
import { clamp } from './util.js';

const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SAYS = ['Hey! Quit it!', 'Ow! My good ear!', 'They do not pay me enough for this!', 'That was the windshield, man!', 'Okay, nice shot. Now stop.'];
const PAYS = [20, 15, 10, 5, 5]; // a day. After that he has had enough
const HALF = 21, NEAR = 58, FAR = 186, STEP = 16;
const KID = { sex: 'male', age: 0, build: -0.4, height: 0.96, skin: '#c98d66', hair: 'mullet', hairColor: '#5a3a1e', hat: 'hard', hatColor: '#e8c32a', shirt: '#f4efe2', pattern: 'solid', top: 'tee', bottom: 'shorts', bottomColor: '#3a4a66', socks: 2, sockColor: '#f4efe2', shoes: '#22304a', kicks: 'sneaker' };

export class Picker {
  constructor(G) {
    const R = G.course.data.range;
    this.G = G;
    this.o = { x: R.tee[0], z: R.tee[1] }; // the range runs off toward -z
    this.t = 0;
    this.lane = Math.floor(Math.random() * 6);
    this.way = Math.random() < 0.5 ? 1 : -1;
    this.up = 1;
    G.sfx.line('wild');
    G.sfx.line('kid');
    this.m = new Mate(G, { name: 'The kid', look: KID, cart: { ...STOCK, body: '#e8c32a', body2: '#17181b', roof: '#f4efe2' }, near: 0.1 });
    this.m.load().then(() => this.m.live && this.start());
  }
  dispose() {
    this.m.dispose();
    if (this.rig) this.rig.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this.rig = null;
  }
  at(d, x) {
    return { x: this.o.x + x, z: this.o.z - d };
  }
  start() {
    const K = this.m.cart, p = this.at(NEAR + this.lane * STEP, -this.way * HALF * Math.random()), yaw = this.way > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.p = { ...p, yaw, v: 3 };
    K.place(p.x, p.z, yaw);
    K.g.visible = true;
    this.m.drive(p.x, p.z, yaw, 3);
    this.dress(K);
    this.aim();
  }
  // where it is headed: the far side, then one row further out, and back in again when it runs out of range
  aim() {
    const n = Math.floor((FAR - NEAR) / STEP);
    if (this.goal) {
      this.lane += this.up;
      if (this.lane >= n || this.lane <= 0) this.up = this.lane <= 0 ? 1 : -1;
      this.way = -this.way;
    }
    this.goal = this.at(NEAR + clamp(this.lane, 0, n) * STEP, this.way * HALF);
  }
  // the cage, the gang of discs out in front, and the light on top
  dress(K) {
    const g = (this.rig = new THREE.Group()), steel = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.5, metalness: 0.6 }), red = new THREE.MeshStandardMaterial({ color: 0xc8261d, roughness: 0.5 }), rubber = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9 });
    const bars = [], bar = (x, y, z, w, u, d) => bars.push([x, y, z, w, u, d]), T = 0.022;
    for (let i = -3; i <= 3; i++) {
      bar(i * 0.18, 1.25, 0.98, T, 1.3, T);
      for (const s of [-1, 1]) bar(s * 0.62, 1.25, i * 0.27 + 0.1, T, 1.3, T);
    }
    for (let j = 0; j < 7; j++) {
      bar(0, 0.62 + j * 0.21, 0.98, 1.24, T, T);
      for (const s of [-1, 1]) bar(s * 0.62, 0.62 + j * 0.21, 0.1, T, T, 1.76);
    }
    const cage = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, bars.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    bars.forEach(([x, y, z, w, u, d], i) => cage.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(w, u, d))));
    cage.frustumCulled = false;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.07, 0.07), red), arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.0), red);
    boom.position.set(0, 0.36, 2.1);
    arm.position.set(0, 0.36, 1.6);
    this.discs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 18), rubber, 27);
    Q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    for (let i = 0; i < 27; i++) this.discs.setMatrixAt(i, M.compose(new THREE.Vector3(-1.3 + i * 0.1, 0.21, 2.1), Q, new THREE.Vector3(1, 1, 1)));
    this.discs.frustumCulled = false;
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffa31a }));
    this.lamp.position.set(0, 2.06, -0.1);
    g.add(cage, boom, arm, this.discs, this.lamp);
    g.traverse((o) => (o.castShadow = true));
    K.g.add(g);
  }

  // ---------- did you get it? ----------
  check() {
    const G = this.G, s = G.sim, at = { x: s.x, y: s.y, z: s.z }, was = this.was;
    this.was = ['fly', 'done'].includes(G.state) ? at : null;
    if (!was || !this.was || this.got === G.shot || !this.p) return;
    const K = this.m.cart, y = K.y + 0.95, dx = at.x - was.x, dy = at.y - was.y, dz = at.z - was.z, L = dx * dx + dy * dy + dz * dz, u = L ? clamp(((K.x - was.x) * dx + (y - was.y) * dy + (K.z - was.z) * dz) / L, 0, 1) : 1;
    const ox = was.x + dx * u - K.x, oy = was.y + dy * u - y, oz = was.z + dz * u - K.z;
    if (hyp(ox, oz) > 1.55 || Math.abs(oy) > 1.25) return;
    this.hit({ x: K.x + ox, y: y + oy, z: K.z + oz });
  }
  hit(q) {
    const G = this.G, s = G.sim, C = G.career, day = new Date().toDateString(), D = C.d.picked && C.d.picked.day === day ? C.d.picked : (C.d.picked = { day, n: 0 }), n = D.n++, v = PAYS[n] || 0, far = hyp(q.x - G.me.x, q.z - G.me.z), pan = clamp((q.x - G.me.x) / Math.max(far, 1), -0.8, 0.8), k = n < 5 ? n : Math.floor(Math.random() * 4);
    this.got = G.shot;
    this.was = null;
    s.firstLand = s.firstLand || { ...q };
    s.mode = 'rest';
    [s.x, s.y, s.z] = [q.x, q.y, q.z];
    G.world.ball.position.set(q.x, q.y, q.z);
    document.querySelector('#spin').classList.remove('on');
    G.world.spinAt = null;
    G.state = 'done';
    G.doneT = -2.2;
    G.rang = G.shot;
    C.g.pick = (C.g.pick || 0) + 1;
    G.did('pick');
    if (v) C.g.money += v, C.g.won += v;
    C.save();
    this.stun = 2.6;
    // it takes a moment to hear it from here
    setTimeout(() => {
      G.sfx.yell('cage', pan, 1.1, 'wild') || G.sfx.bump(1);
      if (navigator.vibrate) navigator.vibrate(30);
    }, Math.min(900, far * 2.9));
    setTimeout(() => {
      G.sfx.yell(`y${k}`, pan, 1.15, 'call_kid');
      G.say(`\u201c${SAYS[k]}\u201d ${v ? (n ? `$${v}.` : `The pro slides you $${v}.`) : 'The pro has stopped paying for that.'}`, 4200);
      if (v) G.sfx.cash();
    }, Math.min(900, far * 2.9) + 620);
  }

  tick(dt) {
    this.t += dt;
    if (!this.m.live) return;
    const p = this.p;
    if (p) {
      this.stun = Math.max(0, (this.stun || 0) - dt);
      const d = hyp(this.goal.x - p.x, this.goal.z - p.z), a = wrap(Math.atan2(this.goal.x - p.x, this.goal.z - p.z) - p.yaw), want = this.stun > 1.3 ? 0 : this.stun > 0 ? 5.5 : 3.4;
      p.v += (want - p.v) * Math.min(1, 2.4 * dt);
      p.yaw += clamp(a, -1, 1) * 0.95 * dt * Math.min(1, p.v / 2) + (this.stun > 1.3 ? Math.sin(this.t * 13) * 0.35 * dt : 0);
      p.x += Math.sin(p.yaw) * p.v * dt;
      p.z += Math.cos(p.yaw) * p.v * dt;
      if (d < 4.5) this.aim();
      this.m.drive(p.x, p.z, p.yaw, p.v);
      this.lamp.visible = (this.t * (this.stun ? 6 : 1.6)) % 1 < 0.55;
    }
    this.m.step(dt);
    if (p) this.check();
  }
}
