// Animals with opinions. One a round at most, never on a green, and each course has its own: ducks that follow you, a coyote, a gull and a
// flying saucer that move your ball, a goat that stands on it, and Brenda, who was here first. None of them cost you a stroke.
import { Duck, Coyote, Goat, Gator, Gull, Saucer } from './beasts.js';
import { S } from './course.js';
import { clamp } from './util.js';

const hyp = Math.hypot, pick = (a) => a[Math.floor(Math.random() * a.length)], ease = (u) => u * u * (3 - 2 * u);
const KIND = { mulligan: 'ducks', coyote: 'coyote', harbor: 'gull', quarry: 'goat', lagoon: 'gator', moon: 'saucer' };
// the holes each of them hangs around on
export const HAUNTS = (c) => {
  const id = c.id;
  return c.holes.map((q, i) => i).filter((i) => (id === 'mulligan' ? !!bank(c, c.holes[i]) : c.holes[i].par > 3));
};
// by the water, where you will be going past
function bank(c, q) {
  const [tx, tz] = q.tee, [gx, gz] = q.green, L = hyp(gx - tx, gz - tz), ux = (gx - tx) / L, uz = (gz - tz) / L;
  let best = null, low = 1e9;
  for (let s = 14; s < L * 0.96; s += 3) for (let o = -46; o <= 46; o += 2) {
    const x = tx + ux * s - uz * o, z = tz + uz * s + ux * o, d = c.dist(x, z, 3);
    if (d < 1.4 || d > 5.5 || c.surfaceAt(x, z) !== S.ROUGH || !c.inBounds(x, z, 4) || c.dist(x, z, 1) < 7.8 || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 1.3)) continue;
    const v = Math.abs(o) + Math.random() * 6;
    if (v < low) [low, best] = [v, { x, z }];
  }
  return best;
}

export class Wild {
  constructor(G) {
    this.G = G;
    const r = G.round, P = G.planned() || {};
    this.r = r.beast || (r.beast = { at: P.wild ?? -1, done: 0, fed: -1 });
    this.kind = KIND[G.course.id];
    this.L = [];
    this.t = 0;
    if (this.r.at >= 0) G.sfx.line('wild');
  }
  dispose() {
    this.L.forEach((b) => b.dispose());
    this.L = [];
    this.it = this.guard = this.goal = this.stolen = this.see = null;
    this.G.eye = null;
    if (this.ball) this.back();
  }
  add(b, x, z, yaw = 0) {
    b.put(x, z, yaw);
    b.stand && b.stand(this.G.course);
    this.G.world.scene.add(b.g);
    this.L.push(b);
    return b;
  }
  sound(k, x, z, g = 0.8) {
    const c = this.G.cam.position, d = hyp(x - c.x, z - c.z);
    this.G.sfx.yell(k, clamp(Math.sin(Math.atan2(x - c.x, z - c.z) - (this.G.camYaw || 0)) * -0.8, -0.8, 0.8), clamp(14 / Math.max(d, 5), 0.12, 1) * g, 'wild');
  }
  // worth looking at, for this long. h: how tall it is
  watch(a, sec, h = 0.9) {
    this.see = { a, t: this.t + sec, h };
  }
  next() {
    const s = this.it && this.it.next();
    if (!s || s.done) return void (this.it = null);
    this.w = typeof s.value === 'number' ? { t: s.value } : { f: s.value[0] || s.value, t: s.value[1] || 25 };
  }
  get you() {
    const G = this.G;
    return G.state === 'drive' ? G.cart : G.me;
  }
  gap(q = this.G.ball) {
    const p = this.you;
    return q ? hyp(q.x - p.x, q.z - p.z) : 1e9;
  }
  get free() {
    const G = this.G;
    return ['walk', 'drive'].includes(G.state) && !G.asking && !G.stuck_ && !G.wrong && !G.callOn;
  }

  hole(i) {
    const fed = i > 0 && this.r.done && this.r.fed === i - 1;
    this.dispose();
    this.i = i;
    if (this.kind !== 'ducks') return;
    // still behind you, one hole later
    if (fed) {
      const K = this.G.cart;
      this.flock(K.x - Math.sin(K.yaw) * 4, K.z - Math.cos(K.yaw) * 4);
      this.walk = true;
    } else if (this.r.at === i && !this.r.done && !this.G.hushed()) {
      const at = bank(this.G.course, this.G.hole);
      if (at) this.flock(at.x, at.z);
    }
  }

