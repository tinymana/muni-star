// Night and rain. One set of numbers changes the light, the sky and the ground; the floodlights, the moon and the rain itself live here too.
import * as THREE from 'three';
import { clamp, lerp, makeRng, LITE } from './util.js';
import { S } from './course.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// built-in materials copy their uniforms when they are first drawn. These hand back themselves, so one change reaches everything
export const share = (v) => {
  v.clone = () => v;
  return v;
};
export const skyPay = (k) => 1 + (k.r ? 0.25 : 0) + (k.n ? 0.1 : 0); // what a round in it pays on top
export const skyName = (k) => (k && (k.n || k.r) ? (k.n && k.r ? 'Night, in the rain' : k.n ? 'Night round' : 'Rain round') : 'Day round');
export const skySay = (k) => (k.n && k.r ? 'Soft greens, short drives, glowing balls. Everything pays 35% more.' : k.r ? 'Slow greens, soft landings, more wind. Everything pays 25% more.' : k.n ? 'Lights on, balls glow, wind drops, dew on the greens. Everything pays 10% more.' : 'Fair weather. Records count in any weather.');
const N = 512, glowTex = share(new THREE.DataTexture(new Uint8Array(N * N * 4), N, N, THREE.RGBAFormat));
glowTex.magFilter = glowTex.minFilter = THREE.LinearFilter;
glowTex.needsUpdate = true;
// uDark: how much night, how wet, headlights on, how much rain is in the air. uHead: where the cart is and which way it faces
export const dark = { uDusk: { value: 0 }, uDark: { value: share(new THREE.Vector4(0, 0, 0, 0)) }, uGBox: { value: share(new THREE.Vector4(0, 0, 1, 1)) }, uLampC: { value: share(V3(1, 1, 1)) }, uHead: { value: share(new THREE.Vector4(0, 0, 0, 1)) }, uGlow: { value: glowTex } };
export const LAMP = /* glsl */ `
uniform vec4 uDark; uniform vec4 uGBox; uniform vec3 uLampC; uniform vec4 uHead; uniform sampler2D uGlow;
float lampLit(vec3 p, vec3 n){ vec4 g = texture2D(uGlow, (p.xz - uGBox.xy) * uGBox.zw); vec3 l = normalize(vec3((g.y - 0.5) * 2.0, 0.62, (g.z - 0.5) * 2.0)); float i = g.x * g.x * (0.30 + 0.70 * max(dot(n, l), 0.0));
  if (uDark.z > 0.0) { vec2 d = p.xz - uHead.xy; float q = length(d) + 0.01; i += uDark.z * smoothstep(0.80, 0.97, dot(d / q, uHead.zw)) * smoothstep(0.2, 1.8, q) * exp(-q / 13.0) * 0.8; } return i; }`;

