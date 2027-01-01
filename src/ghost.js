// Ghosts. Every nine you finish is written down swing by swing: which club, how hard, what the wind was doing. Anybody can play it back
// next to their own: the same flags, the same wind, and a golfer you can see through who hits every time you do.
import { h, Menus } from './ui.js';
import { Mate } from './mates.js';
import { Tracer } from './level.js';
import { CLUBS } from './physics.js';
import { S, COURSES, courseInfo } from './course.js';
import { neat, called } from './trust.js';
import { hcpAt, shown } from './history.js';
import { strokes, holesOf } from './bets.js';
import { forecast } from './day.js';
import { skyName } from './sky.js';
import { HOME } from './net.js';
import { toYards, clamp } from './util.js';

const KEY = 'munistar.tapes', FIRST = 15, sum = (a) => a.reduce((x, y) => x + y, 0), rd = (v, n) => Math.round(v * 10 ** n) / 10 ** n, num = (v, m) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m;
const when = (t) => new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }), poss = (n) => `${n}\u2019s`;
// your own best and latest on every course, on this phone
export const tapes = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const shelve = (T) => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch (e) { /* a full phone keeps the old ones */ } };

// ---------- somebody else's, believed only as far as it makes sense ----------
export function readTape(d, own) {
  const t = d && d.tape, u = t && t.u, k = (d && d.kit) || {};
  if (!t || typeof t !== 'object' || !COURSES.some((c) => c.id === (d.course || t.c))) return null;
  const me = t.me, unit = (a, n) => Array.isArray(a) && a.length >= n && a.every((v) => num(v, 1) && v >= 0);
  if (!Array.isArray(me) || me.length !== 9 || !me.every((v) => Number.isInteger(v) && v > 0 && v < 15) || !u || !Array.isArray(u.pins) || u.pins.length < 9 || !u.pins.every((v) => (num(v, 1) && v >= 0) || (Array.isArray(v) && v.length === 2 && v.every((x) => num(x, 3000)))) || !unit(u.wind, 2) || !Array.isArray(t.s) || t.s.length !== 9) return null;
  const swing = (q) => Array.isArray(q) && q.length === 17 && Number.isInteger(q[0]) && CLUBS[q[0]] && q.slice(0, 16).every((v) => num(v, 4000)) && q.slice(4, 7).every((v) => num(v, 130)) && Array.isArray(q[16]) && q[16].length < 40 && q[16].every((v) => num(v, 1e5)) && q[13] > 0.2 && q[13] < 4;
  if (!t.s.every((H) => Array.isArray(H) && H.length && H.length < 15 && H.every(swing))) return null;
  const sky = Array.isArray(u.sky) ? [u.sky[0] ? 1 : 0, u.sky[1] ? 1 : 0] : [0, 0], n = called(d.name || t.n);
  return { slot: [0, 1, 2].includes(t.slot) ? t.slot : 1, name: n, own: !!own, c: d.course || t.c, kind: d.kind === 'last' ? 'last' : 'best', me: [...me], tot: sum(me), at: Date.parse(d.at) || +t.at || 0, u: { pins: u.pins.slice(0, 9), wind: u.wind.slice(0, 2), sky, punch: u.punch ? 1 : 0 }, s: t.s, pars: Array.isArray(t.p) && t.p.length === 9 && t.p.every((v) => v > 2 && v < 6) ? t.p : null, kit: { look: neat(k.look), ball: typeof k.ball === 'string' ? k.ball : null, mark: typeof k.mark === 'string' ? k.mark : '', mk: typeof k.mk === 'string' ? k.mk : 'penny', hcp: num(k.hcp, 60) ? k.hcp : null }, won: d.won | 0, lost: d.lost | 0, other: d.other || null };
}

