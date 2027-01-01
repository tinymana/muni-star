// Ball physics: flight with drag, lift from spin and wind, bounce, roll, hazards, the cup.
// Pure numbers, no rendering, so the same code runs the real shot and the caddie's previews.

import { clamp, lerp, YD } from './util.js';
import { S } from './course.js';
export { S };

export const BALL_R = 0.02135;
export const CUP_R = 0.058;
const G = 9.81;
const KAIR = 0.01872; // air density * ball area / (2 * mass)
// where we are playing. The clubs are calibrated on Earth; other places change what happens after impact
const env = { g: G, air: KAIR, gk: 1, plug: 0 };
const DT = 1 / 180;

// Bounce and roll behaviour per surface.
const SURF = [];
SURF[S.ROUGH] = { e: 0.18, tf: 0.45, grip: 0.06, mu: 0.5 };
SURF[S.FAIRWAY] = { e: 0.33, tf: 0.62, grip: 0.2, mu: 0.27 };
SURF[S.FRINGE] = { e: 0.28, tf: 0.6, grip: 0.26, mu: 0.13 };
SURF[S.GREEN] = { e: 0.25, tf: 0.6, grip: 0.36, mu: 0.062 };
SURF[S.SAND] = { e: 0.04, tf: 0.22, grip: 0, mu: 0.95 };
SURF[S.WATER] = SURF[S.ROUGH];
SURF[S.TEE] = SURF[S.FAIRWAY];
SURF[S.OB] = SURF[S.ROUGH];
SURF[S.PATH] = { e: 0.62, tf: 0.86, grip: 0.05, mu: 0.1 };
const SPIN_GRIP = 2.8; // a green takes all of a swipe's spin, a fairway about half, rough very little
const GREEN_MU = SURF[S.GREEN].mu, DRY = SURF.map((q) => ({ ...q }));
// a soaked course: soft landings, little run
const SOAK = { [S.ROUGH]: { e: 0.13, mu: 0.6 }, [S.FAIRWAY]: { e: 0.23, tf: 0.54, mu: 0.4 }, [S.FRINGE]: { e: 0.2, mu: 0.17 }, [S.GREEN]: { e: 0.17 }, [S.PATH]: { e: 0.57 } };
export const GREEN_DECEL = GREEN_MU * G;
export const PLUGGED = 0.88; // sand in a thousand little holes
export const GREENS = (rain, night) => (rain ? 0.85 : 1) * (night ? 0.95 : 1); // how much of their speed the greens keep
export function setPlace({ g = 1, air = 1 } = {}, stimp = 8.5, rain = 0, night = 0, plug = 0, dew = 0, worn = 0) {
  env.plug = plug ? 1 : worn * 0.32; // a long day of other people's ball marks
  env.gk = g;
  env.g = G * g;
  env.air = KAIR * air * (rain ? 1.05 : 1) * (night ? 1.02 : 1);
  for (const k in SOAK) Object.assign(SURF[k], DRY[k], rain ? SOAK[k] : null);
  SURF[S.GREEN].mu = (GREEN_MU * 8.5) / (stimp * GREENS(rain, night) * (plug ? PLUGGED : 1) * (1 - 0.2 * dew));
}

