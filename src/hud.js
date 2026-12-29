// DOM heads-up display, the swing stick and the minimap.

import { clamp, toPar } from './util.js';
import { S } from './course.js';

const $ = (id) => document.getElementById(id);

// The swing stick. Pull down = backswing, flick up = downswing.
export class SwingPad {
  constructor() {
    this.el = $('pad');
    this.track = $('track');
    this.knob = $('knob');
    this.fill = $('fill');
    this.pct = $('padPct');
    this.pinTick = $('pinTick');
    this.enabled = false;
    this.phase = 'idle'; // idle | back | fwd
    this.pull = 0;
    this.maxPull = 0;
    this.progress = 0;
    this.dev = 0;
    this.released = false;
    this.pointer = null;
    this.onStart = this.onDown = this.onCancel = () => {};
    this.label = 'PULL';
    this.pinP = 1;

    this.el.addEventListener('pointerdown', (e) => this.down(e));
    this.el.addEventListener('pointermove', (e) => this.move(e));
    const up = (e) => this.up(e);
    this.el.addEventListener('pointerup', up);
    this.el.addEventListener('pointercancel', up);
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.layout();
  }

  layout() {
    const h = this.track.clientHeight || 218;
    this.knobH = this.knob.offsetHeight || 58;
    this.travel = Math.max(h - this.knobH - 24, 60);
    this.setPin(this.pinP);
    this.render();
  }

  setEnabled(on) {
    this.enabled = on;
    this.el.style.opacity = on ? '1' : '0.45';
    if (!on) this.reset();
  }

  setPin(p) {
    this.pinP = p;
    this.pinTick.style.top = `${clamp(p, 0, 1.12) * this.travel + this.knobH / 2}px`;
  }

  reset() {
    this.phase = 'idle';
    this.pull = 0;
    this.maxPull = 0;
    this.progress = 0;
    this.dev = 0;
    this.released = false;
    if (this.pointer !== null) {
      try {
        this.el.releasePointerCapture(this.pointer);
      } catch (e) {
        /* already released */
      }
    }
    this.pointer = null;
    this.el.classList.remove('live');
    this.render();
  }

  down(e) {
    if (!this.enabled || this.phase !== 'idle') return;
    e.preventDefault();
    this.pointer = e.pointerId;
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch (err) {
      /* synthetic events */
    }
    this.y0 = e.clientY;
    this.x0 = e.clientX;
    this.phase = 'back';
    this.pull = 0;
    this.maxPull = 0;
    this.yMax = e.clientY;
    this.xMax = e.clientX;
    this.el.classList.add('live');
    this.onStart();
    this.render();
  }

  move(e) {
    if (e.pointerId !== this.pointer) return;
    const y = e.clientY;
    const x = e.clientX;
    if (this.phase === 'back') {
      this.pull = clamp((y - this.y0) / this.travel, 0, 1.12);
      if (y >= this.yMax) {
        this.yMax = y;
        this.xMax = x;
        this.maxPull = this.pull;
      } else if (this.maxPull > 0.05 && y < this.yMax - 12) {
        this.phase = 'fwd';
        this.tRev = performance.now();
        this.onDown(this.maxPull);
      }
    }
    if (this.phase === 'fwd') {
      const upPx = this.yMax - y;
      const need = Math.max(this.maxPull * this.travel * 0.85, 30);
      this.progress = clamp(upPx / need, 0, 1);
      if (upPx > 6) this.dev = Math.atan2(x - this.xMax, upPx);
      this.pull = clamp((y - this.y0) / this.travel, 0, 1.12);
    }
    this.render();
  }

  up(e) {
    if (e.pointerId !== this.pointer) return;
    if (this.phase === 'back') {
      this.reset();
      this.onCancel();
    } else if (this.phase === 'fwd') {
      this.released = true;
    }
  }

  render() {
    const p = this.phase === 'idle' ? 0 : this.pull;
    this.knob.style.transform = `translateY(${p * this.travel}px)`;
    this.fill.style.height = `${p * this.travel + this.knobH / 2}px`;
    this.fill.classList.toggle('hot', p > 1.005);
    const shown = this.phase === 'fwd' ? this.maxPull : p;
    this.pct.textContent = this.phase === 'idle' ? this.label : `${Math.round(shown * 100)}`;
  }
}

