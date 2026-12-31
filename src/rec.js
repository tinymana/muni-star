// The Mulligan Rec Center. Three dollars, no spitting. It will not make you a better golfer, but it keeps the golfer you have in one piece:
// your body has an age of its own, and this is the only place that moves it backwards.
import * as THREE from 'three';
import { Human, loadBody, gait, sunShade } from './human.js';
import { Menus, h } from './ui.js';
import { localsOf } from './locals.js';
import { LITE, clamp, damp, lerp, smoothstep } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), pick = (a) => a[Math.floor(Math.random() * a.length)], ease = (t) => t * t * (3 - 2 * t);
export const DOOR = 3; // dollars
const T = [-2.05, -0.7], TY = 0.92, ALONG = [Math.sin(TY), Math.cos(TY)], ME = [0.72, 0.95], YOU = [1.12, -2.0], RUN = 24, BALLS = 10, MOVES = 9, DECK = 0.2;
// what they say. The recordings are in call_rec, coach first, in this order
export const SAYS = {
  hi0: 'Welcome to the rec center. Three dollars, no spitting.',
  hi1: "You're back! Shoes tied? Good.",
  hi2: 'Pickleball took the good room. We make do.',
  run0: 'Left, right, left, right! You know this one!',
  run1: "Pick it up! My mother's on the next one over!",
  run2: 'Look at those feet! Beautiful!',
  fall: 'And off the back! Happens to everybody. Shake it off!',
  runwin: "That's the whole program! Nobody finishes the whole program!",
  ball0: 'Hands up! Here it comes!',
  ball1: 'Good hands!',
  ball2: 'Faster! Do not hug it!',
  oof: "That's what the stomach is for. Again!",
  ballwin: 'Ten for ten! Hit the showers!',
  done: "Same time tomorrow. That's how bodies work.",
  pak0: 'Follow me. Try to keep up.',
  pak1: 'Other way.',
  pak2: 'I am seventy four. What is your excuse?',
  pak3: 'Good. Now do it again tomorrow.',
};
const WHO = (k) => (k.startsWith('pak') ? 'Mrs. Pak' : 'Coach Renfro');
// a picture drawn once, for a wall or a sign
function pic(w, ht, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = ht;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- how a body holds itself in here ----------
const FEET = { footL: { x: 0.13, z: 0.03, yaw: 12 }, footR: { x: -0.13, z: -0.01, yaw: -12 } }, WIDE = { footL: { x: 0.21, z: 0.0, yaw: 14 }, footR: { x: -0.21, z: 0.0, yaw: -14 } };
const HOLD = { px: 0, py: 0.955, pz: -0.03, pyaw: 0, pbend: 6, cyaw: 0, cbend: 4, cside: 0, ...WIDE, hands: { l: [0.125, 1.1, 0.33], r: [-0.125, 1.1, 0.33] }, look: V(0, 1.35, 5), curl: 0.32, pole: [0.8, -0.7, -0.2] };
// the four things Mrs. Pak does, half a dozen times a morning. k: how far into it
const BEND = {
  rest: { px: 0, py: 0.992, pz: 0, pyaw: 0, pbend: 1.5, pside: 0, cyaw: 0, cbend: 2, cside: 0, ...FEET, l: [0.25, 0.86, 0.05], r: [-0.25, 0.86, 0.05], look: V(0, 1.45, 6), curl: 0.2 },
  up: { py: 0.998, pbend: -3, cbend: -7, l: [0.15, 1.98, 0.02], r: [-0.15, 1.98, 0.02], look: V(0, 4.6, 5), curl: 0.05 },
  down: { py: 0.96, pz: -0.17, pbend: 52, cbend: 74, l: [0.12, 0.3, 0.3], r: [-0.12, 0.3, 0.3], look: V(0, 0.1, 1.2), curl: 0.08 },
  left: { px: -0.05, pside: -5, cside: -27, l: [0.24, 0.92, 0.04], r: [0.34, 1.86, 0.05], look: V(1.6, 1.5, 6), curl: 0.1, ...WIDE },
  right: { px: 0.05, pside: 5, cside: 27, l: [-0.34, 1.86, 0.05], r: [-0.24, 0.92, 0.04], look: V(-1.6, 1.5, 6), curl: 0.1, ...WIDE },
};
const mixA = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
function stretch(man, a, b, k, wob = 0) {
  const A = { ...BEND.rest, ...BEND[a] }, B = { ...BEND.rest, ...BEND[b] }, o = {};
  for (const q of ['px', 'py', 'pz', 'pyaw', 'pbend', 'pside', 'cyaw', 'cbend', 'cside', 'curl']) o[q] = lerp(A[q] || 0, B[q] || 0, k);
  for (const f of ['footL', 'footR']) o[f] = { x: lerp(A[f].x, B[f].x, k), z: lerp(A[f].z, B[f].z, k), yaw: lerp(A[f].yaw, B[f].yaw, k) };
  o.cside += wob * 14;
  o.px += wob * 0.03;
  // arms go out and round on their way up, not through his face
  const out = Math.sin(k * Math.PI) * 0.2, L = mixA(A.l, B.l, k), R = mixA(A.r, B.r, k);
  o.hands = { l: [L[0] + out, L[1], L[2]], r: [R[0] - out, R[1], R[2]] };
  o.look = A.look.clone().lerp(B.look, k);
  o.pole = [0.7, -0.5, -0.6];
  man.relaxed(o);
}

export class Rec {
  constructor(G, o = {}) {
    Object.assign(this, { G, o, t: 0, live: true, bins: [], game: null, at: V(0.5, 1.7, 5.4), to: V(-0.4, 1.15, -1), men: [], out: 0 });
    const s = (this.scene = new THREE.Scene());
    this.env = G.world.env;
    s.background = new THREE.Color('#c9c2ad');
    this.cam = new THREE.PerspectiveCamera(44, 1, 0.05, 40);
    s.add(new THREE.HemisphereLight(0xfff6e6, 0x8a6a45, 1.75));
    const sun = new THREE.DirectionalLight(0xffe9c8, 2.1);
    sun.position.set(3.4, 5.2, 4.2);
    sun.target.position.set(-0.4, 0, -0.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4, bottom: -4, near: 0.5, far: 14 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    s.add(sun, sun.target);
    this.room();
    this.mill();
    this.toys();
    this.people();
  }
  std(color, roughness = 0.7, metalness = 0, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: this.env, envMapIntensity: metalness > 0.4 ? 0.9 : 0.3, ...o });
    this.bins.push(m);
    return m;
  }
  add(geo, m, x = 0, y = 0, z = 0, to = this.scene) {
    const q = new THREE.Mesh(geo, m);
    q.position.set(x, y, z);
    q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  }
  box(w, ht, d, x, y, z, m, to) {
    return this.add(new THREE.BoxGeometry(w, ht, d), m, x, y, z, to);
  }

  // ---------- the room ----------
  room() {
    // a ball court, from before pickleball
    const floor = pic(1024, 1024, (x) => {
      for (let i = 0; i < 32; i++) for (let j = 0; j < 5; j++) {
        x.fillStyle = `hsl(${30 + ((i * 7 + j * 5) % 5)}, ${46 + ((i * 5 + j * 3) % 8)}%, ${52 + ((i * 11 + j * 7) % 10)}%)`;
        x.fillRect(i * 32, j * 256 - ((i * 97) % 256), 31.4, 255);
      }
      x.strokeStyle = 'rgba(28,86,58,.9)';
      x.lineWidth = 13;
      x.beginPath();
      x.arc(512, 250, 300, 0.12, Math.PI - 0.12);
      x.stroke();
      x.strokeRect(372, -20, 280, 330);
      x.strokeStyle = 'rgba(196,72,38,.75)';
      x.lineWidth = 7;
      x.beginPath();
      x.moveTo(0, 720);
      x.lineTo(1024, 720);
      x.stroke();
      for (let i = 0; i < 500; i++) x.fillStyle = `rgba(40,20,6,${0.03 + Math.random() * 0.07})`, x.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 26, 1.5);
    }), fl = this.add(new THREE.PlaneGeometry(9.4, 9.4), this.std('#ffffff', 0.32, 0, { map: floor, envMapIntensity: 0.5 }), 0, 0, 1);
    fl.rotation.x = -Math.PI / 2;
    // painted block, green up to where people lean on it
    const wall = pic(1880, 760, (x) => {
      x.fillStyle = '#e9e0c6';
      x.fillRect(0, 0, 1880, 760);
      x.fillStyle = '#2f6b4a';
      x.fillRect(0, 470, 1880, 290);
      x.fillStyle = '#e2622a';
      x.fillRect(0, 446, 1880, 24);
      x.fillStyle = '#f3c53a';
      x.fillRect(0, 432, 1880, 9);
      for (let j = 0; j < 19; j++) {
        x.fillStyle = 'rgba(0,0,0,.085)';
        x.fillRect(0, j * 40, 1880, 2.4);
        for (let i = 0; i < 24; i++) x.fillRect(i * 80 + (j % 2) * 40, j * 40, 2.4, 40);
      }
      x.textAlign = 'center';
      x.fillStyle = '#1f5a3c';
      x.font = 'italic 800 118px Kanit, sans-serif';
      x.fillText('MULLIGAN REC', 940, 232);
      x.font = '700 50px "Barlow Condensed", sans-serif';
      x.fillStyle = '#c4481f';
      x.fillText('OPEN TO EVERYBODY SINCE 1974', 940, 296);
    });
    const W = this.add(new THREE.PlaneGeometry(9.4, 3.8), this.std('#ffffff', 0.82, 0, { map: wall }), 0, 1.9, -3.1), side = this.std('#e9e0c6', 0.9), green = this.std('#2f6b4a', 0.85), dark = this.std('#1d1f1e', 0.8), white = this.std('#f6f2e6', 0.7), wood = this.std('#a8743f', 0.6), steel = this.std('#a9adb0', 0.35, 0.8);
    W.castShadow = false;
    for (const s of [-1, 1]) {
      const q = this.add(new THREE.PlaneGeometry(9.4, 3.8), side, s * 4.7, 1.9, 1.6), g = this.add(new THREE.PlaneGeometry(9.4, 1.42), green, s * 4.695, 0.71, 1.6);
      q.rotation.y = g.rotation.y = -s * Math.PI / 2;
      q.castShadow = g.castShadow = false;
    }
    // tubes, one of which has been going to go for years
    const top = this.add(new THREE.PlaneGeometry(9.4, 9.4), this.std('#e4dfcf', 0.95, 0, { emissive: '#8f8874', emissiveIntensity: 0.5 }), 0, 3.8, 1);
    top.rotation.x = Math.PI / 2;
    top.castShadow = false;
    this.tubes = [-2.6, 0.4, 3.0].map((x) => {
      const m = this.std('#ffffff', 0.4, 0, { emissive: '#fff4dc', emissiveIntensity: 1.4 }), q = this.box(0.34, 0.05, 1.7, x, 3.72, -0.6, m);
      q.castShadow = false;
      return m;
    });
    // skirting, a rail to hold, and the hoop nobody can reach any more
    this.box(9.4, 0.1, 0.04, 0, 0.05, -3.08, dark);
    const rail = this.add(new THREE.CylinderGeometry(0.022, 0.022, 3.2, 12).rotateZ(Math.PI / 2), wood, 2.3, 0.98, -2.98);
    for (const x of [-1.4, 0, 1.4]) this.box(0.03, 0.03, 0.12, 2.3 + x, 0.98, -3.04, steel);
    rail.castShadow = true;
    const board = pic(360, 240, (x) => { x.fillStyle = '#f3efe2'; x.fillRect(0, 0, 360, 240); x.strokeStyle = '#c4481f'; x.lineWidth = 12; x.strokeRect(6, 6, 348, 228); x.strokeRect(126, 104, 108, 84); });
    this.box(1.15, 0.76, 0.05, -0.1, 2.95, -2.86, this.std('#ffffff', 0.5, 0, { map: board }));
    this.add(new THREE.TorusGeometry(0.2, 0.013, 8, 28).rotateX(Math.PI / 2), this.std('#d9541f', 0.4, 0.4), -0.1, 2.66, -2.6);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, q = this.add(new THREE.CylinderGeometry(0.004, 0.004, 0.34, 5), white, -0.1 + Math.cos(a) * 0.165, 2.5, -2.6 + Math.sin(a) * 0.165); q.rotation.set(Math.sin(a) * -0.2, 0, Math.cos(a) * -0.2); }
    // signs. Every one of them is there because of somebody
    const sign = (w, ht, x, y, bg, ink, lines, tilt = 0) => {
      const k = 420, t = pic(w * k, ht * k, (c) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, w * k, ht * k);
        c.strokeStyle = ink;
        c.lineWidth = 7;
        c.strokeRect(10, 10, w * k - 20, ht * k - 20);
        c.fillStyle = ink;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        lines.forEach(([s, z], i) => { c.font = `${z > 40 ? 'italic 800' : '700'} ${z}px ${z > 40 ? 'Kanit' : '"Barlow Condensed"'}, sans-serif`; c.fillText(s, (w * k) / 2, (ht * k * (i + 1)) / (lines.length + 1)); });
      });
      const q = this.box(w, ht, 0.02, x, y, -3.07, this.std('#ffffff', 0.7, 0, { map: t }));
      q.rotation.z = tilt;
    };
    sign(0.62, 0.42, -2.35, 2.02, '#f6f2e6', '#b3261e', [['NO SPITTING', 44], ['This means you, Larry', 30]], 0.012);
    sign(0.95, 0.5, 2.55, 1.98, '#f3c53a', '#1d1f1e', [['PICKLEBALL', 60], ['Mon Tue Wed Thu Fri Sat Sun', 32], ['Other sports: ask', 32]], -0.01);
    sign(0.5, 0.4, -3.75, 1.95, '#f6f2e6', '#1f5a3c', [['SAUNA', 50], ['It is a closet now', 28]], -0.02);
    // the time, which is right
    const face = this.add(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 36).rotateX(Math.PI / 2), white, 1.35, 2.72, -3.06), now = new Date();
    this.add(new THREE.TorusGeometry(0.21, 0.018, 10, 40), dark, 1.35, 2.72, -3.04);
    face.castShadow = false;
    for (const [l, a, w] of [[0.1, ((now.getHours() % 12) + now.getMinutes() / 60) / 12, 0.014], [0.16, now.getMinutes() / 60, 0.009]]) {
      const q = this.box(w, l, 0.006, 1.35 + Math.sin(a * 6.283) * l * 0.5, 2.72 + Math.cos(a * 6.283) * l * 0.5, -3.03, dark);
      q.rotation.z = -a * 6.283;
    }
    // the fountain, and the note on the fountain
    this.box(0.36, 0.3, 0.32, -1.2, 0.9, -2.93, steel);
    this.box(0.36, 0.05, 0.36, -1.2, 1.07, -2.91, this.std('#c9cdd0', 0.25, 0.9));
    sign(0.24, 0.17, -1.2, 0.92, '#fffdf0', '#1d1f1e', [['TRY THE SINK', 24]], 0.05);
    this.scene.children.at(-1).position.z = -2.76;
  }
  // bought in 1983, and it has never once been serviced
  mill() {
    const g = (this.tm = new THREE.Group()), tan = this.std('#d9cba6', 0.55), dark = this.std('#232527', 0.7), steel = this.std('#b4b8bb', 0.3, 0.85), org = this.std('#d9651f', 0.5);
    g.position.set(T[0], 0, T[1]);
    g.rotation.y = TY;
    this.scene.add(g);
    this.tread = pic(128, 512, (x) => {
      x.fillStyle = '#1c1d1f';
      x.fillRect(0, 0, 128, 512);
      for (let i = 0; i < 700; i++) x.fillStyle = `rgba(255,255,255,${Math.random() * 0.07})`, x.fillRect(Math.random() * 128, Math.random() * 512, 2, 2);
      x.fillStyle = '#d8d2c2';
      x.fillRect(0, 60, 128, 7);
      x.fillStyle = 'rgba(217,101,31,.8)';
      x.fillRect(48, 300, 32, 12);
    });
    this.tread.wrapT = THREE.RepeatWrapping;
    const belt = this.add(new THREE.PlaneGeometry(0.5, 1.72).rotateX(-Math.PI / 2), this.std('#ffffff', 0.8, 0, { map: this.tread }), 0, DECK, 0, g);
    belt.castShadow = false;
    this.box(0.5, 0.05, 1.7, 0, DECK - 0.03, 0, dark, g);
    for (const s of [-1, 1]) {
      this.box(0.11, 0.09, 1.86, s * 0.31, DECK - 0.03, 0, tan, g);
      this.box(0.075, 0.012, 1.5, s * 0.31, DECK + 0.021, 0, dark, g);
      const up = this.box(0.05, 1.12, 0.07, s * 0.33, DECK + 0.5, 0.93, steel, g);
      up.rotation.x = 0.13;
      this.add(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 12).rotateX(Math.PI / 2), dark, s * 0.33, DECK + 0.88, 0.68, g);
    }
    this.box(0.74, 0.17, 0.32, 0, DECK - 0.02, 0.95, tan, g);
    this.box(0.5, 0.012, 0.03, 0, DECK + 0.07, 1.112, org, g);
    this.add(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 18).rotateZ(Math.PI / 2), dark, 0, DECK - 0.06, -0.87, g);
    // the console: a number, and a button that says GO
    this.face = document.createElement('canvas');
    this.face.width = 256;
    this.face.height = 96;
    this.led = new THREE.CanvasTexture(this.face);
    this.led.colorSpace = THREE.SRGBColorSpace;
    const con = new THREE.Group();
    con.position.set(0, DECK + 1.06, 1.02);
    con.rotation.x = -0.5;
    g.add(con);
    this.box(0.72, 0.26, 0.08, 0, 0, 0, tan, con);
    const back = pic(360, 130, (x) => { x.fillStyle = '#d9651f'; x.fillRect(0, 0, 360, 130); x.fillStyle = '#fff3d8'; x.font = 'italic 800 54px Kanit, sans-serif'; x.textAlign = 'center'; x.fillText('ROAD KING', 180, 84); });
    this.box(0.6, 0.2, 0.012, 0, 0, 0.043, this.std('#ffffff', 0.5, 0, { map: back }), con);
    const scr = this.box(0.3, 0.11, 0.012, 0, 0.02, -0.043, this.std('#ffffff', 0.3, 0, { map: this.led, emissive: '#ffffff', emissiveMap: this.led, emissiveIntensity: 0.9 }), con);
    scr.rotation.y = Math.PI;
    this.say_(0);
  }
  say_(v) {
    const t = v ? (v * 2.237).toFixed(1) : '0.0';
    if (this.ledT === t) return;
    this.ledT = t;
    const x = this.face.getContext('2d');
    x.fillStyle = '#160404';
    x.fillRect(0, 0, 256, 96);
    x.fillStyle = '#ff3b1f';
    x.font = '700 82px "Barlow Condensed", monospace';
    x.textAlign = 'center';
    x.fillText(t, 128, 78);
    this.led.needsUpdate = true;
  }
  // mats, balls, and weights from four different sets
  toys() {
    const blue = this.std('#2c5f9e', 0.85), red = this.std('#a8322a', 0.85), dark = this.std('#1e2022', 0.6), steel = this.std('#a9adb0', 0.35, 0.8), wood = this.std('#a8743f', 0.6);
    const mat = this.box(1.3, 0.05, 1.05, T[0] - ALONG[0] * 1.72, 0.025, T[1] - ALONG[1] * 1.72, blue), roll = this.add(new THREE.CylinderGeometry(0.13, 0.13, 0.95, 24), red, -3.95, 0.475, -2.7);
    mat.rotation.y = TY;
    mat.receiveShadow = roll.receiveShadow = true;
    this.add(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 24), blue, -3.66, 0.45, -2.85);
    // the ball: leather, laced, and older than you
    const hide = pic(256, 128, (x) => {
      x.fillStyle = '#8a4f28';
      x.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 900; i++) x.fillStyle = `rgba(${Math.random() < 0.5 ? '40,18,6' : '210,150,90'},${Math.random() * 0.16})`, x.fillRect(Math.random() * 256, Math.random() * 128, 3, 3);
      x.strokeStyle = 'rgba(46,22,8,.85)';
      x.lineWidth = 2.4;
      for (let i = 0; i < 8; i++) x.beginPath(), x.moveTo(i * 32, 0), x.lineTo(i * 32, 128), x.stroke();
      x.fillStyle = '#efe2c4';
      x.font = '700 30px "Barlow Condensed", sans-serif';
      x.fillText('12 LB', 100, 74);
    }), lm = this.std('#ffffff', 0.62, 0, { map: hide });
    this.ball = this.add(new THREE.SphereGeometry(0.135, 32, 20), lm, 2.55, 0.135, -2.6);
    this.add(new THREE.SphereGeometry(0.15, 28, 18), this.std('#6f3d20', 0.65), 2.95, 0.15, -2.72);
    this.add(new THREE.SphereGeometry(0.115, 28, 18), this.std('#a86a3a', 0.65), 2.8, 0.115, -2.4);
    // a rack
    for (const y of [0.28, 0.62]) this.box(1.25, 0.03, 0.3, 3.75, y, -2.72, wood);
    for (const x of [3.15, 4.35]) this.box(0.04, 0.8, 0.3, x, 0.4, -2.72, dark);
    [[3.35, 0.36, 0.075], [3.68, 0.35, 0.062], [4.02, 0.38, 0.09], [3.42, 0.69, 0.05], [3.78, 0.7, 0.056], [4.12, 0.685, 0.045]].forEach(([x, y, r], i) => {
      const m = [steel, dark, red, dark, steel, blue][i], g = new THREE.Group();
      g.position.set(x, y, -2.72);
      this.scene.add(g);
      for (const s of [-1, 1]) this.add(new THREE.CylinderGeometry(r, r, r * 1.05, i % 2 ? 6 : 24).rotateX(Math.PI / 2), m, 0, 0, s * 0.085, g);
      this.add(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10).rotateX(Math.PI / 2), steel, 0, 0, 0, g);
    });
  }
  // ---------- who is here ----------
  people() {
    const G = this.G, who = [G.career.g.look, localsOf('harbor').find((q) => q.id === 'renfro').look, localsOf('mulligan').find((q) => q.id === 'pak').look];
    this.ready = Promise.all(who.map(async (L) => {
      const look = { ...L, glove: 'none' }, d = await loadBody(L.sex || 'male', look);
      if (!this.live) return null;
      const m = new Human(d, look);
      m.root.scale.setScalar(m.look.height || 1);
      this.scene.add(m.root);
      this.men.push(m);
      return m;
    })).then(([me, coach, pak]) => {
      if (!this.live) return;
      Object.assign(this, { me, coach, pak });
      // the whistle
      const w = this.add(new THREE.SphereGeometry(0.016, 12, 10), this.std('#c9cdd0', 0.25, 0.9), 0, 0, 0, coach.B ? coach.B.spine_03 : coach.root);
      w.visible = false;
      this.stand();
    }).catch((e) => console.warn(e));
  }
  // somewhere along the belt
  belt(m, d, y) {
    this.put(m, T[0] + ALONG[0] * d, T[1] + ALONG[1] * d, TY, y);
  }
  put(m, x, z, yaw, y = 0) {
    m.root.position.set(x, y, z);
    m.root.rotation.set(0, yaw, 0);
  }
  stand() {
    if (!this.me) return;
    this.put(this.me, -0.35, 0.7, 2.6);
    this.put(this.coach, 0.35, -0.75, -0.25);
    this.put(this.pak, 2.35, -2.2, -0.35);
  }

  // ---------- the three machines ----------
  start(k) {
    const g = (this.game = { k, t: -1.4, n: 0, score: 0, over: 0 });
    if (!this.me) return;
    this.me.fade(0.4);
    this.coach.fade(0.4);
    this.pak.fade(0.4);
    if (k === 'run') {
      Object.assign(g, { lead: 1, last: 0, phase: 0, v: 0, z: 0, said: 0 });
      this.belt(this.me, 0, DECK);
      this.put(this.coach, T[0] + 0.62, T[1] - 1.35, -0.25);
      this.put(this.pak, 2.35, -2.2, -0.35);
      this.o.cue('Tap left, right, left, right.');
      this.say('run0', 500);
    } else if (k === 'ball') {
      Object.assign(g, { s: 'wait', at: 0, i: 0, got: 0 });
      this.put(this.me, ME[0], ME[1], Math.PI);
      this.put(this.coach, YOU[0], YOU[1], 0);
      this.put(this.pak, 3.1, -2.4, -0.6);
      this.o.cue('Tap when it gets to your hands.');
      this.say('ball0', 500);
    } else {
      Object.assign(g, { i: -1, from: 'rest', now: 'rest', mine: 'rest', mineFrom: 'rest', a: 1, b: 1, wait: 0, got: 0, wob: 0 });
      this.put(this.me, ME[0], ME[1], Math.PI);
      this.put(this.pak, YOU[0], YOU[1] + 0.35, 0);
      this.put(this.coach, -0.3, -2.3, 0.6);
      this.o.cue('Swipe the way she goes.');
      this.say('pak0', 500);
    }
  }
  say(k, gap = 0) {
    const go = () => {
      if (!this.live) return;
      const d = this.G.sfx.speak('rec', k);
      this.o.say(`${WHO(k)}: ${SAYS[k]}`, Math.max(2.2, d + 0.4));
    };
    if (gap) setTimeout(go, gap);
    else go();
  }
  finish(score, line) {
    const g = this.game;
    if (!g || g.over) return;
    g.over = 0.01;
    g.score = clamp(score, 0, 1);
    this.o.cue('');
    if (line) this.say(line, 250);
  }
  // left and right halves, a tap anywhere, or a swipe
  tap(side) {
    const g = this.game;
    if (!g || g.over || !this.me) return;
    if (g.k === 'run' && g.t > -0.6) {
      const good = side !== g.last;
      g.last = side;
      g.lead = Math.min(1.7, g.lead + (good ? 1 : 0.3));
      this.G.sfx.play('steppath', 0.28 + Math.random() * 0.1);
      this.o.foot(-side);
    } else if (g.k === 'ball' && g.s === 'fly' && !g.tried) {
      const e = Math.abs(g.at - g.T);
      g.tried = 1;
      g.ok = e < 0.2;
      g.clean = e < 0.09;
      g.clap = 0.3;
    }
  }
  swipe(d) {
    const g = this.game;
    if (!g || g.over || g.k !== 'pak' || g.wait <= 0 || g.did) return;
    g.did = 1;
    if (d === g.now) {
      g.got++;
      g.mineFrom = g.mine;
      g.mine = d;
      g.b = 0;
      this.G.sfx.tick();
    } else this.miss();
  }
  miss() {
    const g = this.game;
    g.did = 1;
    g.wob = 1;
    if (!g.told || Math.random() < 0.3) g.told = 1, this.say('pak1');
    if (navigator.vibrate) navigator.vibrate(25);
  }
  runStep(dt) {
    const g = this.game, m = this.me, u = clamp(g.t / RUN, 0, 1);
    if (g.over) {
      // off the back, or standing there with your hands up
      g.v = damp(g.v, 0, g.fell ? 1.2 : 2, dt);
      if (g.fell) {
        g.fly = Math.min(1, (g.fly || 0) + dt / 0.55);
        const e = g.fly;
        this.belt(m, lerp(g.z, -1.72, e), lerp(DECK, 0.05, e) + Math.sin(e * Math.PI) * 0.16);
        if (e < 1) m.relaxed({ px: 0, py: 0.95, pz: 0, pyaw: 0, pbend: -14, cyaw: 8, cbend: -16, cside: 0, footL: { x: 0.14, z: 0.34, yaw: 10, pitch: -24, y: 0.12 }, footR: { x: -0.14, z: 0.12, yaw: -8, pitch: -10, y: 0.05 }, hands: { l: [0.62, 1.5, 0.1], r: [-0.62, 1.42, 0.2] }, look: V(0, 1.8, 4), curl: 0.05 });
        else m.kneel(1 - smoothstep(1.4, 2.4, g.over) * 0.9, Math.max(0, 0.12 * Math.exp(-g.over * 3)));
      } else if (g.v > 0.4) m.walk((g.phase += dt * gait(Math.max(0.5, g.v)).rate), Math.max(0.5, g.v));
      else m.cheer(this.t, smoothstep(0.6, 1.0, g.over) * smoothstep(3.0, 2.6, g.over));
      return;
    }
    const v = g.t < 0 ? 0 : lerp(1.0, 4.9, ease(u)), need = lerp(1.55, 3.7, clamp((v - 1) / 3.9, 0, 1));
    g.v = damp(g.v, v, 4, dt);
    if (g.t > 0) g.lead -= need * dt;
    g.z = damp(g.z, clamp(g.lead * 0.17, -0.66, 0.24), 5, dt);
    this.belt(m, g.z, DECK);
    if (g.v < 0.25) m.idle(this.t);
    else m.walk((g.phase += dt * gait(g.v).rate), g.v);
    if (g.t > 8 && g.said < 1) g.said = 1, this.say(g.lead < 0 ? 'run1' : 'run2');
    if (g.t > 17 && g.said < 2) g.said = 2, this.say(g.lead < 0 ? 'run1' : 'run2');
    if (g.lead < -3.9) {
      g.fell = 1;
      this.G.sfx.play('tamp', 0.9, { rate: 0.6 });
      setTimeout(() => this.live && this.G.sfx.play('land', 0.9, { rate: 0.55 }), 480);
      if (navigator.vibrate) navigator.vibrate([40, 60, 90]);
      this.finish(Math.max(0.12, u * 0.9), 'fall');
    } else if (u >= 1) this.finish(1, 'runwin');
  }
  ballStep(dt) {
    const g = this.game, me = this.me, c = this.coach, B = this.ball, hand = (m, z, f) => V(0, 1.14 * (m.look.height || 1), f).applyAxisAngle(V(0, 1, 0), m.root.rotation.y).add(m.root.position), pose = (m, o) => m.relaxed({ ...HOLD, ...o });
    const mine = hand(me, 0, 0.36), his = hand(c, 0, 0.36);
    g.at += dt;
    let mp = 0, cp = 0, myTwist = 0, his2 = 0, low = 0;
    if (g.t < 0 || g.over) {
      if (g.t < 0) B.position.copy(his);
      g.at = 0;
    } else if (g.s === 'wait') {
      // he winds up, and you can see it coming
      B.position.copy(his);
      his2 = Math.sin(clamp(g.at / 0.5, 0, 1) * Math.PI) * 16 * (g.i % 2 ? 1 : -1);
      if (g.at > 0.52) Object.assign(g, { s: 'fly', at: 0, T: lerp(1.05, 0.5, g.i / (BALLS - 1)), tried: 0, ok: 0 }), this.G.sfx.play('whoosh', 0.12, { rate: 0.6 });
    } else if (g.s === 'fly') {
      const u = g.at / g.T;
      cp = clamp(1 - g.at / 0.25, 0, 1);
      B.position.lerpVectors(his, mine, Math.min(u, 1.04));
      B.position.y += Math.sin(clamp(u, 0, 1) * Math.PI) * 0.32 * g.T;
      B.rotation.x += dt * 5;
      if (u >= 1 && g.tried && g.ok) {
        Object.assign(g, { s: 'have', at: 0 });
        g.got++;
        this.G.sfx.play('tamp', 0.8, { rate: 0.8 });
        this.o.ring(g.clean ? 'on good' : 'on');
        if (g.got === 4) this.say('ball1');
        if (g.got === 7) this.say('ball2');
      } else if (g.at > g.T + 0.2 || (u >= 1 && g.tried)) {
        Object.assign(g, { s: 'oof', at: 0 });
        this.G.sfx.play('land', 0.9, { rate: 0.5 });
        if (navigator.vibrate) navigator.vibrate(60);
        if (!g.told) g.told = 1, this.say('oof');
      }
    } else if (g.s === 'have') {
      // round to one side and back to him
      myTwist = Math.sin(clamp(g.at / 0.42, 0, 1) * Math.PI) * 34 * (g.i % 2 ? 1 : -1);
      B.position.copy(hand(me, 0, 0.36).sub(me.root.position).applyAxisAngle(V(0, 1, 0), (-myTwist * Math.PI) / 180).add(me.root.position));
      if (g.at > 0.42) Object.assign(g, { s: 'back', at: 0 });
    } else if (g.s === 'oof') {
      low = Math.sin(clamp(g.at / 0.7, 0, 1) * Math.PI);
      B.position.set(mine.x + Math.sin(g.at * 3) * 0.1, Math.max(0.135, mine.y - 0.1 - g.at * g.at * 4.4), mine.z - 0.16 - g.at * 0.35);
      if (g.at > 0.85) Object.assign(g, { s: 'back', at: 0, roll: B.position.clone() });
    } else {
      const T2 = 0.55, u = clamp(g.at / T2, 0, 1);
      mp = g.roll ? 0 : clamp(1 - g.at / 0.25, 0, 1);
      B.position.lerpVectors(g.roll || mine, his, u);
      B.position.y += Math.sin(u * Math.PI) * (g.roll ? 0.05 : 0.22);
      B.rotation.x -= dt * 5;
      if (u >= 1) {
        g.roll = null;
        Object.assign(g, { s: 'wait', at: 0, i: g.i + 1 });
        this.G.sfx.play('tamp', 0.5, { rate: 0.9 });
        if (g.i >= BALLS) this.finish(g.got / BALLS, g.got === BALLS ? 'ballwin' : 'done');
      }
    }
    // a ring closes on the ball as it gets to you, and that is all the help there is
    this.o.ring(g.s === 'fly' && !g.over ? '' : null, g.s === 'fly' ? clamp(g.at / g.T, 0, 1.1) : 0, B.position);
    const up = g.over && g.score > 0.7 ? smoothstep(0.6, 1, g.over) * smoothstep(3, 2.6, g.over) : 0;
    if (up) me.cheer(this.t, up);
    else if (low > 0.02) me.relaxed({ ...HOLD, py: 0.955 - low * 0.05, pz: -0.03 - low * 0.1, pbend: 6 + low * 22, cbend: 4 + low * 34, hands: { l: [0.1, 1.04 - low * 0.14, 0.2], r: [-0.1, 1.0 - low * 0.14, 0.2] }, look: V(0, 1.35 - low * 1.2, 3) });
    else pose(me, { cyaw: myTwist, pyaw: myTwist * 0.35, hands: { l: [0.125, 1.1 + mp * 0.12, 0.33 + mp * 0.2], r: [-0.125, 1.1 + mp * 0.12, 0.33 + mp * 0.2] } });
    pose(c, { cyaw: his2, pyaw: his2 * 0.35, hands: { l: [0.125, 1.1 + cp * 0.14, 0.33 + cp * 0.2], r: [-0.125, 1.1 + cp * 0.14, 0.33 + cp * 0.2] } });
  }
  pakStep(dt) {
    const g = this.game, W = lerp(1.65, 0.85, clamp(g.i / (MOVES - 1), 0, 1));
    g.a = Math.min(1, g.a + dt / 0.34);
    g.b = Math.min(1, g.b + dt / 0.4);
    g.wob = Math.max(0, g.wob - dt / 0.6);
    if (g.t > 0 && !g.over) {
      g.wait -= dt;
      if (g.wait <= 0) {
        if (g.i >= 0 && !g.did) this.miss();
        if (++g.i >= MOVES) {
          g.from = g.now;
          g.now = 'rest';
          g.mineFrom = g.mine;
          g.mine = 'rest';
          g.a = g.b = 0;
          this.finish(g.got / MOVES, g.got >= MOVES - 1 ? 'pak3' : 'pak2');
        } else {
          g.from = g.now;
          g.now = pick(['up', 'down', 'left', 'right'].filter((q) => q !== g.from));
          Object.assign(g, { a: 0, wait: W + (g.i ? 0 : 0.7), did: 0 });
        }
      }
    }
    // she faces you, so her left is your right
    const flip = (k) => ({ left: 'right', right: 'left' }[k] || k);
    stretch(this.pak, flip(g.from), flip(g.now), ease(g.a));
    stretch(this.me, g.mineFrom, g.mine, ease(g.b), Math.sin(this.t * 22) * g.wob);
  }
  frame(dt) {
    const c = this.cam, asp = innerWidth / innerHeight, tall = asp < 1, g = this.game;
    this.t += dt;
    if (c.aspect !== asp) (c.aspect = asp), c.updateProjectionMatrix();
    if (this.me) {
      for (const m of this.men) m.tick(dt, false);
      if (g) {
        g.t += dt;
        if (g.over) g.over += dt;
        if (g.k === 'run') this.runStep(dt);
        else if (g.k === 'ball') this.ballStep(dt);
        else this.pakStep(dt);
        if (g.k !== 'ball') this.coach.idle(this.t + 3);
        if (g.k !== 'pak') stretch(this.pak, 'rest', ['up', 'left', 'down', 'right'][Math.floor(this.t / 2.6) % 4], Math.sin(((this.t % 2.6) / 2.6) * Math.PI) ** 0.7);
        if (g.k !== 'ball') this.ball.position.set(2.55, 0.135, -2.6);
        if (g.over > 3.3) {
          const s = g.score, k = g.k;
          this.game = null;
          for (const m of this.men) m.fade(0.4);
          this.stand();
          this.o.done(k, s);
        }
      } else {
        this.ball.position.set(2.55, 0.135, -2.6);
        this.me.idle(this.t);
        this.coach.idle(this.t + 3);
        stretch(this.pak, 'rest', ['up', 'left', 'down', 'right'][Math.floor(this.t / 2.6) % 4], Math.sin(((this.t % 2.6) / 2.6) * Math.PI) ** 0.7);
      }
    }
    const v = g && g.k === 'run' ? g.v : 0;
    this.tread.offset.y = (this.tread.offset.y + (v * dt) / 1.72) % 1;
    this.say_(v > 0.05 ? v : 0);
    this.tubes[2].emissiveIntensity = Math.sin(this.t * 1.7) > 0.93 && Math.random() < 0.5 ? 0.3 : 1.4;
    // where to watch from
    const P = !g ? (tall ? [V(0.55, 1.62, 5.5), V(-0.02, 1.12, -0.8)] : [V(0.9, 1.6, 4.1), V(0.1, 1.15, -0.8)]) : g.k === 'run' ? (tall ? [V(T[0] + 0.55, 1.5, T[1] + 4.55), V(T[0] + 0.05, 1.0, T[1])] : [V(T[0] + 0.7, 1.45, T[1] + 3.3), V(T[0] + 0.25, 1.08, T[1])]) : (tall ? [V(ME[0] + 1.3, 1.95, ME[1] + 2.75), V(ME[0] + 0.16, 1.02, -0.9)] : [V(ME[0] + 1.45, 1.85, ME[1] + 2.1), V(ME[0] + 0.2, 1.12, -0.9)]), k = 1 - Math.exp(-3.2 * dt);
    // keep up with anybody leaving by the back
    if (g && g.fell) P.forEach((q) => { q.x -= ALONG[0] * 1.05; q.y -= 0.12; });
    if (this.t < 0.05) this.at.copy(P[0]), this.to.copy(P[1]);
    this.at.lerp(P[0], k);
    this.to.lerp(P[1], k);
    c.position.copy(this.at);
    c.position.x += Math.sin(this.t * 0.35) * 0.015;
    c.lookAt(this.to);
    c.updateMatrixWorld();
    const sun = sunShade.value;
    sunShade.value = 1;
    this.G.world.show(this.scene, c, dt);
    sunShade.value = sun;
  }
  dispose() {
    this.live = false;
    this.men.forEach((m) => { m.root.removeFromParent(); m.dispose(); });
    this.scene.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); if (o.isLight && o.dispose) o.dispose(); });
    this.bins.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    this.tread.dispose();
    this.led.dispose();
  }
}