const BUMP = 0.17; // how hard one of those holes can push, in metres a second a second
const y2m = (y) => y * YD;
export const CLUBS = [
  { id: 'DR', name: 'DRIVER', short: 'DR', carry: y2m(260), launch: 12.5, spin: 2700, len: 1.12, head: 'wood' },
  { id: '3W', name: '3 WOOD', short: '3W', carry: y2m(235), launch: 13.5, spin: 3500, len: 1.07, head: 'wood' },
  { id: '5W', name: '5 WOOD', short: '5W', carry: y2m(215), launch: 15, spin: 4200, len: 1.04, head: 'wood' },
  { id: '4I', name: '4 IRON', short: '4i', carry: y2m(200), launch: 16, spin: 4600, len: 0.97, head: 'iron' },
  { id: '5I', name: '5 IRON', short: '5i', carry: y2m(188), launch: 17.5, spin: 5200, len: 0.96, head: 'iron' },
  { id: '6I', name: '6 IRON', short: '6i', carry: y2m(176), launch: 19, spin: 5900, len: 0.94, head: 'iron' },
  { id: '7I', name: '7 IRON', short: '7i', carry: y2m(164), launch: 21, spin: 6600, len: 0.93, head: 'iron' },
  { id: '8I', name: '8 IRON', short: '8i', carry: y2m(151), launch: 23.5, spin: 7400, len: 0.92, head: 'iron' },
  { id: '9I', name: '9 IRON', short: '9i', carry: y2m(138), launch: 26.5, spin: 8200, len: 0.9, head: 'iron' },
  { id: 'PW', name: 'PITCHING WEDGE', short: 'PW', carry: y2m(124), launch: 30, spin: 9000, len: 0.89, head: 'iron' },
  { id: 'GW', name: 'GAP WEDGE', short: 'GW', carry: y2m(108), launch: 33, spin: 9600, len: 0.89, head: 'iron' },
  { id: 'SW', name: 'SAND WEDGE', short: 'SW', carry: y2m(92), launch: 36, spin: 10200, len: 0.88, head: 'iron' },
  { id: 'LW', name: 'LOB WEDGE', short: 'LW', carry: y2m(74), launch: 40, spin: 10600, len: 0.88, head: 'iron' },
  { id: 'PT', name: 'PUTTER', short: 'PT', carry: 0, launch: 0, spin: 0, len: 0.86, head: 'putter' },
];
export const PUTTER = CLUBS[CLUBS.length - 1];

const rpm = (v) => (v * Math.PI * 2) / 60;

function liftDrag(spinMag, speed) {
  const sr = (spinMag * BALL_R) / Math.max(speed, 0.1);
  return { cl: 0.36 * (1 - Math.exp(-9 * sr)), cd: Math.min(0.21 + 0.25 * sr, 0.46) };
}

// Flat, calm carry for a given launch. Used once at startup to calibrate the clubs.
function flatCarry(speed, launchDeg, spinRad) {
  const a = (launchDeg * Math.PI) / 180;
  let x = 0;
  let y = 0;
  let vx = speed * Math.cos(a);
  let vy = speed * Math.sin(a);
  let w = spinRad;
  for (let i = 0; i < 4000; i++) {
    const sp = Math.hypot(vx, vy);
    const { cl, cd } = liftDrag(w, sp);
    const ax = -KAIR * cd * sp * vx - KAIR * cl * sp * vy;
    const ay = -G - KAIR * cd * sp * vy + KAIR * cl * sp * vx;
    vx += ax * DT;
    vy += ay * DT;
    x += vx * DT;
    y += vy * DT;
    w *= 1 - 0.045 * DT;
    if (y < 0) return x;
  }
  return x;
}

