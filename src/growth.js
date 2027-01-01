// Getting better. What you use gets better a little every round, what you practise gets better faster, and every point costs more than the last.
// A year of your golfer's life is six rounds. The legs go first, somewhere after forty; hands and nerve do not.
import { clamp, lerp } from './util.js';
import { HELPS, TROUBLES, rollTraits, traitOf } from './traits.js';

export const YEAR = 6, BORN = 25, PRIME = 40, LAST = 65, FIT = 33;
const KEYS = ['power', 'accuracy', 'touch', 'putting', 'recovery'];
export const ROUND = 100, SESSION = 60; // reps in a nine, and in one good practice
// reps to get from here to the next point
export const cost = (v, cap) => 53 * 1.034 ** (v - 43) * (v >= cap ? 4 : v >= 85 ? 1.6 : 1);

export const Growth = {
  get age() {
    return BORN + Math.floor((this.g ? this.g.rounds || 0 : 0) / YEAR);
  },
  // what kind of shape you are in, 0 to 100. Nobody drops below where they started; the rest wears off a little every nine
  get fit() {
    return clamp((this.g && this.g.fit) || FIT, FIT, 100);
  },
  // how old your legs are, which is not always how old you are
  get legs() {
    return this.age - ((this.fit - FIT) / (100 - FIT)) * 14;
  },
  get body() {
    return Math.max(18, Math.round(this.legs));
  },
  // once between nines
  get canGym() {
    return !!this.g && this.g.gym !== (this.g.rounds || 0);
  },
  // one machine at the rec center. s: how it went, 0 to 1. The better shape you are in, the less each one does
  workOut(s) {
    this.g.fit = Math.round((this.fit + 6 * clamp(s, 0.1, 1) * lerp(1, 0.25, (this.fit - FIT) / (100 - FIT))) * 10) / 10;
    this.save();
  },
  wane() {
    if (this.g.fit) this.g.fit = Math.max(FIT, this.g.fit - 4);
  },
  // sixty five year old legs, and the city would like its tee time back
  get done() {
    return this.legs >= LAST;
  },
  // what the years have taken off your power
  get fade() {
    return Math.max(0, this.legs - PRIME) * 0.6;
  },
  // golfers from before anybody had a trouble get one now, along with something to help them live with it
  settleDna() {
    const g = this.g;
    if (!g) return;
    // it used to be counted over nine
    if (!g.h18) {
      delete g.low;
      g.h18 = 1;
    }
    if (!g.cap) {
      const s = [...(g.name || 'x')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      let n = s;
      const r = () => ((n = (n * 1664525 + 1013904223) >>> 0) / 4294967296);
      const t = rollTraits(r), best = KEYS.reduce((a, k) => (g.dna[k] > g.dna[a] ? k : a), 'power');
      g.star = g.star || best;
      g.cap = Object.fromEntries(KEYS.map((k) => [k, Math.max(g.dna[k] + 2, Math.round(k === best ? 95 + r() * 4 : 78 + r() * 20))]));
      g.ease = Object.fromEntries(KEYS.map((k) => [k, Math.round((0.8 + r() * 0.5) * 100) / 100]));
      if (!g.help) g.help = t.help;
      if (!g.trouble) g.trouble = t.trouble;
    }
    // and whatever their handicap already deserves is open from the start
    if (g.rung === undefined && (g.log || []).length) this.stepUp(true);
  },
  // how quickly this one learns that
  learns(k) {
    const g = this.g;
    return ((g.ease || {})[k] || 1) * this.traits.reduce((a, t) => a * (t.learn || 1), 1);
  },
  // put reps in. Returns whole points gained
  rep(k, n) {
    const g = this.g, P = g.reps || (g.reps = {}), was = g.dna[k];
    let v = (P[k] || 0) + n * this.learns(k);
    while (g.dna[k] < 99) {
      const c = cost(g.dna[k], (g.cap || {})[k] || 90);
      if (v < c) break;
      v -= c;
      g.dna[k]++;
    }
    P[k] = Math.round(v * 10) / 10;
    return g.dna[k] - was;
  },
  // 0 to 1: how close the next point is
  toNext(k) {
    const g = this.g;
    return clamp(((g.reps || {})[k] || 0) / cost(g.dna[k], (g.cap || {})[k] || 90), 0, 1);
  },
  // a nine is worth a hundred reps, shared out by what you had to do to get round. Harder courses teach a little more
  learned(use, k = 1) {
    const sum = KEYS.reduce((a, q) => a + (use[q] || 0), 0) || 1, out = {};
    KEYS.forEach((q) => {
      const v = this.rep(q, ROUND * (1 + (k - 1) * 0.06) * (0.08 + 0.6 * ((use[q] || 0) / sum)));
      if (v) out[q] = v;
    });
    this.save();
    return out;
  },
  practise(k) {
    const v = this.rep(k, SESSION);
    this.save();
    return v;
  },
};
