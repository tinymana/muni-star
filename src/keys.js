// Keyboard shortcuts for a computer. E does the obvious next thing, Q is the other button, C is clubs, F fixes, Tab is the watch.
import { $ } from './ui.js';

const vis = (e) => e && !e.hidden && !e.disabled && e.getClientRects().length > 0;
const typing = () => document.activeElement && (document.activeElement.tagName === 'SELECT' || (document.activeElement.tagName === 'INPUT' && document.activeElement.type !== 'range'));

export function bindKeys(G) {
  const pc = () => document.body.classList.add('pc');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) pc();
  const scr = $('#screen');
  const buttons = () => [...scr.querySelectorAll('button')].filter(vis);
  const focused = () => (scr.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' ? document.activeElement : null);

  const shot = () => !$('#shot').hidden;
  const press = () => {
    if (shot()) return $('#shot .btn.go').click();
    if (!$('#load').classList.contains('gone')) return void ($('#load .btn.go') && $('#load .btn.go').click());
    if (!$('#face').hidden) return G.lowerWatch();
    if ($('#hud').hidden) {
      const b = focused() || [...scr.querySelectorAll('.btn.go:not([data-noe]), button.item.mine')].find(vis);
      return void (b && b.click());
    }
    if (G.state === 'walk') return void (G.eFn && G.eFn());
    if (G.state === 'drive') return G.dFn ? G.dFn() : G.hopOut();
    if (G.state === 'aim' && G.mode === 'range') return G.openBag();
    if (G.state === 'aim' && vis($('#act'))) $('#act').click();
  };
  const other = () => {
    if (shot()) return $('#shot [data-back]').click();
    if (!$('#face').hidden) return G.lowerWatch();
    if ($('#hud').hidden) return void (vis($('#screen [data-back]')) && $('#screen [data-back]').click());
    const b = [$('#act2'), $('#act')].find((e) => vis(e) && e.dataset.k === 'Q');
    if (b) b.click();
  };
  const move = (dx, dy) => {
    const L = buttons();
    if (!L.length) return;
    const grid = [...scr.querySelectorAll('.bag .btn')], cur = focused(), g = grid.indexOf(cur);
    let n;
    if (g >= 0 && dy) n = grid[g + dy * 4] || (dy > 0 ? L[L.length - 1] : cur);
    else n = L[Math.min(L.length - 1, Math.max(0, L.indexOf(cur) + (dx || dy)))];
    n.focus();
    n.scrollIntoView({ block: 'nearest' });
  };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
    if (shot() && !/^(e|q|escape)$/i.test(e.key)) return;
    const k = e.key.toLowerCase(), hud = !$('#hud').hidden;
    if (!hud && $('#load').classList.contains('gone')) {
      const slide = document.activeElement && document.activeElement.type === 'range';
      const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[k];
      if (d && !slide) {
        pc();
        e.preventDefault();
        return move(...d);
      }
    }
    if (hud && (G.mode === 'range' || G.mode === 'green') && G.state === 'aim' && /^arrow(left|right)$/.test(k)) return G.stepClub(k === 'arrowleft' ? -1 : 1);
    if (hud && G.state === 'fly' && !e.repeat) {
      const d = { arrowleft: [-9, 0], arrowright: [9, 0], arrowup: [0, -9], arrowdown: [0, 9], a: [-9, 0], d: [9, 0], w: [0, -9], s: [0, 9] }[k];
      if (d) return void G.airSpin(...d);
    }
    if (e.repeat) return;
    if (hud && !$('#shape').hidden && /^[1-3]$/.test(k)) return void ($('#shape').children[+k - 1] && $('#shape').children[+k - 1].click());
    if (hud && !$('#emos').hidden && /^[1-6]$/.test(k)) return G.react(+k - 1);
    const f = { t: hud ? () => G.toggleFaces() : null, e: press, q: other, escape: hud && $('#face').hidden && !shot() ? null : other, b: () => vis($('#brag')) && !shot() && $('#brag').click(), x: hud ? () => !$('#mind').hidden && G.think() : null, c: hud ? () => ((vis($('#tagBag')) || (G.state === 'aim' && G.mode === 'range')) && $('#face').hidden ? G.openBag() : G.swapPutter()) : null, f: hud ? () => { if (!$('#tagFind').hidden) G.grab(); else G.fix(); } : null, h: hud ? () => G.honk() : null, v: hud ? () => G.tapped() : null, r: hud ? () => G.state === 'drive' && G.radio.next(e.shiftKey ? -1 : 1) : null }[k];
    if (!f) return;
    pc();
    e.preventDefault();
    G.sfx.unlock();
    f();
  });
  // letting go of a key in another window never reaches us
  addEventListener('blur', () => (G.stick.keys = {}));
}

// put the badge on whichever button E will press
export function badge(walkBag) {
  const set = (id, k) => { const e = $(id); if ((e.dataset.k || '') !== k) e.dataset.k = k; };
  set('#act', walkBag ? 'Q' : 'E');
  set('#act2', walkBag && !$('#act').hidden ? '' : 'Q');
  set('#tagBag', walkBag ? 'E' : 'C');
}
