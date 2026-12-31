// Four friends on one course, each on their own phone. Everybody drives, swings and spins for real; this keeps the phones in step.
import { Mate, BALLS } from './mates.js';
import { Line } from './net.js';
import { after } from './locals.js';
import { S } from './course.js';
import { hcpAt } from './history.js';
import { h, $ } from './ui.js';
import { heard } from './unruly.js';
import { dogOf, tagAlong } from './pup.js';
import { toPar, toYards } from './util.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const r2 = (v) => Math.round(v * 100) / 100, r4 = (v) => Math.round(v * 1e5) / 1e5;
export const MODES = {
  stroke: ['Stroke play', 'Your own ball. Low score wins.'],
  skins: ['Skins', 'Best score on a hole takes the pot. Ties carry.'],
  teams: ['Two on two', 'The better ball on each side counts. Needs four.'],
  scramble: ['Scramble', 'One team, one score. Everybody hits, pick the best ball.'],
};

export class Live {
  constructor(G, v) {
    this.G = G;
    this.code = v.code;
    this.mode = v.mode;
    this.me = v.me;
    this.scr = v.mode === 'scramble';
    this.card = [...v.players.find((p) => p.seat === v.me).card];
    this.team = v.players.find((p) => p.seat === v.me).team;
    this.i = this.card.length;
    const host = v.players.find((p) => p.seat === v.host);
    this.dotted = !this.scr && !!(host && host.kit && host.kit.net);
    this.F = v.players.filter((p) => p.seat !== v.me).map((p) => ({ hcp: hcpAt((p.kit || {}).hcp, G.course.id), seat: p.seat, dg: dogOf((p.kit || {}).dg), name: p.name, short: p.name, team: p.team, scores: [...p.card], gone: p.gone, heard: performance.now(), mate: new Mate(G, { name: p.name, look: (p.kit || {}).look, cart: (p.kit || {}).cart || {}, orb: (p.kit || {}).ball, mark: (p.kit || {}).mark, mk: (p.kit || {}).mk, seat: p.seat, color: BALLS[p.seat] }) }));
    this.F.forEach((p) => p.mate.load().then((m) => { if (m.live && G.hole) this.park(p); }));
    this.ver = v.ver;
    this.S = v.live && v.live.i === this.i ? v.live : null;
    this.host = v.host;
    this.line_ = new Line(`muni-${v.chan}`, (m) => this.hear(m), () => {
      this.say({ k: 'hi' });
      this.sent = 0;
    });
    this.poll = setInterval(() => this.sync(), 20000);
    this.picks = {};
    this.skip = new Set();
    this.sent = 0;
  }
  // the locals keep their people in P; the cart code looks for it
  get P() {
    return null;
  }
  get opp() {
    return this.F;
  }
  here(p) {
    return !p.gone && !this.skip.has(p.seat);
  }
  quietFor(p) {
    return (performance.now() - p.heard) / 1000;
  }
  save() {
    return null;
  }
  dispose() {
    clearInterval(this.poll);
    this.line_.close();
    this.F.forEach((p) => { if (p.pet) p.pet.dispose(); p.pet = null; p.mate.dispose(); });
    this.sheet(null);
    if (!this.over) this.G.net.mine('group', { p_code: this.code, p_do: 'leave' }).catch(() => {});
  }
  say(m) {
    this.line_.say({ s: this.me, i: this.i, ...m });
  }

