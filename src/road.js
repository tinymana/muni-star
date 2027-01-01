// The road to scratch: what your handicap says about you, what the next step opens, and what cost you today.
import { Menus, h } from './ui.js';
import { COURSES, S, courseInfo } from './course.js';
import { STEPS, prove } from './climb.js';
import { shown } from './history.js';
import { STATS } from './career.js';
import { RARITY, traitOf } from './traits.js';
import { toYards, clamp } from './util.js';

const PARTS = [['tee', 'Off the tee', 'accuracy'], ['app', 'Into the green', 'accuracy'], ['short', 'Around the green', 'touch'], ['putt', 'Putting', 'putting'], ['pen', 'Lost balls', 'recovery']];
// how many more it takes a scratch golfer to get down from here. Yards off the green, feet on it
const FAR = [[0, 2.0], [10, 2.18], [20, 2.4], [40, 2.6], [60, 2.7], [80, 2.75], [100, 2.8], [140, 2.95], [180, 3.12], [220, 3.4], [260, 3.65], [300, 3.85], [340, 3.98], [400, 4.12], [460, 4.4], [520, 4.75], [600, 5.1], [800, 6.1]];
const PUTTS = [[0, 1], [2, 1.02], [3, 1.06], [4, 1.15], [5, 1.24], [8, 1.5], [10, 1.6], [15, 1.78], [20, 1.88], [30, 2.0], [40, 2.1], [60, 2.27], [90, 2.5], [140, 2.9]];
const read = (T, v) => { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; const [a, x] = T[i], [b, y] = T[i + 1]; return x + (y - x) * clamp((v - a) / (b - a), 0, 1.4); };
export const expect = (surf, metres, tee) => surf === S.GREEN ? read(PUTTS, metres * 3.2808) : read(FAR, toYards(metres)) + (tee || surf === S.FAIRWAY || surf === S.FRINGE || surf === S.TEE ? 0 : surf === S.SAND ? 0.35 : 0.22);

export const Road = {
  // ---------- on the course: what each stroke was worth against somebody who shoots par ----------
  weigh(from, to, tee) {
    const r = this.round;
    if (!r || this.mode) return;
    const L = r.cost || (r.cost = { tee: 0, app: 0, short: 0, putt: 0, pen: 0 }), y = toYards(from.d), k = from.surf === S.GREEN ? 'putt' : tee && this.hole.par > 3 ? 'tee' : y > 45 ? 'app' : 'short', e0 = expect(from.surf, from.d, tee), e1 = to.in ? 0 : expect(to.surf, to.d);
    L[k] = Math.round((L[k] + 1 + e1 - e0) * 100) / 100;
    if (to.pen) L.pen = Math.round((L.pen + to.pen) * 100) / 100;
  },
};

