// Leaving the cart in the shed. You carry your own bag, it costs less, and it is the best thing you will do for your legs all week.
// Nobody makes you walk every step of it: once you have seen where a shot went, you can walk to it and be there.
import * as THREE from 'three';
import { S } from './course.js';
import { clamp, lerp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot;
export const OWN = 300; // a used cart, from the row behind the shed
const FAR = 45, STANDS = [[-1.5, 0.7], [-1.7, -0.6], [-1.1, 1.6], [-2.2, 0]];

// a piece of a tube, standing up, for whatever is sewn onto the side of the bag
const wrap = (r, r2, h, from, arc) => new THREE.CylinderGeometry(r, r2, h, 14, 4, true, from, arc);
// the shirt as it sits on him right now, seen from his own chest
function shirtOf(m) {
  const at = [], q = m.qChest.clone().invert(), p = m.T.spine_03.p, v = V();
  m.root.updateMatrixWorld(true);
  const back = m.root.matrixWorld.clone().invert();
  for (const n in m.meshes) {
    const M = m.meshes[n];
    if (/^(arms|head|eyes|brows|lash|hair|curl|tie|cap|visor|glove|stache|big)/i.test(n) || !M.isSkinnedMesh) continue;
    const G = M.geometry, P = G.attributes.position, I = G.index, L = new Float32Array(P.count * 3), si = G.attributes.skinIndex, sw = G.attributes.skinWeight, limb = M.skeleton.bones.map((b) => /arm|hand/.test(b.name)), sleeve = new Uint8Array(P.count);
    for (let i = 0; i < P.count; i++) {
      M.applyBoneTransform(i, v.fromBufferAttribute(P, i));
      v.applyMatrix4(M.matrixWorld).applyMatrix4(back).sub(p).applyQuaternion(q);
      v.toArray(L, i * 3);
      let w = 0;
      for (let k = 0; k < 4; k++) if (limb[si.getComponent(i, k)]) w += sw.getComponent(i, k);
      sleeve[i] = w > 0.8 ? 1 : 0;
    }
    const N = I ? I.count : P.count;
    for (let i = 0; i < N; i += 3) {
      const T = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k) * 3);
      if (T.some((k) => sleeve[k / 3] || Math.abs(L[k]) > 0.3 || L[k + 1] < -0.4 || L[k + 1] > 0.34)) continue;
      T.forEach((k) => at.push(L[k], L[k + 1], L[k + 2]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}
// one strap: up from the bag, over the shoulder, down the front and away under the arm. It lies on whatever he is wearing
function strapOn(shirt, s) {
  const ray = new THREE.Raycaster(), L = [], from = V(), dir = V(), mid = V();
  for (let i = 0; i <= 30; i++) {
    const u = i / 30, a = lerp(-128, 30, u) * (Math.PI / 180); // behind him, round over the top, to the front
    const x = s * lerp(0.07, 0.108, Math.min(1, u / 0.6));
    mid.set(x, 0.05, 0.0);
    dir.set(0, Math.cos(a), Math.sin(a));
    from.copy(mid).addScaledVector(dir, 0.6);
    ray.set(from, dir.clone().negate());
    const hit = ray.intersectObject(shirt, false)[0];
    if (hit && hit.point.clone().sub(mid).dot(dir) > 0.03) L.push(hit.point.clone().addScaledVector(dir, 0.006)); // not the far side of the collar
  }
  // and the straight run down the front
  const top = L.at(-1);
  if (top) for (let k = 1; k <= 7; k++) {
    const y = top.y - k * 0.022, x = top.x + s * 0.012 * (k / 7) ** 2;
    ray.set(from.set(x, y, 0.6), dir.set(0, 0, -1));
    const hit = ray.intersectObject(shirt, false)[0];
    if (hit && hit.point.z > 0) L.push(hit.point.clone().add(V(0, 0, 0.006)));
  }
  if (L.length < 6) return null;
  // and round the ribs, under the arm, back to where it came from
  const end = L.at(-1), a0 = Math.atan2(end.x, end.z);
  for (let k = 1; k <= 10; k++) {
    const a = a0 + s * (k / 10) * 1.75, y = end.y - 0.02 - 0.012 * k;
    dir.set(Math.sin(a), 0, Math.cos(a));
    ray.set(from.set(0, y, 0).addScaledVector(dir, 0.6), dir.clone().negate());
    const hit = ray.intersectObject(shirt, false)[0];
    if (hit) L.push(hit.point.clone().addScaledVector(dir, 0.005));
  }
  const C = new THREE.CatmullRomCurve3(L), N = 110, W = 0.021, H = 0.0055, P = [], I = [], t = V(), n = V(), b = V(), c = V();
  for (let i = 0; i <= N; i++) {
    C.getPointAt(i / N, c);
    C.getTangentAt(i / N, t);
    n.set(c.y < 0 ? c.x * 0.9 : c.x * 0.2, Math.max(0, c.y - 0.02), c.z).normalize();
    b.crossVectors(t, n).normalize();
    n.crossVectors(b, t).normalize();
    const w = W * (i < 5 ? 0.6 + i * 0.08 : 1); // padded where it matters
    for (const [f, o] of [[-1, -H], [-1, H * 0.5], [-0.8, H], [0.8, H], [1, H * 0.5], [1, -H]]) P.push(c.x + b.x * w * f + n.x * o, c.y + b.y * w * f + n.y * o, c.z + b.z * w * f + n.z * o);
    if (i) for (let k = 0; k < 6; k++) {
      const p = (i - 1) * 6 + k, q = (i - 1) * 6 + ((k + 1) % 6);
      I.push(p, q, p + 6, q, q + 6, p + 6);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
// whose bag it is, sewn down the side
function stitched(name, on) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  [c.width, c.height] = [512, 160];
  x.fillStyle = on;
  x.fillRect(0, 0, 512, 160);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(on.slice(i, i + 2), 16)), dark = r * 0.3 + g * 0.59 + b * 0.11 > 140;
  x.fillStyle = dark ? '#17181b' : '#f4efe2';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  let px = 118;
  do x.font = `italic 800 ${px}px Kanit, "Arial Black", sans-serif`; while (x.measureText(name).width > 470 && (px -= 4) > 30);
  x.fillText(name, 256, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// a stand bag, with a towel somebody should wash
export function golfBag(world, look, m, name) {
  const g = new THREE.Group(), std = (color, roughness = 0.7, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: world.env, envMapIntensity: metalness > 0.4 ? 0.9 : 0.3, ...o });
  const main = std(look.bag, 0.72), trim = std('#17181b', 0.7), rim = std('#17181b', 0.6, 0, { side: THREE.DoubleSide }), steel = std('#c3c8cc', 0.25, 0.9), cloth = std('#ddd6c4', 0.98, 0, { side: THREE.DoubleSide }), stripe = std('#3f6d8c', 0.98, 0, { side: THREE.DoubleSide }), zip = std('#8d9094', 0.4, 0.8);
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, rz = 0, to = g) => {
    const q = new THREE.Mesh(geo, mat);
    q.position.set(x, y, z);
    q.rotation.set(rx, 0, rz);
    q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  };
  // the middle of it is the origin, it stands up along y, and -z is the side that faces the world
  add(new THREE.LatheGeometry([[0, -0.385], [0.098, -0.385], [0.108, -0.36], [0.107, -0.2], [0.112, 0.1], [0.118, 0.3], [0.122, 0.37]].map(([r, y]) => new THREE.Vector2(r, y)), 28), main);
  add(new THREE.LatheGeometry([[0.1, -0.392], [0.115, -0.388], [0.117, -0.35], [0.108, -0.342]].map(([r, y]) => new THREE.Vector2(r, y)), 28), trim);
  add(new THREE.LatheGeometry([[0.108, 0.34], [0.127, 0.338], [0.131, 0.36], [0.129, 0.392], [0.119, 0.395], [0.114, 0.35]].map(([r, y]) => new THREE.Vector2(r, y)), 28), rim);
  add(new THREE.CylinderGeometry(0.114, 0.114, 0.01, 22), trim, 0, 0.345);
  // the big pocket and the small one, bulging the way they do when they are full of balls
  const soft = (w, h, d, n = 7) => {
    const q = new THREE.SphereGeometry(1, 28, 20), P = q.attributes.position, f = (v) => Math.sign(v) * Math.abs(v) ** (2 / n);
    for (let i = 0; i < P.count; i++) {
      const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i), k = (Math.abs(X) ** n + Math.abs(Y) ** n + Math.abs(Z) ** 3) ** (-1 / n);
      P.setXYZ(i, X * k * w, Y * k * h, Z * Math.min(k, 1.15) * d);
    }
    q.computeVertexNormals();
    return q;
  };
  add(soft(0.082, 0.135, 0.052), main, 0, -0.195, -0.1);
  add(soft(0.066, 0.062, 0.036), main, 0, 0.03, -0.103);
  add(new THREE.BoxGeometry(0.13, 0.005, 0.006), zip, 0, -0.092, -0.142, -0.5);
  add(new THREE.BoxGeometry(0.1, 0.005, 0.006), zip, 0, 0.076, -0.13, -0.5);
  add(soft(0.045, 0.15, 0.03).rotateY(Math.PI / 2), main, 0.115, -0.1, -0.01);
  // the name, where everybody behind you can read it
  const tag = add(new THREE.CylinderGeometry(0.1215, 0.117, 0.075, 18, 1, true, Math.PI - 0.88, 1.76), std('#ffffff', 0.75, 0, { map: stitched(name, look.bag) }), 0, 0.2, 0);
  // the towel, clipped to the rim
  const hang = (geo, y0, o) => {
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const a = Math.atan2(P.getX(i), P.getZ(i)), u = clamp((0.325 - (P.getY(i) + y0)) / 0.27, 0, 1), k = (lerp(0.13, 0.137, u) + o) * (1 + (Math.sin(a * 17) * 0.028 + 0.02) * u);
      P.setX(i, Math.sin(a) * k);
      P.setZ(i, Math.cos(a) * k);
    }
    geo.computeVertexNormals();
    return geo;
  };
  add(hang(wrap(1, 1, 0.27, Math.PI + 0.95, 0.72), 0.19, 0), cloth, 0, 0.19);
  for (const y of [0.088, 0.112]) add(hang(wrap(1, 1, 0.009, Math.PI + 0.95, 0.72), y, 0.0012), stripe, 0, y);
  // what is in it
  const blade = new THREE.Shape([[-0.006, -0.004], [0.004, 0.028], [0.056, 0.05], [0.068, 0.04], [0.07, 0.014], [0.05, -0.006], [0.012, -0.012]].map(([a, b]) => new THREE.Vector2(a, b))), iron = new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -0.003);
  for (const [x, z, h, k] of [[0.05, 0.045, 0.27, 2], [-0.045, 0.055, 0.235, 2], [0.0, 0.01, 0.2, 2], [0.07, -0.02, 0.13, 1], [-0.07, -0.005, 0.14, 1], [0.035, -0.07, 0.1, 1], [-0.035, -0.065, 0.115, 1], [0, -0.04, 0.12, 1]]) {
    add(new THREE.CylinderGeometry(0.0045, 0.0045, h, 6), steel, x, 0.34 + h / 2, z);
    if (k === 2) {
      add(new THREE.SphereGeometry(0.036, 18, 12).scale(1, 0.92, 1.35), x > 0.02 ? main : x < 0 ? cloth : trim, x, 0.345 + h, z + 0.018);
      add(new THREE.CylinderGeometry(0.02, 0.013, 0.09, 12), x > 0.02 ? main : x < 0 ? cloth : trim, x, 0.29 + h, z);
    } else {
      // an iron: heel low, toe high, a thick sole
      const q = add(iron, steel, x, 0.34 + h, z);
      q.rotation.y = x * 14 + 0.5;
    }
  }
  // two thin legs, for putting it down
  const legs = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.045, 0.27, 0.112);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 8).translate(0, -0.35, 0), trim, 0, 0, 0, 0, 0, p);
    add(new THREE.SphereGeometry(0.011, 10, 8), trim, 0, -0.7, 0, 0, 0, p);
    g.add(p);
    return p;
  });
  // and the straps, which stay on his shoulders
  const strap = new THREE.Group(), shirt = shirtOf(m), web = std('#1c1d20', 0.85);
  for (const s of [-1, 1]) {
    const q = strapOn(shirt, s);
    if (q) add(q, web, 0, 0, 0, 0, 0, strap);
  }
  shirt.geometry.dispose();
  shirt.material.dispose();
  g.dispose = () => {
    tag.material.map.dispose();
    [g, strap].forEach((o) => { o.removeFromParent(); o.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); q.material.dispose(); } }); });
  };
  return { g, strap, legs };
}

