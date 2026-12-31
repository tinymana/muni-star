// The things golfers do before and after they hit it. Lining up with the club across the thighs, holding the putter up to one eye,
// the fist pump, the slump. None of it changes the shot: touch the pad and your golfer gets on with it.
// Model space: the golfer faces +Z, the ball is out in front, and +X points at the target. k is how far into the pose, 0 to 1.
import * as THREE from 'three';
import { CLUBS } from './physics.js';
import { clamp, lerp, smoothstep } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sin = Math.sin;
const env = (u, a = 0.16, b = 0.84) => smoothstep(0, a, u) * (1 - smoothstep(b, 1, u));
const mix = (m, s, at, k) => m.hang(s, 3, 15, 8.5).lerp(at, k);
// everything a pose does not mention: standing easy
const stand = (m, o) => m.relaxed({ px: 0, py: 0.988, pz: 0, pyaw: 0, pbend: 1.5, cyaw: 0, cbend: 3, cside: 0, footL: { x: 0.12, z: 0.02, yaw: 14 }, footR: { x: -0.12, z: -0.02, yaw: -14 }, look: V(0, 1.5, 8), curl: 0.3, ...o });
const mid = (m, s) => V().addVectors(m.T[`middle_01_${s}`].p, m.T[`index_01_${s}`].p).multiplyScalar(0.5);
// the club lies through both hands, head toward the target
const across = (m, k, back = 0.1) => {
  const r = mid(m, 'r'), d = mid(m, 'l').sub(r).normalize();
  m.prop = { at: r.addScaledVector(d, back), dir: d, face: V(0, 0, 1) };
};
const inHand = (m) => (m.prop = { at: m.clubAt(V()), dir: m.clubDir.clone(), face: m.clubFace.clone() });
const propped = (m, at, dir, face = V(1, 0, 0)) => (m.prop = { at, dir: dir.normalize(), face });
const TOTE = [-0.1, -0.52, 0.85];

