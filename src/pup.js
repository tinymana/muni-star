// The dog. First he is a pair of eyes by the trees on 4, and then one morning he is yours. What he looks like is in hound.js.
// He keeps you company. He finds balls, yours and other people's, brings back one you gave up on, and has opinions about Chip Pemberton.
// He never touches a ball that is in play.
import * as THREE from 'three';
import { Menus, h, $ } from './ui.js';
import { Hound, rollDog, looksLike, COLLARS } from './hound.js';
import { HOUND } from './favors.js';
import { draw } from './bag.js';
import { S } from './course.js';
import { clamp, lerp, LITE } from './util.js';

HOUND.on = true;
const hyp = Math.hypot, pick = (L) => L[Math.floor(Math.random() * L.length)], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NAMES = 'Divot Biscuit Bogey Shank Waggle Duffer Gimme Sandy Meatball Rake Bunker Niblick Pickle Moose Gus Chili Nacho Turnip Captain Beans Waffles Tugboat Mister Sir Frank Dennis Hank Otis Bandit Mudflap Ranger Potato'.split(' ');
export const threeNames = (seed) => [0, 1, 2].map((i) => NAMES[Math.abs(Math.imul(seed, 7) + i * 11) % NAMES.length]);

// ---------- both of them: the stray and yours ----------
class Beside {
  constructor(G, dna) {
    this.G = G;
    this.dog = new Hound(G.world, dna);
    this.t = 0;
    this.dog.bubble(!!G.moon);
    G.world.scene.add(this.dog.g);
    G.sfx.sheet('dog');
  }
  at(x, z, yaw) {
    Object.assign(this.dog, { x, z, yaw: yaw ?? this.dog.yaw });
    this.dog.stand(this.G.course);
  }
  gap(p) {
    return hyp(this.dog.x - p.x, this.dog.z - p.z);
  }
  // as loud as he is close, and from the side he is on
  sound(k, gain = 0.55) {
    const G = this.G, d = this.dog, p = d.g.getWorldPosition(this.v || (this.v = new THREE.Vector3())), dx = p.x - G.cam.position.x, dz = p.z - G.cam.position.z, far = hyp(dx, dz), side = clamp((Math.cos(G.camYaw || 0) * dx - Math.sin(G.camYaw || 0) * dz) / (far + 0.1), -1, 1);
    if (far < 9) G.sfx.play(k, gain * clamp(1.25 - far / 14, 0.3, 1), { sheet: 'dog' });
    else G.sfx.yell(k, -side * 0.8, clamp(14 / far, 0.12, 0.9) * gain * 1.7, 'dog');
  }
  bark(n = 1) {
    const d = this.dog, k = `bark${Math.floor(Math.random() * 6)}`;
    d.bark = 0.24;
    d.hark = 1;
    this.sound(n > 1 ? pick(['bark1', 'bark2', 'bark4']) : k);
    if (n > 1) setTimeout(() => this.dog && this.bark(n - 1), 330 + Math.random() * 160);
  }
  show(dt) {
    const G = this.G, d = this.dog, far = d.g.getWorldPosition(this.v || (this.v = new THREE.Vector3())).distanceTo(G.cam.position) * (G.cam.fov / 50);
    d.g.visible = far < 170;
    if (!d.g.visible) return;
    d.tick(dt, far);
  }
  dispose() {
    this.dog.dispose();
    this.dog = null;
  }
}

