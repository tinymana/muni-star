// Watch faces. They all tell you the same things; they just do not all keep a straight face about it.
const TAU = Math.PI * 2;
const NARROW = '"Barlow Condensed", Arial Narrow', FAT = 'Kanit, Arial Black';
const CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
// words on the dial, in dial units: nothing at the middle, one at the rim
const pen = (g, R) => (s, x, y, px, col, w = 700, f = NARROW, wide = 0) => {
  g.font = `${w} ${px * R}px ${f}`;
  g.fillStyle = col;
  g.textAlign = 'center';
  if (wide) g.fillText(s, R + x * R, R + y * R, wide * R);
  else g.fillText(s, R + x * R, R + y * R);
};
// which way it blows: straight up is with you, straight down is in your face
export function arrow(g, x, y, l, a, col = '#dfff00') {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = col;
  g.beginPath();
  [[0, -1], [0.72, -0.1], [0.24, -0.1], [0.24, 1], [-0.24, 1], [-0.24, -0.1], [-0.72, -0.1]].forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](u * l, v * l));
  g.fill();
  g.restore();
}
const extra = (o) => [o.plays != null ? `PLAYS ${o.plays}` : '', o.pot ? `$${o.pot}` : ''].filter(Boolean).join('  ');
const rad = (o) => (o.wind.r * Math.PI) / 180;

// the usual arrangement: back, middle, front, with the wind either side of the back number
function usual(g, R, o, c) {
  const T = pen(g, R), hot = c.hot, ink = c.ink, small = c.small || hot, big = c.big || ['italic 800', FAT], lift = (n) => { if (c.glow) { g.shadowColor = c.glow; g.shadowBlur = R * n; } };
  lift(0.05);
  if (o.range) {
    T('RANGE', 0, -0.3, 0.27, ink);
    T(o.last || '--', 0, 0.24, 0.62, hot, ...big);
    T(o.last ? 'yards carry' : 'hit one', 0, 0.52, 0.2, c.dim);
  } else {
    T(`HOLE ${o.n}  PAR ${o.par}`, 0, -0.5, 0.165, c.dim);
    T(o.b, 0, -0.27, 0.23, ink);
    if (o.wind) {
      arrow(g, R - R * 0.44, R - R * 0.35, R * 0.15, rad(o), small);
      T(`${o.wind.mph} MPH`, 0.45, -0.29, 0.165, small);
    }
    T(o.m, 0, 0.21, 0.62, hot, ...big);
    T(o.f, 0, 0.45, 0.23, c.low || ink);
    T(`${o.score}   SHOT ${o.shot}`, 0, o.vs ? 0.61 : 0.66, o.vs ? 0.16 : 0.18, c.low || ink);
    if (o.vs) T(o.vs, 0, 0.745, o.vs.length > 22 ? 0.095 : 0.125, c.lowHot || small);
    if (extra(o)) T(extra(o), 0, -0.655, 0.14, small);
  }
  g.shadowBlur = 0;
  g.shadowColor = 'transparent';
}

// seven segments, the way the good Lord and the eighties intended
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
function segs(g, s, x, y, h, on, off) {
  const w = h * 0.52, t = h * 0.115, step = w + h * 0.19, x0 = x - (step * s.length - h * 0.19) / 2;
  const bar = (ax, ay, len, up) => { g.beginPath(); const q = t / 2; (up ? [[0, q], [q, 0], [t, q], [t, len - q], [q, len], [0, len - q]] : [[q, 0], [len - q, 0], [len, q], [len - q, t], [q, t], [0, q]]).forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](ax + u, ay + v)); g.fill(); };
  [...s].forEach((ch, i) => {
    const X = x0 + i * step, L = SEG[ch] || '', e = t * 0.22, v = (h - t) / 2;
    const at = { a: [X + t / 2 + e, y, w - t - 2 * e], g: [X + t / 2 + e, y + v, w - t - 2 * e], d: [X + t / 2 + e, y + h - t, w - t - 2 * e], f: [X, y + t / 2 + e, v - 2 * e, 1], b: [X + w - t, y + t / 2 + e, v - 2 * e, 1], e: [X, y + t / 2 + v + e, v - 2 * e, 1], c: [X + w - t, y + t / 2 + v + e, v - 2 * e, 1] };
    for (const k in at) {
      g.fillStyle = L.includes(k) ? on : off;
      bar(...at[k]);
    }
  });
}

