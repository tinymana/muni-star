// Yell or do not yell. The people in front of you can take one, they will hit one back for the second, and the third brings the marshal.
// They start every round in a good mood. The regulars remember.
import * as THREE from 'three';
import { $, h, Menus } from './ui.js';
import { Mate } from './mates.js';
import { S, courseInfo } from './course.js';
import { STOCK } from './garage.js';
import { ballMaterial, paintBall } from './ball.js';
import { FOUND, art } from './bag.js';
import { FOLK } from './finds.js';
import { BALL_R } from './physics.js';
import { staffOf } from './staff.js';
import { clamp } from './util.js';

const hyp = Math.hypot, pick = (a) => a[Math.floor(Math.random() * a.length)];
const NEAR = 7, SCARE = 13; // a ball this close is one that hit them, and one this close is worth a yell
const FINE = 25;
const CARTS = { mulligan: '#2f5f9e', coyote: '#7a5a34', harbor: '#4a1f2c', quarry: '#e8c32a', lagoon: '#4f6b3a', moon: '#2b2350' };

export class Temper {
  constructor(G) {
    this.G = G;
    const r = G.round;
    this.r = r.mad || (r.mad = { n: 0, honk: 0, fined: 0 });
    this.t = 0;
    G.sfx.line('fore');
  }
  dispose() {
    this.hush();
    if (this.law) this.law.dispose();
    this.law = null;
    if (this.orb) this.orb.g.removeFromParent();
    this.orb = null;
  }
  hole() {
    if (this.law && !this.law.busy) {
      this.law.dispose();
      this.law = null;
    }
  }
  get cross() {
    return this.r.n > 1;
  }

  // ---------- the ball is on its way ----------
  // q: where the simulator says it goes. Is anybody standing there?
  shot(q, putt) {
    const G = this.G, A = G.ahead;
    this.aim = null;
    this.hush();
    if (putt || !A || A.away || A.going) return;
    let who = null, best = SCARE;
    for (const { mate: m, name } of A.P) {
      if (!m.live || m.mode === 'ride') continue;
      const y = G.course.heightAt(m.x, m.z);
      for (let i = 0; i < q.pts.length; i += 3) {
        const d = hyp(q.pts[i] - m.x, q.pts[i + 2] - m.z);
        if (d < best && q.pts[i + 1] - y < 6) [who, best] = [{ m, name }, d];
      }
    }
    if (who) this.aim = { ...who, id: G.shot, far: hyp(who.m.x - G.ball.x, who.m.z - G.ball.z) };
  }
  // up for as long as it would do any good
  hush() {
    if (!this.up) return;
    this.up = false;
    $('#act').classList.remove('fore');
    this.G.action();
  }
  yell() {
    const G = this.G, a = this.aim, girl = G.career.g.look.sex === 'female';
    this.hush();
    if (!a) return;
    this.warned = a.id;
    G.sfx.speak('fore', `${girl ? 'f' : 'm'}${pick([0, 0, 1])}`);
    G.say(pick(['Fore!', 'Fore! Heads up!']), 1500);
    if (navigator.vibrate) navigator.vibrate(20);
    // sound takes a moment to get there
    setTimeout(() => G.ahead && G.ahead.P.forEach((p) => (p.mate.duck = 2.6)), Math.min(700, a.far * 2.9));
  }
  // down among them, whether or not anybody said anything
  struck(p) {
    const G = this.G, A = G.ahead, r = this.r, g = G.career.g, id = p.w.id, warned = this.warned === G.shot;
    if (warned) return void G.say(pick([`${p.name} ducks. No harm done.`, `It lands right by ${p.name}, who heard you. A thumb goes up.`, `${p.name} hits the deck, then waves. Good yell.`]), 3400);
    if (A.up) return void A.call(p, 'fore'); // they did say to go ahead
    r.n++;
    p.mate.duck = 1.4;
    if (r.n === 1) {
      const v = Math.min(5, g.money);
      g.money -= v;
      G.career.save();
      A.call(p, 'fore', null, `${v ? ' That is a $5 hot dog you owe.' : ''}${G.career.d.hints.fore ? '' : ' Next time, yell.'}`);
      G.career.d.hints.fore = 1;
      return;
    }
    A.P.forEach((q) => G.career.sore(q.w.id, 1));
    if (r.n === 2) {
      this.folk(p, 'mad');
      this.back = { p, t: 1.2 };
      return;
    }
    this.folk(p, 'marsh');
    this.due = 3;
  }
  folk(p, k) {
    const G = this.G, id = p.w.id, t = id && FOLK[id] ? FOLK[id][k] : { mad: 'That is two.', marsh: 'Marshal! Over here!' }[k];
    if (id && p.home) G.sfx.speak(`folk_${G.course.id}`, `${id}_${k}`);
    G.say(`${p.name}: ${t}`, 2400 + t.length * 50);
    if (p.mate.live) G.showFace(p.name, 3, p.mate);
  }
  // leaning on the horn does not make anybody putt faster
  honk() {
    const G = this.G, A = G.ahead, r = this.r;
    if (!A || A.away || A.going || G.t < (this.beep || 0) || A.P.every((p) => p.mate.far() > 170)) return;
    this.beep = G.t + 6;
    r.honk++;
    const p = pick(A.P);
    if (r.honk === 1) return void setTimeout(() => G.say(`${p.name} looks up. Very slowly.`, 2600), 900);
    if (r.honk % 2 || r.n > 1) return void setTimeout(() => G.showFace(p.name, 3, p.mate), 900);
    r.n++;
    A.P.forEach((q) => G.career.sore(q.w.id, 1));
    setTimeout(() => (r.n > 1 ? this.folk(p, 'mad') : G.say(`${p.name} heard you the first time. So did everybody else.`, 3200)), 900);
  }

