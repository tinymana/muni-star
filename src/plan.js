// What happens out there today, and on which hole. Settled on the first tee and saved with the round, so a reload does not deal again.
// One thing a hole at most. The rest of the time it is just you, the birds and your slice.
import { CALLERS } from './lines.js';
import { HAUNTS } from './wild.js';
import { LITE } from './util.js';
import { MOWN } from './mower.js';

const die = (n) => Math.floor(Math.random() * n);

// { cart: [], call, slow: [], ball: [], wild, left, wrong, hose, mow }. Holes count from 0, and the first one belongs to the starter
export function plan(G) {
  const r = G.round, H = G.course.holes, C = G.career, P = { cart: [], call: -1, slow: [], ball: [], wild: -1, left: -1, wrong: 0, hose: -1, mow: -1 };
  // a tournament is a tournament
  if (r.cup) return P;
  // a round from before there was a plan keeps what it already had
  if (r.girl) return Object.assign(P, { cart: r.girl.at, call: r.phone && !r.phone.done ? r.phone.at : -1, slow: (r.ahead && r.ahead.slow) || [] });
  const taken = new Set([0]), put = (L) => {
    const F = L.filter((i) => !taken.has(i));
    if (!F.length) return -1;
    const i = F[die(F.length)];
    taken.add(i);
    return i;
  }, all = H.map((q, i) => i), span = (a, b) => all.slice(a, b + 1), long = (L) => L.filter((i) => H[i].par > 3);
  // the drink cart. With nobody waiting at home it comes round once more
  const free = ['none', 'guys'].includes(G.caller), old = C.seasoned;
  // animals are fussier than anybody about where they will be seen, so they go first
  if (old && !LITE && r.mode !== 'live' && Math.random() < 0.8) P.wild = put(HAUNTS(G.course).filter((i) => i > 0));
  P.cart = (free ? [span(1, 2), span(4, 5), span(7, 7)] : [span(1, 3), span(5, 7)]).map(put).filter((i) => i >= 0);
  if (r.mode === 'live') return P;
  // one lost ball, sometimes two. That is about what anybody finds
  const balls = Math.random() < 0.68 ? 1 : 2;
  if (old && !G.crew) P.slow.push(put(long(span(1, 8))));
  if (CALLERS[G.caller][1]) P.call = put(span(3, 6));
  for (let k = 0; k < balls; k++) P.ball.push(put(long(span(old ? 1 : 4, 8))));
  if (C.nines > 1 && !LITE) {
    if (Math.random() < 0.5) P.left = put(span(1, 7));
    P.wrong = Math.random() < 0.5 ? 1 : 0;
    // a second slow hole, only when there is one nobody wants
    if (!G.crew && taken.size < 7 && Math.random() < 0.6) P.slow.push(put(long(span(1, 8)).filter((i) => Math.abs(i - P.slow[0]) > 1)));
  }
  // the grounds: either the mower is out, or somebody left the sprinkler on. Not in the rain, not in the dark, and nobody waters the moon
  if (old && !LITE && !G.moon && !(G.sky && G.sky.r)) {
    const d = Math.random();
    if (d < 0.38 && MOWN.includes(G.course.id) && !(G.sky && G.sky.n)) P.mow = put(long(span(1, 8)));
    else if (d < 0.7) P.hose = put(long(span(1, 8)));
  }
  P.slow = P.slow.filter((i) => i >= 0);
  P.ball = P.ball.filter((i) => i >= 0);
  return P;
}

export const Plans = {
  planned() {
    const r = this.round;
    return r && (r.plan || (r.plan = plan(this)));
  },
  // from the sixth hole on, on pace for the course record, nobody calls and nothing quacks
  hushed() {
    const r = this.round;
    if (!r || r.i < 5 || r.redo || r.gimme || r.me.length < r.i) return false;
    const par = (n) => this.course.holes.slice(0, n).reduce((a, q) => a + q.par, 0), low = this.career.board.low.v;
    return r.me.reduce((a, b) => a + b, 0) - par(r.i) <= ((low - par(9)) * r.i) / 9 + 0.5;
  },
};
