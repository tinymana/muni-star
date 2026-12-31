// The balls in your bag, and everybody else's. You lose yours, you find theirs, and there is a shelf for the good ones.
import { markFor, localsOf } from './locals.js';
import { COURSES } from './course.js';
import { at64, markOf } from './ball.js';

export const DOZEN = 12, ROCK = 0.95; // a range ball gives up five yards in every hundred
const line = (ink, f, n = 12) => `${ink}p${Array.from({ length: n }, (_, i) => at64(...f(i / (n - 1)))).join('')}`;
const smile = line(0, (u) => [12 + u * 40, 28 + Math.sin(u * Math.PI) * 18]), scrawl = line(2, (u) => [6 + u * 52, 32 + Math.sin(u * 23) * (13 - u * 9)], 40);
const crayon = [line(1, (u) => [8 + u * 48, 20 + Math.sin(u * 14) * 10], 24), line(2, (u) => [10 + u * 44, 40 + Math.cos(u * 11) * 10], 22), line(3, (u) => [20 + Math.sin(u * 9) * 14, 10 + u * 44], 20)].join('.');
const teeth = ['0d' + at64(20, 18), '0d' + at64(32, 14), '0d' + at64(44, 18), '0d' + at64(22, 46), '0d' + at64(42, 46)].join('.');

