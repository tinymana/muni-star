// Pull up a pinch of grass, let it go, and watch where it drifts. No numbers: those are on your wrist.
import * as THREE from 'three';
import { lerp, smoothstep } from './util.js';

const N = 46, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler();
export const TOSS = 3.4; // seconds, from reaching out to the last blade landing
export class Toss {
  constructor(G) {
    this.G = G;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.0022, 0, 0, 0.0022, 0, 0, 0.0028, 0.018, 0.003, -0.0028, 0.018, 0.003, 0, 0.044, 0.011], 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
    g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide, emissive: '#1c2a08' }), N);
    this.mesh.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) this.mesh.setColorAt(i, c.setHSL(0.22 + Math.random() * 0.07, 0.72, 0.40 + Math.random() * 0.20));
    this.L = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), f: 0, down: false }));
    this.t = 9;
    this.out = false;
  }
  start() {
    this.t = 0;
    this.out = false;
    this.mesh.removeFromParent();
  }
  get on() {
    return this.t < TOSS;
  }
  // how far through the reach the arm is, 0 at rest to 1 held out and open
  get arm() {
    return smoothstep(0, 0.45, this.t) * (1 - smoothstep(1.5, 2.1, this.t));
  }
  get open() {
    return smoothstep(0.5, 0.62, this.t);
  }
  step(dt, hand) {
    if (!this.on) return this.mesh.parent && this.mesh.removeFromParent();
    this.t += dt;
    const G = this.G, thin = G.moon ? 0 : 1, g = G.moon ? 1.62 : 9.8;
    if (!this.out) {
      if (this.t < 0.52) return;
      this.out = true;
      G.world.scene.add(this.mesh);
      G.sfx.play('turf', 0.18, { rate: 1.7 });
      for (const b of this.L) {
        b.p.set(hand.x + (Math.random() - 0.5) * 0.05, hand.y + (Math.random() - 0.5) * 0.03, hand.z + (Math.random() - 0.5) * 0.05);
        b.v.set((Math.random() - 0.5) * 0.35, 0.15 + Math.random() * 0.35, (Math.random() - 0.5) * 0.35);
        b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
        b.f = 0.55 + Math.random() * 0.75; // some blades float, some just fall
        b.down = false;
      }
    }
    const w = G.blow(), k = w.mph * 0.447 * 0.62 * thin, wx = Math.sin(w.a) * k, wz = -Math.cos(w.a) * k, end = smoothstep(TOSS, TOSS - 0.5, this.t);
    this.L.forEach((b, i) => {
      if (!b.down) {
        // air grabs a blade almost at once and lets it sink slowly. With no air it just falls, slowly, together
        if (thin) {
          const a = 1 - Math.exp(-dt * 3.4);
          b.v.x += (wx * lerp(0.75, 1.15, b.f - 0.4) - b.v.x) * a + Math.sin(this.t * 7 + i * 2.1) * dt * 0.8;
          b.v.z += (wz * lerp(0.75, 1.15, b.f - 0.4) - b.v.z) * a + Math.cos(this.t * 6 + i * 1.7) * dt * 0.8;
          b.v.y += (-b.f * 1.15 - b.v.y) * (1 - Math.exp(-dt * 5));
        } else b.v.y -= g * dt;
        b.p.addScaledVector(b.v, dt);
        b.r.addScaledVector(b.w, dt);
        const y = G.course.heightAt(b.p.x, b.p.z) + 0.006;
        if (b.p.y < y) {
          b.p.y = y;
          b.down = true;
          b.r.x = Math.PI / 2;
        }
      }
      this.mesh.setMatrixAt(i, M.compose(P.copy(b.p), Q.setFromEuler(E.set(b.r.x, b.r.y, b.r.z)), Z.setScalar(1.8 * end)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
