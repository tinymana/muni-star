// Sound: recorded effects, voice lines and ambience. A small synth covers the moments before the files arrive.
import { clamp } from './util.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// what the starter says, and the caption that goes with it
export const LINES = {
  hello_mulligan: 'Welcome to Mulligan Municipal. Play fast, replace your divots, and do not feed the ducks.',
  hello_coyote: 'Coyote Wash. If it rattles, take the drop.',
  hello_harbor: 'Fog Harbor. The wind has been undefeated since 1962.',
  hello_quarry: "The Old Quarry. Watch your step. It's a long way down.",
  hello_lagoon: 'Lost Ball Lagoon. I hope you brought a dozen.',
  hello_moon: "Tranquility Muni. Don't ask me how you're breathing.",
  skins: 'Skins, huh? No crying.', open: 'City Open today. Tuck your shirt in.', range: 'Hit every club three times. Write it down.', number: "There's a number on the board. Somebody ought to do something about it.", cartup: 'Kid brought your cart up.', tip: "Five bucks? Sure. It's right over here.", face: "Tap that watch. The hole map's in there.", climb: "Well, look at that. You're climbing the board.", noclub: 'Your clubs are on the cart.', marshal: "Over here, partner! It's right here.", carts: 'Hey! Carts off the greens!', fixed: 'Good as new.',
  ace: 'Hole in one! Drinks are on you!', eagle: 'Eagle! Somebody call the paper.', birdie: 'Birdie. Now that is golf.', par: 'Par. Never hurt anybody.', bogey: "Bogey. We've all been there.", double: 'Double. Shake it off.', record: "That's a new course record!", champ: 'Your city champion!', pickup: 'Pick it up, partner.', lip: 'Ooh, that one lipped out.', divot: "Rolled into a divot nobody fixed. It'll come out heavy.",
  main: 'Right down Main Street.', flag: 'Never left the flag.', dance: 'That might be on the dance floor.', good: 'Looked good all the way.', play: "Good. That'll play.", wood: 'You heard wood.', timber: 'Timber!', path: 'Cart path. That took a big hop.', sand: 'Puff of sand.', long: 'Long way off line. Good luck.', rough: 'Drifted into the rough.', ob: 'Gone. Over the fence.', wet: 'Wet. Drop where it crossed.', going: 'And it is still going.', houston: 'Houston, that is not coming back.',
};

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.buf = {};
    this.loops = {};
    this.want = {};
    this.scene = 'menu';
  }

  // An iPhone files a game under "ambient", which the silent switch turns off, until a real player such as the cart radio starts.
  // So say what this is from the first tap. With the sound off in the clubhouse it steps aside for your own music
  session() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = this.muted ? 'ambient' : 'playback';
    } catch (e) { /* an older phone */ }
  }
  // a phone call, a locked screen or another app puts the sound to sleep. Any tap brings it back
  wake() {
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
  }

  // must be called from a tap
  unlock() {
    this.session();
    if (this.ctx) {
      this.wake();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.ratio.value = 6;
    lim.release.value = 0.16;
    this.master.connect(lim).connect(c.destination);
    this.bed = c.createGain();
    this.bed.connect(this.master);
    const len = c.sampleRate;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.load();
  }

  async load() {
    try {
      this.map = await (await fetch('assets/audio/index.json')).json();
      const get = (n) => this.file(n);
      await get('sfx');
      get('strike');
      get('voice');
      get('motor');
      if (this.crowd && this.map[this.crowd]) get(this.crowd);
      this.sync();
      if (this.course) this.staff(this.course);
    } catch (e) {
      this.map = null; // the synth carries on
    }
  }
  async file(n) {
    if (this.buf[n]) return this.buf[n];
    const p = (async () => {
      const raw = await (await fetch(`assets/audio/${n}.mp3`)).arrayBuffer(), b = await new Promise((ok, no) => this.ctx.decodeAudioData(raw, ok, no));
      if (this.map[n]) {
        // sprites open with a click at 0.1 s; where it lands tells us how much this browser's decoder shifts things
        const d = b.getChannelData(0), end = Math.min(d.length, b.sampleRate * 0.25);
        let i = 0;
        while (i < end && Math.abs(d[i]) < 0.35) i++;
        b.shift = i < end ? i / b.sampleRate - 0.1 : 0;
      }
      return (this.buf[n] = b);
    })();
    this.buf[n] = null;
    return p;
  }

  setMuted(m) {
    this.muted = m;
    this.session();
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  // one shot from a sprite. names can be a base such as 'iron', which picks between its takes
  play(name, gain = 1, { rate = 1, when = 0, sheet = 'sfx' } = {}) {
    const b = this.buf[sheet];
    if (!b || !this.map) return null;
    const m = this.map[sheet], keys = m[name] ? [name] : Object.keys(m).filter((k) => k.startsWith(name + '_'));
    if (!keys.length) return null;
    const [t, d] = m[pick(keys)], s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = gain;
    s.connect(g).connect(this.master);
    s.start(this.ctx.currentTime + when, Math.max(0, t + (b.shift || 0)), d + 0.03);
    s.g = g;
    return s;
  }

  // whoever is on the desk at this course: one file, fetched as you arrive and dropped when you leave
  staff(course) {
    const n = `staff_${course}`;
    if (this.post === n || !this.ctx || !this.map) return;
    if (this.post) delete this.buf[this.post];
    this.post = n;
    this.desk = this.map[n] ? this.file(n).catch(() => delete this.buf[n]) : null;
  }
  // which recording has the line: theirs, or Walt's for the few things nobody else was asked to say
  find(k) {
    for (const [n, q] of [[this.post, k.startsWith('hello_') ? 'hello' : k === 'houston' ? 'ob' : k], ['voice', k], ['call_start', k]]) if (n && this.map && this.map[n] && this.map[n][q]) return [n, q];
    return null;
  }
  // the starter. Never talks over himself
  voice(key) {
    const at = this.find(key), b = at && this.buf[at[0]];
    if (!b || !b.getChannelData) return false;
    const now = this.ctx.currentTime, [sheet, k] = at;
    if (this.vox && now < this.voxEnd) {
      try { this.vox.stop(); } catch (e) { /* already done */ }
    }
    this.vox = this.play(k, 0.95, { sheet });
    this.voxEnd = now + this.map[sheet][k][1];
    this.bed.gain.setTargetAtTime(0.45, now, 0.08);
    this.bed.gain.setTargetAtTime(1, this.voxEnd, 0.4);
    return true;
  }

  // the regulars talk too. Their lines come in one small file a course, fetched when one of them turns up
  people(course) {
    const n = `locals_${course}`, b = `bets_${course}`;
    if (this.crowd && this.crowd !== n) {
      delete this.buf[this.crowd];
      delete this.buf[this.crowd.replace('locals', 'bets')];
    }
    this.crowd = n;
    if (this.ctx && this.map && this.map[b] && this.buf[b] === undefined) this.file(b).catch(() => delete this.buf[b]);
    if (this.ctx && this.map && this.map[n]) return this.file(n).catch(() => null);
    return Promise.resolve(null);
  }
  // how long the line runs, or 0 when there is nothing to play. Waits for the starter to finish
  local(id, k, gain = 1, when = 0) {
    const key = `${id}_${k}`, o = this.crowd, n = id === 'chip' ? 'chip' : o && this.map && !(this.map[o] || {})[key] ? o.replace('locals', 'bets') : o, b = n && this.buf[n], m = this.map && this.map[n] && this.map[n][key];
    if (!b || !b.getChannelData || !m) return 0;
    const now = this.ctx.currentTime, at = Math.max(when, (this.voxEnd || 0) - now + 0.15, 0);
    this.vox = this.play(`${id}_${k}`, 0.95 * gain, { sheet: n, when: at });
    this.voxEnd = now + at + m[1];
    this.bed.gain.setTargetAtTime(0.45, now + at, 0.08);
    this.bed.gain.setTargetAtTime(1, this.voxEnd, 0.4);
    return at + m[1];
  }
  // a caller, or Penny: one small file each, fetched when they are about to be needed
  line(who) {
    const n = this.map && this.map[who] ? who : `call_${who}`;
    if (this.ctx && this.map && this.map[n] && this.buf[n] === undefined) this.file(n).catch(() => delete this.buf[n]);
  }
  // somebody standing in front of you
  speak(who, key, gain = 1, out = null) {
    const own = who === 'start' && this.find(key), k = own ? own[1] : key, n = own ? own[0] : this.map && this.map[who] ? who : `call_${who}`, b = this.buf[n], m = this.map && this.map[n] && this.map[n][k];
    if (!b || !b.getChannelData || !m) return 0;
    const now = this.ctx.currentTime, at = Math.max((this.voxEnd || 0) - now + 0.1, 0);
    this.vox = this.play(k, gain, { sheet: n, when: at });
    if (out && this.vox) this.vox.g.disconnect(), this.vox.g.connect(out);
    this.voxEnd = now + at + m[1];
    this.bed.gain.setTargetAtTime(0.4, now + at, 0.08);
    this.bed.gain.setTargetAtTime(1, this.voxEnd, 0.4);
    return at + m[1];
  }
  sheet(n) {
    if (this.ctx && this.map && this.map[n] && this.buf[n] === undefined) this.file(n).catch(() => delete this.buf[n]);
  }
  // somebody a hole away: the top end gone, off to one side, and a little of it coming back off the trees
  yell(k, pan = 0, gain = 0.6, sheet = 'yell') {
    const b = this.buf[sheet], m = this.map && this.map[sheet] && this.map[sheet][k];
    if (!b || !b.getChannelData || !m) return 0;
    const c = this.ctx, s = this.play(k, gain, { sheet }), lp = c.createBiquadFilter(), hp = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), echo = c.createDelay(1), e = c.createGain();
    lp.type = 'lowpass';
    lp.frequency.value = 2100;
    hp.type = 'highpass';
    hp.frequency.value = 260;
    if (p.pan) p.pan.value = clamp(pan, -1, 1);
    echo.delayTime.value = 0.21;
    e.gain.value = 0.22;
    s.g.disconnect();
    s.g.connect(hp).connect(lp).connect(p).connect(this.bed);
    p.connect(echo).connect(e).connect(this.bed);
    return m[1];
  }
  // sounds that go on somewhere else on the course for a while
  distant(o) {
    this.afar = o;
    this.sync();
  }
  // one more of those, as loud as it is close
  near(n, g) {
    g = Math.round(g * 25) / 25;
    if (((this.afar || {})[n] || 0) === g) return;
    this.afar = { ...this.afar, [n]: g };
    this.sync();
  }
  // something a mile off. Comes back with how long it lasts, or 0 if there was nothing to play
  faraway(k, pan = 0, gain = 0.6) {
    const b = this.buf.afar, m = this.map && this.map.afar && this.map.afar[k];
    if (!b || !b.getChannelData || !m || !this.ctx) return 0;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    s.buffer = b;
    g.gain.value = gain;
    if (p) p.pan.value = Math.max(-1, Math.min(1, pan)), s.connect(g).connect(p).connect(this.bed);
    else s.connect(g).connect(this.bed);
    s.start(0, m[0], m[1]);
    return m[1];
  }
  // the same, down a phone line
  onPhone(who, k) {
    if (!this.ctx) return 0;
    if (!this.wire) {
      const c = this.ctx, hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), pk = c.createBiquadFilter(), g = c.createGain();
      hp.type = 'highpass';
      hp.frequency.value = 420;
      lp.type = 'lowpass';
      lp.frequency.value = 3300;
      pk.type = 'peaking';
      pk.frequency.value = 1700;
      pk.gain.value = 5;
      g.gain.value = 1.25;
      hp.connect(lp).connect(pk).connect(g).connect(this.master);
      this.wire = hp;
    }
    return this.speak(who, k, 1, this.wire);
  }
  // two bars of a cheerful little ringtone
  ringing() {
    if (!this.ctx) return;
    this.hush();
    const g = (this.bell = this.ctx.createGain()), t0 = this.ctx.currentTime + 0.02;
    g.gain.value = 0.16;
    g.connect(this.master);
    [[0, 1318.5], [0.13, 1661.2], [0.26, 1975.5], [0.39, 1661.2], [0.62, 1318.5], [0.75, 1661.2], [0.88, 1975.5], [1.01, 2637]].forEach(([t, f]) => {
      for (const [m, a, d] of [[1, 1, 0.34], [3.93, 0.22, 0.07]]) {
        const o = this.ctx.createOscillator(), e = this.ctx.createGain();
        o.frequency.value = f * m;
        e.gain.setValueAtTime(0.0001, t0 + t);
        e.gain.exponentialRampToValueAtTime(a, t0 + t + 0.004);
        e.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d);
        o.connect(e).connect(g);
        o.start(t0 + t);
        o.stop(t0 + t + d + 0.03);
      }
    });
  }
  hush() {
    if (this.bell) this.bell.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    this.bell = null;
  }
  // two low thumps
  heart(n = 1) {
    // a phone speaker cannot make the low part, so there is a dull knock on top of it
    const beat = (f, g) => {
      this.tone(f, 0.12, { gain: g, f1: f * 0.6 });
      this.tone(f * 3, 0.07, { gain: g * 0.4, type: 'triangle', f1: f * 1.7 });
      this.noise(0.06, { type: 'lowpass', f0: 330, f1: 140, q: 0.7, gain: g * 0.7 });
    };
    beat(64, 0.16 + 0.3 * n);
    setTimeout(() => beat(55, 0.1 + 0.2 * n), 150);
  }
  // air moving past your ears. Quiet in a breeze, and you can hear a gust coming
  wind(mph) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!this.gale) {
      if (mph < 3) return;
      const s = this.ctx.createBufferSource(), lp = this.ctx.createBiquadFilter(), hp = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.noiseBuf;
      s.loop = true;
      s.playbackRate.value = 0.7;
      lp.type = 'lowpass';
      lp.Q.value = 0.8;
      hp.type = 'highpass';
      hp.frequency.value = 90;
      g.gain.value = 0;
      s.connect(lp).connect(hp).connect(g).connect(this.bed);
      s.start();
      this.gale = { lp, g, at: 0 };
    }
    if (now - this.gale.at < 0.15) return;
    this.gale.at = now;
    this.gale.g.gain.setTargetAtTime(clamp((mph - 4) / 26, 0, 1) ** 1.6 * 0.2, now, 0.5);
    this.gale.lp.frequency.setTargetAtTime(240 + mph * 34, now, 0.5);
  }
  // they put the phone down
  click2() {
    this.tone(480, 0.12, { gain: 0.05 });
    setTimeout(() => this.tone(480, 0.12, { gain: 0.05 }), 220);
  }
  // something about you just got better
  lift() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, { gain: 0.07, type: 'triangle' }), i * 70));
  }
  get talking() {
    return !!this.ctx && this.ctx.currentTime < (this.voxEnd || 0);
  }

  // ambience and music. scene is 'menu' or 'play'
  setScene(scene, course) {
    this.scene = scene;
    this.course = course || this.course;
    this.sync();
    this.staff(this.course);
  }
  // birds by day, crickets by night, and rain over either
  setSky(n, r) {
    this.sky = { n, r };
    this.sync();
  }
  thunder() {
    if (!this.ctx || !this.map) return;
    this.file('thunder').then((b) => {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
      s.buffer = b;
      s.playbackRate.value = 0.8 + Math.random() * 0.35;
      g.gain.value = 0.35 + Math.random() * 0.3;
      s.connect(g).connect(this.bed);
      s.start();
    }).catch(() => {});
  }
  sync() {
    if (!this.ctx || !this.map) return;
    const k = this.sky || {}, loud = this.scene === 'menu' ? 0.35 : 0.75;
    this.want = k.n ? { amb_night: loud * (k.r ? 0.3 : 0.8) } : { [`amb_${this.course}`]: loud * (k.r ? 0.3 : 1) };
    if (k.r) this.want.amb_rain = loud;
    if (this.scene === 'menu') this.want.theme = 0.34;
    else for (const n in this.afar || {}) if (this.afar[n]) this.want[n] = this.afar[n];
    for (const n in this.loops) if (!this.want[n] && n !== 'motor') this.stopLoop(n);
    for (const n in this.want) this.loop(n, this.want[n]);
  }
  async loop(n, gain) {
    const L = this.loops[n];
    if (L) {
      if (L.g) L.g.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.5);
      return L;
    }
    const me = (this.loops[n] = {});
    let b;
    try {
      b = await this.file(n);
    } catch (e) {
      delete this.loops[n];
      return null;
    }
    if (!b || this.loops[n] !== me) return null;
    const s = (me.s = this.ctx.createBufferSource()), g = (me.g = this.ctx.createGain()), [a, z] = this.map.loops[n];
    s.buffer = b;
    s.loop = true;
    s.loopStart = a;
    s.loopEnd = z;
    g.gain.value = 0;
    s.connect(g).connect(n === 'motor' ? this.master : this.bed);
    s.start(0, a);
    g.gain.setTargetAtTime(n === 'motor' ? 0 : this.want[n] ?? gain, this.ctx.currentTime, 0.8);
    return me;
  }
  stopLoop(n) {
    const L = this.loops[n];
    delete this.loops[n];
    if (!L || !L.s) return;
    L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
    L.s.stop(this.ctx.currentTime + 2);
    delete this.buf[n]; // these are large once decoded
  }

  motor(speed, on, surface = 1) {
    if (!this.ctx || !this.map) return;
    const L = this.loops.motor;
    if (!L) {
      if (on) this.loop('motor', 0);
      return;
    }
    if (!L.g) return;
    const v = Math.abs(speed), t = this.ctx.currentTime;
    L.s.playbackRate.setTargetAtTime(0.55 + v * 0.075, t, 0.1);
    L.g.gain.setTargetAtTime(on ? 0.05 + Math.min(v, 9) * 0.05 * (0.75 + surface * 0.25) : 0, t, 0.12);
  }

  // ---------- small synth, for ticks and as a stand-in ----------
  noise(dur, { type = 'bandpass', f0 = 1000, f1 = null, q = 1, gain = 0.3, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, src = this.ctx.createBufferSource(), flt = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noiseBuf;
    src.loop = true;
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t);
    if (f1) flt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }
  tone(freq, dur, { type = 'sine', gain = 0.3, f1 = null } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ---------- the game's sounds ----------
  step(kind) {
    this.play(kind === 'sand' ? 'stepsand' : kind === 'path' ? 'steppath' : 'stepgrass', kind === 'path' ? 0.16 : 0.2, { rate: 0.9 + Math.random() * 0.2 }) || this.noise(0.09, { f0: 900, q: 0.6, gain: 0.035 });
  }
  // somebody's car, across a parking lot
  alarm(k = 1) {
    for (let i = 0; i < 18; i++) setTimeout(() => this.tone(i % 2 ? 740 : 980, 0.24, { type: 'square', gain: 0.045 * k }), i * 270);
  }
  horn(kind) {
    if (!this.ctx) return;
    const n = (f, at, d, g = 0.09, type = 'sawtooth') => setTimeout(() => this.tone(f, d, { type, gain: g }), at * 1000);
    if (['howl', 'fog', 'blast', 'ufo'].includes(kind)) {
      this.file(`horn_${kind}`).then((b) => {
        const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
        s.buffer = b;
        g.gain.value = 0.5;
        s.connect(g).connect(this.master);
        s.start();
      }).catch(() => this.bump(0.5));
      return;
    }
    if (kind === 'duck') [0, 0.17, 0.34, 0.6].forEach((t, i) => { const f = 520 - i * 26; setTimeout(() => { this.tone(f, 0.13, { type: 'sawtooth', gain: 0.1, f1: f * 0.62 }); this.noise(0.12, { f0: 1500, f1: 760, q: 3.5, gain: 0.16 }); }, t * 1000); });
    else if (kind === 'truck') [92, 116, 139].forEach((f) => { n(f, 0, 0.9, 0.2); n(f * 2, 0, 0.9, 0.08); });
    else if (kind === 'tune') [[523, 0, 0.12], [523, 0.14, 0.12], [784, 0.28, 0.2], [659, 0.5, 0.12], [784, 0.64, 0.12], [1047, 0.78, 0.42]].forEach(([f, t, d]) => { n(f, t, d, 0.1, 'square'); n(f * 0.75, t, d, 0.05, 'square'); });
    else [0, 0.2].forEach((t, i) => { n(410, t, 0.14 + i * 0.08, 0.09, 'square'); n(518, t, 0.14 + i * 0.08, 0.07, 'square'); });
  }
  // the thing every cart does when it goes backwards
  backup(g = 1) {
    this.tone(1245, 0.36, { type: 'square', gain: 0.085 * g });
    this.tone(1249, 0.36, { gain: 0.1 * g });
  }
  squeak() {
    const f = 1750 + Math.random() * 350;
    this.tone(f, 0.1, { type: 'triangle', gain: 0.045, f1: f * 1.35 });
  }
  // the back wheels let go: rubber on the path, or a strip of somebody's fairway
  skid(kind, k = 1) {
    this.sheet('skid');
    this.play(kind, 0.35 + 0.45 * k, { sheet: 'skid', rate: 0.94 + Math.random() * 0.12 }) || this.noise(0.7, kind === 'path' ? { f0: 1400, f1: 900, q: 6, gain: 0.16 } : { f0: 700, f1: 320, q: 0.7, gain: 0.22 });
  }
  bump(k = 1) {
    this.tone(90, 0.16, { gain: 0.3 * Math.min(k, 1), f1: 45 });
    this.noise(0.12, { f0: 500, q: 0.6, gain: 0.16 * Math.min(k, 1) });
  }
  clubs() {
    this.play('clubs', 0.5) || this.bump(0.25);
  }
  notch() {
    this.tone(1500, 0.022, { gain: 0.05, type: 'square', f1: 900 });
  }
  shutter() {
    this.noise(0.035, { f0: 3200, q: 0.7, gain: 0.22 });
    setTimeout(() => this.noise(0.05, { f0: 2100, q: 0.7, gain: 0.18 }), 70);
  }
  // fixing the ground: 'mend' is a divot tool going into the green, 'tamp' taps it flat, 'turf' is sod pressed back down
  mend(kind) {
    this.play(kind, kind === 'mend' ? 0.5 : 0.6, { rate: 0.94 + Math.random() * 0.12 }) || this.tone(150, 0.08, { gain: 0.2, f1: 70 });
  }
  rake() {
    this.noise(0.5, { f0: 2600, f1: 1500, q: 0.5, gain: 0.16, attack: 0.09 });
    this.play('stepsand', 0.35, { rate: 0.75 });
  }
  cash() {
    this.play('cash', 0.5) || this.tone(1175, 0.2, { type: 'triangle', gain: 0.1 });
  }
  win() {
    this.play('win', 0.6);
  }
  pop() {
    this.tone(520, 0.09, { gain: 0.07, type: 'sine', f1: 1040 });
  }
  tick() {
    this.tone(880, 0.04, { gain: 0.06, type: 'triangle' });
  }
  spin(n) {
    this.noise(0.16, { f0: 900 + n * 260, f1: 2600 + n * 300, q: 2.2, gain: 0.13 });
    this.tone(620 + n * 110, 0.05, { gain: 0.05, type: 'triangle', f1: 900 + n * 160 });
  }
  whoosh(power = 1) {
    this.play('whoosh', 0.18 + 0.4 * power, { rate: 0.8 + power * 0.3 }) || this.noise(0.28, { f0: 500, f1: 2600, q: 0.8, gain: 0.1 + 0.16 * power, attack: 0.12 });
  }
  // clean: out of the middle of the face. You hear it before you see it
  impact(head, power = 1, id = '', sand = false, clean = Math.random() < 0.35) {
    const r = 0.96 + Math.random() * 0.08, p = clamp(power, 0.05, 1), at = { sheet: 'strike', rate: 0.985 + Math.random() * 0.03 };
    if (!sand && this.buf.strike) {
      const wood = head === 'wood', k = wood ? 'driver' : ['PW', 'GW', 'SW', 'LW'].includes(id) || p < 0.4 ? 'wedge' : 'iron';
      if (wood && id !== 'DR') at.rate *= 0.93;
      if (head === 'putter' ? clean && this.play('putt', 0.1 + 0.34 * p, at) : this.play(clean ? k : `off${k}`, (clean ? 0.3 : 0.24) + 0.58 * p, at)) return;
    }
    if (sand && head !== 'putter') {
      if (this.play('blast', 0.45 + 0.5 * p, { rate: r })) return;
    } else if (head === 'putter') {
      if (this.play('putt', 0.22 + 0.6 * p, { rate: r })) return;
    } else if (head === 'wood') {
      if (this.play('driver', 0.35 + 0.65 * p, { rate: id === 'DR' ? r : r * 0.9 })) return;
    } else if (this.play(['PW', 'GW', 'SW', 'LW'].includes(id) || p < 0.4 ? 'wedge' : 'iron', 0.3 + 0.65 * p, { rate: r })) return;
    this.noise(0.05, { f0: 3000, q: 0.6, gain: 0.4 * p + 0.1 });
    this.tone(160, 0.1, { gain: 0.3 * p });
  }
  land(kind, hard = 1) {
    const h = clamp(hard, 0, 1);
    if (h < 0.02) return;
    if (kind === 'sand') this.play('stepsand', 0.3 + 0.5 * h, { rate: 0.8 });
    else this.play('land', (kind === 'green' ? 0.75 : 0.6) * h + 0.05, { rate: kind === 'green' ? 0.9 : 1.05 }) || this.tone(110, 0.1, { gain: 0.3 * h, f1: 60 });
  }
  clack(k = 1) {
    this.play('clack', 0.15 + 0.6 * clamp(k, 0, 1));
  }
  splash() {
    this.play('splash', 0.8) || this.noise(0.7, { type: 'lowpass', f0: 3200, f1: 300, gain: 0.4 });
  }
  tree() {
    this.play('tree', 0.6) || this.tone(310, 0.07, { type: 'square', gain: 0.1, f1: 180 });
  }
  cup() {
    this.play('cup', 0.95) || this.tone(700, 0.08, { type: 'triangle', gain: 0.18 });
  }
  lip() {
    this.play('putt', 0.3, { rate: 1.3 }) || this.tone(640, 0.05, { type: 'triangle', gain: 0.12 });
  }
  applause(size = 1) {
    this.play(size > 0.8 ? 'roar' : 'clap', size > 0.8 ? 0.55 : 0.25 + size * 0.3);
  }
  // a firework, however far up it is
  boom(far) {
    const g = clamp(30 / Math.max(far, 20), 0.12, 0.7);
    setTimeout(() => {
      this.noise(0.9, { type: 'lowpass', f0: 420, f1: 60, q: 0.5, gain: g });
      this.noise(1.3, { type: 'highpass', f0: 3800, f1: 6500, q: 0.4, gain: g * 0.09, attack: 0.25 });
    }, Math.min(400, far * 2.9));
  }
  groan() {
    this.play('groan', 0.45);
  }
}
