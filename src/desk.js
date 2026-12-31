// The desk: whoever is the starter at this course. What they say and how they say it, and the figure of them standing by the first tee.
import { Mate } from './mates.js';
import { S } from './course.js';
import { LINES } from './audio.js';
import { staffOf } from './staff.js';
import { localsOf } from './locals.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// the same line goes by another name on some courses
export const also = (k) => (k.startsWith('hello_') ? 'hello' : k === 'houston' ? 'ob' : k);
const WALT = { short0: 'Short. Never up, never in.', long0: 'You hit that like it owed you money.', high0: 'High side. That’s the pro side.', low0: 'Low side. Never had a chance.', lazy: 'Lazy through it.', push: 'Pushed it.', pull: 'Pulled it.', quick: 'Quick.', over: 'Too big a swing.', heavy: 'Caught it heavy.' };
// what each kind of miss is asking for, whoever is telling you
export const FIX = { lazy: 'Flick up quicker to get all of it.', push: 'Flick straight up.', pull: 'Flick straight up.', quick: 'Swing between the beats.', over: 'Past the line it goes wild.', heavy: 'That happens less as you get better.' };

export const Desk = {
  staff() {
    return staffOf(this.course.id);
  },
  // the words for a line, as this course's starter would put it
  words(k) {
    return this.staff().starter.says[also(k)] || WALT[k] || LINES[k] || '';
  },
  // Walt's own calls name the side in the sentence. Everybody else says their piece, and the caption adds which way it went
  sided(k, tail, walt) {
    return [k, this.course.id === 'mulligan' ? walt : `${this.words(k)} ${tail}`, tail];
  },
  // the first thing you hear. New faces get the speech; after that it depends on the hour, and on how often you turn up
  hello() {
    const C = this.career, id = this.course.id, V = C.g.visits || (C.g.visits = {});
    // rounds from before anybody was counting
    if (V[id] === undefined) V[id] = (C.g.log || []).filter((e) => e.c === id).length;
    const n = V[id]++, was = C.d.hello, L = n < 1 ? ['hello'] : [n < 4 ? 'reg0' : n < 12 ? 'reg1' : 'reg2'];
    if (n > 0) {
      if (this.slot === 0) L.push('dawn');
      if (this.slot === 2) L.push('twi');
      if (n < 4 || n % 5 === 0) L.push('hello');
    }
    const k = pick(L.length > 1 ? L.filter((q) => q !== was) : L);
    C.d.hello = k;
    return k === 'hello' ? `hello_${id}` : k;
  },
  // their recordings are one file a course, so the first words wait a moment for it
  greet(k, ms) {
    const r = this.round;
    Promise.race([Promise.resolve(this.sfx.desk), new Promise((ok) => setTimeout(ok, 2500))]).then(() => {
      if (this.round !== r || !r || r.i || this.strokes) return;
      this.talk(k, ms);
      if (this.host) this.host.wave();
    });
  },
};

// in the flesh, between the cart and the first tee
export class Starter {
  constructor(G) {
    this.G = G;
    const s = G.staff().starter, walt = G.course.id === 'mulligan' && localsOf('quarry').find((q) => q.id === 'walt'); // he plays the Quarry on his day off
    if (!G.round || G.round.i > 0 || G.round.cup) return;
    const at = this.spot(G.hole);
    if (!at) return;
    const m = (this.mate = new Mate(G, { name: s.name, look: walt ? walt.look : s.look, seat: 1, color: '#e9e4d2', near: 40 }));
    m.away = false;
    m.load().then(() => {
      if (!m.live) return;
      m.put(at.x, at.z, at.a);
      m.man.mood = 0.35;
      if (this.owed) this.wave();
    });
  }
  // off the path and the tee, near enough to talk to, and in front of you as you step out of the cart
  spot(q) {
    const G = this.G, c = G.course, [tx, tz] = q.tee, me = G.me, dx = tx - me.x, dz = tz - me.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    let best = null, top = 1e9;
    for (let f = 2.6; f < 9; f += 0.5) for (let o = -5; o <= 5; o += 0.5) {
      if (Math.abs(o) < 1.1) continue;
      const x = me.x + ux * f - uz * o, z = me.z + uz * f + ux * o, sf = c.surfaceAt(x, z);
      if (![S.ROUGH, S.FAIRWAY, S.PATH].includes(sf) || !c.inBounds(x, z, 2) || Math.hypot(x - tx, z - tz) < 3.6) continue;
      if (Math.hypot(x - G.cart.x, z - G.cart.z) < 2.6 || c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < 1 + t.tr)) continue;
      // and never on the line you are about to hit down
      const gx = q.green[0] - tx, gz = q.green[1] - tz, gl = Math.hypot(gx, gz), along = ((x - tx) * gx + (z - tz) * gz) / gl, side = Math.abs((x - tx) * -gz + (z - tz) * gx) / gl;
      if (along > -1 && side < 3 + along * 0.2) continue;
      const v = Math.abs(f - 4.5) + Math.abs(Math.abs(o) - 1.5) * 1.6 + (sf === S.PATH ? 5 : 0) + (c.heightAt(x, z) - c.heightAt(me.x, me.z)) ** 2 * 6;
      if (v < top) [top, best] = [v, { x, z, a: Math.atan2(me.x - x, me.z - z) }];
    }
    return best;
  }
  wave() {
    this.owed = !this.mate || !this.mate.live;
    if (this.mate && this.mate.live) this.mate.hi = 2.4;
  }
  // they stay put while you play the first, and keep an eye on you
  tick(dt) {
    const m = this.mate, G = this.G;
    if (!m) return;
    if (!G.round || G.round.i > 0) return this.dispose();
    if (m.live && m.mode === 'stand' && !(m.hi > 0)) {
      const d = Math.hypot(G.me.x - m.x, G.me.z - m.z), w = Math.atan2(G.me.x - m.x, G.me.z - m.z) - m.yaw, a = Math.atan2(Math.sin(w), Math.cos(w));
      if (d < 60 && Math.abs(a) > 0.06) {
        m.yaw += a * (1 - Math.exp(-2.4 * dt));
        m.stand();
      }
      // solid enough that you walk round them
      if (G.state === 'walk' && d < 0.55) [G.me.x, G.me.z] = [m.x + ((G.me.x - m.x) / (d || 1)) * 0.55, m.z + ((G.me.z - m.z) / (d || 1)) * 0.55];
    }
    m.step(dt);
  }
  dispose() {
    if (this.mate) this.mate.dispose();
    this.mate = null;
  }
}
