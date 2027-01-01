// Beers, smokes and the other kind of smokes. Every golfer is built for a different amount, and nobody can tell you how much: you find out.
// A little can settle your hands. Too much never helped anybody's short game. Water and a hot dog bring you back, and it all wears off
// by the hole. There is a switch in the clubhouse for people who would rather not, and then nobody at the course has any either.
import * as THREE from 'three';
import { clamp, lerp, damp, makeRng } from './util.js';
import { short } from './crew.js';

const pick = (L) => L[Math.floor(Math.random() * L.length)];
// the regulars who disappear into the bathroom for two holes. You cannot play this one, you can only stand near it
const WIRED = { mulligan: 'duck', coyote: 'rattler', harbor: 'skip', quarry: 'boomer', lagoon: 'maxie' };
const PLANS = ['boats', 'real estate', 'a podcast he is starting', 'opening a restaurant', 'how nobody has ever really hit a seven iron'];
const SAY = {
  one: ['Your shoulders come down an inch.', 'That helped. Nobody say anything.', 'Everything is a little further away. In a good way.'],
  two: ['Still good. Somehow better.', 'That was the right number.'],
  none: ['Nothing. You could do this all day.', 'You have a hollow leg, apparently.'],
  over: ['That was the wrong number of beers.', 'The cup has a friend now.', 'The ground is doing something.'],
  smoke: ['Your hands go quiet.', 'Okay. Okay. That is better.'],
  cough: ['You cough for a while. Everybody looks at something else.', 'That was a mistake, and it is still going on.'],
  kind: ['Oh. You can see which way the grass is growing.', 'The green is explaining itself to you.'],
  mean: ['Why is everybody looking at you? Nobody is looking at you.', 'Was that squirrel always there?'],
  lost: ['Wait. What hole is this?', 'You have been standing here for a while.', 'You had a thought about golf. It was a good one. It is gone.'],
};

// what one golfer is built for. Settled the day they are born, and never written down anywhere you can see
export function builtFor(g) {
  if (g.sys) return g.sys;
  let h = 7;
  for (const k in g.dna) h = (Math.imul(h, 31) + Math.round(g.dna[k] * 7)) | 0;
  for (const c of g.name || '') h = (Math.imul(h, 33) ^ c.charCodeAt(0)) | 0;
  const r = makeRng(h), b = r();
  // most people are a one beer golfer. Some are two. A few could drink the cart dry
  return (g.sys = { beer: b < 0.15 ? 0.5 : b < 0.58 ? 1 : b < 0.9 ? 2 : 4, smoke: r() > 0.35 ? 1 : 0, grass: r() > 0.42 ? 1 : 0, seen: {} });
}

