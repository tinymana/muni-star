// The group in front of you. Two regulars playing their own nine, just ahead of yours. They never touch your ball or your score.
import { Mate, BALLS } from './mates.js';
import { think, after, playOut, localsOf, markFor, TALK } from './locals.js';
import { S, COURSES } from './course.js';
import { short, GIMME } from './crew.js';
import { CLUBS } from './physics.js';
import { STOCK } from './garage.js';
import { THEIRS } from './markers.js';
import { asPlayer } from './town.js';
import { clamp } from './util.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const shuffle = (a) => a.map((q) => [Math.random(), q]).sort((x, y) => x[0] - y[0]).map((q) => q[1]);

// one hole a round they are slow, and one more they are only just out of the way
function pickSlow(H) {
  const L = shuffle(H.map((q, i) => i).filter((i) => i && H[i].par > 3));
  return [L[0], L.find((i) => Math.abs(i - L[0]) > 1)];
}

export class Ahead {
  constructor(G) {
    this.G = G;
    this.t = 0;
    this.blocked = false;
    this.away = true;
    const r = G.round, A = r.ahead || (r.ahead = { who: null, skip: 0, slow: pickSlow(G.course.holes) });
    this.A = A;
    G.sfx.people(G.course.id);
    if (!A.who) {
      A.who = shuffle(localsOf(G.course.id)).slice(0, 2).map((w) => [G.course.id, w.id]);
      // golfers other people made go round too
      const F = shuffle(G.folk || []);
      if (F.length > 1 && Math.random() < 0.6) A.who = F.slice(0, 2).map((q) => ['@', q.n, q]);
      else if (F.length) A.who[1] = ['@', F[0].n, F[0]];
    }
    this.meet();
  }
  meet() {
    const G = this.G;
    (this.P || []).forEach((p) => p.mate.dispose());
    this.P = this.A.who.map(([c, id, made], i) => {
      const w = c === '@' ? asPlayer(made) : localsOf(c).find((q) => q.id === id) || localsOf(c)[i];
      return { w, home: c === G.course.id, name: w.id ? short(w.name) : w.name, n: 0, done: true, ball: null, mate: new Mate(G, { name: w.id ? short(w.name) : w.name, look: w.look, seat: i + 1, color: BALLS[i + 1], mark: w.id ? markFor(w) : null, mk: w.id ? THEIRS[w.id] : w.mk, cart: i ? null : STOCK, near: 75 }) };
    });
    this.P.forEach((p) => (p.mate.sight = 320));
    this.P.forEach((p) => {
      p.mate.away = true;
      p.mate.load();
    });
  }
  dispose() {
    this.it = null;
    this.blocked = false;
    this.P.forEach((p) => p.mate.dispose());
  }
  get names() {
    return this.P.map((p) => p.name).join(' and ');
  }
  get car() {
    return this.P[0].mate.cart;
  }

  // ---------- running the script ----------
  hole(i) {
    this.it = null;
    this.waited = 0;
    this.blocked = false;
    this.aside = this.up = this.going = false;
    this.patience = 14;
    this.hide(true);
    if (this.A.skip > i) return;
    if (this.A.through) {
      // you went past the last two; these are somebody new, and not always from round here
      this.A.through = false;
      const C = this.G.career, pool = COURSES.filter((c) => C.isOpen(c)).flatMap((c) => localsOf(c.id).map((w) => [c.id, w.id])).filter((q) => !this.A.who.some((w) => w[1] === q[1]));
      this.A.who = shuffle(pool).slice(0, 2);
      this.meet();
    }
    if (i === 0 && !this.G.career.seasoned) return; // a first round has enough going on
    this.i = i;
    this.it = this.play(i);
    this.next();
  }
  gone() {
    this.it = null;
    this.hide(true);
  }
  hide(on) {
    this.away = on;
    this.P.forEach((p) => (p.mate.away = on));
  }
  // each step says what it is waiting for: seconds, or something to become true
  next() {
    const s = this.it && this.it.next();
    if (!s || s.done) return void (this.it = null);
    this.w = typeof s.value === 'number' ? { t: s.value } : { f: s.value[0] || s.value, t: s.value[1] || 20 };
  }
  tick(dt) {
    const G = this.G;
    this.t += dt;
    if (!this.away) {
      this.P.forEach((p) => p.mate.step(dt));
      this.look(dt);
    }
    if (!this.it || !G.round) return;
    this.w.t -= dt;
    if (this.w.t <= 0 || (this.w.f && this.w.f())) this.next();
  }