// ---------- before he had a name ----------
export class Stray extends Beside {
  constructor(G, o) {
    super(G, rollDog(G.career.whichDog()));
    this.dog.dressUp(null);
    this.o = o;
    this.kind = o.kind;
    this.step = 0;
    this.w = 0;
    this.dog.g.visible = false;
    const c = G.course, p = G.me;
    if (o.kind === 'wait') this.at(o.x, o.z, Math.atan2(p.x - o.x, p.z - o.z)), (this.dog.sit = this.dog.sitK = 1);
    else {
      // out of the trees on the far side
      const away = o.kind === 'watch' ? G.camYaw : Math.atan2(o.x - p.x, o.z - p.z);
      let best = null, top = -1e9;
      for (let i = 0; i < 60; i++) {
        const a = away + (Math.random() - 0.5) * (o.kind === 'watch' ? 1.1 : 2.2), r = o.kind === 'watch' ? 10 + Math.random() * 8 : 9.5 + Math.random() * 4.5, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r, s = c.surfaceAt(x, z);
        if (![S.ROUGH, S.FAIRWAY].includes(s) || c.dist(x, z, 3) < 1 || !c.inBounds(x, z, 2)) continue;
        const T = c.treesNear(x, z).reduce((m, t) => Math.min(m, hyp(t.x - x, t.z - z) - t.tr), 9), v = (T < 0.5 ? -9 : T < 5 ? 3 : 0) - Math.abs(wrap(a - away)) * 2;
        if (v > top) [top, best] = [v, { x, z }];
      }
      best = best || { x: o.x + Math.sin(away) * 14, z: o.z + Math.cos(away) * 14 };
      this.home = best;
      this.at(best.x, best.z, Math.atan2(p.x - best.x, p.z - best.z));
      if (o.kind === 'watch') this.dog.sit = this.dog.sitK = 1;
    }
    if (o.kind === 'eat') this.bun = hotdog(G, o.x, o.z);
  }
  tick(dt) {
    const G = this.G, d = this.dog, c = G.course, me = G.me, o = this.o, eyes = { x: me.x, z: me.z, y: c.heightAt(me.x, me.z) + 1.5 };
    this.t += dt;
    this.w += dt;
    const next = () => { this.step++; this.w = 0; };
    d.look = eyes;
    if (this.kind === 'wait') {
      d.joy = clamp((9 - this.gap(me)) / 7, 0, 0.8);
      d.tiltTo = Math.sin(this.t * 0.5) > 0.6 ? 0.32 : 0;
      d.face(me.x, me.z, dt, 1.2);
      d.still(dt);
      if (!this.cried && this.gap(me) < 16 && this.t > 2) this.cried = 1, this.sound('whine', 0.4);
    } else if (this.kind === 'watch') {
      d.still(dt);
      d.tiltTo = Math.sin(this.t * 0.7) > 0.3 ? 0.3 : 0;
      G.eye = this.t > 0.4 && this.t < 3.2 ? { x: d.x, z: d.z, y: c.heightAt(d.x, d.z) + 0.4, h: 1.5 } : null;
      if (this.t > 1 && !this.said) this.said = 1, G.say('You are being watched.', 2400);
      if (this.t > 7 || this.gap(me) < 6) this.kind = 'off', (G.eye = null);
    } else if (this.kind === 'eat') {
      G.eye = this.step < 5 ? { x: lerp(o.x, d.x, 0.5), z: lerp(o.z, d.z, 0.5), y: c.heightAt(o.x, o.z) + 0.35, h: 1.6 } : null;
      if (this.step === 0) {
        // one step at a time
        d.scared = 1;
        const D = hyp(o.x - d.x, o.z - d.z);
        if (this.t < 0.8) d.still(dt);
        else if (D > 5.2) d.go(c, o.x, o.z, Math.sin(this.t * 1.7) > -0.45 ? 1.5 : 0.05, dt);
        else next(), this.sound('whine', 0.5);
      } else if (this.step === 1) {
        d.still(dt);
        d.tiltTo = 0.3;
        if (this.w > 1.5) next(), (d.tiltTo = 0);
      } else if (this.step === 2) {
        d.scared = 0.4;
        const a = Math.atan2(d.x - o.x, d.z - o.z);
        if (d.go(c, o.x + Math.sin(a) * 0.5 * d.d.size, o.z + Math.cos(a) * 0.5 * d.d.size, 3.4, dt)) next(), this.sound('gobble', 0.6);
      } else if (this.step === 3) {
        d.still(dt);
        d.face(o.x, o.z, dt, 9);
        d.look = null;
        d.nod = this.w < 2.3 ? 1 : 0;
        if (this.w > 1.3 && this.bun) this.bun.removeFromParent(), (this.bun = null);
        if (this.w > 2.7) next();
      } else if (this.step === 4) {
        d.scared = 0;
        d.joy = 0.75;
        d.face(me.x, me.z, dt, 5);
        if (this.w > 0.5 && !this.said) this.said = 1, G.say('He looks at you the whole time he is chewing.', 3400);
        if (this.w > 2.6) this.bark(), (this.kind = 'off'), (G.eye = null), this.tell();
      }
    }
    if (this.kind === 'off') {
      d.sit = d.nod = 0;
      d.look = null;
      d.joy = 0.3;
      const a = this.home ? Math.atan2(this.home.x - o.x, this.home.z - o.z) : 0;
      d.go(c, (this.home || o).x + Math.sin(a) * 40, (this.home || o).z + Math.cos(a) * 40, 6, dt);
      if (this.gap(me) > 34 || (this.w = (this.w || 0) + 0) > 60) this.over = true;
    }
    d.stand(c);
    this.show(dt);
  }
  tell() {
    const f = this.o.then;
    this.o.then = null;
    if (f) f();
  }
  dispose() {
    this.tell();
    if (this.bun) this.bun.removeFromParent();
    if (this.o.kind !== 'wait') this.G.eye = null;
    super.dispose();
  }
}
function hotdog(G, x, z) {
  const g = new THREE.Group(), m = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, envMap: G.world.env, envMapIntensity: 0.4 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.1, 6, 12), m('#d9a25a'));
    b.rotation.z = Math.PI / 2;
    b.position.set(0, 0.02, s * 0.0165);
    g.add(b);
  }
  const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.125, 6, 12), m('#a8402a', 0.35));
  f.rotation.z = Math.PI / 2;
  f.position.y = 0.034;
  g.add(f);
  g.traverse((e) => { if (e.isMesh) e.castShadow = true; });
  g.position.set(x, G.course.heightAt(x, z) + 0.004, z);
  g.rotation.y = 0.7;
  G.world.scene.add(g);
  return g;
}

