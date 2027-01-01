// Stand on the brake at speed and now and then the back of the cart comes round. The cart does the sliding (src/cart.js).
// This is what everybody else gets: the noise, the grass in the air, and two black lines you will drive past for the rest of the day.
import * as THREE from 'three';
import { S } from './course.js';

const MAX = 420, REAR = [[0.5, -0.72], [-0.5, -0.72]], W = 0.055;

export const Skids = {
  skidKit() {
    let q = this.skids;
    if (q && q.m.parent === this.world.scene) return q;
    if (q) q.m.geometry.dispose();
    const g = new THREE.BufferGeometry(), P = new Float32Array(MAX * 18), C = new Float32Array(MAX * 24), N = new Float32Array(MAX * 18);
    for (let i = 1; i < N.length; i += 3) N[i] = 1;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 4));
    g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, (this.skidMat = this.skidMat || new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
    m.frustumCulled = false;
    m.receiveShadow = true;
    this.world.scene.add(m);
    return (this.skids = { m, P, C, at: 0, n: 0, last: null });
  },
  // called while driving
  skidStep() {
    const k = this.cart, on = k.locked && k.slide > 0 && Math.abs(k.v) > 0.6;
    k.wet = this.sky && this.sky.r ? 1 : 0;
    if (!on) {
      if (this.skids) this.skids.last = null;
      this.skidding = false;
      return;
    }
    const c = this.course, turf = k.surface !== S.PATH, kind = turf ? 'turf' : 'path', s = Math.sin(k.yaw), z = Math.cos(k.yaw);
    if (!this.skidding) {
      this.skidding = true;
      this.sfx.skid(kind, Math.min(1, Math.abs(k.v) / 9));
      if (turf) this.world.burst(k.x - s * 0.8, k.y + 0.06, k.z - z * 0.8, { x: Math.sin(k.way) * k.v * 0.25, z: Math.cos(k.way) * k.v * 0.25 }, 'turf');
      this.hint('skid', 'Stand on the brake at that speed and the back end comes round.', 4200);
    }
    const q = this.skidKit(), now = REAR.map(([x, b]) => [k.x + x * z + b * s, k.z - x * s + b * z]), was = q.last;
    if (!was) return void ((q.last = now), (q.a = 0));
    if (Math.hypot(now[0][0] - was[0][0], now[0][1] - was[0][1]) < 0.16) return;
    const A = Math.min(1, k.slide * 2) * (turf ? 0.72 : 0.5), col = turf ? [0.085, 0.055, 0.028] : [0.018, 0.018, 0.02];
    now.forEach(([x1, z1], i) => {
      const [x0, z0] = was[i], l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / l) * W, nz = ((x1 - x0) / l) * W, o = q.at % MAX, v = (j, x, zz, a) => {
        q.P.set([x, c.heightAt(x, zz) + 0.012, zz], (o * 6 + j) * 3);
        q.C.set([...col, a], (o * 6 + j) * 4);
      };
      const a0 = q.a || 0;
      v(0, x0 - nx, z0 - nz, a0); v(1, x0 + nx, z0 + nz, a0); v(2, x1 + nx, z1 + nz, A);
      v(3, x0 - nx, z0 - nz, a0); v(4, x1 + nx, z1 + nz, A); v(5, x1 - nx, z1 - nz, A);
      q.at++;
      q.n = Math.min(MAX, q.n + 1);
    });
    q.a = A;
    q.last = now;
    const g = q.m.geometry;
    g.setDrawRange(0, q.n * 6);
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  },
};
