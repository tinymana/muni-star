// Somebody else out on the course: a local, or a friend on another phone. Same body, same clubs, same ball physics as you.
import * as THREE from 'three';
import { loadBody, Human, gait } from './human.js';
import { BallSim, CLUBS, BALL_R, manyCups } from './physics.js';
import { Cart } from './cart.js';
import { S } from './course.js';
import { h, $ } from './ui.js';
import { MERCH } from './merch.js';
import { paintBall, setBall, turnBall, clean } from './ball.js';
import { Actor } from './moves.js';
import { MARKERS, build, jiggle, beside, put } from './markers.js';
import { clamp, damp, lerp, smoothstep, easeOutCubic } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const MODEL = (c) => (c.id === 'DR' ? 'driver' : c.head === 'wood' ? 'wood' : c.head === 'putter' ? 'putter' : ['GW', 'SW', 'LW', 'PW'].includes(c.id) ? 'wedge' : 'iron');
export const LEN = { driver: 1.02, wood: 0.97, iron: 0.85, wedge: 0.82, putter: 0.736 };
// one ball color each, so you can tell whose is whose
export const BALLS = ['#f6f5f0', '#ffd21f', '#ff6a3d', '#ff7ac8'];

export class Mate {
  constructor(G, o) {
    this.G = G;
    this.name = o.name;
    this.seat = o.seat ?? 1;
    this.look = o.look || {};
    this.cartOn = o.cart || null;
    this.near = o.near || 240; // how close before you can read their name
    this.away = false;
    this.sight = 260;
    this.orbOf = MERCH[o.orb] || o.orb === 'gold' ? o.orb : null;
    this.color = o.color || BALLS[this.seat % 4];
    this.mark = clean(o.mark);
    this.mkId = Object.hasOwn(MARKERS, o.mk || '') ? o.mk : 'penny';
    this.mode = 'stand'; // stand, walk, ride (your passenger), drive (own cart), swing
    this.x = this.z = this.yaw = 0;
    this.vel = this.phase = 0;
    this.t = Math.random() * 9;
    this.ball = null; // where it lies
    this.goal = null;
    this.held = null;
    this.live = false;
    this.tag = h('div', { class: 'mate', hidden: true }, h('i', { style: `background:${this.color}` }), this.name);
    $('#tags').append(this.tag);
  }

  repaint() {
    const n = this.G.sky.n;
    paintBall(this.mat, this.orbOf, n, { mark: this.mark, color: this.orbOf ? null : this.color });
  }

  async load() {
    const G = this.G, w = G.world, d = await loadBody(this.look.sex || 'male', this.look);
    if (this.gone || G.world !== w) return this;
    this.man = new Human(d, this.look);
    this.man.bubble(!!G.moon);
    this.club = new THREE.Group();
    this.parts = {};
    for (const n in LEN) this.club.add((this.parts[n] = w.prop(n)));
    this.club.scale.z = this.man.side;
    this.mat = w.ballMat.clone();
    this.repaint();
    this.orb = new THREE.Mesh(w.ball.geometry, this.mat);
    this.orb.castShadow = true;
    this.tee = w.prop('tee');
    this.orb.visible = this.tee.visible = this.club.visible = false;
    if (this.cartOn) {
      this.cart = new Cart(w, G.course);
      this.cart.skin.set(this.cartOn);
      this.cart.g.visible = false;
    }
    w.scene.add(this.man.root, this.club, this.orb, this.tee);
    this.grip(0);
    this.stand();
    this.live = true;
    return this;
  }
  dispose() {
    this.gone = true;
    this.tag.remove();
    if (!this.live) return;
    this.live = false;
    [this.man.root, this.club, this.orb, this.tee, this.mk].forEach((o) => o && o.removeFromParent());
    if (this.mk) this.mk.dispose();
    this.man.dispose();
    this.mat.dispose();
    if (this.cart) this.cart.g.removeFromParent();
  }

