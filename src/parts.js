// Things that bolt on to the cart: modelled wheels, and everything a sensible person would leave in the shop.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s.isVector3 ? s : V(s, s, s));
// many small pieces, one draw
function fuse(list) {
  const P = [], N = [];
  for (const [geo, m] of list) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m), v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      N.push(v.x, v.y, v.z);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return out;
}
// everything on a group that never moves by itself and looks the same becomes one piece
export function pack(root, moving) {
  const still = new Set(moving), walk = (top) => {
    const kinds = new Map(), inv = new THREE.Matrix4().copy(top.matrixWorld).invert();
    const go = (e) => {
      if (e !== top && still.has(e)) return walk(e);
      if (e.isMesh && !still.has(e.material) && !e.material.map) {
        const m = e.material, k = [m.type, m.color.getHexString(), m.color.r > 1 ? m.color.toArray().join() : '', m.roughness, m.metalness, m.envMapIntensity, m.opacity, m.blending, m.side, e.castShadow].join();
        (kinds.get(k) || kinds.set(k, []).get(k)).push(e);
      }
      [...e.children].forEach(go);
    };
    go(top);
    for (const L of kinds.values()) {
      if (L.length < 2) continue;
      const one = new THREE.Mesh(fuse(L.map((e) => [e.geometry, new THREE.Matrix4().multiplyMatrices(inv, e.matrixWorld)])), L[0].material);
      one.castShadow = L[0].castShadow;
      L.forEach((e, i) => { if (i) e.material.dispose(); e.removeFromParent(); });
      top.add(one);
    }
  };
  root.updateMatrixWorld(true);
  walk(root);
}
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
const turn = (prof, n = 40) => new THREE.LatheGeometry(prof.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2); // spun about the axle, outward is +z
const rod = (a, b, r, n = 6) => { const d = b.clone().sub(a), g = cyl(r, r, d.length(), n); return [g, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))]; };
const I = () => new THREE.Matrix4();
const slab = (pts, depth, bevel = 0.003) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 });

