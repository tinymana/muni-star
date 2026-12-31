// The animals, built out of rings strung along a spine, the way you would model one in clay. They all face +z and stand on y = 0.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c);
// P: [x, y, z, half width, half height, colour on top, colour underneath]. Smooth all the way along
export function loft(P, seg = 14, smooth = 3) {
  const K = P.map((p) => ({ c: V(p[0], p[1], p[2]), w: p[3], h: p[4], a: C(p[5]), b: C(p[6] || p[5]) }));
  const curve = new THREE.CatmullRomCurve3(K.map((k) => k.c), false, 'centripetal'), n = (K.length - 1) * smooth, pos = [], col = [], idx = [];
  const at = (u) => { const f = Math.min(u * (K.length - 1), K.length - 1.0001), i = Math.floor(f), t = f - i, s = t * t * (3 - 2 * t), A = K[i], B = K[i + 1]; return { w: A.w + (B.w - A.w) * s, h: A.h + (B.h - A.h) * s, a: A.a.clone().lerp(B.a, s), b: A.b.clone().lerp(B.b, s) }; };
  // sideways stays sideways, so nothing twists, and up stays up. A wing runs sideways itself, so for that it is front to back
  const A0 = K[0].c, A1 = K[K.length - 1].c, L = A0.distanceTo(A1) || 1, ref = Math.abs(A1.x - A0.x) / L > 0.75 ? V(0, 0, 1) : V(1, 0, 0), frame = (T) => { const X = ref.clone().addScaledVector(T, -T.dot(ref)).normalize(); return [X, V().crossVectors(T, X).normalize()]; };
  const flip = frame(curve.getTangent(0.5))[1].y < -0.05 ? -1 : 1;
  for (let j = 0; j <= n; j++) {
    const u = j / n, c = curve.getPoint(u), T = curve.getTangent(u), q = at(u), [X, Y] = frame(T).map((v) => v.multiplyScalar(flip));
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), p = c.clone().addScaledVector(X, x * q.w).addScaledVector(Y, y * q.h), m = q.b.clone().lerp(q.a, THREE.MathUtils.smoothstep(y, -0.55, 0.25));
      pos.push(p.x, p.y, p.z);
      col.push(m.r, m.g, m.b);
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  // closed at both ends
  for (const [j, back] of [[0, 1], [n, 0]]) {
    const m = pos.length / 3, c = curve.getPoint(j / n), q = at(j / n);
    pos.push(c.x, c.y, c.z);
    col.push(q.a.r, q.a.g, q.a.b);
    for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i; idx.push(...(back ? [m, a + 1, a] : [m, a, a + 1])); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // no seam down the side
  const N = g.attributes.normal;
  for (let j = 0; j <= n; j++) {
    const a = j * (seg + 1), b = a + seg, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z);
    N.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

class Beast {
  constructor(world) {
    this.w = world;
    this.g = new THREE.Group();
    this.fur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, envMap: world.env, envMapIntensity: 0.35 });
    this.t = Math.random() * 9;
    this.x = this.z = this.yaw = 0;
    this.y = 0;
    this.v = 0;
  }
  part(geo, to = this.g, at = [0, 0, 0], mat = this.fur) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    to.add(m);
    return m;
  }
  bit(geo, color, to, at, rough = 0.5) {
    return this.part(geo, to, at, new THREE.MeshStandardMaterial({ color, roughness: rough, envMap: this.w.env, envMapIntensity: 0.5 }));
  }
  joint(x, y, z, to = this.g) {
    const j = new THREE.Group();
    j.position.set(x, y, z);
    to.add(j);
    return j;
  }
  eyes(to, x, y, z, r, color = '#0d0d10') {
    for (const s of [-1, 1]) this.bit(new THREE.SphereGeometry(r, 12, 10), color, to, [s * x, y, z], 0.08);
  }
  put(x, z, yaw) {
    [this.x, this.z] = [x, z];
    if (yaw !== undefined) this.yaw = yaw;
  }
  near(c) {
    return Math.hypot(this.x - c.x, this.z - c.z);
  }
  // on the ground, leaning with it
  stand(c) {
    const y = c.heightAt(this.x, this.z), f = 0.3, a = c.heightAt(this.x + Math.sin(this.yaw) * f, this.z + Math.cos(this.yaw) * f) - c.heightAt(this.x - Math.sin(this.yaw) * f, this.z - Math.cos(this.yaw) * f);
    this.g.position.set(this.x, y + this.y, this.z);
    this.g.rotation.set(-Math.atan2(a, f * 2) * (this.y > 0.2 ? 0 : 1), this.yaw, 0, 'YXZ');
  }
  // towards a place at a speed. True once there
  go(c, x, z, v, dt, turn = 7) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz) - this.yaw;
    this.v += (Math.min(v, d * 3.5 + 0.25) - this.v) * (1 - Math.exp(-6 * dt));
    if (d < 0.14) return true;
    this.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-turn * dt));
    const k = Math.min(this.v * dt, d);
    let nx = this.x + (dx / d) * k, nz = this.z + (dz / d) * k;
    for (const t of c.treesNear(nx, nz)) {
      const ex = nx - t.x, ez = nz - t.z, e = Math.hypot(ex, ez) || 1, r = t.tr + 0.3;
      if (e < r) [nx, nz] = [t.x + (ex / e) * r - (ez / e) * k, t.z + (ez / e) * r + (ex / e) * k];
    }
    [this.x, this.z] = [nx, nz];
    return false;
  }
  // four legs, two at a time
  gait(rate, swing) {
    this.t += rate;
    (this.legs || []).forEach((L, i) => {
      const p = this.t + (i === 0 || i === 3 ? 0 : Math.PI);
      L.rotation.x = Math.sin(p) * swing;
      if (L.low) L.low.rotation.x = Math.max(0, Math.cos(p)) * swing * (i < 2 ? -1.1 : 1.1);
    });
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((m) => { if (m.isMesh || m.isPoints) { m.geometry.dispose(); m.material.dispose(); } });
  }
}

