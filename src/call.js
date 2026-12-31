// Somebody at home would like to know where you are. Once a round, on the middle holes, your watch rings. None of it touches your score.
import { $, h } from './ui.js';
import { PARTNER, MOM, CALLERS } from './lines.js';
import { faceOf, shell, glass } from './faces.js';

const TAU = Math.PI * 2;
const book = (who) => (who === 'mom' ? MOM : PARTNER);

export const Phone = {
  get caller() {
    const id = this.career.d.caller;
    return CALLERS[id] ? id : 'wife';
  },
  get callOn() {
    return !!(this.ring && this.ring.stage);
  },

  // a small panel for talking to somebody: what they said shows as a caption, your answers are buttons
  chat(name, sub, opts, cls = '') {
    const e = $('#call');
    e.className = cls;
    e.replaceChildren(h('div', { class: 'who' }, h('b', {}, name), sub && h('span', {}, sub)), h('div', { class: `ans${opts.length === 2 ? ' two' : ''}` }, opts.map(([t, fn, k], i) => h('button', { class: k || '', 'data-k': String(i + 1), onclick: (ev) => { ev.stopPropagation(); fn(); } }, t))));
    e.hidden = false;
  },
  unchat() {
    $('#call').hidden = true;
  },

  phoneStep(dt) {
    if (this.ring) return this.onCall(dt);
    const r = this.round, st = this.state;
    if (!r || r.mode === 'live' || this.mode === 'range' || this.mode === 'green' || !CALLERS[this.caller][1]) return;
    const P = r.phone || (r.phone = { at: this.planned().call, n: 0 });
    if (P.done || P.at < 0 || r.i < P.at || this.hushed()) return;
    if (!P.set) {
      P.set = 1;
      this.sfx.line(CALLERS[this.caller][1]);
    }
    const busy = !['walk', 'drive'].includes(st) || !!this.stuck_ || !!(this.temper && (this.temper.due || this.temper.back)) || (this.t || 0) < (this.sayEnd || 0) + 0.4 || this.sfx.talking || !$('#face').hidden || !$('#shot').hidden || !$('#call').hidden || !this.teed;
    this.hush = busy ? 0 : (this.hush || 0) + dt;
    if (this.hush > 1.6) this.ringUp();
  },
  ringUp() {
    const r = this.round, P = r.phone, B = book(this.caller), C = this.career, sky = this.sky || {};
    let k = 'vm';
    if (!P.miss) {
      const on = { moon: !!this.moon, night: !!sky.n && !this.moon, rain: !!sky.r }, fit = Object.keys(B).filter((q) => B[q].when && on[B[q].when]), seen = C.d.calls || (C.d.calls = []);
      const pool = Object.keys(B).filter((q) => q !== 'vm' && B[q].ask && !B[q].when && !seen.includes(q));
      const from = fit.length && Math.random() < 0.7 ? fit : pool;
      k = from[Math.floor(Math.random() * from.length)] || 'where';
      seen.push(k);
      while (seen.length > Object.keys(B).filter((q) => B[q].ask && !B[q].when).length - 3) seen.shift();
    }
    P.n++;
    C.g.calls = (C.g.calls || 0) + 1;
    this.ring = { k, q: B[k], who: this.caller, v: CALLERS[this.caller][1], stage: 'ring', t: 0, next: 0, up: this.upT > 0 };
    this.chat(CALLERS[this.caller][0], 'calling', [['Answer', () => this.pickUp(), 'yes'], ['Ignore', () => this.letRing(), 'no']], 'ring');
  },
  // the line goes dead
  hangUp(miss) {
    const P = this.round && this.round.phone;
    this.ring = null;
    this.hush = 0;
    this.watch.last = '';
    $('#watch').classList.remove('ringing');
    this.upT = 0;
    this.unchat();
    if (!P) return;
    if (miss && P.n < 2 && this.round.i < 8) {
      P.miss = 1;
      P.at = this.round.i + 1;
    } else P.done = 1;
  },
  letRing() {
    const q = this.ring;
    if (!q) return;
    this.sfx.hush();
    this.hangUp(true);
    this.say(`Missed call: ${CALLERS[q.who][0]}`, 2200);
  },
  pickUp() {
    const q = this.ring;
    if (!q || q.stage !== 'ring') return;
    this.sfx.hush();
    this.sfx.tick();
    q.stage = 'talk';
    q.t = 0;
    this.chat(CALLERS[q.who][0], 'on the line', []);
    q.wait = this.says(q.k, q.q.say) + 0.1;
    q.then = () => {
      q.stage = 'ask';
      q.t = 0;
      this.chat(CALLERS[q.who][0], 'on the line', q.q.ask.map(([t], i) => [t, () => this.answer(i)]));
    };
  },
  // their voice, or just the caption for as long as it takes to read
  says(k, text) {
    const d = this.sfx.onPhone(this.ring.v, k), s = d || 0.9 + text.length * 0.052;
    this.say(text, s * 1000 + 900);
    return s;
  },
  answer(i) {
    const q = this.ring;
    if (!q || q.stage !== 'ask') return;
    this.sfx.tick();
    q.stage = 'talk';
    q.t = 0;
    this.chat(CALLERS[q.who][0], 'on the line', []);
    q.wait = this.says(q.k + i, q.q.ask[i][1]) + 0.25;
    this.man.mood = 0.9;
    q.then = () => {
      this.sfx.click2();
      this.hangUp();
      setTimeout(() => (this.man.mood = undefined), 1800);
    };
  },
  onCall(dt) {
    const q = this.ring, st = this.state;
    q.t += dt;
    if (!this.round || $('#hud').hidden) {
      this.sfx.hush();
      return this.hangUp(q.stage === 'ring');
    }
    // over the ball you have other things on your mind
    if (!['walk', 'drive'].includes(st) && q.stage !== 'talk') {
      if (q.stage === 'ring') return this.letRing();
      return this.hangUp(true);
    }
    if (st === 'walk' || st === 'drive') this.upT = Math.max(this.upT, 0.4);
    if (q.stage === 'ring') {
      if (q.t >= q.next) {
        if (q.next > 8.5) return this.letRing();
        q.next += 2.9;
        this.sfx.ringing();
        if (navigator.vibrate) navigator.vibrate([180, 90, 180]);
      }
    } else if (q.stage === 'talk') {
      if (q.t >= q.wait) {
        const f = q.then;
        q.then = () => {};
        q.wait = 1e9;
        f();
      }
    } else if (q.t > 11) {
      const B = book(q.who);
      q.stage = 'talk';
      q.t = 0;
      this.chat(CALLERS[q.who][0], 'on the line', []);
      q.wait = this.says('quiet', B.quiet.say) + 0.3;
      q.then = () => {
        this.sfx.click2();
        this.hangUp();
      };
    }
  },
  // the dial while it rings: who it is, and a handset that shakes
  drawCall(cv) {
    $('#watch').classList.toggle('ringing', this.ring.stage === 'ring');
    const g = cv.getContext('2d'), R = cv.width / 2, q = this.ring, f = faceOf(this.career.face), on = q.stage === 'ring', t = this.t, name = CALLERS[q.who][0].toUpperCase();
    g.clearRect(0, 0, cv.width, cv.height);
    shell(g, R, f);
    g.save();
    glass(g, R, f);
    g.clip();
    g.fillStyle = '#07130d';
    g.fillRect(0, 0, R * 2, R * 2);
    if (on) for (let i = 0; i < 2; i++) {
      const u = (t * 0.7 + i / 2) % 1;
      g.beginPath();
      g.arc(R, R * 0.78, R * (0.2 + u * 0.6), 0, TAU);
      g.strokeStyle = `rgba(90, 230, 120, ${0.55 * (1 - u)})`;
      g.lineWidth = R * 0.045;
      g.stroke();
    }
    g.save();
    g.translate(R, R * 0.78);
    g.rotate(-0.7 + (on ? Math.sin(t * 34) * 0.16 * (Math.sin(t * 2.2) > -0.2 ? 1 : 0) : 0));
    g.beginPath();
    g.arc(0, 0, R * 0.27, 0, TAU);
    g.fillStyle = on ? '#2fbf5a' : '#dfff00';
    g.fill();
    // handset
    g.strokeStyle = g.fillStyle = on ? '#fff' : '#07130d';
    g.lineCap = 'round';
    g.lineWidth = R * 0.062;
    g.beginPath();
    g.arc(0, R * 0.075, R * 0.135, Math.PI * 1.13, Math.PI * 1.87);
    g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(s * R * 0.125, R * 0.045, R * 0.042, R * 0.058, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    g.textAlign = 'center';
    g.fillStyle = '#f8edd0';
    g.font = `italic 800 ${R * (name.length > 7 ? 0.23 : 0.3)}px Kanit, Arial Black`;
    g.fillText(name, R, R * 1.36);
    g.fillStyle = 'rgba(248, 237, 208, 0.75)';
    g.font = `700 ${R * 0.17}px "Barlow Condensed", Arial Narrow`;
    g.fillText(on ? 'CALLING' : `0:${String(Math.min(59, Math.floor(q.t))).padStart(2, '0')}`, R, R * 1.58);
    g.restore();
  },
};

// 1, 2 and 3 on a keyboard pick the answers
addEventListener('keydown', (e) => {
  const c = $('#call'), n = '123456'.indexOf(e.key);
  if (!c || c.hidden || n < 0 || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const b = c.querySelectorAll('button')[n];
  if (!b) return;
  e.stopImmediatePropagation();
  e.preventDefault();
  b.click();
}, true);
