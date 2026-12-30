// How a hand holds a club. The shaft is laid across the palm where a teacher would put it, then every finger curls until it touches,
// and the thumb is walked down the top. Worked out once for each hand, body and kind of grip, and it rides along with the club after that.
// Here the shaft is upright: head end down (-Y), target to +X, the side of the grip you see from above it +Z.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), D = Math.PI / 180;
// how far the club sits down through the hands from where the swing thinks they are
export const SLIDE = { full: 0.045, putt: 0.012 };
// radius of the rubber at a height above the middle of the hands
const thick = (y, slide) => { const h = y + slide; return h > -0.05 ? lerp(0.015, 0.0165, clamp((h + 0.05) / 0.18, 0, 1)) : h > -0.142 ? lerp(0.012, 0.015, (h + 0.15) / 0.1) : 0.0076; };
const FINGERS = ['index', 'middle', 'ring', 'pinky'];

// a: angle between the hand and the shaft. at: where the shaft crosses the hand, [toward the fingertips, toward the index] as shares of the
// palm's length. y: how high up the grip that point is. roll: how far the hand turns to the trail side. thumb: which side of the top it lies on
export const HOLDS = {
  full: {
    l: { a: 44, at: [1.1, 0.2], y: 0.018, roll: 16, thumb: -24, tip: -0.03 },
    r: { a: 50, at: [1.08, 0.1], y: -0.052, roll: 5, thumb: 24, tip: -0.088, over: 1 },
  },
  putt: {
    l: { a: 34, at: [1.0, 0.13], y: 0.024, roll: 4, thumb: -6, tip: -0.03 },
    r: { a: 38, at: [1.04, 0.08], y: -0.042, roll: 2, thumb: 6, tip: -0.084, over: 1 },
  },
};

// walk downhill from a first guess, taking smaller and smaller steps
function settle(p, cost, step, n = 9) {
  let best = cost(p);
  for (let k = 0; k < n; k++) {
    for (let go = 1, r = 0; go && r < 14; r++) {
      go = 0;
      for (let i = 0; i < p.length; i++) for (const s of [1, -1]) {
        const was = p[i];
        p[i] += s * step[i];
        const c = cost(p);
        if (c < best - 1e-9) [best, go] = [c, 1];
        else p[i] = was;
      }
    }
    for (let i = 0; i < step.length; i++) step[i] *= 0.55;
  }
  return best;
}

