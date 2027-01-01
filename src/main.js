// MUNI STAR: the round. Address, swing, find it, drive, putt, get paid.
import * as THREE from 'three';
import { loadCourse, S, courseInfo, LOTS } from './course.js';
import { World, GFX } from './world.js';
import { loadBody, Human, gait, sunShade } from './human.js';
import { BallSim, setPlace, simulate, makeLaunch, manyCups, CLUBS, BALL_R } from './physics.js';
import { Cart } from './cart.js';
import { Career, fieldOf, localScore } from './career.js';
import { Bets, strokes } from './bets.js';
import { Match, localsOf, stakeFor, short, CROWN, GIMME } from './crew.js';
import { notes, drawPin, tipOf } from './notes.js';
import './memory.js';
import './stats.js';
import './mark.js';
import './week.js';
import { miles } from './history.js';
import { faceOf } from './faces.js';
import { Phone } from './call.js';
import { Penny } from './penny.js';
import { Town, together, folks } from './town.js';
import { Muni, Story } from './muni.js';
import { MATES } from './cause.js';
import { Plans } from './plan.js';
import { Temper, Fuss } from './temper.js';
import { Manners } from './manners.js';
import { Wild } from './wild.js';
import { Unruly } from './unruly.js';
import { Mower } from './mower.js';
import { Customs } from './customs.js';
import { Picker } from './picker.js';
import { Finds, Wrong } from './finds.js';
import { chipOf } from './locals.js';
import { Ahead } from './ahead.js';
import { $, h, Pad, Stick, Watch, Menus, firstLook } from './ui.js';
import { Sfx } from './audio.js';
import { Desk, Starter, FIX } from './desk.js';
import { Errands, Errand } from './errand.js';
import { Kennel } from './pup.js';
import { Lockers } from './locker.js';
import { Ghost, Tapes } from './ghost.js';
import { Alive } from './alive.js';
import { Routine, TAUGHT } from './routine.js';
import { Marking, MARKERS } from './markers.js';
import { MOVES, drift as sway, parts } from './moves.js';
import { Road } from './road.js';
import { LADDER, STEPS } from './climb.js';
import { bindKeys, badge } from './keys.js';
import { Radio } from './radio.js';
import { Brag } from './brag.js';
import { Studio } from './studio.js';
import { clubGeo, dressed } from './merch.js';
import { paintBall, setBall, turnBall, fromAbove, markOf } from './ball.js';
import { Toss } from './toss.js';
import { Net } from './net.js';
import { Live } from './live.js';
import './online.js';
import { Board } from './board.js';
import { Practice } from './practice.js';
import { Duty } from './duty.js';
import { League } from './league.js';
import { Skids } from './skid.js';
import { RecCenter } from './rec.js';
import { Afoot } from './foot.js';
import { Lot, Parked } from './lot.js';
import { Trunk } from './hot.js';
import { Fling, teach } from './fling.js';
import { Delay } from './delay.js';
import { Tenth } from './tenth.js';
import { Vice } from './vice.js';
import { Hours } from './hours.js';
import { Judged } from './judges.js';
import { Afar } from './afar.js';
import { Yards } from './yards.js';
import { React } from './react.js';
import { skyPay } from './sky.js';
import { today, drift, windAt } from './day.js';
import { rollOf, luck } from './ability.js';
import { Trouble } from './trouble.js';
import { Nerve } from './nerve.js';
import { slopeAt, lieWords, shapesFor, SHAPES } from './shots.js';
import { Tracer } from './level.js';
import './season.js';
import { prefs, clamp, lerp, damp, smoothstep, easeOutCubic, easeInOut, toYards, toFeet, toPar, scoreName, LITE, LoadError, reloadLite, started, wait } from './util.js';

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MPH = 0.44704, PUTT_MAX = 18.3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const MODEL = (c) => (c.id === 'DR' ? 'driver' : c.head === 'wood' ? 'wood' : c.head === 'putter' ? 'putter' : ['GW', 'SW', 'LW', 'PW'].includes(c.id) ? 'wedge' : 'iron');
const LEN = { driver: 1.02, wood: 0.97, iron: 0.85, wedge: 0.82, putter: 0.736 };
// shorter swings with a wedge: where they sit on the pad, and how far back counts
const WEDGES = ['PW', 'GW', 'SW', 'LW'], PARTS = [{ k: 'q', t: '\u00be', n: 'Three-quarter', at: 0.75, from: 0.63 }, { k: 'h', t: '\u00bd', n: 'Half', at: 0.5, from: 0.38 }];
const BOOK = { normal: '', punch: 'p', flop: 'f' }; // where each kind of shot is kept in the yardage book
// flat ground and still air for ever, to find out how far a shot really was
const PLAIN = { heightAt: () => 0, surfaceAt: () => S.FAIRWAY, gradAt: (x, z, g) => { g.x = g.z = 0; return g; }, inBounds: () => true, isWater: () => false, hasWater: false, waterLevel: -99, treesNear: () => [], pin: { x: 1e6, z: 1e6 } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// mending the ground: when each move lands, its sound, and where around the mark
const MEND = [[0.62, 'mend', -0.045, 0], [0.88, 'mend', 0.03, 0.04], [1.14, 'mend', 0.03, -0.04], [1.62, 'tamp', 0, 0], [1.86, 'tamp', 0, 0]];
const RAKE = [[0.75, 'rake'], [1.55, 'rake'], [2.35, 'rake']];
const PRESS = [[0.62, 'turf', 0, 0.02], [1.02, 'turf', 0.02, -0.02], [1.32, 'tamp', 0, 0]];
class Game {
  async boot() {
    const bar = $('#load i');
    const r = (this.r = await renderer());
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.autoClear = false;
    this.career = new Career();
    this.sfx = new Sfx();
    this.clubs = CLUBS;
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.12, 3000);
    this.look = V();
    this.sfx.muted = this.career.d.muted;
    this.radio = new Radio(this.sfx, this.career);
    this.brag = new Brag(this);
    this.studio = new Studio(this);
    this.net = new Net(this);
    this.career.onsave = () => this.net.touch();
    this.pad = new Pad();
    this.stick = new Stick();
    this.menus = new Menus(this);
    this.held = null;
    this.hints = [];
    this.state = 'title';
    this.scale = Math.min(devicePixelRatio || 1, (GFX[prefs.get('muni.gfx')] || GFX.auto).dots);
    this.ms = 16;
    this.bind();
    await this.level(this.career.d.course);
    if (r.getContext().isContextLost()) throw new Error('3D graphics stopped');
    this.menus.title();
    this.pull();
    folks(this);
    this.loading(false);
    r.setAnimationLoop(() => this.tick());
    this.live = true;
    setTimeout(started, 20000); // it has settled, so a later crash gets its own retries
  }

  loading(k, text) {
    const e = $('#load');
    if (k === false) {
      $('i', e).style.width = '100%';
      e.classList.add('gone');
      return;
    }
    e.classList.remove('gone');
    if (text) $('p', e).textContent = text;
    $('i', e).style.width = `${8 + k * 90}%`;
  }

  // everything that belongs to one course: land, light, props, cart
  async level(id) {
    const g = this.career.g, look = g ? this.career.look : this.man ? this.man.look : (this.starter = firstLook());
    this.busy = true;
    this.dropCrew();
    if (this.world) {
      this.man.root.removeFromParent();
      this.man.dispose();
      this.man = null;
      if (this.yards) this.yards.dispose();
      if (this.lot) this.lot.dispose();
      this.world.dispose();
      this.r.renderLists.dispose();
    }
    this.career.d.course = id;
    this.career.save();
    const w = (this.world = new World(this.r)), c = (this.course = await loadCourse(id));
    w.gfx = GFX[prefs.get('muni.gfx')] || GFX.auto;
    this.loading(0.3);
    this.today(id);
    this.moon = (c.data.phys && c.data.phys.g < 1 && c.data.phys.g) || 0;
    this.bodies = loadBody(look.sex || 'male', look);
    await Promise.all([w.load(c, (p) => this.loading(0.3 + p * 0.6)), this.bodies]);
    this.cart = new Cart(w, c);
    if (this.toss) this.toss.dispose();
    this.toss = new Toss(this);
    this.watch = new Watch(c);
    this.clubMesh = new THREE.Group();
    this.clubParts = {};
    for (const n in LEN) this.clubMesh.add((this.clubParts[n] = w.prop(n)));
    // putt line for golfers who can see it
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3), 3));
    this.line = new THREE.Points(lg, new THREE.PointsMaterial({ color: new THREE.Color(1.6, 2.0, 0.1), size: 0.022, fog: false, transparent: true, opacity: 0.85 }));
    this.line.frustumCulled = false;
    // marker used by the marshal and by Eagle Eye
    this.beacon = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.9, 0.1), fog: false }));
    this.beacon.rotation.x = Math.PI;
    this.line.visible = this.beacon.visible = false;
    w.scene.add(this.clubMesh, this.line, this.beacon);
    this.trail = new Tracer(w.scene);
    this.yards = new Yards(w, c);
    this.lot = null;
    w.scars(this.career.scars);
    const L = c.data.lobby || [-52, 250];
    this.lobbyAt = [L[0], L[1], Math.atan2(w.sun.x, w.sun.z) - 0.5];
    this.resize();
    this.weather();
    this.newDay();
    this.fixUp();
    this.sim = new BallSim(c, { x: 0, z: 0 });
    this.round = null;
    this.mode = null;
    this.posed = null;
    this.shape = 'normal';
    await this.setGolfer(look);
    this.lot = LOTS[id] && !LITE ? new Lot(this) : null;
    this.pose = 'idle';
    this.lobby();
    this.last = performance.now();
    this.busy = false;
    this.freshCuts();
    this.frame(0.016);
  }
  // pick a course from the menu
  async go(id) {
    if (id !== this.course.id) {
      this.menus.clear();
      this.state = 'menu';
      this.loading(0.05, `Driving to ${courseInfo(id).name}`);
      await new Promise((ok) => setTimeout(ok, 60));
      try {
        await this.level(id);
      } catch (e) {
        console.error(e);
        if (!reloadLite()) failed(e);
        return;
      }
      this.loading(false);
    }
    this.menus.games();
  }

  // ---------- set-up ----------
  // night and rain: the look, the sound and the ground underfoot. Stays as it is until you change it
  weather(n = this.sky.n, r = this.sky.r) {
    const c = this.course;
    if (this.world.theme.space) n = r = 0; // nothing up there to rain, and it is always dark
    this.sky = { n: n ? 1 : 0, r: r ? 1 : 0 };
    setPlace(c.data.phys, c.data.stimp, this.sky.r, this.sky.n, this.u && this.u.punch, this.dew(), this.hour() === 2 ? 1 : 0);
    this.world.punch(this.u && this.u.punch);
    this.sfx.setSky(this.sky.n, this.sky.r);
    if (this.world.setSky(this.sky.n, this.sky.r, this.eve || 0)) this.repaint();
    this.breeze();
  }
  // rain blows harder, nights go quiet
  breeze() {
    const w = this.wind;
    if (!w || w.sky) return;
    w.sky = 1;
    if (this.sky.r) w.mph = Math.round(w.mph * 1.2 + 2);
    if (this.sky.n) w.mph = Math.round(w.mph * 0.6);
    this.world.windMph = w.mph;
    this.world.steady = { mph: w.mph, yaw: Math.PI / 2 - w.a }; // the rain leans with the day, not with every gust
  }
  // flags, and a rush of air in your ears when it gusts
  airs() {
    if (!this.round || this.moon || $('#hud').hidden) return this.sfx.wind(0);
    const w = this.blow();
    this.world.windMph = w.mph;
    this.world.flagYaw = Math.PI / 2 - w.a;
    this.sfx.wind(w.mph);
  }
  repaint() {
    const C = this.career, g = C.g, w = this.world;
    const [orb, mark, , o] = C.skin;
    paintBall(w.ballMat, orb, this.sky.n, { mark, big: true, ...o });
    w.spinBall.wear(w.ballMat);
    // the ball on the swing pad is yours too
    this.padKey = null;
    if (g && !LITE) this.studio.ball(orb, mark, false, o).then((u) => $('#pad').style.setProperty('--ball', `url(${u})`)).catch(() => {});
  }
  // and it is the very ball at your feet, seen from right above: if it rolled to a stop on its clean side, a clean side is what you see
  padBall() {
    if (LITE || !this.career.g || (this.padT || 0) > this.t) return;
    this.padT = this.t + 0.22;
    const q = (this.padQ = fromAbove(this.world.ball, this.aim)), k = [q.x, q.y, q.z, q.w].map((v) => Math.round(v * Math.sign(q.w || 1) * 22)).join();
    // while you are still turning, wait
    if (k === this.padKey || (k !== this.padWas && this.padKey)) return void (this.padWas = k);
    this.padKey = this.padWas = k;
    this.studio.lying(q).then((u) => k === this.padKey && $('#pad').style.setProperty('--ball', `url(${u})`)).catch(() => {});
  }
  // what the day is doing at a course. Night is always up to you; rain is up to the day until you say otherwise
  today(id) {
    const u = this.withCuts(today(id), id), mine = this.skyMine || {}, dry = id === 'moon' || !this.career.seasoned; // nobody's first look at the place should be a wet one
    if (dry) u.sky[1] = 0;
    this.sky = { n: mine.n ?? 0, r: mine.r ?? u.sky[1] };
    return u;
  }
  // the pins and the wind everybody has today
  newDay() {
    this.setDay({ ...this.withCuts(today(this.course.id), this.course.id), sky: [this.sky.n, this.sky.r] });
  }
  // a day everybody shares: the same flags and the same wind on every phone. u is a handful of numbers from 0 to 1
  setDay(u) {
    this.u = u;
    const c = this.course, w = c.data.wind, k = u.sky || [0, 0];
    this.weather(k[0], k[1]);
    this.wind = { mph: Math.round(lerp(w.mph[0], w.mph[1], u.wind[0])), a: ((w.dir + (u.wind[1] - 0.5) * 70) * Math.PI) / 180, h: drift(u) };
    this.pins = c.holes.map((q, i) => this.pinAt(q, u.pins[i]));
    this.world.placePins(this.pins);
    this.world.windMph = this.wind.mph;
    this.world.flagYaw = Math.PI / 2 - this.wind.a;
    c.setPin(this.pins[0]);
    this.breeze();
    this.air = null;
  }
  // for a game or a tournament you are setting up: today's day at that course, with the weather you picked
  day(sky = { n: 0, r: 0 }, id = this.course.id) {
    return { ...this.withCuts(today(id), id), sky: [sky.n, sky.r] };
  }
  // what is blowing this second. It drifts from hole to hole and never holds still
  blow() {
    const t = this.t || 0, i = this.round ? this.round.i : 0;
    if (!this.air || this.airT !== t || this.airI !== i) [this.air, this.airT, this.airI] = [windAt(this.wind, this.course.id, i, t), t, i];
    return this.air;
  }
  // load a course without stopping at its menu
  async ride(id) {
    if (id === this.course.id) return true;
    this.menus.clear();
    this.state = 'menu';
    this.loading(0.05, `Driving to ${courseInfo(id).name}`);
    await wait(60);
    await this.level(id);
    this.loading(false);
    return true;
  }
  // everybody is on the tee
  async joinLive(v) {
    try {
      await this.ride(v.course);
    } catch (e) {
      console.error(e);
      if (!reloadLite()) failed(e);
      return;
    }
    const me = v.players.find((p) => p.seat === v.me);
    this.menus.clear();
    this.dropCrew();
    this.startRound('live', { setup: v.setup, live: v, round: { me: [...me.card], st: me.card.map(() => ({ f: null, g: 0, p: 0 })), kind: v.mode, i: me.card.length } });
    // your phone rang mid-hole: pick up where you were
    const s = this.career.d.live;
    if (s && s.code === v.code && s.rid) this.round.rid = s.rid;
    if (s && s.code === v.code && s.gimme) this.round.gimme = 1;
    if (v.mode !== 'scramble' && s && s.code === v.code && s.i === me.card.length && s.strokes && s.ball) {
      [this.strokes, this.ball, this.hs, this.teed, this.found] = [s.strokes, s.ball, s.hs || this.hs, true, true];
      this.putBall(false);
      this.me = { x: s.ball.x, z: s.ball.z, yaw: 0 };
      this.toWalk();
      this.jump(s.ball);
    }
  }
  windVec(k = 1) {
    const w = this.blow();
    return { x: Math.sin(w.a) * w.mph * MPH * k, z: -Math.cos(w.a) * w.mph * MPH * k };
  }

  async setGolfer(look) {
    const n = (this.bodyN = (this.bodyN || 0) + 1), d = await loadBody(look.sex || 'male', look);
    if (n !== this.bodyN) return; // you changed your mind while it was loading
    if (this.man && this.man.data === d) this.man.setLook(look);
    else {
      if (this.man) {
        this.man.root.removeFromParent();
        this.man.dispose();
      }
      this.man = new Human(d, look);
      this.world.scene.add(this.man.root);
    }
    this.man.bubble(!!this.moon);
    this.clubMesh.scale.z = this.man.side;
    this.lefty = this.career.thumb === 'left';
    document.body.classList.toggle('lefty', this.lefty);
    if (this.club) this.gripClub(this.club);
    this.watch.face = faceOf(this.career.face);
  }

  preview(look, tab) {
    clearTimeout(this.pvT);
    if (tab !== this.pvTab) this.pvSpin = 0;
    if (!this.pvDrag) {
      this.pvDrag = true;
      let x = null;
      const el = this.r.domElement;
      el.addEventListener('pointerdown', (e) => { if (this.state === 'create') x = e.clientX; });
      addEventListener('pointermove', (e) => { if (x !== null) { this.pvSpin = (this.pvSpin || 0) + (e.clientX - x) * 0.012; x = e.clientX; } });
      for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => (x = null));
    }
    this.pvTab = tab;
    if (this.man && this.man.data.sex !== (look.sex || 'male')) this.man.root.visible = false; // the other body is still on its way
    this.pvT = setTimeout(() => this.setGolfer({ ...look }).then(() => { if (this.man.data.sex === (look.sex || 'male')) this.man.root.visible = true; }), 60);
    this.state = 'create';
    this.pose = 'idle';
  }

  // a practice swing, so you can see which way they stand
  demo() {
    clearTimeout(this.demoW);
    this.demoW = setTimeout(() => {
      if (!['create', 'menu'].includes(this.state) || this.pose !== 'idle') return;
      this.gripClub(CLUBS[0]);
      this.man.fade(0.3);
      this.clubMesh.visible = false;
      this.demoT = 0.001;
      this.demoHit = false;
    }, 140);
  }
  demoStep(dt) {
    const m = this.man, t = (this.demoT += dt);
    if (this.pose !== 'idle' || !['create', 'menu'].includes(this.state) || t > 4) {
      this.demoT = 0;
      this.clubMesh.visible = false;
      m.fade(0.35);
      return m.idle(this.t);
    }
    if (t < 1.7) m.swing('back', smoothstep(0.6, 1.6, t));
    else if (t < 2.0) m.swing('down', Math.pow((t - 1.7) / 0.3, 1.25));
    else {
      if (!this.demoHit) this.sfx.whoosh(1);
      this.demoHit = true;
      m.swing('thru', easeOutCubic(clamp((t - 2) / 0.9, 0, 1)), 1);
    }
    this.clubMesh.visible = t > 0.3;
    this.placeClub();
  }

  // ---------- the cart shop ----------
  faces(list, el) {
    for (const q of list) this.studio.portrait(q.id, q.look).then((url) => {
      const im = el.querySelector(`[data-face='${q.id}']`);
      if (im) [im.src, im.className] = [url, 'on'];
    }).catch(() => {});
  }
  garage() {
    this.lobby();
    this.state = 'garage';
    this.man.root.visible = false;
    this.turn = 0.75;
    this.turnV = 0.22;
    this.snap = true;
    this.menus.garage();
  }
  dress(on) {
    this.cart.skin.set(on || this.career.cart);
  }
  honk() {
    if (this.state !== 'drive' && this.state !== 'garage') return;
    if (this.crew && this.crew.say) this.crew.say({ k: 'q' });
    if (this.town) this.town.say({ k: 'q' });
    if (this.temper && this.state === 'drive') this.temper.honk();
    if (this.wild && this.state === 'drive') this.wild.honk();
    if (this.mower && this.state === 'drive') this.mower.honked();
    this.sfx.horn(this.cart.skin.on.horn);
  }

  dropCrew() {
    this.betOpen = null;
    this.asking = false;
    this.nerve = 0;
    if (this.crew) this.crew.dispose();
    if (this.ahead) this.ahead.dispose();
    if (this.penny) this.penny.dispose();
    if (this.host) this.host.dispose();
    if (this.alive) this.alive.dispose();
    if (this.town) this.town.dispose();
    if (this.story) this.story.dispose();
    if (this.finds) this.finds.dispose();
    if (this.errand) this.errand.dispose();
    if (this.temper) this.temper.dispose();
    if (this.wild) this.wild.dispose();
    if (this.rogue) this.rogue.dispose();
    if (this.mower) this.mower.dispose();
    this.mower = null;
    if (this.stake) this.stake.dispose();
    if (this.picker) this.picker.dispose();
    this.stake = this.egg = this.picker = null;
    this.errand = this.rogue = this.wild = this.town = this.story = this.finds = this.wrong = this.temper = this.mind = this.stuck_ = null;
    if (this.ring) this.hangUp();
    this.unchat();
    this.crew = this.ahead = this.penny = this.host = this.alive = null;
  }
  lobby() {
    if (this.duty) this.offDuty();
    this.tenthOff();
    this.dryOff();
    this.judgesOff();
    if (this.afar) this.afar.dispose(), (this.afar = null);
    this.evening(0);
    this.career.bonus = 1;
    this.dropCrew();
    if (this.state !== 'title' && this.state !== 'create') this.state = 'menu';
    this.radio.stop();
    this.dress();
    if (this.man) this.man.root.visible = true;
    this.hud(false);
    this.sfx.motor(0, false);
    this.sfx.setScene('menu', this.course.id);
    const m = this.man;
    if (m.root.parent !== this.world.scene) this.world.scene.add(m.root);
    const L = this.lobbyAt;
    this.me = { x: L[0], z: L[1], yaw: L[2] };
    this.stand();
    this.pose = 'idle';
    this.cart.place(L[0] + 2.8, L[1] + 3.4, 2.3);
    this.world.ball.visible = this.world.tee.visible = this.line.visible = this.beacon.visible = false;
    this.clubMesh.visible = false;
    this.snap = true;
    this.round = null;
    if (this.career.g) this.setGolfer(this.career.look);
    this.kitOut();
  }
  // see it on before you pay for it
  tryOn(w) {
    if (this.career.g) this.setGolfer(w ? dressed(this.career.g.look, { ...this.career.wear, ...w }, this.career.d.crew) : this.career.look);
    if (!w) this.kitOut();
  }
  // the clubs and the ball you own, looking like it
  kitOut() {
    const g = this.career.g, q = g ? g.gear : { driver: 0, irons: 0, wedges: 0, putter: 0 }, t = { driver: q.driver, wood: q.driver, iron: q.irons, wedge: q.wedges, putter: q.putter };
    for (const n in this.clubParts) this.clubParts[n].geometry = clubGeo(this.world, n, t[n]);
    this.repaint();
  }
  enter() {
    this.state = 'menu';
    this.menus.home();
  }

  stand() {
    const r = this.man.root;
    r.position.set(this.me.x, this.course.heightAt(this.me.x, this.me.z), this.me.z);
    r.rotation.set(0, this.me.yaw, 0);
  }

  hudIs(k) {
    $('#hud').classList.remove('range', 'shot', 'drill', 'chip', 'stroll');
    if (k) $('#hud').classList.add(...k.split(' '));
  }
  hud(on) {
    $('#hud').hidden = !on;
    $('#spin').classList.remove('on');
    this.world.spinAt = null;
    this.hudIs(this.mode === 'range' ? 'range' : this.mode === 'green' ? 'shot drill' : '');
    this.reactBar();
    if (on) return;
    this.pad.show(false);
    this.stick.show(false);
    this.action();
    $('#tagBag').hidden = $('#tagFix').hidden = $('#tagFind').hidden = $('#mind').hidden = $('#shape').hidden = true;
  }
  // a line the starter actually says, with its caption
  talk(k, ms) {
    this.sfx.voice(k);
    const t = this.words(k);
    this.say(t, Math.max(ms || 0, 1400 + t.length * 55));
  }
  say(t, ms = 3200) {
    const e = $('#say');
    if (!t) return e.classList.remove('on');
    e.textContent = t;
    e.classList.add('on');
    clearTimeout(this.sayT);
    this.sayT = setTimeout(() => e.classList.remove('on'), ms);
    this.sayEnd = (this.t || 0) + ms / 1000;
    const b = e.getBoundingClientRect();
    this.sayBox = [b.top - 4, b.bottom + 30]; // name tags keep out of here while it is up
  }
  shout(t, sub, ms = 2600) {
    const e = $('#shout');
    e.replaceChildren(t, sub ? h('small', {}, sub) : '');
    e.classList.add('on');
    document.documentElement.style.setProperty('--sh', `${e.offsetHeight + 16}px`);
    clearTimeout(this.shT);
    this.shT = setTimeout(() => e.classList.remove('on'), ms);
  }
  hint(k, t, ms = 6500, ok = null) {
    if (this.career.d.hints[k] || this.hints.some((q) => q.k === k)) return;
    this.hints.push({ k, t, ms, ok });
  }
  // something worth saying once nobody else is talking. Only the latest one waits
  tell(t, ms, ok) {
    this.aside = { t, ms, ok };
  }
  // hints wait their turn behind whatever is being said, and only count as seen once they have been shown
  nextHint() {
    const q = this.hints[0], a = this.aside;
    if ((!q && !a) || (this.t || 0) < (this.sayEnd || 0) + 0.35 || $('#hud').hidden || !$('#call').hidden) return;
    if (a) {
      this.aside = null;
      if (!a.ok || a.ok()) return this.say(a.t, a.ms);
      if (!q) return;
    }
    if (q.ok && !q.ok()) {
      this.hints.shift(); // the moment has passed; it will come round again
      return;
    }
    if (['back', 'down', 'fly', 'done'].includes(this.state) && q.k !== 'spin') return;
    this.hints.shift();
    this.career.d.hints[q.k] = 1;
    this.career.save();
    this.say(q.t, q.ms);
  }
  action(a, fa, b, fb) {
    for (const [id, t, f] of [['#act', a, fa], ['#act2', b, fb]]) {
      const e = $(id);
      if (e.textContent !== (t || '')) e.textContent = t || '';
      e.hidden = !t;
      e.onclick = f || null;
    }
  }

  bind() {
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.last = performance.now();
      if (document.hidden) this.sfx.motor(0, false);
      else this.sfx.wake();
    });
    // phones only let sound back in when a finger comes up, not when it goes down
    for (const k of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(k, () => this.sfx.wake(), { capture: true, passive: true });
    this.r.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.r.setAnimationLoop(null);
      if (this.live && !reloadLite()) failed(new Error('3D graphics stopped'));
    });
    const c = this.r.domElement;
    const ptr = new Map();
    c.addEventListener('pointerdown', (e) => {
      this.sfx.unlock();
      const roam = this.state === 'walk' || this.state === 'drive';
      if (roam && this.stick.id === null && (this.lefty ? innerWidth - e.clientX : e.clientX) < innerWidth * 0.55 && e.clientY > innerHeight * 0.45) {
        this.stick.down(e);
        ptr.set(e.pointerId, 'stick');
        this.jab = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      } else ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp });
      try { c.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ }
    });
    c.addEventListener('pointermove', (e) => {
      const p = ptr.get(e.pointerId);
      if (!p) return;
      if (p === 'stick') return this.stick.move(e);
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (this.state === 'aim' || this.state === 'read') {
        this.aim += dx * (this.club.head === 'putter' ? 0.0011 : 0.0024);
        this.lineDirty = true;
      } else if (this.state === 'walk' || this.state === 'drive') {
        this.orbit += dx * Math.max(0.006, 4.4 / innerWidth);
        this.tilt = clamp(this.tilt + dy * 0.004, -0.35, 0.6);
        this.orbitT = 0;
      } else if (this.state === 'create') this.me.yaw += dx * 0.012;
      else if (this.state === 'garage') {
        this.turn -= dx * 0.011;
        this.turnV = 0;
      } else if (this.state === 'fly') {
        // every flick counts the moment it is made, and you can keep flicking without lifting
        const sx = e.clientX - p.x0, sy = e.clientY - p.y0;
        if (Math.hypot(sx, sy) > 34) {
          if (this.airSpin(sx, sy)) p.x0 = 1e6;
          setTimeout(() => { p.x0 = p.x; p.y0 = p.y; }, 90);
        }
      }
    });
    const up = (e) => {
      const p = ptr.get(e.pointerId);
      ptr.delete(e.pointerId);
      if (p === 'stick') {
        this.stick.up();
        const j = this.jab;
        if (e.type === 'pointerup' && Math.hypot(e.clientX - j.x, e.clientY - j.y) < 9 && e.timeStamp - j.at < 300) this.tapped(e.clientX, e.clientY);
      } else if (p && e.type === 'pointerup' && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 9 && e.timeStamp - p.at < 400) this.tapped(e.clientX, e.clientY);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    $('#club').addEventListener('click', () => (this.mode === 'range' ? this.state === 'aim' && this.openBag() : this.swapPutter()));
    $('#tagBag').addEventListener('click', () => this.openBag());
    $('#tagFix').addEventListener('click', () => this.fix());
    $('#tagFind').addEventListener('click', () => this.grab());
    $('#watch').addEventListener('click', () => this.raiseWatch());
    $('#horn').addEventListener('click', () => this.honk());
    $('#emo').addEventListener('click', () => this.toggleFaces());
    $('#radio').addEventListener('click', () => this.radio.next());
    $('#wrist').addEventListener('click', () => this.glance());
    addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || $('#hud').hidden) return;
      e.preventDefault();
      if (e.repeat) return;
      if (!$('#face').hidden) this.lowerWatch();
      else if (this.upT > 0) this.upT = 0;
      else this.glance();
    });
    bindKeys(this);
    this.pad.start = () => {
      if (this.state !== 'aim') return;
      if (this.crouch) {
        this.crouch = 0;
        this.man.root.visible = this.clubMesh.visible = true;
        this.snap = true;
        this.aimButtons();
      }
      this.state = 'back';
      this.upT = 0;
      if (this.mode !== 'range') this.think(false);
    };
    this.pad.full = () => {
      this.sfx.notch();
      if (navigator.vibrate) navigator.vibrate(8);
    };
    $('#mind').addEventListener('click', () => this.think());
    $('#prev').addEventListener('click', () => this.stepClub(-1));
    $('#next').addEventListener('click', () => this.stepClub(1));
    this.pad.cancel = () => { if (this.state === 'back') this.state = 'aim'; };
    this.pad.fire = (top) => { if (this.state === 'back') this.down(top); };
  }

  // the graphics setting, straight away. Auto starts where it always has and eases off when a phone struggles
  graphics(k) {
    if (k) prefs.set('muni.gfx', k); // belongs to the phone, not to the golfer
    const o = GFX[prefs.get('muni.gfx')] || GFX.auto;
    this.scale = Math.min(devicePixelRatio || 1, o.dots);
    this.world.quality = 1;
    this.slow = 0;
    this.world.setGfx(o);
    this.resize();
  }
  resize() {
    const w = innerWidth, q = innerHeight;
    this.r.setPixelRatio(this.scale);
    this.r.setSize(w, q, false);
    this.cam.aspect = w / q;
    this.world.resize(w * this.scale, q * this.scale);
    this.tall = clamp(1.25 - w / q, 0, 0.75) / 0.75; // 1 on a phone held upright, 0 on wide screens
    this.snap = true;
  }

  // ---------- rounds ----------
  // o.who: the locals coming with you
  startRound(mode, o = {}) {
    const C = this.career, k = courseInfo(this.course.id).k;
    this.mode = null;
    this.menus.clear();
    this.dropCrew();
    if (o.setup) this.setDay(o.setup);
    else this.newDay();
    C.bonus = skyPay(this.sky);
    this.round = { mode, i: 0, me: [], opp: [], stake: 20 * k, pot: 20 * k, skins: 0, net: 0, news: [], slot: this.slot ?? 1, ...(o.round || {}) };
    const who = o.who || (mode === 'skins' ? localsOf(this.course.id).sort(() => Math.random() - 0.5).slice(0, 2) : null);
    if (who) this.crew = new Match(this, who);
    if (o.live) this.crew = new Live(this, o.live);
    this.round.u = this.u;
    if (o.ghost) this.crew = new Ghost(this, (this.round.gh = o.ghost));
    this.handOut();
    if (mode === 'match') this.round.bet = this.makeBet(o.game || 'low', this.round.wager);
    if (mode === 'open') C.g.money -= 100 * k;
    this.stormOn(this.round);
    if (this.clean) this.round.clean = 1;
    this.clean = 0;
    if (mode === 'casual' && !o.live && !o.ghost && !this.round.league && this.afoot) this.round.foot = 1;
    if (['casual', 'skins', 'match', 'open'].includes(mode) && !this.round.league) C.teeOff(this.course.id, this.slot ?? 1, mode === 'open', !!this.round.foot);
    this.potIn();
    C.g.rounds++;
    C.wane();
    if (!C.g.markersSeen) this.freshMarkers();
    C.save();
    this.pull().then(() => this.signIn()).catch(() => {});
    this.lookAhead();
    const q = this.course.holes[this.round.i];
    this.cart.place(q.cart[0], q.cart[1], Math.PI);
    this.hud(true);
    this.beginHole(this.round.i, true);
    if (!LITE && !this.crew) this.host = new Starter(this);
    this.sfx.setScene('play');
    this.sfx.line('start');
    if (mode === 'match') setTimeout(() => this.crew && this.crew.speak && this.crew.speak(this.crew.P[0], 'hi', true), 500);
    else if (mode === 'skins' || mode === 'open') this.greet(mode);
    else if (mode !== 'live' && !this.greeted) this.greet(this.hello());
    else this.say(`Hole ${this.hole.n}, ${this.hole.name}. Par ${this.hole.par}.`, 3600);
    this.greeted = false;
    // then the number to beat
    const low = C.board.low, nx = C.next(this.course.id), until = this.t + (mode === 'casual' || mode === 'match' ? 5.6 : 3.6), T = this.round.target;
    this.board = mode === 'live' ? null : this.round.league ? { at: until, t: 'League night. One nine, and your handicap counts.' } : o.ghost ? { at: until, t: o.ghost.own ? `You shot ${o.ghost.tot} here. Same flags, same wind.` : `${o.ghost.name} shot ${o.ghost.tot} here. Same flags, same wind.${this.round.dots && this.round.dots.me.some(Boolean) ? ` You get ${this.round.dots.me.reduce((a, b) => a + b, 0)}.` : ''}` } : { at: until, t: `The record here is ${low.v}, ${low.who}.${nx && nx.v !== low.v ? ` Next for you: ${nx.name}, ${nx.v}.` : T && T > low.v ? ` Break ${T} and you beat your handicap.` : ''}` };
  }
  // strokes for the people who need them, and the score your handicap says you should shoot
  handOut() {
    const r = this.round, C = this.career, id = this.course.id, H = C.courseHcp(id), W = this.crew;
    r.target = H === null || r.kind === 'scramble' ? null : this.course.holes.reduce((a, q) => a + q.par, 0) + Math.round(H);
    r.dots = null;
    if (!W) return;
    let d = null;
    if (W.P && C.d.strokes !== 0) d = strokes([H, ...W.P.map((p) => (H === null ? null : p.w.hcp))], id);
    else if (!W.P && W.dotted) d = strokes([H, ...W.F.map((p) => p.hcp)], id);
    if (d) r.dots = Object.fromEntries(d.map((v, i) => [i ? W.opp[i - 1].seat : 'me', v]));
  }
  // said on the tee when a hole gives you or them a shot
  dotSay(i) {
    const d = this.round && this.round.dots;
    if (!d) return '';
    if (d.me[i]) return d.me[i] > 1 ? ' You get two strokes here.' : ' You get a stroke here.';
    const L = this.crew.opp.filter((p) => d[p.seat] && d[p.seat][i]).map((p) => p.short || short(p.name));
    return L.length ? ` ${L.join(' and ')} ${L.length > 1 ? 'get' : 'gets'} a stroke here.` : '';
  }

  // on your own out there, you are not the only ones out there
  lookAhead() {
    const r = this.round;
    if (r) this.planned();
    // he only eats what comes off the cart, so it had better come round before 4
    if (r && !r.i && !r.girl && r.plan.cart.length && !this.career.fav.bun && this.career.carrying.some((f) => f.kind === 'drop' && f.c === this.course.id) && !r.plan.cart.some((i) => i < 3)) r.plan.cart[0] = 1 + Math.floor(Math.random() * 2);
    if (this.penny) this.penny.dispose();
    this.penny = r && !LITE ? new Penny(this) : null;
    if (this.host) this.host.dispose();
    if (this.alive) this.alive.dispose();
    this.host = null;
    this.alive = r && !r.cup && !LITE ? new Alive(this) : null;
    if (this.ahead) this.ahead.dispose();
    this.ahead = r && !this.crew && !r.cup && ['casual', 'open'].includes(r.mode) && !LITE && this.world.quality > 0.6 ? new Ahead(this) : null;
    // and some of them are real
    if (this.town) this.town.dispose();
    this.town = r && !r.cup && ['casual', 'open', 'skins', 'match'].includes(r.mode) && !LITE && this.career.d.town !== 0 && navigator.onLine !== false ? new Town(this) : null;
    this.story = r && !r.cup && ['casual', 'open', 'skins', 'match'].includes(r.mode) ? new Story(this) : null;
    if (this.finds) this.finds.dispose();
    this.finds = r && !r.cup && ['casual', 'open', 'skins', 'match'].includes(r.mode) ? new Finds(this) : null;
    if (this.temper) this.temper.dispose();
    this.temper = this.ahead ? new Temper(this) : null;
    this.mind = r ? new Manners(this) : null;
    if (this.afar) this.afar.dispose();
    this.afar = r && !r.cup && !LITE ? new Afar(this) : null;
    if (this.wild) this.wild.dispose();
    this.wild = r && this.finds && !LITE && r.plan.wild >= 0 ? new Wild(this) : null;
    if (this.rogue) this.rogue.dispose();
    this.rogue = r ? new Unruly(this) : null;
    if (this.mower) this.mower.dispose();
    this.mower = r && !r.cup && !LITE && r.mode !== 'live' ? new Mower(this) : null;
    if (this.errand) this.errand.dispose();
    this.errand = r && !r.cup ? new Errand(this) : null;
  }

  // the round is saved after every shot, so a phone call does not cost you a record
  keep() {
    const r = this.round;
    if (r && r.tenth) return; // it never happened
    if (r && this.crew) r.crew = this.crew.save();
    if (r && r.mode !== 'live') this.career.d.round = { course: this.course.id, r, pins: this.pins, wind: this.wind, sky: this.sky, strokes: this.strokes, hs: this.hs, ball: this.teed ? (this.wrong ? this.wrong.ball : this.ball) : null, lie: this.lie };
    if (r && r.mode === 'live') this.career.d.live = { code: this.crew.code, i: r.i, strokes: this.strokes, ball: this.teed ? this.ball : null, hs: this.hs, rid: r.rid, gimme: r.gimme };
    if (r && r.cup) this.career.d.cups[r.cup] = this.career.d.round;
    this.career.save();
  }
  dropRound() {
    this.career.d.round = null;
    this.career.save();
  }
  async resume(d = this.career.d.round) {
    if ((d.course || 'mulligan') !== this.course.id) await this.ride(d.course || 'mulligan');
    this.sfx.setScene('play');
    this.sfx.line('start');
    this.menus.clear();
    this.mode = null;
    if (d.sky) this.weather(d.sky.n, d.sky.r);
    else this.weather(0, 0);
    this.newDay();
    this.pins = d.pins;
    this.wind = d.wind;
    this.world.placePins(this.pins);
    this.world.windMph = this.wind.mph;
    this.world.flagYaw = Math.PI / 2 - this.wind.a;
    this.round = d.r;
    this.career.bonus = skyPay(this.sky);
    d.r.stake = d.r.stake || 20;
    this.dropCrew();
    if (d.r.crew) {
      const all = localsOf(this.course.id), who = d.r.crew.who.map((id) => (id === 'chip' ? chipOf(this.career) : all.find((q) => q.id === id)));
      if (who.every(Boolean)) this.crew = new Match(this, who, null);
    }
    if (d.r.gh) this.crew = new Ghost(this, d.r.gh);
    if (d.r.mode === 'match' && !d.r.bet && this.crew) d.r.bet = this.makeBet('low', d.r.wager || 40);
    this.lookAhead();
    this.hud(true);
    const { strokes, ball } = d;
    this.beginHole(d.r.i, !ball || !strokes);
    if (this.crew && d.r.crew) this.crew.restore(d.r.crew.at);
    if (d.r.gh && ball && strokes) this.crew.skip(strokes);
    if (!ball || !strokes) return;
    if (this.ahead) this.ahead.gone(); // they have moved on by now
    this.strokes = strokes;
    this.hs = d.hs || this.hs;
    this.teed = true;
    this.ball = ball;
    this.putBall(false);
    this.me = { x: ball.x, z: ball.z, yaw: 0 };
    this.toWalk();
    this.jump(ball);
    this.card();
  }

  beginHole(i, walkOn) {
    this.prevN = 99; // nothing here to take back yet
    const c = this.course, q = (this.hole = c.holes[i]);
    this.round.i = i;
    if (this.foot) this.trudge(i);
    if (i && !this.round.cup && !this.round.tenth) this.hotHole();
    this.clubHole(i);
    this.viceHole(i);
    this.hourHole(i);
    this.judgeHole(i);
    c.setPin(this.pins[i]);
    this.strokes = 0;
    this.hs = { f: null, g: 0, p: 0 };
    this.found = false;
    this.teed = false;
    this.ball = null;
    this.world.ball.visible = this.world.tee.visible = false;
    this.held = null;
    if (walkOn) {
      this.cart.place(q.cart[0], q.cart[1], Math.atan2(q.tee[0] - q.cart[0], q.tee[1] - q.cart[1]));
      this.getOut();
      this.snap = true;
      this.say(`Hole ${q.n}, ${q.name}. Par ${q.par}.${this.stakeSay(i)}${this.dotSay(i)}${this.errSay(i)}`, 3600 + this.errSay(i).length * 40);
    }
    this.betNew(i);
    if (this.crew) this.crew.hole(i, walkOn);
    if (this.ahead) this.ahead.hole(i);
    if (this.penny) this.penny.hole(i);
    if (this.alive) this.alive.hole(i);
    if (this.finds) this.finds.hole(i);
    if (this.errand) this.errand.hole(i);
    if (this.temper) this.temper.hole(i);
    if (this.mind) this.mind.hole();
    if (this.wild) this.wild.hole(i);
    if (this.rogue) this.rogue.hole(i);
    if (this.mower) this.mower.hole(i);
    this.plant(i);
    this.egg = null;
    this.card();
  }

  teach() {
    const aim = () => this.state === 'aim';
    this.hint('swing', 'Pull the ball down to take it back, then flick up. Let go to start over.', 6000, aim);
    this.hint('aim', 'Drag anywhere on the course to aim.', 4500, aim);
    this.hint('notch', 'The line on the pad is a full swing. Past it goes wild.', 4500, aim);
  }
  teeUp() {
    const q = this.hole;
    this.teed = true;
    this.ball = this.crew && this.crew.teeAt ? this.crew.teeAt(q) : { x: q.tee[0], z: q.tee[1] };
    this.putBall(true);
    this.address();
    const b = this.career.board, k = `pin${q.n}`;
    this.say(`${b[k] ? `${q.name}. Closest to the pin is ${b[k].v} feet, ${b[k].who}.` : `Hole ${q.n}, ${q.name}. Par ${q.par}.`}${this.cutSay(this.round.i)}${this.dotSay(this.round.i)}`, 3600);
    this.teach();
  }

  card() {
    // the score lives on your wrist, not on the screen
    $('#card').replaceChildren(!this.round && this.mode === 'range' ? h('span', {}, 'Driving range') : '');
  }

  // ---------- on foot and in the cart ----------
  toWalk() {
    this.state = 'walk';
    this.hudIs(this.mode === 'green' || this.duty ? 'stroll' : '');
    if (this.man.root.parent !== this.world.scene) this.world.scene.add(this.man.root);
    this.man.root.scale.setScalar(this.man.look.height || 1);
    this.stand();
    this.pose = 'walk';
    this.orbit = this.tilt = 0;
    this.orbitT = 9;
    this.vel = 0;
    this.phase = 0;
    this.camYaw = this.me.yaw;
    this.pad.show(false);
    $('#club').hidden = true;
    this.stick.show(true);
    this.line.visible = false;
    this.gripClub(CLUBS[this.held ?? 0]);
    this.pose = 'walk';
    this.lost = 0;
    this.sfx.motor(0, false);
  }
  getIn() {
    this.state = 'drive';
    this.hop = false;
    this.sfx.unlock();
    this.sfx.sheet('skid');
    this.radio.start();
    this.held = null; // back in the bag
    this.clubMesh.visible = false;
    this.cart.seat.add(this.man.root);
    this.man.root.position.set(0, 0, 0);
    this.man.root.rotation.set(0, 0, 0);
    this.pose = 'drive';
    this.orbit = this.tilt = 0;
    this.orbitT = 9;
    this.camYaw = this.cart.yaw;
    this.sfx.bump(0.3);
    if (this.crew) this.crew.getIn();
    if (this.rogue) this.rogue.caught();
    this.hint('drive', `Push up to go, down to brake. ${this.duty ? 'The starter is just down the path.' : 'Your ball is out there somewhere.'}`, 6000);
  }
  getOut(braked) {
    const k = this.cart, s = this.course, v = k.v;
    let best = null;
    // step off beside the bags, on the side nearer to where you are going, so the cart is never in the way
    const to = this.teed && this.ball ? this.ball : this.hole ? { x: this.hole.tee[0], z: this.hole.tee[1] } : null, n = to && (to.x - k.x) * Math.cos(k.yaw) - (to.z - k.z) * Math.sin(k.yaw) < 0 ? -1 : 1;
    for (const [d, f] of [[1.45 * n, -1.3], [-1.45 * n, -1.3], [1.4 * n, 0], [-1.4 * n, 0], [0, -2.7]]) {
      const x = k.x + Math.cos(k.yaw) * d + Math.sin(k.yaw) * f, z = k.z - Math.sin(k.yaw) * d + Math.cos(k.yaw) * f;
      if (s.dist(x, z, 3) > 0.8 && !s.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + 0.4)) { best = [x, z]; break; }
    }
    best = best || [k.x + 1.4, k.z];
    k.v = 0;
    this.me = { x: best[0], z: best[1], yaw: k.yaw };
    this.toWalk();
    this.snap = false;
    if (this.crew && this.crew.P) this.crew.getOut();
    if (this.rogue) this.rogue.left(v, braked);
    if (this.career.d.hints.bag) this.runHint();
    this.hint('bag', 'Tap the clubs on the cart to take one out.', 5000, () => this.state === 'walk' && this.held === null);
  }

  // the watch counts every footfall
  pace() {
    this.wetFoot();
    const g = this.career.g, r = this.round, far = gait(this.vel / (this.man.root.scale.y || 1)).len * 0.5 * (this.man.root.scale.y || 1);
    g.steps = (g.steps || 0) + 1;
    g.walk = Math.round(((g.walk || 0) + far) * 10) / 10;
    if (r) {
      r.steps = (r.steps || 0) + 1;
      r.walk = Math.round(((r.walk || 0) + far) * 10) / 10;
    }
    if (g.steps % 10000 === 0 && !this.callOn) {
      this.say(`${g.steps.toLocaleString('en-US')} steps. Your watch is proud of you.`, 3400);
      this.sfx.lift();
    }
  }
  // the first long walk of anybody's life here
  runHint() {
    const p = this.teed && this.ball ? this.ball : null, pc = document.body.classList.contains('pc');
    if (p && Math.hypot(p.x - this.me.x, p.z - this.me.z) > 60) this.hint('run', pc ? 'Hold Shift to run.' : 'Push past the ring to run.', 4200, () => this.state === 'walk');
  }
  wayToGo() {
    const p = this.me, c = this.course, q = this.hole, near = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r;
    if ((!this.foot && near(this.cart.x, this.cart.z, 6)) || c.surfaceAt(p.x, p.z) === S.GREEN) return false;
    return this.teed ? !(this.ball && near(this.ball.x, this.ball.z, 6)) : !q || !near(q.tee[0], q.tee[1], 6); // no hole yet in the parking lot
  }
  // stop on a sprinkler head and it tells you how far. That is how everybody did it before watches
  sprinkler() {
    const q = this.round && this.vel < 0.35 && this.yards.under(this.me);
    if (!q || q === this.lastHead || q.i !== this.round.i || this.t < (this.sayEnd || 0)) return;
    this.lastHead = q;
    this.say(`The sprinkler head says ${q.v}. That is to the middle.`, 2800);
  }
  // running, and what it takes out of you. A young golfer has about ten seconds of it; the bar is only there while it matters
  legs(dt, want, m) {
    if (this.gas === undefined) this.gas = 1;
    const c = this.course, run = want && !this.spent && this.gas > 0 && c.surfaceAt(this.me.x, this.me.z) !== S.GREEN && !this.stuck_, tank = lerp(11, 5, clamp((this.career.legs - 26) / 40, 0, 1));
    if (run) {
      this.gas = Math.max(0, this.gas - dt / tank);
      this.rested = 0;
      if (!this.gas) this.spent = true;
    } else this.breathe(dt, m > 0.08 ? 0.7 : 1);
    return run;
  }
  // getting it back, walking or standing
  breathe(dt, k = 1) {
    if (this.gas === undefined || this.gas >= 1) return;
    this.rested = (this.rested || 0) + dt;
    if (this.rested > 0.8) this.gas = Math.min(1, this.gas + (dt * k) / 13);
    if (this.spent && this.gas > 0.4) this.spent = false;
  }
  gasBar() {
    const e = $('#gas'), on = this.gas < 0.995 && this.state === 'walk' && !$('#hud').hidden;
    e.classList.toggle('on', on);
    if (!on) return;
    e.classList.toggle('low', !!this.spent || this.gas < 0.25);
    e.firstElementChild.style.transform = `scaleX(${this.gas.toFixed(3)})`;
  }
  walkStep(dt) {
    const s = this.stuck_ ? { x: 0, y: 0 } : this.stick.read(), m = Math.min(1, Math.hypot(s.x, s.y)), c = this.course;
    // a golfer strolls. Hold the stick all the way over with a way to go and it becomes a jog, then a walk again for the last few steps
    this.hurry = m > 0.92 && this.wayToGo() ? (this.hurry || 0) + dt : 0;
    const go = this.legs(dt, s.run && m > 0.6, m), want = (m < 0.08 ? 0 : go ? 5.1 : this.spent ? lerp(0.6, 1.1, m) : this.hurry > 1.1 ? 3.1 : lerp(0.7, 1.5, m)) * (this.career.has('stride') ? 1.2 : 1);
    this.vel = damp(this.vel, want, want > 2 ? 1.9 : 5, dt);
    if (m > 0.08) {
      const a = this.camYaw + this.orbit + Math.atan2(-s.x, s.y);
      this.me.yaw += wrap(a - this.me.yaw) * (1 - Math.exp(-9 * dt));
    }
    if (this.vel > 0.05) {
      let nx = this.me.x + Math.sin(this.me.yaw) * this.vel * dt, nz = this.me.z + Math.cos(this.me.yaw) * this.vel * dt;
      for (const t of c.treesNear(nx, nz)) {
        const dx = nx - t.x, dz = nz - t.z, d = Math.hypot(dx, dz), r = t.tr + 0.35;
        if (d < r) [nx, nz] = [t.x + (dx / d) * r, t.z + (dz / d) * r];
      }
      const k = this.cart, lx = (nx - k.x) * Math.cos(k.yaw) - (nz - k.z) * Math.sin(k.yaw), lz = (nx - k.x) * Math.sin(k.yaw) + (nz - k.z) * Math.cos(k.yaw);
      if (!this.foot && Math.abs(lx) < 0.85 && Math.abs(lz) < 1.4) {
        // slide along whichever side of the cart is nearer
        const side = 0.85 - Math.abs(lx) < 1.4 - Math.abs(lz), ax = side ? Math.sign(lx || 1) * 0.86 : lx + Math.sign(lx || 1) * this.vel * dt * 0.8, az = side ? lz : Math.sign(lz || 1) * 1.41;
        nx = k.x + ax * Math.cos(k.yaw) + az * Math.sin(k.yaw);
        nz = k.z - ax * Math.sin(k.yaw) + az * Math.cos(k.yaw);
      }
      if (c.dist(nx, nz, 3) > 0.5 && c.inBounds(nx, nz, 1)) [this.me.x, this.me.z] = [nx, nz];
      const p0 = this.phase;
      this.phase += dt * gait(this.vel / (this.man.root.scale.y || 1)).rate;
      if (Math.floor(p0 / Math.PI) !== Math.floor(this.phase / Math.PI)) {
        const sf = c.surfaceAt(this.me.x, this.me.z);
        this.sfx.step(sf === S.SAND ? 'sand' : sf === S.PATH ? 'path' : 'grass');
        this.pace();
      }
    }
    this.stand();
    this.sprinkler();
    if (this.moon && this.vel > 0.6) this.man.root.position.y += Math.abs(Math.sin(this.phase * 0.5)) * 0.1 * Math.min(this.vel, 4);
  }

  wantClub() {
    if (this.held !== null) return false;
    const b = this.ball, q = this.hole, p = this.me;
    if (!this.teed) return Math.hypot(p.x - q.tee[0], p.z - q.tee[1]) < 30;
    return !!b && !this.canPutt(b) && Math.hypot(p.x - b.x, p.z - b.z) < 9;
  }
  // how far to the cart. Nobody gets a club out of one that is rolling, and nobody drives one that is in the lake
  cartGap(p, still) {
    const k = this.cart;
    if (this.foot) return 0;
    return k.gone || this.mode === 'green' || this.duty || (k.loose && !still) ? 1e9 : Math.hypot(p.x - k.x, p.z - k.z);
  }
  // stand on the brake, then step out
  hopOut() {
    if (Math.abs(this.cart.v) < 2.2) this.getOut();
    else this.hop = !this.hop;
  }
  prompts() {
    const st = this.state, c = this.course;
    if (st !== 'walk' && st !== 'drive') return;
    if (this.mode === 'green') return this.strolling();
    if (this.duty) return; // see duty.js
    if (this.asker) return this.action();
    if (this.stuck_) {
      this.eFn = this.dFn = null;
      return this.action();
    }
    const p = st === 'walk' ? this.me : this.cart, q = this.hole;
    let a = null, fa = null, b = null, fb = null;
    if (st === 'walk') {
      const have = this.held !== null, no = () => this.talk('noclub'), hold = this.crew && this.crew.holding && this.crew.holding();
      if (hold) {
        // your ball is down; the team has not picked yet
      } else if (!this.teed) {
        if (Math.hypot(p.x - q.tee[0], p.z - q.tee[1]) < (have ? 30 : 5)) [a, fa] = ['Tee up', have ? () => this.teeUp() : no];
      } else if (this.ball) {
        const sf = c.surfaceAt(this.ball.x, this.ball.z), putt = (have && CLUBS[this.held].head === 'putter') || sf === S.GREEN || sf === S.FRINGE || (!have && this.canPutt());
        if (Math.hypot(p.x - this.ball.x, p.z - this.ball.z) < (putt ? 5 : have ? 9 : 2.6)) [a, fa] = [putt ? 'Putt it' : 'Play it', have || putt ? () => this.address() : no];
        // there are two of them down there. The nearer one is the one you are about to hit
        const other = !putt && this.finds && this.finds.trap(p, have);
        if (other) [a, fa] = ['Play it', have ? () => this.playWrong(other) : no];
        if (a && this.wild && this.wild.blocked) a = fa = null;
        // somebody else is up, and your ball is lying there
        if (this.mind && this.mind.canMark(p)) [b, fb, a, fa] = [a, fa, 'Mark it', () => this.mind.mark()];
      }
    }
    const way = this.stroll();
    if (way && !a) [a, fa] = ['Walk to it', () => this.walkTo()];
    if (st === 'walk' && this.foot && !way && this.held === null && !this.canPutt()) [a, fa] = ['Take a club', () => this.openBag()];
    if (st === 'walk' && !this.foot && this.cartGap(p, 1) < (this.cart.loose ? 3.4 : 22)) [b, fb] = [this.cart.loose ? 'Grab it' : 'Drive', () => this.getIn()];
    else if (st === 'drive' && Math.abs(this.cart.v) < 2.2) [b, fb] = ['Get out', () => this.getOut()];
    const p2 = this.penny && this.penny.near(p, st) && (st === 'walk' || Math.abs(this.cart.v) < 2.2) ? () => this.penny.menu() : null;
    this.dFn = st === 'drive' ? p2 : null;
    if (p2 && !a) [a, fa] = ['Drink cart', p2];
    const met = st === 'walk' && !a && this.town && !this.town.open && this.town.close;
    if (met) [a, fa] = ['Say hi', () => this.town.menu(met)];
    const told = st === 'walk' && !a && ((this.finds && this.finds.prompt(p)) || (this.story && this.story.prompt(p)) || (this.errand && this.errand.prompt(p)));
    if (told) [a, fa] = told;
    const mine = st === 'walk' && this.clubPrompt(p);
    if (mine) [b, fb, a, fa] = [a, fa, ...mine];
    if (!a && b) [a, fa, b, fb] = [b, fb, null, null];
    if (st === 'walk' && this.mayFling()) [b, fb] = ['Throw it', () => this.fling()];
    this.action(a, fa, b, fb);
    // on a keyboard, E takes the next step: a club if you still need one, then the ball, then the cart
    const bag = st === 'walk' && this.wantClub() && this.cartGap(p) < 8;
    this.eFn = bag ? () => this.openBag() : fa;
    badge(bag && !this.foot);
    if (st === 'drive' && c.surfaceAt(this.cart.x, this.cart.z) === S.GREEN && !this.scold) {
      this.scold = true;
      this.talk('carts');
    }
  }

  // ---------- playing a shot ----------
  putBall(tee) {
    const b = this.ball, y = this.course.heightAt(b.x, b.z), lie = this.course.surfaceAt(b.x, b.z), sit = tee ? 0.047 : lie === S.ROUGH ? -0.006 : 0;
    this.sim.place(b.x, b.z);
    this.world.ball.position.set(b.x, y + BALL_R + sit, b.z);
    this.world.ball.visible = true;
    Object.assign(this.world.ball.userData, { x: b.x, z: b.z });
    this.world.tee.visible = !!tee;
    this.world.tee.position.set(b.x, y - 0.005, b.z);
  }

  // close enough to the green to roll it: the green, its fringe, and the few yards around it
  canPutt(b = this.ball) {
    const s = b && this.course.surfaceAt(b.x, b.z);
    return s === S.GREEN || s === S.FRINGE || ((s === S.FAIRWAY || s === S.ROUGH) && this.course.dist(b.x, b.z, 1) < 5.5);
  }
  // putter or wedge, your call, when you are just off the green
  swapPutter() {
    if (this.state !== 'aim' || this.mode === 'range' || this.lie === S.GREEN || !this.canPutt()) return;
    this.flat = this.club.head !== 'putter';
    this.sfx.clubs();
    if (this.mode === 'green') {
      this.drill.flat = this.flat;
      return this.setDown();
    }
    this.address();
  }
  // off the green the ball needs more of a hit to get there
  puttMax() {
    return PUTT_MAX * (this.lie === S.GREEN ? 1 : this.lie === S.FRINGE ? 1.2 : 1.7);
  }

  address() {
    const b = this.ball, c = this.course;
    this.lie = c.surfaceAt(b.x, b.z);
    const pin = this.mode === 'range' ? null : c.pin, d = pin ? Math.hypot(pin.x - b.x, pin.z - b.z) : 150;
    this.toPin = d;
    this.sense();
    let ci;
    if (this.mode === 'range') ci = this.rangeClub ?? 0;
    else if (this.lie === S.GREEN || (this.canPutt() && (this.flat ?? (this.lie === S.FRINGE || this.held === null)))) ci = CLUBS.length - 1;
    else if (this.held !== null) ci = this.held;
    else if (this.flat === false) ci = CLUBS.findIndex((k) => k.id === 'SW');
    else {
      // reach for the club you would guess at, from your own book when you have one
      const far = (k) => this.career.yardage(k.id) || toYards(k.carry) * 0.98, w = toYards(d) * (this.lie === S.TEE && this.hole.par > 3 ? 9 : 1);
      const first = this.lie === S.TEE ? 0 : this.lie === S.FAIRWAY ? 1 : this.lie === S.ROUGH ? 2 : 10;
      ci = first;
      for (let i = CLUBS.length - 2; i >= first; i--) if (far(CLUBS[i]) >= w * 0.98) { ci = i; break; }
    }
    this.lineDirty = true;
    if (this.lie === S.FAIRWAY && this.career.scars.some((s) => !s.ok && Math.hypot(s.x - b.x, s.z - b.z) < 0.45) && this.strokes && this.round) {
      this.lie = S.ROUGH;
      this.talk('divot', 4500);
    }
    // somebody did not rake. It was you
    this.buried = this.lie === S.SAND && !!this.round && this.career.scars.some((s) => s.k === 'sand' && Math.hypot(s.x - b.x, s.z - b.z) < 0.6);
    if (this.buried) this.tell('Down in a footprint nobody raked. It comes out heavy.', 4000, () => this.state === 'aim');
    if (!pin) this.aim = 0;
    else {
      const k = CLUBS[ci], t = k.head === 'putter' || k.carry * 1.05 > d ? pin : c.target(this.hole, b.x, b.z, k.carry * 0.95);
      this.aim = Math.atan2(t.x - b.x, -(t.z - b.z));
    }
    if (this.man.root.parent !== this.world.scene) this.world.scene.add(this.man.root);
    this.state = 'aim';
    this.pose = 'golf';
    this.sw = { pull: 0, top: 0, t: 0, thru: 0 };
    this.setClub(ci);
    this.hudIs(this.mode === 'range' ? 'range' : this.mode === 'green' ? `shot drill${this.club.head === 'putter' ? '' : ' chip'}` : 'shot');
    const two = this.mode !== 'range' && this.lie !== S.GREEN && this.canPutt();
    $('#club').classList.toggle('two', two);
    $('#club').dataset.k = two ? 'C' : 'E';
    $('#club em').textContent = two ? (this.club.head === 'putter' ? 'Chip it instead' : 'Putt it instead') : 'Change';
    this.stick.show(false);
    this.action();
    this.pad.reset();
    this.pad.show(true);
    $('#club').hidden = false;
    this.clubMesh.visible = true;
    this.beacon.visible = false;
    this.snap = true;
    this.scold = false;
    this.crouch = 0;
    badge(false);
    this.aimButtons();
    this.readLie();
    this.shapeBar();
    this.steel();
    if (this.round && this.club.head !== 'putter') {
      const aim = () => this.state === 'aim' && this.club.head !== 'putter', mph = this.blow().mph;
      if (this.strokes && this.room(b.x, b.z).under) this.hint('punch', 'Branches overhead. Tap the brain and punch it out under them.', 4800, aim);
      if (mph > 11) this.hint('gust', 'The wind comes and goes. Look at your watch, wait for a lull, then swing.', 5200, aim);
      if (mph > 14 && d > 90) this.hint('under', 'Tap the brain for a punch. It flies low, where there is less wind.', 4600, aim);
      if (this.strokes) this.hint('mind', 'Tap the brain when you want something other than a normal swing.', 5000, aim);
    }
    this.routine();
    if (this.club.head === 'putter' && this.u && this.u.punch && this.round) this.hint('plug', 'They punched the greens. Every hole is full of sand, so hit it a bit harder, and forgive it.', 5600, () => this.state === 'aim');
    if (this.leather()) this.hint('leather', 'Inside three feet. Pick it up, or putt it out to keep this round on the record board.', 5600, () => this.state === 'aim');
    this.card();
    this.keep();
  }

  aimButtons() {
    const read = this.mode !== 'range' && this.club.head === 'putter' && this.toPin > 1.5;
    if (this.mode === 'range') return this.action(null, null, 'Done', () => this.leaveRange());
    if (this.ahead && this.ahead.blocked && !(this.temper && this.temper.cross)) return this.action('Play through', () => this.ahead.through(), 'Step away', () => this.stepAway());
    if (this.mode === 'green') return this.action(read ? ['Read it', 'Other side', 'Stand up'][this.crouch] : null, () => this.stoop(), this.town && this.town.duel ? null : 'Step away', () => this.stepAway());
    if (this.leather()) return this.action('Pick it up', () => this.gimme(), 'Step away', () => this.stepAway());
    if (this.stuck()) return this.action('Take a drop', () => this.unplayable(), 'Step away', () => this.stepAway());
    this.action(read ? ['Read it', 'Other side', 'Stand up'][this.crouch] : null, () => this.stoop(), 'Step away', () => this.stepAway());
  }
  // inside the leather, and playing against people rather than the record
  leather() {
    const r = this.round;
    return !!r && !r.cup && !!this.crew && ['match', 'skins', 'live'].includes(r.mode) && this.lie === S.GREEN && this.club.head === 'putter' && this.strokes > 0 && this.toPin <= GIMME;
  }
  gimme() {
    if (this.state !== 'aim' || !this.leather()) return;
    const b = this.ball, p = this.course.pin, scr = this.crew.scr;
    this.crouch = 0;
    this.man.root.visible = true;
    this.prev = { ...b };
    this.fly = { t: 0, putt: true, near: true, d0: this.toPin, spins: 0, dir: { x: Math.sin(this.aim), z: -Math.cos(this.aim) }, path: [[b.x, p.y, b.z]] };
    this.sw = { pull: 0, top: 0.1, t: 0, thru: 1, F: 0.12 };
    this.line.visible = false;
    this.pad.show(false);
    this.sfx.cup();
    this.sim.place(p.x, p.z);
    if (scr) return this.crew.myBall({ mode: 'holed', x: p.x, z: p.z });
    this.strokes++;
    this.hs.p++;
    this.round.gimme = 1;
    this.ball = { x: p.x, z: p.z };
    this.holed();
  }
  // get down behind the ball, then behind the hole, and let the ground tell you
  stoop() {
    if (this.state !== 'aim') return;
    this.crouch = (this.crouch + 1) % 3;
    this.man.root.visible = this.clubMesh.visible = !this.crouch;
    this.snap = true;
    this.sfx.tick();
    this.aimButtons();
  }
  stepClub(d) {
    if (this.mode === 'green' && this.state === 'aim' && this.club.head !== 'putter') return this.drillClub(d);
    if (this.mode !== 'range' || this.state !== 'aim') return;
    const n = CLUBS.length - 1;
    this.rangeClub = (this.ci + d + n) % n;
    this.sfx.clubs();
    this.address();
  }

  stepAway() {
    if (this.state !== 'aim') return;
    this.rightBall();
    $('#mind').hidden = $('#shape').hidden = true;
    this.crouch = 0;
    this.man.root.visible = true;
    if (this.strokes === 0) {
      this.teed = false;
      this.world.ball.visible = this.world.tee.visible = false;
    }
    this.toWalk();
    this.camYaw = this.me.yaw = Math.PI - this.aim;
    this.snap = true;
    this.card();
  }

  gripClub(k) {
    const m = MODEL(k);
    for (const n in this.clubParts) this.clubParts[n].visible = n === m;
    this.man.setClub(LEN[m], m === 'putter');
  }
  setClub(i) {
    this.ci = i;
    this.club = CLUBS[i];
    this.gripClub(this.club);
    if (!shapesFor(this.club).includes(this.shape)) this.shape = 'normal';
    const y = this.career.g && this.career.yardage(this.club.id + BOOK[this.shape]), e = $('#club');
    // a punch or a flop in mind shows on the tag, so nobody hits one by accident
    const arm = this.shape !== 'normal';
    e.classList.toggle('armed', arm);
    $('b', e).textContent = arm ? `${SHAPES[this.shape].n}, ${this.clubName(i).toLowerCase()}` : this.clubName(i);
    $('span', e).textContent = this.club.head === 'putter' ? '' : y ? `about ${y}` : 'not dialed in';
    // wedges: the shorter swings you have learned, and where they sit on the pad
    const wedge = WEDGES.includes(this.club.id), got = wedge && this.career.g && this.shape === 'normal' ? PARTS.filter((q) => this.career.part(this.club.id, q.k)) : [], old = $('small', e);
    if (old) old.remove();
    if (got.length) $('span', e).after(h('small', {}, got.map((q) => `${q.t} ${this.career.part(this.club.id, q.k)}`).join('  ')));
    this.pad.ticks((this.mode === 'range' && wedge && this.shape === 'normal' ? PARTS : got).map((q) => [q.at, q.t]));
    this.lineDirty = true;
  }
  // ---------- the bag on the back of the cart ----------
  bagAt(o = V()) {
    if (this.foot) return this.sackAt(o);
    const k = this.cart, d = -1.12;
    return o.set(k.x + Math.sin(k.yaw) * d, this.course.heightAt(k.x, k.z) + 1.32, k.z + Math.cos(k.yaw) * d);
  }
  openBag() {
    if (!['walk', 'drive', 'aim'].includes(this.state)) return;
    if (this.state === 'drive') this.getOut();
    const back = this.state;
    this.state = 'bag';
    this.hud(false);
    this.man.root.visible = this.clubMesh.visible = false;
    this.sfx.clubs();
    this.snap = true;
    this.menus.bag(this.held, (i) => {
      this.menus.clear();
      this.man.root.visible = true;
      this.hud(true);
      this.snap = true;
      this.sfx.tick();
      if (back === 'aim') {
        if (i !== null) this.rangeClub = i;
        return this.address();
      }
      if (i !== null) this.held = this.lastClub = i;
      this.toWalk();
      if (this.held === null) return;
      const b = this.teed ? this.ball : { x: this.hole.tee[0], z: this.hole.tee[1] };
      if (Math.hypot(b.x - this.me.x, b.z - this.me.z) < 22) this.me.yaw = this.camYaw = Math.atan2(b.x - this.me.x, b.z - this.me.z);
      this.say(`${this.clubName(this.held)} in hand.`, 2200);
    }, back === 'aim' ? this.ci : this.teed ? this.lastClub : 0);
  }
  clubName(i) {
    const n = CLUBS[i].name;
    return n[0] + n.slice(1).toLowerCase();
  }
  // club carried at your side between shots
  carry() {
    this.clubMesh.visible = this.state === 'walk' && this.held !== null && !(this.man.sipT > 0);
    this.placeClub();
  }

  // club propped in the trail hand while you check the watch over the ball
  lean() {
    const g = this.clubMesh, r = this.man.root, a = r.rotation.y, L = this.man.side, d = V(Math.sin(a) * 0.42 - Math.cos(a) * 0.1 * L, -0.9, Math.cos(a) * 0.42 + Math.sin(a) * 0.1 * L).normalize(), up = d.clone().negate(), x = V().crossVectors(V(0, 1, 0), d).normalize().multiplyScalar(L);
    r.updateMatrixWorld(true);
    this.man.B.middle_01_r.getWorldPosition(g.position);
    g.position.addScaledVector(d, -0.1);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, V().crossVectors(x, up)));
  }

  // ---------- divots and ball marks ----------
  scar(x, z, a, kind) {
    if (this.course.mat && this.course.surfaceAt(x, z) === S.TEE) return; // rubber
    const L = this.career.scars;
    L.push({ x: +x.toFixed(2), z: +z.toFixed(2), a: +a.toFixed(2), k: kind });
    if (L.length > 40) L.shift();
    this.career.save();
    this.world.scars(L);
    if (this.mind) this.mind.made(L.at(-1));
  }
  nearScar(x, z, r) {
    let best = null, bd = r;
    for (const s of this.career.scars) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!s.ok && d < bd) [best, bd] = [s, d];
    }
    return best;
  }
  fix() {
    const s = this.state === 'walk' && this.nearScar(this.me.x, this.me.z, 2.6);
    if (!s) return;
    let dx = s.x - this.me.x, dz = s.z - this.me.z;
    // step up to it. A bunker gets raked from an arm's length and a rake away
    this.fixing = { s, t: 0, done: false, yaw: this.me.yaw };
    let a = Math.atan2(dx, dz);
    if (s.k === 'sand') {
      // whichever side is nearest to level with the mark, and near to where you already are
      const y = this.course.heightAt(s.x, s.z), at = (q) => Math.abs(this.course.heightAt(s.x - Math.sin(q) * 1.5, s.z - Math.cos(q) * 1.5) - y);
      let low = 1e9;
      for (let k = -8; k < 8; k++) {
        const q = a + (k / 8) * Math.PI, v = at(q) * 4 + Math.abs(k) * 0.12 + (this.course.dist(s.x - Math.sin(q) * 1.5, s.z - Math.cos(q) * 1.5, 3) < 0.6 ? 9 : 0);
        if (v < low) [low, dx, dz] = [v, Math.sin(q), Math.cos(q)];
      }
      a = Math.atan2(dx, dz);
    }
    const reach = s.k === 'sand' ? 1.5 : 0.4;
    this.me.x = s.x - Math.sin(a) * reach;
    this.me.z = s.z - Math.cos(a) * reach;
    this.me.yaw = a;
    this.stand();
    this.state = 'fix';
    this.pose = 'fix';
    this.clubMesh.visible = false;
    this.action();
    this.stick.show(false);
  }
  // two prongs and a grip, held point down
  holdTool(on) {
    let g = this.tool;
    if (!g || g.parent !== this.world.scene) {
      if (!on) return;
      g = this.tool = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.3, metalness: 0.9, envMap: this.world.env, envMapIntensity: 0.6 }), grip = new THREE.MeshStandardMaterial({ color: 0xdfff00, roughness: 0.5 });
      const add = (geo, m, x, y) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, 0); e.castShadow = true; g.add(e); };
      add(new THREE.CylinderGeometry(0.0026, 0.001, 0.056, 8), steel, -0.0078, 0.028);
      add(new THREE.CylinderGeometry(0.0026, 0.001, 0.056, 8), steel, 0.0078, 0.028);
      add(new THREE.BoxGeometry(0.023, 0.014, 0.007), steel, 0, 0.061);
      add(new THREE.CapsuleGeometry(0.0115, 0.082, 4, 12), grip, 0, 0.113);
      this.world.scene.add(g);
    }
    g.visible = on;
    if (!on) return;
    // through the closed hand, prongs out of the bottom of it
    const m = this.man, R = m.root, M = V(m.side, 1, 1), d = m.clubDir.clone().multiply(M), tip = m.hands.clone().multiply(M).addScaledVector(d, m.fist + 0.1); // a lefty is posed in a mirror
    R.updateMatrixWorld(true);
    const up = d.transformDirection(R.matrixWorld).negate(), x = m.clubFace.clone().multiply(M).transformDirection(R.matrixWorld);
    x.addScaledVector(up, -x.dot(up)).normalize();
    g.position.copy(R.localToWorld(tip));
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, V().crossVectors(x, up)));
  }
  // a long handle and a wide head, held wherever the hands are
  holdRake(on) {
    let g = this.rakeMesh;
    if (!g || g.parent !== this.world.scene) {
      if (!on) return;
      g = this.rakeMesh = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0xc9a062, roughness: 0.7 }), head = new THREE.MeshStandardMaterial({ color: 0x1d5b33, roughness: 0.6 }), add = (geo, m, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.castShadow = true; g.add(e); return e; };
      add(new THREE.CylinderGeometry(0.0125, 0.0125, 1, 10), wood, 0, 0.5, 0).name = 'pole';
      add(new THREE.BoxGeometry(0.58, 0.035, 0.03), head, 0, 0.02, 0);
      for (let i = 0; i < 13; i++) add(new THREE.BoxGeometry(0.012, 0.055, 0.012), head, -0.27 + i * 0.045, -0.018, 0);
      this.world.scene.add(g);
    }
    g.visible = on;
    if (!on) return;
    const m = this.man, c = this.course;
    m.root.updateMatrixWorld(true);
    const p = V().addVectors(m.B.middle_01_l.getWorldPosition(V()), m.B.index_01_l.getWorldPosition(V())).multiplyScalar(0.5), q = V().addVectors(m.B.middle_01_r.getWorldPosition(V()), m.B.index_01_r.getWorldPosition(V())).multiplyScalar(0.5), d = q.clone().sub(p).normalize();
    let t = 0;
    while (t < 1.75 && q.y + d.y * t > c.heightAt(q.x + d.x * t, q.z + d.z * t) + 0.03) t += 0.02;
    const foot = q.clone().addScaledVector(d, t), top = p.clone().addScaledVector(d, -0.16), up = top.clone().sub(foot), L = up.length();
    up.normalize();
    const x = V(Math.cos(this.me.yaw), 0, -Math.sin(this.me.yaw));
    x.addScaledVector(up, -x.dot(up)).normalize();
    g.position.copy(foot);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, V().crossVectors(x, up)));
    const pole = g.getObjectByName('pole');
    pole.scale.y = L;
    pole.position.y = L / 2;
  }
  rakeStep(dt) {
    const f = this.fixing, end = 2.95, k = smoothstep(0, 0.45, f.t) * (1 - smoothstep(end, end + 0.45, f.t)), w = ((f.t - 0.35) % 0.8) / 0.8, u = f.t < 0.35 ? 0 : w < 0.4 ? easeInOut(w / 0.4) : 1 - easeInOut((w - 0.4) / 0.6);
    this.man.rake(k, f.t < end ? u : 0);
    this.holdRake(k > 0.3);
    RAKE.forEach(([t], i) => {
      if (f.t >= t && (f.n || 0) === i) {
        f.n = i + 1;
        this.sfx.rake();
        // it fades with every pull
        f.s.f = 1 - (i + 1) / 3;
        this.world.scars(this.career.scars);
      }
    });
    if (f.t > end && !f.done) this.fixed(f);
    if (f.t < end + 0.5) return;
    this.holdRake(false);
    this.me.yaw = f.yaw;
    this.toWalk();
  }
  // paid by the superintendent
  fixed(f) {
    f.done = true;
    const L = this.career.scars, g = this.career.g, k = f.s.k, v = f.s.o ? 1 : 2; // half for somebody else's
    if (k === 'divot') f.s.ok = 1;
    else L.splice(L.indexOf(f.s), 1);
    g.fixed = (g.fixed || 0) + 1;
    g.money += v;
    this.career.know(this.course.id, 0.3);
    this.career.save();
    this.world.scars(L);
    const note = this.career.mended();
    this.did(k === 'sand' ? 'rake' : 'fix');
    if (note && this.career.muni.ch === 3) this.sfx.win(), this.fixUp();
    if (note) return this.say(note, 4600);
    this.sfx.voice('fixed');
    this.say(g.fixed === 1 ? `Good as new. The superintendent slips you $${v}.` : `${k === 'sand' ? 'Smooth as you found it' : 'Good as new'}. $${v} from the superintendent, ${g.fixed} jobs done.`);
  }
  fixStep(dt) {
    const f = this.fixing;
    if (f.s.k === 'find') return this.pickStep(dt);
    if (f.s.k === 'pet') return this.petStep(dt);
    if (f.s.k === 'cut') return this.cutStep(dt);
    f.t += dt;
    if (f.s.k === 'sand') return this.rakeStep(dt);
    // a green gets worked in from the edges with a divot tool, then tapped flat. Fairway turf is just pressed back
    const mark = f.s.k === 'mark', J = mark ? MEND : PRESS, end = J[J.length - 1][0];
    let dip = 0, ax = 0, az = 0;
    J.forEach(([t, kind, x, z], i) => {
      dip = Math.max(dip, 1 - Math.min(1, Math.abs(f.t - t) / 0.11));
      const w = smoothstep(t - 0.24, t - 0.1, f.t);
      ax = lerp(ax, x, w);
      az = lerp(az, z, w);
      if (f.t >= t && (f.n || 0) === i) {
        f.n = i + 1;
        this.sfx.mend(kind);
      }
    });
    const down = smoothstep(0, 0.45, f.t) * (1 - smoothstep(end + 0.3, end + 0.75, f.t));
    this.man.kneel(down, dip, ax, az, 0, mark ? { flat: smoothstep(1.3, 1.5, f.t) } : null);
    this.holdTool(mark && down > 0.35 && f.t < end + 0.45);
    if (f.t > end + 0.05 && !f.done) this.fixed(f);
    if (f.t > end + 0.8) {
      this.holdTool(false);
      this.me.yaw = f.yaw;
      this.toWalk();
    }
  }

  // buttons pinned to things you can touch
  tags() {
    const st = this.stuck_ ? '' : this.state, on = st === 'walk' || (st === 'drive' && Math.abs(this.cart.v) < 0.8), p = st === 'drive' ? this.cart : this.me, B = $('#tagBag'), F = $('#tagFix');
    const w = innerWidth, k = innerHeight, q = this.tq || (this.tq = V());
    const at = (e, y) => {
      q.project(this.cam);
      let x = (q.x * 0.5 + 0.5) * w, z = (0.5 - q.y * 0.5) * k;
      if (q.z > 1) [x, z] = [w - x, k * 0.6];
      const half = e.offsetWidth / 2;
      return { e, half, on: x, x: clamp(x, half + 8, w - half - 8), y: clamp(z - y, this.upT > 0 ? 232 : 150, k - 250) };
    }, put = (t) => {
      t.e.style.transform = `translate(${t.x}px, ${t.y}px) translate(-50%, -100%)`;
      t.e.style.setProperty('--ax', `${clamp(t.on - t.x, 22 - t.half, t.half - 22)}px`);
    };
    let bag = null, fix = null, got = null;
    const thing = st === 'walk' ? (this.finds && this.finds.tag(this.me)) || (this.wild && this.wild.tag(this.me)) || (this.pup && this.pup.tag(this.me)) : null, E = $('#tagFind');
    E.hidden = !thing;
    if (thing) {
      if (E.textContent !== thing.t) E.textContent = thing.t;
      q.set(thing.x, this.course.heightAt(thing.x, thing.z), thing.z);
      got = at(E, 14);
    }
    B.hidden = !(on && this.cartGap(p) < 8 && !(this.foot && (this.held === null || this.stroll())));
    if (!B.hidden) {
      this.bagAt(q);
      bag = at(B, 10);
    }
    const s = st === 'walk' && this.round ? this.nearScar(this.me.x, this.me.z, 2.6) : null;
    F.hidden = !s;
    if (s) {
      const t = s.k === 'mark' ? 'Fix ball mark' : s.k === 'sand' ? 'Rake it' : 'Fix divot';
      if (F.textContent !== t) F.textContent = t;
      q.set(s.x, this.course.heightAt(s.x, s.z), s.z);
      fix = at(F, 12);
    }
    // beside the golfer, never on top of them
    if (st === 'walk' && (bag || fix || got)) {
      const y = this.course.heightAt(p.x, p.z);
      q.set(p.x, y + 1.8, p.z).project(this.cam);
      const mx = (q.x * 0.5 + 0.5) * w, top = (0.5 - q.y * 0.5) * k;
      q.set(p.x, y, p.z).project(this.cam);
      const low = (0.5 - q.y * 0.5) * k;
      for (const t of [bag, fix, got]) {
        const r = t ? (low - top) * 0.2 + t.half : 0;
        if (!t || t.y < top || t.y - 46 > low || Math.abs(t.x - mx) >= r) continue;
        const s = t.on >= mx ? 1 : -1, fits = (d) => mx + d * r > t.half + 8 && mx + d * r < w - t.half - 8;
        t.x = clamp(mx + (t === bag || fits(s) || !fits(-s) ? s : -s) * r, t.half + 8, w - t.half - 8);
      }
    }
    // the divot is right by the cart: one tag above the other
    if (bag && fix && Math.abs(bag.x - fix.x) < bag.half + fix.half + 6 && Math.abs(bag.y - fix.y) < 60) {
      if (fix.y - 60 >= 150) bag.y = fix.y - 60;
      else fix.y = bag.y + 60;
    }
    if (got) {
      for (const t of [bag, fix]) if (t && Math.abs(t.x - got.x) < t.half + got.half + 6 && Math.abs(t.y - got.y) < 60) got.y = t.y + 60;
      put(got);
    }
    if (bag) put(bag);
    if (fix) put(fix);
  }

  placeAddress() {
    const m = this.man, a = (Math.PI / 2) * m.side - this.aim, s = m.root.scale.x, bx = m.ball.x * s * m.side, bz = m.ball.z * s, C = Math.cos(a), Sn = Math.sin(a);
    const x = this.ball.x - (bx * C + bz * Sn), z = this.ball.z - (-bx * Sn + bz * C);
    this.me = { x, z, yaw: a };
    const c = this.course, y0 = c.heightAt(x, z), yb = c.heightAt(this.ball.x, this.ball.z), q = this.club.head === 'putter' ? null : slopeAt(c, x, z, this.aim);
    m.root.position.set(x, lerp(y0, yb, 0.35), z);
    m.root.rotation.set(0, a, 0);
    if (!q || Math.abs(q.up) < 0.015) return;
    // shoulders set to the slope, pivoting about the ball so the club still finds it
    const up = clamp(q.up, -0.22, 0.22) * 0.9, ax = V(Math.cos(this.aim), 0, Math.sin(this.aim)), t = new THREE.Quaternion().setFromAxisAngle(ax, Math.atan(up)), p = V(this.ball.x, m.root.position.y, this.ball.z);
    m.root.quaternion.premultiply(t);
    m.root.position.sub(p).applyQuaternion(t).add(p);
  }

  placeClub() {
    const m = this.man, g = this.clubMesh;
    if (!g.visible) return;
    m.root.updateMatrixWorld(true);
    const L = V(m.side, 1, 1), up = m.clubDir.clone().negate().multiply(L), fx = m.clubFace.clone().multiply(L), z = V().crossVectors(fx, up);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fx, up, z)).premultiply(m.root.quaternion);
    m.clubAt(g.position).multiply(L).applyMatrix4(m.root.matrixWorld);
  }

  mods() {
    const M = this.career.mods(this.club);
    if (this.round && this.round.clean && this.round.i < 3) M.spin *= 1.08; // somebody wiped the grooves
    if (this.round && !this.round.cup) this.hotMods(M), this.vented(M);
    if (this.foot) M.power *= 1 - 0.035 * this.weary();
    return M;
  }
  // no cart today
  get foot() {
    return !!(this.round && this.round.foot);
  }
  // what this stroke asked of you. It decides what the round teaches
  used(putt) {
    const U = this.round.use || (this.round.use = {}), up = (k, v) => (U[k] = Math.round(((U[k] || 0) + v) * 10) / 10), k = this.club;
    if (putt) up('putting', 0.6);
    else if (['PW', 'GW', 'SW', 'LW'].includes(k.id)) up('touch', 1);
    else k.head === 'wood' ? (up('power', 1), up('accuracy', 0.6)) : (up('accuracy', 1), up('power', 0.2));
    if (!putt && (this.lie === S.ROUGH || this.lie === S.SAND)) up('recovery', 1);
  }
  // everything about this moment that somebody's DNA might care about
  sense() {
    const r = this.round, C = this.career, L = r ? r.me : [], q = this.hole, T = (C.tot || {}).c || {}, most = Object.keys(T).sort((a, b) => T[b] - T[a])[0];
    C.now = !r ? { shape: this.shape, d: this.toPin, c: this.course.id } : {
      i: r.i, par: q.par, tee: this.lie === S.TEE, d: this.toPin, shape: this.shape, slot: r.slot, night: !!this.sky.n, rain: !!this.sky.r, money: ['match', 'skins', 'open'].includes(r.mode) || !!r.bet,
      last: L.length ? L.at(-1) - this.course.holes[L.length - 1].par : 0, home: most === this.course.id && T[most] >= 5, c: this.course.id, water: this.wetHole(), vice: this.buzz(), fed: !!(r.girl && (r.girl.fed || r.girl.lift)),
    };
  }
  // is there water anywhere you could reach on this hole?
  wetHole() {
    const q = this.hole, c = this.course;
    if (q.wet === undefined) {
      const [ax, az] = q.tee, [bx, bz] = q.green, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      q.wet = false;
      for (let s = 0; s < L + 15 && !q.wet; s += 8) for (const o of [0, -18, 18, -32, 32]) if (c.dist(ax + ux * s - uz * o, az + uz * s + ux * o, 3) < 2) q.wet = true;
    }
    return q.wet;
  }

  down(top) {
    this.sw.kick = this.auto ? 0 : this.kick();
    this.state = 'down';
    this.sw.top = top;
    this.sw.t = 0;
    if (this.club.head !== 'putter') this.sfx.whoosh(top);
  }

  launch(power, dev, rand) {
    const putt = this.club.head === 'putter', m = this.mods(), lie = this.lie === S.TEE || this.lie === S.PATH ? S.FAIRWAY : this.lie;
    if (this.buried && !putt) [m.sand, m.noise] = [m.sand * 1.7 + 0.25, m.noise * 1.4];
    const slope = putt || this.mode === 'range' || !this.ball ? null : slopeAt(this.course, this.ball.x, this.ball.z, this.aim);
    return makeLaunch({ club: this.club, power: putt ? Math.pow(power, 1.6) : power, dev: dev * (putt ? 1 : m.dev), heading: this.aim, lie, puttRange: this.puttMax(), rand, mods: putt ? { noise: rollOf(this.career.form.putting) } : m, side: putt ? 0 : this.career.side * smoothstep(0.35, 0.8, power), slope, shape: this.shape });
  }
  // normal, punch or flop. It is all in your head until you tap it, and lit when you have something other than normal in mind
  shapeBar() {
    const e = $('#mind'), L = this.club ? shapesFor(this.club) : [], on = this.state === 'aim' && (L.length > 1 || this.windy());
    if (!L.includes(this.shape)) this.shape = 'normal';
    e.hidden = !on;
    e.classList.toggle('set', this.shape !== 'normal');
    e.setAttribute('aria-label', `Pick your shot. ${SHAPES[this.shape].t} now`);
    this.think(on && this.mode === 'range', true); // the range is where you practise them, so there they stay out
  }
  think(open = $('#shape').hidden, stay = false) {
    const e = $('#shape');
    clearTimeout(this.thinkT);
    open = open && this.state === 'aim' && !$('#mind').hidden;
    e.hidden = !open;
    $('#mind').setAttribute('aria-expanded', String(open));
    if (!open) return;
    const L = shapesFor(this.club), q = stay ? null : lieWords(slopeAt(this.course, this.ball.x, this.ball.z, this.aim), this.man.side)[0];
    e.replaceChildren(...(L.length > 1 ? L : []).map((k) => h('button', { 'aria-pressed': String(k === this.shape), onclick: () => this.pickShape(k) }, SHAPES[k].n)), !stay && this.windy() ? h('button', { class: 'toss', onclick: () => this.throwGrass() }, 'Throw some grass') : '', q ? h('p', {}, `${q.t}. ${q.why}`) : '');
    if (stay) return;
    this.sfx.tick();
    this.thinkT = setTimeout(() => this.think(false), 6000);
  }
  // is there a sky over this shot to ask about
  windy() {
    return !!this.round && !!this.club && this.club.head !== 'putter' && this.mode !== 'range' && this.mode !== 'green';
  }
  throwGrass() {
    if (this.state !== 'aim' || !this.windy()) return;
    this.think(false);
    this.upT = 0;
    this.toss.start();
  }
  pickShape(k) {
    if (this.state !== 'aim' || !shapesFor(this.club).includes(k)) return;
    this.shape = k;
    this.sense();
    this.sfx.tick();
    this.setClub(this.ci);
    this.shapeBar();
    if (this.mode === 'green' && this.drill.line) this.dial();
    if (SHAPES[this.shape].say) this.say(SHAPES[this.shape].say, 2400);
    else this.say('');
  }
  // what the ground is doing to you, in as few words as it takes
  readLie() {
    const b = this.ball, e = $('#club'), old = $('u', e), L = this.club.head === 'putter' || this.mode === 'range' ? [] : lieWords(slopeAt(this.course, b.x, b.z, this.aim), this.man.side);
    if (old) old.remove();
    if (!L.length) return;
    $('span', e).after(h('u', {}, L[0].s));
    const H = this.career.d.hints, k = `lie_${L[0].k}`, n = H[k] || 0;
    if (this.lieAt === `${b.x},${b.z}`) return;
    const at = (this.lieAt = `${b.x},${b.z}`);
    this.tell(n < 3 ? `${L[0].t}. ${L[0].why}` : `${L[0].t}.`, n < 3 ? 4200 : 2200, () => {
      if (this.state !== 'aim' || this.lieAt !== at || this.club.head === 'putter') return false;
      H[k] = n + 1;
      return true;
    });
  }

  impact() {
    this.sense();
    const M = this.mods(), putt = this.club.head === 'putter', auto = this.auto, dev = auto ? auto.dev : this.pad.dev * (this.pad.prog < 0.35 ? 0.5 : 1), tempo = putt || auto ? 1 : lerp(1, M.lazy, smoothstep(M.early, M.early + 0.2, this.sw.t));
    this.auto = null;
    // how clean it came off: nobody catches every one of them in the middle, and new golfers least of all
    const pace = putt ? this.career.pace(this.toPin) : null, strike = putt ? luck() * pace.sd : luck() * M.strike;
    const jump = this.sw.kick || 0, power = clamp(this.sw.top, 0.03, 1.12) * tempo * (1 + Math.abs(jump) * 0.06) * (1 + strike) * (putt ? pace.k : 1), l = this.launch(power, dev + jump * (putt ? 0.26 : 0.2), Math.random), c = this.course, b = this.ball;
    this.prev = { ...b };
    this.prevN = this.strokes;
    this.flat = undefined;
    this.strokes++;
    if (putt) this.hs.p++;
    if (this.round) this.used(putt);
    if (this.round && !putt) this.round.vent = 0;
    this.shot = (this.shot || 0) + 1;
    const w = this.windVec(this.mods().wind);
    this.sim = new BallSim(c, w, { onEvent: (t, d) => this.onBall(t, d), cupMul: this.career.cup(this.toPin) });
    if (this.mode === 'range') this.sim.cup = false;
    if (this.drill) this.sim.hole = manyCups(c, this.drill.cups, this.sim);
    this.sim.place(b.x, b.z);
    this.sim.launch(l, this.shot);
    const told = { ci: this.ci, aim: this.aim, top: this.sw.top, l, id: this.shot, w, tee: this.lie === S.TEE, cup: this.career.cup(this.toPin), from: { ...b } };
    if (this.crew) this.crew.shot(told);
    if (this.town) this.town.shot(told);
    this.tape(told);
    const p = simulate(c, b, l, w, { trees: true, shotId: this.shot, every: 30, cup: false }), slip = clamp(Math.abs(dev) - 0.035, 0, 0.7) * Math.sign(dev) * (putt ? 1 : this.mods().dev);
    // a full swing from a clean lie goes in the book, less whatever the hill and the wind did to it
    if (!putt && this.round && this.sw.top > 0.9 && !this.buried && (this.lie === S.TEE || this.lie === S.FAIRWAY)) {
      const f = simulate(PLAIN, { x: 0, z: 0 }, l, { x: 0, z: 0 }, { cup: false, every: 90 }).land;
      this.career.logRange(this.club.id + BOOK[this.shape], toYards(Math.hypot(f.x, f.z)) / clamp(this.sw.top, 0.9, 1.12));
    }
    if (!putt && !auto && this.sw.top > 0.8) this.career.swung([+tempo.toFixed(2), +slip.toFixed(2), +this.sw.top.toFixed(2)]);
    this.fly = { how: { tempo, slip, top: this.sw.top, jump, strike }, t: 0, putt, fromTee: this.lie === S.TEE, first: this.strokes === 1, d0: this.toPin, near: putt || Math.hypot(p.rest.x - b.x, p.rest.z - b.z) < 32, dir: { x: Math.sin(this.aim), z: -Math.cos(this.aim) }, spins: 0, tree: false, dev, apex: p.apex, path: [[b.x, c.heightAt(b.x, b.z) + 0.03, b.z]] };
    this.fly.at = { surf: this.lie, d: this.toPin, tee: this.lie === S.TEE, shape: this.shape };
    this.brag.clear();
    this.state = 'fly';
    this.sw.thru = 0;
    this.sw.F = putt ? clamp(this.sw.top, 0.12, 1) : clamp(power * 1.12, 0.2, 1) * (this.shape === 'punch' ? 0.5 : 1);
    if (this.round) this.shape = 'normal';
    this.shapeBar();
    // dead center: a straight flick in good time, no help from a racing heart, a decent lie, and the strike itself was true
    const pure = putt ? Math.abs(slip) < 0.04 && Math.abs(strike) < 0.05 : Math.abs(slip) < 0.07 && tempo > 0.97 && Math.abs(jump) < 0.2 && Math.abs(strike) < 0.03 && this.sw.top > 0.25 && this.sw.top < 1.04 && [S.TEE, S.FAIRWAY, S.FRINGE].includes(this.lie) && !this.buried;
    this.fly.pure = pure;
    this.sfx.impact(this.club.head, Math.min(putt ? power * 1.4 : power, 1), this.club.id, this.lie === S.SAND, pure);
    if (pure && !putt && navigator.vibrate) navigator.vibrate(16);
    const y = c.heightAt(b.x, b.z);
    if (this.lie === S.SAND) {
      this.world.burst(b.x, y, b.z, this.fly.dir, 'sand');
      if (this.round) this.scar(b.x, b.z, this.aim, 'sand');
    }
    else if (!putt && !this.fly.fromTee && power > 0.35) this.world.burst(b.x, y, b.z, this.fly.dir, 'turf');
    if (!putt && this.club.head !== 'wood' && power > 0.45 && this.round && [S.FAIRWAY, S.ROUGH, S.TEE, S.FRINGE].includes(this.lie)) this.scar(b.x + this.fly.dir.x * 0.09, b.z + this.fly.dir.z * 0.09, this.aim, 'divot');
    this.world.tee.visible = false;
    this.line.visible = false;
    this.pad.show(false);
    $('#club').hidden = true;
    this.action();
    this.spinShow(0, 0);
    if (this.temper) this.temper.shot(p, putt);
    if (this.round) this.keep(); // hanging up mid-flight still costs you the stroke
    if (!putt) this.hint('spin', 'Flick while it flies. Down to bite, up to run, sideways to bend it.', 4500);
  }

  airSpin(dx, dy) {
    const f = this.fly;
    if (!f || f.putt || this.sim.mode !== 'air' || f.spins >= this.spinMax() || Math.abs(dx) > 1e4) return false;
    f.spins++;
    const up = Math.abs(dy) > Math.abs(dx), b = up ? Math.sign(dy) : 0, s = up ? 0 : Math.sign(dx);
    this.sim.addSpin(b, s);
    if (this.crew) this.crew.spin(this.sim.tick, b, s);
    if (this.town) this.town.spin(this.sim.tick, b, s);
    this.tapeSpin(this.sim.tick, b, s);
    this.sfx.spin(f.spins);
    if (navigator.vibrate) navigator.vibrate(12);
    this.spinShow(b, s);
    return true;
  }
  spinMax() {
    return (this.career.has('spin') ? 6 : 3) + (this.career.has('grippy') ? 1 : 0) + (this.career.localKit ? 1 : 0) + (this.career.opened('spin') ? 1 : 0);
  }
  // a little ball that turns the way you flicked it, with a dot for each flick you have left
  spinShow(b, s) {
    const e = $('#spin'), f = this.fly, n = this.spinMax(), on = !!f && !f.putt && this.state === 'fly' && this.sim.mode === 'air';
    e.classList.toggle('on', on);
    this.world.spinAt = on ? $('i', e) : null;
    if (!on) return;
    $('span', e).replaceChildren(...Array.from({ length: n }, (_, i) => h('i', { class: i < f.spins ? 'used' : '' })));
    if (!b && !s) {
      $('b', e).textContent = '';
      return this.world.spinBall.start(this.padQ);
    }
    this.world.spinBall.flick(b, s);
    e.dataset.d = b > 0 ? 'back' : b < 0 ? 'top' : s > 0 ? 'right' : 'left';
    $('b', e).textContent = { back: 'Backspin', top: 'Topspin', right: 'Curve right', left: 'Curve left' }[e.dataset.d];
  }

  onBall(t, d) {
    const s = this.sim, far = V(s.x, s.y, s.z).distanceTo(this.cam.position), k = clamp(40 / Math.max(far, 1), 0.05, 1);
    if (t === 'bounce') {
      if (far < 90 && d.surface !== S.PATH) this.sfx.land(d.surface === S.SAND ? 'sand' : d.surface === S.GREEN || d.surface === S.FRINGE ? 'green' : 'turf', (d.impact / 16) * k);
      if (d.surface === S.SAND && d.first) this.world.burst(s.x, s.y, s.z, { x: 0, z: 0 }, 'sand');
      if (d.surface === S.PATH) this.sfx.clack((d.impact / 12) * k);
      if (d.surface === S.GREEN && d.first && d.impact > 7 && this.round) this.scar(s.x, s.z, 0, 'mark');
    } else if (t === 'water') {
      this.sfx.splash();
      this.world.burst(s.x, s.y, s.z, { x: 0, z: 0 }, 'water');
    } else if (t === 'roof') this.clang(s.x, s.z, d, 1);
    else if (t === 'tree' || t === 'trunk') {
      this.sfx.tree();
      this.fly.tree = true;
      this.hs.tree = 1;
    } else if (t === 'holed') this.sfx.cup();
    else if (t === 'lip') {
      this.sfx.lip();
      if (this.fly.putt) this.lipped = true;
    }
  }

  // What you could honestly say from where you stood
  callIt(surf, off) {
    const f = this.fly, side = off > 0 ? 'right' : 'left', a = Math.abs(off);
    if (f.tree) return pick(['wood', 'timber']);
    if (f.near) return null;
    if (surf === S.GREEN) return pick(['dance', 'good']);
    if (surf === S.SAND) return this.sided('sand', `${side[0].toUpperCase()}${side.slice(1)} side.`, `Puff of sand, ${side}.`);
    if (surf === S.FAIRWAY || surf === S.FRINGE) return a < 0.05 ? pick(['main', 'flag']) : this.sided('play', `A little ${side}.`, `Good. A little ${side} of the middle.`);
    if (surf === S.PATH) return 'path';
    return a > 0.2 ? this.sided('long', `Long way ${side}.`, `Long way ${side}. Good luck.`) : this.sided('rough', `Drifted ${side}.`, `Drifted ${side}, into the rough.`);
  }

  // and what you did to it. Only when it cost you something, and it explains itself the first couple of times
  whyMiss(off, surf) {
    const q = this.fly.how, H = this.career.d.hints, side = this.man.side, home = [S.GREEN, S.FAIRWAY, S.FRINGE].includes(surf), same = Math.sign(off) === Math.sign(q.slip);
    const k = home && surf !== S.FAIRWAY ? null : !home && q.top > 1.03 ? 'over' : !home && Math.abs(q.jump) > 0.4 ? 'quick' : !home && same && Math.abs(q.slip) > 0.17 ? (q.slip * side > 0 ? 'push' : 'pull') : q.strike < -0.1 && !home ? 'heavy' : q.tempo < 0.92 ? 'lazy' : null;
    if (!k) return null;
    const n = H[`why_${k}`] || 0;
    H[`why_${k}`] = n + 1;
    return { k, t: `${this.words(k)}${n < 2 ? ` ${FIX[k]}` : ''}` };
  }
  // a putt that stayed out: short, by the hole, or which side of it
  callPutt() {
    const s = this.sim, p = this.course.pin, b = this.prev, f = this.fly, q = f.close, d = Math.hypot(s.x - p.x, s.z - p.z), L = Math.hypot(p.x - b.x, p.z - b.z) || 1, ux = (p.x - b.x) / L, uz = (p.z - b.z) / L, ft = Math.max(1, Math.round(toFeet(d))), far = `${ft} ${ft === 1 ? 'foot' : 'feet'}`;
    if (!q || L < 0.6) return null;
    if ((s.x - p.x) * ux + (s.z - p.z) * uz < 0.02) return d > 0.95 ? ['short1', `${this.words('short1')} ${far[0].toUpperCase()}${far.slice(1)} short.`.trim()] : ['short0', this.words('short0')];
    if (d > Math.max(1.6, L * 0.3)) return ['long0', `${this.words('long0')} ${far} by.`];
    const g = this.course.gradAt(p.x, p.z, {}), G = Math.hypot(g.x, g.z), back = d > 0.6 ? ` ${far} coming back.` : '';
    if (G < 0.012) return [null, `Slid by on the ${(q.x - p.x) * -uz + (q.z - p.z) * ux > 0 ? 'right' : 'left'}.${back}`];
    const k = ((q.x - p.x) * g.x + (q.z - p.z) * g.z) / G > 0 ? 'high0' : 'low0';
    return [k, `${this.words(k)}${back}`];
  }

  settle() {
    const s = this.sim, c = this.course, f = this.fly, b = this.prev;
    if (this.mode === 'range') return this.rangeShot();
    if (this.mode === 'green') return this.greenShot();
    this.feeling();
    if (this.wrong) return this.notMine();
    if (this.crew && this.crew.scr) return this.crew.myBall(s);
    if (s.mode === 'holed') return this.holed();
    const off = wrap(Math.atan2(s.x - b.x, -(s.z - b.z)) - Math.atan2(f.dir.x, -f.dir.z));
    if (s.mode === 'water') {
      const float = this.career.orb === 'lagoon' && !this.round.bob;
      if (float) this.round.bob = 1;
      else this.strokes++;
      this.round.lost = (this.round.lost || 0) + 1;
      let x = s.lastDry.x, z = s.lastDry.z;
      const l = Math.hypot(b.x - x, b.z - z) || 1;
      const ux = (b.x - x) / l, uz = (b.z - z) / l, bad = () => c.dist(x, z, 3) < 2.2 || !c.inBounds(x, z, 4);
      for (let k = 0; k < l / 1.5 && bad(); k++) [x, z] = [x + ux * 1.5, z + uz * 1.5];
      if (bad()) [x, z] = [b.x, b.z];
      this.ball = { x, z };
      if (f.at) this.weigh(f.at, { surf: c.surfaceAt(x, z), d: Math.hypot(x - c.pin.x, z - c.pin.z), pen: float ? 0 : 1 }, f.at.tee);
      // within reach of a pole, or gone for good
      const reach = !float && !!this.career.d.pole && Math.hypot(s.x - s.lastDry.x, s.z - s.lastDry.z) < 4.5, left = float || reach ? '' : this.dropOne();
      this.shout(float ? 'It floats' : 'Wet', float ? 'The Bobber saves you a stroke. That was the one.' : `One stroke. ${reach ? 'The pole gets it back.' : left}`.trim());
      this.sfx.groan();
      this.steam();
      this.bad1st(S.WATER);
      this.sfx.voice('wet');
      this.teeShot(null);
      if (this.tooMany()) return;
      this.keep();
      return this.wet(this.ball, float, c.zone(s, b));
    } else if (c.surfaceAt(s.x, s.z) === S.OB) {
      this.strokes++;
      this.round.lost = (this.round.lost || 0) + 1;
      this.ball = { ...b };
      if (f.at) this.weigh(f.at, { surf: f.at.surf, d: f.at.d, pen: 1 }, f.at.tee);
      this.bad1st(S.OB);
      this.steam();
      this.shout('Out of bounds', `One stroke. ${this.dropOne()}`.trim());
      this.sfx.voice(this.moon ? 'houston' : 'ob') || this.sfx.groan();
      if (this.alive) this.alive.yard();
      this.putBall(f.fromTee);
      this.teeShot(null);
      if (this.tooMany()) return;
      this.keep();
      return this.gone({ ...s.lastDry });
    } else {
      this.ball = { x: s.x, z: s.z };
      if (c.surfaceAt(s.x, s.z) === S.SAND) this.hs.sand = 1;
      const surf = c.surfaceAt(s.x, s.z), yds = Math.round(toYards(Math.hypot(s.x - b.x, s.z - b.z))), d = Math.hypot(s.x - c.pin.x, s.z - c.pin.z);
      if (f.at) this.weigh(f.at, { surf, d }, f.at.tee);
      const good = surf === S.GREEN && d <= GIMME && this.crew && this.crew.concede && this.crew.concede(), line = good || (this.yelled && this.yelled === this.shot) ? null : this.callIt(surf, off);
      const why = line && !f.tree ? this.whyMiss(off, surf) : null, putt = f.putt && !good && !this.lipped ? this.callPutt() : null;
      if (why) {
        // the swing first, then where it left you
        if (!this.sfx.speak('start', why.k)) this.sfx.voice(Array.isArray(line) ? line[0] : line);
        this.say(`${why.t} ${this.course.id !== 'mulligan' ? line[2] && Array.isArray(line) ? line[2] : '' : Array.isArray(line) ? line[1] : this.words(line)}`.trim(), 4800);
      } else if (Array.isArray(line)) {
        this.sfx.voice(line[0]);
        this.say(line[1], 4200);
      } else if (line) this.talk(line, 4200);
      else if (this.lipped && !good) this.talk('lip');
      else if (putt) {
        if (putt[0] && !this.sfx.talking) this.sfx.speak('start', putt[0]);
        this.say(putt[1], 3000);
      }
      this.lipped = false;
      this.sulk = !!f.putt && !good && f.d0 < 2.2 && !!this.round;
      if (f.fromTee && this.hole.par > 3) this.hs.f = [S.FAIRWAY, S.GREEN, S.FRINGE].includes(surf) ? 1 : 0;
      if (surf === S.GREEN && !f.putt && this.strokes <= this.hole.par - 2) this.hs.g = 1;
      if (f.first && this.hole.par > 3 && surf === S.FAIRWAY) this.career.longest('far', yds);
      if (f.first && this.hole.par > 3 && surf === S.FAIRWAY) {
        this.longest_ = { ...this.ball };
        this.tryRecord('drive', yds, false, `${yds} yards`);
      }
      this.bad1st(surf);
      if (f.first && this.hole.par > 3 && surf === S.FAIRWAY && yds >= this.big()) this.did('bomb');
      if (f.at && f.at.shape === 'punch' && f.at.surf === S.ROUGH && [S.FAIRWAY, S.FRINGE, S.GREEN].includes(surf)) this.did('punch');
      if (f.at && f.at.surf === S.SAND && surf === S.GREEN) this.did('sand');
      if (f.first && this.hole.par === 3 && surf === S.GREEN) this.career.longest('near', -Math.max(1, Math.round(toFeet(d))));
      if (f.first && this.hole.par === 3 && surf === S.GREEN) this.tryRecord(`pin${this.hole.n}`, Math.max(1, Math.round(toFeet(d))), true, `${Math.max(1, Math.round(toFeet(d)))} feet`);
      if (surf === S.GREEN && d < 3 && !f.putt) this.sfx.applause(0.5);
      this.teeShot({ d, yds, surf });
      f.path.push([s.x, s.y, s.z]);
      this.brag.rest(d, surf, yds);
    }
    if (this.crew) this.crew.rest(this.ball.x, this.ball.z, 'rest');
    if (this.town) this.town.rest(this.ball.x, this.ball.z);
    if (this.tooMany()) return;
    this.putBall(false);
    if (this.finds) this.finds.rest(this.ball);
    if (this.wild) this.wild.rest(this.ball);
    this.keep();
    const g = Math.hypot(this.ball.x - this.me.x, this.ball.z - this.me.z);
    if (g < 13 || (f.near && g < 26 && c.surfaceAt(this.ball.x, this.ball.z) === S.GREEN)) return this.address();
    this.walkFrom = performance.now();
    this.found = false;
    this.me.yaw = Math.atan2(f.dir.x, f.dir.z);
    this.toWalk();
    if (this.career.has('eagle') || this.career.orb === 'moon') this.showBall(1e9);
    this.card();
    this.hint('find', 'Check your watch for the yardage. The ball you have to find yourself.', 6500);
  }

  // one less in the bag. Tournaments hand you all the balls you need
  dropOne() {
    const r = this.round;
    if (!r || r.cup) return '';
    if (this.finds) this.finds.r.gone = (this.finds.r.gone || 0) + 1;
    if (this.pup) this.pup.gone(this.sim && this.sim.mode === 'water');
    const was = this.career.stray, t = this.career.loseBall();
    if (was !== this.career.stray) this.repaint();
    return t;
  }
  tooMany() {
    const m = this.hole.par * 2 + 2;
    if (this.strokes < m) return false;
    this.strokes = m;
    this.shout('Pick it up', `${m} is the most you can take here`);
    this.sfx.voice('pickup');
    this.holed(true);
    return true;
  }

  showBall(sec) {
    this.beacon.visible = true;
    this.beaconT = sec;
  }

  holed(up) {
    const r = this.round, q = this.hole, s = this.strokes, f = this.fly;
    if (!up && f && f.at) this.weigh(f.at, { in: true }, f.at.tee);
    r.me.push(s);
    if (s <= q.par - 2) this.hs.g = 1;
    if (q.par > 3 && this.hs.f === null) this.hs.f = 0;
    if (!up && f && !f.putt && s > 1) this.hs.chip = 1;
    (r.st || (r.st = [])).push(this.hs);
    if (!r.tenth) this.career.holeDone(this.course.id, r.i, s);
    if (!up) {
      this.world.ball.visible = false;
      this.shout(scoreName(s, q.par).toLowerCase().replace(/^./, (x) => x.toUpperCase()), r.tenth ? 'Nobody writes it down' : `${toPar(r.me.reduce((a, v, i) => a + v - this.course.holes[i].par, 0))} through ${r.me.length}`, 2800);
      f.path.push([this.course.pin.x, this.course.pin.y, this.course.pin.z]);
      this.brag.holed(s, q.par);
      if (s <= q.par) this.sfx.applause(s < q.par ? 1 : 0.45);
      if (s === 1 || s <= q.par - 2) this.fireworks(this.course.pin.x, this.course.pin.z, s === 1 ? 11 : 6);
      const vk = s === 1 ? 'ace' : ['eagle', 'birdie', 'par', 'bogey', 'double'][clamp(s - q.par, -2, 2) + 2];
      setTimeout(() => this.sfx.voice(vk), 500);
      if (f.putt) {
        const ft = Math.round(toFeet(f.d0));
        this.career.longest('sunk', ft);
        this.tryRecord('putt', ft, false, `${ft} feet`);
      }
    }
    this.after_(s, q.par, !!(f && f.putt) && !up, toFeet((f && f.d0) || 0));
    if (f && f.at && f.at.surf === S.SAND && !up) this.did('sand');
    if (!r.tenth) this.errHole(s, up, f && f.putt, toFeet((f && f.d0) || 0));
    if (!up) this.teeShot({ d: 0, surf: S.GREEN, yds: Math.round(toYards(f.d0)) });
    this.state = 'holed';
    this.holdT = this.doneFor = 0;
    if (s === 1 && !up && !r.tenth) this.aced();
    if (r.tenth) this.crew.P.forEach((p) => p.mate.live && p.done && this.crew.gather(p));
    else if (r.me.length === 9) this.signCard();
    else if (r.claims && r.claims.length) this.settleClaims(r, this.course.id);
    this.pad.show(false);
    $('#club').hidden = true;
    this.action();
    this.card();
    this.puttedOn(this.round.i);
    const J = this.judges && this.judges.score(s, q.par, f && f.putt ? toFeet(f.d0 || 0) : 0, up);
    if (J) r.news.push(J);
    if (this.town) this.town.holedOut(s);
    if (this.crew) this.crew.holedOut(s);
    else this.tally();
  }

  // the scramble team is in the hole, whoever holed it
  teamHoled(n, by) {
    const r = this.round, q = this.hole;
    r.me.push(n);
    (r.st || (r.st = [])).push({ f: null, g: 0, p: 0 });
    this.strokes = n;
    this.world.ball.visible = false;
    this.prev = this.prev || { ...this.me };
    if (this.state === 'drive') this.getOut();
    this.shout(scoreName(n, q.par).toLowerCase().replace(/^./, (x) => x.toUpperCase()), `${by === 'You' ? 'You hole it' : by ? `${by} holes it` : 'Pick it up'}. ${toPar(r.me.reduce((a, v, i) => a + v - this.course.holes[i].par, 0))} through ${r.me.length}`, 2800);
    if (n <= q.par) this.sfx.applause(n < q.par ? 1 : 0.45);
    this.ball = { x: this.course.pin.x, z: this.course.pin.z };
    this.stick.show(false);
    this.state = 'holed';
    this.holdT = this.doneFor = 0;
    this.pad.show(false);
    $('#club').hidden = true;
    this.action();
    this.crew.holedOut(n);
  }

  // everyone is in: settle the hole
  tally() {
    if (this.round.tenth) return this.hatTally();
    const r = this.round, s = this.netOf(r.me, 'me').at(-1), opp = this.crew ? this.crew.opp : r.opp, on = (o) => this.netOf(o.scores, o.seat).at(-1), net = r.dots ? ' net' : '';
    this.doneFor = 0;
    if (r.bet) this.betHole();
    if (r.cup) this.net.mine('cup', { p_code: r.cup, p_do: 'card', p_arg: r.me }, { tries: 5 }).catch(() => {});
    if (r.league) this.leagueCard();
    if (r.mode === 'skins' || r.kind === 'skins') {
      const best = Math.min(s, ...opp.map(on)), who = [s, ...opp.map(on)].filter((x) => x === best).length;
      let t;
      if (who > 1) {
        r.pot += r.stake;
        t = `Tied at ${best}${net}. The skin carries, $${r.pot} next.`;
      } else if (s === best) {
        const v = this.career.earn(r.pot);
        r.net += v;
        r.skins++;
        t = `Your skin. You take $${v}.`;
        this.sfx.cash();
        r.pot = r.stake;
      } else {
        const o = opp.find((x) => on(x) === best), v = Math.min(this.career.g.money, Math.round(r.pot / 2));
        this.career.earn(-v);
        r.net -= v;
        t = `${o.name} makes ${best}${net} and takes $${v} off you.`;
        r.pot = r.stake;
      }
      setTimeout(() => this.say(t, 4500), this.crew ? 200 : 1300);
    }
  }

  // locals find the harder courses harder too
  tough() {
    return { mulligan: 0, coyote: 0.12, harbor: 0.3, quarry: 0.4, lagoon: 0.62, moon: 0.62 }[this.course.id] || 0;
  }

  // someone runs the cart up to the green while you putt out
  fetchCart() {
    const c = this.course, p = this.me, t = this.hole.tee;
    let best = 1e9, at = null;
    for (let a = 0; a < 6.28; a += 0.2) for (const r of [9, 12, 15, 18]) {
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, sf = c.surfaceAt(x, z);
      if ([S.GREEN, S.FRINGE, S.SAND, S.WATER, S.OB, S.TEE].includes(sf) || c.dist(x, z, 1) < 2.5 || c.dist(x, z, 2) < 3.2 || c.dist(x, z, 3) < 3 || c.treesNear(x, z).some((q) => Math.hypot(q.x - x, q.z - z) < 2.4)) continue;
      const s = r + Math.hypot(x - t[0], z - t[1]) * 0.12 - (sf === S.PATH ? 6 : 0);
      if (s < best) [best, at] = [s, [x, z]];
    }
    if (at) this.cart.place(at[0], at[1], Math.atan2(t[0] - at[0], t[1] - at[1]));
  }

  after() {
    const r = this.round;
    if (r.tenth) return this.tenthOver();
    if (this.hornDue() || this.tenthDue()) return;
    if (r.i < 8) {
      this.beginHole(r.i + 1);
      const t = this.hole.tee, K = this.foot ? { x: t[0], z: t[1] } : this.cart, far = !this.foot && Math.hypot(K.x - this.me.x, K.z - this.me.z) > 20;
      if (far) this.fetchCart();
      this.me.yaw = Math.atan2(K.x - this.me.x, K.z - this.me.z);
      this.toWalk();
      this.snap = true;
      this.keep();
      if (far) this.sfx.voice('cartup');
      this.say(`${far ? `${this.words('cartup')} ` : ''}Hole ${this.hole.n} is next, ${this.hole.name}, par ${this.hole.par}.${this.stakeSay(r.i)}${this.dotSay(r.i)}${this.errSay(r.i)}`, 4800 + this.errSay(r.i).length * 30);
      return;
    }
    this.viceDone();
    if (r.kind === 'scramble') return this.teamOver();
    if (this.foot) this.career.workOut(0.3); // all nine of them
    const C = this.career, tot = r.me.reduce((a, b) => a + b, 0), pars = this.course.holes.map((q) => q.par), par = pars.reduce((a, b) => a + b, 0);
    const lines = [...r.news, ...(this.mind ? this.mind.done() : [])], old = this.brokeIt(tot, lines);
    if (old) lines.unshift(old.who === 'You' ? `Course record. You had it at ${old.v} yourself.` : `Course record. ${old.who} had it at ${old.v}.`);
    const nth = C.nines + 1;
    const clean = !r.gimme && !r.redo;
    if (clean && (!C.g.best || tot < C.g.best)) C.g.best = tot;
    const info = courseInfo(this.course.id), post = C.post(info.id, tot, !clean, r.target), hWas = C.handicap;
    C.d.nine = (C.d.nine || 0) + 1;
    const hc = C.sign({ c: info.id, par, me: r.me, st: r.st || [], mode: r.cup ? 'cup' : r.mode, sky: this.sky, redo: r.redo });
    // further down the road, or past somebody on it
    const ups = r.redo ? [] : C.stepUp(), opened = ups.filter((q) => q.course).map((q) => courseInfo(q.course)), passed = hWas === null || hc.now === null ? [] : LADDER.filter((q) => q.i < hWas && q.i >= hc.now);
    if (ups.length && C.due(C.rung + 1)) lines.unshift(`Your handicap is ahead of you. Hold it for one more card and you are a ${STEPS[C.rung + 1].t}.`);
    ups.forEach((q) => lines.unshift(`You are a ${q.t} now. ${q.course ? `${courseInfo(q.course).name} is open.` : q.open}`));
    const shared = together(r);
    if (shared >= 3) lines.push(`${shared} holes with ${r.pal.name === 'Guest' ? 'a guest' : r.pal.name}, $${C.earn(shared * 5 * info.k)}.`);
    if (passed.length) lines.push(`On paper, you are better than ${passed.map((q) => q.name).join(' and ')} now.`);
    const learnt = C.learned(r.use || {}, info.k);
    if (C.has('lucky') && Math.random() < 0.4) {
      const v = Math.round((5 + Math.random() * 20) * info.k);
      C.g.money += v;
      lines.push(`You found $${v} ${pick(['in the cup holder', 'in your shoe', 'behind the ball washer', 'in the seventh cup'])}. Of course you did.`);
    }
    if (nth === 1) lines.unshift('Two more doors are open in the clubhouse: the season and the cart shop.');
    if (nth === 5) lines.unshift("They gave you a locker. Everything you ever kept is in it, and anybody can look.");
    if (nth === 4) lines.unshift('People know your face now. There is a cork board by the first tee, and a page for favors in the clubhouse.');
    if (nth === 3) lines.unshift(this.net.me ? 'Crews are open in the clubhouse.' : 'Two more doors are open in the clubhouse: crews and tournaments.');
    if (r.gimme || r.redo) lines.push(`You ${r.gimme ? 'picked one up' : r.mull ? 'used your mulligan' : 'took a breakfast ball'}, so this round stays off the record board.`);
    let text = `${tot === par ? 'Even par' : toPar(tot - par)} at ${info.name}.`, head = `You shot ${tot}`;
    if (r.mode === 'skins') text = `${r.skins} skin${r.skins === 1 ? '' : 's'}. You ${r.net >= 0 ? 'won' : 'lost'} $${Math.abs(r.net)}.`;
    if (r.mode === 'open') {
      r.opp = fieldOf(info.id).map((p) => ({ name: p.name, scores: pars.map((x) => localScore(x, p.skill + 0.12 - this.tough())) }));
      const s = r.opp.map((o) => o.scores.reduce((a, b) => a + b, 0)), pos = 1 + s.filter((x) => x < tot).length, prize = ([600, 300, 150][pos - 1] || 0) * info.k;
      const v = prize ? C.earn(prize) : 0;
      if (pos === 1) C.g.titles = (C.g.titles || 0) + 1;
      head = pos === 1 ? 'City champion' : `You finished ${['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th'][pos]}`;
      text = v ? `${tot} strokes. The city owes you $${v}.` : `${tot} strokes. No check this time.`;
    }
    if (C.bonus > 1) lines.push(`${this.sky.r ? (this.sky.n ? 'A wet night' : 'The rain') : 'Playing at night'} paid ${Math.round((C.bonus - 1) * 100)}% more.`);
    // and then there is the rest of the day
    // the regulars you played with have seen the notice too, and so has work
    if (C.muni.ch === 1) {
      const L = C.life, got = [...(this.crew && this.crew.P && r.mode !== 'live' ? this.crew.P.map((p) => [p.w.id, p.w.name]) : []), L && L.job && pick(MATES.filter((q) => !C.muni.sig[q[0]]))].filter(Boolean).map((q) => C.signs(...q)).filter(Boolean);
      got.forEach((q) => lines.push(q.t));
      if (got.some((q) => q.done)) this.fixUp();
    }
    if (['casual', 'skins', 'match', 'open'].includes(r.mode)) C.home_().forEach(([t, v]) => lines.push(v ? `${t}, $${v}.` : /[.?!]$/.test(t) ? t : `${t}.`));
    this.dropRound();
    if (this.ahead) this.ahead.dispose();
    if (this.penny) this.penny.dispose();
    if (this.host) this.host.dispose();
    if (this.alive) this.alive.dispose();
    if (this.town) this.town.dispose();
    const kept = this.finds ? this.finds.sum() : [];
    kept.forEach(([t]) => lines.push(t));
    if (this.errand) this.errand.dispose();
    if (this.story) this.story.dispose();
    if (this.finds) this.finds.dispose();
    if (this.temper) this.temper.dispose();
    if (this.wild) this.wild.dispose();
    if (this.rogue) this.rogue.dispose();
    if (this.mower) this.mower.dispose();
    this.mower = null;
    if (this.stake) this.stake.dispose();
    this.stake = null;
    this.errand = this.rogue = this.wild = this.temper = this.mind = this.ahead = this.penny = this.host = this.alive = this.town = this.story = this.finds = null;
    this.state = 'card';
    this.hud(false);
    this.sfx.setScene('menu');
    let opp = this.crew ? this.crew.opp : r.opp;
    if (r.mode === 'live') {
      const f = this.crew.finish(r, info.k, (v) => C.earn(v));
      [head, text] = [f.head, f.text];
      if (f.win) this.sfx.win();
    }
    const kept_ = this.keepTape(tot);
    this.tellCuts();
    if (r.league) {
      C.d.league = { ...(C.d.league || {}), in: r.league, done: r.league };
      C.save();
      lines.unshift('Your league night card is in. The envelopes go out once the last one is.');
    }
    if (r.gh) {
      const f = this.crew.finish(r, info.k, (v) => C.earn(v));
      [head, text] = [f.head, f.text];
      lines.unshift(...f.lines);
      if (f.win) this.sfx.win();
      if (!r.gh.own && this.net.me) this.net.mine('ghost', { p_do: 'ran', p_name: r.gh.name, p_course: info.id, p_kind: f.how, p_v: tot, p_was: r.gh.tot }, { tries: 4 }).catch(() => {});
    }
    if (r.cup) {
      delete C.d.cups[r.cup];
      C.save();
    }
    if (r.mode === 'match') {
      const w = this.crew.P[0].w, L = C.g.locals || (C.g.locals = {}), rec = L[w.id] || (L[w.id] = { w: 0, l: 0 }), B = this.settleBets(tot), given = !!r.dots && r.dots.me.some(Boolean);
      [head, text] = [B.head, B.text];
      lines.push(...B.lines);
      this.did('match');
      if (B.win > 0) this.did('win', 1, w.id);
      // wins from before there were strokes were all straight up
      if (rec.s === undefined) rec.s = rec.w;
      if (B.win > 0) {
        rec.w++;
        const trick = rec.w === 3 && Object.keys(TAUGHT).find((k) => TAUGHT[k] === w.id);
        if (trick) lines.unshift(`Three times now. ${w.name} shows you \u201c${MOVES[trick].t}\u201d. It is with your moves.`);
        if (!given) rec.s++;
        if (localsOf(info.id).every((q) => L[q.id] && (L[q.id].s ?? L[q.id].w)) && !L[`crown_${info.id}`]) {
          L[`crown_${info.id}`] = 1;
          C.award(info.id);
          lines.unshift(`You have beaten everybody at ${info.name} straight up. The regulars pass the hat, $${C.earn(CROWN * info.k)}, and hand you the champion polo.`);
        }
        this.sfx.win();
      } else if (B.win < 0) rec.l++;
      this.betWon = B.win;
      const vote = r.boss && C.settled(B.win);
      if (vote) lines.unshift(vote), this.fixUp();
      C.save();
    }
    if (r.mode === 'open' && head === 'City champion') {
      this.sfx.win();
      this.sfx.voice('champ');
    } else if (opened.length) this.sfx.win();
    this.errNine(tot);
    lines.push(...this.errandLeft());
    const owed = C.settleTab();
    if (owed) lines.push(`You settle up with the drink cart, $${owed}.${C.tab ? ` $${C.tab} to go.` : ''}`);
    this.freshMarkers().forEach((k) => lines.push(`Something for your pocket: ${MARKERS[k].t[0].toLowerCase()}${MARKERS[k].t.slice(1)}. It is with your ball markers.`));
    this.lockerSync();
    C.bonus = 1;
    const up = C.gain(this.earned(r, tot, pars, post, head), this.course.id);
    if (up.open.some((q) => q[0] === 'gold')) this.repaint();
    this.brag.clear();
    this.menus.results({ cost: r.cost, learnt, steps: r.steps, walk: r.walk, hc, up, head, text, me: r.me, opp: opp.map((q) => ({ name: q.short || short(q.name), scores: [...q.scores], dots: r.dots && r.dots[q.seat] })), dots: r.dots && r.dots.me, pars, lines, post, tot, cup: r.cup, ghost: kept_, gh: r.gh, live: r.mode === 'live', mode: r.mode, st: r.st || [], rec: old || C.board.low, took: !!old, id: info.id, brag: head === 'City champion' ? head : old ? 'Course record' : '' });
    const beat = r.mode === 'match' && this.betWon ? this.crew.P[0] : null, lag = beat ? this.sfx.local(beat.w.id, this.betWon < 0 ? 'win' : 'lose', 1, 0.7) * 1000 + 900 : 0;
    if (!old && post.passed.length) {
      this.sfx.applause(0.7);
      setTimeout(() => this.sfx.voice('climb'), lag);
    }
    if (post.pay) setTimeout(() => this.sfx.cash(), 900);
    const word = kept.find((q) => q[1]);
    if (word && !old && !lag) setTimeout(() => this.sfx.speak('start', word[1]), 700);
    if (old) {
      this.fireworks(this.lobbyAt[0], this.lobbyAt[1], 8);
      this.sfx.applause(1);
      setTimeout(() => this.sfx.voice('record'), lag);
    }
  }

  // what the round taught your golfer
  earned(r, tot, pars, post, head) {
    const k = courseInfo(this.course.id).k, L = [['Finished nine', Math.round(60 * (1 + (k - 1) * 0.25))]], n = (f) => r.me.filter((s, i) => f(s, pars[i])).length, add = (t, c, x) => c && L.push([c > 1 ? `${c} ${t}s` : `${t[0].toUpperCase()}${t.slice(1)}`, c * x]);
    add('birdie', n((s, p) => s === p - 1 && s > 1), 12);
    add('eagle', n((s, p) => s <= p - 2 && s > 1), 40);
    add('hole in one', n((s) => s === 1), 100);
    add('record', r.recs || 0, 60);
    if (post.was !== null && tot < post.was) L.push(['Your best here', 30]);
    if (/^You beat /.test(head) && !(r.gh && r.gh.own)) L.push([r.gh ? 'Beat a ghost' : 'Beat a local', 40]);
    if (head === 'City champion') L.push(['Won the Open', 80]);
    if (together(r) >= 3) L.push(['Good company', 20]);
    return L;
  }

  // a team score is not yours alone, so it stays off the board
  teamOver() {
    this.career.d.nine = (this.career.d.nine || 0) + 1;
    const r = this.round, info = courseInfo(this.course.id), f = this.crew.finish(r, info.k, (v) => this.career.earn(v)), pars = this.course.holes.map((q) => q.par);
    this.state = 'card';
    this.hud(false);
    this.sfx.setScene('menu');
    if (f.win) this.sfx.win();
    this.career.bonus = 1;
    this.brag.clear();
    this.menus.teamCard({ ...f, up: this.career.gain([['Finished nine', 40]], this.course.id), me: r.me, pars, who: ['You', ...this.crew.F.map((p) => p.name)] });
  }

  // ---------- range ----------
  toRange() {
    this.menus.clear();
    this.mode = 'range';
    this.round = null;
    this.sfx.setScene('play');
    this.newDay();
    this.wind.mph = 0;
    this.world.windMph = 1;
    const t = this.course.data.range.tee;
    this.ball = { x: t[0], z: t[1] };
    this.held = null;
    this.cart.place(t[0] - 3.2, t[1] + 4.5, 0.5);
    this.hud(true);
    if (!LITE) this.picker = new Picker(this);
    this.rangeClub = this.rangeClub ?? 6;
    this.lastCarry = null;
    this.putBall(true);
    this.address();
    this.talk('range', 4500);
    this.teach();
  }
  rangeShot() {
    this.did('range');
    const s = this.sim, f = s.firstLand || s, y = toYards(Math.hypot(f.x - this.prev.x, f.z - this.prev.z));
    this.lastCarry = Math.round(y);
    if (this.rang === this.shot) {
      // the cart was in the way of that one, so it says nothing about the club
    } else if (this.fullSwing) {
      // a short or long pull is scaled back to what a clean full swing would have carried
      const id = this.club.id + BOOK[this.shape], b = this.career.logRange(id, y / clamp(this.sw.top, 0.9, 1.12)), k = this.shape === 'normal' ? '' : `${SHAPES[this.shape].t}, `;
      this.say(b.length < 3 ? `${k}${k ? this.club.name.toLowerCase() : this.clubName(this.ci)}, ${Math.round(y)}. Hit ${3 - b.length} more to trust it.` : `Book says ${this.career.yardage(id)}${k ? ` for a ${this.shape}` : ''}.`);
    } else {
      const q = this.shape === 'normal' && WEDGES.includes(this.club.id) && PARTS.find((p) => this.sw.top >= p.from && this.sw.top <= 0.9);
      if (q) {
        // you never stop exactly on the mark, so work out what that swing would have been if you had
        const go = (top) => { const e = simulate(this.course, this.prev, this.launch(top, 0, null), { x: 0, z: 0 }, { cup: false, every: 90 }).land; return Math.hypot(e.x - this.prev.x, e.z - this.prev.z) || 1; }, k = this.club.name.toLowerCase();
        const b = this.career.logRange(this.club.id + q.k, (y * go(q.at)) / go(this.sw.top));
        this.say(b.length < 3 ? `${q.n} ${k}, ${Math.round(y)}. Hit ${3 - b.length} more to put it in the book.` : `Book says ${this.career.yardage(this.club.id + q.k)} for a ${q.n.toLowerCase()} ${k}.`);
      } else this.say(`${Math.round(y)} yards. ${WEDGES.includes(this.club.id) ? 'Pull to a mark for a half or a three-quarter.' : 'Only full swings go in the book.'}`);
    }
    this.ball = { ...this.prev };
    this.strokes = 0;
    this.putBall(true);
    this.address();
  }
  leaveRange() {
    this.mode = null;
    this.menus.home();
  }

  // ---------- watch ----------
  // it stays down until you look at it
  glance() {
    this.upT = 5;
    if (this.round) {
      this.hint('nums', 'Big number is the middle of the green. Back edge on top, front edge below. The arrow is the wind.', 6000);
      if (this.career.d.hints.nums && !this.career.d.hints.face) {
        this.career.d.hints.face = 1;
        this.upT = 8;
        this.talk('face', 5000);
      }
    }
    this.sfx.tick();
  }
  lowerWatch() {
    this.upT = 0;
    $('#face').hidden = true;
    $('#face').replaceChildren();
  }
  raiseWatch() {
    if (this.ring) return this.pickUp();
    if (this.mode === 'range' || !this.round || !['aim', 'walk', 'drive'].includes(this.state)) return;
    const f = $('#face'), p = this.spot(), g = this.career.g, cv = h('canvas', { width: 640, height: 640 }), near = Math.hypot(p.x - this.hole.green[0], p.z - this.hole.green[1]) < 45, green = near && g.gear.watch === 2;
    this.watch.drawBig(cv, this.hole, p, { green, wind: this.moon ? null : { mph: Math.round(this.blow().mph), a: this.blow().a } });
    const close = () => this.lowerWatch(), b = (t, fn) => h('button', { class: 'btn', onclick: () => { close(); fn && fn(); } }, t), look = this.teed && this.state !== 'aim';
    const row = h('div', { class: 'row' });
    if (look && this.known()) row.append(b('Ride to the ball', () => this.jump(this.ball)));
    else if (look) row.append(h('button', { class: 'btn', disabled: g.money < 5, onclick: () => { close(); g.money -= 5; this.found = true; this.career.save(); this.showBall(9); this.talk('tip', 3000); this.sfx.cash(); } }, 'Tip the marshal $5 to spot it'), b('Lost ball, take a stroke', () => { this.strokes++; this.round.lost = (this.round.lost || 0) + 1; this.card(); if (!this.tooMany()) this.jump(this.ball); }));
    if (this.redo()) row.append(b('Use your mulligan', () => this.mulligan()));
    if (this.state === 'aim' && this.strokes > 0 && this.club.head !== 'putter' && !(this.crew && this.crew.scr)) row.append(b('Take a drop', () => this.unplayable()));
    if (!this.teed) row.append(b('Ride to the next tee', () => this.jump({ x: this.hole.cart[0], z: this.hole.cart[1] }, true)));
    let sure = false;
    row.append(h('button', { class: 'btn', onclick: (e) => { if (!sure) { sure = true; e.currentTarget.textContent = 'Quit for real?'; return; } close(); this.mode = null; if (this.round.mode !== 'live') this.dropRound(); this.menus.home(); } }, 'Quit round'), b('Lower the watch'));
    f.replaceChildren(cv, h('div', { class: 'side' }, this.hearsay(), row));
    f.hidden = false;
    cv.onclick = close;
  }
  // under the map: what you have done here before, and whatever the regulars have let you in on
  hearsay() {
    const C = this.career, c = this.course, id = c.id, i = this.round.i, m = C.holeOf(id, i), out = [], n = this.round.steps || 0;
    if (n) out.push(h('p', { class: 'mem' }, h('b', {}, n.toLocaleString('en-US')), ` ${n === 1 ? 'step' : 'steps'}, ${miles(this.round.walk)} today`));
    out.push(h('p', { class: 'mem' }, ...(m ? [h('b', {}, String(m.best)), ' best', h('b', {}, m.avg.toFixed(1)), ` average, played ${m.n === 1 ? 'once' : m.n === 2 ? 'twice' : `${m.n} times`}`] : ['Your first time on this hole'])));
    if (C.opened(`pins_${id}`)) {
      const cv = h('canvas', { width: 200, height: 200 }), s = drawPin(cv, c, this.hole, c.pin);
      out.push(h('div', { class: 'pin' }, cv, h('div', {}, h('b', {}, `${s.front} yards on`), h('span', {}, `${s.back} behind it, ${s.left} to the left, ${s.right} to the right`))));
    }
    if (C.opened(`notes_${id}`)) out.push(h('p', {}, notes(c, i).join(' ')));
    const t = C.opened(`tips_${id}`) && tipOf(id, i), w = t && localsOf(id).find((q) => q.id === t[0]);
    if (w) out.push(h('p', { class: 'tip' }, h('b', {}, `${short(w.name)}: `), t[1]));
    const B = this.betSheet();
    if (B.length) out.unshift(h('div', { class: 'bets' }, B.map(([t, v]) => h('p', {}, h('b', {}, t), v))));
    return h('div', { class: 'hear' }, out);
  }
  // the ball from Mulligan comes with one of these a round
  redo() {
    const r = this.round;
    return this.career.orb === 'mulligan' && !r.league && ['casual', 'skins', 'match', 'open'].includes(r.mode) && !r.mull && this.strokes > 0 && this.state === 'walk' && !!this.prev && !!this.teed && (this.prevN ?? 99) < this.strokes;
  }
  mulligan() {
    this.round.redo = this.round.mull = 1;
    this.strokes = this.prevN;
    this.ball = { ...this.prev };
    this.brag.clear();
    this.say('That one never happened. This round is off the record board.', 3400);
    this.sfx.applause(0.3);
    this.putBall(!this.strokes);
    this.jump(this.ball);
    this.held = this.ci;
    this.address();
  }
  // you can ride straight to a ball you have laid eyes on
  known() {
    const p = this.spot();
    if (this.ball && (this.career.has('eagle') || this.career.orb === 'moon' || Math.hypot(this.ball.x - p.x, this.ball.z - p.z) < 30)) this.found = true;
    return !!this.found;
  }
  jump(p, tee) {
    const c = this.course, h0 = this.hole;
    let x = p.x, z = p.z, best = 1e9;
    if (!tee) {
      // nearest open spot beside the ball for the cart
      for (let a = 0; a < 6.28; a += 0.4) for (const r of [6, 9, 13]) {
        const u = p.x + Math.cos(a) * r, v = p.z + Math.sin(a) * r, sf = c.surfaceAt(u, v);
        if ([S.GREEN, S.SAND, S.WATER, S.OB, S.TEE, S.FRINGE].includes(sf) || c.dist(u, v, 2) < 3.2 || c.dist(u, v, 3) < 3 || c.treesNear(u, v).some((t) => Math.hypot(t.x - u, t.z - v) < 2.2)) continue;
        const s = r + Math.hypot(u - h0.tee[0], v - h0.tee[1]) * 0.05;
        if (s < best) [best, x, z] = [s, u, v];
      }
    }
    this.cart.place(x, z, Math.atan2((tee ? h0.tee[0] : p.x) - x, (tee ? h0.tee[1] : p.z) - z));
    this.getOut();
    if (!tee) this.me.yaw = Math.atan2(p.x - this.me.x, p.z - this.me.z);
    this.camYaw = this.me.yaw;
    this.stand();
    this.snap = true;
  }
  spot() {
    return this.state === 'drive' ? { x: this.cart.x, z: this.cart.z } : ['aim', 'back', 'down', 'fly', 'done'].includes(this.state) && this.ball ? this.ball : this.me;
  }
  drawWatch() {
    if (this.ring) return this.drawCall(this.watch.cv);
    if (this.mode === 'range') return this.watch.draw(this.watch.cv, { range: true, last: this.lastCarry });
    if (!this.round) return;
    const p = this.spot(), n = this.watch.numbers(this.hole, p.x, p.z), r = this.round, g = this.career.g, t = r.me.reduce((a, s, i) => a + s - this.course.holes[i].par, 0);
    // wind against the way you are playing: your aim over the ball, otherwise straight at the green
    const to = ['aim', 'back', 'down', 'fly', 'done'].includes(this.state) ? this.aim : Math.atan2(this.hole.green[0] - p.x, -(this.hole.green[1] - p.z)), air = this.blow(), wd = this.moon ? null : { mph: Math.round(air.mph), r: Math.round((wrap(air.a - to) * 57.2958) / 5) * 5 };
    this.watch.draw(this.watch.cv, { wind: wd, n: this.hole.n, par: this.hole.par, f: n.f, m: n.m, b: n.b, plays: g.gear.watch > 0 ? n.plays : null, score: r.me.length ? toPar(t) : 'E', shot: this.state === 'holed' ? this.strokes : this.strokes + 1, vs: r.bet ? this.betLine() : this.crew ? this.crew.line() : `${(r.steps || 0).toLocaleString('en-US')} ${r.steps === 1 ? 'STEP' : 'STEPS'}`, pot: r.mode === 'skins' || r.kind === 'skins' ? r.pot : 0 });
  }

  // the line a putt will take at a good pace, for Green Readers only
  readLine() {
    this.lineDirty = false;
    const show = this.club.head === 'putter' && this.mode !== 'range' && (this.career.has('reader') || (this.career.now && this.career.now.vice && this.career.now.vice.line) || (this.mode === 'green' && this.drill.line));
    this.line.visible = show;
    if (!show) return;
    const c = this.course, b = this.ball, run = (p, every) => simulate(c, b, makeLaunch({ club: this.club, power: p, heading: this.aim, puttRange: this.puttMax() }), { x: 0, z: 0 }, { cup: false, every });
    let lo = 0.004, hi = 1.2;
    for (let i = 0; i < 11; i++) {
      const m = (lo + hi) / 2, r = run(m, 60);
      if (Math.hypot(r.rest.x - b.x, r.rest.z - b.z) < this.toPin + 0.35) lo = m;
      else hi = m;
    }
    const P = run(lo, 3).pts, A = this.line.geometry.attributes.position.array;
    let n = 0, acc = 0;
    for (let i = 3; i < P.length && n < 240; i += 3) {
      acc += Math.hypot(P[i] - P[i - 3], P[i + 2] - P[i - 1]);
      if (acc > 0.14) {
        acc = 0;
        A.set([P[i], c.heightAt(P[i], P[i + 2]) + 0.014, P[i + 2]], n * 3);
        n++;
      }
    }
    this.line.geometry.attributes.position.needsUpdate = true;
    this.line.geometry.setDrawRange(0, n);
  }

  // ---------- frame ----------
  tick() {
    if (this.busy) return;
    const now = performance.now(), raw = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(raw, 0.05);
    this.frame(dt);
    // hold the frame rate by trading resolution first, then extras
    if (raw < 0.25) this.ms = lerp(this.ms, raw * 1000, 0.04);
    this.slow = this.ms > 24 ? (this.slow || 0) + 1 : 0;
    if (this.slow > 70 && !this.noAdapt) {
      this.slow = 0;
      this.ms = 16;
      if (this.scale > 1) {
        this.scale = Math.max(1, this.scale - 0.25);
        this.resize();
      } else this.world.quality = Math.max(0.35, this.world.quality - 0.35);
    }
  }

  frame(dt) {
    // in front of a locker, the course can wait
    if (this.nook) return this.nook.frame(dt);
    const m = this.man, sw = this.sw, st = this.state, golf = this.pose === 'golf';
    this.t = (this.t || 0) + dt;
    const looking = this.upT > 0 && !$('#hud').hidden && ['aim', 'walk', 'drive'].includes(st), tossing = golf && st === 'aim' && this.toss.on && this.toss.t < 2.1, stood = golf && st === 'aim' && (looking || tossing);
    // ease between poses rather than snapping
    const acts = this.acting(dt), star = !!acts && !!acts.at && st === 'holed';
    if (star !== this.starry) document.body.classList.toggle('show', (this.starry = star));
    const pk = this.pose + (acts ? `m${acts.id}` : '') + (tossing ? 't' : stood ? 'w' : '') + (st === 'back' ? '' : '');
    if (pk !== this.posed) {
      if (this.posed && this.state !== 'create' && !this.snap) m.fade(golf && st === 'back' ? 0.12 : 0.32);
      this.posed = pk;
    }
    m.tick(dt, looking);
    if (acts) {
      this.actStep(dt);
      if (golf && st === 'aim') {
        this.padBall();
        if (this.lineDirty) this.readLine();
        if (this.auto && this.auto.go) this.mv = null;
      }
    } else if (golf) {
      if (stood) {
        this.placeAddress();
        if (tossing) m.toss(this.toss.arm, this.toss.open);
        else m.idle(this.t);
        if (this.lineDirty) this.readLine();
      } else if (st === 'aim') {
        sw.pull = damp(sw.pull, 0, 12, dt);
        if (this.lie === S.TEE || this.lie === S.GREEN || this.mode) setBall(this.world.ball, this.aim);
        this.padBall();
        this.placeAddress();
        m.swing('back', sw.pull + (0.5 + 0.5 * Math.sin(this.t * 1.5)) * 0.008);
        if (this.lineDirty) this.readLine();
        if (this.auto && this.auto.go) {
          this.auto.go = false;
          this.down(this.auto.power);
        }
      } else if (st === 'back') {
        sw.pull = damp(sw.pull, this.pad.pull, 22, dt);
        m.swing('back', Math.min(sw.pull, 1.0));
      } else if (st === 'down') {
        sw.t += dt;
        const putt = this.club.head === 'putter', T = putt ? 0.34 : 0.27, u = clamp(Math.max(sw.t / 0.46, Math.min(this.auto ? 1 : this.pad.prog, sw.t / T)), 0, 1);
        m.swing('down', Math.pow(u, putt ? 1 : 1.25), clamp(sw.top, 0.05, 1));
        if (u >= 1) this.impact();
      } else if (['fly', 'done', 'holed'].includes(st)) {
        const putt = this.fly.putt;
        sw.thru = Math.min(1, sw.thru + dt / (putt ? 0.55 : 0.85));
        m.swing('thru', easeOutCubic(sw.thru), sw.F);
      }
      if (stood) this.lean();
      else this.placeClub();
    } else if (this.pose === 'walk') {
      m.toting = this.held !== null;
      m.walk(this.phase, this.vel);
      m.toting = 0;
      // something just landed next to you
      if (this.flinch > 0) {
        this.flinch -= dt;
        m.kneel(Math.sin((clamp(this.flinch, 0, 0.75) / 0.75) * Math.PI) * 0.55);
      }
      this.carry();
    } else if (this.pose === 'fix') this.fixStep(dt);
    else if (this.pose === 'drive') {
      m.drive(this.cart.steer * m.side);
      this.clubMesh.visible = false;
    }
    else if (this.demoT > 0) this.demoStep(dt);
    else m.idle(this.t);

    if (st !== 'walk') this.breathe(dt);
    if (st === 'walk') this.walkStep(dt);
    else if (st === 'drive') {
      const s = this.governor(this.stick.read()), v = this.cart.v;
      if (this.stuck_) [s.x, s.y] = [0, Math.abs(v) > 0.4 ? -Math.sign(v) : 0]; // the marshal would like a word
      if (this.hop) [s.x, s.y] = [s.x * 0.5, v > 0 ? -1 : 1]; // E at speed: brake first
      const hit = this.cart.update(dt, Math.abs(s.y) < 0.1 && Math.abs(s.x) > 0.3 ? 0.25 : s.y, s.x);
      if (hit > 1.2) this.sfx.bump(hit / 6);
      this.skidStep();
      if (this.hop && Math.abs(this.cart.v) < 1.3) {
        this.hop = false;
        this.getOut(true);
      } else this.sfx.motor(this.cart.v, true, this.cart.surface === S.PATH ? 0.5 : 1);
    } else if (st === 'create' || st === 'menu' || st === 'title') this.stand();
    if (st !== 'drive') this.cart.skin.tick(dt, 0, 0, 0);
    this.gasBar();
    $('#horn').hidden = $('#radio').hidden = st !== 'drive';
    if (this.radio.on) this.radio.frame(st === 'drive', Math.hypot(this.me.x - this.cart.x, this.me.z - this.cart.z), this.cart.skin.on.sub);
    if (st === 'fly') this.flight(dt);
    else if (st === 'done') {
      if (!this.asking) this.doneT += dt;
      if (!this.asking && this.doneT > (this.sim.mode === 'holed' ? 0.5 : this.mode === 'range' ? 0.7 : 1.1)) this.settle();
    } else if (st === 'holed') {
      this.holdT += dt;
      const W = this.crew, ok = !W || W.ready();
      if (ok) this.doneFor += dt;
      const go = !ok && this.holdT > 2.4 ? W.wait() : null;
      if ($('#act').hidden === !!go) this.action(go, () => W.rush());
      if (this.holdT > 3.6 && ok && !this.mv && !(this.judges && this.judges.busy && this.holdT < 12) && !((this.handing || (W && this.sfx.talking)) && this.holdT < 9) && this.doneFor > (this.round.mode === 'skins' || this.round.kind === 'skins' ? 3.8 : W ? 2 : 0)) this.after();
    }
    // flag comes out for short putts
    if (this.round) this.world.pinFlags[this.round.i].visible = !(golf && this.club.head === 'putter' && this.toPin < 9);
    this.markStep(dt);
    this.flingStep(dt);
    this.tenthStep(dt);
    this.viceStep(dt);
    this.hourStep(dt);
    if (this.judges) this.judges.tick(dt);
    if (this.afar) this.afar.tick(dt);
    if (this.lot) this.lot.tick(dt);
    if (this.duty) this.dutyStep(dt);
    if (this.crew) this.crew.tick(dt);
    if (this.ahead) this.ahead.tick(dt);
    if (this.town) this.town.tick(dt);
    if (this.story) this.story.tick(dt);
    if (this.errand) this.errand.tick(dt);
    this.errandStep();
    if (this.finds) this.finds.tick(dt);
    if (this.temper) this.temper.tick(dt);
    if (this.mind) this.mind.tick(dt);
    if (this.wild) this.wild.tick(dt);
    if (this.rogue) this.rogue.tick(dt);
    if (this.mower) this.mower.tick(dt);
    this.dogStep(dt);
    if (this.picker) this.picker.tick(dt);
    this.feltStep();
    this.eggStep(dt);
    this.stakeStep(dt);
    if (this.penny) this.penny.tick(dt);
    if (this.host) this.host.tick(dt);
    if (this.alive) this.alive.tick(dt);
    if (this.works) this.works.step(dt, this.cam);
    if (this.toss.on || this.toss.mesh.parent) this.toss.step(dt, m.B.hand_l.getWorldPosition(this.handAt || (this.handAt = V())));
    this.phoneStep(dt);
    this.prompts();
    if (this.board && this.t > this.board.at && this.t > (this.sayEnd || 0) + 0.35 && ['walk', 'aim', 'drive'].includes(st) && !this.hints.some((q) => q.k === 'bag')) {
      if (!this.career.d.hints.number) this.sfx.voice('number');
      this.career.d.hints.number = 1;
      this.say(this.board.t, 5200);
      this.board = null;
    }
    this.nextHint();
    this.upT = Math.max(0, (this.upT || 0) - dt);
    $('#hud').classList.toggle('up', this.upT > 0);
    if (!$('#hud').hidden && this.upT > 0) this.drawWatch();
    if (this.beacon.visible && this.ball) {
      this.beaconT -= dt;
      this.beacon.position.set(this.ball.x, this.course.heightAt(this.ball.x, this.ball.z) + 1.9 + Math.sin(this.t * 4) * 0.12, this.ball.z);
      this.beacon.scale.setScalar(clamp(this.cam.position.distanceTo(this.beacon.position) / 14, 1, 7));
      if (this.beaconT < 0) this.beacon.visible = false;
    }
    this.camera(dt);
    this.airs();
    this.betStep(dt);
    this.nerveStep(dt);
    if (!$('#hud').hidden) this.tags();
    // parked right behind the ball, the cart would be all you could see
    if (golf) {
      const K = this.cart, b = this.ball || this.me, cx = this.cp.x - b.x, cz = this.cp.z - b.z, L = Math.hypot(cx, cz) || 1, w = clamp(((K.x - b.x) * cx + (K.z - b.z) * cz) / L, 0.8, L + 0.9);
      K.g.visible = Math.hypot(b.x + (cx / L) * w - K.x, b.z + (cz / L) * w - K.z) > 1.5;
    } else if (st !== 'garage') this.cart.g.visible = true;
    this.bagStep();
    // the ball is its true size; past a few dozen paces you will not see it
    const B = this.world.ball, bd = B.position.distanceTo(this.cam.position), flying = st === 'fly' || st === 'done';
    this.world.minBall = flying ? 2.6 : st === 'walk' || st === 'drive' ? clamp(1.5 - bd / 45, 0, 1.2) : 1;
    const f = this.focus || (this.focus = V());
    if (st === 'fly' && this.fly.near) f.set(this.sim.x, this.sim.y, this.sim.z);
    else m.root.getWorldPosition(f);
    const face = st === 'create' && ['Face', 'Hair', 'Hat'].includes(this.pvTab);
    this.world.dir.shadow.radius = face ? 1.3 : 2.5;
    if (st === 'garage') f.set(this.cart.x, this.cart.y, this.cart.z);
    this.world.shadowBox(face ? 1.5 : st === 'garage' ? 4.2 : this.pose === 'drive' || st === 'walk' || st === 'menu' || st === 'title' ? 6.5 : 3.4);
    sunShade.value = damp(sunShade.value, this.course.sunAt(f.x, f.y + 1, f.z, this.world.sun), 8, dt || 1);
    this.trace(dt);
    this.world.headlights(this.cart, this.foot ? 0 : this.pose === 'drive' || st === 'garage' ? 1 : 0.6);
    if (this.sky.r && dt && st !== 'title') {
      // a storm that stays on the far side of town
      this.boom = (this.boom ?? 14) - dt;
      if (this.boom < 0) {
        this.boom = 28 + Math.random() * 50;
        if (!CALM) this.world.flash = 0.5 + Math.random() * 0.5;
        setTimeout(() => this.sky.r && this.sfx.thunder(), 1800 + Math.random() * 2200);
      }
    }
    this.world.render(dt, this.cam, f);
  }

  // the line you earned. Hangs a moment after the ball stops, then goes
  trace(dt) {
    const f = this.fly, g = this.career.g, k = g && g.tracer, on = f && !f.putt && k && k !== 'off' && this.career.opened(k) && ['fly', 'done', 'holed'].includes(this.state);
    if (!on) return this.trail.hide();
    if (this.state === 'fly' && this.sim.mode === 'air') f.end = [this.sim.x, this.sim.y, this.sim.z, f.path.length];
    if (!f.end) return this.trail.hide();
    if (this.sim.mode !== 'air' || this.state !== 'fly') f.old = (f.old || 0) + dt;
    this.trail.draw(k, f.path.slice(0, f.end[3]), f.end, this.cam, clamp(1.4 - (f.old || 0) / 1.6, 0, 1));
  }

  flight(dt) {
    const s = this.sim, f = this.fly;
    f.t += dt;
    s.advance(dt);
    if (this.moon && !f.near && !f.hang && f.t > 4.2 && s.mode === 'air' && this.mode !== 'range') {
      f.hang = true;
      if (Math.random() < 0.45) this.talk('going');
    }
    this.world.ball.position.set(s.x, s.y, s.z);
    if (f.putt) {
      const p = this.course.pin, d = Math.hypot(s.x - p.x, s.z - p.z);
      if (!f.close || d < f.close.d) f.close = { d, x: s.x, z: s.z };
    }
    // remember the flight, more closely near the start
    if (f.t - (f.pt || 0) > (f.t < 1 ? 0.03 : 0.09) && f.path.length < 500) {
      f.pt = f.t;
      f.path.push([s.x, s.y, s.z]);
    }
    turnBall(this.world.ball, s, dt);
    const land = this.mode === 'range' && s.firstLand && !f.putt;
    if ((s.mode !== 'air' || land) && $('#spin').classList.contains('on')) {
      $('#spin').classList.remove('on');
      this.world.spinAt = null;
    }
    if ((s.mode !== 'air' && s.mode !== 'roll') || land) {
      this.fullSwing = this.sw.top > 0.9;
      this.state = 'done';
      this.doneT = 0;
    }
  }

  camera(dt) {
    const c = this.course, cam = this.cam, st = this.state, pos = (this.cp = this.cp || V()), look = (this.cl = this.cl || V()), T = this.tall;
    let fov = 50, k = 6, kl = 9;
    const dir = (a) => [Math.sin(a), -Math.cos(a)];
    if (['title', 'menu', 'create', 'card'].includes(st)) {
      const m = this.me, y = c.heightAt(m.x, m.z), face = st === 'create' && ['Face', 'Hair', 'Hat'].includes(this.pvTab), feet = st === 'create' && this.pvTab === 'Shoes', a = this.lobbyAt[2] + (face ? 0.32 : 0.5) + (st === 'create' ? 0 : Math.sin(this.t * 0.08) * 0.16), wide = innerWidth >= 720 && innerWidth >= innerHeight, T = wide ? 0 : 1, r = face ? (this.pvTab === 'Face' ? 1.12 : 1.4) : feet ? 2.5 : lerp(4.0, st === 'create' ? 5.3 : 4.3, T), hy = (this.man.look.height || 1) * 1.62;
      const at = face ? hy - 0.02 : feet ? lerp(0.4, -0.05, T) : lerp(0.95, st === 'create' ? -0.3 : 0.45, T), sx = Math.cos(a), sz = -Math.sin(a), sh = wide ? (face ? -0.3 : feet ? -0.6 : -0.95) : 0, dn = face ? lerp(0, 0.24, T) : 0;
      pos.set(m.x + Math.sin(a) * r, y + (face ? hy : feet ? 0.95 : 1.35), m.z + Math.cos(a) * r);
      look.set(m.x + sx * sh, y + at - dn, m.z + sz * sh);
      fov = face ? 34 : lerp(38, 46, T);
      // in front of the mirror: turn round to see the back, or drag to spin
      m.yaw = damp(m.yaw, this.lobbyAt[2] + 0.12 + (st === 'create' ? (this.pvTab === 'Back' ? 3.5 : 0) + (this.pvSpin || 0) : 0), st === 'create' ? 7 : 3, dt);
      k = kl = 7;
    } else if (st === 'garage') {
      this.turn += (this.turnV || 0) * dt;
      // down by the wheels when you are choosing wheels
      const K = this.cart, y = c.heightAt(K.x, K.z), a = K.yaw + this.turn, wide = innerWidth >= 720 && innerWidth >= innerHeight, low = (this.low = damp(this.low || 0, this.shopAt === 'Wheels' ? 1 : 0, 5, dt || 0.016)), r = (wide ? 5.3 : lerp(6.4, 7.6, T)) * lerp(1, 0.76, low), sx = Math.cos(a), sz = -Math.sin(a), sh = wide ? -1.15 : 0;
      pos.set(K.x + Math.sin(a) * r, y + lerp(1.75, 0.95, low), K.z + Math.cos(a) * r);
      look.set(K.x + sx * sh, y + lerp(wide ? 0.95 : lerp(0.1, -0.72, T), wide ? 0.6 : lerp(0, -0.72, T), low), K.z + sz * sh);
      fov = wide ? 40 : 46;
      k = kl = 9;
    } else if (st === 'bag') {
      const b = this.bagAt(), a = (this.foot ? this.me.yaw : this.cart.yaw) + 0.42 + Math.sin(this.t * 0.4) * 0.05;
      pos.set(b.x - Math.sin(a) * 2.35, b.y + 0.7, b.z - Math.cos(a) * 2.35);
      look.set(b.x, b.y - lerp(0.1, 0.78, T), b.z);
      fov = lerp(44, 56, T);
    } else if (st === 'fix') {
      const sand = this.fixing.s.k === 'sand', pet = this.fixing.s.k === 'pet', dig = this.fixing.s.k === 'cut', a = this.me.yaw + (this.fixing.s.k === 'mark' ? 0.8 : 1.1) * -this.man.side, y = c.heightAt(this.me.x, this.me.z), r = lerp(2.1, 2.7, T) + (sand ? 1.9 : pet ? lerp(0.3, 1.0, T) : dig ? 1.1 : 0), mid = sand ? 0.32 : 0.5;
      pos.set(this.me.x + Math.sin(a) * r, y + (sand ? 1.6 : 1.05), this.me.z + Math.cos(a) * r);
      look.set(lerp(this.me.x, this.fixing.s.x, mid), y + lerp(0.34, 0.2, T) + (sand ? 0.35 : pet ? 0.2 : dig ? 0.45 : 0), lerp(this.me.z, this.fixing.s.z, mid));
      k = kl = 4;
    } else if (st === 'walk' || st === 'drive') {
      this.orbitT += dt;
      const mv = st === 'walk' ? this.vel > 0.5 : Math.abs(this.cart.v) > 1;
      if (this.orbitT > 1.4 && mv) this.orbit = damp(this.orbit, 0, 2.2, dt);
      if (this.orbitT > 3 && mv) this.tilt = damp(this.tilt, 0, 1.2, dt);
      const yaw = st === 'walk' ? this.me.yaw : this.cart.yaw + (this.cart.v < -0.5 ? 0 : 0), P = this.asker ? this.asker : this.duty && this.duty.chatty ? { mate: this.duty.guy, chatty: true } : this.penny, met = st === 'walk' && P && P.chatty && !mv;
      // standing at the drink cart the view comes round to take in both of you
      this.visit = damp(this.visit || 0, met ? 1 : 0, 3, dt || 0.016);
      const vk = P && P.mate ? this.visit * 0.42 : 0, px = st === 'walk' ? (vk > 0.01 ? { x: lerp(this.me.x, P.mate.x, vk), z: lerp(this.me.z, P.mate.z, vk) } : this.me) : this.cart;
      if (met) this.camYaw += wrap(Math.atan2(P.mate.x - this.me.x, P.mate.z - this.me.z) - this.camYaw) * (1 - Math.exp(-3 * dt));
      // on foot the view swings round only as far as you are walking away from it, or backing up would chase itself in circles
      const s = st === 'walk' ? this.stick.read() : null, ahead = s ? Math.max(0, s.y / (Math.hypot(s.x, s.y) || 1)) : 1;
      if (mv) this.camYaw += wrap(yaw - this.camYaw) * (1 - Math.exp(-(st === 'walk' ? 1.7 : 3.4) * ahead * dt));
      this.peek = damp(this.peek || 0, this.upT > 0 && !mv && st === 'walk' ? 0.62 : 0, 5, dt);
      this.mug = damp(this.mug || 0, st === 'walk' && !mv && this.mv && this.mv.face && this.mv.t < MOVES[this.mv.id].secs - 0.6 ? 1 : 0, 4.2, dt || 0.016); // come round and see your face
      const a0 = this.camYaw + this.orbit - this.peek * this.man.side + this.visit * 0.5, a = a0 + (this.mug > 0.01 ? this.mug * wrap(this.me.yaw + Math.PI - 0.45 * this.man.side - a0) : 0), y = c.heightAt(px.x, px.z), r = st === 'walk' ? 3.7 - this.peek * 1.1 + this.visit * 0.6 : 5.4 + Math.abs(this.cart.v) * 0.07, up = (st === 'walk' ? 1.75 : 2.35) + this.tilt * 2.4;
      // with the cart parked between you and the camera, look over its roof
      let over = 0;
      if (st === 'walk') {
        const K = this.cart, ux = -Math.sin(a), uz = -Math.cos(a), w = clamp((K.x - px.x) * ux + (K.z - px.z) * uz, 0, r + 0.6);
        over = smoothstep(1.35, 0.8, Math.hypot(px.x + ux * w - K.x, px.z + uz * w - K.z)) * smoothstep(0.4, 1.1, w);
      }
      this.over = damp(this.over || 0, over, this.snap ? 1e3 : 5, dt || 0.016);
      pos.set(px.x - Math.sin(a) * r + (st === 'walk' ? -Math.cos(a) * 0.35 : 0), y + up + this.over * 2.5, pos.z);
      pos.z = px.z - Math.cos(a) * r + (st === 'walk' ? Math.sin(a) * 0.35 : 0);
      look.set(px.x + Math.sin(a) * 6, y - this.over * 1.5 + (st === 'walk' ? 1.05 : 1.0) - this.tilt * 2.6 - T * 0.35, px.z + Math.cos(a) * 6);
      fov = lerp(52, 62, T) + (st === 'drive' ? clamp(this.cart.v, 0, 11) * 0.8 : clamp(this.vel - 3.2, 0, 2.4) * 2.6);
      k = st === 'walk' ? 9 : 11;
      kl = 11;
      // something is up to something over there. Standing still, you look at it past your own shoulder. Walk, and you are back behind yourself
      const E = !mv && !this.stuck_ && this.eye;
      if (E) {
        const d = Math.hypot(E.x - px.x, E.z - px.z) || 1, ux = (E.x - px.x) / d, uz = (E.z - px.z) / d, sd = st === 'walk' ? 0.8 : 1.7;
        pos.set(px.x - ux * 0.9 - uz * sd, y + (st === 'walk' ? 1.78 : 2.2), px.z - uz * 0.9 + ux * sd);
        look.set(E.x, E.y, E.z);
        fov = clamp(((E.h / d) * 57.3) / 0.17, 15, 52);
        this.camYaw = Math.atan2(ux, uz);
        k = kl = 7;
      }
      // leaning over an open trunk
      const W = !mv && this.duty && this.duty.view;
      if (W) {
        pos.set(...W.from);
        look.set(...W.to);
        fov = lerp(44, 58, T);
        k = kl = 3.4;
      }
    } else if (this.ball) {
      const [dx, dz] = dir(this.aim), rx = -dz, rz = dx, b = ((st === 'fly' || st === 'done' || st === 'holed') && this.prev) || this.ball, y = c.heightAt(b.x, b.z), putt = this.club.head === 'putter';
      const back = putt ? lerp(3.1, 3.7, T) : lerp(4.6, 5.3, T), up = putt ? 1.15 : lerp(1.5, 1.7, T), L = this.man.side, sd = L * (putt ? lerp(0.1, -0.12, T) : lerp(0.1, -0.38, T));
      pos.set(b.x - dx * back + rx * sd, y + up, b.z - dz * back + rz * sd);
      const far = putt ? Math.max(this.toPin, 3) : 60;
      look.set(b.x + dx * far, putt ? lerp(y, c.pin.y, 0.8) + lerp(-0.12, -0.5, T) * (far / 4) : y + lerp(0.5, -5.2, T), b.z + dz * far);
      fov = putt ? lerp(40, 50, T) : lerp(44, 54, T);
      if ((st === 'aim' || st === 'read') && this.crouch) {
        const p = c.pin, L = Math.max(this.toPin, 1), ux = (p.x - b.x) / L, uz = (p.z - b.z) / L, near = this.crouch === 1;
        pos.set(near ? b.x - ux * 1.9 : p.x + ux * 1.9, 0, near ? b.z - uz * 1.9 : p.z + uz * 1.9);
        pos.y = c.heightAt(pos.x, pos.z) + 0.36;
        look.set(near ? p.x : b.x, (near ? c.pin.y : y) + 0.12, near ? p.z : b.z);
        fov = lerp(34, 46, T);
      }
      if (st === 'read' && this.duty && this.duty.mate.sim) {
        const s = this.duty.mate.sim;
        look.set(lerp(s.x, c.pin.x, 0.4), lerp(s.y, c.pin.y, 0.4), lerp(s.z, c.pin.z, 0.4));
        k = 2.4;
      }
      if (st === 'fly' || st === 'done') {
        const s = this.sim, f = this.fly, d = Math.hypot(s.x - pos.x, s.z - pos.z);
        if (f.near) {
          if (f.putt) {
            const q = clamp(Math.hypot(s.x - b.x, s.z - b.z) / Math.max(this.toPin, 1), 0, 1.2) * 0.55;
            pos.lerp(V(s.x - dx * 2.2 + rx * 0.5 * L, y + 0.95, s.z - dz * 2.2 + rz * 0.5 * L), q);
            look.set(lerp(s.x, c.pin.x, 0.35), lerp(s.y, c.pin.y, 0.35), lerp(s.z, c.pin.z, 0.35));
            k = 2.4;
          } else {
            look.set(s.x, s.y, s.z);
            fov = lerp(fov, 34, clamp(d / 30, 0, 1));
          }
        } else {
          // you stand and watch it, like everyone else
          const w = smoothstep(0.12, 0.9, f.t);
          look.lerp(V(s.x, s.y + d * 0.015, s.z), w * 0.96);
          fov = lerp(fov, lerp(15, 21, T), smoothstep(30, 210, d));
          kl = 7;
        }
        // never through the golfer
        const m = this.man.root.position, ex = pos.x - m.x, ez = pos.z - m.z, ed = Math.hypot(ex, ez);
        if (ed < 1.7) pos.set(m.x + (ex / (ed || 1)) * 1.7, pos.y, m.z + (ez / (ed || 1)) * 1.7);
      } else if (st === 'holed') {
        const star = this.holdT > 2.2 && this.crew ? this.crew.star() : null, q = star && star.ball ? Math.hypot(star.ball.x - c.pin.x, star.ball.z - c.pin.z) : 0;
        if (this.mv && this.mv.at) {
          // the moment belongs to your golfer: round to the front, a little low, drifting in
          const Q = this.mv, [mx, mz, my] = Q.at, dz = sway(Q.id, Q.t).z, R = this.man.root.position, y0 = c.heightAt(mx, mz), was = Math.atan2(cam.position.x - mx, cam.position.z - mz);
          if (!Q.cam) {
            Q.cam = Math.sin(was - my) >= 0 ? 0.55 : -0.55;
            if (Math.cos(was - my) < 0.2) this.snap = true;
          }
          const a = my + Q.cam + Q.t * 0.05, r = lerp(3.5, 4.3, T) - Q.t * 0.12;
          pos.set(mx + Math.sin(a) * r, y0 + 1.15, mz + Math.cos(a) * r);
          // on a wide screen they stand to one side, clear of the lettering
          const off = lerp(1.25, 0, T);
          look.set(lerp(mx, R.x, 0.8) + Math.cos(a) * off, y0 + lerp(1.02, 1.42, T), lerp(mz, R.z, 0.8) - Math.sin(a) * off);
          fov = lerp(42, 48, T);
          k = kl = dz ? 4 : 5;
        } else if (q > 1.2) {
          // stand behind whoever is still playing
          const b = star.ball, ux = (c.pin.x - b.x) / q, uz = (c.pin.z - b.z) / q, o = star.orb.position, back = q > 25 ? 6.2 : lerp(4.2, 5, T), lat = lerp(0.9, -0.55 * star.man.side, T); // a tall screen has to stand on their side of it to see them at all
          pos.set(b.x - ux * back - uz * lat, 0, b.z - uz * back + ux * lat);
          pos.y = c.heightAt(pos.x, pos.z) + (q > 25 ? 1.9 : 1.5);
          if (star.sim) look.set(o.x, o.y, o.z);
          else look.set(b.x + ux * Math.min(q, 18), lerp(c.heightAt(b.x, b.z), c.pin.y, 0.5) + (q > 25 ? 1.2 : 0.2), b.z + uz * Math.min(q, 18));
          fov = star.sim && q > 25 ? 34 : 48;
          k = 3.2;
          kl = 5;
          if (this.starring !== star.ball) {
            this.starring = star.ball;
            if (cam.position.distanceTo(pos) > 24) this.snap = true;
          }
        } else {
          const a = Math.atan2(cam.position.x - c.pin.x, cam.position.z - c.pin.z) + dt * 0.1;
          pos.set(c.pin.x + Math.sin(a) * 4.6, c.pin.y + 1.5, c.pin.z + Math.cos(a) * 4.6);
          look.set(c.pin.x, c.pin.y + 0.75, c.pin.z);
          k = kl = 1.8;
          fov = 48;
        }
      }
    }
    // three numbers go up, and you turn round to see them
    if (st === 'holed' && this.judges && this.judges.busy && this.judges.t > 0.9) {
      const J = this.judges.view();
      pos.set(...J.from);
      look.set(...J.to);
      fov = lerp(40, 50, T);
      k = kl = 2.6;
    }
    // stay out of the ground and out of tree trunks
    const g = Math.max(c.heightAt(pos.x, pos.z), c.waterLevel) + 0.35;
    if (pos.y < g) pos.y = g;
    for (const t of c.treesNear(pos.x, pos.z)) {
      const x = pos.x - t.x, z = pos.z - t.z, d = Math.hypot(x, z), r = t.tr + 0.7;
      if (d < r) [pos.x, pos.z] = [t.x + (x / (d || 1)) * r, t.z + (z / (d || 1)) * r];
    }
    if (this.snap) {
      this.snap = false;
      cam.position.copy(pos);
      this.look.copy(look);
      cam.fov = fov;
    } else {
      cam.position.lerp(pos, 1 - Math.exp(-k * dt));
      this.look.lerp(look, 1 - Math.exp(-kl * dt));
      cam.fov = damp(cam.fov, fov, 4, dt);
    }
    if (['aim', 'fly', 'done', 'holed'].includes(st)) {
      const m = this.man.root.position, ex = cam.position.x - m.x, ez = cam.position.z - m.z, ed = Math.hypot(ex, ez);
      if (ed < 1.3) cam.position.set(m.x + (ex / (ed || 1)) * 1.3, cam.position.y, m.z + (ez / (ed || 1)) * 1.3);
    }
    const f2 = Math.max(c.heightAt(cam.position.x, cam.position.z), c.waterLevel) + 0.3;
    if (cam.position.y < f2) cam.position.y = f2;
    cam.updateProjectionMatrix();
    cam.lookAt(this.look);
    this.tilted(cam);
  }

  // ---------- for automated play-throughs ----------
  ff(sec, until) {
    const w = this.world, r = w.render;
    w.render = () => {};
    let t = 0;
    for (; t < sec && !(until && until()); t += 1 / 60) this.frame(1 / 60);
    w.render = r;
    this.frame(0.001);
    return t;
  }
  test(power, dev = 0) {
    if (this.state !== 'aim') return false;
    this.upT = 0;
    this.auto = { power, dev, go: true };
    return true;
  }
  solve() {
    const c = this.course, b = this.ball, putt = this.club.head === 'putter', w = this.windVec(this.mods().wind), pin = c.pin;
    let best = null;
    const a0 = Math.atan2(pin.x - b.x, -(pin.z - b.z)), base = this.aim, long = !putt && this.toPin > this.club.carry * 1.05;
    for (const da of putt ? [...Array(41)].map((_, i) => (i - 20) * 0.008) : [-0.03, 0, 0.03]) for (let p = 0.1; p <= 1.01; p += putt ? 0.02 : 0.05) {
      this.aim = (long ? base : a0) + da;
      const r = simulate(c, b, this.launch(p, 0, null), w, { trees: true, cup: putt });
      const m = r.mode === 'holed' ? -1 : r.mode === 'water' ? 999 : long ? -p + Math.abs(da) : Math.hypot(r.rest.x - pin.x, r.rest.z - pin.z);
      if (!best || m < best.m) best = { m, p, a: this.aim };
    }
    this.aim = best.a;
    return best;
  }
}
Object.defineProperties(Game.prototype, Object.getOwnPropertyDescriptors(Phone));
Object.assign(Game.prototype, Desk, Routine, Marking, Road, Board, Practice, React, Trouble, Nerve, Bets, Muni, Plans, Wrong, Fuss, Customs, Errands, Kennel, Lockers, Tapes, Duty, League, RecCenter, Afoot, Parked, Trunk, Fling, Delay, Tenth, Vice, Hours, Judged, Skids);
teach(parts.stand, parts.mix, parts.inHand);

