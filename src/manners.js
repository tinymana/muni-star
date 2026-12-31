// Divots, rakes and ball marks. At Mulligan nobody expects much of you. The better the course, the more it notices,
// and by the Lagoon there is somebody behind every palm tree counting your divots. Clean up and that gets around too.
import { S, courseInfo } from './course.js';
import { localsOf } from './locals.js';
import { short } from './crew.js';
import { clamp } from './util.js';
import { $ } from './ui.js';

const hyp = Math.hypot;
export const STRICT = { mulligan: 0, coyote: 1, harbor: 2, quarry: 2, lagoon: 3, moon: 3 };
// who minds the most, when nobody who minds is standing next to you
const STICKLER = { mulligan: 'pak', coyote: 'lupe', harbor: 'renfro', quarry: 'walt', lagoon: 'finch', moon: 'kess' };
const KIND = { divot: 'div', sand: 'rake', mark: 'mark' }, LINE = [0.3, 1.2, 99, 99], LEAVE = 24;
// a divot left, a bunker not raked, a ball mark, mark your ball, and a clean nine. Recorded (tools/manners.py)
const F5 = (s) => Object.fromEntries(s.split(' | ').map((t, i) => [['div', 'rake', 'mark', 'line', 'neat'][i], t]));
const SAY = {
  duck: F5('Hey, you left your divot. A duck could trip on that. | You forgot to rake it! I fell in one of those once. | You left a dent in the green. The green remembers. | Your ball\u2019s kind of in my way. No rush. Okay, a little rush. | You fixed everything! The ducks said thank you.'),
  tiny: F5('Yo, big hole back there. Put the grass back, man. | Rake\u2019s right there, man. It doesn\u2019t bite. | You left a crater on that green. That\u2019s my thing. | Can you scoot that ball? I putt with my whole heart. | Not one mess out of you. My mama would like you.'),
  pak: F5('You left your divot. Were you raised in a barn? | Rake the bunker. I will wait. I will not wait long. | There is a hole in the green. You made it. Fix it. | Mark your ball, please. It is in my way. | You cleaned up after yourself. Good. That is the minimum.'),
  dusty: F5('Put that dirt back, kid. The desert\u2019s keeping count. | A bunker\u2019s just a small desert. Leave it how you found it. | That mark will be there longer than I will. Fix it. | Pick that ball up a minute, kid. I don\u2019t have many putts left. | You left no tracks out there. The desert respects that.'),
  rattler: F5('Step over your own divot next time. Or fix it. | I sleep in that bunker sometimes. Rake it. | You hit it, you heal it. That\u2019s the rule. | Move the ball, or I\u2019ll move it. | Clean round. Didn\u2019t hear a rattle out of me.'),
  lupe: F5('Ay, your divot. Who is going to fix that, me? | Rake your sand, please. I play there too. | Fix your ball mark. I set the record on that green. | Your ball is on my line. Mark it, please. | You left it nicer than you found it. I saw that.'),
  skip: F5('You left a hole in the deck back there, sailor. | Smooth that sand. It\u2019s not low tide. | That green\u2019s got a leak. Patch it up. | You\u2019re anchored on my line, sailor. Move along. | Shipshape, all the way round. Well done.'),
  renfro: F5('Divots! We talked about divots! Go back and fix it! | Rake the bunker! That\u2019s a lap! | Ball marks win championships! Fix it! | Mark your ball! That\u2019s day one stuff! | Nine clean holes! That\u2019s how you honor the game!'),
  nell: F5('You\u2019ve left your divot, dear. Pop it back, would you? | The rake, dear. It\u2019s not a decoration. | There\u2019s a little dent in the green, dear. It\u2019s yours. | Would you mark your ball, dear? I\u2019m terribly old. | You tidied up everywhere. Your mother did a lovely job.'),
  boomer: F5('I leave smaller holes with dynamite! Fill it in! | That bunker\u2019s a blast site! Rake it! | You cratered the green! And that\u2019s coming from me! | Clear the area! Your ball\u2019s in my blast zone! | No damage! None! I don\u2019t even know how you do that!'),
  walt: F5('Replace your divot, partner. I say it every morning. | There\u2019s a rake by every bunker. I put them there. | Fix your ball mark. The sign says so. I wrote the sign. | Mark your ball, partner. Rule fourteen. | You replaced every divot. Forty years, I could cry.'),
  gwen: F5('Fix that divot. Things roll downhill here. | Rake it. Somebody\u2019s landing in there next. | That dent on the green is yours. Own it. | Your ball\u2019s on my line. Mark it. I don\u2019t putt around. | Clean. All nine. You\u2019d make a good climber.'),
  gator: F5('Put that swamp back where you got it. | Rake it out, now. Somethin\u2019ll lay eggs in there. | You poked a hole in my green. Plug it. | Scoot that ball, or I\u2019m feedin\u2019 it to somebody. | You didn\u2019t leave nothin\u2019 behind. Smart. Leaves no scent.'),
  maxie: F5('Darling. The divot. We are not animals. | Rake the sand, darling. It looks like a crime scene. | You\u2019ve scarred the green. Even I use a tool for that. | Your ball is standing in my light, darling. Mark it. | Spotless. Divine. I almost took credit for it.'),
  finch: F5('You have removed forty grams of turf. Replace it. | An unraked bunker adds point four strokes. To me. | That pitch mark takes three weeks to heal. Or five seconds. | Your ball is on my line. The odds were excellent. | Zero marks left behind. That is two deviations above the mean.'),
  zip: F5('Whoa, that divot\u2019s still floating away! Go get it! | Your footprints\u2019ll be up here a million years, man. Rake it! | Moon\u2019s got enough craters, man. Fix that one! | Hey, your ball\u2019s in my orbit! Mark it! | No new craters! The moon says hi!'),
  reyes: F5('Please return your divot to its upright position. | This bunker is not cleared for departure. Rake it. | We have damage on the landing strip. Please repair it. | Your ball is parked on my runway. Kindly taxi. | A spotless flight. The cleaning crew sends its thanks.'),
  kess: F5('You left a divot on my base. Fix it. | Rake that bunker. That was an order. | There is a new crater on my green. Explain it. | Mark your ball. Now, please. | No damage reported. I checked twice. Dismissed.'),
};

