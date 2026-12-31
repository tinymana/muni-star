// Your moves: which ones you own, which you do, and when. Your golfer goes through the routine on the tee and over the first putt
// without being asked, celebrates and sulks by himself, and does it again whenever you tap him. Touch the swing pad and it stops there.
import * as THREE from 'three';
import { MOVES, SLOTS, pose, drift, hold } from './moves.js';
import { Menus, h } from './ui.js';
import { CLUBS } from './physics.js';
import { S, courseInfo } from './course.js';
import { MARKERS } from './markers.js';
import { DEFAULT_LOOK } from './human.js';
import { LOCALS_BY } from './locals.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FREE = { swing: 'waggle', putt: 'reline', make: 'pump', miss: 'slump' };
const PRICE = { thighs: 60, stretch: 60, hitch: 90, plumb: 80, stare: 120, tip: 50, raise: 100, hips: 40, knees: 90, cane: 120, robot: 400 };
// some you cannot buy. Beat the one who does it three times and they will show you how
export const TAUGHT = { sky: 'duck', sword: 'rattler', shoulders: 'renfro', bow: 'nell', snap: 'boomer', fingers: 'finch', twostep: 'maxie', moonwalk: 'zip', point: 'reyes', mic: 'kess' };
const WINS = 3, named = (id) => Object.values(LOCALS_BY).flat().find((w) => w.id === id).name;

export const Routine = {
  // ---------- whose move is it ----------
  kitOf() {
    const g = this.career.g;
    return g.moves || (g.moves = { own: [], on: {} });
  },
  owns(id) {
    const q = MOVES[id], who = TAUGHT[id], L = this.career.g.locals || {};
    return FREE[q.slot] === id || this.kitOf().own.includes(id) || (!!who && !!L[who] && L[who].w >= WINS);
  },
  moveFor(slot) {
    if (!this.career.g) return null;
    const k = this.kitOf().on[slot];
    return k === 'none' ? null : k && MOVES[k] && this.owns(k) ? k : FREE[slot];
  },

  // ---------- doing it ----------
  act(id, show) {
    if (!id || !MOVES[id]) return;
    this.mv = { id, t: 0, show };
    this.mvNext = null;
    if (!show && this.crew && this.crew.say) this.crew.say({ k: 'mv', m: id });
    if (!show && this.town) this.town.say({ k: 'mv', m: id });
  },
  // in a moment, once whatever is going on has settled
  soon(slot, wait) {
    const id = this.moveFor(slot);
    this.mvNext = id ? { id, wait, st: slot === 'swing' || slot === 'putt' ? 'aim' : null } : null;
  },
  // stepping up to it: the first tee shot of a hole, and the first putt worth reading
  routine() {
    const r = this.round;
    this.mv = this.mvNext = null;
    if (!r || this.mode) return;
    if (this.sulk) {
      this.sulk = false;
      return this.soon('miss', 0.15);
    }
    if (this.lie === S.TEE && !this.strokes) return this.soon('swing', 0.7);
    if (this.club.head === 'putter' && this.toPin > 1.6 && this.readFor !== `${r.i}`) {
      this.readFor = `${r.i}`;
      this.soon('putt', 0.6);
    }
  },
  // can he do it now, and is he?
  acting(dt) {
    const st = this.state, golf = this.pose === 'golf', q = this.mvNext;
    if (q && (q.wait -= dt) < 0) {
      this.mvNext = null;
      if (!q.st || (q.st === st && !this.crouch && !this.toss.on && !(this.upT > 0))) this.act(q.id);
    }
    if (!this.mv) return null;
    const show = this.mv.show, ok = show ? this.pose === 'idle' && ['menu', 'create'].includes(st) : golf ? ['aim', 'holed', 'done'].includes(st) && !this.crouch && !this.toss.on : this.pose === 'walk' && st === 'walk' && this.vel < 0.15;
    if (ok && this.mv.t < MOVES[this.mv.id].secs) return this.mv;
    if (golf && ['aim', 'back'].includes(st)) this.placeAddress();
    else if (!golf) this.stand();
    if (show) this.clubMesh.visible = false;
    this.mv = null;
    return null;
  },
  actStep(dt) {
    const q = this.mv, m = this.man, R = m.root, golf = this.pose === 'golf';
    if (golf && this.state === 'aim') this.placeAddress();
    else if (!q.at) q.at = [R.position.x, R.position.z, golf ? R.rotation.y : this.me.yaw];
    const [x, z, yaw] = this.state === 'aim' && golf ? [R.position.x, R.position.z, this.me.yaw] : q.show ? [this.me.x, this.me.z, this.me.yaw] : q.at;
    q.t += dt;
    pose(m, q.id, q.t);
    const d = drift(q.id, q.t), nx = x + Math.sin(yaw) * d.z, nz = z + Math.cos(yaw) * d.z;
    R.position.set(nx, d.z ? this.course.heightAt(nx, nz) : golf ? R.position.y : this.course.heightAt(nx, nz), nz);
    R.rotation.set(0, yaw + d.yaw * m.side, 0);
    const bag = !golf && !q.show && this.held === null;
    this.clubMesh.visible = !bag && (!q.show || q.t > 0.12);
    hold(m, this.clubMesh);
  },
  // did that tap land on your golfer?
  onMe(x, y) {
    const R = this.man.root.position, a = V(R.x, R.y + 0.1, R.z).project(this.cam), b = V(R.x, R.y + 1.85, R.z).project(this.cam), px = (q) => [(q.x * 0.5 + 0.5) * innerWidth, (0.5 - q.y * 0.5) * innerHeight], [ax, ay] = px(a), [bx, by] = px(b), H = Math.abs(ay - by);
    return a.z < 1 && Math.abs(x - (ax + bx) / 2) < Math.max(26, H * 0.24) && y > by - 12 && y < ay + 14;
  },
  tapped(x, y) {
    const st = this.state;
    if (!this.round || this.mv || !['aim', 'walk', 'holed'].includes(st) || (x !== undefined && !this.onMe(x, y))) return;
    const slot = st === 'aim' ? (this.club.head === 'putter' ? 'putt' : 'swing') : st === 'holed' && this.round.me.at(-1) > this.hole.par ? 'miss' : 'make', id = this.moveFor(slot);
    if (!id || (st === 'walk' && this.vel > 0.15)) return;
    this.sfx.tick();
    this.act(id);
  },
  // it went in, or it is over anyway
  after_(s, par, putt, ft) {
    if (s <= par - 1 || (putt && ft >= 8 && s <= par + 1)) this.soon('make', 0.55);
    else if (s >= par + 2) this.soon('miss', 0.5);
  },
};

