// The horn. Lightning somewhere past the ninth, everybody in, and there you all are under the porch roof with nothing to do.
// Somebody has cards. Nobody has ever left a rain delay with the same money they went in with.
import { Menus, h } from './ui.js';
import { localsOf, TALK } from './locals.js';
import { short } from './crew.js';
import { courseInfo } from './course.js';

const HANDS = 4, SUITS = ['\u2660', '\u2665', '\u2666', '\u2663'], NAMES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], pick = (L) => L[Math.floor(Math.random() * L.length)];
const RADAR = ['The radar says twenty minutes. It said that ten minutes ago.', 'It is really coming down now.', 'Somebody is holding a nine iron. Everybody yells at once.', 'Getting lighter over there. Or that is a headlight.'];
const worth = (L) => { let v = L.reduce((a, c) => a + Math.min(10, (c % 13) + 1), 0); if (v < 12 && L.some((c) => c % 13 === 0)) v += 10; return v; };
export { worth };
const card = (c, down) => {
  if (down) return h('i', { class: 'pc down', 'aria-label': 'A card, face down' });
  const s = Math.floor(c / 13), n = NAMES[c % 13];
  return h('i', { class: `pc${s === 1 || s === 2 ? ' red' : ''}`, 'aria-label': `${n} of ${['spades', 'hearts', 'diamonds', 'clubs'][s]}` }, h('b', {}, n), h('span', {}, SUITS[s]));
};

export const Delay = {
  // which hole it catches you on, if it does. Only when it is raining, and only among people with time to kill
  stormOn(r) {
    if (r && this.sky.r && !r.cup && !r.league && ['casual', 'match', 'skins', 'open'].includes(r.mode) && !(this.crew && !this.crew.concede) && this.course.id !== 'moon' && r.horn === undefined) r.horn = Math.random() < 0.5 ? 2 + Math.floor(Math.random() * 5) : 0;
  },
  // true if everybody has to go in first
  hornDue() {
    const r = this.round;
    if (!r || !r.horn || r.i + 1 !== r.horn || r.dry) return false;
    r.dry = 1;
    this.hud(false);
    this.state = 'card';
    this.pose = 'idle';
    this.world.flash = 1;
    this.sfx.thunder();
    setTimeout(() => this.sfx.horn('fog'), 700);
    setTimeout(() => this.round === r && this.menus.porch(), 900);
    return true;
  },
  allClear() {
    const r = this.round;
    this.menus.clear();
    this.sfx.horn('fog');
    this.hud(true);
    this.career.save();
    this.state = 'holed';
    this.after();
    setTimeout(() => this.round === r && this.tell('That is the all clear. Shake the water out of your grips.', 3600, () => ['walk', 'drive'].includes(this.state)), 3000);
  },
};

Object.assign(Menus.prototype, {
  // under the roof
  porch() {
    const G = this.g, C = G.career, id = G.course.id, k = courseInfo(id).k, pool = G.crew && G.crew.P && G.crew.P[0].w ? [G.crew.P[0].w] : localsOf(id), w = pick(pool), who = short(w.name), ante = Math.max(5, Math.round((5 * k) / 5) * 5);
    let n = 0, D, me, them, open = false, won = 0;
    G.sfx.people(id);
    const box = h('div', { class: 'table' }), say = h('p', { class: 'porch', role: 'status' }), acts = h('div', { class: 'stack' }), wallet = h('b', {});
    const cash = () => { wallet.textContent = `$${C.g.money.toLocaleString('en-US')}`; };
    const row = (t, L, hide) => h('div', { class: 'hand' }, h('small', {}, t, L.length && !hide ? h('b', {}, String(worth(L))) : null), h('div', {}, L.map((c, i) => card(c, hide && i === 1))));
    const draw = () => box.replaceChildren(row(who, them, !open), row('You', me));
    const leave = (t) => h('button', { class: 'btn wide', onclick: () => { G.sfx.tick(); if (won) C.know(id, 0.5); G.allClear(); } }, t);
    const deal = () => {
      if (C.g.money < ante) {
        say.textContent = `You are out of money. ${who} deals you in for matchsticks, then thinks better of it.`;
        acts.replaceChildren(leave('Wait for the horn'));
        return;
      }
      C.g.money -= ante;
      cash();
      D = Array.from({ length: 52 }, (_, i) => i).sort(() => Math.random() - 0.5);
      me = [D.pop(), D.pop()];
      them = [D.pop(), D.pop()];
      open = false;
      n++;
      draw();
      G.sfx.play('clack', 0.3);
      say.textContent = n === 1 ? `${who} has cards. Twenty one, $${ante} a hand.` : RADAR[(n - 2) % RADAR.length];
      if (worth(me) === 21) return done();
      acts.replaceChildren(h('div', { class: 'cols' }, h('button', { class: 'btn go', onclick: () => { G.sfx.tick(); me.push(D.pop()); draw(); G.sfx.play('clack', 0.3); if (worth(me) > 20) done(); } }, 'Hit me'), h('button', { class: 'btn', onclick: () => { G.sfx.tick(); done(); } }, 'I am good')));
    };
    const done = () => {
      const a = worth(me), nat = a === 21 && me.length === 2;
      open = true;
      if (a < 22 && !nat) while (worth(them) < 17) them.push(D.pop());
      const b = worth(them), tie = a === b && a < 22 && !(nat && them.length > 2), win = !tie && a < 22 && (b > 21 || a > b || nat);
      const pay = win ? (nat ? Math.round(ante * 2.5) : ante * 2) : tie ? ante : 0;
      C.g.money += pay;
      C.save();
      won += win ? 1 : 0;
      draw();
      cash();
      if (win) G.sfx.cash();
      if (!tie && !G.sfx.talking) G.sfx.local(w.id, win ? 'lose' : 'win', 1);
      say.textContent = tie ? 'Nobody wins. The rain does.' : win ? `${nat ? 'Twenty one, right off the deck. ' : ''}You win $${pay - ante}. ${who}: ${TALK[w.id].lose}` : `${a > 21 ? `${a}. Too many. ` : ''}${who}: ${TALK[w.id].win}`;
      acts.replaceChildren(...(n < HANDS ? [h('button', { class: 'btn go wide', onclick: () => { G.sfx.tick(); deal(); } }, 'Deal again'), leave('Just watch the rain')] : [h('p', { class: 'tip' }, 'It is letting up.'), leave('Back out there')]));
    };
    cash();
    me = [];
    them = [];
    this.put(h('div', { class: 'sheet mk deal' }, h('div', { class: 'wallet' }, h('h2', {}, 'Lightning delay'), wallet), say, box, acts));
    say.textContent = `Everybody in. ${who} is already under the porch roof, shuffling.`;
    acts.replaceChildren(h('button', { class: 'btn go wide', onclick: () => { G.sfx.tick(); deal(); } }, `Deal me in, $${ante} a hand`), leave('Just watch the rain'));
  },
});
