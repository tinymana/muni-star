// The rest of your life. A job, a week, what a tee time costs, and whatever comes up on the day you wanted to play.
// Every nine you tee off uses up a day. So does going to work instead, and so does looking for a job.
import { makeRng } from './util.js';
import { COURSES } from './course.js';
import { punched } from './day.js';

// about a quarter of a green fee is the cart. Walk, or bring your own, and you do not pay it
const shed = (fee) => (fee > 3 ? Math.max(2, Math.round(fee / 4)) : 0);

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SLOTS = [
  { k: 'dawn', name: 'Dawn', at: '6:10', fee: 24 },
  { k: 'mid', name: 'Midday', at: '11:40', fee: 18 },
  { k: 'twi', name: 'Twilight', at: '5:20', fee: 12 },
];
// which tee times a shift costs you, and what to call it
const SHIFT = { D: { off: [1], text: 'nine to five' }, E: { off: [0, 1], text: 'five to one' }, L: { off: [2], text: 'two to ten' }, N: { off: [0], text: 'all night' }, '-': { off: [], text: '' }, F: { off: [], text: 'whenever you like' } };
// week runs Monday to Sunday. pay is for one shift. eye is how likely the boss is to work out that you were not sick
export const JOBS = [
  { id: 'dmv', name: 'DMV, window four', pay: 44, week: 'DDDDD--', eye: 0.12, about: 'Nobody checks if you are there.' },
  { id: 'donut', name: 'Night shift, donut shop', pay: 41, week: '-NNNNN-', eye: 0.3, about: 'You are asleep at dawn and you smell like glaze.' },
  { id: 'barber', name: 'Barber', pay: 42, week: '-DDDDD-', eye: 0.35, about: 'Every customer wants to talk about your swing.' },
  { id: 'sub', name: 'Substitute teacher', pay: 60, week: 'DDDDD--', call: 0.65, eye: 0.3, about: 'They call at six in the morning. Or they do not.' },
  { id: 'dentist', name: 'Dentist', pay: 62, week: 'DD-DD--', eye: 0.5, about: 'Closed Wednesdays. All dentists golf on Wednesdays.' },
  { id: 'dj', name: 'Wedding DJ', pay: 78, week: '----LLL', eye: 0.7, about: 'Weekdays free. Weekends belong to the bride.' },
  { id: 'greens', name: 'Greens crew at Mulligan', pay: 30, week: 'EEEEEE-', eye: 0.45, home: 'mulligan', play: 1, about: 'You cut tomorrow\u2019s holes, and everybody plays them. Mulligan is free.' },
  { id: 'ride', name: 'Rideshare driver', pay: 24, week: 'FFFFFFF', eye: 0, about: 'Work whenever. Your car smells like other people.' },
  { id: 'realty', name: 'Real estate agent', pay: 180, week: '--D--DD', luck: 0.4, eye: 0.25, about: 'Big check or no check. Mostly no check.' },
  { id: 'pizza', name: 'Pizza delivery', pay: 39, week: '--LLLLL', eye: 0.3, about: 'No twilight golf. All the pizza you can stand.' },
  { id: 'office', name: 'Regional manager of something', pay: 50, week: 'DDDDD--', eye: 0.55, about: 'Your boss golfs. That is not good news.' },
  { id: 'duck', name: 'Duck mascot, used car lot', pay: 60, week: '----DDD', eye: 0.4, about: 'It is hot in there. Kids hit you.' },
  { id: 'caddie', name: 'Caddie', pay: 26, week: 'E-EE-EE', eye: 0.4, play: 1, about: 'You read the putts. They hit them. They tip when it drops.' },
];
export const jobOf = (id) => JOBS.find((j) => j.id === id) || null;
const RAISE = 0.08, EVERY = 15, MAX = 6, FIRED = 3;
export const wage = (L) => (L.job ? Math.round(jobOf(L.job).pay * (1 + RAISE * Math.min(MAX, Math.floor((L.shifts || 0) / EVERY)))) : 0);

