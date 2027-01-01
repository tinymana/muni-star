// Playing against the locals. They hit real shots, from where their ball really is, when it is their turn.
import { Mate, BALLS } from './mates.js';
import { think, after, localsOf, markFor, STAKE, CROWN, TALK } from './locals.js';
import { S, courseInfo } from './course.js';
import { THEIRS } from './markers.js';
import { clamp, toPar, toYards } from './util.js';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const GIMME = 0.92; // three feet, inside the leather
export const short = (n) => n.match(/^Mrs/) ? n : n.replace(/^(Coach|Old|Professor|Captain|Major|Gravel) /, '').split(' ')[0];

export class Match {
  constructor(G, who, saved) {
    this.G = G;
    this.P = who.map((w, i) => ({ w, name: w.name, n: 0, done: false, ball: null, scores: [], seat: i + 1, mate: new Mate(G, { name: short(w.name), look: w.look, seat: i + 1, color: BALLS[i + 1], mark: markFor(w), mk: THEIRS[w.id] }), ...(saved ? saved[i] : {}) }));
    this.cool = 2;
    this.said = {};
    this.hush = 0; // seconds until somebody may pipe up again
    this.voices = G.sfx.people(G.course.id);
    this.P.forEach((p) => p.mate.load().then(() => { if (p.ball && !p.done) p.mate.lay(p.ball.x, p.ball.z); this.gather(p, true); }));
  }
  get opp() {
    return this.P;
  }
  save() {
    return { who: this.P.map((p) => p.w.id), at: this.P.map(({ n, done, ball, scores, lost, putts, sand, tree, chip }) => ({ n, done, ball, scores, lost, putts, sand, tree, chip })) };
  }
  restore(at) {
    this.P.forEach((p, i) => {
      Object.assign(p, at[i]);
      if (p.mate.live && p.ball && !p.done) p.mate.lay(p.ball.x, p.ball.z);
      this.gather(p, true);
    });
  }
  dispose() {
    this.P.forEach((p) => p.mate.dispose());
  }

  // out loud, with a caption. They do not talk over the starter, or all day long
  speak(p, k, sure) {
    const G = this.G, far = p.mate.live ? p.mate.far() : 10;
    if (!sure && (this.hush > 0 || far > 140 || this.quick)) return false;
    // somebody you hit into last week
    if (k === 'hi' && G.career.sore(p.w.id)) {
      const f = G.career.sore(p.w.id) > 1 ? 'I still have the bruise. Hit your ball.' : 'Oh. It is you. I am keeping an eye on you.';
      G.career.sore(p.w.id, -1);
      G.showFace(p.mate.name, 3, p.mate);
      G.say(`${short(p.name)}: ${f}`, 3600);
      return true;
    }
    this.hush = 16 + Math.random() * 14;
    // nobody wants to hear the same line all day; a face says it just as well
    const id = `${p.w.id}_${k}`;
    if (!sure && G.t - (this.said[id] ?? -1e9) < 240) {
      if (k !== 'good') G.showFace(p.mate.name, k === 'you' ? 0 : 3, p.mate);
      return false;
    }
    this.said[id] = G.t;
    const go = () => {
      if (G.crew !== this) return;
      if (k === 'hi') setTimeout(() => p.mate.feel(p.w.id, 'swing'), 1400);
      G.sfx.local(p.w.id, k, sure ? 1 : clamp(1.15 - far / 160, 0.35, 1));
      G.say(`${short(p.name)}: ${TALK[p.w.id][k]}`, 1500 + TALK[p.w.id][k].length * 60);
    };
    // the first line can beat its own recording to the tee
    if (k === 'hi') Promise.race([this.voices, new Promise((ok) => setTimeout(ok, 2500))]).then(go);
    else go();
    return true;
  }
  // whoever is closest has something to say about your shot
  nearest() {
    return this.P.filter((p) => p.mate.live).sort((a, b) => a.mate.far() - b.mate.far())[0];
  }
  react(i) {
    const p = this.nearest();
    if (p) this.G.replyTo(i, p);
  }

