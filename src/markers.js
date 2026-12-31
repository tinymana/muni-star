// Ball markers: the little thing you put down on the green so everybody knows where your ball was. A penny does the job. A hula girl does it better.
import * as THREE from 'three';
import { S } from './course.js';
import { clamp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
const cyl = (r, t, y = t / 2, n = 28, r2 = r) => new THREE.CylinderGeometry(r2, r, t, n).translate(0, y, 0), ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z);
const COPPER = ['#b0673a', 0.38, 0.85], SILVER = ['#c3c8cc', 0.3, 0.9], GOLD = ['#e2b23a', 0.22, 0.95];
// a face on a coin, drawn once
const faces = {};
function stamp(key, paint) {
  if (faces[key]) return faces[key];
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = 128;
  paint(x);
  const t = (faces[key] = new THREE.CanvasTexture(c));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const word = (x, t, size, y, c) => { x.fillStyle = c; x.font = `italic 800 ${size}px Kanit, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 64, y); };
const coin = (key, m, bg, draw) => (add) => {
  add(cyl(0.026, 0.004), ...m);
  add(new THREE.CircleGeometry(0.0235, 28).rotateX(-90 * D).translate(0, 0.0043, 0), '#ffffff', m[1] + 0.1, m[2] * 0.8, stamp(key, (x) => { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); draw(x); }));
};
const ring = (x, r, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.arc(64, 64, r, 0, 7); x.stroke(); };

// make(add): add(geometry, color, roughness, metalness, map). At its real size, near enough: nothing that lies flat is ever easy to see
export const MARKERS = {
  penny: { t: 'A penny', about: 'Heads up, or it does not count.', make: coin('penny', COPPER, '#a95f34', (x) => { ring(x, 56, 5, '#8a4a26'); word(x, '1\u00a2', 58, 68, '#7d4222'); }) },
  tee: { t: 'A broken tee', about: 'There are thousands of these out here.', make(add) {
    add(cyl(0.0035, 0.034, 0.017, 10, 0.003), '#f2efe2', 0.6, 0);
    add(cyl(0.0035, 0.007, 0.037, 14, 0.0085), '#f2efe2', 0.6, 0);
  } },
  cap: { t: 'Bottle cap', about: 'Somebody else drank it.', price: 5, make(add) {
    add(new THREE.CylinderGeometry(0.018, 0.0205, 0.008, 21, 1).translate(0, 0.004, 0), '#c5402f', 0.35, 0.5);
    add(new THREE.CircleGeometry(0.0165, 24).rotateX(-90 * D).translate(0, 0.0083, 0), '#ffffff', 0.4, 0.3, stamp('cap', (x) => { x.fillStyle = '#c5402f'; x.fillRect(0, 0, 128, 128); ring(x, 50, 6, '#f4efe2'); word(x, 'MULLIGAN', 22, 66, '#f4efe2'); }));
  } },
  quarter: { t: 'Lucky quarter', about: 'You are not getting it back in change.', price: 10, make: coin('quarter', SILVER, '#b9bec3', (x) => { ring(x, 57, 4, '#8f959b'); x.fillStyle = '#8f959b'; x.beginPath(); x.ellipse(64, 60, 22, 28, 0, 0, 7); x.fill(); word(x, 'IN GOLF WE TRUST', 11, 108, '#7b8187'); }) },
  chip: { t: 'Poker chip', about: 'All in, from nine feet.', price: 25, make(add) {
    add(cyl(0.027, 0.006, 0.003, 36), '#1f6b45', 0.5, 0);
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.0085, 0.0062, 0.011).translate(0.0222, 0.0031, 0).rotateY(i * 60 * D), '#f4efe2', 0.5, 0);
    add(new THREE.CircleGeometry(0.0165, 28).rotateX(-90 * D).translate(0, 0.0063, 0), '#ffffff', 0.5, 0, stamp('chip', (x) => { x.fillStyle = '#f4efe2'; x.fillRect(0, 0, 128, 128); ring(x, 56, 6, '#1f6b45'); word(x, '$5', 58, 68, '#1f6b45'); }));
  } },
  pickle: { t: 'A pickle', about: 'It was in your bag. You do not know why.', price: 40, make(add) {
    add(new THREE.CapsuleGeometry(0.0125, 0.042, 6, 16).rotateZ(90 * D).rotateX(0.2).translate(0, 0.0125, 0), '#5f8a2e', 0.35, 0);
    for (let i = 0; i < 9; i++) add(ball(0.0026, -0.022 + (i % 5) * 0.011, 0.0225 - (i % 2) * 0.004, (i % 3 - 1) * 0.0068), '#7ba844', 0.4, 0);
  } },
  eye: { t: 'Googly eye', about: 'It watches the hole so you do not have to.', price: 35, make(add) {
    add(cyl(0.022, 0.006, 0.003, 30), '#fbfaf5', 0.25, 0);
    const p = add(cyl(0.0105, 0.002, 0.0072, 24).translate(0.0075, 0, 0.002), '#101114', 0.08, 0);
    add(new THREE.TorusGeometry(0.0212, 0.0014, 8, 36).rotateX(-90 * D).translate(0, 0.006, 0), '#e9e6dc', 0.2, 0);
    p.userData.roll = 1;
  } },
  gnome: { t: 'Garden gnome', about: 'He has seen every putt you ever missed.', price: 150, make(add) {
    add(cyl(0.019, 0.034, 0.017, 18, 0.014), '#3f6fb0', 0.6, 0);
    add(cyl(0.0195, 0.005, 0.014, 18), '#4a3020', 0.6, 0);
    add(ball(0.0125, 0, 0.042, 0), '#e8b391', 0.6, 0);
    add(ball(0.0125, 0, 0.0345, 0.0055, 1.05, 1.15, 0.75), '#f4f1ea', 0.8, 0);
    add(ball(0.0034, 0, 0.0425, 0.0128), '#dc8f74', 0.6, 0);
    add(new THREE.ConeGeometry(0.0145, 0.042, 18).translate(0, 0.068, 0), '#c8362c', 0.6, 0);
    for (const s of [-1, 1]) add(ball(0.0066, s * 0.008, 0.004, 0.0125, 1, 0.65, 1.5), '#2b1a10', 0.6, 0);
  } },
  hula: { t: 'Hula girl', about: 'Off a dashboard. She dances when a putt goes by.', price: 220, make(add, hip) {
    add(cyl(0.021, 0.006, 0.003, 26), '#7a4a26', 0.6, 0);
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.0034, 0.018, 4, 8).translate(s * 0.0048, 0.018, 0), '#b97f5a', 0.55, 0);
    // everything above the spring
    const H = (g, ...m) => hip.add(add(g, ...m));
    H(cyl(0.0205, 0.03, 0.013, 20, 0.0088), '#cda94a', 0.85, 0);
    for (let i = 0; i < 18; i++) H(new THREE.BoxGeometry(0.0026, 0.031, 0.0012).translate(0, -0.0155, 0).rotateX(-0.4).translate(0, 0.0275, 0.0092).rotateY(i * 20 * D), i % 2 ? '#e0c268' : '#b98f34', 0.85, 0);
    H(cyl(0.0098, 0.006, 0.0285, 18, 0.0088), '#d9486c', 0.7, 0);
    H(new THREE.CapsuleGeometry(0.0074, 0.016, 5, 14).translate(0, 0.041, 0), '#b97f5a', 0.55, 0);
    H(cyl(0.0084, 0.0085, 0.0475, 16, 0.0088), '#24a0a8', 0.6, 0);
    for (let i = 0; i < 12; i++) H(ball(0.0028, Math.sin(i * 30 * D) * 0.0082, 0.0555 - Math.cos(i * 30 * D) * 0.0025, Math.cos(i * 30 * D) * 0.0076), ['#f07a5a', '#f7d774', '#e0407c'][i % 3], 0.7, 0);
    for (const [s, up] of [[-1, 0.95], [1, 0.25]]) {
      H(new THREE.CapsuleGeometry(0.0025, 0.017, 4, 8).rotateZ(-s * (90 - up * 30) * D).translate(s * 0.0175, 0.053 + up * 0.0055, 0.003), '#b97f5a', 0.55, 0);
      H(new THREE.CapsuleGeometry(0.0022, 0.014, 4, 8).rotateZ(-s * (90 - up * 70) * D).translate(s * 0.031, 0.0585 + up * 0.012, 0.0055), '#b97f5a', 0.55, 0);
    }
    H(ball(0.0092, 0, 0.0705, 0.001, 0.92, 1.05, 0.95), '#b97f5a', 0.55, 0);
    H(ball(0.0103, 0, 0.0722, -0.0022, 1, 1.02, 0.95), '#15100d', 0.4, 0);
    H(ball(0.009, 0, 0.0605, -0.0066, 1.05, 1.5, 0.55), '#15100d', 0.4, 0);
    for (const s of [-1, 1]) H(ball(0.0012, s * 0.0031, 0.0715, 0.0091), '#1a1210', 0.3, 0);
    H(new THREE.TorusGeometry(0.0026, 0.0006, 6, 12, Math.PI).rotateZ(Math.PI).translate(0, 0.0683, 0.0093), '#a8283c', 0.5, 0);
    H(ball(0.0036, 0.0088, 0.0765, 0.0036), '#e0407c', 0.6, 0);
  } },
  duck: { t: 'Rubber duck', about: 'You were told not to feed them.', course: 'mulligan', make(add) {
    add(ball(0.0185, 0, 0.0135, -0.003, 0.9, 0.74, 1.15), '#f5c518', 0.35, 0);
    add(ball(0.0112, 0, 0.0325, 0.0095), '#f5c518', 0.35, 0);
    add(ball(0.0056, 0, 0.0305, 0.0205, 1.25, 0.5, 1.1), '#ee6c1f', 0.4, 0);
    add(new THREE.ConeGeometry(0.0075, 0.014, 12).rotateX(-0.9).translate(0, 0.0205, -0.0235), '#f5c518', 0.35, 0);
    for (const s of [-1, 1]) add(ball(0.0019, s * 0.0062, 0.0355, 0.0182), '#15161a', 0.2, 0), add(ball(0.0095, s * 0.0148, 0.0155, -0.004, 0.4, 0.7, 1.15), '#e6b210', 0.4, 0);
  } },
  cactus: { t: 'Tiny cactus', about: 'Pick it up by the pot.', course: 'coyote', make(add) {
    add(cyl(0.0125, 0.019, 0.0095, 20, 0.0165), '#b8643c', 0.8, 0);
    add(cyl(0.0175, 0.0045, 0.0195, 20), '#c4724a', 0.8, 0);
    add(new THREE.CapsuleGeometry(0.0085, 0.032, 6, 14).translate(0, 0.043, 0), '#3f7f4a', 0.75, 0);
    for (const [s, y, u] of [[-1, 0.038, 0.012], [1, 0.045, 0.009]]) {
      add(new THREE.CapsuleGeometry(0.0042, 0.009, 4, 10).rotateZ(90 * D).translate(s * 0.0125, y, 0), '#3f7f4a', 0.75, 0);
      add(new THREE.CapsuleGeometry(0.0042, u, 4, 10).translate(s * 0.0185, y + u * 0.55, 0), '#3f7f4a', 0.75, 0);
    }
    add(ball(0.0052, 0, 0.0685, 0, 1, 0.6, 1), '#e0407c', 0.6, 0);
  } },
  shell: { t: 'Seashell', about: 'Hold it to your ear. You can hear the wind win.', course: 'harbor', make(add) {
    for (let i = 0; i < 9; i++) add(new THREE.CapsuleGeometry(0.0046, 0.026, 4, 10).scale(1, 1, 0.72).translate(0, 0.0165, 0).rotateZ((i - 4) * 13.5 * D).rotateX(-68 * D).translate(0, 0.0055, 0.013), i % 2 ? '#f3d9c4' : '#e6b39a', 0.45, 0);
    add(cyl(0.0075, 0.006, 0.004, 14).translate(0, 0, 0.0135), '#e6b39a', 0.45, 0);
  } },
  nut: { t: 'Hex nut', about: 'It fell off something important.', course: 'quarry', make(add) {
    const s = new THREE.Shape();
    for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos(i * 60 * D) * 0.023, Math.sin(i * 60 * D) * 0.023);
    s.closePath();
    s.holes.push(new THREE.Path().absarc(0, 0, 0.0115, 0, Math.PI * 2, true));
    add(new THREE.ExtrudeGeometry(s, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 20 }).rotateX(-90 * D).translate(0, 0.0015, 0), ...['#9aa0a5', 0.42, 0.85]);
  } },
  tooth: { t: 'Gator tooth', about: 'Brenda will want that back.', course: 'lagoon', make(add) {
    add(new THREE.ConeGeometry(0.0095, 0.042, 16).translate(0, 0.021, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.22, 0, 0, 0)), '#efe6cc', 0.4, 0);
    add(cyl(0.0112, 0.009, 0.0045, 16, 0.0098), '#b59a6a', 0.7, 0);
  } },
  rock: { t: 'Moon rock', about: 'It hums if you put it near a microwave.', course: 'moon', make(add) {
    const g = new THREE.IcosahedronGeometry(0.0195, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.14 * Math.sin(x * 330 + 1) * Math.cos(z * 290) + 0.09 * Math.sin(y * 420 + x * 200); p.setXYZ(i, x * k * 1.12, y * k * 0.8, z * k); }
    g.computeVertexNormals();
    add(g.translate(0, 0.0145, 0), '#a7a6b8', 0.9, 0.05).material.emissive.set('#2c2560');
  } },
  taco: { t: "Tiny's taco", about: 'Half of it is missing.', from: 'tiny', make(add) {
    const shell = new THREE.CylinderGeometry(0.024, 0.024, 0.0022, 26, 1, false, 0, Math.PI).rotateZ(90 * D);
    for (const s of [-1, 1]) add(shell.clone().rotateZ(s * 0.26).translate(s * 0.0068, 0.0005, 0), '#e0ad4e', 0.7, 0);
    add(ball(0.019, 0, 0.0075, 0, 0.36, 0.6, 1), '#6b3d1f', 0.9, 0);
    for (let i = 0; i < 10; i++) add(ball(0.0046, (i % 3 - 1) * 0.0034, 0.0205 - Math.abs(i - 4.5) * 0.0019, -0.017 + i * 0.0038, 1, 0.6, 1), ['#5fa03a', '#d9482f', '#f0d25a', '#5fa03a'][i % 4], 0.8, 0);
  } },
  shoe: { t: "Dusty's horseshoe", about: 'It has not been lucky for him either.', from: 'dusty', make(add) {
    add(new THREE.TorusGeometry(0.0185, 0.0042, 8, 30, Math.PI * 1.55).rotateZ(-140 * D).scale(1, 1.12, 0.6).rotateX(-90 * D).translate(0, 0.0026, 0), '#7f7a74', 0.5, 0.8);
    for (let i = 0; i < 6; i++) { const a = (-140 + 279 * (0.1 + i * 0.16)) * D; add(cyl(0.0013, 0.001, 0.0053, 8).translate(Math.cos(a) * 0.0185, 0, Math.sin(a) * -0.0207), '#2c2a28', 0.6, 0.4); }
  } },
  button: { t: "Nell's button", about: 'Off her good coat. She has others.', from: 'nell', make(add) {
    const s = new THREE.Shape().absarc(0, 0, 0.0225, 0, Math.PI * 2);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.holes.push(new THREE.Path().absarc(x * 0.0055, y * 0.0055, 0.0026, 0, Math.PI * 2, true));
    add(new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 26 }).rotateX(-90 * D).translate(0, 0.001, 0), '#7b2338', 0.3, 0);
    add(new THREE.TorusGeometry(0.0205, 0.0022, 8, 36).rotateX(-90 * D).translate(0, 0.005, 0), '#8f3048', 0.3, 0);
  } },
  dice: { t: "Gator's dice", about: 'He says they are fine. They are not fine.', from: 'gator', make(add) {
    const pip = (n) => stamp(`die${n}`, (x) => { x.fillStyle = '#c3281f'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; for (const [a, b] of { 1: [[64, 64]], 3: [[30, 30], [64, 64], [98, 98]], 6: [[34, 28], [34, 64], [34, 100], [94, 28], [94, 64], [94, 100]] }[n]) { x.beginPath(); x.arc(a, b, 12, 0, 7); x.fill(); } });
    for (const [x, z, a, n] of [[-0.0125, 0.003, 0.35, 6], [0.0125, -0.004, -0.5, 1]]) {
      add(new THREE.BoxGeometry(0.0185, 0.0185, 0.0185).rotateY(a).translate(x, 0.00925, z), '#ffffff', 0.25, 0, pip(3));
      add(new THREE.PlaneGeometry(0.0182, 0.0182).rotateX(-90 * D).rotateY(a).translate(x, 0.0187, z), '#ffffff', 0.25, 0, pip(n));
    }
  } },
  half: { t: 'Half a golf ball', about: 'Merle has the other half.', earn: 'Lose an argument with a lawn mower.', make(add) {
    add(new THREE.SphereGeometry(0.0214, 26, 10, 0, 6.2832, 0, Math.PI / 2), '#f6f5f0', 0.35, 0);
    add(new THREE.TorusGeometry(0.0204, 0.0011, 8, 34).rotateX(-90 * D).translate(0, 0.0006, 0), '#e9d9a8', 0.8, 0);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.004 + (i % 6) * 0.0028; add(new THREE.CircleGeometry(0.0014, 10).rotateX(-90 * D).translate(0, 0.02145, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ((r / 0.0214) * Math.cos(a)).multiply(new THREE.Matrix4().makeRotationX((r / 0.0214) * Math.sin(a)))), '#c9c7bd', 0.6, 0); }
    add(new THREE.BoxGeometry(0.03, 0.0012, 0.0016).rotateY(0.5).rotateZ(-0.5).translate(0.006, 0.0165, 0.004), '#5f7f34', 0.9, 0);
  } },
  brick: { t: 'A brick', about: 'Off the clubhouse. They said you could have one.', earn: 'Save the muni.', has: (g, C) => C.muni.ch > 5, make(add) {
    add(new THREE.BoxGeometry(0.052, 0.017, 0.025).translate(0, 0.0085, 0), '#a8472e', 0.9, 0);
    add(new THREE.PlaneGeometry(0.046, 0.0195).rotateX(-90 * D).translate(0, 0.0173, 0), '#ffffff', 0.9, 0, stamp('brick', (x) => { x.fillStyle = '#a8472e'; x.fillRect(0, 0, 128, 128); x.save(); x.scale(1, 2.2); word(x, 'MUNI', 38, 30, '#f0dcc0'); x.restore(); }));
  } },
  gold: { t: "Champion's coin", about: 'Win the City Open and they strike you one.', earn: 'Win the City Open.', has: (g) => (g.titles || 0) > 0, make: coin('gold', GOLD, '#d9a92f', (x) => { ring(x, 56, 6, '#a87a16'); word(x, 'CITY', 24, 46, '#8a6210'); word(x, 'OPEN', 32, 78, '#8a6210'); }) },
  one: { t: 'The One', about: 'For the day you only needed one.', earn: 'Make a hole in one.', has: (g, C) => C.tot.h[0] > 0, make(add) {
    add(cyl(0.021, 0.006, 0.003, 30), '#17181b', 0.25, 0.3);
    add(new THREE.TorusGeometry(0.0205, 0.0016, 8, 40).rotateX(-90 * D).translate(0, 0.006, 0), ...GOLD);
    for (const g of [new THREE.BoxGeometry(0.0062, 0.036, 0.0062).translate(0, 0.024, 0), new THREE.BoxGeometry(0.0062, 0.0125, 0.0062).rotateZ(-0.85).translate(-0.0045, 0.0385, 0), new THREE.BoxGeometry(0.0185, 0.0042, 0.0075).translate(0, 0.0082, 0)]) add(g, ...GOLD);
  } },
};
const FREE = ['penny', 'tee'], WINS = 2;
// what the regulars put down
export const THEIRS = { duck: 'cap', tiny: 'taco', pak: 'quarter', dusty: 'shoe', rattler: 'cactus', lupe: 'penny', skip: 'shell', renfro: 'quarter', nell: 'button', boomer: 'nut', walt: 'gnome', gwen: 'nut', gator: 'dice', maxie: 'hula', finch: 'penny', zip: 'eye', reyes: 'rock', kess: 'rock' };

// one marker, ready to stand on something. env: what shiny things reflect
export function build(id, env) {
  const q = MARKERS[id] || MARKERS.penny, g = new THREE.Group(), hip = new THREE.Group();
  hip.position.y = 0.028;
  g.add(hip);
  const add = (geo, color, rough, metal, map = null) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map, envMap: env, envMapIntensity: metal > 0.4 ? 1 : 0.5 }));
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  q.make(add, { add: (m) => { m.position.y = -hip.position.y; hip.add(m); } });
  g.userData = { id, hip: hip.children.length ? hip : null, eye: g.children.find((m) => m.userData.roll), a: 0, v: 0, spin: 0 };
  // the flat ones are a touch bigger than life, or you would never see them from up there
  g.scale.setScalar(1.35);
  g.dispose = () => g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
  return g;
}
// springs. near: something is rolling past, 0 to 1
export function jiggle(g, dt, near = 0) {
  const u = g.userData;
  if (!u.hip && !u.eye) return;
  dt = Math.min(dt, 0.05);
  u.v += (-160 * u.a - 1.6 * u.v) * dt + near * 26 * dt * Math.sin(performance.now() * 0.02);
  u.a = clamp(u.a + u.v * dt, -0.42, 0.42);
  if (u.hip) u.hip.rotation.set(u.a * 0.35, u.a * 1.4, u.a);
  if (u.eye) u.eye.rotation.y += (u.v * 0.4 + near * 5) * dt;
}

// where it goes: beside the ball, one putter head off the line
export function beside(c, ball) {
  const p = c.pin, dx = p.x - ball.x, dz = p.z - ball.z, d = Math.hypot(dx, dz) || 1, x = ball.x - (dx / d) * 0.03 + (dz / d) * 0.12, z = ball.z - (dz / d) * 0.03 - (dx / d) * 0.12;
  return { x, z, y: c.heightAt(x, z), a: Math.atan2(-dx, -dz) };
}
export const put = (g, q) => { g.position.set(q.x, q.y, q.z); g.rotation.y = q.a; };

export const Marking = {
  ownsMarker(id) {
    const q = MARKERS[id], g = this.career.g, L = g.locals || {};
    if (!q || !g) return false;
    return FREE.includes(id) || (g.markers || []).includes(id) || (!!q.course && ((this.career.tot.c || {})[q.course] || 0) > 0) || (!!q.from && !!L[q.from] && L[q.from].w >= WINS) || (!!q.has && q.has(g, this.career));
  },
  markerOf() {
    const g = this.career.g, k = g && g.marker;
    return k && this.ownsMarker(k) ? k : 'penny';
  },
  // anything that became yours since last time, whichever way it happened
  freshMarkers() {
    const g = this.career.g, now = Object.keys(MARKERS).filter((k) => this.ownsMarker(k)), had = g.markersSeen;
    g.markersSeen = now;
    return had ? now.filter((k) => !had.includes(k)) : [];
  },
  // down when your ball stops on the green, up when you leave the hole
  markStep(dt) {
    const r = this.round, b = this.ball, st = this.state, on = !!r && !!b && this.teed && this.strokes > 0 && ['walk', 'drive', 'aim', 'back', 'down', 'fly', 'done', 'bag'].includes(st), c = this.course;
    let g = this.mk;
    if (!on) {
      if (g) g.visible = false;
      this.mkAt = null;
      return;
    }
    const still = ['walk', 'drive', 'aim', 'bag'].includes(st);
    if (still) {
      const key = `${b.x.toFixed(2)},${b.z.toFixed(2)}`;
      if (this.mkAt !== key) {
        this.mkAt = key;
        const green = c.surfaceAt(b.x, b.z) === S.GREEN, id = this.markerOf();
        if (green && (!g || g.userData.id !== id || g.parent !== this.world.scene)) {
          if (g) g.removeFromParent(), g.dispose();
          this.world.scene.add((g = this.mk = build(id, this.world.env)));
        }
        const seen = green && !(this.mind && this.mind.manual && this.mind.up !== key); // among people you put it down yourself
        if (g) g.visible = seen;
        if (seen) {
          put(g, beside(c, b));
          g.userData.v = 5;
        }
      }
    }
    if (!g || !g.visible) return;
    const s = this.sim, d = !still && s ? Math.hypot(s.x - g.position.x, s.z - g.position.z) : 9;
    jiggle(g, dt, clamp(1 - d / 1.4, 0, 1));
  },
};
