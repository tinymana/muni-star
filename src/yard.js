// Who is on the practice green. Everybody at this course who came to putt shares it, live, and a couple of the regulars are always about.
// Go up to somebody and you can putt them for a dollar: one putt each from the same spot, closest wins, both in and you go again from farther back.
import { Town } from './town.js';
import { Mate, BALLS } from './mates.js';
import { S } from './course.js';
import { CLUBS, manyCups } from './physics.js';
import { think, localsOf, markFor, TALK } from './locals.js';
import { THEIRS } from './markers.js';
import { short } from './crew.js';
import { shown } from './history.js';
import { FLAGS, ft } from './practice.js';
import { LITE, clamp } from './util.js';

const inch = (m) => { const n = Math.max(1, Math.round(m / 0.0254)); return `${Math.floor(n / 12)}\u2032 ${n % 12}\u2033`; };
const DEAD = { on: false, tries: 0, say: () => false, close: () => {} }, TOP = 64, TURN = 45; // the most anybody plays for, and seconds before you have to hit it
const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), r3 = (v) => Math.round(v * 1000) / 1000, bucks = (n) => (n === 1 ? 'a dollar' : `$${n}`);

export class Yard extends Town {
  constructor(G, cups) {
    super(G);
    this.yard = true;
    this.cups = cups;
    this.N = []; // regulars
    this.said = {};
    this.runs = {};
    G.sfx.people(G.course.id);
  }
  get where_() {
    return 'green';
  }
  join(n) {
    const C = this.G.career;
    if (C.d.town === 0 || LITE || navigator.onLine === false) this.line = DEAD;
    else super.join(n);
  }
  cut() {
    this.line.close();
    this.line = DEAD;
    this.F.forEach((p) => this.drop(p));
  }
  get bodies() {
    return this.G.world.quality > 0.6 ? 5 : 3;
  }
  // tell the clubhouse you are here, once a minute
  sign(on) {
    const N = this.G.net;
    if (N.me && (on ? this.line !== DEAD : this.signed)) N.mine('green', { p_course: this.G.course.id, p_on: on }, { tries: 1 }).catch(() => {});
    this.signed = on;
    this.signAt = this.t + 60;
  }
  dispose() {
    if (this.signed) this.sign(false);
    this.duel = null;
    super.dispose();
    this.N.forEach((p) => p.mate.dispose());
    this.N = [];
  }
  each(fn) {
    this.F.forEach((p) => p.mate && p.mate.live && fn(p));
    this.N.forEach((p) => p.mate.live && fn(p));
  }
  // whoever you are standing in front of
  get close() {
    const me = this.G.me;
    let best = null, low = 2.9;
    this.each((p) => {
      const M = p.mate, dx = M.x - me.x, dz = M.z - me.z, d = hyp(dx, dz);
      if (M.man.root.visible && d < low && (d < 1.3 || Math.abs(wrap(Math.atan2(dx, dz) - me.yaw)) < 1.25)) [low, best] = [d, p];
    });
    return best;
  }
  taken(b) {
    let on = false;
    this.each((p) => (on = on || hyp(p.mate.x - b.x, p.mate.z - b.z) < 1.7));
    return on;
  }
  // the green as one of their balls sees it
  world(cup) {
    const G = this.G, c = Object.create(G.course, { pin: { value: cup } });
    return { course: c, hole: G.hole, moonK: G.moonK, windVec: () => ({ x: 0, z: 0 }) };
  }
  // somewhere on the green, that far from that hole, with nothing in the way
  spot(cup, want, free) {
    const c = this.G.course;
    let best = null, low = 1e9;
    for (let n = 0; n < 260; n++) {
      const a = Math.random() * 6.283, r = want * (0.85 + Math.random() * 0.3), x = cup.x + Math.sin(a) * r, z = cup.z + Math.cos(a) * r, g = c.dist(x, z, 1);
      const bad = (g > -1 ? 6 + g : 0) + this.cups.reduce((q, p) => { if (p === cup) return q; const t = clamp(((p.x - x) * (cup.x - x) + (p.z - z) * (cup.z - z)) / (r * r), 0, 1); return q + (hyp(x + (cup.x - x) * t - p.x, z + (cup.z - z) * t - p.z) < 0.45 ? 3 : 0); }, 0) + (free && this.taken({ x, z }) ? 4 : 0);
      if (bad < low) [low, best] = [bad, { x, z }];
      if (!bad) break;
    }
    return best;
  }

