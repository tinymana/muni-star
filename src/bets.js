// Money on the match: hole by hole, a Nassau, presses, and the side bets a regular will talk you into on the tee.
import { $ } from './ui.js';
import { S } from './course.js';
import { INDEX } from './history.js';
import { TALK } from './locals.js';
import { toFeet } from './util.js';

const sum = (a) => a.reduce((x, y) => x + y, 0), to5 = (v) => Math.max(5, Math.round(v / 5) * 5);
export const GAMES = {
  match: ['Match play', 'Hole by hole. Win the most holes and you win the money.'],
  nassau: ['Nassau', 'Three bets in one: the first four holes, the last five, and all nine.'],
  low: ['Low score', 'Add it all up at the end. Low score wins.'],
};
export const nassau = (stake) => to5(stake / 2);
const LEGS = (kind, x) => (kind === 'nassau' ? [{ n: 'The first four', w: 'FRONT', a: 0, b: 4, x: nassau(x) }, { n: 'The last five', w: 'BACK', a: 4, b: 9, x: nassau(x) }, { n: 'All nine', w: 'ALL', a: 0, b: 9, x: nassau(x) }] : [{ n: kind === 'low' ? 'Low score' : 'The match', a: 0, b: 9, x, low: kind === 'low' ? 1 : 0 }]);

// n strokes, spread over the hardest holes first
export const spread = (n, id) => Array.from({ length: 9 }, (_, i) => Math.floor(n / 9) + (+INDEX[id][i] <= n % 9 ? 1 : 0));
// what everybody gets from the best player in the group. H is a list of course handicaps; somebody without one plays off the lowest
export function strokes(H, id) {
  const known = H.filter((v) => v !== null && v !== undefined);
  if (known.length < 2) return null;
  const lo = Math.min(...known), n = H.map((v) => (v === null || v === undefined ? 0 : Math.min(9, Math.round(v - lo))));
  return n.some(Boolean) ? n.map((v) => spread(v, id)) : null;
}
export const holesOf = (d) => {
  const L = d.flatMap((v, i) => (v ? [`${i + 1}${v > 1 ? ' (two)' : ''}`] : []));
  return L.length === 9 && !d.some((v) => v > 1) ? 'one on every hole' : `on ${L.length === 1 ? '' : `${L.slice(0, -1).join(', ')} and `}${L.at(-1)}`;
};
// where a bet stands. me and them are net scores, hole by hole
export function legOf(L, me, them) {
  const k = Math.min(me.length, them.length);
  if (L.low) {
    const e = Math.min(L.b, k), up = sum(them.slice(L.a, e)) - sum(me.slice(L.a, e));
    return { up, left: L.b - e, over: k >= L.b, on: k > L.a };
  }
  let up = 0;
  for (let i = L.a; i < Math.min(L.b, k); i++) {
    up += Math.sign(them[i] - me[i]);
    const left = L.b - i - 1;
    if (Math.abs(up) > left) return { up, left, over: true, on: true };
  }
  return { up, left: L.b - Math.max(L.a, Math.min(k, L.b)), over: k >= L.b, on: k > L.a };
}
const won = (s) => (s.left ? `${Math.abs(s.up)} and ${s.left}` : `${Math.abs(s.up)} up`);

