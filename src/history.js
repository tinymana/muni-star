// What the clubhouse remembers about your golfer: every card you sign, every hole you finish, and the handicap that comes out of it.
import { courseInfo } from './course.js';

const KEEP = 60, SLOPE = { moon: 165 };
export const sum = (a) => a.reduce((x, y) => x + y, 0);
const avg = (a) => (a.length ? sum(a) / a.length : null);
const slope = (id) => SLOPE[id] || courseInfo(id).slope;
// how many of your last twenty count, and what comes off while there are only a few
export const USE = (n) => (n < 3 ? null : n === 3 ? [1, 1] : n === 4 ? [1, 0.5] : n === 5 ? [1, 0] : n === 6 ? [2, 0.5] : n < 9 ? [2, 0] : n < 12 ? [3, 0] : n < 15 ? [4, 0] : n < 17 ? [5, 0] : n < 19 ? [6, 0] : n === 19 ? [7, 0] : [8, 0]);
export const shown = (v) => (v === null ? '--' : v < 0 ? `+${Math.abs(v).toFixed(1)}` : v.toFixed(1));

export const Memory = {
  // has this phone ever finished nine? Some doors in the clubhouse wait for that
  get seasoned() {
    const d = this.d;
    return !!(d.nine || d.retired.length || d.crew || (d.golfer && (d.golfer.best || (d.golfer.log || []).length)) || Object.keys(d.cups || {}).length);
  },
  get log() {
    return (this.g && this.g.log) || [];
  },
  // q: { c, par, me, st, mode, sky, redo }
  sign(q) {
    const L = this.g.log || (this.g.log = []), fw = q.st.filter((s) => s.f !== null);
    const e = { c: q.c, t: sum(q.me), p: q.par, m: q.mode, s: [...q.me], f: fw.filter((s) => s.f).length, d: fw.length, g: q.st.filter((s) => s.g).length, u: sum(q.st.map((s) => s.p)), at: Date.now() };
    if (q.sky && (q.sky.n || q.sky.r)) e.w = (q.sky.n ? 1 : 0) + (q.sky.r ? 2 : 0);
    if (q.redo) e.x = 1; // had a shot taken back, so it says nothing about your handicap
    const was = this.handicap;
    L.unshift(e);
    L.length = Math.min(L.length, KEEP);
    this.save();
    return { was, now: this.handicap };
  },
  // for nine holes, worked out the way a real one is: your best few of the last twenty, evened out for how hard the course was
  get handicap() {
    const D = this.log.filter((q) => !q.x).slice(0, 20).map((q) => ((q.t - q.p) * 113) / slope(q.c)).sort((a, b) => a - b), u = USE(D.length);
    return u ? Math.round((avg(D.slice(0, u[0])) - u[1]) * 10) / 10 : null;
  },
  get habits() {
    const L = this.log.slice(0, 10), fw = sum(L.map((q) => q.d));
    return L.length ? { n: L.length, t: avg(L.map((q) => q.t - q.p)), f: fw ? sum(L.map((q) => q.f)) / fw : null, g: avg(L.map((q) => q.g)), u: avg(L.map((q) => q.u)) } : null;
  },
  // every hole you finish: times played, strokes, best
  holeDone(id, i, s) {
    const H = this.g.holes || (this.g.holes = {}), c = H[id] || (H[id] = []), q = c[i], best = !q || s < q[2];
    c[i] = q ? [q[0] + 1, q[1] + s, Math.min(q[2], s)] : [1, s, s];
    return q && best ? q[2] : null;
  },
  holeOf(id, i) {
    const q = this.g && this.g.holes && this.g.holes[id] && this.g.holes[id][i];
    return q ? { n: q[0], avg: q[1] / q[0], best: q[2] } : null;
  },
};