  // ---------- the regulars ----------
  fill() {
    const G = this.G, L = localsOf(G.course.id), want = clamp(this.bodies - this.F.size, 0, 2), hour = Math.floor(Date.now() / 36e5);
    while (this.N.length > want) {
      const p = this.N.at(-1);
      if (this.duel && this.duel.p === p) break;
      p.mate.dispose();
      this.N.pop();
    }
    for (let i = 0; this.N.length < want && i < L.length; i++) {
      const w = L[(hour + i) % L.length], n = this.N.length;
      if (this.N.some((p) => p.w.id === w.id)) continue;
      const M = new Mate(G, { name: short(w.name), look: w.look, seat: n + 1, color: BALLS[n + 1], mark: markFor(w), mk: THEIRS[w.id], near: 13 }), p = { npc: true, id: w.id, w, name: short(w.name), hcp: w.hcp, mate: M, t: 1 + n * 2.5 };
      this.N.push(p);
      const b = this.spot(this.cups[(1 + n * 2) % this.cups.length], 3, true);
      M.x = b.x;
      M.z = b.z;
      M.load().then(() => M.live && M.put(b.x, b.z, Math.random() * 6)).catch(() => {});
    }
  }
  // putt, look at it, putt it again or wander over to another hole
  idle(p, dt) {
    const G = this.G, M = p.mate, me = G.me, d = hyp(M.x - me.x, M.z - me.z);
    if (!M.live) return;
    if (M.mode === 'stand' && d < 3.4 && ['walk', 'aim'].includes(G.state) && this.t > 1.5) {
      // somebody has come over
      if (G.state === 'walk') {
        M.yaw += wrap(Math.atan2(me.x - M.x, me.z - M.z) - M.yaw) * (1 - Math.exp(-5 * dt));
        M.stand();
        if (!p.met) p.met = 1, (M.hi = 2.4);
        p.t = Math.max(p.t, 2.2);
      }
    }
    if (M.mode !== 'stand' || M.sim || (this.duel && this.duel.p === p) || this.open === p.id) return;
    if ((p.t -= dt) > 0) return;
    if (p.left > 0 && p.b) return this.roll(p);
    p.left = 2 + Math.floor(Math.random() * 3);
    p.cup = this.cups[Math.floor(Math.random() * this.cups.length)];
    p.b = this.spot(p.cup, 1.6 + Math.random() * 5.5, true);
    M.orb.visible = false;
    const a = Math.atan2(p.cup.x - p.b.x, p.cup.z - p.b.z), s = M.man.side;
    M.go(p.b.x + Math.cos(a) * 0.7 * s, p.b.z - Math.sin(a) * 0.7 * s, () => { M.yaw = a - 1.2 * s; M.stand(); p.t = 0.7; });
    p.t = 1e9;
    setTimeout(() => p.t > 1e8 && (p.t = 1), 14000);
  }
  roll(p, done) {
    const G = this.G, M = p.mate, b = p.b;
    p.left--;
    p.t = 1e9;
    M.ball = { ...b };
    this.id2 = (this.id2 || 0) + 1;
    const q = think(this.world(p.cup), p.w, b, false);
    M.hit({ ...q, id: 700 + this.id2, look: done ? 1.5 : 0.9, hush: done ? 1 : 0.6 }, (s) => {
      const d = hyp(s.x - p.cup.x, s.z - p.cup.z), in_ = s.mode === 'holed';
      if (done) return done(in_ && d < 0.2 ? 0 : Math.max(0.03, d));
      p.t = 1.6 + Math.random() * 2.2;
      if (in_ && hyp(b.x - p.cup.x, b.z - p.cup.z) > 3.4) M.joy = 1.7;
    });
    if (!M.live) p.t = 2;
  }
  // out loud, once each per visit
  speak(p, k) {
    const G = this.G, id = `${p.id}_${k}`, t = p.npc && TALK[p.w.id] && TALK[p.w.id][k];
    if (!t || this.said[id] || G.sfx.talking) return false;
    this.said[id] = 1;
    G.sfx.local(p.w.id, k, 1);
    G.say(`${p.name}: ${t}`, 1500 + t.length * 60);
    return true;
  }
  near_(r) {
    let best = null, low = r;
    this.N.forEach((p) => { const d = hyp(p.mate.x - this.G.me.x, p.mate.z - this.G.me.z); if (p.mate.live && d < low) [low, best] = [d, p]; });
    return best;
  }
  // you holed one from a way off
  saw(L) {
    const p = L > 4 && this.near_(9);
    if (p) setTimeout(() => this.G.town === this && this.speak(p, 'you'), 900);
  }
  back(i) {
    const p = this.near_(9);
    if (p) this.G.replyTo(i, p);
  }

