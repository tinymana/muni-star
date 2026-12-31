// Things on the ground that are not yours: other people's golf balls, and whatever else they walked off without.
// Walk near one and you can pick it up. Some of the balls are lying right next to yours, which is how you end up hitting the wrong one.
import * as THREE from 'three';
import { Menus, h, $ } from './ui.js';
import { S, courseInfo } from './course.js';
import { TALK, localsOf } from './locals.js';
import { ballMaterial, paintBall, markOf } from './ball.js';
import { BALL_R } from './physics.js';
import { short } from './crew.js';
import { FOUND, KINDS, SHELF, art, draw } from './bag.js';
import { clamp } from './util.js';

const hyp = Math.hypot, pick = (a) => a[Math.floor(Math.random() * a.length)], low = (t) => t[0].toLowerCase() + t.slice(1);
const std = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
// what people leave behind. at: by the green, or by the tee
export const LEFT = {
  wedge: { t: 'A sand wedge', at: 'green', v: 25, say: 'Somebody chipped on, putted out, and went home without it.' },
  cover: { t: 'A headcover', at: 'tee', v: 10, say: 'It is shaped like a duck. It is looking at you.' },
  phone: { t: 'A phone', at: 'tee', v: 40, say: 'Forty-one missed calls from Linda.' },
  umbrella: { t: 'An umbrella', at: 'green', v: 8, say: 'It has not rained in a month. Somebody had hopes.' },
  shoe: { t: 'One shoe', at: 'tee', v: 2, say: 'Just the one. You decide not to think about it.' },
  soup: { t: 'A thermos of soup', at: 'tee', v: 6, say: 'Still warm. Who brings soup to a golf course?' },
};

function model(k, world) {
  const g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.castShadow = e.receiveShadow = true; g.add(e); return e; };
  if (k === 'wedge') {
    const m = world.prop('wedge');
    const b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position), lie = new THREE.Group();
    m.position.y = -(b.min.y + b.max.y) / 2;
    m.rotation.y = -1.3;
    lie.add(m);
    lie.rotation.z = Math.PI / 2 + 0.05;
    lie.position.y = 0.058;
    g.add(lie);
  } else if (k === 'cover') {
    const y = std('#f2c21b', 0.95), o = std('#e8742a', 0.8), b = std('#17181b', 0.3);
    add(new THREE.CapsuleGeometry(0.05, 0.13, 6, 16).rotateZ(Math.PI / 2 - 0.12), y, 0.02, 0.055);
    add(new THREE.SphereGeometry(0.068, 20, 14), y, -0.11, 0.075);
    add(new THREE.SphereGeometry(0.034, 14, 8).scale(1.35, 0.42, 1.1), o, -0.178, 0.066);
    for (const z of [-1, 1]) add(new THREE.SphereGeometry(0.011, 10, 8), b, -0.152, 0.104, z * 0.032);
    add(new THREE.CylinderGeometry(0.05, 0.055, 0.05, 18).rotateZ(Math.PI / 2), std('#2b2d33', 0.95), 0.13, 0.05);
  } else if (k === 'phone') {
    add(new THREE.BoxGeometry(0.078, 0.009, 0.158), std('#1c1d22', 0.35, 0.3), 0, 0.03);
    const c = document.createElement('canvas'), x = c.getContext('2d');
    [c.width, c.height] = [128, 260];
    x.fillStyle = '#12351f';
    x.fillRect(0, 0, 128, 260);
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.font = '700 30px "Barlow Condensed", sans-serif';
    x.fillText('Linda', 64, 90);
    x.font = '600 20px "Barlow Condensed", sans-serif';
    x.fillText('41 missed calls', 64, 122);
    x.fillStyle = '#2fbf5a';
    x.beginPath();
    x.arc(64, 196, 24, 0, 7);
    x.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = add(new THREE.PlaneGeometry(0.07, 0.148).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t }), 0, 0.0352);
    s.castShadow = false;
  } else if (k === 'umbrella') {
    add(new THREE.ConeGeometry(0.045, 0.72, 10).rotateZ(-Math.PI / 2), std('#1f49a8', 0.8), 0.1, 0.045);
    add(new THREE.CylinderGeometry(0.008, 0.008, 1, 8).rotateZ(Math.PI / 2), std('#c9ced3', 0.3, 0.9), -0.03, 0.045);
    add(new THREE.CylinderGeometry(0.018, 0.021, 0.14, 12).rotateZ(Math.PI / 2), std('#e9dfc6', 0.9), -0.55, 0.045);
    for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.041 - i * 0.008, 0.004, 6, 16).rotateY(Math.PI / 2), std('#f4efe2', 0.8), -0.2 + i * 0.13, 0.045);
  } else if (k === 'shoe') {
    const w = std('#f4f1e8', 0.55);
    add(new THREE.CapsuleGeometry(0.045, 0.17, 6, 16).rotateX(Math.PI / 2).scale(1, 0.75, 1), w, 0, 0.052);
    add(new THREE.CylinderGeometry(0.036, 0.047, 0.075, 18), w, 0, 0.095, -0.065);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 18), std('#23242a', 0.9), 0, 0.1335, -0.065);
    add(new THREE.BoxGeometry(0.088, 0.02, 0.26), std('#2b2d33', 0.7), 0, 0.013);
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.052, 0.006, 0.008), std('#c5281f', 0.7), 0, 0.09 - i * 0.004, -0.01 + i * 0.026);
  } else {
    const m = std('#2f7a53', 0.35, 0.5);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 22), m, 0, 0.1);
    add(new THREE.CylinderGeometry(0.036, 0.045, 0.03, 22), std('#c9ced3', 0.3, 0.9), 0, 0.215);
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.055, 22), std('#c5281f', 0.4), 0, 0.257);
    add(new THREE.CylinderGeometry(0.0462, 0.0462, 0.025, 22, 1, true), std('#f4efe2', 0.5), 0, 0.12);
  }
  return g;
}

