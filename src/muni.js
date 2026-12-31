// Saving the muni, out on the course and in the clubhouse. The story itself is in cause.js and what it looks like is in works.js.
import { Menus, h, $ } from './ui.js';
import { CHAPTERS, NAMES, REPAIRS, RAISE, CHIP, COUNCIL, QUIPS, WORKS, gradeOf, stageOf } from './cause.js';
import { Works } from './works.js';
import { chipOf } from './locals.js';
import { LITE } from './util.js';

const usd = (n) => `$${Math.round(n || 0).toLocaleString('en-US')}`, CALLS = { 1: 'c1', 2: 'c2', 3: 'c3', 4: 'c4', 6: 'c6' };

// send what you owe the pot, and find out what everybody else has done. Works without a connection, it just does not travel
export async function pour(G) {
  const C = G.career, M = C.muni, me = G.net.me;
  if (G.pouring) return null;
  G.pouring = true;
  try {
    const owed = me ? Math.round(M.owed || 0) : 0, d = await G.net.call('fund', { p_token: me ? me.token : null, p_gift: owed }, { tries: 1 });
    if (!d || d.err || !Number.isFinite(d.total)) return null;
    M.total = d.total;
    M.owed = Math.max(0, (M.owed || 0) - (d.took || 0));
    C.save();
    G.fixUp();
    return d;
  } catch (e) {
    return null;
  } finally {
    G.pouring = false;
  }
}

export const Muni = {
  // the sign and everything the pot has bought, on whatever course this is
  fixUp() {
    const C = this.career, M = C.muni, W = this.world;
    if (!W || !W.scene || !this.course) return;
    if (!this.works || this.works.w !== W) {
      this.works = new Works(W, this.course, !!this.moon);
      this.works.boom = (q) => this.sfx.boom(Math.hypot(q.x - this.cam.position.x, q.z - this.cam.position.z, q.y - this.cam.position.y));
    }
    this.works.sign(M.ch, { by: M.by, n: C.names });
    if (!LITE) this.works.build(stageOf(C.pot));
  },
  fireworks(x, z, n) {
    if (this.works && stageOf(this.career.pot) > 4) this.works.fire(x, z, n);
  },
};

export class Story {
  constructor(G) {
    this.G = G;
    this.t = 0;
    const M = G.career.muni;
    if (M.ch < 6 || M.heard < 6) G.sfx.sheet('chip');
    G.fixUp();
    pour(G);
  }
  get M() {
    return this.G.career.muni;
  }
  dispose() {
    if (this.open) this.close();
  }
  close() {
    this.open = false;
    this.G.unchat();
  }
  // anything to do right where you are standing
  prompt(p) {
    const G = this.G, C = G.career, M = this.M, B = G.works && G.works.board;
    if (this.open) return null;
    if (M.ch === 0 && B && Math.hypot(p.x - B.position.x, p.z - B.position.z) < 4.8) return ['Read the sign', () => this.read()];
    const H = G.host && G.host.mate;
    if (M.ch === 1 && H && H.live && H.man.root.visible && Math.hypot(p.x - H.x, p.z - H.z) < 4.2) {
      const id = G.course.id === 'mulligan' ? 'walt' : H.name;
      if (!M.sig[id]) return ['Get a signature', () => this.sign(id, H.name, H)];
    }
    return null;
  }
  read() {
    const G = this.G;
    const B = G.works.board.position;
    this.open = true;
    G.me.yaw = G.camYaw = Math.atan2(B.x - G.me.x, B.z - G.me.z);
    G.say('');
    G.unchat();
    G.chat('City notice', 'All six courses go to Pemberton Pines for 212 luxury units. The council votes soon. Comments are welcome. They will not be read.', [['Not while I am here', () => {
      this.close();
      G.career.begin();
      G.fixUp();
      G.sfx.mend('tamp');
      G.man.mood = 0.9;
      setTimeout(() => (G.man.mood = undefined), 5000);
      G.say('You give the man on the sign a mustache. It is a start.', 3600);
      this.quiet = this.t + 6;
    }, 'yes'], ['Walk away', () => this.close()]], 'notice');
  }
  sign(id, name, mate) {
    const G = this.G, r = G.career.signs(id, name);
    if (!r) return;
    if (mate) mate.hi = 2.4;
    G.say(r.t, 2600 + r.t.length * 45);
    r.done ? G.sfx.win() : G.sfx.tick();
    if (r.done) G.fixUp();
    this.quiet = this.t + 7;
  }
  tick(dt) {
    const G = this.G, M = this.M, C = G.career;
    this.t += dt;
    // a look over at the sign, unless you are already on your way somewhere
    if (this.look > 0) {
      const B = G.works.board.position, a = Math.atan2(B.x - G.me.x, B.z - G.me.z);
      this.look = G.state === 'walk' && G.vel < 0.2 ? this.look - dt : 0;
      G.camYaw += Math.atan2(Math.sin(a - G.camYaw), Math.cos(a - G.camYaw)) * (1 - Math.exp(-3.2 * dt));
    }
    if (this.open) {
      if (!['walk', 'drive'].includes(G.state) || (this.until && this.t > this.until)) {
        this.until = 0;
        this.close();
      }
      return;
    }
    if (!['walk', 'drive'].includes(G.state) || G.stuck_ || G.callOn || G.asking || G.sfx.talking || this.t < (this.quiet || 8) || G.t < (G.sayEnd || 0) + 0.6 || !$('#call').hidden || (G.town && G.town.open)) return;
    // Chip has your number. Nobody knows how
    if (M.heard < M.ch) {
      const k = CALLS[M.ch], was = M.heard;
      M.heard = M.ch;
      C.save();
      if (k) {
        const s = G.sfx.onPhone('chip', `chip_${k}`) || 1.5 + CHIP[k].length * 0.055;
        this.open = true;
        this.until = this.t + s + 1.4;
        G.say(CHIP[k], s * 1000 + 900);
        G.chat('Chip Pemberton', 'on the phone', [['Hang up', () => { this.close(); G.say(''); if (G.sfx.vox) try { G.sfx.vox.stop(); G.sfx.voxEnd = 0; } catch (e) { /* he had finished */ } }, 'no']], 'ring');
        this.next = was < M.ch && M.ch < 6;
        this.quiet = this.t + s + 2.4;
        return;
      }
      this.next = true;
    }
    if (this.next) {
      this.next = false;
      this.quiet = this.t + 9;
      return void G.say(CHAPTERS[M.ch].text, 5600);
    }
    const n = stageOf(C.pot);
    if ((M.seen || 0) < n) {
      M.seen = n;
      C.save();
      this.quiet = this.t + 9;
      return void G.say(`New here: ${WORKS[n - 1].s}. Everybody who plays paid for ${WORKS[n - 1].s.endsWith('s') ? 'them' : 'it'}.`, 4600);
    }
    if (!M.ch && C.seasoned && !this.told && G.round && G.round.i === 0 && (M.hints || 0) < 4 && G.works && G.works.board) {
      this.told = true;
      M.hints = (M.hints || 0) + 1;
      G.say('Somebody put up a sign by the first tee.', 3600);
      this.look = 1.8;
    }
  }
}