// What comes up. w is how often, and each one bends the day a little. o.open is the courses you can play, easiest first
const EVENTS = [
  { k: 'recital', w: 3, text: 'Your niece has a recital at six. You promised.', off: [2] },
  { k: 'inlaws', w: 3, text: 'Your in-laws land at dawn. Guess who is driving.', off: [0] },
  { k: 'plumber', w: 3, text: 'The plumber is coming between eight and four. So he says.', off: [1] },
  { k: 'booked', w: 4, need: 2, text: (c) => `A company outing booked out ${c}.`, shut: (o) => [o.open[0]] },
  { k: 'fancy', w: 3, need: 3, text: (c) => `Every easy course in town is full. The only opening is at ${c}.`, only: true },
  { k: 'cancel', w: 4, need: 2, text: (c) => `Somebody cancelled at ${c}. Half price today.`, half: true },
  { k: 'free', w: 2, text: 'A buddy owes you one. Your green fee is covered today.', free: true },
  { k: 'refund', w: 2, text: 'Your tax refund came. $60.', cash: 60 },
  { k: 'ticket', w: 2, text: 'You got a parking ticket. $15.', cash: -15 },
  { k: 'car', w: 2, need: 2, text: 'Your car will not start. A tow to anywhere but Mulligan is $20 extra.', tow: 20 },
  { k: 'power', w: 2, work: true, text: 'The power is out at work. Go home, you still get paid.', paid: true },
  { k: 'double', w: 2, work: true, text: 'Somebody called out. Go in today and they will pay you double.', twice: true },
  { k: 'holiday', w: 2, work: true, text: 'It is a holiday. No work, no pay, and the whole city wants to golf.', holiday: true },
  { k: 'boss', w: 2, work: true, text: 'Your boss left work early with a golf bag.', boss: true },
];

const seed = (L, salt = 0) => makeRng((Math.imul(L.seed || 1, 48271) ^ Math.imul((L.day || 0) + 1, 2654435761 | 0) ^ Math.imul(salt + 1, 40503)) | 0);
// everything about today, worked out from the day number, so looking twice never changes it. open: courses you have unlocked
export function dayOf(L, open) {
  const r = seed(L), wd = (L.day || 0) % 7, J = jobOf(L.job), o = { open: COURSES.filter((c) => open.includes(c.id)).map((c) => c.id) }, name = (id) => COURSES.find((c) => c.id === id).name;
  const A = r(), B = r(), C = r();
  let code = J ? J.week[wd] : '-';
  if (J && J.call && code !== '-' && r() > J.call) code = '-';
  const works = code !== '-' && code !== 'F';
  // roughly one day in three has something going on
  let ev = null;
  if (A < 0.36 && (L.day || 0) > 0) {
    const L2 = EVENTS.filter((e) => (!e.need || o.open.length >= e.need) && (!e.work || works)), sum = L2.reduce((a, e) => a + e.w, 0);
    let x = B * sum;
    ev = L2.find((e) => (x -= e.w) < 0) || null;
  }
  const at = ev && (ev.only ? o.open[Math.max(1, o.open.length - 1 - Math.floor(C * Math.min(2, o.open.length - 1)))] : ev.half ? o.open[1 + Math.floor(C * (o.open.length - 1))] : ev.shut ? o.open[0] : null);
  if (ev && ev.holiday) code = '-';
  if (ev && ev.paid) code = '-';
  const S = SHIFT[code], end = wd > 4 || (ev && ev.holiday), t = {};
  for (const c of COURSES) {
    if (!o.open.includes(c.id)) continue;
    const q = seed(L, 7 + COURSES.indexOf(c));
    t[c.id] = SLOTS.map((s, i) => {
      const full = q() > [0.44, 0.66, 0.62][i] - (end ? 0.14 : 0);
      let fee = s.fee * c.k * (end ? 1.25 : 1), why = ''; // why it is not the usual price, in a few words
      if (ev && ev.half && at === c.id) [fee, why] = [fee / 2, 'Half off, somebody cancelled'];
      if (J && J.home === c.id) [fee, why] = [0, 'You work here'];
      fee = Math.round(fee);
      if (ev && ev.free) [fee, why] = [0, 'A buddy owes you one'];
      if (ev && ev.tow && c.id !== 'mulligan') [fee, why] = [fee + ev.tow, `With a $${ev.tow} tow`];
      return { i, fee, why, full: full || (!!ev && ((ev.only && at !== c.id) || (!!ev.shut && at === c.id))), busy: !!(ev && ev.off && ev.off.includes(i)), work: S.off.includes(i) };
    });
    if (ev && (ev.half || ev.only) && at === c.id) t[c.id].forEach((s) => (s.full = false));
  }
  // there is always a way to play: if work and bad luck took everything, somebody calls with a twilight or a dawn
  const can = (s) => !s.full && !s.busy && !s.work;
  if (!Object.values(t).some((T) => T.some(can))) {
    const T = t[ev && ev.only ? at : ev && ev.shut ? o.open[1] : o.open[0]], s = [...T].reverse().find((x) => !x.work && !x.busy);
    if (s) s.full = false;
  }
  return { open: o.open, day: L.day || 0, wd, name: DAYS[wd], code, works: S.off.length > 0, flex: code === 'F', shift: S.text, ev, text: ev ? (typeof ev.text === 'function' ? ev.text(name(at)) : ev.text) : '', at, t };
}