// secs: how long. turn: degrees round from the ball toward the target. go(golfer, u 0..1, seconds in)
export const MOVES = {
  // ---------- over a full swing ----------
  waggle: { t: 'The Waggle', slot: 'swing', secs: 2.1, about: 'Shake it loose.', go(m, u, t) {
    m.swing('back', 0.035 + 0.055 * (0.5 - 0.5 * Math.cos(t * 9)) * env(u, 0.1, 0.9));
    inHand(m);
  } },
  thighs: { t: 'The Thigh Line', slot: 'swing', secs: 3.4, about: 'Club across the thighs. Are you aimed? Nobody knows.', go(m, u) {
    const k = env(u), look = smoothstep(0.3, 0.42, u) * (1 - smoothstep(0.52, 0.6, u)) + smoothstep(0.68, 0.76, u) * (1 - smoothstep(0.84, 0.92, u));
    stand(m, { pbend: lerp(1.5, 13, k), cbend: lerp(3, 31, k), pz: -0.06 * k, hands: (s) => mix(m, s, V(s === 'l' ? 0.24 : -0.24, 0.79, 0.235), k), thumbs: [-1, 0.1, 0.1], curl: lerp(0.3, 0.86, k), pole: [0.7, -0.2, -0.6], look: V(lerp(0.05, 9, look), lerp(0.1, 1.1, look), lerp(1.1, 0.6, look)) });
    across(m, k);
  } },
  shoulders: { t: 'The Cross Check', slot: 'swing', secs: 3.6, about: 'Arms crossed, club on the chest, turn. Coach insists.', go(m, u, t) {
    const k = env(u), a = sin(t * 2.5) * 34 * k;
    stand(m, { pbend: 6 * k, cbend: lerp(3, 14, k), pyaw: a * 0.35, cyaw: a, hands: (s) => mix(m, s, V(s === 'l' ? -0.14 : 0.14, -0.03, s === 'l' ? 0.2 : 0.25).applyQuaternion(m.qChest).add(V().addVectors(m.T.upperarm_l.p, m.T.upperarm_r.p).multiplyScalar(0.5)), k), thumbs: [0, 1, 0.2], curl: 0.7 * k, pole: [0.6, -0.6, 0.5], look: V(0.4, 0.2, 2) });
    const c = V().addVectors(m.T.upperarm_l.p, m.T.upperarm_r.p).multiplyScalar(0.5);
    propped(m, V(-0.36, 0.02, 0.16).applyQuaternion(m.qChest).add(c), V(1, 0, 0).applyQuaternion(m.qChest), V(0, 0, 1));
  } },
  point: { t: 'The Called Shot', slot: 'swing', secs: 2.8, turn: 82, about: 'Tell everybody where it is going.', go(m, u, t) {
    const k = env(u, 0.22, 0.82);
    stand(m, { cyaw: 12 * k, cside: -2 * k, hands: (s) => (s === 'r' ? mix(m, 'r', V(-0.16, 1.36 + 0.012 * sin(t * 3), 0.5), k) : mix(m, 'l', V(0.26, 0.99, -0.03), k)), club: [0.02 * k, lerp(-0.52, 0.16, k), 1], curl: 0.45, pole: [0.6, -0.5, -0.8], look: V(0, 1.7, 9) });
    inHand(m);
  } },
  stretch: { t: 'The Loosener', slot: 'swing', secs: 3.8, about: 'Something in there just popped.', go(m, u, t) {
    const k = env(u), a = sin(t * 1.9) * 17 * k;
    stand(m, { pside: a * 0.3, cside: a, px: -a * 0.0022, cbend: lerp(3, -2, k), hands: (s) => mix(m, s, V(s === 'l' ? 0.33 : -0.33, 0.42, 0.02).applyQuaternion(m.qChest).add(V().addVectors(m.T.upperarm_l.p, m.T.upperarm_r.p).multiplyScalar(0.5)), k), thumbs: [-1, 0, 0.1], curl: 0.86 * k, pole: [1, 0.1, -0.3], look: V(0, 1.6, 8) });
    across(m, k);
  } },
  hitch: { t: 'The Hitch', slot: 'swing', secs: 2.6, about: 'The belt is doing its best.', go(m, u, t) {
    const k = env(u), up = Math.max(0, sin(t * 7.4)) * k, w = sin(t * 7.4);
    stand(m, { px: 0.022 * w * k, pside: 5 * w * k, cside: -4 * w * k, py: 0.982 + 0.012 * up, footL: { x: 0.17, z: 0.02, yaw: 20 }, footR: { x: -0.17, z: -0.02, yaw: -20 }, hands: (s) => mix(m, s, V(s === 'l' ? 0.175 : -0.175, 0.965 + 0.045 * up, 0.115), k), thumbs: [-0.5, 0.2, 0.9], curl: 0.75 * k, pole: [1, -0.05, -0.35], look: V(1.5, 0.9, 6) });
    propped(m, V(-0.37, 0.86, 0.16), V(-0.06, -1, 0.2));
  } },
  // ---------- over a putt ----------
  reline: { t: 'One More Look', slot: 'putt', secs: 3.6, about: 'Down, turn the ball, up. Down again.', step: 0.3, go(m, u) {
    const k = env(u, 0.18, 0.82) * (1 - 0.34 * smoothstep(0.42, 0.5, u) * (1 - smoothstep(0.5, 0.6, u)));
    m.kneel(k, 0.35 + 0.2 * sin(u * 26), 0.012 * sin(u * 40), 0.02);
    propped(m, V(0.3, lerp(0.86, 0.5, k), lerp(0.1, 0.12, k)), V(0.22, -1, 0.1));
  } },
  plumb: { t: 'The Plumb Bob', slot: 'putt', secs: 3.8, turn: 84, about: 'Hold the putter up, shut one eye, learn nothing.', go(m, u, t) {
    const k = env(u), w = sin(t * 1.7) * 0.012;
    stand(m, { cside: 3 * k, cbend: 5, footL: { x: 0.17, z: 0.02, yaw: 12 }, footR: { x: -0.17, z: 0, yaw: -12 }, hands: (s) => (s === 'r' ? mix(m, 'r', V(-0.03 + w, 1.53, 0.45), k) : mix(m, 'l', V(0.27, 0.99, -0.02), k)), club: [w * 2.4, lerp(-0.52, -1, k), lerp(0.85, 0.02, k)], curl: 0.4, pole: [0.8, -0.7, -0.1], look: V(-0.05, 1.32, 6) });
    inHand(m);
  } },
  fingers: { t: 'The Finger Read', slot: 'putt', secs: 3.4, turn: 84, about: 'Two fingers of break. Maybe three.', go(m, u, t) {
    const k = env(u), w = Math.round(sin(t * 2) * 1.4) * 0.018;
    m.toting = 1;
    stand(m, { px: 0.012 * sin(t * 2.4) * k, footL: { x: 0.2, z: 0.02, yaw: 10 }, footR: { x: -0.2, z: 0, yaw: -10 }, hands: (s) => (s === 'l' ? mix(m, 'l', V(0.03 + w, 1.5, 0.46), k) : m.hang('r', 3, 15, 8.5)), thumbs: k > 0.4 ? [-0.9, 0.35, 0] : null, curl: lerp(0.3, 0.02, k), pole: [0.8, -0.7, -0.1], look: V(0.02, 1.36, 6) });
    m.toting = 0;
    inHand(m);
  } },
  stare: { t: 'The Full Stare', slot: 'putt', secs: 4, turn: 86, about: 'All the way down, hands on the brim. The green will blink first.', go(m, u) {
    const k = env(u, 0.18, 0.8);
    stand(m, { py: lerp(0.988, 0.43, k), pz: -0.17 * k, pbend: lerp(1.5, 30, k), cbend: lerp(3, 38, k), footL: { x: 0.17, z: 0.1 * k, yaw: 18, pitch: 0 }, footR: { x: -0.17, z: -0.02, yaw: -18, pitch: 26 * k }, hands: (s) => mix(m, s, V(s === 'l' ? 0.115 : -0.115, 0.045, 0.13).applyQuaternion(m.T.head.q).add(m.T.head.p), k), thumbs: [-0.3, -0.9, 0.2], curl: 0.16, pole: [0.75, -0.75, 0.25], look: V(0, 0.55, 7) });
    propped(m, V(-0.42, 0.03, -0.1), V(0, -0.004, 1));
  } },
  // ---------- it went in ----------
  pump: { t: 'The Pump', slot: 'make', secs: 2.2, about: 'A classic.', go(m, u, t) {
    const k = env(u, 0.12, 0.8), p = Math.pow(0.5 - 0.5 * Math.cos(clamp(t - 0.25, 0, 1.4) * 9), 1.4);
    m.toting = 1;
    stand(m, { py: 0.988 - 0.035 * p * k, cbend: lerp(3, 13, k) - 5 * p, cyaw: -12 * k + 18 * p * k, footL: { x: 0.17, z: 0.12 * k, yaw: 14 }, footR: { x: -0.15, z: -0.08 * k, yaw: -20 }, hands: (s) => (s === 'l' ? mix(m, 'l', V(0.25, lerp(0.94, 1.38, p), lerp(0.2, 0.34, p)), k) : mix(m, 'r', V(-0.36, 0.9, 0.02), k)), thumbs: k > 0.4 ? [-0.2, 0.6, -0.7] : null, curl: 1 * k, pole: [0.5, -0.7, -0.8], look: V(1.5, 1.35, 7) });
    m.toting = 0;
    inHand(m);
  } },
  tip: { t: 'Tip the Cap', slot: 'make', secs: 2.6, about: 'Thank you. Thank you very much.', go(m, u, t) {
    const k = env(u, 0.24, 0.76), n = smoothstep(0.32, 0.45, u) * (1 - smoothstep(0.55, 0.7, u));
    m.toting = 1;
    stand(m, { cbend: lerp(3, 9, n), hands: (s) => (s === 'l' ? mix(m, 'l', V(0.045, 0.105, 0.165).applyQuaternion(m.T.head.q).add(m.T.head.p), k) : m.hang('r', 3, 15, 8.5)), thumbs: k > 0.5 ? [-0.6, -0.7, 0] : null, curl: 0.5, pole: [0.8, -0.6, 0.1], look: V(1.2, lerp(1.5, 0.4, n), 6) });
    m.toting = 0;
    inHand(m);
  } },
  raise: { t: 'Put It Up', slot: 'make', secs: 2.8, about: 'Up go the putter and the whole gallery, if there is one.', go(m, u) {
    const k = env(u, 0.2, 0.84);
    stand(m, { cbend: lerp(3, -7, k), cside: 6 * k, cyaw: 8 * k, hands: (s) => (s === 'r' ? mix(m, 'r', V(-0.3, 1.84, 0.14), k) : mix(m, 'l', V(0.42, 1.0, 0.1), k)), club: [lerp(-0.1, -0.16, k), lerp(-0.52, 1, k), lerp(0.85, 0.28, k)], curl: 0.8 * k, pole: [0.6, -0.4, -0.4], look: V(1.2, 1.9, 7) });
    inHand(m);
  } },
  bow: { t: 'The Bow', slot: 'make', secs: 2.8, about: 'They did not ask for one.', go(m, u) {
    const k = env(u, 0.3, 0.72);
    stand(m, { pbend: lerp(1.5, 34, k), cbend: lerp(3, 62, k), pz: -0.12 * k, footL: { x: 0.1, z: 0.12 * k, yaw: 12 }, footR: { x: -0.12, z: -0.1 * k, yaw: -20 }, hands: (s) => (s === 'l' ? mix(m, 'l', V(-0.07, 0.98, 0.34), k) : mix(m, 'r', V(-0.52, 1.02, -0.02), k)), club: [lerp(-0.1, -0.8, k), lerp(-0.52, 0.1, k), lerp(0.85, 0.1, k)], thumbs: [-0.2, 0.9, 0.3], curl: 0.3, look: V(0, lerp(1.5, 0, k), lerp(8, 1.6, k)) });
    inHand(m);
  } },
  sword: { t: 'The Sword', slot: 'make', secs: 3.6, about: 'Three cuts, a wipe, and back in the belt.', go(m, u, t) {
    const k = env(u, 0.12, 0.92), cut = 1 - smoothstep(0.6, 0.72, u), a = t * 8.2, c = V(0.95 * sin(a), 0.55 * Math.cos(a) + 0.25, 0.75), sh = V(0.55, -0.5, -0.62), h = V(-0.12 + 0.26 * sin(a - 0.5), 1.2 + 0.18 * Math.cos(a), 0.44), hs = V(0.13, 0.99, 0.2);
    c.normalize().lerp(sh.normalize(), 1 - cut).normalize();
    stand(m, { cyaw: (14 * sin(a - 0.5) * cut + 22 * (1 - cut)) * k, pyaw: 5 * sin(a) * cut * k, footL: { x: 0.18, z: 0.2 * k, yaw: 8 }, footR: { x: -0.16, z: -0.14 * k, yaw: -40 * k }, py: 0.988 - 0.045 * k, hands: (s) => (s === 'r' ? mix(m, 'r', h.lerp(hs, 1 - cut), k) : mix(m, 'l', V(0.4, lerp(1.0, 1.25, cut), -0.2), k)), club: [c.x, c.y, c.z], face: [0, 1, 0], curl: 0.35, look: V(0.5, 1.3, 5) });
    inHand(m);
  } },
  mic: { t: 'The Drop', slot: 'make', secs: 2.8, about: 'Arm out. Let go. Walk away.', go(m, u, t) {
    const k = env(u, 0.2, 0.86), open = t > 1.15, f = Math.max(0, t - 1.15);
    stand(m, { cyaw: -10 * k, hands: (s) => (s === 'r' ? mix(m, 'r', V(-0.62, 1.3, 0.26), k) : m.hang('l', 3, 15, 8.5)), ...(open ? {} : { club: [lerp(-0.1, -0.02, k), lerp(-0.52, -1, k), lerp(0.85, 0.05, k)] }), curl: open ? 0.02 : 0.4, thumbs: open ? [-0.2, 0.2, 0.95] : null, look: V(open ? 4 : -1, 1.6, 5) });
    if (!open) m.dropAt = inHand(m).at.clone();
    else {
      // it lands on its head, thinks about it, and goes over
      const at = (m.dropAt || V(-0.6, 1.2, 0.3)).clone(), L = m.L, y = Math.max(L + 0.02, at.y - 4.9 * f * f), over = smoothstep(0, 1, (f - 0.42) / 0.42), a = over * 1.52, foot = V(at.x, y - L, at.z), up = V(-sin(a), Math.cos(a), 0.12 * a);
      up.normalize();
      propped(m, foot.addScaledVector(up, L), up.clone().negate());
    }
  } },
  twostep: { t: 'The Two-Step', slot: 'make', secs: 3.8, about: 'All hips. Very little rhythm.', go(m, u, t) {
    const k = env(u, 0.1, 0.9), b = t * 6.6, w = sin(b), d = Math.abs(Math.cos(b));
    stand(m, { px: 0.055 * w * k, py: 0.988 - 0.03 * k - 0.02 * d * k, pside: 9 * w * k, pyaw: 10 * w * k, cside: -8 * w * k, cyaw: -12 * w * k, footL: { x: 0.14, z: 0.02, y: 0.05 * Math.max(0, -w) * k, yaw: 16 }, footR: { x: -0.14, z: 0, y: 0.05 * Math.max(0, w) * k, yaw: -16 }, hands: (s) => mix(m, s, V((s === 'l' ? 0.3 : -0.3) + 0.03 * w, 1.1 + 0.1 * (s === 'l' ? w : -w), 0.26), k), club: [-0.35, 0.3, 0.8], curl: 0.9 * k, thumbs: null, look: V(1.4 * w, 1.5, 6) });
    inHand(m);
  } },
  robot: { t: 'The Robot', slot: 'make', secs: 4, about: 'Does. Not. Compute.', go(m, u, t) {
    // it only ever moves on the beat
    const k = env(u, 0.08, 0.94), n = t / 0.42, i = Math.floor(n), f = smoothstep(0, 0.35, n - i), P = [[0, 1, 0], [22, 0, 1], [22, 1, 1], [-20, 1, 0], [-20, 0, 0], [0, 0, 1], [10, 1, 1], [0, 1, 0]], A = P[i % 8], B = P[(i + 1) % 8], q = (j) => lerp(A[j], B[j], f) * k;
    stand(m, { cyaw: q(0), cbend: 1, hands: (s) => { const h = q(s === 'l' ? 1 : 2), sg = s === 'l' ? 1 : -1; return mix(m, s, V(sg * 0.27, lerp(0.86, 1.3, h), lerp(0.36, 0.3, h)), k); }, club: [0, lerp(-0.4, 0.9, q(2)), 0.6], thumbs: [-0.1, 1, 0.1], curl: 0.1, look: V(-q(0) * 0.12, 1.5, 6) });
    inHand(m);
  } },
  moonwalk: { t: 'The Moonwalk', slot: 'make', secs: 3.6, slide: -1.7, about: 'Backwards. Obviously.', go(m, u, t) {
    const k = env(u, 0.08, 0.92), p = (t * 1.35) % 1, foot = (q) => { const s = q % 1, down = s < 0.5; return down ? { z: lerp(0.16, -0.2, s * 2), pitch: 0, y: 0 } : { z: lerp(-0.2, 0.16, s * 2 - 1), pitch: 44 * sin((s * 2 - 1) * Math.PI), y: 0 }; }, L = foot(p), R = foot(p + 0.5);
    m.toting = 1;
    stand(m, { py: 0.965, cbend: 9 * k, footL: { x: 0.09, z: L.z * k, yaw: 6, pitch: L.pitch * k }, footR: { x: -0.09, z: R.z * k, yaw: -6, pitch: R.pitch * k }, hands: (s) => m.hang(s, 6 + 14 * sin(p * 6.28 + (s === 'l' ? 0 : 3.14)) * k, 30, 9), look: V(0, lerp(1.5, 0.9, k), 5) });
    m.toting = 0;
    inHand(m);
  } },
  // ---------- it did not ----------
  slump: { t: 'The Slump', slot: 'miss', secs: 2.8, about: 'Gravity gets everybody.', go(m, u, t) {
    const k = env(u, 0.22, 0.85);
    m.toting = 1;
    stand(m, { py: 0.988 - 0.022 * k, pbend: lerp(1.5, 7, k), cbend: lerp(3, 30, k), hands: (s) => m.hang(s, lerp(3, 16, k), lerp(15, 4, k), 6), look: V(0.5 * sin(t * 3.4) * k, lerp(1.5, -0.4, k), lerp(8, 1.2, k)) });
    m.toting = 0;
    inHand(m);
  } },
  hips: { t: 'The Look Around', slot: 'miss', secs: 3.2, about: 'Did anybody else see that? Nobody move.', go(m, u, t) {
    const k = env(u), w = sin(t * 2.6);
    stand(m, { px: 0.03 * k, pside: 4 * k, footL: { x: 0.17, z: 0.05, yaw: 24 }, footR: { x: -0.15, z: -0.02, yaw: -20 }, hands: (s) => mix(m, s, V(s === 'l' ? 0.225 : -0.225, 1.0, -0.005), k), thumbs: [-0.1, 0.1, -1], curl: 0.35, pole: [1, -0.1, -0.5], look: V(5 * w, lerp(1.5, 1.3, k), 5) });
    propped(m, V(-0.36, 0.87, 0.17), V(-0.05, -1, 0.22));
  } },
  sky: { t: 'Why Me', slot: 'miss', secs: 3, about: 'Taking it up with management.', go(m, u, t) {
    const k = env(u, 0.2, 0.84);
    stand(m, { cbend: lerp(3, -9, k), hands: (s) => mix(m, s, V(s === 'l' ? 0.52 : -0.52, 1.24 + 0.02 * sin(t * 5), 0.24), k), club: [lerp(-0.1, -0.55, k), lerp(-0.52, -0.75, k), lerp(0.85, 0.3, k)], thumbs: k > 0.4 ? [0.6, 0.3, -0.6] : null, curl: lerp(0.3, 0.06, k), pole: [0.4, -1, -0.4], look: V(0, lerp(1.5, 9, k), lerp(8, 5, k)) });
    inHand(m);
  } },
  knees: { t: 'The Knees', slot: 'miss', secs: 4, about: 'Give them a minute.', go(m, u, t) {
    const k = env(u, 0.18, 0.86);
    stand(m, { py: lerp(0.988, 0.5, k), pz: 0.06 * k, pbend: lerp(1.5, 8, k), cbend: lerp(3, 34, k) + 2 * sin(t * 4) * k, footL: { x: 0.13, z: -0.36 * k, y: 0, yaw: 6, pitch: 62 * k }, footR: { x: -0.13, z: -0.36 * k, y: 0, yaw: -6, pitch: 62 * k }, hands: (s) => mix(m, s, V(s === 'l' ? 0.075 : -0.075, 0.03, 0.125).applyQuaternion(m.T.head.q).add(m.T.head.p), k), thumbs: [0.3, 0.9, -0.2], curl: 0.1, pole: [0.6, -0.9, 0.1], look: V(0, lerp(1.5, -0.6, k), lerp(8, 1, k)) });
    propped(m, V(-0.42, 0.03, 0.05), V(0.1, -0.004, 1));
  } },
  snap: { t: 'Over the Knee', slot: 'miss', secs: 3.4, about: 'They do not make them like that any more. It holds.', go(m, u, t) {
    const k = env(u, 0.12, 0.88), b = 0.5 + 0.5 * Math.cos(t * 4.6), lift = smoothstep(0.1, 0.2, u) * (1 - smoothstep(0.74, 0.86, u)), y = lerp(0.93, 1.5, b);
    stand(m, { py: 0.975, pbend: 6 * k, cbend: lerp(3, lerp(26, 2, b), k), footL: { x: 0.12, z: 0, yaw: 14 }, footR: { x: -0.1, z: 0.26 * lift, y: 0.36 * lift, yaw: -8, pitch: 18 * lift }, hands: (s) => mix(m, s, V((s === 'l' ? 0.3 : -0.3) - 0.03, y, lerp(0.34, 0.26, b)), k), thumbs: [-1, 0, 0.1], curl: 0.86 * k, pole: [0.9, -0.3, -0.5], look: V(0, lerp(0.5, 1.4, b), 1.6) });
    across(m, k);
  } },
  cane: { t: 'The Wait', slot: 'miss', secs: 3.8, about: 'Lean on it. Cross the ankles. Act natural.', go(m, u, t) {
    const k = env(u, 0.2, 0.86);
    stand(m, { px: -0.05 * k, pside: -5 * k, cside: 7 * k, cbend: 5, footL: { x: lerp(0.12, -0.2, k), z: 0.13 * k, yaw: -6 * k, pitch: 46 * k }, footR: { x: -0.09, z: 0, yaw: -12 }, hands: (s) => (s === 'r' ? mix(m, 'r', V(-0.36, 0.95, 0.12), k) : mix(m, 'l', V(0.2, 1.0, 0.0), k)), thumbs: [-0.3, 0.3, 0.9], curl: 0.45, pole: [0.9, -0.2, -0.6], look: V(3 * sin(t * 0.9), 1.5, 6) });
    const h = mid(m, 'r');
    propped(m, h.clone().add(V(0, -0.09, 0)), V(-0.34 - h.x, -h.y, 0.24 - h.z));
  } },
  // ---------- the ones that come with the faces. Nobody owns these ----------
  laugh: { t: 'Laughing', slot: 'face', secs: 3.4, go(m, u, t) {
    // both hands on the end of the club, holding on to it
    const k = env(u, 0.14, 0.86), ha = Math.abs(sin(t * 10.5)) * k * (0.55 + 0.45 * sin(t * 1.9)), back = smoothstep(0.5, 0.62, u) * (1 - smoothstep(0.72, 0.84, u));
    stand(m, { py: 0.988 - 0.02 * k - 0.012 * ha, pz: -0.05 * k, pbend: lerp(1.5, 8, k), cbend: lerp(3, lerp(30, -4, back), k) + 6 * ha, cside: 3 * sin(t * 2.3) * k, footL: { x: 0.17, z: 0, yaw: 20 }, footR: { x: -0.17, z: 0, yaw: -20 }, hands: (s) => mix(m, s, V(s === 'l' ? 0.035 : -0.035, 0.93 + 0.01 * ha, s === 'l' ? 0.37 : 0.33), k), thumbs: [-0.8, 0.1, 0.5], curl: 0.5, pole: [0.9, -0.3, -0.5], look: V(0.6 * sin(t * 2.1) * k, lerp(1.5, lerp(0.5, 3.4, back), k), lerp(8, 2.6, k)) });
    const h = mid(m, 'r').lerp(mid(m, 'l'), 0.5);
    propped(m, h.clone().add(V(0, -0.06, 0)), V(-h.x, -h.y, 0.4 - h.z));
  } },
  gasp: { t: 'Shocked', slot: 'face', secs: 3, go(m, u, t) {
    // hands on the head, and the club can lie where it fell
    const k = env(u, 0.13, 0.84);
    stand(m, { py: 0.988 - 0.015 * k, cbend: lerp(3, -5, k), cyaw: 6 * sin(t * 1.7) * k, footL: { x: 0.16, z: 0.03, yaw: 18 }, footR: { x: -0.16, z: -0.03, yaw: -18 }, hands: (s) => mix(m, s, V(s === 'l' ? 0.098 : -0.098, 0.118, 0.045).applyQuaternion(m.T.head.q).add(m.T.head.p), k), thumbs: k > 0.4 ? [0.1, -0.5, -0.8] : null, curl: 0.12, pole: [1, -0.25, 0.2], look: V(1.4 * sin(t * 1.7) * k, 1.5, 6) });
    propped(m, V(-0.42, 0.03, 0.02), V(0.12, -0.004, 1));
  } },
  quack: { t: 'Duck', slot: 'face', secs: 3.2, go(m, u, t) {
    // thumbs in the armpits, and flap
    const k = env(u, 0.12, 0.88), f = 0.5 - 0.5 * Math.cos(t * 15), w = sin(t * 7.5);
    stand(m, { px: 0.05 * w * k, py: 0.988 - 0.09 * k, pside: 7 * w * k, pbend: lerp(1.5, 9, k), cbend: lerp(3, 13, k), cside: -5 * w * k, footL: { x: 0.15, z: 0.02, y: 0.045 * Math.max(0, -w) * k, yaw: 30 }, footR: { x: -0.15, z: 0.02, y: 0.045 * Math.max(0, w) * k, yaw: -30 }, hands: (s) => mix(m, s, V(s === 'l' ? -0.035 : 0.035, -0.12, 0.115).applyQuaternion(m.qChest).add(m.T[`upperarm_${s}`].p), k), thumbs: [-0.6, 0.6, 0.4], curl: 0.85, pole: [1, lerp(-0.9, 0.55, f), -0.15], look: V(0.8 * w * k, 1.35, 4) });
    propped(m, V(-0.44, 0.03, -0.02), V(0.1, -0.004, 1));
  } },
};
export const SLOTS = { swing: 'Before you swing', putt: 'Before you putt', make: 'When it drops', miss: 'When it does not' };

