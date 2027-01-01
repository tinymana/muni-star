// The parking lot. Every day at the course starts here: pop the trunk, hand your clubs to whoever is working the bag drop,
// and go tell the starter you have arrived. The cars are a different lot every day, and nicer ones at the nicer courses.
import * as THREE from 'three';
import { Car } from './car.js';
import { mergeGeometries } from './fuse.js';
import { Mate } from './mates.js';
import { Cart } from './cart.js';
import { STOCK } from './garage.js';
import { S, courseInfo, LOTS, HALF } from './course.js';
import { h, $ } from './ui.js';
import { dayNo } from './day.js';
import { localsOf } from './locals.js';
import { golfBag } from './foot.js';
import { ricky } from './hot.js';
import { SKINS, HAIRCOL, FABRIC } from './human.js';
import { clamp, lerp, makeRng } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, STALL = 2.75, DEEP = 6.1, HUT = [-18, 262];
// who works the bag drop. Said out loud, in this order. Recorded (tools/lot.py)
const G7 = (s) => Object.fromEntries(s.split('\n').map((t, i) => [['hi', 'walk', 'cart', 'own', 'tip', 'none', 'again'][i], t.trim()]));
export const GUYS = {
  mulligan: { name: 'Dougie', look: { sex: 'male', build: -0.5, skin: SKINS[1], hair: 'mullet', hairColor: HAIRCOL[5], hat: 'capB', hatColor: '#1f4a34', shirt: '#1f4a34', top: 'polo', out: 1, bottom: 'shorts', bottomColor: '#c7b28d', kicks: 'sneaker' }, says: G7(`Hey. I got your clubs. I won\u2019t drop them this time.
    You\u2019re walking? Like, the whole thing?
    You\u2019re in number nine. It pulls left. Or right. One of those.
    Brought your cart up. I only took it around the lot twice.
    Whoa. Thanks! I\u2019ll wipe your grooves. That sounded weird.
    That\u2019s cool. Smiles are free, I guess.
    You again! You\u2019re, like, here more than me. And I work here.`) },
  coyote: { name: 'Slim', look: { sex: 'male', build: -0.7, age: 1, skin: SKINS[1], stache: 1, hairColor: HAIRCOL[7], hat: 'straw', hatColor: '#cdb27a', shirt: '#8a4b2e', pattern: 'plaid', shirt2: '#e6d9b8', bottom: 'jeans', bottomColor: '#4d6285', kicks: 'boots', shoes: '#5d3a20' }, says: G7(`Morning. I\u2019ll take them sticks off your hands.
    On foot? Take water. Then take more water.
    She\u2019s old, but she\u2019ll get you there. So will I.
    That your rig? Checked it for snakes. Found one.
    Much obliged. I\u2019ll knock the dust out of your grooves.
    No matter. Dust don\u2019t tip either.
    Back for more, huh? Desert does that.`) },
  harbor: { name: 'Isla', look: { sex: 'female', skin: SKINS[0], hair: 'tail', hairColor: HAIRCOL[5], hat: 'beanie', hatColor: '#c9a227', shirt: '#25365c', top: 'hoodie', bottom: 'jeans', bottomColor: '#33445f' }, says: G7(`Morning! Give us your clubs, they look heavy.
    Walking? Good on you. Mind the wind, it pushes.
    That\u2019s you in the wee white one. The brakes are mostly fine.
    Your cart\u2019s had a rinse. The gulls had been at it.
    Oh, you\u2019re a gem. I\u2019ll give your grooves a proper scrub.
    No bother. The gulls leave me plenty.
    You\u2019re back! The wind was asking after you.`) },
  quarry: { name: 'Viktor', look: { sex: 'male', build: 0.6, muscle: 1, height: 1.09, skin: SKINS[0], hair: 'bald', bigBeard: 1, hairColor: HAIRCOL[1], hat: 'hard', hatColor: '#f4f1e6', shirt: '#cfe03a', top: 'tee', bottom: 'cargo', bottomColor: '#3c4654', kicks: 'boots', shoes: '#3a2a1c' }, says: G7(`Bag. Please. They make me say please.
    Walking. Hm. Respect.
    Cart is good. Do not drive off the edge. People do.
    Nice cart. I moved it with one hand.
    That is very kind. I will clean your grooves. Gently.
    That is fine. I am fine. We are fine.
    Hello again. I saved you the good towel.`) },
  lagoon: { name: 'Celestine', look: { sex: 'female', build: 0.5, age: 0.7, skin: SKINS[4], hair: 'curly', hairColor: HAIRCOL[0], hat: 'visor', hatColor: '#f07a5a', shirt: '#24a0a8', pattern: 'floral', shirt2: '#f7d774', bottom: 'shorts', bottomColor: '#f4efe2', kicks: 'sneaker' }, says: G7(`Hey, cher! Let me get them clubs before something else does.
    Walking? Stay out the tall grass, now. I mean it.
    Here\u2019s your cart. If the seat moves, don\u2019t sit on it.
    Your cart\u2019s all ready. Had to ask a turtle to get out.
    Aw, merci! I\u2019ll get that mud out your grooves.
    That\u2019s all right, cher. Luck\u2019s free too.
    Look who\u2019s back! With both legs and everything!`) },
};
// who parks where
const ROW = {
  mulligan: ['cive', 'rallye', 'stallion', 'truck', 'wagon', 'van', 'wrz', 'camellia', 'camellia', 'cive'],
  coyote: ['truck', 'truck', 'wagon', 'magnum', 'stallion', 'van', 'camellia', 'truck'],
  harbor: ['b328', 'wrz', 'wagon', 'cive', 'roadlet', 'van', 'rallye', 'm5'],
  quarry: ['truck', 'truck', 'wagon', 'magnum', 'stallion', 'van', 'wrz', 'truck'],
  lagoon: ['m5', 'corvo', 'zuffen', 'vespero', 'roadlet', 'b328', 'magnum', 'm5', 'zuffen'],
};
const PAINT = ['#e6e7e3', '#e6e7e3', '#b9bec2', '#8b9298', '#3f454b', '#17191c', '#17191c', '#20304f', '#8f1a1f', '#2d4d3e', '#6d88a0', '#b09b74'], LOUD = ['#c2202a', '#e2b21c', '#e6e7e3', '#17191c', '#1d3f8f', '#0f7a55'];

