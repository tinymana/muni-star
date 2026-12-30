// The ground under the ball and the shape of the swing: what a slope does to a shot, and the punch and the flop.
import { S } from './course.js';
import { clamp } from './util.js';

const RING = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]], g = { x: 0, z: 0 };
// how the ground tilts where you stand, seen along a heading. up: it climbs the way you are aiming. side: it climbs to your right
export function slopeAt(c, x, z, heading) {
  if (c.surfaceAt(x, z) === S.TEE) return { up: 0, side: 0 };
  let X = 0, Z = 0;
  for (const [a, b] of RING) {
    c.gradAt(x + a, z + b, g);
    X += g.x / RING.length;
    Z += g.z / RING.length;
  }
  const s = Math.sin(heading), k = Math.cos(heading);
  return { up: clamp(X * s - Z * k, -0.5, 0.5), side: clamp(X * k + Z * s, -0.5, 0.5) };
}
const FLAT = 0.03;
// said the way a caddie would. hand is 1 for right-handers
export function lieWords(q, hand = 1) {
  const up = Math.abs(q.up), sd = Math.abs(q.side), out = [], big = (v) => (v > 0.14 ? 2 : v > FLAT ? 1 : 0), above = q.side * hand > 0;
  if (big(sd)) out.push({ k: above ? 'above' : 'below', n: big(sd), s: `${above ? 'Above' : 'Below'} your feet`, t: `Ball ${big(sd) > 1 ? 'well ' : ''}${above ? 'above' : 'below'} your feet`, why: `It wants to go ${q.side > 0 ? 'left' : 'right'}.` });
  if (big(up)) out.push({ k: q.up > 0 ? 'up' : 'down', n: big(up), s: q.up > 0 ? 'Uphill' : 'Downhill', t: `${big(up) > 1 ? 'Steep ' : ''}${q.up > 0 ? 'uphill' : 'downhill'} lie`, why: q.up > 0 ? 'It comes out higher and shorter.' : 'It comes out lower and runs.' });
  out.sort((a, b) => (b.k === 'above' || b.k === 'below' ? sd : up) - (a.k === 'above' || a.k === 'below' ? sd : up));
  return out.map((o) => ({ ...o, t: o.t[0].toUpperCase() + o.t.slice(1) }));
}

export const SHAPES = {
  normal: { t: 'Normal shot', n: 'Normal' },
  punch: { t: 'Punch', n: 'Punch', say: 'Punch. Low, short and running.' },
  flop: { t: 'Flop', n: 'Flop', say: 'Flop. Straight up, and it sits down. Easy to miss.' },
};
const WEDGE = ['PW', 'GW', 'SW', 'LW'];
export const shapesFor = (club) => (club.head === 'putter' ? ['normal'] : WEDGE.includes(club.id) ? ['normal', 'punch', 'flop'] : ['normal', 'punch']);
