// Your one golfer: random DNA, the bag, the yardage book, money and the record board. Saved on this device.
import { Life } from './life.js';
import { rollFace, hash } from './wear.js';
import { makeRng, clamp } from './util.js';
import { DEFAULT_LOOK } from './human.js';
import { Memory } from './history.js';
import { FACES } from './faces.js';
import { SKILLS, traitOf, rollTraits } from './traits.js';
import { ability, cupOf, paceOf, SUIT, suited } from './ability.js';
import { COURSES, courseInfo } from './course.js';
import { STOCK, priceOf, idOf, lockOf, mount } from './garage.js';
import { Levels } from './level.js';
import { MERCH, dressed, merchPrice, HOME_PAY } from './merch.js';
import { Growth } from './growth.js';
import { Climb } from './climb.js';
import { Cause } from './cause.js';
import { Bag, ROCK } from './bag.js';
import { Favors } from './favors.js';
import { Which } from './which.js';
export { SKILLS };

const KEY = 'munistar.v2';
export const STATS = [
  ['power', 'Power', 'How far it goes'],
  ['accuracy', 'Accuracy', 'How straight a crooked flick stays'],
  ['touch', 'Touch', 'Wedges, chips and spin'],
  ['putting', 'Putting', 'How well the hole catches it'],
  ['recovery', 'Recovery', 'Rough and sand'],
];
export const GEAR = {
  driver: { name: 'Driver', tiers: [['Rental driver', 0, ''], ['Muni Special', 240, '2% longer off the tee'], ['Mulligan 460', 800, '5% longer off the tee']] },
  irons: { name: 'Irons', tiers: [['Garage-sale irons', 0, ''], ['Cavity backs', 220, '8% straighter'], ['Forged set', 760, '16% straighter']] },
  wedges: { name: 'Wedges', tiers: [['Rusty wedge', 0, ''], ['Fresh grooves', 160, 'More spin, better from trouble'], ['Tour grind', 560, 'Bites hard, digs out of anything']] },
  putter: { name: 'Putter', tiers: [['Lost-and-found putter', 0, ''], ['Soft-face mallet', 180, 'The hole plays 4% bigger'], ['Old Faithful', 640, 'The hole plays 8% bigger']] },
  ball: { name: 'Ball', tiers: [['Pond balls', 0, ''], ['Two-piece', 90, 'Holds its line better in wind'], ['Tour urethane', 420, 'Wind cut by a third, more bite']] },
  watch: { name: 'Watch', tiers: [['Front, middle, back', 0, ''], ['Slope watch', 200, 'Adds the plays-like yardage'], ['Green Vision', 700, 'Shows which way the green falls']] },
};
// how far down the road to scratch you have to be before the pro will hand them over
const READY = { driver: [0, 2, 5], irons: [0, 2, 5], wedges: [0, 1, 5], putter: [0, 1, 5], ball: [0, 0, 5], watch: [0, 0, 0] };
// who holds what, and where. low round, longest drive, longest putt, then closest to the pin on two par threes
const HOLD = {
  mulligan: [['Mrs. Pak', 29], ['Tiny Morales', 305], ['Walt the Starter', 44], [2, 'Lupe Ortega', 5], [6, 'Coach Renfro', 6]],
  coyote: [['Lupe Ortega', 30], ['Rattler Quinn', 318], ['Dusty Alvarado', 47], [3, 'Sheriff Boyd', 6], [6, 'Cactus Jean', 7]],
  harbor: [['Old Nell Tierney', 34], ['Gull McCready', 334], ['Skip Halloran', 52], [4, 'Father Doyle', 7], [7, 'Coach Renfro', 4]],
  quarry: [['Gravel Gwen Sato', 33], ['Boomer Voss', 326], ['Dynamite Dee', 49], [2, 'Foreman Ruiz', 7], [6, 'Walt the Starter', 8]],
  lagoon: [['Professor Finch', 37], ['Gator Boudreaux', 312], ['Maxie Fontaine', 46], [2, 'Swamp Annie', 7], [5, 'Professor Finch', 5]],
  moon: [['Major Kessler', 34], ['Zip Okafor', 545], ['Captain Reyes', 61], [2, 'Dr. Luna Park', 11], [5, 'Major Kessler', 14]],
};
// what the people who play there have posted: six rungs between a first round and the record. Three of them you can play for money
export const POSTED = {
  mulligan: { 'Mrs. Pak': 29, 'Lupe Ortega': 32, 'Walt the Starter': 35, 'Coach Renfro': 39, 'Tiny Morales': 43, 'Duck Delgado': 47 },
  coyote: { 'Lupe Ortega': 30, 'Sheriff Boyd': 33, 'Rattler Quinn': 37, 'Cactus Jean': 40, 'Dusty Alvarado': 44, 'The Cart Kid': 48 },
  harbor: { 'Old Nell Tierney': 34, 'Father Doyle': 38, 'Coach Renfro': 42, 'Gull McCready': 46, 'Skip Halloran': 50, 'Chowder Dan': 54 },
  quarry: { 'Gravel Gwen Sato': 33, 'Dynamite Dee': 37, 'Walt the Starter': 41, 'Foreman Ruiz': 46, 'Boomer Voss': 50, 'Big Earl': 55 },
  lagoon: { 'Professor Finch': 37, 'Maxie Fontaine': 42, 'Swamp Annie': 47, 'Gator Boudreaux': 52, 'Airboat Al': 57, 'The Duck Guy': 63 },
  moon: { 'Major Kessler': 34, 'Captain Reyes': 38, 'Dr. Luna Park': 42, 'Zip Okafor': 46, 'Cosmo Webb': 50, 'Comet Carl': 55 },
};
// who turns up for the city open at a course, best first
export const fieldOf = (id) => Object.entries(POSTED[id]).sort((a, b) => a[1] - b[1]).map(([name], i) => ({ name, skill: [0.75, 0.6, 0.55, 0.45, 0.35, 0.25][i] }));
// what passing each rung pays, top of the board first; harder courses multiply it
const PURSE = [250, 120, 80, 60, 40, 25];
export const poss = (n) => (n.endsWith('s') ? `${n}'` : `${n}'s`);
const nth = (n) => n + (['', 'st', 'nd', 'rd'][n] || 'th');
const BOARD = (id) => {
  const [l, d, p, a, b] = HOLD[id], pin = ([n, who, v]) => ({ [`pin${n}`]: { label: `Closest to the pin, ${nth(n)}`, who, v } });
  return { low: { label: 'Low round', who: l[0], v: l[1] }, drive: { label: 'Longest drive', who: d[0], v: d[1] }, putt: { label: 'Longest putt holed', who: p[0], v: p[1] }, ...pin(a), ...pin(b) };
};
const fresh = () => ({ golfer: null, retired: [], course: 'mulligan', open: {}, boards: {}, hints: {}, muted: false, round: null, marks: {}, thumb: null, cups: {}, merch: {}, world: null, top: {}, newsSeen: 0, season: null, stop: {}, crew: null, paid: '', nine: 0, faces: {}, face: 'muni' });