// ---------- after ----------
export class Pup extends Beside {
  constructor(G) {
    const o = G.career.d.dog;
    super(G, rollDog(o.seed));
    this.o = o;
    this.dog.dressUp(o.col || COLLARS[0]);
    this.w = G.world;
    this.mode = '';
    this.idle = 0;
    this.side = -1;
    this.roam = null;
    this.reset();
  }
  // right where you are, a step behind
  reset() {
    const p = this.G.me || { x: 0, z: 0, yaw: 0 }, a = (p.yaw || 0) + Math.PI + 0.5;
    this.at(p.x + Math.sin(a) * 1.6, p.z + Math.cos(a) * 1.6, p.yaw || 0);
    this.dog.v = 0;
  }
  get r() {
    const r = this.G.round;
    return r ? r.pup || (r.pup = { dig: 1 + Math.floor(Math.random() * 7), back: 0 }) : null;
  }
  // what everybody else on the course needs to know about him
  static card(o) {
    return o ? `${o.seed}.${Math.max(0, COLLARS.indexOf(o.col))}` : null;
  }
  // off the seat and onto the grass
  down() {
    const d = this.dog;
    if (d.g.parent === this.w.scene) return;
    const p = d.g.getWorldPosition(new THREE.Vector3());
    this.w.scene.add(d.g);
    const K = this.G.cart, a = K.yaw - Math.PI / 2;
    this.leap = { t: 0, x: p.x, z: p.z, y: p.y, X: K.x + Math.sin(a) * 1.7, Z: K.z + Math.cos(a) * 1.7 };
    [d.x, d.z, d.yaw] = [p.x, p.z, a];
  }
  tick(dt) {
    const G = this.G, d = this.dog, st = G.state, c = G.course, me = G.me;
    this.t += dt;
    const home = ['title', 'create', 'menu', 'card'].includes(st);
    if (st === 'garage' || !G.man || (st === 'create' && !G.career.g)) return void (d.g.visible = false);
    Object.assign(d, { nod: 0, joy: 0.18, pant: 0, wind: 0, hark: Math.max(0, (d.hark || 0) - dt * 0.7), tiltTo: 0, look: null, scared: 0 });
    if (this.leap) return this.jump(dt);
    if (st === 'drive') this.ride(dt);
    else {
      this.down();
      if (this.leap) return this.jump(dt);
      if (home) this.lobby(dt);
      else if (st === 'bag') d.still(dt);
      else if (st === 'fix') this.wait(dt);
      else if (st === 'walk') this.heel(dt);
      else this.stay(dt);
      d.stand(c);
    }
    this.show(dt);
    if (!home && this.gap(me) > 55 && st !== 'drive') this.reset();
    if (!home) this.mind(dt);
  }
  // up, or down
  jump(dt) {
    const L = this.leap, d = this.dog, k = Math.min(1, (L.t += dt / 0.42)), y0 = this.G.course.heightAt(L.X, L.Z);
    d.sit = 0;
    d.v = 3;
    d.x = lerp(L.x, L.X, k);
    d.z = lerp(L.z, L.Z, k);
    d.g.position.set(d.x, lerp(L.y, y0, k * k) + Math.sin(k * Math.PI) * 0.28, d.z);
    d.g.rotation.set(lerp(-0.3, 0.35, k), d.yaw, 0, 'YXZ');
    if (k >= 1) this.leap = null;
    this.show(dt);
  }
  // ---------- in the cart ----------
  ride(dt) {
    const G = this.G, d = this.dog, K = G.cart, seat = K.seat2, full = seat.children.some((q) => q !== d.g && q.visible);
    if (d.g.parent !== seat) {
      const a = K.yaw, x = K.x - Math.cos(a) * 1.3, z = K.z + Math.sin(a) * 1.3, D = hyp(d.x - x, d.z - z);
      // somebody has his seat, or you have not waited
      if (full || D > 1.1) {
        d.sit = 0;
        d.pant = 0.8;
        const v = Math.min(9.5, Math.max(3.5, Math.abs(K.v) + D * 0.9));
        d.go(G.course, full ? x - Math.cos(a) * 0.5 : x, full ? z + Math.sin(a) * 0.5 : z, v, dt, 8);
        this.chase = (this.chase || 0) + dt;
        if (!full && (D > 40 || this.chase > 5)) this.up(seat);
        if (D > 60) this.reset();
      } else this.up(seat);
      if (d.g.parent !== seat) d.stand(G.course);
    }
    if (d.g.parent === seat) {
      this.chase = 0;
      this.hop = Math.min(1, (this.hop || 0) + dt / 0.35);
      d.sit = 1;
      d.v = 0;
      const e = this.hop * (2 - this.hop);
      d.g.position.set(lerp(-1.0, SEAT[0], e), lerp(-0.1, SEAT[1] + (1 - d.d.size) * 0.075, e) + Math.sin(e * Math.PI) * 0.3, lerp(0.1, SEAT[2], e));
      d.g.rotation.set(0, clamp(-K.steer * 0.3, -0.3, 0.3), clamp(K.steer * K.v * 0.018, -0.14, 0.14));
      [d.x, d.z, d.yaw] = [K.x, K.z, K.yaw];
      d.y0 = K.y + 0.6;
      const v = Math.abs(K.v);
      d.wind = clamp(v / 7, 0, 1);
      d.pant = v > 1.5 ? 1 : 0.3;
      d.joy = v > 3 ? 0.6 : 0.3;
      if (v < 1 && Math.sin(this.t * 0.6) > 0) d.look = { x: G.me.x + Math.cos(K.yaw) * 2, z: G.me.z - Math.sin(K.yaw) * 2, y: K.y + 1.6 };
    }
  }
  up(seat) {
    this.hop = 0;
    this.chase = 0;
    seat.add(this.dog.g);
  }
  // ---------- at home, by your leg ----------
  lobby(dt) {
    const G = this.G, d = this.dog, me = G.me, a = G.lobbyAt[2] + 0.42, s = innerWidth > innerHeight ? 1 : -1;
    if (this.mode !== 'lobby') {
      this.mode = 'lobby';
      this.at(me.x + Math.cos(a) * 0.78 * s + Math.sin(a) * 0.2, me.z - Math.sin(a) * 0.78 * s + Math.cos(a) * 0.2, a + 0.1);
      d.sitK = 1;
    }
    d.sit = 1;
    d.still(dt);
    d.joy = 0.3;
    d.pant = Math.sin(this.t * 0.21) > 0.1 ? 1 : 0;
    const q = Math.sin(this.t * 0.17);
    d.look = q > 0.35 ? { x: me.x, z: me.z, y: G.course.heightAt(me.x, me.z) + 1.6 } : q < -0.2 ? G.cam.position : null;
  }
  // ---------- while you are over the ball ----------
  stay(dt) {
    const G = this.G, d = this.dog, b = ['fly', 'done', 'holed'].includes(G.state) && G.prev ? G.prev : G.ball, st = G.state;
    this.mode = 'stay';
    if (!b || !G.man) return void d.still(dt);
    // on your side of the ball, a little ahead, and nowhere near where it is going
    const L = G.man.side, dx = Math.sin(G.aim || 0), dz = -Math.cos(G.aim || 0), rx = -dz, rz = dx, putt = G.club && G.club.head === 'putter', tall = innerHeight > innerWidth, out = putt ? 2.1 : tall ? 1.85 : 2.4, on = putt ? 1.5 : tall ? 1.5 : 1.0;
    let x = b.x - rx * out * L + dx * on, z = b.z - rz * out * L + dz * on;
    if (G.course.dist(x, z, 3) < 0.4) [x, z] = [b.x - rx * out * L - dx * 0.4, b.z - rz * out * L - dz * 0.4];
    const D = hyp(d.x - x, d.z - z), busy = st === 'back' || (st === 'fly' && G.fly && G.fly.t < 1);
    if (D > 0.5 && !this.set && !busy) {
      d.sit = 0;
      // round the back of you, never across your line
      const ahead = (d.x - b.x) * rx * -L + (d.z - b.z) * rz * -L < 0.9;
      const tx = ahead ? b.x - rx * (out + 0.6) * L - dx * 1.7 : x, tz = ahead ? b.z - rz * (out + 0.6) * L - dz * 1.7 : z;
      if (d.go(G.course, tx, tz, clamp(D * 1.4, 1.6, 6), dt) && !ahead) this.set = 1;
    } else {
      this.set = D < 1.2 ? 1 : 0;
      d.still(dt);
      d.sit = 1;
      if (st === 'fly' && G.sim) {
        d.hark = 1;
        d.look = { x: G.sim.x, z: G.sim.z, y: G.sim.y };
        d.face(G.sim.x, G.sim.z, dt, 1.6);
        if (G.fly.t > 0.6) d.pant = 0;
      } else {
        const m = G.man.root.position;
        d.look = Math.sin(this.t * 0.5) > -0.2 ? { x: m.x, z: m.z, y: m.y + 1.5 } : { x: b.x, z: b.z, y: G.course.heightAt(b.x, b.z) };
        d.face(m.x + dx * 1.4, m.z + dz * 1.4, dt, 2.5);
        d.pant = st === 'aim' && Math.sin(this.t * 0.3) > 0.4 ? 0.6 : 0;
        if (st === 'holed') {
          const good = G.strokes <= G.hole.par;
          d.joy = good ? 1 : 0.1;
          d.pant = good ? 1 : 0;
          if (good && this.cheer !== G.shot) this.cheer = G.shot, setTimeout(() => this.dog && this.bark(G.strokes < G.hole.par ? 3 : 1), 700);
        }
      }
    }
  }
  wait(dt) {
    const G = this.G, d = this.dog, f = G.fixing;
    this.mode = 'wait';
    d.still(dt);
    if (f && f.s.k === 'pet') {
      d.sit = 1;
      d.joy = 1;
      d.pant = 1;
      d.look = { x: G.me.x, z: G.me.z, y: G.course.heightAt(G.me.x, G.me.z) + 1.0 };
      d.face(G.me.x, G.me.z, dt, 8);
      return;
    }
    // what are you doing? Can he help?
    if (f && this.gap(f.s) > 1.9) d.go(G.course, f.s.x + 1.2, f.s.z + 0.6, 2.2, dt);
    else if (f) {
      d.face(f.s.x, f.s.z, dt, 4);
      d.look = { x: f.s.x, z: f.s.z, y: G.course.heightAt(f.s.x, f.s.z) };
      d.tiltTo = Math.sin(this.t * 1.1) > 0 ? 0.3 : -0.2;
    }
  }
  // ---------- on foot ----------
  heel(dt) {
    const G = this.G, d = this.dog, c = G.course, me = G.me, mv = G.vel > 0.4, b = G.ball;
    this.mode = 'heel';
    this.set = 0;
    this.idle = mv ? 0 : this.idle + dt;
    const J = this.job && this.job(dt);
    if (J) return;
    if (mv) {
      this.roam = null;
      // beside you and a little in front, so you can see him
      const tall = innerHeight > innerWidth, r = tall ? 0.95 : 1.35, on = tall ? 1.9 : 1.3, y = me.yaw;
      if (b && hyp(me.x + Math.cos(y) * this.side * r - b.x, me.z - Math.sin(y) * this.side * r - b.z) < 1.3) this.side = -this.side;
      const x = me.x + Math.cos(y) * this.side * r + Math.sin(y) * on, z = me.z - Math.sin(y) * this.side * r + Math.cos(y) * on, D = hyp(d.x - x, d.z - z);
      d.sit = 0;
      d.go(c, x, z, clamp(D * 1.5, 0.3, 7.5) + G.vel * 0.55, dt, 5);
      d.pant = G.vel > 2.4 ? 1 : 0;
      d.joy = 0.35;
      return;
    }
    // you have stopped. So has he, and then he gets bored
    const D = this.gap(me);
    if (!this.roam) {
      const tall = innerHeight > innerWidth, a = me.yaw + (tall ? 0.52 : 0.8) * this.side, x = me.x + Math.sin(a) * (tall ? 1.75 : 1.4), z = me.z + Math.cos(a) * (tall ? 1.75 : 1.4);
      if (hyp(d.x - x, d.z - z) > (d.sit ? 1.1 : 0.35)) {
        d.sit = 0;
        d.go(c, x, z, D > 6 ? 5 : 2, dt);
      } else {
        d.still(dt);
        d.sit = 1;
        d.look = { x: me.x, z: me.z, y: c.heightAt(me.x, me.z) + 1.5 };
        d.face(me.x, me.z, dt, 3);
        d.joy = 0.4;
        if (this.idle > 9) this.roam = this.nose();
      }
    } else {
      const R = this.roam;
      d.sit = 0;
      R.t += dt;
      if (!R.on) {
        if (d.go(c, R.x, R.z, 1.4, dt) || R.t > 6) R.on = 1, R.t = 0;
      } else {
        d.still(dt);
        d.nod = 1;
        if (R.t > 2.4) {
          if (Math.random() < 0.35) d.shakeT = 1.1, this.sound('shake', 0.35);
          this.roam = Math.random() < 0.55 ? this.nose() : null;
          if (!this.roam) this.idle = 0;
        }
      }
    }
  }
  // somewhere that smells of something
  nose() {
    const me = this.G.me, c = this.G.course, b = this.G.ball;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * 6.28, r = 2 + Math.random() * 2.6, x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, s = c.surfaceAt(x, z);
      if ([S.ROUGH, S.FAIRWAY, S.PATH, S.FRINGE].includes(s) && !(b && hyp(b.x - x, b.z - z) < 1.2)) return { x, z, t: 0 };
    }
    return null;
  }
  // ---------- being useful ----------
  // true while he has something better to do than walk beside you
  job(dt) {
    const G = this.G, d = this.dog, me = G.me, c = G.course, r = this.r, F = G.finds, b = G.ball;
    if (!r || G.stuck_ || (G.wrong && true)) return false;
    let T = this.task;
    if (!T) {
      // yours, in the long grass
      if (G.teed && b && !G.found && this.told !== G.shot && c.surfaceAt(b.x, b.z) === S.ROUGH) {
        const D = hyp(b.x - me.x, b.z - me.z);
        if (D < 48 && D > 5) T = this.task = { k: 'point', x: b.x, z: b.z, say: 1 }, (this.told = G.shot);
      }
      // somebody else's
      if (!T && F) {
        const m = F.M.find(({ q }) => !q.trap && !q.thing && !q.nosed && hyp(q.x - me.x, q.z - me.z) < 22 && hyp(q.x - me.x, q.z - me.z) > 3);
        if (m && !F.open) m.q.nosed = 1, (T = this.task = { k: 'point', x: m.q.x, z: m.q.z, q: m.q });
      }
      // and once a round there is one in the ground
      if (!T && F && !F.open && G.round.i === r.dig && G.vel > 1 && c.surfaceAt(me.x, me.z) === S.ROUGH && !(b && hyp(b.x - me.x, b.z - me.z) < 12)) {
        const n = this.nose();
        if (n && c.surfaceAt(n.x, n.z) === S.ROUGH) r.dig = -1, (T = this.task = { k: 'dig', x: n.x, z: n.z });
      }
      if (!T && r.back && this.t > r.backAt) r.back = 0, (T = this.task = { k: 'back' });
      if (T) T.t = 0;
    }
    if (!T) return false;
    T.t += dt;
    const D = this.gap(me), end = () => ((this.task = null), (this.idle = 0));
    d.sit = 0;
    if (T.k === 'point') {
      const a = Math.atan2(T.x - me.x, T.z - me.z), x = T.x + Math.sin(a) * 0.85, z = T.z + Math.cos(a) * 0.85;
      if (!T.on) {
        d.hark = 1;
        d.pant = 0.5;
        if (d.go(c, x, z, 6.2, dt, 7) || T.t > 14) T.on = 1, this.bark(T.q ? 1 : 2);
      } else {
        d.still(dt);
        d.sit = 1;
        d.joy = 0.7;
        d.hark = 1;
        d.face(T.x, T.z, dt, 5);
        d.look = Math.sin(this.t * 1.4) > 0 ? { x: T.x, z: T.z, y: c.heightAt(T.x, T.z) } : { x: me.x, z: me.z, y: c.heightAt(me.x, me.z) + 1.5 };
        T.w = (T.w || 0) + dt;
        if (T.w > 7 && D > 6) T.w = 0, this.bark();
        if (hyp(T.x - me.x, T.z - me.z) < 2.6 || (T.q && (T.q.done || hyp(T.x - me.x, T.z - me.z) > 34)) || T.t > 60) end();
      }
      return true;
    }
    if (T.k === 'dig') {
      if (!T.on) {
        if (d.go(c, T.x, T.z, 3.4, dt) || T.t > 6) T.on = 1, (T.t = 0);
        return true;
      }
      d.still(dt);
      d.nod = 1;
      d.joy = 0.8;
      if (T.t > (T.n || 0) * 0.3 && T.t < 2.2) {
        T.n = (T.n || 0) + 1;
        const x = d.x + Math.sin(d.yaw) * 0.45, z = d.z + Math.cos(d.yaw) * 0.45;
        G.world.burst(x, c.heightAt(x, z), z, { x: -Math.sin(d.yaw), y: 0.6, z: -Math.cos(d.yaw) }, 'turf');
        if (D < 14) G.sfx.mend('mend');
      }
      if (T.t > 2.3) {
        const x = +(d.x + Math.sin(d.yaw) * 0.5).toFixed(2), z = +(d.z + Math.cos(d.yaw) * 0.5).toFixed(2), q = { i: G.round.i, k: draw(c.id, F.r.L.map((e) => e.k)), x, z, a: 1.2, nosed: 1 };
        F.r.L.push(q);
        F.show(q);
        this.bark(2);
        this.o.found = (this.o.found || 0) + 1;
        G.say(`${this.o.name} dug something up.`, 2800);
        G.career.save();
        this.task = { k: 'point', x, z, q, on: 1, t: 0 };
      }
      return true;
    }
    // here he comes, soaking wet and very pleased with himself
    if (!T.on) {
      if (T.t < 0.1) {
        const a = G.camYaw + (Math.random() - 0.5) * 0.7;
        if (D < 20) this.at(me.x + Math.sin(a) * 22, me.z + Math.cos(a) * 22, a + Math.PI);
      }
      d.pant = 0;
      if (d.go(c, me.x + Math.sin(me.yaw) * 1.1, me.z + Math.cos(me.yaw) * 1.1, 6.5, dt, 7) || T.t > 9 || D < 1.4) {
        T.on = 1;
        T.t = 0;
        const g = G.career.g;
        g.balls = G.career.balls + 1;
        if (F) F.r.gone = Math.max(0, (F.r.gone || 0) - 1);
        this.o.back = (this.o.back || 0) + 1;
        G.career.save();
        G.sfx.tick();
        G.say(r.wet ? `${this.o.name} went in after it. One ball back.` : `${this.o.name} got it back out of somebody\u2019s yard. One ball back.`, 3600);
      }
      return true;
    }
    d.still(dt);
    d.joy = 1;
    if (r.wet && !T.sh && T.t > 0.5) T.sh = 1, (d.shakeT = 1.4), this.sound('shake', 0.6);
    if (T.t > 2.4) end();
    return true;
  }
  // a ball went somewhere you were not going to follow it
  gone(wet) {
    const r = this.r;
    if (!r || r.back || Math.random() > 0.4 || (r.got || 0) > 1) return;
    Object.assign(r, { back: 1, wet: wet ? 1 : 0, backAt: this.t + 7, got: (r.got || 0) + 1 });
  }
  // ---------- what he thinks ----------
  mind(dt) {
    const G = this.G, d = this.dog, r = this.r;
    if (!r || !['walk', 'drive', 'holed'].includes(G.state)) return;
    const p = d.g.getWorldPosition(this.v), i = G.round.i;
    // Chip
    const chip = G.crew && G.crew.P && G.crew.P.find((q) => q.w && q.w.id === 'chip' && q.mate && q.mate.live);
    if (chip && r.chip !== i && hyp(chip.mate.x - p.x, chip.mate.z - p.z) < 7 && !G.sfx.talking) {
      r.chip = i;
      this.sound('growl', 0.7);
      d.hark = 1;
      d.scared = 0.3;
      d.look = { x: chip.mate.x, z: chip.mate.z, y: p.y + 1.2 };
      d.bark = 0.24;
      this.o.chip = (this.o.chip || 0) + 1;
      if (!(r.said || 0)) r.said = 1, G.say(`${this.o.name} does not care for Chip.`, 2800);
    }
    // Brenda, and the goat. They do not like being barked at any more than you would
    const g = G.wild && G.wild.guard;
    if (g && !g.go && hyp(g.a.x - p.x, g.a.z - p.z) < 13) {
      this.wary = (this.wary || 0) + dt;
      d.look = { x: g.a.x, z: g.a.z, y: p.y + 0.4 };
      d.hark = 1;
      if (this.wary > 1.6 && !this.off) {
        this.off = 1;
        this.bark(4);
        setTimeout(() => G.wild && G.wild.guard === g && ((g.go = g.dog = true), G.say(`${this.o.name} explains the situation.`, 2800)), 1300);
      }
    } else if (!g) this.off = this.wary = 0;
  }
  // ---------- who is a good boy ----------
  tag(p) {
    const G = this.G, d = this.dog, r = this.r;
    if (!d || this.mode !== 'heel' || this.task || this.idle < 2.2 || this.idle > 14 || !d.sit || this.gap(p) > 2.3 || (r && r.pet === G.round.i) || (G.ball && hyp(G.ball.x - p.x, G.ball.z - p.z) < 6)) return null;
    return { x: d.x, z: d.z, t: `Pet ${this.o.name}`, go: () => G.pet() };
  }
}
// ---------- and theirs ----------
// somebody else's dog, doing what dogs do while his person plays golf
export class Theirs extends Beside {
  constructor(G, M, tag) {
    const [seed, col] = tag.split('.').map(Number);
    super(G, rollDog(seed));
    this.M = M;
    this.card = tag;
    this.dog.dressUp(COLLARS[col % COLLARS.length]);
    this.side = seed % 2 ? 1 : -1;
    this.at(M.x + 1, M.z + 1, M.yaw);
  }
  tick(dt) {
    const G = this.G, M = this.M, d = this.dog, seat = M.cart && M.cart.seat2, up = M.mode === 'drive' && seat;
    this.t += dt;
    Object.assign(d, { nod: 0, joy: 0.2, pant: 0, wind: 0, look: null });
    if (up) {
      if (d.g.parent !== seat) seat.add(d.g);
      d.g.position.set(SEAT[0], SEAT[1] + (1 - d.d.size) * 0.075, SEAT[2]);
      d.g.rotation.set(0, 0, 0);
      [d.x, d.z, d.yaw, d.v, d.sit] = [M.cart.x, M.cart.z, M.cart.yaw, 0, 1];
      d.pant = d.wind = 0.8;
    } else {
      if (d.g.parent !== G.world.scene) G.world.scene.add(d.g);
      const a = M.yaw + 1.1 * this.side, x = M.x + Math.sin(a) * 1.5, z = M.z + Math.cos(a) * 1.5, D = hyp(d.x - x, d.z - z);
      if (D > 40) this.at(x, z, M.yaw);
      if (D > (d.sit ? 1.3 : 0.4)) d.sit = 0, d.go(G.course, x, z, clamp(D * 1.5, 1, 7), dt);
      else {
        d.still(dt);
        d.sit = 1;
        d.look = { x: M.x, z: M.z, y: G.course.heightAt(M.x, M.z) + 1.5 };
        d.face(M.x, M.z, dt, 2);
      }
      d.stand(G.course);
    }
    this.show(dt);
  }
}
// a dog as other phones describe him: which one, and the collar. Anything else is not a dog
export const dogOf = (t) => (typeof t === 'string' && /^\d{1,8}\.\d$/.test(t) ? t : null);
export function tagAlong(G, p, dt) {
  const M = p.mate && p.mate.live ? p.mate : null;
  if (p.pet && (p.pet.M !== M || p.pet.card !== p.dg)) p.pet.dispose(), (p.pet = null);
  if (M && p.dg && !p.pet && M.man && M.man.root.visible && M.far() < 70) p.pet = new Theirs(G, M, p.dg);
  if (p.pet) p.pet.tick(dt);
}
const SEAT = [-0.15, 0.42, 0.04];

