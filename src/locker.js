// A locker. Painted steel, a brass number, and everything you ever kept: cups, holes in one, other people's golf balls, the
// markers, a polo for every course you beat, pictures on the inside of the door. Yours or anybody else's, it is built the same way.
import * as THREE from 'three';
import { h, $, Menus } from './ui.js';
import { ballGeo, ballMaterial, paintBall, drawMark, setBall } from './ball.js';
import { BALL_R } from './physics.js';
import { KINDS, FOUND, art } from './bag.js';
import { build, MARKERS } from './markers.js';
import { crest, dressed } from './merch.js';
import { loadBody, Human, sunShade } from './human.js';
import { Hound, rollDog, COLLARS } from './hound.js';
import { lockerCard, readCard, TELL, PAINTS } from './stow.js';
import { clamp, lerp, damp, LITE } from './util.js';
import { shown } from './history.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), W = 0.96, H = 1.9, D = 0.44, T = 0.018, SPLIT = -0.14, F = (px, w = 'italic 800') => `${w} ${px}px Kanit, 'Arial Black', sans-serif`, B = (px, w = 700) => `${w} ${px}px 'Barlow Condensed', sans-serif`;
const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
function pic(w, ht, fn) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, ht];
  fn(c.getContext('2d'), w, ht);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// clothes with nobody in them. side 1 or -1: just that shoe
function still(m, keep, side = 0) {
  const g = new THREE.Group(), p = V(), q = V(), n = V();
  for (const k in m.meshes) {
    const M = m.meshes[k], G = M.geometry, A = G.attributes;
    if (!M.isSkinnedMesh || !keep.test(k)) continue;
    const N = A.position.count, P = new Float32Array(N * 3), U = new Float32Array(N * 3), o = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) {
      M.getVertexPosition(i, p);
      M.applyBoneTransform(i, q.fromBufferAttribute(A.position, i));
      n.fromBufferAttribute(A.position, i).addScaledVector(_n.fromBufferAttribute(A.normal, i), 0.01);
      M.applyBoneTransform(i, n).sub(q).normalize();
      p.toArray(P, i * 3);
      n.toArray(U, i * 3);
    }
    for (const a in A) if (!/^skin/.test(a)) o.setAttribute(a, A[a]);
    o.setAttribute('position', new THREE.BufferAttribute(P, 3));
    o.setAttribute('normal', new THREE.BufferAttribute(U, 3));
    const I = G.index ? [...G.index.array] : [...Array(N).keys()], K = [];
    for (let i = 0; i < I.length; i += 3) if (!side || P[I[i] * 3] * side > 0) K.push(I[i], I[i + 1], I[i + 2]);
    o.setIndex(K);
    // whatever was left out goes where it cannot be measured
    if (side && K.length) {
      const U_ = new Set(K), a = K[0] * 3;
      for (let i = 0; i < N; i++) if (!U_.has(i)) P.copyWithin(i * 3, a, a + 3);
    }
    const w = new THREE.Mesh(o, M.material);
    w.castShadow = w.receiveShadow = true;
    g.add(w);
  }
  return g;
}
const _n = V();