  // ---------- where they are ----------
  put(x, z, yaw = this.yaw) {
    [this.x, this.z, this.yaw] = [x, z, yaw];
    this.goal = null;
    this.vel = 0;
    this.mode = this.mode === 'swing' ? 'swing' : 'stand';
    this.stand();
  }
  stand() {
    if (!this.man) return;
    const r = this.man.root;
    if (r.parent !== this.G.world.scene) this.G.world.scene.add(r);
    r.scale.setScalar(this.man.look.height || 1);
    r.position.set(this.x, this.G.course.heightAt(this.x, this.z), this.z);
    r.rotation.set(0, this.yaw, 0);
  }
  far() {
    const c = this.G.cam.position;
    return Math.hypot(this.x - c.x, this.z - c.z);
  }
  // walk there, or if it is a long way and you are not looking, just be there
  go(x, z, then) {
    const d = Math.hypot(x - this.x, z - this.z);
    if (this.mode === 'ride') this.alight();
    if (d > 26) {
      const a = Math.atan2(x - this.x, z - this.z), k = Math.min(9, d);
      this.put(x - Math.sin(a) * k, z - Math.cos(a) * k, a);
    }
    this.goal = { x, z, then };
    this.mode = 'walk';
  }
  hop(cart = this.G.cart) {
    // into the seat beside you, or beside whoever is driving
    if (!this.live || this.mode === 'swing' || this.mode === 'fly') return;
    this.car = cart;
    this.mode = 'ride';
    this.goal = null;
    this.club.visible = false;
    cart.seat2.add(this.man.root);
    this.man.root.position.set(0, 0, 0);
    this.man.root.rotation.set(0, 0, 0);
    this.man.fade(0.3);
  }
  alight() {
    if (this.mode !== 'ride') return;
    const k = this.car || this.G.cart;
    this.mode = 'stand';
    this.put(k.x - Math.cos(k.yaw) * 1.35, k.z + Math.sin(k.yaw) * 1.35, k.yaw);
    this.man.fade(0.3);
  }

  // their own cart, somewhere on its way to where they last said they were
  drive(x, z, yaw, v) {
    if (!this.cart) return;
    if (this.mode !== 'drive') {
      this.mode = 'drive';
      this.goal = null;
      this.club.visible = false;
      this.cart.g.visible = true;
      this.cart.seat.add(this.man.root);
      this.man.root.position.set(0, 0, 0);
      this.man.root.rotation.set(0, 0, 0);
      if (Math.hypot(this.cart.x - x, this.cart.z - z) > 30) this.cart.place(x, z, yaw);
    }
    this.road = { x, z, yaw, v, t: 0 };
  }
  // out of the cart
  off() {
    if (this.mode !== 'drive') return;
    const k = this.cart;
    this.mode = 'stand';
    k.v = 0;
    this.put(k.x + Math.cos(k.yaw) * 1.35, k.z - Math.sin(k.yaw) * 1.35, k.yaw);
    this.man.fade(0.3);
  }
  roll(dt) {
    const k = this.cart, r = this.road, f = 1 - Math.exp(-4.5 * dt);
    r.t += dt;
    // carry on the way they were going until the next word arrives
    const e = Math.min(r.t, 0.8) * r.v, tx = r.x + Math.sin(r.yaw) * e, tz = r.z + Math.cos(r.yaw) * e, dy = wrap(r.yaw - k.yaw);
    if (Math.hypot(tx - k.x, tz - k.z) > 40) k.place(tx, tz, r.yaw);
    k.x += (tx - k.x) * f;
    k.z += (tz - k.z) * f;
    k.yaw += dy * f;
    k.v = damp(k.v, r.t > 1.6 ? 0 : r.v, 4, dt);
    k.steer = damp(k.steer, clamp(-dy * 1.6, -1, 1), 6, dt);
    k.surface = this.G.course.surfaceAt(k.x, k.z);
    k.settle(1 - Math.exp(-12 * dt), dt);
    [this.x, this.z, this.yaw] = [k.x, k.z, k.yaw];
  }