// ---------- the game's end of the leash ----------
export const Kennel = {
  dogStep(dt) {
    const C = this.career, W = this.world;
    if (this.strayed) {
      const s = this.strayed, stay = s.kind === 'wait' ? this.round && this.round.i === 0 : ['walk', 'drive', 'fix', 'aim'].includes(this.state);
      if (s.over || s.dog.w !== W || !stay || !this.round) this.strayed.dispose(), (this.strayed = null);
      else this.strayed.tick(dt);
    }
    const has = C.d.dog;
    if (this.pup && (!has || this.pup.w !== W || this.pup.o !== has)) this.pup.dispose(), (this.pup = null);
    if (!has || !W || !W.scene || !this.man || !this.me) return;
    if (!this.pup) this.pup = new Pup(this);
    this.pup.tick(dt);
  },
  // the hot dog is on the grass. Do not move
  stray(at) {
    if (this.strayed) this.strayed.dispose();
    this.strayed = new Stray(this, { kind: 'eat', ...at });
    this.camYaw = this.me.yaw = Math.atan2(at.x - this.me.x, at.z - this.me.z);
    this.say('Something is moving over there. Stay still.', 3600);
  },
  watched() {
    if (this.strayed) return;
    this.strayed = new Stray(this, { kind: 'watch', x: this.me.x, z: this.me.z });
  },
  // the last card: he is right there by the first tee
  await_() {
    const C = this.career;
    if (C.d.dog || !this.works || this.course.id !== 'mulligan' || !C.carrying.some((f) => f.kind === 'sit')) return;
    if (this.strayed) this.strayed.dispose();
    const p = this.works.open(0.5, 5, 13, 1.7) || { x: this.me.x + 4, z: this.me.z + 4 };
    this.strayed = new Stray(this, { kind: 'wait', ...p });
  },
  sitWith() {
    const s = this.strayed, d = s.dog, a = Math.atan2(d.x - this.me.x, d.z - this.me.z), k = 0.98;
    this.me.x = d.x - Math.sin(a) * k;
    this.me.z = d.z - Math.cos(a) * k;
    this.me.yaw = a;
    this.stand();
    s.dog.joy = 1;
    this.fixing = { s: { x: d.x, z: d.z, k: 'pet' }, t: 0, yaw: a, hold: 1, then: () => this.nameHim() };
    this.kneelDown();
  },
  kneelDown() {
    this.state = 'fix';
    this.pose = 'fix';
    this.clubMesh.visible = false;
    this.action();
    this.stick.show(false);
    this.sfx.play('pant', 0.4, { sheet: 'dog' });
  },
  pet() {
    const P = this.pup, d = P.dog, a = Math.atan2(d.x - this.me.x, d.z - this.me.z), k = 0.42 + 0.52 * d.d.size;
    this.me.x = d.x - Math.sin(a) * k;
    this.me.z = d.z - Math.cos(a) * k;
    this.me.yaw = a;
    this.stand();
    const r = P.r, o = P.o;
    this.fixing = { s: { x: d.x, z: d.z, k: 'pet' }, t: 0, yaw: a, then: () => {
      o.pets = (o.pets || 0) + 1;
      if (r) r.pet = this.round.i;
      this.career.save();
      if (o.pets === 1 || o.pets % 25 === 0) this.say(o.pets === 1 ? 'He feels better. So do you. Your heart will go easier on this hole.' : `That is ${o.pets} times. He has been counting too.`, 4200);
    } };
    this.kneelDown();
  },
  petStep(dt) {
    const f = this.fixing, H = f.hold && !f.named ? 1e9 : 2.7;
    f.t += dt;
    const dog = (this.strayed || this.pup || {}).dog, k = clamp(f.t / 0.45, 0, 1), up = clamp((f.t - H) / 0.45, 0, 1), e = (u) => u * u * (3 - 2 * u), z = dog ? dog.d.size : 1;
    this.man.kneel(e(k) * (1 - e(up)) * 0.8, 0, -0.02 + Math.sin(f.t * 5) * 0.035, 0.32 + Math.cos(f.t * 5) * 0.045, 0.62 * z);
    if (f.t > (f.hold ? 1.3 : 2.4) && !f.done) {
      f.done = true;
      f.then();
    }
    if (f.t < H + 0.5) return;
    this.me.yaw = f.yaw;
    this.toWalk();
  },
  nameHim() {
    const C = this.career, seed = C.whichDog(), L = threeNames(seed);
    const done = (n) => {
      n = (n || '').trim().slice(0, 14) || L[0];
      this.unchat();
      this.asking = false;
      C.d.dog = { seed, name: n, col: COLLARS[Math.abs(seed) % COLLARS.length], since: C.nines, found: 0, pets: 1 };
      C.did('sit', 'mulligan');
      C.save();
      this.fixing.named = 1;
      this.fixing.t = 0.45;
      const s = this.strayed;
      this.strayed = null;
      const { x, z, yaw } = s.dog;
      s.dispose();
      this.pup = new Pup(this);
      this.pup.at(x, z, yaw);
      this.pup.dog.sit = this.pup.dog.sitK = this.pup.dog.joyK = 1;
      this.sfx.win();
      setTimeout(() => this.pup && this.pup.bark(2), 900);
      setTimeout(() => this.say(`${n} is yours now. Or the other way round.`, 5200), 1500);
      if (this.errand) this.errand.board();
    };
    this.asking = true;
    const ask = () => {
      this.chat('What do you call him?', '', [...L.map((n) => [n, () => done(n)]), ['Something else', own]], 'held name');
    }, own = () => {
      const inp = h('input', { type: 'text', maxlength: 14, 'aria-label': 'Name', placeholder: 'His name', onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') done(inp.value); } });
      this.chat('What do you call him?', '', [['That is him', () => done(inp.value), 'yes'], ['Back', ask]], 'held name');
      const c = $('#call');
      c.insertBefore(inp, c.lastChild);
      inp.focus();
    };
    ask();
  },
};
// ---------- his page ----------
Object.assign(Menus.prototype, {
  dog() {
    const G = this.g, C = G.career, o = C.d.dog;
    if (!o) return this.golfer();
    const dna = rollDog(o.seed), im = h('img', { alt: o.name, class: 'mutt' }), sw = h('div', { class: 'sw' });
    const shoot = () => G.studio.take(`dog:${o.seed}:${o.col}`, 300, 300, async () => {
      const q = new Hound(G.world, dna);
      await q.ready;
      q.dressUp(o.col);
      q.bubble(!!G.moon);
      q.sit = q.joy = q.pant = 1;
      for (let i = 0; i < 50; i++) q.tick(1 / 30, 1);
      q.blink = 0;
      q.look = null;
      q.lx = -0.12;
      q.pose(0);
      q.g.rotation.y = 0.32;
      q.g.updateMatrixWorld(true);
      return { o: q.g, at: [0, 0.4 * dna.size, 0.05 * dna.size], from: [0.5 * dna.size, 0.6 * dna.size, 1.95 * dna.size], fov: 25, done: () => q.dispose() };
    }).then((u) => { im.src = u; im.className = 'mutt on'; }).catch(() => {});
    const draw_ = () => sw.replaceChildren(...COLLARS.map((c) => h('button', { type: 'button', 'aria-label': 'Collar', 'aria-pressed': String(o.col === c), style: `background:${c}`, onclick: () => { o.col = c; C.save(); if (G.pup) G.pup.dog.dressUp(c); G.sfx.tick(); draw_(); shoot(); } })));
    const inp = h('input', { type: 'text', maxlength: 14, 'aria-label': 'Name', value: o.name, onchange: (e) => { const n = e.target.value.trim(); if (n) o.name = n; e.target.value = o.name; C.save(); this.el.querySelector('h1').textContent = o.name; } });
    const row = (t, v) => h('div', {}, h('span', {}, t), h('b', {}, String(v)));
    this.page(o.name, h('p', {}, `${looksLike(dna)}. All dog.`), im,
      h('div', { class: 'pays' }, row('Balls dug up', o.found || 0), row('Balls brought back', o.back || 0), row('Times petted', o.pets || 0), row('Times Chip was growled at', o.chip || 0), row('Nines together', Math.max(0, C.nines - (o.since || 0)))),
      h('h2', { style: 'margin-top:18px' }, 'Collar'), sw,
      h('h2', { style: 'margin-top:18px' }, 'Name'), inp,
      h('p', { class: 'note' }, 'He rides with you, finds your ball in the rough, and never touches one that is in play. When a golfer of yours retires, he stays.'));
    draw_();
    shoot();
  },
});
