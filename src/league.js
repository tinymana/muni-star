// League night. Wednesday, five to nine in the evening in Mulligan, and the whole city is on one course under the lights.
// Twenty dollars in, your handicap counts, and the top three split the pot. The number of the night says where and what the flags are doing.
import { h, Menus, toPar } from './ui.js';
import { COURSES, courseInfo } from './course.js';
import { HOME } from './net.js';
import { makeRng, clamp } from './util.js';
import { LOCALS_BY } from './locals.js';
import { INDEX, INDEX18, RATE, hcpAt, parsOf, sum } from './history.js';
import { short } from './crew.js';
import { called } from './trust.js';

const HOUR = 36e5, OPEN = 4, GRACE = 2, FEE = 20, HOUSE = 200, LOW = 100, FIELD = 12, SHARE = [0.5, 0.3, 0.2];
const ROTA = ['harbor', 'mulligan', 'quarry', 'coyote', 'lagoon', 'moon', 'mulligan', 'coyote']; // the first one ever, January 6 2027, is at Mulligan
const FIRST = 2974; // nothing to look back at before this one
const start = (w) => (w * 168 + 169) * HOUR; // week 0 was the first Wednesday of 1970
// on hold. While this is false nobody sees it, and old invite links go to the clubhouse. Run db/league.sql on the live database before turning it on
export const LIVE = false;

export function night(now = Date.now()) {
  // the one that is on, or was on a moment ago, or the next one
  const w0 = Math.floor((now / HOUR - 169) / 168), w = now < start(w0) + (OPEN + GRACE) * HOUR ? w0 : w0 + 1, t0 = start(w);
  return { w, at: t0, till: t0 + OPEN * HOUR, final: t0 + (OPEN + GRACE) * HOUR, on: now >= t0 && now < t0 + OPEN * HOUR, late: now >= t0 + OPEN * HOUR, course: ROTA[w % ROTA.length] };
}
const last = (now = Date.now()) => { const n = night(now); return { ...n, w: n.w - 1, at: start(n.w - 1), course: ROTA[(n.w - 1) % ROTA.length] }; };
// what your handicap is worth there, so that playing to it comes out level
const strokesOf = (H, id) => clamp(Math.round(RATE[id].rate - RATE[id].par + (hcpAt(H, id) || 0)), -6, 27);
// flags and wind for the night, the same for everybody, and always after dark
const setupOf = (w) => { const r = makeRng(w * 7919 + 13), n = () => Math.round(r() * 999) / 1000; n(); return { pins: Array.from({ length: 9 }, n), wind: [n() * 0.8, n()], sky: [1, 0] }; };