// ---------- wheels. Drawn facing out along +z, a little wider than the stock rim so the tire looks low ----------
const LIP = [[0.178, 0.096], [0.181, 0.104], [0.174, 0.111], [0.162, 0.108], [0.156, 0.07]];
export const RIMS = {
  five: (o, m) => ({ paint: fuse([[turn(LIP), I()], ...[0, 1, 2, 3, 4].map((i) => [slab([[-0.017, 0.02], [0.017, 0.02], [0.031, 0.158], [-0.031, 0.158]], 0.016), M4(0, 0, 0.088, 0, 0, (i / 5) * TAU)]), [cyl(0.036, 0.042, 0.03, 20).rotateX(Math.PI / 2), M4(0, 0, 0.1)]]), dark: turn([[0, 0.066], [0.158, 0.066]]), cap: cyl(0.021, 0.021, 0.036, 16).rotateX(Math.PI / 2).translate(0, 0, 0.102) }),
  wire: () => {
    const L = [[turn(LIP), I()], [cyl(0.024, 0.034, 0.05, 16).rotateX(Math.PI / 2), M4(0, 0, 0.098)]];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU, b = a + (i % 2 ? 0.55 : -0.55), z = i % 4 < 2 ? 0.114 : 0.08;
      L.push(rod(V(Math.cos(a) * 0.026, Math.sin(a) * 0.026, z), V(Math.cos(b) * 0.16, Math.sin(b) * 0.16, 0.092), 0.0017, 4));
    }
    for (let i = 0; i < 3; i++) L.push([new THREE.BoxGeometry(0.018, 0.05, 0.012), M4(Math.cos((i / 3) * TAU + 1.57) * 0.026, Math.sin((i / 3) * TAU + 1.57) * 0.026, 0.126, 0, 0, (i / 3) * TAU)]);
    return { paint: fuse(L), dark: turn([[0, 0.058], [0.158, 0.058]]) };
  },
  dish: () => {
    const L = [[turn([[0.18, 0.096], [0.182, 0.106], [0.176, 0.113], [0.166, 0.112], [0.158, 0.1], [0.112, 0.066], [0.104, 0.062], [0.05, 0.066], [0.044, 0.084], [0, 0.088]]), I()]];
    for (let i = 0; i < 16; i++) L.push([ball(0.0062, 8, 6), M4(Math.cos((i / 16) * TAU) * 0.168, Math.sin((i / 16) * TAU) * 0.168, 0.113)]);
    return { paint: fuse(L), dark: fuse([0, 1, 2, 3, 4, 5].map((i) => [cyl(0.0165, 0.0165, 0.004, 14).rotateX(Math.PI / 2), M4(Math.cos((i / 6) * TAU) * 0.077, Math.sin((i / 6) * TAU) * 0.077, 0.066)])) };
  },
  turbine: () => ({ paint: fuse([[turn(LIP), I()], ...Array.from({ length: 18 }, (_, i) => [slab([[-0.004, 0.03], [0.008, 0.03], [0.034, 0.158], [0.012, 0.16]], 0.007, 0.0015), new THREE.Matrix4().multiplyMatrices(M4(0, 0, 0.09, 0, 0, (i / 18) * TAU), M4(0, 0, 0, 0, 0.45, 0))]), [ball(0.036, 18, 12), M4(0, 0, 0.092, 0, 0, 0, V(1, 1, 0.6))]]), dark: turn([[0, 0.066], [0.158, 0.066]]) }),
  halo: (o) => ({ black: fuse([[turn(LIP), I()], [turn([[0, 0.09], [0.158, 0.082]]), I()], [cyl(0.03, 0.034, 0.02, 18).rotateX(Math.PI / 2), M4(0, 0, 0.096)]]), glow: fuse([[new THREE.TorusGeometry(0.142, 0.0062, 8, 48), M4(0, 0, 0.09)], [new THREE.TorusGeometry(0.052, 0.004, 8, 32), M4(0, 0, 0.094)]]) }),
  golf: () => {
    // a golf ball cut in half, dimples and all
    const g = new THREE.SphereGeometry(0.172, 88, 44, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), p = g.attributes.position, D = [], v = V();
    for (let i = 0; i < 190; i++) { const z = 1 - (i + 0.5) / 190, r = Math.sqrt(1 - z * z), a = i * 2.399963; D.push([Math.cos(a) * r, Math.sin(a) * r, z]); }
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let best = -1;
      for (const d of D) best = Math.max(best, v.x * d[0] + v.y * d[1] + v.z * d[2]);
      const a = Math.acos(Math.min(1, best)), k = 0.172 * (1 - 0.03 * Math.max(0, 1 - (a / 0.055) ** 2));
      p.setXYZ(i, v.x * k, v.y * k, v.z * k * 0.36 + 0.084);
    }
    g.computeVertexNormals();
    return { white: g };
  },
  wagon: () => ({ wood: fuse([[turn([[0.182, 0.09], [0.182, 0.112], [0.156, 0.112], [0.152, 0.09]]), I()], ...Array.from({ length: 12 }, (_, i) => rod(V(Math.cos((i / 12) * TAU) * 0.03, Math.sin((i / 12) * TAU) * 0.03, 0.1), V(Math.cos((i / 12) * TAU) * 0.158, Math.sin((i / 12) * TAU) * 0.158, 0.1), 0.0078, 8)), [cyl(0.034, 0.042, 0.036, 16).rotateX(Math.PI / 2), M4(0, 0, 0.104)]]), dark: fuse([[turn([[0, 0.07], [0.156, 0.07]]), I()], [cyl(0.018, 0.022, 0.02, 12).rotateX(Math.PI / 2), M4(0, 0, 0.13)]]) }),
  daisy: () => ({ paint: fuse(Array.from({ length: 12 }, (_, i) => [ball(1, 14, 8), new THREE.Matrix4().multiplyMatrices(M4(0, 0, i % 2 ? 0.1 : 0.106, 0, 0, (i / 12) * TAU), M4(0, 0.108, 0, 0.1, 0, 0, V(0.031, 0.068, 0.011)))])), gold: turn([[0, 0.132], [0.028, 0.128], [0.045, 0.114], [0.048, 0.1]]), green: turn([[0, 0.09], [0.172, 0.09]]) }),
  pizza: () => ({ crust: new THREE.TorusGeometry(0.16, 0.021, 10, 44).translate(0, 0, 0.098), cheese: turn([[0, 0.108], [0.08, 0.106], [0.15, 0.104]]), red: fuse([[0, 0, 0], [0.4, 0.1, 1], [1.7, 0.095, 0], [2.9, 0.1, 1], [4.1, 0.09, 0], [5.3, 0.105, 1]].map(([a, r, z]) => [cyl(0.027, 0.028, 0.008, 18).rotateX(Math.PI / 2), M4(Math.cos(a) * r, Math.sin(a) * r, 0.109 + z * 0.001)])), leaf: fuse([[1, 0.052], [2.3, 0.062], [3.5, 0.056], [4.7, 0.05], [5.9, 0.06]].map(([a, r]) => [ball(1, 10, 6), M4(Math.cos(a) * r, Math.sin(a) * r, 0.112, 0, 0, a * 2, V(0.017, 0.009, 0.003))])) }),
};
const FLAT = ['golf', 'daisy', 'pizza'];
// dress one wheel. s is +1 on the right-hand side, -1 on the left
export function fitRim(id, o, std, metal) {
  const m = {
    paint: () => std(o.rimc, id === 'daisy' ? 0.55 : 0.17, id === 'daisy' ? 0 : metal(o.rimc), { envMapIntensity: 1.15 }), dark: () => std('#0c0d0f', 0.75), black: () => std('#121316', 0.28, 0.5), cap: () => std(o.body2, 0.3, 0.2), white: () => std('#f4f3ee', 0.24),
    glow: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(o.glow).multiplyScalar(2.4), fog: false }), wood: () => std('#8a5a30', 0.62), gold: () => std('#f2b51d', 0.6), green: () => std('#2f7a3d', 0.8), crust: () => std('#c98443', 0.8), cheese: () => std('#f3c152', 0.55), red: () => std('#b3301f', 0.5), leaf: () => std('#2f7a2c', 0.7),
  }, G = RIMS[id](o), out = [];
  for (const k in G) {
    const M = m[k]();
    M.side = THREE.DoubleSide;
    out.push([G[k], M]);
  }
  return (s) => {
    const g = new THREE.Group();
    out.forEach(([geo, mat]) => {
      const e = new THREE.Mesh(geo, mat);
      e.castShadow = false;
      if (!FLAT.includes(id)) { // sit it on the outside of the tire
        e.scale.z = 0.55;
        e.position.z = 0.0655;
      }
      g.add(e);
    });
    g.rotation.y = (s * Math.PI) / 2;
    return g;
  };
}