export class Career {
  constructor() {
    let d = null;
    try {
      d = JSON.parse(localStorage.getItem(KEY));
    } catch (e) {
      /* storage may be unavailable */
    }
    this.d = { ...fresh(), ...(d || {}) };
    if (!HOLD[this.d.course]) this.d.course = 'mulligan';
    // every course used to list the same six names. A record nobody has taken now belongs to somebody who plays there
    for (const id in this.d.boards) {
      const b = BOARD(id), o = this.d.boards[id];
      for (const k in b) if (o[k] && !o[k].mine && o[k].v === b[k].v) o[k].who = b[k].who;
    }
    this.settleDna();
  }
  // a copy from another phone
  adopt(d) {
    this.d = { ...fresh(), ...d, muted: this.d.muted, marks: this.d.marks, world: this.d.world, top: this.d.top, season: this.d.season, stop: this.d.stop, newsSeen: this.d.newsSeen, at: d.saved || Date.now() };
    this.settleDna();
    this.write();
  }
  save() {
    this.d.at = Date.now();
    this.write();
    if (this.onsave) this.onsave();
  }
  write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch (e) {
      /* play on without saving */
    }
  }
  get g() {
    return this.d.golfer;
  }
  // which side the swing pad is on. Walk with the left, swing with the right, whichever way your golfer stands, unless you pick otherwise
  get thumb() {
    return this.d.thumb || 'right';
  }
  get board() {
    return this.boardOf(this.d.course);
  }
  // the board everybody shares when we have it, otherwise the one on this phone
  boardOf(id) {
    const w = this.d.world && this.d.world[id];
    if (w) {
      const b = BOARD(id);
      for (const k in b) if (w[k]) Object.assign(b[k], { v: w[k].v, who: w[k].who, mine: !!w[k].mine });
      return b;
    }
    return this.d.boards[id] || (this.d.boards[id] = BOARD(id));
  }
  // this month's board, when there is one
  seasonOf(id) {
    const w = this.d.season && this.d.season.marks && this.d.season.marks[id];
    if (!w) return null;
    const b = BOARD(id);
    for (const k in b) if (w[k]) Object.assign(b[k], { v: w[k].v, who: w[k].who, mine: !!w[k].mine });
    return b;
  }
  // divots and ball marks belong to the course they were made on
  get scars() {
    const m = this.d.marks, id = this.d.course;
    return m[id] || (m[id] = []);
  }
  // open to everyone, opened by playing well, or opened by the right name
  isOpen(c) {
    return !c.need || !!this.d.open[c.id];
  }
  static roll(seed = (Math.random() * 1e9) | 0) {
    const r = makeRng(seed), dna = {}, cap = {}, ease = {}, t = rollTraits(r);
    // everybody is already good at one thing. The rest is a long way off
    const star = Math.floor(r() * STATS.length);
    let v = STATS.map((q, i) => (i === star ? 60 + r() * 12 : 29 + r() * 20));
    const more = (224 - v.reduce((a, b) => a + b, 0)) / (STATS.length - 1);
    v = v.map((x, i) => clamp(Math.round(i === star ? x : x + more), 26, 74));
    // how far each one can go, and how fast it gets there. Nobody tells you
    STATS.forEach(([k], i) => {
      dna[k] = v[i] + ((traitOf(t.help).add || {})[k] || 0);
      cap[k] = Math.round(i === star ? 94 + r() * 5 : 78 + r() * 20);
      ease[k] = Math.round((i === star ? 1.05 + r() * 0.35 : 0.75 + r() * 0.5) * 100) / 100;
    });
    return { dna, cap, ease, star: STATS[star][0], ...t };
  }

  create(name, look, roll) {
    if (/^mulligan$/i.test(name.trim())) COURSES.forEach((c) => c.need && (this.d.open[c.id] = 1));
    this.d.golfer = { name: name.trim().slice(0, 18) || 'No Name', look: { ...DEFAULT_LOOK, ...look }, ...roll, money: 60, gear: { driver: 0, irons: 0, wedges: 0, putter: 0, ball: 0, watch: 0 }, book: {}, rounds: 0, best: null, won: 0 };
    // whoever hung it up at the end of a full career taught you one thing
    const H = this.d.heir, g = this.d.golfer;
    if (H && g.dna && g.dna[H.k]) {
      g.dna[H.k] = Math.min((g.cap || {})[H.k] || 99, g.dna[H.k] + 4);
      g.from = H.n;
    }
    delete this.d.heir;
    this.save();
  }
  retire() {
    this.d.round = null;
    const g = this.g;
    if (!g) return;
    this.d.retired.unshift(this.plaque());
    // the wall never comes down. Only the newest forty keep their picture
    this.d.retired.slice(40).forEach((r) => delete r.look);
    this.d.retired.length = Math.min(this.d.retired.length, 300);
    this.d.golfer = null;
    this.save();
  }
  has(s) {
    const g = this.g;
    return !!g && (g.skill === s || g.help === s || g.trouble === s || (!!g.twin && g.twin.includes(s)));
  }
  // everything you were born with, gift first
  get traits() {
    const g = this.g;
    return g ? [g.skill, ...(g.twin || []), g.help, g.trouble].map((k) => traitOf(k)).filter(Boolean) : [];
  }

  // ---------- course merch. It is yours for good, whoever is wearing it ----------
  get wear() {
    return (this.g && this.g.wear) || {};
  }
  get look() {
    if (!this.g) return {};
    const g = this.g;
    if (!g.look.fx) g.look.fx = rollFace(hash(g.name), 0.6); // golfers from before faces had a shape get one of their own
    return { ...dressed(g.look, this.wear, this.d.crew), watch: this.face };
  }
  // ---------- watch faces, kept for good like everything else from the course shops ----------
  get face() {
    return this.hasFace(this.d.face) ? this.d.face : 'muni';
  }
  hasFace(k) {
    return !!FACES[k] && (!FACES[k].price || !!this.d.faces[k]);
  }
  wearFace(k) {
    if (!this.hasFace(k)) return false;
    this.d.face = k;
    this.save();
    return true;
  }
  buyFace(k) {
    const f = FACES[k], p = this.price(f.price);
    if (this.hasFace(k) || this.g.money < p || (f.need && !this.isOpen(courseInfo(f.need)))) return false;
    this.g.money -= p;
    this.d.faces[k] = 1;
    return this.wearFace(k);
  }
  hasMerch(id, kind) {
    return !!this.d.merch[`${id}:${kind}`];
  }
  // put it on, or take it off when it is already on
  putOn(id, kind) {
    const w = this.g.wear || (this.g.wear = {}), slot = kind === 'champ' ? 'shirt' : kind, v = slot === 'shirt' ? `${id}:${kind}` : id;
    if (!this.hasMerch(id, kind)) return;
    if (w[slot] === v) delete w[slot];
    else w[slot] = v;
    this.save();
  }
  wearing(id, kind) {
    const w = this.wear;
    return kind === 'hat' || kind === 'ball' ? w[kind] === id : w.shirt === `${id}:${kind}`;
  }
  buyMerch(id, kind) {
    const p = this.price(merchPrice(kind, courseInfo(id).k));
    if (kind === 'champ' || this.hasMerch(id, kind) || this.g.money < p) return false;
    this.g.money -= p;
    this.d.merch[`${id}:${kind}`] = 1;
    this.putOn(id, kind);
    return true;
  }
  award(id) {
    this.d.merch[`${id}:champ`] = 1;
    this.save();
  }
  // hat, shirt and ball from the course you are standing on
  get localKit() {
    const w = this.wear, id = this.d.course;
    return w.hat === id && this.orb === id && String(w.shirt || '').startsWith(`${id}:`);
  }
  homePay(kind, id = this.d.course) {
    const w = this.wear;
    return (kind === 'hat' ? w.hat === id : String(w.shirt || '').startsWith(`${id}:`)) ? 1 + HOME_PAY : 1;
  }

  // everything the physics needs to know about this golfer hitting this club
  // what you are made of, plus whatever a good tip got you this round, plus what the day does to you
  get form() {
    const d = this.g.dna, k = this.lift, n = this.now || {}, easy = this.has('tough') ? 0.5 : 1;
    const e = this.traits.reduce((a, q) => { const v = q.form ? q.form(n) : 0; return a + (v < 0 ? v * easy : v); }, (n.vice && n.vice.form) || 0), o = {};
    for (const [q] of STATS) o[q] = clamp(d[q] + e + (q === k ? this.liftBy || 5 : 0) - (q === 'power' ? this.fade : 0), 8, 104);
    return o;
  }
  mods(club) {
    const q = this.g.gear, orb = this.orb, wood = club.head === 'wood', n = this.now || {}, M = { ...ability(club, this.form, q), wind: [1, 0.88, 0.67][q.ball] * (orb === 'harbor' ? 0.75 : 1), wood };
    if (n.c === 'moon') suited(M);
    if (orb === 'quarry') M.power *= 1.03;
    if (this.rock) M.power *= ROCK; // off the range, and it goes like it
    if (orb === 'coyote') M.rough *= 0.67;
    this.traits.forEach((t) => t.mod && t.mod(M, n, club));
    if (n.vice) [M.noise, M.strike, M.dev, M.power] = [M.noise * n.vice.noise, M.strike * n.vice.noise, M.dev * n.vice.dev, M.power * n.vice.power];
    return M;
  }
  // how big the hole plays from here
  cup(distM) {
    const n = this.now || {};
    return this.traits.reduce((a, t) => a * (t.cup ? t.cup(distM, n) : 1), cupOf(this.form.putting, this.g.gear.putter));
  }
  // your speed on the greens, from this far away: how much it wanders, and which way it leans
  pace(distM) {
    const T = this.traits;
    return { sd: ((this.now || {}).vice ? this.now.vice.pace : 1) * T.reduce((a, t) => a * (t.pace ? t.pace(distM) : 1), paceOf(this.form.putting) * ((this.now || {}).c === 'moon' ? SUIT.pace : 1)), k: distM > 1.5 ? T.reduce((a, t) => a * (t.pace0 || 1), 1) : 1 };
  }
  get side() {
    return this.traits.reduce((a, t) => a + (t.side || 0), 0);
  }

  // your last thirty full swings, for the pro to look at: tempo, how crooked, how big
  swung(q) {
    const L = this.g.swings || (this.g.swings = []);
    L.push(q);
    if (L.length > 30) L.shift();
  }
  // yardage book: average of your last five full swings on the range
  // the moon gets its own pages
  page(id) {
    return this.d.course === 'moon' ? `moon${id}` : id;
  }
  logRange(id, yards) {
    id = this.page(id);
    const b = (this.g.book[id] = this.g.book[id] || []);
    b.push(Math.round(yards));
    if (b.length > 5) b.shift();
    this.save();
    return b;
  }
  yardage(id) {
    const b = this.g.book[this.page(id)];
    return b && b.length ? Math.round(b.reduce((a, c) => a + c, 0) / b.length) : null;
  }
  // a half or three-quarter wedge goes in once you have shown you can do it three times
  part(id, p) {
    const b = this.g.book[this.page(id) + p];
    return b && b.length > 2 ? this.yardage(id + p) : null;
  }

  earn(n) {
    const v = Math.round(n * (n > 0 ? (this.has('hustle') ? 1.5 : 1) * (this.bonus || 1) : 1));
    this.g.money = Math.max(0, this.g.money + v);
    if (v > 0) this.g.won += v;
    this.save();
    return v;
  }
  // ---------- your cart ----------
  get cart() {
    const g = this.g;
    if (!g) return STOCK;
    if (!g.cart) g.cart = { own: {}, on: {} };
    return { ...STOCK, ...(this.mine ? null : { plate: 'SHED 9' }), ...g.cart.on };
  }
  // yours, not the shed's. Anybody who ever put a dollar into one drove it home
  get mine() {
    const g = this.g;
    return !!(g && g.cart && (g.cart.deed || Object.keys(g.cart.own).length));
  }
  buyCart(v) {
    const g = this.g;
    if (this.mine || !this.cart || g.money < v) return false;
    g.money -= v;
    g.cart.deed = 1;
    this.save();
    return true;
  }
  owns(k, v) {
    return this.cart && (!lockOf(k, v) || this.opened(lockOf(k, v))) && (!priceOf(k, v) || !!this.g.cart.own[idOf(k, v)]);
  }
  fit(k, v) {
    if (!this.owns(k, v)) return false;
    this.g.cart.on = mount(this.g.cart.on, k, v);
    this.save();
    return true;
  }
  buyPart(k, v) {
    const g = this.g, p = this.price(priceOf(k, v));
    if (this.owns(k, v) || g.money < p) return false;
    g.money -= p;
    g.cart.own[idOf(k, v)] = 1;
    return this.fit(k, v);
  }
  // the step you still have to reach before they will sell you the next one, or null
  tooSoon(k) {
    const n = (READY[k] || [])[this.g.gear[k] + 1] || 0;
    return this.rung < n ? n : null;
  }
  // how many more cards before the pro sells you that, when the handicap is good enough already
  held(k) {
    const n = this.tooSoon(k);
    return n !== null && this.due(n) ? this.cardsTo(n) : 0;
  }
  buy(k) {
    const g = this.g, t = GEAR[k].tiers[g.gear[k] + 1], p = t && this.price(t[1]);
    if (!t || g.money < p || this.tooSoon(k) !== null) return false;
    g.money -= p;
    g.gear[k]++;
    if (k === 'driver') {
      delete g.book.DR;
      delete g.book.moonDR;
    }
    this.save();
    return true;
  }
  // ---------- climbing the board ----------
  best(id) {
    const g = this.g;
    return (g && g.bests && g.bests[id]) || null;
  }
  ladder(id) {
    const k = courseInfo(id).k, b = this.best(id);
    return Object.entries(POSTED[id]).sort((a, c) => a[1] - c[1]).map(([name, v], i) => ({ name, v, pay: Math.round((PURSE[i] * k) / 5) * 5, beat: b !== null && b < v }));
  }
  // the lowest rung you have not passed yet
  next(id) {
    return this.ladder(id).filter((q) => !q.beat).at(-1) || null;
  }
  // a finished round: who you passed and what it paid
  // a round with a gimme or a mulligan in it pays, and that is all. target is what your handicap says you should shoot
  post(id, tot, gimme, target) {
    const g = this.g, was = this.best(id), k = courseInfo(id).k, L = gimme ? [] : this.ladder(id).filter((q) => !q.beat && tot < q.v), out = { was, passed: L.map((q) => q.name), pay: 0, lines: [] };
    const show = this.earn(10 * k * this.homePay('hat', id));
    out.pay += show;
    out.lines.push([`Finished nine`, show]);
    if (!gimme && target && tot < target) {
      const n = target - tot, v = this.earn((10 + 10 * Math.min(n, 5)) * k * this.homePay('hat', id));
      out.pay += v;
      out.lines.push([`Beat your handicap by ${n}`, v]);
    }
    if (!gimme && was !== null && tot < was) {
      const v = this.earn(20 * k * this.homePay('hat', id));
      out.pay += v;
      out.lines.push([`Your best here, was ${was}`, v]);
    }
    L.reverse().forEach((q) => {
      const v = this.earn(q.pay * this.homePay('hat', id));
      out.pay += v;
      out.lines.push([`Passed ${poss(q.name)} ${q.v}`, v]);
    });
    if (!gimme && (was === null || tot < was)) (g.bests || (g.bests = {}))[id] = tot;
    this.save();
    return out;
  }
  record(key, v, lower = false) {
    const r = this.board[key];
    if (!r || !(lower ? v < r.v : v > r.v)) return null;
    const old = { ...r };
    r.v = v;
    r.who = this.g.name;
    r.mine = true;
    this.save();
    return old;
  }
}

Object.defineProperties(Career.prototype, { ...Object.getOwnPropertyDescriptors(Levels), ...Object.getOwnPropertyDescriptors(Memory), ...Object.getOwnPropertyDescriptors(Life), ...Object.getOwnPropertyDescriptors(Growth), ...Object.getOwnPropertyDescriptors(Cause), ...Object.getOwnPropertyDescriptors(Bag), ...Object.getOwnPropertyDescriptors(Favors), ...Object.getOwnPropertyDescriptors(Which), ...Object.getOwnPropertyDescriptors(Climb) });

// a local plays a hole
export function localScore(par, skill, r = Math.random) {
  const x = r() - (skill - 0.5) * 0.36;
  const d = x < 0.012 ? -2 : x < 0.17 ? -1 : x < 0.62 ? 0 : x < 0.9 ? 1 : 2;
  return Math.max(1, par + d);
}
