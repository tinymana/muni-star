// Stan, Vito and Dot. Three lawn chairs and a cooler by the ninth green, at every course, every day, and nobody has ever seen them arrive.
// When your last putt drops they hold up numbers. Dot is kind. Vito has his own system. Stan has never given anybody a ten.
import * as THREE from 'three';
import { S } from './course.js';
import { Mate } from './mates.js';
import { SKINS, HAIRCOL } from './human.js';
import { mergeGeometries } from './fuse.js';
import { clamp, smoothstep, LITE } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), hyp = Math.hypot, KEYS = ['hi', 'good', 'ok', 'bad', 'ace'];
const says = (s) => Object.fromEntries(s.split('\n').map((t, i) => [KEYS[i], t.trim()]));
// out loud, in this order. Recorded (tools/judges.py)
export const JUDGES = [
  { id: 'dot', name: 'Dot', look: { sex: 'female', age: 1, build: 0.35, skin: SKINS[0], hair: 'puff', hairColor: HAIRCOL[7], hat: 'visor', hatColor: '#e78fb0', shirt: '#b9dcd2', pattern: 'floral', shirt2: '#e78fb0', bottom: 'pants', bottomColor: '#f2eee2', kicks: 'sneaker' }, says: says(`Ooh, here they come! Stan, get your numbers.
    Oh, that was beautiful! I want to frame it!
    That was lovely, dear. Which sport is this again?
    You tried so hard! I could hear it from here.
    Stan\u2019s crying! Stan, are you crying?`) },
  { id: 'vito', name: 'Vito', look: { sex: 'male', age: 1, build: 0.8, skin: SKINS[1], stache: 1, hair: 'back', hairColor: HAIRCOL[6], hat: 'flat', hatColor: '#3b3f46', shirt: '#7a1f2b', top: 'polo', bottom: 'pants', bottomColor: '#2b2f36', kicks: 'sneaker' }, says: says(`Ninth green. This is where we find out who you are.
    Bellissimo! Who taught you that? Nobody taught you that!
    I gave you a point for the pants.
    I looked away. Out of respect.
    Madonna! Did you see that? Tell me you saw that!`) },
  { id: 'stan', name: 'Stan', look: { sex: 'male', age: 1, build: -0.5, skin: SKINS[0], hair: 'bald', hat: 'bucket', hatColor: '#cdbf98', shirt: '#dfe6ea', pattern: 'plaid', shirt2: '#6f8fae', bottom: 'shorts', bottomColor: '#b9a77c', kicks: 'sandals' }, says: says(`Hurry it up. I\u2019ve got soup at five.
    Fine. It was good. Don\u2019t tell anybody I said so.
    I\u2019ve seen better. I\u2019ve seen worse. I\u2019ve seen you before.
    My mailbox could putt better than that.
    I\u2019m not crying. It\u2019s allergies.`) },
];
const pick = (L) => L[Math.floor(Math.random() * L.length)], half = (v) => Math.round(clamp(v, 1, 10) * 2) / 2;
// what each of them thinks of a finish. s strokes on a par p, ft the last putt
export function marks(s, p, ft, up) {
  if (s === 1) return [10, 10, 9.5];
  const v = up ? 1.5 : 7 - 1.45 * (s - p) + clamp(ft / 14, 0, 2.2), r = () => (Math.random() - 0.5) * 1.4;
  return [half(Math.max(v + 1.4 + r(), up ? 4 : 5.5)), half(3 + Math.random() * 6 + (v - 6) * 0.35), Math.min(9.5, half(v - 1.3 + r() * 0.6))];
}