// ---------- bolt-ons. k: { B: the body, put, std, tube, swing, anim, o } ----------
// evenly round the edge of the roof, corners and all: [x, z] at every step
const roofEdge = (step) => {
  const X = 0.592, a = 0.7, b = -1.045, r = 0.13, L = [], P = [];
  const add = (x, z) => L.push([x, z]), bend = (cx, cz, from) => { for (let i = 0; i <= 8; i++) add(cx + Math.cos(from + (i / 8) * (Math.PI / 2)) * r, cz + Math.sin(from + (i / 8) * (Math.PI / 2)) * r); };
  bend(X - r, a - r, 0);
  bend(-X + r, a - r, Math.PI / 2);
  bend(-X + r, b + r, Math.PI);
  bend(X - r, b + r, Math.PI * 1.5);
  add(...L[0]);
  let len = 0;
  for (let i = 1; i < L.length; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
  const n = Math.round(len / step / 8) * 8, gap = len / n;
  let i = 1, at = 0;
  for (let k = 0; k < n; k++) {
    let d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    while (k * gap > at + d && i < L.length - 1) { at += d; i++; d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); }
    const f = Math.min(1, (k * gap - at) / (d || 1));
    P.push([L[i - 1][0] + (L[i][0] - L[i - 1][0]) * f, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * f]);
  }
  return P;
};
export const BITS = {
  surf({ put, std, tube, B, o }) {
    const len = 0.92, prof = [], w = (t) => 0.235 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.62) * (t > 0 ? 1 - t * 0.12 : 1), N = 26;
    const shell = (k, h, lift) => { const P = [], ix = []; for (let i = 0; i <= N; i++) { const t = (i / N) * 2 - 1, W = Math.max(0.002, w(t) * k), rock = Math.max(0, t) ** 3 * 0.09; for (let j = 0; j < 12; j++) { const a = (j / 12) * TAU; P.push(Math.cos(a) * W, Math.sin(a) * h * Math.min(1, W / 0.05) + rock + lift, t * len); } } for (let i = 0; i < N; i++) for (let j = 0; j < 12; j++) { const a = i * 12 + j, b = i * 12 + ((j + 1) % 12); ix.push(a, a + 12, b, b, a + 12, b + 12); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    put(shell(1, 0.028, 0), std('#f6efdc', 0.22, 0, { side: THREE.DoubleSide }), 0.02, 1.932, 0.0);
    put(shell(0.3, 0.012, 0.0205), std(o.body2, 0.25, 0, { side: THREE.DoubleSide }), 0.02, 1.932, 0.0);
    for (const x of [-0.06, 0, 0.06]) put(slab([[0, 0], [0.1, 0], [0.03, 0.09], [0.0, 0.1]], 0.005, 0.001), std('#17181b', 0.4), 0.02 + x, 1.948, x ? -0.72 : -0.8, B, 0, -Math.PI / 2);
    for (const z of [-0.45, 0.4]) {
      tube([[-0.5, 1.885, z], [0.5, 1.885, z]], 0.014, std('#17181b', 0.5, 0.3));
      for (const x of [-0.5, 0.5]) put(new THREE.BoxGeometry(0.05, 0.06, 0.06), std('#17181b', 0.6), x, 1.86, z);
      tube([[-0.27, 1.885, z], [-0.2, 1.957, z], [0.02, 1.966, z], [0.24, 1.957, z], [0.31, 1.885, z]], 0.007, std('#c9372a', 0.7));
    }
  },
  fin({ put, std, o }) {
    const s = new THREE.Shape();
    s.moveTo(0.3, 0);
    s.bezierCurveTo(0.2, 0.2, 0.06, 0.38, -0.2, 0.44);
    s.bezierCurveTo(-0.12, 0.3, -0.14, 0.12, -0.18, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.015);
    put(g, std('#5d6b78', 0.38, 0.1), 0, 1.855, -0.22, undefined, 0, -Math.PI / 2);
  },
  string({ put, tube, std, B, anim, moving }) {
    const P = roofEdge(0.118), C = ['#ff4a3a', '#ffc21f', '#3fe07a', '#38b6ff', '#ff5fb4'], L = C.map(() => []), caps = [];
    P.forEach(([x, z], i) => { const y = 1.782 - 0.022 * Math.sin((i % 4) * (Math.PI / 4)); L[i % 5].push([ball(0.0165, 8, 7), M4(x, y - 0.02, z, 0, 0, 0, V(1, 1.35, 1))]); caps.push([cyl(0.008, 0.009, 0.02, 6), M4(x, y + 0.006, z)]); });
    put(fuse(caps), std('#17181b', 0.7), 0, 0, 0);
    tube([...P.map(([x, z], i) => [x, 1.792 - 0.022 * Math.sin((i % 4) * (Math.PI / 4)), z]), [P[0][0], 1.792, P[0][1]]], 0.0035, std('#1c2420', 0.8), B, 160);
    const M = C.map((c, i) => { const m = new THREE.MeshBasicMaterial({ fog: false }), base = new THREE.Color(c); m.color.copy(base).multiplyScalar(1.7); put(fuse(L[i]), m, 0, 0, 0).castShadow = false; moving.push(m); return [m, base]; });
    anim.push((dt, v, t) => M.forEach(([m, b], i) => m.color.copy(b).multiplyScalar(1.45 + 0.55 * Math.sin(t * 2.1 + i * 1.257))));
  },
  fringe({ put, tube, std, o, B }) {
    const A = [], C = [], E = roofEdge(0.022);
    E.forEach(([x, z], i) => (Math.floor(i / 4) % 2 ? C : A).push([cyl(0.0105, 0.007, 0.115, 5), M4(x, 1.738 - 0.012 * Math.sin(((i % 4) + 0.5) * (Math.PI / 4)), z)]));
    put(fuse(A), std('#f1e8d2', 0.95), 0, 0, 0);
    put(fuse(C), std(o.body2, 0.95), 0, 0, 0);
    tube([...E, E[0]].map(([x, z]) => [x, 1.803, z]), 0.014, std(o.body2, 0.8), B, 200);
  },
  prop({ put, std, B, anim, moving }) {
    const g = new THREE.Group(), w = std('#7a4a24', 0.35), tip = std('#f2c230', 0.5), nose = std('#c9372a', 0.25, 0.1);
    g.position.set(0, 0.65, 1.17);
    g.scale.setScalar(1.3);
    for (const s of [0, Math.PI]) {
      const b = new THREE.Group();
      b.rotation.z = s;
      put(slab([[-0.018, 0], [0.018, 0], [0.036, 0.13], [0.03, 0.205], [-0.03, 0.205], [-0.03, 0.12]], 0.008, 0.003), w, 0, 0.01, 0, b, 0, 0.42);
      put(slab([[-0.03, 0.205], [0.03, 0.205], [0.018, 0.245], [-0.018, 0.245]], 0.008, 0.003), tip, 0, 0.01, 0, b, 0, 0.42);
      g.add(b);
    }
    put(new THREE.SphereGeometry(0.046, 18, 10, 0, TAU, 0, Math.PI / 2).scale(1, 1.7, 1), nose, 0, 0, 0, g, Math.PI / 2);
    B.add(g);
    put(cyl(0.02, 0.026, 0.12), std('#3a3f44', 0.4, 0.7), 0, 0.65, 1.11, B, Math.PI / 2);
    moving.push(g);
    let w_ = 0;
    anim.push((dt, v) => { w_ += (Math.abs(v) * 5 + 0.6 - w_) * Math.min(1, dt * 2); g.rotation.z += w_ * dt; });
  },
  duck({ put, std, B, swing }) {
    const g = new THREE.Group(), y = std('#ffd21f', 0.28), k = std('#17181b', 0.2);
    g.position.set(-0.2, 0.925, 0.585);
    put(ball(0.055, 20, 14).scale(0.92, 0.72, 1.2), y, 0, 0.036, 0, g);
    put(new THREE.ConeGeometry(0.026, 0.06, 10), y, 0, 0.066, -0.06, g, -0.9);
    for (const s of [-1, 1]) put(ball(0.03, 12, 8).scale(0.35, 0.7, 1.1), y, s * 0.048, 0.045, -0.008, g, 0.25);
    put(ball(0.037, 18, 14), y, 0, 0.1, 0.03, g);
    put(ball(0.02, 12, 8).scale(1.15, 0.42, 1), std('#f07a1c', 0.4), 0, 0.094, 0.069, g);
    for (const s of [-1, 1]) put(ball(0.0062, 8, 6), k, s * 0.018, 0.112, 0.06, g);
    B.add(g);
    swing.push({ g, k: 0.03, w: 9 });
  },
  bobble({ put, std, B, swing }) {
    // the likeness is Duck Delgado's. He asked for a cut
    const g = new THREE.Group(), skin = std('#b97f56', 0.6), hd = new THREE.Group();
    g.position.set(-0.2, 0.915, 0.585);
    put(cyl(0.042, 0.046, 0.014, 20), std('#17181b', 0.4), 0, 0.007, 0, g);
    for (const s of [-1, 1]) put(cyl(0.0105, 0.012, 0.03, 8), std('#d9cba4', 0.8), s * 0.014, 0.03, 0, g);
    put(ball(0.03, 14, 10).scale(1, 1.05, 0.82), std('#5b2a86', 0.7), 0, 0.064, 0, g);
    for (const s of [-1, 1]) put(cyl(0.0075, 0.0085, 0.044, 7), skin, s * 0.032, 0.062, 0.008, g, -0.35, 0, s * 0.35);
    put(cyl(0.004, 0.004, 0.02, 6), std('#c9ced3', 0.3, 0.9), 0, 0.098, 0, g);
    hd.position.set(0, 0.104, 0);
    put(ball(0.046, 20, 16).scale(0.95, 1.05, 0.95), skin, 0, 0.044, 0, hd);
    put(new THREE.SphereGeometry(0.048, 20, 10, 0, TAU, 0, Math.PI / 2), std('#5b2a86', 0.7), 0, 0.056, 0, hd);
    put(cyl(0.034, 0.034, 0.005, 18).scale(1, 1, 1.15), std('#5b2a86', 0.7), 0, 0.059, 0.036, hd);
    for (const s of [-1, 1]) { put(ball(0.0095, 10, 8), std('#ffffff', 0.3), s * 0.016, 0.047, 0.037, hd); put(ball(0.0048, 8, 6), std('#17181b', 0.3), s * 0.016, 0.047, 0.0455, hd); }
    put(ball(0.0075, 8, 6), skin, 0, 0.035, 0.046, hd);
    put(new THREE.BoxGeometry(0.03, 0.007, 0.008), std('#2a1a10', 0.9), 0, 0.024, 0.041, hd);
    g.add(hd);
    B.add(g);
    swing.push({ g: hd, k: 0.24, w: 11 });
  },
  disco({ put, std, B, anim, moving }) {
    const g = new THREE.Group(), T = [], R = 0.088;
    g.position.set(0, 1.585, -0.1);
    for (let i = 1; i < 13; i++) { const f = (i / 13) * Math.PI, n = Math.max(4, Math.round(Math.sin(f) * 26)); for (let j = 0; j < n; j++) { const a = (j / n) * TAU, d = V(Math.sin(f) * Math.cos(a), Math.cos(f), Math.sin(f) * Math.sin(a)), jig = V(d.x + Math.sin(i * 7 + j * 3) * 0.05, d.y + Math.cos(i * 5 + j) * 0.05, d.z).normalize(); T.push([new THREE.PlaneGeometry(0.0195, 0.0195), new THREE.Matrix4().compose(d.multiplyScalar(R), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), jig), V(1, 1, 1))]); } }
    put(fuse(T), std('#ffffff', 0.05, 1, { envMapIntensity: 2.4 }), 0, 0, 0, g);
    put(ball(R * 0.97, 20, 14), std('#3a3f46', 0.5, 0.6), 0, 0, 0, g);
    B.add(g);
    put(cyl(0.002, 0.002, 0.16, 5), std('#22252a'), 0, 1.75, -0.1);
    moving.push(g);
    anim.push((dt) => (g.rotation.y += dt * 0.9));
  },
  balloons({ put, std, tube, B, swing }) {
    const g = new THREE.Group();
    g.position.set(-0.53, 1.32, -0.86);
    [['#e02f3c', -0.17, 1.02, -0.12], ['#ffc21f', 0.06, 1.22, -0.2], ['#2a86e0', -0.3, 1.26, -0.32], ['#3fb85a', -0.06, 1.4, -0.02], ['#f06cb0', -0.13, 1.08, -0.42]].forEach(([c, x, y, z]) => {
      const m = std(c, 0.16, 0, { transparent: true, opacity: 0.94 });
      put(ball(0.135, 22, 18).scale(1, 1.18, 1), m, x, y, z, g);
      put(new THREE.ConeGeometry(0.018, 0.026, 8), m, x, y - 0.168, z, g);
      tube([[0, 0, 0], [x * 0.35, y * 0.42, z * 0.3], [x, y - 0.175, z]], 0.002, std('#e9e9e4', 0.8), g);
    });
    B.add(g);
    swing.push({ g, k: 0.045, w: 1.7, drag: 0.03 });
  },
  stacks({ put, tube, std, B }) {
    const m = std('#e9edf0', 0.1, 1, { envMapIntensity: 1.2 });
    for (const s of [-1, 1]) {
      tube([[s * 0.55, 0.36, -0.42], [s * 0.665, 0.38, -0.62], [s * 0.675, 0.5, -0.8], [s * 0.675, 0.9, -0.84], [s * 0.675, 1.7, -0.84], [s * 0.675, 2.02, -0.85], [s * 0.69, 2.16, -0.93]], 0.034, m, B, 40);
      put(cyl(0.05, 0.05, 0.62, 18, 1, true), std('#cfd4d8', 0.16, 1), s * 0.675, 1.2, -0.84);
      const d = [];
      for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + (i % 2) * 0.35; d.push([cyl(0.009, 0.009, 0.003, 8), new THREE.Matrix4().compose(V(Math.cos(a) * 0.0505, -0.24 + i * 0.08, Math.sin(a) * 0.0505), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a))), V(1, 1, 1))]); }
      put(fuse(d), std('#17181b', 0.8), s * 0.675, 1.2, -0.84);
      put(new THREE.BoxGeometry(0.12, 0.02, 0.03), std('#17181b', 0.5), s * 0.6, 1.62, -0.83);
    }
  },
  rocket({ put, std, B, o, anim, moving }) {
    const F = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), w = std('#f3f1ea', 0.25), r = std(o.body2, 0.3), k = std('#2b2e33', 0.35, 0.8);
      g.position.set(s * 0.7, 1.02, -0.86);
      put(cyl(0.085, 0.085, 0.62, 22), w, 0, 0, 0, g, Math.PI / 2);
      put(new THREE.SphereGeometry(0.085, 22, 12, 0, TAU, 0, Math.PI / 2).scale(1, 2.1, 1), r, 0, 0, 0.31, g, Math.PI / 2);
      for (const z of [-0.2, 0.16]) put(cyl(0.0875, 0.0875, 0.045, 22), r, 0, 0, z, g, Math.PI / 2);
      put(cyl(0.05, 0.08, 0.1, 20, 1, true), k, 0, 0, -0.355, g, Math.PI / 2);
      for (let i = 0; i < 3; i++) { const f = new THREE.Group(); f.rotation.z = (i / 3) * TAU + (s > 0 ? 0 : Math.PI); put(slab([[0, -0.08], [0, 0.1], [0.1, -0.06], [0.1, -0.13]], 0.008, 0.002), r, 0.08, 0, -0.22, f, Math.PI / 2); g.add(f); }
      put(new THREE.BoxGeometry(0.12, 0.03, 0.05), std('#17181b', 0.5), -s * 0.1, 0, 0.05, g);
      for (const [R, L, c] of [[0.058, 0.62, [2.6, 0.7, 0.08]], [0.034, 0.4, [3.2, 2.5, 1.1]]]) {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), e = put(new THREE.ConeGeometry(R, L, 14, 1, true).translate(0, L / 2, 0), m, 0, 0, -0.38, g, -Math.PI / 2);
        e.castShadow = false;
        moving.push(e, m);
        F.push(e);
      }
      B.add(g);
    }
    let p = 0;
    anim.push((dt, v, t) => { p += (Math.min(1, Math.max(0, (Math.abs(v) - 1.5) / 7)) - p) * Math.min(1, dt * 3); F.forEach((e, i) => { const f = p * (0.85 + 0.15 * Math.sin(t * 47 + i * 2)); e.visible = f > 0.03; e.scale.set(0.6 + 0.4 * f, Math.max(0.01, f), 0.6 + 0.4 * f); }); });
  },
};