Object.assign(Menus.prototype, {
  // the page that says how far you have come
  road() {
    const G = this.g, C = G.career, H = C.handicap, at = C.rung, V = C.rival, n = C.need_(G.course.id), next = STEPS[at + 1], out = next && next.prove && H !== null && H <= next.at;
    this.page('The road to scratch',
      h('div', { class: 'hcp' }, h('b', {}, shown(H)), h('div', {}, h('strong', {}, STEPS[at].t), h('span', {}, H === null ? 'Sign one card and you are on the road.' : C.guess ? `Still a guess. ${C.cardsToGo} and it starts opening doors.` : out ? `Scratch has to be proved. You have ${C.proven.length} of 6 courses.` : next && C.due(at + 1) ? `Good enough for ${next.t}. Hold it for one more card.` : next ? `${(H - next.at).toFixed(1)} to go to ${next.t}.` : 'The end of the road. Nice view.'))),
      n && h('p', { class: 'next' }, `Shoot ${n.t} or better at ${courseInfo(G.course.id).name} and you drop to ${shown(n.to)}.`),
      V && h('button', { class: 'rival', onclick: () => this.locals && G.course.id === V.c ? this.locals() : this.play() }, h('img', { alt: '', 'data-face': V.id }), h('span', {}, h('small', {}, 'Just ahead of you'), h('b', {}, V.name), h('em', {}, `${shown(V.i)} at ${courseInfo(V.c).name}`))),
      h('div', { class: 'road' }, STEPS.map((q, i) => h('div', { class: i < at ? 'done' : i === at ? 'here' : '' }, h('b', {}, i ? shown(q.at) : ''), h('span', {}, h('strong', {}, q.t), i <= at + 1 || !q.course ? q.open : 'Something opens.')))),
      out || at >= STEPS.length - 2 ? h('div', { class: 'proof' }, h('h2', {}, 'Proved at'), COURSES.map((c) => h('span', { class: C.proven.includes(c) ? 'on' : '' }, C.isOpen(c) ? `${c.name}, ${prove(c.id)}` : '???'))) : null,
      h('button', { class: 'btn wide', style: 'margin-top:14px', onclick: () => this.handicap() }, 'Your handicap card'));
    if (V) G.faces([V], this.el);
  },
  // the five numbers, and the bar under each that says how close the next point is
  growth(got = {}, pick = null) {
    const C = this.g.career, g = C.g;
    return h('div', { class: 'grow' }, STATS.map(([k, t]) => h(pick ? 'button' : 'div', { class: pick && pick.k === k ? 'tip' : '', onclick: pick ? () => pick.go(k) : null }, h('b', {}, t), h('i', { style: `--v:${g.dna[k]};--n:${Math.round(C.toNext(k) * 100)}` }), h('span', {}, String(g.dna[k]), got[k] ? h('em', {}, `+${got[k]}`) : ''))));
  },
  // what cost you, against somebody who shoots par, and one thing to do about it
  cost(o) {
    const G = this.g, C = G.career, L = o.cost, box = h('div', { class: 'cost' });
    if (!L) return null;
    const rows = PARTS.map(([k, t, s]) => [k, t, s, L[k] || 0]).filter((q) => q[0] !== 'pen' || q[3] > 0), worst = [...rows].sort((a, b) => b[3] - a[3])[0], top = Math.max(2, ...rows.map((q) => Math.abs(q[3])));
    let done = false, got = o.learnt || {};
    const WORDS = { tee: 'The tee shots hurt most.', app: 'Getting to the green hurt most.', short: 'Close to the green hurt most.', putt: 'The putter hurt most.', pen: 'Losing balls hurt most.' }, name = (k) => STATS.find((q) => q[0] === k)[1].toLowerCase();
    const draw = () => box.replaceChildren(
      h('h2', {}, 'What cost you'), h('p', {}, worst[3] > 0.6 ? WORDS[worst[0]] : 'Nothing much. That was golf.'),
      h('div', { class: 'bars' }, rows.map(([k, t, , v]) => h('div', { class: v < -0.05 ? 'good' : '' }, h('span', {}, t), h('i', { style: `--v:${Math.round((Math.abs(v) / top) * 100)}` }), h('b', {}, v < -0.05 ? `${Math.abs(v).toFixed(1)} up` : v > 0.05 ? v.toFixed(1) : 'even')))),
      h('h2', {}, done ? 'Good session' : 'One practice before dark'), h('p', {}, done ? 'It adds up. Come back tomorrow.' : `Pick one. Today says ${name(worst[2])}.`),
      this.growth(got, done ? null : { k: worst[2], go: (k) => { const v = C.practise(k); got = { ...got, [k]: (got[k] || 0) + v || undefined }; done = true; v ? G.sfx.lift() : G.sfx.mend('tamp'); draw(); } }));
    draw();
    return box;
  },
  // a gift, a help and a trouble
  dna(g, slow) {
    const card = (id, kind) => { const q = traitOf(id); return q ? h('div', { class: `trait ${kind} ${q.r || ''}${slow ? ' down' : ''}` }, h('small', {}, kind === 'gift' ? `${RARITY[q.r][0]} gift` : kind === 'help' ? 'Born with' : 'Watch out'), h('b', {}, q.name), h('span', {}, q.text)) : null; };
    return h('div', { class: 'traits' }, card(g.skill, 'gift'), (g.twin || []).map((k) => card(k, 'gift')), card(g.help, 'help'), card(g.trouble, 'trouble'));
  },
});