export const Afoot = {
  // how tired you get by when. A golfer in good shape does not notice until the last couple
  weary() {
    if (!this.foot) return 0;
    return clamp((this.round.i - 4) / 4, 0, 1) * clamp((this.career.legs - 24) / 34, 0.12, 1);
  },
  // another hole on your feet
  trudge(i) {
    if (i) this.career.workOut(0.13);
    if (i > 4 && this.weary() > 0.05) this.hint('weary', 'That bag got heavier. Tired legs take a little off every swing.', 5200, () => this.state === 'walk');
  },
  // where to reach for a club: over the shoulder, or into the bag once it is standing there
  sackAt(o) {
    const p = this.me, y = this.course.heightAt(p.x, p.z);
    return o.set(p.x, y + (this.state === 'bag' ? 0.92 : 1.6), p.z);
  },
  // the bag: on your back, or stood up beside you while you hit
  bagStep() {
    if (!this.foot && !(this.duty && this.duty.bag)) {
      if (this.sack) this.sack.g.dispose(), (this.sack = null);
      return;
    }
    const m = this.man, w = this.world, st = this.state;
    if (!m.qChest) return;
    if (!this.sack || this.sack.w !== w || this.sack.man !== m.meshes) {
      if (this.sack) this.sack.g.dispose();
      this.sack = { ...golfBag(w, this.career.cart, m, this.career.g.name.split(' ')[0].toUpperCase()), w, man: m.meshes, on: null };
    }
    if (this.foot) this.cart.g.visible = false;
    const B = this.sack, back = st === 'walk' && !this.actQ && this.pose === 'walk';
    B.g.visible = B.strap.visible = m.root.visible || !back;
    if (back) {
      if (B.g.parent !== m.root) m.root.add(B.g, B.strap);
      const p = m.T.spine_03.p, q = m.qChest;
      B.strap.position.copy(p);
      B.strap.quaternion.copy(q);
      B.strap.visible = true;
      B.g.position.copy(V(0.02, -0.07, -0.255).applyQuaternion(q)).add(p);
      B.g.quaternion.copy(q).multiply((this.sackQ || (this.sackQ = new THREE.Quaternion())).setFromEuler(new THREE.Euler(0.05, 0, -0.42)));
      B.legs.forEach((l) => l.rotation.set(0, 0, 0));
      B.on = null;
      return;
    }
    B.strap.visible = false;
    if (B.g.parent !== w.scene) w.scene.add(B.g);
    if (st === 'bag') {
      // stood up right where he was
      const p = this.me;
      B.on = null;
      B.g.rotation.set(-0.3, p.yaw + 0.3, 0, 'YXZ');
      B.g.position.set(p.x, this.course.heightAt(p.x, p.z) + 0.385, p.z);
      B.legs.forEach((l, i) => l.rotation.set(0.62, 0, (i ? 1 : -1) * 0.2));
      return;
    }
    const b = this.ball || this.me, key = `${st === 'holed' ? 'h' : ''}${b.x.toFixed(1)},${b.z.toFixed(1)}`;
    if (B.on !== key && (!B.on || st === 'aim' || st === 'holed')) {
      B.on = key;
      // behind him, off the green, and not in a bunker
      const c = this.course, L = m.side || 1, dx = Math.sin(this.aim || 0), dz = -Math.cos(this.aim || 0), rx = -dz, rz = dx;
      let at = null;
      for (const k of [1, 2.2, 4, 7, 11]) for (const [o, f] of STANDS) {
        const x = b.x + rx * o * L * k + dx * f, z = b.z + rz * o * L * k + dz * f, sf = c.surfaceAt(x, z);
        if (at || [S.GREEN, S.SAND, S.WATER].includes(sf) || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 0.3)) continue;
        at = [x, z];
      }
      at = at || [b.x - rx * 1.6 * L, b.z - rz * 1.6 * L];
      const a = Math.atan2(b.x - at[0], b.z - at[1]) + 0.9;
      B.g.rotation.set(0, a, 0, 'YXZ');
      B.g.rotateX(-0.42);
      B.g.position.set(at[0], c.heightAt(at[0], at[1]) + 0.375, at[1]);
      B.legs.forEach((l, i) => l.rotation.set(0.78, 0, (i ? 1 : -1) * 0.2));
    }
  },
  // where the next thing is, when it is too far to be worth watching
  stroll() {
    if (!this.foot || this.state !== 'walk') return null;
    const p = this.me, q = this.hole, to = this.teed ? (this.strokes ? this.ball : null) : { x: q.tee[0], z: q.tee[1] };
    return to && hyp(p.x - to.x, p.z - to.z) > FAR ? to : null;
  },
  walkTo() {
    const to = this.stroll(), c = this.course;
    if (!to || this.dip) return;
    const p = this.me, d = hyp(to.x - p.x, to.z - p.z), ux = (to.x - p.x) / d, uz = (to.z - p.z) / d, sf = c.surfaceAt(to.x, to.z), M = this.penny && this.penny.mate, girl = M && M.live && !this.penny.greeted ? { x: M.x, z: M.z } : null;
    // the drink cart is worth stopping for. Otherwise you get there, near enough: in the rough you still have to look for it
    let near = this.teed ? ([S.ROUGH, S.OB].includes(sf) ? 11 : [S.GREEN, S.FRINGE].includes(sf) ? 4.2 : 6) : 7, at = to;
    if (girl && (girl.x - p.x) * ux + (girl.z - p.z) * uz > 12 && hyp(girl.x - p.x, girl.z - p.z) < d + 20) [at, near] = [girl, 7];
    const off = this.teed && at === to ? (Math.random() - 0.5) * (near > 8 ? 9 : 3) : 0;
    let x = at.x - ux * near + uz * off, z = at.z - uz * near - ux * off;
    for (let k = 0; k < 14 && (c.dist(x, z, 3) < 1 || !c.inBounds(x, z, 1) || c.treesNear(x, z).some((t) => hyp(t.x - x, t.z - z) < t.tr + 0.6)); k++) x += (at.x - x) * 0.16 + (k % 2 ? 0.7 : -0.7), z += (at.z - z) * 0.16;
    const far = hyp(x - p.x, z - p.z), g = this.career.g, r = this.round, e = (this.dip = document.createElement('div'));
    e.className = 'dip';
    document.body.append(e);
    this.action();
    for (let i = 0; i < 6; i++) setTimeout(() => this.sfx.play('stepgrass', 0.3 - i * 0.03), i * 170);
    setTimeout(() => {
      if (this.round !== r || this.state !== 'walk') return void (e.remove(), (this.dip = null));
      this.me = { x, z, yaw: Math.atan2(at.x - x, at.z - z) };
      // every one of those steps counts
      const n = Math.round(far / 0.76);
      g.steps = (g.steps || 0) + n;
      g.walk = Math.round(((g.walk || 0) + far) * 10) / 10;
      r.steps = (r.steps || 0) + n;
      r.walk = Math.round(((r.walk || 0) + far) * 10) / 10;
      this.gas = Math.min(this.gas ?? 1, lerp(1, 0.55, this.weary()));
      if (this.ahead && !this.ahead.blocked) this.ahead.gone();
      this.toWalk();
      this.snap = true;
      this.keep();
      e.classList.add('out');
      setTimeout(() => { e.remove(); this.dip = null; }, 480);
    }, 900);
  },
};
