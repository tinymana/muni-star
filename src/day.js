// One day for everybody: the same pins, the same wind and the same forecast on every phone, until midnight in Mulligan.
import { makeRng, clamp, lerp } from './util.js';

const HOUR = 36e5, ZONE = 8; // Mulligan keeps Pacific standard time all year
export const dayNo = (now = Date.now()) => Math.floor((now - ZONE * HOUR) / (24 * HOUR));
const WET = { mulligan: 0.12, coyote: 0.04, harbor: 0.3, quarry: 0.16, lagoon: 0.24, moon: 0 };
// how much the wind comes and goes: share of its speed, and how far it swings, in degrees
const FICKLE = { mulligan: [0.3, 9], coyote: [0.32, 12], harbor: [0.32, 13], quarry: [0.34, 16], lagoon: [0.27, 10], moon: [0, 0] };
const seedOf = (id, d) => [...id].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, Math.imul(d, 2654435761 | 0) ^ 0x5bd1e995);

// every so often they pull plugs out of the greens and fill the holes with sand. Monday to Friday, one course at a time, and nobody is happy about it
const PLUG = ['mulligan', 'harbor', 'coyote', 'quarry', 'lagoon'];
export function punched(id, now) {
  const d = dayNo(now) + 3, i = PLUG.indexOf(id);
  return i >= 0 && d % 7 < 5 && (Math.floor(d / 7) + i * 2) % 10 === 0;
}
// pins, wind and sky as a handful of numbers from 0 to 1. The first eleven are what older games stored
export function today(id, now) {
  const r = makeRng(seedOf(id, dayNo(now))), n = () => Math.round(r() * 999) / 1000;
  n();
  return { pins: Array.from({ length: 9 }, n), wind: [n(), n()], sky: [0, r() < WET[id] ? 1 : 0], punch: punched(id, now) ? 1 : 0 };
}
// the wind is a little different on every hole, and the same difference for everyone playing that day
export function drift(u) {
  const r = makeRng(Math.round((u.wind[0] * 1000 + u.wind[1]) * 1000) + 77);
  return Array.from({ length: 9 }, () => [Math.round((0.84 + r() * 0.3) * 100) / 100, Math.round((r() - 0.5) * 44)]);
}
// gusts and lulls: slow waves that never quite repeat. t in seconds, comes back as [-1..1, -1..1]
export function gust(t) {
  const a = Math.sin(t * 0.43 + 0.6 * Math.sin(t * 0.19)) * 0.6 + Math.sin(t * 0.87 + 1.3) * 0.28 + Math.sin(t * 0.137 + 4) * 0.42;
  return [clamp(a, -1, 1), clamp(Math.sin(t * 0.21 + 2) * 0.7 + Math.sin(t * 0.55) * 0.35, -1, 1)];
}
export function windAt(w, id, hole, t) {
  if (!w.mph) return { mph: 0, a: w.a };
  const [k, o] = (w.h && w.h[hole]) || [1, 0], F = FICKLE[id] || FICKLE.mulligan, [g, s] = gust(t), f = 1 + g * F[0] * (g < 0 ? 1.2 : 0.9);
  return { mph: Math.max(0, w.mph * k * f), a: w.a + ((o + s * F[1]) * Math.PI) / 180 };
}
// the forecast, in words. The numbers stay on your wrist
const BLOW = [[4, 'next to no wind'], [8, 'a light breeze'], [13, 'a steady breeze'], [19, 'a strong wind'], [99, 'a wind that means it']];
export function forecast(id, u, data) {
  if (id === 'moon') return 'Clear, as always. No wind, no air.';
  const mph = lerp(data.mph[0], data.mph[1], u.wind[0]) * (u.sky[1] ? 1.2 : 1);
  return `Today: ${u.sky[1] ? 'rain' : 'dry'}, with ${BLOW.find((b) => mph < b[0])[1]}.${u.punch ? ' They punched the greens this week: slow, bumpy and half price.' : ''}`;
}
