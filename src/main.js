// MUNI STAR - game flow: title, hole intro, aim, swing, flight, scoring.

import * as THREE from 'three';
import { COURSE, S, SURFACE_NAMES, buildHole, routeTarget } from './course.js';
import { World } from './world.js';
import { Golfer, OUTFITS, PHI_TOP, THETA_TOP, PHI_FIN, THETA_FIN, PUTT_ARC } from './golfer.js';
import { BallSim, simulate, makeLaunch, CLUBS, PUTT_RANGES, BALL_R } from './physics.js';
import { Hud } from './hud.js';
import { Sfx } from './audio.js';
import { clamp, lerp, damp, smoothstep, easeOutCubic, easeInOut, toYards, toFeet, formatDistance, scoreName } from './util.js';

const MPH = 0.44704;
const $ = (id) => document.getElementById(id);
const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      /* private mode */
    }
  },
};
const BEST_KEY = `munistar.best.${COURSE.id}.${COURSE.holes.length}`;

class Game {
  constructor() {
    this.canvas = $('c');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 9500);
    this.camLook = new THREE.Vector3(0, 0, -50);
    this.camSnap = true;
    this.world = new World(this.renderer);
    this.hud = new Hud();
    this.sfx = new Sfx();

    this.state = 'title';
    this.holeIndex = 0;
    this.scores = [];
    this.strokes = 0;
    this.ball = { x: 0, z: 0 };
    this.prev = { x: 0, z: 0 };
    this.heading = 0;
    this.clubIndex = 0;
    this.puttRange = 6;
    this.lie = S.TEE;
    this.wind = { x: 0, z: 0 };
    this.sw = { pull: 0, top: 0, tDown: 0, through: 0, F: 1 };
    this.shotId = 0;
    this.predDirty = false;
    this.predClock = 0;
    this.spinUses = 0;
    this.auto = null;
    this.frameMs = 16;
    this.slowFrames = 0;
    this.hinted = false;
    this.tmp = new THREE.Vector3();
    this.tmp2 = new THREE.Vector3();
    this.focus = new THREE.Vector3();

    this.bind();
    this.resize();
    this.showBest();
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- setup ----------