export class Finds {
  constructor(G) {
    this.G = G;
    const r = G.round;
    this.r = r.finds || (r.finds = { L: [], got: 0, wrong: r.plan ? r.plan.wrong : 0 });
    this.M = [];
    this.t = 0;
    G.sfx.sheet(`folk_${G.course.id}`);
  }
  get C() {
    return this.G.career;
  }
  dispose() {
    this.clear();
  }
  clear() {
    this.M.forEach((m) => {
      m.g.removeFromParent();
      m.g.traverse((e) => { if (e.isMesh && !e.userData.keep) { if (e.geometry !== this.G.world.props.wedge) e.geometry.dispose(); if (e.material !== this.G.world.propMat) e.material.dispose(); } });
    });
    this.M = [];
  }
  hole(i) {
    this.clear();
    const G = this.G, P = G.planned() || {}, r = this.r;
    this.i = i;
    if (P.left === i && !r.left) this.leave();
    r.L.filter((q) => q.i === i && !q.done).forEach((q) => this.show(q));
  }

  // ---------- putting them out there ----------
  show(q) {
    const G = this.G, W = G.world, y = G.course.heightAt(q.x, q.z);
    let g;
    if (q.thing) g = model(q.k, W);
    else {
      const m = ballMaterial(), [, mark, , o] = art(q.k);
      m.envMap = W.env;
      paintBall(m, null, G.sky.n, { mark, ...o });
      g = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 28, 20), m);
      g.castShadow = true;
      g.quaternion.setFromEuler(new THREE.Euler(q.a || 0.6, q.a * 2 || 0, 0));
    }
    g.position.set(q.x, y + (q.thing ? 0 : BALL_R - 0.004), q.z);
    if (q.thing) g.rotation.y = q.a;
    W.scene.add(g);
    this.M.push({ q, g });
  }
  gone(q) {
    q.done = 1;
    const k = this.M.findIndex((m) => m.q === q);
    if (k < 0) return;
    this.M[k].g.removeFromParent();
    this.M.splice(k, 1);
  }
  // somebody's wedge by the green, somebody's shoe by the tee
  leave() {
    const G = this.G, c = G.course, q = G.hole, k = pick(Object.keys(LEFT)), D = LEFT[k], near = D.at === 'green' ? q.green : q.tee;
    let at = null, top = 1e9;
    for (let n = 0; n < 240; n++) {
      const a = Math.random() * 6.28, d = 3 + Math.random() * 16, x = near[0] + Math.cos(a) * d, z = near[1] + Math.sin(a) * d, s = c.surfaceAt(x, z), e = D.at === 'green' ? c.dist(x, z, 1) : c.dist(x, z, 6);
      if (![S.ROUGH, S.FAIRWAY, S.FRINGE].includes(s) || e < 0.8 || c.dist(x, z, 3) < 2 || !c.inBounds(x, z, 4) || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 0.6)) continue;
      // on the side you will be coming past
      const v = Math.abs(e - 1.6) + hyp(x - q.cart[0], z - q.cart[1]) * (D.at === 'tee' ? 0.12 : 0) + Math.random();
      if (v < top) [top, at] = [v, { x, z }];
    }
    this.r.left = { k };
    if (at) this.r.L.push({ i: this.i, thing: 1, k, x: at.x, z: at.z, a: Math.random() * 6.28 });
  }
  // your ball has stopped somewhere. If this is the hole, there is another one not far from it
  rest(b) {
    const G = this.G, r = this.r, P = G.planned() || {}, c = G.course, i = G.round.i, sf = c.surfaceAt(b.x, b.z);
    if (sf === S.GREEN || hyp(b.x - c.pin.x, b.z - c.pin.z) < 24 || r.L.some((q) => q.i === i && !q.thing)) return;
    const due = (P.ball || []).includes(i), wrong = r.wrong > 0 && sf === S.ROUGH && G.strokes > 0 && hyp(b.x - G.me.x, b.z - G.me.z) > 45 && !due && P.wild !== i;
    if (!due && !wrong) return;
    // on the way to it for a ball you find, and closer still for one you could take for your own
    const back = Math.atan2(G.me.x - b.x, G.me.z - b.z), rough = sf === S.ROUGH;
    let at = null, top = 1e9;
    for (let n = 0; n < 420; n++) {
      const a = back + (Math.random() - 0.5) * (wrong ? 2.2 : 3.6), d = wrong ? 2.8 + Math.random() * 3 : 3.5 + Math.random() * (rough ? 9 : 26), x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d;
      if (c.surfaceAt(x, z) !== S.ROUGH || !c.inBounds(x, z, 3) || c.dist(x, z, 3) < 0.7 || c.dist(x, z, 4) < 0.6 || c.dist(x, z, 2) < 0.5) continue;
      const T = c.treesNear(x, z).reduce((m, t) => Math.min(m, hyp(t.x - x, t.z - z) - t.tr), 9);
      if (T < 0.35) continue;
      // under a tree, or down by the water
      const v = d * (wrong ? 0.2 : 0.35) - (T < 4 ? 2.5 : 0) - (c.dist(x, z, 3) < 4 ? 2.5 : 0) + Math.random() * 2;
      if (v < top) [top, at] = [v, { x, z }];
    }
    if (!at) return;
    if (wrong) r.wrong--;
    const q = { i, k: wrong ? pick(['plain', 'bank', 'gary', 'molar', 'xout', 'wed']) : draw(c.id, r.L.map((x) => x.k)), x: +at.x.toFixed(2), z: +at.z.toFixed(2), a: 0.3 + Math.random() * 5 };
    if (wrong) q.trap = 1;
    r.L.push(q);
    this.show(q);
  }

  // ---------- walking up to one ----------
  near(p, R) {
    let best = null, d = R;
    for (const { q } of this.M) {
      const e = hyp(q.x - p.x, q.z - p.z);
      if (e < d) [best, d] = [q, e];
    }
    return best;
  }
  // the tag over it. One that could be yours does not say that it is not
  tag(p) {
    const q = !this.open && this.near(p, 3);
    if (!q) return null;
    return { x: q.x, z: q.z, t: q.fav ? 'Pick it up' : q.trap && !q.seen ? 'Look at it' : 'Pick it up', go: () => this.stoop(q) };
  }
  // two balls in the grass and one of them is yours
  trap(p, have) {
    const G = this.G, q = this.near(p, have ? 6 : 2.6), b = G.ball;
    if (!q || !q.trap || q.seen || !b || hyp(q.x - p.x, q.z - p.z) > hyp(b.x - p.x, b.z - p.z)) return null;
    return q;
  }
  stoop(q) {
    const G = this.G;
    if (G.state !== 'walk') return;
    const a = Math.atan2(q.x - G.me.x, q.z - G.me.z), d = 0.42;
    G.me.x = q.x - Math.sin(a) * d;
    G.me.z = q.z - Math.cos(a) * d;
    G.me.yaw = a;
    G.stand();
    G.fixing = { s: { x: q.x, z: q.z, k: 'find' }, t: 0, yaw: a, then: q.then || (() => (q.mine ? this.mine() : this.hold(q))) };
    G.state = 'fix';
    G.pose = 'fix';
    G.clubMesh.visible = false;
    G.action();
    G.stick.show(false);
  }
  // in your hand, turned round so you can see what is on it
  hold(q) {
    const G = this.G, C = this.C, K = q.thing ? LEFT[q.k] : FOUND[q.k], m = this.M.find((e) => e.q === q);
    if (m) m.g.visible = false;
    G.sfx.tick();
    if (q.fav) return G.errand && G.errand.got(q);
    this.open = q;
    const shut = (keep) => {
      this.open = null;
      G.unchat();
      if (keep) this.gone(q);
      else if (m) m.g.visible = true;
      G.keep();
    };
    if (q.thing) return this.card(K.t, K.say, null, [['Hand it in', () => { shut(true); this.r.left.got = 1; G.say(this.owner() ? `${this.owner().name} is just up ahead.` : 'The starter will know whose it is.', 3000); }, 'yes'], ['Keep it', () => { shut(true); this.keep(q.k); }], ['Leave it', () => shut(false), 'no']]);
    if (q.trap && !q.seen) {
      q.seen = 1;
      return this.card('Not yours', `${K.t}. ${K.say}`, q.k, [['Pocket it', () => { shut(true); this.take(q.k); }, 'yes'], ['Put it back', () => shut(false), 'no']]);
    }
    const fresh = !C.shelf[q.k];
    this.card(K.t, K.say, q.k, [['Pocket it', () => { shut(true); this.take(q.k); }, 'yes'], ['Leave it', () => shut(false), 'no']], fresh ? 'New for the shelf' : `Your ${['', 'second', 'third', 'fourth', 'fifth'][C.shelf[q.k]] || 'next'}`);
  }
  mine() {
    const G = this.G;
    this.open = {};
    this.card('Yours', 'That is your mark on it. Now put it back exactly where it was.', '', [['Put it back', () => { this.open = null; G.unchat(); }, 'yes']]);
  }
  card(t, say, k, opts, sub = '') {
    const G = this.G, e = $('#call');
    G.unchat();
    G.chat(t, sub, opts, 'held');
    e.insertBefore(h('p', {}, say), e.lastChild);
    if (k === null) return;
    const im = h('img', { alt: '' }), a = k ? art(k) : C_(G);
    e.prepend(im);
    G.studio.ball(a[0], a[1], false, a[3]).then((u) => { im.src = u; im.className = 'on'; }).catch(() => {});
  }
  take(k) {
    const G = this.G, q = this.C.found(k), K = FOUND[k];
    this.r.got++;
    G.sfx.mend('tamp');
    if (q.prize) {
      G.sfx.win();
      return void G.say(`${q.now} different balls. ${q.prize}`, 5200);
    }
    // they are right over there
    const p = K.who && [...((G.crew && G.crew.P) || []), ...(G.ahead && !G.ahead.away ? G.ahead.P : [])].find((x) => x.w && x.w.id === K.who);
    if (p) return void setTimeout(() => this.claim(p, k), 700);
    if (K.who) return void G.say(`That goes back to ${low(K.t).startsWith('mrs') ? 'Mrs. Pak' : K.t.replace(/\u2019s ball$/, '')}, or in a drawer. Your call. It is with your golfer.`, 4600);
    if (q.fresh) G.say(`${q.now} of ${KINDS.length} for the shelf.`, 2600);
  }
  claim(p, k) {
    const G = this.G;
    if (!G.round || !this.C.pocket[k]) return;
    const id = p.w.id, nm = short(p.w.name);
    G.say(`${nm}: ${FOLK[id].mine}`, 4200);
    G.sfx.speak(`folk_${G.course.id}`, `${id}_mine`);
    this.open = {};
    const end = () => { this.open = null; G.unchat(); };
    G.chat(nm, 'is looking right at you', [['Here you go', () => { end(); this.give(k); }, 'yes'], ['Finders keepers', () => { end(); this.C.sore(id, 1); G.showFace && p.mate && G.showFace(p.mate.name, 3, p.mate); G.say(`${nm} is going to remember that.`, 3000); }, 'no']]);
  }
  give(k) {
    const G = this.G, id = FOUND[k].who, v = this.C.giveBack(k, courseInfo(G.course.id).k), w = localsOf(G.course.id).find((q) => q.id === id);
    G.sfx.speak(`folk_${G.course.id}`, `${id}_thanks`);
    G.say(`${w ? short(w.name) : 'They'}: ${FOLK[id].thanks} $${v}.`, 4400);
    G.sfx.cash();
  }
  keep(k) {
    const G = this.G, C = this.C, v = LEFT[k].v, o = this.owner();
    C.g.money += v;
    C.d.kept = { k, id: o && o.w.id ? o.w.id : null };
    C.save();
    this.r.left.kept = 1;
    G.say(`It is worth $${v} to somebody. That somebody is you.`, 3200);
  }
  // whose it is: one of the two in front of you, if there are two in front of you
  owner() {
    const A = this.G.ahead;
    return A && !A.A.through && A.P && A.P.length ? A.P[(this.r.left && this.r.left.k.length) % 2] : null;
  }
  // caught up with them
  prompt(p) {
    const G = this.G, o = this.r.left && this.r.left.got === 1 && this.owner(), A = G.ahead;
    if (!o || this.open || A.away || !o.mate.live || hyp(o.mate.x - p.x, o.mate.z - p.z) > 14) return null;
    return ['Give it back', () => {
      const v = Math.round((8 + Math.random() * 8) * courseInfo(G.course.id).k), id = o.w.id;
      this.r.left.got = 2;
      this.C.g.money += v;
      this.C.sore(id, -1);
      o.mate.joy = 1.9;
      if (id && o.home) G.sfx.speak(`folk_${G.course.id}`, `${id}_thanks`);
      G.say(`${o.name}: ${id && FOLK[id] ? FOLK[id].thanks : 'You found it! Thank you!'} $${v}.`, 4200);
      G.sfx.cash();
      G.keep();
    }];
  }
  // the ride in: whatever nobody claimed goes to the starter, and what the day did to your bag
  sum() {
    const G = this.G, r = this.r, out = [], n = G.career.balls;
    if (r.left && r.left.got === 1) {
      const v = Math.round((5 + Math.random() * 6) * courseInfo(G.course.id).k);
      this.C.g.money += v;
      r.left.got = 2;
      out.push([`You hand in ${low(LEFT[r.left.k].t)}. ${G.words('lost1')} $${v}.`, 'lost1']);
    }
    const lost = r.gone || 0;
    if (lost || r.got) out.push([`${[r.got && `${r.got} ${r.got === 1 ? 'ball' : 'balls'} found`, lost && `${lost} lost`].filter(Boolean).join(', ')}. ${n ? `${n} left in the bag.` : 'None left in the bag.'}`]);
    return out;
  }
  tick(dt) {
    const G = this.G, st = G.state, C = this.C;
    this.t += dt;
    if (this.open && !['walk', 'drive', 'fix'].includes(st)) {
      const m = this.M.find((e) => e.q === this.open);
      if (m) m.g.visible = true;
      this.open = null;
      G.unchat();
    }
    // big enough to notice from a few steps off, never from across a fairway
    const px = (2 * Math.tan((G.cam.fov * Math.PI) / 360)) / G.world.post.main.height;
    for (const { q, g } of this.M) if (!q.thing) g.scale.setScalar(clamp((2.4 * G.cam.position.distanceTo(g.position) * px) / BALL_R, 1, 2.2));
    if (this.open || G.asking || G.stuck_ || G.callOn || G.sfx.talking || G.t < (G.sayEnd || 0) + 0.5 || !['walk', 'drive'].includes(st) || !$('#call').hidden) return;
    const K = C.d.kept, i = G.round.i;
    // they have a long memory for a wedge
    if (K && this.t > 14 && i < 3 && !r_(G).plan.left) {
      const p = [...((G.crew && G.crew.P) || []), ...(G.ahead && !G.ahead.away ? G.ahead.P : [])].find((x) => x.w && x.w.id === K.id), who = K.id ? p && short(p.w.name) : G.staff().starter.name;
      if (who && G.course.id !== 'moon') {
        C.d.kept = null;
        C.save();
        return void G.say(`${who}: You have not seen ${low(LEFT[K.k].t)} anywhere, have you? No? Hm.`, 4200);
      }
    }
    if (i === 0 && this.t > 9 && !this.told && C.balls < 4 && !G.teed) {
      this.told = 1;
      G.say(C.balls ? `${C.balls === 1 ? 'One ball' : `${C.balls} balls`} left in the bag. The pro shop has more.` : 'You are out of balls. The starter hands you one off the range.', 4200);
    }
  }
}
const r_ = (G) => ({ plan: G.planned() || {} }), C_ = (G) => { const C = G.career, g = C.g; return [C.wear.ball || (g.goldBall ? 'gold' : null), markOf(g), false, {}]; };

