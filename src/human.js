// The golfer: loads the sculpted body, dresses it, and solves a full-body pose every frame.
// Model space: +X = toward the target, +Y = up, +Z = toward the ball. Right-handed golfer.

import * as THREE from 'three';
import { faceOf } from './faces.js';
import { clamp, lerp, smoothstep, fetchBin, loadImage } from './util.js';
import { crest } from './merch.js';
import { holdOf, HOLDS, SLIDE } from './grip.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const D = Math.PI / 180;

const cache = {};
function tex(url, srgb = false) {
  if (!cache[url]) {
    cache[url] = loadImage(url).then((im) => {
      const t = new THREE.Texture(im);
      t.needsUpdate = true;
      t.flipY = true;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = 4;
      return t;
    });
    cache[url].catch(() => delete cache[url]);
  }
  return cache[url];
}

export async function loadBody(sex, base = 'assets/golfer/') {
  const key = 'body-' + sex;
  if (cache[key]) return cache[key];
  cache[key] = (async () => {
    const names = ['polo', 'pants', 'shorts'];
    const [buf, h0, h1, b0, hair, eye, ...nm] = await Promise.all([
      fetchBin(`${base}${sex}.bin`),
      tex(`${base}${sex}_head0.webp`),
      tex(`${base}${sex}_head1.webp`),
      tex(`${base}${sex}_body0.webp`),
      tex(`${base}hair.webp`),
      tex(`${base}eye.png`),
      ...names.map((n) => tex(`${base}${sex}_${n}_n.webp`)),
    ]);
    const hl = new Uint32Array(buf, 0, 1)[0];
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
    const o0 = 4 + hl;
    const swap = (a) => V(a[0], a[2], -a[1]);
    const bones = head.bones.map((b) => ({ n: b.n, p: b.p, h: swap(b.h), t: swap(b.t) }));
    const parts = {};
    for (const p of head.parts) {
      const q = new Uint16Array(buf, o0 + p.pos, p.nv * 3);
      const pos = new Float32Array(p.nv * 3);
      for (let i = 0; i < p.nv; i++) {
        const r = [0, 1, 2].map((k) => p.lo[k] + (q[i * 3 + k] / 65535) * (p.hi[k] - p.lo[k]));
        pos[i * 3] = r[0];
        pos[i * 3 + 1] = r[2];
        pos[i * 3 + 2] = -r[1];
      }
      parts[p.n] = {
        ...p,
        P: pos,
        J: new Uint8Array(buf, o0 + p.jt, p.nv * 4),
        W: new Uint8Array(buf, o0 + p.wt, p.nv * 4),
        AO: new Uint8Array(buf, o0 + p.ao, p.nv),
        S: new Uint16Array(buf, o0 + p.src, p.nr),
        U: new Uint16Array(buf, o0 + p.uv, p.nr * 2),
        I: new Uint16Array(buf, o0 + p.idx, p.ni),
        N: p.nrm !== undefined ? new Int8Array(buf, o0 + p.nrm, p.nv * 3) : null,
        M: p.mo.map((o) => (o < 0 ? null : new Int8Array(buf, o0 + o, p.nv * 3))),
      };
    }
    const normals = {};
    names.forEach((n, i) => (normals[n] = nm[i]));
    const at = (n) => bones.find((b) => b.n === n).h;
    return { sex, bones, parts, morphs: head.morphs, waist: head.waist, sew: head.sew, rest: { thigh: at('thigh_l'), foot: at('foot_l'), elbow: at('lowerarm_l'), wrist: at('hand_l'), mid: at('middle_01_l'), index: at('index_01_l'), pinky: at('pinky_01_l') }, tex: { h0, h1, b0, hair, eye, normals } };
  })();
  cache[key].catch(() => delete cache[key]);
  return cache[key];
}

function buildGeometry(part, morphNames, shape, press) {
  const n = part.nv;
  const P = part.P.slice();
  part.M.forEach((m, k) => {
    const w = shape[morphNames[k]] || 0;
    if (!m || !w) return;
    const s = (part.ms[k] / 127) * w;
    for (let i = 0; i < n; i++) {
      P[i * 3] += m[i * 3] * s;
      P[i * 3 + 1] += m[i * 3 + 2] * s;
      P[i * 3 + 2] -= m[i * 3 + 1] * s;
    }
  });
  if (press) press(P);
  const N = new Float32Array(n * 3);
  const S = part.S, I = part.I;
  if (part.N) {
    for (let i = 0; i < n; i++) {
      N[i * 3] = part.N[i * 3] / 127;
      N[i * 3 + 1] = part.N[i * 3 + 2] / 127;
      N[i * 3 + 2] = -part.N[i * 3 + 1] / 127;
    }
  } else {
    for (let t = 0; t < I.length; t += 3) {
      const a = S[I[t]] * 3, b = S[I[t + 1]] * 3, c = S[I[t + 2]] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const i of [a, b, c]) {
        N[i] += nx;
        N[i + 1] += ny;
        N[i + 2] += nz;
      }
    }
    for (let i = 0; i < n * 3; i += 3) {
      const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
      N[i] /= l;
      N[i + 1] /= l;
      N[i + 2] /= l;
    }
  }
  const nr = part.nr;
  const pos = new Float32Array(nr * 3), nor = new Float32Array(nr * 3), uv = new Float32Array(nr * 2), ao = new Uint8Array(nr);
  const shoe = part.n === 'shoes' || part.n === 'soles' || part.n === 'laces'; // baked against each other, they come out too dark at the join
  const ji = new Uint8Array(nr * 4), jw = new Uint8Array(nr * 4);
  for (let r = 0; r < nr; r++) {
    const s = S[r];
    for (let k = 0; k < 3; k++) {
      pos[r * 3 + k] = P[s * 3 + k];
      nor[r * 3 + k] = N[s * 3 + k];
    }
    uv[r * 2] = part.U[r * 2] / 65535;
    uv[r * 2 + 1] = part.U[r * 2 + 1] / 65535;
    ao[r] = shoe ? Math.max(part.AO[s], 178) : part.n === 'polo' ? 255 - (255 - part.AO[s]) * 0.45 : part.AO[s]; // arms move, and their shade must not stay behind on the shirt
    for (let k = 0; k < 4; k++) {
      ji[r * 4 + k] = part.J[s * 4 + k];
      jw[r * 4 + k] = part.W[s * 4 + k];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4, true));
  g.setIndex(new THREE.BufferAttribute(part.I, 1));
  if (part.n === 'head') {
    for (const [k, name] of [['blink', 'aBlink'], ['smile', 'aSmile']]) {
      const i = morphNames.indexOf(k), m = i < 0 ? null : part.M[i], a = new Int8Array(nr * 4);
      g.userData[k] = m ? part.ms[i] : 0;
      if (m) for (let r = 0; r < nr; r++) {
        const s = S[r] * 3;
        a[r * 4] = m[s];
        a[r * 4 + 1] = m[s + 2];
        a[r * 4 + 2] = -m[s + 1];
      }
      g.setAttribute(name, new THREE.BufferAttribute(a, 4, true));
    }
  }
  return g;
}

// ---------- materials ----------
export const sunShade = { value: 1 }; // 0 when the golfer stands in the shade of a tree
export const sunView = { value: V(0, 1, 0) }; // sun direction in view space, set by the renderer each frame

function patch(mat, { pars = '', color = '', after = '', bump = '', rough = '', uniforms = {}, vpars = '', vert = '' }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uSunView: sunView, uSS: sunShade });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAo; varying float vAo; varying vec3 vRest; varying vec2 vUv0;')
      .replace('#include <common>', '#include <common>\n' + vpars)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = aAo; vRest = position; vUv0 = uv;\n' + vert);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAo; varying vec3 vRest; varying vec2 vUv0; uniform vec3 uSunView; uniform float uSS;\n' + pars)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + color)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + bump)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo; reflectedLight.directDiffuse *= mix(1.0, vAo, 0.45);\n' + after + '\nreflectedLight.directDiffuse *= uSS; reflectedLight.directSpecular *= uSS;');
  };
  mat.customProgramCacheKey = () => vpars + pars + color + after + vert + bump + rough;
  return mat;
}