export class Duck extends Beast {
  constructor(w, hen) {
    super(w);
    const back = hen ? '#8a6a45' : '#8d8a84', side = hen ? '#a5845a' : '#c9c4b8', head = hen ? '#8f7048' : '#12613a', chest = hen ? '#7d5c39' : '#5b3421', wing = hen ? '#6f5233' : '#77706a', bill = hen ? '#d98a35' : '#e8c22a';
    const B = (this.body = this.joint(0, 0.13, 0));
    this.part(loft([[0, 0.11, -0.25, 0.012, 0.008, '#f1ede2'], [0, 0.08, -0.2, 0.045, 0.03, hen ? back : '#1f1d1e', side], [0, 0.045, -0.1, 0.092, 0.075, back, side], [0, 0.04, 0.02, 0.105, 0.09, back, side], [0, 0.055, 0.12, 0.085, 0.085, chest, chest], [0, 0.1, 0.17, 0.045, 0.05, chest, chest]], 16), B);
    for (const s of [-1, 1]) {
      const g = loft([[0, 0.02, -0.2, 0.006, 0.012, '#2c2a2b'], [0, 0.01, -0.11, 0.016, 0.042, wing], [0, 0, 0, 0.02, 0.058, wing], [0, 0, 0.09, 0.012, 0.036, wing]], 12);
      this.part(g, B, [s * 0.092, 0.06, -0.01]);
      if (!hen) this.bit(new THREE.SphereGeometry(0.022, 10, 8).scale(0.3, 0.6, 1.4), '#2c4fb0', B, [s * 0.112, 0.05, -0.06], 0.3);
    }
    const N = (this.neck = this.joint(0, 0.1, 0.14, B)), ring = hen ? head : '#f4f1e8';
    this.part(loft([[0, -0.02, 0, 0.045, 0.045, chest], [0, 0.045, 0.02, 0.03, 0.032, ring], [0, 0.07, 0.026, 0.03, 0.032, head], [0, 0.12, 0.035, 0.034, 0.036, head]], 14), N);
    this.part(loft([[0, 0.135, -0.012, 0.012, 0.014, head], [0, 0.14, 0.01, 0.036, 0.036, head], [0, 0.142, 0.04, 0.04, 0.039, head], [0, 0.135, 0.075, 0.026, 0.025, head], [0, 0.128, 0.09, 0.019, 0.014, bill], [0, 0.12, 0.13, 0.021, 0.008, bill], [0, 0.118, 0.152, 0.013, 0.004, bill]], 14), N);
    this.eyes(N, 0.034, 0.151, 0.056, 0.0065);
    const web = new THREE.SphereGeometry(0.03, 10, 6).scale(0.9, 0.18, 1.25);
    this.legs = [-1, 1].map((s) => {
      const L = this.joint(s * 0.045, 0.02, -0.005, B);
      this.bit(new THREE.CylinderGeometry(0.0075, 0.0085, 0.14, 8), '#e27a24', L, [0, -0.07, 0], 0.6);
      this.bit(web.clone(), '#e27a24', L, [0, -0.143, 0.018], 0.6);
      return L;
    });
  }
  tick(c, dt) {
    const run = this.v, r = Math.min(1, run / 1.2);
    this.t += dt * (1.6 + run * 5);
    this.legs.forEach((L, i) => (L.rotation.x = Math.sin(this.t * 2 + i * Math.PI) * 0.62 * r));
    this.body.rotation.z = Math.sin(this.t * 2) * 0.13 * r;
    this.body.position.y = 0.13 + Math.abs(Math.cos(this.t * 2)) * 0.008 * r;
    // a look round, and a dab at the grass
    const e = Math.sin(this.t * 0.31) > 0.72 && r < 0.2 ? 1 : 0;
    this.peck = (this.peck || 0) + (e - (this.peck || 0)) * (1 - Math.exp(-5 * dt));
    this.neck.rotation.set(this.peck * 1.25 + (this.say > 0 ? -0.25 : 0), Math.sin(this.t * 0.47) * 0.6 * (1 - r) * (1 - this.peck), 0);
    if (this.say > 0) this.say -= dt;
    this.stand(c);
  }
}

