// Penny and the drink cart. She parks beside the path on two holes a round. Pull up, buy something, or tip her and see what happens.
import { $ } from './ui.js';
import { Mate } from './mates.js';
import { PENNY, FREE } from './lines.js';
import { STOCK } from './garage.js';
import { STATS } from './career.js';
import { S } from './course.js';

const LOOK = { sex: 'female', build: -0.2, face: 1, age: 0, skin: '#d29a74', hair: 'tail', hairColor: '#7a4d26', eyes: '#4f7a4a', beard: 0, hat: 'visor', hatColor: '#f4efe2', shirt: '#0f8f86', shirt2: '#f4efe2', pattern: 'solid', bottom: 'shorts', bottomColor: '#f4efe2', shoes: '#f4efe2', height: 0.98 };
const CART = { ...STOCK, body: '#0f8f86', body2: '#f4efe2', roof: '#f4efe2', seat: '#f4efe2', bag: '#ee6c1f', pat: 'stripe', rim: 'white', fringe: 1, string: 1, flag: 1 };
const MENU = [['water', 'Water', 2], ['lemon', 'Lemonade', 4], ['dog', 'Hot dog', 6], ['beer', 'Cold one', 7]];
export const TIP = 10, LIFT = 5;
const WORD = { power: 'You feel stronger. Power is up', accuracy: 'You feel steady. Accuracy is up', touch: 'Your hands feel soft. Touch is up', putting: 'The hole looks bigger. Putting is up', recovery: 'Rough does not scare you. Recovery is up' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Penny {
  constructor(G) {
    this.G = G;
    const r = G.round, n = (k) => Math.floor(Math.random() * k);
    // with nobody at home to ring you, she comes round once more
    this.r = r.girl || (r.girl = { at: this.free ? [1 + n(2), 4 + n(2), 7] : [1 + n(3), 5 + n(3)], beer: 0, n: 0 });
    G.career.lift = this.r.lift || null;
  }
  // cart girls only
  get free() {
    return this.G.caller === 'none';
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
    this.G.sfx.line('pen');
    if (this.free) this.G.sfx.line('free');
    const m = (this.mate = new Mate(this.G, { name: 'Penny', look: LOOK, cart: CART, seat: 1, color: '#0f8f86', near: 60 }));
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
      this.says(this.free ? (n ? ['free3', 'free1'][Math.min(n, 2) - 1] : pick(['free0', 'free2'])) : n ? 'back' : pick(['hi0', 'hi1', 'hi2']));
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
    const G = this.G, t = PENNY[k] || FREE[k], d = G.sfx.speak(FREE[k] ? 'free' : 'pen', k, 0.95), s = d || 0.9 + t.length * 0.052;
    G.say(t, s * 1000 + 800);
    this.busy = G.t + s + 1.6;
    if (then) this.later = setTimeout(then, s * 1000 + 350);
    return s;
  }
  menu() {
    const G = this.G, r = this.r, g = G.career.g;
    this.open = true;
    G.unchat();
    G.chat('Penny', `You have $${g.money}`, [...MENU.map(([k, t, v]) => [`${t}  $${v}`, () => this.buy(k, v)]), [`Tip her $${TIP}`, () => this.tip(), 'yes'], ['Any news?', () => this.news()], ['Nothing today', () => { this.says('none'); this.close(); }, 'no']], 'penny');
  }
  close() {
    this.open = false;
    this.G.unchat();
  }
  buy(k, v) {
    const G = this.G, g = G.career.g, r = this.r;
    this.close();
    if (k === 'beer' && r.beer >= 3) [k, v] = ['water', 2];
    if (g.money < v) {
      if (r.tab) return void this.says('none');
      r.tab = 1; // the first one is on her
      this.says('broke');
    } else {
      G.career.earn(-v);
      G.sfx.cash();
      if (k === 'beer') r.beer++;
      this.says(k === 'beer' && r.beer === 3 ? 'cut' : G.moon && k === 'lemon' ? 'moon' : k);
    }
    g.snacks = (g.snacks || 0) + 1;
    G.career.save();
    G.man.treat(k);
  }
  tip() {
    const G = this.G, g = G.career.g, r = this.r;
    if (g.money < TIP) {
      this.close();
      return void this.says('broke');
    }
    this.close();
    G.career.earn(-TIP);
    g.tips = (g.tips || 0) + TIP;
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
    const L = [ph && ph.n && 'home', sky.n && !G.moon && 'night', sky.r && 'rain'].filter((k) => k && !seen.includes(k)), all = ['say0', 'say1', 'say2', 'say3', 'say4'].filter((k) => !seen.includes(k)), k = L[0] || pick(all.length ? all : ['none']);
    seen.push(k);
    this.says(k);
  }
}