// what the regulars say when it is theirs, when you hit into them twice, when that was three times, and when you bring it back. Recorded (tools/events.py)
const F4 = (s) => Object.fromEntries(s.split(' | ').map((t, i) => [['mine', 'mad', 'marsh', 'thanks'][i], t]));
export const FOLK = {
  duck: F4('Hey! That\u2019s my ball! I just found that one! | Okay, ow. Twice now. | I\u2019m telling the marshal. I\u2019ve never gotten to say that. | My ball! I thought it was gone for good.'),
  tiny: F4('Yo! That\u2019s my ball, man! | You hit me again, I\u2019m hitting back. | That\u2019s it. Marshal! Over here! | Aw, man. You\u2019re good people.'),
  pak: F4('That is my ball. Put it down. | Once is an accident. That was twice. | I have called the marshal. Please wait there. | Thank you. You were raised correctly.'),
  dusty: F4('Leave that one be. It\u2019s mine. | I\u2019ve been hit by better. | Marshal! We\u2019ve got a wild one! | Well, I\u2019ll be. The desert gave it back.'),
  rattler: F4('Fingers off. That\u2019s my ball. | That\u2019s two. I count. | Marshal. Take a good look at this one. | Huh. An honest golfer. Didn\u2019t see that coming.'),
  lupe: F4('Excuse me? That ball is mine. | Again? Are you aiming? | Marshal! This one, right here! | You kept it for me? Okay. I like you.'),
  skip: F4('Belay that! That\u2019s my ball! | That\u2019s a second shot across the bow, sailor. | Marshal! We\u2019re under attack! | Safely back in port. Thank you, sailor.'),
  renfro: F4('Whoa, whoa. That\u2019s my ball, champ. | We talked about this. We yell fore! | Marshal! Somebody needs to sit out! | Now that\u2019s good sportsmanship. Gold star.'),
  nell: F4('That\u2019s my ball, dear. The pink one is always mine. | Twice, dear? Really? | I\u2019ve sent for the marshal, dear. Sorry. | Oh, you lovely thing. Thank you.'),
  boomer: F4('Hey! Drop it! That\u2019s my ball! | Incoming! Again! | Marshal! We need backup! | You found it! I owe you a big one!'),
  walt: F4('That\u2019s my ball you\u2019re holding, partner. | I\u2019ve got your name on a list now. | I am the starter, and I\u2019m calling the marshal. | Well now. I\u2019ll put that in the logbook.'),
  gwen: F4('That\u2019s my ball. Step away from it. | Do that again near the edge. I dare you. | Marshal! Up here! | You climbed down for that? Respect.'),
  gator: F4('Now, that ball right there is mine. | That\u2019s twice you poked the gator. | Marshal! Come get this one! | Well, look at that. I owe you some crawfish.'),
  maxie: F4('Darling, that ball is mine. It matches my shoes. | Twice! In this outfit! | Marshal, darling! Over here! | You found it! You absolute angel.'),
  finch: F4('That is my ball. Observe the initials. | Two hits. That is no longer chance. | Marshal! I have the data! | Remarkable. The odds of that were very small.'),
  zip: F4('Whoa, that\u2019s my ball, man! | Two for two. Not cool, man. | Marshal! Houston, we have a problem! | You caught it! You\u2019re the best, man.'),
  reyes: F4('That ball is on my flight plan. Put it down. | That was your second warning. | Marshal, requesting assistance. | Cargo recovered. Well done.'),
  kess: F4('That ball is property of the Major. | That\u2019s two. There will not be a three. | Marshal! Front and center! | Returned in good order. Dismissed.'),
};