// a body on four legs, for anything that has one
class Four extends Beast {
  leg(x, y, z, len, r, top, low, hoof, foot = 1) {
    const L = this.joint(x, y, z), a = len * 0.52, b = len - a;
    this.part(loft([[0, 0.05, 0, r * 1.25, r * 1.5, top], [0, -a * 0.5, 0, r * 0.95, r * 1.1, top], [0, -a, 0, r * 0.62, r * 0.68, low]], 10), L);
    L.low = this.joint(0, -a, 0, L);
    this.part(loft([[0, 0.01, 0, r * 0.62, r * 0.68, low], [0, -b * 0.6, 0, r * 0.46, r * 0.5, low], [0, -b * 0.93, 0, r * 0.5, r * 0.6, hoof]], 10), L.low);
    this.bit(new THREE.SphereGeometry(r * 0.72, 10, 8).scale(0.9, 0.55, 1.35 * foot), hoof, L.low, [0, -b + r * 0.3, r * 0.3], 0.8);
    return L;
  }
}
export class Coyote extends Four {
  constructor(w) {
    super(w);
    const back = '#8c7350', dark = '#5e4b35', pale = '#d8c39c', leg = '#c39a64';
    const B = (this.body = this.joint(0, 0, 0));
    this.part(loft([[0, 0.5, -0.34, 0.05, 0.06, back, pale], [0, 0.505, -0.27, 0.088, 0.105, dark, pale], [0, 0.5, -0.1, 0.09, 0.105, dark, pale], [0, 0.49, 0.1, 0.105, 0.14, dark, pale], [0, 0.505, 0.24, 0.1, 0.135, back, pale], [0, 0.545, 0.33, 0.07, 0.09, back, pale]], 16), B);
    const N = (this.neck = this.joint(0, 0.55, 0.28, B));
    this.part(loft([[0, -0.02, -0.04, 0.088, 0.115, back, pale], [0, 0.07, 0.07, 0.076, 0.088, back, pale], [0, 0.15, 0.13, 0.066, 0.068, back, pale]], 14), N);
    const H = (this.head = this.joint(0, 0.165, 0.14, N));
    this.part(loft([[0, 0, -0.05, 0.04, 0.045, back, pale], [0, 0.012, 0.0, 0.07, 0.062, back, pale], [0, 0.0, 0.065, 0.058, 0.05, '#a98455', '#efe2c6'], [0, -0.018, 0.115, 0.031, 0.03, '#a98455', '#f3e9d2'], [0, -0.026, 0.185, 0.02, 0.02, '#a07c50', '#f3e9d2'], [0, -0.024, 0.212, 0.012, 0.013, '#1b1715']], 14), H);
    this.bit(new THREE.SphereGeometry(0.0125, 10, 8), '#17120f', H, [0, -0.016, 0.214], 0.25);
    this.eyes(H, 0.043, 0.022, 0.075, 0.0095, '#c98a1e');
    this.eyes(H, 0.0465, 0.022, 0.0805, 0.0058);
    for (const s of [-1, 1]) {
      const e = this.part(new THREE.ConeGeometry(0.036, 0.115, 10).scale(1, 1, 0.42).translate(0, 0.05, 0), H, [s * 0.043, 0.05, -0.012], new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 0.9 }));
      e.rotation.set(-0.1, 0, -s * 0.24);
      const i = this.bit(new THREE.ConeGeometry(0.022, 0.08, 8).scale(1, 1, 0.3).translate(0, 0.045, 0.01), '#d9b79a', H, [s * 0.043, 0.05, -0.008], 0.9);
      i.rotation.set(-0.1, 0, -s * 0.24);
    }
    this.legs = [this.leg(-0.062, 0.45, 0.235, 0.45, 0.042, back, leg, '#8a6a45'), this.leg(0.062, 0.45, 0.235, 0.45, 0.042, back, leg, '#8a6a45'), this.leg(-0.062, 0.47, -0.25, 0.47, 0.048, back, leg, '#8a6a45'), this.leg(0.062, 0.47, -0.25, 0.47, 0.048, back, leg, '#8a6a45')];
    const T = (this.tail = this.joint(0, 0.52, -0.34, B));
    this.part(loft([[0, 0.02, 0.02, 0.026, 0.028, back], [0, -0.06, -0.08, 0.044, 0.046, back, pale], [0, -0.17, -0.17, 0.05, 0.052, back, pale], [0, -0.29, -0.22, 0.03, 0.032, '#3b3026'], [0, -0.35, -0.235, 0.006, 0.006, '#15110f']], 12), T);
    this.mouth = this.joint(0, -0.05, 0.2, H);
  }
  tick(c, dt) {
    const r = Math.min(1, this.v / 5);
    this.gait(dt * (2 + this.v * 2.5), 0.15 * Math.min(1, this.v) + 0.62 * r);
    this.body.position.y = Math.abs(Math.sin(this.t)) * 0.05 * r;
    this.body.rotation.x = Math.sin(this.t * 1) * 0.05 * r;
    const low = this.low ? 1 : 0;
    this.nod = (this.nod || 0) + (low - (this.nod || 0)) * (1 - Math.exp(-9 * dt));
    this.neck.rotation.x = this.nod * 1.35 + r * 0.28;
    this.head.rotation.x = this.nod * -0.25 - r * 0.2;
    if (!r) this.head.rotation.y = Math.sin(this.t * 0.4) * 0.35 * (1 - this.nod);
    this.tail.rotation.x = -0.65 * r;
    this.tail.rotation.y = Math.sin(this.t * 0.7) * 0.12;
    this.stand(c);
  }
}
export class Goat extends Four {
  constructor(w) {
    super(w);
    const top = '#efe9dc', un = '#d9cfbb', leg = '#e6dcc8', hoof = '#2f2a27';
    const B = (this.body = this.joint(0, 0, 0));
    this.part(loft([[0, 0.64, -0.4, 0.07, 0.08, top, un], [0, 0.63, -0.32, 0.135, 0.16, top, un], [0, 0.59, -0.08, 0.165, 0.2, top, un], [0, 0.6, 0.14, 0.155, 0.2, top, un], [0, 0.65, 0.3, 0.12, 0.165, top, un], [0, 0.7, 0.37, 0.08, 0.1, top, un]], 18), B);
    const N = (this.neck = this.joint(0, 0.7, 0.3, B));
    this.part(loft([[0, -0.04, -0.02, 0.105, 0.14, top, un], [0, 0.09, 0.08, 0.08, 0.098, top, un], [0, 0.2, 0.14, 0.066, 0.07, top, un]], 14), N);
    const H = (this.head = this.joint(0, 0.22, 0.15, N));
    this.part(loft([[0, 0.01, -0.05, 0.045, 0.05, top], [0, 0.015, 0.01, 0.068, 0.068, top], [0, -0.01, 0.09, 0.055, 0.06, top], [0, -0.05, 0.17, 0.042, 0.043, top, '#e7dcc6'], [0, -0.07, 0.215, 0.033, 0.03, '#cbb8a2', '#cbb8a2']], 14), H);
    this.eyes(H, 0.06, 0.018, 0.05, 0.013, '#d9a52c');
    this.eyes(H, 0.069, 0.018, 0.053, 0.0065);
    this.eyes(H, 0.016, -0.062, 0.232, 0.0055, '#6b4f45');
    for (const s of [-1, 1]) {
      this.part(loft([[s * 0.028, 0.06, -0.005, 0.02, 0.023, '#5a4d40'], [s * 0.038, 0.15, -0.04, 0.016, 0.019, '#6d5e4e'], [s * 0.052, 0.215, -0.115, 0.011, 0.013, '#5a4d40'], [s * 0.066, 0.225, -0.2, 0.003, 0.004, '#2f2822']], 10), H);
      const e = this.part(new THREE.SphereGeometry(0.05, 12, 8).scale(1, 0.34, 0.55), H, [s * 0.103, 0.018, -0.02], new THREE.MeshStandardMaterial({ color: '#dccfb9', roughness: 0.9 }));
      e.rotation.z = -s * 0.42;
    }
    this.part(loft([[0, -0.085, 0.165, 0.022, 0.02, '#f6f2e8'], [0, -0.14, 0.155, 0.018, 0.016, '#f6f2e8'], [0, -0.2, 0.15, 0.003, 0.003, '#d9cfbb']], 8), H);
    this.legs = [this.leg(-0.085, 0.5, 0.23, 0.5, 0.044, top, leg, hoof, 0.8), this.leg(0.085, 0.5, 0.23, 0.5, 0.044, top, leg, hoof, 0.8), this.leg(-0.085, 0.53, -0.29, 0.53, 0.05, top, leg, hoof, 0.8), this.leg(0.085, 0.53, -0.29, 0.53, 0.05, top, leg, hoof, 0.8)];
    this.tail = this.joint(0, 0.7, -0.39, B);
    this.part(loft([[0, 0, 0.02, 0.022, 0.018, top], [0, 0.05, -0.05, 0.02, 0.014, top], [0, 0.09, -0.08, 0.003, 0.003, top]], 8), this.tail);
  }
  tick(c, dt) {
    const r = Math.min(1, this.v / 3);
    this.gait(dt * (1 + this.v * 3), 0.55 * r);
    this.body.position.y = Math.abs(Math.sin(this.t)) * 0.03 * r;
    this.nod = (this.nod || 0) + ((this.low ? 1 : 0) - (this.nod || 0)) * (1 - Math.exp(-4 * dt));
    this.neck.rotation.x = this.nod * 1.45;
    this.head.rotation.x = this.nod * -0.3 + (this.say > 0 ? -0.35 : Math.sin(this.t * 3) * 0.03);
    this.head.rotation.y = (this.look || 0) * (1 - this.nod);
    if (this.say > 0) this.say -= dt;
    this.t += dt * 0.6;
    this.tail.rotation.y = Math.sin(this.t * 6) * 0.35;
    this.stand(c);
  }
}
export class Gator extends Four {
  constructor(w) {
    super(w);
    const top = '#3d4a2b', un = '#a8a070', dark = '#2c361f';
    this.fur.roughness = 0.62;
    const B = (this.body = this.joint(0, 0, 0));
    this.part(loft([[0, 0.15, -0.55, 0.13, 0.1, top, un], [0, 0.17, -0.35, 0.2, 0.13, top, un], [0, 0.18, 0, 0.255, 0.155, top, un], [0, 0.18, 0.34, 0.215, 0.14, top, un], [0, 0.185, 0.55, 0.15, 0.11, top, un]], 18), B);
    // the tail, in three pieces so it can swing
    let j = B, z = -0.5, r = 0.12;
    this.tails = [0.42, 0.42, 0.5].map((L, k) => {
      const J = this.joint(0, k ? 0 : 0.15, k ? -z : z, j), n = [0.085, 0.048, 0.006][k];
      this.part(loft([[0, 0, 0.05, r, r * 0.95, top, un], [0, -0.012, -L * 0.5, (r + n) / 2, (r + n) * 0.52, top, un], [0, -0.03, -L, n, n * 1.1, dark, un]], 12), J);
      for (let i = 0; i < 4; i++) this.part(new THREE.ConeGeometry(0.02 + r * 0.12, 0.05 + r * 0.25, 4).scale(0.35, 1, 1), J, [0, r * 0.85 - i * (r - n) * 0.24, -i * L * 0.25], new THREE.MeshStandardMaterial({ color: dark, roughness: 0.7 }));
      r = n;
      z = L;
      j = J;
      return J;
    });
    const cone = new THREE.ConeGeometry(0.032, 0.05, 4), sm = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.7 });
    for (const x of [-0.13, -0.045, 0.045, 0.13]) for (let i = 0; i < 9; i++) this.part(cone.clone(), B, [x * (1 - Math.abs(i - 4) * 0.07), 0.328 - Math.abs(x) * 0.32 - (i - 4) ** 2 * 0.0035, -0.42 + i * 0.105], sm);
    const H = (this.head = this.joint(0, 0.19, 0.52, B));
    this.part(loft([[0, 0.01, -0.03, 0.14, 0.095, top, un], [0, 0.03, 0.12, 0.135, 0.075, top, top], [0, 0.02, 0.26, 0.095, 0.045, top, un], [0, 0.015, 0.42, 0.082, 0.035, top, un], [0, 0.022, 0.53, 0.076, 0.036, top, un], [0, 0.016, 0.58, 0.04, 0.02, dark, un]], 16), H);
    for (const s of [-1, 1]) {
      this.part(new THREE.SphereGeometry(0.04, 14, 10), H, [s * 0.075, 0.095, 0.13], new THREE.MeshStandardMaterial({ color: top, roughness: 0.7 }));
      this.bit(new THREE.SphereGeometry(0.021, 12, 10), '#d8b52c', H, [s * 0.1, 0.102, 0.147], 0.1);
      this.bit(new THREE.SphereGeometry(0.0125, 10, 8).scale(0.6, 1.5, 0.6), '#0d0d10', H, [s * 0.1145, 0.103, 0.156], 0.1);
      this.bit(new THREE.SphereGeometry(0.014, 8, 6), dark, H, [s * 0.03, 0.055, 0.54], 0.7);
    }
    const J = (this.jaw = this.joint(0, -0.03, 0.02, H)), tooth = new THREE.ConeGeometry(0.0085, 0.034, 6), ivory = new THREE.MeshStandardMaterial({ color: '#f3ecd6', roughness: 0.4 });
    this.part(loft([[0, -0.01, -0.02, 0.12, 0.05, un, un], [0, -0.01, 0.12, 0.115, 0.04, '#c98f86', un], [0, -0.005, 0.28, 0.08, 0.026, '#c98f86', un], [0, -0.002, 0.5, 0.066, 0.02, '#c98f86', un], [0, 0, 0.55, 0.036, 0.014, '#c98f86', un]], 14), J);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
      const zz = 0.17 + i * 0.042, w = 0.098 - i * 0.0038;
      this.part(tooth.clone().rotateX(Math.PI), H, [s * (w - 0.004), -0.022, zz], ivory);
      this.part(tooth, J, [s * (w - 0.018), 0.026, zz + 0.02], ivory);
    }
    this.legs = [[-1, 0.33], [1, 0.33], [-1, -0.36], [1, -0.36]].map(([s, zz]) => {
      const L = this.joint(s * 0.2, 0.14, zz);
      this.part(loft([[0, 0.02, 0, 0.055, 0.06, top, un], [s * 0.11, -0.02, 0, 0.045, 0.045, top, un], [s * 0.15, -0.1, 0.02, 0.036, 0.036, top, un], [s * 0.16, -0.125, 0.07, 0.05, 0.016, dark]], 10), L);
      return L;
    });
  }
  tick(c, dt) {
    const r = Math.min(1, this.v / 1.4);
    this.t += dt * (1 + this.v * 3);
    this.legs.forEach((L, i) => (L.rotation.y = Math.sin(this.t * 2 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5 * r));
    this.body.rotation.y = Math.sin(this.t * 2) * 0.08 * r;
    this.tails.forEach((J, i) => (J.rotation.y = Math.sin(this.t * (r ? 2 : 0.7) - i * 0.9) * (0.1 + 0.26 * r) * (i + 1) * 0.6));
    this.bite = Math.max(0, (this.bite || 0) - dt);
    // open wide, then shut, very fast
    const b = this.bite, open = b > 0.35 ? Math.min(1, (0.9 - b) / 0.3) : b > 0.27 ? (b - 0.27) / 0.08 : 0;
    this.head.rotation.x = -open * 0.42 - (this.mind ? 0.05 : 0);
    this.jaw.rotation.x = open * 0.62;
    this.head.rotation.y = this.look || 0;
    this.stand(c);
  }
}
export class Gull extends Beast {
  constructor(w) {
    super(w);
    const W = '#f6f5f0', G = '#8f98a3';
    const B = (this.body = this.joint(0, 0.16, 0));
    this.part(loft([[0, 0.03, -0.24, 0.05, 0.006, W], [0, 0.025, -0.16, 0.035, 0.026, W], [0, 0.005, -0.04, 0.065, 0.06, W], [0, 0.01, 0.08, 0.06, 0.06, W], [0, 0.05, 0.16, 0.036, 0.038, W], [0, 0.075, 0.2, 0.037, 0.037, W], [0, 0.068, 0.24, 0.018, 0.018, W], [0, 0.06, 0.265, 0.01, 0.011, '#f0bf2a'], [0, 0.05, 0.31, 0.004, 0.008, '#e2632b']], 14), B);
    this.eyes(B, 0.031, 0.088, 0.214, 0.0062);
    this.wings = [-1, 1].map((s) => {
      const a = this.joint(s * 0.05, 0.045, 0.03, B);
      this.part(loft([[0, 0, 0, 0.075, 0.012, G, W], [s * 0.18, 0.01, 0.01, 0.072, 0.009, G, W], [s * 0.3, 0.012, 0.0, 0.058, 0.006, G, W]], 10), a);
      const b = this.joint(s * 0.3, 0.012, 0, a);
      this.part(loft([[0, 0, 0, 0.058, 0.006, G, W], [s * 0.18, 0, -0.03, 0.044, 0.005, G, W], [s * 0.3, 0, -0.07, 0.026, 0.004, '#22242a'], [s * 0.37, 0, -0.1, 0.006, 0.003, '#17181b']], 10), b);
      a.low = b;
      a.s = s;
      return a;
    });
    this.legs = [-1, 1].map((s) => {
      const L = this.joint(s * 0.028, -0.04, -0.01, B);
      this.bit(new THREE.CylinderGeometry(0.0045, 0.005, 0.12, 6), '#e6a54a', L, [0, -0.06, 0], 0.6);
      this.bit(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 0.2, 1.3), '#e6a54a', L, [0, -0.12, 0.012], 0.6);
      return L;
    });
    this.mouth = this.joint(0, 0.03, 0.32, B);
  }
  tick(c, dt) {
    const up = this.y > 0.06, beat = this.glide ? 0.12 : 1;
    this.t += dt * (up ? (this.glide ? 2 : 13) : 2);
    this.fold = (this.fold ?? 1) + ((up ? 0 : 1) - (this.fold ?? 1)) * (1 - Math.exp(-9 * dt));
    const f = this.fold;
    for (const a of this.wings) {
      a.rotation.z = a.s * ((Math.sin(this.t) * 0.72 * beat + 0.12) * (1 - f) - f * 0.25);
      a.rotation.y = a.s * f * 1.35;
      a.low.rotation.z = a.s * (Math.sin(this.t - 0.9) * 0.5 * beat - 0.12) * (1 - f);
      a.low.rotation.y = a.s * f * 0.35;
      a.scale.set(1 - f * 0.35, 1, 1 - f * 0.25);
    }
    this.legs.forEach((L) => (L.rotation.x = up ? 1.3 : 0));
    this.stand(c);
    this.g.rotation.x += this.pitch || 0;
    this.g.rotation.z = this.bank || 0;
  }
}
export class Saucer extends Beast {
  constructor(w) {
    super(w);
    const steel = new THREE.MeshStandardMaterial({ color: '#b9c0cc', roughness: 0.24, metalness: 0.95, envMap: w.env, envMapIntensity: 1.1 }), R = [[0, -0.16], [0.42, -0.17], [0.55, -0.1], [1.35, -0.02], [1.42, 0.02], [1.33, 0.07], [0.72, 0.19], [0.6, 0.22], [0, 0.23]];
    this.disc = this.joint(0, 0, 0);
    this.part(new THREE.LatheGeometry(R.map(([x, y]) => new THREE.Vector2(x, y)), 56), this.disc, [0, 0, 0], steel);
    this.part(new THREE.SphereGeometry(0.56, 32, 16, 0, 6.284, 0, 1.57).scale(1, 0.85, 1), this.disc, [0, 0.21, 0], new THREE.MeshStandardMaterial({ color: '#8fe6d2', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.42, envMap: w.env, envMapIntensity: 1.4 }));
    // somebody is in there
    this.part(new THREE.SphereGeometry(0.17, 20, 16).scale(1, 1.2, 0.95), this.disc, [0, 0.42, 0], new THREE.MeshStandardMaterial({ color: '#7fb36a', roughness: 0.6 }));
    this.eyes(this.disc, 0.075, 0.45, 0.135, 0.05);
    this.bulbs = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2, m = this.part(new THREE.SphereGeometry(0.052, 12, 8), this.disc, [Math.cos(a) * 1.16, -0.075, Math.sin(a) * 1.16], new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      m.castShadow = false;
      return m;
    });
    this.beam = this.part(new THREE.CylinderGeometry(0.4, 1.0, 1, 32, 1, true).translate(0, -0.5, 0), this.g, [0, -0.12, 0], new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.5, 0.95), transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.beam.castShadow = this.beam.receiveShadow = this.beam.visible = false;
  }
  tick(c, dt) {
    this.t += dt;
    this.disc.rotation.y += dt * 2.4;
    this.disc.children[2].rotation.y = -this.disc.rotation.y;
    this.disc.children[3].visible = this.disc.children[4].visible = true;
    const k = (this.t * 9) | 0;
    this.bulbs.forEach((b, i) => b.material.color.setRGB(...((i + k) % 7 < 2 ? [2.2, 0.7, 0.4] : (i + k) % 7 < 4 ? [0.5, 2, 1.3] : [0.35, 0.4, 0.5])));
    const y = c.heightAt(this.x, this.z), up = this.y + Math.sin(this.t * 2.1) * 0.07;
    this.g.position.set(this.x, y + up, this.z);
    this.g.rotation.set(Math.sin(this.t * 1.7) * 0.05 + (this.lean || 0), this.yaw, Math.cos(this.t * 1.3) * 0.05);
    this.beam.visible = !!this.on;
    this.beam.scale.y = Math.max(0.1, up - 0.12);
    this.beam.material.opacity = 0.17 + Math.sin(this.t * 17) * 0.05;
  }
}
