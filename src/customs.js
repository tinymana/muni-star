// The old customs of the place. A breakfast ball off the first tee, a hole in one that costs you nearly as much as it pays,
// the ace pot at the starter's window, and the stake in the fairway with somebody's name on it.
import * as THREE from 'three';
import { h, Menus } from './ui.js';
import { S, courseInfo } from './course.js';
import { clamp, toYards } from './util.js';

const hyp = Math.hypot, STAKE = 5, SEED = 120;
export const ACE = 500; // for a hole in one, times what the course is worth

export const Customs = {
  // ---------- the breakfast ball ----------
  // one free one off the first tee, among friends. The round stops counting for the board, and nobody saw a thing
  bad1st(surf) {
    const r = this.round, b = this.ball;
    this.egg = !!r && r.i === 0 && !r.egg && !r.cup && !r.boss && ['match', 'skins'].includes(r.mode) && !!(this.crew && this.crew.P) && this.fly && this.fly.first && ![S.FAIRWAY, S.GREEN, S.FRINGE, S.PATH].includes(surf) && (surf !== S.ROUGH || this.course.dist(b.x, b.z, 0) > 6 || hyp(b.x - this.prev.x, b.z - this.prev.z) < 90) ? { t: 0, x: 0, z: 0 } : null;
  },
  eggStep(dt) {
    const q = this.egg;
    if (!q) return;
    if (this.state !== 'walk' || this.strokes < 1 || this.prevN !== 0 || !this.prev) {
      if (this.state !== 'fly' && this.state !== 'done') this.eggDone();
      return;
    }
    if (q.on) {
      q.t += dt;
      if (q.t > 14 || hyp(this.me.x - q.x, this.me.z - q.z) > 9) this.eggDone();
      return;
    }
    if (this.sfx.talking || this.asking || this.callOn || this.stuck_ || this.t < (this.sayEnd || 0) - 0.4) return;
    this.round.egg = 1;
    Object.assign(q, { on: true, t: 0, x: this.me.x, z: this.me.z });
    this.sfx.speak('start', 'breakfast');
    this.say(this.words('breakfast'), 4600);
    this.chat(this.staff().starter.name, 'was looking the other way', [['Hit another', () => this.another(), 'yes'], ['Play this one', () => this.eggDone()]]);
  },
  eggDone() {
    if (this.egg && this.egg.on) this.unchat();
    this.egg = null;
  },
  another() {
    const r = this.round;
    this.eggDone();
    r.redo = r.dawn = 1;
    this.strokes = 0;
    this.hs = { f: null, g: 0, p: 0 };
    this.ball = { ...this.prev };
    this.brag.clear();
    this.putBall(true);
    this.jump(this.ball);
    this.held = this.ci;
    this.say('That one never happened. The board does not count breakfast balls.', 3600);
    this.address();
    this.keep();
  },

  // ---------- a hole in one ----------
  aced() {
    const C = this.career, r = this.round, q = this.hole, k = courseInfo(this.course.id).k, people = 7 + Math.floor(Math.random() * 13), tab = Math.round(people * (11 + Math.random() * 9) * k), prize = ACE * k;
    (C.d.aces || (C.d.aces = [])).unshift({ n: C.g.name, c: this.course.id, h: q.n, y: Math.round(toYards(this.fly.d0)), k: this.club.short, at: Date.now() });
    C.d.aces.length = Math.min(C.d.aces.length, 40);
    C.g.money += prize - tab;
    C.g.won += prize - tab;
    C.save();
    r.news.push(`Hole in one on ${q.n}: $${prize}, less $${tab} for a round for ${people} people. Your name goes on the wall.`);
    this.holdT = -7;
    setTimeout(() => {
      this.sfx.play('bar', 0.5, { sheet: 'wild' });
      this.sfx.cash();
      this.say(`A hole in one pays $${prize}. You bought ${people} people a drink, $${tab}.`, 4600);
    }, 3300);
    if (r.inpot) this.potWon(q.n).then((v) => v && setTimeout(() => {
      this.sfx.speak('start', 'pot');
      this.sfx.cash();
      this.say(`${this.words('pot')} $${v.toLocaleString('en-US')}.`, 5200);
    }, 8200));
  },
  // the pot everybody pays into, or the one on this phone when you are not logged in
  acePot() {
    return this.career.d.pot || (this.career.d.pot = { v: SEED, last: null, owed: 0 });
  },
  async potAsk(o = {}) {
    const P = this.acePot();
    if (!this.net.me) return null;
    try {
      const d = await this.net.mine('ace', { p_in: P.owed || 0, ...o }, { tries: 2 });
      if (!d || d.err || !Number.isFinite(d.pot)) return null;
      P.owed = Math.max(0, (P.owed || 0) - (d.took || 0));
      Object.assign(P, { v: d.pot, last: d.last || null, real: 1 });
      this.career.save();
      return d;
    } catch (e) {
      return null;
    }
  },
  // teeing off with your five dollars in
  potIn() {
    const C = this.career, r = this.round, P = this.acePot();
    if (!C.d.inpot || r.cup || r.mode === 'live' || C.g.money < STAKE) return;
    C.g.money -= STAKE;
    r.inpot = 1;
    P.v += STAKE;
    if (this.net.me) P.owed = Math.min(60, (P.owed || 0) + STAKE);
    else P.v += STAKE * Math.floor(Math.random() * 4); // the regulars are in too
    C.save();
    this.potAsk();
  },
  async potWon(hole) {
    const C = this.career, r = this.round, P = this.acePot();
    r.inpot = 0;
    let v = 0;
    if (this.net.me) {
      const id = await Promise.resolve(this.signIn(r)).catch(() => null), d = id && (await this.potAsk({ p_round: id, p_hole: hole }));
      v = (d && d.won) || 0;
    } else {
      v = P.v;
      Object.assign(P, { v: SEED, last: { n: C.g.name, c: this.course.id, h: hole, v } });
    }
    if (!v) return 0;
    C.g.money += v;
    C.g.won += v;
    r.news.push(`The ace pot: $${v.toLocaleString('en-US')}.`);
    C.save();
    return v;
  },

  // ---------- the stake ----------
  // the longest hole out here is where they keep it
  longHole() {
    const H = this.course.holes;
    return H.reduce((b, q, i) => (q.par > 3 && q.yards > H[b].yards ? i : b), 0);
  },
  stakeSay(i) {
    return i > 0 && i === this.longHole() ? ' Long drive hole.' : '';
  },
  plant(i, to) {
    if (!to && this.stake) this.stake.dispose();
    if (!to) this.stake = null;
    if (!this.round || i !== this.longHole()) return;
    const m = this.career.board.drive, at = to || this.reached(m.v / 1.0936);
    if (!at) return;
    const who = to ? to.who : m.who === 'You' ? this.career.g.name : m.who;
    if (this.stake) return this.stake.move(at, who);
    this.stake = new Stake(this.world, this.course, this.hole, at, who);
  },
  // the spot in the fairway that far from the tee
  reached(d) {
    const c = this.course, q = this.hole, [tx, tz] = q.tee, R = q.route;
    let at = null;
    for (let i = 1; i < R.length && !at; i++) for (let u = 0; u < 1; u += 0.05) {
      const x = R[i - 1][0] + (R[i][0] - R[i - 1][0]) * u, z = R[i - 1][1] + (R[i][1] - R[i - 1][1]) * u;
      if (hyp(x - tx, z - tz) >= d) { at = [x, z]; break; }
    }
    if (!at) return null;
    // the nearest bit of short grass to that, on the side a ball would stop
    for (let r = 0; r < 34; r += 1.5) for (let a = 0; a < 6.28; a += r ? 0.5 : 9) {
      const x = at[0] + Math.cos(a) * r, z = at[1] + Math.sin(a) * r;
      if (c.surfaceAt(x, z) === S.FAIRWAY && c.dist(x, z, 0) < -2) return { x, z };
    }
    return null;
  },
  // yours went past it, and it counted
  outdriven(who) {
    if (!this.round || !this.ball || this.round.i !== this.longHole()) return;
    const b = this.longest_ || this.ball;
    this.plant(this.round.i, { x: b.x + 0.5, z: b.z + 0.35, who });
    this.sfx.mend('tamp');
  },
  stakeStep(dt) {
    if (this.stake) this.stake.step(dt);
  },
};

