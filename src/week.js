// The tee sheet: what day it is, what you are supposed to be doing, and what it costs to golf instead. Added on to Menus.
import { h, Menus } from './ui.js';
import { DAYS, SLOTS, jobOf, wage } from './life.js';
import { staffOf } from './staff.js';

const LET = 'MTWTFSS', free = (s) => !s.full && !s.busy, legal = (s) => free(s) && !s.work;
const news = (L) => L.map(([t, v]) => h('p', { class: 'news' }, v ? `${t}, $${v}.` : /[.?!]$/.test(t) ? t : `${t}.`));
// a week at a glance: filled days are days you work
const strip = (J, wd = -1) => h('div', { class: 'week', role: 'img', 'aria-label': J.week.includes('F') ? 'Work any day' : `Works ${DAYS.filter((_, i) => J.week[i] !== '-').join(', ')}` }, [...J.week].map((c, i) => h('i', { class: `${c === '-' ? '' : c === 'F' ? 'any' : 'on'}${i === wd ? ' now' : ''}` }, LET[i])));

Object.assign(Menus.prototype, {
  // the top of "Where to?"
  dayBar() {
    const G = this.g, C = G.career, L = C.life;
    if (!L) return null;
    // a round you walked off in the middle of still used up the day. You can go back to it, but not to the day
    const late = L.out ? C.home_() : [], T = C.wake(), J = jobOf(L.job), pay = Math.round(wage(L) * (C.has('worker') ? 1.15 : 1)), go = (f) => () => { G.sfx.tick(); const out = f(); if (out.some(([, v]) => v > 0)) G.sfx.cash(); this.told = out; this.play(); }, told = [...(this.told || []), ...late];
    this.told = null;
    return h('div', { class: 'today' },
      news(told),
      h('div', { class: 'when' }, h('b', {}, T.name), h('span', {}, `$${C.g.money}`)),
      h('p', {}, !J ? 'You are between jobs. Nobody is waiting for you.' : T.ev && T.ev.paid ? '' : T.flex ? 'Work whenever you like.' : T.works ? `You work ${T.shift}.` : T.ev && T.ev.holiday ? '' : 'Day off.', T.text ? ` ${T.text}` : ''),
      J && strip(J, T.wd),
      h('div', { class: 'cols' },
        J && T.code !== '-' ? h('button', { class: 'btn', onclick: J.play && !(T.ev && T.ev.paid) ? () => { G.sfx.tick(); G.clockIn(J.id); } : go(() => C.work()) }, T.flex ? 'Just drive today' : 'Go to work') : h('button', { class: 'btn', onclick: go(() => C.work()) }, 'Skip to tomorrow'),
        h('button', { class: 'btn', onclick: () => (L.look === L.day ? this.jobs() : this.desk()) }, L.look === L.day ? 'You have job offers' : J ? `${J.name.split(',')[0]}, $${pay}` : 'Find a job')));
  },
  // what a course costs today, for the corner of its picture
  tag(id, T) {
    const S = T.t[id], ok = S.filter(legal), sick = S.filter(free);
    if (!sick.length) return { shut: true, text: 'Full today' };
    const L = [...(ok.length ? ok : sick)].sort((a, b) => a.fee - b.fee), low = L[0].fee, cost = low ? `$${low}` : 'Free';
    // a price that is not the usual one says why. So does a dear one, when only the dear tee time is left
    const only = ok.length === 1 && low ? `Only ${SLOTS[S.indexOf(L[0])].name.toLowerCase()} is left` : '', sub = L[0].why || only;
    return ok.length ? { shut: false, text: `${cost}${L.some((s) => s.fee !== low) ? ' and up' : ''}`, sub } : { shut: false, text: `${cost} at ${SLOTS[S.indexOf(L[0])].at}`, sub: 'if you call in sick' };
  },
  // dawn, midday or twilight, and whether you ride. pick hears which one, what it costs, and if walking it is all you can cover
  slots(id, pick, foot) {
    const G = this.g, C = G.career, T = C.wake(), S = T && T.t[id], way = foot && C.nines > 0;
    G.afoot = !!way && !!C.d.afoot;
    if (!S && !way) return void pick(1, 0);
    // two ways around: the cart, or your own two feet
    const ways = (short, save, draw) => way && h('div', { class: 'tabs two', style: 'margin-top:8px' }, [[0, C.mine ? 'Your cart' : 'Cart'], [1, save ? `Walk, $${save} less` : 'Walk']].map(([k, t]) => h('button', { type: 'button', disabled: (!k && short) || null, 'aria-pressed': String(!!k === !!G.afoot), onclick: () => { C.d.afoot = k; C.save(); G.sfx.tick(); draw(); } }, t)));
    const WALK = 'You carry your own bag. Good for your legs, once they stop hurting.';
    if (!S) {
      const box = h('div', { class: 'tee' }), draw = () => { G.afoot = !!C.d.afoot; box.replaceChildren(ways(0, 0, draw), h('p', { class: 'tip' }, G.afoot ? WALK : '')); };
      pick(1, 0);
      draw();
      return box;
    }
    const rake = C.raking(T) === id, box = h('div', { class: 'tee' }), tip = h('p', { class: 'tip' }), can = (s) => free(s) && s.fee - (way ? s.cart : 0) <= C.g.money;
    let at = rake ? 'rake' : (S.filter((s) => can(s) && !s.work).sort((a, b) => a.fee - b.fee)[0] || S.filter(can)[0] || {}).i;
    const draw = () => {
      const s = S[at], short = !!s && s.fee > C.g.money, cost = (q) => q.fee - (G.afoot || q.fee > C.g.money ? (way ? q.cart : 0) : 0);
      G.afoot = !!way && (short || !!C.d.afoot);
      box.replaceChildren(...[h('div', { class: 'tabs' }, S.map((q, i) => h('button', { type: 'button', disabled: !can(q), 'aria-pressed': String(at === i), onclick: () => { at = i; this.g.sfx.tick(); draw(); } }, h('b', {}, SLOTS[i].name), h('small', {}, q.full ? 'Full' : q.busy ? 'Busy' : cost(q) ? `$${cost(q)}` : 'Free')))), rake ? h('button', { type: 'button', class: 'btn wide', 'aria-pressed': 'true' }, 'Rake bunkers for an hour, play free') : null, ways(short, s ? s.cart : 0, draw), tip].filter(Boolean));
      tip.textContent = rake ? 'You cannot cover a green fee today. The starter knows. He has a rake.' : !s ? (S.some(free) ? 'You cannot cover this one today.' : 'Nothing open here today.') : s.work ? 'You are supposed to be at work then. Tee off and you are calling in sick.' : `${s.kept ? `${staffOf(id).starter.name} kept this one back for you. ` : ''}Tee time ${SLOTS[at].at}${at === 0 ? ' in the morning' : at === 2 ? ', after everybody else' : ''}.${G.afoot ? ` ${WALK}` : ''}`;
      pick(at, s ? s.fee : 0, short);
    };
    draw();
    return box;
  },

  // ---------- work ----------
  // three places that will have you
  jobs(first) {
    const G = this.g, C = G.career, L = C.life;
    this.page(first ? 'Golf is not free' : 'They want you', h('p', {}, first ? 'Green fees come out of a paycheck now. A job pays the bills and gets in the way of your tee times. Pick one.' : `Pick one and you start on their next work day.${jobOf(L.job) ? ' Or keep what you have.' : ''}`),
      C.offers().map((j) => h('button', { class: 'item job', onclick: () => { G.sfx.tick(); C.hire(j.id); this.told = [['You got the job', 0]]; this.play(); } }, h('div', {}, h('b', {}, j.name), h('small', {}, j.about), strip(j)), h('div', { class: 'v' }, `$${j.pay}`))),
      first ? h('button', { class: 'btn wide', style: 'margin-top:14px', onclick: () => { L.new = 0; C.d.free = 1; C.save(); this.play(); } }, 'No thanks, just golf') : h('button', { class: 'btn wide', style: 'margin-top:14px', onclick: () => this.play() }, jobOf(L.job) ? 'Keep my job' : 'None of these'));
  },
  // the job you have, and how to not have it
  desk() {
    const G = this.g, C = G.career, L = C.life, J = L && jobOf(L.job), go = (f) => () => { G.sfx.tick(); this.told = f() || []; this.play(); };
    if (!L) return this.play();
    const n = 15 - (L.shifts % 15);
    this.page(J ? J.name : 'Looking for work',
      J ? h('div', {}, h('p', {}, J.about), strip(J), h('div', { class: 'pays' }, h('div', {}, h('span', {}, 'A shift pays'), h('b', {}, `$${wage(L)}`)), h('div', {}, h('span', {}, L.shifts < 90 ? 'Shifts until a raise' : 'Raises'), h('b', {}, L.shifts < 90 ? String(n) : 'All of them')), h('div', {}, h('span', {}, 'Times the boss caught you'), h('b', {}, `${L.bad} of 3`))), h('p', { class: 'tip' }, 'Skip a shift to golf and you lose the pay. Get caught three times and you are fired.'))
        : h('p', {}, 'No job means every tee time is yours and nobody is paying for them. Looking takes all day.'),
      h('button', { class: 'btn wide', style: 'margin-top:16px', onclick: go(() => C.hunt()) }, 'Take a day to look for a job'),
      J && h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: go(() => { C.quit(); return [['You quit. It felt great', 0]]; }) }, 'Quit'),
      h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => { C.d.free = 1; C.save(); this.play(); } }, 'Turn real life off'),
      h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.play() }, 'Back to the tee sheet'));
  },
});
