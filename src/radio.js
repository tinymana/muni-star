// The cart radio. Six stations that keep broadcasting whether or not you are tuned in.
import { $ } from './ui.js';

export const STATIONS = [
  { id: 'mulligan', freq: '88.1', name: 'The Mulligan', by: 'Cart path hip-hop with Big Divot' },
  { id: 'sandtrap', freq: '94.7', name: 'The Sandtrap', by: 'Heartbreak country with Bobbie Bunker' },
  { id: 'breeze', freq: '101.3', name: 'The Breeze', by: 'Yacht rock with Captain Chip' },
  { id: 'birdie', freq: '106.5', name: 'Radio Birdie', by: 'Cumbia con Lupita' },
  { id: 'shank', freq: '99.9', name: 'Shank 99', by: 'Punk and surf with Rowdy' },
  { id: 'nineteenth', freq: '620 AM', name: 'The Nineteenth Hole', by: 'Golf talk with Sully' },
];

export class Radio {
  constructor(sfx, career) {
    this.sfx = sfx;
    this.career = career;
    this.el = null;
    this.on = false;
    this.lvl = -1;
  }
  get i() {
    const v = this.career.d.radio;
    return v === undefined ? 0 : v;
  }

  // must first happen inside a tap or key press, or phones will not let it play
  wire() {
    const c = this.sfx.ctx;
    if (this.el || !c) return;
    const e = (this.el = new Audio());
    e.loop = true;
    e.preload = 'auto';
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 18000;
    this.gain = c.createGain();
    this.gain.gain.value = 0;
    try {
      c.createMediaElementSource(e).connect(this.tone).connect(this.gain).connect(this.sfx.bed);
    } catch (x) {
      this.el = null;
    }
  }
  tune() {
    const s = STATIONS[this.i], e = this.el;
    if (!e) return;
    if (!s) {
      e.pause();
      this.at = null;
      return;
    }
    if (this.at !== s.id) {
      this.at = s.id;
      e.src = `assets/radio/${s.id}.mp3`;
      // join the broadcast wherever it has got to
      e.onloadedmetadata = () => {
        if (!isFinite(e.duration) || !e.duration) return;
        try { e.currentTime = (Date.now() / 1000 + this.i * 47) % e.duration; } catch (x) { /* starts from the top */ }
      };
    }
    const p = e.play();
    if (p) p.catch(() => { this.stuck = true; });
  }
  start() {
    this.wire();
    this.on = true;
    this.tune();
    this.show();
  }
  next(step = 1) {
    this.wire();
    const n = STATIONS.length + 1;
    this.career.d.radio = ((this.i + 1 + step + n) % n) - 1; // -1 is off
    this.career.save();
    this.sfx.play('dial', 0.22, { rate: 0.95 + Math.random() * 0.15 });
    this.tune();
    this.show(true);
  }
  stop() {
    this.on = false;
    this.lvl = -1;
    if (this.el) this.el.pause();
  }

  // inside: 1 in the seat, falling to 0 as you walk away from the cart
  frame(inside, far, loud) {
    if (!this.on || !this.el) return;
    if (this.stuck && inside) {
      this.stuck = false;
      this.tune();
    }
    const near = inside ? 1 : Math.max(0, 1 - far / (loud ? 45 : 20)), v = this.i < 0 ? 0 : inside ? 0.5 : near * near * (loud ? 0.4 : 0.22);
    if (Math.abs(v - this.lvl) < 0.004) return;
    this.lvl = v;
    const t = this.sfx.ctx.currentTime;
    this.gain.gain.setTargetAtTime(v, t, 0.12);
    this.tone.frequency.setTargetAtTime(inside ? 18000 : loud ? 5200 : 1500, t, 0.1);
    // out of earshot there is no need to keep downloading it
    if (v === 0 && !this.el.paused) this.el.pause();
    else if (v > 0 && this.el.paused) this.tune();
  }

  show(big) {
    const s = STATIONS[this.i], e = $('#radio');
    e.querySelector('b').textContent = s ? s.freq : 'Radio';
    e.querySelector('span').textContent = s ? s.name : 'Off';
    e.querySelector('em').textContent = s ? s.by : '';
    clearTimeout(this.tm);
    e.classList.toggle('big', !!(s && (big || !this.seen)));
    this.seen = true;
    this.tm = setTimeout(() => e.classList.remove('big'), 3600);
  }
}