  // ---------- hitting it ----------
  grip(i) {
    this.ci = i;
    const k = CLUBS[i], m = MODEL(k);
    for (const n in this.parts) this.parts[n].visible = n === m;
    this.man.setClub(LEN[m], m === 'putter');
  }
  lay(x, z, tee) {
    // set the ball down
    const c = this.G.course, y = c.heightAt(x, z), lie = c.surfaceAt(x, z);
    this.ball = { x, z };
    if (!this.live) return;
    this.orb.visible = true;
    this.orb.position.set(x, y + BALL_R + (tee ? 0.047 : lie === S.ROUGH ? -0.006 : 0), z);
    this.tee.visible = !!tee;
    this.tee.position.set(x, y - 0.005, z);
    const green = lie === S.GREEN && !tee;
    if (green && !this.mk) this.G.world.scene.add((this.mk = build(this.mkId, this.G.world.env)));
    if (!this.mk) return;
    this.mk.userData.on = green;
    if (green) put(this.mk, beside(c, this.ball));
  }
  address(aim) {
    const m = this.man, a = (Math.PI / 2) * m.side - aim, s = m.look.height || 1, bx = m.ball.x * s * m.side, bz = m.ball.z * s, C = Math.cos(a), Sn = Math.sin(a), c = this.G.course;
    this.x = this.ball.x - (bx * C + bz * Sn);
    this.z = this.ball.z - (-bx * Sn + bz * C);
    this.yaw = a;
    const y0 = c.heightAt(this.x, this.z), yb = c.heightAt(this.ball.x, this.ball.z);
    this.stand();
    m.root.position.y = lerp(y0, yb, 0.35);
  }
  // q: { ci, aim, top, l (launch), id, w (wind), tee, look (seconds over the ball), cup }
  hit(q, done) {
    if (!this.live) {
      // still loading their clothes: just work out where it went
      const s = this.simFor(q);
      let n = 0;
      while ((s.mode === 'air' || s.mode === 'roll') && n++ < 9000) s.step();
      return done && done(s);
    }
    if (this.mode === 'ride') this.alight();
    this.off();
    this.goal = null;
    this.mode = 'swing';
    this.q = { ...q, t: -(q.look ?? 0.9), done, spins: q.spins || [] };
    this.grip(q.ci);
    this.lay(this.ball.x, this.ball.z, q.tee);
    this.man.fade(0.35);
    this.address(q.aim);
    setBall(this.orb, q.aim);
    Object.assign(this.orb.userData, { x: this.ball.x, z: this.ball.z });
    this.club.visible = true;
  }
  simFor(q) {
    const G = this.G, s = new BallSim(G.course, q.w || { x: 0, z: 0 }, { onEvent: (t, d) => this.onBall(t, d), cupMul: q.cup || 1, trees: true });
    if (G.drill) s.hole = manyCups(G.course, G.drill.cups, s);
    s.place(this.ball.x, this.ball.z);
    s.launch(q.l, q.id || 0);
    return s;
  }
  onBall(t, d) {
    if (t === 'tree' || t === 'trunk') this.treed = 1;
    if (!this.live || !this.sim) return;
    if (t === 'roof') return this.G.clang(this.sim.x, this.sim.z, d);
    const G = this.G, s = this.sim, far = V(s.x, s.y, s.z).distanceTo(G.cam.position), k = clamp(30 / Math.max(far, 1), 0, 0.8);
    if (k < 0.08) return;
    if (t === 'bounce' && far < 70) G.sfx.land(d.surface === S.SAND ? 'sand' : d.surface === S.GREEN || d.surface === S.FRINGE ? 'green' : 'turf', (d.impact / 16) * k);
    else if (t === 'water') G.sfx.splash();
    else if (t === 'holed') G.sfx.cup();
  }

