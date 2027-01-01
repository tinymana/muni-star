// Cousin Ricky. Some days he is in the lot with his trunk open, and everything in it is a bargain. Some of it is even real.
// What he sells you works fine until it does not.
import { Mate } from './mates.js';
import { FOUND, draw } from './bag.js';
import { golfBag } from './foot.js';
import { dayNo } from './day.js';
import { LOTS } from './course.js';
import { SKINS, HAIRCOL } from './human.js';
import { makeRng } from './util.js';
import { $ } from './ui.js';

const pick = (L, r = Math.random) => L[Math.floor(r() * L.length)];
const LOOK = { sex: 'male', build: 0.35, face: 1, skin: SKINS[2], hair: 'short', hairColor: HAIRCOL[0], stache: 1, beard: 0.5, hat: 'none', shades: 1, shirt: '#17181b', pattern: 'floral', shirt2: '#d9a441', out: 1, top: 'polo', bottom: 'pants', bottomColor: '#f0ead8', kicks: 'slides', shoes: '#17181b' };
const SAYS = {
  hi: 'Psst. Hey. You golf? Stupid question. Come look at this.', again: 'My favorite customer! Nobody followed you, right?', club: 'Tour issue. Fell off a truck. The truck was parked.', balls: 'A dozen balls. Barely wet.',
  bag: 'Mystery bag. No looking. I don\u2019t even know.', sold: 'Pleasure. If anybody asks, I\u2019m your cousin.', broke: 'Come back when your wallet\u2019s feeling better.', no: 'Your loss. Also, you never saw me.',
  done: 'That\u2019s all I got. Go on. Act natural.', bust: 'Broke? Never seen that club in my life. I sell car parts.',
};
// the club of the day: what it says on it, what it costs, and what it does until something falls off
export const HOT = {
  driver: ['a tour driver', 55, (M, c) => c.head === 'wood' && (M.power *= 1.03), 'The head of your new driver lands in the fairway. The ball does not.'],
  irons: ['forged irons', 60, (M, c) => c.head === 'iron' && ((M.dev *= 0.88), (M.noise *= 0.92)), 'The paint comes off your new irons. Under it, they are spoons.'],
  wedges: ['a tour wedge', 45, (M, c) => ['PW', 'GW', 'SW', 'LW'].includes(c.id) && (M.spin *= 1.1), 'Your new wedge folds in half. It was not made to touch the ground.'],
};
// in the lot today or not. About one day in three, at any course that has a lot
export const ricky = (id, day = dayNo()) => LOTS[id] && makeRng(day * 97 + [...id].reduce((a, c) => a * 7 + c.charCodeAt(0), 1))() < 0.34;