// ---------- the golfer you can see through ----------
function haunt(G, M) {
  const thin = (o, k) => {
    if (!o.isMesh || o.userData.thin) return;
    o.castShadow = false;
    const m = o.material, z = o.geometry.attributes.position.count > 260 && m.clone();
    m.transparent = true;
    m.opacity *= k;
    m.depthWrite = false;
    if (m.emissive) m.emissive.set('#8fc4e8'), (m.emissiveIntensity = 0.16);
    o.renderOrder = 7;
    if (!z) return; // buttons and laces
    // laid down once with no color, so that only the nearest of them shows and not everything underneath
    z.onBeforeCompile = m.onBeforeCompile;
    z.customProgramCacheKey = m.customProgramCacheKey;
    z.colorWrite = false;
    z.depthWrite = z.transparent = true;
    z.opacity = 1;
    if (z.emissive) z.emissive.set(0);
    const b = o.clone(false);
    b.material = z;
    b.renderOrder = 6;
    b.userData.thin = 1;
    if (o.isSkinnedMesh) b.bind(o.skeleton, o.bindMatrix);
    b.visible = true;
    b.castShadow = b.receiveShadow = false;
    o.add(b);
    b.position.set(0, 0, 0);
    b.quaternion.identity();
    b.scale.setScalar(1);
    b.matrixAutoUpdate = true;
  };
  const L = [];
  M.man.root.traverse((o) => L.push([o, 0.5]));
  M.club.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); L.push([o, 0.5]); });
  L.forEach(([o, k]) => thin(o, k));
  M.mat.transparent = true;
  M.mat.opacity = 0.8;
  if (M.mat.emissive) M.mat.emissive.set('#8fc4e8'), (M.mat.emissiveIntensity = 0.5);
  M.orb.castShadow = false;
  M.tag.classList.add('ghost');
}

// ---------- playing one ----------
export class Ghost {
  constructor(G, g) {
    this.G = G;
    this.g = g;
    this.scr = false;
    this.dotted = !g.own && G.career.d.strokes !== 0;
    this.name = g.own ? 'Your ghost' : g.name;
    const mate = new Mate(G, { name: this.name, seat: 1, look: g.kit.look, orb: g.kit.ball, mark: g.kit.mark, mk: g.kit.mk, color: '#cfe8ff', near: 240 });
    this.F = [{ seat: 1, team: 0, name: this.name, short: g.own ? 'Ghost' : g.name, hcp: g.own ? null : hcpAt(g.kit.hcp, G.course.id), scores: [], mate }];
    this.trail = new Tracer(G.world.scene);
    this.k = 0;
    mate.load().then((m) => {
      if (!m.live) return;
      haunt(G, m);
      if (this.H && !this.k) this.park();
    });
  }
  get P() {
    return null;
  }
  get opp() {
    return this.F;
  }
  get M() {
    return this.F[0].mate;
  }
  dispose() {
    this.gone = true;
    this.M.dispose();
    this.trail.mesh.removeFromParent();
    this.trail.geo.dispose();
    this.trail.mesh.material.dispose();
  }
  save() {
    return null;
  }
  getIn() {}
  react() {}
  rest() {}
  spin() {}
  holedOut() {}

  // ---------- the hole ----------
  hole(i) {
    const M = this.M;
    this.i = i;
    this.H = this.g.s[i];
    this.k = 0;
    this.due = this.said = this.path = null;
    this.queue = this.armed = this.out = this.ran = this.tallied = false;
    while (this.F[0].scores.length < i) this.F[0].scores.push(this.g.me[this.F[0].scores.length]);
    M.sim = null;
    M.ball = null;
    if (M.live) this.park();
  }
  // picking it back up in the middle of a hole: he has had as many swings as you
  skip(n) {
    this.k = Math.min(n, this.H.length);
    if (this.k >= this.H.length) return this.inn(true);
    const q = this.H[this.k];
    if (this.M.live) this.M.orb.visible = false, this.M.lay(q[14], q[15], q[3] & 2), this.beside(q, true);
    else this.M.ball = { x: q[14], z: q[15] };
  }
  park() {
    const q = this.H[0], M = this.M;
    M.sim = null;
    M.mode = 'stand';
    M.club.visible = false;
    if (M.mk) M.mk.userData.on = false;
    M.lay(q[14], q[15], 1);
    this.beside(q, true);
  }
  // waiting by his ball, out of the way of it
  beside(q, now) {
    const p = this.G.course.pin, a = Math.atan2(p.x - q[14], p.z - q[15]), x = q[14] - Math.sin(a) * 1.5 - Math.cos(a) * 1.0, z = q[15] - Math.cos(a) * 1.5 + Math.sin(a) * 1.0, M = this.M;
    if (now) M.put(x, z, a);
    else M.go(x, z, () => { M.yaw = a; M.stand(); });
  }
  // side by side on the tee, wherever he teed it up
  teeAt(q) {
    const c = this.G.course, to = c.target(q, q.tee[0], q.tee[1], 150), a = Math.atan2(to.x - q.tee[0], to.z - q.tee[1]), g = this.H[0], s = this.G.man.side;
    // with him on the side of you where you can see him, if there is room
    const L = [0, 1.8, -1.8, 1.4, -1.4, 3.2, -3.2, 0.9, -0.9].map((o) => ({ x: q.tee[0] - Math.cos(a) * o, z: q.tee[1] + Math.sin(a) * o })).filter((b) => c.surfaceAt(b.x, b.z) === S.TEE && Math.hypot(b.x - g[14], b.z - g[15]) > 1.3), side = (b) => ((g[15] - b.z) * Math.sin(a) - (g[14] - b.x) * Math.cos(a)) * s, near = (b) => Math.hypot(b.x - g[14], b.z - g[15]);
    const best = L.sort((b, d) => (side(b) > 0 ? 0 : 9) + near(b) - (side(d) > 0 ? 0 : 9) - near(d))[0];
    if (best) return best;
    return { x: q.tee[0], z: q.tee[1] };
  }

