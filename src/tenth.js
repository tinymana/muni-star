// The tenth. It is not on the card. After a twilight nine, once the boss has gone home, somebody from the bag drop walks up from the lot
// with three old range mats and a hat. You play from where the cars are, over whatever is in the way, to the ninth green. Low score takes
// what is in the hat, and a tie leaves it in there for next time. None of it counts, and nobody will tell you it exists until they know you.
import * as THREE from 'three';
import { S, courseInfo } from './course.js';
import { Match } from './crew.js';
import { localsOf } from './locals.js';
import { Mate } from './mates.js';
import { dayNo } from './day.js';
import { forget } from './notes.js';
import { GUYS } from './lot.js';
import { clamp, LITE } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, KEYS = ['slip', 'ask', 'rule', 'win', 'lose', 'tie', 'car', 'ace'];
// what the person with the hat says. Out loud, in this order. Recorded (tools/lot.py, with `ten`)
const says = (s) => Object.fromEntries(s.split('\n').map((t, i) => [KEYS[i], t.trim()]));
// at: the tee, when it is not the middle of the lot. yes: what you say to get there
export const TEN = {
  mulligan: { name: 'Over the Shop', says: says(`See you on ten. Wait. There\u2019s no ten. Forget I said ten.
    Hey. The boss went home. You wanna play the tenth?
    So it\u2019s from the parking lot, over the shop, to this green. Low score gets the hat.
    Dude. The hat is yours. Not the hat. The money in the hat.
    Aw. The hat goes that way. You\u2019ll get it next time. Probably.
    Tie! So the money, like, lives in the hat now.
    Oh no. That\u2019s a car. That\u2019s somebody\u2019s car.
    From the parking lot? I\u2019m telling everybody. I\u2019m telling nobody. I\u2019m telling everybody.`) },
  coyote: { name: 'Over the Hut', says: says(`See you on ten. Nope. Didn\u2019t say nothing.
    Sun\u2019s about gone, and the boss is too. Care to see the tenth?
    Off the asphalt, over the hut, onto this here green. Low score takes the hat.
    Well, I\u2019ll be. Hat\u2019s yours. Leave the hat.
    Hat\u2019s going home with somebody else tonight.
    Tied. Hat gets heavier.
    That was a truck. Weren\u2019t mine. Keep walking.
    Forty years. Never seen it. Never seen it.`) },
  harbor: { name: 'Over the Roof', at: [-99, 313], says: says(`See you on the tenth! Oh. Och. Pretend I didn\u2019t.
    They\u2019ve all gone home. Fancy the tenth?
    From round the back, right over the clubhouse roof, to this green. Low score gets the hat.
    Ya beauty! The hat\u2019s yours. I want the actual hat back.
    Ach, hard luck. The hat\u2019s away.
    All square! The hat sits another night.
    Oh no. Oh no, no. Nobody saw that.
    In the hole! Over the roof! My mum won\u2019t believe me.`) },
  quarry: { name: 'There Is No Ten', says: says(`I see you on ten. No. There is no ten. Good night.
    Everyone is gone. Good. Now we play ten.
    From parking lot, to this green. Lowest score takes hat. Money is in hat.
    You win hat. I am proud. Give back hat.
    You lose. It is okay. I also lose, often.
    Same score. Hat waits. Hat is patient.
    You hit car. I did not see. I see nothing.
    One shot. One. I need to sit down.`) },
  lagoon: { name: 'Through the Palms', says: says(`See you at ten, cher. Oh, don\u2019t you look at me like that. I said nothing.
    Boss is gone, sun\u2019s going. You want to see the tenth, cher?
    From the lot, through them palms, to this green. Low score takes the hat.
    Look at you! Take the money, cher. Leave my hat.
    Not tonight, cher. That hat\u2019s got other plans.
    Tied up! That hat\u2019s getting fat.
    Ooh. That one was expensive. We were never here.
    In the hole! Lord! Wake up the gators!`) },
};
const ANTE = 10, AWAY = ['ahead', 'penny', 'host', 'alive', 'town', 'story', 'finds', 'temper', 'mind', 'wild', 'rogue', 'mower', 'errand'];

