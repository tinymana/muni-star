// The online side of the clubhouse: log in, friends, tournaments. Added on to Menus.
import { LIVE } from './league.js';
import { h, $, Menus, toPar } from './ui.js';
import { COURSES, courseInfo } from './course.js';
import { Offline, Closed, SAY, HOME } from './net.js';
import { MODES } from './live.js';
import { skyName } from './sky.js';
import { strokes } from './bets.js';
import { shown, hcpAt } from './history.js';
import { markOf } from './ball.js';
import { Pup } from './pup.js';
const skyOf = (v) => { const k = v.setup && v.setup.sky; return v.course !== 'moon' && k && (k[0] || k[1]) ? skyName({ n: k[0], r: k[1] }) : ''; };

const sum = (a) => a.reduce((x, y) => x + y, 0);
const go = (t, fn, cls = '') => h('button', { class: `btn ${cls}`, onclick: fn }, t);
const when = (iso) => new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const left = (iso) => {
  const m = Math.round((new Date(iso) - Date.now()) / 60000);
  return m <= 0 ? 'finished' : m < 90 ? `${m} min left` : m < 2880 ? `${Math.round(m / 60)} hours left` : `${Math.round(m / 1440)} days left`;
};

Object.assign(Menus.prototype, {
  // run something that needs the internet, and say plainly when it does not work
  async ask(btn, fn) {
    const t = btn && btn.textContent;
    if (btn) [btn.disabled, btn.textContent] = [true, 'One moment'];
    this.note('');
    try {
      const d = await fn();
      if (d && d.err) {
        if (d.err === 'login') return void this.login(() => this.home());
        this.note(d.err === 'wrong' ? `Wrong PIN. ${d.left} ${d.left === 1 ? 'try' : 'tries'} left.` : d.err === 'locked' ? `Too many wrong PINs. Try again in ${d.mins} ${d.mins === 1 ? 'minute' : 'minutes'}.` : SAY[d.err] || SAY.bad);
        return null;
      }
      return d;
    } catch (e) {
      console.error(e);
      this.note(e instanceof Closed ? 'Online play is not switched on yet. Check back soon.' : e instanceof Offline ? (location.href.startsWith(HOME) ? 'No connection. Check your signal and try again.' : `Online play works at ${HOME.replace(/^https?:\/\//, '').replace(/\/$/, '')}`) : SAY.bad);
      return null;
    } finally {
      if (btn && btn.isConnected) [btn.disabled, btn.textContent] = [false, t];
    }
  },
  note(t) {
    const e = this.el.querySelector('.note');
    if (e) e.textContent = t;
  },

  // ---------- name and PIN ----------
  login(next, why) {
    const G = this.g;
    let fresh = !G.net.seen;
    const name = h('input', { type: 'text', maxlength: 16, placeholder: 'Name', 'aria-label': 'Name', autocomplete: 'username', autocapitalize: 'words' }), pin = h('input', { type: 'password', inputmode: 'numeric', maxlength: 8, placeholder: 'PIN, 4 numbers or more', 'aria-label': 'PIN', autocomplete: 'off' });
    const btn = h('button', { class: 'btn go wide', type: 'submit' }), tip = h('p', { class: 'tip' }), flip = h('div', { class: 'tabs two' });
    const draw = () => {
      btn.textContent = fresh ? 'Create it' : 'Log in';
      tip.textContent = fresh ? 'Pick a PIN you do not use anywhere else. There is no email, so nobody can look it up for you if you forget it.' : '';
      flip.replaceChildren(...[[true, 'I am new'], [false, 'I have a name']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(fresh === v), onclick: () => { fresh = v; draw(); } }, t)));
    };
    const send = async (e) => {
      e.preventDefault();
      const d = await this.ask(btn, () => G.net.enter(fresh, name.value, pin.value));
      if (!d) return;
      pin.value = '';
      const s = await this.ask(null, () => G.net.sync((a, b) => this.which(a, b)));
      G.sfx.applause(0.3);
      if (s) G.lobby();
      next();
    };
    this.page('Log in', h('p', {}, why || 'Your golfer, money and cart follow you to any phone, and your friends can find you.'), flip, h('form', { class: 'form', onsubmit: send }, name, pin, tip, h('p', { class: 'note', role: 'alert' }), btn));
    draw();
  },
  // after your first nine, and once in a while after that: this golfer only lives on this phone
  leave(next) {
    const G = this.g, C = G.career, n = C.d.nine || 0;
    if (G.net.me || !C.d.world || C.d.asked === n || !(n === 1 || n === 4 || n % 10 === 0)) return next();
    C.d.asked = n;
    C.save();
    const g = C.g, H = C.handicap, has = [`$${g.money.toLocaleString('en-US')}`, `${C.level} level${C.level === 1 ? '' : 's'}`, H !== null && `${/^(8|11|18)/.test(shown(H)) ? 'an' : 'a'} ${shown(H)} handicap`].filter(Boolean);
    this.put(h('div', { class: 'full' }, h('div', { class: 'in' }, h('h1', {}, `Keep ${g.name}`), h('p', {}, `${g.name} has ${has.slice(0, -1).join(', ')} and ${has.at(-1)}, and all of it lives in this browser. Clear it, or change phones, and your golfer is gone.`), h('p', {}, 'A name and a PIN saves everything after every shot. It also puts your name on the record boards. No email.'),
      go('Save my golfer', () => this.login(next, 'Pick a name and a PIN. Your golfer comes with you to any phone.'), 'go wide'), h('button', { class: 'btn wide', style: 'margin-top:10px', 'data-back': true, onclick: next }, 'Not now'))));
  },
  // this phone and the account each have a golfer
  which(a, b) {
    return new Promise((ok) => {
      const card = (g, t, v) => h('button', { class: 'item', onclick: () => ok(v) }, h('div', {}, h('b', {}, g.name), h('small', {}, `${t}. $${g.money}, ${g.rounds} round${g.rounds === 1 ? '' : 's'}`)), h('div', { class: 'v' }, 'Keep'));
      this.put(h('div', { class: 'full' }, h('div', { class: 'in' }, h('h1', {}, 'Which golfer?'), h('p', {}, 'You only get one. The other one retires for good.'), card(b, 'Saved to your name', true), card(a, 'On this phone', false))));
    });
  },
  need(next, why) {
    if (this.g.net.me) next();
    else this.login(next, why);
  },
  me() {
    const G = this.g;
    this.page(G.net.me.name, h('p', {}, 'Your golfer saves to your name after every shot.'), h('p', { class: 'note', role: 'alert' }), go('Log out of this phone', async () => { await G.net.leave(); this.home(); }, 'wide'));
  },

  // ---------- friends ----------
  friends(code) {
    this.need(() => this.crewDoor(code), 'So your friends know who they are playing with.');
  },
  kit() {
    const C = this.g.career;
    return { look: C.look, ball: C.skin[0], cart: { ...(C.g.cart ? C.g.cart.on : {}) }, hcp: C.handicap, net: C.d.strokes === 0 ? 0 : 1, mark: markOf(C.g), mk: this.g.markerOf(), dg: Pup.card(C.d.dog) };
  },
  async crewDoor(code = '') {
    const G = this.g;
    let mode = 'stroke', course = G.course.id;
    const sky = { ...G.sky }, skies = h('div', {}), dress = () => skies.replaceChildren(...(course === 'moon' ? [] : [this.skyPick(sky, () => {})]));
    const box = h('input', { type: 'text', maxlength: 5, placeholder: 'Code', 'aria-label': 'Game code', autocapitalize: 'characters', autocomplete: 'off', value: code, class: 'code' });
    const join = async (e) => {
      e && e.preventDefault();
      const v = await this.ask(form.querySelector('button'), () => G.net.mine('group_join', { p_code: box.value, p_kit: this.kit() }));
      if (v) this.seat(v);
    };
    const form = h('form', { class: 'form row', onsubmit: join }, box, h('button', { class: 'btn go', type: 'submit' }, 'Join'));
    const modes = h('div', { class: 'picks' }), draw = () => modes.replaceChildren(...Object.entries(MODES).map(([k, [t, d]]) => h('button', { type: 'button', 'aria-pressed': String(mode === k), onclick: () => { mode = k; draw(); } }, h('b', {}, t), h('small', {}, d))));
    const sel = h('select', { 'aria-label': 'Course', onchange: (e) => { course = e.target.value; dress(); } }, COURSES.filter((c) => G.career.isOpen(c)).map((c) => h('option', { value: c.id, selected: c.id === course || null }, `${c.name}, ${c.tier.toLowerCase()}`)));
    const make = h('button', { class: 'btn go wide', onclick: async (e) => { const v = await this.ask(e.currentTarget, () => G.net.mine('group_new', { p_course: course, p_mode: mode, p_setup: G.day(sky, course), p_kit: this.kit() })); if (v) this.seat(v); } }, 'Start a game');
    const hc = h('div', {}), dots = () => hc.replaceChildren(h('div', { class: 'tabs two' }, [[1, 'Use handicaps'], [0, 'Straight up']].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String((G.career.d.strokes !== 0) === !!v), onclick: () => { G.career.d.strokes = v; G.career.save(); G.sfx.tick(); dots(); } }, t))));
    dots();
    draw();
    dress();
    this.page('Play with friends', h('p', { class: 'note', role: 'alert' }), h('h2', {}, 'Got a code?'), form, h('h2', { style: 'margin-top:22px' }, 'Start one'), sel, skies, modes, hc, make,
      h('h2', { style: 'margin-top:22px' }, 'Or just hang out'), h('button', { class: 'btn wide', onclick: async () => { await this.invite(`I am on the practice green at ${courseInfo(course).name}. Come putt me for a dollar.`, `${HOME}?green=${course}`); G.meetAt(course); } }, 'Meet on the practice green'));
    if (code) join();
    else {
      const v = await G.net.mine('group_mine').catch(() => null);
      if (v && v.code && this.el.contains(form)) form.before(go(v.state === 'play' ? 'Back to your game' : 'Back to your table', () => (v.state === 'play' ? this.rejoin(v.code) : this.seat(v)), 'go wide'));
    }
  },
  async rejoin(code) {
    const v = await this.ask(null, () => this.g.net.mine('group_join', { p_code: code, p_kit: this.kit() }));
    if (v) this.seat(v);
  },
  // waiting for everyone to sit down
  seat(v) {
    const G = this.g;
    clearTimeout(this.seatT);
    if (v.state === 'play') return void G.joinLive(v);
    if (v.state === 'done') return void this.friends();
    const host = v.me === v.host, act = (p_do, p_arg = null) => async (e) => { const n = await this.ask(e && e.currentTarget, () => G.net.mine('group', { p_code: v.code, p_do, p_arg })); if (n && n.code) this.seat(n); };
    const link = `${HOME}?g=${v.code}`, two = v.mode === 'teams';
    const row = (p) => h('div', { class: `item${p.seat === v.me ? ' mine' : ''}` }, h('div', {}, h('b', {}, p.name), h('small', {}, [p.seat === v.host && 'Host', two && `Side ${p.team ? 'B' : 'A'}`, p.ago > 20 && 'looking away'].filter(Boolean).join(', ') || 'Ready')), two && p.seat === v.me ? go('Switch sides', act('team')) : h('div', { class: 'v' }, ''));
    this.put(h('div', { class: 'full' }, h('div', { class: 'in' }, h('h1', {}, courseInfo(v.course).name), skyOf(v) ? h('p', {}, `${skyOf(v)}.`) : null, h('div', { class: 'bigcode' }, h('b', {}, v.code), go('Send invite', () => this.invite(`Play ${courseInfo(v.course).name} with me on MUNI STAR. Code ${v.code}.`, link))),
      host ? h('div', { class: 'tabs four' }, Object.entries(MODES).map(([k, [t]]) => h('button', { 'aria-pressed': String(v.mode === k), onclick: act('mode', k) }, t))) : h('h2', {}, MODES[v.mode][0]), h('p', {}, MODES[v.mode][1]), this.dotLine(v),
      v.players.map(row), Array.from({ length: 4 - v.players.length }, () => h('div', { class: 'item shut' }, h('div', {}, h('b', {}, 'Open seat')))),
      h('p', { class: 'note', role: 'alert' }), host ? h('button', { class: 'btn go wide', disabled: v.players.length < 2 || null, onclick: act('start') }, v.players.length < 2 ? 'Waiting for a friend' : 'Tee off') : h('p', {}, `${(v.players.find((p) => p.seat === v.host) || {}).name} starts the game.`),
      h('button', { class: 'btn wide', style: 'margin-top:10px', 'data-back': true, onclick: () => { clearTimeout(this.seatT); G.net.mine('group', { p_code: v.code, p_do: 'leave' }).catch(() => {}); this.home(); } }, 'Leave'))));
    const mark = this.el.firstChild, look = async () => {
      if (this.el.firstChild !== mark) return;
      const n = await G.net.mine('group', { p_code: v.code }).catch(() => null);
      if (this.el.firstChild !== mark) return;
      if (n && n.err === 'code') { this.friends(); return void setTimeout(() => this.note('The host closed that game.'), 50); }
      const key = (q) => JSON.stringify([q.state, q.mode, q.players.map((p) => [p.name, p.team, p.ago > 20])]);
      if (n && n.code && key(n) !== key(v)) return void this.seat(n);
      this.seatT = setTimeout(look, 2000);
    };
    this.seatT = setTimeout(look, 2000);
  },
  // who gets what, from the handicaps everybody brought with them. The host decides whether they count
  dotLine(v) {
    const host = v.players.find((p) => p.seat === v.host), k = (p) => p.kit || {};
    if (v.mode === 'scramble' || !host || !k(host).net) return null;
    const H = v.players.map((p) => hcpAt(k(p).hcp, v.course)), d = strokes(H, v.course), L = d ? v.players.map((p, i) => [p.name, sum(d[i])]).filter((q) => q[1]) : [];
    return h('p', { class: 'tip' }, L.length ? `Handicaps are on. ${L.map(([n, s]) => `${n} gets ${s}`).join(', ')}.` : 'Handicaps are on, and nobody needs any strokes.');
  },
  async invite(text, url) {
    try {
      if (navigator.share) return void (await navigator.share({ text, url }));
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      this.note('Copied. Paste it to your friends.');
    } catch (e) {
      this.note(url);
    }
  },
  teamCard(o) {
    const G = this.g;
    this.put(h('div', { class: 'full' }, h('div', { class: 'in' }, h('h1', {}, o.head), h('p', {}, o.text), this.sheetOf(o.pars, [['Team', o.me, 'me']]), this.climbed(o.up), h('p', {}, `With ${o.who.slice(1).join(', ')}.`), go('Play with friends again', () => { G.lobby(); this.friends(); }, 'go wide'), h('button', { class: 'btn wide', style: 'margin-top:10px', 'data-back': true, onclick: () => this.home() }, 'Clubhouse'))));
  },

  // ---------- tournaments ----------
  cups(code) {
    this.need(() => this.cupList(code), 'So your score goes up under your own name.');
  },
  async cupList(code = '') {
    const G = this.g, box = h('input', { type: 'text', maxlength: 5, placeholder: 'Code', 'aria-label': 'Tournament code', autocapitalize: 'characters', autocomplete: 'off', value: code, class: 'code' }), list = h('div', {}, h('p', {}, 'Looking for your tournaments'));
    const join = async (e) => { e && e.preventDefault(); const v = await this.ask(form.querySelector('button'), () => G.net.mine('cup', { p_code: box.value, p_do: 'join' })); if (v) this.cup(v); };
    const form = h('form', { class: 'form row', onsubmit: join }, box, h('button', { class: 'btn go', type: 'submit' }, 'Join'));
    this.page('Tournaments', h('p', {}, 'Up to sixteen players, one round each, play it any time before the deadline.'), h('p', { class: 'note', role: 'alert' }), form, go('Host a tournament', () => this.cupNew(), 'wide'), h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => { G.sfx.tick(); this.league(); } }, 'League night, every Wednesday'), h('h2', { style: 'margin-top:22px' }, 'Yours'), list);
    if (code) return void join();
    const d = await this.ask(null, () => G.net.mine('cups'));
    list.replaceChildren(...(d && d.cups && d.cups.length ? d.cups.map((c) => h('button', { class: `item${c.over ? ' done' : ''}`, onclick: () => this.cup(c) }, h('div', {}, h('b', {}, c.name), h('small', {}, `${courseInfo(c.course).name}, ${c.field.length} in, ${left(c.ends)}`), !c.over && c.me && !c.me.done ? h('small', { class: 'next' }, c.me.started ? `You are through ${c.me.card.length}` : 'You have not played yet') : null), h('div', { class: 'v' }, c.me && c.me.done ? String(sum(c.me.card)) : ''))) : [h('p', {}, d ? 'None yet. Host one, or ask a friend for a code.' : '')]));
  },
  cupNew() {
    const G = this.g, sunday = () => { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); d.setHours(23, 59, 0, 0); if (d - Date.now() < 36e5) d.setDate(d.getDate() + 7); return d; }, days = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(23, 59, 0, 0); return d; };
    const E = [['Tonight', days(0)], ['Sunday night', sunday()], ['Three days', days(3)], ['A week', days(7)]].filter(([, d]) => d - Date.now() > 36e5);
    let ends = E[0][1], course = G.course.id;
    const sky = { ...G.sky }, skies = h('div', {}), dress = () => skies.replaceChildren(...(course === 'moon' ? [] : [this.skyPick(sky, () => {})]));
    const name = h('input', { type: 'text', maxlength: 28, value: `${G.net.me.name} Invitational`.slice(0, 28), 'aria-label': 'Tournament name' }), tabs = h('div', { class: 'tabs four' }), say = h('p', {}), purse = h('p', {});
    const draw = () => { tabs.replaceChildren(...E.map(([t, d]) => h('button', { 'aria-pressed': String(d === ends), onclick: () => { ends = d; draw(); } }, t))); say.textContent = `Closes ${when(ends)}.`; purse.textContent = `Every finisher adds $${100 * courseInfo(course).k} to the purse, on the house. The top three split it.`; };
    const sel = h('select', { 'aria-label': 'Course', onchange: (e) => { course = e.target.value; draw(); dress(); } }, COURSES.filter((c) => G.career.isOpen(c)).map((c) => h('option', { value: c.id, selected: c.id === course || null }, `${c.name}, ${c.tier.toLowerCase()}`)));
    draw();
    dress();
    this.page('Host a tournament', h('div', { class: 'form' }, name, sel), skies, h('h2', { style: 'margin-top:18px' }, 'Deadline'), tabs, say, h('p', {}, 'Everybody gets the same flags and the same wind, and one try.'), purse, h('p', { class: 'note', role: 'alert' }), h('button', { class: 'btn go wide', onclick: async (e) => { const v = await this.ask(e.currentTarget, () => G.net.mine('cup_new', { p_name: name.value, p_course: course, p_setup: G.day(sky, course), p_purse: 100 * courseInfo(course).k, p_ends: ends.toISOString() })); if (v) this.cup(v); } }, 'Create it'));
  },
  async cup(v) {
    const G = this.g, C = G.career, info = courseInfo(v.course), par = 36, me = v.me, live = !v.over && me && !me.done, saved = C.d.cups[v.code], paid = new Date(v.ends).getTime() + 36e5;
    const open = v.field.filter((p) => p.started && !p.done).sort((a, b) => sum(a.card) - 4 * a.thru - (sum(b.card) - 4 * b.thru)), rows = [...v.field.filter((p) => p.done), ...open, ...v.field.filter((p) => !p.started)];
    const line = (p) => h('div', { class: `item${p.you ? ' mine' : ''}${p.started ? '' : ' shut'}` }, h('div', {}, h('b', {}, `${p.done ? `${p.pos}. ` : ''}${p.name}`), h('small', {}, p.done ? `Shot ${sum(p.card)}` : p.started ? (v.over ? 'Did not finish' : `Through ${p.thru}`) : v.over ? 'Did not play' : 'Yet to play')), h('div', { class: 'v' }, p.done ? toPar(sum(p.card) - par) : ''));
    const play = async (e) => {
      if (saved) return void G.resume(saved);
      if (me.started && me.card.length) return void this.note('This round is on your other phone. Finish it there, or open the game there once so it saves.');
      const n = me.started ? v : await this.ask(e.currentTarget, () => G.net.mine('cup', { p_code: v.code, p_do: 'start' }));
      if (!n) return;
      await G.ride(v.course);
      G.startRound('cup', { setup: v.setup, round: { cup: v.code } });
      G.keep();
    };
    this.page(v.name, h('p', {}, `${info.name}. ${skyOf(v) ? `${skyOf(v)}. ` : ''}${v.over ? 'Finished' : 'Closes'} ${when(v.ends)}.`),
      h('div', { class: 'bigcode' }, h('b', {}, v.code), v.over ? null : go('Send invite', () => this.invite(`${v.name}: nine holes at ${info.name} on MUNI STAR, by ${when(v.ends)}. Code ${v.code}.`, `${HOME}?cup=${v.code}`))),
      h('p', { class: 'note', role: 'alert' }), live ? h('button', { class: 'btn go wide', onclick: play }, saved ? `Back to hole ${saved.r.i + 1}` : 'Play your round') : null, live && !saved && !me.started ? h('p', { class: 'tip' }, 'One try. Your card goes up hole by hole.') : null,
      h('h2', { style: 'margin-top:18px' }, 'Leaderboard'), rows.map(line), h('button', { class: 'btn wide', style: 'margin-top:16px', onclick: () => this.cups() }, 'All tournaments'));
    if (me && me.done && !me.paid && Date.now() >= paid) {
      const n = await this.ask(null, () => G.net.mine('cup', { p_code: v.code, p_do: 'claim' }));
      if (n && n.won) {
        const got = C.earn(n.won);
        G.sfx.win();
        this.note(`You finished ${['', '1st', '2nd', '3rd'][me.pos] || `${me.pos}th`} and won $${got}.`);
      }
    } else if (v.over && me && me.done && !me.paid) this.note('Prizes go out an hour after the deadline, once everyone on the course is in.');
  },
  async cupBoard(code) {
    const v = await this.ask(null, () => this.g.net.mine('cup', { p_code: code }));
    if (v) this.cup(v);
    else if (!this.el.querySelector('.note')) this.cups();
  },

  // somebody sent you a link
  door() {
    const q = new URLSearchParams(location.search), g = q.get('g'), cup = q.get('cup'), crew = q.get('crew'), ghost = q.get('ghost'), green = q.get('green'), league = LIVE && q.get('league');
    if (!g && !cup && !crew && !ghost && !green && !league) return false;
    history.replaceState(null, '', location.pathname);
    if (g) this.friends(g.slice(0, 5));
    else if (cup) this.cups(cup.slice(0, 5));
    else if (ghost) this.ghostDoor(ghost.slice(0, 16), COURSES.some((c) => c.id === q.get('at')) ? q.get('at') : 'mulligan');
    else if (league) this.league();
    else if (green) {
      const c = COURSES.find((q) => q.id === green) || COURSES[0];
      if (this.g.career.isOpen(c)) this.g.meetAt(c.id);
      else this.page('Practice green', h('p', {}, `Somebody is waiting for you on the practice green at ${c.name}, but that course is not open to you yet.`));
    } else this.clan(crew.slice(0, 5));
    return true;
  },
});
export { $ };