const FONT = (n) => `800 ${n}px Barlow Condensed, Arial Narrow, sans-serif`;
class Stake {
  constructor(world, c, hole, at, who) {
    this.c = c;
    this.hole = hole;
    this.g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98d58, roughness: 0.85 }), post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.74, 0.03), wood), tip = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.09, 0.032), new THREE.MeshStandardMaterial({ color: 0xd8231c, roughness: 0.6 }));
    post.position.y = 0.33;
    tip.position.y = 0.67;
    this.cv = document.createElement('canvas');
    [this.cv.width, this.cv.height] = [512, 288];
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.012), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.75 }), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.75 })]);
    card.position.set(0, 0.5, 0.022);
    this.g.add(post, tip, card);
    this.g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    this.g.userData.weight = [0.2, 0.5];
    world.scene.add(this.g);
    this.k = 1;
    this.set(at, who);
  }
  set(at, who) {
    const [tx, tz] = this.hole.tee, g = this.cv.getContext('2d');
    this.at = at;
    this.g.position.set(at.x, this.c.heightAt(at.x, at.z), at.z);
    this.g.rotation.y = Math.atan2(tx - at.x, tz - at.z); // it looks back at the tee
    g.fillStyle = '#f7efd9';
    g.fillRect(0, 0, 512, 288);
    g.strokeStyle = '#1c5a38';
    g.lineWidth = 12;
    g.strokeRect(14, 14, 484, 260);
    g.textAlign = 'center';
    g.fillStyle = '#c1281f';
    g.font = FONT(58);
    g.fillText('LONG DRIVE', 256, 92, 440);
    g.fillStyle = '#17181b';
    let n = 104;
    do g.font = FONT((n -= 4)); while (n > 44 && g.measureText(who.toUpperCase()).width > 440);
    g.fillText(who.toUpperCase(), 256, 158 + n * 0.42, 450);
    this.tex.needsUpdate = true;
  }
  move(at, who) {
    this.next = [at, who];
  }
  step(dt) {
    if (!this.next && this.k >= 1) return;
    this.k = clamp(this.k + (this.next ? -dt : dt) * 2.6, 0, 1);
    if (this.next && this.k <= 0) {
      this.set(...this.next);
      this.next = null;
    }
    this.g.scale.setScalar(Math.max(0.001, this.k));
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); });
    this.tex.dispose();
  }
}