  // ---------- the hole ----------
  hole(i, walkOn) {
    this.i = i;
    this.tallied = false;
    this.quick = false;
    this.waited = 0;
    this.picks = {};
    this.k = 0;
    const s = this.S && this.S.i === i && this.S.k ? this.S : null;
    this.S = null;
    this.F.forEach((p) => {
      p.rest = null;
      if (p.mate.live) p.mate.orb.visible = p.mate.tee.visible = false;
      p.mate.ball = null;
      if (walkOn && p.mate.live) this.park(p);
    });
    if (s) setTimeout(() => this.take(s), 50);
  }
  park(p) {
    const q = this.G.hole, a = Math.atan2(q.cart[0] - q.tee[0], q.cart[1] - q.tee[1]) + (p.seat - 1.5) * 0.5, x = q.tee[0] + Math.sin(a) * 5, z = q.tee[1] + Math.cos(a) * 5;
    p.mate.put(x, z, a + Math.PI);
    if (p.mate.cart) {
      // up ahead and off to the side, never between you and the tee
      const n = this.F.indexOf(p), b = Math.atan2(q.tee[0] - q.cart[0], q.tee[1] - q.cart[1]), o = [3.6, -3.6, 6.2][n];
      p.mate.cart.place(q.cart[0] + Math.sin(b) * 2.2 + Math.cos(b) * o, q.cart[1] + Math.cos(b) * 2.2 - Math.sin(b) * o, b);
      p.mate.cart.g.visible = true;
    }
  }
  // side by side on the tee
  teeAt(q) {
    const c = this.G.course, to = c.target(q, q.tee[0], q.tee[1], 150), a = Math.atan2(to.x - q.tee[0], to.z - q.tee[1]);
    for (const o of [[0, 1.7, -1.7, 3.2][this.me], [0, 0.8, -0.8, 1.4][this.me]]) {
      const x = q.tee[0] - Math.cos(a) * o, z = q.tee[1] + Math.sin(a) * o;
      if (c.surfaceAt(x, z) === S.TEE) return { x, z };
    }
    return { x: q.tee[0], z: q.tee[1] };
  }

  getIn() {}

  // ---------- telling the others ----------
  tick(dt) {
    const G = this.G, st = G.state;
    this.F.forEach((p) => { p.mate.step(dt); tagAlong(this.G, p, dt); });
    this.sent += dt;
    const drive = st === 'drive', q = drive ? G.cart : G.me, m = drive ? 'd' : ['aim', 'back', 'down', 'fly', 'done'].includes(st) ? 'a' : 'w', was = this.was || {};
    if (q && this.sent > 0.5 && (was.m !== m || Math.hypot(q.x - was.x, q.z - was.z) > (drive ? 0.8 : 0.5) || (drive && Math.abs(q.v) < 0.1 && was.v) || this.sent > 12)) {
      this.sent = 0;
      this.was = { x: q.x, z: q.z, m, v: drive ? r2(q.v) : 0 };
      this.say({ k: 'p', x: r2(q.x), z: r2(q.z), y: r2(q.yaw), m, v: this.was.v });
    }
    if (st === 'holed') this.settleUp(dt);
    if (this.scr) this.think(dt);
  }
  shot(o) {
    this.lastId = o.id;
    this.say({ k: 's', c: o.ci, a: r4(o.aim), t: r2(o.top), l: { putt: o.l.putt, vel: o.l.vel.map(r4), spin: o.l.spin.map(r4) }, id: o.id, w: [r4(o.w.x), r4(o.w.z)], e: o.tee ? 1 : 0, u: r4(o.cup), x: r4(o.from.x), z: r4(o.from.z) });
  }
  react(i) {
    this.say({ k: 'e', e: i });
  }
  spin(t, b, s) {
    this.say({ k: 'k', id: this.lastId, t, b, v: s });
  }
  rest(x, z, how) {
    this.say({ k: 'r', id: this.lastId, x: r2(x), z: r2(z), how });
  }
  holedOut(n) {
    this.card = [...this.G.round.me];
    this.say({ k: 'h', n, c: this.card });
    this.post();
  }
  async post(again = 0) {
    try {
      this.view(await this.G.net.mine('group', { p_code: this.code, p_do: 'card', p_arg: this.card }));
    } catch (e) {
      if (again < 6 && !this.over) setTimeout(() => this.post(again + 1), 3000);
    }
  }
  async sync() {
    try {
      this.view(await this.G.net.mine('group', { p_code: this.code }));
    } catch (e) { /* next time */ }
  }
  // the clubhouse copy: scores nobody can lose, and who is still around
  view(v) {
    if (!v || v.err || this.over) return;
    for (const q of v.players) {
      const p = this.F.find((f) => f.seat === q.seat);
      if (!p) continue;
      if (q.card.length > p.scores.length) p.scores = [...q.card];
      if (q.gone && !p.gone && this.G.state !== 'card') this.G.say(`${p.name} has left.`, 3000);
      p.gone = q.gone;
      if (q.ago < 40) p.heard = Math.max(p.heard, performance.now() - q.ago * 1000);
    }
    if (this.scr && v.live && v.ver > this.ver) this.take(v.live);
  }

