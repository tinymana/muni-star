// The cart shop: what you can buy, and how it goes on the cart.
import * as THREE from 'three';
import { sunShade } from './human.js';
import { RIMS, BITS, fitRim, pack } from './parts.js';

export const COLORS = ['#f3f1ea', '#17181b', '#1f4a34', '#0f6f6a', '#22458f', '#6fb4e0', '#5b2a86', '#d9508a', '#b3231a', '#ee6c1f', '#f2c230', '#c9f000'];
export const STOCK = { body: '#f3f1ea', body2: '#ee6c1f', roof: '#f3f1ea', seat: '#cdbb98', bag: '#1f4a34', pat: 'solid', fin: 'gloss', rim: 'steel', tire: 'turf', motor: 'stock', horn: 'beep', glow: '#37e0ff', plate: '', flag: 0, dice: 0, horns: 0, lights: 0, wing: 0, under: 0, sub: 0, rimc: '#d9dbde', surf: 0, fin_: 0, string: 0, fringe: 0, prop: 0, duck: 0, bobble: 0, disco: 0, balloons: 0, stacks: 0, rocket: 0 };
// one price opens a whole color section for good; everything else is bought one piece at a time
export const PACKS = { body: ['Paint booth', 150], roof: ['Roof colors', 90], seat: ['Upholstery', 120], bag: ['Bag colors', 60], plate: ['Custom plate', 50], rimc: ['Rim paint', 150] };
export const SHOP = {
  pat: ['Paint job', [['solid', 'Solid', 0], ['stripes', 'Racing stripes', 300], ['two', 'Two-tone', 350], ['check', 'Checkers', 450], ['camo', 'Camo', 600], ['flames', 'Flames', 900], ['zebra', 'Zebra', 0, 'zebra'], ['waves', 'Waves', 0, 'waves'], ['stars', 'Starfield', 0, 'stars']]],
  fin: ['Finish', [['gloss', 'Gloss', 0], ['matte', 'Matte', 250], ['metal', 'Metallic', 700], ['chrome', 'Chrome', 2500], ['gold', 'Solid gold', 6000], ['candy', 'Candy', 0, 'candy'], ['copper', 'Raw copper', 0, 'copper']]],
  rim: ['Rims', [['steel', 'Steel', 0], ['black', 'Blackout', 200], ['white', 'Whitewalls', 250], ['match', 'Second color', 300], ['gold', 'Gold', 800], ['spin', 'Spinners', 1500], ['wagon', 'Wagon wheels', 350], ['daisy', 'Daisies', 380], ['golf', 'Golf balls', 420], ['five', 'Five-star', 480], ['turbine', 'Turbines', 650], ['pizza', 'Pepperoni', 700], ['wire', 'Wires', 900], ['dish', 'Deep dish', 1100], ['halo', 'Light rings', 1400]]],
  tire: ['Tires', [['turf', 'Turf', 0], ['off', 'Off-road, quick in the rough', 1200]]],
  motor: ['Motor', [['stock', 'Stock', 0], ['tune', 'Tuned, 12% faster', 600], ['rod', 'Hot rod, 25% faster', 2200]]],
  horn: ['Horn', [['beep', 'Beep', 0], ['truck', 'Big rig', 150], ['tune', 'Show tune', 400], ['howl', 'Coyote howl', 0, 'howl'], ['fog', 'Foghorn', 0, 'fog'], ['blast', 'Blasting horn', 0, 'blast'], ['duck', 'Duck call', 0, 'duck'], ['ufo', 'Saucer', 0, 'ufo']]],
};
export const EXTRAS = { flag: ['Whip flag', 100], dice: ['Fuzzy dice', 120], horns: ['Steer horns', 350], lights: ['Roof lights', 450], wing: ['Rear wing', 500], under: ['Underglow', 800], sub: ['Big speakers', 400], surf: ['Surfboard', 450], fin_: ['Shark fin', 200], string: ['String lights', 350], fringe: ['Surrey fringe', 260], prop: ['Propeller', 280], duck: ['Dash duck', 80], bobble: ['Duck Delgado bobblehead', 220], disco: ['Disco ball', 600], balloons: ['Balloons', 150], stacks: ['Chrome stacks', 650], rocket: ['Rocket boosters', 1800] };
// where each one goes, for the shop
export const PLACES = [['On the roof', ['lights', 'wing', 'surf', 'fin_', 'string', 'fringe']], ['Up front', ['horns', 'prop']], ['Inside', ['dice', 'duck', 'bobble', 'disco', 'sub']], ['Out back', ['flag', 'balloons', 'stacks', 'rocket', 'under']]];
// two things cannot sit in the same spot, so fitting one takes the other off
const CLASH = [['surf', 'lights'], ['surf', 'fin_'], ['string', 'fringe'], ['horns', 'prop'], ['duck', 'bobble'], ['stacks', 'rocket']];
export const mount = (on, k, v) => {
  const o = { ...on, [k]: v };
  if (v) for (const [a, b] of CLASH) if (k === a || k === b) o[k === a ? b : a] = 0;
  return o;
};
// wheels that take rim paint
export const PAINTED = ['steel', 'five', 'wire', 'dish', 'turbine', 'daisy'];
export const priceOf = (k, v) => (PACKS[k] ? PACKS[k][1] : EXTRAS[k] ? (v ? EXTRAS[k][1] : 0) : SHOP[k] ? SHOP[k][1].find((q) => q[0] === v)[2] : 0);
// some things cannot be bought, only earned: what opens them (see PERKS in level.js)
export const lockOf = (k, v) => (SHOP[k] && (SHOP[k][1].find((q) => q[0] === v) || [])[3]) || '';
export const idOf = (k, v) => (PACKS[k] || EXTRAS[k] ? k : `${k}:${v}`);
export const nameOf = (k, v) => (PACKS[k] ? PACKS[k][0] : EXTRAS[k] ? EXTRAS[k][0] : SHOP[k][1].find((q) => q[0] === v)[1].split(',')[0]);