// ---------- hitting one that was never yours ----------
export const Wrong = {
  playWrong(q) {
    this.wrong = { q, ball: { ...this.ball }, n: this.strokes };
    this.ball = { x: q.x, z: q.z };
    const m = this.finds.M.find((e) => e.q === q), [, mark, , o] = art(q.k);
    if (m) m.g.visible = false;
    paintBall(this.world.ballMat, null, this.sky.n, { mark, big: true, ...o });
    this.world.spinBall.wear(this.world.ballMat);
    this.padKey = null;
    this.putBall(false);
    this.address();
  },
  // you thought better of it, or it has already been hit
  rightBall() {
    const w = this.wrong, m = w && this.finds && this.finds.M.find((e) => e.q === w.q);
    if (!w) return;
    this.wrong = null;
    this.ball = w.ball;
    if (m) m.g.visible = true;
    this.repaint();
    this.putBall(false);
  },
  // in the rules as in life: two strokes, and go and play your own
  notMine() {
    const w = this.wrong, K = FOUND[w.q.k];
    this.rightBall();
    this.finds.gone(w.q);
    this.strokes = w.n + 2;
    this.prevN = 99;
    this.prev = { ...this.ball };
    this.shout('Wrong ball', 'Two strokes');
    this.sfx.groan();
    this.say(`That was ${low(K.t)}. Yours is still back there.`, 4600);
    if (this.crew) this.crew.rest(this.ball.x, this.ball.z, 'rest');
    if (this.town) this.town.rest(this.ball.x, this.ball.z);
    if (this.tooMany()) return;
    this.keep();
    this.found = true;
    this.me.yaw = Math.atan2(this.ball.x - this.me.x, this.ball.z - this.me.z);
    this.toWalk();
    this.card();
  },
  // down on one knee and up again with something in your hand
  pickStep(dt) {
    const f = this.fixing;
    f.t += dt;
    const k = clamp(f.t / 0.4, 0, 1), up = clamp((f.t - 0.75) / 0.4, 0, 1), e = (u) => u * u * (3 - 2 * u);
    this.man.kneel(e(k) * (1 - e(up)), 0, 0, 0);
    if (f.t > 0.75 && !f.done) {
      f.done = true;
      this.state = 'walk';
      f.then();
      this.state = 'fix';
    }
    if (f.t < 1.15) return;
    this.me.yaw = f.yaw;
    this.toWalk();
  },
  // reach for whatever is lying there
  grab() {
    const q = this.state === 'walk' && ((this.finds && this.finds.tag(this.me)) || (this.wild && this.wild.tag(this.me)) || (this.pup && this.pup.tag(this.me)));
    if (q) q.go();
    return !!q;
  },
};