  // ---------- hearing from them ----------
  hear(m) {
    const p = this.F.find((q) => q.seat === m.s), G = this.G;
    if (!p) return;
    p.heard = performance.now();
    p.gone = false;
    this.skip.delete(p.seat);
    const M = p.mate;
    if (m.k === 'hi') {
      this.sent = 99;
      if (this.was) this.was.m = '';
      if (this.mine) this.say(this.mine);
      return;
    }
    if (m.k === 'bk') return void (M.live && heard(G, M.far()));
    if (m.k === 'q') return void (M.live && M.far() < 90 && G.sfx.horn(M.cart && M.cart.skin.on.horn));
    if (m.k === 'e') {
      // no more than one every half second from anybody
      const now = performance.now();
      if (now - (p.faced || -1e9) < 500) return;
      p.faced = now;
      return void G.showFace(p.name, m.e | 0, M);
    }
    if (m.k === 'mv') {
      const now = performance.now();
      if (now - (p.moved || -1e9) < 1200) return;
      p.moved = now;
      return void M.do(String(m.m));
    }
    if (m.k === 'x') return void this.skip.add(m.who);
    if (m.k === 'c') return void this.take(m.S);
    if (m.k === 'h') {
      if (m.c.length > p.scores.length) p.scores = m.c;
      if (M.live) M.orb.visible = false;
      const par = G.course.holes[m.c.length - 1].par;
      if (!this.scr && m.c.length - 1 === this.i) {
        G.say(`${p.name} ${m.n < par ? `makes ${m.n}. ` : 'is in with '}${m.n < par ? toPar(m.n - par) : m.n}.`, 2600);
        if (m.n < par) M.joy = 1.9;
      }
      return;
    }
    if (m.k === 'b' && this.scr && m.i === this.i) {
      if (m.n === this.k) this.picks[p.seat] = m;
      return;
    }
    if (m.i !== this.i || !M.live) return;
    if (m.k === 'p') this.move(p, m);
    else if (m.k === 's') {
      M.off();
      M.ball = { x: m.x, z: m.z };
      p.rest = null;
      p.id = m.id;
      M.hit({ ci: m.c, aim: m.a, top: m.t, l: m.l, id: m.id, w: { x: m.w[0], z: m.w[1] }, tee: !!m.e, cup: m.u, look: 0.12, spins: [] }, (s) => {
        // where it stopped on their phone is where it stopped
        const r = p.rest;
        if (r && r.id === m.id && r.how === 'rest') M.lay(r.x, r.z);
        else if (s.mode === 'rest') M.lay(s.x, s.z);
      });
    } else if (m.k === 'k' && M.q && p.id === m.id) M.q.spins.push([m.t, m.b, m.v]);
    else if (m.k === 'r') {
      p.rest = m;
      if (!M.sim && p.id === m.id && m.how !== 'holed') M.lay(m.x, m.z);
    }
  }
  move(p, m) {
    const M = p.mate;
    if (M.mode === 'swing' && (M.sim || M.q.t < 1.6) && m.m === 'a') return;
    if (m.m === 'd') return M.drive(m.x, m.z, m.y, m.v);
    M.off();
    const d = Math.hypot(m.x - M.x, m.z - M.z);
    if (m.m === 'a' && d < 2.5) return M.mode === 'swing' ? null : M.put(m.x, m.z, m.y);
    if (d > 0.4) M.go(m.x, m.z, () => { M.yaw = m.y; M.stand(); });
  }

