// The handicap card on the clubhouse wall. Added on to Menus.
import { h, Menus } from './ui.js';
import { COURSES, courseInfo } from './course.js';
import { crestUrl } from './merch.js';
import { toPar } from './util.js';
import { sum, shown, USE } from './history.js';

const PARS = { mulligan: '435443454', coyote: '443543544', harbor: '445344354', quarry: '434543454', lagoon: '434534454', moon: '435434544' };
const parsOf = (id) => [...PARS[id]].map(Number);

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
      h('div', { class: 'hcp' }, h('b', {}, shown(H)), h('div', {}, h('strong', {}, C.g.name), h('span', {}, H === null ? (real ? `${3 - real} more ${real === 2 ? 'round' : 'rounds'} and you have a handicap.` : 'Finish three rounds and you have a handicap.') : `Over nine holes, from your best ${use[0] === 1 ? 'round' : `${use[0]} rounds`} of the last ${Math.min(real, 20)}. Harder courses count for more.`))),
      a && h('div', { class: 'trio' }, stat(a.f === null ? '--' : `${Math.round(a.f * 100)}%`, 'Fairways'), stat(`${a.g.toFixed(1)}`, 'Greens of 9'), stat(a.u.toFixed(1), 'Putts')),
      h('h2', { style: 'margin-top:20px' }, L.length > 1 ? `Last ${Math.min(L.length, 10)} rounds` : 'Your rounds'),
      L.length ? h('div', {}, L.slice(0, 10).map((q) => this.oldCard(q))) : h('p', {}, 'Every nine you finish goes up here.'),
      holes.length > 0 && h('h2', { style: 'margin-top:26px' }, 'Hole by hole'),
      holes.map((c, i) => this.holeCard(c, holes.length === 1 || c.id === G.course.id)));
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

