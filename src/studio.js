// A tiny photo studio: takes pictures of golfers and products with the game's own models.
import * as THREE from 'three';
import { loadBody, Human, sunShade } from './human.js';
import { clubGeo, dressed, MERCH } from './merch.js';
import { paintBall, PATCH } from './ball.js';
import { BALL_R } from './physics.js';
import { FACES } from './faces.js';
import { build } from './markers.js';

const cache = new Map();

export class Studio {
  constructor(G) {
    this.G = G;
    this.line = Promise.resolve();
  }
  setup() {
    if (this.scene) return;
    const s = (this.scene = new THREE.Scene());
    s.add(new THREE.HemisphereLight(0xdfe8ff, 0x8a7a5a, 2.1));
    const key = new THREE.DirectionalLight(0xffe9c8, 4.6), rim = new THREE.DirectionalLight(0xbfd6ff, 2.4);
    key.position.set(2.2, 3.4, 4);
    rim.position.set(-3, 2.5, -3);
    s.add(key, rim);
    this.stage = new THREE.Group();
    s.add(this.stage);
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.02, 50);
    this.out = new THREE.ShaderMaterial({
      uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main(){ vec4 c = texture2D(t, vUv); vec3 q = c.a > 0.001 ? c.rgb / c.a : vec3(0.0); gl_FragColor = vec4(pow(max(aces(q * 0.8), 0.0), vec3(1.0 / 2.2)), c.a); }`,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.out);
    this.quad.frustumCulled = false;
    this.flat = new THREE.Scene();
    this.flat.add(this.quad);
    this.fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  // key names the picture; make() returns { o: object, at, from, fov, done }
  take(key, w, h, make) {
    if (cache.has(key)) return cache.get(key);
    const p = (this.line = this.line.catch(() => {}).then(async () => {
      const q = await make();
      await new Promise((ok) => setTimeout(ok, 0)); // let the menu breathe between pictures
      this.setup();
      this.stage.add(...[].concat(q.o));
      const url = this.expose(w, h, q);
      this.stage.clear();
      if (q.done) q.done();
      return url;
    }));
    cache.set(key, p);
    p.catch(() => cache.delete(key));
    return p;
  }
  expose(w, h, q) {
    const r = this.G.r, k = 2, a = new THREE.WebGLRenderTarget(w * k, h * k, { type: THREE.HalfFloatType, samples: 4 }), b = new THREE.WebGLRenderTarget(w * k, h * k), c = this.cam, sun = sunShade.value, clear = r.getClearAlpha();
    c.fov = q.fov || 24;
    c.aspect = w / h;
    c.position.set(...q.from);
    c.updateProjectionMatrix();
    c.lookAt(...q.at);
    c.updateMatrixWorld();
    sunShade.value = 1;
    this.stage.traverse((o) => (o.castShadow = false));
    r.setClearAlpha(0);
    r.setRenderTarget(a);
    r.clear();
    r.render(this.scene, c);
    this.out.uniforms.t.value = a.texture;
    r.setRenderTarget(b);
    r.clear();
    r.render(this.flat, this.fc);
    const W = w * k, H = h * k, px = new Uint8Array(W * H * 4);
    r.readRenderTargetPixels(b, 0, 0, W, H, px);
    r.setRenderTarget(null);
    r.setClearAlpha(clear);
    sunShade.value = sun;
    a.dispose();
    b.dispose();
    const cv = document.createElement('canvas'), x = cv.getContext('2d'), im = new ImageData(W, H);
    cv.width = W;
    cv.height = H;
    for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    x.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  }

  // ---------- products ----------
  gear(kind, tier) {
    const G = this.G, w = G.world;
    if (kind === 'watch') return Promise.resolve(this.dial(tier));
    return this.take(`gear:${kind}:${tier}`, 150, 120, async () => {
      if (kind === 'ball') {
        const m = w.ballMat.clone();
        paintBall(m, null, false, {});
        m.color.set(['#b9b58f', '#f6f5f0', '#ffffff'][tier]);
        m.roughness = [0.75, 0.34, 0.12][tier];
        m.envMap = w.env;
        m.needsUpdate = true;
        return { ...this.trio(m, w), done: () => m.dispose() };
      }
      const model = { driver: 'driver', irons: 'iron', wedges: 'wedge', putter: 'putter' }[kind], o = new THREE.Mesh(clubGeo(w, model, tier), w.propMat);
      o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox, y = b.min.y, tall = kind === 'irons' || kind === 'wedges', g = new THREE.Group();
      g.add(o);
      if (kind === 'irons') for (const [i, x] of [[1, 0.075], [2, 0.15]]) {
        const c = o.clone();
        c.position.set(x * 0.62, -i * 0.006, -x * 0.75);
        g.add(c);
      }
      const at = [tall ? 0.012 : -0.02, y + (tall ? 0.045 : 0.05), kind === 'irons' ? 0.0 : 0.035];
      return { o: g, at, from: kind === 'putter' ? [0.34, y + 0.34, 0.42] : tall ? [0.42, y + 0.17, 0.3] : [0.3, y + 0.24, 0.42], fov: kind === 'irons' ? 24 : 20 };
    });
  }
  // one ball, mark towards you. close: right up against it, to draw on
  // o: the colour and stripe of a ball that came from somewhere else
  ball(id, mark, close, o = {}) {
    return this.take(`ball:${id || ''}:${mark || ''}:${close ? 1 : 0}:${o.color || ''}${o.band || ''}`, close ? 300 : 148, close ? 300 : 148, async () => {
      const w = this.G.world, m = w.ballMat.clone(), b = new THREE.Mesh(w.ball.geometry, m);
      paintBall(m, id, false, { mark, big: true, ...o });
      m.envMap = w.env;
      if (!close) b.rotation.set(0.1, -0.1, 0.06);
      return { o: b, at: [0, 0, 0], from: [0, 0, 1], fov: (360 / Math.PI) * Math.atan(BALL_R * (close ? Math.sin(PATCH / 2) : 1.04)), done: () => m.dispose() };
    });
  }
  // three, twelve, or the pole that gets one back out of the lake
  pack(k) {
    const w = this.G.world, [orb, mark, , o] = this.G.career.skin;
    return this.take(`pack:${k}:${orb || ''}:${mark}:${o.color || ''}`, 150, 120, async () => {
      const m = w.ballMat.clone(), g = new THREE.Group(), std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: w.env, envMapIntensity: metalness ? 1 : 0.4 });
      paintBall(m, orb, false, { mark, ...o });
      m.envMap = w.env;
      if (k === 'pole') {
        const steel = std('#c9ced3', 0.25, 0.9), add = (geo, mat, x, y, z = 0) => { const e = new THREE.Mesh(geo, mat); e.position.set(x, y, z); g.add(e); return e; };
        for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.0042 + i * 0.0014, 0.0042 + i * 0.0014, 0.075, 14), steel, 0, 0.06 + i * 0.07);
        add(new THREE.CylinderGeometry(0.0115, 0.0125, 0.075, 16), std('#c5281f', 0.8), 0, 0.345);
        for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(0.0215, 0.0022, 8, 28).rotateX(Math.PI / 2 + (i - 1) * 0.5), std('#dfff00', 0.5), 0, 0.004);
        add(new THREE.SphereGeometry(BALL_R, 28, 20), m, 0, 0.002);
        g.rotation.z = -0.62;
        return { o: g, at: [0.085, 0.13, 0], from: [0.1, 0.2, 0.95], fov: 21, done: () => m.dispose() };
      }
      const n = k === 'dozen' ? [4, 3] : [3, 1], box = std('#1d4634', 0.75), lip = std('#dfff00', 0.6), W = n[0] * 0.045 + 0.008, D = n[1] * 0.045 + 0.008, tall = 0.024;
      for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) {
        const b = new THREE.Mesh(w.ball.geometry, m);
        b.position.set((i - (n[0] - 1) / 2) * 0.045, 0.004, (j - (n[1] - 1) / 2) * 0.045);
        b.rotation.set(-0.5 + ((i * 7 + j * 5) % 5) * 0.12, 0.2 - ((i * 3 + j) % 4) * 0.14, 0);
        g.add(b);
      }
      for (const [x, z, a, c] of [[0, D / 2, W, 0.003], [0, -D / 2, W, 0.003], [W / 2, 0, 0.003, D], [-W / 2, 0, 0.003, D]]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(a, tall, c), box), t = new THREE.Mesh(new THREE.BoxGeometry(a + 0.0008, 0.003, c + 0.0008), lip);
        s.position.set(x, -0.007, z);
        t.position.set(x, 0.0065, z);
        g.add(s, t);
      }
      return { o: g, at: [0, -0.002, 0], from: [0.1, 0.24, 0.3], fov: k === 'dozen' ? 30 : 23, done: () => m.dispose() };
    });
  }
  trinket(id) {
    return this.take(`mk:${id}`, 104, 104, async () => {
      const o = build(id, this.G.world.env), b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z) * 0.72 + 0.006;
      return { o, at: c.toArray(), from: [c.x + 0.09, c.y + 0.2, c.z + 0.34], fov: (360 / Math.PI) * Math.atan(r / 0.4), done: () => o.dispose() };
    });
  }
  // the ball at your feet, turned the way it is really lying
  lying(q) {
    const k = `lying${(this.nth = (this.nth || 0) + 1)}`, w = this.G.world, p = this.take(k, 148, 148, async () => {
      const m = w.ballMat.clone(), b = new THREE.Mesh(w.ball.geometry, m);
      m.envMap = w.env;
      m.emissiveMap = null;
      m.emissive.set(0);
      b.quaternion.copy(q);
      return { o: b, at: [0, 0, 0], from: [0, 0, 1], fov: (360 / Math.PI) * Math.atan(BALL_R * 1.04), done: () => m.dispose() };
    });
    cache.delete(k); // never the same twice
    return p;
  }
  trio(m, w) {
    const g = new THREE.Group(), R = BALL_R;
    for (const [x, y, z, r] of [[-R * 1.02, R, 0, 0.4], [R * 1.02, R, 0, -0.7], [0, R + R * 1.62, -R * 0.45, 0.15]]) {
      const b = new THREE.Mesh(w.ball.geometry, m);
      b.position.set(x, y, z);
      b.rotation.set(0.12, r - Math.PI / 2, 0.1);
      g.add(b);
    }
    return { o: g, at: [0, R * 1.75, 0], from: [0.03, 0.075, 0.3], fov: 24 };
  }
  // a watch face, telling you what it would tell you
  face(id) {
    const k = `face:${id}`;
    if (cache.has(k)) return cache.get(k);
    const c = document.createElement('canvas');
    c.width = c.height = 340;
    this.G.watch.draw(c, { wind: { mph: 9, r: 35 }, n: 7, par: 4, b: 158, m: 144, f: 131, plays: null, score: '-2', shot: 2, vs: '', pot: 0 }, FACES[id]);
    const u = c.toDataURL('image/png');
    cache.set(k, u);
    return u;
  }
  dial(tier) {
    const k = `dial${tier}`;
    if (cache.has(k)) return cache.get(k);
    const c = document.createElement('canvas'), W = this.G.watch;
    c.width = c.height = 260;
    W.draw(c, { n: 7, par: 4, b: 158, m: 144, f: 131, plays: tier ? 149 : null, score: '-2', shot: 2, pot: 0 }, FACES.muni);
    if (tier === 2) {
      const x = c.getContext('2d');
      x.strokeStyle = '#dfff00';
      x.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        const a = 0.5 + i * 1.05;
        x.beginPath();
        x.moveTo(130 + Math.cos(a) * 86, 130 + Math.sin(a) * 86);
        x.lineTo(130 + Math.cos(a) * 98, 130 + Math.sin(a) * 98);
        x.stroke();
      }
    }
    const u = c.toDataURL();
    cache.set(k, u);
    return u;
  }
  merch(id, kind) {
    const G = this.G;
    return this.take(`merch:${id}:${kind}`, 150, 120, async () => {
      if (kind === 'ball') {
        const m = G.world.ballMat.clone();
        paintBall(m, id);
        m.envMap = G.world.env;
        return { ...this.trio(m, G.world), done: () => m.dispose() };
      }
      // nobody inside: just the clothes
      const d = await loadBody('male'), m = new Human(d, dressed({ sex: 'male' }, kind === 'hat' ? { hat: id } : { shirt: `${id}:${kind}` })), keep = kind === 'hat' ? /^cap|^bucket|^visor/ : /^polo|^collar|^placket|^buttons/;
      m.idle(0.4);
      if (m.watch) m.watch.visible = false;
      for (const n in m.meshes) m.meshes[n].visible = keep.test(n);
      m.root.updateMatrixWorld(true);
      const done = () => { m.root.removeFromParent(); m.dispose(); };
      if (kind === 'hat') {
        const y = m.B.head.getWorldPosition(new THREE.Vector3()).y + 0.17;
        return { o: m.root, at: [0, y - 0.045, 0.05], from: [0.42, y + 0.12, 1.1], fov: 14.5, done };
      }
      return { o: m.root, at: [0, 1.24, 0], from: [0.5, 1.35, 2.6], fov: 17, done };
    });
  }

  portrait(key, look) {
    return this.take(`face:${key}`, 96, 96, async () => {
      const d = await loadBody(look.sex || 'male', look), m = new Human(d, { ...look, hand: 'right' });
      m.idle(0.4);
      m.root.updateMatrixWorld(true);
      const hd = m.B.head.getWorldPosition(new THREE.Vector3()).y + 0.085;
      return { o: m.root, at: [0, hd, 0.02], from: [0.42, hd + 0.05, 1.7], fov: 13.5, done: () => { m.root.removeFromParent(); m.dispose(); } };
    });
  }
}