const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), mul = (a, k) => a.map((v) => v * k);
// a course's own look, bent toward night, rain or both. late: 1 is a twilight tee time, 2 is after everybody has gone home
export function under(t, night, rain, late = 0) {
  if (!night && !rain && !late) return t;
  const o = { ...t };
  if (late < 0 && !night && !rain) {
    // first light: pale, a little cold, and you cannot see the far end of anything
    const k = -late, wet = (v) => mix3(v, mul(v, 1).map((x, i) => x * [0.94, 1.02, 1.12][i]), k);
    return Object.assign(o, {
      sun: mix3(t.sun, [1, 0.8, 0.62], 0.7 * k), sunI: t.sunI * (1 - 0.38 * k), amb: mix3(t.amb, [0.7, 0.77, 1], 0.6 * k), ambI: t.ambI * (1 - 0.06 * k), hz: [mix3(t.hz[0], [0.6, 0.65, 0.78], 0.75 * k), mix3(t.hz[1], [1.04, 0.82, 0.72], 0.75 * k)],
      zen: mix3(t.zen, [0.36, 0.48, 0.74], 0.6 * k), fog: lerp(t.fog, Math.min(t.fog, 520), Math.sqrt(k)), back: mul(t.back, 1 - 0.3 * k), rough: wet(t.rough), fair: wet(t.fair), blade: wet(t.blade), dry: t.dry * (1 - 0.3 * k),
    });
  }
  if (late && !night && !rain) {
    const d = late > 1;
    return Object.assign(o, {
      sun: mix3(t.sun, [1, 0.5, 0.22], d ? 0.85 : 0.6), sunI: t.sunI * (d ? 0.34 : 0.82), amb: mix3(t.amb, [0.55, 0.52, 0.95], d ? 0.7 : 0.35), ambG: mix3(t.ambG, [0.34, 0.26, 0.3], 0.5), ambI: t.ambI * (d ? 0.62 : 0.88),
      hz: d ? [[0.26, 0.23, 0.4], [1.0, 0.43, 0.2]] : [mix3(t.hz[0], [0.56, 0.47, 0.62], 0.6), mix3(t.hz[1], [1.15, 0.6, 0.3], 0.7)], zen: d ? [0.07, 0.1, 0.27] : mix3(t.zen, [0.2, 0.27, 0.56], 0.6), back: mul(t.back, d ? 0.35 : 0.9),
      shallow: mul(t.shallow, d ? 0.5 : 0.85), deep: mul(t.deep, d ? 0.5 : 0.85), shore: mul(t.shore, d ? 0.75 : 1),
    });
  }
  if (rain && !night) {
    Object.assign(o, { sun: [0.86, 0.93, 1], sunI: 1.15, amb: [0.74, 0.83, 0.94], ambG: [0.4, 0.43, 0.4], ambI: 2.35, hz: [[0.36, 0.4, 0.45], [0.46, 0.48, 0.5]], zen: [0.27, 0.31, 0.37], back: mul(t.back, 0.2), fog: Math.min(t.fog, 900), exp: t.exp * 1.02 });
  } else {
    const k = rain ? 1 : 0;
    Object.assign(o, {
      sun: [0.55, 0.7, 1], sunI: k ? 0.35 : 1.15, amb: [0.34, 0.5, 1], ambG: [0.2, 0.26, 0.4], ambI: k ? 0.62 : 0.72,
      hz: k ? [[0.045, 0.05, 0.068], [0.06, 0.06, 0.072]] : [[0.022, 0.034, 0.075], [0.06, 0.06, 0.1]], zen: k ? [0.022, 0.026, 0.036] : [0.008, 0.016, 0.05], back: [0.05, 0.07, 0.08], fog: Math.min(t.fog, k ? 700 : 3200), exp: 1.12,
    });
  }
  const w = night ? 0.22 : 0.6; // water has no light of its own
  Object.assign(o, { shallow: mul(t.shallow, w), deep: mul(t.deep, w), shore: mul(t.shore, rain ? 0.8 : 1) });
  if (rain) Object.assign(o, { rough: mix3(t.rough, [0.86, 0.98, 0.84], 0.55), blade: mix3(t.blade, [0.9, 1, 0.86], 0.5), dry: t.dry * 0.45, sand: mul(t.sand, 0.66), path: mul(t.path, 0.62), rock: mul(t.rock, 0.7) });
  return o;
}

