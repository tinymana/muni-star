// The golf cart: light arcade driving on real ground.
import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { S } from './course.js';
import { Skin } from './garage.js';

const WHEELS = [[0.5, 0.86], [-0.5, 0.86], [0.5, -0.72], [-0.5, -0.72]];
const TOP = { [S.PATH]: 11.5, [S.FAIRWAY]: 8.6, [S.ROUGH]: 6.6, [S.TEE]: 3.5, [S.GREEN]: 2.6, [S.FRINGE]: 4.5, [S.SAND]: 1.8, [S.WATER]: 1, [S.OB]: 5 };

export class Cart {
  constructor(world, course) {
    this.w = world;
    this.c = course;
    this.g = new THREE.Group();
    this.g.userData.weight = [0.95, 0.62]; // how wide and how dark the shade under it is
    this.body = new THREE.Group();
    this.shell = world.prop('cart');
    this.body.add(this.shell);
    this.g.add(this.body);
    this.wheels = WHEELS.map(([x, z]) => {
      const p = new THREE.Group(), m = world.prop('wheel');
      if (x < 0) m.rotation.y = Math.PI;
      const spin = new THREE.Group();
      spin.add(m);
      p.add(spin);
      p.position.set(x, 0.238, z);
      this.g.add(p);
      return { p, spin, x, z, mesh: m };
    });
    this.steerW = new THREE.Group();
    const sw = world.prop('steering');
    this.steerW.add(sw);
    this.steerW.position.set(0.262, 1.04, 0.14);
    this.steerW.rotation.x = 0.62;
    this.steerSpin = sw;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.56, 8), new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.5 }));
    col.position.set(0.262, 0.86, 0.36);
    col.rotation.x = -0.9;
    this.body.add(this.steerW, col);
    this.seat = new THREE.Group();
    this.seat.position.set(0.262, 0.3, -0.33);
    this.body.add(this.seat);
    this.seat2 = new THREE.Group(); // room for one more
    this.seat2.position.set(-0.262, 0.3, -0.33);
    this.body.add(this.seat2);
    world.scene.add(this.g);
    this.x = this.z = this.yaw = this.v = this.steer = this.bob = this.bobV = 0;
    this.pitch = this.roll = 0;
    this.ax = 0;
    this.up = new THREE.Vector3(0, 1, 0);
    this.lift = 0;
    this.power = this.grip = 1;
    this.skin = new Skin(world, this);
  }

  place(x, z, yaw) {
    this.x = x;
    this.z = z;
    this.yaw = this.way = yaw;
    this.v = this.slide = 0;
    this.settle(1);
  }

  // dir vector of travel: yaw 0 faces +z
  update(dt, throttle, steer) {
    const c = this.c, sf = c.surfaceAt(this.x, this.z), top = TOP[sf] * this.power * (sf === S.ROUGH || sf === S.SAND || sf === S.OB ? this.grip : 1);
    this.surface = sf;
    this.steer = damp(this.steer, steer, 7, dt);
    const g = c.gradAt(this.x, this.z, this.gr || (this.gr = {})), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), slope = g.x * fx + g.z * fz;
    const want = throttle >= 0 ? throttle * top : throttle * 2.6;
    this.brake(throttle, sf);
    const rate = Math.abs(want) < Math.abs(this.v) || Math.sign(want) !== Math.sign(this.v) ? (throttle < -0.1 && this.v > 0.4 ? 3.2 : 1.1) : 1.25;
    const v0 = this.v;
    // locked wheels do not slow down the way brakes do. They just rub
    this.v = (this.locked ? Math.max(0, this.v - this.rub(sf) * dt) : damp(this.v, want, rate, dt)) - slope * 2.4 * dt * (Math.abs(this.v) > 0.1 || throttle ? 1 : 0);
    if (!throttle && Math.abs(this.v) < 0.12) this.v = 0;
    this.ax = damp(this.ax, (this.v - v0) / Math.max(dt, 1e-3), 6, dt);
    const lim = 0.62 / (1 + Math.abs(this.v) * 0.17);
    this.yaw -= (Math.tan(this.steer * lim) / 1.6) * this.v * dt;
    // on standing water the nose swings round and the cart keeps going where it was going
    if (this.slide > 0) {
      this.slide = Math.abs(this.v) < 0.8 ? 0 : this.slide - dt;
      this.yaw += this.spin * Math.min(1, this.slide) * dt * 1.7;
      this.way += Math.atan2(Math.sin(this.yaw - this.way), Math.cos(this.yaw - this.way)) * (1 - Math.exp(-(this.locked ? 0.7 : 1.5) * dt));
    } else this.way = this.way === undefined ? this.yaw : this.way + Math.atan2(Math.sin(this.yaw - this.way), Math.cos(this.yaw - this.way)) * (1 - Math.exp(-14 * dt));
    let nx = this.x + Math.sin(this.way) * this.v * dt, nz = this.z + Math.cos(this.way) * this.v * dt;
    let hit = 0;
    for (const t of c.treesNear(nx, nz)) {
      const dx = nx - t.x, dz = nz - t.z, d = Math.hypot(dx, dz), r = t.tr + 0.95;
      if (d < r) {
        nx = t.x + (dx / d) * r;
        nz = t.z + (dz / d) * r;
        hit = Math.max(hit, Math.abs(this.v));
      }
    }
    for (const [px, pz, rx, rz] of c.data.pads) {
      const qx = rx - 6, qz = rz - 6;
      if (qx > 0 && qz > 0 && Math.abs(nx - px) < qx + 1 && Math.abs(nz - pz) < qz + 1) {
        const ox = qx + 1 - Math.abs(nx - px), oz = qz + 1 - Math.abs(nz - pz);
        if (ox < oz) nx += Math.sign(nx - px) * ox;
        else nz += Math.sign(nz - pz) * oz;
        hit = Math.max(hit, Math.abs(this.v));
      }
    }
    if (c.dist(nx, nz, 3) < 1.2 || !c.inBounds(nx, nz, 4)) {
      nx = this.x;
      nz = this.z;
      hit = Math.max(hit, Math.abs(this.v) * 0.7);
      this.v *= -0.2;
    }
    if (hit) this.v *= hit > 1 ? 0.25 : 0.8;
    this.x = nx;
    this.z = nz;
    this.settle(1 - Math.exp(-12 * dt), dt);
    return hit;
  }

  // stamp on it at speed and sometimes the back wheels lock: more often on grass than on the path, more often still in the rain.
  // You go further than you meant to, and you do not arrive facing the way you left
  brake(throttle, sf) {
    const hard = throttle < -0.5, k = clamp((this.v - 5) / 6, 0, 1);
    if (hard && !this.stamped && this.v > 5.2 && !(this.slide > 0) && Math.random() < (sf === S.PATH ? 0.22 + 0.3 * k : 0.32 + 0.4 * k) + (this.wet || 0) * 0.25) {
      this.locked = true;
      this.slide = (this.v - 0.8) / this.rub(sf) + 0.1;
      this.spin = (Math.abs(this.steer) > 0.15 ? -Math.sign(this.steer) : Math.random() < 0.5 ? -1 : 1) * (0.24 + 0.3 * k) * (0.7 + Math.random() * 0.6);
    }
    this.stamped = throttle < -0.2 && (this.stamped || hard);
    if (this.locked && (throttle > -0.2 || !(this.slide > 0))) this.locked = false;
  }

  rub(sf) {
    return (sf === S.PATH ? 7.2 : 5.4) * (this.wet ? 0.72 : 1);
  }

  settle(k, dt = 0) {
    const c = this.c, s = Math.sin(this.yaw), q = Math.cos(this.yaw), h = WHEELS.map(([x, z]) => c.heightAt(this.x + x * q + z * s, this.z - x * s + z * q));
    const f = (h[0] + h[1]) / 2, r = (h[2] + h[3]) / 2, a = (h[0] + h[2]) / 2, b = (h[1] + h[3]) / 2;
    this.pitch += (Math.atan2(r - f, 1.58) - this.pitch) * k;
    this.roll += (Math.atan2(a - b, 1.0) - this.roll) * k;
    const y = (f + r) / 2;
    if (dt) {
      const rough = this.surface === S.PATH ? 0.15 : this.surface === S.ROUGH ? 1 : 0.45;
      this.bobV += (-this.bob * 160 - this.bobV * 11 + (Math.random() - 0.5) * rough * Math.abs(this.v) * 9) * dt;
      this.bob = clamp(this.bob + this.bobV * dt, -0.03, 0.03);
    }
    this.y = y;
    this.g.position.set(this.x, y, this.z);
    this.g.rotation.set(0, 0, 0);
    this.g.rotation.order = 'YXZ';
    this.g.rotation.y = this.yaw;
    this.g.rotation.x = this.pitch;
    this.g.rotation.z = this.roll;
    this.body.position.y = this.bob + this.lift;
    if (dt) this.skin.tick(dt, this.v, this.steer, this.ax);
    this.body.rotation.x = clamp(-this.ax * 0.006, -0.03, 0.03);
    this.body.rotation.z = clamp(this.steer * this.v * 0.006, -0.045, 0.045);
    this.wheels.forEach((w) => {
      if (w.z > 0) w.p.rotation.y = -this.steer * 0.5;
      if (!this.locked || w.z > 0) w.spin.rotation.x += (this.v * dt) / 0.236; // a cart only has brakes at the back
    });
    this.steerSpin.rotation.z = -this.steer * 1.6;
  }
}
