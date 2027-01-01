// The drink cart, parked beside the path on two holes a round. Pull up, buy something, tip whoever is driving, or, with nobody waiting at home, try your luck.
// Two women take turns at every course, each with her own way of talking: Penny and Frankie at Mulligan, and the rest in staff.js and shift.js.
// Fabrizio works all of them. The men only turn up for somebody who asked for cart guys.
import { $ } from './ui.js';
import { Mate } from './mates.js';
import { PENNY, FREE, FLIRT, SPARK } from './lines.js';
import { STOCK } from './garage.js';
import { STATS } from './career.js';
import { S, courseInfo } from './course.js';
import { staffOf } from './staff.js';
import { FAB, FAB_LOOK, FAB_CART, NEED } from './fab.js';

export const LOOK = { sex: 'female', build: -0.2, face: 1, age: 0, skin: '#d29a74', hair: 'tail', hairColor: '#7a4d26', eyes: '#4f7a4a', beard: 0, hat: 'visor', hatColor: '#f4efe2', shirt: '#0f8f86', shirt2: '#f4efe2', pattern: 'solid', bottom: 'shorts', bottomColor: '#f4efe2', shoes: '#f4efe2', height: 0.98 };
const BEAU = { sex: 'male', build: 0.15, face: 2, age: 0, skin: '#b97f5a', hair: 'curly', hairColor: '#2b1a10', eyes: '#4f7a4a', beard: 0.35, hat: 'none', hatColor: '#f4efe2', shirt: '#0f8f86', shirt2: '#f4efe2', pattern: 'solid', bottom: 'shorts', bottomColor: '#f4efe2', shoes: '#f4efe2', height: 1.05 };
const CART = { ...STOCK, body: '#0f8f86', body2: '#f4efe2', roof: '#f4efe2', seat: '#f4efe2', bag: '#ee6c1f', pat: 'stripe', rim: 'white', fringe: 1, string: 1, flag: 1 };
const PAINT = { coyote: '#b8502c', harbor: '#24506e', quarry: '#e0a21f', lagoon: '#d9486c', moon: '#6f5fc0' };
const MENU = [['water', 2], ['lemon', 4], ['dog', 6], ['beer', 7]];
export const TIP = 10, LIFT = 5;
const FABRIZIO = { name: 'Fabrizio' };
const WORD = { power: 'You feel stronger. Power is up', accuracy: 'You feel steady. Accuracy is up', touch: 'Your hands feel soft. Touch is up', putting: 'The hole looks bigger. Putting is up', recovery: 'Rough does not scare you. Recovery is up' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Penny {
  constructor(G) {
    this.G = G;
    const r = G.round, n = (k) => Math.floor(Math.random() * k);
    this.id = G.course.id;
    this.k = courseInfo(this.id).k; // a hot dog on the moon is not a Mulligan hot dog
    // with nobody at home to ring you, she comes round once more
    this.r = r.girl || (r.girl = { at: [...G.planned().cart], beer: 0, n: 0 });
    // the two of them take turns. Whoever you did not see last time you were here
    if (!this.r.who) {
      const T = G.career.g.turns || (G.career.g.turns = {});
      this.r.who = this.r.guy || G.caller === 'guys' ? 'm' : (T[this.id] = T[this.id] === 'f' ? 's' : 'f');
    }
    // and one of the stops, one round in three, is Fabrizio's. Nobody has ever gone four rounds without him
    const F = this.F = G.career.g.fab || (G.career.g.fab = { n: 0, dry: 0, mad: 0, at: [] });
    if (this.r.fab === undefined) {
      const go = this.r.at.length > 0 && (F.dry >= 3 || Math.random() < 0.34);
      F.dry = go ? 0 : F.dry + 1;
      this.r.fab = go ? this.r.at[n(this.r.at.length)] : -1;
    }
    this.home = this.id === 'mulligan' && this.r.who !== 's'; // Penny and Beau have their words in lines.js
    G.career.lift = this.r.lift || null;
    G.career.liftBy = this.r.by || LIFT;
  }
  get us() {
    return this.fab ? FABRIZIO : staffOf(this.id)[this.r.who];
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
    if (this.fab) return 'cart_fab';
    return !this.home ? `cart_${this.id}_${this.r.who}` : this.r.who === 'm' ? 'beau' : PENNY[k] ? 'pen' : 'free';
  }
  get flirts() {
    return this.home ? FLIRT : this.us.flirt;
  }
  words(k) {
    if (this.fab) return FAB[k];
    if (!this.home) return this.us.says[k];
    const f = FLIRT[k.replace(/\d$/, '')];
    return PENNY[k] || FREE[k] || SPARK[k] || (/\d$/.test(k) ? f.ask[+k.at(-1)][1] : f.say);
  }
  // the second tip of a round had better be a bigger one
  get tipOf() {
    return Math.round(TIP * this.k * [1, 5, 20][Math.min(this.r.tips || 0, 2)]);
  }
  // a good line gets you less far every year. Money has no such trouble
  get swoon() {
    const C = this.G.career, a = C.age;
    return (a <= 30 ? 1 : a <= 40 ? 1 - (a - 30) * 0.025 : Math.max(0.3, 0.75 - (a - 40) * 0.025)) * (C.has('charm') ? 2 : 1);
  }
  // what you pay here: a quarter off, then half, then nothing at all
  get off() {
    const n = this.spark;
    return n >= 6 ? 1 : n >= 3 ? 0.5 : n >= 1.5 ? 0.25 : 0;
  }
  warm(v) {
    const g = this.G.career.g, was = this.spark, n = Math.max(0, Math.round((was + v) * 100) / 100);
    g.spark[this.name] = n;
    return [3, 6].filter((q) => was < q && n >= q).pop() || (was < 1.5 && n >= 1.5 ? 1 : 0);
  }
  // how well it is going between the two of you. Three gets you a number, six and you never pay again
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
    this.fab = this.r.fab === i;
    if (!this.r.at.includes(i)) return;
    const at = this.spot(this.G.hole);
    if (!at) return;
    this.at = at;
    this.greeted = false;
    this.tried = false;
    this.poured = this.met = false;
    new Set([this.tape('hi0'), this.tape('free0')]).forEach((k) => this.G.sfx.line(k));
    const c = this.fab ? FAB_CART.body : PAINT[this.id] || '#0f8f86', m = (this.mate = new Mate(this.G, { name: this.name, look: this.fab ? FAB_LOOK[this.id] || FAB_LOOK.mulligan : this.home ? (this.r.who === 'm' ? BEAU : LOOK) : this.us.look, cart: this.fab ? { ...CART, ...FAB_CART } : { ...CART, body: c }, seat: 1, color: c, near: 60 }));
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
    const sulk = this.fab && this.F.mad ? 2.7 : 0, want = d < 12 ? Math.atan2(p.x - m.x, p.z - m.z) + sulk : this.at.face, w = Math.atan2(Math.sin(want - m.yaw), Math.cos(want - m.yaw));
    if (m.mode === 'stand' && Math.abs(w) > 0.02) {
      m.yaw += w * (1 - Math.exp(-3 * dt));
      m.stand();
    }
    if (d < 17 && !this.greeted && ['walk', 'drive'].includes(st) && !G.callOn && !G.sfx.talking) {
      this.greeted = true;
      m.hi = 2.4;
      if (this.fab) return void this.hey();
      const n = this.r.n++;
      const hi = () => pick(['hi0', 'hi1', 'hi2']);
      this.says(!this.free ? (n ? 'back' : hi()) : this.home ? (n ? ['free3', 'free1'][Math.min(n, 2) - 1] : pick(['free0', 'free2'])) : n ? ['free0', 'free1'][Math.min(n, 2) - 1] : hi());
    }
    // he cannot let you go without a word
    if (this.fab && this.met && d > 11 && !this.F.mad && !G.sfx.talking && !G.callOn && ['walk', 'drive'].includes(st)) {
      this.met = false;
      m.hi = 2.4;
      this.says(pick(['bye0', 'bye1']));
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
    clearTimeout(this.later);
    if (then) this.later = setTimeout(then, s * 1000 + 350);
    return s;
  }
  menu() {
    if (this.fab) return this.fuss();
    const G = this.G, r = this.r, g = G.career.g;
    this.open = true;
    G.unchat();
    const off = this.off, kept = off === 1, cost = (b) => Math.max(1, Math.round(b * this.k * (1 - off)));
    G.chat(this.name, kept ? 'Your money is no good here' : off ? `${off === 0.5 ? 'Half price' : 'A quarter off'}, for you` : `You have $${g.money}${G.career.tab ? `. Your tab is $${G.career.tab}` : ''}`, [...MENU.filter(([k]) => k !== 'beer' || !G.career.d.sober).map(([k, b]) => [k, staffOf(this.id).menu[k], cost(b)]).map(([k, t, v]) => [kept ? t : `${t}  $${v}`, () => this.buy(k, kept ? 0 : v)]), [`Tip $${this.tipOf}`, () => this.tip(), this.free ? '' : 'yes'], this.free ? ['Flirt', () => this.flirt(), 'yes'] : ['Any news?', () => this.news()], G.career.seasoned && !G.career.d.sober ? ['What else have you got?', () => { this.close(); G.underCounter(this); }] : null, this.plea(), ['Nothing today', () => { this.says('none'); this.close(); }, 'no']].filter(Boolean), 'penny');
  }
  // the petition goes round the drink cart too
  plea() {
    const G = this.G, C = G.career, n = this.fab ? 'Fabrizio' : this.name;
    return C.muni.ch === 1 && !C.muni.sig[n] ? ['Sign this?', () => { this.close(); this.mate.joy = 1.9; if (G.story) G.story.sign(n, n); }, 'yes'] : null;
  }
  // one try a visit
  flirt() {
    const G = this.G, C = G.career;
    this.close();
    if (this.tried) return void this.says('enough');
    this.tried = true;
    const seen = C.d.lines || (C.d.lines = []), K = Object.keys(this.flirts), tag = (q) => (this.home ? q : `${this.id}${this.r.who === 's' ? 's' : ''}_${q}`), k = pick(K.filter((q) => !seen.includes(tag(q))));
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
      this.warm(-0.25);
      C.save();
      G.man.mood = -0.4;
      setTimeout(() => (G.man.mood = undefined), 3600);
      return void this.says(k + i);
    }
    const got = this.warm(this.swoon), up = r.lift ? null : (r.lift = pick(STATS)[0]);
    C.lift = r.lift;
    C.save();
    m.joy = 1.9;
    G.man.mood = 0.9;
    setTimeout(() => (G.man.mood = undefined), 6000);
    this.says(k + i, () => {
      const here = G.round && G.round.girl === r;
      if (['hcp', 'a'].includes(k) && here) G.man.treat('lemon');
      if (got > 1) {
        if (this.mate) this.says(got === 6 ? 'sweet' : 'number');
        G.sfx.lift();
      } else if (got) {
        G.say(`${this.name} is knocking a quarter off for you now.`, 3400);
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
    const C = G.career, owe = g.money < v && C.credit(this.id) >= v;
    if (owe) {
      // you are good for it
      C.runTab(v);
      if (k === 'beer') r.beer++;
      this.says(k === 'beer' && r.beer === 3 ? 'cut' : k);
      setTimeout(() => G.round && G.say(`On your tab. You owe $${C.tab}.`, 2800), 2600);
    } else if (g.money < v) {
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
    if (k === 'dog' && C.carrying.some((f) => f.kind === 'drop') && !C.fav.bun) {
      C.fav.bun = 1;
      G.jot({ t: 'You wrap that one up and keep it for later.' });
    }
    if (k === 'dog' || k === 'water') G.did(k);
    G.had(k);
    r.fed = 1; // somebody with nothing left in the tank can keep going now
    if (k === 'dog' && !r.lift && G.career.has('belly')) {
      const up = (r.lift = pick(STATS)[0]);
      G.career.lift = up;
      setTimeout(() => G.round && G.round.girl === r && (G.say(`${WORD[up]} for the rest of the round.`, 3600), G.sfx.lift()), 3400);
    }
    G.career.save();
    G.man.treat(k === 'bill' ? 'lemon' : k);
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
    const k = r.lift || this.fab ? null : (r.lift = pick(STATS)[0]), got = this.fab ? 0 : this.warm([0.3, 0.8, 2][Math.min(r.tips || 0, 2)]);
    r.tips = (r.tips || 0) + 1;
    if (this.fab) this.F.mad = 0;
    G.career.lift = r.lift;
    G.career.save();
    this.says('tip', (k || got) && (() => {
      if (!G.round || G.round.girl !== r) return;
      if (got === 6) this.mate && this.says('sweet');
      else if (got) G.say(`${this.name} is giving you ${got === 3 ? 'half' : 'a quarter'} off from now on.`, 3600);
      else G.say(`${WORD[k]} for the rest of the round.`, 3600);
      G.sfx.lift();
    }));
  }
  // ---------- Fabrizio ----------
  hey() {
    const F = this.F, id = this.id;
    this.met = true;
    let k = !F.at.includes(id) ? `g_${id}` : pick(['again0', 'late', `g_${id}`]);
    if (F.mad > 1) [k, F.mad] = ['grudge0', 1];
    else if (F.mad) [k, F.mad] = ['forgive', 0];
    if (!F.at.includes(id)) F.at.push(id);
    F.n++;
    this.G.career.save();
    this.says(FAB[k] ? k : 'again0');
  }
  // what he has for you: whatever has cost you most today, or whatever you are worst at
  get need() {
    const c = this.G.round.cost, g = this.G.career.g, top = c && Object.entries(NEED).map(([k, s]) => [c[k] || 0, s]).sort((a, b) => b[0] - a[0])[0];
    return top && top[0] > 1 ? top[1] : STATS.map(([k]) => k).sort((a, b) => g.dna[a] - g.dna[b])[0];
  }
  fuss() {
    const G = this.G, F = this.F, open = (sub, L) => { this.open = true; G.unchat(); G.chat('Fabrizio', sub, L.filter(Boolean), 'penny'); };
    const shirt = ['Love the shirt', () => this.shirt()], bar = ['Food and drinks', () => this.bar()];
    if (F.mad) return open('is not looking at you', [shirt, ['Lemonade  $4', () => this.buy('bill', 4)], ['Leave him be', () => { this.close(); this.says('grudge1'); }, 'no']]);
    if (!this.poured && !G.sfx.talking) this.says('ask');
    open(this.poured ? 'is very proud of you' : 'made you something', [this.poured ? null : ['Go on, then', () => this.pour(), 'yes'], shirt, bar, ['Any news?', () => this.gossip()], this.poured ? [`Tip $${this.tipOf}`, () => this.tip()] : null, this.plea(), this.poured ? ['See you, Fabrizio', () => { this.met = false; this.close(); this.says(pick(['bye0', 'bye1'])); }, 'no'] : ['Get lost', () => this.rude(), 'no']]);
  }
  bar() {
    const G = this.G, g = G.career.g, m = { ...staffOf(this.id).menu, lemon: 'Fabrizio Fizz', dog: 'Frankfurter Fabrizio' };
    this.open = true;
    G.unchat();
    G.chat('Fabrizio', `You have $${g.money}`, [...MENU.filter(([k]) => k !== 'beer' || !G.career.d.sober).map(([k, b]) => [`${m[k]}  $${Math.round(b * this.k)}`, () => this.buy(k, Math.round(b * this.k))]), ['Nothing today', () => { this.close(); this.says('none'); }, 'no']], 'penny');
  }
  pour(dbl) {
    const G = this.G, C = G.career, r = this.r, k = this.need;
    this.close();
    this.poured = true;
    [r.lift, r.by, r.fed] = [k, LIFT * (dbl ? 2 : 1), 1];
    [C.lift, C.liftBy] = [k, r.by];
    C.save();
    this.mate.joy = 1.9;
    this.says(k, () => {
      if (!G.round || G.round.girl !== r || !this.mate) return;
      G.man.treat('lemon');
      this.says(pick(['take0', 'take1']), () => {
        if (!G.round || G.round.girl !== r) return;
        G.say(`${WORD[k]}${dbl ? ', twice over,' : ''} for the rest of the round.`, 3600);
        G.sfx.lift();
      });
    });
  }
  // the way to his heart, and the only way back into it
  shirt() {
    const F = this.F, first = !this.dbl && !F.mad;
    this.close();
    this.mate.joy = 1.9;
    if (!first) {
      F.mad = 0;
      this.G.career.save();
      return void this.says('shirt0');
    }
    this.dbl = true;
    this.says('shirt1', () => this.mate && this.fab && this.G.round && this.pour(true));
  }
  rude() {
    const G = this.G;
    this.close();
    this.F.mad = 2;
    G.career.save();
    G.man.mood = -0.4;
    setTimeout(() => (G.man.mood = undefined), 3000);
    this.says('rude0', () => this.mate && this.fab && this.says('rude1'));
  }
  gossip() {
    const G = this.G, r = this.r, L = G.career.look, seen = r.fabs || (r.fabs = []), H = G.career.g.log || [], ph = G.round.phone, last = H[0], best = G.career.handicap;
    this.close();
    const on = { home: ph && ph.n, slides: L.kicks === 'slides' && this.id !== 'lagoon', loud: ['floral', 'flames', 'tiedye', 'ducks', 'camo', 'argyle'].includes(L.pattern), socks: L.socks >= 2 && ['shorts', 'skirt', 'cargo'].includes(L.bottom), hat: ['straw', 'bucket', 'hard', 'flat', 'beanie'].includes(L.hat), plain: (L.pattern || 'solid') === 'solid' && ['#c7b28d', '#f4efe2'].includes(L.shirt), lost: (G.round.lost || 0) >= 2, good: last && best !== null && last.t - last.p <= best / 2 - 2, news0: 1, news1: 1, news2: !G.moon && this.id !== 'coyote' && this.id !== 'quarry' };
    const all = Object.keys(on).filter((k) => on[k]), k = all.find((q) => !seen.includes(q)) || pick(all.filter((q) => q !== seen.at(-1)));
    seen.push(k);
    this.says(k);
  }
  news() {
    const G = this.G, r = this.r, ph = G.round.phone, sky = G.sky || {}, seen = r.said || (r.said = []);
    this.close();
    const L = [ph && ph.n && 'home', sky.n && !G.moon && 'night', sky.r && 'rain'].filter((k) => k && !seen.includes(k) && (this.home || this.us.says[k])), all = ['say0', 'say1', 'say2', 'say3', 'say4'].filter((k) => !seen.includes(k) && (this.home || this.us.says[k])), k = L[0] || pick(all.length ? all : ['none']);
    seen.push(k);
    this.says(k);
  }
}