const P_STEPS = 24; // power table 0.05 .. 1.2
for (const c of CLUBS) {
  if (c.head === 'putter') continue;
  const solve = (target, spinOf) => {
    let lo = 2;
    let hi = 95;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (flatCarry(mid, c.launch, spinOf(mid)) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  c.vFull = solve(c.carry, () => rpm(c.spin));
  c.table = [];
  for (let i = 1; i <= P_STEPS; i++) {
    const p = i * 0.05;
    c.table.push(solve(c.carry * p, (v) => rpm(c.spin) * (v / c.vFull)));
  }
}

export function clubSpeed(club, power) {
  const f = clamp(power / 0.05 - 1, 0, P_STEPS - 1.001);
  const i = Math.floor(f);
  return lerp(club.table[i], club.table[i + 1], f - i);
}

export function puttSpeed(power, rangeM) {
  return Math.sqrt(2 * GREEN_DECEL * env.gk * clamp(power, 0, 1.2) * rangeM);
}

// Turn a swing (power, thumb deviation) into a launch.
// heading: 0 = straight down -Z, positive turns right.
// mods come from the golfer's DNA and bag: { power, noise, rough, sand, spin }
// slope: how the ground tilts under the ball, from shots.js. shape: 'punch' or 'flop'
export function makeLaunch({ club, power, dev = 0, heading, lie = S.FAIRWAY, puttRange = 6, rand = null, mods = {}, slope = null, shape = null, side = 0 }) {
  const r = rand || (() => 0.5);
  const m = { power: 1, noise: 1, rough: 1, sand: 1, spin: 1, stance: 1, ...mods };
  let p = power * (club.head === 'putter' ? 1 : m.power);
  let noise = 0.007 * m.noise;
  let spinMul = m.spin;
  if (club.head !== 'putter') {
    if (lie === S.ROUGH) {
      p *= 1 - (0.12 - r() * 0.06) * m.rough;
      noise += 0.021 * m.rough;
      spinMul *= 1 - 0.4 * m.rough;
    } else if (lie === S.SAND) {
      p *= 1 - (club.id === 'SW' || club.id === 'LW' ? 0.1 : 0.22) * m.sand;
      noise += 0.033 * m.sand;
      spinMul *= 1 - 0.3 * m.sand;
    }
    if (power > 1) noise += (power - 1) * 0.45;
  }
  // a punch keeps it low and straight, a flop throws it up and is easy to catch thin
  let loft = club.launch;
  if (club.head !== 'putter') {
    if (shape === 'punch') {
      loft = Math.max(6, loft * 0.5);
      p *= 0.9;
      spinMul *= 0.5;
      noise *= 0.75;
      dev *= 0.75;
    } else if (shape === 'flop') {
      loft += 17;
      spinMul *= 1.12;
      noise = noise * 1.35 + 0.008;
      p *= 1 + (r() - 0.5) * 0.12 * m.noise;
    }
  }
  // the hill has a say: uphill sends it higher, downhill lower, and a sidehill lie pulls it down the slope, more so with a lofted club
  let pull = 0;
  if (slope && club.head !== 'putter') {
    const soft = (v) => Math.sign(v) * clamp(Math.abs(v) - 0.02, 0, 0.22), up = soft(slope.up), side = soft(slope.side), tilt = Math.hypot(up, side);
    pull = clamp(-side * Math.tan((Math.min(club.launch * 1.45, 58) * Math.PI) / 180) * 0.8, -0.13, 0.13);
    loft = clamp(loft + Math.atan(up) * (180 / Math.PI) * 0.8, 3, 78);
    p *= 1 - Math.min(0.1, tilt * 0.3);
    noise += tilt * 0.035 * m.stance;
  }
  let d = Math.abs(dev) < 0.035 ? 0 : dev - Math.sign(dev) * 0.035;
  d = clamp(d + side, -0.7, 0.7);
  const jitter = (r() - 0.5) * 2 * noise;
  const sinH = (a) => Math.sin(a);
  if (club.head === 'putter') {
    const a = heading + d * 0.1 + jitter * 0.25;
    const v = puttSpeed(p, puttRange);
    return {
      putt: true,
      pos: null,
      vel: [sinH(a) * v, 0, -Math.cos(a) * v],
      spin: [0, 0, 0],
      startAngle: a - heading,
      curve: 0,
    };
  }
  const start = d * 0.22 + jitter + pull * 0.75;
  const a = heading + start;
  const tilt = clamp(d * 1.25 + jitter * 2 + pull * 1.1, -0.6, 0.6);
  const speed = clubSpeed(club, p);
  const la = (loft * Math.PI) / 180;
  const dx = Math.sin(a);
  const dz = -Math.cos(a);
  const spinRad = rpm(club.spin) * (speed / club.vFull) * spinMul;
  // backspin axis is the "right" vector; tilting it down curves the ball right
  const rx = Math.cos(a);
  const rz = Math.sin(a);
  return {
    putt: false,
    vel: [dx * Math.cos(la) * speed, Math.sin(la) * speed, dz * Math.cos(la) * speed],
    spin: [rx * Math.cos(tilt) * spinRad, -Math.sin(tilt) * spinRad, rz * Math.cos(tilt) * spinRad],
    startAngle: start,
    curve: tilt,
  };
}

const grad = { x: 0, z: 0 };

// which way a green full of holes nudges a ball here. The same holes for everybody
const nub = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
function bobble(x, z, k) {
  x *= 9; z *= 9;
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  return lerp(lerp(nub(i + k, j), nub(i + 1 + k, j), u), lerp(nub(i + k, j + 1), nub(i + 1 + k, j + 1), u), v);
}
export class BallSim {
  constructor(hole, wind, opts = {}) {
    this.hole = hole;
    this.wind = wind || { x: 0, z: 0 };
    this.trees = opts.trees !== false;
    this.cup = opts.cup !== false;
    this.cupR = CUP_R * (opts.cupMul || 1);
    this.onEvent = opts.onEvent || null;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.wx = 0;
    this.wy = 0;
    this.wz = 0;
    this.mode = 'rest';
    this.time = 0;
    this.shotId = 0;
    this.bounces = 0;
    this.firstLand = null;
    this.apex = 0;
    this.lastDry = { x: 0, z: 0 };
    this.inTree = null;
    this.surface = S.FAIRWAY;
    this.tick = 0;
  }

  place(x, z) {
    this.x = x;
    this.z = z;
    this.y = this.hole.heightAt(x, z) + BALL_R;
    this.vx = this.vy = this.vz = 0;
    this.mode = 'rest';
  }

  launch(l, shotId = 0) {
    this.vx = l.vel[0];
    this.vy = l.vel[1];
    this.vz = l.vel[2];
    this.wx = l.spin[0];
    this.wy = l.spin[1];
    this.wz = l.spin[2];
    this.mode = l.putt ? 'roll' : 'air';
    this.bite = this.hook = 0;
    this.bounceDir = null;
    this.time = 0;
    this.bounces = 0;
    this.firstLand = null;
    this.apex = this.y;
    this.startY = this.y;
    this.inTree = null;
    this.shotId = shotId;
    this.tick = 0;
    this.lastDry.x = this.x;
    this.lastDry.z = this.z;
    this.surface = this.hole.surfaceAt(this.x, this.z);
  }

  emit(type, data) {
    if (this.onEvent) this.onEvent(type, data);
  }

  // Mid-air spin from the player's swipes, one unit a swipe. back > 0 bites and zips back, back < 0 runs on, side > 0 curves right.
  // It bends the flight a little; most of it is saved for the ground, where you can see it.
  addSpin(back, side) {
    if (this.mode !== 'air') return;
    const h = Math.hypot(this.vx, this.vz) || 1;
    const rx = -this.vz / h;
    const rz = this.vx / h;
    this.bite = (this.bite || 0) + back;
    if (back > 0) {
      this.wx += rx * 22 * back;
      this.wz += rz * 22 * back;
    } else if (back < 0) {
      this.wx *= 0.93;
      this.wz *= 0.93;
    }
    this.wy -= side * 34;
    this.hook = (this.hook || 0) + side;
  }
  // what is left of those swipes when the ball meets the ground
  grab(sv) {
    const b = this.bite || 0, s = this.hook || 0;
    if ((!b && !s) || !this.bounceDir) return;
    const [ux, uz] = this.bounceDir, g = clamp(sv.grip * SPIN_GRIP, 0, 1.15);
    const less = (v, m) => Math.sign(v) * m * (1 - Math.exp(-Math.abs(v) / m)); // each swipe adds a little less than the last
    const dv = b > 0 ? -less(b, 3) * 0.98 * g : -less(b, 3) * (sv.grip < 0.1 ? 0.8 : 0.25 + 6 * sv.mu), k = less(s, 3) * 0.42 * g;
    this.vx += ux * dv - uz * k;
    this.vz += uz * dv + ux * k;
    // even the best wedge only comes back so far
    const v = this.vx * ux + this.vz * uz, over = b > 0 ? Math.min(0, v + 3) : 0;
    this.vx -= ux * over;
    this.vz -= uz * over;
    this.bite = b * 0.5;
    this.hook = s * 0.4;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy, this.vz);
  }

  step() {
    if (this.mode === 'air') this.stepAir();
    else if (this.mode === 'roll') this.stepRoll();
    this.time += DT;
    this.tick++;
    if (this.time > 45 && (this.mode === 'air' || this.mode === 'roll')) this.settle();
  }

  // advance by a frame's worth of time
  advance(dt, each) {
    let n = Math.min(Math.ceil(dt / DT), 12);
    while (n-- > 0 && (this.mode === 'air' || this.mode === 'roll')) {
      if (each) each();
      this.step();
    }
  }

  settle() {
    this.vx = this.vy = this.vz = 0;
    this.surface = this.hole.surfaceAt(this.x, this.z);
    this.mode = 'rest';
    this.emit('rest', {});
  }

  stepAir() {
    const hole = this.hole;
    // the wind is lighter down low, which is what a punch is for
    const low = lerp(0.35, 1, Math.min(1, Math.max(0, this.y - this.startY) / 16));
    const rvx = this.vx - this.wind.x * low;
    const rvz = this.vz - this.wind.z * low;
    const rvy = this.vy;
    const sp = Math.hypot(rvx, rvy, rvz);
    const wm = Math.hypot(this.wx, this.wy, this.wz);
    const { cl, cd } = liftDrag(wm, sp);
    let ax = -env.air * cd * sp * rvx;
    let ay = -env.g - env.air * cd * sp * rvy;
    let az = -env.air * cd * sp * rvz;
    if (wm > 1) {
      const k = (env.air * cl * sp) / wm;
      ax += k * (this.wy * rvz - this.wz * rvy);
      ay += k * (this.wz * rvx - this.wx * rvz);
      az += k * (this.wx * rvy - this.wy * rvx);
    }
    this.vx += ax * DT;
    this.vy += ay * DT;
    this.vz += az * DT;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    this.z += this.vz * DT;
    const decay = 1 - 0.045 * DT;
    this.wx *= decay;
    this.wy *= decay;
    this.wz *= decay;
    if (this.y > this.apex) this.apex = this.y;

    if (this.tick % 6 === 0 && hole.inBounds(this.x, this.z) && !hole.isWater(this.x, this.z)) {
      this.lastDry.x = this.x;
      this.lastDry.z = this.z;
    }

    if (this.trees) this.checkTrees();
    if (hole.tops) this.checkTops(false);

    const gy = hole.heightAt(this.x, this.z);
    if (hole.hasWater && this.y - BALL_R < hole.waterLevel && gy < hole.waterLevel && hole.isWater(this.x, this.z)) {
      this.y = hole.waterLevel;
      if (!this.firstLand) this.firstLand = { x: this.x, y: this.y, z: this.z };
      this.mode = 'water';
      this.surface = S.WATER;
      this.emit('water', {});
      return;
    }
    if (this.y - BALL_R <= gy) this.bounce(gy);
  }

  checkTrees() {
    const list = this.hole.treesNear(this.x, this.z);
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      const dx = this.x - t.x;
      const dz = this.z - t.z;
      const dh2 = dx * dx + dz * dz;
      if (dh2 > t.r * t.r) continue;
      const dy = this.y - t.cy;
      const inside = dh2 / (t.r * t.r) + (dy * dy) / (t.rv * t.rv) < 0.8;
      if (inside) {
        if (this.inTree === t) continue;
        this.inTree = t;
        // deterministic per tree and shot, so previews and the real shot agree
        const h = Math.abs(Math.sin(t.x * 12.9898 + t.z * 78.233 + this.shotId * 37.719) * 43758.5453) % 1;
        const dense = t.sp === 'palm' ? 0.35 : 0.72;
        if (h < dense) {
          const keep = 0.18 + h * 0.3;
          const ang = (h * 7.3 - Math.floor(h * 7.3) - 0.5) * 1.4;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const nvx = (this.vx * c - this.vz * s) * keep;
          const nvz = (this.vx * s + this.vz * c) * keep;
          this.vx = nvx;
          this.vz = nvz;
          this.vy *= 0.25;
          this.wx = this.wy = this.wz = 0;
          this.emit('tree', {});
        }
      } else if (this.y < t.cy - t.rv * 0.6 && this.y < t.y + t.h && dh2 < (t.tr + 0.06) * (t.tr + 0.06)) {
        // trunk
        const d = Math.sqrt(dh2) || 0.01;
        const nx = dx / d;
        const nz = dz / d;
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= 1.4 * vn * nx;
          this.vz -= 1.4 * vn * nz;
          this.vx *= 0.6;
          this.vz *= 0.6;
          this.wx = this.wy = this.wz = 0;
          this.emit('trunk', {});
        }
      }
    }
  }

  // roofs and parked cars. Only on the one hole that goes over them, so nothing else ever sees this
  checkTops(rolling) {
    const T = this.hole.tops, h = T.at(this.x, this.z), low = this.y - BALL_R;
    if (low > h || h - this.hole.heightAt(this.x, this.z) < 0.2) return;
    const e = 0.26, deep = rolling || h - low > 0.55;
    let nx = (T.at(this.x - e, this.z) - T.at(this.x + e, this.z)) / (2 * e), nz = (T.at(this.x, this.z - e) - T.at(this.x, this.z + e)) / (2 * e), ny = deep ? 0.12 : 1;
    if (deep && Math.hypot(nx, nz) < 0.2) [nx, nz] = [-this.vx, -this.vz];
    if (rolling) ny = 0;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const vn = this.vx * nx + this.vy * ny + this.vz * nz;
    if (vn < 0) {
      // out the way it came in, slower
      this.x -= this.vx * DT * 1.2;
      this.z -= this.vz * DT * 1.2;
      if (!rolling) this.y -= this.vy * DT * 1.2;
      const k = rolling ? 0.7 : 0.82, r = rolling ? 0.35 : 0.48;
      this.vx = (this.vx - vn * nx) * k - r * vn * nx;
      this.vz = (this.vz - vn * nz) * k - r * vn * nz;
      this.vy = rolling ? 0 : (this.vy - vn * ny) * k - r * vn * ny;
      this.wx *= 0.3;
      this.wy *= 0.3;
      this.wz *= 0.3;
      this.emit('roof', { impact: -vn, h });
    }
    if (rolling) return;
    if (!deep && this.y < h + BALL_R) this.y = h + BALL_R;
    // nothing stays up there. It finds the edge
    const s = Math.hypot(this.vx, this.vz);
    if (!deep && s < 1.1) {
      const p = this.hole.pin, ax = this.x - p.x, az = this.z - p.z, a = Math.hypot(ax, az) || 1, g = Math.hypot(nx, nz) > 0.05;
      this.vx = (g ? nx / Math.hypot(nx, nz) : -ax / a) * 1.3;
      this.vz = (g ? nz / Math.hypot(nx, nz) : -az / a) * 1.3;
    }
  }

  bounce(gy) {
    const hole = this.hole;
    hole.gradAt(this.x, this.z, grad);
    const nl = Math.hypot(grad.x, 1, grad.z);
    const nx = -grad.x / nl;
    const ny = 1 / nl;
    const nz = -grad.z / nl;
    const surf = hole.surfaceAt(this.x, this.z);
    const sv = SURF[surf];
    this.y = gy + BALL_R;
    const vn = this.vx * nx + this.vy * ny + this.vz * nz;
    if (!this.firstLand) this.firstLand = { x: this.x, y: this.y, z: this.z };
    const impact = Math.abs(vn);

    // dunk it
    const p = hole.pin;
    if (this.cup && Math.hypot(this.x - p.x, this.z - p.z) < this.cupR * 1.1 && this.speed < 14) {
      this.hole_in();
      return;
    }

    if (!this.bounceDir) {
      const h = Math.hypot(this.vx, this.vz) || 1;
      this.bounceDir = [this.vx / h, this.vz / h];
    }
    let tx = this.vx - vn * nx;
    let ty = this.vy - vn * ny;
    let tz = this.vz - vn * nz;
    // friction on the spinning ball: backspin checks it, topspin releases it
    const cx = this.wy * nz - this.wz * ny;
    const cy = this.wz * nx - this.wx * nz;
    const cz = this.wx * ny - this.wy * nx;
    const g = sv.grip * BALL_R * Math.min(1, impact / 6 + 0.35);
    tx = tx * sv.tf + cx * g;
    ty = ty * sv.tf + cy * g;
    tz = tz * sv.tf + cz * g;
    const e = sv.e * clamp(1.15 - impact / 40, 0.55, 1);
    this.vx = tx - e * vn * nx;
    this.vy = ty - e * vn * ny;
    this.vz = tz - e * vn * nz;
    this.grab(sv);
    this.wx *= 0.45;
    this.wy *= 0.45;
    this.wz *= 0.45;
    this.bounces++;
    this.surface = surf;
    this.emit('bounce', { surface: surf, impact, first: this.bounces === 1 });
    if (Math.abs(this.vy) < 0.9 || surf === S.SAND) {
      this.vy = 0;
      this.mode = 'roll';
    }
  }

  hole_in() {
    const p = this.hole.pin;
    this.x = p.x;
    this.z = p.z;
    this.y = p.y - 0.08;
    this.vx = this.vy = this.vz = 0;
    this.mode = 'holed';
    this.emit('holed', {});
  }

  stepRoll() {
    const hole = this.hole;
    if (this.tick % 3 === 0) {
      this.surface = hole.surfaceAt(this.x, this.z);
      if (this.surface === S.WATER) {
        this.y = hole.waterLevel;
        this.mode = 'water';
        this.emit('water', {});
        return;
      }
      if (this.surface !== S.OB) {
        this.lastDry.x = this.x;
        this.lastDry.z = this.z;
      }
    }
    const sv = SURF[this.surface];
    hole.gradAt(this.x, this.z, grad);
    let ax = -env.g * grad.x;
    let az = -env.g * grad.z;
    if (env.plug && this.surface === S.GREEN && this.vx * this.vx + this.vz * this.vz > 0.01) {
      ax += bobble(this.x, this.z, 0) * BUMP * env.gk * env.plug;
      az += bobble(this.x, this.z, 57) * BUMP * env.gk * env.plug;
    }
    const sp = Math.hypot(this.vx, this.vz);
    const fr = sv.mu * env.g;
    if (sp < fr * DT * 1.5 + 0.02) {
      if (Math.hypot(ax, az) < fr * 1.1) {
        // the cup also grabs a ball that dies at the edge
        const p = hole.pin;
        if (this.cup && Math.hypot(this.x - p.x, this.z - p.z) < this.cupR * 1.15) return this.hole_in();
        this.settle();
        return;
      }
    } else {
      ax -= (fr * this.vx) / sp;
      az -= (fr * this.vz) / sp;
    }
    this.vx += ax * DT;
    this.vz += az * DT;
    this.x += this.vx * DT;
    this.z += this.vz * DT;
    if (hole.tops) this.checkTops(true);
    this.y = hole.heightAt(this.x, this.z) + BALL_R;

    // the cup
    const p = hole.pin;
    const dx = this.x - p.x;
    const dz = this.z - p.z;
    const d = Math.hypot(dx, dz);
    if (this.cup && d < this.cupR) {
      const off = d / this.cupR;
      const vmax = 1.5 * (1 - 0.65 * off * off);
      if (sp < vmax) return this.hole_in();
      if (!this.lipped) {
        this.lipped = true;
        // lip out: nudge sideways and scrub speed
        const side = dx * this.vz - dz * this.vx > 0 ? 1 : -1;
        const a = side * 0.35 * off;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const nvx = (this.vx * c - this.vz * s) * 0.75;
        const nvz = (this.vx * s + this.vz * c) * 0.75;
        this.vx = nvx;
        this.vz = nvz;
        this.emit('lip', {});
      }
    } else if (d > this.cupR * 2) {
      this.lipped = false;
    }
  }
}