const col = (c) => new THREE.Color(c);
// a visor band holds the hair down: nothing under or just above it may stand proud of it
function band(vis, low = 1, top = 2, hat = false) {
  const n = 72, ring = (j, i) => V(vis.P[(j * n + i) * 3], vis.P[(j * n + i) * 3 + 1], vis.P[(j * n + i) * 3 + 2]), mid = V();
  for (let i = 0; i < n; i++) mid.addScaledVector(ring(low, i), 1 / n);
  return (P) => {
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i] - mid.x, z = P[i + 2] - mid.z, t = ((Math.atan2(x, z) / (2 * Math.PI)) * n + n) % n, a = Math.floor(t) % n, b = (a + 1) % n, f = t - Math.floor(t);
      const lo = ring(low, a).lerp(ring(low, b), f), hi = ring(top, a).lerp(ring(top, b), f), h = (P[i + 1] - lo.y) / (hi.y - lo.y), r = Math.hypot(x, z);
      if (h < -0.7 || (h > 1.9 && !hat)) continue;
      const u = clamp(h, 0, 1), R = lerp(Math.hypot(lo.x - mid.x, lo.z - mid.z), Math.hypot(hi.x - mid.x, hi.z - mid.z), u) - (hat ? 0.006 : 0.0045) + 0.012 * Math.max(0, h > 0.5 ? (hat ? 0 : h - 1) : -h) ** 1.2 - (hat && h > 1 ? 0.02 * (h - 1) : 0);
      if (r > R) {
        P[i] = mid.x + (x * R) / r;
        P[i + 2] = mid.z + (z * R) / r;
      }
    }
  };
}
function skinMaterial(maps, look, headUv, face) {
  const u = {
    uTone: { value: col(look.skin) }, uHair: { value: col(look.hairColor) }, uBeard: { value: look.beard || 0 }, uBuzz: { value: look.hair === 'bald' ? 0.12 : 0.92 },
    uS0: { value: headUv ? maps.h0 : maps.b0 }, uS1: { value: maps.h1 },
  };
  if (face) Object.assign(u, face);
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0 }), {
    uniforms: u,
    // lids and the corners of the mouth
    vpars: face ? 'attribute vec4 aBlink; attribute vec4 aSmile; uniform float uBlink; uniform float uSmile;' : '',
    vert: face ? 'transformed += aBlink.xyz * uBlink + aSmile.xyz * uSmile;' : '',
    // pores up close, gone before they can shimmer
    bump: `float pf = 1.0 - smoothstep(0.00012, 0.0007, length(fwidth(vRest)));
      if (pf > 0.0) { vec3 pq = vRest * 1500.0; normal = normalize(normal + (vec3(bn(pq.xy), bn(pq.yz + 7.0), bn(pq.zx + 3.0)) - 0.5) * 0.17 * pf); }`,
    rough: `roughnessFactor = mix(0.66, 0.50, clamp(s0.g * 1.3, 0.0, 1.0)) + (bn(vRest.xy * 260.0) - 0.5) * 0.10;${headUv ? ' roughnessFactor = mix(roughnessFactor, 0.40, s1.b * 0.8); roughnessFactor = mix(roughnessFactor, 0.85, clamp(max(s0.b, s1.r * uBeard), 0.0, 1.0));' : ''}`,
    pars: `uniform vec3 uTone; uniform vec3 uHair; uniform float uBeard; uniform float uBuzz; uniform sampler2D uS0; uniform sampler2D uS1;
      float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + vec2(1.0, 1.0)), f.x), f.y); }`,
    color: `${headUv ? 'vec2 suv = vec2((vUv0.x - 0.625) / 0.375, (vUv0.y - 0.14) / 0.70);' : 'vec2 suv = vUv0;'}
      vec3 s0 = texture2D(uS0, suv).rgb;
      float lum = dot(uTone, vec3(0.33));
      vec3 skin = uTone * mix(0.55, 1.12, s0.r);
      // the paint chart leans orange in evening light; pull it back toward real skin, with cooler and warmer patches
      skin = mix(vec3(dot(skin, vec3(0.30, 0.59, 0.11))), skin, 0.92) * vec3(0.99, 1.0, 1.015);
      skin *= mix(vec3(1.03, 0.975, 0.96), vec3(0.97, 1.01, 1.02), bn(vRest.xy * 34.0 + vRest.z * 21.0));
      skin = mix(skin, skin * vec3(1.10, 0.74, 0.70), s0.g * mix(0.5, 0.8, lum));
      ${headUv ? `vec3 s1 = texture2D(uS1, suv).rgb;
      skin = mix(skin, uTone * vec3(0.82, 0.50, 0.50) * 0.92, s1.b * 0.75);
      if (s1.r * uBeard > 0.004) {
        // whiskers: thin strands running down and slightly forward, fading to an even tone when they get too small to see
        vec2 bu = vec2(atan(vRest.x, vRest.z + 0.02) * 0.085, vRest.y); float side = sign(bu.x), px = length(fwidth(bu));
        float a1 = bn(vec2((bu.x + side * bu.y * 0.30) / 0.00062, bu.y / 0.0052 + bn(bu * 900.0))), a2 = bn(vec2((bu.x + side * bu.y * 0.16) / 0.00045 + 40.0, bu.y / 0.0040));
        float far = smoothstep(0.00025, 0.0011, px), st = mix(max(a1, a2 * 0.92), 0.58, far), full = smoothstep(0.3, 1.0, uBeard), d = s1.r;
        float dots = mix(bn(vec2(bu.x / 0.00055, bu.y / 0.0008)), 0.5, far * 0.7);
        float clump = bn(bu * 260.0) * 0.5 + bn(bu * 90.0) * 0.5;
        float stub = (0.16 + 0.34 * smoothstep(0.35, 0.8, dots)) * smoothstep(0.05, 0.85, d);
        float thick = smoothstep(0.18, 0.62, d * 0.85 + st * 0.40 + clump * 0.18 - 0.30) * 0.94;
        skin = mix(skin, uHair * mix(0.7, 0.36 + 0.55 * st + 0.28 * clump, full), mix(stub, thick, full));
      }
      // the hairline is short strands, not a painted edge
      float hs = bn(vec2(vRest.x / 0.0011, vRest.y / 0.0050 + vRest.z * 90.0)) * 0.6 + bn(vec2(vRest.x / 0.0024 + 9.0, vRest.y / 0.0085)) * 0.4;
      skin = mix(skin, uHair * mix(0.30, 0.62, hs), smoothstep(0.30, 0.62, s1.g * 1.25 - hs * 0.42) * uBuzz);
      skin = mix(skin, uHair * 0.45, clamp(s0.b * 1.1, 0.0, 0.94));` : ''}
      diffuseColor.rgb = skin;`,
    // light bleeding through skin at the shadow edge
    after: `float ndl = dot(normal, uSunView);
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.12, 0.034, 0.02) * smoothstep(-0.45, 0.02, ndl) * (1.0 - smoothstep(0.02, 0.5, ndl)) * vAo;`,
  });
}
// where the needle went. One shader sews every garment from the body it was cut on: k 1 shirt, 2 trousers, 3 shoes, 0 nothing
const SEAMS = `uniform int uK; uniform vec3 uSl; uniform vec3 uAr; uniform vec4 uLg2; uniform vec3 uHip;
  float px() { return max(length(fwidth(vRest)), 0.00005); }
  float seam(float d) { float w = max(0.0009, px() * 0.7); return (1.0 - smoothstep(w * 0.4, w * 1.5, abs(d))) * min(1.0, 0.0022 / px()); }
  float thread(float d, float along) { return (1.0 - smoothstep(0.0004, 0.0008, abs(d))) * step(0.36, fract(along * 330.0)) * (1.0 - smoothstep(0.0006, 0.0016, px())); }
  float sewn(out float st) {
    st = 0.0; float g = 0.0; vec3 p = vRest; float ax = abs(p.x);
    if (uK == 1) {
      vec3 q = vec3(ax, p.yz) - uSl; float s = dot(q, uAr), r = length(q - uAr * s);
      if (r < 0.13 && s > -0.05) { g = seam(s + 0.024) * 0.8; st = max(thread(s + 0.026, q.z + q.y), thread(s + 0.0215, q.z + q.y)); }
      if (ax > uHip.x * 0.7 && ax < uSl.x - 0.02 && p.y < uSl.y) g = max(g, seam(p.z - uHip.z + 0.012) * 0.7);
    } else if (uK == 2) {
      float lx = mix(uLg2.x, uLg2.y, clamp((uHip.y - p.y) / (uHip.y - uLg2.w), 0.0, 1.0)), front = step(uHip.z + 0.03, p.z), W = uLg2.z;
      float side = p.z - uHip.z + 0.004; if (ax > lx + 0.02) { g = seam(side); st = thread(side - 0.0034, p.y); }
      vec2 a = vec2(0.098, W - 0.012), b = vec2(0.142, W - 0.150), e = b - a; float t = clamp(dot(vec2(ax, p.y) - a, e) / dot(e, e), 0.0, 1.0); vec2 o = vec2(ax, p.y) - a - e * t;
      if (front > 0.5) { g = max(g, seam(length(o)) * 1.15); st = max(st, thread(dot(o, normalize(vec2(e.y, -e.x))) + 0.004, p.y) * step(0.01, t) * step(t, 0.99));
        float fy = W - 0.125, jx = p.y > fy ? 0.024 : sqrt(max(0.0, 0.024 * 0.024 - (fy - p.y) * (fy - p.y))); if (p.x > -0.001 && p.x < 0.03 && p.y > fy - 0.023 && p.y < W - 0.01) { st = max(st, thread(p.x - jx, p.y)); g = max(g, seam(p.x) * 0.8); } }
      float hem = p.y - uLg2.w - 0.045; g = max(g, seam(hem) * 0.55);
      if (p.y < uHip.y - 0.06) g -= seam(ax - lx) * front * 0.30 * smoothstep(uHip.y - 0.06, uHip.y - 0.16, p.y);
    } else if (uK == 3) {
      float z = p.z - uHip.z, h = p.y - uLg2.w;
      float toe = z - 0.165 + h * 0.35, sadF = z - 0.105 - h * 0.45, sadB = z - 0.028 + h * 0.30, heel = z + 0.012 - h * 0.12;
      g = max(max(seam(toe), seam(sadF)), max(seam(sadB), seam(heel))) * 0.9;
      st = max(max(thread(toe - 0.0032, p.x + h), thread(sadF + 0.0032, h)), max(thread(sadB - 0.0032, h), thread(heel + 0.0032, h)));
    }
    return g;
  }`;