function chair(a, b) {
  const g = new THREE.Group(), tube = [], rod = (p, q, r = 0.011) => { const d = V().subVectors(q, p), e = new THREE.CylinderGeometry(r, r, d.length(), 7); e.applyMatrix4(new THREE.Matrix4().compose(V().addVectors(p, q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); tube.push(e); };
  for (const s of [-1, 1]) {
    const x = s * 0.27;
    rod(V(x, 0, 0.26), V(x, 0.44, -0.2)); rod(V(x, 0, -0.3), V(x, 0.62, 0.22)); rod(V(x, 0.43, 0.25), V(x, 0.4, -0.2)); rod(V(x, 0.4, -0.2), V(x, 0.98, -0.42)); rod(V(x, 0.62, 0.24), V(x, 0.64, -0.28), 0.017);
  }
  rod(V(-0.27, 0.43, 0.25), V(0.27, 0.43, 0.25)); rod(V(-0.27, 0.98, -0.42), V(0.27, 0.98, -0.42)); rod(V(-0.27, 0, -0.3), V(0.27, 0, -0.3));
  const frame = new THREE.Mesh(mergeGeometries(tube), new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.35, metalness: 0.75 }));
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 128;
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 16, 0, 15, 128); }
  for (let i = 0; i < 8; i++) { x.globalAlpha = 0.5; x.fillStyle = i % 2 ? b : a; x.fillRect(0, i * 16, 128, 15); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const web = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }), seat = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.45), web), back = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.56), web);
  seat.position.set(0, 0.41, 0.02);
  seat.rotation.x = -Math.PI / 2 + 0.06;
  back.position.set(0, 0.7, -0.315);
  back.rotation.x = -0.36;
  g.add(frame, seat, back);
  g.traverse((m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  return g;
}

export class Judges {
  constructor(G) {
    const c = G.course, q = c.holes[8], [gx, gz] = q.green, H = [-70, 270], to = Math.atan2(H[0] - gx, H[1] - gz), came = Math.atan2(q.route[Math.max(0, q.route.length - 3)][0] - gx, q.route[Math.max(0, q.route.length - 3)][1] - gz);
    this.G = G;
    this.g = new THREE.Group();
    // off the green, near the clubhouse side, out of the line of play, on the flattest bit of grass
    let low = 1e9, at = null, s = {};
    for (let a = 0; a < 6.28; a += 0.13) for (let d = 11; d < 27; d += 1) {
      const x = gx + Math.sin(a) * d, z = gz + Math.cos(a) * d, u = Math.cos(a), w = -Math.sin(a);
      let bad = 0;
      for (const k of [-1.4, 0, 1.4]) {
        const X = x + u * k, Z = z + w * k, sf = c.surfaceAt(X, Z);
        if (![S.ROUGH, S.FRINGE, S.FAIRWAY].includes(sf) || c.dist(X, Z, 1) < 2 || c.dist(X, Z, 2) < 1.5 || c.dist(X, Z, 3) < 1.5 || c.dist(X, Z, 4) < 1 || c.treesNear(X, Z).some((t) => hyp(t.x - X, t.z - Z) < t.tr + 1.3)) { bad = 1; break; }
      }
      if (bad) continue;
      const g = c.gradAt(x, z, s), v = hyp(g.x, g.z) * 30 + d * 0.16 + (1 - Math.cos(a - to)) * 1.6 + (Math.cos(a - came) > 0.6 ? 4 : 0);
      if (v < low) [low, at] = [v, { x, z, a: a + Math.PI }];
    }
    this.at = at;
    if (!at) return;
    G.sfx.line('judges');
    const C = Math.cos(at.a), N = Math.sin(at.a);
    this.P = JUDGES.map((j, i) => {
      const k = (i - 1) * 1.08, x = at.x + C * k - N * Math.abs(i - 1) * -0.16, z = at.z - N * k - C * Math.abs(i - 1) * -0.16, yaw = at.a + (i - 1) * -0.14, seat = chair(...[['#e9e4d2', '#d9739a'], ['#e9e4d2', '#2f6b46'], ['#e9e4d2', '#3f6fa3']][i]);
      seat.position.set(x, c.heightAt(x, z), z);
      seat.rotation.y = yaw;
      this.g.add(seat);
      const m = new Mate(G, { name: j.name, look: j.look, seat: i + 1, color: ['#e78fb0', '#2f8b56', '#5a90c8'][i], near: 34 }), p = { j, m, n: 0, up: 0, want: 0 };
      m.away = false;
      m.load().then(() => {
        if (this.gone || !m.live) return;
        m.put(x, z, yaw);
        m.mode = 'sit';
        // the number, on a stick
        const card = (p.card = new THREE.Group()), cv = (p.cv = document.createElement('canvas'));
        cv.width = cv.height = 128;
        const tex = (p.tex = new THREE.CanvasTexture(cv));
        tex.colorSpace = THREE.SRGBColorSpace;
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.008, 28), [new THREE.MeshStandardMaterial({ color: 0xf4efe2 }), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0xe9e4d2 })]), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.8 }));
        disc.rotation.set(Math.PI / 2, Math.PI / 2, 0);
        disc.position.y = 0.27;
        disc.castShadow = true;
        card.add(disc, stick);
        card.visible = false;
        G.world.scene.add(card);
      });
      return p;
    });
    // the cooler
    const x = at.x + C * 1.95, z = at.z - N * 1.95, y = c.heightAt(x, z), box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.32), new THREE.MeshStandardMaterial({ color: 0xb3262b, roughness: 0.5 })), lid = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.07, 0.35), new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.5 }));
    box.position.set(x, y + 0.15, z);
    lid.position.set(x, y + 0.335, z);
    box.rotation.y = lid.rotation.y = at.a + 0.2;
    box.castShadow = lid.castShadow = box.receiveShadow = true;
    this.g.add(box, lid);
    G.world.scene.add(this.g);
  }
  speak(j, k) {
    const G = this.G, t = j.says[k], n = G.sfx.speak('judges', `${j.id}_${k}`) || 1.1 + t.length * 0.055;
    G.say(`${j.name}: ${t}`, n * 1000 + 700);
    return n;
  }
  // the last putt has dropped
  score(s, p, ft, up) {
    if (!this.at || this.done || !this.P.every((q) => q.card)) return null;
    this.done = marks(s, p, ft, up);
    this.t = 0;
    this.busy = true;
    const sum = this.done.reduce((a, b) => a + b, 0), G = this.G, g = G.career.g, k = s === 1 ? 'ace' : sum >= 23 ? 'good' : sum >= 14.5 ? 'ok' : 'bad';
    this.P.forEach((q, i) => {
      q.n = this.done[i];
      const x = q.cv.getContext('2d');
      x.fillStyle = '#f7f3e6';
      x.fillRect(0, 0, 128, 128);
      x.lineWidth = 7;
      x.strokeStyle = ['#c2557f', '#1f6b42', '#2f5f94'][i];
      x.beginPath();
      x.arc(64, 64, 57, 0, 7);
      x.stroke();
      x.fillStyle = '#14181a';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = `italic 800 ${q.n % 1 ? 50 : 72}px Kanit, "Arial Black", sans-serif`;
      x.fillText(String(q.n), 62, 69);
      q.tex.needsUpdate = true;
    });
    // whoever feels strongest about it gets to talk
    this.say_ = { k, j: s === 1 ? JUDGES[1] : k === 'good' ? pick(JUDGES) : k === 'bad' ? pick([JUDGES[0], JUDGES[1], JUDGES[2], JUDGES[2]]) : pick(JUDGES) };
    const was = g.bench || 0;
    if (sum > was) g.bench = sum;
    return `Dot, Vito and Stan gave your last hole ${this.done[0]}, ${this.done[1]} and ${this.done[2]}.${sum > was && was ? ' That is the best they have ever given you.' : ''}`;
  }
  tick(dt) {
    if (!this.at) return;
    const G = this.G, me = G.state === 'drive' ? G.cart : G.me, d = hyp(me.x - this.at.x, me.z - this.at.z);
    this.P.forEach((q, i) => {
      if (!q.m.live) return;
      q.want = this.busy && this.t > 1.2 + i * 0.75 && this.t < 7.6 ? 1 : 0;
      if (q.want && !q.shown) q.shown = 1, G.sfx.clack(0.25);
      q.up = clamp(q.up + (q.want ? dt : -dt) * 3.2, 0, 1);
      q.m.raise = smoothstep(0, 1, q.up);
      q.m.step(dt);
      if (!q.card) return;
      q.card.visible = q.up > 0.05 && q.m.man.root.visible;
      if (q.card.visible) {
        const h = q.m.man.B.middle_01_r.getWorldPosition(V());
        q.card.position.set(h.x, h.y - 0.02, h.z);
        q.card.rotation.set(0, q.m.yaw, 0.06 * Math.sin(q.m.t * 2 + i));
      }
    });
    if (!this.hi && !this.busy && d < 26 && ['walk', 'drive'].includes(G.state) && !G.sfx.talking && G.t > (G.sayEnd || 0) + 0.6 && $call()) this.hi = 1, this.speak(pick(JUDGES), 'hi');
    if (!this.busy) return;
    this.t += dt;
    if (this.t > 1.15 && !this.clear) this.clear = 1, document.querySelector('#shout').classList.remove('on');
    if (this.say_ && this.t > 3.5) {
      const n = this.speak(this.say_.j, this.say_.k);
      // an ace gets all three of them going
      if (this.say_.k === 'ace') setTimeout(() => !this.gone && setTimeout(() => !this.gone && this.speak(JUDGES[2], 'ace'), this.speak(JUDGES[0], 'ace') * 1000 + 250), n * 1000 + 250);
      this.end = this.t + (this.say_.k === 'ace' ? 8 : n + 0.7);
      this.say_ = null;
    }
    if (this.end && this.t > this.end) this.busy = false;
  }
  // stand in front of them and look
  view() {
    const a = this.at, y = this.G.course.heightAt(a.x, a.z), t = this.G.tall, r = 3.8 + t * 4.3;
    return { from: [a.x + Math.sin(a.a) * r, Math.max(y, this.G.course.heightAt(a.x + Math.sin(a.a) * r, a.z + Math.cos(a.a) * r)) + 1.5, a.z + Math.cos(a.a) * r], to: [a.x, y + 0.92 - t * 0.25, a.z] };
  }
  dispose() {
    this.gone = true;
    this.g.removeFromParent();
    this.g.traverse((m) => m.isMesh && (m.geometry.dispose(), m.material.map && m.material.map.dispose(), m.material.dispose()));
    (this.P || []).forEach((q) => {
      q.m.dispose();
      if (q.card) q.card.removeFromParent(), q.tex.dispose();
    });
  }
}
const $call = () => document.querySelector('#call').hidden;

export const Judged = {
  judgeHole(i) {
    const r = this.round, on = i === 8 && r && !r.tenth && !r.cup && r.mode !== 'live' && !LITE && this.world.quality > 0.6;
    if (this.judges && !on) this.judges.dispose(), (this.judges = null);
    if (on && !this.judges) this.judges = new Judges(this);
  },
  judgesOff() {
    if (this.judges) this.judges.dispose(), (this.judges = null);
  },
};