export const Bets = {
  // strokes off for whoever gets them. who is 'me' or a seat
  netOf(scores, who) {
    const d = this.round && this.round.dots && this.round.dots[who];
    return d ? scores.map((s, i) => s - (d[i] || 0)) : scores;
  },
  nets() {
    const p = this.crew.P[0];
    return [this.netOf(this.round.me, 'me'), this.netOf(p.scores, p.seat)];
  },
  makeBet(kind, stake) {
    const c = this.course, p = this.crew.P[0], plan = {}, x = to5(stake / 4);
    c.holes.forEach((q, i) => {
      if (q.par === 3 && Math.random() < 0.85) plan[i] = 'pin';
      if (q.par === 5 && Math.random() < 0.7) plan[i] = 'long';
    });
    return { kind, stake, x, legs: LEGS(kind, stake), plan, side: [], ask: p.w.id === 'duck' ? [{ k: 'lost', x: 10 * Math.max(1, Math.round(stake / 40)) }] : Math.random() < 0.7 ? [{ k: 'junk', x: Math.max(2, Math.round(stake / 20)) }] : [] };
  },
  betNew(i) {
    const B = this.round && this.round.bet;
    if (!B) return;
    B.ask = B.ask.filter((q) => q.k === 'lost' || q.k === 'junk' || q.k === 'press' || q.k === 'pressed');
    if (B.plan[i] && !B.side.some((q) => q.i === i)) B.ask.push({ k: B.plan[i], x: B.x, i });
    this.betT = 0;
  },
  // nobody hits until the talking is done
  betWaits() {
    const B = this.round && this.round.bet;
    return !!B && !this.teed && (this.betT || 0) < 14 && (!!this.betOpen || B.ask.length > 0);
  },
  betStep(dt) {
    const B = this.round && this.round.bet;
    if (!B || !this.crew || !this.crew.P) return;
    if (this.betOpen) {
      if (!['walk', 'drive'].includes(this.state) || $('#hud').hidden) this.betClose();
      return;
    }
    if (!B.ask.length || this.state === 'holed') return;
    if (this.teed) {
      B.ask = [];
      return;
    }
    this.betT = (this.betT || 0) + dt;
    if (this.state !== 'walk' || this.asking || this.ring || !$('#call').hidden || !$('#face').hidden || $('#hud').hidden || this.t < (this.sayEnd || 0) + 0.2 || this.sfx.talking) return;
    this.offer(B.ask.shift());
  },
  betClose() {
    this.betOpen = null;
    this.unchat();
  },
  offer(q) {
    const B = this.round.bet, p = this.crew.P[0], who = p.mate.name, L = q.k === 'press' || q.k === 'pressed' ? B.legs[q.leg] : null, left = L ? L.b - q.a : 0, last = left === 1 ? 'last hole' : `last ${left}`, he = p.w.look.sex === 'female' ? 'she' : 'he';
    const T = {
      lost: [`$${q.x} that ${he} loses more balls than you`, 'You are on', 'Save your money'],
      junk: [`Junk, $${q.x} each. Sandies, barkies, chip-ins, and three putts gets you the snake`, 'You are on', 'Keep it simple'],
      pin: [`Closest to the pin, $${q.x}`, 'You are on', 'Not this time'],
      long: [`Long drive, $${q.x}. Fairway only`, 'You are on', 'Not this time'],
      press: [`You are ${q.d} down${L && B.kind === 'nassau' ? ` on ${L.n.toLowerCase()}` : ''}. A new bet on the ${last}?`, `Press, $${q.x}`, 'Let it ride'],
      pressed: [`A new bet on the ${last}, $${q.x}`, 'You are on', 'Not today'],
    }[q.k];
    const v = { pin: 'pin', long: 'long', pressed: 'press' }[q.k];
    if (v && TALK[p.w.id][v]) this.crew.speak(p, v, true);
    this.betOpen = q;
    this.sfx.tick();
    this.chat(q.k === 'press' ? 'Press?' : who, T[0], [[T[1], () => {
      this.betClose();
      this.sfx.pop();
      if (L) {
        L.done = 1;
        B.legs.push({ n: 'The press', w: 'PRESS', a: q.a, b: L.b, x: q.x, press: 1 });
        this.say(`Pressed. $${q.x} more on the ${last}.`, 2600);
      } else B.side.push(q.k === 'junk' ? { k: 'junk', x: q.x, me: 0, them: 0, snake: null } : { k: q.k, x: q.x, i: q.i });
      this.keep();
    }, 'yes'], [T[2], () => {
      this.betClose();
      if (L) L.done = 1;
      this.keep();
    }, 'no']], 'bet');
  },

  // ---------- closest to the pin and long drive ----------
  // your first shot on the hole. null when it found trouble
  teeShot(o) {
    if (this.round && this.round.tenth) return;
    if (!this.fly || !this.fly.first) return;
    this.sideShot('me', o);
  },
  sideShot(who, o) {
    const r = this.round, q = r && r.bet && r.bet.side.find((x) => !x.done && x.i === r.i && x.k !== 'lost');
    if (!q || q[who] !== undefined) return;
    q[who] = !o ? null : q.k === 'pin' ? (o.surf === S.GREEN ? Math.round(toFeet(o.d) * 10) / 10 : null) : o.surf === S.FAIRWAY ? o.yds : null;
    if (q.me !== undefined && q.them !== undefined) this.settleSide(q);
  },
  settleSide(q) {
    const p = this.crew.P[0], who = p.mate.name, pin = q.k === 'pin', a = q.me ?? null, b = q.them ?? null, u = pin ? (v) => `${Math.max(1, Math.round(v))} ${Math.round(v) <= 1 ? 'foot' : 'feet'}` : (v) => `${v} yards`;
    q.done = 1;
    if ((a === null && b === null) || a === b) return this.tell(pin ? 'Nobody on the green. No bet.' : 'Nobody in the fairway. No bet.', 2800);
    const w = b === null || (a !== null && (pin ? a < b : a > b));
    q.v = this.pay(w ? q.x : -q.x);
    const t = w ? `${pin ? 'Closest to the pin' : 'Long drive'} is yours, ${u(a)}${b === null ? '' : ` to ${u(b)}`}. You take $${q.v}.` : `${who} has the ${pin ? 'closest' : 'long drive'}, ${u(b)}${a === null ? '' : ` to ${u(a)}`}. ${q.v ? `That is $${-q.v}.` : 'You are broke, so it is a favor.'}`;
    this.tell(t, 4200, () => {
      this.sfx.cash();
      return true;
    });
  },
  // up or down by v, never below nothing. Gives back what really moved
  pay(v) {
    if (v >= 0) return this.career.earn(v);
    const n = Math.min(this.career.g.money, -v);
    this.career.earn(-n);
    return -n;
  },

  // ---------- after every hole ----------
  betHole() {
    const r = this.round, B = r.bet, p = this.crew.P[0], who = p.mate.name, i = r.i, [me, them] = this.nets(), was = [me.slice(0, i), them.slice(0, i)], d = them[i] - me[i], out = [];
    r.bet.side.filter((q) => !q.done && q.i === i).forEach((q) => this.settleSide(q));
    this.junkHole(i);
    if (B.kind !== 'low') {
      out.push(d > 0 ? 'Your hole.' : d < 0 ? `${who} takes the hole.` : 'Halved.');
      const now = [];
      for (const L of B.legs) {
        const a = legOf(L, ...was), b = legOf(L, me, them);
        if (!b.on || a.over) continue;
        if (b.over) out.push(b.up ? `${b.up > 0 ? 'You win' : `${who} wins`} ${L.n.toLowerCase()}, ${won(b)}. $${L.x}.` : `${L.n} is halved.`);
        else now.push([L, b]);
      }
      const say = (b) => (b.up ? `${Math.abs(b.up)} ${b.up > 0 ? 'up' : 'down'}` : 'all square');
      if (now.length === 1 && B.kind === 'match') out.push(`You are ${say(now[0][1])} with ${now[0][1].left} to play.`);
      else if (now.length) out.push(`${now.map(([L, b]) => `${L.n}: ${say(b)}`).join('. ')}.`);
      setTimeout(() => this.round === r && this.say(out.join(' '), 2600 + out.join(' ').length * 34), 200);
    }
    if (i >= 8 || B.kind === 'low') return;
    // two down is when you press
    B.legs.forEach((L, k) => {
      const s = legOf(L, me, them);
      if (L.press || L.done || s.over || !s.on || Math.abs(s.up) < 2 || s.left < 1) return;
      if (s.up < 0) B.ask.push({ k: 'press', leg: k, a: i + 1, x: L.x, d: -s.up });
      else if (Math.random() < 0.8) B.ask.push({ k: 'pressed', leg: k, a: i + 1, x: L.x });
    });
    // one at a time: the bigger hole first
    const P = B.ask.filter((q) => q.leg !== undefined);
    if (P.length > 1) B.ask = B.ask.filter((q) => q.leg === undefined || q === P[0]);
  },
  // the little stuff. Par out of the sand, par off a tree, one that goes in from the fringe. And whoever three putted last has the snake
  junkHole(i) {
    const r = this.round, q = r.bet.side.find((x) => x.k === 'junk'), p = this.crew.P[0], who = p.mate.name, par = this.course.holes[i].par, H = (r.st || [])[i] || {}, out = [];
    if (!q) return;
    const got = (s, o) => [s <= par && o.sand && 'sandy', s <= par && o.tree && 'barkie', o.chip && 'chip-in'].filter(Boolean), mine = got(r.me[i], H), his = got(p.scores[i], p);
    q.v = q.v || 0;
    if (mine.length) {
      const v = this.pay(q.x * mine.length);
      q.me += mine.length;
      q.v += v;
      out.push(`${mine.join(' and a ').replace(/^./, (c) => c.toUpperCase())}. That is $${v} of junk to you.`);
    }
    if (his.length) {
      const v = -this.pay(-q.x * his.length);
      q.them += his.length;
      q.v -= v;
      out.push(`${who} makes a ${his.join(' and a ')}.${v ? ` You are out $${v}.` : ''}`);
    }
    const was = q.snake;
    if (H.p >= 3) q.snake = 'me';
    if ((p.putts || 0) >= 3) q.snake = 'them';
    if (q.snake && q.snake !== was) out.push(q.snake === 'me' ? 'Three putts. You have the snake.' : `Three putts. ${who} has the snake.`);
    if (out.length) setTimeout(() => this.round === r && this.tell(out.join(' '), 2800 + out.join(' ').length * 22), 400);
  },
  // money that this hole can decide
  legsAt(i) {
    const r = this.round, B = r && r.bet;
    if (!B || !this.crew || !this.crew.P) return 0;
    const [me, them] = this.nets().map((a) => a.slice(0, i));
    return sum(B.legs.map((L) => {
      if (i < L.a || i >= L.b) return 0;
      const s = legOf(L, me, them), left = L.b - i;
      return s.over ? 0 : L.low ? (i === 8 && Math.abs(s.up) <= 2 ? L.x : 0) : Math.abs(s.up) >= left - 1 ? L.x : 0;
    }));
  },
  onTheLine(near) {
    const r = this.round, i = r.i;
    if (!this.crew) return 0;
    if (this.strokes === 0) return sum(((r.bet && r.bet.side) || []).filter((q) => !q.done && q.i === i).map((q) => q.x));
    if (!near) return 0;
    const skins = r.mode === 'skins' || r.kind === 'skins', opp = this.crew.opp || [], done = opp.filter((o) => o.scores.length > i), mine = this.netOf([...r.me, this.strokes + 1], 'me').at(-1);
    const best = done.length === opp.length && done.length ? Math.min(...done.map((o) => this.netOf(o.scores, o.seat)[i])) : null, x = skins ? r.pot : this.legsAt(i);
    // already beaten on the hole, or with a stroke to spare
    return best === null ? x : mine > best ? 0 : mine < best ? x * 0.5 : x;
  },
  // the bottom line of your watch
  betLine() {
    const r = this.round, B = r.bet, [me, them] = this.nets(), say = (s) => (s.over && s.up ? (s.up > 0 ? 'WON' : 'LOST') : s.up ? `${Math.abs(s.up)}${s.up > 0 ? 'UP' : 'DN'}` : 'SQ');
    if (B.kind === 'nassau') {
      const L = B.legs[r.me.length < 4 ? 0 : 1];
      return `${L.w} ${say(legOf(L, me, them))}  ALL ${say(legOf(B.legs[2], me, them))}`;
    }
    const s = legOf(B.legs[0], me, them);
    if (B.kind === 'low') return s.up ? `${Math.abs(s.up)} ${s.up > 0 ? 'AHEAD' : 'BEHIND'}` : 'LEVEL';
    return s.over && s.up ? `${s.up > 0 ? 'WON' : 'LOST'} ${s.left ? `${Math.abs(s.up)} AND ${s.left}` : `${Math.abs(s.up)} UP`}` : s.up ? `${Math.abs(s.up)} ${s.up > 0 ? 'UP' : 'DOWN'}` : 'ALL SQUARE';
  },
  // every bet you have going, for the raised watch
  betSheet() {
    const r = this.round, B = r && r.bet;
    if (!B || !this.crew || !this.crew.P) return [];
    const [me, them] = this.nets(), say = (L) => {
      const s = legOf(L, me, them);
      return !s.on ? 'to come' : s.over ? (s.up > 0 ? 'won' : s.up < 0 ? 'lost' : 'halved') : s.up ? `${Math.abs(s.up)} ${L.low ? (s.up > 0 ? 'ahead' : 'behind') : s.up > 0 ? 'up' : 'down'}` : 'all square';
    };
    const lost = B.side.find((q) => q.k === 'lost'), junk = B.side.find((q) => q.k === 'junk'), who = this.crew.P[0].mate.name;
    return [...(junk ? [['Junk', `$${junk.x} each, you ${junk.me}, ${who} ${junk.them}${junk.snake ? `, ${junk.snake === 'me' ? 'you have' : `${who} has`} the snake` : ''}`]] : []), ...B.legs.map((L) => [L.n, `$${L.x}, ${say(L)}`]), ...(lost ? [['Lost balls', `$${lost.x}, you ${r.lost || 0}, ${this.crew.P[0].mate.name} ${this.crew.P[0].lost || 0}`]] : [])];
  },
  // nine holes in: add it up and settle
  settleBets(tot) {
    const r = this.round, B = r.bet, p = this.crew.P[0], who = p.mate.name, them = sum(p.scores), [a, b] = this.nets(), lines = [], home = this.career.homePay('shirt', this.course.id);
    let net = 0;
    const S1 = B.legs.map((L) => {
      const s = legOf(L, a, b);
      net += Math.sign(s.up) * L.x;
      return [L, s];
    });
    if (B.legs.length > 1) S1.forEach(([L, s]) => lines.push(`${L.n}: ${s.up > 0 ? `you won ${won(s)}, $${L.x}` : s.up < 0 ? `${who} won ${won(s)}, $${L.x}` : 'halved'}.`));
    const q = B.side.find((x) => x.k === 'lost' && !x.done);
    if (q) {
      const m = r.lost || 0, t = p.lost || 0;
      q.done = 1;
      const balls = (n) => (n === 1 ? '1 ball' : `${n || 'no'} balls`);
      q.v = m === t ? 0 : this.pay(m > t ? q.x : -q.x);
      lines.push(m === t ? `You and ${who} each lost ${balls(t)}. That bet is a push.` : t > m ? `${who} lost ${balls(t)}, you lost ${m || 'none'}. ${p.w.look.sex === 'female' ? 'She' : 'He'} called it${q.v ? `, $${-q.v}` : ''}.` : `You lost ${balls(m)}, ${who} lost ${t || 'none'}. Against all odds, you win $${q.v}.`);
    }
    const J = B.side.find((x) => x.k === 'junk' && !x.done);
    if (J) {
      J.done = 1;
      const v = J.snake ? Math.abs(this.pay(J.x * (J.snake === 'me' ? -3 : 3))) : 0;
      if (J.snake) J.v = (J.v || 0) + (J.snake === 'me' ? -v : v);
      lines.push(`Junk: you ${J.me}, ${who} ${J.them}.${J.snake ? ` ${J.snake === 'me' ? `You finished with the snake. That is $${v}.` : `${who} finished with the snake and owes you $${v}.`}` : ''}`);
    }
    const side = sum(B.side.filter((x) => x.k !== 'lost' && x.v).map((x) => x.v));
    if (side) lines.push(`Side bets: ${side > 0 ? 'up' : 'down'} $${Math.abs(side)}.`);
    const v = net ? this.pay(net > 0 ? net * home : net) : 0, main = S1[0][1], strokes = r.dots ? `, net ${sum(a)} to ${sum(b)}` : '';
    const how = B.kind === 'match' && B.legs.length === 1 ? (main.up ? `${won(main)}. ` : 'All square after nine. ') : B.kind === 'low' ? `${tot} to ${them}${strokes}. ` : '';
    return {
      lines, win: Math.sign(net), them,
      head: net > 0 ? `You beat ${who}` : net < 0 ? `${who} beat you` : 'All square',
      text: `${how[0] ? how[0].toUpperCase() + how.slice(1) : ''}${net > 0 ? `${who} hands over $${v}.` : net < 0 ? (v ? `That is $${-v}.` : 'You had nothing to pay with, so you owe a rematch.') : 'Nobody pays.'}`,
    };
  },
};