  // ---------- his swings ----------
  busy() {
    const M = this.M;
    return !!M.sim || (M.mode === 'swing' && !this.armed);
  }
  // over the ball, waiting for you
  arm() {
    const q = this.H[this.k], M = this.M, L = [];
    for (let i = 0; i + 2 < q[16].length; i += 3) L.push([q[16][i], q[16][i + 1], q[16][i + 2]]);
    M.ball = { x: q[14], z: q[15] };
    this.armed = true;
    M.hit({ ci: q[0], aim: q[1], top: q[2], l: { putt: !!(q[3] & 1), vel: q.slice(4, 7), spin: q.slice(7, 10) }, id: q[10], w: { x: q[11], z: q[12] }, tee: !!(q[3] & 2), cup: q[13], look: 1e6, spins: L, hush: 0.3 }, () => this.landed());
  }
  fire(wait) {
    if (!this.M.live) return this.landed();
    if (!this.armed) this.arm();
    this.armed = false;
    this.path = [];
    this.pt = this.age = 0;
    this.M.q.t = -wait;
  }
  shot() {
    if (this.out || this.gone) return;
    if (this.busy()) this.hurry();
    const q = this.H[this.k];
    if (!q) return;
    if (q[3] & 1) this.queue = true; // his putt can wait until yours has stopped
    else this.fire(0.12);
  }
  // you are not waiting for him, so neither is he
  hurry() {
    const M = this.M;
    M.sim = null;
    M.mode = 'stand';
    this.landed();
  }
  landed() {
    const G = this.G, M = this.M, q = this.H[++this.k];
    this.armed = false;
    if (!q) {
      if (M.live) M.orb.visible = false;
      return this.inn();
    }
    if (!M.live) return void (M.ball = { x: q[14], z: q[15] });
    // where it stopped that day is where it stopped
    M.lay(q[14], q[15], (q[3] & 2) && G.course.surfaceAt(q[14], q[15]) === S.TEE);
    this.beside(q);
  }
  // holed, or near enough
  inn(quiet) {
    if (this.out) return;
    const G = this.G, n = this.g.me[this.i], M = this.M;
    this.out = true;
    this.due = null;
    this.queue = this.armed = false;
    this.F[0].scores.push(n);
    if (M.mk) M.mk.userData.on = false;
    if (M.live) M.orb.visible = false;
    if (!quiet && G.state !== 'holed') G.board = { at: G.t + 0.4, t: `${this.name} is in with ${n}.` };
  }

