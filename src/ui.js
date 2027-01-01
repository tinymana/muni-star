// Everything drawn in HTML: the watch, the swing pad, the stick and the menus.
import { prefs, clamp, toYards, toPar } from './util.js';
import { COURSES, S, courseInfo } from './course.js';
import { KINDS as BALLS_ } from './bag.js';
import { localsOf, stakeFor, CROWN, short } from './crew.js';
import { MERCH, KINDS, merchPrice, perk } from './merch.js';
import { STATS, SKILLS, GEAR, Career, poss } from './career.js';
import { GAMES, nassau, strokes, holesOf } from './bets.js';
import { forecast } from './day.js';
import { SHOP, EXTRAS, PACKS, COLORS, STOCK, priceOf, nameOf, lockOf, PLACES, PAINTED, mount } from './garage.js';
import { OWN } from './foot.js';
import { TOP, MOST, PERKS, GOLD, TRACERS, need, whereOf } from './level.js';
import { crestUrl } from './merch.js';
import { SKINS, HAIRCOL, EYES, FABRIC, DEFAULT_LOOK } from './human.js';
import { shown as hcp, miles } from './history.js';
import { CALLERS, homes } from './lines.js';
import { FACES, faceOf, drawFace, shell, glass, arrow, beat } from './faces.js';
import { skySay } from './sky.js';
import { pages, rollLook } from './closet.js';
import { STEPS } from './climb.js';
import { traitOf } from './traits.js';

export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k]);
    else if (k === 'class') e.className = props[k];
    else if (k === 'style') e.style.cssText = props[k];
    else if (props[k] === true) e.setAttribute(k, '');
    else if (props[k] !== false && props[k] != null) e.setAttribute(k, props[k]);
  }
  e.append(...kids.flat(4).filter((x) => x != null && x !== false));
  return e;
}

// Pull down to take it back, flick up to swing. No numbers.
export class Pad {
  constructor() {
    this.el = $('#pad');
    this.kn = $('#pad b');
    this.reset();
    this.on = false;
    this.start = this.fire = this.cancel = this.full = () => {};
    const e = this.el;
    e.addEventListener('pointerdown', (ev) => {
      if (!this.on || this.ph !== 'idle') return;
      ev.preventDefault();
      this.id = ev.pointerId;
      try { e.setPointerCapture(ev.pointerId); } catch (x) { /* synthetic */ }
      this.y0 = this.ym = ev.clientY;
      this.x0 = this.xm = ev.clientX;
      this.seen = [{ t: performance.now(), x: ev.clientX, y: ev.clientY }];
      this.ph = 'back';
      this.start();
    });
    e.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== this.id) return;
      const T = this.travel, y = ev.clientY, x = ev.clientX;
      if (this.ph === 'back') {
        // the last moment of thumb travel: a flick swings, easing back up just takes some off
        const now = performance.now(), L = this.seen, was = this.pull;
        L.push({ t: now, x, y });
        while (L.length > 2 && now - L[0].t > 170) L.shift();
        const low = L.reduce((a, q) => (q.y >= a.y ? q : a), L[0]);
        this.ym = low.y;
        this.xm = low.x;
        this.top = clamp((low.y - this.y0) / T, 0, 1.12);
        this.pull = clamp((y - this.y0) / T, 0, 1.12);
        if ((was < 1) !== (this.pull < 1)) this.full();
        if (this.top > 0.04 && y < low.y - 11 && (low.y - y) / Math.max(now - low.t, 4) > 0.26) {
          this.ph = 'fwd';
          this.fire(this.top);
        }
      }
      if (this.ph === 'fwd') {
        const up = this.ym - y;
        this.prog = clamp(up / Math.max(this.top * T * 0.85, 30), 0, 1);
        if (up > 6) this.dev = Math.atan2(x - this.xm, up);
        this.pull = clamp((y - this.y0) / T, 0, 1.12);
      }
      this.draw(x - this.x0);
    });
    const end = (ev) => {
      if (ev.pointerId !== this.id) return;
      this.id = null;
      if (this.ph === 'back') {
        this.reset();
        this.cancel();
      }
    };
    e.addEventListener('pointerup', end);
    e.addEventListener('pointercancel', end);
  }
  get travel() {
    return Math.max(90, (this.el.clientHeight || 244) - 104);
  }
  reset() {
    this.ph = 'idle';
    this.pull = this.top = this.prog = this.dev = 0;
    this.id = null;
    this.draw(0);
  }
  // how far back to pull, when somebody is showing you
  mark(top) {
    let e = this.el.querySelector('s');
    if (top == null) return void (e && e.remove());
    if (!e) this.el.append((e = h('s')));
    e.style.top = `${51 + top * this.travel}px`;
  }
  // where a half and a three-quarter swing sit
  ticks(list) {
    this.el.querySelectorAll('em').forEach((e) => e.remove());
    list.forEach(([top, t]) => this.el.append(h('em', { style: `top:${51 + top * this.travel}px` }, t)));
  }
  draw(dx) {
    this.kn.style.transform = `translate(${clamp(dx * 0.6, -26, 26)}px, ${this.pull * this.travel}px)`;
  }
  show(on) {
    this.on = on;
    this.el.hidden = !on;
    if (!on) this.reset();
  }
}

export class Stick {
  constructor() {
    this.el = $('#stick');
    this.b = $('#stick b');
    this.x = this.y = 0;
    this.id = null;
    this.keys = {};
    addEventListener('keydown', (e) => (this.keys[e.key.toLowerCase()] = 1));
    addEventListener('keyup', (e) => (this.keys[e.key.toLowerCase()] = 0));
  }
  show(on) {
    this.el.hidden = !on;
    if (!on) this.up();
  }
  down(e) {
    this.id = e.pointerId;
    this.cx = e.clientX;
    this.cy = e.clientY;
    Object.assign(this.el.style, { left: `${e.clientX - 64}px`, right: 'auto', bottom: `${innerHeight - e.clientY - 64}px` });
  }
  move(e) {
    const dx = e.clientX - this.cx, dy = e.clientY - this.cy, l = Math.hypot(dx, dy), k = Math.min(1, l / 52);
    this.far = l;
    this.x = l ? (dx / l) * k : 0;
    this.y = l ? (-dy / l) * k : 0;
    this.b.style.transform = `translate(${this.x * 44}px, ${-this.y * 44}px)`;
  }
  up() {
    this.id = null;
    this.x = this.y = this.far = 0;
    this.b.style.transform = '';
    this.el.style.left = this.el.style.right = this.el.style.bottom = '';
  }
  read() {
    const k = this.keys, x = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), y = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
    return { x: clamp(this.x + x, -1, 1), y: clamp(this.y + y, -1, 1), run: !!k.shift || this.far > 96 };
  }
}