// the page: four moments, and what you do in each
Object.assign(Menus.prototype, {
  moves(slot = 'swing') {
    const G = this.g, C = G.career, kit = G.kitOf(), box = h('div', {}), NAMES = { swing: 'Swing', putt: 'Putt', make: 'Made it', miss: 'Missed it' };
    let sel = G.moveFor(slot);
    const play = (id) => {
      G.gripClub(CLUBS[slot === 'swing' ? 0 : CLUBS.length - 1]);
      G.man.fade(0.3);
      G.act(id, true);
    };
    const show = () => {
      const on = G.moveFor(slot), L = Object.keys(MOVES).filter((k) => MOVES[k].slot === slot), W = C.g.locals || {};
      box.replaceChildren(
        h('p', { class: 'tip' }, `${SLOTS[slot]}.`),
        ...L.map((k) => {
          const q = MOVES[k], own = G.owns(k), who = TAUGHT[k], won = who && W[who] ? Math.min(W[who].w, WINS) : 0, v = PRICE[k];
          const side = own ? (on === k ? 'On' : '') : who ? `${won} of ${WINS}` : `$${v}`;
          const row = h('button', { class: `item${sel === k ? ' mine' : ''}`, onclick: () => { sel = k; G.sfx.tick(); if (own) { kit.on[slot] = k; C.save(); } play(k); show(); } }, h('div', {}, h('b', {}, q.t), h('div', { class: 'small' }, own || !who ? q.about : `Beat ${named(who)} ${WINS} times to learn it.`)), h('div', { class: 'v' }, side));
          const buy = sel === k && !own && v ? h('button', { class: 'btn go wide', style: 'margin:6px 0 10px', disabled: C.g.money < v, onclick: () => { C.earn(-v); kit.own.push(k); kit.on[slot] = k; C.save(); G.sfx.cash(); play(k); show(); } }, C.g.money < v ? `You have $${C.g.money}` : `Learn it, $${v}`) : null;
          return buy ? h('div', {}, row, buy) : row;
        }),
        h('button', { class: `item${kit.on[slot] === 'none' ? ' mine' : ''}`, onclick: () => { sel = 'none'; kit.on[slot] = 'none'; C.save(); G.sfx.tick(); show(); } }, h('div', {}, h('b', {}, 'Nothing'), h('div', { class: 'small' }, 'Just play golf.')), h('div', { class: 'v' }, kit.on[slot] === 'none' ? 'On' : '')),
      );
    };
    show();
    box.addEventListener('click', () => { const b = box.querySelector('.btn.go'); if (b) b.scrollIntoView({ block: 'center', behavior: 'smooth' }); });
    this.put(h('div', { class: 'sheet mk' }, h('h2', {}, 'Your moves'), this.tabs(Object.keys(SLOTS).map((k) => NAMES[k]), () => NAMES[slot], (t) => { slot = Object.keys(NAMES).find((k) => NAMES[k] === t); sel = G.moveFor(slot); show(); play(sel); }), box,
      h('p', { class: 'tip', style: 'margin-top:12px' }, 'Your golfer does these on his own. Out on the course, tap him to do it again.'),
      h('button', { class: 'btn go wide pin', style: 'margin-top:14px', 'data-back': true, onclick: () => { G.mv = null; G.lobby(); G.setGolfer(C.look); this.golfer(); } }, 'Looking good')));
    G.preview({ ...DEFAULT_LOOK, ...C.look }, 'Moves');
    setTimeout(() => G.state === 'create' && play(sel || FREE[slot]), 700);
  },
});