  // ---------- waiting for the group ----------
  missing() {
    return this.F.filter((p) => this.here(p) && p.scores.length <= this.i);
  }
  settleUp(dt) {
    if (this.tallied) return;
    if (this.scr || !this.missing().length) {
      this.tallied = true;
      // anyone who walked in gets the most you can take
      const most = this.G.hole.par * 2 + 2;
      if (this.scr) this.F.forEach((p) => (p.scores = [...this.G.round.me]));
      this.F.forEach((p) => { while (p.scores.length <= this.i) p.scores.push(most); });
      return this.G.tally();
    }
    const w = this.waited;
    this.waited += dt;
    if (Math.floor(w / 5) !== Math.floor(this.waited / 5)) this.sync();
    if (this.waited > 4 && Math.floor((w - 4) / 7) !== Math.floor((this.waited - 4) / 7)) this.G.say(`Waiting on ${this.missing().map((p) => p.name).join(' and ')}.`, 4500);
  }
  ready() {
    return this.tallied;
  }
  star() {
    const p = this.F.find((q) => q.mate.live && (q.mate.sim || q.mate.mode === 'swing') && q.scores.length <= this.i);
    return p ? p.mate : null;
  }
  wait() {
    const L = this.missing();
    return L.length && L.every((p) => this.quietFor(p) > 25) ? `Go on without ${L.map((p) => p.name).join(' and ')}` : null;
  }
  rush() {
    this.missing().forEach((p) => {
      this.skip.add(p.seat);
      this.say({ k: 'x', who: p.seat });
    });
  }

