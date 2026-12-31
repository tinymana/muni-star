// What is in a locker. Everything you ever kept, squeezed onto a card small enough to send to anybody who opens your door,
// and read back on their side with one eyebrow up.
import { COURSES, courseInfo } from './course.js';
import { KINDS, FOUND } from './bag.js';
import { MARKERS } from './markers.js';
import { neat, called } from './trust.js';
import { dogOf } from './pup.js';
import { rollDog, looksLike, COLLARS } from './hound.js';
import { shown } from './history.js';

export const PAINTS = [['#2f5d49', 'Muni green'], ['#8c2f27', 'Barn red'], ['#23406b', 'Rowing club'], ['#c79a2e', 'Mustard'], ['#5b3f73', 'Grape soda'], ['#3b3f45', 'Gunmetal'], ['#c9c2ac', 'Bone'], ['#d56a8c', 'Pink one']];
const COINS = Object.keys(MARKERS), IDS = COURSES.map((c) => c.id), num = (v, a, b) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : a);
// which ones out of a list you have, as a string of digits
const pack = (L, has) => { let s = ''; for (let i = 0; i < L.length; i += 4) s += [0, 1, 2, 3].reduce((a, j) => a + (L[i + j] !== undefined && has(L[i + j]) ? 1 << j : 0), 0).toString(16); return s; };
const unpack = (L, s) => (typeof s === 'string' && /^[0-9a-f]{1,40}$/.test(s) ? L.filter((_, i) => (parseInt(s[i >> 2] || '0', 16) >> (i & 3)) & 1) : []);