// what the sky shader does on top of the painted dome
export const SKY_PARS = /* glsl */ `uniform vec4 uDark; uniform float uDusk; uniform vec3 uZen; uniform float uCity;
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p){ return n2(p) * 0.5 + n2(p * 2.1 + 5.0) * 0.27 + n2(p * 4.3 + 9.0) * 0.15 + n2(p * 8.9) * 0.08; }
  vec3 duskSky(vec3 c, vec3 v, float el, vec3 haze, vec3 sun){
    float lum = dot(c, vec3(0.3, 0.6, 0.1)), up = smoothstep(0.0, 0.62, el), side = pow(max(dot(normalize(v.xz + vec2(1e-5)), normalize(sun.xz)), 0.0), 2.0);
    vec3 n = mix(haze, uZen, sqrt(up)); float cl = smoothstep(0.5, 1.35, lum);
    n += cl * mix(vec3(0.62, 0.24, 0.20), vec3(0.17, 0.13, 0.24), up) * mix(0.45, 1.25, side);
    if (uDusk < 0.0) { n = mix(haze, uZen, sqrt(up)) + cl * mix(vec3(0.34, 0.25, 0.22), vec3(0.20, 0.19, 0.22), up) * mix(0.7, 1.2, side); return mix(c, n, 0.9 * min(1.0, -uDusk * 1.6)); }
    return mix(c, n, uDusk > 1.5 ? 1.0 : 0.62); }
  vec3 weatherSky(vec3 c, vec3 v, float el, vec3 haze, vec3 moon, float t){
    float lum = dot(c, vec3(0.3, 0.6, 0.1)), up = smoothstep(0.0, 0.55, el);
    if (uDark.x > 0.0) { vec3 n = mix(haze, uZen, sqrt(up)); n += (haze * 0.5 + uZen) * smoothstep(0.35, 1.3, lum) * 0.55;
      vec3 q = v * 92.0, id = floor(q); float s = h3(id), r = length(fract(q) - 0.5 - (vec3(h3(id + 3.0), h3(id + 5.0), h3(id + 7.0)) - 0.5) * 0.5); float st = step(0.94, s) * smoothstep(0.17, 0.03, r) * (0.35 + 1.5 * h3(id + 11.0) * h3(id + 11.0)) * (0.8 + 0.2 * sin(t * 2.0 + s * 900.0));
      n += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), h3(id + 2.0)) * st * smoothstep(0.02, 0.22, el) * (1.0 - uDark.y);
      float mu = dot(v, moon), md = 1.0 - uDark.y; if (mu > 0.99) { vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), moon)), my = cross(moon, mx); vec2 m = vec2(dot(v, mx), dot(v, my)) / 0.021; float d = length(m); float sea = smoothstep(0.38, 0.72, fb(m * 1.3 + 3.0)); n = mix(n, vec3(1.9, 1.88, 1.74) * mix(1.0, 0.62, sea) * (1.0 - 0.18 * d * d), smoothstep(1.0, 0.94, d) * md); }
      n += vec3(0.20, 0.24, 0.34) * pow(max(mu, 0.0), 900.0) * 0.5 * md + vec3(0.05, 0.065, 0.1) * pow(max(mu, 0.0), 40.0) * md; c = n; }
    if (uDark.w > 0.0) { vec2 p = v.xz / (max(v.y, 0.0) + 0.22); float k = fb(p * 1.1 + vec2(t * 0.012, t * 0.007)); vec3 g = mix(haze * 0.95, uZen, up) * mix(0.72, 1.32, smoothstep(0.25, 0.75, k)); c = mix(c, g, uDark.w * 0.96); }
    return c; }
  vec3 weatherLand(vec3 c, float azw, float el, vec3 haze){
    if (uDark.x > 0.0) { vec3 n = c * vec3(0.030, 0.040, 0.072);
      if (uCity > 0.0) { vec3 lit = vec3(0.0);
        if (el < 0.004) { float d = log(0.012 - el) * 26.0; vec2 g = vec2(azw * mix(2600.0, 900.0, smoothstep(0.0, 0.14, -el)), d), id = floor(g); float s = h2(id); vec2 o = fract(g) - 0.5; float on = step(0.89, s) * smoothstep(0.42, 0.08, length(o * vec2(1.0, 0.8))); lit = mix(vec3(1.0, 0.62, 0.26), vec3(0.85, 0.92, 1.0), step(0.965, s)) * on * (0.4 + 1.6 * h2(id + 9.0)); lit += vec3(0.075, 0.045, 0.02) * smoothstep(0.10, 0.0, -el); }
        float tower = smoothstep(1.02, 1.12, c.b / max(c.r, 0.001)) * step(0.022, azw) * step(azw, 0.135) * step(0.0, el) * step(el, 0.16);
        if (tower > 0.0) { vec2 g = vec2(azw * 2300.0, el * 420.0), id = floor(g); float s = h2(id + 41.0); vec2 o = abs(fract(g) - 0.5); lit += tower * step(0.56, s) * step(o.x, 0.36) * step(o.y, 0.30) * mix(vec3(1.0, 0.76, 0.42), vec3(0.72, 0.86, 1.0), step(0.86, s)) * (0.25 + 0.75 * h2(id + 7.0)); }
        n += lit * uCity * 1.15 * (1.0 - 0.45 * uDark.w); }
      c = n; }
    if (uDark.w > 0.0) c = mix(c, haze, uDark.w * (uDark.x > 0.0 ? 0.35 : 0.62));
    return c; }`;

