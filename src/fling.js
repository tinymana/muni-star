// Throwing a club. It does not help, except that it does. After a bad one there is a button, for a moment, and nobody will stop you.
// Then you have to go and get it. Out of a tree, sometimes. Out of the lake, never.
import * as THREE from 'three';
import { CLUBS } from './physics.js';
import { S } from './course.js';
import { MODEL } from './mates.js';
import { MOVES } from './moves.js';
import { STRICT } from './manners.js';
import { clamp, toYards } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, pick = (L) => L[Math.floor(Math.random() * L.length)], WAIT = 13;
export const LETGO = 0.58;
const SEEN = ['Good distance. Wrong thing.', 'You kept your head down on that one.', 'That was the best swing I have seen you make.', 'I would play it where it lies.', 'Nice tempo. Finally.', 'Fore. I guess.'];
const HOME = ['Somebody ran your {} up. They did not say anything. They wanted to.', 'Your {} was leaning on the tee box when you got here. So was a note.', 'The kid brings you your {}. He found it by the noise.'];
const name = (k) => CLUBS[k].name.toLowerCase().replace(/^(\d+) /, '$1-');

export const Fling = {
  // something went wrong, and you are still holding it
  steam() {
    const r = this.round;
    if (r && !r.cup && this.held !== null && CLUBS[this.held].head !== 'putter' && !(r.flung && r.flung.k === this.held)) this.madT = this.t + WAIT;
  },
  mayFling() {
    return this.madT > this.t && !!this.round && !this.round.flung && this.held !== null && !this.mv && !this.dip && !(this.crew && !this.crew.concede);
  },
  fling() {
    if (!this.mayFling()) return;
    this.madT = 0;
    this.hurl = { k: this.held, t: 0, out: false };
    this.act('heave');
  },
  flingStep(dt) {
    const h = this.hurl, r = this.round;
    if (h && !h.out) {
      h.t += dt;
      if (this.state !== 'walk' || !this.mv || this.mv.id !== 'heave') return void (this.hurl = null); // thought better of it
      if (this.mv.t >= LETGO) this.letGo(h);
    }
    if (h && h.out) {
      this.clubMesh.visible = false;
      if (h.air) this.tumble(h, dt);
      else if ((h.rest += dt) > 1.5) {
        this.hurl = null;
      }
    }
    // lying where you left it, also after a reload
    const f = r && r.flung;
    if (f && !this.hurl && !this.flung && f.w !== 'water') this.flung = this.clubLying(f);
    if (!f && this.flung && !this.hurl) {
      this.flung.removeFromParent();
      this.flung = null;
    }
  },
  clubLying(f) {
    const m = this.world.prop(MODEL(CLUBS[f.k]));
    m.position.set(...f.p);
    m.quaternion.set(...f.q);
    this.world.scene.add(m);
    return m;
  },
  letGo(h) {
    const g = this.clubMesh, m = this.world.prop(MODEL(CLUBS[h.k])), a = this.me.yaw, moon = !!this.moon;
    g.updateMatrixWorld(true);
    m.position.setFromMatrixPosition(g.matrixWorld);
    m.quaternion.copy(g.quaternion);
    this.world.scene.add(m);
    this.flung = m;
    const v = 12.5 + Math.random() * 4.5, w = a + (Math.random() - 0.5) * 0.35;
    Object.assign(h, { out: true, air: true, rest: 0, from: { ...this.me }, v: V(Math.sin(w) * v, 7.6 + Math.random() * 2.2, Math.cos(w) * v), ax: V(Math.cos(a), 0, -Math.sin(a)), spin: 9 + Math.random() * 5, g: moon ? 1.62 : 9.8, trees: new Set(), hits: 0 });
    this.held = null;
    this.sfx.whoosh(1);
  },
  tumble(h, dt) {
    const m = this.flung, p = m.position, c = this.course, n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n;
    for (let i = 0; i < n && h.air; i++) {
      h.v.y -= h.g * d;
      p.addScaledVector(h.v, d);
      m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(h.ax, h.spin * d));
      for (const t of c.treesNear(p.x, p.z)) {
        const k = ((p.x - t.x) ** 2 + (p.z - t.z) ** 2) / (t.r * t.r) + ((p.y - t.cy) / t.rv) ** 2;
        if (k > 0.75 || h.trees.has(t)) continue;
        h.trees.add(t);
        this.sfx.play('tree', 0.7);
        h.v.multiplyScalar(0.45);
        h.spin *= 0.6;
        if (Math.random() < 0.5) return this.stuckUp(h, t);
      }
      const y = c.heightAt(p.x, p.z);
      if (p.y > y + 0.06) continue;
      const sf = c.surfaceAt(p.x, p.z);
      if (sf === S.WATER || (c.hasWater && y < c.waterLevel - 0.02)) return this.clubDown(h, 'water');
      p.y = y + 0.06;
      if (h.hits++ > 1 || Math.abs(h.v.y) < 1.4) return this.clubDown(h, 'grass');
      this.sfx.play('clack', 0.35);
      h.v.y = Math.abs(h.v.y) * 0.32;
      h.v.x *= 0.5;
      h.v.z *= 0.5;
      h.spin *= -0.45;
    }
  },
  stuckUp(h, t) {
    h.tree = { x: t.x, z: t.z };
    this.flung.quaternion.setFromEuler(new THREE.Euler(0.3, Math.random() * 6, 1.1));
    this.clubDown(h, 'tree');
  },
  clubDown(h, w) {
    const m = this.flung, p = m.position, r = this.round, C = this.career, yd = Math.round(toYards(hyp(p.x - h.from.x, p.z - h.from.z))), best = C.g.flung || 0, what = name(h.k);
    h.air = false;
    if (w === 'grass') {
      // flat, whichever way it was pointing
      const y = new THREE.Euler().setFromQuaternion(m.quaternion, 'YXZ').y;
      m.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, y, 'YXZ'));
      p.y = this.course.heightAt(p.x, p.z) + 0.03;
      this.sfx.play('land', 0.5);
    } else if (w === 'water') {
      this.world.burst(p.x, this.course.waterLevel, p.z, { x: 0, z: 0 }, 'water');
      this.sfx.play('splash', 0.8);
      m.removeFromParent();
      this.flung = null;
    }
    if (r) r.flung = { k: h.k, w, i: r.i, p: p.toArray().map((q) => +q.toFixed(2)), q: m.quaternion.toArray().map((q) => +q.toFixed(3)), t: h.tree || null };
    r.vent = 1;
    if (yd > best) C.g.flung = yd;
    C.save();
    this.keep();
    const t = w === 'water' ? `Your ${what} is in the lake. It did not float.` : w === 'tree' ? `Your ${what} lives in a tree now.` : yd > best && best ? `${yd} yards. Your longest ${what} ever, in a way.` : `${yd} yards. Go and get it.`;
    this.say(t, 3200);
    setTimeout(() => this.round === r && this.sawThat(), 3600);
  },
  // somebody always sees it
  sawThat() {
    const M = this.mind, w = M && M.on && M.who('div'), T = STRICT[this.course.id] || 0;
    if (T) this.career.know(this.course.id, -0.4 * T);
    if (!w || (!w.mate && !T)) return;
    this.say(`${w.name}${w.mate ? '' : ', from the next fairway'}: ${pick(SEEN)}`, 3400);
    if (w.mate) this.showFace(w.name, 2, w.mate);
  },
  // you go and get it
  clubPrompt(p) {
    const r = this.round, f = r && r.flung;
    if (!f || this.hurl || f.w === 'water') return null;
    if (f.w === 'tree') return f.t && hyp(p.x - f.t.x, p.z - f.t.z) < 3.4 ? ['Shake the tree', () => this.shake()] : null;
    return hyp(p.x - f.p[0], p.z - f.p[2]) < 2.6 ? ['Pick it up', () => this.fetchClub()] : null;
  },
  shake() {
    const f = this.round.flung, m = this.flung;
    this.sfx.play('tree', 0.9);
    f.n = (f.n || 0) + 1;
    if (!m || (f.n < 4 && Math.random() < 0.45)) return void this.say(pick(['A pine cone. Try again.', 'Leaves. Mostly leaves.', 'Something up there moved, and it was not the club.']), 2200);
    const x = f.p[0] * 0.7 + f.t.x * 0.3, z = f.p[2] * 0.7 + f.t.z * 0.3;
    Object.assign(f, { w: 'grass', p: [x, this.course.heightAt(x, z) + 0.03, z] });
    m.position.set(...f.p);
    m.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 1.2, 'YXZ'));
    f.q = m.quaternion.toArray();
    this.sfx.play('clack', 0.6);
    this.say('There it is. And a ball that is not yours.', 2800);
    this.career.g.balls = this.career.balls + 1;
    this.career.save();
  },
  fetchClub() {
    const f = this.round.flung;
    if (!f || !this.finds) return void this.clubBack();
    this.finds.stoop({ x: f.p[0], z: f.p[2], then: () => { if (this.held === null) this.held = f.k; this.clubBack(); } });
  },
  clubBack() {
    this.round.flung = null;
    if (this.flung) this.flung.removeFromParent();
    this.flung = null;
    this.keep();
  },
  // new hole. Anything you left behind catches up with you, though the lake takes a while
  clubHole(i) {
    const r = this.round, f = r.flung;
    this.madT = 0;
    this.hurl = null;
    if (!f || i === f.i || (f.w === 'water' && i < f.i + 2)) return;
    const what = name(f.k), wet = f.w === 'water', v = wet ? Math.min(5, this.career.g.money) : 0;
    this.clubBack();
    if (v) this.career.g.money -= v, this.career.save();
    const go = () => {
      if (this.round !== r) return;
      if (!['walk', 'drive'].includes(this.state) || this.sfx.talking || this.t < (this.sayEnd || 0) + 0.5) return void setTimeout(go, 600);
      this.say(wet ? `The kid went in after your ${what}. He is soaked. ${v ? `You give him $${v}.` : 'You owe him.'}` : pick(HOME).replace('{}', what), 4600);
    };
    setTimeout(go, 3600);
  },
  // it helped. Do not tell anybody
  vented(M) {
    if (this.round && this.round.vent) {
      M.noise *= 0.82;
      M.dev *= 0.9;
    }
    return M;
  },
};