// your own, as it is right now
export function lockerCard(G) {
  const C = G.career, g = C.g, T = C.tot, aces = C.d.aces || [], K = C.d.locker || {}, W = Object.values(g.locals || {}).filter((q) => q && typeof q === 'object');
  return {
    v: 1, n: g.name, l: neat(C.look), h: C.handicap === null || C.handicap === undefined ? null : Math.round(C.handicap * 10) / 10, lo: C.lowest ?? null, b: pack(KINDS, (k) => C.shelf[k]), m: pack(COINS, (k) => G.ownsMarker(k)), up: (K.up || []).slice(0, 3), p: K.p || 0,
    t: g.titles || 0, c: pack(IDS, (k) => C.hasMerch(k, 'champ')), o: IDS.map((k) => C.known(k)).join(''), a: aces.slice(0, 3).map((q) => [IDS.indexOf(q.c), q.h, q.y]), an: aces.length,
    s: [g.best || 0, g.far || 0, g.sunk || 0, g.dunk || 0, g.pick || 0, (g.fav && g.fav.sum) || 0, T.r || 0, W.reduce((a, q) => a + (q.w || 0), 0)],
    d: C.d.dog ? [`${C.d.dog.seed}.${Math.max(0, COLLARS.indexOf(C.d.dog.col))}`, C.d.dog.name] : null,
    r: C.d.retired.slice(0, 3).map((q) => ({ n: q.name, l: neat(q.look || {}), h: q.hcp ?? null, k: q.rounds || 0 })),
  };
}
// anybody's, believed only as far as it makes sense
export function readCard(q, name) {
  if (!q || typeof q !== 'object') return null;
  const s = Array.isArray(q.s) ? q.s : [], d = Array.isArray(q.d) && dogOf(q.d[0]) ? { tag: q.d[0], name: called(q.d[1]) } : null, b = unpack(KINDS, q.b), m = unpack(COINS, q.m), hc = (v) => (typeof v === 'number' && Number.isFinite(v) && v > -20 && v < 60 ? v : null);
  if (d && d.name === 'Guest') d.name = 'The dog';
  return {
    name: called(name || q.n), look: neat(q.l), hcp: hc(q.h), low: hc(q.lo), balls: b, coins: m, paint: num(q.p, 0, PAINTS.length - 1),
    up: (Array.isArray(q.up) ? q.up : []).filter((k) => typeof k === 'string' && (k[0] === 'b' ? b : m).includes(k.slice(2))).slice(0, 3),
    titles: num(q.t, 0, 999), polos: unpack(IDS, q.c), known: IDS.filter((_, i) => String(q.o || '')[i] === '4'),
    aces: (Array.isArray(q.a) ? q.a : []).filter((a) => Array.isArray(a) && IDS[a[0]] && a[1] > 0 && a[1] < 10).slice(0, 3).map((a) => ({ c: IDS[a[0]], h: num(a[1], 1, 9), y: num(a[2], 20, 400) })), aceN: num(q.an, 0, 99),
    best: num(s[0], 0, 99), far: num(s[1], 0, 999), sunk: num(s[2], 0, 200), dunk: num(s[3], 0, 999), pick: num(s[4], 0, 9999), favors: num(s[5], 0, 9999), rounds: num(s[6], 0, 99999), wins: num(s[7], 0, 9999),
    dog: d, past: (Array.isArray(q.r) ? q.r : []).slice(0, 3).filter((p) => p && typeof p === 'object').map((p) => ({ name: called(p.n), look: neat(p.l), hcp: hc(p.h), rounds: num(p.k, 0, 99999) })),
    no: 10 + ([...called(name || q.n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % 90),
  };
}

// ---------- what you would say if somebody asked ----------
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), town = (c) => courseInfo(c).name;
export const TELL = {
  cup: (L) => ['City Open', L.titles > 1 ? `Won ${times(L.titles)}. The engraver does not ask how to spell it anymore.` : 'They spelled the name right and everything.'],
  polo: (L, c) => [`Champion polo, ${town(c)}`, 'You get one for beating every regular there. The collar itches.'],
  ace: (L, i) => ['Hole in one', `${town(L.aces[i].c)}, hole ${L.aces[i].h}, ${L.aces[i].y} yards.${L.aceN > L.aces.length && !i ? ` There have been ${L.aceN}.` : ''}`],
  ball: (L, k) => [FOUND[k].t, FOUND[k].say],
  gap: (L) => ['The ball rack', `${L.balls.length} of ${KINDS.length}. The empty ones are still out there somewhere.`],
  coin: (L, k) => [MARKERS[k].t, MARKERS[k].about],
  stake: (L) => [`Longest drive, ${L.far} yards`, 'You are supposed to leave the stake out there.'],
  cards: (L) => [`${L.favors} favor${L.favors === 1 ? '' : 's'}`, 'Every card off the cork board, with a rubber band around them.'],
  key: (L) => ['A cart key', L.dunk > 1 ? `The cart is in a lake. So are the other ${L.dunk - 1}.` : 'The cart is in a lake.'],
  wheel: (L) => ['A hubcap', `Off the range cart, which has been hit ${times(L.pick)}.`],
  best: (L) => [`Best nine, ${L.best}`, 'Taped up where you see it while you tie your shoes.'],
  brass: (L, c) => ['One of the regulars', `${town(c)} hands out one of these about once a year.`],
  shirt: () => ['The other shirt', 'For after.'],
  door: (L) => [`Number ${L.no}`, `${L.name} is on the door. The combination is on the bottom of the lock.`],
  shoes: () => ['Shoes', 'They know the way.'],
  hat: () => ['A hat', 'It has a shape now. Nobody else could wear it.'],
  hcp: (L) => [L.hcp === null ? 'No handicap yet' : `Handicap ${shown(L.hcp)}`, `${L.rounds} nine${L.rounds === 1 ? '' : 's'} played${L.wins ? `, ${L.wins} match${L.wins === 1 ? '' : 'es'} won` : ''}.${L.low !== null && L.hcp !== null && L.low < L.hcp ? ` It was ${shown(L.low)} once.` : ''}`],
  past: (L, i) => [L.past[i].name, `Retired after ${L.past[i].rounds} nine${L.past[i].rounds === 1 ? '' : 's'}${L.past[i].hcp !== null ? `, with a handicap of ${shown(L.past[i].hcp)}` : ''}. Still tells people about it.`],
  me: (L) => [L.name, 'Picture day. Nobody said it was picture day.'],
  dog: (L) => [L.dog.name, `${looksLike(rollDog(+L.dog.tag.split('.')[0]))}. All dog.`],
  mutt: (L) => [L.dog.name, 'He is not supposed to be in here.'],
};
