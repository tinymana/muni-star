// Some strokes matter more than others. When a record or real money is on it your heart starts going, and the pad jumps with every beat.
import { $ } from './ui.js';
import { clamp } from './util.js';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, sum = (a) => a.reduce((x, y) => x + y, 0);
export const dollars = (v) => clamp(v / 200, 0, 1) ** 0.6; // $20 is a flutter, $200 is as bad as it gets

export const Nerve = {
  // how much is riding on the stroke in front of you, from 0 to 1
  riding() {
    const r = this.round, C = this.career;
    if (!r || this.mode || !this.ball || this.strokes < 0) return 0;
    const putt = this.club.head === 'putter', near = putt || this.toPin < 30, id = this.course.id, need = putt ? 1 : near ? 2 : Math.max(2, this.hole.par - this.strokes);
    let n = 0;
    if (r.i === 8 && this.strokes > 0 && r.kind !== 'scramble') {
      // what you can still take and get there, against what it looks like you need
      const so = sum(r.me) + this.strokes, chase = (v, big) => {
        const room = v - 1 - so;
        if (room >= need && room <= need + (putt ? 1 : 0)) n = Math.max(n, big * (room === need ? 1 : 0.55) * (putt ? 1 : near ? 0.7 : 0.5));
      }, clean = !r.redo && !r.gimme, best = C.best(id), nx = C.next(id);
      if (clean) {
        chase(C.board.low.v, 1);
        if (nx) chase(nx.v, 0.35 + dollars(nx.pay) * 0.45);
        if (best !== null) chase(best, 0.4);
        if (r.target) chase(r.target, 0.3);
      }
      if (r.mode === 'open') n = Math.max(n, putt ? 0.5 : 0.35);
    }
    const bet = this.onTheLine ? this.onTheLine(near) : 0;
    if (bet) n = Math.max(n, dollars(bet) * (putt ? 1 : near ? 0.75 : 0.55));
    return n;
  },
  // called when you stand over it
  steel() {
    const V = this.buzz(), n = Math.max(V ? V.race : 0, (V ? V.calm : 1) * (this.career.has('ice') ? 0 : this.riding() * (this.career.has('cool') ? 0.5 : 1) * (this.round && this.round.pup && this.round.pup.pet === this.round.i ? 0.6 : 1)));
    this.nerve = n < 0.18 ? 0 : n;
    this.beatT = 0.25;
    this.jolt = 0;
    if (this.nerve) this.hint('nerve', 'There is something on this one. That thump is your heart. Swing between the beats.', 5600, () => this.state === 'aim' && this.nerve > 0);
  },
  nerveStep(dt) {
    // you ran to it. The bar comes back faster than your breath does
    this.gasp = this.round && !this.mode && this.gas < 0.55 ? clamp((0.6 - this.gas) * 1.15, 0.18, 0.7) : 0;
    if (this.gasp && this.state === 'aim') this.hint('gasp', 'You ran up here. Let your breath settle, or swing between the beats.', 5200, () => this.state === 'aim' && this.gasp > 0);
    const n = Math.max(this.nerve || 0, this.gasp), on = n > 0 && ['aim', 'back'].includes(this.state) && !this.asking, e = $('#pad');
    if (!on) {
      if (this.shaken) {
        e.style.translate = '';
        e.style.removeProperty('--beat');
        this.shaken = false;
      }
      return;
    }
    this.shaken = true;
    this.beatT -= dt;
    if (this.beatT <= 0) {
      this.beatT += 60 / (62 + 34 * n);
      this.jolt = Math.random() < 0.5 ? -1 : 1;
      this.joltT = 0;
      this.sfx.heart(n);
      if (navigator.vibrate && n > 0.35) navigator.vibrate(Math.round(10 + 18 * n));
    }
    this.joltT = (this.joltT ?? 9) + dt;
    const k = this.kick();
    e.style.setProperty('--beat', Math.abs(k).toFixed(3));
    if (!CALM) e.style.translate = `${(k * 9).toFixed(1)}px ${(Math.abs(k) * -3).toFixed(1)}px`;
  },
  // where the beat has you right now, -1 to 1. Gone in a third of a second
  kick() {
    return Math.max(this.nerve || 0, this.gasp || 0) * (this.jolt || 0) * Math.exp(-(this.joltT ?? 9) / 0.11);
  },
};
