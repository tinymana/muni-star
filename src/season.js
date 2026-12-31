// The month's race and the crews in it. Added on to Menus.
import { h, Menus, door } from './ui.js';
import { COURSES } from './course.js';
import { COLORS } from './garage.js';
import { HOME } from './net.js';

const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const num = (n) => Number(n || 0).toLocaleString('en-US');
export const monthOf = (id) => new Date(`${id}-15T12:00:00Z`).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
const togo = (iso) => {
  const m = (new Date(iso) - Date.now()) / 60000;
  return m < 90 ? 'Under two hours left' : m < 2880 ? `${Math.round(m / 60)} hours left` : `${Math.round(m / 1440)} days left`;
};
const seen = (s) => (s < 240 ? 'Here now' : s < 5400 ? `${Math.round(s / 60)} minutes ago` : s < 172800 ? `${Math.round(s / 3600)} hours ago` : `${Math.round(s / 86400)} days ago`);
const chip = (c) => h('i', { class: 'chip', style: `background:${c}` });
const item = (cls, a, b, v) => h('div', { class: `item${cls}` }, h('div', {}, h('b', {}, a), b ? h('small', {}, b) : null), h('div', { class: 'v' }, v));
const sub = (t) => h('h2', { style: 'margin-top:24px' }, t);
const stat = (v, t) => h('div', {}, h('b', {}, v), h('span', {}, t));

