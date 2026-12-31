// The golf ball. 362 dimples laid out the way real ones are, a skin you can draw on, and a roll you can read.
import * as THREE from 'three';
import { MERCH, crest } from './merch.js';
import { BALL_R } from './physics.js';
import { LITE, clamp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const DIMPLE = 0.092, DEEP = 0.0155; // in ball radii: how wide a dimple is, and how deep
const N = LITE ? 512 : 1024;

// ---------- dimples ----------
// an icosahedron with every edge cut in six: 362 points, all about the same distance apart
function points() {
  const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => V(...p).normalize());
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], out = [];
  const add = (p) => out.some((q) => q.distanceToSquared(p) < 1e-4) || out.push(p);
  for (const [a, b, c] of F) for (let i = 0; i <= 6; i++) for (let j = 0; i + j <= 6; j++) add(V().addScaledVector(P[a], 6 - i - j).addScaledVector(P[b], i).addScaledVector(P[c], j).normalize());
  // turned a little, so no dimple sits exactly where the marks go
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.23, 0.41, 0.12));
  return out.map((p) => p.applyQuaternion(q));
}
let bumps = null;
// which way the surface faces at every point of the skin, and how far down in a dimple it is
function surface() {
  if (bumps) return bumps;
  const W = N, H = N / 2, nrm = new Uint8Array(W * H * 4), low = new Uint8ClampedArray(W * H * 4), P = points(), dir = (i, j) => {
    const a = ((i + 0.5) / W) * TAU, b = (1 - (j + 0.5) / H) * Math.PI;
    return [-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
  };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = dir(i, j), o = (j * W + i) * 4;
    nrm.set([p[0] * 127.5 + 127.5, p[1] * 127.5 + 127.5, p[2] * 127.5 + 127.5, 255], o);
  }
  low.fill(255);
  for (const q of P) {
    const lat = Math.acos(clamp(q.y, -1, 1)), jc = (1 - lat / Math.PI) * H, dj = Math.ceil((DIMPLE / Math.PI) * H) + 1, w = Math.min(Math.PI, DIMPLE / Math.max(0.02, Math.sin(lat) - DIMPLE * 0.6)), di = Math.min(W / 2, Math.ceil((w / TAU) * W) + 1);
    let lon = Math.atan2(q.z, -q.x);
    if (lon < 0) lon += TAU;
    const ic = (lon / TAU) * W;
    for (let j = Math.max(0, Math.floor(jc - dj)); j <= Math.min(H - 1, jc + dj); j++) for (let k = -di; k <= di; k++) {
      const i = (Math.floor(ic + k) + W * 4) % W, p = dir(i, j), c = p[0] * q.x + p[1] * q.y + p[2] * q.z, r = Math.acos(clamp(c, -1, 1)) / DIMPLE;
      if (r >= 1) continue;
      const e = 1 - r * r, slope = ((4 * DEEP) / DIMPLE) * r * e, o = (j * W + i) * 4, s = Math.sqrt(Math.max(1e-6, 1 - c * c));
      // the wall leans in towards the middle of the dimple
      const t = [(q.x - p[0] * c) / s, (q.y - p[1] * c) / s, (q.z - p[2] * c) / s], n = [p[0] + t[0] * slope, p[1] + t[1] * slope, p[2] + t[2] * slope], l = Math.hypot(...n), sh = 255 - 58 * e * e, y = (H - 1 - j) * W + i;
      nrm.set([(n[0] / l) * 127.5 + 127.5, (n[1] / l) * 127.5 + 127.5, (n[2] / l) * 127.5 + 127.5, 255], o);
      low.set([sh, sh, sh, 255], y * 4);
    }
  }
  const t = new THREE.DataTexture(nrm, W, H);
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  c.getContext('2d').putImageData(new ImageData(low, W, H), 0, 0);
  return (bumps = { n: t, shade: c });
}
export const ballGeo = () => new THREE.SphereGeometry(BALL_R, 48, 32);
export function ballMaterial() {
  return new THREE.MeshStandardMaterial({ color: 0xf6f5f0, roughness: 0.3, normalMap: surface().n, normalMapType: THREE.ObjectSpaceNormalMap, emissive: 0x1c1b18 });
}

