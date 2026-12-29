// Your one golfer: random DNA, the bag, the yardage book, money and the record board. Saved on this device.
import { makeRng } from './util.js';
import { DEFAULT_LOOK } from './human.js';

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
  { id: 'ice', name: 'Ice Veins', text: 'Inside eight feet, the hole gets bigger.' },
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
export const LOCALS = [
  { name: 'Duck Delgado', skill: 0.35 },
  { name: 'Lupe Ortega', skill: 0.6 },
  { name: 'Coach Renfro', skill: 0.45 },
  { name: 'Mrs. Pak', skill: 0.75 },
  { name: 'Tiny Morales', skill: 0.25 },
  { name: 'Walt the Starter', skill: 0.55 },
];
const BOARD = () => ({
  low: { label: 'Low round', who: 'Mrs. Pak', v: 29 },
  drive: { label: 'Longest drive', who: 'Tiny Morales', v: 305 },
  putt: { label: 'Longest putt holed', who: 'Walt the Starter', v: 44 },
  pin2: { label: 'Closest to the pin, 2nd', who: 'Lupe Ortega', v: 5 },
  pin6: { label: 'Closest to the pin, 6th', who: 'Coach Renfro', v: 6 },
});
const fresh = () => ({ golfer: null, retired: [], boards: { mulligan: BOARD() }, hints: {}, muted: false, round: null, scars: [] });

export class Career {
  constructor() {
    let d = null;
    try {
      d = JSON.parse(localStorage.getItem(KEY));
    } catch (e) {
      /* storage may be unavailable */
    }
    this.d = { ...fresh(), ...(d || {}) };
  }
  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch (e) {
      /* play on without saving */
    }
  }
  get g() {
    return this.d.golfer;
  }
  get board() {
    return this.d.boards.mulligan;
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
    this.d.golfer = { name: name.trim().slice(0, 18) || 'No Name', look: { ...DEFAULT_LOOK, ...look }, ...roll, money: 60, gear: { driver: 0, irons: 0, wedges: 0, putter: 0, ball: 0, watch: 0 }, book: {}, rounds: 0, best: null, won: 0 };
    this.save();
  }
  retire() {
    this.d.round = null;
    const g = this.g;
    if (!g) return;
    this.d.retired.unshift({ name: g.name, rounds: g.rounds, best: g.best, won: g.won, skill: g.skill });
    this.d.retired.length = Math.min(this.d.retired.length, 30);
    this.d.golfer = null;
    this.save();
  }
  has(s) {
    return this.g && this.g.skill === s;
  }

  // everything the physics needs to know about this golfer hitting this club
  mods(club) {
    const g = this.g, d = g.dna, q = g.gear, wood = club.head === 'wood', wedge = ['PW', 'GW', 'SW', 'LW'].includes(club.id), iron = club.head === 'iron';
    let power = 0.84 + 0.0027 * d.power;
    if (club.id === 'DR') power *= [1, 1.03, 1.07][q.driver] * (this.has('stick') ? 1.06 : 1);
    let straight = 1.5 - 0.0095 * d.accuracy;
    if (iron) straight *= [1, 0.85, 0.7][q.irons] * (this.has('iron') ? 0.5 : 1);
    const t = d.touch / 100;
    return {
      power, dev: straight, noise: (wedge ? 2.3 - 1.7 * t : 1.9 - 0.012 * d.accuracy) * (iron ? [1, 0.9, 0.8][q.irons] : 1),
      rough: this.has('grinder') ? 0 : (1.45 - 0.009 * d.recovery) * (wedge ? [1, 0.8, 0.6][q.wedges] : 1),
      sand: this.has('sand') ? 0 : (1.45 - 0.009 * d.recovery) * [1, 0.8, 0.6][q.wedges],
      spin: (wedge ? 0.8 + 0.35 * t : 1) * [1, 1.02, 1.1][q.ball] * (wedge ? [1, 1.1, 1.22][q.wedges] : 1),
      wind: (this.has('wind') ? 0.5 : 1) * [1, 0.88, 0.67][q.ball], wood,
    };
  }
  cup(distM) {
    const g = this.g;
    return (0.92 + 0.003 * g.dna.putting) * [1, 1.08, 1.16][g.gear.putter] * (this.has('ice') && distM < 2.44 ? 1.35 : 1);
  }

  // yardage book: average of your last five full swings on the range
  logRange(id, yards) {
    const b = (this.g.book[id] = this.g.book[id] || []);
    b.push(Math.round(yards));
    if (b.length > 5) b.shift();
    this.save();
    return b;
  }
  yardage(id) {
    const b = this.g.book[id];
    return b && b.length ? Math.round(b.reduce((a, c) => a + c, 0) / b.length) : null;
  }

  earn(n) {
    const v = Math.round(n * (n > 0 && this.has('hustle') ? 1.5 : 1));
    this.g.money = Math.max(0, this.g.money + v);
    if (v > 0) this.g.won += v;
    this.save();
    return v;
  }
  buy(k) {
    const g = this.g, t = GEAR[k].tiers[g.gear[k] + 1];
    if (!t || g.money < t[1]) return false;
    g.money -= t[1];
    g.gear[k]++;
    if (k === 'driver') delete g.book.DR;
    this.save();
    return true;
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

// a local plays a hole
export function localScore(par, skill, r = Math.random) {
  const x = r() - (skill - 0.5) * 0.36;
  const d = x < 0.012 ? -2 : x < 0.17 ? -1 : x < 0.62 ? 0 : x < 0.9 ? 1 : 2;
  return Math.max(1, par + d);
}