  // ---------- scramble ----------
  // my ball has stopped: show it to the team and wait for the pick
  myBall(s) {
    const G = this.G, [how, x, z, pen] = after(G, G.prev, s);
    this.mine = { k: 'b', n: this.k, x: r2(x), z: r2(z), how, pen, d: r2(Math.hypot(x - G.course.pin.x, z - G.course.pin.z)), lie: how === 'holed' ? 3 : G.course.surfaceAt(x, z) };
    this.picks[this.me] = { ...this.mine, s: this.me };
    this.say(this.mine);
    G.strokes = this.S ? this.S.n : 0;
    if (how !== 'holed') {
      G.ball = { x, z };
      G.teed = true;
      G.putBall(false);
      G.me.yaw = Math.atan2(G.fly.dir.x, G.fly.dir.z);
    } else G.world.ball.visible = false;
    G.found = true;
    G.toWalk();
    G.say(how === 'holed' ? 'In the hole!' : `${this.word(this.mine)}.`, 3000);
  }
  word(b) {
    const w = { [S.GREEN]: 'on the green', [S.FRINGE]: 'on the fringe', [S.FAIRWAY]: 'fairway', [S.SAND]: 'sand', [S.ROUGH]: 'rough', [S.PATH]: 'cart path', [S.TEE]: 'fairway' }[b.lie] || 'rough';
    if (b.how === 'holed') return 'Holed it';
    const far = b.lie === S.GREEN || b.d < 25 ? `${Math.max(1, Math.round(b.d / 0.3048))} feet` : `${Math.round(toYards(b.d))} yards`;
    return b.how === 'water' ? `Wet, ${far} from the drop` : b.how === 'ob' ? 'Out of bounds' : `${far}, ${w}`;
  }
  worth(b) {
    return b.how === 'holed' ? -99 : b.d + (b.pen ? 55 : 0) + ({ [S.GREEN]: -8, [S.FRINGE]: -2, [S.SAND]: 16, [S.ROUGH]: 9 }[b.lie] || 0);
  }
  crowd() {
    return [this.me, ...this.F.filter((p) => this.here(p)).map((p) => p.seat)];
  }
  captain() {
    const c = this.crowd();
    return c.includes(this.host) ? this.host : Math.min(...c);
  }
  nameOf(seat) {
    return seat === this.me ? 'You' : (this.F.find((p) => p.seat === seat) || {}).name;
  }
  // between hitting and picking there is nothing to play
  holding() {
    return this.scr && !!this.picks[this.me];
  }
  think(dt) {
    const G = this.G;
    if (!this.holding() || G.state === 'holed' || G.state === 'card') return void (this.pickT = 0);
    const out = this.crowd().filter((s) => !this.picks[s]), any = Object.values(this.picks);
    // somebody dropped off the call: do not wait all day
    const stuck = out.filter((s) => { const p = this.F.find((q) => q.seat === s); return p && this.quietFor(p) > 40; });
    if (out.length && out.length > stuck.length && !any.some((b) => b.how === 'holed')) {
      this.nag = (this.nag || 0) + dt;
      if (this.nag > 8) {
        this.nag = 0;
        G.say(`Waiting on ${out.map((s) => this.nameOf(s)).join(' and ')}.`, 4000);
      }
      return;
    }
    const best = [...any].sort((a, b) => this.worth(a) - this.worth(b))[0], cap = this.captain() === this.me;
    this.pickT = (this.pickT || 0) + dt;
    if (cap) {
      if (best.how === 'holed' ? this.pickT > 1 : this.pickT > 15) this.choose(best);
      else if (best.how !== 'holed' && this.pickT > 0.6) this.sheet(any, best);
    } else {
      if (this.pickT > 1 && !this.told) G.say(`${this.nameOf(this.captain())} is picking the ball.`, 4000);
      this.told = this.pickT > 1;
      // the captain vanished mid-pick
      if (this.pickT > 24 && this.crowd()[0] !== undefined && Math.min(...this.crowd().filter((s) => s !== this.captain())) === this.me) this.choose(best);
    }
  }
  sheet(list, best) {
    const f = $('#pick');
    if (!list) return void (f.hidden = true);
    if (!f.hidden) return;
    f.replaceChildren(h('h2', {}, 'Which ball?'), ...[...list].sort((a, b) => this.worth(a) - this.worth(b)).map((b) => h('button', { class: `btn${b === best ? ' go' : ''}`, onclick: () => this.choose(b) }, h('b', {}, b.s === this.me ? 'Yours' : this.nameOf(b.s)), h('small', {}, this.word(b)))));
    f.hidden = false;
  }
  choose(b) {
    this.sheet(null);
    const G = this.G, most = G.hole.par * 2 + 2, n = Math.min(most, (this.S ? this.S.n : 0) + 1 + (b.pen || 0)), st = { ver: this.ver + 1, i: this.i, k: this.k + 1, n, x: b.x, z: b.z, by: b.s, how: b.how, done: b.how === 'holed' || n >= most };
    this.say({ k: 'c', S: st });
    this.take(st);
    G.net.mine('group', { p_code: this.code, p_do: 'live', p_arg: st }).then((v) => this.view(v)).catch(() => {});
  }
  // the team plays from here
  take(st) {
    if (st.i !== this.i || st.ver <= this.ver && this.S && this.S.k >= st.k) return;
    const G = this.G, c = G.course;
    this.ver = Math.max(this.ver, st.ver);
    this.S = st;
    this.k = st.k;
    this.picks = {};
    this.mine = null;
    this.told = false;
    this.pickT = 0;
    this.sheet(null);
    this.F.forEach((p) => p.mate.live && (p.mate.orb.visible = false));
    G.strokes = st.n;
    if (st.done) return G.teamHoled(st.n, st.how === 'holed' ? this.nameOf(st.by) : null);
    // a pace apart so you are not standing in each other, except on the green
    let x = st.x, z = st.z;
    if (c.surfaceAt(x, z) !== S.GREEN) {
      const d = Math.hypot(c.pin.x - x, c.pin.z - z) || 1, o = (this.me - 1.5) * 0.9, ax = x - ((c.pin.z - z) / d) * o, az = z + ((c.pin.x - x) / d) * o;
      if (c.surfaceAt(ax, az) === c.surfaceAt(x, z)) [x, z] = [ax, az];
    }
    G.ball = { x, z };
    G.teed = G.found = true;
    if (['aim', 'back'].includes(G.state)) G.toWalk();
    G.putBall(false);
    G.showBall(6);
    G.say(`${st.by === this.me ? 'Playing your ball' : `Playing ${this.nameOf(st.by)}\u2019s ball`}. Shot ${st.n + 1}.`, 3600);
    if (Math.hypot(G.me.x - x, G.me.z - z) < 13 && G.state === 'walk') G.address();
  }

