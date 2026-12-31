// Talking to the clubhouse computer: log in, save your golfer, find your friends. Everything still works without it.
import { wait } from './util.js';

const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const HOST = LOCAL ? location.origin : 'https://rtftylvjrycnclwajkwk.supabase.co';
const KEY = 'sb_publishable_ciPgeTxyBRC6vDzT5E5tAA_b5jGbiXF'; // public by design: it can only call the game's own functions
export const HOME = LOCAL ? `${location.origin}/` : 'https://tinymana.github.io/muni-star/';
const ME = 'munistar.me';

export class Offline extends Error {}
export class Closed extends Error {}
export const SAY = {
  shut: 'League night is not on right now.',
  name: 'Names are 2 to 16 letters or numbers.', pin: 'A PIN is 4 to 8 numbers.', clean: 'Pick another name. Everybody will see this one.', taken: 'Somebody already has that name.', nobody: 'Nobody here goes by that name.', login: 'You have been signed out. Log in again.',
  code: 'No game with that code.', full: 'That one is full.', started: 'They have already teed off.', few: 'You need at least two players.', teams: 'Two on two needs four players, two on each side.', over: 'That tournament has finished.', ends: 'Pick a later deadline.', many: 'You already have five tournaments running.', bad: 'That did not work. Try again.', size: 'That save was too big.',
  crewcode: 'No crew with that code.', crewfull: 'That crew already has eight.', increw: 'Leave your crew first.', crewname: 'Crew names are 3 to 18 letters or numbers.', crewtaken: 'Somebody already has that crew name.',
};

export class Net {
  constructor(G) {
    this.G = G;
    try {
      this.me = JSON.parse(localStorage.getItem(ME)) || null;
    } catch (e) {
      this.me = null;
    }
    addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && this.dirty && this.push(true));
  }
  store(v) {
    this.me = v;
    try {
      if (v) localStorage.setItem(ME, JSON.stringify(v));
      else localStorage.removeItem(ME);
    } catch (e) { /* signed in until the page closes */ }
  }
  async call(fn, a = {}, o = {}) {
    let r;
    for (let i = 0; ; i++) {
      try {
        r = await fetch(`${HOST}/rest/v1/rpc/muni_${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify(a), keepalive: !!o.last });
        if (r.status < 500) break;
      } catch (e) {
        r = null;
      }
      if (i >= (o.tries ?? 2) - 1) throw new Offline('no connection');
      await wait(700 * (i + 1));
    }
    if (r.status === 404) throw new Closed('not switched on');
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) throw new Error((d && d.message) || `status ${r.status}`);
    if (d.err === 'login') this.store(null);
    return d;
  }
  mine(fn, a, o) {
    return this.call(fn, { p_token: this.me ? this.me.token : '', ...a }, o);
  }

  // ---------- log in ----------
  async enter(fresh, name, pin) {
    const d = await this.call(fresh ? 'join' : 'login', { p_name: name, p_pin: pin });
    if (!d.err) this.store({ token: d.token, name: d.name });
    return d;
  }
  async leave() {
    if (this.dirty) await this.push().catch(() => {});
    const t = this.me && this.me.token;
    this.store(null);
    if (t) this.call('logout', { p_token: t }).catch(() => {});
  }

  // ---------- your golfer, on every phone you own ----------
  touch() {
    if (!this.me || this.quiet) return;
    this.dirty = true;
    clearTimeout(this.T);
    this.T = setTimeout(() => this.push().catch(() => {}), 5000);
  }
  async push(last) {
    if (!this.me) return;
    clearTimeout(this.T);
    this.dirty = false;
    const { muted, marks, world, top, newsSeen, season, stop, ...d } = this.G.career.d;
    try {
      await this.mine('save', { p_data: { ...d, saved: Date.now() } }, { last, tries: last ? 1 : 2 });
    } catch (e) {
      this.dirty = true;
      throw e;
    }
  }
  // whichever copy is newer wins; ask when they are different people
  async sync(ask) {
    const d = await this.mine('load');
    if (d.err) return d;
    const C = this.G.career, far = d.data, here = C.d.golfer;
    if (!far || !far.golfer) {
      C.d.owner = this.me.name;
      C.save();
      await this.push();
      return { same: true };
    }
    const mine = C.d.owner && C.d.owner.toLowerCase() === this.me.name.toLowerCase();
    let take = !here || (mine && (far.saved || 0) > (C.d.at || 0));
    if (here && !mine && here.name !== far.golfer.name) take = ask ? await ask(here, far.golfer) : true;
    else if (here && !mine) take = true;
    if (take) {
      this.quiet = true;
      C.adopt({ ...far, owner: this.me.name, course: this.G.course.id });
      this.quiet = false;
    } else {
      C.d.owner = this.me.name;
      C.save();
      await this.push();
    }
    return { took: take };
  }
}

// ---------- a live line between phones ----------
// Speaks just enough of Supabase Realtime: join one channel, shout on it, listen to it.
export class Line {
  constructor(topic, hear, up) {
    this.topic = `realtime:${topic}`;
    this.hear = hear;
    this.up = up || (() => {});
    this.n = 0;
    this.tries = 0;
    this.open();
  }
  open() {
    if (this.shut) return;
    const w = (this.w = new WebSocket(`${HOST.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${KEY}&vsn=1.0.0`));
    this.on = false;
    w.onopen = () => {
      this.raw(this.topic, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } });
      clearInterval(this.beat);
      this.beat = setInterval(() => this.raw('phoenix', 'heartbeat', {}), 25000);
    };
    w.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.topic !== this.topic) return;
      if (m.event === 'phx_reply' && !this.on && m.payload && m.payload.status === 'ok') {
        this.on = true;
        this.tries = 0;
        this.up();
      } else if (m.event === 'broadcast') this.hear(m.payload.payload || {});
      else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = () => {
      this.on = false;
      clearInterval(this.beat);
      if (!this.shut) setTimeout(() => this.open(), Math.min(12000, 700 * 2 ** this.tries++));
    };
  }
  raw(topic, event, payload) {
    if (this.w.readyState !== 1) return false;
    this.w.send(JSON.stringify({ topic, event, payload, ref: String(++this.n), join_ref: '1' }));
    return true;
  }
  say(payload) {
    return this.on && this.raw(this.topic, 'broadcast', { type: 'broadcast', event: 'm', payload });
  }
  close() {
    this.shut = true;
    clearInterval(this.beat);
    this.w.close();
  }
}
