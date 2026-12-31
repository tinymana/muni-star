// Running errands: the cork board by the first tee, the cards in your pocket while you play, and the page in the clubhouse.
// Who wants what, and what it is worth, is in favors.js
import * as THREE from 'three';
import { Menus, h, $ } from './ui.js';
import { WHAT, KNOWN, HOUND, TAB, LESSON, POCKET, faceIn, need } from './favors.js';
import { COURSES, courseInfo, S } from './course.js';
import { localsOf } from './locals.js';
import { staffOf } from './staff.js';
import { STATS } from './career.js';
import { LOOK as PENNY_LOOK } from './penny.js';
import { clamp, toYards } from './util.js';
import { CLUBS, simulate } from './physics.js';

const hyp = Math.hypot, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), low = (t) => t[0].toLowerCase() + t.slice(1);
const whose = (n) => `${n.replace(/^(Coach|Old|Professor|Captain|Major|Gravel) /, '').replace(/ the Starter$/, '').split(/ (?=[A-Z])/)[n.startsWith('Mrs') || n.startsWith('Miss') ? 1 : 0]}`;
export const nick = (n) => (/^(Mrs|Miss)/.test(n) ? n : whose(n));
const list = (L) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
const FLAT = { heightAt: () => 0, surfaceAt: () => S.FAIRWAY, gradAt: (x, z, g) => { g.x = g.z = 0; return g; }, inBounds: () => true, isWater: () => false, hasWater: false, waterLevel: -99, treesNear: () => [], pin: { x: 1e5, y: 0, z: 1e5 } };
// the ones worth counting out loud
const TALLY = { rake: 'bunkers', fix: 'fixed', nine: 'nines', birdie: 'birdies', bomb: 'drives', punch: 'punches', sand: 'out of the sand', range: 'balls', pick: 'hits' };