  // ---------- the hole ----------
  hole(i, walkOn) {
    const r = this.G.round, mine = r.me.at(-1) ?? 0;
    this.P.forEach((p) => {
      p.honor = i > 0 && (p.scores.at(-1) ?? 99) < mine;
      Object.assign(p, { n: 0, done: false, ball: null, putts: 0, sand: 0, tree: 0, chip: 0 });
      if (p.mate) p.mate.treed = 0;
      if (p.mate.live) p.mate.orb.visible = p.mate.tee.visible = false;
      if (walkOn) this.gather(p, true);
    });
    this.cool = 1.5;
    this.tallied = false;
    this.quick = false;
  }
  // somewhere sensible to stand: beside the tee, by their own ball, or off the green
  spotFor(p) {
    const G = this.G, q = G.hole, s = p.seat;
    if (!q) return null;
    const b = p.ball || (p.done ? null : { x: q.tee[0], z: q.tee[1] }), pin = G.course.pin, side = s % 2 ? 1 : -1;
    if (p.done) {
      const a = Math.atan2(q.tee[0] - pin.x, q.tee[1] - pin.z) + side * 1.1;
      return { x: pin.x + Math.sin(a) * (4.2 + s), z: pin.z + Math.cos(a) * (4.2 + s), look: pin };
    }
    const to = p.ball ? pin : G.course.target(q, b.x, b.z, 150), a = Math.atan2(to.x - b.x, to.z - b.z), off = p.n ? 1.3 : 2.6 + s, back = p.n ? 1 : 2.2;
    return { x: b.x + Math.cos(a) * off * side - Math.sin(a) * back, z: b.z - Math.sin(a) * off * side - Math.cos(a) * back, look: to };
  }
  gather(p, now) {
    const m = p.mate, t = this.spotFor(p);
    if (!t || !m.live || m.mode === 'swing' || (p.busy && !now)) return;
    const face = () => (m.yaw = Math.atan2(t.look.x - m.x, t.look.z - m.z), m.stand());
    if (now) {
      m.put(t.x, t.z);
      return face();
    }
    if (m.mode === 'ride' || dist(m, t) < 1.4) return;
    m.go(t.x, t.z, face);
  }
  getIn() {
    const p = this.P[0];
    if (p && p.mate.mode !== 'swing' && !p.mate.sim) p.mate.hop();
  }
  getOut() {
    this.P.forEach((p) => {
      if (p.mate.mode === 'ride') p.mate.alight();
      this.gather(p);
    });
    this.cool = Math.max(this.cool, 0.8);
  }

