// What a regular would tell you about a hole. The notes are measured off the ground itself, so they are always true.
import { S } from './course.js';
import { clamp } from './util.js';

const Y = 1.0936133;
const ten = (m) => Math.round((m * Y) / 10) * 10;
const cap = (t) => t[0].toUpperCase() + t.slice(1);

// walk the hole from tee to green
function along(c, q) {
  const R = [q.tee, ...q.route.slice(1, -1), q.green], P = [];
  let s = 0;
  for (let i = 1; i < R.length; i++) {
    const [ax, az] = R[i - 1], [bx, bz] = R[i], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(d / 4));
    for (let k = 0; k < n; k++) P.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, s: s + (d * k) / n, a: Math.atan2(bx - ax, -(bz - az)) });
    s += d;
  }
  return { P, len: s };
}
// strings of nearby places become one hazard
function runs(L, gap) {
  const out = [];
  for (const s of L) {
    const r = out.at(-1);
    if (r && s - r[1] <= gap) r[1] = s;
    else out.push([s, s]);
  }
  return out;
}

// which way the green tips: [downhill direction, percent]
export function tilt(c, q) {
  const [gx, gz] = q.green, t = {};
  let x = 0, z = 0, n = 0;
  for (let i = -16; i <= 16; i += 2) for (let j = -16; j <= 16; j += 2) {
    if (c.dist(gx + i, gz + j, 1) > -1) continue;
    c.gradAt(gx + i, gz + j, t);
    x -= t.x;
    z -= t.z;
    n++;
  }
  return n ? { a: Math.atan2(x / n, -z / n), pct: (Math.hypot(x, z) / n) * 100 } : { a: 0, pct: 0 };
}
const SIDES = ['the back', 'the back right', 'the right', 'the front right', 'the front', 'the front left', 'the left', 'the back left'];
const side = (a) => SIDES[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];

