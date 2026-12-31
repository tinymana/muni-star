// Career stats: everything this golfer has ever done, on one page. Added on to Menus.
import { h, Menus } from './ui.js';
import { COURSES } from './course.js';
import { crestUrl } from './merch.js';
import { toPar } from './util.js';
import { shown, sum, miles } from './history.js';

const num = (v) => Number(v || 0).toLocaleString('en-US');
const cell = (v, t) => h('div', {}, h('b', {}, v), h('span', {}, t));
const head = (t) => h('h2', { style: 'margin-top:26px' }, t);

Object.assign(Menus.prototype, {
  career() {
    const G = this.g, C = G.career, g = C.g, T = C.tot, n = T.r, L = Object.values(g.locals || {}).filter((q) => q && typeof q === 'object'), W = C.d.world;
    const open = COURSES.filter((c) => C.isOpen(c)), held = open.reduce((a, c) => { const b = C.boardOf(c.id); return a + Object.keys(b).filter((k) => (W ? b[k].mine : b[k].who === g.name)).length; }, 0);
    const holes = sum(T.h), kinds = [['Aces', T.h[0]], ['Eagles', T.h[1]], ['Birdies', T.h[2]], ['Pars', T.h[3]], ['Bogeys', T.h[4]], ['Doubles or worse', T.h[5]]], most = Math.max(1, ...T.h);
    this.page('Career stats', this.badge(),
      n ? null : h('p', {}, 'Finish nine holes and the numbers start here.'),
      n > 0 && h('div', { class: 'trio' }, cell(num(n), n === 1 ? 'Round' : 'Rounds'), cell(g.best ? String(g.best) : '--', 'Best nine'), cell(toPar(Math.round((T.p / n) * 10) / 10), 'Average')),
      n > 0 && h('div', { class: 'tally' }, kinds.map(([t, v]) => h('div', {}, h('span', {}, t), h('i', { style: `--v:${(v / most) * 100}` }), h('b', {}, num(v))))),
      n > 0 && h('div', { class: 'trio' }, cell(T.d ? `${Math.round((T.f / T.d) * 100)}%` : '--', 'Fairways'), cell(holes ? `${Math.round((T.g / holes) * 100)}%` : '--', 'Greens'), cell((T.u / n).toFixed(1), 'Putts a nine')),
      head('Best of the best'),
      h('div', { class: 'trio' }, cell(g.far ? String(g.far) : '--', 'Longest drive, yds'), cell(g.sunk ? String(g.sunk) : '--', 'Longest putt, ft'), cell(g.near ? String(-g.near) : '--', 'Closest tee shot, ft')),
      h('div', { class: 'trio' }, cell(T.b ? String(T.b) : '--', 'Birdies in a nine'), cell(shown(C.lowest ?? C.handicap), 'Lowest handicap'), cell(String(held), held === 1 ? 'Record held' : 'Records held')),
      head('Against the city'),
      h('div', { class: 'trio' }, cell(`${sum(L.map((q) => q.w || 0))}-${sum(L.map((q) => q.l || 0))}`, 'Matches won, lost'), cell(num(g.titles), g.titles === 1 ? 'City open' : 'City opens'), cell(`$${num(g.won)}`, 'Won')),
      n > 0 && head('Course by course'),
      n > 0 && open.filter((c) => T.c[c.id]).map((c) => h('div', { class: 'item' }, h('div', { class: 'cc' }, h('img', { alt: '', src: crestUrl(c.id) }), h('div', {}, h('b', {}, c.name), h('small', {}, `${T.c[c.id]} ${T.c[c.id] === 1 ? 'round' : 'rounds'}`))), h('div', { class: 'v' }, C.best(c.id) ? String(C.best(c.id)) : '--'))),
      head('Out there'),
      h('div', { class: 'trio' }, cell(num(g.steps), 'Steps'), cell(miles(g.walk, true), 'Miles walked'), cell(num(g.fixed), 'Repairs made')),
      h('div', { class: 'trio' }, cell(num(g.snacks), 'From the drink cart'), cell(`$${num(g.tips)}`, 'In drink cart tips'), G.caller === 'none' || G.caller === 'guys' ? cell(num(g.lines), 'Lines you tried') : cell(num(g.calls), 'Calls from home')),
      h('div', { class: 'trio' }, cell(num(g.pick), 'Range cart hits'), cell(num(g.dunk), g.dunk === 1 ? 'Cart in the lake' : 'Carts in the lake'), cell(num(C.kinds), 'Kinds of ball found')),
      h('p', {}, 'Finished rounds only. It all starts over with your next golfer.'));
  },
});