  // ---------- whose turn ----------
  tick(dt) {
    const G = this.G, st = G.state;
    this.P.forEach((p) => {
      p.mate.step(dt);
      // nobody gets lost on the way to their ball
      p.held = p.busy && p.mate.mode !== 'swing' && !p.mate.sim ? (p.held || 0) + dt : 0;
      if (p.held > 9 && p.go) p.go();
    });
    this.cool -= dt;
    this.hush -= dt;
    if (!['walk', 'aim', 'holed', 'drive'].includes(st) || !G.hole) return;
    if (this.P.some((p) => p.busy)) return;
    if (st === 'holed' && this.P.every((p) => p.done)) {
      if (!this.tallied) {
        this.tallied = true;
        G.tally();
      }
      return;
    }
    if (this.cool > 0 || st === 'drive' || G.betWaits()) return;
    const pin = G.course.pin, me = st === 'holed' ? -1 : G.teed && G.strokes ? dist(G.ball, pin) : null, tee = { x: G.hole.tee[0], z: G.hole.tee[1] };
    // the one farthest out plays; on the tee, whoever won the last hole
    const up = this.P.filter((p) => !p.done).filter((p) => (p.n ? me !== null && dist(p.ball, pin) >= me - 0.5 : me !== null || (p.honor && dist(G.me, tee) < 26 && !G.teed))).sort((a, b) => (a.n ? dist(a.ball, pin) : 1e4 + (a.honor ? 1 : 0)) - (b.n ? dist(b.ball, pin) : 1e4 + (b.honor ? 1 : 0))).pop();
    if (up && !(G.mind && G.mind.blocks(up, dt))) this.play(up);
  }
  play(p) {
    const G = this.G, m = p.mate, first = p.n === 0, b = p.ball || this.teeSpot(p);
    p.busy = true;
    if (m.mode === 'ride') m.alight();
    p.ball = b;
    if (m.live) m.lay(b.x, b.z, first);
    else m.ball = { ...b };
    const swing = (p.go = () => {
      p.go = null;
      // it gets to them too
      const w = G.legsAt(G.round.i) || p.wired ? { ...p.w, skill: p.w.skill - (G.legsAt(G.round.i) ? 0.08 : 0) + (p.wired || 0) * 0.12 } : p.w, q = think(G, w, b, first), rushed = this.quick || G.state === 'holed';
      this.id = (this.id || 0) + 1;
      m.hit({ ...q, id: 500 + this.id, look: rushed || p.wired > 0 ? 0.5 : q.top < 0.4 ? 1.5 : 1.1 }, (s) => this.landed(p, b, s));
    });
    const t = this.spotFor(p), d = dist(m, b);
    if (!m.live || d < 4 || this.quick) return swing();
    m.go(t.x, t.z, swing);
  }
  // tee it up a couple of paces from where you are standing
  teeSpot(p) {
    const G = this.G, q = G.hole, c = G.course, to = c.target(q, q.tee[0], q.tee[1], 150), a = Math.atan2(to.x - q.tee[0], to.z - q.tee[1]), L = p.w.look.hand === 'left' ? -1 : 1;
    let best = { x: q.tee[0], z: q.tee[1] }, far = -1;
    for (const o of [-2.6, -1.3, 1.3, 2.6]) {
      const x = q.tee[0] - Math.cos(a) * o, z = q.tee[1] + Math.sin(a) * o, sx = x + Math.cos(a) * 0.9 * L, sz = z - Math.sin(a) * 0.9 * L;
      const d = Math.min(3, Math.hypot(sx - G.me.x, sz - G.me.z)) + (c.surfaceAt(x, z) === S.TEE ? 2 : 0) - Math.abs(o) * 0.05;
      if (d > far) [far, best] = [d, { x, z }];
    }
    return best;
  }
  landed(p, from, s) {
    const G = this.G, m = p.mate, par = G.hole.par, [how, x, z, pen] = after(G, from, s);
    p.busy = false;
    if (p.done) return;
    if (how === 'water' || how === 'ob') p.lost = (p.lost || 0) + 1;
    if (!p.n && G.round.bet) G.sideShot('them', pen ? null : { d: how === 'holed' ? 0 : Math.hypot(x - G.course.pin.x, z - G.course.pin.z), surf: how === 'holed' ? S.GREEN : G.course.surfaceAt(x, z), yds: Math.round(toYards(Math.hypot(x - from.x, z - from.z))) });
    // what goes on the junk
    const on = G.course.surfaceAt(from.x, from.z) === S.GREEN;
    if (on) p.putts = (p.putts || 0) + 1;
    if (how === 'rest' && G.course.surfaceAt(x, z) === S.SAND) p.sand = 1;
    if (how === 'holed' && !on && p.n) p.chip = 1;
    if (m.treed) p.tree = 1;
    p.n += 1 + pen;
    const max = par * 2 + 2, good = how === 'rest' && Math.hypot(x - G.course.pin.x, z - G.course.pin.z) <= GIMME;
    if (good) p.n++, (p.putts = (p.putts || 0) + 1); // nobody makes a friend putt that
    if (good || how === 'holed' || p.n >= max) {
      p.n = Math.min(p.n, max);
      this.finish(p);
      if (how === 'holed') p.n < par ? m.feel(p.w.id, 'make') : p.n > par + 1 && m.feel(p.w.id, 'miss');
    } else {
      p.ball = { x, z };
      if (m.live) m.lay(x, z);
      const near = Math.hypot(x - G.course.pin.x, z - G.course.pin.z), was = Math.hypot(from.x - G.course.pin.x, from.z - G.course.pin.z);
      const spoke = G.state !== 'holed' && (how !== 'rest' ? this.speak(p, 'bad') : (p.w.id === 'pak' ? p.n === 1 && G.course.surfaceAt(x, z) === S.FAIRWAY : near < 3 && was > 35) && this.speak(p, 'good')), line = spoke ? null : how === 'water' ? `${short(p.name)} is wet.` : how === 'ob' ? `${short(p.name)} is out of bounds.` : null;
      if (line && G.state !== 'holed') G.say(line, 2600);
    }
    this.cool = this.quick || G.state === 'holed' ? 0.35 : 1.3;
    if (!p.done && dist(m, p.ball) < 70) setTimeout(() => p.busy || p.done || this.gather(p), 900);
    G.keep();
  }
  finish(p) {
    p.done = true;
    p.scores.push(p.n);
    if (p.mate.live) p.mate.orb.visible = false;
    const G = this.G, par = G.hole.par, d = p.n - par, how = p.n === 1 ? 'an ace' : d <= -2 ? 'eagle' : d === -1 ? 'birdie' : d === 0 ? 'par' : d === 1 ? 'bogey' : `a ${p.n}`;
    if (this.quick) return;
    G.say(`${short(p.name)} makes ${how}.`, 2600);
    if (d) setTimeout(() => !G.sfx.talking && this.G.crew === this && (d < 0 ? p.w.id !== 'pak' && this.speak(p, 'good') : d > 1 && this.speak(p, 'bad')), 1500);
  }
  // your ball is close enough: whoever is nearest gives it to you
  concede() {
    const p = this.nearest() || this.P[0], G = this.G, t = TALK[p.w.id].gim;
    if (G.career.sore(p.w.id)) return false; // putt it out, says everybody you ever hit into
    setTimeout(() => {
      if (G.crew !== this || G.state === 'holed') return;
      this.hush = Math.max(this.hush, 8);
      G.sfx.local(p.w.id, 'gim', 1);
      G.say(`${short(p.name)}: ${t}`, 1800 + t.length * 60);
    }, 500);
    return true;
  }
  // you have seen enough
  rush() {
    const G = this.G;
    this.quick = true;
    this.P.forEach((p) => {
      let guard = 0;
      while (!p.done && guard++ < 24) {
        const first = p.n === 0, b = p.ball || { x: G.hole.tee[0], z: G.hole.tee[1] }, q = think(G, p.w, b, first);
        p.mate.ball = { ...b };
        const s = p.mate.simFor({ ...q, id: 900 + guard });
        let n = 0;
        while ((s.mode === 'air' || s.mode === 'roll') && n++ < 9000) s.step();
        this.landed(p, b, s);
      }
      p.busy = false;
    });
  }
  ready() {
    return this.tallied;
  }
  // who to watch while you wait
  star() {
    const p = this.P.find((q) => q.busy && q.mate.live);
    return p ? p.mate : null;
  }
  wait() {
    return this.P.some((p) => !p.done) ? 'Go on' : null;
  }