// what a favor looks like in your pocket: how far along, and where
export const Errands = {
  // a drive you would tell somebody about, for you, today
  big() {
    const C = this.career, k = `${C.g.dna.power}|${C.g.clubs && C.g.clubs.driver}|${this.course.id}`;
    if (this.bigK && this.bigK[0] === k) return this.bigK[1];
    const was = [this.club, this.lie, this.mode, this.shape, this.aim];
    let y = 230;
    try {
      [this.club, this.lie, this.mode, this.shape, this.aim] = [CLUBS[0], S.TEE, 'range', 'normal', 0];
      const p = simulate(FLAT, { x: 0, z: 0 }, this.launch(1, 0, () => 0.5), { x: 0, z: 0 }, { cup: false, every: 90 });
      y = toYards(hyp(p.rest.x, p.rest.z));
    } catch (e) { /* a round number will do */ }
    [this.club, this.lie, this.mode, this.shape, this.aim] = was;
    this.bigK = [k, Math.round((y * 0.98) / 5) * 5];
    return this.bigK[1];
  },
  wants(f) {
    return f.kind === 'bomb' ? `Drive it ${this.big()} yards or more and stay in the fairway${f.n > 1 ? ', twice' : ''}` : WHAT[f.kind](f.n);
  },
  // the holes that still have something for you
  where(f) {
    if (this.course.id !== f.c || !['rake', 'fix'].includes(f.kind)) return '';
    const L = [...new Set(this.career.scars.filter((s) => !s.ok && (s.k === 'sand') === (f.kind === 'rake')).map((s) => this.holeAt(s.x, s.z)))].sort((a, b) => a - b);
    return L.length ? `${f.kind === 'rake' ? 'There are messy ones' : 'There is damage'} on ${list(L.map(String))}.` : '';
  },
  holeAt(x, z) {
    let best = 1, top = 1e9;
    for (const q of this.course.holes) {
      const [ax, az] = q.tee, [bx, bz] = q.green, dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = hyp(x - ax - dx * u, z - az - dz * u);
      if (d < top) [top, best] = [d, q.n];
    }
    return best;
  },
  // nobody can rake a clean bunker. Leave enough of a mess out there, on the holes you have not played yet
  litter(f) {
    if (!['rake', 'fix'].includes(f.kind) || f.c !== this.course.id || !this.world) return;
    const c = this.course, L = this.career.scars, sand = f.kind === 'rake', from = this.round ? this.round.i + (this.teed ? 1 : 0) : 0, mine = (s) => !s.ok && (s.k === 'sand') === sand && this.holeAt(s.x, s.z) > from, H = c.holes.map((q, i) => i).filter((i) => i >= from).sort(() => Math.random() - 0.5);
    let left = need(f) - (f.got || 0) + 1 - L.filter(mine).length;
    for (let round = 0; round < 3 && left > 0; round++) for (const i of H) {
      if (left <= 0) break;
      const q = c.holes[i], [gx, gz] = q.green, [tx, tz] = q.tee, D = hyp(gx - tx, gz - tz), mark = !sand && Math.random() < 0.5;
      for (let n = 0; n < 260; n++) {
        const a = Math.random() * 6.28, u = 0.5 + Math.random() * 0.3, d = sand ? 8 + Math.random() * 30 : mark ? 2 + Math.random() * 6 : Math.random() * 12, ox = sand || mark ? gx : tx + (gx - tx) * u, oz = sand || mark ? gz : tz + (gz - tz) * u, x = ox + Math.cos(a) * d, z = oz + Math.sin(a) * d, s = c.surfaceAt(x, z);
        if (s !== (sand ? S.SAND : mark ? S.GREEN : S.FAIRWAY) || D < 40 || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 0.8) || L.some((e) => hyp(e.x - x, e.z - z) < 2.5)) continue;
        // in the middle of it, not on the lip
        if (sand && [0, 1.57, 3.14, 4.71].some((b) => c.surfaceAt(x + Math.cos(b) * 0.8, z + Math.sin(b) * 0.8) !== S.SAND)) continue;
        L.push({ x: +x.toFixed(2), z: +z.toFixed(2), a: +(Math.random() * 6.28).toFixed(2), k: sand ? 'sand' : mark ? 'mark' : 'divot' });
        if (L.length > 40) L.shift();
        left--;
        break;
      }
    }
    this.career.save();
    this.world.scars(L);
  },
  // something happened that somebody might have asked for
  did(kind, n = 1, arg) {
    const r = this.round, L = r && r.cup ? [] : this.career.did(kind, this.course.id, n, arg);
    for (const q of L) {
      if (q.f.dog && kind === 'rake' && (q.got === 1 || q.done)) setTimeout(() => this.round && this.watched(), 900);
      if (q.done) this.tell({ f: q.f, up: q.up });
      else if (TALLY[kind] && (kind !== 'range' || q.got % 5 === 0)) this.tell({ t: `${q.got} of ${q.want}${kind === 'fix' ? ' fixed' : ` ${TALLY[kind]}`} for ${nick(q.f.from)}.`, f: q.f, n: 1 });
    }
    return L;
  },
  // wait for a quiet moment, then say it
  tell(q) {
    const L = this.told_ || (this.told_ = []);
    // only the newest count matters
    if (q.n) for (let i = L.length - 1; i >= 0; i--) if (L[i].n && L[i].f.id === q.f.id) L.splice(i, 1);
    L.push({ ...q, at: performance.now() });
  },
  known_(up) {
    return `You are ${/^[A-Z]/.test(up.t) && up.i === 4 ? low(up.t) : up.i === 2 ? low(up.t) : `a ${low(up.t)}`} at ${courseInfo(up.c).name} now. ${up.p}`;
  },
  errandStep() {
    const L = this.told_;
    if (!L || !L.length) return;
    const st = this.state, ok = ['walk', 'drive', 'done'].includes(st) || (st === 'aim' && (this.mode === 'range' || this.mode === 'green'));
    if (!ok || this.stuck_ || this.callOn || this.asking || this.sfx.talking || !$('#call').hidden || (this.t || 0) < (this.sayEnd || 0) + 0.5 || (this.town && this.town.open)) return;
    const q = L.shift();
    if (q.t) return void this.say(q.t, 2600);
    if (q.f && !q.f.thx) {
      if (q.up) L.unshift({ up: q.up });
      return;
    }
    if (q.f) {
      const d = this.voiceOf(q.f, 'thx'), t = `${nick(q.f.from)}: ${q.f.thx}${q.f.pay ? ` $${q.f.pay}.` : ''}`;
      this.sfx.cash();
      this.say(t, Math.max(d * 1000 + 900, 2400 + t.length * 42));
      if (q.up) L.unshift({ up: q.up });
      return;
    }
    if (q.up) {
      this.sfx.lift();
      this.say(this.known_(q.up), 6200);
      if (q.up.i === 4 && this.works) this.works.plate(this.career.g.name);
    }
  },
  // anything they have not told you by the time you sign the card goes on the card
  errandLeft() {
    const L = (this.told_ || []).filter((q) => !q.t), out = [];
    this.told_ = [];
    L.forEach((q) => { if (q.f && q.f.thx) out.push(`${nick(q.f.from)}: \u201c${q.f.thx}\u201d${q.f.pay ? ` $${q.f.pay}.` : ''}`); if (q.up) out.push(this.known_(q.up)); });
    return out;
  },
  // cards are read out by whoever wrote them, and thanks come over the phone
  voiceOf(f, k) {
    const s = `ask_${f.dog ? 'dog' : f.c}`, key = `${f.id.replace(/^\w+\./, '').replace(/\./g, '')}_${k}`;
    if (f.again || !this.sfx.map || !this.sfx.map[s] || !this.sfx.map[s][key]) return 0;
    return k === 'thx' ? this.sfx.onPhone(s, key) || 0 : this.sfx.speak(s, key) || 0;
  },
  // what to add when you walk onto a hole somebody mentioned
  errSay(i) {
    const C = this.career, n = i + 1, L = this.round && !this.round.cup ? C.carrying.filter((f) => f.c === this.course.id) : [];
    for (const f of L) {
      if (f.kind === 'ball' && f.n === n && this.finds) return f.dog ? ' Something has been chewing on things out here. There is a little orange flag.' : ` ${nick(f.from)}\u2019s ball is out here. Look for a little orange flag.`;
      if (f.kind === 'drop' && f.n === n) return C.fav.bun ? ' Leave the hot dog by the little orange flag.' : ' You need a hot dog off the drink cart before you go looking for him.';
      if (f.kind === 'par' && f.n === n) return ` ${nick(f.from)} wants a par here.`;
    }
    const s = L.find((f) => ['rake', 'fix'].includes(f.kind) && C.scars.some((e) => !e.ok && (e.k === 'sand') === (f.kind === 'rake') && this.holeAt(e.x, e.z) === n));
    return s ? (s.kind === 'rake' ? ' There is a bunker to rake.' : ' Somebody tore this one up.') : '';
  },
  // the end of every hole, and the counts that belong to one nine
  errHole(s, up, putt, ft) {
    const r = this.round, L = r.st || [], q = this.hole;
    if (!up) {
      if (s < q.par) this.did('birdie');
      if (s <= q.par) this.did('par', 1, q.n);
      if (putt) this.did('long', 1, Math.round(ft));
    }
    let run = 0, best = 0;
    for (const e of L) if (e.f !== null) best = Math.max(best, (run = e.f ? run + 1 : 0));
    this.did('fw', L.filter((e) => e.f).length);
    this.did('row', best);
    this.did('gir', L.filter((e) => e.g).length);
    this.did('one', L.filter((e, i) => e.p === 1 && r.me[i] < this.course.holes[i].par * 2 + 2).length);
  },
  errNine(tot) {
    const r = this.round, C = this.career;
    this.did('nine');
    this.did('under', 1, tot);
    if (!(r.st || []).some((e) => e.p > 2)) this.did('no3');
    if (!r.lost) this.did('dry');
    if (this.sky.n) this.did('night');
    if (this.sky.r) this.did('rain');
    const up = C.know(this.course.id, 2);
    if (up) this.tell({ up });
  },
};

