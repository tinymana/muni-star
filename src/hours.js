// What time it is out there. Dawn has mist, a low cold sun and dew on the greens: they are slow, your ball draws a line across them, and it
// burns off by the fourth or so. Twilight is the end of a long day: other people's divots, footprints nobody raked, ball marks everywhere,
// and a putt that can hop. Midday is midday.
import * as THREE from 'three';
import { S } from './course.js';
import { clamp, lerp, makeRng, LITE } from './util.js';

const DEW = [1, 0.85, 0.65, 0.4, 0.18, 0, 0, 0, 0], hyp = Math.hypot, FULL = ['casual', 'skins', 'match', 'open'];
const WISPS = 16, PRINTS = 140, LINE = 420;

export const Hours = {
  // 0 dawn, 1 midday, 2 twilight. A ghost brings his own, or his ball would not go where it went
  hour(r = this.round) {
    if (!r || r.cup || r.league || r.mode === 'live' || this.sky.n || this.sky.r || this.course.id === 'moon') return 1;
    if (r.gh) return r.gh.slot ?? 1;
    return FULL.includes(r.mode) ? r.slot ?? 1 : 1;
  },
  dew(i = this.round ? this.round.i : 0) {
    return this.hour() === 0 ? DEW[i] || 0 : 0;
  },
  // the light and the ground for the hole you are about to play
  hourHole(i) {
    if (!this.round || this.round.tenth) return;
    const h = this.hour(), d = this.dew(i), v = h === 2 ? 1 : h === 0 ? -Math.max(0.15, Math.round(d * 20) / 20) : 0;
    if (!i) this.litterDay(h === 2);
    if ((this.eve || 0) === v) this.weather();
    else this.evening(v);
    this.wipeDew();
    if (h === 0 && !i) this.hint('dew', 'Dew on the greens. They are slow until about the fourth.', 5200, () => this.state === 'walk');
    if (h === 2 && !i) this.hint('worn', 'The course has had a long day. Putts can hop, and there are divots that are not yours.', 5600, () => this.state === 'walk');
  },
  // everybody else's mess. On the way out it goes with them
  litterDay(on) {
    const C = this.career, L = C.scars, c = this.course, r = makeRng(((C.nines || 0) + 3) * 7919 + c.id.length * 31), add = (x, z, k) => L.push({ x: +x.toFixed(2), z: +z.toFixed(2), a: +(r() * 6.28).toFixed(2), k, o: 1 });
    for (let i = L.length - 1; i >= 0; i--) if (L[i].o) L.splice(i, 1);
    if (on) for (const q of c.holes) {
      const [gx, gz] = q.green, near = (k, lo, hi, want) => {
        for (let n = 0; n < 60; n++) {
          const a = r() * 6.28, d = lo + r() * (hi - lo), x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d;
          if (c.surfaceAt(x, z) === want) return add(x, z, k);
        }
      };
      near('mark', 2, 11, S.GREEN);
      if (r() < 0.6) near('sand', 9, 32, S.SAND);
      if (q.par > 3) for (let n = 0; n < 30; n++) {
        const t = c.target(q, q.tee[0], q.tee[1], 165 + r() * 60), x = t.x + (r() - 0.5) * 18, z = t.z + (r() - 0.5) * 18;
        if (c.surfaceAt(x, z) === S.FAIRWAY) { add(x, z, 'divot'); break; }
      }
    }
    while (L.length > 46) L.splice(Math.max(0, L.findIndex((s) => s.ok || !s.o)), 1);
    C.save();
    this.world.scars(L);
  },

  // ---------- what dew remembers ----------
  // a dark line where a ball went, and where you have been standing
  wipeDew() {
    const q = this.wetG;
    if (!q) return;
    q.n = q.at = 0;
    q.tails = new Map();
    q.line.geometry.setDrawRange(0, 0);
    q.prints.count = 0;
    q.mist.forEach((m) => (m.visible = false));
    q.hole = -1;
  },
  wetKit() {
    if (this.wetG && this.wetG.world === this.world) return this.wetG;
    const geo = new THREE.BufferGeometry(), P = new Float32Array(LINE * 18), mat = new THREE.MeshBasicMaterial({ color: 0x0c2a12, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    const line = new THREE.Mesh(geo, mat);
    line.frustumCulled = false;
    const foot = new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2).scale(0.11, 1, 0.29), prints = new THREE.InstancedMesh(foot, mat.clone(), PRINTS);
    prints.material.opacity = 0.26;
    prints.count = 0;
    prints.frustumCulled = false;
    const c = document.createElement('canvas'), x = c.getContext('2d'), R = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    c.width = c.height = 128;
    [[0, 0.55], [0.5, 0.24], [1, 0]].forEach(([a, b]) => R.addColorStop(a, `rgba(236,238,246,${b})`));
    x.fillStyle = R;
    x.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c), mist = Array.from({ length: LITE ? 6 : WISPS }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false })); s.visible = false; return s; });
    this.world.scene.add(line, prints, ...mist);
    return (this.wetG = { world: this.world, line, prints, mist, P, n: 0, at: 0, tails: new Map(), hole: -1 });
  },
  hourStep(dt) {
    const r = this.round;
    if (!r || this.hour() !== 0) return;
    const k = this.dew();
    if (k <= 0.05) return;
    const q = this.wetKit(), c = this.course;
    if (q.hole !== r.i) this.mistOn(q, r.i);
    for (const m of q.mist) {
      const u = m.userData;
      u.t += dt;
      m.position.x = u.x + Math.sin(u.t * 0.05 + u.p) * 9;
      m.position.z = u.z + Math.cos(u.t * 0.04 + u.p) * 9;
      const d = hyp(m.position.x - this.cam.position.x, m.position.z - this.cam.position.z);
      m.material.opacity = 0.3 * k * clamp((d - 9) / 22, 0, 1) * (0.8 + 0.2 * Math.sin(u.t * 0.2 + u.p));
    }
    const S_ = [[this, this.state === 'fly' || this.state === 'done' ? this.sim : null], ...(this.crew && this.crew.P ? this.crew.P.map((p) => [p, p.mate.sim]) : [])];
    for (const [who, s] of S_) {
      if (!s || s.mode !== 'roll' || c.surfaceAt(s.x, s.z) !== S.GREEN) { q.tails.delete(who); continue; }
      const t = q.tails.get(who);
      if (!t) { q.tails.set(who, { x: s.x, z: s.z }); continue; }
      const dx = s.x - t.x, dz = s.z - t.z, l = hyp(dx, dz);
      if (l < 0.12) continue;
      this.wipe(q, t.x, t.z, s.x, s.z, (-dz / l) * 0.021, (dx / l) * 0.021);
      t.x = s.x;
      t.z = s.z;
    }
  },
  wipe(q, x0, z0, x1, z1, nx, nz) {
    const c = this.course, P = q.P, o = (q.at % LINE) * 18, v = (i, x, z) => { P[o + i * 3] = x; P[o + i * 3 + 1] = c.heightAt(x, z) + 0.007; P[o + i * 3 + 2] = z; };
    v(0, x0 - nx, z0 - nz); v(1, x0 + nx, z0 + nz); v(2, x1 + nx, z1 + nz);
    v(3, x0 - nx, z0 - nz); v(4, x1 + nx, z1 + nz); v(5, x1 - nx, z1 - nz);
    q.at++;
    q.n = Math.min(LINE, q.n + 1);
    q.line.geometry.setDrawRange(0, q.n * 6);
    q.line.geometry.attributes.position.needsUpdate = true;
  },
  // one foot, then the other
  wetFoot() {
    if (this.dew() < 0.1) return;
    const c = this.course, p = this.me, sf = c.surfaceAt(p.x, p.z);
    if (sf !== S.GREEN && sf !== S.FRINGE) return;
    const q = this.wetKit(), i = (q.f = ((q.f ?? -1) + 1)) % PRINTS, sd = q.f % 2 ? 0.1 : -0.1, x = p.x + Math.cos(p.yaw) * sd, z = p.z - Math.sin(p.yaw) * sd, M = (q.M = q.M || new THREE.Matrix4()), g = c.gradAt(x, z, {});
    M.makeBasis(new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), new THREE.Vector3(-g.x, 1, -g.z).normalize(), new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw))).setPosition(x, c.heightAt(x, z) + 0.008, z);
    q.prints.setMatrixAt(i, M);
    q.prints.count = Math.max(q.prints.count, i + 1);
    q.prints.instanceMatrix.needsUpdate = true;
  },
  mistOn(q, i) {
    const c = this.course, h = c.holes[i], R = h.route, r = makeRng(i * 97 + 5), L = [];
    q.hole = i;
    for (const m of q.mist) {
      const a = Math.floor(r() * (R.length - 1)), t = r(), x = lerp(R[a][0], R[a + 1][0], t) + (r() - 0.5) * 70, z = lerp(R[a][1], R[a + 1][1], t) + (r() - 0.5) * 70, w = 26 + r() * 26;
      L.push([x, z]);
      m.userData = { x, z, t: r() * 90, p: r() * 6.28 };
      m.scale.set(w, w * 0.2, 1);
      m.position.set(x, Math.max(c.heightAt(x, z), c.hasWater ? c.waterLevel : -1e3) + w * 0.06, z);
      m.visible = true;
    }
  },
  dryOff() {
    const q = this.wetG;
    if (!q) return;
    [q.line, q.prints, ...q.mist].forEach((m) => m.removeFromParent());
    q.line.geometry.dispose();
    q.prints.dispose();
    this.wetG = null;
  },
};
