// The drink cart, parked beside the path on two holes a round. Pull up, buy something, tip whoever is driving, or, with nobody waiting at home, try your luck.
// At Mulligan that is Penny or Beau. Every other course has its own two, with their own menu and their own way of talking (staff.js).
import { $ } from './ui.js';
import { Mate } from './mates.js';
import { PENNY, FREE, FLIRT, SPARK } from './lines.js';
import { STOCK } from './garage.js';
import { STATS } from './career.js';
import { S, courseInfo } from './course.js';
import { staffOf } from './staff.js';

const LOOK = { sex: 'female', build: -0.2, face: 1, age: 0, skin: '#d29a74', hair: 'tail', hairColor: '#7a4d26', eyes: '#4f7a4a', beard: 0, hat: 'visor', hatColor: '#f4efe2', shirt: '#0f8f86', shirt2: '#f4efe2', pattern: 'solid', bottom: 'shorts', bottomColor: '#f4efe2', shoes: '#f4efe2', height: 0.98 };
const BEAU = { sex: 'male', build: 0.15, face: 2, age: 0, skin: '#b97f5a', hair: 'curly', hairColor: '#2b1a10', eyes: '#4f7a4a', beard: 0.35, hat: 'none', hatColor: '#f4efe2', shirt: '#0f8f86', shirt2: '#f4efe2', pattern: 'solid', bottom: 'shorts', bottomColor: '#f4efe2', shoes: '#f4efe2', height: 1.05 };
const CART = { ...STOCK, body: '#0f8f86', body2: '#f4efe2', roof: '#f4efe2', seat: '#f4efe2', bag: '#ee6c1f', pat: 'stripe', rim: 'white', fringe: 1, string: 1, flag: 1 };
const PAINT = { coyote: '#b8502c', harbor: '#24506e', quarry: '#e0a21f', lagoon: '#d9486c', moon: '#6f5fc0' };
const MENU = [['water', 2], ['lemon', 4], ['dog', 6], ['beer', 7]];
export const TIP = 10, LIFT = 5;
const WORD = { power: 'You feel stronger. Power is up', accuracy: 'You feel steady. Accuracy is up', touch: 'Your hands feel soft. Touch is up', putting: 'The hole looks bigger. Putting is up', recovery: 'Rough does not scare you. Recovery is up' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Penny {
  constructor(G) {
    this.G = G;
    const r = G.round, n = (k) => Math.floor(Math.random() * k);
    this.id = G.course.id;
    this.k = courseInfo(this.id).k; // a hot dog on the moon is not a Mulligan hot dog
    // with nobody at home to ring you, she comes round once more
    this.r = r.girl || (r.girl = { at: this.free ? [1 + n(2), 4 + n(2), 7] : [1 + n(3), 5 + n(3)], beer: 0, n: 0 });
    // with somebody at home it could be either of them behind the wheel
    if (this.r.guy === undefined) this.r.guy = this.free ? +(G.caller === 'guys') : +(Math.random() < 0.5);
    this.us = staffOf(this.id)[this.r.guy ? 'm' : 'f'];
    this.home = this.id === 'mulligan';
    G.career.lift = this.r.lift || null;
  }
  // cart girls only
  get free() {
    return ['none', 'guys'].includes(this.G.caller);
  }
  get name() {
    return this.us.name;
  }
  // which recording a line is in, and the lines there are to flirt with
  tape(k) {
    return !this.home ? `cart_${this.id}_${this.r.guy ? 'm' : 'f'}` : this.r.guy ? 'beau' : PENNY[k] ? 'pen' : 'free';
  }
  get flirts() {
    return this.home ? FLIRT : this.us.flirt;
  }
  words(k) {
    if (!this.home) return this.us.says[k];
    const f = FLIRT[k.replace(/\d$/, '')];
    return PENNY[k] || FREE[k] || SPARK[k] || (/\d$/.test(k) ? f.ask[+k.at(-1)][1] : f.say);
  }
  get tipOf() {
    return Math.round(TIP * this.k);
  }
  // how well it is going between the two of you. Three good lines gets you a number, six and you never pay again
  get spark() {
    const g = this.G.career.g;
    return ((g.spark || (g.spark = {}))[this.name] || 0);
  }
  dispose() {
    this.leave();
    this.G.career.lift = null;
  }
  leave() {
    if (this.open) this.close();
    if (this.mate) this.mate.dispose();
    this.mate = null;
  }
  hole(i) {
    this.leave();
    if (!this.r.at.includes(i)) return;
    const at = this.spot(this.G.hole);
    if (!at) return;
    this.at = at;
    this.greeted = false;
    this.tried = false;
    new Set([this.tape('hi0'), this.tape('free0')]).forEach((k) => this.G.sfx.line(k));
    const c = PAINT[this.id] || '#0f8f86', m = (this.mate = new Mate(this.G, { name: this.name, look: this.home ? (this.r.guy ? BEAU : LOOK) : this.us.look, cart: { ...CART, body: c }, seat: 1, color: c, near: 60 }));
    m.load().then(() => {
      if (!m.live) return;
      m.put(at.px, at.pz, at.face);
      m.man.mood = 0.55;
      m.cart.place(at.x, at.z, at.yaw);
      m.cart.g.visible = true;
    });
  }
  // on the grass right beside the path, clear of trees, greens and anybody's line
  spot(q) {
    const c = this.G.course, [tx, tz] = q.tee, [gx, gz] = q.green, L = Math.hypot(gx - tx, gz - tz), ux = (gx - tx) / L, uz = (gz - tz) / L;
    let best = null, top = 1e9;
    for (let s = L * 0.2; s < L * 0.85; s += 3) for (let o = -60; o <= 60; o += 1.5) {
      const x = tx + ux * s - uz * o, z = tz + uz * s + ux * o;
      if (!c.inBounds(x, z, 6)) continue;
      const d = c.dist(x, z, 4);
      if (d < 2.0 || d > 2.8) continue;
      const sf = c.surfaceAt(x, z);
      if (sf !== S.ROUGH && sf !== S.FAIRWAY) continue;
      const nx = c.dist(x + 1, z, 4) - c.dist(x - 1, z, 4), nz = c.dist(x, z + 1, 4) - c.dist(x, z - 1, 4), n = Math.hypot(nx, nz);
      if (n < 1.2 || c.dist(x, z, 1) < 7.8 || c.dist(x, z, 2) < 3 || c.dist(x, z, 3) < 5 || c.dist(x, z, 6) < 7.8) continue;
      if (c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < 2.6 + t.tr)) continue;
      const steep = Math.abs(c.heightAt(x + 1.5, z) - c.heightAt(x - 1.5, z)) + Math.abs(c.heightAt(x, z + 1.5) - c.heightAt(x, z - 1.5));
      const v = Math.abs(s / L - 0.5) * 30 + Math.max(0, 14 - Math.abs(o)) * 3 + (sf === S.FAIRWAY ? 12 : 0) + steep * 20 + Math.abs(o) * 0.1;
      if (v < top) [top, best] = [v, { x, z, nx: nx / n, nz: nz / n }];
    }
    if (!best) return null;
    const { x, z, nx, nz } = best, yaw = Math.atan2(-nz, nx) + (((-nz) * uz + nx * ux) < 0 ? 0 : 0), tX = Math.sin(yaw), tZ = Math.cos(yaw);
    return { ...best, yaw, px: x - nx * 1.35 - tX * 0.55, pz: z - nz * 1.35 - tZ * 0.55, face: Math.atan2(-nx, -nz) };
  }
  tick(dt) {
    const m = this.mate, G = this.G;
    if (!m) return;
    m.step(dt);
    if (!m.live) return;
    m.cart.g.visible = m.far() < 260;
    m.man.mood = 0.55;
    const st = G.state, p = st === 'drive' ? G.cart : G.me, d = Math.hypot(p.x - m.x, p.z - m.z);
    // her cart is solid, and so is she
    this.shove(G.cart, 1.9);
    if (this.open && st === 'walk' && G.vel < 0.1) {
      const a = Math.atan2(m.x - G.me.x, m.z - G.me.z) - G.me.yaw;
      G.me.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-5 * dt));
    }
    if (st === 'walk') this.shove(G.me, 0.95, 1.35);
    // she turns to whoever pulls up
    const want = d < 12 ? Math.atan2(p.x - m.x, p.z - m.z) : this.at.face, w = Math.atan2(Math.sin(want - m.yaw), Math.cos(want - m.yaw));
    if (m.mode === 'stand' && Math.abs(w) > 0.02) {
      m.yaw += w * (1 - Math.exp(-3 * dt));
      m.stand();
    }
    if (d < 17 && !this.greeted && ['walk', 'drive'].includes(st) && !G.callOn && !G.sfx.talking) {
      this.greeted = true;
      m.hi = 2.4;
      const n = this.r.n++;
      const hi = () => pick(['hi0', 'hi1', 'hi2']);
      this.says(!this.free ? (n ? 'back' : hi()) : this.home ? (n ? ['free3', 'free1'][Math.min(n, 2) - 1] : pick(['free0', 'free2'])) : n ? ['free0', 'free1'][Math.min(n, 2) - 1] : hi());
    }
    if (this.open && (d > 9 || !['walk', 'drive'].includes(st) || $('#hud').hidden)) this.close();
  }
  shove(o, rc, rp = 1.0) {
    const m = this.mate;
    for (const [x, z, r] of [[m.cart.x, m.cart.z, rc], [m.x, m.z, o === this.G.cart ? 1.25 : 0.55]]) {
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 0.01, R = x === m.cart.x ? (o === this.G.cart ? rc : rp) : r;
      if (d >= R) continue;
      o.x = x + (dx / d) * R;
      o.z = z + (dz / d) * R;
      if (o === this.G.cart && Math.abs(o.v) > 0.6) o.v *= 0.86;
    }
  }
  // talking, or about to
  get chatty() {
    const m = this.mate, G = this.G;
    return !!m && m.live && Math.hypot(G.me.x - m.x, G.me.z - m.z) < 4.2 && (this.open || (this.busy || 0) > G.t);
  }
  near(p, st) {
    const m = this.mate;
    return !!m && m.live && !this.open && !this.G.callOn && Math.hypot(p.x - m.x, p.z - m.z) < (st === 'drive' ? 6.5 : 4.2);
  }
  says(k, then) {
    const G = this.G, t = this.words(k), d = G.sfx.speak(this.tape(k), k, 0.95), s = d || 0.9 + t.length * 0.052;
    G.say(t, s * 1000 + 800);
    this.busy = G.t + s + 1.6;
    if (then) this.later = setTimeout(then, s * 1000 + 350);
    return s;
  }
  menu() {
    const G = this.G, r = this.r, g = G.career.g;
    this.open = true;
    G.unchat();
    const kept = this.spark >= 6;
    G.chat(this.name, kept ? 'Your money is no good here' : `You have $${g.money}`, [...MENU.map(([k, b]) => [k, staffOf(this.id).menu[k], Math.round(b * this.k)]).map(([k, t, v]) => [kept ? t : `${t}  $${v}`, () => this.buy(k, kept ? 0 : v)]), [`Tip $${this.tipOf}`, () => this.tip(), this.free ? '' : 'yes'], this.free ? ['Flirt', () => this.flirt(), 'yes'] : ['Any news?', () => this.news()], ['Nothing today', () => { this.says('none'); this.close(); }, 'no']], 'penny');
  }
  // one try a visit
  flirt() {
    const G = this.G, C = G.career;
    this.close();
    if (this.tried) return void this.says('enough');
    this.tried = true;
    const seen = C.d.lines || (C.d.lines = []), K = Object.keys(this.flirts), tag = (q) => (this.home ? q : `${this.id}_${q}`), k = pick(K.filter((q) => !seen.includes(tag(q))));
    seen.push(tag(k));
    // the ones from here come round again once you have heard nearly all of them
    const mine = seen.filter((q) => K.some((x) => tag(x) === q));
    if (mine.length > K.length - (this.home ? 2 : 1)) seen.splice(seen.indexOf(mine[0]), 1);
    C.save();
    const at = this.at;
    this.says(k, () => {
      if (this.at !== at || !this.mate || !G.round) return;
      this.open = true;
      G.say(this.flirts[k].say, 9000);
      const L = this.flirts[k].ask.map(([t], i) => [Math.random(), t, i]).sort((a, b) => a[0] - b[0]);
      G.chat(this.name, 'is waiting', L.map(([, t, i]) => [t, () => this.line(k, i)]), 'penny flirt');
    });
  }
  line(k, i) {
    const G = this.G, C = G.career, g = C.g, r = this.r, m = this.mate, hit = i === 0;
    this.close();
    G.say('');
    g.lines = (g.lines || 0) + 1;
    if (!hit) {
      C.save();
      G.man.mood = -0.4;
      setTimeout(() => (G.man.mood = undefined), 3600);
      return void this.says(k + i);
    }
    const n = this.spark + 1, up = r.lift ? null : (r.lift = pick(STATS)[0]);
    g.spark[this.name] = n;
    C.lift = r.lift;
    C.save();
    m.joy = 1.9;
    G.man.mood = 0.9;
    setTimeout(() => (G.man.mood = undefined), 6000);
    this.says(k + i, () => {
      const here = G.round && G.round.girl === r;
      if (['hcp', 'a'].includes(k) && here) G.man.treat('lemon');
      if (n === 3 || n === 6) {
        if (this.mate) this.says(n === 3 ? 'number' : 'sweet');
        G.sfx.lift();
      } else if (up && here) {
        G.say(`${WORD[up]} for the rest of the round.`, 3600);
        G.sfx.lift();
      }
    });
  }
  close() {
    this.open = false;
    this.G.unchat();
  }
  buy(k, v) {
    const G = this.G, g = G.career.g, r = this.r;
    this.close();
    if (k === 'beer' && r.beer >= 3) [k, v] = ['water', Math.min(v, Math.round(2 * this.k))];
    if (g.money < v) {
      if (r.tab) return void this.says('none');
      r.tab = 1; // the first one is on her
      this.says('broke');
    } else {
      if (v) {
        G.career.earn(-v);
        G.sfx.cash();
      }
      if (k === 'beer') r.beer++;
      this.says(k === 'beer' && r.beer === 3 ? 'cut' : k);
    }
    g.snacks = (g.snacks || 0) + 1;
    G.career.save();
    G.man.treat(k);
  }
  tip() {
    const G = this.G, g = G.career.g, r = this.r, v = this.tipOf;
    if (g.money < v) {
      this.close();
      return void this.says('broke');
    }
    this.close();
    G.career.earn(-v);
    g.tips = (g.tips || 0) + v;
    G.sfx.cash();
    this.mate.joy = 1.9;
    // the first tip of the round comes back around
    const k = r.lift ? null : (r.lift = pick(STATS)[0]);
    G.career.lift = r.lift;
    G.career.save();
    this.says('tip', k && (() => {
      if (G.round && G.round.girl === r) G.say(`${WORD[k]} for the rest of the round.`, 3600);
      G.sfx.lift();
    }));
  }
  news() {
    const G = this.G, r = this.r, ph = G.round.phone, sky = G.sky || {}, seen = r.said || (r.said = []);
    this.close();
    const L = [ph && ph.n && 'home', sky.n && !G.moon && 'night', sky.r && 'rain'].filter((k) => k && !seen.includes(k) && (this.home || this.us.says[k])), all = ['say0', 'say1', 'say2', 'say3', 'say4'].filter((k) => !seen.includes(k) && (this.home || this.us.says[k])), k = L[0] || pick(all.length ? all : ['none']);
    seen.push(k);
    this.says(k);
  }
}