const kept = new WeakMap();
export const forget = (c, i) => { const m = kept.get(c); if (m) delete m[i]; };
export function notes(c, i) {
  let m = kept.get(c);
  if (!m) kept.set(c, (m = {}));
  return m[i] || (m[i] = measure(c, c.holes[i]));
}
function measure(c, q) {
  const { P, len } = along(c, q), [gx, gz] = q.green, out = [], came = Math.atan2(gx - P[Math.max(0, P.length - 12)].x, -(gz - P[Math.max(0, P.length - 12)].z)), last = len - 16;
  // up or down
  const dy = (c.heightAt(gx, gz) - c.heightAt(q.tee[0], q.tee[1])) * Y;
  if (Math.abs(dy) >= 4) out.push([Math.abs(dy) / 4, `The green is ${Math.round(Math.abs(dy))} yards ${dy > 0 ? 'above' : 'below'} the tee.`]);
  // water: over it, or down one side
  const over = [], left = [], right = [];
  for (const p of P) {
    if (p.s < 12 || p.s > last) continue;
    if (c.dist(p.x, p.z, 3) < 0) over.push(p.s);
    for (const [L, k] of [[left, -1], [right, 1]]) for (let o = 6; o <= 30; o += 4) if (c.dist(p.x + Math.cos(p.a) * o * k, p.z + Math.sin(p.a) * o * k, 3) < 0) { L.push(p.s); break; }
  }
  const C = runs(over, 14).filter((r) => r[1] - r[0] > 5);
  if (C.length) out.push([9, `Water to carry, ${C.slice(0, 2).map((r) => `${ten(r[0])} to ${ten(r[1]) + (ten(r[0]) === ten(r[1]) ? 10 : 0)}`).join(' and ')} yards out.`]);
  const sides = [['left', runs(left, 24)], ['right', runs(right, 24)]].map(([n, R]) => [n, R.filter((r) => r[1] - r[0] > 14 && !C.some((k) => r[0] >= k[0] - 20 && r[1] <= k[1] + 20)).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]]).filter((r) => r[1]);
  if (sides.length === 2 && sides.every((r) => r[1][1] - r[1][0] > 60)) out.push([8, 'Water down both sides.']);
  else sides.forEach(([n, r]) => out.push([7, `Water ${n}, ${ten(r[0])} to ${ten(r[1])} yards out.`]));
  // sand where a drive finishes
  if (q.par > 3) {
    const F = [];
    for (const p of P) {
      if (p.s < 150 || p.s > Math.min(275, len - 45)) continue;
      for (const [n, k] of [['left', -1], ['right', 1], ['middle', 0]]) for (let o = k ? 4 : 0; o <= (k ? 24 : 3); o += 4) if (c.dist(p.x + Math.cos(p.a) * o * k, p.z + Math.sin(p.a) * o * k, 2) < 0) { F.push([n, p.s]); break; }
    }
    const S_ = ['left', 'right', 'middle'].flatMap((n) => runs(F.filter((f) => f[0] === n).map((f) => f[1]), 14).map((r) => [n, r])).sort((a, b) => a[1][0] - b[1][0]).slice(0, 2);
    if (S_.length) out.push([7.2, `Sand ${S_.map(([n, r]) => `${n === 'middle' ? 'in the middle' : n} at ${ten(r[0])}`).join(', ')}.`]);
    // the bend
    const a0 = Math.atan2(P[Math.floor(P.length * 0.25)].x - P[0].x, -(P[Math.floor(P.length * 0.25)].z - P[0].z)), turn = Math.atan2(Math.sin(came - a0), Math.cos(came - a0));
    if (Math.abs(turn) > 0.35) out.push([4, `Bends ${turn > 0 ? 'right' : 'left'}.`]);
  }
  // what guards the green
  const G = { sand: new Set(), water: new Set() };
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, dx = Math.sin(a), dz = -Math.cos(a);
    let e = 0;
    while (e < 40 && c.dist(gx + dx * e, gz + dz * e, 1) < 0) e++;
    for (let r = e; r < e + 12; r += 2) {
      const s = c.surfaceAt(gx + dx * r, gz + dz * r);
      if (s === S.SAND) { G.sand.add(((Math.round((a - came) / (Math.PI / 2)) % 4) + 4) % 4); break; }
      if (s === S.WATER) { G.water.add(((Math.round((a - came) / (Math.PI / 2)) % 4) + 4) % 4); break; }
    }
  }
  const word = ['long', 'right', 'short', 'left'], list = (s) => { const w = [2, 3, 1, 0].filter((k) => s.has(k)).map((k) => word[k]); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0]; };
  if (G.water.size) out.push([8.5, G.water.size > 3 ? 'Water all round the green.' : `Water ${list(G.water)} of the green.`]);
  if (G.sand.size) out.push([6, G.sand.size > 3 ? 'Sand all round the green.' : `Sand ${list(G.sand)} of the green.`]);
  const t = tilt(c, q);
  const fall = side(t.a - came);
  if (t.pct > 0.7) out.push([t.pct > 3.2 ? 8.2 : fall === 'the front' ? 3 : 6.5, t.pct > 3.2 ? `A steep green. Putts fall hard toward ${fall}.` : `Putts fall toward ${fall}.`]);
  const [near, far] = depth(c, q, came);
  out.push([1, `The green is ${Math.round((far + near) * Y)} yards deep.`]);
  return out.sort((a, b) => b[0] - a[0]).slice(0, 3).map((q) => cap(q[1]));
}
function depth(c, q, a, x = q.green[0], z = q.green[1]) {
  const go = (b) => { let e = 0; while (e < 45 && c.dist(x + Math.sin(b) * e, z - Math.cos(b) * e, 1) < 0) e += 0.25; return e; };
  return [go(a + Math.PI), go(a), go(a - Math.PI / 2), go(a + Math.PI / 2)];
}
// today's pin: how much green there is short, long, left and right of it
export function pinSheet(c, q, pin) {
  const { P } = along(c, q), p = P[Math.max(0, P.length - 12)], a = Math.atan2(q.green[0] - p.x, -(q.green[1] - p.z)), [f, b, l, r] = depth(c, q, a, pin.x, pin.z).map((v) => Math.max(1, Math.round(v * Y)));
  return { a, front: f, back: b, left: l, right: r };
}
// how far the green reaches from its middle
function size(c, x, z) {
  let r = 8;
  for (let a = 0; a < 6.28; a += 0.3) for (let e = r; e < 40 && c.dist(x + Math.sin(a) * e, z + Math.cos(a) * e, 1) < 0; e += 0.5) r = e;
  return r;
}
export function drawPin(cv, c, q, pin) {
  const s = pinSheet(c, q, pin), g = cv.getContext('2d'), W = cv.width, [gx, gz] = q.green, R = size(c, gx, gz) + 5, k = W / (R * 2 + 1), C = Math.cos(s.a), Sn = Math.sin(s.a), im = g.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = (x - W / 2) / k, v = (y - W / 2) / k, wx = gx + u * C - v * Sn, wz = gz + u * Sn + v * C;
    let p = [0, 0, 0, 0];
    if (c.dist(wx, wz, 1) < 0) p = [150, 205, 92, 255];
    else if (c.dist(wx, wz, 2) < 0) p = [226, 208, 160, 255];
    else if (c.dist(wx, wz, 3) < 0) p = [46, 104, 142, 255];
    else p = [30, 74, 38, 255 * clamp((R - Math.hypot(u, v)) / 2, 0, 1)];
    if (Math.hypot(u, v) > R) p = [0, 0, 0, 0];
    im.data.set(p, (y * W + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const dx = pin.x - gx, dz = pin.z - gz, px = W / 2 + (dx * C + dz * Sn) * k, py = W / 2 + (-dx * Sn + dz * C) * k;
  g.strokeStyle = '#04170c';
  g.lineWidth = W * 0.012;
  g.beginPath();
  g.moveTo(px, py);
  g.lineTo(px, py - W * 0.17);
  g.stroke();
  g.fillStyle = '#e02418';
  g.beginPath();
  g.moveTo(px, py - W * 0.17);
  g.lineTo(px + W * 0.11, py - W * 0.125);
  g.lineTo(px, py - W * 0.08);
  g.fill();
  g.fillStyle = '#04170c';
  g.beginPath();
  g.arc(px, py, W * 0.018, 0, 7);
  g.fill();
  return s;
}

// one piece of advice a hole, from somebody who plays it every week
const T = {
  mulligan: [
    ['duck', 'Aim left. There is sand at 200 on the right, and I know all of it by name.'],
    ['pak', 'The water ends at 110. Nobody who takes enough club has ever met it.'],
    ['tiny', 'Two big ones and you\u2019re home. Miss it long. There\u2019s no sand back there.'],
    ['pak', 'Left side of the green. The sand is only on the right.'],
    ['tiny', 'Don\u2019t cut the corner. The sand at 190 sits right where you\u2019d cut it.'],
    ['duck', 'There\u2019s sand everywhere but the green. I\u2019ve checked.'],
    ['duck', 'The whole right side is a beach. This hole was built to hurt me personally.'],
    ['tiny', 'Stay under the flag. Putt back down this one and you\u2019re chipping next.'],
    ['pak', 'Everything bad is on the left. So I am never on the left.'],
  ],
  coyote: [
    ['lupe', 'Past the sand on the right at 200, short of the sand on the left at 240.'],
    ['dusty', 'Long is the only side without sand. I\u2019ve napped back there.'],
    ['rattler', 'It\u2019s 14 yards up. Take one more club, and don\u2019t ask why I\u2019m smiling.'],
    ['dusty', 'Short is safe. The desert left the front door open.'],
    ['lupe', 'Stay right all the way, and leave it under the hole. This is the steepest green we have.'],
    ['rattler', 'Sand on every side. I bring a towel and a chair.'],
    ['dusty', 'Come in from the right. The sand waits short and left.'],
    ['rattler', 'Sand both sides at 170. Fly it or lay back. You look like a lay back.'],
    ['lupe', 'The sand on the right starts at 230. Keep left of it. Then, happy hour.'],
  ],
  harbor: [
    ['nell', 'Long and right, dear. There\u2019s no sand there at all.'],
    ['renfro', 'This green tips harder than any on the links. Stay below the hole.'],
    ['skip', 'Nobody gets home in two. Nobody who tells the truth.'],
    ['nell', 'Take enough club, dear. Long is the only side without a bunker.'],
    ['skip', 'The sea\u2019s on your right from 90 to 210. It\u2019s bigger than it looks.'],
    ['renfro', 'Bunkers both sides at 230. Pick a line between them and commit. Commit!'],
    ['nell', 'It\u2019s only a little pitch, dear. With sand all the way round it.'],
    ['renfro', 'Third shot comes in from the right. Fundamentals.'],
    ['skip', 'Miss it right. Short and left is all sand, and none of it is a beach.'],
  ],
  quarry: [
    ['boomer', 'It drops 33 yards. Take less club and let the hole do the blasting.'],
    ['gwen', 'Everybody looks at the water on the left. The sand is on the right.'],
    ['walt', 'Sand left at 210, right at 220. I\u2019ve sent thousands off this tee. Most of them found it.'],
    ['boomer', 'Flattest green on the property. Getting there is between you and the rock.'],
    ['boomer', 'You\u2019ll want to go for it. The water on the left, 220 to 290, wants you to.'],
    ['gwen', 'Short is fine. Right and long are sand, and that\u2019s before you look down.'],
    ['walt', 'It climbs 28 yards. The plain number on your watch is fibbing.'],
    ['gwen', 'Lay up short of 450. After that the lake has the whole right side.'],
    ['walt', 'Steepest green of the nine. Be under the hole or be here all night.'],
  ],
  lagoon: [
    ['finch', 'Water short, left and long. The remaining direction is right. This is not opinion.'],
    ['gator', 'Water\u2019s all short. Get it past 120 and she can\u2019t bite.'],
    ['maxie', 'Long, darling. It\u2019s the only side that stays dry.'],
    ['finch', 'The last crossing runs from 450 to 490. Lay up at 440, then wedge it. Simple.'],
    ['maxie', 'This green runs away from you. Land it on the front and let it walk.'],
    ['gator', 'Short\u2019s the only dry side. I been in the other three.'],
    ['finch', 'There is land between 110 and 240. Use it. You have 130 yards to be wrong in.'],
    ['gator', 'Little creek at 270. She don\u2019t look like much. She ain\u2019t full yet, neither.'],
    ['maxie', 'Water all the way round, and the steepest green out here. Wear something you can swim in.'],
  ],
  moon: [
    ['zip', 'The sand\u2019s only in front. So go long. Everything goes long up here.'],
    ['kess', 'The sand is on the right. Stay left of it. That\u2019s an order.'],
    ['reyes', 'We land from the right. Short and left is sand.'],
    ['reyes', 'Sand on the left at 290, then on the right at the green. Plan your turn.'],
    ['zip', 'The nope is on the left. Aim right and wave at Earth.'],
    ['kess', 'It bends right. The map on your watch does not lie. People do.'],
    ['kess', 'Come in long and right. Nobody gets stuck long and right.'],
    ['zip', 'Sand on the right at 280. Carry it. Come on, you\u2019re on the moon!'],
    ['reyes', '38 yards of green, and sand only in front. Come in high, land soft.'],
  ],
};
export const tipOf = (id, i) => (T[id] && T[id][i]) || null;