// the drawer you keep them in
Object.assign(Menus.prototype, {
  markers() {
    const G = this.g, C = G.career, g = C.g, box = h('div', { class: 'mks' }), foot = h('div', {}), named = (id) => Object.values(LOCALS_BY).flat().find((w) => w.id === id).name;
    let sel = G.markerOf();
    const how = (q) => (q.course ? `Finish nine at ${courseInfo(q.course).name}.` : q.from ? `Beat ${named(q.from)} twice.` : q.earn || '');
    const draw = () => {
      const q = MARKERS[sel], own = G.ownsMarker(sel), poor = q.price && g.money < q.price;
      box.replaceChildren(...Object.keys(MARKERS).map((k) => {
        const im = h('img', { alt: '' }), has = G.ownsMarker(k);
        G.studio.trinket(k).then((u) => (im.src = u)).catch(() => {});
        return h('button', { class: has ? '' : 'no', 'aria-label': MARKERS[k].t, 'aria-pressed': String(sel === k), onclick: () => { sel = k; G.sfx.tick(); if (has) { g.marker = k; C.save(); } draw(); } }, im, h('span', {}, G.markerOf() === k ? 'On' : has ? '' : MARKERS[k].price ? `$${MARKERS[k].price}` : '?'));
      }));
      foot.replaceChildren(h('b', {}, q.t), h('p', {}, own ? q.about : q.price ? q.about : how(q)),
        !own && q.price ? h('button', { class: 'btn go wide', disabled: poor || null, onclick: () => { C.earn(-q.price); (g.markers || (g.markers = [])).push(sel); (g.markersSeen || (g.markersSeen = [])).push(sel); g.marker = sel; C.save(); G.sfx.cash(); draw(); } }, poor ? `You have $${g.money}` : `Buy it, $${q.price}`) : '');
    };
    draw();
    this.page('Ball markers', h('p', {}, 'Put down on the green when your ball stops. Your friends see it too.'), box, h('div', { class: 'mkfoot' }, foot), h('button', { class: 'btn go wide', style: 'margin-top:14px', 'data-back': true, onclick: () => this.golfer() }, 'Done'));
  },
});