const tags = (g) => (g ? g.name.replace(/[^a-z0-9 ]/gi, '').slice(0, 7).trim().toUpperCase() : '') || 'MUNI 9';

export class Lot {
  constructor(G) {
    const id = G.course.id, a = LOTS[id];
    this.G = G;
    this.id = id;
    [this.x, this.z, this.a] = a;
    this.on = true;
    this.root = new THREE.Group();
    G.world.pave([...a, ...HALF]);
    G.world.scene.add(this.root);
    const tee = G.course.holes[0].tee, [ux, uz] = this.dir(1, 0);
    this.side = (tee[0] - this.x) * ux + (tee[1] - this.z) * uz > 0 ? 1 : -1; // the end nearest the first tee is where people go in and out
    this.fill();
    // yours. Everybody's first car was one of these
    const g = G.career.g, q = (this.mine = new Car(G.world, 'camellia', '#c9bd9f', { trunk: true, full: true, dull: 0.75, plate: tags(g) }));
    this.put(q, 2 * this.side, 1);
    // somebody else has his trunk open
    if (ricky(this.id) || G.forceRicky) this.ricky = this.put(new Car(G.world, 'magnum', '#3a1f24', { trunk: true, rim: 1, dull: 0.5, plate: 'RICKY 1' }), 1 * this.side, -1);
    this.stick(q);
  }
  dir(u, v) {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    return [u * c + v * s, -u * s + v * c];
  }
  // so far along the rows, so far across
  at(u, v) {
    const [x, z] = this.dir(u, v);
    return { x: this.x + x, z: this.z + z };
  }
  // the flattest dry spot near there, clear of whatever is already standing around
  level(u, v, R, not = [], bad = null) {
    const c = this.G.course, o = this.at(u, v);
    let best = o, low = 1e9;
    for (let r = 0; r <= R; r += 0.7) for (let a = 0; a < 6.28; a += r ? 0.5 : 9) {
      const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, dx = x - this.x, dz = z - this.z, C = Math.cos(this.a), N = Math.sin(this.a);
      if (Math.abs(dx * C - dz * N) < HALF[0] + 1.3 && Math.abs(dx * N + dz * C) < HALF[1] + 1.3) continue;
      if (c.dist(x, z, 3) < 2.5 || not.some((q) => hyp(q.x - x, q.z - z) < 2.3) || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 1.4)) continue;
      if (c.data.pads.some(([a, b, W, D], i) => Math.abs(x - a) < (i ? W : D) / 2 + 2 && Math.abs(z - b) < (i ? D : W) / 2 + 2)) continue;
      const g = c.gradAt(x, z, {}), w = hyp(g.x, g.z) * 14 + r * 0.35 + (bad ? bad(x, z) : 0);
      if (w < low) [low, best] = [w, { x, z }];
    }
    return best;
  }
  // nose out, trunk to the aisle. k: which stall, r: which row, +1 or -1
  put(q, k, r, slip = 0) {
    const p = this.at(k * STALL + slip, r * DEEP), c = this.G.course, yaw = this.a + (r > 0 ? Math.PI : 0), f = [-Math.sin(yaw), -Math.cos(yaw)], y = (d) => c.heightAt(p.x + f[0] * d, p.z + f[1] * d), a = y(q.wb / 2), b = y(-q.wb / 2);
    q.g.position.set(p.x, (a + b) / 2, p.z);
    q.g.rotation.set(Math.atan2(a - b, q.wb), yaw, 0, 'YXZ');
    Object.assign(q, { px: p.x, pz: p.z, yaw });
    (this.cars || (this.cars = [])).push(q);
    this.root.add(q.g);
    return q;
  }
  // everybody else's, drawn as few big pieces
  fill() {
    const G = this.G, r = makeRng(dayNo() * 41 + this.id.length * 7 + 3), L = [...ROW[this.id]].sort(() => r() - 0.5), rich = this.id === 'lagoon', kinds = {}, mats = {}, one = new THREE.Matrix4();
    const free = [];
    for (const row of [1, -1]) for (let k = -3; k <= 3; k++) if (!(row === 1 && Math.abs(k - 2 * this.side) < 2 && k !== 2 * this.side - this.side)) free.push([k, row]);
    free.sort(() => r() - 0.5);
    L.slice(0, G.world.quality > 0.6 ? 8 : 5).forEach((id, i) => {
      if (!free[i] || (free[i][1] === 1 && free[i][0] === 2 * this.side) || (free[i][1] === -1 && free[i][0] === this.side && (ricky(this.id) || G.forceRicky))) return;
      const q = new Car(G.world, id, rich && r() < 0.6 ? LOUD[Math.floor(r() * LOUD.length)] : PAINT[Math.floor(r() * PAINT.length)], { rim: Math.floor(r() * 4), dull: rich ? 0 : r() * 0.6, plate: `${String.fromCharCode(65 + r() * 26, 65 + r() * 26)}${Math.floor(100 + r() * 899)}` });
      this.put(q, ...free[i], (r() - 0.5) * 0.3);
      q.g.updateMatrixWorld(true);
      const own = new Set(['paint', 'roof', 'plate', 'accent']);
      for (const m of [...q.g.children]) {
        const key = Object.keys(q.M).find((k) => q.M[k] === m.material);
        if (own.has(key)) continue;
        one.multiplyMatrices(q.g.matrixWorld, m.matrix);
        (kinds[key] || (kinds[key] = [])).push(m.geometry.applyMatrix4(one));
        if (!mats[key]) mats[key] = m.material;
        else if (mats[key] !== m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
        q.g.remove(m);
      }
    });
    this.M = mats;
    for (const k in kinds) {
      const m = new THREE.Mesh(mergeGeometries(kinds[k]), mats[k]);
      kinds[k].forEach((e) => e.dispose());
      m.castShadow = ['black', 'tire', 'interior'].includes(k);
      m.receiveShadow = k !== 'dim';
      this.root.add(m);
    }
  }
  // what is on your bumper
  stick(q) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    [c.width, c.height] = [512, 128];
    x.fillStyle = '#f4efe2';
    x.fillRect(0, 0, 512, 128);
    x.strokeStyle = '#1f4a34';
    x.lineWidth = 10;
    x.strokeRect(8, 8, 496, 112);
    x.fillStyle = '#1f4a34';
    x.textAlign = 'center';
    x.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.fillText('MY OTHER CAR IS', 256, 58);
    x.fillText('A GOLF CART', 256, 104);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    this.decal = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
    this.decal.position.set(-0.52, 0.42, q.L / 2 - 0.002 + 0.03);
    q.g.add(this.decal);
  }
  // nobody walks or drives through a parked car
  solid(o, r) {
    for (const q of this.cars) {
      const dx = o.x - q.px, dz = o.z - q.pz, c = Math.cos(q.yaw), s = Math.sin(q.yaw), u = dx * c - dz * s, v = dx * s + dz * c, W = q.W / 2 + r, L = q.L / 2 + r;
      if (Math.abs(u) >= W || Math.abs(v) >= L) continue;
      const a = W - Math.abs(u), b = L - Math.abs(v), nu = a < b ? Math.sign(u || 1) * W : u, nv = a < b ? v : Math.sign(v || 1) * L;
      o.x = q.px + nu * c + nv * s;
      o.z = q.pz - nu * s + nv * c;
      if (o.v && Math.abs(o.v) > 0.6) o.v *= 0.8;
    }
  }
  // right behind it, where the trunk is
  get tail() {
    const q = this.mine, d = q.L / 2 + 0.75;
    return { x: q.px + Math.sin(q.yaw) * d, z: q.pz + Math.cos(q.yaw) * d, yaw: q.yaw + Math.PI };
  }
  // leaning over somebody's trunk. low: how much of the bottom of the picture is taken
  into(q, u, low = 0) {
    const y = q.g.position.y, s = Math.sin(q.yaw), c = Math.cos(q.yaw), at = (a, v, h) => [q.px + a * c + v * s, y + h, q.pz - a * s + v * c];
    // a phone held upright has to stand back to get all of it in, and look a little low so the buttons are not in the way
    const t = this.G.tall, b = lerp(0.42, 0.95, t), h = lerp(2.25, 3.15, t);
    return { from: at(u, q.L / 2 + b, h), to: at(u * 0.2, q.tub.z + lerp(0.02, 0.12, t) + low, q.tub.y + 0.1 - low * 0.4) };
  }
  tick(dt) {
    const c = this.G.cam.position, far = hyp(c.x - this.x, c.z - this.z);
    this.root.visible = far < 260;
    if (far > 60) return;
    this.mine.tick(dt);
    if (this.ricky) this.ricky.tick(dt);
    const st = this.G.state;
    if (st === 'walk') this.solid(this.G.me, 0.3);
    if (st === 'drive') this.solid(this.G.cart, 0.75);
  }
  dispose() {
    this.G.world.pave(null);
    this.cars.forEach((q) => q.dispose());
    this.root.removeFromParent();
    this.root.traverse((m) => m.isMesh && m.geometry.dispose());
    for (const k in this.M) { if (this.M[k].map) this.M[k].map.dispose(); this.M[k].dispose(); }
    if (this.decal) this.decal.material.map.dispose(), this.decal.material.dispose();
  }
}