// ---------- the pen ----------
// A mark is kept as strokes, never as a picture: colour, kind, then points on a 64 by 64 grid, two letters each.
// 0pAbCd is a line drawn by hand, 1dHh a dot, 2l the line you aim with, 3tID initials. Dots join them up.
export const INKS = ['#15161a', '#d3261c', '#1f49c8', '#14803c'], INK = ['Black', 'Red', 'Blue', 'Green'];
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', ONE = /^[0-3](p([\w-]{2}){1,400}|d[\w-]{2}|l|t[A-Z0-9]{1,3}|s\d{1,2})$/;
export const FULL = 900;
export const at64 = (x, y) => A64[clamp(Math.round(x), 0, 63)] + A64[clamp(Math.round(y), 0, 63)];
export const strokes = (m) => String(m || '').slice(0, FULL).split('.').filter((s) => ONE.test(s));
export const clean = (m) => strokes(m).join('.');
// stamped at the factory, or by somebody with a lot of time
const SAID = ['PROPERTY OF DUCK', 'RANGE', 'NOT YOURS', 'IF FOUND, KEEP IT', 'WALT', 'JUST MARRIED', 'MULLIGAN BANK', 'BIG LOU TIRES', 'DR. MOLAR DENTIST', 'TACO TUESDAY', 'GOODBYE GARY', 'X-OUT', 'HOLE IN ONE 1987', 'MOON 1971', 'SAMPLE 9', 'FOG HARBOR 1962', 'LOCAL 9 UNION MADE', 'BRENDA', 'BALATA 90', 'NO. 1', 'WET PAINT'];
export const initials = (name) => (String(name || '').toUpperCase().match(/[A-Z0-9]+/g) || ['?']).map((w) => w[0]).slice(0, 2).join('');
// nobody has drawn anything yet, so it is your initials in black
export const markOf = (g) => (g ? (g.mark === undefined ? `0t${initials(g.name)}` : g.mark) : '');

