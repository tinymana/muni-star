// Yardage, the way a muni gives it to you: a red disc at 100, white at 150, blue at 200, a pair of white stakes beside the 150,
// and a number on every sprinkler head if you care to walk over and look down.
import * as THREE from 'three';
import { S } from './course.js';
import { makeRng } from './util.js';

const YD = 0.9144, DISC = [[100, '#c5281f'], [150, '#f4f1e6'], [200, '#2f6fd0']], CELL = 64, COLS = 8;

export class Yards {
  constructor(world, course) {
    this.w = world;
    this.c = course;
    this.heads = [];
    this.group = new THREE.Group();
    this.junk = [];
    course.holes.forEach((q, i) => this.hole(q, i));
    this.build();
    world.scene.add(this.group);
  }
  // walk back from the green until the middle of it is d metres away
  back(q, d) {
    const r = q.route, [gx, gz] = q.green;
    for (let i = r.length - 1; i > 0; i--) {
      const [ax, az] = r[i], [bx, bz] = r[i - 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        if (Math.hypot(x - gx, z - gz) >= d) return { x, z, a: Math.atan2(gx - x, gz - z), dx: (ax - bx) / (Math.hypot(ax - bx, az - bz) || 1), dz: (az - bz) / (Math.hypot(ax - bx, az - bz) || 1) };
      }
    }
    return null;
  }
  // how far it is to the edge of the short grass, going sideways
  edge(p, s) {
    const c = this.c;
    for (let r = 0; r < 34; r += 0.5) {
      const x = p.x + p.dz * r * s, z = p.z - p.dx * r * s;
      if (c.surfaceAt(x, z) !== S.FAIRWAY) return { r, x, z };
    }
    return null;
  }
  open(x, z) {
    const c = this.c, s = c.surfaceAt(x, z);
    return (s === S.FAIRWAY || s === S.ROUGH) && c.dist(x, z, 2) > 0.8 && c.dist(x, z, 3) > 1.2 && !c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + 0.8);
  }
  hole(q, i) {
    if (q.par < 4) return;
    const L = (this.discs = this.discs || []), K = (this.stakes = this.stakes || []), r = makeRng(i * 97 + 11), len = Math.hypot(q.tee[0] - q.green[0], q.tee[1] - q.green[1]);
    for (const [y, col] of DISC) {
      const p = y * YD < len - 40 && this.back(q, y * YD);
      if (!p) continue;
      if (this.open(p.x, p.z)) L.push({ ...p, col });
      if (y === 150) for (const s of [1, -1]) {
        const e = this.edge(p, s), x = e && e.x + p.dz * 1.6 * s, z = e && e.z - p.dx * 1.6 * s;
        if (e && this.open(x, z)) K.push([x, z]);
      }
    }
    // the sprinklers run down one side and then the other
    for (let y = 72 + r() * 14, s = r() < 0.5 ? 1 : -1; y * YD < len - 30 && y < 280; y += 34 + r() * 12, s = -s) {
      const p = this.back(q, y * YD), e = p && this.edge(p, s), k = e && Math.max(1.5, e.r - 1.8);
      if (!e || e.r < 3) continue;
      const x = p.x + p.dz * k * s, z = p.z - p.dx * k * s;
      if (this.open(x, z)) this.heads.push({ x, z, a: p.a, i, v: Math.round(Math.hypot(x - q.green[0], z - q.green[1]) / YD) });
    }
  }
  // flat on the ground, whichever way the ground goes
  lie(x, z, a, r, up = 0.012) {
    const c = this.c, g = c.gradAt(x, z, {}), n = new THREE.Vector3(-g.x, 1, -g.z).normalize(), f = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), s = new THREE.Vector3().crossVectors(n, f).normalize(), t = new THREE.Vector3().crossVectors(s, n);
    return new THREE.Matrix4().makeBasis(s.multiplyScalar(r), n.clone(), t.multiplyScalar(r)).setPosition(x, c.heightAt(x, z) + up, z);
  }
  build() {
    const M = (k) => { const m = new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, ...k }); this.junk.push(m); return m; };
    if (this.discs && this.discs.length) {
      const g = new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, M({ color: 0xffffff }), this.discs.length);
      this.discs.forEach((p, k) => { m.setMatrixAt(k, this.lie(p.x, p.z, p.a, 0.36)); m.setColorAt(k, new THREE.Color(p.col)); });
      m.receiveShadow = true;
      this.junk.push(g);
      this.group.add(m);
    }
    if (this.stakes && this.stakes.length) {
      const g = new THREE.CylinderGeometry(0.028, 0.032, 1.15, 10).translate(0, 0.5, 0), m = new THREE.InstancedMesh(g, M({ color: 0xf2efe4 }), this.stakes.length), e = new THREE.Matrix4();
      this.stakes.forEach(([x, z], k) => m.setMatrixAt(k, e.makeTranslation(x, this.c.heightAt(x, z), z)));
      m.castShadow = m.receiveShadow = true;
      this.junk.push(g);
      this.group.add(m);
    }
    const H = this.heads;
    if (!H.length) return;
    const rows = Math.ceil(H.length / COLS), cv = document.createElement('canvas');
    [cv.width, cv.height] = [COLS * CELL, rows * CELL];
    const x = cv.getContext('2d'), P = [], U = [], I = [], v = new THREE.Vector3();
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    H.forEach((q, k) => {
      const cx = (k % COLS) * CELL, cy = Math.floor(k / COLS) * CELL, m = this.lie(q.x, q.z, q.a, 0.115, 0.014);
      x.fillStyle = '#1b1d1c';
      x.fillRect(cx, cy, CELL, CELL);
      x.strokeStyle = '#3a3d3b';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(cx + CELL / 2, cy + CELL / 2, CELL / 2 - 5, 0, 7);
      x.stroke();
      x.fillStyle = '#ffe14a';
      x.font = '700 27px "Barlow Condensed", Arial Narrow, Arial';
      x.fillText(String(q.v), cx + CELL / 2, cy + CELL / 2 + 2);
      const o = P.length / 3, N = 16;
      for (let j = 0; j <= N; j++) {
        const a = (j / N) * Math.PI * 2, r = j === N ? 0 : 1, sx = Math.cos(a) * r, sz = Math.sin(a) * r;
        v.set(sx, 0, sz).applyMatrix4(m);
        P.push(v.x, v.y, v.z);
        // you read it walking toward the hole
        U.push((cx + CELL / 2 - sx * (CELL / 2 - 2)) / cv.width, 1 - (cy + CELL / 2 - sz * (CELL / 2 - 2)) / cv.height);
        if (j < N) I.push(o + N, o + ((j + 1) % N), o + j);
      }
    });
    const g = new THREE.BufferGeometry(), t = new THREE.CanvasTexture(cv);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    this.junk.push(g, t);
    const m = new THREE.Mesh(g, M({ map: t, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    this.group.add(m);
  }
  // the sprinkler head at your feet
  under(p, r = 1.3) {
    return this.heads.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < r) || null;
  }
  dispose() {
    this.group.removeFromParent();
    this.junk.forEach((q) => q.dispose());
  }
}