// ---------- going, and going home ----------
const KIT = [['run', 'Treadmill'], ['ball', 'Medicine ball'], ['pak', 'Stretch']], YEARS = (C) => `Your body thinks it is ${C.body}.`;
export const RecCenter = {
  openRec(back) {
    const C = this.career, g = C.g;
    if (this.nook || !g || g.money < DOOR || !C.canGym) return;
    g.money -= DOOR;
    g.gym = g.rounds || 0;
    g.gyms = (g.gyms || 0) + 1;
    C.save();
    this.sfx.line('rec');
    this.sfx.cash && this.sfx.cash();
    const el = h('div', { id: 'lk', class: 'rec' }), sub = h('span', {}, YEARS(C)), who = h('div', { class: 'lkwho' }, h('b', {}, 'Mulligan Rec Center'), sub), cap = h('p', { class: 'reccap' }), ring = h('i', { class: 'recring' }), feet = [h('i', { class: 'recfoot l' }), h('i', { class: 'recfoot r' })], row = h('div', { class: 'recrow' }), foot = h('div', { class: 'lkfoot' }, row), used = {}, was = C.body;
    let hush = 0, tip = 0;
    const go = (k) => {
      used[k] = 1;
      foot.classList.add('off');
      who.classList.add('dim');
      feet.forEach((f, i) => { f.classList.toggle('on', k === 'run'); f.classList.toggle('next', k === 'run' && !i); });
      room.start(k);
    }, draw = () => row.replaceChildren(...KIT.map(([k, t]) => h('button', { class: 'btn', disabled: used[k] || null, onclick: () => { this.sfx.tick(); go(k); } }, t)), h('button', { class: `btn${KIT.every(([k]) => used[k]) ? ' go' : ''}`, onclick: () => this.shutRec() }, 'Go home'));
    const room = (this.nook = new Rec(this, {
      say: (t, s) => { cap.textContent = t; cap.classList.add('on'); clearTimeout(hush); hush = setTimeout(() => cap.classList.remove('on'), s * 1000); },
      cue: (t) => { who.firstChild.textContent = t; sub.textContent = ''; who.classList.toggle('dim', !t); clearTimeout(tip); if (t) tip = setTimeout(() => room.game && who.classList.add('dim'), 4200); },
      foot: (s) => feet.forEach((f, i) => f.classList.toggle('next', (i ? 1 : -1) === s)),
      ring: (c, u, p) => {
        if (c === null) return ring.classList.remove('live');
        if (c) return void (ring.className = `recring ${c}`, setTimeout(() => (ring.className = 'recring'), 260));
        const q = p.clone().project(room.cam);
        ring.classList.add('live');
        ring.style.transform = `translate(${((q.x + 1) / 2) * innerWidth}px, ${((1 - q.y) / 2) * innerHeight}px) translate(-50%, -50%) scale(${lerp(3.2, 1, clamp(u, 0, 1))})`;
        ring.style.opacity = clamp(u * 1.6, 0, 1);
      },
      done: (k, s) => {
        const a = C.body;
        C.workOut(s);
        feet.forEach((f) => f.classList.remove('on'));
        who.classList.remove('dim');
        who.firstChild.textContent = s >= 0.99 ? 'Look at you' : s > 0.7 ? 'Good work' : s > 0.35 ? 'You will feel that' : 'It is a start';
        sub.textContent = C.body < a ? `Your body thinks it is ${C.body} now.` : YEARS(C);
        foot.classList.remove('off');
        draw();
        if (KIT.every(([q]) => used[q])) room.say('done', 300);
      },
    }));
    room.ui = { el, was };
    room.back = back;
    draw();
    el.append(who, cap, ring, ...feet, foot);
    document.body.append(el);
    document.body.classList.add('room');
    let p = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      p = { id: e.pointerId, x: e.clientX, y: e.clientY };
      room.tap(e.clientX < innerWidth / 2 ? -1 : 1);
    });
    el.addEventListener('pointermove', (e) => {
      if (!p || p.id !== e.pointerId) return;
      const x = e.clientX - p.x, y = e.clientY - p.y;
      if (Math.max(Math.abs(x), Math.abs(y)) < 30) return;
      p = null;
      room.swipe(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down');
    });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => (p = null));
    room.key = (e) => {
      e.stopImmediatePropagation();
      const k = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' }[e.key];
      if (!room.game) {
        if (e.key === 'Escape') e.preventDefault(), this.shutRec();
        return;
      }
      e.preventDefault();
      if (e.repeat) return;
      if (k) room.swipe(k);
      if (k === 'left' || k === 'right') room.tap(k === 'left' ? -1 : 1);
      else if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') room.tap(1);
    };
    addEventListener('keydown', room.key, true);
    room.ready.then(() => room.live && room.say(g.gyms > 1 ? pick(['hi1', 'hi2']) : 'hi0', 700));
  },
  shutRec() {
    const r = this.nook;
    if (!r || r.shut) return;
    r.shut = true;
    r.ui.el.classList.add('off');
    setTimeout(() => {
      removeEventListener('keydown', r.key, true);
      r.ui.el.remove();
      document.body.classList.remove('room');
      this.nook = null;
      r.dispose();
      this.snap = true;
      this.last = performance.now();
      if (r.back) r.back();
    }, 380);
  },
};
Object.assign(Menus.prototype, {
  // for the bottom of the tee sheet: the door, and how old your body is
  recDoor() {
    const G = this.g, C = G.career, ok = C.canGym && C.g.money >= DOOR;
    if (!C.seasoned) return null;
    return h('button', { class: 'item recdoor', disabled: !ok || null, onclick: () => { G.sfx.tick(); G.openRec(() => this.play()); } }, h('div', {}, h('b', {}, 'Mulligan Rec Center'), h('small', {}, !C.canGym ? 'You are sore. Play a nine first.' : `${YEARS(C)}${C.body > C.age ? '' : C.body < C.age ? ` You are ${C.age}.` : ''}`)), h('em', {}, `$${DOOR}`));
  },
  // sixty five year old legs. One more nine, and then a place on the wall
  lastCall() {
    const G = this.g, C = G.career, g = C.g;
    if (g.last === undefined) {
      this.page('Sixty five', h('p', {}, `That is how old ${g.name}'s legs are. The city sends a card, a sheet cake, and somebody to ask about your tee time.`), h('p', {}, 'You get one more nine, wherever you like. Then it is time.'),
        h('button', { class: 'btn go wide', style: 'margin-top:16px', onclick: () => { g.last = g.rounds; C.save(); this.play(); } }, 'One more nine'));
      return true;
    }
    if (g.rounds <= g.last) return false;
    const look = { ...g.look };
    this.page('That was the last one', h('p', {}, `${g.name} goes on the wall after ${g.rounds} nines. Your dog, your locker, your courses and your records stay.`), h('p', {}, 'Somebody new is coming up. What did you teach them?'),
      h('div', { class: 'cols' }, [['power', 'How to hit it'], ['accuracy', 'How to aim it'], ['touch', 'Soft hands'], ['putting', 'How to putt'], ['recovery', 'Getting out of it']].map(([k, t]) => h('button', { class: 'btn', onclick: () => {
        C.d.heir = { k, n: g.name };
        G.sfx.tick();
        C.retire();
        this.creator(look);
      } }, t))),
      h('p', { class: 'note', style: 'margin-top:14px' }, 'Your next golfer starts a little better at it.'));
    return true;
  },
});