  bind() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    $('playBtn').addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.tick();
      $('title').classList.add('hidden');
      $('pick').classList.remove('hidden');
    });
    document.querySelectorAll('.pickCard').forEach((el) =>
      el.addEventListener('click', () => {
        this.sfx.unlock();
        this.sfx.tick();
        $('pick').classList.add('hidden');
        this.startRound(parseInt(el.dataset.outfit, 10));
      })
    );
    $('againBtn').addEventListener('click', () => {
      this.sfx.tick();
      $('card').classList.add('hidden');
      this.startRound(this.outfitIndex);
    });
    $('muteBtn').addEventListener('click', () => {
      this.sfx.setMuted(!this.sfx.muted);
      $('muteBtn').classList.toggle('off', this.sfx.muted);
    });
    $('clubUp').addEventListener('click', () => this.changeClub(-1));
    $('clubDown').addEventListener('click', () => this.changeClub(1));

    // hold-to-repeat fine aim
    const hold = (el, dir) => {
      let timer = null;
      const step = () => this.nudgeAim(dir);
      const stop = () => {
        clearInterval(timer);
        timer = null;
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        step();
        stop();
        timer = setInterval(step, 70);
      });
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointerleave', stop);
      el.addEventListener('pointercancel', stop);
    };
    hold($('aimL'), -1);
    hold($('aimR'), 1);

    // drag the view to aim, tap to skip the flyover, swipe mid-flight for spin
    const c = this.canvas;
    let drag = null;
    c.addEventListener('pointerdown', (e) => {
      if (this.state === 'intro') {
        this.endIntro();
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
      try {
        c.setPointerCapture(e.pointerId);
      } catch (err) {
        /* ok */
      }
    });
    c.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (this.state === 'aim') {
        const putt = this.club.head === 'putter';
        const sens = (putt ? 0.0006 : 0.002) * (420 / Math.max(window.innerWidth, 320)) ** 0.5;
        this.heading += (e.clientX - drag.x) * sens;
        this.predDirty = true;
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
    });
    const end = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      if (this.state === 'flight') this.airSpin(e.clientX - drag.x0, e.clientY - drag.y0);
      drag = null;
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);

    const pad = this.hud.pad;
    pad.onStart = () => {
      if (this.state !== 'aim') return;
      this.state = 'back';
      this.sw.pull = 0;
    };
    pad.onCancel = () => {
      if (this.state === 'back') this.state = 'aim';
    };
    pad.onDown = (top) => {
      if (this.state !== 'back') return;
      this.beginDownswing(top);
    };
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = w < h;
    this.camera.fov = this.portrait ? 60 : 44;
    this.camera.updateProjectionMatrix();
    this.hud.pad.layout();
    this.camSnap = true;
  }

  showBest() {
    const best = parseInt(store.get(BEST_KEY) || '', 10);
    const par = COURSE.holes.reduce((a, h) => a + h.par, 0);
    $('titleBest').textContent = best ? `BEST ROUND ${best} (${best - par === 0 ? 'E' : best - par > 0 ? '+' + (best - par) : best - par})` : '';
  }

  // ---------- round flow ----------

  startRound(outfitIndex) {
    this.outfitIndex = outfitIndex;
    this.scores = [];
    if (this.golfer) {
      this.world.scene.remove(this.golfer.root);
      this.golfer.dispose();
    }
    this.golfer = new Golfer(OUTFITS[outfitIndex] || OUTFITS[0]);
    this.world.scene.add(this.golfer.root);
    this.loadHole(0);
  }

  loadHole(i) {
    this.state = 'loading';
    this.holeIndex = i;
    const def = COURSE.holes[i];
    this.hud.show(false);
    this.hud.loading(COURSE, def);
    // two frames so the loading screen paints before the heavy work
    requestAnimationFrame(() =>
      setTimeout(() => {
        const hole = (this.hole = buildHole(def));
        this.world.loadHole(hole);
        this.hud.buildMinimap(hole);
        const wd = (def.wind.dir * Math.PI) / 180;
        this.wind = { x: Math.sin(wd) * def.wind.mph * MPH, z: -Math.cos(wd) * def.wind.mph * MPH };
        this.strokes = 0;
        this.ball = { x: hole.tee.x, z: hole.tee.z };
        this.sim = new BallSim(hole, this.wind, { onEvent: (t, d) => this.onBallEvent(t, d) });
        this.sim.place(this.ball.x, this.ball.z);
        this.world.setBall(this.sim.x, this.sim.y, this.sim.z);
        this.world.trailReset();
        this.world.setGuide([], 0);
        this.world.setMarker(null);
        this.clubIndex = 0;
        this.club = CLUBS[0];
        this.heading = Math.atan2(hole.route[1][0], -hole.route[1][1]);
        this.placeGolfer();
        this.golfer.setClub(this.club);
        this.golfer.pose(0, 0, 0);
        this.addressCam(this.tmp, this.tmp2);
        this.camera.position.copy(this.tmp);
        this.camera.lookAt(this.tmp2);
        this.world.update(0, this.camera, this.golfer.root.position);
        this.renderer.compile(this.world.scene, this.camera);
        this.renderer.render(this.world.scene, this.camera);
        setTimeout(() => {
          this.hud.loading(null);
          this.startIntro();
        }, 350);
      }, 40)
    );
  }

  startIntro() {
    this.state = 'intro';
    this.introT = 0;
    this.camSnap = true;
    this.hud.intro(COURSE, this.hole);
    this.hud.setHole(this.hole.def.n, this.hole.def.par, this.hole.yards);
  }

  endIntro() {
    if (this.state !== 'intro') return;
    this.hud.intro(null);
    this.hud.show(true);
    this.setupShot();
    this.camSnap = true;
    if (!this.hinted) {
      this.hinted = true;
      this.hud.hint('PULL THE STICK DOWN, THEN FLICK UP', 6000);
    }
  }

  totalToPar() {
    let t = 0;
    this.scores.forEach((s, i) => (t += s - COURSE.holes[i].par));
    return t;
  }

  placeGolfer() {
    const y = this.hole.heightAt(this.ball.x, this.ball.z);
    this.golfer.root.position.set(this.ball.x, y, this.ball.z);
    this.golfer.root.rotation.y = -this.heading;
    this.golfer.root.updateMatrixWorld(true);
  }

  setupShot() {
    const hole = this.hole;
    const b = this.ball;
    this.sim.place(b.x, b.z);
    this.world.setBall(this.sim.x, this.sim.y, this.sim.z);
    this.world.trailReset();
    this.lie = hole.surfaceAt(b.x, b.z);
    const dPin = Math.hypot(hole.pin.x - b.x, hole.pin.z - b.z);
    this.distPin = dPin;
    let ci;
    if (this.lie === S.GREEN || (this.lie === S.FRINGE && dPin < 14)) ci = CLUBS.length - 1;
    else {
      const first = this.lie === S.TEE ? 0 : 1;
      ci = first;
      for (let i = CLUBS.length - 2; i >= first; i--) {
        if (CLUBS[i].carry >= dPin * 0.97) {
          ci = i;
          break;
        }
      }
    }
    const club = CLUBS[ci];
    if (club.head === 'putter' || club.carry * 1.1 >= dPin) this.heading = Math.atan2(hole.pin.x - b.x, -(hole.pin.z - b.z));
    else {
      const t = routeTarget(hole, b.x, b.z, club.carry + 14);
      this.heading = Math.atan2(t.x - b.x, -(t.z - b.z));
    }
    this.sw.pull = 0;
    this.sw.through = 0;
    this.selectClub(ci);
    this.state = 'aim';
    this.camSnap = true;
    this.hud.controls(true);
    this.hud.flight(null);
    this.hud.pad.reset();
    this.hud.pad.setEnabled(true);
    this.refreshHud();
    this.updatePrediction();
  }

  selectClub(ci) {
    this.clubIndex = ci;
    this.club = CLUBS[ci];
    const putt = this.club.head === 'putter';
    this.puttRange = PUTT_RANGES.find((r) => r >= this.distPin * 1.45) || PUTT_RANGES[PUTT_RANGES.length - 1];
    this.golfer.setClub(this.club);
    this.hud.pad.label = putt ? 'PUTT' : 'PULL';
    if (putt && !this.puttHinted && this.state !== 'loading') {
      this.puttHinted = true;
      this.hud.hint('AIM UNTIL THE DOTTED LINE FINDS THE HOLE', 6500);
    }
    this.hud.pad.render();
    this.predDirty = true;
    this.refreshHud();
  }

  changeClub(d) {
    if (this.state !== 'aim') return;
    const min = this.lie === S.TEE ? 0 : 1;
    const ci = clamp(this.clubIndex + d, min, CLUBS.length - 1);
    if (ci === this.clubIndex) return;
    this.sfx.tick();
    this.selectClub(ci);
    this.camSnap = true;
  }

  nudgeAim(dir) {
    if (this.state !== 'aim') return;
    this.heading += dir * (this.club.head === 'putter' ? 0.004 : 0.012);
    this.predDirty = true;
  }

  refreshHud() {
    const hole = this.hole;
    const putt = this.club.head === 'putter';
    this.hud.setHole(hole.def.n, hole.def.par, hole.yards);
    this.hud.setScore(this.totalToPar(), this.strokes + 1);
    const dy = hole.pin.y - hole.heightAt(this.ball.x, this.ball.z);
    const ft = Math.round(toFeet(Math.abs(dy)));
    this.hud.setPin(formatDistance(this.distPin), ft >= 2 ? `${dy > 0 ? 'UP' : 'DOWN'} ${ft} FT` : 'TO THE PIN');
    this.hud.setClub(this.club.name, putt ? `${Math.round(toFeet(this.puttRange))} FT MAX` : `${Math.round(toYards(this.club.carry))} YDS`);
    const lieNote = this.lie === S.ROUGH ? 'LESS POWER' : this.lie === S.SAND ? 'MUCH LESS POWER' : 'LIE';
    this.hud.setLie(SURFACE_NAMES[this.lie], putt ? 'LIE' : lieNote);
  }

  // The caddie: how hard to hit it to reach the pin in calm air, and where it would land.
  updatePrediction() {
    this.predDirty = false;
    const hole = this.hole;
    const club = this.club;
    const putt = club.head === 'putter';
    const start = { x: this.ball.x, z: this.ball.z };
    const calm = { x: 0, z: 0 };
    const run = (p, every) =>
      simulate(hole, start, makeLaunch({ club, power: p, dev: 0, heading: this.heading, lie: this.lie, puttRange: this.puttRange }), calm, {
        cup: false,
        every,
      });
    const travelled = (r) => Math.hypot(r.rest.x - start.x, r.rest.z - start.z);
    const target = putt ? this.distPin + 0.35 : this.distPin;
    let p = 1;
    if (travelled(run(1, 30)) >= target) {
      let lo = 0.03;
      let hi = 1;
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        if (travelled(run(mid, 30)) < target) lo = mid;
        else hi = mid;
      }
      p = (lo + hi) / 2;
    }
    this.pRec = p;
    this.hud.pad.setPin(p);
    const r = run(p, putt ? 2 : 4);
    // resample the path into evenly spaced dots
    const pts = r.pts;
    const n = putt ? pts.length / 3 : Math.max(r.landIndex, 2);
    const gap = putt ? 0.16 : 3.2;
    const out = [];
    let acc = gap;
    for (let i = 1; i < n; i++) {
      const dx = pts[i * 3] - pts[i * 3 - 3];
      const dy = pts[i * 3 + 1] - pts[i * 3 - 2];
      const dz = pts[i * 3 + 2] - pts[i * 3 - 1];
      acc += Math.hypot(dx, dy, dz);
      if (acc >= gap) {
        acc = 0;
        out.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
      }
    }
    this.world.setGuide(out, putt ? out.length / 3 : 0, 0.03);
    this.predLand = putt ? null : r.land;
    this.world.setMarker(this.predLand);
    this.hud.drawMinimap(this.ball, this.heading, putt ? null : r.land);
    const wd = Math.atan2(this.wind.x, -this.wind.z);
    this.hud.setWind(hole.def.wind.mph, wd - this.heading);
  }

  // ---------- swing ----------

  swingAngles(pull, out) {
    if (this.club.head === 'putter') {
      out.phi = PUTT_ARC * pull;
      out.theta = out.phi;
    } else {
      out.phi = PHI_TOP * Math.min(pull, 1.08);
      out.theta = THETA_TOP * Math.pow(Math.min(pull, 1.06), 1.25);
    }
    return out;
  }

  beginDownswing(top) {
    this.state = 'down';
    this.sw.top = top;
    this.sw.pull = top;
    this.sw.tDown = 0;
    if (this.club.head !== 'putter') this.sfx.whoosh(top);
  }

  impact() {
    const pad = this.hud.pad;
    const club = this.club;
    const putt = club.head === 'putter';
    let dev = this.auto ? this.auto.dev : pad.dev * (pad.progress < 0.35 ? 0.5 : 1);
    const dur = this.sw.tDown;
    const tempo = putt || this.auto ? 1 : lerp(1, 0.86, smoothstep(0.22, 0.42, dur));
    const power = clamp(this.sw.top, 0.03, 1.12) * tempo;
    const launch = makeLaunch({ club, power, dev, heading: this.heading, lie: this.lie, puttRange: this.puttRange, rand: Math.random });
    this.auto = null;
    this.prev = { x: this.ball.x, z: this.ball.z };
    this.strokes++;
    this.shotId++;
    this.sim.place(this.ball.x, this.ball.z);
    this.sim.launch(launch, this.shotId);
    const pred = simulate(this.hole, this.prev, launch, this.wind, { trees: true, shotId: this.shotId, every: 30 });
    this.flight = {
      t: 0,
      putt,
      pred,
      start: { x: this.ball.x, z: this.ball.z },
      dir: { x: Math.sin(this.heading), z: -Math.cos(this.heading) },
      fromTee: this.lie === S.TEE,
      chip: pred.apex < 9,
      hx: Math.sin(this.heading),
      hz: -Math.cos(this.heading),
    };
    this.state = 'flight';
    this.spinUses = 0;
    this.sw.through = 0;
    this.sw.F = putt ? clamp(this.sw.top, 0.1, 1.1) : clamp(power * 1.15, 0.22, 1);
    this.sfx.impact(club.head, Math.min(power, 1));
    this.kick = putt ? 0 : 0.5 + 0.5 * Math.min(power, 1);
    this.world.trailReset();
    this.world.setGuide([], 0);
    this.world.setMarker(null);
    this.hud.controls(false);
    this.hud.pad.setEnabled(false);
    this.hud.flight(putt ? '0 FT' : '0 YDS', putt ? '' : 'SWIPE TO ADD SPIN');
    this.hud.setScore(this.totalToPar(), this.strokes);
    // tell the player what their thumb did
    const a = Math.abs(dev);
    let tag = 'PURE';
    if (a >= 0.035) {
      const right = dev > 0;
      if (putt) tag = right ? 'PUSHED' : 'PULLED';
      else if (a < 0.14) tag = right ? 'FADE' : 'DRAW';
      else if (a < 0.3) tag = right ? 'SLICE' : 'HOOK';
      else tag = right ? 'BIG SLICE' : 'BIG HOOK';
    }
    if (!putt && tempo < 0.97) tag += ' · SLOW';
    if (!putt && this.sw.top > 1.005) tag += ' · OVERSWING';
    this.hud.swingTag(`${tag} · ${Math.round(power * 100)}%`);
  }

  airSpin(dx, dy) {
    if (!this.flight || this.flight.putt || this.sim.mode !== 'air' || this.spinUses >= 3) return;
    if (Math.hypot(dx, dy) < 28) return;
    this.spinUses++;
    let label;
    if (Math.abs(dy) > Math.abs(dx)) {
      this.sim.addSpin(dy > 0 ? 190 : -190, 0);
      label = dy > 0 ? 'BACKSPIN' : 'TOPSPIN';
    } else {
      this.sim.addSpin(0, dx > 0 ? 110 : -110);
      label = dx > 0 ? 'SPIN RIGHT' : 'SPIN LEFT';
    }
    this.sfx.tick();
    this.hud.flight($('flightDist').textContent, `${label} ×${this.spinUses}`);
  }

  onBallEvent(type, d) {
    if (type === 'bounce') {
      const kind = d.surface === S.SAND ? 'sand' : d.surface === S.GREEN || d.surface === S.FRINGE ? 'green' : 'turf';
      this.sfx.land(kind, d.impact / 16);
    } else if (type === 'water') this.sfx.splash();
    else if (type === 'tree' || type === 'trunk') this.sfx.tree();
    else if (type === 'holed') this.sfx.cup();
    else if (type === 'lip') this.sfx.lip();
  }

  resolveShot() {
    const sim = this.sim;
    const hole = this.hole;
    const par = hole.def.par;
    this.hud.flight(null);
    if (sim.mode === 'holed') return this.holeDone();
    const wasPutt = this.flight.putt;
    if (sim.mode === 'water') {
      this.strokes++;
      const dx = sim.lastDry.x - sim.x;
      const dz = sim.lastDry.z - sim.z;
      const l = Math.hypot(dx, dz) || 1;
      let nx = sim.lastDry.x + (dx / l) * 2.5;
      let nz = sim.lastDry.z + (dz / l) * 2.5;
      for (let k = 0; k < 10 && (hole.surfaceAt(nx, nz) === S.WATER || hole.surfaceAt(nx, nz) === S.OB); k++) {
        nx += (dx / l) * 2;
        nz += (dz / l) * 2;
      }
      if (hole.surfaceAt(nx, nz) === S.WATER || hole.surfaceAt(nx, nz) === S.OB) {
        nx = this.prev.x;
        nz = this.prev.z;
      }
      this.ball = { x: nx, z: nz };
      this.hud.callout('WATER HAZARD', 'DROP · +1 STROKE');
      this.sfx.groan();
    } else {
      const surf = hole.surfaceAt(sim.x, sim.z);
      if (surf === S.OB) {
        this.strokes++;
        this.ball = { x: this.prev.x, z: this.prev.z };
        this.hud.callout('OUT OF BOUNDS', 'REPLAY · +1 STROKE');
        this.sfx.groan();
      } else {
        this.ball = { x: sim.x, z: sim.z };
        const d = Math.hypot(hole.pin.x - sim.x, hole.pin.z - sim.z);
        const hit = Math.hypot(sim.x - this.flight.start.x, sim.z - this.flight.start.z);
        if (wasPutt) {
          this.hud.swingTag(`${formatDistance(d)} LEFT`, 1800);
        } else if (surf === S.GREEN) {
          this.hud.callout('ON THE GREEN', `${formatDistance(d)} TO THE HOLE`, true);
          if (d < 4.5) this.sfx.applause(d < 1.5 ? 1 : 0.5);
        } else if (surf === S.FAIRWAY) {
          if (this.flight.fromTee && par > 3) this.hud.callout(`${Math.round(toYards(hit))} YARDS`, 'FAIRWAY', true);
          else this.hud.callout('FAIRWAY', `${formatDistance(d)} TO THE PIN`, true);
        } else if (surf === S.SAND) {
          this.hud.callout('BUNKER', `${formatDistance(d)} TO THE PIN`);
        } else if (surf === S.FRINGE) {
          this.hud.callout('FRINGE', `${formatDistance(d)} TO THE HOLE`, true);
        } else {
          this.hud.callout('ROUGH', `${formatDistance(d)} TO THE PIN`);
        }
      }
    }
    const max = par * 2 + 2;
    if (this.strokes >= max) {
      this.strokes = max;
      this.hud.callout('PICK IT UP', `MAX ${max} ON THIS HOLE`);
      return this.holeDone(true);
    }
    this.setupShot();
  }

  holeDone(pickedUp = false) {
    const hole = this.hole;
    const par = hole.def.par;
    this.scores.push(this.strokes);
    this.state = 'holed';
    this.holedT = 0;
    this.hud.controls(false);
    this.hud.pad.setEnabled(false);
    this.hud.setScore(this.totalToPar(), this.strokes);
    if (!pickedUp) {
      const d = this.strokes - par;
      this.hud.callout(scoreName(this.strokes, par), `HOLE ${hole.def.n} · ${this.strokes} ${this.strokes === 1 ? 'STROKE' : 'STROKES'}`, d <= 0, 3200);
      if (d <= 0) this.sfx.applause(d < 0 ? 1 : 0.5);
    }
  }

  nextHole() {
    if (this.holeIndex + 1 < COURSE.holes.length) {
      this.loadHole(this.holeIndex + 1);
      return;
    }
    this.state = 'card';
    this.hud.show(false);
    const tot = this.scores.reduce((a, b) => a + b, 0);
    const best = parseInt(store.get(BEST_KEY) || '', 10) || 0;
    const isBest = !best || tot < best;
    if (isBest) store.set(BEST_KEY, String(tot));
    this.hud.scorecard(COURSE, COURSE.holes, this.scores, best, isBest);
    this.showBest();
  }

  // ---------- cameras ----------

  addressCam(pos, look) {
    const hole = this.hole;
    const putt = this.club.head === 'putter';
    const by = hole.heightAt(this.ball.x, this.ball.z);
    const dx = Math.sin(this.heading);
    const dz = -Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = Math.sin(this.heading);
    const back = putt ? (this.portrait ? 5.2 : 3.6) : this.portrait ? 8.6 : 5.8;
    const up = putt ? (this.portrait ? 2.5 : 1.7) : this.portrait ? 3.1 : 2.1;
    const side = putt ? 0.0 : this.portrait ? 0.25 : 0.95;
    pos.set(this.ball.x - dx * back + rx * side, by + up, this.ball.z - dz * back + rz * side);
    const near = hole.treesNear(pos.x, pos.z);
    for (let i = 0; i < near.length; i++) {
      const t = near[i];
      const ox = pos.x - t.x;
      const oz = pos.z - t.z;
      const d = Math.hypot(ox, oz);
      if (d < 2.2) {
        // slide sideways, away from the trunk
        const s = ox * rx + oz * rz >= 0 ? 1 : -1;
        pos.x += rx * s * (2.2 - d);
        pos.z += rz * s * (2.2 - d);
      }
    }
    const gy = hole.heightAt(pos.x, pos.z);
    if (pos.y < gy + 0.9) pos.y = gy + 0.9;
    if (putt) {
      const ahead = clamp(this.distPin * 0.8, 1.5, 9);
      look.set(this.ball.x + dx * ahead, by + (this.portrait ? -0.9 : 0.1), this.ball.z + dz * ahead);
    } else {
      look.set(this.ball.x + dx * 42, by + (this.portrait ? -4.6 : 0.2), this.ball.z + dz * 42);
    }
  }

  updateCamera(dt) {
    const cam = this.camera;
    const hole = this.hole;
    const pos = this.tmp;
    const look = this.tmp2;
    let rate = 5;
    let lookRate = 8;
    const bp = this.world.ball.position;
    if (this.state === 'intro') {
      const u = this.introT / 6.2;
      const pin = hole.pin;
      this.addressCam(pos, look);
      if (u < 0.5) {
        const k = easeInOut(u / 0.5);
        const a0 = Math.atan2(hole.tee.x - pin.x, hole.tee.z - pin.z) - 0.7;
        const ang = a0 + k * 1.1;
        const r = lerp(40, 30, k);
        pos.set(pin.x + Math.sin(ang) * r, 0, pin.z + Math.cos(ang) * r);
        pos.y = Math.max(hole.heightAt(pos.x, pos.z), hole.waterLevel) + lerp(11, 6.5, k);
        look.set(pin.x, pin.y + 1.2, pin.z);
        if (!this.introA) this.camSnap = true;
        this.introA = true;
      } else {
        const k = easeInOut((u - 0.5) / 0.5);
        if (this.introA) this.camSnap = true;
        this.introA = false;
        const dx = Math.sin(this.heading);
        const dz = -Math.cos(this.heading);
        const ty = hole.tee.y;
        pos.lerpVectors(this.focus.set(hole.tee.x - dx * 30, ty + 17, hole.tee.z - dz * 30), pos, k);
        look.lerpVectors(this.focus.set(hole.tee.x + dx * 130, ty, hole.tee.z + dz * 130), look, k);
      }
      rate = 30;
      lookRate = 30;
    } else if (this.state === 'flight' || this.state === 'settle') {
      const f = this.flight;
      const sim = this.sim;
      pos.copy(cam.position);
      look.copy(bp);
      if (f.putt) {
        const back = this.portrait ? 4.4 : 3.5;
        pos.set(bp.x - f.dir.x * back, bp.y + (this.portrait ? 1.9 : 1.6), bp.z - f.dir.z * back);
        look.set(bp.x + f.dir.x * 1.2, bp.y, bp.z + f.dir.z * 1.2);
        rate = 1.4;
        lookRate = 6;
      } else {
        // ball cam: trail the shot all the way down, the way the old console games did
        if (f.t > 0.4) {
          let hx = sim.vx;
          let hz = sim.vz;
          const hl = Math.hypot(hx, hz);
          if (hl > 2 && sim.mode === 'air') {
            f.hx = hx / hl;
            f.hz = hz / hl;
          }
          const rolling = sim.mode !== 'air';
          const back = f.chip ? 6.5 : rolling ? 8 : 11;
          const high = f.chip ? 2.2 : rolling ? 2.6 : 3.2 + clamp(-sim.vy * 0.12, 0, 4);
          pos.set(bp.x - f.hx * back, bp.y + high, bp.z - f.hz * back);
          rate = rolling ? 2.2 : 3.2;
          // look a touch ahead of the ball so the landing area is in frame
          const lead = rolling ? 0 : 0.35;
          look.set(bp.x + sim.vx * lead, bp.y + Math.min(sim.vy, 0) * lead, bp.z + sim.vz * lead);
        }
        lookRate = 12;
      }
      const gy = Math.max(hole.heightAt(pos.x, pos.z), hole.waterLevel);
      if (pos.y < gy + 0.8) pos.y = gy + 0.8;
    } else if (this.state === 'holed') {
      const pin = hole.pin;
      const a = Math.atan2(cam.position.x - pin.x, cam.position.z - pin.z) + dt * 0.12;
      const r = clamp(Math.hypot(cam.position.x - pin.x, cam.position.z - pin.z), 5, 9);
      pos.set(pin.x + Math.sin(a) * r, pin.y + 2.2, pin.z + Math.cos(a) * r);
      look.set(pin.x, pin.y + 0.6, pin.z);
      rate = 2;
    } else {
      this.addressCam(pos, look);
      rate = 7;
      lookRate = 9;
    }
    if (this.camSnap) {
      cam.position.copy(pos);
      this.camLook.copy(look);
      this.camSnap = false;
    } else {
      const kp = 1 - Math.exp(-rate * dt);
      const kl = 1 - Math.exp(-lookRate * dt);
      cam.position.lerp(pos, kp);
      this.camLook.lerp(look, kl);
    }
    cam.lookAt(this.camLook);
    if (this.kick > 0.001) {
      this.kick *= Math.exp(-7 * dt);
      cam.fov = (this.portrait ? 60 : 44) - this.kick * 2.4;
      cam.updateProjectionMatrix();
    }
  }

  // ---------- main loop ----------

  frame() {
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.last = now;
    this.frameMs = lerp(this.frameMs, dt * 1000, 0.05);
    dt = Math.min(dt, 0.05);
    if (!this.hole || this.state === 'title' || this.state === 'loading' || this.state === 'card') return;
    this.update(dt);
    this.updateCamera(dt);
    this.world.update(dt, this.camera, this.focus);
    this.renderer.render(this.world.scene, this.camera);
    this.adaptQuality();
  }

  adaptQuality() {
    // drop resolution a notch if the device can't hold a steady frame rate
    if (this.frameMs > 27 && this.pixelRatio > 1) {
      if (++this.slowFrames > 90) {
        this.pixelRatio = Math.max(1, this.pixelRatio - 0.25);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.slowFrames = 0;
        this.frameMs = 16;
      }
    } else this.slowFrames = 0;
  }

  update(dt) {
    const sw = this.sw;
    const g = this.golfer;
    const ang = (this.ang = this.ang || { phi: 0, theta: 0 });
    const putt = this.club.head === 'putter';
    this.focus.copy(g.root.position);

    if (this.state === 'intro') {
      this.introT += dt;
      g.pose(0, 0, 0);
      if (this.introT > 6.2) this.endIntro();
      return;
    }

    if (this.state === 'aim') {
      sw.pull = damp(sw.pull, 0, 12, dt);
      this.placeGolfer();
      this.swingAngles(sw.pull, ang);
      g.pose(ang.phi + Math.sin(performance.now() * 0.0016) * 0.012, ang.theta, 0);
      this.predClock += dt;
      if (this.predDirty && this.predClock > 0.07) {
        this.predClock = 0;
        this.updatePrediction();
      }
      if (this.auto && this.auto.go) {
        this.auto.go = false;
        this.beginDownswing(this.auto.power);
      }
    } else if (this.state === 'back') {
      sw.pull = damp(sw.pull, this.hud.pad.pull, 20, dt);
      this.swingAngles(sw.pull, ang);
      g.pose(ang.phi, ang.theta, 0);
    } else if (this.state === 'down') {
      sw.tDown += dt;
      const pad = this.hud.pad;
      const auto = sw.tDown / 0.42;
      let d = Math.max(this.auto ? sw.tDown / 0.2 : pad.progress, auto);
      d = Math.min(d, sw.tDown / 0.09);
      this.swingAngles(sw.top, ang);
      const dd = clamp(d, 0, 1);
      g.pose(ang.phi * (1 - Math.pow(dd, 1.5)), ang.theta * (1 - Math.pow(dd, putt ? 1.5 : 2.6)), 0);
      if (d >= 1) this.impact();
    } else if (this.state === 'flight' || this.state === 'settle') {
      // follow-through
      sw.through = Math.min(1, sw.through + dt / (putt ? 0.5 : 0.62));
      const f = easeOutCubic(sw.through);
      if (putt) {
        const a = -PUTT_ARC * sw.F * f * 1.1;
        g.pose(a, a, smoothstep(0.5, 1, sw.through) * 0.6);
      } else {
        g.pose(-PHI_FIN * sw.F * f, -THETA_FIN * sw.F * Math.min(1, f * 1.2), smoothstep(0.08, 0.5, sw.through));
      }
      const sim = this.sim;
      const fl = this.flight;
      fl.t += dt;
      if (this.state === 'flight') {
        sim.advance(dt);
        this.world.setBall(sim.x, sim.y, sim.z);
        if (!fl.putt) this.world.trailPush(sim.x, sim.y, sim.z);
        const d = Math.hypot(sim.x - fl.start.x, sim.z - fl.start.z);
        this.hud.flight(fl.putt ? `${Math.round(toFeet(d))} FT` : `${Math.round(toYards(d))} YDS`);
        if (sim.mode !== 'air' && sim.mode !== 'roll') {
          this.state = 'settle';
          this.settleT = 0;
        }
      } else {
        this.settleT += dt;
        if (this.settleT > (sim.mode === 'holed' ? 0.5 : 1.0)) this.resolveShot();
      }
      this.focus.set(sim.x, sim.y, sim.z);
      if (fl.t < 0.6) this.focus.copy(g.root.position);
    } else if (this.state === 'holed') {
      this.holedT += dt;
      this.focus.set(this.hole.pin.x, this.hole.pin.y, this.hole.pin.z);
      if (this.holedT > 3.4) this.nextHole();
    }
  }

  // ---------- test hooks ----------

  // Swing without touching the screen: game.debugSwing(0.9, 0.05)
  debugSwing(power, dev = 0) {
    if (this.state !== 'aim') return false;
    this.auto = { power: power === undefined ? this.pRec : power, dev, go: true };
    return true;
  }

  // Find the putt line that drops, for automated play-throughs.
  debugReadPutt() {
    if (this.club.head !== 'putter') return false;
    const start = { x: this.ball.x, z: this.ball.z };
    const base = Math.atan2(this.hole.pin.x - start.x, -(this.hole.pin.z - start.z));
    let best = null;
    for (let i = -30; i <= 30; i++) {
      const h = base + i * 0.006;
      for (const pm of [1, 1.08, 0.94, 1.16]) {
        const p = Math.min(this.pRec * pm, 1.1);
        const r = simulate(this.hole, start, makeLaunch({ club: this.club, power: p, dev: 0, heading: h, lie: this.lie, puttRange: this.puttRange }), { x: 0, z: 0 }, {});
        const miss = r.mode === 'holed' ? -1 + Math.abs(i) * 0.001 : Math.hypot(r.rest.x - this.hole.pin.x, r.rest.z - this.hole.pin.z);
        if (!best || miss < best.miss) best = { miss, h, p };
      }
    }
    this.heading = best.h;
    this.predDirty = true;
    return best;
  }
}

function boot() {
  try {
    window.game = new Game();
  } catch (err) {
    const el = $('fatal');
    el.classList.remove('hidden');
    el.textContent = 'MUNI STAR needs WebGL to run. Try a recent version of Safari or Chrome. (' + err.message + ')';
    throw err;
  }
}
boot();