const wrapped = (t) => t.split(' ').reduce((L, w) => { const a = L[L.length - 1]; if (a && `${a} ${w}`.length <= 11) L[L.length - 1] = `${a} ${w}`; else L.push(w); return L; }, []);
// x, y: the middle of the patch. s: how many pixels across it is
export function drawMark(c, mark, x, y, s) {
  const u = s / 64;
  c.save();
  c.translate(x, y);
  c.lineCap = c.lineJoin = 'round';
  for (const q of strokes(mark)) {
    const ink = INKS[+q[0]], k = q[1], d = q.slice(2), P = [];
    c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = u * 2.7;
    if (k === 'p' || k === 'd') for (let i = 0; i + 1 < d.length; i += 2) P.push([(A64.indexOf(d[i]) - 31.5) * u, (A64.indexOf(d[i + 1]) - 31.5) * u]);
    if (k === 'd' || (k === 'p' && P.length === 1)) {
      c.beginPath();
      c.arc(P[0][0], P[0][1], u * (k === 'd' ? 3.6 : 1.6), 0, 7);
      c.fill();
    } else if (k === 'p') {
      // take the shake out of it
      for (let n = 0; n < 2; n++) for (let i = 1, a = P[0]; i < P.length - 1; i++) {
        const b = P[i];
        P[i] = [(a[0] + 2 * b[0] + P[i + 1][0]) / 4, (a[1] + 2 * b[1] + P[i + 1][1]) / 4];
        a = b;
      }
      c.beginPath();
      c.moveTo(...P[0]);
      for (let i = 1; i < P.length - 1; i++) c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
      c.lineTo(...P[P.length - 1]);
      c.stroke();
    } else if (k === 'l') c.fillRect(-u * 76, -u * 1.5, u * 152, u * 3);
    else {
      const t = k === 's' ? SAID[+d] || SAID[0] : d, L = t.length > 9 ? wrapped(t) : [t], h = k === 't' ? 27 : [17, 12, 11][L.length - 1];
      c.font = `italic 800 ${h * u}px Kanit, 'Arial Black', sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      L.forEach((w, i) => c.fillText(w, 0, (i - (L.length - 1) / 2) * h * u * 1.05 + u));
    }
  }
  c.restore();
}

// ---------- skins ----------
const skins = new Map();
export const PATCH = 1.12; // how wide the drawing is on the ball, in radians
const FACE = PATCH / TAU; // how much of the way round the mark takes up
function skin(id, mark, big, band) {
  const key = `${id || ''}|${mark || ''}|${big ? 1 : 0}|${band || ''}`;
  let t = skins.get(key);
  if (t) return t;
  const b = id && id !== 'gold' && MERCH[id] ? MERCH[id].ball : null, W = big ? N : 512, H = W / 2, c = document.createElement('canvas'), x = c.getContext('2d'), k = W / 512;
  c.width = W;
  c.height = H;
  x.fillStyle = b ? b.body : '#ffffff';
  x.fillRect(0, 0, W, H);
  if (b) {
    x.fillStyle = b.mark;
    x.fillRect(0, H / 2 - 5 * k, W, 10 * k); // the line you aim with
    x.fillStyle = b.body;
    x.fillRect((384 - 50) * k, H / 2 - 14 * k, 100 * k, 28 * k);
    x.fillRect((128 - 38) * k, H / 2 - 14 * k, 76 * k, 28 * k);
    x.drawImage(crest(id).image_, (384 - 42) * k, H / 2 - 42 * k, 84 * k, 84 * k);
    if (!mark) x.drawImage(crest(id).image_, (128 - 42) * k, H / 2 - 42 * k, 84 * k, 84 * k);
  } else {
    // the maker's name on the far side
    x.fillStyle = id === 'gold' ? '#7a4e00' : '#23262b';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = `italic 800 ${21 * k}px Kanit, 'Arial Black', sans-serif`;
    x.fillText('MUNI', 384 * k, H / 2 - 7 * k);
    x.font = `700 ${15 * k}px 'Barlow Condensed', sans-serif`;
    x.fillText('2', 384 * k, H / 2 + 11 * k);
  }
  // a range ball wears a stripe or two all the way round
  if (band) for (const s of [-1, 1]) {
    x.fillStyle = band;
    x.fillRect(0, H / 2 + (s * 52 - 6) * k, W, 12 * k);
  }
  drawMark(x, mark, 128 * k, H / 2, FACE * W);
  x.globalCompositeOperation = 'multiply';
  x.drawImage(surface().shade, 0, 0, W, H);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  skins.set(key, t);
  if (skins.size > 16) {
    const [old, q] = skins.entries().next().value;
    skins.delete(old);
    q.dispose();
  }
  return t;
}
// o.mark: what is drawn on it. o.color: a tint for a plain ball. o.big: yours, so it gets the sharp picture
export function paintBall(mat, id, night, o = {}) {
  const shop = id && MERCH[id], gold = id === 'gold', glow = shop && MERCH[id].ball.glow, plain = o.color || (gold ? '#ffb928' : '#f6f5f0');
  mat.map = skin(id, o.mark, o.big, o.band);
  mat.color.set(shop ? '#ffffff' : plain);
  mat.metalness = gold ? 0.9 : 0;
  mat.roughness = gold ? 0.24 : 0.3;
  mat.emissive.set(glow || '#1c1b18');
  mat.emissiveIntensity = glow ? 0.9 : 1;
  mat.emissiveMap = null;
  if (night) {
    // night balls light up from the inside, in their own paint
    mat.emissiveMap = mat.map;
    mat.emissive.set(shop ? '#ffffff' : o.color || (gold ? '#ffab14' : '#d8ff2e'));
    mat.emissiveIntensity = shop ? 1.5 : 1.7;
  }
  mat.needsUpdate = true;
}

// ---------- how it lies and how it rolls ----------
const X = V(), Y = V(), Z = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
// set down with the line down the target line and the mark on top, tipped back to where you stand
export function setBall(mesh, aim, tip = 0.62) {
  const fx = Math.sin(aim), fz = -Math.cos(aim), s = Math.sin(tip), k = Math.cos(tip);
  Y.set(Math.cos(aim), 0, Math.sin(aim)); // to the right of the line
  Z.set(-fx * s, k, -fz * s);
  X.crossVectors(Y, Z);
  mesh.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}
// the same ball looked at from straight above, with the line you are aiming down pointing up the picture
export function fromAbove(mesh, aim) {
  const fx = Math.sin(aim), fz = -Math.cos(aim);
  return new THREE.Quaternion().setFromRotationMatrix(M.set(-fz, 0, fx, 0, fx, 0, fz, 0, 0, 1, 0, 0, 0, 0, 0, 1)).multiply(mesh.quaternion);
}
// somewhere it was never put
export const tumble = (mesh) => mesh.quaternion.random();
// turn it by as much as it moved. In the air it goes by its spin, slowed to where you can see it
export function turnBall(mesh, sim, dt) {
  const u = mesh.userData, dx = sim.x - (u.x ?? sim.x), dz = sim.z - (u.z ?? sim.z), d = Math.hypot(dx, dz);
  [u.x, u.z] = [sim.x, sim.z];
  if (sim.mode === 'air') {
    X.set(sim.wx, sim.wy, sim.wz);
    const w = X.length();
    if (w > 1) mesh.quaternion.premultiply(Q.setFromAxisAngle(X.divideScalar(w), Math.min(w * 0.04, 24) * dt));
  } else if (d > 1e-5 && d < 2) {
    X.set(dz / d, 0, -dx / d);
    mesh.quaternion.premultiply(Q.setFromAxisAngle(X, Math.min(d / (BALL_R * Math.max(1, mesh.scale.x)), 1.1)));
  }
}

// ---------- the ball in the corner of your eye while it flies ----------
// Your own ball, close up, turning the way you flicked it. Drawn over the finished picture, so it costs next to nothing
export class SpinBall {
  constructor(world) {
    this.r = world.r;
    const s = (this.scene = new THREE.Scene()), key = new THREE.DirectionalLight(0xfff2dc, 3.1), sky = new THREE.HemisphereLight(0xe8f0ff, 0x6d7a5a, 1.7), rim = new THREE.DirectionalLight(0xcfe0ff, 0.8);
    key.position.set(-2, 3.2, 3.4);
    rim.position.set(3, 1, -1.5);
    s.add(key, sky, rim);
    this.cam = new THREE.OrthographicCamera(-1.35, 1.35, 1.35, -1.35, 0.1, 10);
    this.cam.position.z = 5;
    this.mat = ballMaterial();
    this.mat.transparent = true;
    // a soft edge, because the picture underneath is already finished
    this.mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = smoothstep(0.02, 0.2, abs(normalize(vNormal).z));');
    };
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 40), this.mat);
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = 128;
    const g = x.createRadialGradient(64, 64, 30, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    this.shade = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shade.position.set(0.05, -0.1, -2);
    s.add(this.shade, this.ball);
    this.w = V();
  }
  wear(from) {
    const m = this.mat;
    m.map = from.map;
    m.color.copy(from.color);
    m.metalness = from.metalness * 0.35; // nothing for gold to reflect in here
    m.roughness = from.roughness;
    m.emissive.set(0);
    m.needsUpdate = true;
  }
  // it leaves the way it sat on the swing pad, turning over backwards the way a struck ball does
  start(q) {
    if (q) this.ball.quaternion.copy(q);
    this.w.set(1.6, 0, 0);
  }
  // b: back is 1, top is -1. s: right is 1
  flick(b, s) {
    this.w.x += b * 15;
    this.w.y -= s * 15;
  }
  draw(el, dt) {
    const b = el.getBoundingClientRect(), l = this.w.length();
    if (!b.width) return;
    if (l > 0.01) this.ball.quaternion.premultiply(Q.setFromAxisAngle(X.copy(this.w).divideScalar(l), l * dt));
    if (l > 7) this.w.multiplyScalar(Math.exp(-1.6 * dt));
    const r = this.r, k = 0.35 / 2, x = b.left - b.width * k, y = innerHeight - b.bottom - b.height * k, w = b.width * (1 + 2 * k), h = b.height * (1 + 2 * k);
    r.setScissorTest(true);
    r.setScissor(x, y, w, h);
    r.setViewport(x, y, w, h);
    r.clearDepth();
    r.render(this.scene, this.cam);
    r.setScissorTest(false);
    r.setViewport(0, 0, innerWidth, innerHeight);
  }
  dispose() {
    [this.ball, this.shade].forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
  }
}