  // ---------- one coming the other way ----------
  toss() {
    const G = this.G, p = this.back.p, c = G.course, m = p.mate, at = G.state === 'drive' ? G.cart : G.me, a = Math.atan2(m.x - at.x, m.z - at.z) + (Math.random() < 0.5 ? -0.55 : 0.55), d = 4.2 + Math.random() * 1.5;
    this.back = null;
    let x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d;
    if (c.dist(x, z, 3) < 1 || !c.inBounds(x, z, 2)) [x, z] = [at.x + Math.sin(a) * 2.6, at.z + Math.cos(a) * 2.6];
    const k = p.w.id && FOUND[`r_${p.w.id}`] ? `r_${p.w.id}` : 'plain', mat = ballMaterial(), [, mark, , o] = art(k), g = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), mat), L = hyp(m.x - x, m.z - z);
    mat.envMap = G.world.env;
    paintBall(mat, null, G.sky.n, { mark, ...o });
    G.world.scene.add(g);
    this.orb = { g, k, from: [m.x, c.heightAt(m.x, m.z), m.z], to: [x, c.heightAt(x, z) + BALL_R, z], t: 0, T: clamp(L / 34, 1.7, 5), up: clamp(L * 0.2, 5, 30), roll: Math.atan2(x - m.x, z - m.z), home: p.home };
    if (m.live && m.mode === 'stand') m.joy = 1.4;
  }
  fall(dt) {
    const G = this.G, b = this.orb, c = G.course;
    b.t += dt;
    const u = b.t / b.T, e = Math.max(0, b.t - b.T);
    if (u < 1) b.g.position.set(b.from[0] + (b.to[0] - b.from[0]) * u, b.from[1] + (b.to[1] - b.from[1]) * u + 4 * b.up * u * (1 - u), b.from[2] + (b.to[2] - b.from[2]) * u);
    else {
      if (!b.hit) {
        b.hit = true;
        G.sfx.land('turf', 0.9);
        G.flinch = 0.75;
        if (navigator.vibrate) navigator.vibrate(35);
        G.say('That one was for you.', 2400);
      }
      const s = 1.5 * (1 - Math.exp(-2.4 * e)), x = b.to[0] + Math.sin(b.roll) * s, z = b.to[2] + Math.cos(b.roll) * s, hop = Math.max(0, Math.sin(Math.min(e, 0.42) / 0.42 * Math.PI)) * 0.55;
      b.g.position.set(x, c.heightAt(x, z) + BALL_R + hop, z);
      if (e > 1.6) {
        // and it is yours now, if you want it
        b.g.removeFromParent();
        this.orb = null;
        if (G.finds) {
          const q = { i: G.round.i, k: b.home || b.k === 'plain' ? b.k : 'plain', x: +x.toFixed(2), z: +z.toFixed(2), a: 1 };
          G.finds.r.L.push(q);
          G.finds.show(q);
        }
        return;
      }
    }
    const px = (2 * Math.tan((G.cam.fov * Math.PI) / 360)) / G.world.post.main.height;
    b.g.scale.setScalar(Math.max(1, (2.6 * G.cam.position.distanceTo(b.g.position) * px) / BALL_R));
  }

  tick(dt) {
    const G = this.G, st = G.state, a = this.aim;
    this.t += dt;
    if (st === 'fly' && a && a.id === G.shot && this.warned !== a.id && G.fly.t > 0.3 && G.sim.mode === 'air') {
      if (!this.up) {
        this.up = true;
        G.action('Fore!', () => this.yell());
        $('#act').classList.add('fore');
        G.hint('fore', 'Somebody is under that one. Yell!', 2200, () => G.state === 'fly');
      }
    } else if (this.up) this.hush();
    if (this.orb) this.fall(dt);
    const calm = ['walk', 'drive'].includes(st) && !G.asking && !G.callOn && $('#call').hidden;
    if (this.back && !this.orb && calm && (this.back.t -= dt) < 0) this.toss();
    if (this.due && calm && (this.due -= dt) < 0) {
      this.due = 0;
      this.law = new Marshal(G, this);
    }
    if (this.law) this.law.tick(dt);
  }
}

