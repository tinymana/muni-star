// Golf carts do what they like. Step out of one that is still moving on a hill and it carries on without you, now and then into the lake.
// They beep when they back up, they slide on wet paths, and somewhere out there a sprinkler has been waiting for you.
// None of it ever touches a ball.
import * as THREE from 'three';
import { S, courseInfo } from './course.js';
import { clamp } from './util.js';

const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TOW = 30; // what it costs to have it fished out, times what the course is worth
const STEEP = 0.045, FAST = 2.9; // you can jog a little faster than it rolls
const DRAG = { [S.PATH]: 0.04, [S.FAIRWAY]: 0.08, [S.ROUGH]: 0.13, [S.FRINGE]: 0.08, [S.GREEN]: 0.05, [S.TEE]: 0.06, [S.OB]: 0.3, [S.SAND]: 3 };
const REACH = 8.5;

export class Unruly {
  constructor(G) {
    const r = G.round, P = G.planned() || {};
    this.G = G;
    this.calm = !!r.cup; // a tournament is a tournament
    this.r = r.rig || (r.rig = { sunk: 0, squeak: -1, hose: P.hose ?? -1 });
    this.t = this.beepT = 0;
    this.pools = [];
    this.drops = new Drips(G.world);
    if (this.calm) return;
    G.sfx.line('wild');
    G.sfx.line('start');
    if (G.course.hasWater) G.sfx.line('kid');
  }
  dispose() {
    this.clear();
    this.towel();
    this.drops.dispose();
    this.G.sfx.near('sprinkler', 0);
  }
  clear() {
    const K = this.G.cart;
    this.pools.forEach((p) => { p.m.removeFromParent(); p.m.geometry.dispose(); });
    this.pools = [];
    if (this.hose) this.hose.dispose();
    this.hose = this.loose = this.under = null;
    K.loose = K.gone = false;
    K.slide = 0;
    K.g.visible = true;
  }
  hole(i) {
    this.clear();
    if (this.calm) return;
    if (this.G.sky.r && !this.G.moon) this.puddles();
    if (this.r.hose === i && !this.G.sky.r) this.pipe();
  }
  sound(k, g = 0.8) {
    return this.G.sfx.play(k, g, { sheet: 'wild' });
  }
  slope() {
    const K = this.G.cart, g = this.G.course.gradAt(K.x, K.z, {});
    return g.x * Math.sin(K.yaw) + g.z * Math.cos(K.yaw);
  }