export class Locker {
  // L is a card that has been read. mine: it is yours, and you can move things
  constructor(G, L, o = {}) {
    Object.assign(this, { G, L, o, mine: !!o.mine, t: 0, open: 0, to: 0, px: 0, py: 0, vx: 0, near: 0, on: null, live: true, bins: [] });
    const s = (this.scene = new THREE.Scene()), env = G.world.env;
    s.background = new THREE.Color('#2a2620');
    this.env = env;
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.05, 30);
    this.hits = [];
    s.add(new THREE.HemisphereLight(0xfff1dc, 0x5d4a36, 1.15));
    // one good lamp over your shoulder, and a strip inside so you can find your other shoe
    const key = new THREE.SpotLight(0xffe6c2, 46, 9, 0.62, 0.55, 1.6), fill = new THREE.PointLight(0xffd9a0, 1.9, 2.4, 1.5), low = new THREE.PointLight(0xffe2b8, 0.9, 1.6, 1.5);
    key.position.set(1.05, 2.9, 3.0);
    key.target.position.set(0, 0.85, -0.1);
    key.castShadow = true;
    key.shadow.mapSize.set(LITE ? 512 : 1024, LITE ? 512 : 1024);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.012;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 7;
    fill.position.set(0.14, 1.72, -0.02);
    low.position.set(0.12, 0.5, -0.05);
    s.add(key, key.target, fill, low);
    this.room();
    this.shelves();
    this.fill_();
    this.soft();
  }
  std(color, roughness = 0.7, metalness = 0, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: this.env, envMapIntensity: metalness > 0.4 ? 0.9 : 0.28, ...o });
    this.bins.push(m);
    return m;
  }
  box(w, ht, d, x, y, z, m, to = this.scene) {
    const q = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), m);
    q.position.set(x, y, z);
    q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  }
  // something you can tap. tell: what it says. at: where to stand to look at it
  thing(o, tell, at, key = null) {
    o.userData.thing = { tell, at, key };
    this.hits.push(o);
    return o;
  }
  // ---------- the room ----------
  room() {
    const L = this.L, S = this.scene, steel = (this.paint = this.std(PAINTS[L.paint][0], 0.42, 0.25)), next = this.std('#6f7a72', 0.5, 0.25), dark = this.std('#1d1f1e', 0.9), wood = this.std('#7d5a38', 0.75), chrome = this.std('#cfd3d6', 0.25, 0.9);
    // a floor that has had spikes across it for sixty years
    const floor = pic(512, 512, (x) => {
      x.fillStyle = '#6e5c47';
      x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
        x.fillStyle = `hsl(${28 + ((i * 7 + j * 5) % 6)}, ${26 + ((i * 5 + j * 3) % 7)}%, ${31 + ((i * 11 + j * 7) % 9)}%)`;
        x.fillRect(j * 256 + (i % 2) * 90 - 90, i * 64, 512, 62);
      }
      for (let i = 0; i < 900; i++) x.fillStyle = `rgba(20,12,6,${0.08 + Math.random() * 0.14})`, x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    });
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(4, 4);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), this.std('#ffffff', 0.55, 0, { map: floor }));
    fl.rotation.x = -Math.PI / 2;
    fl.receiveShadow = true;
    S.add(fl);
    this.box(8, 2.2, 0.05, 0, H + 1.12, -0.02, this.std('#d8cdb2', 0.95));
    this.box(8, 0.09, 0.1, 0, H + 0.045, -0.02, wood);
    // the ones on either side, shut
    for (const s of [-1, 1]) for (const i of [1, 2, 3]) {
      const x = s * i * (W + 0.02);
      this.box(W, H, 0.04, x, H / 2, -0.022, next);
      this.box(W * 0.93, H * 0.955, 0.012, x, H / 2 + 0.01, 0.003, next);
      for (let k = 0; k < 6; k++) for (const y of [1.62, 0.2]) this.box(0.34, 0.008, 0.014, x, y + k * 0.024, 0.01, dark);
      this.box(0.02, 0.13, 0.024, x - W * 0.4, 0.98, 0.018, chrome);
    }
    // this one: a steel box lined with plywood
    const ply = this.std('#ffffff', 0.8, 0, { map: pic(256, 512, (x) => {
      const g = x.createLinearGradient(0, 0, 256, 0);
      ['#b98d5a', '#c79c68', '#b58956', '#caa06c', '#bd925e'].forEach((c, i) => g.addColorStop(i / 4, c));
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 70; i++) {
        x.strokeStyle = `rgba(96,62,30,${0.05 + Math.random() * 0.13})`;
        x.lineWidth = 1 + Math.random() * 2;
        x.beginPath();
        const a = Math.random() * 256;
        x.moveTo(a, 0);
        x.bezierCurveTo(a + 9, 170, a - 11, 340, a + 5, 512);
        x.stroke();
      }
    }) });
    this.ply = ply;
    this.box(W, H, T, 0, H / 2, -D, ply);
    for (const s of [-1, 1]) this.box(T, H, D, s * (W / 2 - T / 2), H / 2, -D / 2, ply), this.box(0.03, H, 0.03, s * (W / 2 - 0.006), H / 2, 0, steel);
    for (const y of [0.045, H - T / 2]) this.box(W, y < 1 ? 0.09 : T, D, 0, y, -D / 2, ply);
    this.box(W, 0.1, 0.03, 0, 0.05, 0, steel);
    this.box(W, 0.035, 0.03, 0, H - 0.017, 0, steel);
    this.box(T, H - 0.1, D - 0.01, SPLIT, H / 2 + 0.04, -D / 2, ply);
    // the door, hung on the left
    const d = (this.door = new THREE.Group());
    d.position.set(-W / 2, 0, 0.018);
    S.add(d);
    this.box(W, H - 0.12, 0.016, W / 2, H / 2 + 0.045, 0, steel, d);
    for (const [w, ht, x, y] of [[W, 0.03, W / 2, 0.12], [W, 0.03, W / 2, H - 0.03], [0.03, H - 0.12, 0.015, H / 2 + 0.045], [0.03, H - 0.12, W - 0.015, H / 2 + 0.045]]) this.box(w, ht, 0.026, x, y, -0.004, steel, d);
    for (let k = 0; k < 6; k++) for (const y of [1.66, 0.22]) this.box(0.36, 0.009, 0.013, W / 2, y + k * 0.024, 0.009, dark, d);
    const hd = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.12, 6, 14), chrome);
    hd.position.set(W - 0.09, 0.98, 0.042);
    d.add(hd);
    for (const y of [0.045, -0.045]) this.box(0.014, 0.014, 0.03, W - 0.09, 0.98 + y, 0.022, chrome, d);
    // number and name, in brass
    const plate = pic(512, 256, (x) => {
      const g = x.createLinearGradient(0, 0, 512, 256);
      [['#c79a3e', 0], ['#f3d98a', 0.35], ['#c2943a', 0.62], ['#e5c469', 1]].forEach(([c, k]) => g.addColorStop(k, c));
      x.fillStyle = g;
      x.fillRect(0, 0, 512, 256);
      x.strokeStyle = 'rgba(70,44,8,.75)';
      x.lineWidth = 6;
      x.strokeRect(12, 12, 488, 232);
      x.fillStyle = '#3c2706';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = F(112);
      x.fillText(String(L.no), 256, 98);
      let px = 62;
      do x.font = F(px); while (x.measureText(L.name).width > 440 && (px -= 3) > 20);
      x.fillText(L.name, 256, 196);
    }), brass = this.std('#c79a3e', 0.35, 0.8);
    this.brass = brass;
    const pl = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.135, 0.006), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? this.std('#ffffff', 0.35, 0.35, { map: plate }) : brass)));
    pl.position.set(W / 2, 1.42, 0.012);
    d.add(pl);
    d.userData.thing = { tell: () => TELL.door(L), at: null, key: 'door' };
    this.hits.push(d);
  }
  shelves() {
    const x = (SPLIT + W / 2) / 2, w = W / 2 - SPLIT - T, felt = this.std('#1f5a3c', 0.98);
    this.rx = x;
    this.rw = w;
    for (const y of [1.5, 1.2, 0.62]) this.box(w, T, D - 0.03, x, y, -D / 2 - 0.01, this.ply);
    // a rail for the shirts
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, SPLIT + W / 2, 14), this.std('#cfd3d6', 0.25, 0.9));
    rail.rotation.z = Math.PI / 2;
    rail.position.set((SPLIT - W / 2) / 2, 1.76, -D / 2);
    this.scene.add(rail);
    // the front shelf has felt on it
    this.box(w - 0.02, 0.004, D - 0.06, x, 1.2 + T / 2 + 0.002, -D / 2 - 0.01, felt);
  }
  // ---------- everything you kept ----------
  fill_() {
    const L = this.L, x0 = this.rx, w = this.rw, near = 0.75;
    // cups, and a ball on a stand for every hole in one
    const top = 1.5 + T / 2, cups = Math.min(3, L.titles), all = cups + L.aces.length, gap = Math.min(0.155, (w - 0.1) / Math.max(1, all)), at = (i) => x0 - ((all - 1) * gap) / 2 + i * gap;
    for (let i = 0; i < cups; i++) {
      const c = this.cup(i === 0 && L.titles > 3 ? `x${L.titles}` : 'CITY OPEN', cups > 1 && i ? 0.82 : 1);
      c.position.set(at(i), top, -0.2 - (i % 2) * 0.05);
      this.scene.add(this.thing(c, () => TELL.cup(L), [at(i), 1.65, near]));
    }
    L.aces.forEach((a, i) => {
      const s = this.stand(`HOLE ${a.h}`, `${a.y} YARDS`);
      s.position.set(at(cups + i), top, -0.17 - (i % 2) * 0.05);
      this.scene.add(this.thing(s, () => TELL.ace(L, i), [at(cups + i), 1.6, near]));
    });
    this.bare = !all && top;
    this.front();
    this.rack();
    this.tray();
    this.floor();
    this.pictures();
  }
  cup(text, k) {
    const g = new THREE.Group(), gold = this.std('#e2ae3f', 0.2, 0.95), base = this.std('#2b1c12', 0.45), P = [[0.0, 0.06], [0.016, 0.062], [0.011, 0.075], [0.0085, 0.095], [0.014, 0.108], [0.034, 0.122], [0.049, 0.152], [0.0535, 0.19], [0.057, 0.218], [0.0545, 0.219], [0.049, 0.19], [0.0445, 0.156], [0.03, 0.128], [0, 0.122]].map(([r, y]) => new THREE.Vector2(r, y));
    const add = (geo, m, y = 0) => { const q = new THREE.Mesh(geo, m); q.position.y = y; q.castShadow = true; g.add(q); return q; };
    add(new THREE.LatheGeometry(P, 40), gold).material.side = THREE.DoubleSide;
    add(new THREE.CylinderGeometry(0.042, 0.048, 0.052, 36), base, 0.026);
    add(new THREE.CylinderGeometry(0.03, 0.036, 0.01, 36), gold, 0.057);
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([V(s * 0.05, 0.205, 0), V(s * 0.078, 0.2, 0), V(s * 0.08, 0.165, 0), V(s * 0.046, 0.142, 0)]);
      add(new THREE.TubeGeometry(c, 22, 0.0042, 8), gold);
    }
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.022), this.std('#ffffff', 0.4, 0.3, { map: pic(256, 100, (x) => { x.fillStyle = '#e5c469'; x.fillRect(0, 0, 256, 100); x.fillStyle = '#3c2706'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(text.length < 4 ? 74 : 44); x.fillText(text, 128, 54); }) }));
    lab.position.set(0, 0.027, 0.0468);
    lab.rotation.x = -0.11;
    g.add(lab);
    g.scale.setScalar(k);
    return g;
  }
  orb(mark, o, r = 1) {
    const m = ballMaterial();
    paintBall(m, null, false, { mark, big: r > 1, ...o });
    m.envMap = this.env;
    m.emissiveIntensity = 0.5;
    m.userData.keep = 1; // its picture belongs to the ball, not to the locker
    this.bins.push(m);
    const b = new THREE.Mesh(this.geo || (this.geo = ballGeo()), m);
    b.scale.setScalar(r);
    b.castShadow = b.receiveShadow = true;
    return b;
  }
  stand(a, b) {
    const g = new THREE.Group(), wood = this.std('#4a2a18', 0.45), q = this.orb('', {}, 1);
    this.box(0.095, 0.03, 0.06, 0, 0.015, 0, wood, g);
    this.box(0.095, 0.1, 0.012, 0, 0.065, -0.024, wood, g);
    const cupM = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0035, 10, 26).rotateX(Math.PI / 2), this.brass);
    cupM.position.y = 0.033;
    q.position.y = 0.033 + BALL_R * 0.86;
    q.rotation.set(0.1, -Math.PI / 2, 0);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.024), this.std('#ffffff', 0.4, 0.3, { map: pic(384, 112, (x) => { x.fillStyle = '#e5c469'; x.fillRect(0, 0, 384, 112); x.fillStyle = '#3c2706'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(50); x.fillText(a, 192, 36); x.font = B(40); x.fillText(b, 192, 82); }) }));
    lab.position.set(0, 0.0155, 0.0305);
    g.add(cupM, q, lab);
    return g;
  }
  // three things you want people to see first, big enough to see
  front() {
    const L = this.L, y = 1.2 + T / 2 + 0.005, P = [-0.18, 0, 0.18];
    (this.picks || []).forEach((q) => { q.removeFromParent(); this.hits.splice(this.hits.indexOf(q), 1); });
    this.picks = [0, 1, 2].filter((i) => L.up[i]).map((i) => {
      const [t, k] = [L.up[i][0], L.up[i].slice(2)], g = new THREE.Group(), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.022, 34), this.std('#1c1a18', 0.35)), ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.002, 8, 40).rotateX(Math.PI / 2), this.brass);
      foot.position.y = 0.011;
      ring.position.y = 0.0215;
      g.add(foot, ring);
      if (t === 'b') {
        const a = art(k), b = this.orb(a[1], a[3], 2.35);
        b.position.y = 0.022 + BALL_R * 2.33;
        b.rotation.set(0.1, 0, 0);
        g.add(b);
      } else {
        const m = build(k, this.env), s = new THREE.Box3().setFromObject(m).getSize(V()), flat = s.y < Math.max(s.x, s.z) * 0.45, z = Math.min(3.4, 0.115 / Math.max(s.x, s.y, s.z)), w = new THREE.Group();
        m.scale.setScalar(z);
        // coins stand up, so you can read them
        if (flat) m.rotation.x = 1.25, m.position.y = 0.02 + s.z * z * 0.48;
        else m.position.y = 0.022;
        w.add(m);
        w.rotation.y = -0.2;
        g.add(w);
        g.userData.coin = w;
      }
      g.position.set(this.rx + P[i], y, -0.17);
      this.scene.add(this.thing(g, () => (t === 'b' ? TELL.ball(L, k) : TELL.coin(L, k)), [this.rx + P[i], 1.28, 0.55], L.up[i]));
      return g;
    });
  }
  // every kind of ball there is, a hole for each
  rack() {
    const L = this.L, S = this.scene, cols = 9, rows = Math.ceil(KINDS.length / cols), p = 0.0595, x0 = this.rx - ((cols - 1) * p) / 2, y0 = 1.155, g = new THREE.Group(), hole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.004, 26).rotateX(Math.PI / 2), this.std('#3a2415', 0.9), KINDS.length), M = new THREE.Matrix4(), at = (i) => [x0 + (i % cols) * p, y0 - Math.floor(i / cols) * p];
    const board = this.box(cols * p + 0.012, rows * p + 0.012, 0.012, this.rx, y0 - ((rows - 1) * p) / 2, 0, this.std('#5b3a22', 0.6), g);
    board.position.z = -0.008;
    KINDS.forEach((_, i) => hole.setMatrixAt(i, M.makeTranslation(...at(i), 0)));
    g.add(hole);
    const n = L.balls.length;
    if (n) {
      const mat = this.std('#ffffff', 0.28, 0, { envMapIntensity: 0.5 }), many = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 26, 18), mat, n), cv = document.createElement('canvas'), cell = 128, side = 8;
      cv.width = cv.height = cell * side;
      const x = cv.getContext('2d'), P = [], U = [], I = [], c = new THREE.Color();
      L.balls.forEach((k, j) => {
        const i = KINDS.indexOf(k), [px, py] = at(i), a = art(k), o = a[3], u = (j % side) / side, v = 1 - Math.floor(j / side) / side, r = BALL_R * 0.86, z = 0.003 + BALL_R;
        many.setMatrixAt(j, M.makeTranslation(px, py, 0.003));
        many.setColorAt(j, c.set(o.color || '#f6f5f0'));
        const X = (j % side) * cell + cell / 2, Y = Math.floor(j / side) * cell + cell / 2;
        x.save();
        x.beginPath();
        x.arc(X, Y, cell * 0.49, 0, 7);
        x.clip();
        if (o.band) x.fillStyle = o.band, x.fillRect(X - 64, Y - 48, 128, 11), x.fillRect(X - 64, Y + 37, 128, 11);
        drawMark(x, a[1], X, Y, cell * 0.68);
        x.restore();
        // the picture, wrapped round the front of it
        const N = 6, b0 = P.length / 3;
        for (let q = 0; q <= N; q++) for (let s = 0; s <= N; s++) {
          const A = (s / N - 0.5) * 2, C = (q / N - 0.5) * 2, X1 = A * r * 0.86, Y1 = C * r * 0.86, d2 = Math.min(0.98, (X1 * X1 + Y1 * Y1) / (BALL_R * BALL_R)), Z1 = Math.sqrt(1 - d2) * BALL_R + 0.0004;
          P.push(px + X1, py + Y1, 0.003 + Z1);
          U.push(u + (s / N) / side, v - (1 - q / N) / side);
          if (q < N && s < N) I.push(b0 + q * (N + 1) + s, b0 + q * (N + 1) + s + 1, b0 + (q + 1) * (N + 1) + s, b0 + q * (N + 1) + s + 1, b0 + (q + 1) * (N + 1) + s + 1, b0 + (q + 1) * (N + 1) + s);
        }
      });
      many.instanceColor.needsUpdate = true;
      many.castShadow = many.receiveShadow = true;
      const t = new THREE.CanvasTexture(cv), G2 = new THREE.BufferGeometry();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      G2.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      G2.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      G2.setIndex(I);
      G2.computeVertexNormals();
      g.add(many, new THREE.Mesh(G2, this.std('#ffffff', 0.5, 0, { map: t, transparent: true, depthWrite: false })));
    }
    const my = y0 - ((rows - 1) * p) / 2, tilt = new THREE.Group();
    g.position.y = -my;
    tilt.add(g);
    tilt.position.set(0, my, -D + 0.055);
    tilt.rotation.x = -0.13;
    S.add(tilt);
    tilt.updateMatrixWorld(true);
    this.shelf = tilt;
    // which one did you tap
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(cols * p, rows * p), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(this.rx, y0 - ((rows - 1) * p) / 2, BALL_R);
    g.add(hit);
    hit.userData.find = (pt) => {
      const q = g.worldToLocal(pt.clone()), i = Math.round((q.x - x0) / p) + Math.round((y0 - q.y) / p) * cols, k = KINDS[i], c = at(clamp(i, 0, KINDS.length - 1));
      return k && L.balls.includes(k) ? { tell: () => TELL.ball(L, k), at: [c[0], c[1] + 0.03, -0.06], key: `b:${k}` } : { tell: () => TELL.gap(L), at: [this.rx, y0 - 0.12, 0.62], key: null };
    };
    this.hits.push((this.shelfHit = hit));
  }
  // ball markers, on a tray that leans towards you
  tray() {
    const L = this.L, all = Object.keys(MARKERS), g = new THREE.Group(), cols = 11, p = 0.0488, x0 = -((cols - 1) * p) / 2;
    g.position.set(this.rx, 0.685, -0.13);
    g.rotation.x = 0.5;
    this.box(cols * p + 0.03, 0.008, 0.135, 0, -0.004, 0, this.std('#1f5a3c', 0.98), g);
    for (const [w, d, x, z] of [[cols * p + 0.042, 0.007, 0, 0.069], [cols * p + 0.042, 0.007, 0, -0.069], [0.007, 0.14, (cols * p + 0.036) / 2, 0], [0.007, 0.14, -(cols * p + 0.036) / 2, 0]]) this.box(w, 0.016, d, x, 0, z, this.ply, g);
    all.forEach((k, i) => {
      if (!L.coins.includes(k)) return;
      const m = build(k, this.env), s = new THREE.Box3().setFromObject(m).getSize(V());
      m.scale.setScalar(Math.min(1.05, 0.05 / Math.max(s.x, s.z), 0.075 / s.y));
      m.position.set(x0 + (i % cols) * p, 0.0005, (Math.floor(i / cols) - 0.5) * 0.062);
      m.rotation.y = ((i * 7) % 5) * 0.12 - 0.24;
      const wp = V(m.position.x, 0.02, m.position.z).applyEuler(g.rotation).add(g.position);
      g.add(this.thing(m, () => TELL.coin(L, k), [wp.x, wp.y, 0.3], `m:${k}`));
    });
    this.scene.add(g);
    this.box(0.012, 0.045, 0.08, this.rx - 0.2, 0.652, -0.16, this.ply);
    this.box(0.012, 0.045, 0.08, this.rx + 0.2, 0.652, -0.16, this.ply);
  }
  // the bottom, where things end up
  floor() {
    const L = this.L, S = this.scene, y = 0.09, wood = this.std('#c9a26a', 0.8);
    if (L.far) {
      const g = new THREE.Group(), q = this.box(0.062, 0.44, 0.012, 0, 0.22, 0, wood, g), tip = this.box(0.044, 0.044, 0.0119, 0, 0, 0, wood, g);
      tip.rotation.z = Math.PI / 4;
      q.material = [wood, wood, wood, wood, this.std('#ffffff', 0.8, 0, { map: pic(128, 900, (x) => { x.fillStyle = '#e9d9b4'; x.fillRect(0, 0, 128, 900); x.save(); x.translate(64, 450); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#b3231a'; x.font = F(92); x.fillText(`${L.far} YARDS`, 40, 6); x.restore(); x.fillStyle = '#b3231a'; x.fillRect(0, 0, 128, 60); }) }), wood];
      g.position.set(W / 2 - 0.085, y + 0.02, -D + 0.12);
      g.rotation.set(-0.16, 0, -0.07);
      S.add(this.thing(g, () => TELL.stake(L), [W / 2 - 0.1, 0.36, 0.7]));
    }
    if (L.favors) {
      const g = new THREE.Group(), n = Math.min(26, 3 + Math.round(L.favors / 2)), paper = this.std('#fbf6e6', 0.9), red = this.std('#b3231a', 0.7);
      for (let i = 0; i < n; i++) this.box(0.127, 0.0021, 0.078, (((i * 13) % 7) - 3) * 0.0011, 0.0011 + i * 0.0022, (((i * 5) % 7) - 3) * 0.0011, paper, g).rotation.y = (((i * 11) % 9) - 4) * 0.014;
      this.box(0.0085, n * 0.0022 + 0.0014, 0.0815, 0.004, (n * 0.0022) / 2, 0, red, g);
      g.position.set(this.rx - 0.17, y, -0.15);
      g.rotation.y = 0.32;
      S.add(this.thing(g, () => TELL.cards(L), [this.rx - 0.17, 0.14, 0.5]));
    }
    if (L.pick > 9) {
      const g = new THREE.Group(), st = this.std('#b9bec3', 0.32, 0.85), P = [[0, 0.018], [0.02, 0.02], [0.028, 0.014], [0.05, 0.016], [0.066, 0.022], [0.078, 0.012], [0.082, 0]].map((q) => new THREE.Vector2(...q)), geo = new THREE.LatheGeometry(P, 44), A = geo.attributes.position;
      for (let i = 0; i < A.count; i++) { const a = Math.hypot(A.getX(i) - 0.045, A.getZ(i) - 0.03); if (a < 0.028) A.setY(i, A.getY(i) - (0.028 - a) * 0.42); }
      geo.computeVertexNormals();
      const w = new THREE.Mesh(geo, st);
      st.side = THREE.DoubleSide;
      w.castShadow = true;
      g.add(w);
      g.rotation.x = Math.PI / 2 - 0.2;
      g.position.set(this.rx + 0.02, y + 0.082, -D + 0.06);
      S.add(this.thing(g, () => TELL.wheel(L), [this.rx + 0.02, 0.22, 0.6]));
    }
    // brass tags for the places where they know your name
    L.known.forEach((c, i) => {
      const g = new THREE.Group(), im = crest(c).image_, m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 34).rotateX(Math.PI / 2), this.brass), f = new THREE.Mesh(new THREE.CircleGeometry(0.0255, 32), this.std('#ffffff', 0.4, 0.2, { map: pic(160, 160, (x) => { x.fillStyle = '#f3e2ae'; x.fillRect(0, 0, 160, 160); x.drawImage(im, 12, 12, 136, 136); }) }));
      f.position.z = 0.0023;
      g.add(m, f);
      const x = this.rx - 0.215 + i * 0.075;
      g.position.set(x, 0.53, -D + 0.02);
      S.add(this.thing(g, () => TELL.brass(L, c), [x, 0.53, 0.35]));
    });
    if (L.dunk) {
      const g = new THREE.Group(), st = this.std('#c8b56a', 0.3, 0.9), tag = this.std('#d9482f', 0.5), ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0016, 8, 26), st);
      this.box(0.007, 0.04, 0.002, -0.006, -0.036, 0.002, st, g);
      for (const k of [0, 1, 2]) this.box(0.0045, 0.0035, 0.002, -0.0005, -0.043 - k * 0.0055, 0.002, st, g);
      const lab = this.box(0.027, 0.046, 0.003, 0.012, -0.04, 0, tag, g);
      lab.rotation.z = 0.16;
      lab.material = [tag, tag, tag, tag, this.std('#ffffff', 0.5, 0, { map: pic(96, 160, (x) => { x.fillStyle = '#d9482f'; x.fillRect(0, 0, 96, 160); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = F(30); x.fillText('CART', 48, 64); x.font = F(54); x.fillText(String(Math.min(99, L.dunk)), 48, 124); }) }), tag];
      g.add(ring);
      g.position.set(SPLIT + 0.045, 0.56, -0.06);
      g.scale.setScalar(1.35);
      this.box(0.02, 0.004, 0.004, SPLIT + 0.03, 0.58, -0.06, this.brass);
      S.add(this.thing(g, () => TELL.key(L), [SPLIT + 0.06, 0.52, 0.32]));
    }
  }
  // the inside of the door
  pictures() {
    const L = this.L, d = this.door, z = -0.019, put = (w, ht, x, y, a, tex, tell, tape = 1) => {
      const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(w, ht), this.std('#cfccc4', 0.62, 0, { map: tex }));
      p.receiveShadow = true;
      g.add(p);
      if (tape) {
        const t = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.018), this.std('#e8dfb8', 0.6, 0, { transparent: true, opacity: 0.72 }));
        t.position.set(0, ht / 2 - 0.002, 0.0008);
        t.rotation.z = 0.12 - (x % 0.2);
        g.add(t);
      }
      g.position.set(x, y, z);
      g.rotation.set(0, Math.PI, a);
      d.add(this.thing(g, tell, null));
      return g;
    };
    const photo = (w, name, img, back = '#2f5d49') => pic(300, 360, (x) => {
      x.fillStyle = '#f7f4ea';
      x.fillRect(0, 0, 300, 360);
      const g = x.createLinearGradient(0, 20, 0, 290);
      g.addColorStop(0, '#9fc4d8');
      g.addColorStop(0.62, '#d6e2cf');
      g.addColorStop(0.63, '#6f9a58');
      g.addColorStop(1, '#4c7a3f');
      x.fillStyle = img === 0 ? back : g;
      x.fillRect(20, 20, 260, 260);
      if (img) x.drawImage(img, 20, 20, 260, 260);
      x.fillStyle = '#2a3358';
      x.textAlign = 'center';
      let px = 42;
      do x.font = F(px, 'italic 700'); while (x.measureText(name).width > 260 && (px -= 2) > 14);
      x.fillText(name, 150, 332);
    });
    const slot = [[0.77, 1.42, 0.06], [0.49, 1.48, -0.05], [0.2, 1.41, 0.04], [0.78, 1.07, -0.05]];
    const shoot = (i, name, tell, url) => {
      const s = slot[i], g = put(0.24, 0.288, s[0], s[1], s[2], photo(0, name, null), tell);
      url.then((u) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = u; })).then((im) => {
        if (!this.live) return;
        const m = g.children[0].material;
        m.map.dispose();
        m.map = photo(0, name, im);
        m.needsUpdate = true;
      }).catch(() => {});
    };
    const G = this.G, st = G.studio, id = (l) => `lk${JSON.stringify(l).length}${l.shirt || ''}${l.hair || ''}${l.hairColor || ''}${l.skin || ''}${l.hat || ''}${l.beard || ''}`;
    shoot(0, L.name, () => TELL.me(L), st.portrait(id(L.look), L.look));
    let n = 1;
    if (L.dog) {
      const dna = rollDog(+L.dog.tag.split('.')[0]), col = COLLARS[+L.dog.tag.split('.')[1] % COLLARS.length];
      shoot(n++, L.dog.name, () => TELL.dog(L), st.take(`dog:${dna.seed}:${col}`, 300, 300, async () => dogPicture(G, dna, col)));
    }
    L.past.slice(0, 4 - n).forEach((p, i) => shoot(n++, p.name, () => TELL.past(L, i), st.portrait(id(p.look), p.look)));
    // a scorecard and the number that matters
    if (L.best) put(0.27, 0.176, 0.21, 1.1, 0.05, pic(400, 260, (x) => {
      x.fillStyle = '#f3ecd4';
      x.fillRect(0, 0, 400, 260);
      x.strokeStyle = 'rgba(40,60,40,.4)';
      x.lineWidth = 2;
      for (let i = 0; i <= 9; i++) x.strokeRect(14 + i * 37.2, 78, 37.2, 46), x.strokeRect(14 + i * 37.2, 124, 37.2, 46);
      x.fillStyle = '#1f5a3c';
      x.fillRect(0, 0, 400, 62);
      x.fillStyle = '#fff';
      x.font = F(34);
      x.textAlign = 'center';
      x.fillText('MULLIGAN CITY GOLF', 200, 43);
      x.fillStyle = '#2a3358';
      x.font = B(28);
      for (let i = 0; i < 9; i++) x.fillText(String(i + 1), 32 + i * 37.2, 111);
      x.font = F(66, 'italic 800');
      x.fillStyle = '#b3231a';
      x.fillText(String(L.best), 200, 236);
      x.lineWidth = 4;
      x.strokeStyle = '#b3231a';
      x.beginPath();
      x.ellipse(200, 213, 62, 34, 0.06, 0, 7);
      x.stroke();
    }), () => TELL.best(L));
    put(0.2, 0.127, 0.51, 1.13, -0.07, pic(300, 190, (x) => {
      x.fillStyle = '#fdfdfb';
      x.fillRect(0, 0, 300, 190);
      x.fillStyle = '#1f49c8';
      x.fillRect(0, 0, 300, 42);
      x.fillStyle = '#fff';
      x.textAlign = 'center';
      x.font = B(28, 800);
      x.fillText('HANDICAP CARD', 150, 31);
      x.fillStyle = '#15161a';
      x.font = F(84);
      x.fillText(L.hcp === null ? '--' : shown(L.hcp), 150, 128);
      x.font = B(26);
      x.fillText(L.name, 150, 172);
    }), () => TELL.hcp(L), 0);
  }
  // the same locker, with something new in it
  again(L) {
    this.L = L;
    this.shelf.removeFromParent();
    this.hits = this.hits.filter((q) => q !== this.shelfHit);
    this.rack();
  }
  // whatever needs a body to hang on
  async soft() {
    const L = this.L, S = this.scene, wear = async (look) => {
      const d = await loadBody(look.sex || 'male', look), m = new Human(d, look);
      m.idle(0.4);
      m.root.updateMatrixWorld(true);
      (this.men || (this.men = [])).push(m);
      return m;
    };
    try {
      const mine = { ...L.look, hand: 'right' }, x = (SPLIT - W / 2) / 2;
      // a polo for every course, and the shirt you came in
      const shirts = [...L.polos.slice(-2).map((c) => [dressed({ sex: 'male' }, { shirt: `${c}:champ` }), () => TELL.polo(L, c)]), [{ sex: 'male', shirt: mine.shirt, shirt2: mine.shirt2, pattern: mine.pattern }, () => TELL.shirt(L)]].slice(0, LITE ? 2 : 3);
      const steel = this.std('#d9d3c4', 0.35, 0.7);
      for (let i = 0; i < shirts.length; i++) {
        const m = await wear(shirts[i][0]);
        if (!this.live) return void this.dispose();
        const g = new THREE.Group(), q = still(m, /^(polo|collar|placket|buttons|tee|shirt)/);
        q.position.y = -1.43;
        g.add(q);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0022, 8, 22, Math.PI * 1.35), steel), neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.12, 8), steel);
        hook.position.y = 0.187;
        hook.rotation.z = -0.4;
        neck.position.y = 0.11;
        g.add(hook, neck);
        g.position.set(-0.274 - i * 0.076, 1.575, -D / 2);
        g.rotation.y = 1.34 + i * 0.04;
        g.scale.setScalar(0.74);
        S.add(this.thing(g, shirts[i][1], [x + 0.04, 1.43, 1.1]));
      }
      const f = await wear(mine);
      if (!this.live) return void this.dispose();
      // nothing to put on the top shelf yet, except a hat
      if (this.bare && mine.hat && mine.hat !== 'none') {
        const q = still(f, /^(cap|visor|bucket|beanie|cuff|pom|straw|sband|flat|hard)/), g = new THREE.Group(), b = new THREE.Box3().setFromObject(q), c = b.getCenter(V());
        q.position.set(-c.x, -b.min.y, -c.z);
        g.add(q);
        g.position.set(this.rx, this.bare, -0.21);
        g.rotation.y = -0.5;
        S.add(this.thing(g, () => TELL.hat(L), [this.rx, this.bare + 0.08, 0.8]));
      }
      // one shoe where it belongs, and the other one
      for (const s of [1, -1]) {
        const q = still(f, /^(shoes|soles|laces|slides|shaft)/, s), g = new THREE.Group(), b = new THREE.Box3().setFromObject(q), c = b.getCenter(V());
        q.position.set(-c.x, -b.min.y, -c.z);
        g.add(q);
        g.position.set(x + s * 0.066, 0.091, -0.2 - (s < 0 ? 0.03 : 0));
        g.rotation.y = s > 0 ? 0.12 : 0.55;
        g.scale.setScalar(0.9);
        S.add(this.thing(g, () => TELL.shoes(L), [x + 0.02, 0.2, 0.75]));
      }
    } catch (e) {
      console.warn(e); // the shirts are at the cleaners
    }
    if (L.dog && this.live) {
      const q = (this.dog = new Hound(this.G.world, rollDog(+L.dog.tag.split('.')[0])));
      q.dressUp(COLLARS[+L.dog.tag.split('.')[1] % COLLARS.length]);
      q.sit = q.sitK = 1;
      q.yaw = -0.5;
      q.g.position.set(0.55, 0, 0.36);
      q.g.rotation.y = q.yaw;
      q.x = 0.55;
      q.z = 0.36;
      q.y0 = 0;
      S.add(this.thing(q.g, () => { q.joy = 1; q.pant = 1; this.wag = 3; return TELL.mutt(L); }, [0.56, 0.5, 2.0]));
    }
  }
  // ---------- looking ----------
  size() {
    const a = innerWidth / innerHeight;
    if (this.cam.aspect !== a) (this.cam.aspect = a), this.cam.updateProjectionMatrix();
    return a;
  }
  frame(dt) {
    const G = this.G, c = this.cam, asp = this.size(), a = asp, tall = asp < 1, d = this.door;
    this.t += dt;
    // it sticks a little, then it goes
    const w0 = clamp(-this.px / (tall ? 1.12 : 0.75), 0, 1), dk = ease(w0);
    this.open = damp(this.open, this.t > 0.55 && this.to ? lerp(this.to, 2.5, dk) : 0, 3.4, dt);
    if (this.t > 0.55 && !this.creak) this.creak = 1, (this.to = tall ? 1.95 : 2.55), G.sfx.play('open', 0.6, { sheet: 'locker' });
    d.rotation.y = -this.open;
    if (this.dog) {
      const q = this.dog;
      this.wag = Math.max(0, (this.wag || 0) - dt);
      q.joy = this.wag ? 1 : 0.25;
      q.pant = this.wag || Math.sin(this.t * 0.3) > 0.4 ? 1 : 0;
      q.look = Math.sin(this.t * 0.23) > -0.3 ? { x: c.position.x, y: c.position.y, z: c.position.z } : null;
      q.tick(dt, c.position.distanceTo(q.g.position));
    }
    for (const q of this.picks) if (q.userData.coin && this.on === q.userData.thing) q.userData.coin.rotation.y += dt * 0.7;
    // drag across to the door and back
    if (!this.held) (this.vx *= Math.exp(-5 * dt)), (this.px += this.vx * dt);
    const lim = tall ? [-1.12, this.dog ? 0.42 : 0.15] : [-0.75, 0.35];
    this.px = clamp(this.px, lim[0] - 0.06, lim[1] + 0.06);
    if (!this.held) this.px = damp(this.px, clamp(this.px, ...lim), 9, dt);
    this.near = damp(this.near, this.on && this.spot ? 1 : 0, 4.2, dt);
    const half = tall ? 0.6 : 1.04, back = tall ? half / (Math.tan((c.fov * Math.PI) / 360) * a) : half / Math.tan((c.fov * Math.PI) / 360), y = tall ? 0.78 : 0.93, side = Math.max(0, this.px), P = V(side, y + 0.18 + this.py, back + 0.02), Q = V(side, y + this.py, -0.12), k = ease(clamp(this.near, 0, 1));
    // across to the left is the inside of the door, square on
    if (dk > 0) {
      const a = this.open, n = V(Math.sin(a), 0, -Math.cos(a)), m = V(-W / 2 + Math.cos(a) * W * 0.49, tall ? 1.14 : 1.24, 0.018 + Math.sin(a) * W * 0.49), far = tall ? 0.46 / (Math.tan((c.fov * Math.PI) / 360) * asp) : 0.52 / Math.tan((c.fov * Math.PI) / 360);
      P.lerp(m.clone().addScaledVector(n, far), dk);
      Q.lerp(m, dk);
    }
    P.x += Math.sin(this.t * 0.4) * 0.012;
    if (this.spot || this.last) {
      if (this.spot && this.spot.on) this.square(this.spot);
      const s = (this.last = this.spot || this.last), r = s.r / Math.min(1, tall ? a * 1.75 : 1.15);
      P.lerp(V(s.x + s.nx * r + (tall ? 0 : 0.0), s.y + 0.1 * r + 0.02 + s.up * r, s.z + s.nz * r), k);
      Q.lerp(V(s.x, s.y - (tall ? 0.11 : 0.16) * r, s.z), k);
    }
    c.position.copy(P);
    c.lookAt(Q);
    c.updateMatrixWorld();
    const sun = sunShade.value;
    sunShade.value = 1;
    G.world.show(this.scene, c, dt);
    sunShade.value = sun;
  }
  square(s) {
    const w = s.on.getWorldPosition(V()), n = V(0, 0, 1).applyQuaternion(s.on.getWorldQuaternion(new THREE.Quaternion()));
    Object.assign(s, { x: w.x, y: w.y, z: w.z, nx: n.x * 0.96 + 0.05, nz: n.z * 0.96 + 0.05 });
  }
  // what is under your finger
  tap(x, y) {
    const r = this.ray || (this.ray = new THREE.Raycaster());
    r.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.cam);
    const L = r.intersectObjects(this.hits, true);
    for (const q of L) {
      if (q.object.userData.find) return this.look(q.object.userData.find(q.point), q.point);
      let o = q.object;
      while (o && !o.userData.thing) o = o.parent;
      if (o && o.visible) return this.look(o.userData.thing, q.point, o);
    }
    this.look(null);
  }
  look(q, pt, o) {
    const same = q && this.on && q.key && this.on.key === q.key;
    if (!q || same || (this.on === q && this.near > 0.6)) {
      this.on = null;
      this.o.say(null);
      return;
    }
    this.on = q;
    if (q.key === 'door') this.spot = null;
    else if (o && this.door === o.parent) {
      // square on to the picture, wherever the door has swung to
      this.spot = { on: o, up: 0, r: 0.5 };
      this.square(this.spot);
    } else {
      const at = q.at || [pt.x, pt.y, 0.5], z = o ? pt.z : -D + 0.12;
      this.spot = { x: at[0], y: at[1], z, nx: 0.05, nz: 1, up: 0.05, r: Math.max(0.28, at[2] - z) };
    }
    this.G.sfx.tick();
    this.o.say(q.tell(), q.key);
  }
  repaint(i) {
    this.L.paint = i;
    this.paint.color.set(PAINTS[i][0]);
  }
  dispose() {
    this.live = false;
    (this.men || []).forEach((m) => { m.root.removeFromParent(); m.dispose(); });
    if (this.dog) this.dog.dispose();
    this.scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry !== this.geo) o.geometry.dispose(); if (o.isLight && o.dispose) o.dispose(); });
    if (this.geo) this.geo.dispose();
    this.bins.forEach((m) => { if (m.map && !m.userData.keep) m.map.dispose(); m.dispose(); });
  }
}
async function dogPicture(G, dna, col) {
  const q = new Hound(G.world, dna);
  await q.ready;
  q.dressUp(col);
  q.sit = q.joy = q.pant = 1;
  for (let i = 0; i < 50; i++) q.tick(1 / 30, 1);
  q.look = null;
  q.lx = -0.12;
  q.pose(0);
  q.g.rotation.y = 0.32;
  q.g.updateMatrixWorld(true);
  return { o: q.g, at: [0, 0.4 * dna.size, 0.05 * dna.size], from: [0.5 * dna.size, 0.6 * dna.size, 1.95 * dna.size], fov: 25, done: () => q.dispose() };
}