const cut = (k, d) => {
  const w = d && d.sew, R = d && d.rest;
  if (!w) return { uK: { value: 0 }, uSl: { value: V() }, uAr: { value: X }, uLg2: { value: new THREE.Vector4() }, uHip: { value: V() } };
  const sw = (a) => V(a[0], a[2], -a[1]);
  const foot = k === 3;
  return { uK: { value: k }, uSl: { value: sw(w.sleeve) }, uAr: { value: sw(w.arm).normalize() }, uLg2: { value: new THREE.Vector4(R.thigh.x, R.foot.x, d.waist, foot ? R.foot.y : w.ankle) }, uHip: { value: V(R.thigh.x, R.thigh.y, foot ? R.foot.z : R.thigh.z) } };
};
function clothMaterial(c, rough, normalMap, look, at, k = 0, d = null) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0, side: THREE.DoubleSide });
  if (normalMap) {
    m.normalMap = normalMap;
    m.normalScale.set(k === 2 ? 1.0 : 0.85, k === 2 ? 1.0 : 0.85);
  }
  const pat = look ? { solid: 0, stripes: 1, block: 2, pin: 3, camo: 4 }[look.pattern] || 0 : 0;
  const hem = k === 2 && d && d.sew && !d.short;
  return patch(m, {
    // long trousers break over the front of the shoe instead of cutting into it
    vpars: hem ? 'uniform vec4 uBrk;' : '',
    vert: hem ? 'float hb = smoothstep(uBrk.x + 0.085, uBrk.x + 0.02, position.y); transformed.z += 0.020 * hb * smoothstep(-0.03, 0.045, position.z - uBrk.y); transformed.y -= 0.006 * hb;' : '',
    uniforms: { uBrk: { value: new THREE.Vector4(d && d.sew ? d.sew.ankle : 0, d && d.rest ? d.rest.foot.z : 0, 0, 0) }, uC: { value: col(c) }, uC2: { value: col(look ? look.shirt2 : c) }, uPat: { value: pat }, ...cut(k, d), ...badge(at && look.shirtLogo, at) },
    pars: `${SEW}${SEAMS}` + 'uniform vec3 uC; uniform vec3 uC2; uniform int uPat;\nfloat h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }\nfloat n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }',
    color: `vec3 cc = uC;
      if (uPat == 1) cc = mix(uC, uC2, smoothstep(0.32, 0.36, abs(fract(vRest.y * 15.0) - 0.5)));
      else if (uPat == 2) cc = mix(uC, uC2, smoothstep(0.462, 0.466, vRest.y));
      else if (uPat == 3) cc = mix(uC, uC2, 1.0 - smoothstep(0.03, 0.05, abs(fract(vRest.y * 42.0) - 0.5)));
      else if (uPat == 4) { float a = n2(vRest.xy * 22.0 + vRest.z * 9.0); cc = mix(mix(uC, uC2, step(0.52, a)), uC * 0.55, step(0.62, n2(vRest.yx * 27.0 + 7.0))); }
      // the weave: little cells for a knit, a fine diagonal for twill
      float wf = 1.0 - smoothstep(0.0003, 0.0011, px()), wv = uK == 2 ? sin((vRest.x + vRest.z - vRest.y * 0.9) * 3400.0) * 0.5 + 0.5 : (sin(vRest.x * 2600.0 + vRest.z * 2600.0) * sin(vRest.y * 2900.0)) * 0.5 + 0.5;
      float st, sg = sewn(st);
      diffuseColor.rgb = cc * mix(0.985, 0.90 + 0.17 * wv, wf) * (0.97 + 0.06 * n2(vRest.xy * 60.0 + vRest.z * 40.0));
      diffuseColor.rgb *= 1.0 - 0.42 * clamp(sg, -0.35, 1.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, cc * 1.25 + 0.03, st * 0.55);
      ${SEWN}`,
    // cotton has a soft bloom at the edges
    after: `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * rim * 0.16;`,
  });
}
// under long trousers, whatever is above the hem is never seen, so it is not drawn where it could poke through
// one glove: a cuff, a tab that folds over the back of the wrist, a seam to each finger and holes over the knuckles
const gloveMaterial = (c, R) => {
  const m = V().subVectors(R.mid, R.wrist).normalize(), k = V().subVectors(R.index, R.pinky), arm = V().subVectors(R.wrist, R.elbow).normalize();
  k.addScaledVector(m, -k.dot(m)).normalize();
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, side: THREE.DoubleSide }), {
    uniforms: { uC: { value: col(c) }, uWr: { value: R.wrist.clone() }, uGm: { value: m }, uGk: { value: k }, uGa: { value: arm }, uGs: { value: R.mid.distanceTo(R.wrist) } },
    pars: `uniform vec3 uC; uniform vec3 uWr; uniform vec3 uGm; uniform vec3 uGk; uniform vec3 uGa; uniform float uGs;
      float gl(float d, float w) { float p = max(length(fwidth(vRest)), 0.00005); w = max(w, p * 0.6); return (1.0 - smoothstep(w * 0.4, w * 1.3, abs(d))) * min(1.0, 0.0018 / p); }`,
    color: `vec3 g = vRest - uWr; float gx = dot(g, uGm) / uGs, gy = dot(g, uGk) / uGs, gz = dot(g, cross(uGm, uGk)), ga = dot(g, uGa), sh = 0.0, tab = 0.0;
      float back = 1.0 - smoothstep(-0.002, 0.004, gz);
      vec2 tq = abs(vec2(gx - 0.17, gy - 0.02)) - vec2(0.13, 0.20) + 0.05; float td = length(max(tq, 0.0)) + min(max(tq.x, tq.y), 0.0) - 0.05;
      tab = (1.0 - smoothstep(-0.004, 0.004, td)) * back;
      sh = max(gl(ga + 0.0015, 0.0007), max(gl(td * uGs, 0.0008), gl(td * uGs + 0.0035, 0.0004) * 0.6) * back);
      for (int i = 0; i < 3; i++) { float y = float(i) * 0.17 - 0.115; sh = max(sh, gl((gy - y + (gx - 0.95) * 0.03) * uGs, 0.0006) * smoothstep(0.42, 0.52, gx) * (1.0 - smoothstep(1.0, 1.08, gx)) * back * 0.7); }
      vec2 hq = vec2(gx * 26.0, (gy + 0.2) * 23.5); float hole = (1.0 - smoothstep(0.16, 0.26, length(fract(hq) - 0.5))) * step(0.98, gx) * step(gx, 1.11) * back * (1.0 - smoothstep(0.0004, 0.0012, length(fwidth(vRest))));
      diffuseColor.rgb = uC * mix(1.0, 0.93, tab) * (1.0 - 0.45 * sh) * (1.0 - 0.6 * hole);`,
  });
};
const shoeMaterial = (c, d, hem) => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, side: THREE.DoubleSide }), {
  uniforms: { uC: { value: col(c) }, uHem: { value: hem && d.sew ? d.sew.ankle + 0.012 : 9 }, ...cut(3, d) },
  pars: SEAMS + 'uniform vec3 uC; uniform float uHem;',
  // leather, with a saddle a shade darker over the laces
  color: `if (vRest.y > uHem) discard;
    float st, sg = sewn(st), z = vRest.z - uHip.z, h = vRest.y - uLg2.w, sad = step(0.0, z - 0.028 + h * 0.30) * step(z - 0.105 - h * 0.45, 0.0), hl = step(z + 0.012 - h * 0.12, 0.0);
    diffuseColor.rgb = uC * mix(1.0, 0.9, max(sad, hl * 0.8)) * (1.0 - 0.42 * sg); diffuseColor.rgb = mix(diffuseColor.rgb, uC * 0.9 + 0.08, st * 0.6);`,
});
// a course crest sewn on. at: [x, y] of its middle on the body as modelled, how wide, and how far forward the cloth has to be
const SEW = 'uniform sampler2D uLogo; uniform vec4 uLg;', SEWN = 'if (uLg.z > 0.0 && vRest.z > uLg.w) { vec2 lq = (vRest.xy - uLg.xy) / uLg.z + 0.5; if (lq.x > 0.0 && lq.x < 1.0 && lq.y > 0.0 && lq.y < 1.0) { vec4 lt = texture2D(uLogo, lq); diffuseColor.rgb = mix(diffuseColor.rgb, lt.rgb, lt.a); } }';
const badge = (id, at) => ({ uLogo: { value: crest(id || 'none') }, uLg: { value: new THREE.Vector4(...(id ? at : [0, 0, 0, 0])) } });
const cap = (c, rough, id, at) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: rough, side: THREE.DoubleSide }), { pars: SEW, color: SEWN, uniforms: badge(id, at) });
const plain = (c, rough = 0.8, metal = 0, hem = 0) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, side: THREE.DoubleSide }), hem ? { uniforms: { uHem: { value: hem } }, pars: 'uniform float uHem;', color: 'if (vRest.y > uHem) discard;' } : {});
function hairMaterial(t, c, tail) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.4 });
  m.alphaToCoverage = true;
  return patch(m, {
    uniforms: { uHairT: { value: t }, uC: { value: col(c) }, ...(tail || {}) },
    // a ponytail falls over the shoulder and hangs when the head tips forward
    vpars: tail ? 'uniform vec3 uG; uniform float uBend;' : '',
    vert: tail ? `vec3 tb = vec3(0.0, 0.725, -0.115); float tl = max(0.0, tb.y - position.y), tu = tl / 0.30;
      vec3 to = position - vec3(tb.x, position.y, tb.z), p1 = tb + vec3(-0.045, -0.085, 0.0), p2 = p1 + vec3(-0.05, 0.0, 0.0) + uG * 0.17;
      vec3 bp = mix(mix(tb, p1, tu), mix(p1, p2, tu), tu) + to * mix(1.0, 0.7, tu);
      transformed = mix(transformed, bp, uBend * smoothstep(0.0, 0.06, tl));` : '',
    pars: 'uniform sampler2D uHairT; uniform vec3 uC;',
    color: 'vec4 ht = texture2D(uHairT, vUv0); diffuseColor.a = ht.a; diffuseColor.rgb = uC * mix(0.45, 1.7, ht.r * ht.r);',
  });
}
function eyeMaterial(t, c) {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08 }), {
    uniforms: { uEye: { value: t }, uC: { value: col(c) } },
    pars: 'uniform sampler2D uEye; uniform vec3 uC;',
    // the upper lid throws a shadow over the top of the eye, and the whites are never quite white
    color: 'vec4 et = texture2D(uEye, vUv0); diffuseColor.rgb = mix(et.rgb * uC * 1.7, et.rgb * vec3(0.86, 0.83, 0.80), et.a) * mix(1.0, 0.42, smoothstep(0.52, 0.72, vUv0.y)) * mix(1.0, 0.7, smoothstep(0.2, 0.42, abs(vUv0.x - 0.5)));',
  });
}

// ---------- outfit ----------
export const SKINS = ['#f1c9ab', '#e4b08c', '#d29a74', '#b97f5a', '#9a6542', '#7a4c30', '#5b3722', '#422718'];
export const HAIRCOL = ['#15100d', '#2b1a10', '#4a2d18', '#7a4d26', '#b98d4f', '#8a3b1c', '#8d8a86', '#d8d4cc'];
export const EYES = ['#4a2c17', '#7a5a2c', '#4f7a4a', '#4b79a8', '#6f7f88'];
export const FABRIC = ['#f4efe2', '#17181b', '#1d4634', '#dd5a45', '#25365c', '#9cc3dd', '#e6c243', '#7b2338', '#6b7c4f', '#d9a6b4', '#c7b28d', '#5a5f66'];
export const DEFAULT_LOOK = {
  sex: 'male', hand: 'right', build: 0, face: 0, age: 0, skin: SKINS[2], hair: 'short', hairColor: HAIRCOL[1], eyes: EYES[0], beard: 0,
  hat: 'cap', hatColor: FABRIC[0], shirt: FABRIC[2], shirt2: FABRIC[0], pattern: 'solid', bottom: 'pants', bottomColor: FABRIC[10], shoes: FABRIC[0], height: 1,
};