Object.assign(Menus.prototype, {
  cause() {
    const G = this.g, C = G.career, M = C.muni, ch = M.ch, top = h('div', {}), list = h('div', {}), done = [null, `${Math.min(C.names, 99)}/${NAMES}`, gradeOf(M.fix), usd(Math.min(M.gave, RAISE)), M.lost ? `0-${M.lost}` : '', '', ''];
    const go = { 1: ['See the names', () => this.petition()], 4: [G.course.id === 'mulligan' ? 'Play Chip Pemberton' : 'Go to Mulligan', () => (G.course.id === 'mulligan' ? this.chip() : G.go('mulligan'))], 5: ['Go to the meeting', () => this.vote()] }[ch];
    const give = (v) => h('button', { class: 'btn', disabled: C.g.money < v, onclick: () => {
      const won = C.chipIn(v);
      G.sfx.cash();
      if (won) G.sfx.win();
      G.fixUp();
      pour(G).then(() => { if (this.causeOn && this.causeOn.isConnected) this.cause(); });
      this.cause();
    } }, usd(v));
    this.page(ch > 5 ? 'Still a muni' : 'Save the muni',
      h('p', {}, CHAPTERS[ch].text),
      go && h('button', { class: 'btn go wide', onclick: go[1] }, go[0]),
      ch < 6 && h('div', { class: 'road cause' }, CHAPTERS.slice(1, 6).map((q, k) => { const i = k + 1; return h('div', { class: i < ch ? 'done' : i === ch ? 'here' : '' }, h('b', {}, i <= ch ? done[i] || '' : ''), h('span', {}, h('strong', {}, i <= ch ? q.t : '???'), i === ch && ch === 2 ? `${M.fix} of ${REPAIRS} repairs.` : i < ch ? 'Done.' : '')); })),
      h('h2', { style: 'margin-top:22px' }, 'The pot'), top,
      h('p', {}, `You have ${usd(C.g.money)}. Every dollar counts, and every divot you fix counts as two. What it buys, everybody gets.`),
      h('div', { class: 'cols three' }, give(20), give(100), give(500)), list,
      ch > 1 && h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.petition() }, 'The petition'));
    this.causeOn = top;
    const draw = (d) => {
      const pot = C.pot, n = stageOf(pot), next = WORKS[n], from = n ? WORKS[n - 1].at : 0;
      top.replaceChildren(h('div', { class: 'pot' }, h('b', {}, usd(pot)), h('i', { style: `--v:${next ? Math.round(((pot - from) / (next.at - from)) * 100) : 100}` }), h('span', {}, next ? `${usd(next.at - pot)} to go: ${next.t.toLowerCase()}` : 'Everything is paid for. Now it is just nice.')));
      list.replaceChildren(h('div', { class: 'works' }, WORKS.map((w, i) => h('div', { class: i < n ? 'on' : '' }, h('span', {}, w.t), h('em', {}, i < n ? 'Done' : usd(w.at))))),
        ...(d && d.top && d.top.length ? [h('h2', { style: 'margin-top:18px' }, 'This month'), ...d.top.map((q) => h('div', { class: `item${q.me ? ' mine' : ''}` }, h('div', {}, h('b', {}, q.n)), h('div', { class: 'v' }, usd(q.v))))] : []),
        ...(!G.net.me ? [h('p', { class: 'note' }, 'Log in and what you give goes into the pot everybody shares. Until then it only counts on this phone.')] : []));
    };
    draw(this.causeD);
    if (!this.causeAt || performance.now() - this.causeAt > 4000) {
      this.causeAt = performance.now();
      pour(G).then((d) => { if (d && top.isConnected) draw((this.causeD = d)); });
    }
  },
  // everybody who put their name down, and what they had to say
  petition() {
    const C = this.g.career, M = C.muni, L = Object.entries(M.sig);
    this.page('Save the muni', h('p', {}, L.length ? `${L.length} ${L.length === 1 ? 'name' : 'names'}. ${M.ch === 1 ? `The city has to look at ${NAMES}.` : 'The city had to look at it.'}` : 'Nobody has signed yet. The starter is right by the first tee.'),
      h('div', { class: 'petition' }, L.map(([id, n], i) => h('div', {}, h('b', { style: `--a:${(((i * 37) % 7) - 3) * 0.7}deg` }, n), h('span', {}, id[0] === '@' ? 'Plays here. A real one.' : QUIPS[id] || 'Count me in.')))),
      h('button', { class: 'btn wide', onclick: () => this.cause() }, 'Back'));
  },
  // the developer's son, straight up, for all of it
  chip() {
    const G = this.g, C = G.career, w = chipOf(C), M = C.muni;
    this.page(w.name, h('div', { class: 'rival chip' }, h('img', { alt: '', 'data-face': 'chip' }), h('div', {}, h('b', {}, 'The third'), h('em', {}, w.tag))),
      h('p', {}, `He spent one summer in England and kept the accent. ${M.lost ? `You are ${M.lost} down to him so far.` : 'He plays about as well as you do, and he has never once been told that.'}`),
      h('p', {}, 'Match play, nine holes, no strokes for anybody. Win and the council votes. Lose and you can ask again.'),
      h('button', { class: 'btn go wide', onclick: () => { G.sfx.sheet('chip'); G.startRound('match', { who: [w], game: 'match', round: { wager: 100, boss: 1 } }); } }, 'Tee off for the muni'),
      h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.cause() }, 'Not today'));
    G.faces([w], this.el);
  },
  // nine people and one microphone
  vote() {
    const G = this.g, C = G.career, list = h('div', { class: 'votes' }), score = h('b', { class: 'tally' }, '0 to 0'), end = h('div', {});
    this.page('The council', h('p', {}, 'Room 4. The coffee is bad. You need five.'), score, list, end);
    let a = 0, b = 0, i = 0;
    const next = () => {
      if (!list.isConnected) return;
      const [who, why, keep] = COUNCIL[i++];
      keep ? a++ : b++;
      const row = h('div', { class: keep ? 'keep' : 'sell' }, h('b', {}, who), h('span', {}, why), h('em', {}, keep ? 'Keep' : 'Sell'));
      list.append(row);
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      score.textContent = `${a} to ${b}`;
      G.sfx.mend('tamp');
      if (i < COUNCIL.length) return void setTimeout(next, i === COUNCIL.length - 1 ? 3400 : 2300);
      setTimeout(() => {
        if (!list.isConnected) return;
        const v = C.saved();
        G.fixUp();
        G.sfx.win();
        G.sfx.applause(1);
        const L = G.lobbyAt;
        if (G.works && L) G.works.fire(L[0] + Math.sin(G.camYaw || 0) * -60, L[1] - 60, 9);
        end.replaceChildren(h('h2', { style: 'margin-top:18px' }, 'Five to four. It is still a muni.'), h('p', {}, `The city gives you ${usd(v || 500)}, a brick, and your green fees at Mulligan for good. The brick is with your ball markers. Go and look at the sign.`), h('button', { class: 'btn go wide', onclick: () => this.home() }, 'Go play golf'));
        end.scrollIntoView({ block: 'end', behavior: 'smooth' });
      }, 1700);
    };
    setTimeout(next, 1500);
  },
});