// The regulars never miss one. Twelve of them, and how they get round comes from the number of the night, so every phone sees the same thing
export function regulars(w, id) {
  const r = makeRng(w * 104729 + 7), all = Object.values(LOCALS_BY).flat().filter((q) => INDEX18[q.id] !== undefined), home = LOCALS_BY[id].map((q) => q.id), pool = all.filter((q) => !home.includes(q.id)), who = [...LOCALS_BY[id]], P = parsOf(id), order = [...INDEX[id]].map((_, i) => INDEX[id].indexOf(String(i + 1)));
  for (let i = 0; i < 6; i++) r();
  while (who.length < FIELD && pool.length) who.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return who.map((q, i) => {
    const s = strokesOf(INDEX18[q.id], id), g = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r()), v = Math.round(clamp(1.6 + g * 2.4, -3, 9)), card = [...P];
    for (let k = 0; k < Math.abs(s); k++) card[order[k % 9]] += Math.sign(s);
    for (let k = 0; k < Math.abs(v); k++) card[Math.floor(r() * 9)] += Math.sign(v);
    return { name: short(q.name), s, card: card.map((x, j) => Math.max(P[j] - 2, x, 1)), npc: true, tee: (i * 9 + r() * 5) * 60000, pace: (10.5 + r() * 2.5) * 60000 };
  }).map((q, i, A) => ({ ...q, tee: A[(i * 5) % A.length].tee })); // nobody tees off in order of the list
}
// everybody, as it stands at a moment. L is what the server has
export function standings(n, L, now = Date.now()) {
  const P = parsOf(n.course), rows = [...regulars(n.w, n.course).map((q) => ({ ...q, card: q.card.slice(0, clamp(Math.floor((now - n.at - q.tee) / q.pace), 0, 9)) })), ...(L || []).filter((q) => q && Array.isArray(q.card)).map((q) => ({ name: called(q.name), s: clamp(q.s | 0, -6, 27), card: q.card.filter((v) => v > 0 && v < 15).slice(0, 9), me: !!q.me }))];
  rows.forEach((q) => {
    q.thru = q.card.length;
    q.tot = sum(q.card);
    q.net = q.tot - sum(P.slice(0, q.thru)) - Math.round((q.s * q.thru) / 9);
    q.done = q.thru === 9;
  });
  const out = rows.filter((q) => q.thru).sort((a, b) => a.net - b.net || b.thru - a.thru || a.tot - b.tot);
  out.forEach((q, i) => (q.pos = i && q.net === out[i - 1].net ? out[i - 1].pos : i + 1));
  return { rows: out, wait: rows.filter((q) => !q.thru), field: rows.length, pot: rows.length * FEE + HOUSE * courseInfo(n.course).k, low: LOW * courseInfo(n.course).k };
}
// who gets what once every card is in. Ties go to the lower score before handicaps
export function prizes(S) {
  const F = S.rows.filter((q) => q.done), out = new Map(), low = [...F].sort((a, b) => a.tot - b.tot)[0];
  [...F].sort((a, b) => a.net - b.net || a.tot - b.tot).slice(0, 3).forEach((q, i) => out.set(q, { pos: i + 1, v: Math.round(S.pot * SHARE[i]) }));
  if (low) out.set(low, { pos: (out.get(low) || {}).pos, v: ((out.get(low) || {}).v || 0) + S.low, low: true });
  return out;
}
const PLACE = ['', '1st', '2nd', '3rd'], place = (n) => PLACE[n] || `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), day = (t) => new Date(t).toLocaleDateString([], { weekday: 'long' });
const until = (ms) => { const m = Math.max(1, Math.round(ms / 60000)), d = Math.floor(m / 1440), H = Math.floor((m % 1440) / 60); return d ? `${d} ${d === 1 ? 'day' : 'days'}${H ? ` ${H} h` : ''}` : H ? `${H} h ${m % 60} min` : `${m} min`; };

export const League = {
  async leagueLook(w) {
    return this.net.call('league', { p_token: this.net.me ? this.net.me.token : null, p_do: 'look', p_week: w }, { tries: 1 });
  },
  // a hole is in. Put it up, and hear where that leaves you
  leagueCard() {
    const r = this.round, w = r && r.league;
    if (!w) return;
    const n = { ...night(start(w) + 1000), w };
    this.net.mine('league', { p_do: 'card', p_week: w, p_card: r.me }, { tries: 5 }).then((d) => {
      if (!d || !Array.isArray(d.L)) return;
      const S = standings(n, d.L), me = S.rows.find((q) => q.me), top = S.rows[0];
      r.standing = me ? { pos: me.pos, of: S.rows.length } : null;
      if (!me || this.round !== r || r.me.length >= 9) return;
      const back = me.net - top.net, up = S.rows.find((q) => q !== me && q.pos <= me.pos);
      this.board = { at: this.t + 2.5, t: me === top || (me.pos === 1 && !up) ? 'You are leading league night.' : back === 0 ? `Tied for the lead with ${up ? up.name : top.name}.` : `League night: ${place(me.pos)}, ${back} back of ${top.name}.` };
    }).catch(() => {});
  },
  // on the way into the clubhouse
  fetchLeague(el) {
    const C = this.career, now = Date.now(), n = night(now), s = el.querySelector('.stack');
    if (!LIVE || !s || C.nines < 3) return;
    this.leaguePay(el).catch(() => {});
    if (n.on || n.at - now < 30 * HOUR) {
      const b = h('button', { class: `btn wide${n.on ? ' here' : ''}`, onclick: () => { this.sfx.tick(); this.menus.league(); } }, h('span', {}, h('b', {}, 'League night'), n.on ? ` is on until ${clock(n.till)}` : `, ${day(n.at) === day(now) ? 'tonight' : day(n.at)} at ${clock(n.at)}`));
      if (!n.on) b.style.marginBottom = '12px';
      s.before(b);
    }
  },
  // the envelope, once the last card is in
  async leaguePay(el) {
    const C = this.career, L = C.d.league || {}, n = last();
    if (!this.net.me || L.in !== n.w || L.paid === n.w) return;
    const d = await this.leagueLook(n.w);
    if (!d || !Array.isArray(d.L) || !el.isConnected || (C.d.league || {}).paid === n.w) return;
    const S = standings(n, d.L, n.at + 12 * HOUR), me = S.rows.find((q) => q.me);
    C.d.league.paid = n.w;
    if (!me || !me.done) return void C.save();
    const p = prizes(S).get(me), won = p ? C.earn(p.v) : 0, first = S.rows[0];
    C.save();
    if (won) this.sfx.cash();
    el.prepend(h('div', { class: 'beaten', role: 'status' }, h('b', {}, me === first ? 'You won league night' : `League night: ${place(me.pos)} of ${S.rows.length}`), h('p', {}, `${toPar(me.net)} after strokes at ${courseInfo(n.course).name}.${me === first ? '' : ` ${first.name} won it at ${toPar(first.net)}.`}${won ? ` The envelope has $${won} in it${p.low ? ', low gross included' : ''}.` : ' Nothing in the envelope this time.'}`), h('div', { class: 'cols' }, h('button', { class: 'btn', onclick: () => { this.sfx.tick(); this.menus.league(n); } }, 'The whole board'))));
  },
  async leagueOff(btn) {
    const M = this.menus, C = this.career, n = night(), L = C.d.league || (C.d.league = {}), saved = C.d.round;
    if (saved && saved.r.league === n.w) return void this.resume();
    if (!n.on) return void M.note('League night is not on right now.');
    if (L.in !== n.w && C.g.money < FEE) return void M.note(`It is $${FEE} to get in. You have $${C.g.money}.`);
    const H = C.handicap, d = await M.ask(btn, () => this.net.mine('league', { p_do: 'in', p_week: n.w, p_strokes: strokesOf(H, n.course) }));
    if (!d) return;
    if (!d.new && d.card && d.card.length) return void M.note('You already have a card going tonight. If it is on another phone, finish it there.');
    if (d.new) C.g.money -= FEE;
    L.in = n.w;
    C.save();
    await this.ride(n.course);
    this.startRound('casual', { setup: setupOf(n.w), round: { league: n.w } });
    this.keep();
  },
};

Object.assign(Menus.prototype, {
  // when it is, who is in it, and the way in
  async league(at) {
    const G = this.g, C = G.career, n = at || night(), old = !!at, info = courseInfo(n.course), now = Date.now(), H = C.handicap, S0 = standings(n, [], now), L = C.d.league || {}, saved = C.d.round && C.d.round.r.league === n.w;
    const list = h('div', {}), pot = h('p', {}), row = (q, p) => h('div', { class: `item${q.me ? ' mine' : ''}` }, h('div', {}, h('b', {}, `${q.pos}. ${q.name}`), h('small', {}, `${q.done ? `Shot ${q.tot}` : `Through ${q.thru}`}${p && p.v ? `, $${p.v}` : ''}`)), h('div', { class: 'v' }, toPar(q.net)));
    const cal = h('button', { class: 'btn', onclick: () => { G.sfx.tick(); this.calendar(n); } }, 'Put it in my calendar'), share = h('button', { class: 'btn', onclick: () => this.invite(`League night on MUNI STAR, ${day(n.at)} at ${clock(n.at)}. $${FEE} in, handicaps count, top three split the pot.`, `${HOME}?league=1`) }, 'Bring somebody');
    const big = old ? null : n.on ? h('div', { class: 'bigcode' }, h('b', {}, `Until ${clock(n.till)}`)) : n.late ? h('div', { class: 'bigcode' }, h('b', {}, 'Last cards coming in')) : h('div', { class: 'bigcode' }, h('b', {}, until(n.at - now)));
    const act = old ? null : n.on || saved ? h('button', { class: 'btn go wide', disabled: (L.in === n.w && !saved && L.done === n.w) || null, onclick: (e) => { const b = e.currentTarget; this.need(() => (b.isConnected ? G.leagueOff(b) : this.league()), 'So your card goes up under your own name.'); } }, saved ? `Back to hole ${C.d.round.r.i + 1}` : L.done === n.w ? 'Your card is in' : `Tee off, $${FEE}`) : null;
    this.page('League night',
      h('p', {}, old ? `${info.name}, last Wednesday.` : `${info.name}, under the lights. ${n.on || n.late ? '' : `${day(n.at)}, ${clock(n.at)} to ${clock(n.till)}, every week. `}${C.isOpen(COURSES.find((c) => c.id === n.course)) ? '' : 'You have not earned your way onto this one yet, but league night lets everybody on. '}`),
      big, h('p', { class: 'note', role: 'alert' }), act,
      old ? null : h('p', { class: 'tip' }, `One nine, any time while it is on. ${H === null ? 'Finish a nine first and your handicap gets you strokes.' : `You get ${strokesOf(H, n.course)} strokes.`} Low score after strokes takes half the pot, then 30 percent, then 20. Lowest before strokes takes $${S0.low} more.`),
      pot, old || n.on || n.late ? null : h('div', { class: 'cols', style: 'margin-top:12px' }, cal, share), h('h2', { style: 'margin-top:20px' }, old || n.on || n.late ? 'The board' : 'Signed up already'), list,
      h('div', { class: 'cols', style: 'margin-top:16px' }, h('button', { class: 'btn', onclick: () => { G.sfx.tick(); this.leagueTable(); } }, 'League table'), old ? h('button', { class: 'btn', onclick: () => this.league() }, 'The next one') : last().w < FIRST ? null : h('button', { class: 'btn', onclick: () => { G.sfx.tick(); this.league(last()); } }, 'Last week')));
    const mark = this.el.firstChild, draw = (R) => {
      const t = old ? n.at + 12 * HOUR : Date.now(), S = standings(n, R, t), P = t > n.final ? prizes(S) : new Map(), top = S.rows.slice(0, 15), me = S.rows.find((q) => q.me);
      pot.textContent = `$${S.pot.toLocaleString('en-US')} in the pot, ${S.field} ${old ? 'played' : 'in'}.`;
      list.replaceChildren(...(S.rows.length ? top.map((q) => row(q, P.get(q))) : [h('p', {}, S.wait.map((q) => q.name).join(', ') + '.')]), ...(me && !top.includes(me) ? [row(me, P.get(me))] : []));
    };
    draw([]);
    const look = async () => {
      if (this.el.firstChild !== mark) return;
      const d = await G.leagueLook(n.w).catch(() => null);
      if (this.el.firstChild !== mark) return;
      if (d && Array.isArray(d.L)) draw(d.L);
      if (n.on) setTimeout(look, 20000);
    };
    look();
  },
  async leagueTable() {
    const G = this.g, list = h('div', {}, h('p', {}, 'Adding it up'));
    this.page('League table', h('p', {}, 'The last eight league nights. Ten points for beating everybody, then seven, five, three, and two for finishing. The regulars play for money, not points.'), list, h('button', { class: 'btn wide', style: 'margin-top:16px', onclick: () => this.league() }, 'Back to league night'));
    const d = await G.net.call('league', { p_token: G.net.me ? G.net.me.token : null, p_do: 'table' }, { tries: 1 }).catch(() => null), L = (d && Array.isArray(d.L) && d.L) || [];
    if (!list.isConnected) return;
    list.replaceChildren(...(L.length ? L.map((q, i) => h('div', { class: `item${q.me ? ' mine' : ''}` }, h('div', {}, h('b', {}, `${i + 1}. ${called(q.name)}`), h('small', {}, `${q.n} ${q.n === 1 ? 'night' : 'nights'}${q.won ? `, won ${q.won}` : ''}`)), h('div', { class: 'v' }, String(q.pts)))) : [h('p', {}, 'Nobody has any points yet. Finish the next one and you are on it.')]));
  },
  // every Wednesday, on the phone's own calendar
  calendar(n) {
    const z = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), T = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tiny Mana Studios//MUNI STAR//EN', 'BEGIN:VEVENT', `UID:league-night@munistar`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(n.at)}`, `DTEND:${z(n.till)}`, 'RRULE:FREQ=WEEKLY', 'SUMMARY:League night, MUNI STAR', `DESCRIPTION:One nine under the lights. Handicaps count. ${HOME}?league=1`, `URL:${HOME}?league=1`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:League night', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const u = URL.createObjectURL(new Blob([T], { type: 'text/calendar' })), a = h('a', { href: u, download: 'league-night.ics' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  },
});