  // ---------- talking to people ----------
  menu(p) {
    const G = this.G, C = G.career, done = () => { this.open = null; G.unchat(); }, run = this.runs[p.id] || 0, n = this.next(p), sub = [Number.isFinite(p.hcp) ? `${shown(p.hcp)} handicap` : null, run ? (run > 0 ? `you are up $${run}` : `you are down $${-run}`) : null].filter(Boolean).join(', ');
    if (p.npc) this.speak(p, 'hi');
    this.open = p.id;
    G.unchat();
    G.chat(p.npc ? p.w.name : p.name, sub, [
      C.g.money >= n ? [run ? `Double or nothing, $${n}` : 'Putt for a dollar', () => { done(); this.ask(p, n); }, 'yes'] : null,
      p.npc ? ['Play nine for real money', () => { done(); G.leaveGreen(() => G.menus.wager(p.w)); }] : G.net.me && p.name !== 'Guest' ? ['Play nine together', () => { done(); this.want = p.id; this.wantBy = this.t + 40; this.say({ k: 'nine', to: p.id }); G.say(`You asked ${p.name} to play nine.`, 2600); }] : null,
      p.npc || p.name === 'Guest' ? null : ['Their locker', () => { done(); G.lookIn(p.name, null, (t) => G.say(t, 2600)); }],
      p.npc ? null : ['Wave', () => { done(); G.react(0); }],
      ['See you around', done, 'no'],
    ].filter(Boolean), 'penny');
  }
  // what the next one is for: a dollar, or whatever one of you is down
  next(p) {
    return clamp(Math.abs(this.runs[p.id] || 0), 1, TOP);
  }
  who(p) {
    return p.name === 'Guest' ? 'The guest' : p.name;
  }
  ask(p, n) {
    if (p.npc) return this.start(p, n, true);
    this.bet = { p: p.id, n, by: this.t + 40 };
    this.say({ k: 'bet', to: p.id, n });
    this.G.say(`You asked ${p.name === 'Guest' ? 'them' : p.name} to putt for ${bucks(n)}.`, 2600);
  }
  asks(p, m) {
    const G = this.G, D = this.duel, n = clamp(m.n | 0, 1, TOP);
    if (m.k === 'bet') {
      if ((D && !D.over) || !this.often(p, 'bet', 6)) return void this.say({ k: 'no', to: p.id });
      this.call = { p, n, by: this.t + 35 };
    } else if (m.k === 'nine') {
      if ((D && !D.over) || !G.net.me || !this.often(p, 'nine', 20)) return void this.say({ k: 'no', to: p.id });
      this.call = { p, by: this.t + 35 };
    } else if (m.k === 'no') {
      if ((this.bet && this.bet.p === p.id) || this.want === p.id) this.tell(`${this.who(p)} would rather just putt.`);
      this.bet = this.want = null;
    } else if (m.k === 'on' && this.bet && this.bet.p === p.id && this.t < this.bet.by) {
      const b = this.bet;
      this.bet = null;
      this.start(p, b.n, true);
    } else if (m.k === 'come' && this.want === p.id && this.t < this.wantBy) this.nine(p);
    else if (m.k === 'code' && this.wait === p.id && /^[A-Z0-9]{3,6}$/.test(m.c)) {
      this.wait = null;
      G.leaveGreen(() => G.menus.friends(m.c));
    } else if (D && D.p === p) D.hear(m);
  }
  // off to the first tee, the two of you
  async nine(p) {
    const G = this.G, M = G.menus;
    this.want = null;
    G.say('Getting the two of you a tee time.', 3000);
    const v = await G.net.mine('group_new', { p_course: G.course.id, p_mode: 'stroke', p_setup: G.day({ ...G.sky }, G.course.id), p_kit: M.kit() }).catch(() => null);
    if (G.town !== this) return;
    if (!v || !v.code) return void G.say('No tee time just now. Try again in a minute.', 3200);
    this.say({ k: 'code', to: p.id, c: v.code });
    setTimeout(() => G.town === this && G.leaveGreen(() => M.seat(v)), 250);
  }
  start(p, n, lead) {
    const G = this.G;
    if (!p.mate || !p.mate.live || G.career.g.money < n) return;
    this.open = this.call = null;
    G.unchat();
    if (G.state === 'aim') G.stepAway();
    this.duel = new Duel(this, p, n, lead);
  }

