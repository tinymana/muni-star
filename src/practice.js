// The practice green, out behind the clubhouse. Six little holes, all the balls you want, and whoever else is there.
// Walk anywhere on it, or just off it, and hit one from where you are standing.
import * as THREE from 'three';
import { S, COURSES, courseInfo } from './course.js';
import { CLUBS, BALL_R, simulate } from './physics.js';
import { h, $ } from './ui.js';
import { clamp, toFeet } from './util.js';
import { Yard } from './yard.js';
import { called } from './trust.js';

const LAST = CLUBS.length - 1, NINE = CLUBS.findIndex((c) => c.id === '9I'), SAND = CLUBS.findIndex((c) => c.id === 'SW');
const FEET = [8, 4, 15, 12, 25, 6, 20, 35];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const ft = (m) => { const v = toFeet(m); return v < 1 ? `${Math.max(1, Math.round(v * 12))} ${Math.round(v * 12) < 2 ? 'inch' : 'inches'}` : `${Math.round(v)} ${Math.round(v) === 1 ? 'foot' : 'feet'}`; };
// one color each, so two people can mean the same hole
export const FLAGS = [['yellow', 0xf0cf1c], ['red', 0xd8281c], ['blue', 0x2f6fd0], ['white', 0xf4f1e6], ['orange', 0xf0791e], ['green', 0x39b54a]];

// Where the little holes go: the flattest spots, spread out. The same on every phone, because two people putt at the same one.
export function cupsOn(c, q) {
  const L = [], [gx, gz] = q.green, g = {}, out = [];
  for (let x = -24; x <= 24; x += 0.75) for (let z = -24; z <= 24; z += 0.75) {
    const p = { x: gx + x, z: gz + z };
    if (c.dist(p.x, p.z, 1) > -1.7) continue;
    c.gradAt(p.x, p.z, g);
    p.s = Math.hypot(g.x, g.z);
    if (p.s < 0.045) L.push(p);
  }
  if (!L.length) L.push({ x: gx, z: gz, s: 0 });
  out.push(L.reduce((a, p) => (Math.hypot(p.x - gx, p.z - gz) + p.s * 60 < Math.hypot(a.x - gx, a.z - gz) + a.s * 60 ? p : a)));
  while (out.length < FLAGS.length) {
    let best = null, far = 3.6;
    for (const p of L) {
      const d = Math.min(9, ...out.map((o) => Math.hypot(o.x - p.x, o.z - p.z))) - p.s * 40;
      if (d > far) [far, best] = [d, p];
    }
    if (!best) break;
    out.push(best);
  }
  return out.map((p, i) => ({ x: p.x, z: p.z, y: c.heightAt(p.x, p.z), i }));
}