// ---------- the shelf ----------
Object.assign(Menus.prototype, {
  shelf() {
    const G = this.g, C = G.career, g = C.g, P = C.pocket, n = C.kinds, next = SHELF.find(([k]) => n < k), box = h('div', { class: 'balls' }), note = h('div', {});
    const face = (k) => {
      const im = h('img', { alt: '' }), a = art(k);
      G.studio.ball(a[0], a[1], false, a[3]).then((u) => { im.src = u; im.className = 'on'; }).catch(() => {});
      return im;
    };
    const tell = (k) => {
      const q = FOUND[k], have = P[k] || 0, home = q.who && G.course.id === q.at, act = [];
      if (q.who && have) act.push(home ? h('button', { class: 'btn go wide', onclick: () => {
        const v = C.giveBack(k, courseInfo(q.at).k);
        G.sfx.sheet(`folk_${q.at}`);
        G.sfx.speak(`folk_${q.at}`, `${q.who}_thanks`);
        G.sfx.cash();
        this.shelf();
        this.el.querySelector('.told').replaceChildren(h('p', { class: 'news' }, `\u201c${FOLK[q.who].thanks}\u201d $${v}.`));
      } }, 'Give it back') : h('p', {}, `Give it back at ${courseInfo(q.at).name}.`));
      else if (have && g.play !== k) act.push(h('button', { class: 'btn wide', onclick: () => { g.play = k; C.save(); G.repaint(); G.sfx.tick(); tell(k); } }, 'Play this one'));
      else if (have) act.push(h('button', { class: 'btn wide', onclick: () => { g.play = null; C.save(); G.repaint(); G.sfx.tick(); tell(k); } }, 'Play your own ball'));
      note.replaceChildren(h('b', {}, q.t), h('p', {}, `${q.say} ${C.shelf[k] > 1 ? `Found ${C.shelf[k]}, ` : ''}${have ? `${have} in your pocket.` : C.shelf[k] > 1 ? 'none in your pocket.' : 'It is long gone.'}`), ...act);
      note.className = 'told on';
    };
    box.append(...KINDS.filter((k) => C.shelf[k]).map((k) => h('button', { 'aria-label': FOUND[k].t, onclick: () => { G.sfx.tick(); tell(k); } }, face(k), P[k] > 1 ? h('em', {}, String(P[k])) : null)), ...Array.from({ length: Math.min(KINDS.length - n, 24) }, () => h('i', {}, '?')));
    note.className = 'told';
    const jar = C.jar;
    this.page('The ball shelf', h('p', {}, `${n} of ${KINDS.length} found. ${next ? (n ? next[1].replace(/^The/, `At ${next[0]}, the`) : 'They turn up near yours, in the places you both should not have been.') : 'There are no more. You have them all.'}`), note, box,
      jar ? h('button', { class: 'btn wide', style: 'margin-top:16px', onclick: () => { const v = C.sellBalls(); G.sfx.cash(); this.shelf(); this.el.querySelector('.told').replaceChildren(h('p', { class: 'news' }, `$${v} from the jar by the register.`)); } }, `Sell what is in your pocket, $${jar}`) : null);
  },
});