// c: colour, b: stripe, m: what is on it, w: how many of them are out there, at: only here, v: what the shop gives you
export const FOUND = {
  range: { t: 'A range ball', b: '#d3261c', m: '1s1', w: 12, v: 1, say: 'How it got out here is between it and the range.' },
  plain: { t: 'A clean one', m: '0l', w: 12, v: 2, say: 'Hit once, by somebody who gave up too early.' },
  yellow: { t: 'A yellow one', c: '#e9f23a', m: '', w: 12, v: 2, say: 'Bought so it would never get lost.' },
  pink: { t: 'A pink one', c: '#ff8fc4', m: '', w: 12, v: 2, say: 'It goes exactly as far as a white one.' },
  orange: { t: 'An orange one', c: '#ff8d33', m: '', w: 10, v: 2, say: 'Somebody around here plays in the snow.' },
  xout: { t: 'An X-out', m: '0s11', w: 10, v: 1, say: 'The factory was ashamed of it. You do not have to be.' },
  bank: { t: 'A bank ball', m: '3s6', w: 10, v: 1, say: 'Free with a checking account.' },
  smile: { t: 'A ball with a smile', m: smile, w: 4, v: 3, say: 'Cut open by a thin wedge. It looks happy about it.' },
  wed: { t: 'A wedding ball', m: '1s5', w: 4, v: 4, say: 'There were a hundred of these. This one got away.' },
  tires: { t: 'A tire shop ball', c: '#ffe08a', m: '0s7', w: 4, v: 3, say: 'Big Lou gives them out instead of discounts.' },
  molar: { t: 'A dentist ball', c: '#dff3f0', m: '2s8', w: 4, v: 3, say: 'It wants to know when you last had a cleaning.' },
  taco: { t: 'A taco ball', c: '#ffd35c', m: '1s9', w: 4, v: 4, say: 'Good for one taco. It expired in 2009.' },
  gary: { t: 'A retirement ball', m: '2s10', w: 4, v: 4, say: 'Gary golfs full time now. Gary slices full time now.' },
  glow: { t: 'A glow ball', c: '#c6ff9e', m: '', w: 4, v: 5, say: 'It has been out here since a night scramble. It is still trying.' },
  chewed: { t: 'A chewed one', m: teeth, w: 4, v: 1, say: 'A dog had this first.' },
  crayon: { t: 'A colored-in one', m: crayon, w: 4, v: 5, say: 'By somebody small, with nothing but time.' },
  paint: { t: 'A painted one', c: '#8fd3ff', m: '0s20', w: 4, v: 3, say: 'It is not wet. It has not been wet for years.' },
  lake: { t: 'A lake ball', c: '#c9cda6', m: '', w: 5, v: 1, at: 'mulligan', say: 'It spent a year under water. It smells like it.' },
  cooked: { t: 'A sunbaked one', c: '#e8cf9c', m: '', w: 5, v: 1, at: 'coyote', say: 'One side of it is flat now.' },
  barnacle: { t: 'A barnacle ball', c: '#bfd0c9', m: teeth, w: 5, v: 3, at: 'harbor', say: 'Somebody is living on it. Two somebodies.' },
  fog: { t: 'A 1962 ball', c: '#ece4cc', m: '2s15', w: 2, v: 15, at: 'harbor', say: 'From the opening day. Nobody saw where it went. It was foggy.' },
  union: { t: 'A union ball', c: '#ffc52e', m: '0s16', w: 5, v: 4, at: 'quarry', say: 'It takes a break every nine holes.' },
  brenda: { t: "Brenda's ball", c: '#ffc4d6', m: '1s17', w: 4, v: 6, at: 'lagoon', say: 'It says Brenda, in lipstick. Brenda is an alligator.' },
  dust: { t: 'A dusty one', c: '#b5b4c2', m: '', w: 5, v: 4, at: 'moon', say: 'That does not come off.' },
  sample: { t: 'Sample nine', c: '#e8f3ff', m: '2s14', w: 4, v: 9, at: 'moon', say: 'Somebody in a lab is looking for this. They will know you touched it.' },
  black: { t: 'A black one', c: '#2a2b31', m: '', w: 1, v: 20, say: 'Whoever hit this wanted to lose it.' },
  gold: { t: 'A gold one', c: '#ffb928', m: '', w: 1, v: 30, say: 'It is only paint. Still.' },
  signed: { t: 'A signed one', m: scrawl, w: 1, v: 45, say: 'By somebody famous. Nobody can read who.' },
  old: { t: 'A balata', c: '#efe3c0', m: '0s18', w: 1, v: 35, say: 'They quit making these because they were too good and fell apart.' },
  ace: { t: 'Somebody\u2019s hole in one', m: '1s12', w: 0.8, v: 60, say: 'The one ball you are supposed to keep, and they lost it.' },
  first: { t: 'Number one', c: '#e6d6ae', m: '0s19', w: 0.3, v: 300, at: 'mulligan', say: 'The first ball anybody ever hit here. They lost it. This is it.' },
  apollo: { t: 'The 1971 ball', c: '#f2efe6', m: '0s13', w: 0.4, v: 500, at: 'moon', say: 'Two of these got left up here a long time ago, on purpose. This is one of them.' },
};
// and one for every regular, with whatever they write on theirs
for (const c of COURSES) for (const w of localsOf(c.id)) FOUND[`r_${w.id}`] = { t: `${w.name.replace(/^(Coach|Old|Professor|Captain|Major|Gravel) /, '').split(' ')[0].replace(/^Mrs\.$/, w.name)}\u2019s ball`, m: markFor(w), c: w.id === 'nell' ? '#ff9ccb' : undefined, w: 1.6, v: 1, at: c.id, who: w.id, say: 'You know whose this is.' };
FOUND.r_duck.w = 5; // it is always Duck's
export const KINDS = Object.keys(FOUND);
// what filling the shelf gets you
export const SHELF = [[10, 'The shop hands you $50 for the entertainment.'], [25, 'The pro gives you his old ball retriever.'], [KINDS.length, 'Every ball there is. The pro takes a photo, and $2,500 out of the register.']];
export const art = (k) => { const q = FOUND[k]; return [null, q.m || '', false, { ...(q.c ? { color: q.c } : {}), ...(q.b ? { band: q.b } : {}) }]; };