export const Practice = {
  toGreen() {
    this.menus.clear();
    this.dropCrew();
    this.mode = 'green';
    this.round = this.hole = null;
    this.teed = false;
    this.strokes = 0;
    this.hs = { f: null, g: 0, p: 0 };
    this.sfx.setScene('play');
    this.newDay();
    this.wind.mph = 0;
    this.world.windMph = 1;
    const c = this.course, L = this.lobbyAt, i = c.holes.map((q, i) => [Math.hypot(q.green[0] - L[0], q.green[1] - L[1]), i]).sort((a, b) => a[0] - b[0])[0][1], q = (this.hole = c.holes[i]);
    this.drill = { i, k: 0, line: false, balls: [], tries: {}, good: {}, cups: cupsOn(c, q), at: 0 };
    this.world.pinFlags[i].visible = this.world.cups[i].visible = false;
    this.setCups();
    this.aimAt(0);
    this.ball = { x: q.green[0], z: q.green[1] };
    // walk on from the clubhouse side, putter in hand
    const g = this.drill.cups[0], a0 = Math.atan2(L[0] - g.x, L[1] - g.z) + (Math.random() - 0.5) * 1.3;
    let at = null;
    for (let r = 4; r < 40 && !at; r += 0.5) if (c.dist(g.x + Math.sin(a0) * r, g.z + Math.cos(a0) * r, 1) > -1.6) at = { x: g.x + Math.sin(a0) * (r - 0.5), z: g.z + Math.cos(a0) * (r - 0.5) };
    this.me = { ...(at || g), yaw: Math.atan2(g.x - (at || L).x, g.z - (at || { z: L[1] }).z) };
    this.parkBehind();
    this.held = LAST;
    this.hud(true);
    this.toWalk();
    this.snap = true;
    this.town = new Yard(this, this.drill.cups);
  },
  async meetAt(id) {
    if (id !== this.course.id) await this.go(id);
    if (this.course.id === id) this.toGreen();
  },
  // somebody is out there right now. Worth a line on the way in
  async fetchGreen(el) {
    if (this.career.d.town === 0) return;
    const d = await this.net.call('green', { p_token: this.net.me ? this.net.me.token : null }, { tries: 1 }).catch(() => null);
    const q = d && Array.isArray(d.L) && d.L.find((q) => COURSES.some((c) => c.id === q.c && this.career.isOpen(c)) && Array.isArray(q.who) && q.who.length);
    if (!q || !el.isConnected) return;
    const who = q.who.map(called).filter((n) => n !== 'Guest'), more = q.n - 1, at = q.c === this.course.id ? '' : ` at ${courseInfo(q.c).name}`;
    if (!who.length) return;
    const b = h('button', { class: 'btn wide here', onclick: () => { this.sfx.tick(); this.meetAt(q.c); } }, h('span', {}, h('b', {}, more > 1 ? `${who[0]} and ${more} others` : more && who[1] ? `${who[0]} and ${who[1]}` : who[0]), ` ${more ? 'are' : 'is'} on the practice green${at}`)), s = el.querySelector('.stack');
    if (s) s.before(b);
  },
  // the holes and their flags
  setCups() {
    const d = this.drill, W = this.world, g = (d.g = new THREE.Group()), pole = new THREE.CylinderGeometry(0.006, 0.006, 0.62, 6), tri = new THREE.BufferGeometry(), wht = new THREE.MeshLambertMaterial({ color: 0xf4eedb });
    tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.62, 0, 0, 0.47, 0, 0.21, 0.545, 0.02], 3));
    tri.computeVertexNormals();
    d.junk = [pole, tri, wht];
    d.cups.forEach((p, i) => {
      const hole = W.cups[0].clone(), stick = new THREE.Mesh(pole, wht), mat = new THREE.MeshLambertMaterial({ color: FLAGS[i][1], side: THREE.DoubleSide, emissive: FLAGS[i][1], emissiveIntensity: 0.12 }), flag = new THREE.Mesh(tri, mat);
      hole.visible = true;
      hole.position.set(p.x, p.y + 0.006, p.z);
      stick.position.set(p.x, p.y + 0.29, p.z);
      flag.position.set(p.x, p.y, p.z);
      flag.rotation.y = 0.7;
      stick.castShadow = flag.castShadow = true;
      g.add(hole, stick, flag);
      d.junk.push(mat);
    });
    W.scene.add(g);
  },
  aimAt(k) {
    const p = this.drill.cups[k];
    this.drill.at = k;
    this.course.setPin([p.x, p.z]);
  },
  // the cart waits off to the side, never in the way
  parkBehind() {
    const c = this.course, b = this.me, a0 = this.me.yaw + Math.PI;
    for (const r of [12, 16, 22, 30]) for (const o of [0.5, -0.5, 0.9, -0.9, 0.1, 1.3, -1.3]) {
      const x = b.x + Math.sin(a0 + o) * r, z = b.z + Math.cos(a0 + o) * r;
      if ([S.GREEN, S.FRINGE, S.SAND, S.WATER, S.OB, S.TEE].includes(c.surfaceAt(x, z)) || c.dist(x, z, 1) < 2 || c.dist(x, z, 3) < 3 || c.treesNear(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < 2.4)) continue;
      return this.cart.place(x, z, a0 + o + 1.2);
    }
  },

  // ---------- on foot ----------
  // what you can do from where you are standing
  strolling() {
    const Y = this.town, me = this.me, c = this.course;
    if (Y && Y.duel) return this.action(null, null, Y.duel.over ? null : 'Give up', () => Y.duel.quit());
    const p = Y && !Y.open && Y.close, s = c.surfaceAt(me.x, me.z), off = c.dist(me.x, me.z, 1), can = s === S.GREEN || s === S.FRINGE || (off < 26 && [S.FAIRWAY, S.ROUGH, S.SAND].includes(s));
    const held = s === S.GREEN || s === S.FRINGE || !can ? LAST : SAND;
    if (held !== this.held) {
      this.held = held;
      this.gripClub(CLUBS[held]);
      this.pose = 'walk';
    }
    const a = p ? ['Say hi', () => Y.menu(p)] : can ? [held === LAST ? 'Putt from here' : s === S.SAND ? 'Hit out of it' : 'Chip from here', () => this.dropOneHere()] : [null, null];
    this.eFn = a[1];
    this.action(a[0], a[1], 'Done', () => this.leaveGreen());
  },
  // a ball at your feet, and the hole you are looking at
  dropOneHere() {
    const c = this.course, me = this.me, s0 = c.surfaceAt(me.x, me.z), a = this.camYaw + this.orbit, at = { x: me.x + Math.sin(a) * 0.5, z: me.z + Math.cos(a) * 0.5 }, b = c.surfaceAt(at.x, at.z) === s0 && !this.drill.cups.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 0.5) ? at : { x: me.x, z: me.z };
    const cost = (p) => { const x = p.x - b.x, z = p.z - b.z, d = Math.hypot(x, z); return Math.abs(wrap(Math.atan2(x, z) - a)) * 2 + d * 0.05 + (d < 1.2 ? 9 : 0); };
    this.aimAt(this.drill.cups.reduce((x, p) => (cost(p) < cost(x) ? p : x)).i);
    this.sfx.tick();
    this.setTo(b);
  },
  setTo(b) {
    const d = this.drill;
    d.balls.forEach((m) => m.removeFromParent());
    d.balls = [];
    this.ball = { ...b };
    const s = this.course.surfaceAt(b.x, b.z), putt = s === S.GREEN || s === S.FRINGE;
    d.kind = putt ? 'putt' : s === S.SAND ? 'sand' : 'chip';
    d.flat = putt ? undefined : false;
    this.held = putt ? null : SAND;
    this.setDown();
    this.teach();
    if (putt) this.hint('chipout', 'Walk off the green to chip, or into the sand.', 5000, () => this.mode === 'green' && this.state === 'aim');
  },
  // the same thing again from somewhere new, without the walk
  spotNext() {
    const d = this.drill, c = this.course;
    for (let j = 0; j < 12; j++) {
      const n = d.cups.length, k = n > 1 ? (d.at + 1 + Math.floor(Math.random() * (n - 1))) % n : 0;
      this.aimAt(k);
      const b = this.findSpot(d.kind, d.k++);
      if (b && !d.cups.some((p) => Math.hypot(p.x - b.x, p.z - b.z) < 0.6) && !(this.town && this.town.taken(b))) return this.setTo(b);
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
    if (this.drill.line && !(this.town && this.town.duel)) this.dial();
    this.drillBar();
  },
  // the ball has stopped: say where it finished, and hand over another one
  greenShot() {
    const s = this.sim, d = this.drill, p = this.course.pin, b = this.prev, k = d.kind, Y = this.town, in_ = s.mode === 'holed', mine = in_ && Math.hypot(s.x - p.x, s.z - p.z) < 0.2;
    if (Y && s.mode === 'rest') Y.rest(s.x, s.z);
    this.feeling();
    if (Y && Y.duel && Y.duel.mine) return Y.duel.shot(mine ? 0 : Math.max(0.03, Math.hypot(s.x - p.x, s.z - p.z)), s);
    d.tries[k] = (d.tries[k] || 0) + 1;
    d.flat = this.lie === S.GREEN ? undefined : this.club.head === 'putter';
    const L = Math.hypot(p.x - b.x, p.z - b.z) || 1, ux = (p.x - b.x) / L, uz = (p.z - b.z) / L, ex = s.x - p.x, ez = s.z - p.z, long = ex * ux + ez * uz, side = ez * ux - ex * uz, off = Math.hypot(ex, ez);
    if (in_ || (k !== 'putt' && off < 1.83)) d.good[k] = (d.good[k] || 0) + 1;
    if (in_) {
      this.say(!mine ? 'In. Wrong hole, but in.' : k === 'putt' ? 'In.' : 'Holed it!', 2600);
      this.sfx.applause(k === 'putt' ? 0.2 : 0.9);
      if (Y) Y.saw(L);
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
    const d = this.drill, e = $('#drill'), b = (t, fn, on) => h('button', { class: 'chipbtn', 'aria-pressed': on == null ? null : String(on), onclick: () => { if (this.state !== 'aim') return; this.sfx.tick(); fn(); } }, t), duel = this.town && this.town.duel;
    e.replaceChildren(...(duel ? [] : [b('New spot', () => this.spotNext()), b(d.line ? 'Hide the line' : 'Show the line', () => { d.line = !d.line; this.pad.mark(null); this.line.visible = false; this.setDown(); }, d.line)]));
    const n = d.tries[d.kind] || 0, g = d.good[d.kind] || 0;
    $('#card').replaceChildren(duel ? h('span', {}, `$${duel.stake}, ${ft(this.toPin)}`) : n ? h('span', {}, d.kind === 'putt' ? `${g} of ${n} in` : `${g} of ${n} inside 6 feet`) : h('span', {}, ft(this.toPin)));
  },
  // a different wedge for the next one
  drillClub(d) {
    this.held = clamp(this.ci + d, NINE, LAST - 1);
    this.drill.flat = false;
    this.sfx.clubs();
    this.setDown();
  },
  // everything back the way it was. then is where to go next
  leaveGreen(then) {
    const d = this.drill, Y = this.town;
    if (Y && Y.duel && !Y.duel.over) Y.duel.quit();
    if (Y) Y.dispose();
    this.town = null;
    d.balls.forEach((b) => b.removeFromParent());
    d.g.removeFromParent();
    d.junk.forEach((q) => q.dispose());
    this.world.pinFlags[d.i].visible = this.world.cups[d.i].visible = true;
    this.course.setPin(this.pins[d.i]);
    this.unchat();
    this.pad.mark(null);
    this.line.visible = false;
    this.held = null;
    this.drill = null;
    this.flat = undefined;
    this.mode = null;
    this.reactBar();
    if (typeof then === 'function') {
      this.lobby();
      then();
    } else this.menus.home();
  },
};
