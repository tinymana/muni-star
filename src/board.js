// One record board that every phone shares: who holds what, and telling you when somebody takes yours.
import { courseInfo } from './course.js';
import { h } from './ui.js';
import { Closed } from './net.js';

const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
export const tellNews = (q) => {
  const c = courseInfo(q.course).name, was = 'Your record was';
  if (q.kind === 'low') return `${q.by} shot ${q.v} at ${c}. ${was} ${q.was}.`;
  if (q.kind === 'drive') return `${q.by} drove it ${q.v} yards at ${c}. ${was} ${q.was}.`;
  if (q.kind === 'putt') return `${q.by} holed a ${q.v} foot putt at ${c}. ${was} ${q.was}.`;
  return `${q.by} hit it to ${q.v} ${q.v === 1 ? 'foot' : 'feet'} on hole ${q.kind.slice(3)} at ${c}. ${was} ${q.was}.`;
};

export const Board = {
  // the latest from the clubhouse. Quietly keeps the last copy when there is no signal
  async pull(course = null, fresh) {
    const C = this.career, who = this.net.me ? this.net.me.name : '', now = Date.now();
    if (!fresh && !course && this.pulled && this.pulled.who === who && now - this.pulled.at < 45000) return true;
    try {
      const d = await this.net.call('board', { p_token: this.net.me ? this.net.me.token : null, p_course: course });
      if (!d.marks) return false;
      this.pulled = { who, at: now };
      C.d.world = d.marks;
      C.d.season = d.season || null;
      if (d.top) (C.d.top || (C.d.top = {}))[course] = d.top;
      if (d.stop) (C.d.stop || (C.d.stop = {}))[course] = d.stop;
      C.write();
      return true;
    } catch (e) {
      if (e instanceof Closed) C.d.world = C.d.season = null; // not switched on: this phone keeps its own board
      return false;
    }
  },
  hearMark(course, k, d) {
    const W = this.career.d.world;
    if (W && W[course] && W[course][k] && d.v) W[course][k] = { v: d.v, who: d.who, mine: d.mine, real: true };
    const s = d.season, Z = this.career.d.season && this.career.d.season.marks[course];
    if (Z && Z[k] && s && s.v) Z[k] = { v: s.v, who: s.who, mine: s.mine, real: true };
    this.career.write();
  },

  // ---------- this round ----------
  counts(r = this.round) {
    return !!(r && this.career.d.world && !r.redo && r.kind !== 'scramble');
  },
  // the clubhouse writes down that you teed off
  async signIn(r = this.round) {
    if (!r || !this.net.me || !this.counts(r)) return null;
    if (r.rid) return r.rid;
    if (this.signing_ && this.signing_.r === r) return this.signing_.p;
    const p = this.net.mine('round', { p_course: this.course.id }).then((d) => {
      this.signing_ = null;
      if (d.id) r.rid = d.id;
      return r.rid || null;
    }, (e) => {
      this.signing_ = null;
      throw e;
    });
    this.signing_ = { r, p };
    return p;
  },
  tryRecord(k, v, lower, text) {
    if (this.round && this.round.tenth) return;
    const C = this.career, r = this.round, b = C.board[k], z = C.seasonOf(this.course.id), better = (q) => !!q && (lower ? v < q.v : v > q.v), all = better(b);
    if (!all && !better(z && z[k])) return;
    const cheer = (label, from, own, what = 'Course record') => {
      r.recs = (r.recs || 0) + 1;
      r.news.push(`${label}: ${text}, beating ${own ? 'your own' : from}.`);
      this.shout(what, `${label}: ${text}`, 3800);
      if (what === 'Course record') this.sfx.voice('record');
      if (k === 'drive' && what === 'Course record') this.outdriven(this.net.me && C.d.world ? this.net.me.name : C.g.name);
      this.sfx.applause(what === 'Course record' ? 1 : 0.6);
    };
    if (r.redo) return;
    if (!C.d.world) {
      const o = C.record(k, v, lower);
      if (o) setTimeout(() => cheer(o.label, o.who), 2300);
      return;
    }
    if (!this.net.me) {
      if (!all) return;
      r.news.push(`${b.label}: ${text}. That beats ${b.who}. Log in before you play and it goes on the board.`);
      setTimeout(() => this.shout('Better than the record', 'Log in to put your name on the board', 3800), 2300);
      return;
    }
    const at = performance.now(), course = this.course.id;
    this.claim(r, course, { k, v }).then((d) => {
      if (d && d.took) setTimeout(() => cheer(b.label, d.from, !d.from), Math.max(0, 2300 - (performance.now() - at)));
      else if (d && d.season && d.season.took) setTimeout(() => cheer(`${b.label} this season`, d.season.from, !d.season.from, 'Season record'), Math.max(0, 2300 - (performance.now() - at)));
      else if (d === null) setTimeout(() => this.say('No signal. That one goes on the board when you are back.', 4200), 2300);
    });
  },
  // took it, did not, or null when it has to wait for a signal
  async claim(r, course, q) {
    try {
      const id = await this.signIn(r), d = id && (await this.net.mine('mark', { p_round: id, p_kind: q.k, p_v: q.v }));
      if (!d || d.err) return false;
      this.hearMark(course, q.k, d);
      return d;
    } catch (e) {
      (r.claims || (r.claims = [])).push(q);
      this.keep();
      return null;
    }
  },
  async settleClaims(r, course) {
    const L = r.claims || [];
    r.claims = [];
    for (const q of L) await this.claim(r, course, q);
  },
  // the ninth hole is in: hand over the card and wait for the answer
  signCard() {
    const r = this.round, course = this.course.id;
    this.signed = null;
    if (!this.net.me || !this.counts(r) || r.gimme) return;
    const card = [...r.me];
    this.handing = (async () => {
      await this.settleClaims(r, course);
      const id = await this.signIn(r), d = id && (await this.net.mine('card', { p_round: id, p_card: card }, { tries: 3 }));
      if (!d || d.err) return;
      this.hearMark(course, 'low', d);
      this.signed = { ...d, r };
      if (d.took || (d.season && d.season.took)) r.recs = (r.recs || 0) + 1;
    })().catch(() => {}).finally(() => (this.handing = null));
  },
  // what the card did to the board: { who, v } of the record you broke, or null
  brokeIt(tot, lines) {
    const C = this.career, r = this.round, low = C.board.low;
    if (!C.d.world) return r.gimme || r.redo ? null : C.record('low', tot, true);
    const s = this.signed && this.signed.r === r ? this.signed : null, z = s && s.season;
    if (z && z.rank) {
      if (z.took && !s.took) lines.unshift(`Low round of the season. ${z.from ? `${z.from} had` : 'You had'} ${z.was}.`);
      lines.push(z.gain > 0 ? `${z.gain} season points. You are ${nth(z.rank)} with ${z.pts.toLocaleString('en-US')}.` : `${nth(z.rank)} this season with ${z.pts.toLocaleString('en-US')} points.`);
    }
    if (s && s.took) return { label: 'Low round', who: s.from || 'You', v: s.was };
    if (s && s.pos <= 25) lines.push(s.pos === 1 ? 'Nobody but the regulars has gone lower here.' : `${nth(s.pos)} best of everyone who has played here.`);
    if (!s && tot < low.v) lines.unshift(r.redo ? `That beats the course record, but you ${r.mull ? 'used your mulligan' : 'took a breakfast ball'}.` : r.gimme ? 'That beats the course record, but you picked one up.' : this.net.me ? 'That beats the course record, but the clubhouse could not be reached to sign for it.' : 'That beats the course record. Log in before you play and your name goes on the board.');
    return null;
  },

  // ---------- somebody beat you ----------
  async fetchNews(el) {
    if (!this.net.me || !this.career.d.world) return;
    let d;
    try {
      d = await this.net.mine('news', { p_seen: this.career.d.newsSeen || 0 });
    } catch (e) {
      return;
    }
    if (!d.news || !d.news.length || !el.isConnected) return;
    const done = () => {
      this.career.d.newsSeen = d.news[0].id;
      this.career.save();
      this.net.mine('news', { p_seen: d.news[0].id }).catch(() => {});
      box.remove();
    };
    const first = d.news[0], box = h('div', { class: 'beaten', role: 'status' }, h('b', {}, d.news.length > 1 ? `${d.news.length} of your records fell` : 'Your record fell'), d.news.slice(0, 3).map((q) => h('p', {}, tellNews(q))), h('div', { class: 'cols' }, h('button', { class: 'btn', onclick: () => { done(); this.go(first.course); } }, 'Win it back'), h('button', { class: 'btn', onclick: done }, 'Later')));
    el.prepend(box);
    this.sfx.groan();
  },
};