const MAP_COLORS = [];
MAP_COLORS[S.ROUGH] = [44, 84, 34];
MAP_COLORS[S.FAIRWAY] = [92, 156, 58];
MAP_COLORS[S.FRINGE] = [120, 186, 78];
MAP_COLORS[S.GREEN] = [158, 222, 106];
MAP_COLORS[S.SAND] = [234, 220, 168];
MAP_COLORS[S.WATER] = [58, 124, 182];
MAP_COLORS[S.TEE] = [158, 222, 106];
MAP_COLORS[S.OB] = [24, 44, 22];

export class Hud {
  constructor() {
    this.el = $('hud');
    this.pad = new SwingPad();
    this.map = $('minimap');
    this.mapCtx = this.map.getContext('2d');
    this.calloutTimer = 0;
    this.tagTimer = 0;
    this.hintTimer = 0;
  }

  show(on) {
    this.el.classList.toggle('hidden', !on);
    if (on) this.pad.layout();
  }

  controls(on) {
    $('controls').style.visibility = on ? 'visible' : 'hidden';
  }

  setHole(n, par, yards) {
    $('holeNum').textContent = `HOLE ${n}`;
    $('holeSub').textContent = `PAR ${par} · ${yards} YDS`;
  }

  setScore(total, shot) {
    $('scTotal').textContent = toPar(total);
    $('scShot').textContent = `SHOT ${shot}`;
  }

  // rel: wind heading relative to where the camera looks (0 = straight downwind)
  setWind(mph, rel) {
    $('windMph').textContent = `${mph} MPH`;
    $('windArrow').style.transform = `rotate(${rel}rad)`;
  }

  setPin(dist, sub) {
    $('pinDist').textContent = dist;
    $('pinSub').textContent = sub;
  }

  setClub(name, dist) {
    $('clubName').textContent = name;
    $('clubDist').textContent = dist;
  }

  setLie(name, sub) {
    $('lieName').textContent = name;
    $('lieSub').textContent = sub;
  }

  flight(text, sub) {
    const el = $('flightInfo');
    if (text === null) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    $('flightDist').textContent = text;
    if (sub !== undefined) $('flightSub').textContent = sub;
  }