  // ---------- the ducks ----------
  flock(x, z) {
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05, d = 0.5 + (k % 3) * 0.45, b = this.add(new Duck(this.G.world, k % 2), x + Math.cos(a) * d, z + Math.sin(a) * d, Math.random() * 6);
      b.wait = Math.random() * 4;
    }
    this.home = { x, z };
  }
  feed() {
    const G = this.G;
    this.r.done = 1;
    this.r.fed = this.i;
    this.walk = true;
    G.sfx.mend('tamp');
    this.L.forEach((b, i) => setTimeout(() => { if (this.L.includes(b)) { b.say = 0.4; this.sound(`quack_${i % 3}`, b.x, b.z); } }, 250 + i * 190));
    setTimeout(() => {
      if (!G.round) return;
      G.sfx.speak('start', 'ducks');
      G.say(`${G.words('ducks')} Now they are yours.`, 4400);
    }, 1500);
    G.career.g.ducks = (G.career.g.ducks || 0) + 1;
    G.keep();
  }
  ducks(dt) {
    const G = this.G, c = G.course, p = this.you, still = ['aim', 'back', 'down', 'fly', 'done', 'fix', 'bag'].includes(G.state);
    const w = G.state === 'drive' ? [2.3, 2.6] : [1.15, 1.5], Y = p.yaw || 0, at = { x: p.x - Math.cos(Y) * w[0] + Math.sin(Y) * w[1], z: p.z + Math.sin(Y) * w[0] + Math.cos(Y) * w[1] };
    this.L.forEach((b, i) => {
      if (this.walk) {
        // in a line at your side, each behind the last. They stand well back when you are over the ball
        const F = i ? this.L[i - 1] : still && G.ball ? { x: G.ball.x - Math.sin(G.me.yaw || 0) * 1.2, z: G.ball.z - Math.cos(G.me.yaw || 0) * 1.2 } : at, d = hyp(F.x - b.x, F.z - b.z), want = i ? 0.55 : still ? 4 : 0.35;
        if (d > 45) b.put(F.x - Math.sin(p.yaw || 0) * (3 + i * 0.6), F.z - Math.cos(p.yaw || 0) * (3 + i * 0.6));
        if (d > want + (b.v > 0.2 ? 0 : 0.35) && c.dist(b.x, b.z, 3) > -9) b.go(c, F.x, F.z, Math.min(7.5, 0.7 + (d - want) * 1.7), dt, 9);
        else b.v = Math.max(0, b.v - dt * 4);
      } else {
        b.wait -= dt;
        if (b.wait < 0 && !b.aim) {
          const a = Math.random() * 6.28, r = Math.random() * 2.4, q = { x: this.home.x + Math.cos(a) * r, z: this.home.z + Math.sin(a) * r };
          if (c.dist(q.x, q.z, 3) > 0.9) b.aim = q;
          b.wait = 3 + Math.random() * 6;
        }
        if (b.aim && b.go(c, b.aim.x, b.aim.z, 0.5, dt, 5)) b.aim = null;
        if (!b.aim) b.v = Math.max(0, b.v - dt * 2);
        // out of the way of a cart
        if (G.state === 'drive' && Math.abs(G.cart.v) > 1.5 && hyp(G.cart.x - b.x, G.cart.z - b.z) < 3.2) {
          const a = Math.atan2(b.x - G.cart.x, b.z - G.cart.z);
          b.aim = { x: b.x + Math.sin(a) * 2.5, z: b.z + Math.cos(a) * 2.5 };
          b.go(c, b.aim.x, b.aim.z, 3.4, dt, 14);
        }
      }
      b.g.visible = b.near(G.cam.position) < 140;
      if (b.g.visible) b.tick(c, dt);
    });
    this.chat = (this.chat ?? 4) - dt;
    if (this.chat < 0 && !still && this.L.length) {
      const b = pick(this.L);
      this.chat = this.walk ? 5 + Math.random() * 9 : 9 + Math.random() * 12;
      if (b.near(G.cam.position) < 40) {
        b.say = 0.35;
        this.sound(`quack_${Math.floor(Math.random() * 3)}`, b.x, b.z, 0.7);
      }
    }
  }

  // ---------- your ball has stopped, on the hole where something is watching ----------
  rest(b) {
    const G = this.G, c = G.course, sf = c.surfaceAt(b.x, b.z), k = this.kind;
    if (k === 'ducks' || this.i !== this.r.at || this.r.done || this.it || G.hushed() || ![S.FAIRWAY, S.ROUGH].includes(sf) || hyp(b.x - c.pin.x, b.z - c.pin.z) < 26) return;
    const far = hyp(b.x - G.me.x, b.z - G.me.z);
    if (far < (k === 'gator' ? 26 : 38)) return;
    if (k === 'gator') {
      if (this.shore(b).r > 26) return;
      this.it = this.brenda({ ...b });
    } else if (k === 'goat') this.it = this.goat({ ...b });
    else {
      const to = this.spot(b, sf);
      if (!to) return;
      this.it = k === 'coyote' ? this.coyote({ ...b }, to) : k === 'gull' ? this.gull({ ...b }, to) : this.saucer({ ...b }, to);
    }
    this.r.done = 1;
    this.next();
  }
  // the same sort of lie, the same distance out, a few steps to the side
  spot(b, sf) {
    const c = this.G.course, D = hyp(b.x - c.pin.x, b.z - c.pin.z), A = Math.atan2(b.x - c.pin.x, b.z - c.pin.z);
    const L = [];
    for (const s of [-1, 1]) for (let d = 7; d < 17; d += 1) for (const o of [0, 0.8, -0.8]) {
      const a = A + (s * d) / D, x = c.pin.x + Math.sin(a) * (D + o), z = c.pin.z + Math.cos(a) * (D + o);
      if (c.surfaceAt(x, z) !== sf || !c.inBounds(x, z, 4) || c.dist(x, z, 3) < 3 || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < Math.max(t.tr + 2, t.r * 0.8))) continue;
      L.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
    }
    return L.length ? pick(L) : null;
  }
  // it has the ball now. Or it has put it down
  take() {
    this.ball = true;
    this.G.world.ball.visible = false;
  }
  back() {
    this.ball = false;
    if (this.G.round && this.G.ball && this.G.teed) this.G.putBall(false);
  }
  drop(to) {
    const G = this.G;
    this.ball = false;
    if (!G.round) return;
    G.ball = { ...to };
    G.putBall(false);
    G.found = false;
    if (G.crew) G.crew.rest(to.x, to.z, 'rest');
    if (G.town) G.town.rest(to.x, to.z);
    G.sfx.land('turf', 0.4);
    G.keep();
  }
  // somewhere to come from and go to, away from you, on dry land
  edge(b, far) {
    const c = this.G.course, p = this.you, a0 = Math.atan2(b.x - p.x, b.z - p.z);
    for (let k = 0; k < 60; k++) {
      const a = a0 + (Math.random() - 0.5) * (1.6 + k * 0.07), d = far * (1 - k * 0.008), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d;
      let ok = c.inBounds(x, z, 3);
      for (let u = 0.1; u <= 1 && ok; u += 0.09) ok = c.dist(b.x + (x - b.x) * u, b.z + (z - b.z) * u, 3) > 1 && c.dist(b.x + (x - b.x) * u, b.z + (z - b.z) * u, 1) > 1;
      if (ok) return { x, z };
    }
    return { x: b.x + Math.sin(a0) * 14, z: b.z + Math.cos(a0) * 14 };
  }
  // when you are close enough to see it happen, and too far off to stop it
  *watching(b, near, far) {
    yield [() => this.free && this.gap(b) < far && this.gap(b) > near && this.G.ball && hyp(this.G.ball.x - b.x, this.G.ball.z - b.z) < 0.5, 1e9];
  }
  *run(a, to, v) {
    this.goal = { a, to, v, done: false };
    const g = this.goal;
    yield [() => g.done, 14];
    this.goal = null;
    a.v = Math.min(a.v, 0.6);
  }
  *coyote(b, to) {
    yield* this.watching(b, 14, 44);
    const G = this.G, out = this.edge(b, 26), a = this.add(new Coyote(G.world), out.x, out.z, Math.atan2(b.x - out.x, b.z - out.z)), hold = this.stolen = {};
    this.sound('coyote', a.x, a.z, 1.4);
    this.watch(a, 30, 1);
    yield* this.run(a, b, 6.4);
    if (this.gap(b) < 7 || !this.free) {
      G.say('You got there first. It pretends it was going this way anyway.', 3400);
      yield* this.run(a, this.edge(b, 34), 6.5);
      return void this.dispose();
    }
    a.low = true;
    yield 0.45;
    this.take();
    hold.on = a;
    yield 0.25;
    a.low = false;
    G.say('A coyote has your ball. It looks proud.', 3400);
    yield* this.run(a, to, 7);
    a.low = true;
    yield 0.4;
    hold.on = null;
    this.drop(to);
    a.low = false;
    yield 0.9;
    G.say('It has changed its mind. No penalty. Coyotes are a free drop.', 3800);
    this.watch(a, 1.2, 1);
    yield* this.run(a, this.edge(to, 36), 5);
    this.dispose();
  }
  *gull(b, to) {
    yield* this.watching(b, 13, 42);
    const G = this.G, out = this.edge(b, 38), a = this.add(new Gull(G.world), out.x, out.z, 0), hold = this.stolen = {};
    a.y = 11;
    this.sound('gull', b.x, b.z, 1.6);
    this.watch(a, 30, 1);
    yield* this.fly(a, b, 0.05, 11);
    if (this.gap(b) < 6 || !this.free) {
      G.say('The gull thinks better of it.', 2600);
      yield* this.fly(a, this.edge(b, 45), 15, 10);
      return void this.dispose();
    }
    yield 0.35;
    this.take();
    hold.on = a;
    yield* this.fly(a, { x: (b.x + to.x) / 2, z: (b.z + to.z) / 2 }, 5.5, 8);
    G.say('That gull has your ball. That gull does this to everybody.', 3400);
    yield* this.fly(a, to, 2.6, 8);
    hold.on = null;
    this.drop(to);
    this.sound('gull', to.x, to.z, 1.6);
    G.say('Not a sandwich, then. No penalty.', 3000);
    this.watch(a, 1.4, 1);
    yield 0.2;
    yield* this.fly(a, this.edge(to, 55), 17, 11);
    this.dispose();
  }
  // in an arc, with the speed taken off at both ends
  *fly(a, to, y, v) {
    const from = { x: a.x, z: a.z, y: a.y }, L = Math.max(1, hyp(to.x - a.x, to.z - a.z, y - a.y)), T = Math.max(1.1, L / v), t0 = this.t;
    while (this.t - t0 < T) {
      const u = ease(clamp((this.t - t0) / T, 0, 1)), nx = from.x + (to.x - from.x) * u, nz = from.z + (to.z - from.z) * u, w = Math.atan2(to.x - from.x, to.z - from.z), d = Math.atan2(Math.sin(w - a.yaw), Math.cos(w - a.yaw));
      a.yaw += d * 0.1;
      a.bank = clamp(-d, -0.6, 0.6);
      a.pitch = clamp((from.y - y) / L, -0.6, 0.6) * Math.sin(u * Math.PI);
      a.glide = from.y > y + 3 && u > 0.2 && u < 0.85;
      [a.x, a.z, a.y] = [nx, nz, from.y + (y - from.y) * u];
      yield 0;
    }
    a.pitch = a.bank = 0;
    a.glide = false;
  }
  *saucer(b, to) {
    yield* this.watching(b, 12, 52);
    const G = this.G, out = this.edge(b, 46), a = this.add(new Saucer(G.world), out.x, out.z, 0), hold = this.stolen = {};
    a.y = 34;
    this.sound('saucer', b.x, b.z, 1.7);
    this.watch(a, 40, 5.4);
    yield* this.fly(a, b, 4.4, 26);
    a.on = true;
    yield 0.9;
    this.take();
    hold.on = a;
    hold.y = 0;
    const t0 = this.t;
    while (this.t - t0 < 1.8) {
      hold.y = ease((this.t - t0) / 1.8) * 3.1;
      yield 0;
    }
    G.say('They are measuring it.', 2600);
    yield 1.6;
    yield* this.fly(a, to, 4.4, 7);
    this.sound('saucer', to.x, to.z, 1.2);
    const t1 = this.t;
    while (this.t - t1 < 1.5) {
      hold.y = (1 - ease((this.t - t1) / 1.5)) * 3.1;
      yield 0;
    }
    hold.on = null;
    this.drop(to);
    a.on = false;
    G.say('They put it back. Roughly. No penalty, on this planet or theirs.', 3800);
    this.watch(a, 2, 5.4);
    yield 0.6;
    yield* this.fly(a, this.edge(to, 90), 70, 60);
    this.dispose();
  }
  // standing on it
  *goat(b) {
    const G = this.G, a = this.add(new Goat(G.world), b.x, b.z - 0.22, Math.random() * 6);
    this.guard = { a, r: 9, shoo: 0 };
    a.yaw = Math.atan2(G.me.x - b.x, G.me.z - b.z) + 0.5;
    a.put(b.x - Math.sin(a.yaw) * 0.16, b.z - Math.cos(a.yaw) * 0.16);
    yield [() => this.gap(b) < 26 && this.free, 1e9];
    G.say('There is a goat standing on your ball.', 3000);
    this.watch(a, 3, 1.5);
    a.low = false;
    yield [() => this.guard.go, 1e9];
    this.sound('goat', a.x, a.z, 1.3);
    a.say = 1;
    yield 0.7;
    this.guard = null;
    G.say(pick(['The goat leaves. It was the goat\u2019s idea.', 'Off it goes. It took nothing. It thought about it.']), 3000);
    yield* this.run(a, this.edge(b, 40), 3.6);
    this.dispose();
  }
  shoo() {
    const G = this.G, g = this.guard, a = g && g.a;
    if (!g || g.go) return;
    g.shoo++;
    if (this.kind === 'goat' && g.shoo === 1 && Math.random() < 0.55) {
      a.say = 1;
      this.sound('goat', a.x, a.z, 1.3);
      return void G.say('The goat has considered it. No.', 2600);
    }
    g.go = true;
  }
  // asleep next to it, more or less
  *brenda(b) {
    const G = this.G, c = G.course, W = this.shore(b), out = Math.atan2(W.x - b.x, W.z - b.z);
    let x = b.x + Math.sin(out) * 2.3, z = b.z + Math.cos(out) * 2.3;
    if (c.dist(x, z, 3) < 0.6) [x, z] = [b.x - Math.sin(out) * 2.1, b.z - Math.cos(out) * 2.1];
    const a = this.add(new Gator(G.world), x, z, out + Math.PI + 0.7);
    this.guard = { a, r: 5.2, shoo: 0, snaps: 0 };
    yield [() => this.gap(b) < 30 && this.free, 1e9];
    G.say('Brenda is lying next to your ball. Brenda was here first.', 3800);
    this.watch(a, 3.4, 2);
    a.mind = 1;
    const t0 = this.t;
    yield [() => this.guard.go || this.t - t0 > 28, 1e9];
    const fed = this.guard.snack, dog = this.guard.dog;
    this.guard = null;
    if (fed) {
      a.bite = 0.9;
      yield 0.55;
      this.sound('croc', a.x, a.z, 1.2);
      yield 0.6;
      G.say('Brenda accepts. Brenda is leaving.', 3000);
    } else G.say(this.t - t0 > 28 ? 'Brenda has somewhere to be.' : dog ? 'Brenda does not like dogs. Brenda is leaving.' : 'Brenda does not like the horn. Brenda is leaving.', 3000);
    yield* this.run(a, W, 1.15);
    const t1 = this.t;
    let wet = false;
    while (this.t - t1 < 2.2) {
      a.y = -ease((this.t - t1) / 2.2) * 0.5;
      if (!wet) {
        wet = true;
        G.sfx.splash();
      }
      yield 0;
    }
    this.dispose();
  }
  // the nearest water, and a step into it
  shore(b) {
    const c = this.G.course;
    let best = { x: b.x, z: b.z, r: 99 }, low = 1e9;
    for (let a = 0; a < 6.28; a += 0.13) for (let r = 2; r < 40; r += 1) {
      const x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r;
      if (c.dist(x, z, 3) > -1.4) continue;
      if (r < low) [low, best] = [r, { x, z, r }];
      break;
    }
    return best;
  }
  honk() {
    const g = this.guard;
    if (g && this.gap(g.a) < 45) g.go = true;
    // ducks do not care about horns
    if (this.kind === 'ducks' && this.L.length && this.gap(this.L[0]) < 30) this.L.forEach((b, i) => setTimeout(() => { if (this.L.includes(b)) { b.say = 0.4; this.sound(`quack_${i % 3}`, b.x, b.z); } }, 120 + i * 110));
  }

  // ---------- what you can do about it ----------
  tag(p) {
    const G = this.G, g = this.guard;
    if (this.kind === 'ducks' && this.L.length && !this.walk) {
      const b = this.L.reduce((m, q) => (hyp(q.x - p.x, q.z - p.z) < hyp(m.x - p.x, m.z - p.z) ? q : m));
      if (hyp(b.x - p.x, b.z - p.z) < 4.2) return { x: b.x, z: b.z, t: 'Feed the ducks', go: () => this.feed() };
    }
    if (!g || g.go || hyp(g.a.x - p.x, g.a.z - p.z) > (this.kind === 'goat' ? 6 : 11)) return null;
    if (this.kind === 'goat') return { x: g.a.x, z: g.a.z, t: 'Shoo', go: () => this.shoo() };
    const C = G.career;
    return { x: g.a.x, z: g.a.z, t: C.g.money >= 5 ? 'Throw a snack, $5' : 'Wait her out', go: () => {
      if (C.g.money < 5) return void G.say('She has more patience than you do. Not much more.', 2800);
      C.g.money -= 5;
      C.save();
      g.snack = g.go = true;
    } };
  }
  // no hitting it while somebody is on it
  get blocked() {
    return !!this.ball || !!(this.guard && !this.guard.go) || !!(this.goal && this.gap(this.goal.a) < 5);
  }

  tick(dt) {
    const G = this.G, c = G.course, E = this.see;
    this.t += dt;
    G.eye = E && this.t < E.t && this.L.includes(E.a) ? { x: E.a.x, z: E.a.z, y: c.heightAt(E.a.x, E.a.z) + E.a.y - (this.kind === 'saucer' ? 1.7 : -0.35), h: E.h } : null;
    if (this.kind === 'ducks') return void (this.L.length && this.ducks(dt));
    const g = this.goal;
    if (g && !g.done && g.a.go(c, g.to.x, g.to.z, g.v, dt)) g.done = true;
    if (this.it) {
      if (!this.w) this.next();
      else {
        this.w.t -= dt;
        if (this.w.t <= 0 || (this.w.f && this.w.f())) this.next();
      }
    }
    // too close to Brenda
    const q = this.guard;
    if (q && !q.go && this.kind === 'gator' && G.state === 'walk') {
      const p = G.me, d = hyp(p.x - q.a.x, p.z - q.a.z), look = Math.atan2(p.x - q.a.x, p.z - q.a.z) - q.a.yaw;
      q.a.look = clamp(Math.atan2(Math.sin(look), Math.cos(look)), -0.6, 0.6) * clamp((12 - d) / 5, 0, 1);
      if (d < q.r && this.t > (q.safe || 0)) {
        q.safe = this.t + 1.6;
        q.a.bite = 0.62;
        setTimeout(() => this.guard === q && this.sound('croc', q.a.x, q.a.z, 1.4), 320);
        const a = Math.atan2(p.x - q.a.x, p.z - q.a.z), k = q.r + 1.6;
        q.push = { x: q.a.x + Math.sin(a) * k, z: q.a.z + Math.cos(a) * k, t: 0.4 };
        G.flinch = 0.75;
        if (navigator.vibrate) navigator.vibrate([40, 40, 60]);
        if (++q.snaps < 3) G.say(['That is close enough.', 'She means it.'][q.snaps - 1], 2400);
        else G.say('A snack, or the horn on your cart. Or wait.', 3000);
      }
      if (q.push && q.push.t > 0) {
        q.push.t -= dt;
        p.x += (q.push.x - p.x) * (1 - Math.exp(-11 * dt));
        p.z += (q.push.z - p.z) * (1 - Math.exp(-11 * dt));
        G.vel = 0;
      }
    } else if (q && this.kind === 'goat') {
      const p = this.you, a = Math.atan2(p.x - q.a.x, p.z - q.a.z) - q.a.yaw;
      q.a.look = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1) * 0.8;
    }
    for (const b of this.L) {
      b.g.visible = b.near(G.cam.position) < 260;
      if (b.g.visible) b.tick(c, dt);
    }
    // in its teeth
    const h = this.stolen && this.stolen.on;
    if (h && this.ball) {
      const B = G.world.ball, v = B.position;
      if (h.mouth) h.mouth.getWorldPosition(v);
      else v.set(h.x, c.heightAt(h.x, h.z) + 0.03 + this.stolen.y, h.z);
      B.visible = true;
      B.quaternion.x += 0.02;
      B.quaternion.normalize();
    }
  }
}
