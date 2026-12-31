// Work you can actually do. The greens crew goes out before the sun and cuts tomorrow's holes, and tomorrow everybody plays them.
// A caddie walks five greens with one of the regulars: you read the putt, they hit it, and they tip when it drops.
import * as THREE from 'three';
import { S, COURSES, courseInfo } from './course.js';
import { CLUBS, BALL_R, makeLaunch, simulate } from './physics.js';
import { h, $, Menus } from './ui.js';
import { clamp, lerp, smoothstep, toFeet, makeRng } from './util.js';
import { dayNo } from './day.js';
import { Mate, BALLS } from './mates.js';
import { localsOf, markFor, TALK } from './locals.js';
import { THEIRS } from './markers.js';
import { short } from './crew.js';
import { called } from './trust.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, PT = CLUBS.length - 1, GREENS = 3, PUTTS = 5, TIP = 6;
const D = Math.PI / 180, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), slope = (c, x, z) => { const g = c.gradAt(x, z, {}); return hyp(g.x, g.z); };
const feet = (m) => { const v = Math.max(1, Math.round(toFeet(m))); return `${v} ${v === 1 ? 'foot' : 'feet'}`; };

// Could a hole go here? null when it could, or what is wrong with it. The same rule on every phone, for cutting one and for believing one
export function unfair(c, q, x, z) {
  if (hyp(x - q.green[0], z - q.green[1]) > 34 || c.surfaceAt(x, z) !== S.GREEN) return 'That is not the green.';
  if (c.dist(x, z, 1) > -2.9) return 'Too close to the edge.';
  let s = slope(c, x, z);
  for (let a = 0; a < 6.28; a += 1.05) s = Math.max(s, slope(c, x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9));
  return s > 0.045 ? 'Too much slope. Nothing would stop.' : null;
}
const verdict = (c, x, z) => {
  const e = -c.dist(x, z, 1), s = slope(c, x, z);
  if (e < 3.9 && s > 0.022) return 'Tucked, and on a slope. They are going to say things about you.';
  if (e < 3.9) return 'Tucked right by the edge. They will aim at the middle, if they are smart.';
  if (s > 0.026) return 'That one moves at the end. Good.';
  return ['Fair. Nobody will say a word, which in this job is praise.', 'Right in the open. Somebody makes an ace tomorrow.', 'Nice and clean.'][Math.abs(Math.round(x * 7 + z * 3)) % 3];
};