  callout(text, sub = '', good = false, ms = 2200) {
    const el = $('callout');
    el.innerHTML = '';
    el.append(text);
    if (sub) {
      const s = document.createElement('span');
      s.className = 'sub';
      s.textContent = sub;
      el.append(s);
    }
    el.classList.toggle('good', good);
    el.classList.add('show');
    clearTimeout(this.calloutTimer);
    this.calloutTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  swingTag(text, ms = 1500) {
    const el = $('swingTag');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.tagTimer);
    this.tagTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  hint(text, ms = 4500) {
    const el = $('hint');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  intro(course, hole) {
    const el = $('introCard');
    if (!hole) {
      el.classList.add('hidden');
      return;
    }
    $('introCourse').textContent = course.name.toUpperCase();
    $('introHole').textContent = `HOLE ${hole.def.n}`;
    $('introSub').textContent = `PAR ${hole.def.par} · ${hole.yards} YARDS`;
    el.classList.remove('hidden');
  }

  loading(course, def) {
    const el = $('loading');
    if (!def) {
      el.classList.add('hidden');
      return;
    }
    el.className = `overlay h${def.n}`;
    $('loadCourse').textContent = course.name.toUpperCase();
    $('loadHole').textContent = `HOLE ${def.n}`;
    $('loadSub').textContent = `PAR ${def.par}`;
  }

  scorecard(course, holes, scores, best, isBest) {
    const t = $('cardTable');
    t.innerHTML = '';
    const row = (label, cells, cls) => {
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = label;
      tr.append(th);
      cells.forEach((c, i) => {
        const td = document.createElement('td');
        if (i === cells.length - 1) td.className = 'tot';
        if (typeof c === 'object') {
          const sp = document.createElement('span');
          sp.textContent = c.v;
          if (c.cls) sp.className = c.cls;
          td.append(sp);
        } else td.textContent = c;
        tr.append(td);
      });
      if (cls) tr.className = cls;
      t.append(tr);
    };
    const pars = holes.map((h) => h.par);
    const totPar = pars.reduce((a, b) => a + b, 0);
    const tot = scores.reduce((a, b) => a + b, 0);
    row('HOLE', [...holes.map((h) => h.n), 'TOT']);
    row('PAR', [...pars, totPar]);
    row('YOU', [...scores.map((s, i) => ({ v: s, cls: s < pars[i] ? 'under' : s > pars[i] ? 'over' : '' })), tot]);
    $('cardTitle').textContent = `${toPar(tot - totPar)} · ${tot} STROKES`;
    $('cardNote').textContent = isBest ? 'NEW PERSONAL BEST' : best ? `PERSONAL BEST ${toPar(best - totPar)}` : '';
    $('card').classList.remove('hidden');
  }

  // ----- minimap -----

  buildMinimap(hole) {
    const B = hole.bounds;
    const step = 2;
    const w = Math.floor((B.x1 - B.x0) / step);
    const h = Math.floor((B.z1 - B.z0) / step);
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const g = off.getContext('2d');
    const img = g.createImageData(w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const c = MAP_COLORS[hole.surfaceAt(B.x0 + (i + 0.5) * step, B.z0 + (j + 0.5) * step)];
        const o = (j * w + i) * 4;
        img.data[o] = c[0];
        img.data[o + 1] = c[1];
        img.data[o + 2] = c[2];
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = 'rgba(16,40,16,0.75)';
    for (const t of hole.trees) {
      g.beginPath();
      g.arc((t.x - B.x0) / step, (t.z - B.z0) / step, Math.max(t.r / step, 1), 0, 6.3);
      g.fill();
    }
    this.mapImg = off;
    this.mapStep = step;
    this.mapHole = hole;
    // crop to the part of the hole that matters
    this.crop = { x: w * 0.1, y: (30 / step) | 0, w: w * 0.8, h: h - (30 + 20) / step };
    const scale = 2;
    this.map.width = Math.round(74 * scale);
    this.map.height = Math.round((74 * scale * this.crop.h) / this.crop.w);
    this.map.style.height = `${(74 * this.crop.h) / this.crop.w}px`;
  }

  drawMinimap(ball, heading, land) {
    if (!this.mapImg) return;
    const g = this.mapCtx;
    const c = this.crop;
    const W = this.map.width;
    const H = this.map.height;
    const B = this.mapHole.bounds;
    const sx = W / c.w;
    const sy = H / c.h;
    const X = (x) => ((x - B.x0) / this.mapStep - c.x) * sx;
    const Y = (z) => ((z - B.z0) / this.mapStep - c.y) * sy;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.mapImg, c.x, c.y, c.w, c.h, 0, 0, W, H);
    const pin = this.mapHole.pin;
    if (heading !== null) {
      g.strokeStyle = 'rgba(223,255,0,0.9)';
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(X(ball.x), Y(ball.z));
      const len = land ? Math.hypot(land.x - ball.x, land.z - ball.z) : 200;
      g.lineTo(X(ball.x + Math.sin(heading) * len), Y(ball.z - Math.cos(heading) * len));
      g.stroke();
      g.setLineDash([]);
      if (land) {
        g.beginPath();
        g.arc(X(land.x), Y(land.z), 4.5, 0, 6.3);
        g.stroke();
      }
    }
    // pin
    g.fillStyle = '#d9261c';
    g.strokeStyle = '#fff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(X(pin.x), Y(pin.z));
    g.lineTo(X(pin.x), Y(pin.z) - 12);
    g.stroke();
    g.fillRect(X(pin.x), Y(pin.z) - 12, 8, 5);
    // ball
    g.fillStyle = '#fff';
    g.strokeStyle = '#04170c';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(X(ball.x), Y(ball.z), 4, 0, 6.3);
    g.fill();
    g.stroke();
  }
}