  // ---------- it gets away ----------
  // you have just stepped out. v: how fast it was still going
  left(v, braked) {
    if (this.calm || braked || Math.abs(v) < 0.35 || Math.abs(this.slope()) < STEEP) return;
    this.loose = { t: 0 };
  }
  // back in the seat while it was moving
  caught() {
    if (!this.loose) return;
    const on = this.loose.on;
    this.loose = null;
    this.G.cart.loose = false;
    if (on) this.G.say('Got it. Stop all the way before you step out.', 3000);
  }
  run(dt) {
    const G = this.G, K = G.cart, c = G.course, q = this.loose, g = c.gradAt(K.x, K.z, {}), fx = Math.sin(K.yaw), fz = Math.cos(K.yaw), s = g.x * fx + g.z * fz, pull = G.moon ? 1.1 : 3.2;
    q.t += dt;
    if (q.t < 0.7) return;
    if (!q.on) {
      q.on = true;
      K.loose = true;
      K.v = -Math.sign(s) * 0.3;
      G.sfx.bump(0.4);
      G.sfx.speak('start', 'rolling');
      G.say(G.words('rolling'), 2600);
    }
    const drag = DRAG[(K.surface = c.surfaceAt(K.x, K.z))] ?? 0.1;
    K.v = clamp(K.v - s * pull * dt, -FAST, FAST);
    K.v = Math.abs(K.v) <= drag * dt ? 0 : K.v - Math.sign(K.v) * drag * dt;
    // the front wheels fall off to whichever side is lower
    const turn = wrap(Math.atan2(-g.x, -g.z) + (K.v < 0 ? Math.PI : 0) - K.yaw);
    K.yaw += turn * Math.min(1, 0.22 * Math.abs(K.v) * dt);
    K.steer += (clamp(-turn, -0.7, 0.7) - K.steer) * Math.min(1, 3 * dt);
    const nx = K.x + Math.sin(K.yaw) * K.v * dt, nz = K.z + Math.cos(K.yaw) * K.v * dt, me = G.state === 'walk' ? G.me : null;
    const wall = c.treesNear(nx, nz).some((t) => hyp(t.x - nx, t.z - nz) < t.tr + 0.95) || !c.inBounds(nx, nz, 4) || c.data.pads.some(([px, pz, rx, rz]) => rx > 6 && rz > 6 && Math.abs(nx - px) < rx - 5 && Math.abs(nz - pz) < rz - 5);
    if (wall) return this.halt(Math.abs(K.v) > 0.8 ? 'bump' : '');
    if (me) {
      const x = (me.x - nx) * Math.cos(K.yaw) - (me.z - nz) * Math.sin(K.yaw), z = (me.x - nx) * Math.sin(K.yaw) + (me.z - nz) * Math.cos(K.yaw);
      if (Math.abs(x) < 0.7 && Math.abs(z) < 1.5 && Math.sign(z) === Math.sign(K.v)) {
        G.flinch = 0.75;
        this.halt('bump');
        return void G.say('You stopped it. With your body.', 3000);
      }
    }
    [K.x, K.z] = [nx, nz];
    K.settle(1 - Math.exp(-12 * dt), dt);
    if (c.isWater(nx, nz) && c.dist(nx, nz, 3) < -0.3) return this.sink();
    if ((q.t > 1.6 && Math.abs(K.v) < 0.05 && Math.abs(s) * pull <= drag) || q.t > 45) this.halt();
  }
  halt(how) {
    const K = this.G.cart;
    K.v = 0;
    K.loose = false;
    this.loose = null;
    if (how) this.G.sfx.bump(0.8);
    this.G.keep();
  }
  sink() {
    const G = this.G, K = G.cart;
    this.loose = null;
    K.loose = false;
    K.gone = true;
    this.under = { t: 0, n: 0, x: K.x, z: K.z, v: K.v };
    this.r.sunk++;
    G.career.g.dunk = (G.career.g.dunk || 0) + 1;
    G.sfx.splash();
    this.sound('sink', 0.9);
  }
  drown(dt) {
    const G = this.G, K = G.cart, c = G.course, q = this.under, top = c.waterLevel;
    q.t += dt;
    if (q.t < 4.4) {
      const v = q.v * Math.max(0, 1 - q.t / 3);
      K.x += Math.sin(K.yaw) * v * dt;
      K.z += Math.cos(K.yaw) * v * dt;
      K.v = v;
      K.settle(1 - Math.exp(-6 * dt), dt);
      K.g.position.y = Math.min(K.y, top) - 2.1 * (q.t / 4.4) ** 1.7;
      K.g.rotation.x += Math.sign(q.v) * 0.1 * q.t;
      if (q.t > q.n * 0.9) {
        q.n++;
        G.world.burst(K.x, top + 0.05, K.z, { x: 0, z: 0 }, 'water');
      }
      if (q.t > 1.1 && !q.told) {
        q.told = true;
        G.sfx.speak('start', 'sunk');
        G.say(G.words('sunk'), 3200);
      }
      return;
    }
    if (!q.paid) {
      const g = G.career.g, fee = Math.min(g.money, TOW * courseInfo(c.id).k);
      q.paid = true;
      g.money -= fee;
      G.say(fee ? `The kid is wading in after it. That is $${fee}.` : 'The kid is wading in after it. You owe him.', 4000);
      K.g.visible = false;
      this.park();
      G.keep();
    }
    if (q.t < 11 || G.state !== 'walk' || G.sfx.talking || G.asking || G.callOn || G.stuck_) return;
    this.under = null;
    this.park();
    K.gone = false;
    K.g.visible = true;
    this.r.squeak = G.round.i + 1;
    this.drip = 16;
    G.sfx.speak('kid', 'cart');
    G.say('\u201cI fished your cart out. It squeaks now.\u201d', 3400);
    G.keep();
  }
  // brought round behind you, on something flat and dry
  park() {
    const G = this.G, K = G.cart, c = G.course, m = G.me, a0 = (G.camYaw || 0) + Math.PI, q = G.hole;
    for (const d of [8, 10, 13, 17]) for (const o of [0.35, -0.35, 0.8, -0.8, 0, 1.3, -1.3]) {
      const x = m.x + Math.sin(a0 + o) * d, z = m.z + Math.cos(a0 + o) * d, g = c.gradAt(x, z, {});
      if (![S.PATH, S.FAIRWAY, S.ROUGH].includes(c.surfaceAt(x, z)) || c.dist(x, z, 3) < 3 || !c.inBounds(x, z, 6) || hyp(g.x, g.z) > 0.14 || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 1.8)) continue;
      return K.place(x, z, Math.atan2(m.x - x, m.z - z) + 0.5);
    }
    // nowhere good close by: the nearest bit of path
    const way = c.data.paths.flat().filter(([x, z]) => c.surfaceAt(x, z) === S.PATH && c.dist(x, z, 3) > 2).map(([x, z]) => [hyp(x - m.x, z - m.z), x, z]).filter(([d]) => d > 5).sort((a, b) => a[0] - b[0])[0] || [0, ...q.cart];
    K.place(way[1], way[2], Math.atan2(m.x - way[1], m.z - way[2]));
  }

  // ---------- the path after rain ----------
  puddles() {
    const c = this.G.course, q = this.G.hole, W = this.G.world, near = [];
    for (const L of c.data.paths) for (let i = 1; i < L.length - 1; i++) {
      const [x, z] = L[i];
      if (c.surfaceAt(x, z) !== S.PATH || hyp(x - q.cart[0], z - q.cart[1]) < 20 || !q.route.some(([a, b]) => hyp(a - x, b - z) < 42)) continue;
      near.push({ x, z, yaw: Math.atan2(L[i + 1][0] - L[i - 1][0], L[i + 1][1] - L[i - 1][1]) });
    }
    this.poolMat = this.poolMat || new THREE.MeshStandardMaterial({ color: 0x14181b, roughness: 0.04, metalness: 0, envMap: W.env, envMapIntensity: 0.8, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    while (near.length && this.pools.length < 3) {
      const p = near.splice(Math.floor(Math.random() * near.length), 1)[0];
      if (this.pools.some((o) => hyp(o.x - p.x, o.z - p.z) < 38)) continue;
      p.m = pool(c, p, this.poolMat);
      W.scene.add(p.m);
      this.pools.push(p);
    }
  }
  splashes() {
    const G = this.G, K = G.cart;
    if (G.state !== 'drive') return;
    for (const p of this.pools) {
      const on = hyp(K.x - p.x, K.z - p.z) < 1.5;
      if (on && !p.on && Math.abs(K.v) > 1.6) {
        this.sound('puddle', clamp(Math.abs(K.v) / 7, 0.3, 0.9)) || G.sfx.splash();
        G.world.burst(K.x, K.y + 0.08, K.z, { x: Math.sin(K.yaw) * K.v * 0.2, z: Math.cos(K.yaw) * K.v * 0.2 }, 'water');
        if (Math.abs(K.v) > 4) {
          K.slide = 1.2;
          K.spin = (Math.random() < 0.5 ? -1 : 1) * clamp(Math.abs(K.v) / 9, 0.45, 1);
          G.hint('puddle', 'Puddles are slippery. Slow down for them, or do not.', 3600);
        }
      }
      p.on = on;
    }
  }

  // ---------- the sprinkler ----------
  // in the rough beside the fairway, about halfway, throwing water across it
  pipe() {
    const c = this.G.course, L = this.G.hole.route, n = L.length;
    for (const f of [0.5, 0.42, 0.58, 0.35, 0.65]) for (const sg of Math.random() < 0.5 ? [1, -1] : [-1, 1]) {
      const i = clamp(Math.round(f * n), 1, n - 2), a = Math.atan2(L[i + 1][0] - L[i - 1][0], L[i + 1][1] - L[i - 1][1]) + (Math.PI / 2) * sg;
      for (let d = 4; d < 34; d += 0.8) {
        const x = L[i][0] + Math.sin(a) * d, z = L[i][1] + Math.cos(a) * d;
        if (c.surfaceAt(x, z) !== S.ROUGH) continue;
        if (c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 1.6) || c.dist(x, z, 3) < 6 || c.dist(x, z, 1) < 7.5) break;
        this.hose = new Hose(this.G.world, x, c.heightAt(x, z), z, a + Math.PI, this.G.sky.n ? 0.12 : 0.95);
        return;
      }
    }
  }
  water(dt) {
    const G = this.G, H = this.hose, p = G.state === 'drive' ? G.cart : G.me, d = hyp(p.x - H.x, p.z - H.z);
    if (!H.on && G.teed && d < 34 && ['walk', 'drive'].includes(G.state)) H.on = true;
    // whoever turns it off when you are over the ball is a golfer
    const go = H.on && !['aim', 'back', 'down', 'fly'].includes(G.state);
    H.step(dt, go);
    G.sfx.near('sprinkler', H.k > 0.3 ? clamp(9 / Math.max(d, 6), 0, 1) * 0.6 : 0);
    if (H.k < 0.8 || d > REACH || d < 0.6 || this.soak > 0 || !['walk', 'drive'].includes(G.state)) return;
    if (Math.abs(wrap(Math.atan2(p.x - H.x, p.z - H.z) - H.angle(H.t - d * 0.05))) > 0.13) return;
    this.wet();
  }
  wet() {
    const G = this.G;
    this.soak = 45;
    G.sfx.splash();
    G.flinch = G.state === 'walk' ? 0.75 : 0;
    G.say(['Soaked.', 'Soaked. In your good shirt.', 'Right in the ear.'][Math.floor(Math.random() * 3)], 2600);
    if (navigator.vibrate) navigator.vibrate(40);
    // wet cloth is darker, and it shines
    this.cloth = Object.entries(G.man.meshes).filter(([n]) => /^(polo|shirtOut|hoodie|hood|collar|placket|pants|shorts|skirt|cargo|cap|bucket|beanie|flat|visor)/.test(n)).map(([, m]) => m.material).filter((m, i, a) => m.color && a.indexOf(m) === i).map((m) => ({ m, c: m.color.clone(), r: m.roughness }));
    this.dry(1);
  }
  dry(k) {
    for (const q of this.cloth || []) {
      q.m.color.copy(q.c).multiplyScalar(1 - 0.42 * k);
      q.m.roughness = q.r * (1 - 0.55 * k);
    }
  }
  towel() {
    this.dry(0);
    this.cloth = null;
    this.soak = 0;
  }

  // ---------- every frame ----------
  tick(dt) {
    const G = this.G, K = G.cart, drive = G.state === 'drive';
    this.t += dt;
    // the beeper. It is as loud as a real one, and everybody can hear it
    if (drive && K.v < -0.3) {
      this.beepT -= dt;
      if (this.beepT <= 0) {
        this.beepT = 0.78;
        G.sfx.backup();
        this.beeps = (this.beeps || 0) + 1;
        if (this.beeps % 2) {
          if (G.crew && G.crew.say) G.crew.say({ k: 'bk' });
          if (G.town) G.town.say({ k: 'bk' });
        }
      }
    } else if (K.v > -0.1) this.beepT = this.beeps = 0;
    if (this.calm) return;
    if (this.loose) this.run(dt);
    if (this.under) this.drown(dt);
    // you would look at it too
    const q = (this.loose && this.loose.on) || (this.under && this.under.t < 4.8) ? K : null;
    if (q) G.eye = { x: q.x, z: q.z, y: Math.max(q.g.position.y, this.under ? G.course.waterLevel : -1e9) + 0.75, h: 1.9 };
    else if (this.saw) G.eye = null;
    this.saw = q;
    if (this.pools.length) this.splashes();
    if (this.hose) this.water(dt);
    // it has not been the same since the lake
    if (drive && this.r.squeak >= G.round.i && Math.abs(K.v) > 0.6) {
      this.roll = (this.roll || 0) + Math.abs(K.v) * dt;
      if (this.roll > 2.6) {
        this.roll = 0;
        G.sfx.squeak();
      }
    }
    if (this.soak > 0) {
      this.soak -= dt;
      if (this.soak <= 0) this.towel();
      else if (this.soak < 15) this.dry(this.soak / 15);
    }
    const mine = this.soak > 12, cart = (this.drip = Math.max(0, (this.drip || 0) - dt)) > 0;
    if (mine) this.drops.step(dt, drive ? K.x : G.me.x, (drive ? K.y : G.course.heightAt(G.me.x, G.me.z)) + 1.05, drive ? K.z : G.me.z, 0.24, 1);
    else this.drops.step(dt, K.x, K.y + 0.5, K.z, 0.75, cart ? 1 : 0);
  }
}