  // ---------- every frame ----------
  tick(dt) {
    const G = this.G, M = this.M, st = G.state;
    M.step(dt);
    this.draw(dt);
    if (this.gone || !this.H) return;
    const q = this.H[this.k];
    if (q && !this.out && st === 'aim' && M.live && !this.armed && !this.busy() && !(q[3] & 1) && M.mode !== 'walk') this.arm();
    if (this.queue && !['back', 'down', 'fly', 'done'].includes(st)) {
      this.queue = false;
      if (st !== 'holed') this.due = 0.45;
    }
    if (this.due !== null && (this.due -= dt) <= 0 && !this.busy()) {
      this.due = null;
      this.fire(0.45);
    }
    if (!this.said && G.strokes === 1 && this.k === 1 && !this.busy() && q && ['walk', 'aim', 'drive'].includes(st) && !G.board) this.compare(q);
    if (st === 'holed') this.settleUp(dt);
  }
  // who is further along after the first one
  compare(q) {
    const G = this.G, p = G.course.pin, a = Math.hypot(G.ball.x - p.x, G.ball.z - p.z), b = Math.hypot(q[14] - p.x, q[15] - p.z), n = Math.round(Math.abs(toYards(a) - toYards(b))), near = Math.max(a, b) < 30 && n < 11;
    this.said = 1;
    const far = near ? `${Math.round(Math.abs(a - b) / 0.3048)} feet` : `${n} yards`;
    G.board = { at: G.t + 0.6, t: n < 2 ? `Nothing in it. ${this.name} is right next to you.` : a < b ? `You are ${far} closer than ${this.name === 'Your ghost' ? 'your ghost' : this.name}.` : `${this.name} is ${far} closer.` };
  }
  draw(dt) {
    const M = this.M, s = M.sim, P = this.path;
    if (!P || !this.G.round) return this.trail.hide();
    if (s && s.mode === 'air' && !(M.q && M.q.l.putt)) {
      this.end = [s.x, s.y, s.z];
      if ((this.pt -= dt) <= 0 && P.length < 250) (this.pt = 0.05), P.push(this.end);
      this.age = 0;
    } else this.age += dt;
    if (!P.length || !this.end || this.age > 2.2) return this.trail.hide();
    this.trail.draw('moon', P, this.end, this.G.cam, clamp(1.1 - this.age / 2, 0, 1) * 0.8);
  }
  // you are in. If all he has left is a putt, you get to watch it
  settleUp() {
    if (this.tallied) return;
    const G = this.G, M = this.M, r = G.round;
    if (!this.out) {
      if (this.busy() || this.due !== null) return;
      const n = this.H.length - 1, q = this.H[n];
      if (this.ran || this.k > n || !(q[3] & 1) || !M.live) return this.inn();
      this.ran = true;
      this.k = n;
      this.armed = false;
      M.sim = null;
      M.mode = 'stand';
      M.lay(q[14], q[15]);
      this.beside(q, true);
      this.due = 1.7;
      return;
    }
    this.tallied = true;
    G.tally();
    const a = sum(G.netOf(r.me, 'me')), b = sum(G.netOf(this.F[0].scores, 1)), n = this.g.me[this.i], d = b - a, left = 8 - this.i;
    if (this.i < 8) setTimeout(() => G.crew === this && G.say(`${this.name} makes ${n}. ${d > 0 ? `You lead by ${d}` : d < 0 ? `You are ${-d} behind` : 'All square'}${left === 1 ? ' with one to play' : ''}.`, 4200), 250);
  }
  ready() {
    return this.tallied;
  }
  star() {
    return this.G.state === 'holed' && !this.out && (this.due !== null || this.busy()) && this.M.ball ? this.M : null;
  }
  wait() {
    return null;
  }
  rush() {
    this.inn();
  }
  line() {
    const G = this.G, r = G.round, n = Math.min(r.me.length, this.F[0].scores.length), a = sum(G.netOf(r.me.slice(0, n), 'me')), b = sum(G.netOf(this.F[0].scores.slice(0, n), 1));
    return a === b ? 'LEVEL' : `${Math.abs(b - a)} ${b > a ? 'AHEAD' : 'BEHIND'}`;
  }
  // how it came out
  finish(r, k, earn) {
    const G = this.G, g = this.g, C = G.career, a = sum(G.netOf(r.me, 'me')), b = sum(G.netOf(this.F[0].scores, 1)), d = b - a, who = this.name, how = d > 0 ? 'won' : d < 0 ? 'lost' : 'tied', net = r.dots ? ', after strokes' : '', lines = [], W = C.d.beat || (C.d.beat = []), key = `${g.name}|${g.c}|${g.at}`;
    if (how === 'won' && !g.own && !W.includes(key)) {
      W.push(key);
      if (W.length > 60) W.shift();
      lines.push(`First time you have beaten that one, $${earn(FIRST * k)}.`);
    }
    return { how, win: d > 0, lines, head: how === 'tied' ? (g.own ? 'You tied yourself' : `You tied ${who}`) : g.own ? (d > 0 ? 'You beat your old self' : 'Your old self wins') : d > 0 ? `You beat ${who}` : `${who} wins`, text: `${sum(r.me)} to ${g.tot}${how === 'tied' ? '' : `, by ${Math.abs(d)}${net}`}.` };
  }
}