// ---------- a little orange flag ----------
function wire() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ff5a14', roughness: 0.7, side: THREE.DoubleSide, emissive: '#7a2200', emissiveIntensity: 0.5 }), p = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.56, 5), new THREE.MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.4, metalness: 0.7 })), geo = new THREE.PlaneGeometry(0.13, 0.1, 8, 1);
  p.position.y = 0.28;
  geo.translate(0.067, 0, 0);
  const f = new THREE.Mesh(geo, m);
  f.position.y = 0.505;
  f.name = 'f';
  p.castShadow = f.castShadow = true;
  g.add(p, f);
  g.userData.rest = geo.attributes.position.array.slice();
  return g;
}

// ---------- out there ----------
export class Errand {
  constructor(G) {
    this.G = G;
    this.t = 0;
    const C = G.career, r = G.round;
    this.quiet = 7;
    if (!r.errand) {
      r.errand = 1;
      C.freshNine();
    }
    C.carrying.forEach((f) => G.litter(f));
    this.board();
    C.fav.on.forEach((q) => G.sfx.sheet(`ask_${q.id.split('.')[0]}`));
    if (C.asked) G.sfx.sheet(`ask_${G.course.id}`);
    if (G.works && C.known(G.course.id) > 3) G.works.plate(C.g.name);
  }
  dispose() {
    if (this.open) this.close();
    if (this.flag) this.flag.removeFromParent();
    this.flag = null;
  }
  close() {
    this.open = false;
    this.G.unchat();
  }
  board() {
    const G = this.G;
    if (G.career.asked && G.works && G.works.cork) G.works.cork(G.career.pinned(G.course.id));
  }
  hole(i) {
    const G = this.G, C = G.career, F = G.finds;
    if (this.flag) this.flag.removeFromParent();
    this.flag = this.spot = null;
    this.i = i;
    if (i === 0) G.await_();
    if (!F) return;
    const f = C.carrying.find((q) => q.c === G.course.id && ['ball', 'drop'].includes(q.kind) && q.n === i + 1);
    if (!f) return;
    const at = f.at.at || (f.at.at = this.place(f));
    if (!at) return;
    C.save();
    this.spot = { ...at, f };
    this.flag = wire();
    this.flag.position.set(at.x + 0.22, G.course.heightAt(at.x + 0.22, at.z + 0.16), at.z + 0.16);
    G.world.scene.add(this.flag);
    if (f.kind === 'ball') {
      F.r.L = F.r.L.filter((q) => !q.fav);
      F.show({ i, k: f.k, x: at.x, z: at.z, a: 1.1, fav: f.id });
    }
  }
  // in the rough on the way to the green, under a tree or by the water if there is one
  place(f) {
    const G = this.G, c = G.course, q = c.holes[f.n - 1], [tx, tz] = q.tee, [gx, gz] = q.green, D = hyp(gx - tx, gz - tz), ux = (gx - tx) / D, uz = (gz - tz) / D;
    let best = null, top = 1e9;
    for (let n = 0; n < 900; n++) {
      const u = (q.par === 3 ? 0.55 : 0.4) + Math.random() * 0.38, o = (Math.random() - 0.5) * 80, x = tx + ux * D * u - uz * o, z = tz + uz * D * u + ux * o;
      if (c.surfaceAt(x, z) !== S.ROUGH || !c.inBounds(x, z, 6) || c.dist(x, z, 3) < 1.2 || c.dist(x, z, 4) < 1.4 || c.dist(x, z, 2) < 1) continue;
      const T = c.treesNear(x, z).reduce((m, t) => Math.min(m, hyp(t.x - x, t.z - z) - t.tr), 9);
      if (T < 0.7) continue;
      const v = Math.abs(o) * 0.12 - (T < 4 ? 5 : 0) - (c.dist(x, z, 3) < 5 ? 5 : 0) + Math.random();
      if (v < top) [top, best] = [v, { x: +x.toFixed(2), z: +z.toFixed(2) }];
    }
    return best;
  }
  // it is in your hand and they will want to know
  got(q) {
    const G = this.G, C = G.career;
    G.finds.gone(q);
    if (this.flag) this.flag.removeFromParent();
    this.flag = this.spot = null;
    C.shelf[q.k] = (C.shelf[q.k] || 0) + 1;
    G.sfx.mend('tamp');
    G.say('There it is.', 1500);
    G.did('ball', 1, q.k);
    G.keep();
  }
  // anything to do right where you are standing
  prompt(p) {
    const G = this.G, B = G.works && G.works.pins, C = G.career;
    if (this.open) return null;
    if (B && C.asked && hyp(p.x - B.position.x, p.z - B.position.z) < 3.4 && G.round.mode !== 'live') return ['Read the board', () => this.read()];
    const s = G.strayed;
    if (s && s.kind === 'wait' && hyp(p.x - s.dog.x, p.z - s.dog.z) < 2.8) return ['Sit with him', () => G.sitWith()];
    if (this.spot && this.spot.f.kind === 'drop' && C.fav.bun && hyp(p.x - this.spot.x, p.z - this.spot.z) < 3.4) return ['Leave the hot dog', () => this.leave()];
    return null;
  }
  leave() {
    const G = this.G, C = G.career, at = this.spot;
    delete C.fav.bun;
    this.spot = null;
    if (this.flag) this.flag.removeFromParent();
    this.flag = null;
    // Penny hears about it once he has eaten
    G.stray({ x: at.x, z: at.z, then: () => G.did('drop', 1, at.f.n) });
    G.keep();
  }
  read(k = 0) {
    const G = this.G, C = G.career, L = C.pinned(G.course.id), B = G.works.pins.position;
    this.open = true;
    C.fav.read = 1;
    G.me.yaw = G.camYaw = Math.atan2(B.x - G.me.x, B.z - G.me.z);
    G.say('');
    G.unchat();
    if (!L.length) return void G.chat('Nothing today', 'Everybody is happy. Come back tomorrow.', [['Okay', () => this.close(), 'yes']], 'held slip');
    const i = k % L.length, f = L[i], full = C.fav.on.length >= POCKET;
    G.chat(f.t, '', [
      [full ? `You are already doing ${POCKET}` : 'I will do it', () => (full ? this.close() : this.take(f)), full ? 'no' : 'yes'],
      ...(L.length > 1 ? [['Next card', () => { G.sfx.tick(); this.read(i + 1); }]] : []),
      ['Walk away', () => { this.close(); this.quiet = this.t + 4; }]], 'held slip');
    const e = $('#call'), im = h('img', { alt: '' }), look = lookOf(G, f);
    e.prepend(im);
    if (look) G.studio.portrait(look[0], look[1]).then((u) => { im.src = u; im.className = 'on'; }).catch(() => {});
    e.insertBefore(h('div', { class: 'ask' }, h('p', {}, f.ask), h('i', {}, nick(f.from))), e.lastChild);
    e.insertBefore(h('div', { class: 'job' }, h('span', {}, `${G.wants(f)}.`), f.pay ? h('b', {}, `$${f.pay}`) : null), e.lastChild);
    if (G.sfx.vox && G.sfx.talking) try { G.sfx.vox.stop(); G.sfx.voxEnd = 0; } catch (x) { /* already finished */ }
    G.voiceOf(f, 'ask');
  }
  take(f) {
    const G = this.G, C = G.career;
    if (!C.takeOn(f.id)) return;
    this.close();
    G.sfx.mend('tamp');
    G.litter(f);
    this.board();
    const w = G.where(f), n = f.kind === 'ball' || f.kind === 'par' || f.kind === 'drop' ? `That is hole ${f.n}, ${G.course.holes[f.n - 1].name}.` : `${G.wants(f)}.`;
    G.say(w ? `${w}` : n, 4600);
    this.quiet = this.t + 6;
    if (this.i === f.n - 1) this.hole(this.i);
    if (f.kind === 'sit') G.await_();
  }
  tick(dt) {
    const G = this.G, C = G.career;
    this.t += dt;
    if (this.flag) {
      const d = G.cam.position.distanceTo(this.flag.position), px = (2 * Math.tan((G.cam.fov * Math.PI) / 360)) / G.world.post.main.height, f = this.flag.children[1], P = f.geometry.attributes.position, R = this.flag.userData.rest;
      this.flag.scale.setScalar(clamp((38 * d * px) / 0.56, 1, 4.6));
      this.flag.rotation.y = Math.atan2(G.cam.position.x - this.flag.position.x, G.cam.position.z - this.flag.position.z) + 0.35;
      for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(this.t * 7 - R[i * 3] * 38) * R[i * 3] * 0.13);
      P.needsUpdate = true;
    }
    if (this.look > 0) {
      const B = G.works.pins.position, a = Math.atan2(B.x - G.me.x, B.z - G.me.z);
      this.look = G.state === 'walk' && G.vel < 0.2 ? this.look - dt : 0;
      G.camYaw += Math.atan2(Math.sin(a - G.camYaw), Math.cos(a - G.camYaw)) * (1 - Math.exp(-3.2 * dt));
    }
    if (this.open) {
      if (G.state !== 'walk' || hyp(G.me.x - G.works.pins.position.x, G.me.z - G.works.pins.position.z) > 6) this.close();
      return;
    }
    // the first few times, somebody points at it
    if (G.state !== 'walk' || G.round.i || G.teed || this.told || this.t < this.quiet || !C.asked || C.fav.read || (C.fav.hint || 0) > 3 || G.sfx.talking || G.asking || G.callOn || (G.t || 0) < (G.sayEnd || 0) + 0.5 || !$('#call').hidden || !(G.works && G.works.pins) || G.round.mode === 'live') return;
    this.told = true;
    C.fav.hint = (C.fav.hint || 0) + 1;
    G.say('There is a cork board by the tee. People want things.', 3800);
    this.look = 1.8;
  }
}