// ---------- opening one, and shutting it again ----------
const EMPTY = 'Nobody has put anything in that one yet.';
export const Lockers = {
  // q: a card. o: mine, looks, gave, back (what to do afterwards)
  openLocker(q, o = {}) {
    const L = o.mine ? readCard(lockerCard(this)) : readCard(q, o.name);
    if (!L || this.nook) return;
    this.sfx.sheet('locker');
    const el = h('div', { id: 'lk' }), who = h('div', { class: 'lkwho' }, h('b', {}, o.mine ? 'Your locker' : `${L.name}\u2019s locker`), h('span', {}, '')), card = h('div', { class: 'lkcard', hidden: true }), row = h('div', { class: 'lkrow' });
    const looks = (n) => (n > 0 ? `${n} ${n === 1 ? 'person has' : 'people have'} looked in here` : '');
    who.lastChild.textContent = looks(o.looks || 0) || (o.mine && !this.career.d.hints.locker ? 'Tap anything. Drag across to the door.' : '');
    if (o.mine) this.career.d.hints.locker = 1;
    const room = (this.nook = new Locker(this, L, { ...o, say: (t, key) => this.lockerSay(t, key) }));
    room.ui = { el, who, card, row, looks };
    row.append(...(o.mine ? [] : this.net.me && !o.gave ? [h('button', { class: 'btn', onclick: () => this.lockerGive() }, 'Leave a ball')] : []), ...(o.mine || this.round ? [] : [h('button', { class: 'btn', onclick: () => { room.o.back = () => this.menus.ghostsOf(L.name); this.shutLocker(); } }, 'Play them')]), h('button', { class: 'btn go', 'data-back': true, onclick: () => this.shutLocker() }, 'Shut it'));
    el.append(who, h('div', { class: 'lkfoot' }, card, row));
    document.body.append(el);
    document.body.classList.add('room');
    // one finger: across is the door, a tap is a closer look
    let p = null;
    el.addEventListener('pointerdown', (e) => { if (e.target !== el) return; p = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; room.held = true; room.vx = 0; try { el.setPointerCapture(e.pointerId); } catch (x) { /* a mouse that left */ } });
    el.addEventListener('pointermove', (e) => {
      if (!p || e.pointerId !== p.id) return;
      const k = 1.9 / innerWidth * (innerWidth < innerHeight ? 1 : 1.5), dx = (e.clientX - p.x) * k, now = performance.now();
      if (room.on && room.spot && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 26) room.look(null);
      room.px -= dx;
      room.vx = lerp(room.vx, clamp(-dx / Math.max(0.008, (now - (p.at || now - 16)) / 1000), -3, 3), 0.4);
      [p.x, p.y, p.at] = [e.clientX, e.clientY, now];
    });
    const up = (e) => {
      if (!p || e.pointerId !== p.id) return;
      room.held = false;
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 9 && performance.now() - p.t < 500) room.tap(e.clientX, e.clientY), (room.vx = 0);
      p = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { p = null; room.held = false; });
    room.key = (e) => {
      // nothing gets past to the golf
      e.stopImmediatePropagation();
      if ((e.key === 'Enter' || e.key === ' ') && el.contains(document.activeElement)) return;
      if (!['Escape', 'e', 'E', 'q', 'Q'].includes(e.key)) return;
      e.preventDefault();
      if (room.on) room.look(null);
      else this.shutLocker();
    };
    addEventListener('keydown', room.key, true);
    if (o.mine) this.lockerSync(true);
  },
  shutLocker() {
    const r = this.nook;
    if (!r || r.shut) return;
    r.shut = true;
    r.look(null);
    r.to = 0;
    r.ui.el.classList.add('off');
    this.sfx.play('shut', 0.6, { sheet: 'locker' });
    setTimeout(() => {
      removeEventListener('keydown', r.key, true);
      r.ui.el.remove();
      document.body.classList.remove('room');
      this.nook = null;
      r.dispose();
      this.snap = true;
      this.last = performance.now();
      if (r.mine) this.lockerSync();
      if (r.o.back) r.o.back();
    }, 420);
  },
  lockerSay(t, key) {
    const r = this.nook, c = r.ui.card, C = this.career;
    r.ui.who.classList.toggle('dim', !!t);
    if (!t) return void (c.hidden = true);
    c.hidden = false;
    const more = [];
    if (r.mine && key === 'door') more.push(h('div', { class: 'sw' }, PAINTS.map(([v, n], i) => h('button', { type: 'button', 'aria-label': n, 'aria-pressed': String(r.L.paint === i), style: `background:${v}`, onclick: (e) => { const K = C.d.locker || (C.d.locker = {}); K.p = i; C.save(); r.repaint(i); this.sfx.tick(); [...e.currentTarget.parentNode.children].forEach((q, j) => q.setAttribute('aria-pressed', String(i === j))); } }))));
    else if (r.mine && key) {
      const on = r.L.up.includes(key);
      more.push(h('button', { class: on ? 'btn quiet' : 'btn', onclick: () => {
        const K = C.d.locker || (C.d.locker = {});
        r.L.up = on ? r.L.up.filter((q) => q !== key) : [...r.L.up, key].slice(-3);
        K.up = r.L.up.slice();
        C.save();
        r.front();
        this.sfx.play('set', 0.7, { sheet: 'locker' });
        r.look(null);
      } }, on ? 'Take it off the front shelf' : r.L.up.length > 2 ? 'Put it up front, in place of the oldest' : 'Put it up front'));
    }
    c.replaceChildren(h('b', {}, t[0]), h('p', {}, t[1]), ...more);
  },
  // one of yours, in theirs. Once a day
  lockerGive() {
    const r = this.nook, C = this.career, P = Object.keys(C.pocket).filter((k) => FOUND[k] && C.pocket[k] > 0), c = r.ui.card, btn = r.ui.row.firstChild;
    r.on = null;
    r.ui.who.classList.add('dim');
    c.hidden = false;
    if (!P.length) return void c.replaceChildren(h('b', {}, 'Your pockets are empty'), h('p', {}, 'Find a ball out there and bring it back.'));
    c.replaceChildren(h('b', {}, 'Which one?'), h('div', { class: 'lkgive' }, P.slice(0, 12).map((k) => {
      const im = h('img', { alt: '' }), a = art(k);
      this.studio.ball(a[0], a[1], false, a[3]).then((u) => (im.src = u)).catch(() => {});
      return h('button', { type: 'button', 'aria-label': FOUND[k].t, onclick: async () => {
        c.replaceChildren(h('b', {}, 'One moment'));
        let d;
        try {
          d = await this.net.mine('locker', { p_do: 'leave', p_name: r.L.name, p_kind: k });
        } catch (e) {
          d = { err: 'net' };
        }
        if (this.nook !== r) return;
        const no = { lockeronce: 'You already left one today.', lockerfull: 'There is no room in there. Come back when it is tidier.', lockerday: 'Ten in a day is generous. That is enough.', login: 'Log in first, so they know who it is from.', empty: EMPTY }[d.err];
        if (d.err) return void c.replaceChildren(h('b', {}, no || 'That did not go through'), h('p', {}, no ? '' : 'Check your signal and try again.'));
        if (--C.pocket[k] < 1) delete C.pocket[k];
        C.save();
        btn.remove();
        this.sfx.play('set', 0.7, { sheet: 'locker' });
        c.replaceChildren(h('b', {}, `You left ${low(FOUND[k].t)}`), h('p', {}, `${r.L.name} will find it next time.`));
      } }, im);
    })));
  },
  // hand yours in, and see what people left
  async lockerSync(show) {
    const C = this.career;
    if (!this.net.me || !C.g) return;
    let d;
    try {
      d = await this.net.mine('locker', { p_do: 'put', p_card: lockerCard(this) }, { tries: 1 });
    } catch (e) {
      return;
    }
    if (!d || d.err) return;
    const K = C.d.locker || (C.d.locker = {}), last = K.got || 0, L = (Array.isArray(d.gifts) ? d.gifts : []).filter((q) => q && FOUND[q.k] && +q.id > last);
    K.n = L.length;
    const r = this.nook;
    if (!show || !r || !r.mine) return;
    r.ui.who.lastChild.textContent = r.ui.looks(d.looks) || r.ui.who.lastChild.textContent;
    if (!L.length) return;
    K.got = Math.max(...L.map((q) => +q.id));
    K.n = 0;
    const kinds = L.map((q) => ({ ...q, ...C.found(q.k) }));
    C.save();
    this.net.mine('locker', { p_do: 'took', p_id: K.got }).catch(() => {});
    r.ui.card.hidden = false;
    r.ui.who.classList.add('dim');
    this.sfx.lift();
    r.ui.card.replaceChildren(h('b', {}, L.length === 1 ? 'Somebody left you something' : `People left you ${L.length} balls`), ...kinds.slice(0, 5).map((q) => h('p', {}, `${FOUND[q.k].t}, from ${q.n || 'somebody'}.${q.fresh ? ' New for the rack.' : ''}`)));
    // and there it is, in the rack
    r.again(readCard(lockerCard(this)));
  },
  // somebody else's, by name
  async lookIn(name, back, el) {
    let d;
    try {
      d = await this.net.call('locker', { p_token: this.net.me ? this.net.me.token : null, p_do: 'look', p_name: name });
    } catch (e) {
      d = { err: 'net' };
    }
    if (this.nook) return false;
    if (d.err === 'login') d = { err: 'net' };
    if (d.err || !d.card) {
      this.sfx.tick();
      if (el) el(d.err === 'empty' ? EMPTY : 'It is stuck. Check your signal and try again.');
      return false;
    }
    this.openLocker(d.card, { name: d.name, looks: d.looks, gave: d.gave || d.mine, back });
    return true;
  },
};
const low = (t) => (/^(A|An|The|Your|Somebody)\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
Object.assign(Menus.prototype, {
  locker(back = () => this.home()) {
    const G = this.g;
    this.clear();
    G.openLocker(null, { mine: true, back });
  },
  // a name you can knock on
  knock(name, back) {
    const G = this.g;
    G.sfx.tick();
    if (!this.el.querySelector('.note')) this.el.querySelector('h1').after(h('p', { class: 'note', role: 'alert' }));
    G.lookIn(name, back, (t) => { this.note(t); this.el.querySelector('.note').scrollIntoView({ block: 'nearest' }); }).then((ok) => { if (ok) this.clear(); });
  },
});
