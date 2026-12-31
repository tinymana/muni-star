// What a golfer can and cannot do. Everything here comes from the five numbers and what is in the bag; the swing itself is always yours.
// A new golfer punishes a crooked flick, catches some of them heavy and leaves putts all over the place. That goes away slowly, over a career.
// The curves were set by sending thousands of made-up careers round the six real courses (tools/careers).
import { clamp, lerp } from './util.js';

// 10 is hopeless, 100 is as good as it gets
const s = (v) => clamp((v - 10) / 90, 0, 1.1), WEDGE = ['PW', 'GW', 'SW', 'LW'];

export function ability(club, d, gear) {
  const a = s(d.accuracy), t = s(d.touch), r = s(d.recovery), wedge = WEDGE.includes(club.id), iron = club.head === 'iron';
  return {
    power: (0.78 + 0.0034 * d.power) * (club.id === 'DR' ? [1, 1.025, 1.055][gear.driver] : 1),
    dev: lerp(3.8, 0.6, a) * (iron ? [1, 0.92, 0.84][gear.irons] : 1), // how much of a crooked flick turns up in the ball
    noise: (wedge ? lerp(9, 0.8, t ** 0.9) : lerp(8.5, 0.8, a ** 0.9)) * (iron ? [1, 0.94, 0.88][gear.irons] : 1), // and what goes wrong on its own
    strike: wedge ? lerp(0.2, 0.012, t ** 0.85) : lerp(0.12, 0.01, a ** 0.85), // heavy, thin, or out of the middle
    early: lerp(0.17, 0.26, a), // seconds of downswing before it counts as lazy
    lazy: lerp(0.74, 0.88, a), // and what is left of the shot when it does
    rough: lerp(1.9, 0.5, r) * (wedge ? [1, 0.9, 0.8][gear.wedges] : 1),
    sand: lerp(1.9, 0.5, r) * [1, 0.9, 0.8][gear.wedges],
    stance: lerp(1.9, 0.5, r),
    spin: (wedge ? lerp(0.7, 1.15, t) * [1, 1.06, 1.12][gear.wedges] : 1) * [1, 1.02, 1.06][gear.ball],
  };
}
// putting: how big the hole plays, how true it comes off the face, and how good your speed is
export const cupOf = (v, tier) => lerp(0.74, 1.08, s(v)) * [1, 1.04, 1.08][tier];
export const rollOf = (v) => lerp(7, 0.6, s(v));
export const paceOf = (v) => lerp(0.26, 0.015, s(v) ** 0.85);
// nobody has ever been taught to swing in a space suit
export const SUIT = { dev: 2, noise: 2.4, strike: 2.4, pace: 2 };
export const suited = (m) => { for (const k of ['dev', 'noise', 'strike']) m[k] *= SUIT[k]; return m; };
// a normal sort of bad luck: mostly small, now and then not
export const luck = (r = Math.random) => ((r() + r() + r() + r() - 2) / 0.577);