// A green with more than one hole in it: a ball only ever cares about the nearest
export const manyCups = (c, cups, s) => Object.create(c, { pin: { get: () => cups.reduce((a, q) => (Math.hypot(q.x - s.x, q.z - s.z) < Math.hypot(a.x - s.x, a.z - s.z) ? q : a)) } });

// Run a whole shot with nobody watching. Returns the path and where it ends up.
export function simulate(hole, start, launch, wind, opts = {}) {
  const sim = new BallSim(hole, wind, { trees: !!opts.trees, cup: opts.cup !== false });
  sim.place(start.x, start.z);
  sim.launch(launch, opts.shotId || 0);
  const pts = [];
  const every = opts.every || 6;
  let n = 0;
  let landIndex = -1;
  while ((sim.mode === 'air' || sim.mode === 'roll') && n < 9000) {
    if (n % every === 0) pts.push(sim.x, sim.y, sim.z);
    sim.step();
    if (landIndex < 0 && sim.firstLand) landIndex = pts.length / 3;
    n++;
  }
  pts.push(sim.x, sim.y, sim.z);
  return {
    pts,
    landIndex,
    land: sim.firstLand || { x: sim.x, y: sim.y, z: sim.z },
    rest: { x: sim.x, y: sim.y, z: sim.z },
    mode: sim.mode,
    apex: sim.apex - sim.startY,
    time: sim.time,
  };
}