export const Parked = {
  // nobody has ever swung a club here
  brandNew() {
    return !this.career.nines && !this.career.g.rounds;
  },
  // straight to the first tee with a cart full of clubs. The parking lot can wait for the second round
  firstNine() {
    this.slot = 1;
    this.afoot = false;
    this.weather();
    this.startRound('casual');
    this.onTee();
  },
  // ball on a peg, driver in your hands. Everything else can be learned on the way to it
  onTee() {
    if (this.crew || !this.round || this.round.i) return;
    const t = this.hole.tee;
    this.me = { x: t[0], z: t[1], yaw: 0 };
    this.held = this.lastClub = 0;
    this.teeUp();
    this.snap = true;
  },
  // once a day at each course. After that you know where everything is
  viaLot(go) {
    const C = this.career, id = this.course.id, day = `${dayNo()}`;
    if (this.brandNew()) return go(), this.onTee();
    if (!this.lot || (C.d.lot || {})[id] === day) return go();
    C.d.lot = { ...(C.d.lot || {}), [id]: day };
    C.save();
    this.arrive(go);
  },
  arrive(go) {
    const P = this.lot, C = this.career, id = this.course.id, K = this.cart, e = P.side, guy = GUYS[id];
    this.menus.clear();
    this.dropCrew();
    this.evening(this.sky.n || this.sky.r || !this.career.life ? 0 : this.slot === 2 ? 1 : this.slot === 0 ? -1 : 0);
    this.sfx.line(`ten_${id}`);
    this.round = this.held = this.ball = null;
    this.teed = false;
    this.strokes = 0;
    this.mode = 'lot';
    P.mine.up = P.mine.want = 0;
    P.mine.tag(tags(C.g));
    const post = P.level(e * (HALF[0] + 2.2), -1.4, 2.5), on = this.hutSpot(), unit = (a, b) => { const x = b.x - a.x, z = b.z - a.z, l = hyp(x, z) || 1; return [x / l, z / l]; };
    // not with somebody standing right behind it, where the view is from
    const car = P.level(e * (HALF[0] + 5.2), 1.6, 5, [post], (x, z) => { const [a, b] = unit(post, { x, z }), [i, j] = unit({ x, z }, on); return a * i + b * j > 0.35 ? 6 : 0; }), L = [post, car];
    this.duty = { kind: 'lot', step: 'trunk', go, t: 0, foot: !!this.afoot, bag: false, junk: [] };
    const d = this.duty;
    K.place(car.x, car.z, Math.atan2(on.x - car.x, on.z - car.z));
    this.dress();
    // the row of rentals, waiting on the grass
    if (!d.spare) d.spare = [[8.2, 3.4], [8.2, 5.4], [8.2, 7.4]].slice(0, this.world.quality > 0.6 ? 3 : 1).map(([u, v], i) => {
      const q = P.level(e * (HALF[0] + u), v, 6, L), k = new Cart(this.world, this.course);
      k.skin.set({ ...STOCK, plate: `SHED ${[4, 12, 7][i]}` });
      k.place(q.x, q.z, Math.atan2(P.x - q.x, P.z - q.z) + (i - 1) * 0.06);
      L.push(q);
      k.g.visible = true;
      this.world.scene.add(k.g);
      return k;
    });
    const face = P.at(0, 0);
    d.guy = new Mate(this, { name: guy.name, look: guy.look, seat: 1, color: '#e9e4d2', near: 46 });
    d.guy.away = false;
    d.guy.load().then(() => {
      if (this.duty !== d || !d.guy.live) return;
      d.guy.put(post.x, post.z, Math.atan2(face.x - post.x, face.z - post.z));
      d.guy.hi = 2.6;
    });
    const s = this.staff().starter, hut = this.hutSpot(), walt = id === 'mulligan' && localsOf('quarry').find((q) => q.id === 'walt');
    d.boss = new Mate(this, { name: s.name, look: walt ? walt.look : s.look, seat: 2, color: '#e9e4d2', near: 120 });
    d.boss.away = false;
    d.boss.load().then(() => { if (this.duty === d && d.boss.live) d.boss.put(hut.x, hut.z, hut.yaw); });
    this.sfx.line(`bag_${id}`);
    this.sfx.line('start');
    this.rickyIn(d);
    this.sfx.setScene('play');
    // off to one side of it, so you can see in
    const t = P.tail, y = P.mine.yaw, w = -0.75 * e;
    this.me = { x: t.x + Math.sin(y) * 0.7 + Math.cos(y) * w, z: t.z + Math.cos(y) * 0.7 - Math.sin(y) * w };
    this.me.yaw = Math.atan2(P.mine.px - this.me.x, P.mine.pz - this.me.z);
    this.hud(true);
    this.toWalk();
    this.camYaw += 0.3 * e;
    d.boot = golfBag(this.world, C.cart, this.man, C.g.name.split(' ')[0].toUpperCase());
    const T = P.mine.tub;
    d.boot.g.position.set(-0.1, T.y + 0.135, T.z - 0.165);
    d.boot.g.rotation.set(0.1, 0, -Math.PI / 2 + 0.05);
    P.mine.g.add(d.boot.g);
    this.snap = true;
    this.say(`${courseInfo(id).name}. ${this.career.life ? ['The sun is not even up.', 'Plenty of time.', 'Last ones out today.'][this.slot ?? 1] : 'Plenty of time.'}`, 3200);
    this.hint('lot', 'Your clubs are in the trunk.', 4200, () => !!this.duty && this.duty.step === 'trunk');
  },
  // in front of his window, looking down the path
  hutSpot() {
    const [x, z] = HUT, c = this.course, P = this.lot;
    let best = null, low = 1e9;
    for (let a = 0; a < 6.28; a += 0.26) {
      const X = x + Math.sin(a) * 3.6, Z = z + Math.cos(a) * 3.6, sf = c.surfaceAt(X, Z);
      if ([S.WATER, S.SAND, S.TEE, S.GREEN].includes(sf) || c.treesNear(X, Z).some((t) => hyp(t.x - X, t.z - Z) < t.tr + 1)) continue;
      const v = hyp(X - P.x, Z - P.z) * 0.4 + Math.abs(c.dist(X, Z, 4) || 0) * 0.1;
      if (v < low) [low, best] = [v, { x: X, z: Z, yaw: Math.atan2(P.x - X, P.z - Z) }];
    }
    return best || { x, z: z + 3.6, yaw: 0 };
  },
  lotStep(dt) {
    const d = this.duty, P = this.lot, st = this.state, me = st === 'drive' ? this.cart : this.me, T = P.tail, D = (o) => hyp(me.x - o.x, me.z - o.z), skip = st === 'walk' ? ['Skip', () => this.teeTime()] : [];
    d.t += dt;
    d.guy.step(dt);
    d.boss.step(dt);
    for (const [m, near] of [[d.guy, 9], [d.boss, 16]]) if (m.live && m.mode === 'stand' && D(m) < near) {
      const w = Math.atan2(me.x - m.x, me.z - m.z) - m.yaw, a = Math.atan2(Math.sin(w), Math.cos(w));
      if (Math.abs(a) > 0.06) m.yaw += a * (1 - Math.exp(-3 * dt)), m.stand();
      if (!m.met) m.met = m.hi = 2.2;
    }
    if (d.bag && P.mine.want && D(T) > 2.6) {
      P.mine.want = 0;
      setTimeout(() => this.sfx.bump(0.7), 260);
    }
    // the bag drop is behind you, so you look round, and whoever works there keeps waving until you come over
    if (st === 'walk' && d.step === 'guy' && d.guy.live) {
      const to = Math.atan2(d.guy.x - me.x, d.guy.z - me.z), s = this.stick.read(), k = 1 - Math.exp(-3.4 * dt), by = (a) => Math.atan2(Math.sin(a), Math.cos(a)) * k;
      if (hyp(s.x, s.y) > 0.08) d.turn = 0;
      if (d.turn) {
        d.turn = Math.max(0, d.turn - dt);
        me.yaw += by(to - me.yaw);
        this.camYaw += by(to - this.camYaw);
        this.orbit -= this.orbit * k;
      }
      if ((d.wave = (d.wave || 0) - dt) < 0) d.guy.hi = 2.4, d.wave = 6.5;
    }
    const deal = this.rickyStep(dt, D);
    if (this.dip || !$('#call').hidden || d.busy) return this.action();
    if (deal && st === 'walk' && d.step !== 'bag') return this.act2(...deal, ...skip);
    if (st === 'walk' && d.step === 'trunk' && D(T) < 1.9) return this.act2('Pop the trunk', () => this.popTrunk(), ...skip);
    if (st === 'walk' && d.step === 'bag') return this.act2(P.mine.up > 0.7 ? 'Get your clubs' : null, () => this.takeBag(), ...skip);
    if (st === 'walk' && d.step === 'guy' && d.guy.live && D(d.guy) < 3.2) return this.act2('Say hi', () => this.meetGuy(), ...skip);
    const there = D(d.boss) < (st === 'drive' ? 8 : 3.6) && (st === 'walk' || Math.abs(this.cart.v) < 2.4);
    if (d.step === 'ride' && there) return this.act2('Check in', () => this.checkIn());
    if (d.step === 'ride' && st === 'walk' && d.foot) return this.act2('Walk over', () => this.lotWalk(), ...skip);
    if (d.step === 'ride' && st === 'walk' && D(this.cart) < 5) return this.act2('Drive', () => this.getIn(), ...skip);
    this.act2(null, null, ...skip);
  },
  popTrunk() {
    const d = this.duty;
    d.step = 'bag';
    this.lot.mine.want = 1;
    d.view = this.lot.into(this.lot.mine, 0.16 * this.lot.side);
    this.sfx.bump(0.35);
    this.sfx.tick();
  },
  takeBag() {
    const d = this.duty;
    d.step = 'guy';
    d.view = null;
    d.bag = true;
    d.turn = 2.4;
    d.boot.g.dispose();
    d.boot = null;
    this.sfx.clubs();
    const w = GUYS[this.course.id].name;
    this.hint('bagdrop', `That is ${w}, waving. Walk over and hand them your clubs.`, 4200, () => !!this.duty && this.duty.step === 'guy');
  },
  // a line, out loud if there is a recording of it
  guySays(k) {
    const id = this.course.id, q = GUYS[id], t = q.says[k], n = this.sfx.speak(`bag_${id}`, k) || 1.1 + t.length * 0.052;
    this.say(`${q.name}: ${t}`, n * 1000 + 800);
    return n;
  },
  meetGuy() {
    const d = this.duty, C = this.career, q = GUYS[this.course.id], met = (C.d.guys || (C.d.guys = {})), n = met[this.course.id] || 0, tip = 2, say = (k, then, wait = 0.3) => { d.busy = true; const s = this.guySays(k); setTimeout(() => { if (this.duty !== d) return; d.busy = false; then && then(); }, (s + wait) * 1000); };
    met[this.course.id] = n + 1;
    C.save();
    d.step = 'tip';
    d.chatty = true;
    say(n > 0 && n % 2 === 0 ? 'again' : 'hi', () => {
      if (!d.foot) {
        d.bag = false; // on the back of the cart
        this.sfx.clubs();
      }
      const on = (paid) => {
        this.unchat();
        this.sfx.tick();
        if (paid) {
          C.g.money -= tip;
          this.clean = 1;
          C.know(this.course.id, 0.4);
          C.save();
          this.sfx.cash();
        }
        say(paid ? 'tip' : 'none', () => say(d.foot ? 'walk' : C.mine ? 'own' : 'cart', () => {
          d.step = 'ride';
          d.chatty = false;
          if (this.tenSlip()) return void this.tenSays('slip');
          this.hint('checkin', `Now find ${this.staff().starter.name} and check in.`, 3800, () => !!this.duty && this.duty.step === 'ride');
        }, 0.1));
      };
      if (C.g.money < tip) return on(false);
      this.chat(q.name, d.foot ? 'is wiping down your clubs' : 'is strapping in your bag', [[`Tip $${tip}`, () => on(true), 'yes'], ['Just say thanks', () => on(false)]]);
    });
  },
  // somebody is on foot, and it is a ways
  lotWalk() {
    const d = this.duty;
    this.blink(() => {
      const b = d.boss, a = Math.atan2(this.lot.x - b.x, this.lot.z - b.z);
      this.me = { x: b.x + Math.sin(a) * 3, z: b.z + Math.cos(a) * 3, yaw: a + Math.PI };
      this.toWalk();
      this.snap = true;
    });
  },
  // black for a moment, and something has changed
  blink(f) {
    if (this.dip) return;
    const e = (this.dip = document.createElement('div'));
    e.className = 'dip';
    document.body.append(e);
    this.action();
    setTimeout(() => {
      f();
      e.classList.add('out');
      setTimeout(() => { e.remove(); this.dip = null; }, 480);
    }, 900);
  },
  checkIn() {
    const d = this.duty;
    d.step = 'in';
    d.busy = true;
    if (this.state === 'drive') this.getOut();
    d.boss.hi = 2.2;
    this.talk(this.hello());
    this.greeted = true;
    const over = () => { if (this.duty !== d) return; if (this.sfx.talking && d.t < d.till) return void setTimeout(over, 200); this.teeTime(); };
    d.till = d.t + 9;
    setTimeout(over, 2600);
  },
  teeTime() {
    const d = this.duty;
    if (!d || d.kind !== 'lot' || this.dip) return;
    this.blink(() => {
      if (this.duty !== d) return;
      this.offDuty();
      d.go();
    });
  },
  lotOver(d) {
    this.unchat();
    this.action();
    this.rickyOut(d);
    d.guy.dispose();
    d.boss.dispose();
    if (d.boot) d.boot.g.dispose();
    (d.spare || []).forEach((k) => k.g.removeFromParent());
    if (this.lot) this.lot.mine.want = 0;
  },
};