// somebody else is backing up over there
export const heard = (G, far) => {
  const g = clamp(1 - far / 110, 0, 1) * 0.6;
  if (g <= 0.02) return;
  G.sfx.backup(g);
  setTimeout(() => G.sfx.backup(g), 780);
};

function pool(c, p, mat) {
  const N = 22, P = [], I = [], s = Math.sin(p.yaw), q = Math.cos(p.yaw), y = (x, z) => c.heightAt(x, z) + 0.016, seed = Math.random() * 9;
  P.push(p.x, y(p.x, p.z), p.z);
  for (const k of [0.55, 1]) for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, r = k * (1 + 0.16 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 3 + seed * 2)), u = Math.cos(a) * r * 0.92, v = Math.sin(a) * r * 1.5, x = p.x + u * q + v * s, z = p.z - u * s + v * q;
    P.push(x, y(x, z), z);
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = 1 + i, b = 1 + j, d = a + N, e = b + N;
    I.push(0, b, a, a, b, d, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.renderOrder = 2;
  return m;
}

// one head, one jet, back and forth
const SWING = 1.05, BEAT = 0.62;
class Hose {
  constructor(world, x, y, z, yaw, light) {
    Object.assign(this, { x, y, z, yaw, t: 0, k: 0, on: false });
    const N = 900, a = new Float32Array(N * 3), P = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) a[i] = Math.random();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('a', new THREE.BufferAttribute(a, 3));
    this.u = { uT: { value: 0 }, uK: { value: 0 }, uYaw: { value: yaw }, uL: { value: light }, uH: { value: innerHeight * 0.9 } };
    this.g = new THREE.Group();
    this.jet = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      // each drop left the head a little while ago, when it was pointing somewhere else
      vertexShader: `attribute vec3 a; uniform float uT, uK, uYaw, uH; varying float vA;
        void main() {
          float t = fract(a.x + uT * 0.95), T = uT - t * 1.05, ang = uYaw + ${SWING.toFixed(2)} * sin(T * ${BEAT.toFixed(2)}) + (a.y - 0.5) * (0.05 + 0.10 * t);
          float far = (${REACH.toFixed(1)} + 1.2) * uK * (0.80 + 0.26 * a.z) * t, up = 0.12 + uK * 7.2 * t * (1.0 - t) * (0.72 + 0.4 * a.z) - 0.1 * t;
          vec4 mv = modelViewMatrix * vec4(sin(ang) * far, up, cos(ang) * far, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((0.016 + 0.030 * t) * uH / -mv.z, 1.0, 9.0);
          vA = uK * (0.66 - 0.34 * t) * smoothstep(0.0, 0.04, t) * smoothstep(0.35, 0.8, -mv.z);
        }`,
      fragmentShader: 'uniform float uL; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(0.92, 0.97, 1.0) * uL, vA * (1.0 - smoothstep(0.15, 0.5, d))); }',
    }));
    this.jet.frustumCulled = false;
    this.jet.renderOrder = 6;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.6 })), nose = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.12), head.material);
    head.position.y = 0.06;
    nose.position.set(0, 0.12, 0.05);
    this.top = new THREE.Group();
    this.top.add(nose);
    this.g.add(this.jet, head, this.top);
    this.g.position.set(x, y, z);
    world.scene.add(this.g);
  }
  angle(t) {
    return this.yaw + SWING * Math.sin(t * BEAT);
  }
  step(dt, go) {
    this.t += dt;
    this.k = clamp(this.k + (go ? dt / 1.2 : -dt / 0.8), 0, 1);
    this.u.uT.value = this.t;
    this.u.uK.value = this.k;
    this.u.uH.value = innerHeight * 0.9;
    this.jet.visible = this.k > 0.01;
    this.top.rotation.y = this.angle(this.t);
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
}

// water coming off something that was in it
class Drips {
  constructor(world) {
    const N = (this.n = 26), g = new THREE.BufferGeometry();
    this.p = new Float32Array(N * 3).fill(-99);
    this.v = new Float32Array(N).fill(9);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe6f1f7, size: 0.022, transparent: true, opacity: 0.8, depthWrite: false }));
    this.m.frustumCulled = false;
    this.m.visible = false;
    world.scene.add(this.m);
  }
  step(dt, x, y, z, r, on) {
    if (!on && !this.m.visible) return;
    let live = false;
    for (let i = 0; i < this.n; i++) {
      this.v[i] += 9.8 * dt;
      this.p[i * 3 + 1] -= this.v[i] * dt;
      if (this.p[i * 3 + 1] > y - 1.15) live = true;
      else if (on && Math.random() < 0.09) {
        const a = Math.random() * 6.28, q = r * Math.sqrt(Math.random());
        this.p.set([x + Math.sin(a) * q, y - Math.random() * 0.4, z + Math.cos(a) * q], i * 3);
        this.v[i] = 0;
      } else this.p[i * 3 + 1] = -99;
    }
    this.m.visible = live || !!on;
    this.m.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
    this.m.material.dispose();
  }
}