// whoever wrote the card
function lookOf(G, f) {
  if (f.who === 'desk' || (f.dog && f.who === 'walt')) {
    if (f.c !== 'mulligan') return [`st_${f.c}`, staffOf(f.c).starter.look];
    const w = localsOf('quarry').find((q) => q.id === 'walt');
    return ['walt', w.look];
  }
  const q = COURSES.flatMap((c) => localsOf(c.id)).find((x) => x.id === f.who);
  return q ? [q.id, q.look] : f.who === 'pen' ? ['penny', PENNY_LOOK] : null;
}

// ---------- in the clubhouse ----------
Object.assign(Menus.prototype, {
  favors(msg) {
    const G = this.g, C = G.career, F = C.fav, id = G.course.id, on = C.carrying, up = C.pinned(id), L = C.lesson, faces = [];
    const face = (f) => { const k = lookOf(G, f), im = h('img', { alt: '' }); if (k) faces.push([im, k]); return h('i', { class: 'face', style: `background:${(k && k[1].shirt) || '#1f4a34'}` }, im); };
    const row = (f, mine) => h('div', { class: 'item favor' }, face(f), h('div', {}, h('b', {}, f.t), h('small', {}, `\u201c${f.ask}\u201d`), h('small', { class: 'next' }, `${G.wants(f)}${ANY.includes(f.kind) || f.c === id ? '' : `, at ${courseInfo(f.c).name}`}. ${mine ? G.where(f) : ''}`.trim()),
      mine && need(f) > 1 && h('div', { class: 'mini', style: `--v:${Math.round((f.got / need(f)) * 100)}` }, h('small', {}, `${f.got} of ${need(f)}`))),
    h('div', { class: 'v' }, f.pay ? h('b', {}, `$${f.pay}`) : null, mine ? h('button', { class: 'btn quiet', onclick: () => { C.drop(f.id); G.sfx.tick(); this.favors(); } }, 'Give up') : h('button', { class: 'btn', disabled: F.on.length >= POCKET, onclick: () => { C.takeOn(f.id); G.litter(f); G.sfx.mend('tamp'); this.favors(); } }, 'I will do it')));
    this.page('Favors',
      msg && h('p', { class: 'news' }, msg),
      on.length ? h('h2', {}, 'In your pocket') : null, ...on.map((f) => row(f, 1)),
      h('h2', { style: on.length ? 'margin-top:22px' : '' }, `On the board at ${courseInfo(id).name}`),
      ...(up.length ? up.map((f) => row(f)) : [h('p', {}, on.length ? 'Nothing else today. Finish what you have.' : 'Nothing today. Everybody is happy. Come back tomorrow.')]),
      up.length && F.on.length >= POCKET ? h('p', { class: 'note' }, `${POCKET} at a time is plenty.`) : null,
      h('h2', { style: 'margin-top:22px' }, 'Who knows you'),
      L === null ? null : h('button', { class: L ? 'btn wide' : 'btn go wide', disabled: L > 0, onclick: () => this.lesson() }, L ? `The pro has time again in ${L} ${L === 1 ? 'nine' : 'nines'}` : 'The pro has time for a lesson'),
      ...COURSES.filter((c) => C.isOpen(c) || C.standing(c.id)).map((c) => {
        const i = C.known(c.id), n = KNOWN[i + 1], v = C.standing(c.id);
        return h('div', { class: 'item stand' }, h('div', {}, h('b', {}, c.name), h('small', { class: i ? 'next' : '' }, KNOWN[i].t), ...KNOWN.slice(1, i + 1).map((q) => h('small', {}, q.p)), n ? h('small', { class: 'then' }, `${n.t}: ${low(n.p)}`) : null,
          n ? h('div', { class: 'mini', style: `--v:${Math.round(((v - KNOWN[i].at) / (n.at - KNOWN[i].at)) * 100)}` }, h('small', {}, `${Math.floor(v)} of ${n.at}`)) : null));
      }),
      C.tab ? h('p', { class: 'note' }, `You owe the drink carts $${C.tab}. It comes out of your winnings at the end of the nine.`) : null);
    faces.forEach(([im, k]) => G.studio.portrait(k[0], k[1]).then((u) => { im.src = u; im.className = 'on'; }).catch(() => {}));
  },
  // twenty minutes with somebody who knows what they are doing
  lesson() {
    const G = this.g, C = G.career;
    if (C.lesson !== 0) return this.favors();
    this.page('A lesson', h('p', {}, `On the house. Pick one thing. It is worth more than two nights of practice, and the pro has time again in ${LESSON} nines.`),
      this.growth({}, { k: '', go: (k) => {
        const v = C.teach(k), t = STATS.find((q) => q[0] === k)[1];
        G.sfx.lift();
        this.favors(v ? `${t} is up to ${C.g.dna[k]}.` : `${t} is ${Math.round(C.toNext(k) * 100)}% of the way to ${C.g.dna[k] + 1}.`);
      } }));
  },
});
const ANY = ['range', 'pick'];
export { HOUND, TAB, faceIn };