// ---------- the watch ----------
export class Watch {
  constructor(course) {
    this.c = course;
    this.cv = $('#watch canvas');
    this.face = FACES.muni;
    this.last = '';
  }
  // front, middle and back of the green from where you are standing
  numbers(hole, x, z) {
    const c = this.c, [gx, gz] = hole.green, d = Math.hypot(gx - x, gz - z), ux = (gx - x) / (d || 1), uz = (gz - z) / (d || 1);
    let f = null, b = null;
    for (let t = Math.max(0, d - 26); t < d + 26; t += 0.5) {
      if (c.dist(x + ux * t, z + uz * t, 1) < 0) {
        if (f === null) f = t;
        b = t;
      }
    }
    const up = c.heightAt(gx, gz) - c.heightAt(x, z);
    return { f: Math.round(toYards(f === null ? d : f)), m: Math.round(toYards(d)), b: Math.round(toYards(b === null ? d : b)), plays: Math.round(toYards(d + up * 1.1)) };
  }
  // the face you bought, or any other one for a picture of it
  draw(cv, o, face = this.face) {
    const g = cv.getContext('2d'), now = Date.now(), key = `${face.name}${beat(face, now)}${JSON.stringify(o)}`;
    if (cv === this.cv && key === this.last) return;
    if (cv === this.cv) this.last = key;
    drawFace(g, cv.width / 2, face, o, now);
  }
  // big face: the hole from above, with you on it. Never the ball.
  drawBig(cv, hole, me, o) {
    const g = cv.getContext('2d'), R = cv.width / 2, c = this.c, green = o.green;
    shell(g, R, this.face);
    g.save();
    glass(g, R, this.face);
    g.clip();
    const [gx, gz] = hole.green, a = (hole.heading * Math.PI) / 180;
    let cx, cz, k;
    if (green) [cx, cz, k] = [gx, gz, (R * 0.8) / 24];
    else {
      cx = (hole.tee[0] + gx) / 2;
      cz = (hole.tee[1] + gz) / 2;
      k = (R * 1.32) / (Math.hypot(hole.tee[0] - gx, hole.tee[1] - gz) + 26);
    }
    const im = g.createImageData(cv.width, cv.height), C = Math.cos(a), Sn = Math.sin(a), tmp = {}, tree = !green;
    for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) {
      const u = (x - R) / k, v = (y - R) / k, wx = cx + u * C - v * Sn, wz = cz + u * Sn + v * C;
      let p = [22, 52, 24];
      if (c.inBounds(wx, wz, 0)) {
        if (c.dist(wx, wz, 3) < 0) p = [38, 92, 130];
        else if (c.dist(wx, wz, 2) < 0) p = [226, 208, 160];
        else if (c.dist(wx, wz, 1) < 0) p = [150, 205, 92];
        else if (c.dist(wx, wz, 6) < 0) p = [130, 185, 80];
        else if (c.dist(wx, wz, 4) < 0) p = [120, 118, 110];
        else if (c.dist(wx, wz, 0) < 0) p = [74, 130, 50];
        else if (tree && c.dist(wx, wz, 5) > 0.4) p = [14, 34, 16];
      }
      for (const q of [0, 1]) for (const r of [0, 1]) im.data.set([...p, 255], ((y + q) * cv.width + x + r) * 4);
    }
    const t = document.createElement('canvas');
    t.width = cv.width;
    t.height = cv.height;
    t.getContext('2d').putImageData(im, 0, 0);
    g.drawImage(t, 0, 0);
    const at = (x, z) => [R + ((x - cx) * C + (z - cz) * Sn) * k, R + (-(x - cx) * Sn + (z - cz) * C) * k];
    if (green) {
      g.strokeStyle = 'rgba(4,23,12,.8)';
      g.fillStyle = 'rgba(4,23,12,.8)';
      g.lineWidth = R * 0.012;
      for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
        const wx = gx + i * 2.6, wz = gz + j * 2.6;
        if (c.dist(wx, wz, 1) > -0.5) continue;
        c.gradAt(wx, wz, tmp);
        const m = Math.hypot(tmp.x, tmp.z), [px, py] = at(wx, wz), dx = -tmp.x, dz = -tmp.z, rx = (dx * C + dz * Sn) / (m || 1), ry = (-dx * Sn + dz * C) / (m || 1), l = R * clamp(m * 2.2, 0.02, 0.11);
        g.beginPath();
        g.moveTo(px - rx * l, py - ry * l);
        g.lineTo(px + rx * l, py + ry * l);
        g.stroke();
        g.beginPath();
        g.arc(px + rx * l, py + ry * l, R * 0.018, 0, 7);
        g.fill();
      }
    }
    const [px, py] = at(c.pin.x, c.pin.z);
    g.fillStyle = '#e02418';
    g.beginPath();
    g.arc(px, py, R * 0.024, 0, 7);
    g.fill();
    const [mx, my] = at(me.x, me.z);
    g.fillStyle = '#fff';
    g.strokeStyle = '#04170c';
    g.lineWidth = R * 0.014;
    g.beginPath();
    g.arc(mx, my, R * 0.034, 0, 7);
    g.fill();
    g.stroke();
    if (o.wind) {
      // the same wind, turned to match the map
      const x = R * 1.56, y = R * 0.78;
      g.fillStyle = 'rgba(4,23,12,.78)';
      g.beginPath();
      g.roundRect(x - R * 0.13, y - R * 0.15, R * 0.26, R * 0.44, R * 0.07);
      g.fill();
      arrow(g, x, y, R * 0.105, o.wind.a - a);
      g.fillStyle = '#f8edd0';
      g.textAlign = 'center';
      g.font = `700 ${R * 0.12}px "Barlow Condensed", Arial Narrow`;
      g.fillText(o.wind.mph, x, y + R * 0.24);
    }
    g.restore();
    if (this.face.rim_) this.face.rim_(g, R, Date.now());
  }
}