// one frame of a move. Leaves the club where the pose wants it in golfer.prop
export function pose(m, id, t) {
  const q = MOVES[id], u = clamp(t / q.secs, 0, 1);
  m.prop = null;
  q.go(m, u, t);
  return u < 1;
}
// how far round, forward and back the whole golfer goes with it: radians, metres
export function drift(id, t) {
  const q = MOVES[id], u = clamp(t / q.secs, 0, 1), k = env(u, 0.14, 0.88);
  return { yaw: ((q.turn || 0) * Math.PI * k) / 180, z: (q.step || 0) * k + (q.slide || 0) * smoothstep(0.05, 0.95, u) };
}
// put a club where the pose left it. side: 1, or -1 for a left-hander
export function hold(m, g) {
  const p = m.prop;
  if (!p) return false;
  const L = V(m.side, 1, 1), up = p.dir.clone().negate().multiply(L), fx = p.face.clone().multiply(L);
  fx.addScaledVector(up, -fx.dot(up));
  if (fx.lengthSq() < 1e-4) fx.set(1, 0, 0).addScaledVector(up, -up.x);
  fx.normalize();
  m.root.updateMatrixWorld(true);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fx, up, V().crossVectors(fx, up))).premultiply(m.root.quaternion);
  g.position.copy(p.at).multiply(L).applyMatrix4(m.root.matrixWorld);
  return true;
}
// what everybody else does
export const SIG = { duck: 'sky', tiny: 'hitch', pak: 'tip', dusty: 'stare', rattler: 'sword', lupe: 'raise', skip: 'cane', renfro: 'shoulders', nell: 'bow', boomer: 'snap', walt: 'hips', gwen: 'plumb', gator: 'knees', maxie: 'twostep', finch: 'fingers', zip: 'moonwalk', reyes: 'point', kess: 'mic' };
// and for everybody else out there
export const parts = { stand, mix, inHand };
export const Actor = {
  // a regular has one thing they always do. For anything else there is throwing your arms up
  feel(who, slot) {
    const id = SIG[who];
    if (id && MOVES[id].slot === slot) this.do(id);
    else if (slot === 'make') this.joy = 1.9;
  },
  do(id) {
    if (!this.live || !Object.hasOwn(MOVES, id) || this.mode !== 'stand') return;
    this.actQ = { id, t: 0 };
    this.joy = this.hi = 0;
    this.grip(MOVES[id].slot === 'swing' ? 0 : CLUBS.length - 1);
    this.man.fade(0.3);
  },
  doing(dt) {
    const q = this.actQ, m = this.man;
    if (this.mode !== 'stand' || this.vel > 0.1 || (q.t += dt) >= MOVES[q.id].secs) {
      this.actQ = null;
      m.fade(0.3);
      this.stand();
      return false;
    }
    pose(m, q.id, q.t);
    const d = drift(q.id, q.t), x = this.x + Math.sin(this.yaw) * d.z, z = this.z + Math.cos(this.yaw) * d.z;
    m.root.position.set(x, this.G.course.heightAt(x, z), z);
    m.root.rotation.set(0, this.yaw + d.yaw * m.side, 0);
    this.club.visible = q.t > 0.1;
    hold(m, this.club);
    return true;
  },
};
