// The practice green: a real green, a putter, a wedge or a bunker shot, and nobody counting.
import * as THREE from 'three';
import { S } from './course.js';
import { CLUBS, BALL_R, simulate } from './physics.js';
import { h, $ } from './ui.js';
import { clamp, toFeet } from './util.js';

const KINDS = [['putt', 'Putt'], ['chip', 'Chip'], ['sand', 'Sand']];
const LAST = CLUBS.length - 1, NINE = CLUBS.findIndex((c) => c.id === '9I'), SAND = CLUBS.findIndex((c) => c.id === 'SW');
const FEET = [4, 8, 15, 25, 12, 35, 6, 20];
const ft = (m) => { const v = toFeet(m); return v < 1 ? 'inches' : `${Math.round(v)} ${Math.round(v) === 1 ? 'foot' : 'feet'}`; };

export const Practice = {
  toGreen() {
    this.menus.clear();
    this.mode = 'green';
    this.round = null;
    this.held = null;
    this.hs = { f: null, g: 0, p: 0 };
    this.sfx.setScene('play');
    this.newDay();
    this.wind.mph = 0;
    this.world.windMph = 1;
    const L = this.lobbyAt, near = this.course.holes.map((q, i) => [Math.hypot(q.green[0] - L[0], q.green[1] - L[1]), i]).sort((a, b) => a[0] - b[0])[0][1];
    this.drill = { kind: 'putt', i: near, k: 0, line: false, balls: [], tries: {}, good: {} };
    this.hud(true);
    this.greenAt(near);
    this.say('All the balls you want. Nobody is keeping score.', 4200);
    this.teach();
  },
  greenAt(i) {
    const c = this.course, d = this.drill;
    this.world.pinFlags[d.i].visible = true;
    d.i = i;
    this.hole = c.holes[i];
    c.setPin(this.pins[i]);
    this.spotNext();
  },
  // somewhere new to hit it from
  spotNext() {
    const d = this.drill;
    d.balls.forEach((b) => b.removeFromParent());
    d.balls = [];
    d.flat = d.kind === 'putt' ? undefined : false;
    this.ball = this.findSpot(d.kind, d.k++);
    if (!this.ball) {
      // no bunker by this one; walk to a green that has one
      const n = this.course.holes.length, was = d.i;
      for (let j = 1; j <= n && !this.ball; j++) {
        d.i = (was + j) % n;
        this.hole = this.course.holes[d.i];
        this.course.setPin(this.pins[d.i]);
        this.ball = this.findSpot(d.kind, 0);
      }
    }
    if (d.kind !== 'putt' && (this.held === null || d.was !== d.kind)) this.held = SAND;
    if (d.kind === 'putt') this.held = null;
    d.was = d.kind;
    this.parkBehind();
    this.setDown();
  },
  // the cart waits behind you, never in the way
  parkBehind() {
    const c = this.course, b = this.ball, a0 = Math.atan2(b.x - c.pin.x, b.z - c.pin.z);
    for (const r of [9, 12, 16, 22, 30]) for (const o of [0.5, -0.5, 0.9, -0.9, 0.1, 1.3, -1.3]) {
      const x = b.x + Math.sin(a0 + o) * r, z = b.z + Math.cos(a0 + o) * r;
      if ([S.GREEN, S.FRINGE, S.SAND, S.WATER, S.OB, S.TEE].includes(c.surfaceAt(x, z)) || c.dist(x, z, 1) < 2 || c.dist(x, z, 3) < 3 || c.treesNear(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < 2.4)) continue;
      return this.cart.place(x, z, a0 + o + 1.2);
    }
  },
  findSpot(kind, k) {
    const c = this.course, p = c.pin, want = FEET[k % FEET.length] * 0.3048;
    let best = null, low = 1e9;
    for (let n = 0; n < 700; n++) {
      const a = Math.random() * 6.283, r = kind === 'putt' ? want * (0.9 + Math.random() * 0.2) : kind === 'chip' ? 6 + Math.random() * 24 : 4 + Math.random() * 40, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, s = c.surfaceAt(x, z), g = c.dist(x, z, 1);
      if (kind === 'putt') {
        if (s === S.GREEN && g < -0.6) return { x, z };
        if (s === S.GREEN && Math.abs(g) < low) [low, best] = [Math.abs(g), { x, z }];
        continue;
      }
      if (kind === 'sand' ? s !== S.SAND || c.dist(x, z, 2) > -0.5 : ![S.FAIRWAY, S.ROUGH, S.FRINGE].includes(s) || g < 0.8 || g > 14) continue;
      if (c.dist(x, z, 3) < 2.5 || c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < 3)) continue;
      // not with a tree in the way
      if ([0.25, 0.5, 0.75].some((q) => c.treesNear(x + (p.x - x) * q, z + (p.z - z) * q).some((t) => Math.hypot(t.x - x - (p.x - x) * q, t.z - z - (p.z - z) * q) < 2))) continue;
      return { x, z };
    }
    return best;
  },
  setDown() {
    this.strokes = 0;
    this.teed = true;
    this.flat = this.drill.flat;
    this.putBall(false);
    this.address();
    if (this.drill.line) this.dial();
    this.drillBar();
  },
  // the ball has stopped: say where it finished, and hand over another one
  greenShot() {
    const s = this.sim, d = this.drill, p = this.course.pin, b = this.prev, k = d.kind;
    d.tries[k] = (d.tries[k] || 0) + 1;
    d.flat = this.lie === S.GREEN ? undefined : this.club.head === 'putter';
    const in_ = s.mode === 'holed', L = Math.hypot(p.x - b.x, p.z - b.z) || 1, ux = (p.x - b.x) / L, uz = (p.z - b.z) / L, ex = s.x - p.x, ez = s.z - p.z, long = ex * ux + ez * uz, side = ez * ux - ex * uz, off = Math.hypot(ex, ez);
    if (in_ || (k !== 'putt' && off < 1.83)) d.good[k] = (d.good[k] || 0) + 1;
    if (in_) {
      this.say(k === 'putt' ? 'In.' : 'Holed it!', 2600);
      this.sfx.applause(k === 'putt' ? 0.2 : 0.9);
    } else if (s.mode === 'water') this.say('Wet.', 2600);
    else {
      const a = Math.abs(long) < 0.15 ? null : `${ft(Math.abs(long))} ${long > 0 ? 'long' : 'short'}`, w = Math.abs(side) < 0.15 ? null : `${ft(Math.abs(side))} ${side > 0 ? 'right' : 'left'}`, t = [a, w].filter(Boolean).join(', ') || 'Right there';
      this.say(`${t[0].toUpperCase()}${t.slice(1)}.`, 3200);
      this.leaveBall(s);
    }
    this.ball = { ...b };
    this.setDown();
  },
  // the last few stay where they stopped, so you can see your pattern
  leaveBall(s) {
    const d = this.drill, m = new THREE.Mesh(this.world.ball.geometry, this.world.ballMat);
    m.position.set(s.x, this.course.heightAt(s.x, s.z) + BALL_R, s.z);
    m.quaternion.copy(this.world.ball.quaternion);
    m.scale.setScalar(1.35);
    this.world.scene.add(m);
    d.balls.push(m);
    if (d.balls.length > 8) d.balls.shift().removeFromParent();
  },
  // work out the line and the pace the way a good player would, then show both
  dial() {
    const c = this.course, b = this.ball, p = c.pin, putt = this.club.head === 'putter', want = this.toPin + (putt ? 0.3 : -0.3), e = putt ? 1 / 1.6 : 1, still = { x: 0, z: 0 };
    let aim = Math.atan2(p.x - b.x, -(p.z - b.z)), top = putt ? 0.5 : clamp((want / this.club.carry) * 0.8, 0.1, 1), r = null;
    const run = (every) => {
      this.aim = aim;
      return simulate(c, b, this.launch(top, 0, null), still, { cup: false, every });
    };
    for (let i = 0; i < 9; i++) {
      r = run(90).rest;
      const ex = r.x - b.x, ez = r.z - b.z, went = Math.hypot(ex, ez) || 0.01;
      aim += clamp(Math.atan2(p.x - b.x, -(p.z - b.z)) - Math.atan2(ex, -ez), -0.3, 0.3) * 0.85;
      top = clamp(top * clamp((want / went) ** e, 0.6, 1.6), 0.04, 1.1);
    }
    this.aim = aim;
    this.pad.mark(top);
    this.lineDirty = putt;
    if (putt) return;
    // through the air: draw the flight itself
    const P = run(5).pts, A = this.line.geometry.attributes.position.array, n = Math.min(240, P.length / 3), j = P.length / 3 / n;
    for (let i = 0; i < n; i++) {
      const o = Math.floor(i * j) * 3;
      A.set([P[o], Math.max(P[o + 1], c.heightAt(P[o], P[o + 2]) + 0.014), P[o + 2]], i * 3);
    }
    this.line.geometry.attributes.position.needsUpdate = true;
    this.line.geometry.setDrawRange(0, n);
    this.line.visible = true;
  },
  drillBar() {
    const d = this.drill, e = $('#drill'), b = (t, fn, on) => h('button', { class: 'chipbtn', 'aria-pressed': on == null ? null : String(on), onclick: () => { if (this.state !== 'aim') return; this.sfx.tick(); fn(); } }, t);
    e.replaceChildren(
      h('div', { class: 'seg' }, KINDS.map(([k, t]) => b(t, () => { d.kind = k; d.k = 0; this.spotNext(); }, d.kind === k))),
      b('New spot', () => this.spotNext()),
      b('Next green', () => { d.k = 0; this.greenAt((d.i + 1) % this.course.holes.length); }),
      b(d.line ? 'Hide the line' : 'Show the line', () => { d.line = !d.line; this.pad.mark(null); this.line.visible = false; this.setDown(); }, d.line));
    const n = d.tries[d.kind] || 0, g = d.good[d.kind] || 0;
    $('#card').replaceChildren(n ? h('span', {}, d.kind === 'putt' ? `${g} of ${n} in` : `${g} of ${n} inside 6 feet`) : h('span', {}, `Green ${this.hole.n}, ${Math.round(toFeet(this.toPin))} feet`));
  },
  // a different wedge for the next one
  drillClub(d) {
    this.held = clamp(this.ci + d, NINE, LAST - 1);
    this.drill.flat = false;
    this.sfx.clubs();
    this.setDown();
  },
  leaveGreen() {
    const d = this.drill;
    d.balls.forEach((b) => b.removeFromParent());
    this.world.pinFlags[d.i].visible = true;
    this.pad.mark(null);
    this.line.visible = false;
    this.held = null;
    this.drill = null;
    this.flat = undefined;
    this.mode = null;
    this.menus.home();
  },
};