  // ---------- every frame ----------
  step(dt) {
    if (!this.live) return;
    if (this.away) return this.vanish();
    const m = this.man, G = this.G, c = G.course;
    this.t += dt;
    const d = this.far(), seen = d < this.sight;
    m.tick(dt, false);
    if (this.mode === 'walk') this.walk(dt);
    else if (this.mode === 'drive') this.roll(dt);
    if (this.mode === 'ride') {
      m.ride(this.t);
      if (this.car !== G.cart) [this.x, this.z, this.yaw] = [this.car.x, this.car.z, this.car.yaw];
    }
    else if (this.mode === 'drive') m.drive(this.cart.steer * m.side);
    else if (this.mode === 'swing') this.swing(dt);
    else if (this.mode === 'sit') m.lounge(this.t, this.raise || 0);
    else if (this.actQ && this.doing(dt)) { /* in the middle of something */ }
    else if (this.vel > 0.05) m.walk(this.phase, this.vel);
    else if (this.duck > 0) {
      this.duck -= dt;
      m.kneel(smoothstep(0, 0.3, this.duck) * 0.72);
    } else if (this.joy > 0) {
      this.joy -= dt;
      m.mood = 1;
      m.cheer(this.t, smoothstep(0, 0.35, this.joy) * smoothstep(1.9, 1.5, this.joy));
    } else if (this.hi > 0) {
      this.hi -= dt;
      m.hello(this.t, smoothstep(0, 0.35, this.hi) * smoothstep(2.4, 2.0, this.hi));
    } else if (d < 120) m.idle(this.t);
    if (this.mode !== 'swing' && !this.actQ) this.club.visible = false;
    if (this.sim) this.flight(dt);
    if (this.mk) {
      const u = this.mk.userData, b = G.sim, P = this.mk.position;
      if ((this.mk.visible = !!u.on && this.orb.visible && d < 60)) jiggle(this.mk, dt, b && b.mode === 'roll' ? clamp(1 - Math.hypot(b.x - P.x, b.z - P.z) / 1.4, 0, 1) : 0);
    }
    // never stand inside you, or between you and your shot
    const mine = G.man.root.position, close = Math.hypot(this.x - mine.x, this.z - mine.z);
    const cam = G.cam.position, inWay = ['aim', 'back', 'down', 'fly', 'done'].includes(G.state) && (close < 1.15 || (this.mode !== 'swing' && close < 7 && this.blocks(cam)));
    m.root.visible = seen && !(inWay && this.mode !== 'ride') && G.state !== 'bag' && !G.crouch;
    if (!m.root.visible) this.club.visible = false;
    // a ball is tiny; keep it a couple of dots wide when it matters
    const B = this.orb;
    if (B.visible) {
      const bd = B.position.distanceTo(cam), px = (2 * Math.tan((G.cam.fov * Math.PI) / 360)) / G.world.post.main.height, want = this.sim ? 2.4 : clamp(1.5 - bd / 60, 0, 1.2);
      B.scale.setScalar(Math.max(1, (want * bd * px) / BALL_R));
    }
    this.label(d, seen);
  }
  // not out here just now
  vanish() {
    this.man.root.visible = this.club.visible = this.orb.visible = this.tee.visible = false;
    if (this.mk) this.mk.visible = false;
    this.tag.hidden = true;
    this.sim = null;
    if (this.cart) this.cart.g.visible = false;
  }
  blocks(cam) {
    const G = this.G, a = G.aim, b = G.ball;
    if (!b) return false;
    const dx = this.x - cam.x, dz = this.z - cam.z, f = dx * Math.sin(a) - dz * Math.cos(a), s = Math.abs(dx * Math.cos(a) + dz * Math.sin(a));
    return f > 0 && f < 16 && s < 0.9 + f * 0.05;
  }
  label(d, seen) {
    const G = this.G, e = this.tag, on = seen && this.man.root.visible && d > 1.6 && d < this.near && !$('#hud').hidden && this.mode !== 'ride' && !['back', 'down', 'fly'].includes(G.state);
    if (!on) return void (e.hidden || (e.hidden = true));
    const q = this.tv || (this.tv = V());
    this.man.root.getWorldPosition(q);
    q.y += (this.mode === 'drive' ? 2.25 : this.mode === 'sit' ? 1.5 : 1.98 * (this.look.height || 1)) + d * 0.012;
    q.project(G.cam);
    const off = q.z > 1 || Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05;
    if (e.hidden !== off) e.hidden = off;
    if (off) return;
    // the whole name stays on the screen
    if (this.tagT !== e.textContent) [this.tagT, this.tagW] = [e.textContent, e.offsetWidth / 2 + 8];
    e.style.transform = `translate(${clamp((q.x * 0.5 + 0.5) * innerWidth, this.tagW, innerWidth - this.tagW).toFixed(1)}px, ${((0.5 - q.y * 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
    const y = (0.5 - q.y * 0.5) * innerHeight, B = G.sayBox;
    e.style.opacity = B && G.t < (G.sayEnd || 0) && y > B[0] && y < B[1] ? 0 : clamp(1.5 - d / 200, 0.45, 1);
  }
  walk(dt) {
    const g = this.goal, c = this.G.course;
    if (!g) return void (this.mode = 'stand');
    const dx = g.x - this.x, dz = g.z - this.z, d = Math.hypot(dx, dz);
    if (d < 0.35) {
      this.goal = null;
      this.vel = 0;
      this.mode = 'stand';
      this.man.fade(0.3);
      if (g.then) g.then();
      return;
    }
    this.vel = damp(this.vel, d > 15 ? 4.8 : d > 9 ? 3.1 : d > 1.6 ? 1.5 : 0.9, 3, dt);
    this.yaw += wrap(Math.atan2(dx, dz) - this.yaw) * (1 - Math.exp(-7 * dt));
    const k = Math.min(this.vel * dt, d);
    let nx = this.x + (dx / d) * k, nz = this.z + (dz / d) * k;
    for (const t of c.treesNear(nx, nz)) {
      const ex = nx - t.x, ez = nz - t.z, e = Math.hypot(ex, ez), r = t.tr + 0.35;
      if (e < r) [nx, nz] = [t.x + (ex / e) * r - (ez / e) * k, t.z + (ez / e) * r + (ex / e) * k];
    }
    [this.x, this.z] = [nx, nz];
    this.phase += dt * gait(this.vel / (this.man.root.scale.y || 1)).rate;
    this.stand();
  }
  swing(dt) {
    const q = this.q, m = this.man, putt = CLUBS[q.ci].head === 'putter', top = clamp(q.top, 0.05, 1), T = putt ? 0.7 : 0.62 + 0.2 * top, D = putt ? 0.34 : 0.27;
    q.t += dt;
    if (q.t < 0) m.swing('back', (0.5 + 0.5 * Math.sin(this.t * 1.5)) * 0.01);
    else if (q.t < T) m.swing('back', smoothstep(0, T, q.t) * top);
    else if (q.t < T + D) m.swing('down', Math.pow((q.t - T) / D, putt ? 1 : 1.25), top);
    else {
      if (!q.off) {
        q.off = true;
        this.sim = this.simFor(q);
        this.tee.visible = false;
        this.flown = 0;
        const G = this.G, d = this.far(), k = clamp(22 / Math.max(d, 8), 0, 0.8);
        if (k > 0.1) G.sfx.impact(CLUBS[q.ci].head, top * k * (q.hush || 1), CLUBS[q.ci].id, G.course.surfaceAt(this.ball.x, this.ball.z) === S.SAND);
      }
      const u = (q.t - T - D) / (putt ? 0.55 : 0.85);
      m.swing('thru', easeOutCubic(clamp(u, 0, 1)), putt ? top : Math.min(1, top * 1.12));
      if (u > 2.4 && !this.sim) {
        this.mode = 'stand';
        m.fade(0.4);
        return;
      }
    }
    this.placeClub();
  }
  placeClub() {
    const m = this.man, g = this.club;
    m.root.updateMatrixWorld(true);
    const L = V(m.side, 1, 1), up = m.clubDir.clone().negate().multiply(L), fx = m.clubFace.clone().multiply(L), z = V().crossVectors(fx, up);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fx, up, z)).premultiply(m.root.quaternion);
    m.clubAt(g.position).multiply(L).applyMatrix4(m.root.matrixWorld);
  }
  flight(dt) {
    const s = this.sim, q = this.q;
    // swipes made on another phone land on the same instant of the same flight
    s.advance(dt, () => { while (q.spins.length && q.spins[0][0] <= s.tick) { const [, b, k] = q.spins.shift(); s.addSpin(b, k); } });
    this.flown += dt;
    this.orb.position.set(s.x, s.y, s.z);
    turnBall(this.orb, s, dt);
    if (s.mode === 'air' || s.mode === 'roll') return;
    this.sim = null;
    if (s.mode === 'water' || s.mode === 'holed') this.orb.visible = false;
    if (s.mode === 'rest') this.ball = { x: s.x, z: s.z };
    if (q.done) q.done(s);
  }
}
Object.assign(Mate.prototype, Actor);
