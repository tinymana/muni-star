// The handicap as a ladder: the steps on the way to scratch, what each one opens, and the regular who is just ahead of you.
import { COURSES, courseInfo } from './course.js';
import { LOCALS_BY } from './locals.js';
import { RATE, INDEX18 } from './history.js';

// handicap to get there, what they call you, and what it opens
export const STEPS = [
  { at: 99, t: 'Hacker', open: 'Everybody starts here.' },
  { at: 28, t: 'Weekender', open: 'The pro will sell you new grooves and a real putter.' },
  { at: 22, t: 'Regular', open: 'The first set of better clubs.' },
  { at: 16, t: 'Player', open: 'The Old Quarry.', course: 'quarry' },
  { at: 11, t: 'Grinder', open: 'Lost Ball Lagoon.', course: 'lagoon' },
  { at: 8, t: 'Stick', open: 'Tour clubs. The pro stops laughing.' },
  { at: 4, t: 'Low man', open: 'Tranquility Muni.', course: 'moon' },
  { at: 0.4, t: 'Scratch', open: 'Your name on the wall, in gold.', prove: true },
  { at: -3, t: 'Muni Star', open: 'There is nothing left to open. There is only you.', prove: true },
];
// how many cards before the handicap opens anything. One hot nine used to open half the city
export const SURE = 3;
const WORDS = ['No', 'One', 'Two', 'Three'];
// every regular in the city, worst first. Somebody is always just ahead of you
export const LADDER = Object.entries(LOCALS_BY).flatMap(([c, L]) => L.map((w) => ({ id: w.id, name: w.name, c, i: INDEX18[w.id], look: w.look, tag: w.tag }))).sort((a, b) => b.i - a.i);

// the score that proves it at a course: what somebody who plays off two would call a good day
export const prove = (id) => Math.floor(RATE[id].rate + (2 * RATE[id].slope) / 226);

export const Climb = {
  // ---------- where you stand ----------
  // how many courses you have a good enough card at. Scratch only counts once it is all six
  get proven() {
    const g = this.g, P = (g && g.proof) || {};
    return COURSES.filter((c) => P[c.id] !== undefined && P[c.id] <= 2);
  },
  stepAt(H = this.handicap) {
    if (H === null) return 0;
    let n = 0;
    STEPS.forEach((q, i) => { if (H <= q.at && (!q.prove || this.proven.length === COURSES.length)) n = i; });
    return n;
  },
  // cards still to sign before the number means anything
  get unsure() {
    return Math.max(0, SURE - this.log.filter((q) => !q.x).length);
  },
  // the same, for saying out loud. Somebody who opened a few doors before this was a rule hears nothing about it
  get guess() {
    return this.g.rung ? 0 : this.unsure;
  },
  get cardsToGo() {
    const n = this.unsure;
    return n === 1 ? 'One more card' : `${WORDS[n]} more cards`;
  },
  // what it says on a gate that is still shut
  gate(c) {
    const H = this.handicap, q = STEPS.find((s) => s.course === c.id);
    return q && H !== null && H <= q.at && this.unsure ? `Good enough. ${this.cardsToGo} to prove it.` : c.need.text;
  },
  // the best you have ever been is what opens doors, once there are enough cards to believe it. Nobody takes a course back
  get rung() {
    const g = this.g;
    return g ? Math.max(g.rung || 0, this.unsure ? 0 : this.stepAt()) : 0;
  },
  // after a round: anything new
  stepUp() {
    const g = this.g, was = g.rung || 0, now = this.rung, out = [];
    g.rung = now;
    for (let i = was + 1; i <= now; i++) {
      out.push(STEPS[i]);
      if (STEPS[i].course) this.d.open[STEPS[i].course] = 1;
    }
    this.save();
    return out;
  },
  // the regular whose handicap is the next one down from yours
  get rival() {
    const H = this.handicap ?? 40;
    return LADDER.find((q) => q.i < H && this.isOpen(courseInfo(q.c))) || null;
  },
  // the highest score at this course that would bring your handicap down, and where it would go
  need_(id) {
    const H = this.handicap, par = RATE[id].par;
    if (H === null) return null;
    for (let t = par * 2; t > par - 9; t--) {
      const v = this.if_(id, t);
      if (v < H - 0.049) return { t, to: v };
    }
    return null;
  },
};