export class Manners {
  constructor(G) {
    this.G = G;
    this.r = G.round.mn || (G.round.mn = { made: 0, left: 0, line: 0, fined: 0 });
    this.tier = STRICT[G.course.id] || 0;
    this.L = []; // what you have done to the place and not put right
    this.wait = 0;
    G.sfx.sheet(`manners_${G.course.id}`);
  }
  // against the clock, for a cup or with friends, nobody is out here grading you
  get on() {
    const G = this.G, r = G.round;
    return !!r && ['casual', 'match', 'skins', 'open'].includes(r.mode) && !r.league && !(G.crew && !G.crew.concede);
  }
  // playing with people who will putt over your ball or not at all
  get manual() {
    return !!(this.G.crew && this.G.crew.concede);
  }
  hole() {
    this.up = this.want = null;
    this.asked = this.gave = false;
    this.wait = 0;
  }
  made(s) {
    this.r.made++;
    // a ball mark is news to you until you walk up and see it
    this.L.push({ s, near: s.k !== 'mark' });
  }
  tick(dt) {
    const G = this.G, st = G.state, p = st === 'drive' ? G.cart : G.me;
    if (!this.on) return;
    if (this.up) this.lifted(st);
    if (['walk', 'drive'].includes(st) && !G.dip) {
      const all = G.career.scars;
      for (const q of [...this.L]) {
        const d = hyp(q.s.x - p.x, q.s.z - p.z);
        if (q.s.ok || !all.includes(q.s)) {
          this.L.splice(this.L.indexOf(q), 1);
          // told off, and you went back and did it. That is all anybody wanted
          if (q.told) this.r.left--, G.say('Somebody nods at you from a long way off.', 2600);
        } else if (!q.told) {
          if (d < 8) q.near = true;
          if (q.near && d > LEAVE) this.left(q);
        }
      }
    }
    const n = this.next;
    if (!n || !['walk', 'drive'].includes(st) || G.stuck_ || G.callOn || G.asking || G.sfx.talking || !$('#call').hidden || G.t < (G.sayEnd || 0) + 0.3) return;
    this.next = null;
    if (n.t) return void G.say(n.t, 4400);
    if (G.t - n.at < 14 || n.fine) this.speak(n.k, n.fine);
  }
  // you walked away from it
  left(q) {
    const G = this.G, t = this.tier, n = ++this.r.left;
    q.told = 1;
    const heard = t === 0 ? n === 3 : t === 1 ? n % 2 === 1 : n < 7, cost = [0, 0.5, 1, 1.5][t];
    if (n > 1 && cost) G.career.know(G.course.id, -cost);
    const fine = t > 1 && n >= 6 - t && !this.r.fined && G.career.g.money > 0;
    if (t) G.hint('rude', 'They notice here. Fix what you break and they warm up to you. Leave it and they talk.', 5200, () => ['walk', 'drive'].includes(G.state));
    if (heard || fine) this.next = { k: KIND[q.s.k], at: G.t, fine };
  }
  // whoever is nearest and knows your name. Failing that, somebody two fairways over with good eyes
  // nobody says the same thing twice in a round
  who(k) {
    const G = this.G, said = this.said || (this.said = {}), near = (p) => p.w && SAY[p.w.id] && p.mate.live, C = G.crew && G.crew.concede ? G.crew.P.filter(near) : [], A = G.ahead && !G.ahead.away ? G.ahead.P.filter((p) => near(p) && p.home && p.mate.far() < 150) : [];
    const p = [...C, ...A].filter((q) => !said[`${q.w.id}_${k}`]).sort((a, b) => a.mate.far() - b.mate.far())[0];
    if (p) return { id: p.w.id, name: short(p.name), mate: p.mate, far: p.mate.far() };
    const w = localsOf(G.course.id).filter((q) => !said[`${q.id}_${k}`] && !C.some((o) => o.w.id === q.id)).sort((a, b) => (b.id === STICKLER[G.course.id]) - (a.id === STICKLER[G.course.id]))[0];
    return w && { id: w.id, name: short(w.name), mate: null, far: 120 };
  }
  speak(k, fine, face = 3) {
    const G = this.G, w = this.who(k), sheet = `manners_${G.course.id}`;
    if (!w) return void (fine && this.ticket());
    const t = SAY[w.id][k], key = `${w.id}_${k}`, d = w.far < 45 ? G.sfx.speak(sheet, key) : G.sfx.yell(key, w.mate ? 0 : Math.random() < 0.5 ? -0.6 : 0.6, 0.8, sheet) || 0;
    G.say(`${w.name}${w.mate ? '' : ', from the next fairway'}: ${t}`, Math.max(d * 1000 + 700, 1900 + t.length * 55));
    this.said[key] = 1;
    if (w.mate) G.showFace(w.name, face, w.mate);
    if (face === 3 && this.tier > 1 && this.r.left > 2) G.career.sore(w.id, 1);
    if (fine) this.ticket();
    return w;
  }
  // the rake fund
  ticket() {
    const G = this.G, g = G.career.g, v = Math.min(g.money, Math.round(15 * courseInfo(G.course.id).k));
    this.r.fined = 1;
    g.money -= v;
    g.fines = (g.fines || 0) + v;
    G.career.save();
    this.next = { t: `${G.staff().law.name} writes you up. $${v} for the rake fund.`, at: G.t };
  }

