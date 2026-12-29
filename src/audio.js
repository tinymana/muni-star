// All sound is synthesised with WebAudio, so there are no audio files to load.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // must be called from a tap
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbience();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  }

  noise(dur, { type = 'bandpass', f0 = 1000, f1 = null, q = 1, gain = 0.3, attack = 0.005, when = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t);
    if (f1) flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  tone(freq, dur, { type = 'sine', gain = 0.3, f1 = null, when = 0, attack = 0.003 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  startAmbience() {
    // soft breeze
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.value = 0.035;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lg = this.ctx.createGain();
    lg.gain.value = 0.018;
    lfo.connect(lg).connect(g.gain);
    src.connect(flt).connect(g).connect(this.master);
    src.start();
    lfo.start();
    // evening birds
    const chirp = () => {
      if (!this.ctx) return;
      if (this.ctx.state === 'running') {
        const n = 2 + Math.floor(Math.random() * 4);
        const base = 2300 + Math.random() * 1800;
        for (let i = 0; i < n; i++) {
          this.tone(base * (1 + Math.random() * 0.15), 0.07, { gain: 0.018, f1: base * (0.8 + Math.random() * 0.5), when: i * 0.11 });
        }
      }
      setTimeout(chirp, 2500 + Math.random() * 6000);
    };
    setTimeout(chirp, 1500);
  }

  // electric cart: whine and tyre rumble that follow the speed
  motor(speed, on, surface = 1) {
    if (!this.ctx) return;
    if (!this.mot) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter(), n = this.ctx.createBufferSource(), nf = this.ctx.createBiquadFilter(), ng = this.ctx.createGain();
      o.type = 'sawtooth';
      f.type = 'lowpass';
      f.frequency.value = 700;
      g.gain.value = ng.gain.value = 0;
      n.buffer = this.noiseBuf;
      n.loop = true;
      nf.type = 'lowpass';
      nf.frequency.value = 260;
      o.connect(f).connect(g).connect(this.master);
      n.connect(nf).connect(ng).connect(this.master);
      o.start();
      n.start();
      this.mot = { o, g, ng, nf };
    }
    const t = this.ctx.currentTime, v = Math.abs(speed), m = this.mot;
    m.o.frequency.setTargetAtTime(70 + v * 34, t, 0.08);
    m.g.gain.setTargetAtTime(on ? 0.006 + Math.min(v, 8) * 0.0032 : 0, t, 0.1);
    m.ng.gain.setTargetAtTime(on ? Math.min(v, 10) * 0.02 * surface : 0, t, 0.1);
    m.nf.frequency.setTargetAtTime(160 + v * 40, t, 0.1);
  }

  step(kind) {
    this.noise(0.09, { f0: kind === 'sand' ? 1800 : kind === 'path' ? 2600 : 900, q: 0.6, gain: kind === 'path' ? 0.05 : 0.035 });
  }

  bump(k = 1) {
    this.tone(90, 0.16, { gain: 0.3 * Math.min(k, 1), f1: 45 });
    this.noise(0.12, { f0: 500, q: 0.6, gain: 0.16 * Math.min(k, 1) });
  }

  cash() {
    [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', gain: 0.1, when: i * 0.07 }));
  }

  tick() {
    this.tone(880, 0.04, { gain: 0.06, type: 'triangle' });
  }

  whoosh(power = 1) {
    this.noise(0.28, { f0: 500, f1: 2600, q: 0.8, gain: 0.1 + 0.16 * power, attack: 0.12 });
  }

  impact(head, power = 1) {
    if (head === 'putter') {
      this.tone(520, 0.06, { type: 'triangle', gain: 0.12 + 0.1 * power });
      this.noise(0.03, { f0: 1800, q: 0.7, gain: 0.05 });
      return;
    }
    if (head === 'wood') {
      this.noise(0.05, { f0: 3800, q: 0.6, gain: 0.5 * power + 0.15 });
      this.tone(2900, 0.22, { type: 'triangle', gain: 0.16 * power + 0.03 });
      this.tone(1450, 0.1, { type: 'square', gain: 0.07 * power + 0.02 });
      this.tone(180, 0.09, { gain: 0.3 * power });
    } else {
      this.noise(0.06, { f0: 2600, q: 0.7, gain: 0.42 * power + 0.1 });
      this.tone(1100, 0.07, { type: 'triangle', gain: 0.12 * power + 0.03 });
      this.tone(140, 0.1, { gain: 0.32 * power });
    }
  }

  land(kind, hard = 1) {
    const h = Math.min(1, hard);
    if (kind === 'sand') {
      this.noise(0.22, { f0: 1400, f1: 500, q: 0.5, gain: 0.25 * h + 0.05 });
    } else if (kind === 'green') {
      this.tone(130, 0.09, { gain: 0.3 * h + 0.04, f1: 70 });
      this.noise(0.04, { f0: 900, q: 0.8, gain: 0.07 * h });
    } else {
      this.tone(105, 0.12, { gain: 0.36 * h + 0.04, f1: 55 });
      this.noise(0.07, { f0: 600, q: 0.6, gain: 0.12 * h });
    }
  }

  splash() {
    this.noise(0.7, { type: 'lowpass', f0: 3200, f1: 300, gain: 0.4, attack: 0.01 });
    this.tone(220, 0.25, { gain: 0.14, f1: 70 });
  }

  tree() {
    this.tone(310, 0.07, { type: 'square', gain: 0.1, f1: 180 });
    this.noise(0.35, { f0: 4200, f1: 1800, q: 0.5, gain: 0.16, attack: 0.02 });
  }

  cup() {
    for (let i = 0; i < 5; i++) this.tone(700 - i * 60, 0.05, { type: 'triangle', gain: 0.18 - i * 0.025, when: i * 0.055 });
    this.tone(160, 0.2, { gain: 0.2, when: 0.05 });
  }

  lip() {
    this.tone(640, 0.05, { type: 'triangle', gain: 0.12 });
  }

  applause(size = 1) {
    if (!this.ctx) return;
    const dur = 1.6 + size * 1.4;
    this.noise(dur, { type: 'bandpass', f0: 2200, q: 0.4, gain: 0.07 + 0.07 * size, attack: 0.25 });
    for (let i = 0; i < 24 * size; i++) {
      this.noise(0.03, { f0: 1500 + Math.random() * 2500, q: 2, gain: 0.05, when: Math.random() * dur * 0.8 });
    }
  }

  groan() {
    this.tone(210, 0.5, { type: 'sawtooth', gain: 0.03, f1: 150, attack: 0.08 });
    this.noise(0.6, { f0: 500, q: 0.5, gain: 0.04, attack: 0.15 });
  }
}
