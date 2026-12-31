// Real people on your course. Everybody out here on their own shares one line, so you see each other walk, drive and swing.
// Nobody waits for anybody and nobody can touch your ball. Walk up to somebody and you can say hi, or play along together.
import { Mate, BALLS } from './mates.js';
import { Line } from './net.js';
import { shown } from './history.js';
import { S } from './course.js';
import { toPar } from './util.js';
import { heard } from './unruly.js';
import { Pup, dogOf, tagAlong } from './pup.js';

const FULL = 14, NEAR = 230, FAR = 300, GONE = 50; // people on one line, metres to appear and to disappear, seconds of silence
const r2 = (v) => Math.round(v * 100) / 100, r4 = (v) => Math.round(v * 1e5) / 1e5, num = (v, a, b) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : 0);
const PLAIN = /^[#\w:. -]{0,28}$/;
// what a stranger's phone says about them is only believed as far as it makes sense
const neat = (o, deep) => {
  const out = {};
  if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 60)) {
    const v = o[k];
    if (!/^\w{1,16}$/.test(k) || k === 'back' || k === '__proto__') continue; // nothing written on a shirt, either
    if (typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) < 100 : typeof v === 'string' ? PLAIN.test(v) : typeof v === 'boolean' || v === null) out[k] = v;
    else if (!deep && v && typeof v === 'object') out[k] = neat(v, true);
  }
  return out;
};
const called = (n) => (typeof n === 'string' && /^[A-Za-z0-9 _.'-]{2,16}$/.test(n) ? n : 'Guest');

// golfers people made, out on their own while their owners are doing something else. Nobody's phone is needed
export async function folks(G) {
  if (G.folk || G.career.d.town === 0) return;
  G.folk = [];
  try {
    const d = await G.net.call('out', { p_token: G.net.me ? G.net.me.token : null }, { tries: 1 });
    G.folk = (Array.isArray(d.L) ? d.L : []).filter((q) => q && q.L).map((q) => ({ n: called(q.n), L: neat(q.L), h: num(+q.h, -10, 54), mk: typeof q.mk === 'string' ? q.mk : null })).filter((q) => q.n !== 'Guest');
  } catch (e) { /* just the regulars, then */ }
}
// how somebody with that handicap plays. The regulars were measured; this is the line through them
export const asPlayer = (q) => ({ id: null, name: q.n, look: { sex: 'male', ...q.L }, skill: num(0.62 - 0.036 * q.h, -0.4, 0.72), len: 1, hcp: q.h, mk: q.mk });

export class Town {
  constructor(G) {
    this.G = G;
    this.id = Math.random().toString(36).slice(2, 8);
    this.F = new Map();
    this.sent = this.t = this.look_ = 0;
    this.pal = null;
    this.line = null;
    this.join(0);
  }
  // one line for each course. When it is full, the next one along
  join(n) {
    if (this.line) this.line.close();
    this.n = n;
    this.F.forEach((p) => this.drop(p));
    this.line = new Line(`muni-town-${this.G.course.id}-${n}`, (m) => this.hear(m), () => {
      this.say({ k: 'hi', ...this.card() });
      this.upAt = this.t;
      this.full = false;
    });
  }
  dispose() {
    this.say({ k: 'bye' });
    const L = this.line;
    setTimeout(() => L.close(), 200);
    this.F.forEach((p) => this.drop(p));
    this.shut = true;
  }
  drop(p) {
    if (p.pet) p.pet.dispose();
    if (p.mate) p.mate.dispose();
    p.pet = p.mate = null;
    this.F.delete(p.id);
  }
  say(m) {
    return !this.shut && this.line.say({ s: this.id, ...m });
  }
  get here() {
    return this.G.state === 'drive' ? this.G.cart : this.G.me;
  }
  get score() {
    const r = this.G.round;
    return r ? r.me.reduce((a, b) => a + b, 0) - this.G.course.holes.slice(0, r.me.length).reduce((a, q) => a + q.par, 0) : 0;
  }
  // who you are, as far as everybody else needs to know
  card() {
    const G = this.G, C = G.career, { back, ...look } = C.look || {}, me = this.here || { x: 0, z: 0, yaw: 0 };
    return { n: G.net.me ? G.net.me.name : '', L: look, c: { ...(C.g.cart ? C.g.cart.on : {}) }, o: C.skin[0], mk: G.markerOf(), h: C.handicap, dg: Pup.card(C.d.dog), i: G.round ? G.round.i : 0, t: this.score, x: r2(me.x), z: r2(me.z), y: r2(me.yaw), m: G.state === 'drive' ? 'd' : 'w', v: 0 };
  }

  // ---------- hearing ----------
  hear(m) {
    const G = this.G;
    if (this.shut || !m || typeof m.s !== 'string' || !/^\w{4,8}$/.test(m.s) || m.s === this.id) return;
    let p = this.F.get(m.s);
    if (m.k === 'bye') return void (p && this.left(p));
    if (m.k === 'hi' || m.k === 'me') {
      if (!p) {
        if (this.F.size >= 30) return;
        this.F.set(m.s, (p = { id: m.s, x: 0, z: 0, y: 0, m: 'w', v: 0, i: 0, t: 0 }));
      }
      Object.assign(p, { name: called(m.n), look: neat(m.L), cart: neat(m.c), orb: typeof m.o === 'string' && PLAIN.test(m.o) ? m.o : null, mk: typeof m.mk === 'string' ? m.mk : null, hcp: Number.isFinite(m.h) ? num(m.h, -20, 60) : null, dg: dogOf(m.dg) });
      this.where(p, m);
      if (m.k === 'hi' && !this.reply) this.reply = setTimeout(() => { this.reply = 0; this.say({ k: 'me', ...this.card() }); }, 150 + Math.random() * 1100);
      if (m.k === 'me' && this.F.size >= FULL && this.t - this.upAt < 3 && this.n < 6) this.full = true;
      return;
    }
    if (!p) {
      // somebody we never got a proper look at
      if (this.t - (this.asked || -9) > 4) {
        this.asked = this.t;
        this.say({ k: 'hi', ...this.card() });
      }
      return;
    }
    p.heard = this.t;
    const M = p.mate && p.mate.live ? p.mate : null;
    if (m.k === 'p') this.where(p, m);
    else if (m.k === 'e') M && M.far() < 90 && this.often(p, 'e', 0.6) && G.showFace(p.name, m.e | 0, M);
    else if (m.k === 'mv') M && this.often(p, 'mv', 1.2) && M.do(String(m.m));
    else if (m.k === 'bk') M && this.often(p, 'bk', 1) && heard(G, M.far());
    else if (m.k === 'q') M && M.far() < 90 && this.often(p, 'q', 1) && G.sfx.horn(M.cart && M.cart.skin.on.horn);
    else if (m.k === 's') M && this.shotOf(p, M, m);
    else if (m.k === 'k') M && M.q && p.shot === m.id && M.q.spins.length < 40 && M.q.spins.push([m.t | 0, num(m.b, -9, 9), num(m.v, -9, 9)]);
    else if (m.k === 'r') {
      p.rest = m;
      p.ball = { x: num(m.x, -2e3, 2e3), z: num(m.z, -2e3, 2e3) };
      if (M && !M.sim && M.mode !== 'swing') M.lay(p.ball.x, p.ball.z);
    } else if (m.k === 'h') this.holed(p, m, M);
    else if (m.to === this.id) this.asks(p, m);
  }
  often(p, k, s) {
    const a = p.at || (p.at = {});
    if (this.t - (a[k] ?? -99) < s) return false;
    a[k] = this.t;
    return true;
  }
  where(p, m) {
    p.heard = this.t;
    Object.assign(p, { x: num(m.x, -2e3, 2e3), z: num(m.z, -2e3, 2e3), y: num(m.y, -99, 99), v: num(m.v, -3, 12), i: num(m.i, 0, 8) | 0, t: num(m.t, -30, 99) | 0, m: String(m.m) });
    const M = p.mate;
    if (!M || !M.live) return;
    if (M.mode === 'swing' && (M.sim || M.q.t < 1.6) && p.m === 'a') return;
    if (p.m === 'd') return M.drive(p.x, p.z, p.y, p.v);
    M.off();
    const d = Math.hypot(p.x - M.x, p.z - M.z);
    if (p.m === 'a' && d < 2.5) return M.mode === 'swing' ? null : M.put(p.x, p.z, p.y);
    if (d > 0.4) M.go(p.x, p.z, () => { M.yaw = p.y; M.stand(); });
  }
  shotOf(p, M, m) {
    const l = m.l, ok = (a) => Array.isArray(a) && a.length === 3 && a.every((v) => Number.isFinite(v) && Math.abs(v) < 2000), c = m.c | 0;
    if (!l || !ok(l.vel) || !ok(l.spin) || Math.hypot(...l.vel) > 130 || c < 0 || c > 13 || !Array.isArray(m.w)) return;
    M.off();
    M.ball = { x: num(m.x, -2e3, 2e3), z: num(m.z, -2e3, 2e3) };
    p.rest = null;
    p.shot = m.id;
    M.hit({ ci: c, aim: num(m.a, -9, 9), top: num(m.t, 0.05, 1.1), l: { putt: !!l.putt, vel: l.vel, spin: l.spin }, id: m.id | 0, w: { x: num(m.w[0], -40, 40), z: num(m.w[1], -40, 40) }, tee: !!m.e, cup: num(m.u, 0.5, 2) || 1, look: 0.12, spins: [] }, (s) => {
      const r = p.rest;
      if (r && r.id === m.id) M.lay(p.ball.x, p.ball.z);
      else if (s.mode === 'rest') M.lay(s.x, s.z);
    });
  }
  holed(p, m, M) {
    const G = this.G, i = num(m.i, 0, 8) | 0, n = num(m.n, 1, 14) | 0, q = G.course.holes[i], u = n - q.par;
    p.t = num(m.t, -30, 99) | 0;
    p.ball = null;
    if (M) {
      M.orb.visible = false;
      if (u < 0) M.joy = 1.9;
    }
    const big = n === 1 ? 'an ace' : u <= -2 ? 'an eagle' : null, name = p.name === 'Guest' ? 'A guest' : p.name;
    if (this.pal === p.id) {
      const P = G.round.pal;
      (P.c || (P.c = {}))[i] = n;
      this.tell(`${name} makes ${big || (u ? (u === -1 ? 'birdie' : n) : 'par')}.${this.both(i)}`);
    } else if (big && this.often(p, 'big', 20)) this.tell(`${name} just made ${big} on ${q.n}!`);
  }
  left(p) {
    if (this.pal === p.id) {
      this.pal = null;
      this.tell(`${p.name} has gone in.`);
    }
    this.drop(p);
  }
  // said when there is a gap
  tell(t) {
    this.news = { t, by: this.t + 14 };
  }

  // ---------- playing along ----------
  // you and somebody else, the same holes, nobody waiting
  asks(p, m) {
    const G = this.G;
    if (m.k === 'no') this.tell(`${p.name} is playing alone today.`);
    else if (m.k === 'yes' && this.want === p.id) this.pair(p);
    else if (m.k === 'ask') {
      if (this.pal || !this.often(p, 'ask', 45)) return void this.say({ k: 'no', to: p.id });
      this.call = { p, by: this.t + 40 };
    }
  }
  pair(p) {
    const G = this.G;
    this.want = null;
    this.pal = p.id;
    G.round.pal = { name: p.name, c: {}, me: {} };
    const g = G.career.g, L = g.pals || (g.pals = {});
    if (p.name !== 'Guest' && (L[p.name] || Object.keys(L).length < 200)) L[p.name] = (L[p.name] || 0) + 1;
    G.career.save();
    G.sfx.lift();
    this.tell(`You and ${p.name === 'Guest' ? 'a guest' : p.name} are playing along together. Three holes or more and it pays.`);
    if (p.mate && p.mate.live) p.mate.hi = 2.4;
    this.look_ = 9;
  }
  ask(p) {
    this.want = p.id;
    this.say({ k: 'ask', to: p.id });
    this.G.say(`You asked ${p.name === 'Guest' ? 'them' : p.name} to play along.`, 2600);
  }
  // how the two of you did on a hole you have both finished
  both(i) {
    const P = this.G.round.pal, a = P && P.me && P.me[i], b = P && P.c && P.c[i];
    return a && b ? ` You had ${a}.` : '';
  }
  get close() {
    let best = null, low = 7;
    this.F.forEach((p) => {
      const M = p.mate;
      if (!M || !M.live || !M.man.root.visible) return;
      const d = Math.hypot(M.x - this.here.x, M.z - this.here.z);
      if (d < low) [low, best] = [d, p];
    });
    return best;
  }
  menu(p) {
    const G = this.G, done = () => { this.open = null; G.unchat(); }, sub = [p.hcp === null ? null : `${shown(p.hcp)} handicap`, `${p.t ? toPar(p.t) : 'even'} on ${G.course.holes[p.i].n}`].filter(Boolean).join(', ');
    this.open = p.id;
    G.unchat();
    G.chat(p.name, sub, [
      !this.pal && p.i === G.round.i ? ['Play along', () => { done(); this.ask(p); }, 'yes'] : null,
      ['Wave', () => { done(); G.react(0); }],
      G.career.muni.ch === 1 && G.story && !G.career.muni.sig[`@${p.name}`] ? ['Sign the petition?', () => { done(); G.story.sign(`@${p.name}`, p.name); }] : ['Show a move', () => { done(); G.act(G.moveFor('make')); }],
      ['See you out there', done, 'no'],
    ].filter(Boolean), 'penny');
  }

  // ---------- telling everybody else ----------
  tick(dt) {
    const G = this.G, st = G.state, L = this.line;
    this.t += dt;
    if (this.shut || !G.round) return;
    if (!L.on && L.tries > 5) return this.dispose(); // no signal out here
    if (this.full) return this.join(this.n + 1);
    this.F.forEach((p) => {
      if (this.t - p.heard > GONE) this.left(p);
      else if (p.mate) {
        this.space(p.mate);
        p.mate.step(dt);
      }
      tagAlong(G, p, dt);
    });
    if ((this.look_ += dt) > 0.7) this.look();
    this.talk();
    if (!this.F.size) return; // nobody to tell
    this.sent += dt;
    const drive = st === 'drive', q = drive ? G.cart : G.me, m = drive ? 'd' : ['aim', 'back', 'down', 'fly', 'done'].includes(st) ? 'a' : 'w', was = this.was || {}, gap = this.near < 160 ? (drive ? 0.7 : 1) : 4;
    if (q && this.sent > gap && (was.m !== m || Math.hypot(q.x - was.x, q.z - was.z) > (drive ? 0.8 : 0.5) || (drive && Math.abs(q.v) < 0.1 && was.v) || this.sent > 16)) {
      this.sent = 0;
      this.was = { x: q.x, z: q.z, m, v: drive ? r2(q.v) : 0 };
      this.say({ k: 'p', x: r2(q.x), z: r2(q.z), y: r2(q.yaw), m, v: this.was.v, i: G.round.i, t: this.score });
    }
  }
  // everybody starts from the same spot on the tee. Nobody stands inside you, and no cart is parked inside yours
  space(M) {
    const G = this.G, me = this.here, K = G.cart;
    if (!M.live || !me) return;
    if (['stand', 'walk'].includes(M.mode) && G.state !== 'drive') {
      const dx = M.x - me.x, dz = M.z - me.z, d = Math.hypot(dx, dz);
      if (d < 1.6) {
        // off to a side, never between you and what you are looking at, and not in somebody's cart
        const a = G.camYaw || 0, was = dx * Math.cos(a) - dz * Math.sin(a) > 0.02 ? 1 : -1, w = 1.62 + M.seat * 0.12, spot = (s) => ({ x: me.x + Math.cos(a) * w * s + Math.sin(a) * 0.35, z: me.z - Math.sin(a) * w * s + Math.cos(a) * 0.35 });
        const ok = (q) => G.course.dist(q.x, q.z, 3) > 0.5 && Math.hypot(q.x - K.x, q.z - K.z) > 1.9 && !(M.cart && M.cart.g.visible && Math.hypot(q.x - M.cart.x, q.z - M.cart.z) < 1.9);
        const q = [spot(was), spot(-was), { x: me.x + Math.sin(a) * 2.4 + Math.cos(a) * 0.9, z: me.z + Math.cos(a) * 2.4 - Math.sin(a) * 0.9 }].find(ok);
        if (q) {
          [M.x, M.z] = [q.x, q.z];
          if (M.mode === 'stand') M.stand();
        }
      }
    }
    const k = M.cart;
    if (k && k.g.visible && M.mode !== 'drive') {
      const d = Math.hypot(k.x - K.x, k.z - K.z);
      if (d < 2.4) k.place(K.x + Math.cos(K.yaw) * 2.7 * (M.seat % 2 ? 1 : -1), K.z - Math.sin(K.yaw) * 2.7 * (M.seat % 2 ? 1 : -1), K.yaw);
    }
  }
  // the few nearest you get a body. The rest are just out there somewhere
  look() {
    const G = this.G, me = this.here, max = (G.world.quality > 0.6 ? 3 : 2) - (G.crew ? 1 : 0);
    this.look_ = 0;
    this.near = 1e9;
    if (!me) return;
    const L = [...this.F.values()];
    L.forEach((p) => { p.d = Math.hypot(p.x - me.x, p.z - me.z) - (this.pal === p.id ? 500 : 0) - (p.mate ? 25 : 0); this.near = Math.min(this.near, Math.hypot(p.x - me.x, p.z - me.z)); });
    L.sort((a, b) => a.d - b.d);
    L.forEach((p, n) => {
      const d = p.mate ? FAR : NEAR;
      if (n >= max || p.d > d) {
        if (p.mate) p.mate.dispose();
        p.mate = null;
      } else if (!p.mate && p.look) this.body(p, n);
      if (p.mate) p.mate.near = this.pal === p.id ? 320 : 90;
    });
    const on = !!this.close || (this.pal && this.F.has(this.pal));
    if (on !== this.emo) {
      this.emo = on;
      G.reactBar();
    }
    // somebody else is standing on the first tee on their own too
    if (!this.paired && !this.pal && G.round.i === 0 && !G.round.me.length && G.strokes === 0 && this.t > 7) {
      const p = L.find((q) => q.i === 0 && q.mate && q.mate.live && q.id > this.id && Math.hypot(q.x - G.hole.tee[0], q.z - G.hole.tee[1]) < 30);
      if (p) {
        this.paired = true;
        this.offer = { p, by: this.t + 25 };
      }
    }
  }
  body(p, n) {
    const G = this.G, used = [...this.F.values()].map((q) => q.color), color = BALLS.slice(1).find((c) => !used.includes(c)) || BALLS[1 + (n % 3)], M = (p.mate = new Mate(G, { name: p.name, look: { sex: 'male', ...p.look }, cart: p.cart || {}, orb: p.orb, mk: p.mk, seat: 1 + (n % 3), color }));
    p.color = color;
    M.load().then(() => {
      if (!M.live) return;
      M.put(p.x, p.z, p.y);
      if (p.m === 'd') M.drive(p.x, p.z, p.y, p.v);
      else if (M.cart) {
        M.cart.place(p.x + 3, p.z + 2, p.y);
        M.cart.g.visible = G.course.surfaceAt(p.x + 3, p.z + 2) !== S.GREEN && G.course.dist(p.x + 3, p.z + 2, 3) > 2;
      }
      if (p.ball) M.lay(p.ball.x, p.ball.z);
    }).catch(() => {
      // clothes from a newer game than this one
      M.dispose();
      if (p.mate === M) p.mate = null;
      p.look = null;
    });
  }
  // anything waiting to be said, once it is quiet
  talk() {
    const G = this.G, calm = ['walk', 'drive'].includes(G.state) && !G.callOn && !G.asking && !G.sfx.talking && G.t > (G.sayEnd || 0) + 0.4, free = calm && !(G.penny && G.penny.open) && !this.open && document.querySelector('#call').hidden;
    if (this.open && this.open !== 'ask' && (!['walk', 'drive'].includes(G.state) || (this.close || {}).id !== this.open)) {
      this.open = null;
      G.unchat();
    }
    const q = this.offer || this.call;
    if (q && this.t > q.by) this.offer = this.call = null;
    else if (q && free && this.F.has(q.p.id) && !this.pal) {
      const p = q.p, mine = !!this.offer, end = () => { this.open = null; G.unchat(); };
      this.offer = this.call = null;
      this.open = 'ask';
      this.openBy = this.t + 20;
      G.sfx.tick();
      G.chat(p.name, mine ? 'is going out alone too' : 'wants to play along', [[mine ? 'Play along' : 'Sure', () => { end(); if (mine) return this.ask(p); this.say({ k: 'yes', to: p.id }); this.pair(p); }, 'yes'], ['Not today', () => { end(); if (!mine) this.say({ k: 'no', to: p.id }); }]]);
    }
    if (this.open === 'ask' && this.t > this.openBy) {
      this.open = null;
      G.unchat();
    }
    if (!calm) return;
    if (this.news) {
      const n = this.news;
      this.news = null;
      if (this.t < n.by) G.say(n.t, 3600);
    } else if (!this.told && this.F.size && this.t > 9 && this.t - this.upAt > 2) {
      this.told = true;
      const L = [...this.F.values()].slice(0, 3).map((p) => `${p.name === 'Guest' ? 'a guest' : p.name} on ${G.course.holes[p.i].n}`), more = this.F.size - L.length;
      G.say(`Out here with you: ${L.join(', ')}${more > 0 ? `, and ${more} more` : ''}.`, 4200);
    }
  }
  shot(o) {
    this.lastId = o.id;
    if (this.F.size && this.near < 420) this.say({ k: 's', c: o.ci, a: r4(o.aim), t: r2(o.top), l: { putt: o.l.putt, vel: o.l.vel.map(r4), spin: o.l.spin.map(r4) }, id: o.id, w: [r4(o.w.x), r4(o.w.z)], e: o.tee ? 1 : 0, u: r4(o.cup), x: r4(o.from.x), z: r4(o.from.z) });
  }
  spin(t, b, v) {
    if (this.near < 420) this.say({ k: 'k', id: this.lastId, t, b, v });
  }
  rest(x, z) {
    if (this.F.size) this.say({ k: 'r', id: this.lastId, x: r2(x), z: r2(z) });
  }
  holedOut(n) {
    const G = this.G, i = G.round.i, P = G.round.pal;
    if (this.F.size) this.say({ k: 'h', i, n, t: this.score });
    if (P && this.pal) {
      (P.me || (P.me = {}))[i] = n;
      if (P.c && P.c[i]) this.tell(`You ${n}, ${P.name === 'Guest' ? 'your guest' : P.name} ${P.c[i]}.`);
    }
  }
}
// holes you both finished, and what good company is worth
export const together = (r) => (r && r.pal ? Object.keys(r.pal.me || {}).filter((i) => (r.pal.c || {})[i]).length : 0);
