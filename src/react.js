// Quick reactions: tap a face, everybody on the course sees it. The regulars give it right back.
import { h, $ } from './ui.js';

export const FACES = ['\u{1F44F}', '\u{1F525}', '\u{1F602}', '\u{1F62C}', '\u{1F631}', '\u{1F986}'];
const NAMES = ['Applause', 'Fire', 'Laughing', 'Yikes', 'Shocked', 'Duck'];
// and what your golfer does about it: tips the cap, puts the club up, holds on to it laughing, slumps, grabs his head, or flaps
export const BODY = ['tip', 'raise', 'laugh', 'slump', 'gasp', 'quack'];
const SOLO = 7; // on your own the button is only there for a moment after a shot
// what a regular sends back
const BACK = [[1, 0], [0, 1], [2, 3], [2, 3], [4, 0], [5, 5]];

export const React = {
  // the button is there whenever somebody else is, and for a few seconds after every shot when nobody is
  among() {
    return !!this.crew || !!(this.town && this.town.emo);
  },
  reactBar() {
    const on = (this.among() || this.feelT > this.t) && !!(this.round || this.drill) && !$('#hud').hidden;
    $('#emo').hidden = !on;
    this.faces_(false);
  },
  feeling() {
    this.feelT = this.t + SOLO;
    if (!this.among()) this.reactBar();
  },
  // once a frame
  feltStep() {
    if (!this.feelT || this.t < this.feelT || !$('#emos').hidden) return;
    this.feelT = 0;
    if (!this.among()) this.reactBar();
  },
  faces_(open) {
    const e = $('#emos');
    clearTimeout(this.emoT);
    e.hidden = !open;
    $('#emo').setAttribute('aria-expanded', String(!!open));
    if (!open) return;
    if (!e.children.length) e.append(...FACES.map((f, i) => h('button', { 'aria-label': NAMES[i], 'data-n': i + 1, onclick: () => this.react(i) }, f)));
    this.emoT = setTimeout(() => this.faces_(false), 6000);
  },
  toggleFaces() {
    if ($('#emo').hidden) return;
    this.sfx.tick();
    this.faces_($('#emos').hidden);
  },
  react(i) {
    const now = performance.now();
    this.faces_(false);
    if (!(this.round || this.drill) || !FACES[i] || now - (this.reactAt || -1e9) < 900) return;
    this.reactAt = now;
    if (this.among()) this.showFace('You', i);
    else this.sfx.pop();
    // over the ball he keeps still. Everywhere else he means it
    if (!['walk', 'done', 'holed'].includes(this.state)) return;
    this.act(BODY[i]);
    this.mv.face = true;
    if (this.crew && this.crew.react) this.crew.react(i);
    if (this.town) this.town.say({ k: 'e', e: i });
    if (this.drill && this.town) this.town.back(i);
  },
  // a pill down the side with their name, and one over their head if you can see them
  showFace(name, i, mate) {
    if (!FACES[i]) return;
    const f = $('#feed'), e = h('div', {}, h('b', {}, FACES[i]), name);
    f.append(e);
    while (f.children.length > 4) f.firstChild.remove();
    setTimeout(() => e.remove(), 3600);
    if (mate && mate.live) {
      const p = h('em', {}, FACES[i]);
      mate.tag.querySelectorAll('em').forEach((x) => x.remove());
      mate.tag.append(p);
      setTimeout(() => p.remove(), 2600);
      if (mate.mode === 'stand') mate.do(BODY[i]);
    }
    this.sfx.pop();
  },
  replyTo(i, p) {
    const o = BACK[i] || BACK[0];
    setTimeout(() => (this.crew || this.drill) && p.mate.live && this.showFace(p.mate.name, o[Math.floor(Math.random() * o.length)], p.mate), 900 + Math.random() * 900);
  },
};