Object.assign(Menus.prototype, {
  // at the starter's window: in or out. It stays the way you left it
  potRow() {
    const G = this.g, C = G.career, P = G.acePot(), box = h('div', {});
    if (C.nines < 1) return null;
    const draw = () => {
      const on = !!C.d.inpot, L = P.last;
      box.replaceChildren(h('button', { class: `item pot5${on ? ' mine' : ''}`, type: 'button', 'aria-pressed': String(on), onclick: () => { C.d.inpot = on ? 0 : 1; C.save(); G.sfx.tick(); draw(); } },
        h('div', {}, h('b', {}, `Ace pot, $${P.v.toLocaleString('en-US')}`), h('small', {}, on ? `You are in, $${STAKE} a round. Make a hole in one and it is yours.` : `Tap to put $${STAKE} in every round. A hole in one takes it all.`), L ? h('small', { class: 'next' }, `Last won by ${L.n} at ${courseInfo(L.c).name}, $${Number(L.v).toLocaleString('en-US')}`) : null), h('div', { class: 'v' }, on ? 'In' : 'Out')));
    };
    draw();
    G.potAsk().then((d) => d && box.isConnected && draw());
    return box;
  },
  // brass, for good
  aces() {
    const L = this.g.career.d.aces || [];
    return L.length ? h('div', { class: 'aces' }, h('b', {}, L.length === 1 ? 'Hole in one' : 'Holes in one'), L.map((q) => h('p', {}, h('strong', {}, q.n), `${courseInfo(q.c).name}, hole ${q.h}. ${q.y} yards, ${q.k}. ${new Date(q.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`))) : null;
  },
});
