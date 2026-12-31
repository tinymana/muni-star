// When it goes wrong you get a choice: take the drop, hit it again, or play it from where it is.
import { S } from './course.js';
import { h } from './ui.js';
import { clamp, toYards } from './util.js';

const hyp = Math.hypot, CLUB2 = 2.3; // two club lengths
const out = (c, p) => { const y = toYards(hyp(p.x - c.pin.x, p.z - c.pin.z)); return y < 30 ? `${Math.max(1, Math.round(y))} yards out` : `about ${Math.round(y / 5) * 5} out`; };

export const Trouble = {
  // a panel that holds everything up until you pick. opts: [text, what it costs, what it does, class]
  choose(head, sub, opts) {
    this.asking = true;
    this.chat(head, sub, opts.map(([t, cost, fn, k]) => [h('span', {}, t, h('small', {}, cost)), () => {
      this.asking = false;
      this.unchat();
      this.sfx.tick();
      fn();
    }, k]), 'trouble');
  },
  // is there room to stand and swing here? how far to the nearest trunk, and whether branches hang over it
  room(x, z) {
    let trunk = 9, under = 0;
    const y = this.course.heightAt(x, z);
    for (const t of this.course.treesNear(x, z)) {
      const d = hyp(t.x - x, t.z - z);
      trunk = Math.min(trunk, d - t.tr);
      if (d < t.r && t.cy - t.rv * 0.9 < y + 9) under++;
    }
    return { trunk, under };
  },
  dry(x, z, sand) {
    const c = this.course, s = c.surfaceAt(x, z);
    return c.inBounds(x, z, 4) && c.dist(x, z, 3) >= 2.2 && s !== S.GREEN && s !== S.TEE && s !== S.PATH && s !== S.WATER && (sand || s !== S.SAND);
  },
  // straight back from the flag through a point, as far as it takes to find somewhere worth hitting from
  backOf(p, from = 2, far = 80) {
    const c = this.course, L = hyp(p.x - c.pin.x, p.z - c.pin.z) || 1, ux = (p.x - c.pin.x) / L, uz = (p.z - c.pin.z) / L;
    let first = null;
    for (let d = from; d < far; d += 1.5) {
      const x = p.x + ux * d, z = p.z + uz * d;
      if (!this.dry(x, z)) continue;
      const r = this.room(x, z);
      if (r.under || r.trunk < 2.5) continue;
      if (c.surfaceAt(x, z) === S.FAIRWAY && c.dist(x, z, 0) < -1) return { x, z };
      first = first || { x, z, d };
      if (first && d > first.d + 45) break;
    }
    return first && { x: first.x, z: first.z };
  },
  // put it down there and carry on
  dropAt(p, tee) {
    this.ball = { x: p.x, z: p.z };
    this.putBall(!!tee);
    this.flat = undefined;
    this.keep();
    if (this.crew) this.crew.rest(p.x, p.z, 'rest');
    if (this.town) this.town.rest(p.x, p.z);
    if (hyp(p.x - this.me.x, p.z - this.me.z) < 13) return this.address();
    this.found = true;
    this.me.yaw = Math.atan2(p.x - this.me.x, p.z - this.me.z);
    this.toWalk();
    this.showBall(12);
    this.card();
  },
  // stroke and distance, water's edge, or back on the line
  wet(edge, float, zone) {
    const c = this.course, b = this.prev, one = float ? 'Free, the Bobber floats' : '1 stroke', tee = this.fly.fromTee, near = hyp(edge.x - b.x, edge.z - b.z) < 5, back = this.backOf(edge, 8), L = [];
    if (zone) L.push([`Drop zone, ${out(c, zone)}`, one, () => this.dropAt(zone), 'yes']);
    if (!near) L.push([`Drop by the water, ${out(c, edge)}`, one, () => this.dropAt(edge), zone ? '' : 'yes']);
    if (back && !near && !zone && hyp(back.x - c.pin.x, back.z - c.pin.z) < hyp(b.x - c.pin.x, b.z - c.pin.z) + 4 && hyp(back.x - b.x, back.z - b.z) > 6) L.push([`Drop back on the line, ${out(c, back)}`, one, () => this.dropAt(back)]);
    L.push([tee ? 'Tee it up again' : 'Hit it again from here', one, () => this.dropAt(b, tee), near && !zone ? 'yes' : '']);
    if (L.length === 1) return this.dropAt(b, tee);
    this.choose('In the water', 'Where from?', L);
  },
  // over the fence. The muni lets you drop near where it went, for two
  gone(at) {
    const c = this.course, b = this.prev, tee = this.fly.fromTee, D = hyp(at.x - c.pin.x, at.z - c.pin.z);
    let best = null, low = 1e9;
    for (let r = 4; r < 46; r += 3) for (let a = 0; a < 6.28; a += 0.35) {
      const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r;
      if (!this.dry(x, z) || hyp(x - c.pin.x, z - c.pin.z) < D - 1) continue;
      const q = this.room(x, z), v = r + (c.surfaceAt(x, z) === S.FAIRWAY ? 0 : 30) + (q.under || q.trunk < 2.5 ? 40 : 0);
      if (v < low) [low, best] = [v, { x, z }];
    }
    const again = [tee ? 'Tee it up again' : 'Hit it again from here', '1 stroke', () => this.dropAt(b, tee), 'yes'];
    if (!best || hyp(best.x - b.x, best.z - b.z) < 25) return this.dropAt(b, tee);
    this.choose('Out of bounds', 'Where from?', [again, [`Drop near the fence, ${out(c, best)}`, '2 strokes', () => {
      this.strokes++;
      if (!this.tooMany()) this.dropAt(best);
    }]]);
  },
  // up against a tree, under its branches, or somewhere nasty in the sand: is a drop worth offering? The raised watch always has it
  stuck() {
    const b = this.ball;
    if (!b || !this.round || this.strokes < 1 || (this.crew && this.crew.scr) || this.club.head === 'putter') return false;
    if (this.lie === S.SAND) {
      const g = this.course.gradAt(b.x, b.z, {});
      return !!this.buried || hyp(g.x, g.z) > 0.3;
    }
    const r = this.room(b.x, b.z);
    return r.trunk < 1.5 || r.under > 0;
  },
  unplayable() {
    if (this.state !== 'aim' || !this.round || this.strokes < 1 || this.asking) return;
    const c = this.course, b = { ...this.ball }, sand = this.lie === S.SAND, D = hyp(b.x - c.pin.x, b.z - c.pin.z), L = [];
    let best = null, top = -1e9;
    for (const r of [1, 1.7, CLUB2]) for (let a = 0; a < 6.28; a += 0.26) {
      const x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
      if (hyp(x - c.pin.x, z - c.pin.z) < D - 0.05 || !this.dry(x, z, sand) || (sand && c.surfaceAt(x, z) !== S.SAND)) continue;
      const q = this.room(x, z), v = Math.min(q.trunk, 4) - q.under * 2.5 + (sand ? clamp(-c.dist(x, z, 2), 0, 2) : 0);
      if (v > top) [top, best] = [v, { x, z }];
    }
    const pay = (n, p, tee) => () => {
      this.strokes += n;
      if (!this.tooMany()) this.dropAt(p, tee);
    }, back = this.backOf(b, 3), was = this.prev && this.prevN !== 99 ? { ...this.prev } : null, tee = was && c.surfaceAt(was.x, was.z) === S.TEE;
    L.push(['Play it where it lies', 'No penalty', () => {
      this.pad.show(true);
      this.aimButtons();
      this.shapeBar();
    }, 'yes']);
    if (best) L.push([sand ? 'Two club lengths, in the sand' : 'Two club lengths over', '1 stroke', pay(1, best)]);
    if (back) L.push([`${sand ? 'Out of the sand' : 'Back on the line'}, ${out(c, back)}`, sand ? '2 strokes' : '1 stroke', pay(sand ? 2 : 1, back)]);
    if (was && hyp(was.x - b.x, was.z - b.z) > 4) L.push([tee ? 'Back to the tee' : 'Back where you hit it from', '1 stroke', pay(1, was, tee)]);
    this.pad.show(false);
    this.action();
    this.shapeBar();
    this.choose('Take a drop?', '', L);
  },
};