  // ---------- the score ----------
  line() {
    const G = this.G, H = G.course.holes;
    return this.P.map((p) => `${short(p.name).toUpperCase()} ${toPar(sum(G.netOf(p.scores, p.seat)) - sum(H.slice(0, p.scores.length).map((q) => q.par)))}`).join('  ');
  }
  spin() {}
  shot() {}
  // a good one of yours does not go unnoticed
  rest(x, z) {
    const G = this.G, pin = G.course.pin, b = G.prev, p = this.nearest();
    if (p && b && Math.hypot(x - pin.x, z - pin.z) < 3 && Math.hypot(b.x - pin.x, b.z - pin.z) > 35) setTimeout(() => G.crew === this && !G.sfx.talking && this.speak(p, 'you'), 1600);
  }
  holedOut(n) {
    const G = this.G, p = this.nearest();
    if (p && n < G.hole.par) setTimeout(() => {
      if (G.crew !== this) return;
      this.hush = Math.min(this.hush, 6);
      this.speak(p, 'you');
      p.mate.joy = p.mate.mode === 'stand' ? 1.9 : 0;
    }, 2700);
  }
}

export function stakeFor(G, rung) {
  return Math.round((STAKE[rung] * courseInfo(G.course.id).k) / 5) * 5;
}
export { localsOf, CROWN, clamp, S };
