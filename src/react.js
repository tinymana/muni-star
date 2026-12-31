// Quick reactions: tap a face, everybody on the course sees it. The regulars give it right back.
import { h, $ } from './ui.js';

export const FACES = ['\u{1F44F}', '\u{1F525}', '\u{1F602}', '\u{1F62C}', '\u{1F631}', '\u{1F986}'];
const NAMES = ['Applause', 'Fire', 'Laughing', 'Yikes', 'Shocked', 'Duck'];
// what a regular sends back
const BACK = [[1, 0], [0, 1], [2, 3], [2, 3], [4, 0], [5, 5]];

export const React = {
  // the button is there whenever somebody else is
  reactBar() {
    const on = (!!this.crew || !!(this.town && this.town.emo)) && !!this.round && !$('#hud').hidden;
    $('#emo').hidden = !on;
    this.faces_(false);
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
    if ((!this.crew && !this.town) || now - (this.reactAt || -1e9) < 900) return;
    this.reactAt = now;
    this.showFace('You', i);
    if (this.crew && this.crew.react) this.crew.react(i);
    if (this.town) this.town.say({ k: 'e', e: i });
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
      if (i < 2 && mate.mode === 'stand') mate.joy = 1.9;
    }
    this.sfx.pop();
  },
  replyTo(i, p) {
    const o = BACK[i] || BACK[0];
    setTimeout(() => this.crew && p.mate.live && this.showFace(p.mate.name, o[Math.floor(Math.random() * o.length)], p.mate), 900 + Math.random() * 900);
  },
};