// ---------- writing it down ----------
export const Tapes = {
  tape(o) {
    const r = this.round;
    if (!r || !r.u || (this.crew && this.crew.scr)) return;
    const T = r.tape || (r.tape = []), H = T[r.i] || (T[r.i] = []);
    H.push([o.ci, rd(o.aim, 5), rd(o.top, 3), (o.l.putt ? 1 : 0) | (o.tee ? 2 : 0), ...o.l.vel.map((v) => rd(v, 4)), ...o.l.spin.map((v) => rd(v, 3)), o.id, rd(o.w.x, 3), rd(o.w.z, 3), rd(o.cup, 3), rd(o.from.x, 3), rd(o.from.z, 3), []]);
  },
  tapeSpin(t, b, s) {
    const T = this.round && this.round.tape, H = T && T[this.round.i];
    if (H && H.length) H[H.length - 1][16].push(t, b, s);
  },
  // signed for: your latest here, and maybe your best
  keepTape(tot) {
    const r = this.round, T = r.tape && Array.from(r.tape), C = this.career;
    if (!T || !r.u || T.length !== 9 || r.gimme || r.redo || r.kind === 'scramble' || !T.every((H, i) => H && H.length && H.length <= r.me[i])) return null;
    const c = this.course.id, K = this.menus.kit(), kit = { look: K.look, ball: K.ball, mark: K.mark, mk: K.mk, hcp: K.hcp }, tape = { v: 1, slot: this.hour(r), n: C.g.name, c, me: [...r.me], p: this.course.holes.map((q) => q.par), at: Date.now(), u: r.u, s: T }, all = tapes(), mine = all[c] || (all[c] = {}), d = { tape, kit, tot };
    mine.last = d;
    if (!mine.best || tot < mine.best.tot) mine.best = d;
    shelve(all);
    if (!this.net.me) return { c, tot, sent: false };
    const send = () => this.net.mine('ghost', { p_do: 'put', p_course: c, p_tape: tape, p_kit: kit }, { tries: 4 }).then((q) => !(q && q.err)).catch(() => false);
    return { c, tot, sent: true, name: this.net.me.name, p: send() };
  },
  // tee off with somebody who is not here
  async haunted(g) {
    await this.ride(g.c);
    this.skyMine = null;
    this.startRound('casual', { setup: g.u, ghost: g });
  },
  // who has been playing yours
  async fetchGhosts(el) {
    if (!this.net.me) return;
    let d;
    try {
      d = await this.net.mine('ghost', { p_do: 'news' });
    } catch (e) {
      return;
    }
    if (!d || !Array.isArray(d.news) || !d.news.length || !el.isConnected) return;
    const L = d.news.filter((q) => q && COURSES.some((c) => c.id === q.course)), f = L.find((q) => q.how === 'won') || L[0];
    if (!f) return;
    const tell = (q) => `${called(q.name)} ${q.how === 'won' ? 'beat' : q.how === 'lost' ? 'lost to' : 'tied'} your ghost at ${courseInfo(q.course).name}, ${q.v | 0} to ${q.was | 0}.`, done = () => { box.remove(); this.net.mine('ghost', { p_do: 'seen', p_at: L[0].at }).catch(() => {}); };
    const box = h('div', { class: 'beaten', role: 'status' }, h('b', {}, f.how === 'won' ? `${called(f.name)} beat your ghost` : 'Somebody played your ghost'), L.slice(0, 3).map((q) => h('p', {}, tell(q))), h('div', { class: 'cols' }, h('button', { class: 'btn', onclick: () => { done(); this.menus.ghostDoor(called(f.name), f.course, 'last'); } }, f.how === 'won' ? 'Get it back' : 'Play theirs'), h('button', { class: 'btn', onclick: done }, 'Later')));
    el.prepend(box);
  },
};