const RAIN = LITE ? 1100 : 2200, BOX = [15, 10, 15];
export const Weather = {
  // night and rain are 0 or 1. Cheap when nothing changes
  setSky(night, rain, late = 0) {
    if (this.theme.space) night = rain = 0;
    if (this.theme.space || night || rain) late = 0;
    if (!!this.night === !!night && !!this.wet === !!rain && (this.late || 0) === late) return false;
    const day = this.dayTheme || (this.dayTheme = this.theme), turned = !!this.night !== !!night || Math.sign(this.late || 0) !== Math.sign(late);
    this.late = late;
    dark.uDusk.value = late;
    this.night = night ? 1 : 0;
    this.wet = rain ? 1 : 0;
    dark.uDark.value.set(this.night, this.wet, 0, this.wet);
    this.light(under(day, this.night, this.wet, late));
    if (turned) {
      this.daySun = this.daySun || this.sun.clone();
      // twilight: the same side of town, but nearly on the ground
      const low = Math.min(Math.asin(this.daySun.y), late < 0 ? 0.24 : 0.17), to = late < 0 ? -1 : 1; // and dawn comes up on the other side of it
      this.aimSun(late ? V3(this.daySun.x * to, 0, this.daySun.z * to).normalize().multiplyScalar(Math.cos(low)).setY(Math.sin(low)) : night ? V3(this.daySun.x, 0, this.daySun.z).normalize().multiplyScalar(Math.cos(0.72)).setY(Math.sin(0.72)) : this.daySun);
      this.shade.dispose();
      this.bakeShade();
      if (night) this.towers();
      if (this.lamps) this.lamps.visible = !!night;
      this.glowUp();
    }
    if (rain && !this.rain) this.buildRain();
    if (this.rain) this.rain.visible = !!rain;
    const old = this.env;
    this.bakeEnv();
    this.scene.traverse((o) => [].concat(o.material || []).forEach((m) => m.envMap === old && (m.envMap = this.env)));
    old.dispose();
    return true;
  },

  // ---------- floodlights ----------
  // where they stand: by the tee, down both sides of the hole, and round the green
  lampSpots() {
    const c = this.course, L = c.data.lobby || [-52, 250], out = [], keep = [...c.holes.map((q) => [...q.cart, 4.5]), [L[0] + 1, L[1] + 2, 11], ...(this.furniture ? [...this.furniture.bench, ...this.furniture.wash, ...this.furniture.bin, ...this.furniture.signs].map((q) => [q[0], q[1], 1.8]) : [])], clear = (x, z, wet) => {
      if (keep.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2])) return false;
      if (!c.inBounds(x, z, 6)) return false;
      if (wet && c.surfaceAt(x, z) === S.WATER) return true;
      if (c.surfaceAt(x, z) !== S.ROUGH || c.dist(x, z, 3) < 2 || c.dist(x, z, 4) < 1.2 || c.dist(x, z, 1) < 4 || c.dist(x, z, 6) < 2) return false;
      return !c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + 1.6) && !c.data.pads.some(([px, pz, rx, rz]) => Math.abs(x - px) < rx - 3 && Math.abs(z - pz) < rz - 3);
    };
    // the first clear spot walking outward from the line, aimed back at it
    const put = (x, z, nx, nz, from, to = from + 26) => {
      // out in the water if there is no dry land for it
      for (const wet of [false, true]) for (let d = from; d <= to; d += 1.5) for (const s of [0, 2.5, -2.5, 5, -5]) {
        const a = x + nx * d - nz * s, b = z + nz * d + nx * s;
        if (!clear(a, b, wet)) continue;
        if (!out.some((q) => Math.hypot(q[0] - a, q[1] - b) < 17)) out.push([a, b, x, z]);
        return true;
      }
      return false;
    };
    for (const q of c.holes) {
      const a = (q.heading * Math.PI) / 180, f = [Math.sin(a), -Math.cos(a)];
      put(q.tee[0] + f[0] * 4, q.tee[1] + f[1] * 4, f[1], -f[0], 9, 24) || put(q.tee[0], q.tee[1], -f[1], f[0], 9, 24) || put(q.tee[0], q.tee[1], -f[0], -f[1], 9, 40);
      let side = 1, left = 58;
      const R = q.route;
      for (let i = 0; i < R.length - 1; i++) {
        const dx = R[i + 1][0] - R[i][0], dz = R[i + 1][1] - R[i][1], l = Math.hypot(dx, dz) || 1;
        let at = left;
        for (; at < l; at += 62) {
          const x = R[i][0] + (dx * at) / l, z = R[i][1] + (dz * at) / l;
          if (Math.hypot(x - q.green[0], z - q.green[1]) > 34) put(x, z, (-dz / l) * side, (dx / l) * side, 13, 44);
          side = -side;
        }
        left = at - l;
      }
      const g = q.green, h = (q.approach * Math.PI) / 180;
      for (const e of [2.2, -2.2]) put(g[0], g[1], Math.sin(h + e), -Math.cos(h + e), 14, 40);
    }
    const r = c.data.range.tee;
    put(r[0], r[1], 1, 0, 16);
    put(r[0], r[1] - 62, -1, 0, 18, 60);
    put(r[0], r[1] - 125, 1, 0, 18, 60);
    put(L[0], L[1], 0.7, 0.7, 12, 40);
    return out;
  },
  towers() {
    if (this.lamps) return;
    const c = this.course, spots = (this.lampAt = this.lampSpots()), n = spots.length, H = 13, g = (this.lamps = new THREE.Group());
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.15, H, 8).translate(0, H / 2, 0), new THREE.MeshLambertMaterial({ color: 0x5b6266 }), n), bar = new THREE.InstancedMesh(new THREE.BoxGeometry(2.0, 0.62, 0.16), new THREE.MeshLambertMaterial({ color: 0x3a3f42 }), n);
    const face = new THREE.PlaneGeometry(0.42, 0.46), bulbs = new THREE.InstancedMesh(face, new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.1, 6.4), fog: false }), n * 4), base = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.5, 1.7).translate(0, 0.25, 0), new THREE.MeshLambertMaterial({ color: 0xd9a514 }), n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V3(1, 1, 1), P = [], E = new THREE.Euler(0, 0, 0, 'YXZ'), v = V3(0, 0, 0);
    spots.forEach(([x, z, tx, tz], i) => {
      const y = c.heightAt(x, z) - 0.1, yaw = Math.atan2(tx - x, tz - z);
      pole.setMatrixAt(i, M.compose(V3(x, y, z), q.identity(), one));
      base.setMatrixAt(i, M.compose(V3(x, y, z), q.setFromEuler(E.set(0, yaw, 0)), one));
      bar.setMatrixAt(i, M.compose(V3(x, y + H, z), q.setFromEuler(E.set(0.42, yaw, 0)), one));
      for (let k = 0; k < 4; k++) {
        v.set(-0.72 + k * 0.48, 0, 0.09).applyQuaternion(q);
        bulbs.setMatrixAt(i * 4 + k, M.compose(V3(x + v.x, y + H + v.y, z + v.z), q, one));
      }
      P.push(x, y + H, z);
    });
    [pole, bar, bulbs, base].forEach((m) => {
      m.computeBoundingSphere();
      g.add(m);
    });
    // the glare round each lamp
    const e = document.createElement('canvas');
    e.width = e.height = 64;
    const k = e.getContext('2d'), rg = k.createRadialGradient(32, 32, 1, 32, 32, 32);
    [[0, 0.9], [0.12, 0.42], [0.4, 0.1], [1, 0]].forEach(([a, b]) => rg.addColorStop(a, `rgba(255,240,205,${b})`));
    k.fillStyle = rg;
    k.fillRect(0, 0, 64, 64);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    this.halo = new THREE.Points(hg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(e), size: 9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: new THREE.Color(0.5, 0.46, 0.38) }));
    g.add(this.halo);
    this.scene.add(g);
    this.bakeGlow(spots);
  },
  // the light each tower throws on the ground, painted once for the whole property
  bakeGlow(spots) {
    const c = this.course, W = c.x1 - c.x0, L = c.z1 - c.z0, I = new Float32Array(N * N), X = new Float32Array(N * N), Z = new Float32Array(N * N), R = 74;
    const add = (lx, lz, tx, tz, k, far) => {
      const f = Math.hypot(tx - lx, tz - lz) || 1, fx = (tx - lx) / f, fz = (tz - lz) / f, i0 = Math.max(1, Math.floor(((lx - far - c.x0) / W) * N)), i1 = Math.min(N - 2, Math.ceil(((lx + far - c.x0) / W) * N)), j0 = Math.max(1, Math.floor(((lz - far - c.z0) / L) * N)), j1 = Math.min(N - 2, Math.ceil(((lz + far - c.z0) / L) * N));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = c.x0 + ((i + 0.5) / N) * W - lx, dz = c.z0 + ((j + 0.5) / N) * L - lz, d = Math.hypot(dx, dz);
        if (d > far) continue;
        // brightest a little way out in front, thrown forward more than back
        const fr = (dx * fx + dz * fz) / (d + 4), w = k * (0.42 + 0.58 * clamp(0.5 + fr * 0.8, 0, 1)) * Math.pow(1 + (d * d) / 900, -1.35) * (1 - (d / far) ** 2), o = j * N + i;
        I[o] += w;
        X[o] -= (dx / (d + 3)) * w;
        Z[o] -= (dz / (d + 3)) * w;
      }
    };
    for (const [x, z, tx, tz] of spots) add(x, z, tx, tz, 1, R);
    for (const [, x, z] of c.data.buildings) add(x, z, x + 1, z, 0.5, 26);
    const D = glowTex.image.data;
    for (let o = 0; o < N * N; o++) {
      const v = I[o] || 1e-6;
      D[o * 4] = Math.round(255 * Math.sqrt(clamp(I[o] / 1.6, 0, 1)));
      D[o * 4 + 1] = Math.round(127.5 + 127.5 * clamp(X[o] / v, -1, 1));
      D[o * 4 + 2] = Math.round(127.5 + 127.5 * clamp(Z[o] / v, -1, 1));
      D[o * 4 + 3] = 255;
    }
    glowTex.needsUpdate = true;
    dark.uGBox.value.set(c.x0, c.z0, 1 / W, 1 / L);
    dark.uLampC.value.set(1.0, 0.92, 0.76).multiplyScalar(6.2);
    this.glowMap = I;
  },
  headlights(cart, k) {
    dark.uDark.value.z = this.night && cart.g.visible ? k : 0;
    if (!this.night && !cart.beams) return;
    if (!cart.beams) {
      cart.beams = new THREE.Group();
      for (const x of [-0.36, 0.36]) {
        const b = new THREE.Mesh(new THREE.CircleGeometry(0.052, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.8), fog: false }));
        b.position.set(x, 0.56, 1.212);
        cart.beams.add(b);
      }
      cart.body.add(cart.beams);
    }
    cart.beams.visible = !!this.night;
    const s = Math.sin(cart.yaw), q = Math.cos(cart.yaw);
    dark.uHead.value.set(cart.x + s * 1.1, cart.z + q * 1.1, s, q);
  },
  // 0 to 1: how well lit a spot is
  litAt(x, z) {
    if (!this.night || !this.glowMap) return 0;
    const c = this.course, i = clamp(Math.floor(((x - c.x0) / (c.x1 - c.x0)) * N), 0, N - 1), j = clamp(Math.floor(((z - c.z0) / (c.z1 - c.z0)) * N), 0, N - 1);
    return clamp(this.glowMap[j * N + i] / 1.6, 0, 1);
  },
  // balls, flags and cups you can find in the dark
  glowUp() {
    const on = !!this.night;
    for (const g of this.flags) {
      const [pole, cloth] = g.children;
      if (!cloth.userData.e) cloth.userData.e = cloth.material.emissive.clone();
      cloth.material.emissive.copy(cloth.userData.e).multiplyScalar(on ? 9 : 1);
      if (on && cloth.material.color.g < 0.05) cloth.material.emissive.set(0xff2a14).multiplyScalar(0.55);
      pole.material.emissive.set(on ? 0x6a7a10 : 0);
    }
    for (const g of this.cups) g.children[1].material.color.set(on ? 0xdfff00 : 0x9a978c);
    if (on && !this.pool) {
      const e = document.createElement('canvas');
      e.width = e.height = 64;
      const k = e.getContext('2d'), rg = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,255,255,1)');
      rg.addColorStop(0.3, 'rgba(255,255,255,0.35)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      k.fillStyle = rg;
      k.fillRect(0, 0, 64, 64);
      this.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(e), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, color: new THREE.Color(0.2, 0.26, 0.04), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
      this.scene.add(this.pool);
    }
    if (this.pool) this.pool.visible = on;
  },

  // ---------- rain ----------
  buildRain() {
    const r = makeRng(8), g = new THREE.InstancedBufferGeometry(), s = new Float32Array(RAIN * 4);
    for (let i = 0; i < s.length; i++) s[i] = r();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('sd', new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = RAIN;
    this.rainU = { ...this.common, uDrift: { value: new THREE.Vector2() }, uPx: { value: 0.001 }, uSplash: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.rainU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 sd; uniform vec3 uCam; uniform float uTime; uniform vec2 uDrift; uniform float uPx; uniform vec3 uAmbS; uniform vec3 uHzB; ${LAMP} varying float a; varying vec3 c; varying vec2 u;
        void main(){ vec3 B = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')}); float sp = 8.5 + sd.w * 2.5; vec3 vel = vec3(uDrift.x, -sp, uDrift.y); vec3 p = sd.xyz * B + vel * uTime; p = uCam + mod(p - uCam + B * 0.5, B) - B * 0.5; vec3 ax = normalize(vel); vec3 to = uCam - p; float d = length(to); vec3 side = normalize(cross(ax, to / max(d, 0.01))); float w = max(0.0018, d * uPx * 0.7);
          vec3 q = p + side * position.x * w - ax * position.y * (0.26 + 0.16 * sd.w); u = position.xy; a = smoothstep(0.5, 1.6, d) * smoothstep(${(BOX[0] / 2).toFixed(1)}, 4.0, d) * min(1.0, 0.0018 / (d * uPx * 0.7) + 0.4); c = uHzB * 1.35 + vec3(0.10); if (uDark.x > 0.0) c = uAmbS * 0.35 + uLampC * lampLit(p, vec3(0.0, 1.0, 0.0)) * 0.20; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
      fragmentShader: 'varying float a; varying vec3 c; varying vec2 u; void main(){ gl_FragColor = vec4(c, a * 0.55 * smoothstep(0.0, 0.25, u.y) * smoothstep(1.0, 0.6, u.y)); }',
    });
    this.rain = new THREE.Mesh(g, m);
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 6;
    this.scene.add(this.rain);
  },
  // called each frame by render
  sky_(cam, px) {
    if (this.wet && this.rain) {
      const w = this.steady || { mph: 5, yaw: 0 }, a = Math.PI / 2 - w.yaw, k = clamp(w.mph * 0.16, 0.3, 3.2);
      this.rainU.uDrift.value.set(Math.sin(a) * k, -Math.cos(a) * k);
      this.rainU.uPx.value = px;
    }
    if (this.night) {
      this.halo.material.size = this.wet ? 13 : 9;
      const b = this.ball, on = b.visible;
      this.pool.visible = on;
      if (on) {
        const y = this.course.heightAt(b.position.x, b.position.z), up = b.position.y - y, s = 0.75 * Math.max(1, Math.sqrt(b.scale.x));
        this.pool.position.set(b.position.x, Math.max(y, b.position.y - 0.4) + 0.012, b.position.z);
        this.pool.scale.setScalar(s);
        this.pool.visible = up < 0.5;
      }
    }
    const f = this.flash || 0;
    this.post.final.uniforms.exposure.value = this.theme.exp * (1 + f * (this.night ? 1.6 : 0.5));
    if (f) this.flash = f < 0.01 ? 0 : f * Math.exp(-0.14);
  },
};