const C = (h) => new THREE.Color(h);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const near = (a, i, h) => Math.abs(a[i] - h[0]) + Math.abs(a[i + 1] - h[1]) + Math.abs(a[i + 2] - h[2]) < 7;

// which part of the cart each corner of the model belongs to: 1 body, 2 roof, 3 seat, 4 bag, 5 rim, 6 tire
function regions(g, wheel) {
  if (g.attributes.reg) return;
  const c = g.attributes.col.array, p = g.attributes.position.array, n = p.length / 3, r = new Float32Array(n);
  const W = hex('#f3f1ea'), S = hex('#cdbb98'), G = hex('#1f4a34'), R = hex('#d9dbde'), T = hex('#121213');
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    if (wheel) r[i] = near(c, k, R) ? 5 : near(c, k, T) ? 6 : 0;
    else r[i] = near(c, k, W) ? (p[i * 3 + 1] > 1.7 ? 2 : 1) : near(c, k, S) ? 3 : near(c, k, G) ? 4 : 0;
  }
  g.setAttribute('reg', new THREE.BufferAttribute(r, 1));
}

const PAT = { solid: 0, stripes: 1, two: 2, check: 3, camo: 4, flames: 5, zebra: 6, waves: 7, stars: 8 };
const FIN = { gloss: [0.26, 0], matte: [0.82, 0], metal: [0.3, 0.62], chrome: [0.07, 1], gold: [0.2, 1], candy: [0.13, 0.42], copper: [0.34, 1] };

// bare metals look like metal, colors look like paint
const metalOf = (c) => ({ '#d9dbde': 0.95, '#ffc24a': 0.95, '#17181b': 0.4 })[c] ?? 0.45;

