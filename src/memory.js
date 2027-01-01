// The handicap card on the clubhouse wall. Added on to Menus.
import { h, Menus } from './ui.js';
import { COURSES, courseInfo } from './course.js';
import { crestUrl } from './merch.js';
import { toPar } from './util.js';
import { sum, shown, USE, parsOf } from './history.js';
import { STEPS } from './climb.js';

const day = (t) => {
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  return d < 1 ? 'Today' : d === 1 ? 'Yesterday' : d < 7 ? new Date(t).toLocaleDateString('en-US', { weekday: 'long' }) : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
const HOW = { match: 'Match', skins: 'Skins', open: 'City open', live: 'With friends', cup: 'Tournament' };
const stat = (v, t) => h('div', {}, h('b', {}, v), h('span', {}, t));

Object.assign(Menus.prototype, {
  // the card on the clubhouse wall
  handicap() {
    const G = this.g, C = G.career, L = C.log, H = C.handicap, a = C.habits, real = L.filter((q) => !q.x).length, use = USE(Math.min(real, 20));
    const holes = COURSES.filter((c) => C.isOpen(c) && C.g.holes && C.g.holes[c.id] && C.g.holes[c.id].some(Boolean));
    this.page('Handicap card',
      h('div', { class: 'hcp' }, h('b', {}, shown(H)), h('div', {}, h('strong', {}, C.g.name), h('span', {}, H === null ? 'Finish nine holes and you have a handicap.' : real < 3 ? `A first guess from ${real === 1 ? 'one round' : 'two rounds'}. It settles after three, and that is when it opens doors.` : `Over eighteen, from your best ${use[0] === 1 ? 'round' : `${use[0]} rounds`} of the last ${Math.min(real, 20)}. Harder courses count for more.`, C.lowest !== null && h('em', {}, C.lowest === H ? 'The lowest it has been.' : `Lowest ${shown(C.lowest)}.`)))),
      this.climbLine(C.climb),
      a && h('div', { class: 'trio' }, stat(a.f === null ? '--' : `${Math.round(a.f * 100)}%`, 'Fairways'), stat(`${a.g.toFixed(1)}`, 'Greens of 9'), stat(a.u.toFixed(1), 'Putts')),
      h('h2', { style: 'margin-top:20px' }, L.length > 1 ? `Last ${Math.min(L.length, 10)} rounds` : 'Your rounds'),
      L.length ? h('div', {}, L.slice(0, 10).map((q) => this.oldCard(q))) : h('p', {}, 'Every nine you finish goes up here.'),
      holes.length > 0 && h('h2', { style: 'margin-top:26px' }, 'Hole by hole'),
      holes.map((c, i) => this.holeCard(c, holes.length === 1 || c.id === G.course.id)));
  },
  // your handicap over time. A line going down is a golfer getting better
  climbLine(all) {
    const v = all.slice(-20);
    if (v.length < 3) return null;
    const W = 320, H = 96, lo = Math.min(...v), hi = Math.max(...v), r = Math.max(hi - lo, 2), m = (hi + lo) / 2, x = (i) => 6 + (i / (v.length - 1)) * (W - 12), y = (q) => H / 2 - ((q - m) / r) * (H - 34), e = h('div', { class: 'climb' }), n = v.length - 1;
    e.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Handicap over your last ${v.length} rounds, from ${shown(v[0])} to ${shown(v[n])}"><polyline points="${v.map((q, i) => `${x(i).toFixed(1)},${y(q).toFixed(1)}`).join(' ')}"/><circle cx="${x(n)}" cy="${y(v[n])}" r="5"/></svg><div><span>${shown(v[0])}</span><span>Last ${v.length} rounds</span><span>${shown(v[n])}</span></div>`;
    return e;
  },
  // big number on the clubhouse and golfer pages
  badge() {
    const C = this.g.career, H = C.handicap, t = C.climb, was = t.length > 1 ? t[t.length - 2] : null, d = was === null || H === null ? 0 : Math.round((H - was) * 10) / 10;
    return h('button', { class: 'badge', onclick: () => this.road() }, h('b', {}, shown(H)), h('span', {}, 'Handicap', h('small', {}, H === null ? 'Finish nine to get one' : C.guess ? `${C.cardsToGo} and it opens doors` : `${STEPS[C.rung].t}${d ? `, ${Math.abs(d).toFixed(1)} ${d < 0 ? 'better' : 'worse'} last round` : ''}`)));
  },
  oldCard(q) {
    const c = courseInfo(q.c), box = h('div', {});
    return h('details', { class: 'lane old', ontoggle: (e) => {
      if (!e.currentTarget.open || box.firstChild) return;
      box.replaceChildren(this.sheetOf(parsOf(q.c), [['You', q.s]]), h('p', {}, `${q.f} of ${q.d} fairways, ${q.g} of 9 greens, ${q.u} putts.${q.x ? ' You used a mulligan, so it does not count toward your handicap.' : ''}`));
    } }, h('summary', { class: 'top' }, h('img', { alt: '', src: crestUrl(q.c) }), h('div', {}, h('b', {}, c.name), h('small', {}, [day(q.at), HOW[q.m], q.w && ['', 'Night', 'Rain', 'Rain at night'][q.w]].filter(Boolean).join(', '))), h('span', {}, String(q.t), h('em', {}, toPar(q.t - q.p)))), box);
  },
  holeCard(c, open) {
    const C = this.g.career, box = h('div', {}), M = Array.from({ length: 9 }, (_, i) => C.holeOf(c.id, i)), all = M.every(Boolean), fill = () => {
      if (box.firstChild) return;
      const P = parsOf(c.id), row = (n, v, cls) => h('tr', { class: cls || '' }, h('th', {}, n), v.map((x) => h('td', {}, x)));
      box.replaceChildren(h('table', { class: 'score mem' }, row('Hole', P.map((_, i) => String(i + 1)), 'head'), row('Par', P.map(String), 'par'),
        h('tr', {}, h('th', {}, 'Best'), M.map((m, i) => h('td', {}, m ? h('i', { class: m.best < P[i] ? (m.best < P[i] - 1 ? 'm u2' : 'm u1') : 'm' }, String(m.best)) : '-'))), row('Average', M.map((m) => (m ? m.avg.toFixed(1) : '-')))));
    }, best = all ? sum(M.map((m) => m.best)) : null;
    if (open) fill();
    return h('details', { class: 'lane old', open: open || null, ontoggle: (e) => e.currentTarget.open && fill() }, h('summary', { class: 'top' }, h('img', { alt: '', src: crestUrl(c.id) }), h('div', {}, h('b', {}, c.name), h('small', {}, all ? 'Your best on every hole, added up' : `${M.filter(Boolean).length} of 9 holes played`)), h('span', {}, best ? String(best) : '--')), box);
  },
});