export function holdOf(rest, r, s, spec, slide) {
  const R = (n) => rest[`${n}_${s}`], h0 = R('hand').h, left = s === 'l', size = r.palmLen, k0 = size / 0.113;
  const c = V(0, -1, 0), w = V(0, 0, 1), a = spec.a * D;
  const turn = Q().setFromAxisAngle(c, spec.roll * D);
  const m = V().addScaledVector(c, Math.cos(a)).addScaledVector(w, -Math.sin(a)).applyQuaternion(turn), k = V().addScaledVector(c, Math.sin(a)).addScaledVector(w, Math.cos(a)).applyQuaternion(turn);
  const B = (x, y) => new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y));
  const q = Q().setFromRotationMatrix(B(m, k)).multiply(Q().setFromRotationMatrix(B(r.m, r.k)).invert());
  // the way the fingers close: toward the palm
  const shut = V().crossVectors(m, k).multiplyScalar(left ? 1 : -1), rad = thick(spec.y, slide), deep = rad + 0.0125 * k0;
  const W = V(0, spec.y, 0).addScaledVector(m, -spec.at[0] * size).addScaledVector(k, -spec.at[1] * size).addScaledVector(shut, -deep);
  const out = { W, q, rel: {} }, qi = q.clone().invert();
  const place = (v) => v.clone().sub(h0).applyQuaternion(q).add(W);
  // distance from the middle of the shaft; above the butt and below the rubber there is less to hold
  const off = (p) => Math.hypot(p.x, p.z) - thick(p.y, slide);

  FINGERS.forEach((f, fi) => {
    const b = [1, 2, 3].map((i) => R(`${f}_0${i}`)), P0 = place(b[0].h), d = b.map((e) => V().subVectors(e.t, e.h).applyQuaternion(q)), len = d.map((e) => e.length());
    const side = V().crossVectors(d[0], shut).normalize(), up = shut.clone(), along = V().crossVectors(shut, side).normalize();
    const flesh = [0.0095, 0.0082, 0.007].map((x) => x * k0 + (spec.over && f === 'pinky' ? 0.0165 * k0 : 0)), fan = r.fan[f] * (left ? 1 : -1);
    const qs = [Q(), Q(), Q()], P = [V(), V(), V(), V()], t = V(), tw = Q();
    const pose = (p) => {
      tw.setFromAxisAngle(up, p[0] * D).multiply(qs[0].setFromAxisAngle(along, p[4] * D));
      let sum = 0;
      P[0].copy(P0);
      for (let i = 0; i < 3; i++) {
        sum += p[i + 1];
        qs[i].copy(tw).multiply(new THREE.Quaternion().setFromAxisAngle(side, sum * D));
        P[i + 1].copy(d[i]).applyQuaternion(qs[i]).add(P[i]);
      }
    };
    // how much each finger should close up to its neighbour
    const s0 = (fan / D) * 0.55, bend = [[48, 62, 34], [54, 66, 38], [56, 68, 40], [54, 66, 38]][fi], long = spec.over && f === 'index' ? 0.8 : 1;
    const cost = (p) => {
      pose(p);
      let e = 0;
      for (let i = 0; i < 3; i++) for (const u of [0.25, 0.6, 1]) {
        t.copy(P[i]).lerp(P[i + 1], u);
        const g = (off(t) - flesh[i]) * 1000;
        e += g < 0 ? g * g * 1.4 : Math.min(g * g, 900) * [0.05, 0.35, 0.45][i];
      }
      for (let i = 0; i < 3; i++) {
        const x = p[i + 1], lo = [4, 8, 4][i], hi = [88, 100, 68][i];
        e += (x < lo ? (lo - x) ** 2 : x > hi ? (x - hi) ** 2 : 0) * 0.6 + (x - bend[i] * long) ** 2 * 0.006;
      }
      return e + (p[0] - s0) ** 2 * 0.35 + p[4] ** 2 * 0.06;
    };
    const p = [s0, ...bend, 0];
    settle(p, cost, [5, 14, 14, 10, 6]);
    pose(p);
    // back into the hand's own terms, so it can go wherever the hand goes
    b.forEach((_, i) => (out.rel[`${f}_0${i + 1}_${s}`] = qi.clone().multiply(qs[i]).multiply(q)));
  });

  // the thumb: its root swings a little, then it lies along the shaft with the pad down
  {
    const b = [1, 2, 3].map((i) => R(`thumb_0${i}`)), P0 = place(b[0].h), d = b.map((e) => V().subVectors(e.t, e.h).applyQuaternion(q)), len = d.map((e) => e.length()), u0 = d.map((e) => e.clone().normalize());
    const fl = [0.012, 0.0098, 0.0082].map((x) => x * k0), az = spec.thumb * D, top = V(Math.sin(az), 0, Math.cos(az)), t = V(), P = [V(), V(), V(), V()], u = [V(), V(), V()];
    // each bone by its bearing: ang round the shaft side to side, tilt toward or away from it
    const ax1 = V().crossVectors(c, top).normalize();
    const pose = (p) => {
      P[0].copy(P0);
      for (let i = 0; i < 3; i++) {
        const x = p[i * 2] * D, y = p[i * 2 + 1] * D;
        u[i].copy(c).multiplyScalar(Math.cos(x) * Math.cos(y)).addScaledVector(ax1, Math.sin(x) * Math.cos(y)).addScaledVector(top, Math.sin(y));
        P[i + 1].copy(P[i]).addScaledVector(u[i], len[i]);
      }
    };
    const cost = (p) => {
      pose(p);
      let e = 0;
      for (let i = 0; i < 3; i++) for (const v of [0.3, 0.65, 1]) {
        t.copy(P[i]).lerp(P[i + 1], v);
        const g = (off(t) - fl[i]) * 1000;
        e += g < 0 ? g * g * 1.6 : g * g * [0.0, 0.12, 0.5][i];
        if (i) e += (1 - (t.x * top.x + t.z * top.z) / (Math.hypot(t.x, t.z) || 1)) * [0, 60, 160][i];
      }
      const bent = (x, y) => Math.acos(clamp(x.dot(y), -1, 1)) / D;
      // the root of a thumb only swings so far, and the joints past it only fold one way
      const r0 = bent(u[0], u0[0]);
      e += Math.max(0, r0 - 34) ** 2 * 0.5 + r0 ** 2 * 0.01 + Math.max(0, bent(u[1], u[0]) - 42) ** 2 * 0.3 + Math.max(0, bent(u[2], u[1]) - 30) ** 2 * 0.3;
      return e + bent(u[2], c) ** 2 * 0.03 + ((P[3].y - spec.tip) * 1000) ** 2 * 0.012;
    };
    const p = [];
    u0.forEach((x) => p.push(clamp(Math.atan2(x.dot(ax1), x.dot(c)) / D, -80, 80), clamp(Math.asin(clamp(x.dot(top), -1, 1)) / D, -40, 60)));
    p[2] = p[4] = p[3] = p[5] = 0;
    settle(p, cost, [12, 12, 12, 12, 12, 12], 11);
    pose(p);
    // the pad, as the hand hangs: across the thumb, facing the fingers and the palm
    const pad0 = V().addScaledVector(shut, 0.62).addScaledVector(k, -0.78);
    b.forEach((_, i) => {
      const g = V().addScaledVector(pad0, 1).addScaledVector(u0[i], -pad0.dot(u0[i])).normalize(), to = V(-P[i + 1].x - P[i].x, 0, -P[i + 1].z - P[i].z).normalize();
      to.addScaledVector(u[i], -to.dot(u[i])).normalize();
      const swing = Q().setFromUnitVectors(u0[i], u[i]), g1 = g.clone().applyQuaternion(swing), an = Math.atan2(V().crossVectors(g1, to).dot(u[i]), g1.dot(to));
      const full = Q().setFromAxisAngle(u[i], clamp(an, -1.7, 1.7) * [0.25, 0.75, 1][i]).multiply(swing);
      out.rel[`thumb_0${i + 1}_${s}`] = qi.clone().multiply(full).multiply(q);
    });
  }
  return out;
}