export const Vice = {
  vices() {
    const r = this.round;
    return r && (r.vice || (r.vice = { b: 0, beers: 0, s: 0, smokes: 0, g: 0, last: -9 }));
  },
  // how far past the line you are. 0 is fine, 1 is a whole beer too many
  tooMuch() {
    const V = this.round && this.round.vice;
    return V && V.b > 0.05 ? Math.max(0, V.b - builtFor(this.career.g).beer - 0.1) : 0;
  },
  // what it does to a swing, a putt and your nerves, right now
  buzz() {
    const V = this.round && this.round.vice;
    if (!V) return null;
    const B = builtFor(this.career.g), o = { noise: 1, dev: 1, power: 1, pace: 1, form: 0, calm: 1, race: 0, line: false }, past = this.tooMuch();
    if (past > 0) {
      o.noise += 0.2 * past;
      o.dev += 0.16 * past;
      o.pace += 0.35 * past;
      o.calm = 0.35;
    } else if (V.b > 0.05) {
      const k = Math.min(V.b, 2);
      o.noise -= 0.045 * k;
      o.pace -= 0.07 * k;
      o.calm = 1 - 0.28 * k;
    }
    if (V.s > 0) {
      if (B.smoke) {
        o.calm *= 1 - 0.4 * V.s;
        o.noise *= 1 - 0.05 * V.s;
      } else o.race = Math.max(o.race, 0.3 * V.s);
    }
    if (V.g > 0) {
      o.power *= 1 - 0.03 * V.g;
      if (B.grass) {
        o.line = true;
        o.calm *= 0.7;
        o.pace *= 1 - 0.1 * V.g;
      } else o.race = Math.max(o.race, 0.46 * V.g);
    }
    if (V.full) o.form += 4;
    if (V.hang) o.form -= 3;
    return o;
  },
  // one goes down. k: what it was
  had(k) {
    const V = this.vices(), C = this.career, g = C.g, B = builtFor(g), i = this.round && this.round.i;
    if (!V) return;
    const later = (t, ms = 3200) => setTimeout(() => this.round && this.round.vice === V && this.tell(t, 3800, () => ['walk', 'drive'].includes(this.state)), ms);
    const was = this.tooMuch();
    if (k === 'beer') {
      V.b += 1;
      V.beers++;
      const now = this.tooMuch();
      if (now > 0) B.seen.beer = B.beer;
      else if (V.beers > 2) B.seen.beer = B.beer;
      later(now > 0 ? (was > 0 ? SAY.over[2] : pick(SAY.over)) : V.beers > 2 ? pick(SAY.none) : V.beers > 1 ? pick(SAY.two) : pick(SAY.one));
    } else if (k === 'smoke') {
      V.s = 1;
      V.smokes++;
      V.last = i;
      g.smokes = (g.smokes || 0) + 1;
      B.seen.smoke = 1;
      this.gas = Math.min(this.gas ?? 1, 0.72); // it costs you something too
      if (g.fit) g.fit = Math.max(0, Math.round((g.fit - 0.6) * 10) / 10);
      this.puffs();
      later(pick(B.smoke ? SAY.smoke : SAY.cough), 4200);
    } else if (k === 'grass') {
      V.g = 1;
      V.grass = 1;
      B.seen.grass = 1;
      this.puffs();
      later(pick(B.grass ? SAY.kind : SAY.mean), 4600);
    } else if (k === 'water') {
      const better = was > 0 || V.hang;
      V.b = Math.max(0, V.b - 1);
      V.hang = 0;
      if (better) later(this.tooMuch() > 0 ? 'Better. Not good. Better.' : 'There you are.');
    } else if (k === 'dog') {
      V.b = Math.max(0, V.b - 0.6);
      if (V.g > 0 && !V.full) {
        V.full = 1;
        later('That is the best hot dog anybody has ever made.');
      } else if (was > 0) later(this.tooMuch() > 0 ? 'Better. Not good. Better.' : 'There you are.');
    }
    C.save();
    this.sense();
  },
  // another hole, and a little less of everything
  viceHole(i) {
    const r = this.round, C = this.career;
    if (!r || r.cup || r.tenth || r.mode === 'live') return;
    if (!i && C.d.hang) {
      C.d.hang = 0;
      this.vices().hang = 3;
      setTimeout(() => this.round === r && this.tell('Your head hurts. The sun is very loud. Water would help.', 4200, () => ['walk', 'drive'].includes(this.state)), 9000);
    }
    this.bathroom(i);
    const V = r.vice;
    if (!V || !i) return;
    V.b = Math.max(0, V.b - 0.34);
    V.s = Math.max(0, V.s - 0.5);
    if (V.hang) V.hang--;
    const high = V.g;
    V.g = Math.max(0, V.g - 0.34);
    if (V.g < 0.05) V.g = 0;
    if (high > 0.6 && V.g) setTimeout(() => this.round === r && this.tell(builtFor(C.g).grass ? pick(SAY.lost) : 'Your heart would like to go home.', 3600, () => ['walk', 'drive'].includes(this.state)), 5200);
    // somebody who has had a lot of them notices when there has not been one
    else if (!V.s && (C.g.smokes || 0) > 7 && i - V.last > 3 && i > 3 && !V.itch) {
      V.itch = 1;
      setTimeout(() => this.round === r && this.tell('Your hands want something to do.', 3200, () => ['walk', 'drive'].includes(this.state)), 5200);
    }
  },
  // one of the regulars has been gone a while
  bathroom(i) {
    const r = this.round, W = this.crew, p = W && W.P && W.P.find((q) => q.w.id === WIRED[this.course.id]);
    if (!p || this.career.d.sober) return;
    if (!i) r.loo = Math.random() < 0.3 ? 2 + Math.floor(Math.random() * 4) : -9;
    if (r.loo === undefined) return;
    const n = short(p.name), say = (t) => setTimeout(() => this.round === r && this.tell(t, 4200, () => ['walk', 'drive'].includes(this.state)), 4600);
    p.wired = i === r.loo + 1 || i === r.loo + 2 ? 1 : i === r.loo + 3 ? -1 : 0;
    if (i === r.loo) say(`${n} has been in the bathroom for a while.`);
    else if (i === r.loo + 1) say(`${n} is back, and would like to talk about ${pick(PLANS).replace('he is', 'they are')}.`);
    else if (i === r.loo + 3) say(`${n} has stopped talking, and would like to go home now.`);
  },
  // the nine is over. Did you overdo it
  viceDone() {
    const r = this.round;
    if (r && r.vice && this.tooMuch() > 0.6) this.career.d.hang = 1;
  },
  // the person on the drink cart looks over both shoulders
  underCounter(P) {
    const V = this.vices(), g = this.career.g, k = P.k, S = Math.round(3 * k), F = Math.round(10 * k), shut = () => P.close();
    const buy = (what, v) => () => {
      shut();
      if (g.money < v) return void P.says('none');
      this.career.earn(-v);
      this.sfx.cash();
      this.man.treat(what === 'grass' ? 'joint' : 'smoke');
      this.had(what);
    };
    this.unchat();
    P.open = true;
    this.chat(P.name, 'looks over both shoulders', [V.smokes < 4 ? [`One smoke  $${S}`, buy('smoke', S)] : ['That is enough smokes', shut], V.grass ? ['You are still holding the last one', shut] : [`A funny one  $${F}`, buy('grass', F)], ['Never mind', shut, 'no']], 'penny');
  },
  // a little cloud, a couple of times
  puffs() {
    if (!this.cloud) {
      const c = document.createElement('canvas'), x = c.getContext('2d'), R = x.createRadialGradient(32, 32, 2, 32, 32, 31);
      c.width = c.height = 64;
      [[0, 0.5], [0.45, 0.22], [1, 0]].forEach(([a, b]) => R.addColorStop(a, `rgba(226,230,234,${b})`));
      x.fillStyle = R;
      x.fillRect(0, 0, 64, 64);
      const map = new THREE.CanvasTexture(c);
      this.cloud = Array.from({ length: 12 }, () => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
        s.visible = false;
        s.userData = { t: -1, v: new THREE.Vector3() };
        return s;
      });
    }
    this.cloudT = 0;
    this.cloudN = 0;
  },
  viceStep(dt) {
    const V = this.round && this.round.vice, past = V ? Math.min(this.tooMuch(), 2) : 0, high = V ? V.g : 0, t = this.t || 0;
    this.sway = damp(this.sway || 0, past, 1.2, dt);
    this.hazy = damp(this.hazy || 0, high, 0.8, dt);
    const u = this.world.post && this.world.post.final.uniforms.high;
    if (u) u.value.set(this.hazy < 0.01 ? 0 : this.hazy * (0.85 + 0.15 * Math.sin(t * 0.7)), t * 0.45);
    // smoke
    if (!this.cloud) return;
    if (this.cloudN < 12) {
      this.cloudT += dt;
      if (this.cloudT > 1.35 + Math.floor(this.cloudN / 6) * 1.5 + (this.cloudN % 6) * 0.11) {
        const s = this.cloud[this.cloudN++], h = this.man.B.head, q = s.userData, a = this.me.yaw;
        if (h) h.getWorldPosition(s.position);
        s.position.x += Math.sin(a) * 0.14;
        s.position.z += Math.cos(a) * 0.14;
        s.position.y += 0.02;
        q.t = 0;
        q.v.set(Math.sin(a) * 0.42 + (Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.1, Math.cos(a) * 0.42 + (Math.random() - 0.5) * 0.12);
        this.world.scene.add(s);
        s.visible = true;
      }
    }
    for (const s of this.cloud) {
      const q = s.userData;
      if (q.t < 0) continue;
      q.t += dt;
      const k = q.t / 2.6;
      if (k >= 1) { q.t = -1; s.visible = false; s.removeFromParent(); continue; }
      q.v.multiplyScalar(Math.exp(-1.5 * dt));
      s.position.addScaledVector(q.v, dt);
      s.position.y += dt * 0.11;
      s.scale.setScalar(lerp(0.07, 0.5, Math.sqrt(k)));
      s.material.opacity = 0.55 * (1 - k) * clamp(q.t / 0.15, 0, 1);
    }
  },
  // the view after one too many: it takes a moment to catch up, and it leans
  tilted(cam) {
    const k = this.sway || 0, h = this.hazy || 0, t = this.t || 0;
    if (k > 0.02) cam.rotateZ((Math.sin(t * 0.83) * 0.022 + Math.sin(t * 1.37 + 1) * 0.012) * k), cam.rotateY(Math.sin(t * 0.61) * 0.012 * k);
    if (h > 0.02) cam.rotateZ(Math.sin(t * 0.31) * 0.012 * h);
  },
  // nobody lets you drive like that. They turn it down, and you can feel the judgment
  governor(s) {
    const k = this.tooMuch();
    if (k <= 0) return s;
    const V = this.round.vice;
    if (!V.slow) {
      V.slow = 1;
      this.tell(`${this.staff().law.name} turned your cart down to walking speed. Water helps.`, 4200, () => this.state === 'drive');
    }
    return { x: clamp(s.x + Math.sin(this.t * 1.1) * 0.16 * Math.min(k, 1.5), -1, 1), y: s.y * 0.38 };
  },
  // what you have found out about yourself so far
  learnedLimits() {
    const g = this.career.g, s = g && g.sys, L = [];
    if (!s || this.career.d.sober) return '';
    if (s.seen.beer) L.push(s.beer < 1 ? 'Half a beer is plenty' : s.beer > 3 ? 'Hollow leg' : s.beer > 1 ? 'Two beer golfer' : 'One beer golfer');
    if (s.seen.smoke && !s.smoke) L.push('smoke makes you cough');
    if (s.seen.grass) L.push(s.grass ? 'the funny ones show you the line' : 'the funny ones are not for you');
    return L.length ? `${L.join(', ')}.`.replace(/^./, (x) => x.toUpperCase()) : '';
  },
};