// both hands over the shoulder, and then not in them any more
const ease = (u) => u * u * (3 - 2 * u);
export function teach(stand, mix, inHand) {
  MOVES.heave = { t: 'The Heave', slot: 'face', secs: 1.7, about: '', go(m, u, t) {
    const back = ease(clamp(t / 0.34, 0, 1)) * (1 - ease(clamp((t - 0.36) / 0.2, 0, 1))), fwd = ease(clamp((t - 0.36) / 0.2, 0, 1)) * (1 - ease(clamp((t - 0.95) / 0.7, 0, 1))), k = Math.max(back, fwd);
    const a = V(-0.26, 1.52, -0.24), b = V(0.02, 1.32, 0.62), h = V().addScaledVector(a, back / (back + fwd || 1)).addScaledVector(b, fwd / (back + fwd || 1));
    stand(m, { pbend: -4 * back + 12 * fwd, cbend: -10 * back + 24 * fwd, cyaw: -30 * back + 16 * fwd, pyaw: -14 * back + 8 * fwd, footL: { x: 0.14, z: 0.3 * k, yaw: 6 }, footR: { x: -0.15, z: -0.12 * k, yaw: -28 }, py: 0.988 - 0.04 * fwd, hands: (s) => mix(m, s, h.clone().add(V(s === 'l' ? 0.07 : -0.03, 0, s === 'l' ? 0.03 : 0)), k), ...(t < LETGO ? { club: [-0.15 * back, 0.75 * back + 0.5 * fwd, -0.8 * back + 0.85 * fwd] } : {}), curl: t < LETGO ? 0.86 : 0.05, look: V(0.4, 1.7, 7) });
    if (t < LETGO) inHand(m);
    else m.prop = null;
  } };
}