// ---------- menus ----------
const opt = (label, list, cur, set, kind) => h('div', { class: 'opt' }, h('span', {}, label), h('div', { class: 'sw' }, list.map((v) => {
  const val = Array.isArray(v) ? v[0] : v, txt = Array.isArray(v) ? v[1] : null;
  return h('button', { class: kind === 'c' ? '' : 't', style: kind === 'c' ? `background:${val}` : '', 'aria-label': kind === 'c' ? `${label} ${list.indexOf(v) + 1}` : null, 'aria-pressed': String(cur === val), onclick: (e) => { set(val); [...e.currentTarget.parentNode.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, txt || '');
})));
const HANDS = [['right', 'Right-handed'], ['left', 'Left-handed']];
const NAMES = { male: ['Ray Castillo', 'Dez Whitlock', 'Hank Moreno', 'Benny Oyelaran', 'Cal Nakamura', 'Theo Marsh'], female: ['Rosa Quintero', 'Nia Brooks', 'June Takeda', 'Dani Voss', 'Maxine Boyd', 'Carla Reyes'] };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// whoever is standing there before you have made anybody
export const firstLook = () => ({ ...DEFAULT_LOOK, ...rollLook() });

// somebody's name on a list, which is also the way to their locker
export function door(el, fn) {
  if (!fn) return el;
  el.classList.add('door');
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.onclick = fn;
  el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') e.preventDefault(), fn(); };
  return el;
}

export class Menus {
  constructor(game) {
    this.g = game;
    this.el = $('#screen');
  }
  put(...k) {
    this.el.replaceChildren(...k);
  }
  clear() {
    this.put();
  }
  stats(dna, zero) {
    return STATS.map(([k, n, what]) => h('div', { class: 'stat' }, h('b', {}, n, h('small', {}, what)), h('i', { style: `--v:${zero ? 0 : dna[k]}`, 'data-v': dna[k] }), h('span', {}, String(dna[k]))));
  }
  skill(id) {
    const s = SKILLS.find((x) => x.id === id);
    return h('div', { class: 'skill' }, h('b', {}, s.name), s.text);
  }

  // four settings on one button. Auto suits nearly everybody
  gfxButton() {
    const G = this.g, L = ['auto', 'low', 'medium', 'high'], say = () => `Graphics: ${prefs.get('muni.gfx') || 'auto'}`;
    return h('button', { class: 'btn quiet', onclick: (e) => { G.graphics(L[(L.indexOf(prefs.get('muni.gfx') || 'auto') + 1) % 4]); G.sfx.tick(); e.currentTarget.textContent = say(); } }, say());
  }

  title() {
    const G = this.g;
    this.put(h('div', { id: 'title' }, h('img', { src: 'assets/art/logo.png', alt: 'MUNI STAR' }), h('button', { class: 'btn go', style: 'min-width:230px', onclick: () => { G.sfx.unlock(); G.sfx.tick(); G.enter(); } }, G.career.g ? 'Back to the course' : 'Tee off')));
  }

  creator(keep) {
    const G = this.g;
    const L = (this.look = { ...DEFAULT_LOOK, ...(keep || G.starter || firstLook()) });
    G.starter = null;
    let name = pick(NAMES[L.sex]), typed = false, tab = 'Body';
    this.homeSet = !!G.career.d.caller;
    if (!this.homeSet) G.career.d.caller = L.sex === 'male' ? 'wife' : 'husband';
    const upd = (o) => { Object.assign(L, o); G.preview(L, tab); };
    const box = h('div', {}), inp = h('input', { type: 'text', maxlength: 18, 'aria-label': 'Name', value: name, oninput: (e) => { name = e.target.value; typed = true; } });
    const show = () => box.replaceChildren(...all[tab]().filter(Boolean)), who = () => opt('Golfer', [['male', 'Man'], ['female', 'Woman']], L.sex, (v) => { if (!typed) inp.value = name = pick(NAMES[v]); if (!this.homeSet) G.career.d.caller = v === 'male' ? 'wife' : 'husband'; upd({ sex: v, hair: v === 'male' ? 'short' : 'tail', beard: 0, stache: 0, bigBeard: 0 }); });
    const kit = pages(h, opt, L, upd, { redraw: () => show(), name: () => name }), all = { ...kit, Body: () => [who(), opt('Swings', HANDS, L.hand, (v) => { upd({ hand: v }); G.demo(); }), ...kit.Body()], Home: () => [this.atHome(L.sex)] };
    const tabs = this.tabs(Object.keys(all), () => tab, (t) => { tab = t; show(); G.preview(L, tab); });
    const dice = h('button', { class: 'btn dice', type: 'button', 'aria-label': 'Surprise me', onclick: () => {
      Object.assign(L, rollLook(), { hand: L.hand });
      if (!typed) inp.value = name = pick(NAMES[L.sex]);
      if (!this.homeSet) G.career.d.caller = L.sex === 'male' ? 'wife' : 'husband';
      G.sfx.tick();
      show();
      G.preview(L, tab);
    } }, 'Surprise me');
    show();
    this.put(h('div', { class: 'sheet mk' }, h('div', { class: 'namer' }, inp, dice), tabs, box, h('button', { class: 'btn go wide pin', style: 'margin-top:18px', 'data-noe': true, onclick: () => this.roll(name || 'No Name', L) }, 'Roll the DNA')));
    G.preview(L, tab);
  }

  tabs(list, now, go) {
    const row = h('div', { class: 'tabs slide' }, list.map((t) => h('button', { type: 'button', 'aria-pressed': String(t === now()), onclick: (e) => { [...row.children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === t))); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); go(t); } }, t)));
    return row;
  }

  // a change of clothes, any time. The face you were born with stays
  closet() {
    const G = this.g, C = G.career, g = C.g, L = { ...DEFAULT_LOOK, ...C.look };
    let tab = 'Shirt';
    const box = h('div', {}), set = (o) => {
      Object.assign(L, o);
      Object.assign(g.look, o);
      // your own clothes go over whatever you bought in the shop
      const w = g.wear || {};
      if ('hat' in o || 'hatColor' in o) { if (w.hat) { g.look.hat = L.hat; g.look.hatColor = L.hatColor; } w.hat = null; L.hatLogo = null; }
      if ('top' in o || 'shirt' in o || 'pattern' in o || 'shirt2' in o) { if (w.shirt) for (const k of ['shirt', 'shirt2', 'pattern']) g.look[k] = L[k]; w.shirt = null; L.shirtLogo = null; }
      C.save();
      G.preview(L, tab);
    };
    const show = () => box.replaceChildren(...all[tab]().filter(Boolean)), all = pages(h, opt, L, set, { born: false, redraw: () => show(), name: g.name });
    show();
    this.put(h('div', { class: 'sheet mk' }, h('h2', {}, 'Your closet'), this.tabs(Object.keys(all), () => tab, (t) => { tab = t; show(); G.preview(L, tab); }), box, h('button', { class: 'btn go wide pin', style: 'margin-top:18px', 'data-back': true, onclick: () => { G.lobby(); G.setGolfer(C.look); this.golfer(); } }, 'Looking good')));
    G.preview(L, tab);
  }

  // who wants to know where you are. With nobody at home, nobody rings, and the drink cart comes round more often
  atHome(sex = this.g.career.g.look.sex) {
    const G = this.g, C = G.career, tip = h('p', { class: 'tip' }), tell = () => (tip.textContent = G.caller === 'none' || G.caller === 'guys' ? `Nobody calls mid-round. ${G.caller === 'none' ? 'The cart girls come' : 'The cart guys come'} by more often, and you can try your luck.` : `${CALLERS[G.caller][0]} calls once a round to ask where you are.`);
    tell();
    return h('div', {}, opt('Waiting at home', homes(sex).map((k) => [k, CALLERS[k][0]]), G.caller, (v) => { C.d.caller = v; this.homeSet = true; C.save(); tell(); }), tip);
  }

  roll(name, look) {
    const G = this.g, r = Career.roll(), C = G.career;
    C.create(name, look, r);
    const magic = /^mulligan$/i.test(name.trim()), st = this.stats(r.dna, true), cards = this.dna(r, true), L = [...cards.children].reverse(), rare = traitOf(r.skill).r;
    G.preview(look, 'Body');
    // trouble first, then what helps, then the one everybody waits for
    cards.replaceChildren(...L);
    this.put(h('div', { class: 'sheet' }, ...[h('h1', {}, name), h('p', {}, `This is who you are, and there is nobody else like you. ${STATS.find((q) => q[0] === r.star)[1]} comes easy. The rest takes a career.`), st, cards, magic ? h('p', { style: 'color:var(--lime)' }, 'With a name like that, every gate in the city is open.') : null, G.brandNew() ? h('button', { class: 'btn go wide', onclick: () => G.firstNine() }, 'Go to the first tee') : null, h('button', { class: G.brandNew() ? 'btn wide' : 'btn go wide', onclick: () => G.toRange() }, 'Find your yardages'), h('button', { class: 'btn wide', onclick: () => this.home(), 'data-back': true }, 'Go to the clubhouse')].filter(Boolean)));
    requestAnimationFrame(() => setTimeout(() => st.forEach((s) => ($('i', s).style.cssText = `--v:${$('i', s).dataset.v}`)), 60));
    const here = this.el;
    L.forEach((e, i) => setTimeout(() => {
      if (this.el !== here && !e.isConnected) return;
      e.classList.remove('down');
      e.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const gift = e.classList.contains('gift');
      if (!gift) G.sfx.tick();
      else if (rare === 'l') G.sfx.win(), G.sfx.applause(1);
      else if (rare === 'r') G.sfx.lift(), G.sfx.applause(0.7);
      else G.sfx.lift();
    }, 900 + i * 800));
  }

  home() {
    const G = this.g, g = G.career.g;
    if (!g) return this.creator();
    if (this.door && this.door()) return;
    G.lobby();
    const known = Object.keys(g.book).length, n = G.career.nines, all = n > 0, more = n > 2, crew = more || G.career.d.crew;
    let el;
    this.put(el = h('div', { class: 'sheet' }, h('div', { class: 'who' }, h('div', {}, h('h1', {}, g.name), h('span', {}, `Level ${G.career.level}, ${SKILLS.find((s) => s.id === g.skill).name}`, g.best ? `, best ${g.best}` : '')), h('b', {}, `$${g.money}`)), h('div', { class: 'badges' }, this.badge(), h('button', { class: 'btn', onclick: () => this.career() }, 'Stats')),
      h('div', { class: 'stack' }, G.career.d.round ? h('button', { class: 'btn go', onclick: () => G.resume() }, `Back to hole ${G.career.d.round.r.i + 1}`) : null, h('button', { class: G.career.d.round ? 'btn' : 'btn go', onclick: () => this.play() }, G.career.d.round ? 'Start a new round' : 'Play nine'),
        h('div', { class: 'cols' }, h('button', { class: 'btn', onclick: () => G.toRange() }, known || all ? 'Range' : 'Range: start here'), h('button', { class: 'btn', onclick: () => G.toGreen() }, 'Practice green'), h('button', { class: 'btn', onclick: () => this.records() }, 'Records'), h('button', { class: 'btn', onclick: () => this.golfer() }, G.career.lv.pts ? `Golfer: ${G.career.lv.pts} ${G.career.lv.pts === 1 ? 'point' : 'points'}` : 'Your golfer'), all && h('button', { class: 'btn', onclick: () => this.season() }, 'Season'), crew && h('button', { class: 'btn', onclick: () => this.clan() }, G.career.d.crew ? G.career.d.crew.name : 'Your crew'), h('button', { class: 'btn', onclick: () => this.friends() }, 'Friends'), G.career.d.dog && h('button', { class: 'btn', onclick: () => this.dog() }, G.career.d.dog.name), n > 4 && h('button', { class: (G.career.d.locker || {}).n ? 'btn keep' : 'btn', onclick: () => this.locker() }, (G.career.d.locker || {}).n ? `Locker: ${G.career.d.locker.n} new` : 'Locker'), G.career.asked && h('button', { class: G.career.lesson === 0 ? 'btn keep' : 'btn', onclick: () => this.favors() }, G.career.fav.on.length ? `Favors: ${G.career.fav.on.length}` : 'Favors'), G.career.muni.ch > 0 && h('button', { class: 'btn', onclick: () => this.cause() }, G.career.muni.ch > 5 ? 'The pot' : 'Save the muni'), (more || G.net.me || Object.keys(G.career.d.cups || {}).length > 0) && h('button', { class: 'btn', onclick: () => this.cups() }, 'Tournaments'), h('button', { class: 'btn', onclick: () => this.shop() }, 'Pro shop'), all && h('button', { class: 'btn', onclick: () => G.garage() }, 'Cart shop')), more ? (G.career.asked ? null : h('p', { class: 'later' }, 'One more nine and people start asking you for things.')) : h('p', { class: 'later' }, all ? `${G.net.me ? 'Crews open' : 'Crews and tournaments open'} after your third nine.` : 'Finish nine and two more doors open: the season and the cart shop.'),
        h('button', { class: all && !G.net.me && G.career.d.world ? 'btn keep' : 'btn quiet', onclick: () => (G.net.me ? this.me() : this.login(() => this.home())) }, G.net.me ? `Logged in as ${G.net.me.name}` : 'Log in to save your golfer'),
        h('button', { class: 'btn quiet', onclick: (e) => { const m = (G.career.d.muted = !G.career.d.muted); G.sfx.setMuted(m); G.career.save(); e.currentTarget.textContent = m ? 'Sound is off' : 'Sound is on'; } }, G.career.d.muted ? 'Sound is off' : 'Sound is on'),
        h('button', { class: 'btn quiet', onclick: (e) => { const on = (G.career.d.town = G.career.d.town === 0 ? 1 : 0); G.career.save(); e.currentTarget.textContent = on ? 'Other golfers: on' : 'Other golfers: off'; } }, G.career.d.town === 0 ? 'Other golfers: off' : 'Other golfers: on'),
        h('button', { class: 'btn quiet', onclick: (e) => { G.career.d.sober = G.career.d.sober ? 0 : 1; G.career.save(); G.sfx.tick(); e.currentTarget.textContent = `Beer and smokes: ${G.career.d.sober ? 'off' : 'on'}`; } }, `Beer and smokes: ${G.career.d.sober ? 'off' : 'on'}`),
        this.gfxButton())));
    G.pull().then(() => { if (el.isConnected) { G.fetchNews(el); G.fetchGhosts(el); G.fetchGreen(el); G.cutNews(el); G.fetchLeague(el); this.payday(el); } });
  }

  page(title, ...k) {
    this.put(h('div', { class: 'full' }, h('div', { class: 'in' }, h('h1', {}, title), ...k.filter(Boolean), h('button', { class: 'btn wide', style: 'margin-top:20px', onclick: () => this.home(), 'data-back': true }, 'Back to the clubhouse'))));
  }

  // what is in the bag, and what your own book says about it
  bag(held, done, last = 0) {
    const G = this.g, g = G.career.g;
    this.put(h('div', { class: 'sheet' }, h('h2', {}, 'Take a club'), h('div', { class: 'bag' }, G.clubs.filter((c) => c.head !== 'putter' || G.mode !== 'range').map((c) => {
      const y = G.career.yardage(c.id), mine = G.clubs.indexOf(c) === (G.mode === 'range' ? G.ci : held);
      const lost = G.round && G.round.flung && G.clubs[G.round.flung.k] === c;
      return h('button', { class: 'btn' + (mine ? ' held' : ''), 'aria-current': mine ? 'true' : null, disabled: lost || null, onclick: () => done(G.clubs.indexOf(c)) }, h('b', {}, c.short.toUpperCase()), h('small', {}, c.head === 'putter' ? 'roll it' : y ? String(y) : '--'), this.parts(c, 'em'));
    })), h('button', { class: 'btn wide', onclick: () => done(null), 'data-back': true }, 'Leave them')));
    const b = this.el.querySelectorAll('.bag .btn');
    if (document.body.classList.contains('pc')) (b[last] || b[0]).focus();
  }

  // what a shorter swing with this wedge goes, once you have it down
  parts(c, tag, words) {
    const C = this.g.career, q = C.part(c.id, 'q'), f = C.part(c.id, 'h'), t = [q && (words ? `Three-quarter ${q}` : `\u00be ${q}`), f && (words ? `half ${f}` : `\u00bd ${f}`)].filter(Boolean).join(words ? ', ' : '  ');
    return t ? h(tag, {}, words ? t[0].toUpperCase() + t.slice(1) : t) : null;
  }

  play() {
    const G = this.g, C = G.career, L = C.life;
    if (C.done) { const q = this.lastCall(); if (q) return; }
    if (L && L.new && !L.job) return this.jobs(true);
    const bar = this.dayBar(), T = L && C.today_();
    this.page('Where to?', bar, h('div', { class: 'tiles' }, COURSES.map((c) => {
      const open = C.isOpen(c), low = C.boardOf(c.id).low, own = C.d.world ? low.mine : low.who === C.g.name, best = C.best(c.id), nx = C.next(c.id);
      const wtf = c.tier === 'WTF' && !open, n = C.levelAt(c.id), art = h('img', { class: 'art', alt: '', src: `assets/art/course_${c.id}.jpg` });
      if (!open) return h('div', { class: `tile shut${wtf ? ' wtf' : ''}` }, art, h('em', {}, c.tier), h('div', {}, h('b', {}, wtf ? '???' : c.name), h('small', {}, C.gate(c))));
      const fee = T && this.tag(c.id, T);
      return h('button', { class: `tile${fee && fee.shut ? ' full_' : ''}`, disabled: !!fee && fee.shut && !(C.raking(T) === c.id), onclick: () => { G.sfx.tick(); G.go(c.id); } }, art, h('img', { class: 'crest', alt: '', src: crestUrl(c.id) }), h('em', {}, c.tier, fee && h('i', {}, ...(C.raking(T) === c.id ? ['Bring a rake'] : [fee.text, fee.sub && h('small', {}, fee.sub)]))), h('div', {}, h('b', {}, c.name), h('small', {}, `${own ? `You hold the record, ${low.v}` : `Record ${low.v}, ${low.who}`}${best ? `. Your best ${best}` : ''}`), nx && h('small', { class: 'next' }, `Beat ${poss(nx.name)} ${nx.v} for $${nx.pay}`), h('i', { class: 'pips', role: 'img', 'aria-label': n >= TOP ? 'All ten levels' : `Level ${n} of ${TOP}` }, Array.from({ length: TOP }, (_, i) => h('u', { class: i < n ? 'on' : '' })))));
    })), this.recDoor(), C.d.free && C.nines > 1 ? h('button', { class: 'btn wide quiet', style: 'margin-top:14px', onclick: () => { C.d.free = 0; if (C.life) C.life.new = C.life.job ? 0 : 1; C.save(); this.play(); } }, 'Turn real life on: jobs, green fees, tee times') : null);
  }

  // time of day and weather. k is {n, r}, both 0 or 1; pick hears about every change
  skyPick(k, pick) {
    const box = h('div', { class: 'sky' }), note = h('p', { class: 'tip' }), draw = () => {
      const seg = (key, a, b) => h('div', { class: 'tabs' }, [[0, a], [1, b]].map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(!!k[key] === !!v), onclick: () => { if (!!k[key] === !!v) return; k[key] = v; this.g.sfx.tick(); pick(k); draw(); } }, t)));
      box.replaceChildren(h('div', { class: 'cols' }, seg('n', 'Day', 'Night'), seg('r', 'Dry', 'Rain')), note);
      note.textContent = skySay(k);
    };
    draw();
    return box;
  }

  // which game to play, once you are standing on the course
  games() {
    const G = this.g, m = G.career.g.money, c = courseInfo(G.course.id), go = (mode) => G.viaLot(() => G.startRound(mode)), skin = 20 * c.k, fee = 100 * c.k, u = G.today(c.id);
    G.weather(); // back to today, whatever the last round was played in
    const acts = h('div', { class: 'stack' }), slot = this.slots(c.id, (at, cost, short) => { G.slot = at; const no = at === undefined, left = m - cost; acts.replaceChildren(
        h('button', { class: 'btn go', disabled: no, onclick: () => go('casual') }, 'Play for the record'),
        h('div', { class: 'cols' }, h('button', { class: 'btn', disabled: no || short || null, onclick: () => this.locals() }, 'Play a local'), h('button', { class: 'btn', onclick: () => this.ghosts() }, 'Play a ghost')),
        h('button', { class: 'btn', disabled: no || left < skin, onclick: () => go('skins') }, `Skins with two locals, $${skin} a hole`),
        h('button', { class: 'btn', disabled: no || m < fee, onclick: () => go('open') }, `City Open, $${fee} entry${G.career.life ? ', green fee included' : ''}, $${600 * c.k} to win`),
        h('div', { class: 'cols' }, h('button', { class: 'btn', onclick: () => G.toRange() }, 'Range'), h('button', { class: 'btn', onclick: () => G.toGreen() }, 'Practice green'), h('button', { class: 'btn', style: 'grid-column:1/-1', onclick: () => this.play(), 'data-back': true }, 'Other courses'))); }, true);
    this.put(h('div', { class: 'sheet' }, h('h1', {}, c.name), h('p', {}, c.about), h('p', { class: 'cast' }, `${forecast(c.id, u, G.course.data.wind)} Everyone gets the same pins and wind until midnight.`), c.id === 'moon' ? null : this.skyPick({ ...G.sky }, (k) => { G.skyMine = { n: k.n, r: k.r }; G.weather(k.n, k.r); }), slot, acts, this.potRow(),
      (slot || m < fee) && h('p', { style: 'margin:12px 0 0' }, `You have $${m}.`)));
  }

  // the regulars at this course, easiest first
  locals() {
    const G = this.g, C = G.career, L = C.g.locals || {}, id = G.course.id, all = localsOf(id), won = all.filter((q) => L[q.id] && (L[q.id].s ?? L[q.id].w)).length;
    this.page('The regulars', h('p', {}, won === 3 ? `You have beaten everyone at ${courseInfo(id).name}. They want their money back.` : `Beat all three straight up, no strokes, and they pass the hat for $${CROWN * courseInfo(id).k} more.`),
      all.map((q) => {
        const s = stakeFor(G, q.rung), r = L[q.id];
        return h('button', { class: 'item local', onclick: () => { G.sfx.tick(); this.wager(q); } }, h('i', { class: 'face', style: `background:${q.look.shirt}` }, h('img', { alt: '', 'data-face': q.id })), h('div', {}, h('b', {}, q.name), h('small', {}, `${q.tag}.`), r ? h('small', { class: r.w ? 'next' : '' }, `You have won ${r.w}, lost ${r.l}`) : null), h('div', { class: 'v' }, `$${s}`));
      }), h('button', { class: 'btn wide', style: 'margin-top:14px', onclick: () => this.games() }, 'Other games'));
    G.faces(all, this.el);
  }

  // what you are playing one of them for
  wager(q) {
    const G = this.g, C = G.career, id = G.course.id, s = stakeFor(G, q.rung), H = C.courseHcp(id), d = strokes([H, H === null ? null : q.hcp], id), r = (C.g.locals || {})[q.id], who = short(q.name);
    let kind = GAMES[C.d.game] ? C.d.game : 'match';
    const box = h('div', {}), seg = (L, now, fn) => h('div', { class: `tabs${L.length === 2 ? ' two' : ''}` }, L.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === now), onclick: () => { G.sfx.tick(); fn(k); C.save(); draw(); } }, t)));
    const draw = () => {
      const on = C.d.strokes !== 0, n = d ? d.map((v) => v.reduce((a, b) => a + b, 0)) : [0, 0];
      box.replaceChildren(seg(Object.entries(GAMES).map(([k, [t]]) => [k, t]), kind, (k) => { kind = C.d.game = k; }), h('p', {}, GAMES[kind][1]),
        h('h2', { style: 'margin-top:20px' }, 'Strokes'), seg([[1, 'Use handicaps'], [0, 'Straight up']], on ? 1 : 0, (k) => { C.d.strokes = k; }),
        h('p', {}, !on ? `Nobody gets anything. Beat ${who} this way and it counts toward the champion polo.` : H === null ? 'Finish nine first and you have a handicap. Until then it is straight up.' : !d ? `You and ${who} play to the same number. No strokes.` : n[0] ? `${who} gives you ${n[0]}, ${holesOf(d[0])}.` : `You give ${who} ${n[1]}, ${holesOf(d[1])}.`),
        h('button', { class: 'btn go wide', style: 'margin-top:14px', onclick: () => G.viaLot(() => G.startRound('match', { who: [q], game: kind, round: { wager: s } })) }, kind === 'nassau' ? `Tee off, three bets of $${nassau(s)}` : `Tee off for $${s}`),
        h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.locals() }, 'Somebody else'));
    };
    this.page(q.name, h('p', {}, `${q.tag}.${r ? ` You have won ${r.w} and lost ${r.l}.` : ''}`), box);
    draw();
  }

  // ---------- the cart shop. Tap to try it on, pay to keep it ----------
  garage() {
    const G = this.g, C = G.career;
    if (!C.mine) {
      const m = C.g.money, p = C.price(OWN);
      return this.put(h('div', { class: 'sheet mk' }, h('div', { class: 'wallet' }, h('h2', {}, 'This one is a rental'), h('b', {}, `$${m.toLocaleString('en-US')}`)),
        h('p', {}, 'It belongs to the shed, and so does the smell. Buy it and you can do what you want to it, and you never pay for a cart again.'),
        h('button', { class: 'btn go wide', style: 'margin-top:16px', disabled: m < p || null, onclick: () => { if (C.buyCart(p)) { G.sfx.cash(); G.dress(); this.garage(); } } }, m < p ? `$${p}. You are $${p - m} short` : `Buy it, $${p}`),
        h('button', { class: 'btn wide quiet', style: 'margin-top:4px', 'data-back': true, onclick: () => this.home() }, 'Back to the clubhouse')));
    }
    let tab = 'Paint', trial = null;
    const box = h('div', {}), cash = h('b', {}), go = h('button', { class: 'btn go wide pin', style: 'margin-top:18px' });
    const on = () => (trial ? mount(C.cart, trial.k, trial.v) : { ...C.cart });
    const pick = (k, v) => {
      G.sfx.tick();
      trial = null;
      if (k === 'body2' || k === 'glow' || C.owns(k, v)) {
        if (k === 'body2' || k === 'glow') { C.g.cart.on[k] = v; C.save(); } else C.fit(k, v);
      } else trial = { k, v };
      if (k === 'horn') G.sfx.horn(v);
      draw();
    };
    const price = (k, v) => (C.owns(k, v) ? null : h('small', {}, lockOf(k, v) ? whereOf(lockOf(k, v)) : `$${C.price(priceOf(k, v)).toLocaleString('en-US')}`));
    const row = (k) => h('div', { class: 'opt' }, h('span', {}, SHOP[k][0]), h('div', { class: 'sw' }, SHOP[k][1].map(([v, t]) => h('button', { class: 't', disabled: (lockOf(k, v) && !C.opened(lockOf(k, v))) || null, 'aria-pressed': String(on()[k] === v), onclick: () => pick(k, v) }, t, price(k, v)))));
    const colors = (k, label, list = COLORS) => h('div', { class: 'opt' }, h('span', {}, label, k in PACKS && !C.owns(k, '-') ? `, $${C.price(PACKS[k][1])} for every color` : ''), h('div', { class: 'sw' }, list.map((v, i) => h('button', { style: `background:${v}`, 'aria-label': `${label} ${i + 1}`, 'aria-pressed': String(on()[k] === v), onclick: () => (v === STOCK[k] && k in PACKS ? stock(k) : pick(k, v)) }))));
    const stock = (k) => { trial = null; delete C.g.cart.on[k]; C.save(); G.sfx.tick(); draw(); };
    const glow = () => colors('glow', 'Glow color', ['#37e0ff', '#ff3fa4', '#c9f000', '#8a5bff', '#ff7a1f', '#ff2a2a', '#ffffff']);
    const pages = {
      Paint: () => [colors('body', 'Body'), row('pat'), colors('body2', 'Second color'), row('fin'), colors('roof', 'Roof'), colors('seat', 'Seats', ['#cdbb98', ...COLORS]), colors('bag', 'Golf bag')],
      Wheels: () => [row('rim'), PAINTED.includes(on().rim) ? colors('rimc', 'Rim paint', ['#d9dbde', '#17181b', '#ffc24a', ...COLORS.slice(2)]) : on().rim === 'halo' ? glow() : null, row('tire'), row('motor')],
      Extras: () => [...PLACES.map(([t, L]) => h('div', { class: 'opt' }, h('span', {}, t), h('div', { class: 'sw' }, L.map((k) => h('button', { class: 't', 'aria-pressed': String(!!on()[k]), onclick: () => pick(k, on()[k] ? 0 : 1) }, EXTRAS[k][0], price(k, 1)))))), on().under ? glow() : null, row('horn'),
        h('div', { class: 'opt' }, h('span', {}, 'License plate', C.owns('plate', 'X') ? '' : `, $${C.price(PACKS.plate[1])}`), h('input', { type: 'text', maxlength: 8, value: on().plate, placeholder: 'MULLIGAN', 'aria-label': 'License plate', style: 'margin-top:6px;text-transform:uppercase', onchange: (e) => { const v = e.target.value.toUpperCase().trim().slice(0, 8); if (v) pick('plate', v); else stock('plate'); } }))],
    };
    const tabs = h('div', { class: 'tabs' }, Object.keys(pages).map((t) => h('button', { onclick: () => { tab = t; draw(true); } }, t)));
    const draw = (top) => {
      const el = this.el.querySelector('.sheet'), y = el ? el.scrollTop : 0, m = C.g.money;
      G.dress(on());
      G.shopAt = tab;
      cash.textContent = `$${m.toLocaleString('en-US')}`;
      [...tabs.children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === tab)));
      box.replaceChildren(...pages[tab]().filter(Boolean));
      if (trial) {
        const p = C.price(priceOf(trial.k, trial.v)), short = p > m;
        go.textContent = short ? `$${(p - m).toLocaleString('en-US')} short` : `Buy ${nameOf(trial.k, trial.v)}, $${p.toLocaleString('en-US')}`;
        go.disabled = short;
        go.onclick = () => { if (C.buyPart(trial.k, trial.v)) { trial = null; G.sfx.cash(); draw(); } };
      } else {
        go.textContent = 'Done';
        go.disabled = false;
        go.onclick = () => this.home();
      }
      if (el) el.scrollTop = top ? 0 : y;
    };
    this.put(h('div', { class: 'sheet mk' }, h('div', { class: 'wallet' }, h('h2', {}, 'Cart shop'), cash), tabs, box, go, h('button', { class: 'btn wide quiet', style: 'margin-top:4px', 'data-back': true, onclick: () => this.home() }, 'Back to the clubhouse')));
    draw();
  }

  // clubs that help, clothes worth wearing, and everything you already own
  shop(tab) {
    const G = this.g, C = G.career, g = C.g, id = G.course.id, info = courseInfo(id), T = MERCH[id];
    let at = tab || 'Clubs', sel = null;
    const box = h('div', { class: 'shelf' }), blurb = h('p', { class: 'blurb' }), cash = h('b', {}), act = h('button', { class: 'btn go wide pin' });
    const tabs = h('div', { class: 'tabs slide' }, ['Clubs', 'Balls', T.town, 'Watches', 'Closet'].map((t) => h('button', { onclick: () => { at = t; sel = null; G.sfx.tick(); G.tryOn(); draw(true); } }, t)));
    // one thing on the shelf
    const card = (key, src, name, tag, o = {}) => {
      const im = h('img', { alt: '' });
      Promise.resolve(src).then((u) => { im.src = u; im.className = 'on'; }).catch(() => {});
      return h('button', { class: `prod${o.own ? ' own' : ''}${o.shut ? ' shut' : ''}`, 'aria-pressed': String(sel === key), onclick: () => { sel = sel === key ? null : key; G.sfx.tick(); if (o.pick) o.pick(sel === key); draw(); } }, h('span', { class: 'pic' }, im), h('b', {}, name), h('small', {}, tag));
    };
    const done = () => { act.textContent = 'Done'; act.disabled = false; act.onclick = () => this.home(); };
    const offer = (label, price, buy) => {
      const short = price > g.money;
      act.textContent = short ? `$${(price - g.money).toLocaleString('en-US')} short` : `${label}, $${price.toLocaleString('en-US')}`;
      act.disabled = short;
      act.onclick = () => { if (buy()) { G.sfx.cash(); G.sfx.applause(0.25); sel = null; G.tryOn(); draw(); } };
    };
    const clubs = () => {
      box.replaceChildren(...Object.keys(GEAR).map((k) => {
        const q = GEAR[k], i = g.gear[k], n = q.tiers[i + 1], show = n ? i + 1 : i;
        return card(k, G.studio.gear(k, show), q.tiers[show][0], n ? (C.tooSoon(k) !== null ? (C.held(k) ? `Hold for ${C.held(k)} card${C.held(k) === 1 ? '' : 's'}` : `Handicap ${STEPS[C.tooSoon(k)].at}`) : `$${C.price(n[1])}`) : 'Yours, best there is', { own: !n });
      }));
      const k = sel, q = k && GEAR[k], i = k && g.gear[k], n = k && q.tiers[i + 1];
      blurb.textContent = !k ? 'Tap something to see what it does.' : n ? `${n[2]}. You have ${q.tiers[i][0].toLowerCase()}.${k === 'driver' ? ' It flies differently, so hit it on the range again.' : ''}` : 'Nothing better in the shop.';
      const soon = n ? C.tooSoon(k) : null;
      if (soon !== null) {
        blurb.textContent += C.held(k) ? ` Your handicap is good enough, but the pro wants to see you hold it for ${C.held(k) === 1 ? 'one more card' : `${C.held(k)} more cards`}.` : ` The pro will not sell you these until your handicap is ${STEPS[soon].at}.`;
        act.textContent = 'See the road to scratch';
        act.disabled = false;
        act.onclick = () => this.road();
      } else if (n) offer('Buy it', C.price(n[1]), () => C.buy(k));
      else done();
    };
    const wear = (m, kind) => (kind === 'hat' || kind === 'ball' ? { [kind]: m } : { shirt: `${m}:${kind}` });
    const merch = () => {
      box.replaceChildren(...KINDS.map((k) => {
        const own = C.hasMerch(id, k), on = C.wearing(id, k);
        return card(k, G.studio.merch(id, k), T[k].name, on ? (k === 'ball' ? 'In play' : 'Wearing it') : own ? 'Yours' : k === 'champ' ? 'Win it' : `$${C.price(merchPrice(k, info.k))}`, { own, shut: k === 'champ' && !own, pick: (on_) => k !== 'ball' && G.tryOn(on_ ? wear(id, k) : null) });
      }));
      const k = sel;
      if (!k) {
        blurb.textContent = C.localKit ? 'You are wearing the full set here: one extra spin on every shot.' : 'Yours to keep, even after you retire. Hat, shirt and ball together, worn here, add a spin to every shot.';
        return done();
      }
      const own = C.hasMerch(id, k);
      blurb.textContent = k === 'champ' && !own ? `Not for sale. Beat all three regulars at ${T.town} and it is yours.` : perk(id, k);
      if (own) {
        const on = C.wearing(id, k);
        act.disabled = false;
        act.textContent = on ? (k === 'ball' ? 'Play your own ball' : 'Take it off') : k === 'ball' ? 'Play this ball' : 'Wear it';
        act.onclick = () => { C.putOn(id, k); sel = null; G.sfx.tick(); G.tryOn(); draw(); };
      } else if (k === 'champ') {
        act.disabled = false;
        act.textContent = 'See the regulars';
        act.onclick = () => this.locals();
      } else offer('Buy it', C.price(merchPrice(k, info.k)), () => C.buyMerch(id, k));
    };
    // the ones you lose
    const balls = () => {
      const L = [['sleeve', 'Three balls', 8], ['dozen', 'A dozen', 27], ['pole', 'Ball retriever', 75]], k = sel, q = L.find((x) => x[0] === k), n = C.balls;
      box.replaceChildren(...L.map(([id, t, p]) => card(id, G.studio.pack(id), t, id === 'pole' && C.d.pole ? 'Yours' : `$${C.price(p)}`, { own: id === 'pole' && !!C.d.pole })), h('button', { class: 'btn', style: 'grid-column: 1 / -1', onclick: () => this.shelf() }, `The ball shelf, ${C.kinds} of ${BALLS_.length} found`));
      blurb.textContent = k === 'pole' ? 'It is a cup on a very long stick. If your ball goes in the water within reach, you get it back.' : `${n ? `${n} ${n === 1 ? 'ball' : 'balls'} in your bag.` : 'Your bag is empty. The starter is lending you range balls, and they go five percent shorter.'} The lake and the fence keep what they catch.`;
      if (!q || (k === 'pole' && C.d.pole)) return done();
      offer('Buy it', C.price(q[2]), () => (k === 'pole' ? C.g.money >= C.price(75) && ((C.g.money -= C.price(75)), (C.d.pole = 1), C.save(), true) : C.buyBalls(k === 'dozen' ? 12 : 3, C.price(q[2])) && (G.repaint(), true)));
    };
    const watches = () => {
      box.replaceChildren(...Object.keys(FACES).map((k) => {
        const f = FACES[k], own = C.hasFace(k), shut = !own && f.need && !C.isOpen(courseInfo(f.need));
        return card(k, G.studio.face(k), f.name, C.face === k ? 'On your wrist' : own ? 'Yours' : shut ? 'Locked' : `$${C.price(f.price).toLocaleString('en-US')}`, { own, shut });
      }));
      const k = sel, f = k && FACES[k];
      if (!k) {
        blurb.textContent = 'Same numbers, better company. Yours to keep, even after you retire.';
        return done();
      }
      blurb.textContent = f.text;
      if (C.hasFace(k)) {
        if (C.face === k) return done();
        act.disabled = false;
        act.textContent = 'Wear it';
        act.onclick = () => { C.wearFace(k); sel = null; G.sfx.tick(); G.tryOn(); draw(); };
      } else if (f.need && !C.isOpen(courseInfo(f.need))) {
        blurb.textContent = `${f.text} On sale once you have opened the last course.`;
        act.textContent = 'Opens with the last course';
        act.disabled = true;
      } else offer('Buy it', C.price(f.price), () => C.buyFace(k));
    };
    const closet = () => {
      const L = Object.keys(C.d.merch).map((q) => q.split(':')).filter(([m, k]) => MERCH[m] && MERCH[m][k]);
      box.replaceChildren(...L.map(([m, k]) => card(`${m}:${k}`, G.studio.merch(m, k), MERCH[m][k].name, C.wearing(m, k) ? (k === 'ball' ? 'In play' : 'Wearing it') : MERCH[m].town, { own: true, pick: () => { C.putOn(m, k); sel = null; G.tryOn(); } })));
      blurb.textContent = L.length ? 'Tap to put it on or take it off.' : 'Nothing in here yet. Every course sells its own.';
      done();
    };
    const draw = (top) => {
      const el = this.el.querySelector('.sheet'), y = el ? el.scrollTop : 0;
      cash.textContent = `$${g.money.toLocaleString('en-US')}`;
      [...tabs.children].forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === at)));
      (at === 'Clubs' ? clubs : at === 'Balls' ? balls : at === 'Watches' ? watches : at === 'Closet' ? closet : merch)();
      if (el) el.scrollTop = top ? 0 : y;
    };
    this.put(h('div', { class: 'sheet mk shop' }, h('div', { class: 'wallet' }, h('h2', {}, 'Pro shop'), cash), tabs, blurb, box, act, h('div', { class: 'cols', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: () => { G.tryOn(); this.marker(); } }, 'Mark your ball'), h('button', { class: 'btn', 'data-back': true, onclick: () => this.home() }, 'Clubhouse'))));
    draw();
  }

  // who holds what. Every phone reads the same board, so it is drawn once from memory and again when the answer comes
  records(id = this.g.course.id, again) {
    const G = this.g, C = G.career, W = C.d.world, Z = W && this.recTab !== 'all' ? C.seasonOf(id) : null, b = Z || C.boardOf(id), me = C.g.name, unit = (k, v) => (k === 'drive' ? `${v} yds` : k === 'low' ? v : `${v} ft`), best = C.best(id), top = (W && (Z ? C.d.stop : C.d.top)[id]) || [];
    const rows = [...C.ladder(id).map((q) => ({ name: q.name, v: q.v, note: q.beat ? 'Passed' : `Beat it for $${q.pay}`, done: q.beat })), ...(best ? [{ name: me, v: best, note: 'You', mine: true }] : [])].sort((a, c) => a.v - c.v || (a.mine ? 1 : -1));
    const at = COURSES.filter((c) => C.isOpen(c)), n = at.findIndex((c) => c.id === id), sub = (t) => h('h2', { style: 'margin-top:24px' }, t);
    this.page(courseInfo(id).name, h('p', {}, best ? `Par 36. Your best is ${best}.` : 'Par 36. Finish a round to get on the board.'),
      C.log.length > 0 && h('button', { class: 'btn wide', style: 'margin-bottom:10px', onclick: () => this.handicap() }, 'Your handicap card'),
      at.length > 1 && h('button', { class: 'btn wide', onclick: () => this.records(at[(n + 1) % at.length].id) }, `Next: ${at[(n + 1) % at.length].name}`),
      W && C.seasonOf(id) ? h('div', { class: 'tabs', style: 'margin-top:16px' }, [['now', 'This month'], ['all', 'All time']].map(([k, t]) => h('button', { 'aria-pressed': String((Z ? 'now' : 'all') === k), onclick: () => { this.recTab = k; G.sfx.tick(); this.records(id, true); } }, t))) : null,
      sub(Z ? 'Season records' : 'Course records'),
      W && h('p', {}, Z ? `Everybody starts over on the 1st.${G.net.me ? '' : ' Log in and your rounds count.'}` : G.net.me ? 'One holder each, across everybody who plays. You hear about it when yours falls.' : 'One holder each, across everybody who plays. Log in and your rounds count.'),
      Object.keys(b).map((k) => { const own = W ? b[k].mine : b[k].who === me; return h('div', { class: 'item' + (own ? ' mine' : '') }, h('div', {}, h('b', {}, b[k].who), h('small', {}, own ? `${b[k].label}. Yours` : b[k].label)), h('div', { class: 'v' }, String(unit(k, b[k].v)))); }),
      W && !G.net.me && h('button', { class: 'btn go wide', style: 'margin-top:12px', onclick: () => this.login(() => this.records(id)) }, 'Log in'),
      W && sub('Best players'), W && (top.length ? top.map((q, i) => door(h('div', { class: 'item' + (q.mine ? ' mine' : '') }, h('div', {}, h('b', {}, `${i + 1}. ${q.name}`)), h('div', { class: 'v' }, String(q.v))), !q.mine && (() => this.knock(q.name, () => this.records(id, true))))) : h('p', {}, Z ? 'Nobody has signed for a round here this month. Be the first.' : 'Nobody has signed for a round here yet. Be the first.')),
      sub('The regulars'),
      rows.map((r) => h('div', { class: 'item' + (r.mine ? ' mine' : '') + (r.done ? ' done' : '') }, h('div', {}, h('b', {}, r.name), h('small', {}, r.note)), h('div', { class: 'v' }, String(r.v)))),
      h('button', { class: 'btn wide', style: 'margin-top:24px', onclick: () => this.wall() }, 'The wall'));
    if (again) return;
    const el = this.el.firstElementChild;
    G.pull(id).then((ok) => {
      if (!ok || !el.isConnected) return;
      const y = el.scrollTop;
      this.records(id, true);
      this.el.firstElementChild.scrollTop = y;
    });
  }

  golfer() {
    const G = this.g, g = G.career.g, ids = Object.keys(g.book);
    this.page(g.name, h('p', { style: 'margin-top:-6px' }, `Age ${G.career.age}${G.career.body < G.career.age ? `, legs of ${G.career.body}` : ''}. ${G.career.traits[0].name}.${g.from ? ` Taught by ${g.from}.` : ''}${G.learnedLimits() ? ` ${G.learnedLimits()}` : ''}`), this.badge(), h('div', { class: 'shelf doors' }, h('button', { class: 'btn', onclick: () => this.career() }, 'Career stats'), h('button', { class: 'btn', onclick: () => this.locker(() => this.golfer()) }, 'Your locker'), h('button', { class: 'btn', onclick: () => this.closet() }, 'Change clothes'), h('button', { class: 'btn', onclick: () => this.moves() }, 'Your moves'), h('button', { class: 'btn', onclick: () => this.markers() }, 'Ball markers'), h('button', { class: 'btn', onclick: () => this.marker(() => this.golfer()) }, 'Mark your ball'), h('button', { class: 'btn', style: 'grid-column: 1 / -1', onclick: () => this.shelf() }, G.career.kinds ? `The ball shelf, ${G.career.kinds} found` : 'The ball shelf')), this.ladder(), this.dna(g), opt('Swings', HANDS, g.look.hand || 'right', (v) => { g.look.hand = v; G.career.save(); G.setGolfer(G.career.look); }), opt('Swing pad under your', HANDS.map(([v]) => [v, v === 'left' ? 'Left thumb' : 'Right thumb']), G.career.thumb, (v) => { G.career.d.thumb = v; G.career.save(); G.setGolfer(G.career.look); }), this.atHome(), h('h2', { style: 'margin-top:20px' }, 'Yardage book'), ids.length ? h('div', {}, G.clubs.filter((c) => G.career.yardage(c.id)).map((c) => h('div', { class: 'item' }, h('div', {}, h('b', {}, c.name[0] + c.name.slice(1).toLowerCase()), this.parts(c, 'small', true)), h('div', { class: 'v' }, String(G.career.yardage(c.id)))))) : h('p', {}, 'Empty. Full swings from the tee, the fairway or the range fill it in.'),
      h('button', { class: 'btn wide', style: 'margin-top:20px', onclick: () => this.wall() }, 'The wall'), h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.retire() }, 'Retire'));
  }

  // levels: how far along, points to place, and what each course still has for you
  ladder() {
    const G = this.g, C = G.career, g = C.g, box = h('div', {}), shown = new Set(), draw = () => {
      const pts = C.lv.pts, all = C.level, T = TRACERS.filter(([k]) => C.opened(k));
      box.replaceChildren(h('div', { class: 'lvl' }, h('b', {}, `Level ${all}`), h('span', {}, all >= MOST ? 'As good as it gets' : `of ${MOST}`), h('i', { style: `--v:${(all / MOST) * 100}` })),
        pts ? h('p', { class: 'news' }, `${pts} ${pts === 1 ? 'point' : 'points'} to spend. Tap a plus.`) : '',
        ...STATS.map(([k, n, what]) => h('div', { class: `stat${pts ? ' up' : ''}` }, h('b', {}, n, h('small', {}, what)), h('i', { style: `--v:${g.dna[k]}` }), h('span', {}, String(g.dna[k])), pts ? h('button', { class: 'btn', 'aria-label': `Add one to ${n}`, disabled: g.dna[k] >= 99 || null, onclick: () => { if (C.spend(k)) { G.sfx.tick(); draw(); } } }, '+') : null)),
        T.length ? opt('Ball tracer', [['off', 'Off'], ...T], g.tracer || 'off', (v) => { g.tracer = v; C.save(); }) : '',
        C.opened('gold') ? opt('Gold ball', [[1, 'On'], [0, 'Off']], g.goldBall ? 1 : 0, (v) => { g.goldBall = v; C.save(); G.repaint(); }) : '',
        h('h2', { style: 'margin-top:22px' }, 'Ten levels at every course'),
        h('p', {}, 'You earn them by playing there. A stat point comes every second level.'),
        ...COURSES.map((c) => this.lane(c, shown)),
        h('div', { class: `item gold${C.opened('gold') ? '' : ' shut'}` }, h('div', {}, h('b', {}, GOLD[1]), h('small', {}, `${GOLD[2]} Finish all six courses.`)), h('div', { class: 'v' }, String(MOST))));
    };
    draw();
    return box;
  }
  // one course's ten
  lane(c, shown) {
    const C = this.g.career, open = C.isOpen(c), n = C.levelAt(c.id), P = Object.entries(PERKS[c.id]), nx = P.find(([l]) => +l > n), q = C.lv.c[c.id] || { xp: 0 };
    if (!open && !n) return h('div', { class: 'lane shut' }, h('div', { class: 'top' }, h('em', {}, '?'), h('div', {}, h('b', {}, c.tier === 'WTF' ? '???' : c.name), h('small', {}, C.gate(c)))));
    return h('details', { class: `lane${n >= TOP ? ' all' : ''}`, open: shown.has(c.id) || null, ontoggle: (e) => shown[e.currentTarget.open ? 'add' : 'delete'](c.id) }, h('summary', { class: 'top' }, h('img', { alt: '', src: crestUrl(c.id) }), h('div', {}, h('b', {}, c.name), h('small', {}, n >= TOP ? 'All ten done' : `${q.xp} of ${need(n)} to level ${n + 1}`)), h('span', {}, String(n)), h('i', { class: 'pips' }, Array.from({ length: TOP }, (_, i) => h('u', { class: i < n ? 'on' : '', style: i === n ? `--v:${(q.xp / need(n)) * 100}` : null })))),
      P.map(([l, [k, t, d]]) => h('div', { class: `item${C.opened(k) ? '' : ' shut'}${nx && nx[0] === l ? ' soon' : ''}` }, h('div', {}, h('b', {}, t), h('small', {}, d)), h('div', { class: 'v' }, l))));
  }

  // everybody who ever played for you. It never comes down
  wall() {
    const G = this.g, C = G.career, L = [...(C.g ? [{ ...C.plaque(), now: true }] : []), ...C.d.retired], face = [];
    this.page('The wall', h('p', {}, C.d.retired.length ? 'Every golfer you ever sent out.' : 'Retired golfers hang here for good, with their final level and the courses they finished.'), this.aces(),
      L.map((r, i) => {
        const id = `w${r.at && !r.now ? r.at : `${r.name}${JSON.stringify(r.look || '').length}`}${i > 0 ? '' : 'a'}`, c = r.c || (r.level ? { mulligan: Math.min(r.level, TOP) } : {}), k = SKILLS.find((s) => s.id === r.skill);
        if (r.look) face.push({ id, look: r.look });
        return h('div', { class: `plaque${r.now ? ' now' : ''}${r.step >= 7 ? ' gold' : ''}` }, h('i', { class: 'face', style: `background:${(r.look && r.look.shirt) || '#1f4a34'}` }, h('img', { alt: '', 'data-face': id })), h('div', {}, h('b', {}, r.name), h('small', {}, [r.now && 'Still playing', k && k.name, `${r.rounds} round${r.rounds === 1 ? '' : 's'}`, r.best && `best ${r.best}`, r.hcp !== undefined && r.hcp !== null && `handicap ${hcp(r.hcp)}`, r.step >= 7 && STEPS[r.step].t.toLowerCase().replace('muni star', 'a Muni Star'), `$${Number(r.won || 0).toLocaleString('en-US')} won`].filter(Boolean).join(', '))), h('span', {}, h('b', {}, String(r.level || 1)), 'Level'),
          h('div', { class: 'crests' }, COURSES.map((q) => h('span', { class: (c[q.id] || 0) >= TOP ? 'on' : '' }, C.isOpen(q) || c[q.id] ? h('img', { alt: q.name, src: crestUrl(q.id) }) : h('em', {}, '?'), String(c[q.id] || 0)))));
      }));
    G.faces(face, this.el);
  }

  // what retiring really costs, and what you may keep
  retire() {
    const G = this.g, C = G.career, g = C.g, look = { ...g.look }, books = new Set(Object.keys(g.book).map((k) => k.replace('moon', ''))).size, lose = [`level ${C.level}`, `$${g.money}`, Object.values(g.gear).some(Boolean) && 'your clubs and gear', g.cart && Object.keys(g.cart.own).length && 'your cart', books && 'your yardage book', (g.log || []).length && 'your handicap card', Object.keys(g.bests || {}).length && 'your place on the board'].filter(Boolean);
    this.page(`Retire ${g.name}?`, h('p', {}, `You give up ${lose.length > 1 ? `${lose.slice(0, -1).join(', ')} and ${lose.at(-1)}` : lose[0]}. Course records you set stay up, and so do the courses you opened. ${g.name} goes on the wall for good.`), h('p', {}, 'The next golfer gets new DNA and a new skill. No promises they are better.'),
      h('button', { class: 'btn go wide', 'data-noe': true, onclick: () => { C.retire(); this.creator(look); } }, 'Retire, keep the look'),
      h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => { C.retire(); this.creator(); } }, 'Retire, start fresh'));
  }

  // what the round did for your golfer
  climbed(u) {
    const G = this.g, C = G.career;
    if (!u) return null;
    const name = courseInfo(u.id).name, n = C.levelAt(u.id), q = C.lv.c[u.id], next = COURSES.find((c) => C.isOpen(c) && C.levelAt(c.id) < TOP), done = n >= TOP;
    if (u.full) return next ? h('p', {}, `${name} has nothing left to teach you. ${next.name} does.`) : null;
    if (u.ups.length) setTimeout(() => G.sfx.win(), 700);
    return h('div', { class: `rise${u.ups.length ? ' on' : ''}` }, h('div', { class: 'lvl' }, h('b', {}, `${name}, level ${n}`), h('span', {}, `+${u.xp}${done ? '' : `, ${need(n) - q.xp} to go`}`), h('i', { style: `--v:${done ? 100 : (q.xp / need(n)) * 100}` })),
      h('small', {}, u.parts.map(([t, v]) => `${t} ${v}`).join(', ')), u.ups.length ? h('p', { class: 'total' }, `${C.g.name} is now level ${C.level} of ${MOST}.${done ? ` All ten at ${name}, done.` : ''}`) : null, u.open.map(([, t, d]) => h('p', { class: 'news' }, `${t}. ${d}`)), C.lv.pts && u.ups.length ? h('button', { class: 'btn wide', onclick: () => { G.lobby(); this.golfer(); } }, `Spend ${C.lv.pts} ${C.lv.pts === 1 ? 'point' : 'points'}`) : null);
  }

  // a bare scorecard
  sheetOf(pars, rows) {
    const tot = (a) => a.reduce((x, y) => x + y, 0), cell = (v, p) => h('td', {}, h('i', { class: v < p ? (v < p - 1 ? 'm u2' : 'm u1') : v > p ? (v > p + 1 ? 'm o2' : 'm o1') : 'm' }, String(v)));
    const row = (n, a, cls) => h('tr', { class: cls || '' }, h('th', {}, n), a.map((v, i) => (cls === 'head' || cls === 'par' ? h('td', {}, String(v)) : cell(v, pars[i]))), h('td', { class: 'tot' }, cls === 'head' ? 'Tot' : String(tot(a))));
    return h('table', { class: 'score' }, row('Hole', pars.map((_, i) => i + 1), 'head'), row('Par', pars, 'par'), rows.map((r) => row(...r)));
  }
  results(o) {
    const pars = o.pars, tot = (a) => a.reduce((x, y) => x + y, 0), G = this.g, C = G.career;
    // circles under par, squares over, doubled for two or more
    const cell = (v, p, n) => h('td', n ? { class: n > 1 ? 'dot two' : 'dot' } : {}, h('i', { class: v < p ? (v < p - 1 ? 'm u2' : 'm u1') : v > p ? (v > p + 1 ? 'm o2' : 'm o1') : 'm' }, String(v)));
    const row = (n, a, cls, dots) => h('tr', { class: cls || '' }, h('th', {}, n), a.map((v, i) => (cls === 'head' || cls === 'par' ? h('td', {}, String(v)) : cell(v, pars[i], dots && dots[i]))), h('td', { class: 'tot' }, cls === 'head' ? 'Tot' : String(tot(a))));
    const st = o.st, fw = st.filter((q) => q.f !== null), gap = o.tot - o.rec.v, nx = C.next(o.id), full = st.length === 9;
    const stat = (v, t) => h('div', {}, h('b', {}, v), h('span', {}, t));
    this.put(h('div', { class: 'full' }, h('div', { class: 'in' }, h('h1', {}, o.head), h('p', {}, o.text),
      h('table', { class: 'score' }, row('Hole', pars.map((_, i) => i + 1), 'head'), row('Par', pars, 'par'), row(C.g.name, o.me, 'me', o.dots), o.opp.map((p) => row(p.name, p.scores, '', p.dots))), o.dots ? h('p', { class: 'tip' }, 'A dot is a stroke given on that hole.') : null,
      full ? h('div', { class: 'trio' }, stat(`${fw.filter((q) => q.f).length}/${fw.length}`, 'Fairways'), stat(`${st.filter((q) => q.g).length}/9`, 'Greens in reg'), stat(String(tot(st.map((q) => q.p))), 'Putts')) : null,
      o.hc && o.hc.now !== null ? h('div', { class: 'badge flat' }, h('b', {}, hcp(o.hc.now)), h('span', {}, 'Handicap', h('small', {}, C.guess ? `${o.hc.was === null ? 'Your first guess' : 'Still a guess'}. ${C.cardsToGo} and it opens doors` : o.hc.low ? 'The lowest it has ever been' : o.hc.now === o.hc.was ? 'Same as before' : `${Math.abs(o.hc.now - o.hc.was).toFixed(1)} ${o.hc.now < o.hc.was ? 'better' : 'worse'} than before`))) : null,
      o.lines.map((l) => h('p', { class: 'news' }, l)),
      h('div', { class: 'pays' }, o.post.lines.map(([t, v]) => h('div', {}, h('span', {}, t), h('b', {}, `$${v}`)))),
      o.steps > 0 && h('p', {}, `You walked ${o.steps.toLocaleString('en-US')} ${o.steps === 1 ? 'step' : 'steps'}, ${miles(o.walk)}.`),
      this.cost(o),
      this.climbed(o.up),
      h('p', {}, !o.took && gap > 0 ? `${gap} off the course record${nx ? `. Next up: ${poss(nx.name)} ${nx.v}, worth $${nx.pay}` : ''}.` : o.took ? 'The course record is yours.' : gap === 0 ? 'That ties the course record. One better takes it.' : 'Lower than the course record.'),
      h('button', { class: 'btn go wide', onclick: () => this.leave(() => { G.lobby(); if (o.cup) this.cupBoard(o.cup); else if (o.live) this.friends(); else if (C.life) this.play(); else this.games(); }) }, o.cup ? 'Leaderboard' : o.live ? 'Play with friends again' : C.life ? `On to ${C.today_().name}` : 'Play it again'),
      o.ghost && o.ghost.sent ? [h('button', { class: 'btn wide', style: 'margin-top:10px', onclick: () => this.dare(o.ghost) }, 'Dare a friend to beat it'), h('p', { class: 'note', role: 'status' })] : null,
      h('div', { class: 'cols', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: () => G.brag.round(o) }, 'Share your card'), h('button', { class: 'btn', 'data-back': true, onclick: () => this.leave(() => this.home()) }, 'Clubhouse')))));
  }
}
export { toPar, S };