export class Skin {
  constructor(world, cart) {
    this.w = world;
    this.cart = cart;
    this.u = { uBody: { value: C('#fff') }, uBody2: { value: C('#fff') }, uRoof: { value: C('#fff') }, uSeat: { value: C('#fff') }, uBag: { value: C('#fff') }, uRim: { value: C('#fff') }, uPat: { value: 0 }, uFin: { value: new THREE.Vector2() }, uWall: { value: 0 }, uRimM: { value: 0.9 } };
    const m = (this.mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMap: world.env, envMapIntensity: 0.75 }));
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u, { uSS: sunShade });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 col; attribute vec2 mr; attribute float reg; varying vec4 vC; varying vec2 vMR; varying float vReg; varying vec3 vQ; varying vec3 vQn;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = col; vMR = mr; vReg = reg; vQ = position; vQn = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec4 vC; varying vec2 vMR; varying float vReg; varying vec3 vQ; varying vec3 vQn; uniform float uSS;
        uniform vec3 uBody; uniform vec3 uBody2; uniform vec3 uRoof; uniform vec3 uSeat; uniform vec3 uBag; uniform vec3 uRim; uniform int uPat; uniform vec2 uFin; uniform float uWall; uniform float uRimM;
        float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ch(i), ch(i + vec2(1.0, 0.0)), f.x), mix(ch(i + vec2(0.0, 1.0)), ch(i + vec2(1.0, 1.0)), f.x), f.y); }
        float edge(float d){ float w = max(fwidth(d), 1e-4); return clamp(0.5 - d / w, 0.0, 1.0); }
        vec3 paint(vec3 base, bool roof){
          vec3 q = vQ; float ax = abs(q.x), up = smoothstep(0.45, 0.75, abs(vQn.y));
          if (uPat == 1) return mix(base, uBody2, edge(abs(ax - 0.105) - 0.055) * (roof ? 1.0 : up));
          if (uPat == 2) { if (roof) return base; float l = 0.52 + 0.05 * sin(q.z * 2.4 + 0.6); return mix(mix(base, uBody2, edge(q.y - l)), vec3(0.85, 0.84, 0.80), edge(abs(q.y - l) - 0.007)); }
          if (uPat == 3) {
            if (roof) { float r = max(ax - 0.44, 0.0); if (r <= 0.0) return base; }
            else if (up > 0.5 || q.y < 0.40 || q.y > 0.60) return base;
            vec2 g = roof ? vec2(ax - 0.44, q.z) * 11.0 : vec2(q.y - 0.40, abs(q.z) > 1.05 ? q.x : q.z) * 10.0; float c = mod(floor(g.x) + floor(g.y), 2.0); return mix(base, uBody2, c);
          }
          if (uPat == 4) { vec2 g = vec2(q.z + q.x * 0.5, q.y + q.x * 0.6) * 6.5; float a = cn(g) * 0.65 + cn(g * 2.3 + 7.0) * 0.35, b = cn(g * 0.9 + 31.0) * 0.65 + cn(g * 2.1 + 3.0) * 0.35; vec3 c = mix(base, uBody2, edge(0.52 - a)); return mix(c, base * uBody2 * 0.5 + 0.012, edge(0.60 - b)); }
          if (uPat == 6) { float w = (roof ? q.x * 0.5 + q.z : q.z + q.x * 0.6) * 15.0 + (cn(vec2(q.z * 2.6, q.y * 5.0 + q.x * 3.0)) - 0.5) * 9.0 + q.y * 5.0; return mix(base, uBody2, edge((0.05 - sin(w)) * 0.05)); }
          if (uPat == 7) { float y = roof ? q.x : q.y; float k = (y + 0.030 * sin(q.z * 11.0 + q.x * 3.0) + 0.012 * sin(q.z * 25.0)) * (roof ? 5.0 : 8.5), f = fract(k); float crest = edge((f - 0.10) / 8.0); vec3 c = mix(base, uBody2, edge((f - 0.55) / 8.0)); return mix(c, vec3(0.92, 0.96, 0.97), crest); }
          if (uPat == 8) { vec2 p = roof ? q.zx : vec2(q.z + q.x * 0.31, q.y + q.x * 0.47); float n = cn(p * 4.0) * 0.6 + cn(p * 9.0 + 5.0) * 0.4; vec3 c = mix(vec3(0.006, 0.008, 0.022), mix(base, uBody2, cn(p * 2.2 + 9.0)) * 0.55, smoothstep(0.42, 0.85, n)); for (int k = 0; k < 2; k++) { float s = k == 0 ? 24.0 : 11.0; vec2 g = p * s, id = floor(g); float h = ch(id + float(k) * 17.0); vec2 o = fract(g) - 0.5 - (vec2(ch(id + 3.0), ch(id + 8.0)) - 0.5) * 0.5; c = mix(c, vec3(1.0, 0.97, 0.9), step(0.62, h) * edge((length(o) - 0.05 - 0.09 * ch(id + 21.0)) / s)); } return c; }
          if (uPat == 5 && !roof) {
            float s = q.z > 0.0 ? (1.18 - q.z) / 0.66 : (-0.24 - q.z) / 0.92, a = atan((q.y - 0.42) * 1.4, q.x) * 3.4 + sin(s * 8.0) * 0.16, id = floor(a), f = abs(fract(a) - 0.5) * 2.0;
            float L = 0.42 + 0.46 * ch(vec2(id, q.z > 0.0 ? 1.0 : 9.0)), t = s - L * (1.0 - pow(f, 0.75)) - 0.10; vec3 fire = mix(vec3(1.0, 0.72, 0.06), uBody2, smoothstep(0.02, 0.62, s));
            return mix(mix(base, uBody2 * 0.35, edge(t - 0.03)), fire, edge(t));
          }
          return base;
        }`)
        .replace('#include <map_fragment>', `int rg = int(vReg + 0.5); vec3 cc = pow(vC.rgb, vec3(2.2)); vec2 rm = vMR;
          if (rg == 1) { cc = paint(uBody, false); rm = uFin; } else if (rg == 2) { cc = paint(uRoof, true); rm = uFin; } else if (rg == 3) cc = uSeat; else if (rg == 4) cc = uBag; else if (rg == 5) { cc = uRim; rm = vec2(0.3, uRimM); }
          else if (rg == 6 && uWall > 0.5 && abs(vQ.x) > 0.070) { float rr = length(vQ.yz); float k = edge(abs(rr - 0.178) - 0.024); cc = mix(cc, vec3(0.80, 0.78, 0.72), k); }
          diffuseColor.rgb *= cc;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rm.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = rm.y;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vC.a; reflectedLight.indirectSpecular *= vC.a; reflectedLight.directDiffuse *= mix(1.0, vC.a, 0.4) * uSS; reflectedLight.directSpecular *= uSS;');
    };
    const wear = (o, wheel) => { regions(o.geometry, wheel); o.material = this.mat; };
    wear(cart.shell, false);
    cart.wheels.forEach((q) => wear(q.mesh, true));
    this.swing = [];
    this.set(STOCK);
  }

  set(on) {
    const o = (this.on = { ...STOCK, ...on }), u = this.u, metal = o.fin === 'chrome' ? '#e9edf0' : o.fin === 'gold' ? '#ffc24a' : o.fin === 'copper' ? '#d9703a' : null;
    u.uBody.value.set(metal || o.body);
    u.uRoof.value.set(metal || o.roof);
    u.uBody2.value.set(o.body2);
    u.uSeat.value.set(o.seat);
    u.uBag.value.set(o.bag);
    u.uPat.value = PAT[o.pat];
    u.uFin.value.set(...FIN[o.fin]);
    u.uRim.value.set(RIMS[o.rim] ? '#0f1012' : { steel: o.rimc, white: '#d9dbde', black: '#141517', match: o.body2, gold: '#f0b13c', spin: '#e8ecef' }[o.rim]);
    u.uRimM.value = o.rim === 'black' || RIMS[o.rim] ? 0.35 : o.rim === 'match' ? 0.45 : o.rim === 'steel' ? metalOf(o.rimc) : 0.95;
    u.uWall.value = o.rim === 'white' ? 1 : 0;
    const K = this.cart, big = o.tire === 'off';
    K.wheels.forEach((q) => {
      q.p.scale.set(big ? 1.22 : 1, big ? 1.2 : 1, big ? 1.2 : 1);
      q.p.position.y = big ? 0.286 : 0.238;
    });
    K.lift = big ? 0.075 : 0;
    K.power = { stock: 1, tune: 1.12, rod: 1.25 }[o.motor];
    K.grip = big ? 1.25 : 1;
    this.extras(o);
  }

  clear() {
    const kill = (g) => {
      if (!g) return;
      g.removeFromParent();
      g.traverse((e) => {
        if (!e.isMesh) return;
        e.geometry.dispose();
        if (e.material.map) e.material.map.dispose();
        e.material.dispose();
      });
    };
    kill(this.bits);
    kill(this.under);
    (this.spins || []).forEach(kill);
    (this.wheels || []).forEach(kill);
    this.spins = [];
    this.wheels = [];
    this.swing = [];
    this.anim = [];
    this.cones = [];
    this.under = null;
  }

  extras(o) {
    this.clear();
    const B = (this.bits = new THREE.Group()), env = this.w.env;
    const std = (c, r = 0.5, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color: C(c), roughness: r, metalness: m, envMap: env, envMapIntensity: 0.7, ...x });
    const put = (geo, m, x, y, z, to = B, rx = 0, ry = 0, rz = 0) => {
      const e = new THREE.Mesh(geo, m);
      e.position.set(x, y, z);
      e.rotation.set(rx, ry, rz);
      e.castShadow = true;
      to.add(e);
      return e;
    };
    const tube = (pts, r, m, to = B, n = 18) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8), m, 0, 0, 0, to);
    if (o.flag) {
      const g = new THREE.Group(), m = std('#e9e9e4', 0.4);
      g.position.set(-0.47, 0.66, -1.08);
      put(new THREE.CylinderGeometry(0.004, 0.007, 1.75, 6), m, 0, 0.875, 0, g);
      const s = new THREE.Shape([[0, 0], [0, 0.24], [-0.4, 0.12]].map((p) => new THREE.Vector2(...p)));
      put(new THREE.ShapeGeometry(s), std(o.body2, 0.7, 0, { side: THREE.DoubleSide }), 0, 1.49, 0, g, 0, -Math.PI / 2);
      B.add(g);
      this.swing.push({ g, k: 0.02, w: 5 });
    }
    if (o.dice) {
      for (const [x, y] of [[-0.045, -0.2], [0.045, -0.26]]) {
        const g = new THREE.Group(), m = std('#f4f1e8', 0.95), dot = std('#17181b', 0.9);
        g.position.set(x, 1.76, 0.37);
        put(new THREE.CylinderGeometry(0.0025, 0.0025, -y, 5), std('#2a2a2a'), 0, y / 2, 0, g);
        const d = new THREE.Group();
        d.position.y = y - 0.04;
        d.rotation.set(0.3, x * 12, 0.2);
        put(new THREE.BoxGeometry(0.085, 0.085, 0.085, 2, 2, 2), m, 0, 0, 0, d);
        for (const [a, b, c] of [[0, 0, 0.043], [0.022, 0.022, -0.043], [-0.022, -0.022, -0.043], [0.043, 0.022, 0.022], [0.043, 0, 0], [0.043, -0.022, -0.022], [-0.043, 0.02, 0.02], [-0.043, -0.02, -0.02], [-0.043, 0.02, -0.02], [-0.043, -0.02, 0.02]]) put(new THREE.SphereGeometry(0.0085, 6, 5), dot, a, b, c, d);
        g.add(d);
        B.add(g);
        this.swing.push({ g, k: 0.11, w: 7 + x * 10 });
      }
    }
    if (o.horns) {
      const m = std('#eadfc4', 0.45), t = std('#3a3026', 0.5);
      for (const s of [-1, 1]) {
        const P = [[0.05, 0.80, 0.98], [0.2, 0.82, 1.02], [0.36, 0.85, 1.05], [0.47, 0.96, 1.06], [0.5, 1.1, 1.05]].map(([x, y, z]) => [x * s, y, z]);
        for (let i = 0; i < 4; i++) tube([P[i], P[i].map((v, j) => (v + P[i + 1][j]) / 2), P[i + 1]], [0.034, 0.029, 0.022, 0.013][i], i === 3 ? t : m, B, 6);
        for (let i = 1; i < 4; i++) put(new THREE.SphereGeometry([0, 0.034, 0.029, 0.022][i], 10, 8), m, ...P[i]);
        put(new THREE.ConeGeometry(0.013, 0.06, 8), t, P[4][0], P[4][1] + 0.03, P[4][2]);
      }
      put(new THREE.BoxGeometry(0.17, 0.09, 0.09), std('#5a3a22', 0.8), 0, 0.8, 0.98);
    }
    if (o.lights) {
      put(new THREE.BoxGeometry(0.86, 0.045, 0.05), std('#17181b', 0.4, 0.4), 0, 1.905, 0.6);
      for (let i = 0; i < 5; i++) {
        put(new THREE.CylinderGeometry(0.052, 0.045, 0.06, 16), std('#22252a', 0.35, 0.6), -0.34 + i * 0.17, 1.945, 0.62, B, Math.PI / 2);
        put(new THREE.CircleGeometry(0.044, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 1.7), fog: false }), -0.34 + i * 0.17, 1.945, 0.652);
      }
    }
    if (o.wing) {
      const m = std(o.fin === 'copper' ? '#d9703a' : o.fin === 'gold' ? '#ffc24a' : o.fin === 'chrome' ? '#e9edf0' : o.pat === 'solid' ? o.body : o.body2, ...FIN[o.fin]), k = std('#17181b', 0.5);
      put(new THREE.BoxGeometry(1.14, 0.024, 0.25), m, 0, 2.05, -0.95, B, 0.2);
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(0.02, 0.15, 0.29), m, s * 0.575, 2.05, -0.95);
        put(new THREE.BoxGeometry(0.018, 0.2, 0.08), k, s * 0.33, 1.95, -0.92, B, 0.15);
      }
    }
    if (o.plate) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#f4efe0';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#1d4634';
      g.fillRect(0, 0, 256, 30);
      g.textAlign = 'center';
      g.fillStyle = '#dfff00';
      g.font = '700 22px "Barlow Condensed", Arial Narrow';
      g.fillText('CITY OF MULLIGAN', 128, 23);
      g.fillStyle = '#17181b';
      g.font = 'italic 800 68px Kanit, Arial Black';
      g.fillText(o.plate, 128, 104, 236);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const m = () => new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, side: THREE.DoubleSide });
      put(new THREE.PlaneGeometry(0.3, 0.15), m(), 0, 0.5, -1.2, B, 0, Math.PI);
      put(new THREE.PlaneGeometry(0.26, 0.13), m(), 0, 0.42, 1.225);
    }
    if (o.sub) {
      for (const s of [-1, 1]) {
        put(new THREE.BoxGeometry(0.2, 0.36, 0.2), std('#1b1c1f', 0.85), s * 0.38, 1.6, 0.79 - 0.13);
        for (const [y, r] of [[-0.07, 0.078], [0.1, 0.045]]) {
          const c = put(new THREE.CylinderGeometry(r, r * 0.55, 0.03, 18), std('#c9f000', 0.4), s * 0.38, 1.6 + y, 0.548, B, -Math.PI / 2);
          put(new THREE.CylinderGeometry(r * 0.8, r * 0.3, 0.034, 18), std('#2b2d31', 0.6), s * 0.38, 1.6 + y, 0.545, B, -Math.PI / 2);
          this.cones.push(c);
        }
      }
    }
    const moving = [];
    for (const k in BITS) if (o[k === 'fin' ? 'fin_' : k]) BITS[k]({ put, std, tube, B, o, swing: this.swing, anim: this.anim, moving });
    pack(B, [...moving, ...this.swing.map((q) => q.g), ...this.cones, ...this.cones.map((q) => q.material)]);
    this.cart.body.add(B);
    if (RIMS[o.rim]) {
      const make = fitRim(o.rim, o, std, metalOf);
      for (const q of this.cart.wheels) {
        const g = make(Math.sign(q.x));
        q.spin.add(g);
        this.wheels.push(g);
      }
    }
    if (o.rim === 'spin') {
      for (const q of this.cart.wheels) {
        const g = new THREE.Group(), m = std('#f3f6f8', 0.12, 1, { envMapIntensity: 1.2 }), s = Math.sign(q.x);
        for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.012, 0.22, 0.035), m, 0, 0, 0, g, (i * Math.PI) / 3);
        put(new THREE.SphereGeometry(0.026, 12, 8), m, s * 0.006, 0, 0, g);
        g.position.x = s * 0.098;
        g.userData.v = 0;
        q.p.add(g);
        this.spins.push(g);
      }
    }
    if (o.under) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.45, 'rgba(255,255,255,0.62)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c), e = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.6), new THREE.MeshBasicMaterial({ map: t, color: C(o.glow).multiplyScalar(0.55), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      e.rotation.x = -Math.PI / 2;
      e.position.y = 0.06;
      this.under = new THREE.Group();
      this.under.add(e);
      this.cart.g.add(this.under);
    }
  }

  // dangling things sway, spinners keep going after you stop
  tick(dt, v, steer, ax) {
    this.t = (this.t || 0) + dt;
    for (const s of this.swing) {
      s.g.rotation.x += (Math.max(-0.7, Math.min(0.7, (s.k > 0.05 ? -1 : -1) * ax * s.k * 0.7 - (s.k > 0.05 ? 0 : v * 0.022))) + Math.sin(this.t * s.w) * s.k * (0.15 + Math.min(Math.abs(v), 6) * 0.12) - s.g.rotation.x) * Math.min(1, dt * 7);
      s.g.rotation.z += (steer * v * s.k * 0.55 + Math.cos(this.t * s.w * 0.83) * s.k * Math.min(Math.abs(v), 6) * 0.06 - s.g.rotation.z) * Math.min(1, dt * 6);
    }
    for (const f of this.anim) f(dt, v, this.t);
    for (const g of this.spins) {
      const want = v / 0.236;
      g.userData.v += (want - g.userData.v) * Math.min(1, dt * (Math.abs(want) > Math.abs(g.userData.v) ? 4 : 0.45));
      g.rotation.x += g.userData.v * dt;
    }
  }
}