// ---------- swing ----------
// Each key: hands, club direction, face direction, pelvis [x,y,z,yaw,bend], chest [yaw,bend,side], trail foot lift, eyes on target
const K = {
  address: { H: [0.02, 0.77, 0.37], c: null, f: [1, 0, 0], p: [0, 0.945, -0.12, 0, 20], s: [2, 42, 11], t: 0, e: 0 },
  takeaway: { H: [-0.34, 0.83, 0.33], c: [-1, 0.02, 0.06], f: [0, -0.4, 0.92], p: [-0.02, 0.945, -0.12, -14, 20], s: [-38, 40, 8], t: 0, e: 0 },
  half: { H: [-0.56, 1.27, 0.2], c: [-0.12, 0.95, -0.28], f: [-0.95, -0.1, -0.1], p: [-0.03, 0.945, -0.12, -32, 20], s: [-72, 37, 4], t: 0, e: 0 },
  top: { H: [-0.27, 1.66, -0.12], c: [0.95, 0.1, 0.1], f: [-0.05, 0.75, -0.65], p: [-0.03, 0.945, -0.12, -46, 19], s: [-96, 34, 2], t: 0, e: 0 },
  shift: { H: [-0.42, 1.48, -0.04], c: [0.72, 0.62, -0.2], f: [-0.6, 0.7, -0.35], p: [0.04, 0.93, -0.12, -24, 21], s: [-80, 36, 4], t: 0, e: 0 },
  deliver: { H: [-0.46, 1.1, 0.18], c: [0.02, 0.93, -0.32], f: [-0.95, 0, -0.1], p: [0.08, 0.925, -0.12, 8, 21], s: [-44, 38, 9], t: 0.03, e: 0 },
  slot: { H: [-0.16, 0.85, 0.33], c: [-0.95, 0.2, 0.1], f: [-0.1, -0.5, 0.85], p: [0.1, 0.94, -0.12, 28, 20], s: [-10, 39, 13], t: 0.1, e: 0 },
  impact: { H: [0.11, 0.8, 0.37], c: null, f: [1, 0, 0], p: [0.115, 0.955, -0.11, 42, 18], s: [18, 38, 15], t: 0.2, e: 0 },
  release: { H: [0.42, 0.88, 0.3], c: [0.97, 0.06, 0.2], f: [0.05, 0.6, -0.78], p: [0.13, 0.965, -0.09, 60, 14], s: [48, 31, 15], t: 0.4, e: 0.05 },
  through: { H: [0.5, 1.3, 0.02], c: [0.05, 0.93, -0.34], f: [-0.95, 0.1, 0], p: [0.15, 0.975, -0.06, 78, 8], s: [88, 20, 9], t: 0.75, e: 0.5 },
  finish: { H: [0.13, 1.6, -0.2], c: [-0.84, -0.1, 0.55], f: [-0.2, -0.9, -0.3], p: [0.165, 0.985, -0.03, 92, 2], s: [122, 4, -3], t: 1, e: 1 },
};
const seq = (list) => list.map(([u, k]) => ({ u, k: K[k] }));
const BACK = seq([[0, 'address'], [0.27, 'takeaway'], [0.6, 'half'], [1, 'top']]);
const DOWN = seq([[0, 'top'], [0.32, 'shift'], [0.62, 'deliver'], [0.86, 'slot'], [1, 'impact']]);
const THRU = seq([[0, 'impact'], [0.2, 'release'], [0.5, 'through'], [1, 'finish']]);