// ---------- the week ----------
export const Life = {
  // on once two nines are behind you, unless you said golf is all you came for. If you already have a job you keep it
  get life() {
    const g = this.g;
    if (!g || this.d.free || (this.nines < 2 && !(g.life && g.life.job))) return null;
    return g.life || (g.life = { seed: (Math.random() * 1e9) | 0, day: 0, job: null, shifts: 0, bad: 0, out: null, new: 1 });
  },
  today_() {
    const L = this.life;
    const T = L && dayOf(L, COURSES.filter((c) => this.isOpen(c)).map((c) => c.id));
    if (T && this.muni.ch > 5 && T.t.mulligan) T.t.mulligan.forEach((s) => ([s.fee, s.why] = [0, 'You saved the place']));
    // the starter keeps one back for people he knows, and once you are one of the regulars you pay half
    const half = (q, why) => q.fee && ([q.fee, q.why] = [Math.round(q.fee / 2), q.why.startsWith('Half') ? 'Half off, twice' : why]);
    if (T) for (const c in T.t) {
      const k = this.known(c), s = k > 0 && !(T.ev && (T.ev.shut || T.ev.only)) && T.t[c].find((q) => q.full && !q.busy && !q.work);
      if (s) [s.full, s.kept] = [false, 1];
      if (k > 3) T.t[c].forEach((q) => half(q, 'Half off for regulars'));
    }
    if (T) for (const c in T.t) if (punched(c)) T.t[c].forEach((q) => half(q, 'Half off, punched greens'));
    if (T && this.has('guy')) Object.values(T.t).flat().forEach((s) => (s.fee = Math.round(s.fee * 0.75)));
    if (T) Object.values(T.t).flat().forEach((s) => {
      s.cart = shed(s.fee);
      if (this.mine) [s.fee, s.cart] = [s.fee - s.cart, 0];
    });
    return T;
  },
  cash(v) {
    this.g.money = Math.max(0, this.g.money + v);
    return v;
  },
  // money that turns up with the day itself, once
  wake() {
    const L = this.life, T = L && this.today_();
    if (!T || L.woke === L.day) return T;
    L.woke = L.day;
    if (T.ev && T.ev.cash) this.cash(T.ev.cash);
    this.save();
    return T;
  },
  // three jobs that are hiring today
  offers() {
    const L = this.life, r = seed(L, 99), pool = JOBS.filter((j) => j.id !== L.job && j.id !== L.last), out = [];
    while (out.length < 3) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    // one of the three is always work you can do yourself
    if (!out.some((j) => j.play)) { const q = pool.filter((j) => j.play); if (q.length) out[Math.floor(r() * 3)] = q[Math.floor(r() * q.length)]; }
    return out;
  },
  hire(id) {
    const L = this.life;
    Object.assign(L, { job: id, shifts: 0, bad: 0, new: 0, look: null });
    this.save();
  },
  // a day of interviews. No golf and no pay, and two days in three somebody is hiring
  hunt() {
    const L = this.life, r = seed(L, 55), lines = this.punch(false, 'You spent the day looking for work.');
    L.look = r() < 0.67 || (L.dry || 0) > 0 ? L.day : null;
    L.dry = L.look === null ? (L.dry || 0) + 1 : 0;
    lines.push([L.look === null ? 'Nobody is hiring. Try again tomorrow.' : 'Three places want you. The offers are only good today.', 0]);
    this.save();
    return lines;
  },
  // go in and earn it
  work() {
    return this.punch(true);
  },
  // flat broke still plays: an hour on the bunkers pays for a nine at the easiest course that will have you
  raking(T = this.today_()) {
    if (!T) return null;
    const ok = Object.values(T.t).flat().filter((s) => !s.full && !s.work && !s.busy);
    return ok.length && ok.every((s) => s.fee - s.cart > this.g.money) ? T.open[0] : null;
  },
  // teeing off: the fee, and what it does to your day. slot is 0, 1 or 2
  teeOff(id, slot, paid, walk) {
    const L = this.life;
    if (!L) return null;
    if (L.out) this.home_();
    const T = this.today_(), s = slot === 'rake' ? { fee: 0, work: false } : T.t[id][slot], fee = paid ? 0 : s.fee - (walk ? s.cart || 0 : 0);
    this.cash(-fee);
    L.out = { id, slot, fee, sick: s.work ? 1 : 0 };
    this.save();
    return L.out;
  },
  // home from the course. What the day paid, and whether anybody noticed
  home_() {
    const L = this.life;
    if (!L || !L.out) return [];
    const o = L.out;
    L.out = null;
    return this.punch(!o.sick, null, o);
  },
  // the end of a day, whatever you did with it. went: you did your shift
  punch(went, first = null, o = null) {
    const L = this.life, T = this.today_(), J = jobOf(L.job), out = [], r = seed(L, 31), day = Math.round(wage(L) * (this.has('worker') ? 1.15 : 1));
    if (first) out.push([first, 0]);
    if (J && T.ev && T.ev.paid) out.push(['Paid to go home', this.cash(day)]);
    else if (J && T.code !== '-') {
      if (went) {
        const luck = J.luck ? r() < J.luck : true, v = luck ? day * (T.ev && T.ev.twice && !o ? 2 : 1) : 0, was = wage(L);
        L.shifts++;
        out.push([J.luck ? (luck ? 'You closed a house' : 'Showed three houses, sold none') : T.flex ? 'Drove a few hours' : 'Your shift', this.cash(v)]);
        if (wage(L) > was) out.push([`You got a raise. $${wage(L)} a shift now.`, 0]);
      } else if (!T.flex) {
        const seen = r() < Math.min(0.92, (T.ev && T.ev.boss ? 0.9 : J.eye) * (o ? o.eye || 1 : 0.5)); // eye: how the call from work went
        out.push([o ? 'Called in sick' : 'Missed your shift', 0]);
        if (seen) {
          L.bad++;
          if (L.bad >= FIRED) {
            out.push([o ? 'Your boss saw your scorecard. You are fired.' : 'That was one shift too many. You are fired.', 0]);
            Object.assign(L, { last: L.job, job: null, shifts: 0, bad: 0 });
          } else out.push([L.bad === FIRED - 1 ? 'Your boss noticed the tan. One more and you are done.' : 'Your boss asked how you are feeling. Slowly.', 0]);
        }
      }
    }
    if (went && L.bad && L.shifts % 10 === 9) L.bad--; // they forget
    L.day++;
    this.save();
    return out;
  },
  quit() {
    const L = this.life;
    Object.assign(L, { last: L.job, job: null, shifts: 0, bad: 0 });
    this.save();
  },
};