export const Trunk = {
  // everything a club out of a trunk does for you today
  hotMods(M) {
    const q = this.career.g.hot;
    if (q && this.club && HOT[q.k]) HOT[q.k][2](M, this.club);
    return M;
  },
  // a hole older. Then, one day, it is over
  hotHole() {
    const C = this.career, q = C.g.hot;
    if (!q || --q.left > 0) return;
    C.g.hot = null;
    C.d.bust = q.k;
    C.save();
    // news like that waits for some quiet, but it does come
    const r = this.round, go = () => {
      if (this.round !== r) return;
      if (!['walk', 'drive'].includes(this.state) || this.sfx.talking || this.callOn || this.asking || this.t < (this.sayEnd || 0) + 0.5) return void setTimeout(go, 600);
      this.sfx.bump(0.8);
      this.say(HOT[q.k][3], 5400);
    };
    setTimeout(go, 4000);
  },
  // is he here? If he is, he is across the aisle, pretending to look for something
  rickyIn(d) {
    const P = this.lot, C = this.career, day = dayNo(), id = this.course.id;
    if (!P.ricky || (!ricky(id) && !this.forceRicky)) return;
    const q = P.ricky, dl = C.d.deal && C.d.deal.day === day ? C.d.deal : (C.d.deal = { day, got: [] }), r = makeRng(day * 53 + 7);
    dl.club = pick(Object.keys(HOT), r);
    q.want = 1;
    q.tick(4);
    // the stock
    d.stock = [['#8f1a1f', 'TOUR'], ['#1d3f8f', 'TOUR']].map(([bag, t], i) => {
      const b = golfBag(this.world, { bag }, this.man, t);
      b.g.position.set(-0.1 + i * 0.06, q.tub.y + 0.13 + i * 0.1, q.tub.z - 0.16 + i * 0.3);
      b.g.rotation.set(0.1, i * 0.12, -Math.PI / 2 + 0.05);
      q.g.add(b.g);
      return b;
    });
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), v = q.L / 2 + 0.5, u = 0.95 * P.side, at = { x: q.px + u * c + v * s, z: q.pz - u * s + v * c };
    d.rick = new Mate(this, { name: C.d.cousin ? 'Cousin Ricky' : 'Some guy', look: LOOK, seat: 3, color: '#e9e4d2', near: 30 });
    d.rick.away = false;
    d.rick.load().then(() => { if (this.duty === d && d.rick.live) d.rick.put(at.x, at.z, Math.atan2(P.x - at.x, P.z - at.z)); });
    this.sfx.line('ricky');
  },
  rickyStep(dt, D) {
    const d = this.duty, m = d.rick;
    if (!m) return null;
    m.step(dt);
    if (m.live && m.mode === 'stand' && D(m) < 9) {
      const p = this.me, w = Math.atan2(p.x - m.x, p.z - m.z) - m.yaw, a = Math.atan2(Math.sin(w), Math.cos(w));
      if (Math.abs(a) > 0.06) m.yaw += a * (1 - Math.exp(-3 * dt)), m.stand();
      if (!d.psst && D(m) < 7 && !this.sfx.talking && $('#call').hidden && this.t > (this.sayEnd || 0)) {
        d.psst = 1;
        this.rickySays(this.career.d.bust ? 'bust' : this.career.d.cousin ? 'again' : 'hi');
        this.career.d.bust = null;
        this.career.save();
      }
    }
    return m.live && D(m) < 2.7 ? ['See what he has', () => this.rickyDeal()] : null;
  },
  rickySays(k) {
    const t = SAYS[k], n = this.sfx.speak('ricky', k) || 1.1 + t.length * 0.052;
    this.say(`${this.career.d.cousin ? 'Cousin Ricky' : 'Some guy'}: ${t}`, n * 1000 + 800);
    return n;
  },
  rickyDeal() {
    const d = this.duty, C = this.career, g = C.g, q = C.d.deal, club = HOT[q.club], left = [['club', `${club[0][0].toUpperCase()}${club[0].slice(1)}, $${club[1]}`, club[1]], ['balls', 'A dozen balls, $9', 9], ['bag', 'Mystery bag, $15', 15]].filter(([k]) => !q.got.includes(k));
    if (!left.length) return void this.rickySays('done');
    // you lean in
    d.view = this.lot.into(this.lot.ricky, -0.16 * this.lot.side, 0.5);
    const end = () => { this.unchat(); this.sfx.tick(); d.view = null; };
    this.chat(C.d.cousin ? 'Cousin Ricky' : 'Some guy', `You have $${g.money}`, [...left.map(([k, t, v]) => [t, () => { end(); this.rickySell(k, v); }]), ['Walk away', () => { end(); this.rickySays('no'); }, 'no']], 'law');
  },
  rickySell(k, v) {
    const C = this.career, g = C.g, q = C.d.deal;
    if (g.money < v) return void this.rickySays('broke');
    g.money -= v;
    q.got.push(k);
    this.sfx.cash();
    const n = this.rickySays(k);
    C.d.cousin = 1;
    let t = '';
    if (k === 'club') {
      // one in five really did fall off a truck
      if (Math.random() < 0.2 && g.gear[q.club] < 1) {
        g.gear[q.club] = 1;
        t = 'This one is real. Do not tell him.';
      } else g.hot = { k: q.club, left: 7 + Math.floor(Math.random() * 13) };
      this.kitOut && this.kitOut();
    } else if (k === 'balls') g.balls = C.balls + 12;
    else {
      const u = Math.random();
      if (u < 0.45) {
        const b = draw(this.course.id, Object.keys(FOUND).filter((z) => FOUND[z].w > 5 || FOUND[z].who)), s = C.found(b);
        t = `${FOUND[b].t}. ${FOUND[b].say}${s.fresh ? ' That is a new one for the shelf.' : ''}`;
      } else if (u < 0.6) {
        g.money += 40;
        t = 'Two twenties and a note that says "sorry, Denise."';
      } else if (u < 0.72) {
        g.balls = C.balls + 3;
        t = 'Three good balls and a parking ticket. His.';
      } else if (u < 0.86) t = 'One sock. It is a nice sock.';
      else t = 'It is another bag. There is nothing in that one either.';
    }
    C.save();
    setTimeout(() => {
      if (!this.duty) return;
      const m = this.rickySays('sold');
      if (t) setTimeout(() => this.duty && this.say(t, 2600 + t.length * 45), m * 1000 + 500);
    }, n * 1000 + 400);
  },
  rickyOut(d) {
    if (d.rick) d.rick.dispose();
    (d.stock || []).forEach((b) => b.g.dispose());
    if (d.rick && this.lot && this.lot.ricky) this.lot.ricky.want = 0;
  },
};