// how high things stand over a patch of ground, so a ball can come down on a roof
export class Tops {
  constructor(c, meshes) {
    const B = new THREE.Box3(), b = new THREE.Box3();
    meshes.forEach((m) => { m.updateWorldMatrix(true, false); B.union(b.setFromObject(m)); });
    const e = (this.e = 0.2);
    this.x = B.min.x - 0.6;
    this.z = B.min.z - 0.6;
    this.w = Math.ceil((B.max.x - this.x + 0.6) / e);
    this.d = Math.ceil((B.max.z - this.z + 0.6) / e);
    const H = (this.H = new Float32Array(this.w * this.d));
    for (let j = 0; j < this.d; j++) for (let i = 0; i < this.w; i++) H[j * this.w + i] = c.heightAt(this.x + (i + 0.5) * e, this.z + (j + 0.5) * e);
    const P = [V(), V(), V()];
    for (const m of meshes) {
      const g = m.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
      for (let t = 0; t < n; t += 3) {
        for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m.matrixWorld);
        this.tri(P[0], P[1], P[2]);
      }
    }
  }
  tri(a, b, c) {
    const { e, w, d, H } = this, X = (v) => (v.x - this.x) / e, Z = (v) => (v.z - this.z) / e, ax = X(a), az = Z(a), bx = X(b), bz = Z(b), cx = X(c), cz = Z(c), D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx))), j0 = Math.max(0, Math.floor(Math.min(az, bz, cz))), j1 = Math.min(d - 1, Math.floor(Math.max(az, bz, cz)));
    const top = Math.max(a.y, b.y, c.y), low = Math.min(a.y, b.y, c.y);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      let y = top;
      if (Math.abs(D) > 1e-6) {
        // a little past the edges, so there are no seams to fall through
        const u = ((bz - cz) * (i + 0.5 - cx) + (cx - bx) * (j + 0.5 - cz)) / D, v = ((cz - az) * (i + 0.5 - cx) + (ax - cx) * (j + 0.5 - cz)) / D, q = 1 - u - v, s = 0.7 * Math.min(1, 1 / Math.sqrt(Math.abs(D)));
        if (u < -s || v < -s || q < -s) continue;
        y = clamp(u * a.y + v * b.y + q * c.y, low, top);
      } else if (i1 - i0 > 1 && j1 - j0 > 1) continue;
      const o = j * w + i;
      if (y > H[o]) H[o] = y;
    }
  }
  at(x, z) {
    const i = Math.floor((x - this.x) / this.e), j = Math.floor((z - this.z) / this.e);
    return i < 0 || j < 0 || i >= this.w || j >= this.d ? -1e3 : this.H[j * this.w + i];
  }
}