export const FACES = {
  muni: {
    name: 'Muni Standard', price: 0, text: 'Lime on black. It came with the job.', strap: '#17191c', rim: '#3a3f44', lit: '#8fbf05',
    paint: (g, R, o) => usual(g, R, o, { ink: '#f8edd0', hot: '#dfff00', dim: 'rgba(248,237,208,.78)' }),
  },
  dusk: {
    name: 'Golden Hour', price: 120, text: 'The sun going down behind Mulligan, all round long.', strap: '#5a2247', rim: '#c9824a', lit: '#ff9a3d', bezel: ['#e9b27c', '#6b3247', '#c9824a'],
    under(g, R) {
      const s = g.createLinearGradient(0, R * 0.2, 0, R * 1.4);
      [[0, '#24123f'], [0.45, '#7a2b60'], [0.78, '#d9553f'], [1, '#ffb13d']].forEach(([k, c]) => s.addColorStop(k, c));
      g.fillStyle = s;
      g.fillRect(0, 0, R * 2, R * 2);
      g.fillStyle = '#ffd77a';
      circle(g, R * 1.34, R * 1.27, R * 0.2);
      g.fill();
      // the city, and one palm that got there first
      g.fillStyle = '#1b0d26';
      g.fillRect(0, R * 1.26, R * 2, R);
      [[0.22, 0.1, 0.16], [0.36, 0.14, 0.09], [0.52, 0.1, 0.22], [0.64, 0.16, 0.12], [0.84, 0.09, 0.05], [1.5, 0.13, 0.1], [1.64, 0.1, 0.19], [1.76, 0.14, 0.07]].forEach(([x, w, h]) => g.fillRect(R * x, R * (1.27 - h), R * w, R * h));
      g.strokeStyle = '#1b0d26';
      g.lineWidth = R * 0.022;
      g.beginPath();
      g.moveTo(R * 1.12, R * 1.32);
      g.quadraticCurveTo(R * 1.1, R * 1.2, R * 1.14, R * 1.08);
      g.stroke();
      g.lineWidth = R * 0.018;
      for (const [u, v] of [[-0.13, 0.03], [-0.1, -0.05], [0.02, -0.09], [0.12, -0.03], [0.12, 0.05]]) {
        g.beginPath();
        g.moveTo(R * 1.14, R * 1.08);
        g.quadraticCurveTo(R * (1.14 + u * 0.5), R * (1.05 + v * 0.7), R * (1.14 + u), R * (1.09 + v));
        g.stroke();
      }
    },
    paint: (g, R, o) => usual(g, R, o, { ink: '#fff3da', hot: '#ffffff', small: '#ffd77a', dim: 'rgba(255,243,218,.9)', glow: 'rgba(20,5,30,.95)' }),
  },
  lcd: {
    name: 'Pocket Digital', price: 150, text: 'Water resistant to one lake. Has a button nobody has ever pressed.', strap: '#22262b', rim: '#6f767c', lit: '#9fb08a', bezel: ['#9ba1a6', '#3b4045', '#6f767c'], square: true,
    under(g, R) {
      g.fillStyle = '#aebb98';
      g.fillRect(0, 0, R * 2, R * 2);
      g.fillStyle = 'rgba(24,32,18,.06)';
      for (let i = 0; i < R * 2; i += Math.max(3, Math.round(R * 0.024))) g.fillRect(0, i, R * 2, 1);
    },
    paint(g, R, o) {
      const T = pen(g, R), on = '#18200f', off = 'rgba(24,32,15,.07)', S = (v, x, y, h) => segs(g, String(v), R + x * R, R + y * R, h * R, on, off);
      if (o.range) {
        T('RANGE', 0, -0.4, 0.2, on);
        S(o.last || '---', 0, -0.26, 0.58);
        return T(o.last ? 'YARDS CARRY' : 'HIT ONE', 0, 0.56, 0.17, on);
      }
      T(`HOLE ${o.n}   PAR ${o.par}${extra(o) ? `   ${extra(o)}` : ''}`, 0, -0.56, 0.15, on, 700, NARROW, 1.36);
      g.fillStyle = on;
      g.fillRect(R * 0.32, R * 0.5, R * 1.36, R * 0.016);
      S(o.b, 0, -0.42, 0.18);
      if (o.wind) {
        arrow(g, R * 0.5, R * 0.67, R * 0.11, rad(o), on);
        T(`${o.wind.mph} MPH`, 0.48, -0.28, 0.15, on);
      }
      S(String(o.m).padStart(3, ' '), 0, -0.17, 0.5);
      S(o.f, 0, 0.39, 0.18);
      T(o.score, -0.5, 0.55, 0.19, on);
      T(`SHOT ${o.shot}`, 0.48, 0.55, 0.15, on);
      if (o.vs) T(o.vs, 0, 0.71, 0.115, on, 700, NARROW, 1.36);
    },
  },
  owl: {
    name: 'Night Owl', price: 180, text: 'Red on black, so you keep your night eyes. He is watching the pin too.', strap: '#141014', rim: '#3a1a1a', lit: '#c4201a', bezel: ['#5a3030', '#140a0a', '#3a1a1a'],
    under(g, R) {
      g.fillStyle = '#070303';
      g.fillRect(0, 0, R * 2, R * 2);
      g.strokeStyle = 'rgba(255,60,45,.36)';
      g.lineWidth = R * 0.02;
      for (const s of [-1, 1]) {
        for (const r of [0.34, 0.27]) { circle(g, R + s * R * 0.35, R * 0.98, R * r); g.stroke(); }
        g.beginPath();
        g.moveTo(R + s * R * 0.05, R * 0.72);
        g.quadraticCurveTo(R + s * R * 0.4, R * 0.5, R + s * R * 0.72, R * 0.42);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(R * 0.93, R * 1.2);
      g.lineTo(R, R * 1.36);
      g.lineTo(R * 1.07, R * 1.2);
      g.stroke();
    },
    paint: (g, R, o) => usual(g, R, o, { ink: '#ff7a62', hot: '#ff4a36', dim: 'rgba(255,122,98,.85)', glow: '#070303' }),
  },
  card: {
    name: 'The Scorecard', price: 200, text: 'Paper, pencil, and no eraser.', strap: '#8a5a33', rim: '#c9b58c', lit: '#efe6cf', bezel: ['#e6d6ae', '#8f7a50', '#c9b58c'],
    under(g, R) {
      g.fillStyle = '#f3ecd8';
      g.fillRect(0, 0, R * 2, R * 2);
      g.strokeStyle = 'rgba(28,92,58,.3)';
      g.lineWidth = R * 0.01;
      for (const y of [0.56, 0.8, 1.27, 1.485]) { g.beginPath(); g.moveTo(R * 0.1, R * y); g.lineTo(R * 1.9, R * y); g.stroke(); }
      g.fillStyle = '#1c5c3a';
      g.fillRect(0, 0, R * 2, R * 0.56);
    },
    paint(g, R, o) {
      if (o.range) return usual(g, R, o, { ink: '#f3ecd8', hot: '#2b3038', dim: '#4c5148', big: ['italic 700', NARROW] });
      const T = pen(g, R), gr = '#1c5c3a', lead = '#2b3038', to = parseInt(o.score, 10) || 0;
      if (extra(o)) T(extra(o), 0, -0.655, 0.13, '#e8f5c8');
      T(`HOLE ${o.n}  PAR ${o.par}`, 0, -0.49, 0.165, '#f3ecd8');
      T(o.b, 0, -0.245, 0.22, gr);
      if (o.wind) {
        arrow(g, R * 0.56, R * 0.68, R * 0.105, rad(o), gr);
        T(`${o.wind.mph} MPH`, 0.45, -0.255, 0.155, gr);
      }
      T(o.m, 0, 0.215, 0.6, lead, 'italic 700', NARROW);
      T(o.f, 0, 0.455, 0.22, gr);
      const y = o.vs ? 0.615 : 0.68;
      T(o.score, -0.2, y, 0.18, lead, 'italic 700');
      T(`SHOT ${o.shot}`, 0.2, y - 0.005, 0.15, gr);
      // circled when you are under par, boxed when you are over
      g.strokeStyle = lead;
      g.lineWidth = R * 0.012;
      if (to < 0) { circle(g, R * 0.8, R * (0.945 + y), R * 0.095); g.stroke(); } else if (to > 0) g.strokeRect(R * 0.7, R * (0.86 + y), R * 0.2, R * 0.165);
      if (o.vs) T(o.vs, 0, 0.755, o.vs.length > 22 ? 0.08 : 0.1, gr);
    },
  },
  duck: {
    name: 'Duck o\u2019Clock', price: 300, text: 'One eye on the wind, one eye on the speed, yardage in the beak.', strap: '#f07a1c', rim: '#f5c518', lit: '#ffd21f', bezel: ['#ffe27a', '#c98a00', '#f5c518'],
    under(g, R) {
      g.fillStyle = '#ffd21f';
      g.fillRect(0, 0, R * 2, R * 2);
      g.strokeStyle = '#e0a800';
      g.lineWidth = R * 0.03;
      g.lineCap = 'round';
      for (const a of [-0.22, 0, 0.22]) { g.beginPath(); g.moveTo(R, R * 0.34); g.quadraticCurveTo(R + a * R * 0.4, R * 0.24, R + a * R, R * 0.16); g.stroke(); }
      g.lineCap = 'butt';
    },
    paint(g, R, o) {
      const T = pen(g, R), ink = '#33200a';
      const eye = (x) => { g.fillStyle = '#fff'; circle(g, R + x * R, R * 0.68, R * 0.2); g.fill(); g.strokeStyle = ink; g.lineWidth = R * 0.018; g.stroke(); };
      eye(-0.43);
      eye(0.43);
      if (o.wind) {
        arrow(g, R * 0.57, R * 0.68, R * 0.135, rad(o), ink);
        T(o.wind.mph, 0.43, -0.285, 0.21, ink);
        T('MPH', 0.43, -0.2, 0.085, ink);
      } else for (const x of [-0.41, 0.41]) { g.fillStyle = ink; circle(g, R + x * R, R * 0.7, R * 0.1); g.fill(); g.fillStyle = '#fff'; circle(g, R + x * R + R * 0.035, R * 0.665, R * 0.03); g.fill(); }
      // the beak
      g.fillStyle = '#c4530a';
      g.beginPath();
      g.ellipse(R, R * 1.09, R * 0.64, R * 0.3, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#ff8a1f';
      g.beginPath();
      g.ellipse(R, R * 1.05, R * 0.64, R * 0.29, 0, 0, TAU);
      g.fill();
      if (o.range) {
        T('RANGE', 0, -0.46, 0.2, ink);
        T(o.last || '--', 0, 0.22, 0.5, '#fff', 'italic 800', FAT);
        return T(o.last ? 'yards carry' : 'hit one', 0, 0.58, 0.2, ink);
      }
      T(extra(o) ? `${o.n} / PAR ${o.par}  ${extra(o)}` : `HOLE ${o.n}  PAR ${o.par}`, 0, -0.57, 0.14, ink, 700, NARROW, 1.02);
      T(o.b, 0, -0.275, 0.21, ink);
      g.shadowColor = 'rgba(110,40,0,.9)';
      g.shadowBlur = R * 0.05;
      T(o.m, 0, 0.235, 0.52, '#fff', 'italic 800', FAT);
      g.shadowBlur = 0;
      g.shadowColor = 'transparent';
      T(o.f, 0, 0.545, 0.2, ink);
      T(`${o.score}   SHOT ${o.shot}`, 0, o.vs ? 0.67 : 0.7, o.vs ? 0.13 : 0.16, ink);
      if (o.vs) T(o.vs, 0, 0.77, o.vs.length > 22 ? 0.08 : 0.1, '#8a3a00');
    },
  },
  sonar: {
    name: 'Sonar', price: 350, text: 'Sweeps for the pin. Has also found eleven golf carts in Fog Harbor.', strap: '#1c2b22', rim: '#4a5a50', lit: '#39e07a', bezel: ['#7a8a80', '#16201a', '#4a5a50'], fps: 14,
    under(g, R, now) {
      g.fillStyle = '#03140b';
      g.fillRect(0, 0, R * 2, R * 2);
      g.strokeStyle = 'rgba(70,255,150,.2)';
      g.lineWidth = R * 0.009;
      for (const r of [0.27, 0.54, 0.79]) { circle(g, R, R, R * r); g.stroke(); }
      g.beginPath();
      g.moveTo(R, R * 0.2); g.lineTo(R, R * 1.8); g.moveTo(R * 0.2, R); g.lineTo(R * 1.8, R);
      g.stroke();
      const a = CALM ? 0.6 : (now / 3200) * TAU;
      for (let i = 0; i < 16; i++) {
        g.fillStyle = `rgba(70,255,150,${0.24 * (1 - i / 16) ** 2})`;
        g.beginPath();
        g.moveTo(R, R);
        g.arc(R, R, R * 0.8, a - 0.07 * (i + 1) - Math.PI / 2, a - 0.07 * i - Math.PI / 2 + 0.005);
        g.fill();
      }
      // the pin, dead ahead, brightest just after the sweep goes by
      const f = 1 - (((a % TAU) + TAU) % TAU) / TAU;
      g.fillStyle = `rgba(190,255,215,${0.25 + 0.75 * f})`;
      circle(g, R * 1.27, R * 0.3, R * 0.03);
      g.fill();
    },
    paint: (g, R, o) => usual(g, R, o, { ink: '#9dffc4', hot: '#5dff9d', dim: 'rgba(157,255,196,.85)', glow: '#03140b' }),
  },
  gold: {
    name: 'Clubhouse Gold', price: 450, text: 'A proper dial, a leather strap, and the actual time of day.', strap: '#4a2a18', rim: '#c9a24a', lit: '#f4ecd6', bezel: ['#f6dd94', '#8c6a22', '#d8b45a'], clock: true,
    under(g, R, now) {
      const s = g.createRadialGradient(R, R * 0.8, 0, R, R, R * 0.85);
      s.addColorStop(0, '#fffaf0');
      s.addColorStop(1, '#e6d9b8');
      g.fillStyle = s;
      g.fillRect(0, 0, R * 2, R * 2);
      for (let i = 0; i < 60; i++) {
        if (i < 6 || i > 54 || (i > 24 && i < 36)) continue; // room for the words
        const a = (i / 60) * TAU, big = i % 5 === 0, r = big ? 0.715 : 0.755;
        g.strokeStyle = big ? '#8c6a22' : 'rgba(60,45,20,.45)';
        g.lineWidth = R * (big ? 0.022 : 0.007);
        g.beginPath();
        g.moveTo(R + Math.sin(a) * R * r, R - Math.cos(a) * R * r);
        g.lineTo(R + Math.sin(a) * R * 0.785, R - Math.cos(a) * R * 0.785);
        g.stroke();
      }
      const t = new Date(now), m = t.getMinutes() / 60, H = ((t.getHours() % 12) + m) / 12;
      for (const [k, l, w] of [[H, 0.46, 0.05], [m, 0.7, 0.032]]) {
        g.strokeStyle = 'rgba(140,106,34,.38)';
        g.lineWidth = R * w;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(R, R);
        g.lineTo(R + Math.sin(k * TAU) * R * l, R - Math.cos(k * TAU) * R * l);
        g.stroke();
      }
      g.lineCap = 'butt';
    },
    paint: (g, R, o) => usual(g, R, o, { ink: '#3a2c12', hot: '#1f3d2b', small: '#7a5a14', dim: 'rgba(58,44,18,.85)', big: ['700', 'Georgia, "Times New Roman", serif'], glow: '#fbf4e2' }),
  },
  luna: {
    name: 'Earthrise', price: 600, need: 'moon', text: 'For people who have played the back of beyond.', strap: '#d9dde2', rim: '#aab2bb', lit: '#5aa6ff', bezel: ['#f2f5f8', '#737c86', '#c3cad2'],
    under(g, R) {
      g.fillStyle = '#04060d';
      g.fillRect(0, 0, R * 2, R * 2);
      let s = 7;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`;
        circle(g, r() * R * 2, r() * R * 1.4, R * (0.003 + r() * 0.006));
        g.fill();
      }
      // home
      g.save();
      circle(g, R * 1.46, R * 1.14, R * 0.17);
      g.clip();
      g.fillStyle = '#2b6fd0';
      g.fillRect(0, 0, R * 2, R * 2);
      g.fillStyle = '#4fae62';
      [[1.41, 1.09, 0.07, 0.045, 0.5], [1.53, 1.17, 0.05, 0.08, 0.2], [1.4, 1.22, 0.05, 0.03, 0]].forEach(([x, y, a, b, t]) => { g.beginPath(); g.ellipse(R * x, R * y, R * a, R * b, t, 0, TAU); g.fill(); });
      g.fillStyle = 'rgba(4,6,13,.72)';
      circle(g, R * 1.55, R * 1.19, R * 0.17);
      g.fill();
      g.restore();
      const G = g.createLinearGradient(0, R * 1.25, 0, R * 1.8);
      G.addColorStop(0, '#6d727a');
      G.addColorStop(1, '#2b2e34');
      g.fillStyle = G;
      circle(g, R, R * 3.02, R * 1.74);
      g.fill();
    },
    paint: (g, R, o) => usual(g, R, o, { ink: '#e8eef6', hot: '#ffffff', small: '#8cc4ff', lowHot: '#cfe6ff', dim: 'rgba(232,238,246,.85)', glow: 'rgba(4,6,13,.95)' }),
  },
  purse: {
    name: 'The Whole Purse', price: 2500, text: 'Solid gold, real diamonds, tells the same yardage as the free one.', strap: '#d8a52a', rim: '#ffd75a', lit: '#fff2b0', bezel: ['#fff0a8', '#a87408', '#ffd75a'], fps: 10,
    under(g, R) {
      const s = g.createRadialGradient(R, R * 0.7, 0, R, R, R * 0.85);
      s.addColorStop(0, '#2c1e06');
      s.addColorStop(1, '#0d0801');
      g.fillStyle = s;
      g.fillRect(0, 0, R * 2, R * 2);
    },
    // the stones go round the rim, out of the way of the numbers
    rim_(g, R, now) {
      const n = 36, t = CALM ? 0 : now / 700;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, x = R + Math.sin(a) * R * 0.87, y = R - Math.cos(a) * R * 0.87, k = 0.5 + 0.5 * Math.sin(t * 3 + i * 2.4);
        g.fillStyle = '#8fb4c8';
        circle(g, x, y, R * 0.034);
        g.fill();
        g.fillStyle = `rgba(255,255,255,${0.45 + 0.55 * k})`;
        circle(g, x - R * 0.006, y - R * 0.006, R * 0.022);
        g.fill();
        if (k > 0.93) {
          g.strokeStyle = 'rgba(255,255,255,.95)';
          g.lineWidth = R * 0.008;
          g.beginPath();
          g.moveTo(x - R * 0.06, y); g.lineTo(x + R * 0.06, y); g.moveTo(x, y - R * 0.06); g.lineTo(x, y + R * 0.06);
          g.stroke();
        }
      }
    },
    paint: (g, R, o) => usual(g, R, o, { ink: '#fff0b8', hot: '#ffd23a', dim: 'rgba(255,240,184,.85)' }),
  },
};
export const faceOf = (id) => FACES[id] || FACES.muni;

// the case, the strap and the empty glass
export function shell(g, R, f = FACES.muni) {
  g.clearRect(0, 0, R * 2, R * 2);
  const [a, b, c] = f.bezel || ['#5d6266', '#1c1e20', '#3f4346'], lg = g.createLinearGradient(0, 0, R * 2, R * 2);
  lg.addColorStop(0, a);
  lg.addColorStop(0.45, b);
  lg.addColorStop(1, c);
  g.fillStyle = f.strap;
  g.beginPath();
  g.roundRect(R * 0.52, 0, R * 0.96, R * 2, R * 0.16);
  g.fill();
  g.fillStyle = lg;
  g.beginPath();
  if (f.square) g.roundRect(R * 0.12, R * 0.12, R * 1.76, R * 1.76, R * 0.26);
  else g.arc(R, R, R * 0.93, 0, TAU);
  g.fill();
  g.fillStyle = '#050807';
  glass(g, R, f, 0.81);
  g.fill();
}
export function glass(g, R, f, r = 0.8) {
  g.beginPath();
  if (f.square) g.roundRect(R * (1 - r + 0.04), R * (1 - r + 0.04), R * (r - 0.04) * 2, R * (r - 0.04) * 2, R * 0.12);
  else g.arc(R, R, R * r, 0, TAU);
}
// what has to change before it is worth drawing again
export const beat = (f, now) => (f.clock ? Math.floor(now / 60000) : f.fps && !CALM ? Math.floor((now / 1000) * f.fps) : 0);
export function drawFace(g, R, f, o, now = Date.now()) {
  shell(g, R, f);
  if (f.under) {
    g.save();
    glass(g, R, f, 0.81);
    g.clip();
    f.under(g, R, now);
    g.restore();
  }
  f.paint(g, R, o);
  if (f.rim_) f.rim_(g, R, now);
}
