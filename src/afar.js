// What you can hear from a golf course in the middle of a city, and from the other five. Once or twice a round, a long way off, and never
// while you are standing over a ball. Over Mulligan there is a flight path, so that one you can see.
import * as THREE from 'three';
import { clamp, LITE } from './util.js';

const HEAR = { mulligan: ['plane', 'plane', 'band', 'train'], coyote: ['coyotes', 'bikes', 'train'], harbor: ['ship', 'ship', 'plane'], quarry: ['blast', 'blast', 'train'], lagoon: ['airboat', 'bellow'], moon: [] };
const TEXT = { band: 'The high school is practicing. It is not going well.', train: 'That would be the 5:15.', blast: 'They still blast on weekdays. Nobody mentioned it.', bellow: 'That was not a frog.', airboat: 'Somebody is late for something.', coyotes: 'They have been waiting for the sun to go down.' };
const pick = (L) => L[Math.floor(Math.random() * L.length)];

export class Afar {
  constructor(G) {
    const r = G.round;
    this.G = G;
    this.r = r.afar || (r.afar = { left: 2, had: [] });
    this.wait = 45 + Math.random() * 70;
    if (HEAR[G.course.id].length) G.sfx.line('afar');
  }
  get quiet() {
    const G = this.G;
    return ['walk', 'drive'].includes(G.state) && G.teed && !G.ring && !G.sfx.talking && !G.stuck_ && !G.asker && G.t > (G.sayEnd || 0) + 1.5 && document.querySelector('#call').hidden;
  }
  tick(dt) {
    if (this.fly) this.pass(dt);
    if (this.r.left < 1 || !HEAR[this.G.course.id].length) return;
    this.wait -= dt;
    if (this.wait > 0 || !this.quiet) return;
    const late = this.G.hour() === 2 || this.G.sky.n, L = HEAR[this.G.course.id].filter((k) => !this.r.had.includes(k) && (k !== 'coyotes' || late));
    this.wait = 120 + Math.random() * 120;
    this.r.left--;
    if (!L.length) return;
    this.hear(pick(L));
  }
  hear(k) {
    const G = this.G, side = (Math.random() - 0.5) * 1.5, n = G.sfx.faraway(k, side, k === 'plane' ? 0.85 : 0.6);
    this.r.had.push(k);
    if (!n) return;
    if (k === 'plane' && !LITE && !G.sky.r) this.takeoff(n);
    if (TEXT[k]) setTimeout(() => G.round && this.quiet && G.say(k === 'train' && G.hour() !== 2 ? 'That train is never on time.' : TEXT[k], 3600), (k === 'blast' ? 6.5 : 4) * 1000);
  }
  // low, slow, and older than you are
  takeoff(sec) {
    const G = this.G, g = new THREE.Group(), M = (c, r = 0.5, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), white = M(0xf1efe8), red = M(0xb3262b), dark = M(0x22282c), add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); g.add(e); return e; };
    add(new THREE.CapsuleGeometry(0.62, 4.6, 8, 16).scale(1, 1, 1.15), white, 0, 0, 0, Math.PI / 2);
    add(new THREE.ConeGeometry(0.6, 2.6, 14).scale(1, 1, 1.1), white, 0, 0.12, -3.6, -Math.PI / 2);
    add(new THREE.BoxGeometry(11.2, 0.14, 1.5), red, 0, 0.86, 0.9);
    add(new THREE.BoxGeometry(3.6, 0.1, 0.85), red, 0, 0.3, -4.5);
    add(new THREE.BoxGeometry(0.1, 1.5, 1.0), red, 0, 1.0, -4.6, 0.25);
    add(new THREE.BoxGeometry(1.05, 0.55, 1.5), dark, 0, 0.5, 1.1);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), dark, s * 1.5, 0.2, 0.9, 0, 0, s * 1.05);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14), dark, s * 0.95, -1.15, 0.9, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), dark, s * 0.72, -0.8, 0.9, 0, 0, s * -0.5);
    }
    this.prop = add(new THREE.CircleGeometry(1.15, 24), new THREE.MeshBasicMaterial({ color: 0x30363a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 3.15);
    g.traverse((m) => m.isMesh && (m.frustumCulled = false));
    const c = G.cam.position, look = G.cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize(), a = Math.atan2(look.x, look.z) + (Math.random() < 0.5 ? 1 : -1) * 1.15;
    // it comes across in front of you
    this.fly = { g, t: 0, sec, x: c.x + look.x * 130, z: c.z + look.z * 130, y: c.y + 62, dx: Math.sin(a), dz: Math.cos(a), a };
    G.world.scene.add(g);
    this.pass(0);
  }
  pass(dt) {
    const f = this.fly, v = 43;
    f.t += dt;
    const s = (f.t - f.sec * 0.5) * v;
    f.g.position.set(f.x + f.dx * s, f.y - f.t * 1.1 + Math.sin(f.t * 1.3) * 0.5, f.z + f.dz * s);
    f.g.rotation.set(0.05, f.a, Math.sin(f.t * 0.9) * 0.06, 'YXZ');
    if (f.t > f.sec + 1) this.land();
  }
  land() {
    if (!this.fly) return;
    this.fly.g.removeFromParent();
    this.fly.g.traverse((m) => m.isMesh && (m.geometry.dispose(), m.material.dispose()));
    this.fly = null;
  }
  dispose() {
    this.land();
  }
}