// A phone can refuse 3D for a moment, or refuse the first set of options, so ask more than once.
async function renderer() {
  const opts = [{ powerPreference: 'high-performance' }, {}, { powerPreference: 'low-power' }, {}];
  let err;
  for (let i = LITE ? 1 : 0; i < opts.length; i++) {
    let c = $('#c');
    if (err) {
      const n = c.cloneNode(false); // a canvas that failed once stays broken
      c.replaceWith(n);
      c = n;
      await wait(400 * i);
    }
    try {
      return new THREE.WebGLRenderer({ canvas: c, antialias: false, ...opts[i] });
    } catch (e) {
      err = e;
    }
  }
  err.no3d = true;
  throw err;
}

function failed(e) {
  const gl = game.r && game.r.getContext(), no3d = e.no3d || (gl && gl.isContextLost()) || /3D graphics/.test(e.message);
  const why = no3d
    ? 'Your browser would not give the game 3D graphics. That usually means another 3D game is open in a different tab, or one crashed. Close those tabs, quit the browser completely, then open this again.'
    : e instanceof LoadError
      ? 'A file did not download. Check your signal and try again.'
      : 'Something broke while the course was loading.';
  const l = $('#load');
  l.classList.remove('gone');
  l.replaceChildren(
    h('h2', {}, 'MUNI STAR could not start'),
    h('p', { style: 'padding:0 30px;text-align:center;max-width:560px;line-height:1.35' }, why),
    h('button', { class: 'btn go', style: 'width:auto;padding:14px 34px;margin-top:18px', onclick: () => { started(); location.reload(); } }, 'Try again'),
    h('p', { style: 'padding:16px 30px 0;text-align:center;max-width:560px;font-size:13px;opacity:.6;overflow-wrap:anywhere' }, `Details: ${String(e.message || e).slice(0, 220)}`),
  );
}

const game = new Game();
window.game = game;
game.boot().catch((e) => {
  console.error(e);
  if (!reloadLite()) failed(e);
});