export const Duty = {
  // ---------- the holes other people cut ----------
  async getCuts(id, day) {
    const B = this.cutBook || (this.cutBook = {}), k = `${id}_${day}`;
    if (B[k] && this.t - B[k].t < 240) return B[k].L;
    const d = await this.net.call('cut', { p_token: this.net.me ? this.net.me.token : null, p_do: 'get', p_course: id, p_day: day }, { tries: 1 }).catch(() => null);
    if (!d || !Array.isArray(d.L)) return (B[k] && B[k].L) || [];
    B[k] = { t: this.t || 0, L: d.L.filter((q) => q && Number.isInteger(q.h) && q.h >= 0 && q.h < 9 && Number.isFinite(q.x) && Number.isFinite(q.z)).map((q) => ({ h: q.h, x: q.x, z: q.z, by: called(q.by), me: !!q.me })) };
    return B[k].L;
  },
  // today's day, with whatever the greens crew did to it. Holes you cut without an account are only yours
  withCuts(u, id) {
    this.cutsNow(id).forEach((q) => (u.pins[q.h] = [q.x, q.z]));
    return u;
  },
  cutsNow(id, day = dayNo()) {
    const k = `${id}_${day}`, L = [...(((this.cutBook || {})[k] || {}).L || [])];
    ((this.career.d.cuts || {})[k] || []).forEach((q) => L.some((x) => x.h === q.h) || L.push({ ...q, me: true }));
    return L;
  },
  // which hole that is on the green: one of the three the course came with, or one somebody cut
  pinAt(q, v) {
    if (Array.isArray(v)) return Number.isFinite(v[0]) && Number.isFinite(v[1]) && !unfair(this.course, q, v[0], v[1]) ? [v[0], v[1]] : q.pins[0];
    return q.pins[Math.min(q.pins.length - 1, Math.floor((v ?? 0.5) * q.pins.length))];
  },
  whoCut(i) {
    const v = this.u && this.u.pins[i];
    if (!Array.isArray(v)) return null;
    const q = this.cutsNow(this.course.id).find((x) => x.h === i && Math.abs(x.x - v[0]) < 0.02 && Math.abs(x.z - v[1]) < 0.02);
    return q ? (q.me ? 'You' : q.by) : null;
  },
  cutSay(i) {
    const w = this.whoCut(i);
    return !w || w === 'Guest' ? '' : ` ${w} cut this one.`;
  },
  // after a level loads: has anybody been out this morning?
  freshCuts() {
    const id = this.course.id;
    if (this.career.d.town === 0) return;
    this.getCuts(id, dayNo()).then((L) => {
      if (L.length && this.course.id === id && !this.round && !this.drill && !this.duty && ['menu', 'title', 'create'].includes(this.state)) this.newDay();
    });
  },
  // you finished one that somebody cut: they would like to know
  puttedOn(i) {
    const r = this.round;
    if (!r || !Array.isArray(this.u.pins[i]) || this.whoCut(i) === 'You') return;
    (r.cutp || (r.cutp = [])).push([i, Math.min(6, this.hs.p)]);
  },
  tellCuts() {
    const r = this.round;
    if (r && r.cutp && r.cutp.length) this.net.call('cut', { p_token: this.net.me ? this.net.me.token : null, p_do: 'played', p_course: this.course.id, p_day: dayNo(), p_arg: r.cutp }, { tries: 2 }).catch(() => {});
  },
  async cutNews(el) {
    if (!this.net.me) return;
    const d = await this.net.mine('cut', { p_do: 'news' }).catch(() => null), q = d && Array.isArray(d.L) && d.L.find((x) => x && COURSES.some((c) => c.id === x.course) && x.n > 0);
    if (!q || !el.isConnected) return;
    const avg = (q.putts / q.n).toFixed(1), n = q.n | 0, how = avg > 2.2 ? 'They were not happy.' : avg < 1.7 ? 'They want you back every day.' : 'Nobody complained.';
    const box = h('div', { class: 'beaten', role: 'status' }, h('b', {}, 'People putted at your holes'), h('p', {}, `${courseInfo(q.course).name}: ${n} ${n === 1 ? 'putt-out' : 'putt-outs'}, ${avg} putts each. ${how}`), h('div', { class: 'cols' }, h('button', { class: 'btn', onclick: () => { box.remove(); this.sfx.tick(); this.net.mine('cut', { p_do: 'seen' }).catch(() => {}); } }, 'Good')));
    el.prepend(box);
  },

  // ---------- clocking in and out ----------
  async clockIn(id) {
    const cut = id === 'greens', M = this.menus;
    M.told = null;
    if (cut && !(await this.ride('mulligan').catch(() => false))) return M.play();
    M.clear();
    this.dropCrew();
    this.round = null;
    this.held = null;
    this.teed = false;
    this.strokes = 0;
    this.ball = null;
    this.mode = cut ? 'cut' : 'loop';
    this.duty = { kind: this.mode, n: -1, done: [], tips: 0, made: 0, step: 'go' };
    this.sfx.setScene('play');
    this.newDay();
    this.wind.mph = 0;
    this.world.windMph = 2;
    this.hud(true);
    if (cut) await this.cutPlan();
    else this.loopPlan();
    if (this.duty) this.nextDuty();
  },
  nextDuty() {
    const d = this.duty;
    d.n++;
    d.step = 'go';
    if (d.n >= d.list.length) return this.clockOut();
    d.kind === 'cut' ? this.toCut(d.list[d.n]) : this.toRead(d.list[d.n]);
  },
  clockOut() {
    const d = this.duty, C = this.career, M = this.menus;
    if (!d) return;
    const out = C.work(), n = d.done.length;
    if (d.kind === 'cut' && n) {
      out.push([n === GREENS ? 'Three clean holes. Walt noticed' : `${n} ${n === 1 ? 'hole' : 'holes'} cut`, C.cash(n * 4)], [d.sent ? 'Tomorrow everybody at Mulligan plays them.' : this.net.me ? 'You play them tomorrow.' : 'You play them tomorrow. Log in, and next time everybody does.', 0]);
      C.know('mulligan', n * 0.4);
      C.g.cut = (C.g.cut || 0) + n;
    }
    if (d.kind === 'loop' && d.done.length) {
      if (d.tips) out.push([`${d.made} of ${d.done.length} went in. Tips`, C.cash(d.tips)]);
      else out.push([`${short(d.w.name)} did not make one. ${short(d.w.name)} blames the caddie`, 0]);
      C.know(this.course.id, d.made * 0.3);
    }
    C.save();
    this.offDuty();
    this.lobby();
    M.told = out;
    if (out.some(([, v]) => v > 0)) this.sfx.cash();
    M.play();
  },
  offDuty() {
    const d = this.duty;
    if (!d) return;
    if (d.kind === 'lot') this.lotOver(d);
    if (d.mate) d.mate.dispose();
    for (const m of [d.ring, d.g, d.cutter]) if (m) m.removeFromParent();
    (d.junk || []).forEach((q) => q.dispose());
    this.world.pinFlags.forEach((f) => (f.visible = true));
    this.line.visible = false;
    this.crouch = 0;
    this.duty = null;
    this.mode = null;
  },
  dutyButtons() {
    const d = this.duty;
    if (this.state === 'fix' || d.step === 'watch') return this.action();
    const out = ['Clock out', () => this.clockOut()];
    if (d.step === 'next') return this.act2(d.n + 1 >= d.list.length ? 'That is the shift' : 'Next green', () => this.nextDuty(), ...(d.n + 1 >= d.list.length ? [] : out));
    if (d.kind === 'cut') return this.act2(d.bad === null && this.vel < 0.4 ? 'Cut it here' : null, () => this.cutIt(), ...out);
    if (d.step === 'read') return this.act2(d.w.look.sex === 'female' ? 'Tell her' : 'Tell him', () => this.tellIt(), ['Read it', 'Other side', 'Stand up'][this.crouch || 0], () => { this.crouch = ((this.crouch || 0) + 1) % 3; this.snap = true; this.sfx.tick(); });
    this.action();
  },
  act2(a, fa, b, fb) {
    this.eFn = a ? fa : null;
    this.action(a, fa, b, fb);
  },
  dutyStep(dt) {
    const d = this.duty;
    if (d.kind === 'lot') return this.lotStep(dt);
    if (d.mate) d.mate.step(dt);
    if (d.kind === 'cut') this.cutLook();
    else this.readLook(dt);
    this.dutyButtons();
  },

  // ---------- the greens crew ----------
  async cutPlan() {
    const d = this.duty, day = dayNo() + 1;
    await this.getCuts(this.course.id, day);
    const L = this.cutsNow(this.course.id, day);
    if (this.duty !== d) return;
    d.day = day;
    // greens nobody has been to yet, nearest the shed first, and a different start every day
    const gone = new Set(L.map((q) => q.h)), r = makeRng(day * 31 + ((this.career.life || {}).day || 0)), at = Math.floor(r() * 9), free = Array.from({ length: 9 }, (_, i) => (at + i) % 9).filter((i) => !gone.has(i));
    d.list = free.slice(0, GREENS);
    if (!d.list.length) this.say('Somebody beat you to it. Every green is done.', 4000);
    // the ring that shows you where it would go
    const mat = (d.mat = new THREE.MeshBasicMaterial({ color: 0xc8ff3d, transparent: true, opacity: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })), geo = new THREE.RingGeometry(0.17, 0.225, 40), dot = new THREE.CircleGeometry(0.054, 24), hole = new THREE.MeshBasicMaterial({ color: 0x050604, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), flat = (g, m) => { const e = new THREE.Mesh(g, m); e.rotation.x = -Math.PI / 2; return e; };
    d.ring = new THREE.Group();
    d.ring.add(flat(geo, mat), flat(dot, hole));
    d.g = new THREE.Group();
    // a cup cutter: a pipe with an edge on it, a shaft, and a bar to lean on
    const steel = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.34, metalness: 0.85, envMap: this.world.env, envMapIntensity: 0.6 }), red = new THREE.MeshStandardMaterial({ color: 0xc3281c, roughness: 0.5 }), pipe = new THREE.CylinderGeometry(0.056, 0.056, 0.24, 24, 1, true), rod = new THREE.CylinderGeometry(0.011, 0.011, 0.78, 10), bar = new THREE.CylinderGeometry(0.015, 0.015, 0.42, 12), K = (d.cutter = new THREE.Group()), put = (g, m, y, rz = 0) => { const e = new THREE.Mesh(g, m); e.position.y = y; e.rotation.z = rz; e.castShadow = true; K.add(e); };
    steel.side = THREE.DoubleSide;
    put(pipe, steel, 0.12);
    put(rod, steel, 0.6);
    put(bar, red, 0.98, Math.PI / 2);
    K.visible = false;
    d.junk = [mat, geo, dot, hole, steel, red, pipe, rod, bar];
    this.world.scene.add(d.ring, d.g, K);
  },
  toCut(i) {
    const c = this.course, q = (this.hole = c.holes[i]), d = this.duty;
    c.setPin(this.pins[i]);
    // the cart stays off the grass that matters, and you walk on from that side
    this.me = { x: q.green[0], z: q.green[1], yaw: Math.atan2(q.green[0] - q.tee[0], q.green[1] - q.tee[1]) };
    this.parkBehind();
    const a = Math.atan2(this.cart.x - q.green[0], this.cart.z - q.green[1]);
    for (let r = 1; r < 40; r += 0.5) if (c.dist(q.green[0] + Math.sin(a) * r, q.green[1] + Math.cos(a) * r, 1) > -1) { this.me = { x: q.green[0] + Math.sin(a) * r, z: q.green[1] + Math.cos(a) * r, yaw: a + Math.PI }; break; }
    this.toWalk();
    this.snap = true;
    d.step = 'cut';
    d.bad = '';
    d.said = '';
    this.say(`Green ${q.n}, ${q.name}. Find tomorrow a hole.`, 3400);
    this.hint('cutter', 'Walk until the ring goes green. Not by the edge, not on a hill, and not where it is today.', 6000, () => !!this.duty && this.duty.step === 'cut');
  },
  cutLook() {
    const d = this.duty, c = this.course, on = d.step === 'cut' && this.state === 'walk';
    d.ring.visible = on;
    if (!on) return;
    const a = this.me.yaw, x = this.me.x + Math.sin(a) * 1.15 - Math.cos(a) * 0.8, z = this.me.z + Math.cos(a) * 1.15 + Math.sin(a) * 0.8, p = c.pin; // a step ahead and to one side, where you can see it past your own legs
    d.at = { x, z };
    d.bad = unfair(c, this.hole, x, z) || (hyp(p.x - x, p.z - z) < 4 ? 'Too near today\u2019s hole.' : null);
    d.ring.position.set(x, c.heightAt(x, z) + 0.012, z);
    d.mat.color.set(d.bad ? 0xff6a3d : 0xc8ff3d);
    if (this.vel > 0.1) d.still = this.t;
    // say what is wrong with it once you stop to look
    if (d.bad && d.bad !== d.said && this.t - (d.still || 0) > 0.5 && this.t > (this.sayEnd || 0)) {
      d.said = d.bad;
      this.say(d.bad, 2400);
    }
  },
  cutIt() {
    const d = this.duty, s = { k: 'cut', x: Math.round(d.at.x * 100) / 100, z: Math.round(d.at.z * 100) / 100 };
    if (this.state !== 'walk' || unfair(this.course, this.hole, s.x, s.z)) return;
    this.fixing = { s, t: 0, yaw: this.me.yaw };
    this.me.x = s.x - Math.sin(this.me.yaw) * 0.44;
    this.me.z = s.z - Math.cos(this.me.yaw) * 0.44;
    this.stand();
    this.state = 'fix';
    this.pose = 'fix';
    this.stick.show(false);
    this.sfx.tick();
    this.man.fade(0.35);
  },
  // lean on it, turn it, lift out the plug, drop in the cup
  cutStep(dt) {
    const f = this.fixing, d = this.duty, c = this.course, y = c.heightAt(f.s.x, f.s.z), K = d.cutter;
    f.t += dt;
    const t = f.t, turn = clamp((t - 0.5) / 1.7, 0, 1), a = Math.sin(turn * Math.PI * 5) * 0.55, up = smoothstep(2.3, 2.9, t), sink = 0.17 * turn * (1 - up), k = smoothstep(0, 0.4, t) * (1 - smoothstep(3.1, 3.5, t)), top = 0.98 - sink + up * 0.1;
    this.man.relaxed({
      px: 0, py: lerp(0.985, 0.955 - 0.05 * turn * (1 - up), k), pz: -0.02 * k, pyaw: 0, pbend: lerp(2, 9, k), cyaw: a * 14 * k, cbend: lerp(3, 26 + 10 * turn * (1 - up), k), cside: 0,
      footL: { x: 0.17, z: 0.02, yaw: 14 }, footR: { x: -0.17, z: -0.04, yaw: -14 },
      hands: (s) => { const sg = s === 'l' ? 1 : -1; return V(sg * 0.27, 0.86, 0.06).lerp(V(sg * 0.17 * Math.cos(a), top, 0.44 - sg * 0.17 * Math.sin(a)).divideScalar(this.man.root.scale.y || 1), k); }, thumbs: [-1, 0, 0], curl: lerp(0.3, 0.95, k), look: V(0, 0.2, 0.7), pole: [0.9, -0.3, -0.5],
    });
    K.visible = t > 0.15 && t < 3.3;
    K.position.set(f.s.x, y - sink + up * 0.1, f.s.z);
    K.rotation.y = f.yaw + a;
    ['cut', 'cut', 'cut'].forEach((_, i) => { if (t > 0.7 + i * 0.5 && (f.n || 0) === i) { f.n = i + 1; this.sfx.mend('press'); } });
    if (t > 2.75 && !f.done) {
      f.done = true;
      this.sfx.cup();
      const g = this.world.cups[0].clone(), F = this.world.pinFlags[0].clone();
      g.visible = F.visible = true;
      g.position.set(f.s.x, y + 0.006, f.s.z);
      F.position.set(f.s.x, y, f.s.z);
      F.children.forEach((e) => e.scale.set(1, 1, 1)); // the far one it is copied from is drawn fatter, so you can see it
      F.scale.set(1, 0.02, 1);
      d.g.add(g, F);
      f.F = F;
    }
    if (f.F) f.F.scale.y = lerp(0.02, 1, smoothstep(2.95, 3.4, t));
    if (t > 3.7) this.cutDone(f.s);
  },
  cutDone(s) {
    const d = this.duty, C = this.career, i = d.list[d.n], all = C.d.cuts || (C.d.cuts = {}), k = `${this.course.id}_${d.day}`;
    for (const q in all) if (!(+q.split('_')[1] >= d.day - 1)) delete all[q];
    d.cutter.visible = false;
    d.done.push(s);
    (all[k] || (all[k] = [])).push({ h: i, x: s.x, z: s.z });
    C.save();
    d.step = 'next';
    this.toWalk();
    this.say(verdict(this.course, s.x, s.z), 3800);
    if (this.net.me) this.net.mine('cut', { p_do: 'cut', p_course: this.course.id, p_day: d.day, p_hole: i, p_x: s.x, p_z: s.z }).then((r) => { if (r && r.ok) d.sent = 1; else if (r && r.err === 'taken' && this.duty === d) this.say('Somebody got to that one a minute before you.', 3600); }).catch(() => {});
  },

  // ---------- carrying the bag ----------
  loopPlan() {
    const d = this.duty, c = this.course, L = localsOf(c.id), day = (this.career.life || {}).day || 0, r = makeRng(day * 77 + 5), w = (d.w = L[day % L.length]), at = Math.floor(r() * 9);
    d.list = Array.from({ length: PUTTS }, (_, k) => ({ i: (at + k * 2) % 9, want: [2.4, 3.4, 4.6, 3, 6.2][k] }));
    d.mate = new Mate(this, { name: short(w.name), look: w.look, seat: 1, color: BALLS[1], mark: markFor(w), mk: THEIRS[w.id], near: 0.1 });
    this.sfx.people(c.id);
    d.load = d.mate.load();
  },
  async toRead({ i, want }) {
    const c = this.course, q = (this.hole = c.holes[i]), d = this.duty;
    c.setPin(this.pins[i]);
    await d.load;
    if (this.duty !== d) return;
    // a putt with something in it: across a hill rather than straight up one
    const p = c.pin, g = c.gradAt(p.x, p.z, {}), G = hyp(g.x, g.z) || 1;
    let best = null, low = 1e9;
    for (let n = 0; n < 300; n++) {
      const a = Math.random() * 6.283, l = want * (0.9 + Math.random() * 0.2), x = p.x + Math.cos(a) * l, z = p.z + Math.sin(a) * l;
      if (c.dist(x, z, 1) > -0.8) continue;
      const v = Math.abs((Math.cos(a) * g.x + Math.sin(a) * g.z) / G) + Math.random() * 0.5;
      if (v < low) [low, best] = [v, { x, z }];
    }
    this.ball = best || { x: p.x + want, z: p.z };
    this.me = { ...this.ball, yaw: Math.atan2(p.x - this.ball.x, p.z - this.ball.z) };
    this.parkBehind();
    this.toWalk();
    this.setClub(PT);
    this.clubMesh.visible = false;
    this.stick.show(false);
    this.held = null;
    this.toPin = hyp(p.x - this.ball.x, p.z - this.ball.z);
    this.aim = Math.atan2(p.x - this.ball.x, -(p.z - this.ball.z));
    this.lie = S.GREEN;
    this.crouch = 0;
    // they wait by the hole. You are down behind the ball
    const M = d.mate, s = M.man.side, rx = Math.cos(this.aim), rz = Math.sin(this.aim);
    M.club.visible = false;
    M.sim = null;
    M.lay(this.ball.x, this.ball.z);
    M.put(p.x - rx * 1.15 * s + Math.sin(this.aim) * 0.5, p.z - rz * 1.15 * s - Math.cos(this.aim) * 0.5, -this.aim);
    this.man.root.visible = false;
    this.state = 'read';
    this.pose = 'idle';
    this.snap = true;
    d.step = 'read';
    this.aimLine();
    this.world.pinFlags[i].visible = false;
    $('#card').replaceChildren(h('span', {}, `${short(d.w.name)}, ${feet(this.toPin)}`));
    this.say(d.n ? ['Where is this one going?', 'Same again. Where?', 'Talk to me.', 'Last one. Where?'][d.n - 1] : `${short(d.w.name)}: Read it for me. I only see straight lines.`, 3400);
    this.hint('caddie', 'Drag to point the line. Aim where it has to start, not where it ends up.', 6000, () => !!this.duty && this.duty.step === 'read');
  },
  // a straight line on the grass, from the ball to as far as the hole
  aimLine() {
    const c = this.course, b = this.ball, L = this.line, A = L.geometry.attributes.position.array, n = 90;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * this.toPin, x = b.x + Math.sin(this.aim) * u, z = b.z - Math.cos(this.aim) * u;
      A.set([x, c.heightAt(x, z) + 0.014, z], i * 3);
    }
    L.geometry.attributes.position.needsUpdate = true;
    L.geometry.setDrawRange(0, n);
    L.visible = true;
    this.lineDirty = false;
  },
  readLook() {
    const d = this.duty;
    if (d.step === 'read' && this.lineDirty) this.aimLine();
    if (d.mate.man) d.mate.man.root.visible = !this.crouch;
    this.man.root.visible = false;
  },
  // they putt it where you said, at a pace of their own
  tellIt() {
    const d = this.duty;
    if (d.step !== 'read') return;
    const { aim, pw, l } = this.strokeOf(this.aim, d.w.skill);
    this.crouch = 0;
    this.snap = true;
    this.line.visible = false;
    d.step = 'watch';
    d.mate.hit({ ci: PT, aim, top: clamp(Math.pow(pw, 1 / 1.6), 0.05, 1), l, w: { x: 0, z: 0 }, tee: false, cup: 1.08, id: 800 + d.n, look: 1.3 }, (s) => this.wentIn(s));
  },
  // down that line, hard enough to finish a foot past, and about as well as that golfer does anything
  strokeOf(line, skill) {
    const c = this.course, b = this.ball, club = CLUBS[PT], want = this.toPin + 0.32, k = clamp(skill, 0, 1), still = { x: 0, z: 0 }, range = 18.3;
    let q = clamp(want / range, 0.02, 1.1);
    for (let i = 0; i < 7; i++) {
      const e = simulate(c, b, makeLaunch({ club, power: q, heading: line, puttRange: range }), still, { cup: false, every: 90 }).rest, went = hyp(e.x - b.x, e.z - b.z) || 0.01;
      q = clamp(q * clamp(want / went, 0.5, 1.8), 0.015, 1.15);
    }
    const n = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random()), aim = line + n() * lerp(0.009, 0.004, k), pw = q * (1 + n() * lerp(0.045, 0.022, k));
    return { aim, pw, l: makeLaunch({ club, power: pw, heading: aim, puttRange: range, lie: S.GREEN }) };
  },
  wentIn(s) {
    const d = this.duty, w = d.w, p = this.course.pin, b = this.ball, in_ = s.mode === 'holed', L = this.toPin, ux = (p.x - b.x) / L, uz = (p.z - b.z) / L, ex = s.x - p.x, ez = s.z - p.z, side = ez * ux - ex * uz, long = ex * ux + ez * uz;
    if (!d) return;
    d.done.push(in_ ? 1 : 0);
    const T = TALK[w.id] || {}, speak = (k) => { this.sfx.local(w.id, k, 1); return `${short(w.name)}: ${T[k]}`; };
    if (in_) {
      const v = Math.round(TIP * courseInfo(this.course.id).k * (L > 4 ? 1.5 : 1));
      d.made++;
      d.tips += v;
      d.mate.joy = 1.9;
      this.sfx.applause(0.3);
      this.say(d.made === 1 && T.good ? speak('good') : `In. $${v} for the read.`, 3600);
    } else {
      const g = this.course.gradAt(p.x, p.z, {}), low = (-uz * side) * g.x + (ux * side) * g.z < 0, off = Math.abs(side);
      this.say(long < -0.25 && off < 0.2 ? 'Good read. Never got there.' : off < 0.1 ? 'Burned the edge.' : `Missed on the ${low ? 'low' : 'high'} side, ${feet(off)}. ${low ? 'It needed more room.' : 'You gave it too much.'}`, 4200);
    }
    d.step = 'next';
  },
};