  // ---------- the score ----------
  par(k) {
    return sum(this.G.course.holes.slice(0, k).map((q) => q.par));
  }
  // better ball for each side, hole by hole
  sides() {
    const all = [{ team: this.team, c: this.G.netOf(this.G.round.me, 'me') }, ...this.F.map((p) => ({ team: p.team, c: this.G.netOf(p.scores, p.seat) }))], n = Math.min(...all.map((q) => q.c.length));
    return [0, 1].map((t) => Array.from({ length: n }, (_, i) => Math.min(...all.filter((q) => q.team === t).map((q) => q.c[i]))));
  }
  line() {
    if (this.scr) return 'TEAM';
    if (this.mode === 'teams') {
      const s = this.sides(), n = s[0].length, v = (t) => toPar(sum(s[t]) - this.par(n));
      return `US ${v(this.team)}  THEM ${v(1 - this.team)}`;
    }
    return this.F.filter((p) => !p.gone).map((p) => `${p.name.slice(0, 8).toUpperCase()} ${toPar(sum(this.G.netOf(p.scores, p.seat)) - this.par(p.scores.length))}`).join('  ');
  }
  // the last putt has dropped
  finish(r, k, earn) {
    this.over = true;
    const G = this.G, me = sum(G.netOf(r.me, 'me')), net = r.dots ? ' net' : '', all = [{ name: 'You', v: me }, ...this.F.map((p) => ({ name: p.name, v: sum(G.netOf(p.scores, p.seat)) }))].sort((a, b) => a.v - b.v), low = all[0].v, tie = all.filter((q) => q.v === low);
    if (this.scr) {
      const u = this.par(9) - me, pay = earn(Math.max(0, u) * 15 * k + 10 * k);
      return { head: `The team shot ${me}`, text: `${toPar(me - this.par(9))} for the scramble. Everyone gets $${pay}.`, win: u > 0 };
    }
    if (this.mode === 'teams') {
      const s = this.sides().map(sum), a = s[this.team], b = s[1 - this.team], pal = this.F.find((p) => p.team === this.team), pay = a < b ? earn(60 * k) : 0;
      return { head: a < b ? 'Your side wins' : a > b ? 'Their side wins' : 'All square', text: `Better ball${net}, ${a} to ${b}${pal ? `, with ${pal.name}` : ''}.${pay ? ` You each get $${pay}.` : ''}`, win: a < b };
    }
    if (this.mode === 'skins') return { head: r.net > 0 ? `You won $${r.net}` : r.net < 0 ? `You lost $${-r.net}` : 'You broke even', text: `${r.skins} skin${r.skins === 1 ? '' : 's'}. ${all.map((q) => `${q.name} ${q.v}`).join(', ')}.`, win: r.net > 0 };
    const won = me === low, pay = won && tie.length === 1 ? earn(20 * k * this.F.length) : 0;
    return { head: won ? (tie.length > 1 ? 'Tied for the win' : 'You win') : `${tie.map((q) => q.name).join(' and ')} win${tie.length > 1 ? '' : 's'}`, text: `${all.map((q) => `${q.name} ${q.v}${net}`).join(', ')}.${pay ? ` You collect $${pay}.` : ''}`, win: won };
  }
}
