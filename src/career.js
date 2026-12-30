// Your one golfer: random DNA, the bag, the yardage book, money and the record board. Saved on this device.
import { Life } from './life.js';
import { rollFace, hash } from './wear.js';
import { makeRng } from './util.js';
import { DEFAULT_LOOK } from './human.js';
import { Memory } from './history.js';
import { FACES } from './faces.js';
import { COURSES, courseInfo } from './course.js';
import { STOCK, priceOf, idOf, lockOf, mount } from './garage.js';
import { Levels } from './level.js';
import { MERCH, dressed, merchPrice, HOME_PAY } from './merch.js';

const KEY = 'munistar.v2';
export const STATS = [
  ['power', 'Power', 'How far it goes'],
  ['accuracy', 'Accuracy', 'How straight a crooked flick stays'],
  ['touch', 'Touch', 'Wedges, chips and spin'],
  ['putting', 'Putting', 'How well the hole catches it'],
  ['recovery', 'Recovery', 'Rough and sand'],
];
export const POINTS = 300;
export const SKILLS = [
  { id: 'stick', name: 'Big Stick', text: 'Driver goes 6% further than the numbers say.' },
  { id: 'sand', name: 'Sand Man', text: 'Bunkers play like fairway.' },
  { id: 'wind', name: 'Wind Cheater', text: 'The wind only gets half of every shot.' },
  { id: 'reader', name: 'Green Reader', text: 'You can see the line on every putt.' },
  { id: 'spin', name: 'Spin Doctor', text: 'Six mid-air spins a shot instead of three.' },
  { id: 'grinder', name: 'Weed Whacker', text: 'Rough costs you nothing.' },
  { id: 'ice', name: 'Ice Veins', text: 'Your heart never races, and inside eight feet the hole gets bigger.' },
  { id: 'iron', name: 'Laser Irons', text: 'Irons forgive half of a crooked flick.' },
  { id: 'eagle', name: 'Eagle Eye', text: 'You always see where your ball finished.' },
  { id: 'hustle', name: 'Hustler', text: 'Skins and prize money pay 50% more.' },
];
export const GEAR = {
  driver: { name: 'Driver', tiers: [['Rental driver', 0, ''], ['Muni Special', 240, '+3% distance off the tee'], ['Mulligan 460', 800, '+7% distance off the tee']] },
  irons: { name: 'Irons', tiers: [['Garage-sale irons', 0, ''], ['Cavity backs', 220, '15% straighter'], ['Forged set', 760, '30% straighter']] },
  wedges: { name: 'Wedges', tiers: [['Rusty wedge', 0, ''], ['Fresh grooves', 160, 'More spin, better from trouble'], ['Tour grind', 560, 'Bites hard, digs out of anything']] },
  putter: { name: 'Putter', tiers: [['Lost-and-found putter', 0, ''], ['Soft-face mallet', 180, 'The hole plays 8% bigger'], ['Old Faithful', 640, 'The hole plays 16% bigger']] },
  ball: { name: 'Ball', tiers: [['Pond balls', 0, ''], ['Two-piece', 90, 'Holds its line better in wind'], ['Tour urethane', 420, 'Wind cut by a third, more bite']] },
  watch: { name: 'Watch', tiers: [['Front, middle, back', 0, ''], ['Slope watch', 200, 'Adds the plays-like yardage'], ['Green Vision', 700, 'Shows which way the green falls']] },
};
// who holds what, and where. low round, longest drive, longest putt, then closest to the pin on two par threes
const HOLD = {
  mulligan: [['Mrs. Pak', 29], ['Tiny Morales', 305], ['Walt the Starter', 44], [2, 'Lupe Ortega', 5], [6, 'Coach Renfro', 6]],
  coyote: [['Lupe Ortega', 30], ['Rattler Quinn', 318], ['Dusty Alvarado', 47], [3, 'Sheriff Boyd', 6], [6, 'Cactus Jean', 7]],
  harbor: [['Old Nell Tierney', 32], ['Gull McCready', 334], ['Skip Halloran', 52], [4, 'Father Doyle', 7], [7, 'Coach Renfro', 4]],
  quarry: [['Gravel Gwen Sato', 33], ['Boomer Voss', 326], ['Dynamite Dee', 49], [2, 'Foreman Ruiz', 7], [6, 'Walt the Starter', 8]],
  lagoon: [['Professor Finch', 34], ['Gator Boudreaux', 312], ['Maxie Fontaine', 46], [2, 'Swamp Annie', 7], [5, 'Professor Finch', 5]],
  moon: [['Major Kessler', 33], ['Zip Okafor', 545], ['Captain Reyes', 61], [2, 'Dr. Luna Park', 11], [5, 'Major Kessler', 14]],
};
// what the people who play there have posted: six rungs between a first round and the record. Three of them you can play for money
export const POSTED = {
  mulligan: { 'Mrs. Pak': 29, 'Lupe Ortega': 32, 'Walt the Starter': 34, 'Coach Renfro': 36, 'Duck Delgado': 39, 'Tiny Morales': 42 },
  coyote: { 'Lupe Ortega': 30, 'Sheriff Boyd': 32, 'Rattler Quinn': 35, 'Cactus Jean': 37, 'Dusty Alvarado': 40, 'The Cart Kid': 44 },
  harbor: { 'Old Nell Tierney': 32, 'Father Doyle': 34, 'Coach Renfro': 37, 'Gull McCready': 39, 'Skip Halloran': 42, 'Chowder Dan': 46 },
  quarry: { 'Gravel Gwen Sato': 33, 'Dynamite Dee': 35, 'Walt the Starter': 37, 'Foreman Ruiz': 40, 'Boomer Voss': 43, 'Big Earl': 47 },
  lagoon: { 'Professor Finch': 34, 'Maxie Fontaine': 37, 'Swamp Annie': 40, 'Gator Boudreaux': 43, 'Airboat Al': 47, 'The Duck Guy': 51 },
  moon: { 'Major Kessler': 33, 'Captain Reyes': 36, 'Dr. Luna Park': 39, 'Zip Okafor': 42, 'Cosmo Webb': 45, 'Comet Carl': 49 },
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
  }
  // a copy from another phone
  adopt(d) {
    this.d = { ...fresh(), ...d, muted: this.d.muted, marks: this.d.marks, world: this.d.world, top: this.d.top, season: this.d.season, stop: this.d.stop, newsSeen: this.d.newsSeen, at: d.saved || Date.now() };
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
  // which side the swing pad is on: your pick, or whichever way your golfer swings
  get thumb() {
    return this.d.thumb || (this.g && this.g.look.hand) || 'right';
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
  unlock(id, over) {
    const n = COURSES.filter((c) => c.need && !this.d.open[c.id] && c.need.on.includes(id) && over <= c.need.par);
    n.forEach((c) => (this.d.open[c.id] = 1));
    if (n.length) this.save();
    return n;
  }

  static roll(seed = (Math.random() * 1e9) | 0) {
    const r = makeRng(seed), w = STATS.map(() => 0.35 + r() * r() * 1.6), dna = {};
    const lo = 28, hi = 96, t = w.reduce((a, b) => a + b, 0);
    let v = w.map((x) => lo + (x / t) * (POINTS - lo * w.length));
    for (let k = 0; k < 20; k++) {
      const over = v.reduce((a, x) => a + Math.max(0, x - hi), 0), room = v.filter((x) => x < hi - 0.5).length;
      if (over < 0.1 || !room) break;
      v = v.map((x) => (x > hi ? hi : x < hi - 0.5 ? x + over / room : x));
    }
    v = v.map(Math.round);
    v[v.indexOf(Math.min(...v))] += POINTS - v.reduce((a, b) => a + b, 0);
    STATS.forEach(([k], i) => (dna[k] = v[i]));
    return { dna, skill: SKILLS[Math.floor(r() * SKILLS.length)].id };
  }

  create(name, look, roll) {
    if (/^mulligan$/i.test(name.trim())) COURSES.forEach((c) => c.need && (this.d.open[c.id] = 1));
    this.d.golfer = { name: name.trim().slice(0, 18) || 'No Name', look: { ...DEFAULT_LOOK, ...look }, ...roll, money: 60, gear: { driver: 0, irons: 0, wedges: 0, putter: 0, ball: 0, watch: 0 }, book: {}, rounds: 0, best: null, won: 0 };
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
    return this.g && this.g.skill === s;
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
    return w.hat === id && w.ball === id && String(w.shirt || '').startsWith(`${id}:`);
  }
  homePay(kind, id = this.d.course) {
    const w = this.wear;
    return (kind === 'hat' ? w.hat === id : String(w.shirt || '').startsWith(`${id}:`)) ? 1 + HOME_PAY : 1;
  }

  // everything the physics needs to know about this golfer hitting this club
  // what you are made of, plus whatever a good tip got you this round
  get form() {
    const d = this.g.dna, k = this.lift;
    return k ? { ...d, [k]: d[k] + 5 } : d;
  }
  mods(club) {
    const g = this.g, d = this.form, q = g.gear, orb = this.wear.ball, wood = club.head === 'wood', wedge = ['PW', 'GW', 'SW', 'LW'].includes(club.id), iron = club.head === 'iron';
    let power = (0.84 + 0.0027 * d.power) * (orb === 'quarry' ? 1.03 : 1);
    if (club.id === 'DR') power *= [1, 1.03, 1.07][q.driver] * (this.has('stick') ? 1.06 : 1);
    let straight = 1.5 - 0.0095 * d.accuracy;
    if (iron) straight *= [1, 0.85, 0.7][q.irons] * (this.has('iron') ? 0.5 : 1);
    const t = d.touch / 100;
    return {
      power, dev: straight, noise: (wedge ? 2.3 - 1.7 * t : 1.9 - 0.012 * d.accuracy) * (iron ? [1, 0.9, 0.8][q.irons] : 1),
      rough: this.has('grinder') ? 0 : (1.45 - 0.009 * d.recovery) * (wedge ? [1, 0.8, 0.6][q.wedges] : 1) * (orb === 'coyote' ? 0.67 : 1),
      sand: this.has('sand') ? 0 : (1.45 - 0.009 * d.recovery) * [1, 0.8, 0.6][q.wedges],
      spin: (wedge ? 0.8 + 0.35 * t : 1) * [1, 1.02, 1.1][q.ball] * (wedge ? [1, 1.1, 1.22][q.wedges] : 1),
      stance: 1.45 - 0.009 * d.recovery,
      wind: (this.has('wind') ? 0.5 : 1) * [1, 0.88, 0.67][q.ball] * (orb === 'harbor' ? 0.75 : 1), wood,
    };
  }
  cup(distM) {
    const g = this.g;
    return (0.92 + 0.003 * this.form.putting) * [1, 1.08, 1.16][g.gear.putter] * (this.has('ice') && distM < 2.44 ? 1.35 : 1);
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
    return { ...STOCK, ...g.cart.on };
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
  buy(k) {
    const g = this.g, t = GEAR[k].tiers[g.gear[k] + 1], p = t && this.price(t[1]);
    if (!t || g.money < p) return false;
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

Object.defineProperties(Career.prototype, { ...Object.getOwnPropertyDescriptors(Levels), ...Object.getOwnPropertyDescriptors(Memory), ...Object.getOwnPropertyDescriptors(Life) });

// a local plays a hole
export function localScore(par, skill, r = Math.random) {
  const x = r() - (skill - 0.5) * 0.36;
  const d = x < 0.012 ? -2 : x < 0.17 ? -1 : x < 0.62 ? 0 : x < 0.9 ? 1 : 2;
  return Math.max(1, par + d);
}