// ---------- the marshal ----------
export class Marshal {
  constructor(G, T) {
    this.G = G;
    this.T = T;
    this.t = 0;
    this.busy = true;
    this.id = G.course.id;
    this.S = staffOf(this.id).law;
    this.sheet = this.id === 'mulligan' ? 'dale' : `staff_${this.id}`;
    G.sfx.line(this.sheet);
    const L = this.id === 'mulligan' ? { sex: 'male', build: 0.6, age: 0.9, skin: '#c98d66', hairColor: '#8d8a86', stache: 1, hat: 'cap', hatColor: '#25365c', shirt: '#f4efe2', bottom: 'shorts', bottomColor: '#c7b28d', socks: 3, sockColor: '#f4efe2', shoes: '#f4efe2', shades: 1 } : this.S.look;
    this.m = new Mate(G, { name: this.S.name, look: L, cart: { ...STOCK, body: CARTS[this.id], body2: '#f4efe2', roof: '#f4efe2', flag: 1 }, near: 60 });
    this.it = this.come();
    this.m.load().then(() => { if (this.m.live) this.next(); });
  }
  dispose() {
    this.free();
    if (this.asked) this.G.unchat();
    this.m.dispose();
    this.it = null;
  }
  free() {
    this.G.stuck_ = null;
  }
  next() {
    const s = this.it && this.it.next();
    if (!s || s.done) return void (this.it = null);
    this.w = typeof s.value === 'number' ? { t: s.value } : { f: s.value[0] || s.value, t: s.value[1] || 30 };
  }
  tick(dt) {
    this.t += dt;
    if (this.m.live) this.m.step(dt);
    if (!this.it || !this.w || !this.G.round) return;
    this.w.t -= dt;
    if (this.w.t <= 0 || (this.w.f && this.w.f())) this.next();
  }
  says(k) {
    const G = this.G, t = this.S.says[k], d = G.sfx.speak(this.sheet, k) || 1.1 + t.length * 0.052;
    G.say(`${this.S.name}: ${t}`, d * 1000 + 700);
    return d + 0.25;
  }
  get you() {
    const G = this.G;
    return G.state === 'drive' ? G.cart : G.me;
  }
  // somewhere behind you with a clear run in
  gate() {
    const c = this.G.course, p = this.you, back = (this.G.camYaw || 0) + Math.PI;
    let best = null, low = 1e9;
    for (let r = 34; r < 62; r += 4) for (let a = 0; a < 6.28; a += 0.2) {
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, s = c.surfaceAt(x, z);
      if ([S.GREEN, S.SAND, S.WATER, S.OB, S.TEE, S.FRINGE].includes(s) || c.dist(x, z, 3) < 4 || !c.inBounds(x, z, 6) || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 2.5)) continue;
      let wet = false;
      for (let u = 0.1; u < 1 && !wet; u += 0.06) wet = c.dist(x + (p.x - x) * u, z + (p.z - z) * u, 3) < 1.5;
      if (wet) continue;
      const v = Math.abs(Math.atan2(Math.sin(a - back), Math.cos(a - back))) * 4 - (s === S.PATH ? 3 : 0) + Math.random();
      if (v < low) [low, best] = [v, { x, z }];
    }
    return best || { x: p.x + Math.sin(back) * 14, z: p.z + Math.cos(back) * 14 };
  }
  *come() {
    const G = this.G, T = this.T, r = T.r, m = this.m, at = this.gate(), C = G.career, k = courseInfo(this.id).k;
    m.cart.place(at.x, at.z, Math.atan2(this.you.x - at.x, this.you.z - at.z));
    m.cart.g.visible = true;
    const pos = { x: at.x, z: at.z, yaw: m.cart.yaw, v: 0 };
    m.drive(pos.x, pos.z, pos.yaw, 0);
    yield 0.4;
    // you are not going anywhere
    const p = this.you, a = Math.atan2(at.x - p.x, at.z - p.z), stop = { x: p.x + Math.sin(a) * 5.4, z: p.z + Math.cos(a) * 5.4 };
    G.stuck_ = { x: p.x, z: p.z };
    const ctx = { G, t: 0, fed: false };
    let last = this.t;
    for (const s of steer(ctx, m, pos, stop)) {
      ctx.t += this.t - last;
      last = this.t;
      yield s;
    }
    m.off();
    yield 0.35;
    // over to the window
    const b = Math.atan2(m.x - p.x, m.z - p.z);
    let there = false;
    m.go(p.x + Math.sin(b) * 1.9, p.z + Math.cos(b) * 1.9, () => (there = true));
    yield [() => there, 6];
    m.yaw = Math.atan2(p.x - m.x, p.z - m.z);
    m.stand();
    if (G.state === 'walk') {
      G.me.yaw = Math.atan2(m.x - p.x, m.z - p.z);
      G.stand();
      G.camYaw = G.me.yaw + 0.5;
    }
    const again = r.fined || (C.d.booked || 0) > 0;
    yield this.says(again ? 'again' : 'who');
    if (!again) yield this.says('call');
    let fine = FINE * k * (r.fined ? 2 : 1), tried = false, done = null;
    while (!done) {
      let pickd = null;
      const say = (w) => () => { pickd = w; };
      this.asked = true;
      G.chat(this.S.name, `$${fine}`, [[`Pay the $${fine}`, say('pay'), 'yes'], tried ? null : ['It slipped', say('talk')], tried ? null : ['Somebody else did it', say('talk')], ['I am going home', say('out'), 'no']].filter(Boolean), 'law');
      yield [() => pickd, 1e9];
      this.asked = false;
      G.unchat();
      G.sfx.tick();
      if (pickd === 'talk') {
        tried = true;
        if (Math.random() < (C.has('charm') ? 0.6 : 0.33)) {
          yield this.says('pass');
          done = 'pass';
        } else {
          yield this.says('talk');
          fine *= 2;
          yield this.says('double');
        }
      } else if (pickd === 'pay' && C.g.money >= fine) {
        C.g.money -= fine;
        C.g.fines = (C.g.fines || 0) + fine;
        G.sfx.cash();
        yield this.says('paid');
        done = 'paid';
      } else if (pickd === 'pay') {
        yield this.says('broke');
        done = 'out';
      } else {
        yield this.says('out');
        done = 'out';
      }
    }
    C.d.booked = (C.d.booked || 0) + 1;
    r.fined = (r.fined || 0) + 1;
    C.save();
    if (done === 'out') {
      this.free();
      return void G.walkedOff(this.S);
    }
    r.n = 2; // one more and we do this again
    if (r.honk > 1) yield this.says('horn');
    this.free();
    G.keep();
    const K = m.cart;
    let on = false;
    m.go(K.x + Math.cos(K.yaw) * 1.3, K.z - Math.sin(K.yaw) * 1.3, () => (on = true));
    yield [() => on, 6];
    const away = { x: K.x, z: K.z, yaw: K.yaw, v: 0 }, c2 = { G, t: 0, fed: false };
    last = this.t;
    for (const s of steer(c2, m, away, at, 60)) {
      c2.t += this.t - last;
      last = this.t;
      yield s;
    }
    this.busy = false;
    m.away = true;
  }
}
// the same careful driving everybody else does. Set by ahead.js, which knows how
let steer = () => [];
export const driver = (f) => (steer = (ctx, ...a) => f.apply(ctx, a));

export const Fuss = {
  // no card, no money back, and a quiet walk to the parking lot
  walkedOff(S) {
    const r = this.round, C = this.career, info = courseInfo(this.course.id);
    C.g.tossed = (C.g.tossed || 0) + 1;
    if (this.finds) this.finds.sum();
    this.dropRound();
    if (['casual', 'open'].includes(r.mode)) C.home_();
    this.menus.home();
    this.menus.tossed(S, info, r);
  },
};
Object.assign(Menus.prototype, {
  tossed(S, info, r) {
    const n = r.me.length;
    this.page('Walked off', h('p', {}, `${S.name} drives you to the parking lot. Nobody says anything. ${n ? `${n} ${n === 1 ? 'hole' : 'holes'} at ${info.name}, and no card to show for it.` : `You never finished a hole at ${info.name}.`}`),
      h('p', {}, 'They will let you back in tomorrow. When there is somebody under your ball, tap Fore.'), h('button', { class: 'btn go wide', style: 'margin-top:14px', onclick: () => this.home(), 'data-back': true }, 'Go home'));
    const b = this.el.querySelectorAll('[data-back]');
    if (b.length > 1) b[b.length - 1].remove();
  },
});