export const Tenth = {
  // how late it is: 1 for a twilight tee time, 2 once everybody has gone home
  evening(v) {
    if ((this.eve || 0) === v) return;
    this.eve = v;
    this.weather();
  },
  tenSays(k, id = this.course.id) {
    const t = TEN[id].says[k], n = this.sfx.speak(`ten_${id}`, k) || 1.1 + t.length * 0.055;
    this.say(`${GUYS[id].name}: ${t}`, n * 1000 + 800);
    return n;
  },
  // you have played late here before nobody told you anything. This is as close as they get
  tenSlip() {
    const id = this.course.id, T = (this.career.d.ten || {})[id];
    return this.slot === 2 && !!TEN[id] && !this.sky.n && !this.sky.r && !T;
  },
  // true if somebody is standing there waiting to ask
  tenthDue() {
    const r = this.round, C = this.career, id = this.course.id, T = (C.d.ten || {})[id];
    if (!r || r.i !== 8 || r.asked || !TEN[id] || !this.lot || LITE || r.slot !== 2 || this.sky.n || this.sky.r) return false;
    if (!['casual', 'skins', 'match'].includes(r.mode) || r.cup || r.league || r.gh || (this.crew && !this.crew.P) || C.known(id) < 1 || (T && T.day === dayNo())) return false;
    r.asked = 1;
    this.sfx.line(`ten_${id}`);
    const g = GUYS[id], c = this.course, K = this.cart, p = this.me, away = Math.atan2(p.x - K.x, p.z - K.z), A = (this.asker = { chatty: false, mate: new Mate(this, { name: g.name, look: g.look, seat: 3, color: '#e9e4d2', near: 46 }) });
    this.toWalk();
    this.stick.show(false);
    const in_ = () => {
      if (this.asker !== A || this.round !== r) return;
      this.asker = null;
      A.mate.dispose();
      this.unchat();
      this.state = 'holed';
      this.after();
    };
    A.mate.away = false;
    Promise.race([A.mate.load(), new Promise((ok) => setTimeout(ok, 4000))]).then(() => {
      if (this.asker !== A || this.round !== r) return void A.mate.dispose();
      if (!A.mate.live) return in_();
      // on the side the cart is not, and not standing in a bunker
      let a = away;
      for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) if (![S.WATER, S.SAND].includes(c.surfaceAt(p.x + Math.sin(away + o) * 2.5, p.z + Math.cos(away + o) * 2.5))) { a = away + o; break; }
      A.mate.put(p.x + Math.sin(a) * 2.5, p.z + Math.cos(a) * 2.5, a + Math.PI);
      A.mate.hi = 2.2;
      p.yaw = a;
      this.stand();
      A.chatty = true;
      this.tenSays('ask');
      this.chat(g.name, 'walked up from the lot', [[T ? 'You know I do' : 'There is a tenth?', () => {
        this.unchat();
        this.sfx.tick();
        const s = this.tenSays('rule');
        setTimeout(() => this.asker === A && this.round === r && this.blink(() => {
          this.asker = null;
          this.goTenth(A.mate);
        }), (T ? 0.4 : s) * 1000);
      }, 'yes'], ['I am going in', () => { this.sfx.tick(); in_(); }]]);
    });
    return true;
  },
  // somewhere to leave a cart, off to the side
  tenSpot(x, z, hd, a, b) {
    const c = this.course, f = [Math.sin(hd), Math.cos(hd)], P = this.lot;
    let best = { x: x - f[0] * 9, z: z - f[1] * 9 }, low = 1e9;
    for (let r = a; r <= b; r += 1.5) for (let q = 0; q < 6.28; q += 0.3) {
      const X = x + Math.sin(q) * r, Z = z + Math.cos(q) * r, sf = c.surfaceAt(X, Z), g = c.gradAt(X, Z, {});
      if (![S.ROUGH, S.FAIRWAY, S.PATH].includes(sf) || c.treesNear(X, Z).some((t) => hyp(t.x - X, t.z - Z) < t.tr + 1.8) || c.dist(X, Z, 3) < 2.5 || c.data.pads.some(([m, n, W, D], i) => Math.abs(X - m) < (i ? W : D) / 2 + 2 && Math.abs(Z - n) < (i ? D : W) / 2 + 2)) continue;
      if (P.cars.some((k) => hyp(k.px - X, k.pz - Z) < 4)) continue;
      const v = r * 0.4 + hyp(g.x, g.z) * 12 + (Math.sin(q - hd) ** 2 < 0.4 ? 3 : 0) + (Math.cos(q - hd) > 0.5 ? 6 : 0);
      if (v < low) [low, best] = [v, { x: X, z: Z }];
    }
    return best;
  },
  goTenth(guy) {
    const c = this.course, id = c.id, C = this.career, W = this.world, q = c.holes[8], r = this.round, P = this.lot, k = courseInfo(id).k, at = TEN[id].at || [P.x, P.z], [gx, gz] = q.green, dx = gx - at[0], dz = gz - at[1], hd = Math.atan2(dx, dz), deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
    const cart = this.tenSpot(at[0], at[1], hd, TEN[id].at ? 5 : 8, 18), ante = Math.min(C.g.money, ANTE * k), hat = (C.d.hat || {})[id] || 0;
    const T = (this.ten = { r, q, crew: this.crew, was: {}, tops: null, ante, pot: hat + ANTE * k * 2 + ante, hit: 0, guy });
    // everybody else on the course goes on without you
    AWAY.forEach((n) => { T.was[n] = this[n]; this[n] = null; });
    if (this.crew) this.crew.P.forEach((p) => (p.mate.live ? (p.mate.man.root.visible = p.mate.orb.visible = p.mate.tee.visible = false) : 0));
    c.holes[8] = { n: 10, par: 3, name: TEN[id].name, tee: at, heading: deg, approach: deg, green: q.green, pins: q.pins, yards: Math.round(hyp(dx, dz) * 1.0936), route: [[...at], [...q.green]], cart: [cart.x, cart.z] };
    forget(c, 8);
    const s = Math.sin(hd), o = Math.cos(hd);
    c.mat = { x: at[0], z: at[1], c: o, s, w: 2.4, d: 0.78 };
    this.evening(2);
    c.tops = new Tops(c, this.tenOver(at, q.green));
    this.tenStuff(at, hd);
    C.g.money -= ante;
    C.save();
    const pars = c.holes.slice(0, 8).map((h) => h.par), mine = this.crew ? this.crew.P.map((p) => p.w) : [], who = [...mine.filter((w) => w.id !== 'chip'), ...localsOf(id).sort(() => Math.random() - 0.5).filter((w) => !mine.some((m) => m.id === w.id))].slice(0, 2);
    this.round = { mode: 'tenth', tenth: 1, i: 8, me: [...pars], st: [], opp: [], stake: 0, pot: 0, skins: 0, net: 0, news: [], slot: 2, foot: r.foot, u: r.u, plan: { cart: [], call: -1, slow: [], ball: [], wild: -1, left: -1, wrong: 0, hose: -1, mow: -1 } };
    this.crew = new Match(this, who);
    this.crew.P.forEach((p) => p.scores.push(...pars));
    this.hud(true);
    this.board = null;
    this.cart.place(cart.x, cart.z, hd);
    this.beginHole(8, true);
    this.snap = true;
    this.say(`${T.pot === ante + ANTE * k * 2 ? 'Everybody puts in.' : 'It carried over.'} There is $${T.pot} in the hat. ${c.holes[8].yards} yards, par 3.`, 5200);
  },
  // what is between here and there: buildings, and everything in the lot
  tenOver(at, to) {
    const b = new THREE.Box3(), near = new THREE.Box3().setFromPoints([V(at[0], 0, at[1]), V(to[0], 0, to[1])]).expandByVector(V(18, 99, 18)), L = (this.world.standing || []).filter((m) => !m.isInstancedMesh);
    this.lot.root.updateMatrixWorld(true);
    this.lot.root.traverse((m) => m.isMesh && m !== this.lot.decal && L.push(m));
    return L.filter((m) => {
      b.setFromObject(m);
      return b.max.x - b.min.x < 45 && b.max.z - b.min.z < 45 && b.intersectsBox(near);
    });
  },
  // three mats off the range, a light on the flag, and a hat
  tenStuff(at, hd) {
    const T = this.ten, c = this.course, W = this.world, g = (T.g = new THREE.Group()), cv = document.createElement('canvas'), x = cv.getContext('2d');
    cv.width = cv.height = 256;
    x.fillStyle = '#15171a';
    x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#2f6b3c';
    x.fillRect(12, 12, 232, 210);
    for (let i = 0; i < 5200; i++) {
      x.fillStyle = ['#2a6237', '#38784a', '#275a33', '#3f8050'][i % 4];
      x.fillRect(12 + Math.random() * 230, 12 + Math.random() * 206, 1.4, 4);
    }
    // where a thousand people hit it fat
    for (const [u, v, R, a] of [[128, 96, 46, 0.5], [118, 90, 26, 0.6], [142, 104, 18, 0.5]]) {
      const k = x.createRadialGradient(u, v, 2, u, v, R);
      k.addColorStop(0, `rgba(24,30,24,${a})`);
      k.addColorStop(1, 'rgba(24,30,24,0)');
      x.fillStyle = k;
      x.fillRect(12, 12, 232, 210);
    }
    x.fillStyle = '#c9c4ae';
    x.font = '700 17px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.textAlign = 'center';
    x.fillText('PROPERTY OF THE RANGE', 128, 242);
    const t = (T.tex = new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const top = new THREE.MeshStandardMaterial({ map: t, roughness: 0.96 }), side = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 }), geo = new THREE.BoxGeometry(1.5, 0.05, 1.5), G = {};
    for (let i = -1; i < 2; i++) {
      const m = new THREE.Mesh(geo, [side, side, top, side, side, side]), X = at[0] + Math.cos(hd) * i * 1.58, Z = at[1] - Math.sin(hd) * i * 1.58;
      c.gradAt(X, Z, G);
      m.position.set(X, c.heightAt(X, Z) - 0.011, Z);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), V(-G.x, 1, -G.z).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hd + Math.PI + (i * 0.7 + 0.3) * 0.02));
      m.receiveShadow = true;
      g.add(m);
    }
    // a glow stick, taped to the flag
    const f = W.pinFlags[8], glow = (T.glow = new THREE.Group()), cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.2, 4, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.4, 0.5), fog: false }));
    const e = document.createElement('canvas'), y = e.getContext('2d');
    e.width = e.height = 64;
    const R = y.createRadialGradient(32, 32, 1, 32, 32, 32);
    [[0, 0.8], [0.2, 0.3], [1, 0]].forEach(([a, b]) => R.addColorStop(a, `rgba(205,255,90,${b})`));
    y.fillStyle = R;
    y.fillRect(0, 0, 64, 64);
    T.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(e), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
    T.halo.scale.setScalar(1.1);
    cap.position.y = 2.12;
    T.halo.position.y = 2.12;
    glow.add(cap, T.halo);
    f.add(glow);
    // the hat, upside down, with the money in it
    const hat = (T.hat = new THREE.Group()), felt = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.95, side: THREE.DoubleSide });
    hat.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0.005], [0.07, 0.006], [0.088, 0.03], [0.094, 0.115], [0.13, 0.122], [0.185, 0.132], [0.19, 0.138]].map(([a, b]) => new THREE.Vector2(a, b)), 28), felt));
    const bill = new THREE.MeshStandardMaterial({ color: 0x7f9a72, roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.155), bill);
      b.position.set(Math.sin(i * 2.4) * 0.04, 0.1 + (i % 3) * 0.012, Math.cos(i * 2.4) * 0.04);
      b.rotation.set(-0.5 + Math.sin(i * 5) * 0.5, i * 1.1, Math.cos(i * 3) * 0.6);
      hat.add(b);
    }
    hat.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
    g.add(hat);
    // off the back of the mats, out of the way of anybody's backswing
    const by = (d, w) => ({ x: at[0] - Math.sin(hd) * d + Math.cos(hd) * w, z: at[1] - Math.cos(hd) * d - Math.sin(hd) * w });
    this.tenStand(by(3.4, -3.6), { x: at[0], z: at[1] });
    W.scene.add(g);
  },
  tenStand(p, look) {
    const T = this.ten, c = this.course, a = Math.atan2(look.x - p.x, look.z - p.z);
    T.guy.put(p.x, p.z, a);
    const x = p.x + Math.sin(a + 0.7) * 0.85, z = p.z + Math.cos(a + 0.7) * 0.85;
    T.hat.position.set(x, c.heightAt(x, z), z);
  },
  tenthStep(dt) {
    const T = this.ten;
    if (this.asker && this.asker.mate.live) this.asker.mate.step(dt);
    if (!T) return;
    if (T.guy.live) {
      T.guy.step(dt);
      // once you have hit, he strolls down to see how it comes out
      if (!T.down && this.teed && this.strokes && this.state !== 'aim') {
        const p = this.course.pin, m = T.guy, v = V(m.x, 0, m.z).sub(this.cam.position).setY(0), f = this.cam.getWorldDirection(V()).setY(0), tee = this.hole.tee, a = Math.atan2(tee[0] - p.x, tee[1] - p.z) + 2.5;
        if (v.dot(f) < 0 && v.length() > 6) {
          T.down = 1;
          let d = 6;
          while (d < 20 && [S.GREEN, S.SAND, S.WATER].includes(this.course.surfaceAt(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d))) d += 1;
          this.tenStand({ x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }, p);
        }
      }
    }
    if (T.halo) T.halo.material.opacity = 0.75 + Math.sin(this.t * 2.3) * 0.12;
    // hazard lights
    if (T.blink) {
      T.blink.t -= dt;
      const on = T.blink.t > 0 && Math.floor(T.blink.t * 3.4) % 2 === 0;
      T.blink.g.visible = on;
      if (T.blink.t <= 0) T.blink.g.removeFromParent(), (T.blink = null);
    }
  },
  // off a roof, or off somebody's car
  clang(x, z, d, mine) {
    const T = this.ten, far = hyp(x - this.cam.position.x, z - this.cam.position.z), k = clamp(50 / Math.max(far, 1), 0.12, 1);
    if (!T || d.impact < 0.8) return;
    const car = this.lot.cars.find((q) => { const a = x - q.px, b = z - q.pz, c = Math.cos(q.yaw), s = Math.sin(q.yaw); return Math.abs(a * c - b * s) < q.W / 2 + 0.5 && Math.abs(a * s + b * c) < q.L / 2 + 0.5; });
    this.sfx.clack(clamp(d.impact / 14, 0.1, 1) * k);
    if (!car) return;
    this.sfx.bump(clamp(d.impact / 12, 0.1, 1) * k);
    if (d.impact < 4 || T.blink) return;
    // that one had an alarm
    const y = car.g.position.y + 0.68, g = new THREE.Group(), m = T.amber || (T.amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.7, 0.2), fog: false })), geo = T.bulb || (T.bulb = new THREE.SphereGeometry(0.075, 10, 8)), c = Math.cos(car.yaw), s = Math.sin(car.yaw);
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const b = new THREE.Mesh(geo, m), a = u * (car.W / 2 - 0.2), w = v * (car.L / 2 + 0.05);
      b.position.set(car.px + a * c + w * s, y, car.pz - a * s + w * c);
      g.add(b);
    }
    T.g.add(g);
    T.blink = { g, t: 5 };
    this.sfx.alarm(k);
    if (T.hit) return;
    T.hit = 1;
    setTimeout(() => {
      if (this.ten !== T) return;
      if (car === this.lot.mine) this.say('That was your car.', 3200);
      else this.tenSays('car');
    }, 900);
    if (mine) this.career.d.dents = (this.career.d.dents || 0) + 1;
  },
  // everybody is in. Who gets the hat
  hatTally() {
    const T = this.ten, C = this.career, id = this.course.id, s = this.round.me.at(-1), O = this.crew.P.map((p) => [p, p.scores.at(-1)]), low = Math.min(s, ...O.map((o) => o[1])), n = (s === low ? 1 : 0) + O.filter((o) => o[1] === low).length;
    const D = C.d.ten || (C.d.ten = {}), was = D[id] || { n: 0, w: 0, best: 99 }, hat = C.d.hat || (C.d.hat = {}), ace = s === 1, won = n === 1 && s === low;
    this.doneFor = 0;
    D[id] = { day: dayNo(), n: was.n + 1, w: was.w + (won ? 1 : 0), best: Math.min(was.best, s) };
    hat[id] = n > 1 ? T.pot : 0;
    if (won) C.g.money += T.pot;
    C.know(id, won ? 2 : 1);
    C.save();
    const who = n === 1 && !won ? O.find((o) => o[1] === low)[0].name : null;
    T.news = won ? `The hat had $${T.pot} in it. You did not get that from anybody.` : who ? `${who} went home with $${T.pot} in a hat. Do not ask where from.` : `There is $${T.pot} sitting in a hat somewhere. You know nothing about it.`;
    setTimeout(() => {
      if (this.ten !== T) return;
      const say = () => {
        if (won) this.sfx.cash();
        this.tenSays(won ? 'win' : who ? 'lose' : 'tie');
        this.doneFor = 0;
      };
      if (!ace) return say();
      setTimeout(() => this.ten === T && say(), this.tenSays('ace') * 1000 + 400);
    }, 1200);
  },
  // back to the nine you were playing, as if nothing happened
  tenthOver() {
    const T = this.ten;
    if (T.over) return;
    T.over = 1;
    this.state = 'card';
    this.action();
    this.blink(() => {
      this.tenthOff();
      T.r.news.push(T.news);
      this.state = 'holed';
      this.after();
    });
  },
  tenthOff() {
    const T = this.ten, c = this.course;
    if (this.asker) this.asker.mate.dispose(), (this.asker = null);
    if (!T) return;
    this.ten = null;
    c.holes[8] = T.q;
    forget(c, 8);
    c.mat = c.tops = null;
    T.g.removeFromParent();
    T.g.traverse((m) => m.isMesh && (m.geometry.dispose(), [].concat(m.material).forEach((k) => k.dispose())));
    T.tex.dispose();
    T.glow.removeFromParent();
    T.guy.dispose();
    if (this.crew && this.crew !== T.crew) this.crew.dispose();
    this.crew = T.crew;
    AWAY.forEach((n) => { this[n] = T.was[n]; });
    this.round = T.r;
    this.hole = T.q;
    if (this.crew) this.crew.P.forEach((p) => p.mate.live && (p.mate.man.root.visible = true));
  },
};