  // ---------- every frame ----------
  tick(dt) {
    if (this.shut) return;
    super.tick(dt);
    if (this.shut) return;
    this.N.forEach((p) => {
      this.idle(p, dt);
      this.space(p.mate);
      p.mate.step(dt);
    });
    if (this.duel) this.duel.tick(dt);
    if (this.t > (this.signAt || 1)) this.sign(true);
  }
  look() {
    super.look();
    if (this.t > 0.3) this.fill();
    // a few names is company. All of them at once is a crowd
    const on = this.N.some((p) => p.mate.live && hyp(p.mate.x - this.G.me.x, p.mate.z - this.G.me.z) < 12) || [...this.F.values()].some((p) => p.mate && p.mate.live);
    if (on !== this.emo) {
      this.emo = on;
      this.G.reactBar();
    }
  }
  talk() {
    const G = this.G, st = G.state, call = document.querySelector('#call');
    if (this.open && !['ask', 'dbl'].includes(this.open) && (st !== 'walk' || (this.close || {}).id !== this.open)) {
      this.open = null;
      G.unchat();
    }
    if (['ask', 'dbl'].includes(this.open) && this.t > this.openBy) {
      this.open = null;
      G.unchat();
    }
    const quiet = ['walk', 'aim'].includes(st) && !this.open && call.hidden && (!this.duel || this.duel.over) && !(st === 'aim' && G.sw.pull > 0.05), q = this.call;
    if (q && (this.t > q.by || !this.F.has(q.p.id))) this.call = null;
    else if (q && quiet) {
      const p = q.p, end = () => { this.open = null; G.unchat(); }, broke = q.n && G.career.g.money < q.n;
      this.call = null;
      this.open = 'ask';
      this.openBy = this.t + 25;
      G.sfx.tick();
      if (broke) {
        end();
        this.say({ k: 'no', to: p.id });
      } else if (q.n) G.chat(p.name, (this.runs[p.id] || 0) > 0 ? `wants it back. Double or nothing, $${q.n}` : q.n > 1 ? `Double or nothing, $${q.n}` : 'wants to putt you for a dollar', [['You\u2019re on', () => { end(); this.say({ k: 'on', to: p.id }); this.start(p, q.n, false); }, 'yes'], ['Not now', () => { end(); this.say({ k: 'no', to: p.id }); }]], 'penny');
      else G.chat(p.name, 'wants to play nine with you', [['Let\u2019s go', () => { end(); this.wait = p.id; this.say({ k: 'come', to: p.id }); G.say('Getting the two of you a tee time.', 3000); }, 'yes'], ['Not now', () => { end(); this.say({ k: 'no', to: p.id }); }]], 'penny');
    }
    if (!quiet || G.sfx.talking || G.t < (G.sayEnd || 0) + 0.4) return;
    if (this.news) {
      const n = this.news;
      this.news = null;
      if (this.t < n.by) G.say(n.t, 3600);
    } else if (!this.told && this.t > 1.4) {
      const L = [...this.F.values()].filter((p) => p.mate).slice(0, 3).map((p) => (p.name === 'Guest' ? 'a guest' : p.name));
      if (!L.length && this.t < 3) return;
      this.told = true;
      if (L.length) G.say(`${L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L.at(-1)} are` : `${L[0][0].toUpperCase()}${L[0].slice(1)} is`} out here too.`, 3600);
      else G.hint('yard', 'Putt from anywhere. Or walk up to somebody and putt them for a dollar.', 6000, () => G.mode === 'green' && G.state === 'walk');
    }
  }
  // the other one packed up
  left(p) {
    if (this.duel && this.duel.p === p && !this.duel.over) this.duel.pay(true, `${this.who(p)} walked off.`);
    this.drop(p);
  }
}

// One putt each. Whoever asked goes first, then you take turns going first.
class Duel {
  constructor(Y, p, n, lead) {
    Object.assign(this, { Y, G: Y.G, p, stake: n, lead, r: 0, t: 0 });
    Y.G.sfx.lift();
    if (lead) this.set();
  }
  to(m) {
    if (!this.p.npc) this.Y.say({ to: this.p.id, r: this.r, ...m });
  }
  // the next spot, farther out each time
  set() {
    const Y = this.Y, k = Math.floor(Math.random() * Y.cups.length), b = Y.spot(Y.cups[k], 2.4 + this.r * 1.9 + Math.random() * 1.4, true);
    this.r++;
    this.to({ k: 'set', c: k, x: r3(b.x), z: r3(b.z) });
    this.go(k, { x: r3(b.x), z: r3(b.z) });
  }
  go(k, b) {
    const G = this.G;
    Object.assign(this, { cup: this.Y.cups[k], b, a: null, them: null, wait: 0 });
    G.aimAt(k);
    this.L = hyp(this.cup.x - b.x, this.cup.z - b.z);
    const first = this.lead === (this.r % 2 === 1);
    G.say(`${ft(this.L)[0].toUpperCase()}${ft(this.L).slice(1)}, to the ${FLAGS[k][0]} flag. ${first ? 'You go first.' : `${this.Y.who(this.p)} goes first.`}`, 3400);
    this.turn(first, 1.5);
  }
  turn(mine, wait) {
    this.up = { mine, in: wait };
    this.wait = 0;
    if (!mine) this.aside();
  }
  // stand where you can see it, out of the way
  aside() {
    const G = this.G, c = G.course, b = this.b, a = Math.atan2(this.cup.x - b.x, this.cup.z - b.z), s = this.p.mate && this.p.mate.man ? -this.p.mate.man.side : 1;
    if (G.state === 'aim') G.stepAway();
    const at = [s, -s].map((k) => ({ x: b.x - Math.cos(a) * 1.5 * k - Math.sin(a) * 1.9, z: b.z + Math.sin(a) * 1.5 * k - Math.cos(a) * 1.9 })).find((q) => c.dist(q.x, q.z, 3) > 1 && c.dist(q.x, q.z, 2) > 0.4 && !c.treesNear(q.x, q.z).some((t) => hyp(t.x - q.x, t.z - q.z) < 1)) || { x: b.x - Math.sin(a) * 2.6, z: b.z - Math.cos(a) * 2.6 };
    G.me = { ...at, yaw: a };
    G.stand();
    G.camYaw = a;
    G.orbit = G.tilt = 0;
    G.snap = true;
  }
  tick(dt) {
    const G = this.G, p = this.p, u = this.up;
    this.t += dt;
    if (this.over) {
      if ((this.end -= dt) < 0) this.close();
      return;
    }
    if (u && (u.in -= dt) < 0) {
      this.up = null;
      this.mine = u.mine;
      this.wait = 0;
      if (u.mine) {
        G.aimAt(this.cup.i);
        G.setTo(this.b);
        G.snap = true;
      } else if (p.npc) {
        p.cup = this.cup;
        p.b = this.b;
        p.left = 1;
        if (p.mate.mode === 'walk') p.mate.put(p.mate.x, p.mate.z);
        this.Y.roll(p, (d) => this.theirs(d));
      }
    }
    if (this.next_ && (this.next_ -= dt) < 0) {
      this.next_ = 0;
      this.set();
    }
    // told how it went, but you are still watching it roll
    if (this.got != null) {
      const M = p.mate;
      if (!M || !M.live || !(M.sim || (M.mode === 'swing' && !M.q.off))) {
        const d = this.got;
        this.got = null;
        return this.theirs(d);
      }
    }
    if (u || this.next_) return;
    this.wait += dt;
    if (this.mine && G.state === 'aim' && this.wait > TURN) this.quit('You took too long.');
    else if (!this.mine && this.wait > TURN + 12) p.npc ? this.theirs(9) : this.pay(true, `${this.Y.who(p)} never hit it.`);
  }
  // yours has stopped
  shot(d, s) {
    const G = this.G;
    this.a = d;
    this.mine = false;
    this.to({ k: 'res', d: r3(d) });
    if (d) G.leaveBall(s);
    else G.sfx.applause(0.25);
    // you have hit it. Pick yourself up and get out of the way
    G.ball = { ...this.b };
    G.strokes = 0;
    G.state = 'aim';
    G.stepAway();
    if (this.them === null) {
      G.say(d ? `${ft(d)[0].toUpperCase()}${ft(d).slice(1)} away.` : 'In.', 2400);
      this.turn(false, 1.1);
    } else this.judge();
  }
  theirs(d) {
    if (this.over || this.them !== null) return;
    this.them = d;
    if (this.a === null) {
      this.G.say(d ? `${this.Y.who(this.p)}: ${ft(d)}. Beat that.` : `${this.Y.who(this.p)} made it.`, 2600);
      this.turn(true, 1.7);
    } else this.judge();
  }
  hear(m) {
    if (this.over) return;
    if (m.k === 'quit') return this.pay(true, `${this.Y.who(this.p)} gives it to you.`);
    if (m.k === 'set' && !this.lead && (m.r | 0) === this.r + 1) {
      const k = m.c | 0, c = this.Y.cups[k], x = +m.x, z = +m.z;
      if (!c || !(hyp(c.x - x, c.z - z) < 40)) return;
      this.r++;
      return this.go(k, { x, z });
    }
    if (m.k === 'res' && (m.r | 0) === this.r && Number.isFinite(+m.d)) this.got = clamp(+m.d, 0, 60);
  }
  judge() {
    const G = this.G, { a, them: b } = this, both = !a && !b, name = this.Y.who(this.p), near = a && b && ft(a) === ft(b), out = (d) => (!d ? 'in' : near && d > 0.31 ? inch(d) : ft(d));
    if (G.state !== 'walk') G.stepAway();
    if (both || Math.abs(a - b) < 0.0254) {
      G.say(both ? 'Both in. Again, from farther back.' : 'Dead even. Again, from farther back.', 2800);
      if (this.lead) this.next_ = 2.6;
      return;
    }
    this.pay(a < b, `You: ${out(a)}. ${name}: ${out(b)}.`);
  }
  quit(t = 'You gave it up.') {
    if (this.over) return;
    this.to({ k: 'quit' });
    if (this.G.state === 'aim') this.G.stepAway();
    this.pay(false, t);
  }
  pay(won, t) {
    if (this.over) return;
    const G = this.G, g = G.career.g, Y = this.Y, p = this.p, y = g.yard || (g.yard = { w: 0, l: 0, up: 0 }), n = won ? this.stake : -Math.min(this.stake, g.money);
    this.over = true;
    this.won = won;
    this.up = null;
    this.end = 2.6;
    if (G.state === 'aim') G.stepAway();
    g.money += n;
    y[won ? 'w' : 'l']++;
    y.up += n;
    Y.runs[p.id] = (Y.runs[p.id] || 0) + n;
    G.career.save();
    G.say(`${t} ${won ? `You win ${bucks(this.stake)}.` : `That is ${bucks(this.stake)}.`}`, 4200);
    if (won) {
      G.sfx.cash();
      G.act(G.moveFor('make'));
    } else {
      G.sfx.groan();
      if (p.mate && p.mate.live) p.mate.joy = 1.9;
    }
    if (p.npc) p.t = 6;
  }
  // whoever is down wants it back
  close() {
    const G = this.G, Y = this.Y, p = this.p, run = Y.runs[p.id] || 0, n = Y.next(p), end = () => { Y.open = null; G.unchat(); };
    Y.duel = null;
    G.drill.balls.forEach((m) => m.removeFromParent());
    G.drill.balls = [];
    if (p.mate && p.mate.live && p.npc) {
      p.mate.orb.visible = false;
      p.left = 0;
      if (!run) return;
      if (!Y.speak(p, this.won ? 'lose' : 'win')) Y.said[`${p.id}_${this.won ? 'lose' : 'win'}`] = 0;
    }
    if (!run || !p.mate || !p.mate.live || G.state !== 'walk' || G.career.g.money < n || Math.abs(run) >= TOP) return;
    if (run > 0 && (!p.npc || Math.random() < 0.35)) return; // they will ask if they want to
    Y.open = 'dbl';
    Y.openBy = Y.t + 20;
    G.chat(p.name, run > 0 ? `is down $${run} and wants it back` : `You are down $${-run}`, [[`Double or nothing, $${n}`, () => { end(); Y.ask(p, n); }, 'yes'], ['That will do', end]], 'penny');
  }
}