Object.assign(Menus.prototype, {
  // ---------- the season ----------
  async season() {
    const G = this.g, C = G.career;
    this.page('Season', h('p', {}, 'Looking at the standings'), h('p', { class: 'note', role: 'alert' }));
    const el = this.el.firstElementChild, d = await this.ask(null, () => G.net.call('season', { p_token: G.net.me ? G.net.me.token : null }));
    if (!d || !el.isConnected) return;
    const me = d.me, best = (me && me.best) || {};
    this.page(`${monthOf(d.id)} season`,
      h('p', {}, `${togo(d.ends)}. Your best nine on every course counts, and harder courses pay more.`), h('p', { class: 'note', role: 'alert' }),
      me ? h('div', { class: 'trio' }, stat(num(me.pts), 'Points'), stat(nth(me.pos), `Of ${d.players}`), stat(String(me.marks), me.marks === 1 ? 'Season record' : 'Season records'))
        : G.net.me ? h('button', { class: 'btn go wide', onclick: () => this.play() }, 'Play your first nine') : h('button', { class: 'btn go wide', onclick: () => this.login(() => this.season(), 'So your rounds count for the season.') }, 'Log in to join the race'),
      sub('Standings'), d.top.some((q) => !q.mine) ? h('p', {}, 'Tap a name to look in their locker.') : null, d.top.length ? d.top.map((q) => door(item(q.mine ? ' mine' : '', `${q.pos}. ${q.name}`, q.crew ? [chip(q.c1), q.crew] : null, num(q.pts)), !q.mine && (() => this.knock(q.name, () => this.season())))) : h('p', {}, 'Nobody has posted a score this month. First one in leads.'),
      sub('Crews'), d.crews.length ? d.crews.map((q) => item(q.mine ? ' mine' : '', [chip(q.c1), `${q.pos}. ${q.name}`], null, num(q.pts))) : h('p', {}, 'No crew has scored yet.'), h('button', { class: 'btn wide', style: 'margin-top:12px', onclick: () => this.clan() }, C.d.crew ? `Go to ${C.d.crew.name}` : 'Start or join a crew'),
      sub('Your courses'), COURSES.filter((c) => C.isOpen(c)).map((c) => h('button', { class: 'item', onclick: () => { G.sfx.tick(); G.go(c.id); } }, h('div', {}, h('b', {}, c.name), h('small', {}, best[c.id] ? `Your best this month is ${best[c.id].v}` : 'Not played this month')), h('div', { class: 'v' }, best[c.id] ? num(best[c.id].pts) : '0'))),
      sub('Prizes'), [['1st', '$1,000'], ['2nd', '$600'], ['3rd', '$300'], ['Top ten', '$150'], ['Everybody who plays', '$50'], ['Each player in the winning crew', '$500 more']].map(([a, b]) => item('', a, null, b)),
      h('p', { style: 'margin-top:12px' }, 'Each season record you hold adds 100 points. The board starts over on the 1st. All-time records never do.'),
      d.champs.length ? [sub('Champions'), d.champs.map((q) => item('', q.name || 'Nobody', q.crew ? `${monthOf(q.season)} ${q.season.slice(0, 4)}, crew: ${q.crew}` : `${monthOf(q.season)} ${q.season.slice(0, 4)}`, num(q.pts)))] : null);
  },

  // ---------- crews ----------
  clan(code) {
    this.need(() => this.clanIn(code), 'So your crew knows who you are.');
  },
  wearing_(v) {
    // the crew's colors, kept on the phone for the polo and the menu
    const C = this.g.career, was = JSON.stringify(C.d.crew), now = v && v.in ? { name: v.name, c1: v.c1, c2: v.c2 } : null;
    if (JSON.stringify(now) === was) return;
    C.d.crew = now;
    if (!now && C.g && C.wear.shirt === 'crew') delete C.wear.shirt;
    C.save();
    this.g.tryOn && this.g.tryOn();
  },
  async clanIn(code) {
    const G = this.g, act = (p_do, p_arg = null) => () => G.net.mine('crew', { p_do, p_arg });
    this.page('Your crew', h('p', {}, 'One moment'), h('p', { class: 'note', role: 'alert' }));
    const el = this.el.firstElementChild, v = await this.ask(null, act('get'));
    if (!v || !el.isConnected) return;
    this.wearing_(v);
    if (!v.none) {
      this.clanHome(v);
      if (code && code.toUpperCase() !== v.code) this.note('You already have a crew. Leave it first to join another.');
      return;
    }
    if (code) {
      const q = await this.ask(null, act('look', { code }));
      if (q && q.name) return void this.clanLook(q, code);
    }
    this.clanDoor();
  },
  clanDoor() {
    const G = this.g;
    let c1 = COLORS[2], c2 = COLORS[10];
    const box = h('input', { type: 'text', maxlength: 5, placeholder: 'Code', 'aria-label': 'Crew code', autocapitalize: 'characters', autocomplete: 'off', class: 'code' }), form = h('form', { class: 'form row', onsubmit: async (e) => { e.preventDefault(); const q = await this.ask(form.querySelector('button'), () => G.net.mine('crew', { p_do: 'look', p_arg: { code: box.value } })); if (q) this.clanLook(q, box.value); } }, box, h('button', { class: 'btn go', type: 'submit' }, 'Find it'));
    const name = h('input', { type: 'text', maxlength: 18, placeholder: 'Crew name', 'aria-label': 'Crew name', autocapitalize: 'words' }), flag = h('i', {}), title = h('h1', {}, 'New crew'), paint = () => (flag.style.background = `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)`), row = (label, get, set) => { const r = h('div', { class: 'sw' }), draw = () => r.replaceChildren(...COLORS.map((c, i) => h('button', { type: 'button', style: `background:${c}`, 'aria-label': `${label} ${i + 1}`, 'aria-pressed': String(get() === c), onclick: () => { set(c); G.sfx.tick(); paint(); draw(); } }))); draw(); return h('div', { class: 'opt' }, h('span', {}, label), r); };
    paint();
    name.addEventListener('input', () => (title.textContent = name.value.trim() || 'New crew'));
    this.page('Your crew', h('p', {}, 'Up to eight of you, one name, two colors. Your four best players score for the crew every month.'), h('p', { class: 'note', role: 'alert' }),
      h('h2', {}, 'Got a code?'), form, h('h2', { style: 'margin-top:24px' }, 'Start one'), h('div', { class: 'crewhead' }, flag, title), name, row('Main color', () => c1, (c) => (c1 = c)), row('Second color', () => c2, (c) => (c2 = c)),
      h('button', { class: 'btn go wide', style: 'margin-top:18px', onclick: async (e) => { const v = await this.ask(e.currentTarget, () => G.net.mine('crew', { p_do: 'new', p_arg: { name: name.value, c1, c2 } })); if (v) { G.sfx.applause(0.5); this.wearing_(v); this.clanHome(v); } } }, 'Start the crew'));
  },
  badge_(v) {
    return h('div', { class: 'crewhead' }, h('i', { style: `background:linear-gradient(135deg, ${v.c1} 50%, ${v.c2} 50%)` }), h('h1', {}, v.name));
  },
  clanLook(v, code) {
    const G = this.g, full = v.members.length >= 8;
    this.page('Join this crew?', this.badge_(v), h('p', {}, `${v.members.length} of 8. ${v.pos ? `${nth(v.pos)} this month with ${num(v.pts)} points.` : 'No points yet this month.'}`), h('p', { class: 'note', role: 'alert' }), v.members.map((q) => item('', q.name, q.boss ? 'Runs it' : null, num(q.pts))),
      h('button', { class: 'btn go wide', style: 'margin-top:18px', disabled: full || null, onclick: async (e) => { const n = await this.ask(e.currentTarget, () => G.net.mine('crew', { p_do: 'join', p_arg: { code } })); if (n) { G.sfx.applause(0.5); this.wearing_(n); this.clanHome(n); } } }, full ? 'This crew is full' : 'Join'), h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.clanDoor() }, 'Not this one'));
  },
  clanHome(v, sure = '') {
    const G = this.g, C = G.career, on = C.wear.shirt === 'crew', act = async (e, p_do, p_arg = null) => { const n = await this.ask(e && e.currentTarget, () => G.net.mine('crew', { p_do, p_arg })); if (!n) return; this.wearing_(n); if (n.none) this.clanDoor(); else this.clanHome(n); };
    this.page('Your crew', this.badge_(v), h('div', { class: 'trio' }, stat(num(v.pts), 'Points'), stat(v.pos ? nth(v.pos) : 'Unranked', 'This month'), stat(`${v.members.length}/8`, 'Players')), h('p', { class: 'note', role: 'alert' }),
      v.members.length < 8 ? h('div', { class: 'bigcode' }, h('b', {}, v.code), h('button', { class: 'btn', onclick: () => this.invite(`Join my crew ${v.name} on MUNI STAR. Code ${v.code}.`, `${HOME}?crew=${v.code}`) }, 'Send invite')) : null,
      h('button', { class: `btn wide${on ? '' : ' go'}`, onclick: () => { const w = C.g.wear || (C.g.wear = {}); if (on) delete w.shirt; else w.shirt = 'crew'; C.save(); G.sfx.tick(); G.tryOn(); this.clanHome(v); } }, on ? 'Take off the crew polo' : 'Wear the crew polo, on the house'),
      sub('Players'), v.members.map((q) => h('div', { class: `item${q.mine ? ' mine' : ''}` }, door(h('div', {}, h('b', {}, q.name), h('small', {}, [q.boss && 'Runs it', q.mine ? 'You' : seen(q.ago)].filter(Boolean).join(', '))), !q.mine && (() => this.knock(q.name, () => this.clanHome(v)))), h('div', { class: 'v' }, num(q.pts), v.boss && !q.mine ? h('button', { class: 'btn quiet', style: 'padding:0 0 0 14px', 'aria-label': `Remove ${q.name}`, onclick: (e) => { if (sure === q.name) act(e, 'kick', { name: q.name }); else this.clanHome(v, q.name); } }, sure === q.name ? 'Tap again' : 'Remove') : null))),
      h('p', { style: 'margin-top:12px' }, 'Your four best players count. Rounds count from the day you join.'),
      h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.season() }, 'Season standings'), h('button', { class: 'btn wide quiet', style: 'margin-top:6px', onclick: (e) => { if (sure === '/leave') act(e, 'leave'); else this.clanHome(v, '/leave'); } }, sure === '/leave' ? 'Tap again to leave the crew' : 'Leave the crew'));
  },

  // the month is over: pay out, once
  async payday(el) {
    const G = this.g, C = G.career, s = C.d.season;
    if (!G.net.me || !s || C.d.paid === `${G.net.me.name}:${s.id}`) return;
    let d;
    try {
      d = await G.net.mine('season', { p_do: 'claim' });
    } catch (e) {
      return;
    }
    if (d.err === 'login') return;
    C.d.paid = `${G.net.me.name}:${s.id}`;
    if (!d.won) return void C.save();
    const got = C.earn(d.won);
    if (!el.isConnected) return;
    G.sfx.win();
    const cash = el.querySelector('.who > b');
    if (cash) cash.textContent = `$${C.g.money}`;
    el.prepend(h('div', { class: 'due', role: 'status' }, h('b', {}, `${monthOf(d.season)}: you finished ${nth(d.pos)}`), h('p', {}, `${num(d.pts)} points. The season pays you $${num(got)}${d.crew ? ', with your share for the winning crew' : ''}.`), h('div', { class: 'cols', style: 'margin-top:12px' }, h('button', { class: 'btn', onclick: () => this.season() }, 'New season'), h('button', { class: 'btn', onclick: (e) => e.currentTarget.closest('.due').remove() }, 'Nice'))));
  },
});