// how much of the change in where the hands hang carries into each part of the swing
const HANG = new Map([[K.address, 1], [K.takeaway, 0.9], [K.half, 0.35], [K.top, 0], [K.shift, 0.1], [K.deliver, 0.5], [K.slot, 0.9], [K.impact, 1], [K.release, 0.85], [K.through, 0.3], [K.finish, 0]]);
let hang = null;
const flat = (k, a0) => [...k.H.map((v, i) => v + (hang ? hang.getComponent(i) * HANG.get(k) : 0)), ...(k.c || a0), ...k.f, ...k.p, ...k.s, k.t, k.e];
function sample(keys, u, a0, out) {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1].u) i++;
  const k1 = keys[i], k2 = keys[i + 1], k0 = keys[i - 1] || null, k3 = keys[i + 2] || null;
  const h = k2.u - k1.u, t = clamp((u - k1.u) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  const a = flat(k1.k, a0), b = flat(k2.k, a0), p = k0 && flat(k0.k, a0), n = k3 && flat(k3.k, a0);
  for (let j = 0; j < a.length; j++) {
    const m1 = p ? ((b[j] - p[j]) / (k2.u - k0.u)) * h : (b[j] - a[j]) * 0.6;
    const m2 = n ? ((n[j] - a[j]) / (k3.u - k1.u)) * h : (b[j] - a[j]) * 0.6;
    out[j] = (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * b[j] + (t3 - t2) * m2;
  }
  return out;
}

// ---------- maths ----------
const _e = V(), _m = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _q = Q(), _q2 = Q();
function basisQ(d, r, out) {
  _x.copy(d).normalize();
  _z.crossVectors(_x, r);
  if (_z.lengthSq() < 1e-8) _z.crossVectors(_x, Math.abs(_x.y) < 0.9 ? Y : Z);
  _z.normalize();
  _y.crossVectors(_z, _x);
  _m.makeBasis(_x, _y, _z);
  return out.setFromRotationMatrix(_m);
}
const euler = (bend, side, yaw, out) => out.setFromAxisAngle(X, bend * D).multiply(_q2.setFromAxisAngle(Z, side * D)).multiply(_q2.setFromAxisAngle(Y, yaw * D));

// how a body covers the ground at v metres a second: length of a full stride (two steps), share of it each foot spends on the
// ground, and how much of it is a jog. rate is how fast the phase of walk() has to turn so no foot ever slides
export function gait(v) {
  const jog = smoothstep(2.05, 2.75, v), len = lerp(0.77 + 0.48 * v, 1.0 + 0.4 * v, jog);
  return { jog, len, down: lerp(0.62, 0.39, jog), rate: (2 * Math.PI * v) / len };
}

export class Human {
  constructor(data, look) {
    this.data = data;
    this.root = new THREE.Group(); // origin on the ground between the feet, facing the ball line
    this.inner = new THREE.Group();
    this.root.add(this.inner);
    this.B = {};
    this.rest = {};
    this.boneList = data.bones.map((b) => {
      const o = new THREE.Bone();
      o.name = b.n;
      this.B[b.n] = o;
      this.rest[b.n] = b;
      this.inner.add(o);
      o.position.copy(b.h);
      return o;
    });
    this.skeleton = new THREE.Skeleton(this.boneList, data.bones.map((b) => new THREE.Matrix4().makeTranslation(-b.h.x, -b.h.y, -b.h.z)));
    this.T = {};
    for (const n in this.rest) this.T[n] = { p: V(), q: Q() };
    this.meshes = {};
    this.ground = -(data.parts.soles.lo[2]);
    this.prep();
    this.strapWatch();
    this.setLook(look);
    this.v = new Array(20).fill(0);
    this.clubDir = V(0, -1, 0);
    this.clubFace = V(1, 0, 0);
    this.hands = V();
    this.setClub(1, false);
    this.swing('back', 0);
  }

  prep() {
    const R = this.rest, r = (this.R = {});
    const dir = (a, b) => V().subVectors(b, a).normalize();
    for (const s of ['l', 'r']) {
      const up = R['upperarm_' + s].h, el = R['lowerarm_' + s].h, wr = R['hand_' + s].h, th = R['thigh_' + s].h, kn = R['calf_' + s].h, an = R['foot_' + s].h, bl = R['ball_' + s].h;
      const o = (r[s] = { up: up.distanceTo(el), lo: el.distanceTo(wr), th: th.distanceTo(kn), sh: kn.distanceTo(an) });
      const nA = V().crossVectors(dir(up, el), dir(el, wr)).normalize();
      o.qUp = basisQ(dir(up, el), nA, Q()).invert();
      o.qLo = basisQ(dir(el, wr), nA, Q()).invert();
      const mid = R['middle_01_' + s].h, ix = R['index_01_' + s].h, pk = R['pinky_01_' + s].h;
      o.m = dir(wr, mid);
      o.k = V().subVectors(ix, pk);
      o.k.addScaledVector(o.m, -o.k.dot(o.m)).normalize();
      o.qHand = basisQ(o.m, o.k, Q()).invert();
      o.palmLen = wr.distanceTo(mid);
      o.nLo = nA.clone();
      // how far each finger fans out from the middle one, so a resting hand can close the gaps
      o.palm = V().crossVectors(o.m, o.k).normalize();
      const fm = dir(R['middle_01_' + s].h, R['middle_02_' + s].h);
      o.fan = {};
      for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
        const fd = dir(R[`${f}_01_${s}`].h, R[`${f}_02_${s}`].h);
        o.fan[f] = Math.atan2(V().crossVectors(fd, fm).dot(o.palm), fd.dot(fm));
      }
      const nL = V().crossVectors(dir(th, kn), dir(kn, an));
      if (nL.lengthSq() < 1e-3) nL.copy(X);
      nL.copy(X); // knees hinge about the body's side axis
      o.qTh = basisQ(dir(th, kn), nL, Q()).invert();
      o.qSh = basisQ(dir(kn, an), nL, Q()).invert();
      const fd = V().subVectors(bl, an);
      fd.y = 0;
      fd.normalize();
      o.foot0 = Math.atan2(fd.x, fd.z);
      o.ankleH = an.y + this.ground;
      o.ballOff = V().subVectors(bl, an);
    }
    this.shoulderC = V().addVectors(R.upperarm_l.h, R.upperarm_r.h).multiplyScalar(0.5);
    this.legLen = R.pelvis.h.y + this.ground;
  }

  // a fishbowl for places without air
  bubble(on) {
    if (this.bowl) {
      this.bowl.removeFromParent();
      this.bowl = null;
    }
    if (!on) return;
    const R = this.rest, g = (this.bowl = new THREE.Group());
    const glass = new THREE.MeshStandardMaterial({ color: 0xdfefff, transparent: true, opacity: 0.13, roughness: 0.04, metalness: 0, depthWrite: false }), rim = plain('#d9d6cc', 0.4, 0.2);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.215, 32, 24), glass), ring = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.016, 10, 32), rim);
    ball.position.set(0, 0.075, 0.03);
    ball.scale.set(1, 1.02, 1.06);
    ball.renderOrder = 5;
    ring.position.set(0, -0.128, 0.012);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = true;
    g.add(ball, ring);
    this.B.head.add(g);
  }

  strapWatch() {
    const R = this.rest, r = this.R.l, ax = V().subVectors(R.hand_l.h, R.lowerarm_l.h).normalize();
    const k = r.k.clone().addScaledVector(ax, -r.k.dot(ax)).normalize(), n = V().crossVectors(k, ax).normalize(), g = new THREE.Group();
    const dark = plain('#17191c', 0.45), rim = plain('#3a3f44', 0.3, 0.9), lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.75, 0.02) });
    const add = (geo, m, y) => {
      const e = new THREE.Mesh(geo, m);
      e.position.y = y;
      e.castShadow = true;
      g.add(e);
      return e;
    };
    // band around the forearm (z), face on the back of the wrist (y)
    const band = new THREE.CylinderGeometry(1, 1, 0.021, 24, 1, true).rotateX(Math.PI / 2).scale(0.0335, 0.0275, 1);
    dark.side = THREE.DoubleSide;
    add(band, dark, 0);
    add(new THREE.CylinderGeometry(0.0205, 0.022, 0.0095, 24), rim, 0.0295);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.0012, 24), dark, 0.0348);
    add(new THREE.BoxGeometry(0.019, 0.0008, 0.0065), lit, 0.0356);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(k, n, V().crossVectors(k, n)));
    g.position.copy(R.hand_l.h).addScaledVector(ax, -0.022).sub(R.lowerarm_l.h);
    this.B.lowerarm_l.add(g);
    this.watch = g;
    this.watchMats = { strap: dark, rim, lit };
  }
  // the one you bought shows on your wrist
  wearWatch(id) {
    const f = faceOf(id), m = this.watchMats;
    m.strap.color.set(f.strap);
    m.rim.color.set(f.rim);
    m.lit.color.set(f.lit);
  }

  setLook(look) {
    this.look = { ...DEFAULT_LOOK, ...look };
    this.wearWatch(this.look.watch);
    const L = this.look, d = this.data, P = d.parts;
    for (const n in this.meshes) {
      this.inner.remove(this.meshes[n]);
      this.meshes[n].geometry.dispose();
    }
    if (this.mats) this.mats.forEach((m) => m.dispose());
    this.meshes = {};
    this.mats = [];
    const shape = { old: L.age, faceA: 0, faceB: 0, faceC: 0 };
    if (L.build > 0) shape.heavy = L.build;
    else shape.slim = -L.build;
    shape.muscle = L.muscle || 0;
    if (L.face > 0) shape[['', 'faceA', 'faceB', 'faceC'][L.face]] = 0.85;
    const nm = d.tex.normals;
    const add = (n, m) => {
      if (!P[n]) return;
      const mesh = new THREE.SkinnedMesh(buildGeometry(P[n], d.morphs, shape, !/^(hair|curl)(Low|Top|Bob)/.test(n) ? null : L.hat === 'visor' ? band(P.visor) : L.hat === 'cap' || L.hat === 'bucket' ? band(P[L.hat], 0, 3, true) : null), m);
      mesh.bind(this.skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.inner.add(mesh);
      this.meshes[n] = mesh;
      if (!this.mats.includes(m)) this.mats.push(m);
    };
    const body = skinMaterial(d.tex, L, false);
    this.face = { uBlink: { value: 0 }, uSmile: { value: 0 } };
    add('head', skinMaterial(d.tex, L, true, this.face));
    this.lids = this.meshes.head.geometry.userData;
    add('arms', body);
    add('eyes', eyeMaterial(d.tex.eye, L.eyes));
    add('glove', gloveMaterial('#eeece6', d.rest));
    add('polo', clothMaterial(L.shirt, 0.86, nm.polo, L, d.sex === 'female' ? [0.066, 0.35, 0.052, 0.02] : [0.088, 0.475, 0.06, 0.02], 1, d));
    const collar = clothMaterial(L.pattern === 'solid' || L.pattern === 'camo' ? L.shirt : L.shirt2, 0.88);
    add('collar', collar);
    add('placket', collar);
    add('buttons', plain('#d8d4c8', 0.4));
    const bottom = L.bottom === 'shorts' ? 'shorts' : 'pants';
    add(bottom, clothMaterial(L.bottomColor, 0.9, nm[bottom], null, null, 2, bottom === 'shorts' ? { ...d, short: 1 } : d));
    if (bottom !== 'pants') add('legs', body);
    {
      add('belt', plain(new THREE.Color(L.belt || '#3a2416'), 0.5));
      add('buckle', plain('#c9ccd0', 0.28, 0.95));
      const trim = plain(new THREE.Color(L.bottomColor).multiplyScalar(0.86), 0.9);
      add('loops', trim);
      add('welts', trim);
    }
    add('shoes', shoeMaterial(L.shoes, d, bottom === 'pants'));
    add('soles', plain('#f2f0ea', 0.7));
    const lace = plain(new THREE.Color(L.shoes).multiplyScalar(0.8), 0.85, 0, bottom === 'pants' && d.sew ? d.sew.ankle + 0.006 : 9);
    add('laces', lace);
    const hc = L.hatColor;
    if (L.hat === 'cap') {
      const m = cap(hc, 0.85, L.hatLogo, d.sex === 'female' ? [0, 0.762, 0.05, 0.06] : [0, 0.884, 0.052, 0.06]);
      add('cap', m);
      add('capbrim', m);
    } else if (L.hat === 'visor') add('visor', plain(hc, 0.8));
    else if (L.hat === 'bucket') add('bucket', cap(hc, 0.9, L.hatLogo, d.sex === 'female' ? [0, 0.757, 0.05, 0.04] : [0, 0.879, 0.052, 0.04]));
    if (L.hair !== 'bald') {
      const hm = hairMaterial(d.tex.hair, L.hairColor);
      const covered = L.hat === 'cap' || L.hat === 'bucket';
      if (d.sex === 'male') {
        const s = L.hair === 'curly' ? 'curl' : 'hair';
        add(s + 'Low', hm);
        if (!covered) add(s + 'Top', hm);
      } else {
        if (L.hair !== 'bob') add('hairLow', hm);
        if (!covered) add('hairTop', hm);
        if (L.hair === 'bob') add('hairBob', hm);
        else if (L.hair === 'puff' && !covered) add('hairPuff', hm);
        else {
          this.tail = this.tail || { uG: { value: V(0, -1, 0) }, uBend: { value: 0 } };
          if (P.tie) add('tie', plain(L.shirt2 && L.shirt2 !== L.hairColor ? L.shirt2 : '#17181b', 0.8));
          add('hairTail', hairMaterial(d.tex.hair, L.hairColor, this.tail));
        }
      }
    }
    this.root.scale.setScalar(L.height || 1);
    // everything is posed right-handed; a lefty is the same golfer in a mirror
    this.side = L.hand === 'left' ? -1 : 1;
    this.inner.scale.x = this.side;
  }

  setClub(len, putter) {
    this.putter = putter;
    this.slide = putter ? SLIDE.putt : SLIDE.full;
    len += this.slide;
    this.L = len; // hands to club head
    this.holdAs(putter ? 'putt' : 'full');
    this.ballX = putter ? 0.05 : clamp((len - 0.86) * 0.75, 0, 0.16);
    this.stance = putter ? 0.17 : clamp(0.2 + (len - 0.86) * 0.28, 0.2, 0.29);
    // let the arms hang: the hands go as low as a nearly straight lead arm allows, or a little higher over a putt with the elbows soft
    const T = this.T, z = putter ? 0.275 : 0.295, x = putter ? 0 : 0.01, st = this.stance, A = K.address, H = V(), c = V(), w = V(), m = this.R;
    this.body({ px: A.p[0], py: putter ? 0.955 : A.p[1], pz: A.p[2], pyaw: 0, pbend: putter ? 28 : A.p[4], cyaw: putter ? 0 : A.s[0], cbend: putter ? 46 : A.s[1], cside: putter ? 7 : A.s[2], footL: { x: st, z: 0, yaw: 18 }, footR: { x: -st, z: 0, yaw: -8 } });
    let lo = 0.5, hi = 0.95;
    for (let i = 0; i < 18; i++) {
      const y = (lo + hi) / 2;
      H.set(x, y, z);
      c.set(this.ballX - x, 0.02 - y, Math.sqrt(Math.max(len * len - (y - 0.02) ** 2 - (this.ballX - x) ** 2, 0.01))).normalize();
      this.shoulders(H);
      this.grip(H, c, V(1, 0, 0).addScaledVector(c, -c.x).normalize());
      const l = this.wristL.distanceTo(T.upperarm_l.p) / (m.l.up + m.l.lo), r = this.wristR.distanceTo(T.upperarm_r.p) / (m.r.up + m.r.lo);
      if (l > (putter ? 0.92 : 0.985) || r > (putter ? 0.955 : 0.985)) lo = y;
      else hi = y;
    }
    this.addressH = H.clone();
    this.ball = V(this.ballX, 0, z + Math.sqrt(Math.max(len * len - (H.y - 0.02) ** 2 - (this.ballX - x) ** 2, 0.02)));
    this.drop = V().subVectors(H, V(...A.H)); // every key near the ball moves with it
  }

  // phase: 'back' | 'down' | 'thru', u 0..1. amp scales how far through the finish goes.
  swing(phase, u, amp = 1) {
    if (this.putter) return this.stroke(phase, u, amp);
    const v = this.v;
    hang = this.drop;
    const a0 = V().copy(this.ball).sub(this.addressH).normalize().toArray();
    const keys = phase === 'back' ? BACK : phase === 'down' ? DOWN : THRU;
    if (phase === 'down') {
      // start from however far back the player took it
      sample(DOWN, u, a0, v);
      if (amp < 1) {
        const w = this.w || (this.w = new Array(20));
        sample(BACK, amp * (1 - u), a0, w);
        const k = Math.pow(1 - u, 0.6) * (1 - amp) + (1 - amp) * 0.0;
        const m = clamp(k * 1.6, 0, 1);
        for (let i = 0; i < 20; i++) v[i] = lerp(v[i], w[i], m);
      }
    } else sample(keys, phase === 'thru' ? u * (0.28 + 0.72 * amp) : u, a0, v);
    this.apply(v, a0, phase === 'down' ? Math.pow(u, 8) : phase === 'thru' ? Math.max(0, 1 - u * 14) : 0);
  }

  stroke(phase, u, amp) {
    const a = phase === 'back' ? -u : phase === 'down' ? -amp * (1 - u) : amp * u * 1.15;
    const v = this.v, r = 0.62 * Math.sin(a * 0.42);
    const a0 = V().copy(this.ball).sub(this.addressH).normalize();
    const c = a0.clone().applyAxisAngle(Z, a * 0.42);
    const d = [this.addressH.x + r, this.addressH.y + 0.62 * (1 - Math.cos(a * 0.42)), this.addressH.z, c.x, c.y, c.z, 1, 0, 0, 0, 0.955, -0.12, 0, 28, a * 9, 46, 7 - a * 5, 0, phase === 'thru' ? 0.25 * u : 0];
    for (let i = 0; i < 19; i++) v[i] = d[i];
    v[18] = d[18];
    this.apply(v, a0.toArray(), 0);
  }

  apply(v, a0, toBall) {
    const T = this.T, R = this.rest;
    const H = this.hands.set(v[0], v[1], v[2]);
    const c = this.clubDir.set(v[3], v[4], v[5]).normalize();
    if (toBall > 0) c.lerp(_x.copy(this.ball).setY(0.02).sub(H).normalize(), toBall).normalize();
    const f = this.clubFace.set(v[6], v[7], v[8]);
    f.addScaledVector(c, -f.dot(c)).normalize();
    const st = this.stance;
    this.body({
      px: v[9], py: v[10], pz: v[11], pyaw: v[12], pbend: v[13], cyaw: v[14], cbend: v[15], cside: v[16],
      footL: { x: st, z: 0, yaw: 18, lift: 0 }, footR: { x: -st, z: 0, yaw: -8 + v[17] * 62, lift: v[17] },
    });
    // eyes: on the ball, then up the fairway
    const eye = v[18];
    this.lookAt(_y.set(lerp(this.ball.x, 40, eye * eye), lerp(0, 4, eye), lerp(this.ball.z, 0.5, eye)));
    // arms: lead arm sets the radius
    for (let i = 0; i < 3; i++) this.shoulders(H);
    const reachL = (this.R.l.up + this.R.l.lo) * 0.995;
    this.grip(H, c, f);
    if (!this.putter) {
      // once the club is cocked the lead wrist stays flat: the back of the hand carries on the line of the forearm
      const el = _e, S = T.upperarm_l.p, lp = V(0.35, -1, -0.25).applyQuaternion(this.qChest);
      const f0 = f.clone();
      for (let n = 0; n < 3; n++) {
        const cl = this.bend(S, this.wristL, this.R.l.up, this.R.l.lo, lp, el), F = V().subVectors(cl || this.wristL, el).normalize(), w = F.addScaledVector(c, -F.dot(c)), k = 0.94 * smoothstep(0.42, 0.85, w.length()) * smoothstep(-0.62, -0.12, c.y);
        if (k <= 0) break;
        f.crossVectors(w.normalize().negate(), c);
        f.lerp(f0, 1 - k).addScaledVector(c, -f.dot(c)).normalize();
        this.grip(H, c, f);
      }
    }
    const wl = this.wristL, sl = T.upperarm_l.p, over = wl.distanceTo(sl) - reachL;
    if (over > 0) {
      H.addScaledVector(_x.subVectors(sl, wl).normalize(), over);
      this.grip(H, c, f);
    }
    const wr = this.wristR, sr = T.upperarm_r.p, over2 = wr.distanceTo(sr) - (this.R.r.up + this.R.r.lo) * 0.995;
    if (over2 > 0) {
      H.addScaledVector(_x.subVectors(sr, wr).normalize(), over2);
      this.grip(H, c, f);
    }
    const back = clamp(-v[14] / 95, 0, 1), fin = clamp((v[14] - 60) / 60, 0, 1);
    if (this.putter) {
      this.arm('l', this.wristL, V(0.9, -0.55, 0.12), this.qGripL);
      this.arm('r', this.wristR, V(-0.9, -0.55, 0.05), this.qGripR);
    } else {
      this.arm('l', this.wristL, V(0.35 + 0.3 * fin, -1, -0.25 + 0.6 * fin), this.qGripL);
      this.arm('r', this.wristR, V(-0.45 - 0.1 * back, -1, -0.45 + 0.2 * fin), this.qGripR);
    }
    this.clasp('l');
    this.clasp('r');
    this.commit();
  }

  // a way of holding the club, worked out the first time anybody with these hands needs it
  holdAs(kind) {
    const all = this.data.holds || (this.data.holds = {});
    this.hold = all[kind] || (all[kind] = { l: holdOf(this.rest, this.R.l, 'l', HOLDS[kind].l, SLIDE[kind]), r: holdOf(this.rest, this.R.r, 'r', HOLDS[kind].r, SLIDE[kind]) });
  }
  // where the club itself goes: its own zero is a little below the middle of the hands
  clubAt(out) {
    return out.copy(this.hands).addScaledVector(this.clubDir, this.slide);
  }
  clasp(s) {
    const T = this.T, q = T['hand_' + s].q, rel = this.hold[s].rel;
    for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
      let par = 'hand_' + s;
      for (let i = 1; i < 4; i++) {
        const n = `${f}_0${i}_${s}`;
        T[n].q.copy(q).multiply(rel[n]);
        this.follow(n, par);
        par = n;
      }
    }
  }

  // Trunk and legs
  body(o) {
    const T = this.T, R = this.rest, leg = this.legLen;
    const qp = euler(o.pbend, o.pside || 0, o.pyaw, T.pelvis.q);
    T.pelvis.p.set(o.px, leg * o.py, o.pz);
    const qc = this.qChest || (this.qChest = Q());
    euler(o.cbend, o.cside, o.cyaw, qc);
    const chain = ['spine_01', 'spine_02', 'spine_03'];
    let par = 'pelvis';
    chain.forEach((n, i) => {
      T[n].q.slerpQuaternions(qp, qc, [0.3, 0.66, 1][i]);
      this.follow(n, par);
      par = n;
    });
    for (const s of ['l', 'r']) {
      T['clavicle_' + s].q.copy(qc);
      this.follow('clavicle_' + s, 'spine_03');
      T['upperarm_' + s].q.copy(qc);
      this.follow('upperarm_' + s, 'clavicle_' + s);
      const F = s === 'l' ? o.footL : o.footR;
      this.leg(s, F, qp);
    }
  }

  follow(n, par) {
    const t = this.T[n], p = this.T[par];
    t.p.subVectors(this.rest[n].h, this.rest[par].h).applyQuaternion(p.q).add(p.p);
  }

  shoulders(H) {
    const T = this.T;
    for (const s of ['l', 'r']) {
      const cl = T['clavicle_' + s], sg = s === 'l' ? 1 : -1;
      const to = _x.subVectors(H, T['upperarm_' + s].p).normalize();
      const local = to.clone().applyQuaternion(Q().copy(this.qChest).invert());
      // shoulder girdle slides toward the hands: up when they are high, forward when they cross the chest
      const raise = clamp(local.y + 0.25, -0.5, 1) * 24, fwd = clamp(-local.x * sg, -0.3, 1) * 24;
      cl.q.copy(this.qChest).multiply(_q.setFromAxisAngle(Z, raise * sg * D)).multiply(_q2.setFromAxisAngle(Y, -fwd * sg * D));
      this.follow('upperarm_' + s, 'clavicle_' + s);
    }
  }

  leg(s, F, qp) {
    const T = this.T, r = this.R[s], fq = T['foot_' + s];
    this.follow('thigh_' + s, 'pelvis');
    const lift = F.lift || 0, yaw = F.yaw * D;
    const pitch = lift * 68 * D + (F.pitch || 0) * D;
    // foot turns about the ball of the foot
    const qy = Q().setFromAxisAngle(Y, yaw - r.foot0);
    const side = V(Math.cos(yaw), 0, -Math.sin(yaw));
    const qf = Q().setFromAxisAngle(side, pitch).multiply(qy);
    const off0 = r.ballOff.clone().applyQuaternion(qy);
    const ballP = V(F.x, r.ankleH + (F.y || 0), F.z).add(off0);
    if (lift > 0) {
      ballP.x += 0.05 * lift;
      ballP.z += 0.02 * lift;
    }
    const ank = ballP.clone().sub(r.ballOff.clone().applyQuaternion(qf));
    ank.y += lift * 0.012;
    fq.q.copy(qf);
    fq.p.copy(ank);
    T['ball_' + s].q.setFromAxisAngle(side, (pitch * (0.18 + 0.42 * Math.min(1, (F.y || 0) / 0.05)))).multiply(qy);
    this.follow('ball_' + s, 'foot_' + s);
    const hip = T['thigh_' + s].p, knee = V();
    const kneeDir = V(Math.sin(yaw), 0, Math.cos(yaw)).lerp(V(0, 0, 1).applyQuaternion(qp), 0.4).normalize();
    const d = this.bend(hip, ank, r.th, r.sh, kneeDir, knee);
    if (d) {
      // leg cannot reach: let the pelvis down a touch next time and keep the foot planted
      ank.copy(d);
      fq.p.copy(ank);
      this.follow('ball_' + s, 'foot_' + s);
    }
    const axis = V().crossVectors(kneeDir, _x.subVectors(ank, hip).normalize()).normalize().negate(); // side axis
    axis.crossVectors(Y, kneeDir).normalize();
    T['thigh_' + s].q.copy(basisQ(V().subVectors(knee, hip), axis, Q())).multiply(r.qTh);
    T['calf_' + s].p.copy(knee);
    T['calf_' + s].q.copy(basisQ(V().subVectors(ank, knee), axis, Q())).multiply(r.qSh);
  }

  // two-bone reach; returns the clamped end if the target was too far
  bend(a, b, l1, l2, pole, out) {
    const d = V().subVectors(b, a);
    let len = d.length();
    let clampd = null;
    const max = (l1 + l2) * 0.9995;
    d.divideScalar(len);
    if (len > max) {
      len = max;
      clampd = a.clone().addScaledVector(d, len);
    }
    const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
    const h = Math.sqrt(Math.max(l1 * l1 - x * x, 0));
    const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
    out.copy(a).addScaledVector(d, x).addScaledVector(p, h);
    return clampd;
  }

  grip(H, c, f) {
    const w = V().crossVectors(c, f).normalize(), qc = Q().setFromRotationMatrix(_m.makeBasis(f, V().copy(c).negate(), w)), h = this.hold;
    this.qGripL = qc.clone().multiply(h.l.q);
    this.qGripR = qc.clone().multiply(h.r.q);
    this.wristL = h.l.W.clone().applyQuaternion(qc).add(H);
    this.wristR = h.r.W.clone().applyQuaternion(qc).add(H);
  }

  arm(s, wrist, pole, qHand) {
    const T = this.T, r = this.R[s], sh = T['upperarm_' + s].p, el = V();
    const pl = pole.clone().applyQuaternion(_q.copy(this.qChest));
    const cl = this.bend(sh, wrist, r.up, r.lo, pl, el);
    const wr = cl || wrist;
    const a = V().subVectors(el, sh), b = V().subVectors(wr, el);
    const n = V().crossVectors(a, b);
    if (n.lengthSq() < 1e-6) n.crossVectors(a, pl).negate();
    n.normalize();
    T['upperarm_' + s].q.copy(basisQ(a, n, Q())).multiply(r.qUp);
    T['lowerarm_' + s].p.copy(el);
    // forearm shares the twist with the hand so the wrist never pinches
    const q0 = basisQ(b, n, Q()).multiply(r.qLo);
    const nH = r.nLo.clone().applyQuaternion(qHand);
    const q1 = basisQ(b, nH, Q()).multiply(r.qLo);
    T['lowerarm_' + s].q.slerpQuaternions(q0, q1, 0.5);
    T['hand_' + s].p.copy(wr);
    T['hand_' + s].q.copy(qHand);
  }

  // amt 1 = closed around a grip, 0 = relaxed
  fingers(s, amt) {
    const T = this.T, r = this.R[s], q = T['hand_' + s].q;
    const ax = r.k.clone().multiplyScalar(s === 'l' ? -1 : 1);
    const C = { index: [50, 62, 34], middle: [58, 66, 38], ring: [62, 68, 40], pinky: [64, 66, 40] };
    for (const f in C) {
      let sum = 0;
      let par = 'hand_' + s;
      C[f].forEach((a, i) => {
        sum += lerp([12, 22, 16][i] + { index: -5, middle: 0, ring: 4, pinky: 7 }[f], a, amt);
        const n = `${f}_0${i + 1}_${s}`;
        T[n].q.copy(q).multiply(_q2.setFromAxisAngle(r.palm, r.fan[f] * 0.8 * (1 - amt))).multiply(_q.setFromAxisAngle(ax, sum * D));
        this.follow(n, par);
        par = n;
      });
    }
    let par = 'hand_' + s;
    [0, 1, 2].forEach((i) => {
      const n = `thumb_0${i + 1}_${s}`;
      T[n].q.copy(q).multiply(_q.setFromAxisAngle(r.palm, r.fan.thumb * 0.42 * (1 - amt))).multiply(_q.setFromAxisAngle(r.m, (s === 'l' ? 1 : -1) * amt * 22 * D)).multiply(_q2.setFromAxisAngle(ax, amt * [8, 16, 26][i] * D));
      this.follow(n, par);
      par = n;
    });
  }

  lookAt(p) {
    const T = this.T;
    this.follow('neck_01', 'spine_03');
    const from = V().subVectors(this.rest.head.h, this.rest.neck_01.h).applyQuaternion(this.qChest).add(T.neck_01.p);
    const inv = Q().copy(this.qChest).invert();
    const d = V().subVectors(p, from).normalize().applyQuaternion(inv);
    const yaw = clamp(Math.atan2(d.x, d.z), -82 * D, 82 * D);
    const pitch = clamp(-Math.asin(clamp(d.y, -1, 1)), -40 * D, 42 * D);
    const qh = Q().copy(this.qChest).multiply(_q.setFromAxisAngle(Y, yaw)).multiply(_q2.setFromAxisAngle(X, pitch));
    T.neck_01.q.slerpQuaternions(this.qChest, qh, 0.45);
    this.follow('head', 'neck_01');
    T.head.q.copy(qh);
  }

  // ease out of whatever pose the body is in now
  fade(sec = 0.3) {
    this.from = this.from || {};
    for (const n in this.B) {
      const f = this.from[n] || (this.from[n] = { p: V(), q: Q() });
      f.p.copy(this.B[n].position);
      f.q.copy(this.B[n].quaternion);
    }
    this.fadeT = this.fadeL = sec;
  }
  tick(dt, look) {
    this.fadeT = Math.max(0, (this.fadeT || 0) - dt);
    this.wrist = clamp((this.wrist || 0) + (look ? dt / 0.35 : -dt / 0.3), 0, 1);
    if (this.sipT > 0) {
      this.sipT -= dt;
      this.sip = smoothstep(0, 0.5, this.sipT) * smoothstep(2.6, 2.0, this.sipT);
      this.can.visible = this.sipT > 0.05;
    } else this.sip = 0;
    // blink now and then, sometimes twice
    this.lid = (this.lid ?? 1.5) - dt;
    if (this.lid < -0.17) this.lid = Math.random() < 0.15 ? 0.12 : 1.6 + Math.random() * 3.8;
    const b = this.lid < 0 ? Math.sin((clamp(-this.lid, 0, 0.17) / 0.17) * Math.PI) : 0;
    this.grin = (this.grin || 0) + ((this.mood ?? 0.12) - (this.grin || 0)) * (1 - Math.exp(-5 * dt));
    this.expr(b, this.grin);
  }

  // eyelids 0 open to 1 shut, mouth 0 at rest to 1 beaming
  expr(blink, smile) {
    this.face.uBlink.value = Math.min(1, blink) * this.lids.blink;
    this.face.uSmile.value = smile * this.lids.smile;
  }

  commit() {
    const k = this.fadeT > 0 ? 1 - smoothstep(0, 1, this.fadeT / this.fadeL) : 1;
    for (const n in this.T) {
      const b = this.B[n], t = this.T[n];
      if (k < 1) {
        b.position.lerpVectors(this.from[n].p, t.p, k);
        b.quaternion.slerpQuaternions(this.from[n].q, t.q, k);
      } else {
        b.position.copy(t.p);
        b.quaternion.copy(t.q);
      }
    }
    if (this.tail) {
      const g = this.tail.uG.value.set(0, -1, 0).applyQuaternion(_q.copy(this.T.head.q).invert());
      this.tail.uBend.value = smoothstep(0.12, 0.55, 1 + g.y);
    }
  }

  // ---------- everyday poses ----------
  relaxed(o) {
    // o: hands {l:[x,y,z], r:[...]} in model space, body as in body()
    this.body(o);
    // checking the watch: left forearm comes up across the chest and the eyes go to it
    const wk = smoothstep(0, 1, this.wrist || 0), wt = V(-0.13, -0.10, 0.29).applyQuaternion(this.qChest).add(this.T.upperarm_l.p), lk = o.look || V(0, 1.4, 20);
    if (wk > 0) {
      const e = V().addVectors(this.T.neck_01.p, V(0, 0.1, 0)), far = lk.clone().sub(e).normalize(), near = wt.clone().add(V(0.05, 0, 0)).sub(e).normalize();
      this.lookAt(far.lerp(near, wk).normalize().multiplyScalar(2).add(e));
    } else this.lookAt(lk);
    for (const s of ['l', 'r']) {
      const h = typeof o.hands === 'function' ? o.hands(s) : V(...o.hands[s]), sg = s === 'l' ? 1 : -1;
      const w = h, wr = s === 'l' ? wk : 0;
      if (wr) w.lerp(wt, wr).add(V(0.1, 0, 0.12).multiplyScalar(Math.sin(wr * Math.PI)));
      const sk = s === 'r' ? this.sip || 0 : 0, hq = this.T.head.q, mouth = sk ? V(-0.02, 0.012, 0.13).applyQuaternion(hq).add(this.T.head.p) : null;
      const sh = this.T['upperarm_' + s].p, w0 = sk ? w.clone() : null, el = V(), q = Q();
      const pole = V(...(o.pole || [0.25, -0.2, -1])).multiply(V(sg, 1, 1)).lerp(V(0.75, -0.75, -0.1), wr).lerp(V(-0.5, -1, 0.3), sk);
      if (sk) w.lerp(mouth, sk);
      // with a drink in it the hand goes wherever it must for the drink to meet the lips
      for (let n = sk ? 4 : 1; n--; ) {
        const c = this.bend(sh, w, this.R[s].up, this.R[s].lo, pole.clone().applyQuaternion(this.qChest), el);
        const fore = V().subVectors(c || w, el).normalize();
        const thumb = o.thumbs ? V(...o.thumbs).multiply(V(sg, 1, 1)) : V(-sg * 0.35, 0.1, 1).applyQuaternion(this.qChest);
        if (wr) thumb.lerp(V(0.1, 0.5, -0.86).applyQuaternion(this.qChest), wr);
        if (sk) thumb.lerp(V(0, 0.92, this.cup === 'dog' ? 0.1 : -0.36).applyQuaternion(this.qChest), sk);
        const m = sk ? fore.clone().lerp(V(0.86, 0.1, 0.42).applyQuaternion(this.qChest), sk * 0.8).normalize() : fore;
        thumb.addScaledVector(m, -thumb.dot(m)).normalize();
        basisQ(m, thumb, q).multiply(this.R[s].qHand);
        if (sk && n) w.copy(w0).lerp(mouth.clone().sub(this.can.position.clone().applyQuaternion(q)).add((this.cup === 'dog' ? V(0, -0.012, 0.062) : V(0, -0.06, 0.03)).applyQuaternion(this.T.head.q)), sk).add(V(-0.05, 0, 0.1).multiplyScalar(Math.sin(sk * Math.PI)));
      }
      if (s === 'r' && this.toting && !sk) {
        // a club carried at the side: the head out in front and low, the hand closed round the grip
        const c = V(-0.1, -0.52, 0.85).applyQuaternion(this.qChest).normalize(), f = V(1, 0, 0).applyQuaternion(this.qChest).addScaledVector(c, 0);
        f.addScaledVector(c, -f.dot(c)).normalize();
        const qc = Q().setFromRotationMatrix(_m.makeBasis(f, V().copy(c).negate(), V().crossVectors(c, f)));
        q.copy(qc).multiply(this.hold.r.q);
        this.arm(s, w, pole, q);
        this.clasp('r');
        this.clubDir.copy(c);
        this.clubFace.copy(f);
        this.hands.copy(this.T.hand_r.p).sub(this.hold.r.W.clone().applyQuaternion(qc));
        continue;
      }
      this.arm(s, w, pole, q);
      this.fingers(s, lerp(o.curl === undefined ? 0.25 : o.curl, 0.62, sk));
    }
    this.commit();
  }

  // One stride is phase 0 to 2 pi: left heel lands at 0, right heel at pi. A planted foot stays planted, because it travels
  // back under the body at exactly the speed the body goes forward (see gait()).
  walk(phase, speed) {
    const v = speed / (this.root.scale.y || 1), G = gait(v), j = G.jog, k = smoothstep(0, 0.7, v), fem = this.data.sex === 'female' ? 1 : 0;
    const p0 = (((phase / (2 * Math.PI)) % 1) + 1) % 1, a = p0 * 2 * Math.PI, Dt = G.down, tr = G.len * Dt, A = tr * lerp(0.47, 0.36, j), bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
    const foot = (p) => {
      let z, y = 0, pitch;
      if (p < Dt) {
        const u = p / Dt;
        z = A - tr * u;
        // heel, flat, then up on the toe
        pitch = lerp(-20, -3, j) * (1 - smoothstep(0, 0.2, u)) + lerp(46, 40, j) * smoothstep(0.45, 1.02, u) ** 1.2;
      } else {
        const u = (p - Dt) / (1 - Dt), u2 = u * u, u3 = u2 * u, m = -tr * ((1 - Dt) / Dt);
        z = (2 * u3 - 3 * u2 + 1) * (A - tr) + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * A + (u3 - u2) * m;
        const n = Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 1.2;
        y = n * lerp(0.045, 0.1, j) + bump(u, 0.3, 0.24) * lerp(0.025, 0.2, j) * smoothstep(0, 0.12, u) * (1 - smoothstep(0.75, 1, u));
        pitch = lerp(46, 40, j) + (lerp(58, 82, j) - lerp(46, 40, j)) * smoothstep(0, 0.22, u);
        pitch = lerp(pitch, lerp(-20, -3, j), smoothstep(0.2, 0.92, u));
      }
      // toes up means the heel is what touches
      y += Math.sin(Math.max(0, -pitch) * D) * 0.19;
      return { z: z * k, y: y * k, pitch: pitch * k };
    };
    const L = foot(p0), Rr = foot((p0 + 0.5) % 1), cs = Math.cos(a), sn = Math.sin(a), c2 = Math.cos(2 * (a - lerp(0.2, 1.05, j)));
    const wide = lerp(0.1, lerp(0.07, 0.052, fem), k), hip = lerp(3.2, 5, fem) * k, tw = lerp(6, 9, j) * k;
    // over the standing leg: the body is highest, and the free hip drops
    const py = 0.985 - (lerp(0.0195, 0.05, j) + lerp(0.021, 0.026, j) * c2) * k;
    // arms hang from the shoulder and swing against the legs, a beat behind
    const reach = (s) => {
      const w = (s === 'l' ? -1 : 1) * Math.cos(a - 0.35);
      return this.hang(s, lerp(3, -15, j) + w * lerp(w > 0 ? 21 : 19, 25, j) * k, lerp(13, 88, j) + w * lerp(w > 0 ? 15 : 3, 12, j) * k, lerp(8, 13, j), lerp(0.35, -0.9, j));
    };
    this.relaxed({
      px: (0.018 + 0.006 * fem) * Math.sin(a - 0.25) * k * (1 - 0.5 * j), py, pz: 0, pyaw: -tw * 0.8 * cs, pbend: lerp(1, 7, j) * k + 1, pside: hip * Math.sin(a - 0.1), cyaw: tw * cs, cbend: lerp(3.5, 11, j), cside: -hip * 0.45 * Math.sin(a - 0.1),
      footL: { x: wide, z: L.z, y: L.y, yaw: 7, pitch: L.pitch }, footR: { x: -wide, z: Rr.z, y: Rr.y, yaw: -7, pitch: Rr.pitch },
      hands: reach, look: V(0, 1.35, 14), curl: lerp(0.32, 0.72, j),
    });
  }

  // down to mend the ground. k 0 standing, 1 all the way down. dip pushes the hand in, (ax, az) moves it around the mark
  kneel(k, dip = 0, ax = 0, az = 0) {
    this.relaxed({
      px: 0, py: lerp(0.985, 0.55, k), pz: -0.16 * k, pyaw: 0, pbend: lerp(3, 46, k), cyaw: 14 * k, cbend: lerp(4, 62, k), cside: 0,
      footL: { x: 0.12, z: 0.1 * k, y: 0, yaw: 8, pitch: 0 }, footR: { x: -0.13, z: -0.26 * k, y: 0, yaw: -8, pitch: 38 * k },
      hands: { l: [lerp(0.27, 0.15, k), lerp(0.86, 0.42, k), lerp(0.06, 0.34, k)], r: [lerp(-0.27, -0.03 + ax, k), lerp(0.86, 0.15 - dip * 0.05, k), lerp(0.06, 0.36 + az, k)] },
      look: V(0, lerp(1.45, 0, k), lerp(14, 0.5, k)), curl: 0.3,
    });
  }

  // standing at the edge of a bunker with a rake. k is how far into the pose, u how far out the rake is, 0 to 1
  rake(k, u) {
    const L = V(0.05, lerp(1.08, 1.0, u), lerp(0.2, 0.34, u)), R = V(-0.1, lerp(0.88, 0.78, u), lerp(0.36, 0.58, u)), d = V().subVectors(R, L).normalize();
    this.relaxed({
      px: 0, py: lerp(0.985, 0.95, k), pz: lerp(0, -0.05 + 0.06 * u, k), pyaw: 0, pbend: lerp(3, 12 + 8 * u, k), cyaw: -8 * k, cbend: lerp(4, 22 + 9 * u, k), cside: 0,
      footL: { x: 0.14, z: 0.2 * k, y: 0, yaw: 10, pitch: 0 }, footR: { x: -0.14, z: -0.14 * k, y: 0, yaw: -14, pitch: 0 },
      hands: { l: [lerp(0.27, L.x, k), lerp(0.86, L.y, k), lerp(0.06, L.z, k)], r: [lerp(-0.27, R.x, k), lerp(0.86, R.y, k), lerp(0.06, R.z, k)] },
      look: V(0, lerp(1.45, 0, k), lerp(14, 1.4, k)), curl: lerp(0.3, 0.92, k), thumbs: k > 0.5 ? [0, d.y, d.z] : null, pole: [0.6, -0.5, -0.6],
    });
  }

  // seated at the wheel. seat height and wheel position in model space (facing +Z)
  drive(steer) {
    const w = (a) => [Math.sin(a) * 0.165, 0.745 + Math.cos(a) * 0.125, 0.41 - Math.cos(a) * 0.09];
    this.relaxed({
      px: 0, py: 0.64, pz: -0.04, pyaw: 0, pbend: -4, cyaw: -steer * 8, cbend: 13, cside: 0,
      footL: { x: 0.13, z: 0.42, y: 0.03, yaw: 8, pitch: -16 }, footR: { x: -0.11, z: 0.45, y: 0.03, yaw: -4, pitch: -20 },
      hands: { l: w(1.15 + steer * 0.6), r: w(-1.15 + steer * 0.6) }, look: V(-steer * 5, 0.9, 14), curl: 0.95, thumbs: [-0.5, 0.8, 0.2], pole: [0.7, -0.8, -0.3],
    });
  }

  // along for the ride: hands in the lap, looking about
  ride(t) {
    this.relaxed({
      px: 0, py: 0.64, pz: -0.04, pyaw: 0, pbend: -6, cyaw: Math.sin(t * 0.35) * 5, cbend: 8, cside: 0,
      footL: { x: 0.14, z: 0.43, y: 0.03, yaw: 10, pitch: -16 }, footR: { x: -0.13, z: 0.43, y: 0.03, yaw: -10, pitch: -16 },
      hands: { l: [0.16, 0.6, 0.3], r: [-0.16, 0.6, 0.3] }, look: V(Math.sin(t * 0.35) * 6, 1.0, 14), curl: 0.4, pole: [0.7, -0.8, -0.3],
    });
  }

  // a wave with the right hand
  hello(t, k) {
    const br = Math.sin(t * 1.55), w = Math.sin(t * 9) * 0.07;
    this.relaxed({
      px: 0.01, py: 0.994 + br * 0.0012, pz: 0, pyaw: 2, pbend: 1.5, pside: -2 * k, cyaw: 4 * k, cbend: 2, cside: 2 * k,
      footL: { x: 0.115, z: 0.03, yaw: 16 }, footR: { x: -0.115, z: -0.02, yaw: -17 },
      hands: (s) => {
        const h = this.hang(s, 3, 15, 8.5);
        return s === 'r' ? h.lerp(V(-0.36 + w, 1.52, 0.16).multiplyScalar(this.legLen / 0.95), k) : h;
      },
      look: V(0, 1.5, 6), curl: 0.22,
    });
  }
  // something from the drink cart: up to the mouth, a sip or a bite, and down again
  treat(k) {
    this.cup = k;
    this.sipT = 2.6;
    if (!this.can) {
      const g = (this.can = new THREE.Group()), add = (geo, c, r, m, y = 0) => {
        const e = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }));
        e.position.y = y;
        e.castShadow = true;
        g.add(e);
        return e;
      };
      this.tins = { can: add(new THREE.CylinderGeometry(0.031, 0.031, 0.118, 20), '#c8a24a', 0.32, 0.6), cup: add(new THREE.CylinderGeometry(0.038, 0.029, 0.13, 20), '#f4e07a', 0.5, 0), bun: add(new THREE.CapsuleGeometry(0.024, 0.11, 6, 14).rotateX(Math.PI / 2), '#d79a52', 0.8, 0), dog: add(new THREE.CapsuleGeometry(0.0135, 0.15, 6, 12).rotateX(Math.PI / 2), '#9c3b22', 0.5, 0, 0.016) };
      this.B.hand_r.add(g);
      const R = this.rest, r = this.R.r;
      g.position.copy(r.m).multiplyScalar(0.075).addScaledVector(r.palm, -0.042);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r.m, r.k, r.palm));
    }
    for (const n in this.tins) this.tins[n].visible = (k === 'dog') === (n === 'bun' || n === 'dog') && (k === 'dog' || (n === 'can') === (k === 'beer'));
    this.tins.cup.material.color.set(k === 'water' ? '#cfe6ee' : '#f1dc6c');
  }

  // both arms up. k 0 standing, 1 all the way
  cheer(t, k) {
    const b = Math.abs(Math.sin(t * 7)) * 0.03 * k;
    this.relaxed({
      px: 0, py: 0.985 + b, pz: 0, pyaw: 0, pbend: 0, cyaw: 0, cbend: lerp(3, -6, k), cside: 0,
      footL: { x: 0.12, z: 0.02, yaw: 14 }, footR: { x: -0.12, z: -0.02, yaw: -14 },
      hands: { l: [0.3, lerp(0.84, 1.75 + b, k), lerp(0.07, 0.12, k)], r: [-0.3, lerp(0.84, 1.75 + b, k), lerp(0.07, 0.12, k)] }, look: V(0, 1.6, 8), curl: lerp(0.3, 0.95, k),
    });
  }

  // a relaxed arm: f swings it forward of the shoulder, e bends the elbow, out holds it off the ribs (degrees)
  hang(s, f, e, out, inn = 0.35) {
    const sg = s === 'l' ? 1 : -1, r = this.R[s];
    const F = f * D, E = e * D, O = out * D;
    const up = V(sg * Math.sin(O), -Math.cos(F) * Math.cos(O), Math.sin(F) * Math.cos(O)).multiplyScalar(r.up), lo = V(sg * Math.sin(O) * inn, -Math.cos(F + E), Math.sin(F + E)).normalize().multiplyScalar(r.lo);
    return this.T['upperarm_' + s].p.clone().add(up).add(lo);
  }

  // standing about: breathing, and the weight drifting from one leg to the other
  idle(t) {
    const br = Math.sin(t * 1.55), w = Math.tanh(Math.sin(t * 0.23 + 0.9) * 3.2), a = Math.sin(t * 0.7) * 0.8;
    this.relaxed({
      px: 0.03 * w, py: 0.996 - 0.004 * Math.abs(w) + br * 0.0012, pz: 0, pyaw: 4 + 3 * w, pbend: 1.5, pside: 2.6 * w, cyaw: -1.5 * w, cbend: 3 - 0.55 * br, cside: -1.7 * w,
      footL: { x: 0.115, z: 0.03, yaw: 16 }, footR: { x: -0.115, z: -0.02, yaw: -17 },
      hands: (s) => this.hang(s, 3 + br * 0.4 + (s === 'l' ? a : -a), 15, 8.5), look: V(Math.sin(t * 0.4) * 2, 1.5, 8), curl: 0.3,
    });
  }

  dispose() {
    for (const n in this.meshes) this.meshes[n].geometry.dispose();
    this.mats.forEach((m) => m.dispose());
    this.skeleton.dispose();
  }
}