// ---------- picking one ----------
const mineOf = (id) => { const T = tapes()[id] || {}; return ['best', 'last'].map((k) => T[k] && readTape({ ...T[k], kind: k, course: id }, true)).filter((q, i, L) => q && (!i || !L[0] || q.at !== L[0].at)); };
Object.assign(Menus.prototype, {
  ghosts(id = this.g.course.id) {
    const G = this.g, info = courseInfo(id), own = mineOf(id), list = h('div', {}), sub = (t) => h('h2', { style: 'margin-top:22px' }, t);
    const row = (a, b, v, fn, cls) => h('button', { class: `item${cls ? ` ${cls}` : ''}`, onclick: () => { G.sfx.tick(); fn(); } }, h('div', {}, h('b', {}, a), b && h('small', {}, b)), h('div', { class: 'v' }, String(v)));
    const box = h('input', { type: 'text', maxlength: 16, placeholder: 'Their name', 'aria-label': 'Name', autocomplete: 'off', autocapitalize: 'words' }), find = h('form', { class: 'form row', onsubmit: (e) => { e.preventDefault(); if (box.value.trim()) this.ghostDoor(box.value.trim(), id); } }, box, h('button', { class: 'btn go', type: 'submit' }, 'Find'));
    this.page('Play a ghost', h('p', {}, `A saved nine at ${info.name}, on the day it was played. Same flags, same wind, and their ball in the air next to yours.`), h('p', { class: 'note', role: 'alert' }),
      own.length ? [sub('You'), own.map((g) => row(g.kind === 'best' ? 'Your best nine' : 'Your last nine', when(g.at), g.tot, () => this.ghostCard(g), 'mine'))] : null, sub('Everybody else'), list, find,
      G.net.me ? null : h('button', { class: 'btn wide quiet', style: 'margin-top:14px', onclick: () => this.login(() => this.ghosts(id), 'So people can play yours too.') }, 'Log in and other people can play yours'), h('button', { class: 'btn wide', style: 'margin-top:14px', onclick: () => this.games() }, 'Other games'));
    list.append(h('p', {}, 'Looking for company'));
    G.net.call('ghost', { p_token: G.net.me ? G.net.me.token : null, p_do: 'list', p_course: id }).then((d) => {
      const L = d && Array.isArray(d.list) ? d.list : [];
      list.replaceChildren(...(L.length ? L.map((q) => row(called(q.name), q.back === 'won' ? 'Beat your ghost' : q.how === 'won' ? 'You beat this one' : q.how === 'lost' ? 'You lost to this one' : q.rec ? 'Course record' : q.crew ? 'In your crew' : num(q.hcp, 60) ? `Handicap ${shown(q.hcp)}` : when(Date.parse(q.at)), q.v | 0, () => this.ghostDoor(called(q.name), id), q.back === 'won' ? 'owed' : '')) : [h('p', {}, 'Nobody has left one here yet. Finish nine while you are logged in and yours is the first.')]));
    }).catch(() => list.replaceChildren(h('p', {}, 'No connection, so only your own are here.')));
  },
  // everything one person has
  async ghostsOf(name) {
    const G = this.g;
    this.page(poss(name).replace(/^(.*)$/, '$1 rounds'), h('p', { class: 'note', role: 'alert' }), h('p', {}, 'Looking them up'));
    const el = this.el.firstElementChild, d = await this.ask(null, () => G.net.call('ghost', { p_token: G.net.me ? G.net.me.token : null, p_do: 'of', p_name: name }));
    if (!d || !el.isConnected) return;
    const L = (d.list || []).filter((q) => COURSES.some((c) => c.id === q.course)), best = L.filter((q) => q.kind === 'best');
    this.page(`${poss(called(d.name))} rounds`, h('p', { class: 'note', role: 'alert' }), best.length ? COURSES.filter((c) => best.some((q) => q.course === c.id)).map((c) => { const q = best.find((x) => x.course === c.id); return h('button', { class: 'item', onclick: () => { G.sfx.tick(); this.ghostDoor(name, c.id); } }, h('div', {}, h('b', {}, c.name), h('small', {}, when(Date.parse(q.at)))), h('div', { class: 'v' }, String(q.v | 0))); }) : h('p', {}, `${called(d.name)} has not left a ghost anywhere yet.`));
  },
  async ghostDoor(name, id, kind = 'best') {
    const G = this.g, c = courseInfo(id);
    this.page('Play a ghost', h('p', { class: 'note', role: 'alert' }), h('p', {}, `Looking for ${poss(name)} round`), h('button', { class: 'btn wide', onclick: () => this.ghosts(G.course.id) }, 'Other ghosts'));
    const el = this.el.firstElementChild;
    if (!G.career.isOpen(c)) return void this.note(`${c.name} is not open to you yet. ${c.need ? G.career.gate(c) : ''}`);
    const d = await this.ask(null, () => G.net.call('ghost', { p_token: G.net.me ? G.net.me.token : null, p_do: 'get', p_name: name, p_course: id, p_kind: kind }));
    if (!el.isConnected) return;
    const g = d && readTape(d);
    if (g) this.ghostCard(g);
    else if (d) this.note('That one is too old to play.');
    else el.querySelectorAll('p')[1].remove();
  },
  ghostCard(g) {
    const G = this.g, C = G.career, c = courseInfo(g.c), H = C.courseHcp(g.c), d = g.own ? null : strokes([H, hcpAt(g.kit.hcp, g.c)], g.c), box = h('div', {}), here = G.course.id === g.c;
    const seg = (L, now, fn) => h('div', { class: 'tabs two' }, L.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === now), onclick: () => { G.sfx.tick(); fn(k); } }, t)));
    const go = h('button', { class: 'btn go wide', style: 'margin-top:14px', onclick: () => G.haunted(g) }, 'Tee off'), slot = this.slots(g.c, (at) => { G.slot = at; go.disabled = at === undefined; });
    const sky = g.c !== 'moon' && (g.u.sky[0] || g.u.sky[1]) ? `${skyName({ n: g.u.sky[0], r: g.u.sky[1] })}. ` : '', wind = here && G.course.data.wind ? forecast(g.c, g.u, G.course.data.wind).replace(/^Today: /, 'That day: ') : '', all = g.own ? null : g.won + g.lost;
    const draw = () => {
      const on = C.d.strokes !== 0, n = d ? d.map(sum) : [0, 0];
      box.replaceChildren(...(g.own || !d ? [] : [h('h2', { style: 'margin-top:20px' }, 'Strokes'), seg([[1, 'Use handicaps'], [0, 'Straight up']], on ? 1 : 0, (k) => { C.d.strokes = k; C.save(); draw(); }), h('p', {}, !on ? 'Nobody gets anything. Lowest score wins.' : n[0] ? `You get ${n[0]}, ${holesOf(d[0])}.` : n[1] ? `You give ${n[1]}, ${holesOf(d[1])}.` : 'No strokes either way.')]));
    };
    this.page(g.own ? (g.kind === 'best' ? 'Your best nine' : 'Your last nine') : g.name, h('p', {}, `${g.tot} at ${c.name}, ${when(g.at)}. ${sky || wind}`.trim()), all ? h('p', {}, `Between you: you ${g.won}, ${g.name} ${g.lost}.`) : null, h('p', { class: 'note', role: 'alert' }),
      g.pars ? this.sheetOf(g.pars, [[g.own ? 'You' : g.name, g.me]]) : null, g.other && !g.own ? h('div', { style: 'margin-top:12px' }, seg([['best', `Best, ${g.kind === 'best' ? g.tot : g.other.v | 0}`], ['last', `Latest, ${g.kind === 'last' ? g.tot : g.other.v | 0}`]], g.kind, (k) => { if (k !== g.kind) this.ghostDoor(g.name, g.c, k); })) : null,
      box, slot, go, h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.ghosts(g.c) }, 'Somebody else'));
    draw();
  },
  // send yours to somebody
  dare(o) {
    this.invite(`I shot ${o.tot} at ${courseInfo(o.c).name} on MUNI STAR. Play my ghost.`, `${HOME}?ghost=${encodeURIComponent(o.name)}&at=${o.c}`);
  },
});