  // ---------- your ball is in somebody's way ----------
  // the one about to putt waits for you to mark it, and not forever. Says true while they do
  blocks(p, dt) {
    const G = this.G, c = G.course, b = G.ball, a = p.ball, pin = c.pin;
    this.want = null;
    if (!this.on || this.gave || this.up || !['walk'].includes(G.state) || !b || !G.strokes || !a || !p.n || c.surfaceAt(b.x, b.z) !== S.GREEN || c.surfaceAt(a.x, a.z) !== S.GREEN) return false;
    // how far your ball is off the line from theirs to the hole
    const dx = pin.x - a.x, dz = pin.z - a.z, u = clamp(((b.x - a.x) * dx + (b.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (hyp(b.x - a.x - dx * u, b.z - a.z - dz * u) > LINE[this.tier]) return false;
    this.want = p;
    G.hint('mark', 'They putt first. Mark your ball so it is out of the way.', 4200, () => !!this.want);
    this.wait += dt * (hyp(G.me.x - b.x, G.me.z - b.z) < 9 ? 1 : 0.45);
    if (this.wait > 7 && !this.asked) {
      this.asked = true;
      this.speak('line');
    }
    if (this.wait < 14) return true;
    // they putt around it, and they do not forget it
    this.gave = true;
    this.want = null;
    if (this.tier) this.r.left++, G.career.know(G.course.id, -0.5 * this.tier);
    return false;
  }
  canMark(p) {
    const b = this.G.ball;
    return !!this.want && !!b && hyp(p.x - b.x, p.z - b.z) < 5;
  }
  mark() {
    const G = this.G, b = G.ball;
    this.want = null;
    G.finds && G.finds.stoop({ x: b.x, z: b.z, then: () => {
      this.up = `${b.x.toFixed(2)},${b.z.toFixed(2)}`;
      G.mkAt = null;
      G.world.ball.visible = false;
      G.sfx.tick();
    } });
  }
  // in your pocket until it is your turn
  lifted(st) {
    const G = this.G, b = G.ball;
    if (!b || `${b.x.toFixed(2)},${b.z.toFixed(2)}` !== this.up) return void (this.up = null);
    if (['walk', 'fix', 'bag', 'drive'].includes(st)) G.world.ball.visible = false;
    else {
      G.world.ball.visible = true;
      this.up = null;
    }
  }

  // ---------- nine holes later ----------
  done() {
    const G = this.G, r = this.r, t = this.tier, out = [];
    if (!this.on || r.made < 3) return out;
    if (r.left < 1) {
      G.career.know(G.course.id, 1 + t);
      const w = this.who('neat');
      if (w) out.push(`${w.name}: ${SAY[w.id].neat}`);
      if (w) setTimeout(() => G.sfx.speak(`manners_${G.course.id}`, `${w.id}_neat`), 2600);
    } else if (t) out.push(r.left === 1 ? 'One mess left behind. Somebody saw.' : `${r.left} messes left behind. That gets around.`);
    return out;
  }
}
