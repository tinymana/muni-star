// Bragging rights: spots a good shot, re-shoots it with a tracer, and hands you a picture to share.
import * as THREE from 'three';
import { $, h } from './ui.js';
import { CLUBS } from './physics.js';
import { S, courseInfo } from './course.js';
import { sunShade } from './human.js';
import { toYards, toFeet, toPar, scoreName } from './util.js';

const W = 1080, H = 1350, LINK = 'https://tinymana.github.io/muni-star/';
const cap = (t) => t.replace(/!/g, '').toLowerCase().replace(/^./, (x) => x.toUpperCase());
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Brag {
  constructor(game) {
    this.g = game;
    this.now = null;
    $('#brag').addEventListener('click', () => this.open(this.now));
  }

  // everything needed to stage the shot again later
  take(head, sub) {
    const g = this.g, f = g.fly, q = g.hole;
    return { head, sub, path: f.path.slice(), from: { ...g.prev }, aim: Math.atan2(f.dir.x, -f.dir.z), ci: g.ci, putt: f.putt, tee: f.fromTee, pin: { ...g.course.pin }, hole: `Hole ${q.n}, ${q.name}`, look: g.man.look };
  }
  club() {
    return this.g.clubName(this.g.ci).toLowerCase();
  }
  // the ball stopped somewhere
  rest(d, surf, yds) {
    const g = this.g, f = g.fly, from = Math.round(toYards(f.d0)), ft = Math.max(1, Math.round(toFeet(d)));
    if (f.putt) return;
    // only when it is the best you have ever hit
    if (surf === S.GREEN && from >= 60 && this.best('near', d, 2.45, true)) this.offer(this.take(ft === 1 ? '1 foot away' : `${ft} feet away`, `My closest yet, from ${from} yards with the ${this.club()}`));
    else if (f.fromTee && g.hole.par > 3 && surf === S.FAIRWAY && this.best(g.moon ? 'moon' : 'drive', yds, g.moon ? 470 : 265)) this.offer(this.take(`${yds} yards`, 'My longest drive yet'));
  }
  // the ball went in
  holed(strokes, par) {
    const f = this.g.fly, ft = Math.round(toFeet(f.d0)), from = Math.round(toYards(f.d0)), how = f.putt ? `${ft}-foot putt` : `Holed from ${from} yards with the ${this.club()}`;
    if (strokes === 1 || strokes <= par - 2) this.offer(this.take(cap(scoreName(strokes, par)), how));
    else if (f.putt && this.best('putt', ft, 25)) this.offer(this.take(`${ft}-foot putt`, `My longest yet, for ${cap(scoreName(strokes, par)).toLowerCase()}`));
    else if (!f.putt && from >= 30) this.offer(this.take('Holed it', `From ${from} yards with the ${this.club()}`));
  }
  // is it the best this golfer has done? The first one counts only when it is good for anybody
  best(k, v, good, low) {
    const C = this.g.career, p = C.g.pb || (C.g.pb = {}), was = p[k], up = was === undefined || (low ? v < was : v > was);
    if (up) p[k] = low ? Math.round(v * 100) / 100 : v;
    if (!up || !(low ? v <= good : v >= good)) return false;
    // a golfer's first few rounds are nothing but bests, so leave a gap between them
    const r = this.g.round, at = r ? r.i : 0;
    if (r && r.best !== undefined && at - r.best < 3) return false;
    if (r) r.best = at;
    return true;
  }
  offer(b) {
    this.now = b;
    const e = $('#brag');
    e.hidden = false;
    e.classList.remove('pop');
    void e.offsetWidth;
    e.classList.add('pop');
    clearTimeout(this.tm);
    this.tm = setTimeout(() => this.clear(), 12000);
  }
  clear() {
    this.now = null;
    $('#brag').hidden = true;
  }

  // a glowing tube whose thickness holds up at a distance
  tracer(path, cam) {
    const P = path.map((p) => V(p[0], p[1] + 0.03, p[2])), n = 6, pos = [], idx = [], d = V(), s = V(), u = V();
    P.forEach((p, i) => {
      d.subVectors(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)]).normalize();
      s.crossVectors(d, V(0, 1, 0));
      if (s.lengthSq() < 1e-6) s.set(1, 0, 0);
      s.normalize();
      u.crossVectors(s, d);
      const r = Math.max(0.006, p.distanceTo(cam) * 0.0021) * Math.min(1, 0.25 + i / 6);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        pos.push(p.x + (s.x * Math.cos(a) + u.x * Math.sin(a)) * r, p.y + (s.y * Math.cos(a) + u.y * Math.sin(a)) * r, p.z + (s.z * Math.cos(a) + u.z * Math.sin(a)) * r);
        if (i) {
          const o = (i - 1) * n, k2 = (k + 1) % n;
          idx.push(o + k, o + k2, o + n + k, o + k2, o + n + k2, o + n + k);
        }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.4, 0.12), fog: false, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 99;
    m.frustumCulled = false;
    return m;
  }

  // one frame of the game at poster size, staged as TV would show it
  photo(b) {
    const g = this.g, w = g.world, m = g.man, r = g.r, c = g.course, cam = new THREE.PerspectiveCamera(50, W / H, 0.12, 3000), out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const was = { me: g.me, ball: g.ball, aim: g.aim, ci: g.ci, club: g.club, par: m.root.parent, pos: m.root.position.clone(), rot: m.root.rotation.clone(), vis: m.root.visible, cv: g.clubMesh.visible, bv: w.ball.visible, tv: w.tee.visible, bp: w.ball.position.clone(), beacon: g.beacon.visible, sun: sunShade.value, minBall: w.minBall, flags: w.pinFlags.map((f) => f.visible) };
    let trail = null;
    try {
      w.scene.add(m.root);
      m.root.visible = true;
      m.fadeT = 0;
      g.beacon.visible = w.tee.visible = g.line.visible = false;
      let focus;
      if (b.path) {
        g.ball = { ...b.from };
        g.aim = b.aim;
        g.gripClub(CLUBS[b.ci]);
        g.placeAddress();
        m.swing('thru', b.putt ? 0.75 : 1, b.putt ? 0.5 : 1);
        g.clubMesh.visible = true;
        g.placeClub();
        focus = m.root.position.clone();
        const dx = Math.sin(b.aim), dz = -Math.cos(b.aim), y = c.heightAt(b.from.x, b.from.z), L = m.side, far = b.putt ? Math.max(3, Math.hypot(b.pin.x - b.from.x, b.pin.z - b.from.z)) : 60, back = b.putt ? 4.0 : 5.5;
        cam.position.set(b.from.x - dx * back - dz * 0.25 * L, y + (b.putt ? 1.75 : 1.25), b.from.z - dz * back + dx * 0.25 * L);
        cam.position.y = Math.max(cam.position.y, c.heightAt(cam.position.x, cam.position.z) + 0.5);
        cam.fov = b.putt ? 53 : 58;
        // keep the top of the flight in the picture
        const top = b.path.reduce((a, p) => Math.max(a, (p[1] - cam.position.y) / Math.max(4, Math.hypot(p[0] - cam.position.x, p[2] - cam.position.z))), 0), pitch = b.putt ? -0.13 : Math.min(0.32, Math.max(0.05, Math.atan(top) - 0.24));
        cam.lookAt(cam.position.x + dx * far, cam.position.y + Math.tan(pitch) * far, cam.position.z + dz * far);
        w.ball.visible = false;
        trail = this.tracer(b.path, cam.position);
        w.scene.add(trail);
      } else {
        // the round is over: golfer and cart
        const K = g.cart, a = K.yaw + 0.62;
        g.me = { x: K.x + Math.cos(K.yaw) * 1.35 + Math.sin(K.yaw) * 0.6, z: K.z - Math.sin(K.yaw) * 1.35 + Math.cos(K.yaw) * 0.6, yaw: a };
        g.stand();
        m.idle(1);
        g.clubMesh.visible = w.ball.visible = false;
        focus = m.root.position.clone();
        const y = c.heightAt(g.me.x, g.me.z), mx = K.x * 0.55 + g.me.x * 0.45, mz = K.z * 0.55 + g.me.z * 0.45;
        cam.position.set(mx + Math.sin(a) * 6, Math.max(y + 1.35, c.heightAt(mx + Math.sin(a) * 6, mz + Math.cos(a) * 6) + 0.5), mz + Math.cos(a) * 6);
        cam.fov = 43;
        cam.lookAt(mx, y + 0.55, mz);
      }
      m.root.updateMatrixWorld(true);
      sunShade.value = c.sunAt(focus.x, focus.y + 1, focus.z, w.sun);
      w.shadowBox(b.path ? 3.4 : 5);
      w.minBall = 1;
      cam.setViewOffset(W, H, 0, b.path ? 150 : 60, W, H); // lift the scene clear of the lettering
      r.setPixelRatio(1);
      r.setSize(W, H, false);
      w.resize(W, H);
      w.render(0.001, cam, focus);
      w.render(0.001, cam, focus);
      out.getContext('2d').drawImage(r.domElement, 0, 0, W, H);
    } finally {
      if (trail) {
        trail.removeFromParent();
        trail.geometry.dispose();
        trail.material.dispose();
      }
      Object.assign(g, { me: was.me, ball: was.ball, aim: was.aim, ci: was.ci, club: was.club });
      if (was.club) g.gripClub(was.club);
      if (was.par) was.par.add(m.root);
      m.root.position.copy(was.pos);
      m.root.rotation.copy(was.rot);
      m.root.visible = was.vis;
      g.clubMesh.visible = was.cv;
      w.ball.visible = was.bv;
      w.tee.visible = was.tv;
      w.ball.position.copy(was.bp);
      w.minBall = was.minBall;
      g.beacon.visible = was.beacon;
      sunShade.value = was.sun;
      w.pinFlags.forEach((f, i) => (f.visible = was.flags[i]));
      g.lineDirty = true;
      g.resize();
    }
    return out;
  }

  async poster(b) {
    const g = this.g, cv = this.photo(b), x = cv.getContext('2d'), info = courseInfo(g.course.id), who = g.career.g ? g.career.g.name : '';
    try {
      await Promise.all(['italic 800 100px Kanit', '700 40px "Barlow Condensed"', '600 40px "Barlow Condensed"'].map((f) => document.fonts.load(f)));
    } catch (e) { /* the fallback fonts will do */ }
    let q = x.createLinearGradient(0, H * 0.56, 0, H);
    q.addColorStop(0, 'rgba(4,23,12,0)');
    q.addColorStop(0.55, 'rgba(4,23,12,0.78)');
    q.addColorStop(1, 'rgba(4,23,12,0.96)');
    x.fillStyle = q;
    x.fillRect(0, H * 0.56, W, H * 0.44);
    q = x.createLinearGradient(0, 0, 0, 260);
    q.addColorStop(0, 'rgba(4,23,12,0.55)');
    q.addColorStop(1, 'rgba(4,23,12,0)');
    x.fillStyle = q;
    x.fillRect(0, 0, W, 260);
    const logo = $('#load img');
    if (logo && logo.naturalWidth) x.drawImage(logo, 52, 48, 250, (250 * logo.naturalHeight) / logo.naturalWidth);
    const base = b.card ? H - 330 : H - 212;
    let z = 168;
    do x.font = `italic 800 ${(z -= 6)}px Kanit, "Arial Black", sans-serif`; while (x.measureText(b.head).width > W - 116 && z > 60);
    x.textBaseline = 'alphabetic';
    x.fillStyle = 'rgba(4,23,12,0.85)';
    x.fillText(b.head, 58, base + 7);
    x.fillStyle = '#dfff00';
    x.fillText(b.head, 52, base);
    x.fillStyle = '#f8edd0';
    x.font = '700 50px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.fillText(b.sub, 56, base + 66, W - 112);
    if (b.card) this.card(x, b.card, base + 100);
    x.fillStyle = 'rgba(248,237,208,0.25)';
    x.fillRect(56, H - 108, W - 112, 2);
    x.font = '700 38px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.fillStyle = '#f8edd0';
    x.fillText(who, 56, H - 56, 420);
    x.textAlign = 'right';
    x.font = '600 34px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.fillStyle = 'rgba(248,237,208,0.8)';
    x.fillText([b.hole, info.name].filter(Boolean).join('  ·  '), W - 56, H - 56, 560);
    return cv;
  }
  card(x, k, y) {
    const n = k.me.length, w = (W - 112) / (n + 1);
    x.textAlign = 'center';
    [...k.me, k.me.reduce((a, v) => a + v, 0)].forEach((v, i) => {
      const cx = 56 + w * (i + 0.5), d = i < n ? v - k.pars[i] : 0;
      x.font = '600 28px "Barlow Condensed", "Arial Narrow", sans-serif';
      x.fillStyle = 'rgba(248,237,208,0.6)';
      x.fillText(i < n ? String(i + 1) : 'Total', cx, y + 26);
      if (i < n && d) {
        x.strokeStyle = d < 0 ? '#dfff00' : 'rgba(248,237,208,0.6)';
        x.lineWidth = 3;
        x.beginPath();
        if (d < 0) x.arc(cx, y + 70, 28, 0, 7);
        else x.rect(cx - 26, y + 44, 52, 52);
        x.stroke();
      }
      x.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif';
      x.fillStyle = i < n && d >= 0 ? '#f8edd0' : '#dfff00';
      x.fillText(String(v), cx, y + 86);
    });
    x.textAlign = 'left';
  }

  async open(b) {
    if (!b || this.opening) return;
    this.opening = true;
    const g = this.g, box = $('#shot');
    g.sfx.shutter();
    g.busy = true;
    try {
      const cv = await this.poster(b), blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.92)), file = new File([blob], 'muni-star.jpg', { type: 'image/jpeg' }), url = URL.createObjectURL(blob);
      const text = `${b.head}. ${b.sub}${b.hole ? `, ${b.hole}` : ''}, ${courseInfo(g.course.id).name}. Beat that: ${LINK}`;
      const can = !!(navigator.canShare && navigator.canShare({ files: [file] })), save = h('a', { class: 'btn', href: url, download: 'muni-star.jpg' }, 'Save picture');
      const note = h('p', {}), main = h('button', { class: 'btn go' }, can ? 'Share' : 'Copy picture');
      main.onclick = async () => {
        try {
          if (can) await navigator.share({ files: [file], text });
          else {
            const png = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
            note.textContent = 'Copied. Paste it anywhere.';
          }
        } catch (e) {
          if (e.name !== 'AbortError') note.textContent = 'That did not work here. Save the picture, or press and hold it.';
        }
      };
      box.replaceChildren(h('img', { src: url, alt: `${b.head}. ${b.sub}` }), h('div', { class: 'row' }, main, save, h('button', { class: 'btn', 'data-back': true, onclick: () => this.close() }, 'Keep playing')), note);
      box.hidden = false;
      this.url = url;
    } catch (e) {
      console.error(e);
      this.close();
    }
    this.opening = false;
  }
  close() {
    $('#shot').hidden = true;
    $('#shot').replaceChildren();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    const g = this.g;
    g.last = performance.now();
    g.snap = true;
    g.busy = false;
    this.clear();
  }

  // the whole round, from the results screen
  round(o) {
    const s = o.me.reduce((a, v) => a + v, 0), p = o.pars.reduce((a, v) => a + v, 0);
    return this.open({ head: o.brag || `Shot ${s}`, sub: `${s === p ? 'Even par' : toPar(s - p)} for nine holes`, card: { me: o.me, pars: o.pars } });
  }
}
