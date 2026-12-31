// What the clubhouse remembers about your golfer: every card you sign, every hole you finish, and the handicap that comes out of it.

const KEEP = 60;
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const PARS = { mulligan: '435443454', coyote: '443543544', harbor: '445344354', quarry: '434543454', lagoon: '434534454', moon: '435434544' };
// which holes a stroke lands on, hardest first. From a few hundred played rounds
export const INDEX = { mulligan: '749561823', coyote: '631572984', harbor: '723548961', quarry: '372946518', lagoon: '685197324', moon: '928317654' };
export const parsOf = (id) => [...PARS[id]].map(Number);
export const miles = (m, bare) => {
  const v = (m || 0) / 1609.344, t = v < 10 ? v.toFixed(1) : String(Math.round(v));
  return bare ? t : `${t} ${t === '1.0' ? 'mile' : 'miles'}`;
};
// r rounds, p strokes to par, h [aces, eagles, birdies, pars, bogeys, worse], f of d fairways, g greens, u putts, b most birdies in one nine, c rounds by course
const blank = () => ({ r: 0, p: 0, h: [0, 0, 0, 0, 0, 0], f: 0, d: 0, g: 0, u: 0, b: 0, c: {} });
const add = (T, e) => {
  const P = parsOf(e.c);
  let b = 0;
  e.s.forEach((s, i) => {
    const d = s - P[i], k = s === 1 ? 0 : d <= -2 ? 1 : d === -1 ? 2 : d === 0 ? 3 : d === 1 ? 4 : 5;
    T.h[k]++;
    if (k < 3) b++;
  });
  T.r++;
  T.p += e.t - e.p;
  T.b = Math.max(T.b, b);
  for (const k of ['f', 'd', 'g', 'u']) T[k] += e[k] || 0;
  T.c[e.c] = (T.c[e.c] || 0) + 1;
  return T;
};
const avg = (a) => (a.length ? sum(a) / a.length : null);
// what somebody with a handicap of nothing shoots for nine, and how much faster it gets away from everybody else. From careers played out by tools/careers
export const RATE = {
  mulligan: { par: 36, rate: 33, slope: 108 }, coyote: { par: 36, rate: 33.5, slope: 107 }, harbor: { par: 36, rate: 38.3, slope: 109 },
  quarry: { par: 36, rate: 36.5, slope: 128 }, lagoon: { par: 36, rate: 45, slope: 177 }, moon: { par: 36, rate: 37.7, slope: 128 },
};
// what the regulars play off, over eighteen
export const INDEX18 = { duck: 26, dusty: 21, skip: 19, tiny: 17, boomer: 14, rattler: 12, gator: 11, renfro: 9, zip: 8, walt: 7, maxie: 5.5, pak: 4, reyes: 3, lupe: 2, nell: 1, gwen: 0, finch: -1, kess: -2 };
// how many of your last twenty count, and what comes off while there are only a few. The first two rounds give a rough number, so you have one from day one
export const USE = (n) => (n < 1 ? null : n === 1 ? [1, 4] : n === 2 ? [1, 3] : n === 3 ? [1, 2] : n === 4 ? [1, 1] : n === 5 ? [1, 0] : n === 6 ? [2, 1] : n < 9 ? [2, 0] : n < 12 ? [3, 0] : n < 15 ? [4, 0] : n < 17 ? [5, 0] : n < 19 ? [6, 0] : n === 19 ? [7, 0] : [8, 0]);
export const shown = (v) => (v === null ? '--' : v < 0 ? `+${Math.abs(v).toFixed(1)}` : v.toFixed(1));

export const hcpAt = (H, id) => (typeof H === 'number' ? ((H / 2) * RATE[id].slope) / 113 : null);
const diff = (q) => ((q.t - RATE[q.c].rate) * 2 * 113) / RATE[q.c].slope;
const work = (d) => {
  const D = [...d].sort((a, b) => a - b), u = USE(D.length);
  return u ? Math.round((avg(D.slice(0, u[0])) - u[1]) * 10) / 10 : null;
};

export const Memory = {
  // how many nines this phone has finished. The game opens up a little at a time, and this is what it counts.
  // Anybody who was here before it counted has seen it all already
  get nines() {
    const d = this.d;
    if (d.nine === undefined && d.golfer && (d.golfer.best || (d.golfer.log || []).length)) return 9;
    return Math.max(d.nine || 0, d.retired.length ? 9 : 0);
  },
  get seasoned() {
    return this.nines > 0;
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
    const was = this.handicap, low = this.lowest;
    this.g.tot = add(this.tot, e); // before it goes on the pile, or the first time would count it twice
    L.unshift(e);
    L.length = Math.min(L.length, KEEP);
    const now = this.handicap, best = now !== null && L.filter((x) => !x.x).length >= 3 && (low === null || now < low);
    if (best) this.g.low = now;
    this.g.hc = now;
    const P = this.g.proof || (this.g.proof = {}), was9 = P[q.c], here = diff(e);
    if (!q.redo && (was9 === undefined || here < was9)) P[q.c] = Math.round(here * 10) / 10;
    this.save();
    return { was, now, low: best && low !== null };
  },
  // the best it has ever been, once it has settled
  get lowest() {
    const v = this.g && this.g.low;
    return typeof v === 'number' ? v : null;
  },
  // what it was after each of your rounds, oldest first
  get climb() {
    const D = this.log.filter((q) => !q.x).map(diff);
    return D.map((_, i) => work(D.slice(i, i + 20))).reverse();
  },
  // over eighteen, worked out the way a real one is: your best few of the last twenty nines, evened out for how hard the course was
  get handicap() {
    return work(this.log.filter((q) => !q.x).slice(0, 20).map(diff));
  },
  // what it would be if you signed for t at this course right now
  if_(id, t) {
    return work([{ c: id, t }, ...this.log.filter((q) => !q.x)].slice(0, 20).map(diff));
  },
  // the same thing in strokes over nine holes at one course
  courseHcp(id) {
    return hcpAt(this.handicap, id);
  },
  // running totals. A golfer from before these were kept gets whatever the last sixty cards can tell us
  get tot() {
    const g = this.g;
    return g.tot || (g.tot = this.log.reduce(add, blank()));
  },
  longest(k, v) {
    const g = this.g;
    if (g[k] === undefined || v > g[k]) g[k] = v;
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
