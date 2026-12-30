// The marker pen by the register: draw on your ball, so you know it when you find it.
import { Menus, h } from './ui.js';
import { INKS, INK, FULL, at64, strokes, drawMark, initials, markOf } from './ball.js';

const S = 300; // how big the drawing is, on a double-sharp canvas
Object.assign(Menus.prototype, {
  marker(back) {
    const G = this.g, C = G.career, g = C.g, orb = C.wear.ball || (g.goldBall ? 'gold' : null), cv = h('canvas', { width: S * 2, height: S * 2, 'aria-label': 'Your ball, up close. Draw on it.' }), x = cv.getContext('2d'), under = new Image(), small = h('img', { alt: 'Your ball', width: 92, height: 92 }), tip = h('p', { class: 'tip', role: 'status' }), row = h('div', { class: 'tabs' }), inks = h('div', { class: 'inks' }), acts = h('div', { class: 'cols' });
    let L = strokes(markOf(g)), tool = 'Pen', ink = 0, live = null, T = 0;
    const paint = () => {
      x.clearRect(0, 0, S * 2, S * 2);
      if (under.width) x.drawImage(under, 0, 0, S * 2, S * 2);
      drawMark(x, [...L, ...(live && live.length > 4 ? [live] : [])].join('.'), S, S, S * 2);
    }, keep = () => {
      g.mark = L.join('.');
      C.save();
      paint();
      draw();
      clearTimeout(T);
      T = setTimeout(() => {
        G.repaint();
        G.studio.ball(orb, g.mark).then((u) => (small.src = u)).catch(() => {});
      }, 160);
    }, add = (t) => {
      if ([...L, t].join('.').length > FULL) return void (tip.textContent = 'The pen is out of ink. Wipe something off first.');
      L.push(t);
      G.sfx.tick();
      keep();
    };
    // the line and the initials are there or they are not. Tapping again takes them off, or changes their color
    const flip = (k, t) => {
      const i = L.findIndex((q) => q[1] === k), same = i >= 0 && L[i] === t;
      if (i >= 0) L.splice(i, 1);
      if (same) {
        G.sfx.tick();
        return keep();
      }
      add(t);
    };
    const draw = () => {
      const has = (k) => L.some((q) => q[1] === k);
      row.replaceChildren(...[['Pen'], ['Dot'], ['Line', 'l'], ['Initials', 't']].map(([t, k]) => h('button', { 'aria-pressed': String(k ? has(k) : tool === t), onclick: () => {
        if (t === 'Line') return flip('l', `${ink}l`);
        if (t === 'Initials') return flip('t', `${ink}t${initials(g.name)}`);
        tool = t;
        G.sfx.tick();
        draw();
      } }, t)));
      inks.replaceChildren(...INKS.map((c, i) => h('button', { style: `background:${c}`, 'aria-label': `${INK[i]} pen`, 'aria-pressed': String(i === ink), onclick: () => { ink = i; G.sfx.tick(); draw(); } })));
      acts.replaceChildren(h('button', { class: 'btn', disabled: !L.length || null, onclick: () => { L.pop(); G.sfx.tick(); keep(); } }, 'Undo'), h('button', { class: 'btn', disabled: !L.length || null, onclick: () => { L = []; G.sfx.mend('tamp'); keep(); } }, 'Wipe it clean'));
      tip.textContent = L.length ? 'The line points where you aim. Your friends can see all of this.' : 'A clean ball looks like everybody else\u2019s.';
    };
    const spot = (e) => { const b = cv.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 63, ((e.clientY - b.top) / b.height) * 63]; };
    let last = null;
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      G.sfx.unlock();
      const p = spot(e);
      if (tool === 'Dot') return add(`${ink}d${at64(...p)}`);
      try { cv.setPointerCapture(e.pointerId); } catch (q) { /* a test */ }
      live = `${ink}p${at64(...p)}`;
      last = p;
      paint();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!live) return;
      const p = spot(e);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5 || L.join('.').length + live.length > FULL - 4) return;
      live += at64(...p);
      last = p;
      paint();
    });
    const up = () => {
      if (!live) return;
      const t = live;
      live = null;
      add(t);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    under.onload = paint;
    G.studio.ball(orb, '', true).then((u) => (under.src = u)).catch(() => {});
    G.studio.ball(orb, markOf(g)).then((u) => (small.src = u)).catch(() => {});
    this.page('Mark your ball', h('div', { class: 'pen' }, h('p', {}, 'So you know it when you find it.'), small), h('div', { class: 'ballpad' }, cv), inks, row, acts, tip, h('button', { class: 'btn go wide', style: 'margin-top:14px', onclick: () => (back ? back() : this.shop()) }, 'Done'));
    paint();
    draw();
  },
});