  // ---------- their hole ----------
  *play(i) {
    const G = this.G, q = G.hole, c = G.course;
    yield [() => this.P.every((p) => p.mate.live), 12];
    if (!this.P.every((p) => p.mate.live)) return;
    // where they have got to by the time you walk up
    if (q.par === 3) this.onGreen();
    else for (const p of this.P) {
      // mostly they are up by the green already. On the slow holes they are still out where your drive finishes
      const near = this.A.slow.includes(i) ? 1e9 : 30;
      Object.assign(p, { n: 0, done: false, ball: { x: q.tee[0], z: q.tee[1] } });
      do {
        const from = p.ball, [how, x, z, pen] = after(G, from, playOut(G, think(G, p.w, from, !p.n), from, 600 + p.mate.seat));
        p.n += 1 + pen;
        p.ball = how === 'holed' ? { x: c.pin.x + 1.6, z: c.pin.z } : how === 'ob' ? this.beside(from, p) : { x, z };
        yield 0;
      } while (dist(p.ball, c.pin) > near && p.n < q.par);
      if (Math.hypot(p.ball.x - q.tee[0], p.ball.z - q.tee[1]) < 110) p.ball = this.beside({ x: q.tee[0], z: q.tee[1] }, p);
    }
    this.P.sort((a, b) => dist(b.ball, c.pin) - dist(a.ball, c.pin));
    const far = this.P[0].ball, K = this.park(q.par === 3 ? c.pin : far, q.par === 3 ? 15 : 5, q);
    this.hide(false);
    const cart = this.P.map((p) => p.mate.cart).find(Boolean);
    this.cart = cart;
    cart.place(K.x, K.z, Math.atan2(c.pin.x - K.x, c.pin.z - K.z));
    cart.g.visible = true;
    this.P.forEach((p) => {
      p.mate.lay(p.ball.x, p.ball.z);
      const s = this.stance(p);
      p.mate.put(s.x, s.z, s.yaw);
    });
    // nothing happens until you are there to see it
    yield [() => G.round.i === i && (G.teed || Math.hypot(G.me.x - q.tee[0], G.me.z - q.tee[1]) < 45), 1e9];
    yield 1.2;
    if (q.par === 3) yield* this.waveUp();
    else if (this.A.slow[0] === i) yield* this.lostBall();
    // nobody holds up a whole golf course
    const t0 = this.t, slow = this.A.slow.includes(i);
    this.patience = slow ? 14 : 5;
    while (this.P.some((p) => !p.done) && this.t - t0 < (slow ? 75 : 35)) {
      if (this.fed) yield* this.waveUp();
      const p = this.P.filter((x) => !x.done).sort((a, b) => dist(b.ball, c.pin) - dist(a.ball, c.pin))[0];
      yield* this.shot(p);
    }
    this.going = true;
    if (!this.away) yield* this.leave();
  }
  // you have stood there long enough
  get fed() {
    return !this.up && this.waited > this.patience;
  }
  *shot(p) {
    const G = this.G, m = p.mate, c = G.course;
    if (dist(m, p.ball) > 32) yield* this.ride(p.ball);
    if (this.fed || this.away) return;
    const s = this.stance(p);
    if (dist(m, s) > 1.2) {
      let there = false;
      m.go(s.x, s.z, () => (there = true));
      yield [() => there, 16];
    }
    let end = null;
    const from = { ...p.ball }, q = think(G, p.w, from, false);
    this.id = (this.id || 0) + 1;
    m.hit({ ...q, id: 700 + this.id, look: q.top < 0.4 ? 1.1 : 0.8 }, (s) => (end = s));
    yield [() => end, 24];
    if (!end) return void (p.done = true);
    const [how, x, z, pen] = after(G, from, end);
    p.n += 1 + pen;
    p.done = how === 'holed' || p.n >= G.hole.par * 2 + 2 || (how === 'rest' && Math.hypot(x - c.pin.x, z - c.pin.z) <= GIMME);
    p.ball = { x, z };
    if (p.done) m.orb.visible = false;
    else m.lay(x, z);
    if (how === 'holed') p.n < G.hole.par ? m.feel(p.w.id, 'make') : p.n > G.hole.par + 1 && m.feel(p.w.id, 'miss');
    yield [() => m.mode !== 'swing', 4];
    yield 0.4;
  }
  // somebody cannot find theirs. Wait, or go through
  *lostBall() {
    const p = this.P[1], m = p.mate;
    this.tell = `${p.name} is looking for a ball. Wait, or play through.`;
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * 6.28, x = p.ball.x + Math.cos(a) * 6, z = p.ball.z + Math.sin(a) * 6;
      if (this.G.course.dist(x, z, 3) > 2 && !this.wet(m, { x, z })) {
        let there = false;
        m.go(x, z, () => (there = true));
        yield [() => there, 8];
      }
      yield 1.6 + Math.random() * 2;
      if (this.waited > 22) break;
    }
    this.tell = null;
  }
  // off to the side, one arm up: hit away
  *waveUp() {
    const G = this.G, n = G.shot || 0, par3 = G.hole.par === 3;
    this.up = this.aside = true;
    yield* this.stepAside();
    this.call(this.P[0], 'wave', `${this.names} wave you up.`);
    yield [() => (G.shot || 0) > n && !['fly', 'done', 'back', 'down'].includes(G.state), 60];
    if ((G.shot || 0) > n && G.ball && dist(G.ball, G.course.pin) < 5 && par3) {
      this.P.forEach((p) => (p.mate.joy = 1.9));
      this.call(this.P[1], 'you');
      yield 2;
    }
    this.aside = false;
    this.waited = 0;
  }
  *stepAside() {
    let left = this.P.length;
    this.P.forEach((p) => {
      const s = this.clear(p.mate, p.mate.seat);
      p.mate.go(s.x, s.z, () => {
        left--;
        p.mate.yaw = Math.atan2(this.G.me.x - p.mate.x, this.G.me.z - p.mate.z);
        p.mate.stand();
        p.mate.joy = 1.9;
      });
    });
    yield [() => left < 1, 7];
  }
  // you asked. They let you go, and you will not see them again
  through() {
    const G = this.G;
    if (!this.blocked) return;
    this.blocked = false;
    this.aside = this.up = true;
    this.tell = null;
    this.A.through = true;
    this.A.skip = this.i + 2;
    this.P.forEach((p) => {
      p.mate.sim = null;
      p.mate.mode === 'drive' ? p.mate.off() : p.mate.alight();
      p.mate.mode = 'stand';
      p.mate.orb.visible = false;
    });
    this.it = function* () { yield* this.stepAside(); yield 1e9; }.call(this);
    this.next();
    this.call(this.P[0], 'wave');
    G.aimButtons();
  }
  *ride(to) {
    const [a, b] = [this.P.find((p) => p.mate.cart).mate, this.P.find((p) => !p.mate.cart).mate], K = this.cart;
    let n = 0;
    const P = this.park(to, this.G.course.surfaceAt(to.x, to.z) === S.GREEN || dist(to, this.G.course.pin) < 16 ? 15 : 5, this.G.hole);
    if (this.wet(K, P) || this.wet(a, K) || this.wet(b, K)) return yield* this.cross(P);
    // both walk to the cart, then off they go
    for (const [m, s] of [[a, 1], [b, -1]]) m.go(K.x + Math.cos(K.yaw) * 1.3 * s, K.z - Math.sin(K.yaw) * 1.3 * s, () => n++);
    yield [() => n > 1, 9];
    b.hop(K);
    const at = { x: K.x, z: K.z, yaw: K.yaw, v: 0 };
    yield* this.steer(a, at, P);
    b.alight();
    a.off();
    yield 0.4;
  }
  // is there water between here and there?
  wet(a, b) {
    const c = this.G.course, d = dist(a, b), n = Math.ceil(d / 2);
    for (let i = 1; i < n; i++) if (c.dist(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, 3) < 0.5) return true;
    return false;
  }
  // nobody drives a cart through a lake. When that is the only way, they are across the next time you look
  *cross(P) {
    const clear = () => this.P.every((p) => p.mate.far() > 80);
    yield [() => clear() || this.fed, 20];
    if (this.fed) return;
    if (!clear()) {
      this.P.forEach((p) => (p.done = true));
      return this.hide(true);
    }
    const K = this.cart;
    K.place(P.x, P.z, Math.atan2(this.G.course.pin.x - P.x, this.G.course.pin.z - P.z));
    this.P.forEach(({ mate: m }, i) => m.put(P.x + (i ? 1.6 : -1.6), P.z + 1, K.yaw));
    yield 1;
  }
  // round the trees and never over the green
  *steer(a, at, P, far = 1e9) {
    const c = this.G.course, t0 = this.t;
    let last = this.t;
    while (dist(at, P) > 1.5 && !(this.fed && far > 1e8) && c.dist(at.x, at.z, 3) > 0 && this.t - t0 < 40 && !(a.far() > far && this.t - t0 > 6)) {
      const dt = clamp(this.t - last, 0.001, 0.1);
      last = this.t;
      let want = Math.atan2(P.x - at.x, P.z - at.z), best = want, low = 1e9;
      for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
        let bad = Math.abs(o) * 2;
        for (const r of [3, 6, 10]) {
          const x = at.x + Math.sin(want + o) * r, z = at.z + Math.cos(want + o) * r, s = c.surfaceAt(x, z);
          if (s === S.GREEN || s === S.SAND) bad += 6;
          if (c.dist(x, z, 3) < 1.5 || !c.inBounds(x, z, 4)) bad += 14;
          if (c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + 1.5)) bad += 9;
        }
        if (bad < low) [low, best] = [bad, want + o];
      }
      at.yaw += clamp(wrap(best - at.yaw), -1.7 * dt, 1.7 * dt);
      at.v += (Math.min(7.5, dist(at, P) * 0.8 + 0.8) - at.v) * (1 - Math.exp(-1.2 * dt));
      at.x += Math.sin(at.yaw) * at.v * dt;
      at.z += Math.cos(at.yaw) * at.v * dt;
      a.drive(at.x, at.z, at.yaw, at.v);
      yield 0;
    }
    a.drive(at.x, at.z, at.yaw, 0);
  }
  // done here: on to the next tee, or in for a hot dog
  *leave() {
    const G = this.G, [a, b] = [this.P.find((p) => p.mate.cart).mate, this.P.find((p) => !p.mate.cart).mate], K = this.cart, q = G.course.holes[this.i + 1], L = G.lobbyAt, to = q ? { x: q.cart[0], z: q.cart[1] } : { x: L[0], z: L[1] };
    let n = 0;
    const from = { x: K.x + clamp(to.x - K.x, -120, 120), z: K.z + clamp(to.z - K.z, -120, 120) };
    if (this.wet(K, from) || this.wet(a, K) || this.wet(b, K)) {
      yield [() => this.P.every((p) => p.mate.far() > 80), 1e9];
      return this.hide(true);
    }
    for (const [m, s] of [[a, 1], [b, -1]]) m.go(K.x + Math.cos(K.yaw) * 1.3 * s, K.z - Math.sin(K.yaw) * 1.3 * s, () => n++);
    yield [() => n > 1, 9];
    b.hop(K);
    yield* this.steer(a, { x: K.x, z: K.z, yaw: K.yaw, v: 0 }, to, 170);
    b.alight();
    a.off();
    this.hide(true);
  }

  // ---------- places ----------
  onGreen() {
    const c = this.G.course, p = c.pin;
    this.P.forEach((q, i) => {
      let at = null;
      for (let k = 0; k < 60 && !at; k++) {
        const a = Math.random() * 6.28, r = 2.5 + Math.random() * 6, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (c.dist(x, z, 1) < -0.6) at = { x, z };
      }
      Object.assign(q, { n: 1 + i, done: false, ball: at || { x: p.x + 1.5, z: p.z } });
    });
  }
  // behind the ball, looking where it is going
  stance(p) {
    const c = this.G.course, b = p.ball, a = Math.atan2(c.pin.x - b.x, c.pin.z - b.z), k = p.mate.seat % 2 ? 1 : -1;
    return { x: b.x + Math.cos(a) * 1.1 * k - Math.sin(a), z: b.z - Math.sin(a) * 1.1 * k - Math.cos(a), yaw: a };
  }
  beside(t, p) {
    const c = this.G.course, q = c.target(this.G.hole, t.x, t.z, 200), [gx, gz] = this.G.hole.green, d = Math.hypot(gx - q.x, gz - q.z) || 1;
    for (let k = 0; k < d; k += 4) {
      const x = q.x + ((gx - q.x) * k) / d + p.mate.seat, z = q.z + ((gz - q.z) * k) / d;
      if (c.dist(x, z, 3) > 3 && c.dist(x, z, 0) < 0) return { x, z };
    }
    return { x: gx + p.mate.seat, z: gz };
  }
  // somewhere to leave the cart
  park(to, r, q) {
    const c = this.G.course;
    let best = { x: to.x, z: to.z }, low = 1e9;
    for (const R of [r, r + 4, r + 9, r + 15, r + 22]) for (let a = 0; a < 6.28; a += 0.45) {
      const x = to.x + Math.cos(a) * R, z = to.z + Math.sin(a) * R, s = c.surfaceAt(x, z);
      if ([S.GREEN, S.SAND, S.WATER, S.OB, S.TEE, S.FRINGE].includes(s) || c.dist(x, z, 3) < 3 || c.dist(x, z, 1) < 3 || c.dist(x, z, 2) < 2.6 || !c.inBounds(x, z, 6) || c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < 2.4)) continue;
      const v = R + Math.hypot(x - q.tee[0], z - q.tee[1]) * 0.08 - (s === S.PATH ? 4 : 0);
      if (v < low) [low, best] = [v, { x, z }];
    }
    return best;
  }
  // well off your line, on dry land
  clear(m, n) {
    const G = this.G, c = G.course, b = G.ball || { x: G.hole.tee[0], z: G.hole.tee[1] }, a = Math.atan2(m.x - b.x, m.z - b.z);
    for (const r of [20, 25, 16, 30, 12, 9, 7]) for (const s of [1, -1]) {
      const x = m.x + Math.cos(a) * (r + n * 1.6) * s, z = m.z - Math.sin(a) * (r + n * 1.6) * s;
      if (c.dist(x, z, 3) < 2 || c.dist(x, z, 1) < 2 || c.dist(x, z, 2) < 0.5 || !c.inBounds(x, z, 5) || c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < 1.6) || this.wet(m, { x, z })) continue;
      return { x, z };
    }
    return { x: m.x, z: m.z };
  }

  // ---------- you and them ----------
  // are they where this shot could get to?
  inRange() {
    const G = this.G;
    if (G.state !== 'aim' || G.mode || this.aside || this.going || this.away || !G.ball || G.club.head === 'putter') return false;
    const reach = ((G.career.yardage(G.club.id) || 0) / 1.0936 || CLUBS[G.ci].carry) * 1.1 + 12, near = Math.min(reach, G.toPin + 25);
    return this.P.some(({ mate: m }) => {
      const x = m.x - G.ball.x, z = m.z - G.ball.z, d = Math.hypot(x, z);
      return d > 25 && d < near && Math.abs(wrap(Math.atan2(x, -z) - G.aim)) < 0.3;
    });
  }
  look(dt) {
    const G = this.G, on = this.inRange();
    // names over their heads when they matter to your shot, so you can find them way out there
    // and one tag for the pair of them when they are close together
    const [a, b] = this.P.map((p) => p.mate), ang = (m) => Math.atan2(m.x - G.cam.position.x, m.z - G.cam.position.z), pair = a.far() > 90 && b.far() > 90 && Math.abs(wrap(ang(a) - ang(b))) < 0.16, t = pair ? this.names : this.P[0].name;
    this.P.forEach((p) => (p.mate.near = on || this.aside ? (pair && p.mate === b ? 0 : 320) : 75));
    if (a.tag.lastChild.textContent !== t) a.tag.lastChild.textContent = t;
    if (b.tag.lastChild.textContent !== this.P[1].name) b.tag.lastChild.textContent = this.P[1].name;
    if (on !== this.blocked) {
      this.blocked = on;
      if (G.state === 'aim') G.aimButtons();
    }
    if (on) {
      this.waited += dt;
      if (this.said !== this.i && G.t > (G.sayEnd || 0) + 0.3) {
        this.said = this.i;
        G.say(this.tell || `${this.names} are still in range. Wait, or play through.`, 4200);
      }
    }
    // a ball that comes down on top of them
    const s = G.sim;
    if ((G.state === 'fly' || G.state === 'done') && !G.fly.putt && this.fore !== G.shot && G.fly.t > 1) {
      const p = this.P.find(({ mate: m }) => Math.hypot(m.x - s.x, m.z - s.z) < 7 && Math.abs(s.y - G.course.heightAt(m.x, m.z)) < 3.5);
      if (!p) return;
      this.fore = G.yelled = G.shot;
      p.mate.joy = 1.4;
      const g = G.career.g, v = this.up ? 0 : Math.min(5, g.money);
      if (v) {
        g.money -= v;
        G.career.save();
      }
      this.call(p, 'fore', null, v ? ' That is a $5 hot dog you owe.' : '');
    }
  }
  // out loud if they are from here, on screen either way
  call(p, k, t, more = '') {
    const G = this.G, far = p.mate.far();
    // they are not here to talk
    if (!p.w.id) return void G.say(k === 'wave' && t ? t : `${p.name} ${{ wave: 'waves you up', fore: 'ducks', you: 'claps' }[k] || 'nods'}.${more}`, 3000);
    const line = TALK[p.w.id][k];
    if (p.home) G.sfx.local(p.w.id, k, clamp(1.1 - far / 220, 0.4, 1));
    G.say(k === 'wave' && t && !p.home ? t : `${p.name}: ${line}${more}`, 2200 + line.length * 55);
  }
}