export const Bag = {
  get balls() {
    const g = this.g;
    return g.balls === undefined ? (g.balls = DOZEN) : g.balls;
  },
  get pocket() {
    return this.g.pocket || (this.g.pocket = {});
  },
  get shelf() {
    return this.d.found || (this.d.found = {});
  },
  get kinds() {
    return KINDS.filter((k) => this.shelf[k]).length;
  },
  // the ball in play when it is not one of yours: one you found, or the starter's range ball when you have nothing left
  get stray() {
    const g = this.g;
    if (!g) return null;
    if (g.play && this.pocket[g.play]) return g.play;
    return this.balls < 1 ? 'range' : null;
  },
  get rock() {
    return !!this.g && this.balls < 1 && !(this.g.play && this.pocket[this.g.play]);
  },
  // whose colours it is in. Only your own balls wear what you bought them
  get orb() {
    return this.stray ? null : this.wear.ball || null;
  },
  get skin() {
    const k = this.stray, g = this.g;
    if (!g) return [null, ''];
    if (k) return art(k);
    return [this.wear.ball || (g.goldBall ? 'gold' : null), markOf(g), false, {}];
  },
  // one gone. Says how many that leaves, when that is news
  loseBall() {
    const g = this.g, k = g.play;
    let t = '';
    if (k && this.pocket[k]) {
      if (--this.pocket[k] < 1) delete this.pocket[k];
      g.play = null;
      t = 'That one was not yours anyway.';
    } else if (this.balls > 0) {
      g.balls--;
      if (g.balls > 0 && g.balls < 5) t = g.balls === 1 ? 'One ball left.' : `${g.balls} balls left.`;
    }
    if (!this.balls && !g.play) {
      const spare = Object.keys(this.pocket).filter((q) => !FOUND[q].who).sort((a, b) => FOUND[a].v - FOUND[b].v)[0];
      if (spare) {
        g.play = spare;
        t = `Out of balls. You dig one out of your pocket: ${FOUND[spare].t.toLowerCase()}.`;
      } else if (!k || !g.balls) t = 'That was your last ball. The kid runs you out a range ball. It goes like one.';
    }
    this.save();
    return t;
  },
  // into the pocket, and onto the shelf if it is a new one
  found(k) {
    const S = this.shelf, had = this.kinds;
    this.pocket[k] = (this.pocket[k] || 0) + 1;
    S[k] = (S[k] || 0) + 1;
    const fresh = S[k] === 1, now = this.kinds, prize = fresh ? SHELF.find(([n]) => had < n && now >= n) : null;
    if (prize) {
      if (prize === SHELF[0]) this.g.money += 50;
      if (prize === SHELF[1]) this.d.pole = 1;
      if (prize === SHELF[2]) this.g.money += 2500;
    }
    this.save();
    return { fresh, now, prize: prize ? prize[1] : '' };
  },
  // what the jar by the register will give you for the lot. It does not take a regular's
  get jar() {
    return Object.entries(this.pocket).reduce((a, [k, n]) => a + (FOUND[k] && !FOUND[k].who && k !== this.g.play ? FOUND[k].v * n : 0), 0);
  },
  sellBalls() {
    const v = this.jar;
    for (const k of Object.keys(this.pocket)) if (FOUND[k] && !FOUND[k].who && k !== this.g.play) delete this.pocket[k];
    this.g.money += v;
    this.save();
    return v;
  },
  // back to whoever it belongs to. They are never cheap about it
  giveBack(k, course = 1) {
    const v = Math.round((6 + Math.random() * 8) * course);
    if (!this.pocket[k]) return 0;
    if (--this.pocket[k] < 1) delete this.pocket[k];
    this.g.money += v;
    this.sore(FOUND[k].who, -2);
    this.save();
    return v;
  },
  // who has not forgiven you yet, and how much
  sore(id, by = 0) {
    const L = this.d.sore || (this.d.sore = {});
    if (id && by) {
      L[id] = Math.max(0, Math.min(3, (L[id] || 0) + by));
      // word gets round, good and bad
      this.know(this.d.course, by > 0 ? -2 : 1);
      if (!L[id]) delete L[id];
      this.save();
    }
    return L[id] || 0;
  },
  buyBalls(n, price) {
    if (this.g.money < price) return false;
    this.g.money -= price;
    this.g.balls = this.balls + n;
    this.save();
    return true;
  },
};
// one for this course, by how many of them there are
export function draw(id, no = []) {
  const L = KINDS.filter((k) => (!FOUND[k].at || FOUND[k].at === id) && !no.includes(k)), all = L.reduce((a, k) => a + FOUND[k].w, 0);
  let u = Math.random() * all;
  return L.find((k) => (u -= FOUND[k].w) <= 0) || 'plain';
}
