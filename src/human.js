// The golfer: loads the sculpted body, dresses it, and solves a full-body pose every frame.
// Model space: +X = toward the target, +Y = up, +Z = toward the ball. Right-handed golfer.

import * as THREE from 'three';
import { faceOf } from './faces.js';
import { clamp, lerp, smoothstep, fetchBin, loadImage } from './util.js';
import { crest } from './merch.js';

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
    return { sex, bones, parts, morphs: head.morphs, waist: head.waist, tex: { h0, h1, b0, hair, eye, normals } };
  })();
  cache[key].catch(() => delete cache[key]);
  return cache[key];
}

function buildGeometry(part, morphNames, shape) {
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
  const ji = new Uint8Array(nr * 4), jw = new Uint8Array(nr * 4);
  for (let r = 0; r < nr; r++) {
    const s = S[r];
    for (let k = 0; k < 3; k++) {
      pos[r * 3 + k] = P[s * 3 + k];
      nor[r * 3 + k] = N[s * 3 + k];
    }
    uv[r * 2] = part.U[r * 2] / 65535;
    uv[r * 2 + 1] = part.U[r * 2 + 1] / 65535;
    ao[r] = part.AO[s];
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
  return g;
}

// ---------- materials ----------
export const sunShade = { value: 1 }; // 0 when the golfer stands in the shade of a tree
export const sunView = { value: V(0, 1, 0) }; // sun direction in view space, set by the renderer each frame

function patch(mat, { pars = '', color = '', after = '', uniforms = {}, vpars = '', vert = '' }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { uSunView: sunView, uSS: sunShade });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aAo; varying float vAo; varying vec3 vRest; varying vec2 vUv0;')
      .replace('#include <common>', '#include <common>\n' + vpars)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = aAo; vRest = position; vUv0 = uv;\n' + vert);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAo; varying vec3 vRest; varying vec2 vUv0; uniform vec3 uSunView; uniform float uSS;\n' + pars)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + color)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo; reflectedLight.directDiffuse *= mix(1.0, vAo, 0.45);\n' + after + '\nreflectedLight.directDiffuse *= uSS; reflectedLight.directSpecular *= uSS;');
  };
  mat.customProgramCacheKey = () => pars + color + after + vert;
  return mat;
}

const col = (c) => new THREE.Color(c);
function skinMaterial(maps, look, headUv) {
  const u = {
    uTone: { value: col(look.skin) }, uHair: { value: col(look.hairColor) }, uBeard: { value: look.beard || 0 }, uBuzz: { value: look.hair === 'bald' ? 0.12 : 0.92 },
    uS0: { value: headUv ? maps.h0 : maps.b0 }, uS1: { value: maps.h1 },
  };
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0 }), {
    uniforms: u,
    pars: `uniform vec3 uTone; uniform vec3 uHair; uniform float uBeard; uniform float uBuzz; uniform sampler2D uS0; uniform sampler2D uS1;
      float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bh(i), bh(i + vec2(1.0, 0.0)), f.x), mix(bh(i + vec2(0.0, 1.0)), bh(i + vec2(1.0, 1.0)), f.x), f.y); }`,
    color: `${headUv ? 'vec2 suv = vec2((vUv0.x - 0.625) / 0.375, (vUv0.y - 0.14) / 0.70);' : 'vec2 suv = vUv0;'}
      vec3 s0 = texture2D(uS0, suv).rgb;
      float lum = dot(uTone, vec3(0.33));
      vec3 skin = uTone * mix(0.55, 1.12, s0.r);
      skin = mix(skin, skin * vec3(1.12, 0.70, 0.66), s0.g * mix(0.55, 0.85, lum));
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
      skin = mix(skin, uHair * 0.75, s1.g * uBuzz);
      skin = mix(skin, uHair * 0.45, clamp(s0.b * 1.1, 0.0, 0.94));` : ''}
      diffuseColor.rgb = skin;`,
    // light bleeding through skin at the shadow edge
    after: `float ndl = dot(normal, uSunView);
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.13, 0.04, 0.022) * smoothstep(-0.45, 0.02, ndl) * (1.0 - smoothstep(0.02, 0.5, ndl)) * vAo;`,
  });
}
function clothMaterial(c, rough, normalMap, look, at) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0, side: THREE.DoubleSide });
  if (normalMap) {
    m.normalMap = normalMap;
    m.normalScale.set(1.15, 1.15);
  }
  const pat = look ? { solid: 0, stripes: 1, block: 2, pin: 3, camo: 4 }[look.pattern] || 0 : 0;
  return patch(m, {
    uniforms: { uC: { value: col(c) }, uC2: { value: col(look ? look.shirt2 : c) }, uPat: { value: pat }, ...badge(at && look.shirtLogo, at) },
    pars: `${SEW}` + 'uniform vec3 uC; uniform vec3 uC2; uniform int uPat;\nfloat h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }\nfloat n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }',
    color: `vec3 cc = uC;
      if (uPat == 1) cc = mix(uC, uC2, smoothstep(0.32, 0.36, abs(fract(vRest.y * 15.0) - 0.5)));
      else if (uPat == 2) cc = mix(uC, uC2, smoothstep(0.462, 0.466, vRest.y));
      else if (uPat == 3) cc = mix(uC, uC2, 1.0 - smoothstep(0.03, 0.05, abs(fract(vRest.y * 42.0) - 0.5)));
      else if (uPat == 4) { float a = n2(vRest.xy * 22.0 + vRest.z * 9.0); cc = mix(mix(uC, uC2, step(0.52, a)), uC * 0.55, step(0.62, n2(vRest.yx * 27.0 + 7.0))); }
      float wv = n2(vRest.xy * 900.0) * 0.5 + n2(vRest.zy * 900.0) * 0.5;
      diffuseColor.rgb = cc * (0.93 + 0.12 * wv);
      ${SEWN}`,
    after: `float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * rim * 0.12;`,
  });
}
// a course crest sewn on. at: [x, y] of its middle on the body as modelled, how wide, and how far forward the cloth has to be
const SEW = 'uniform sampler2D uLogo; uniform vec4 uLg;', SEWN = 'if (uLg.z > 0.0 && vRest.z > uLg.w) { vec2 lq = (vRest.xy - uLg.xy) / uLg.z + 0.5; if (lq.x > 0.0 && lq.x < 1.0 && lq.y > 0.0 && lq.y < 1.0) { vec4 lt = texture2D(uLogo, lq); diffuseColor.rgb = mix(diffuseColor.rgb, lt.rgb, lt.a); } }';
const badge = (id, at) => ({ uLogo: { value: crest(id || 'none') }, uLg: { value: new THREE.Vector4(...(id ? at : [0, 0, 0, 0])) } });
const cap = (c, rough, id, at) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: rough, side: THREE.DoubleSide }), { pars: SEW, color: SEWN, uniforms: badge(id, at) });
const plain = (c, rough = 0.8, metal = 0) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, side: THREE.DoubleSide }), {});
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
    color: 'vec4 et = texture2D(uEye, vUv0); diffuseColor.rgb = mix(et.rgb * uC * 1.7, et.rgb, et.a) * 0.92;',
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
  address: { H: [0.02, 0.77, 0.37], c: null, f: [1, 0, 0], p: [0, 0.945, -0.12, 0, 20], s: [2, 36, 5], t: 0, e: 0 },
  takeaway: { H: [-0.34, 0.83, 0.33], c: [-1, 0.02, 0.06], f: [0, -0.4, 0.92], p: [-0.02, 0.945, -0.12, -14, 20], s: [-38, 36, 4], t: 0, e: 0 },
  half: { H: [-0.56, 1.27, 0.2], c: [-0.12, 0.95, -0.28], f: [-0.95, -0.1, -0.1], p: [-0.03, 0.945, -0.12, -32, 20], s: [-72, 35, 3], t: 0, e: 0 },
  top: { H: [-0.27, 1.66, -0.12], c: [0.95, 0.1, 0.1], f: [-0.05, 0.75, -0.65], p: [-0.03, 0.945, -0.12, -46, 19], s: [-96, 34, 2], t: 0, e: 0 },
  shift: { H: [-0.42, 1.48, -0.04], c: [0.72, 0.62, -0.2], f: [-0.6, 0.7, -0.35], p: [0.04, 0.93, -0.12, -24, 21], s: [-80, 36, 4], t: 0, e: 0 },
  deliver: { H: [-0.46, 1.1, 0.18], c: [0.02, 0.93, -0.32], f: [-0.95, 0, -0.1], p: [0.08, 0.925, -0.12, 8, 21], s: [-44, 37, 8], t: 0.03, e: 0 },
  slot: { H: [-0.16, 0.85, 0.33], c: [-0.95, 0.2, 0.1], f: [-0.1, -0.5, 0.85], p: [0.1, 0.94, -0.12, 28, 20], s: [-10, 36, 12], t: 0.1, e: 0 },
  impact: { H: [0.11, 0.8, 0.37], c: null, f: [1, 0, 0], p: [0.115, 0.955, -0.11, 42, 18], s: [18, 34, 14], t: 0.2, e: 0 },
  release: { H: [0.42, 0.88, 0.3], c: [0.97, 0.06, 0.2], f: [0.05, 0.6, -0.78], p: [0.13, 0.965, -0.09, 60, 14], s: [48, 31, 15], t: 0.4, e: 0.05 },
  through: { H: [0.5, 1.3, 0.02], c: [0.05, 0.93, -0.34], f: [-0.95, 0.1, 0], p: [0.15, 0.975, -0.06, 78, 8], s: [88, 20, 9], t: 0.75, e: 0.5 },
  finish: { H: [0.13, 1.6, -0.2], c: [-0.84, -0.1, 0.55], f: [-0.2, -0.9, -0.3], p: [0.165, 0.985, -0.03, 92, 2], s: [122, 4, -3], t: 1, e: 1 },
};
const seq = (list) => list.map(([u, k]) => ({ u, k: K[k] }));
const BACK = seq([[0, 'address'], [0.27, 'takeaway'], [0.6, 'half'], [1, 'top']]);
const DOWN = seq([[0, 'top'], [0.32, 'shift'], [0.62, 'deliver'], [0.86, 'slot'], [1, 'impact']]);
const THRU = seq([[0, 'impact'], [0.2, 'release'], [0.5, 'through'], [1, 'finish']]);

const flat = (k, a0) => [...k.H, ...(k.c || a0), ...k.f, ...k.p, ...k.s, k.t, k.e];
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
const _m = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _q = Q(), _q2 = Q();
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
      o.nLo = nA.clone();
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
      const mesh = new THREE.SkinnedMesh(buildGeometry(P[n], d.morphs, shape), m);
      mesh.bind(this.skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.inner.add(mesh);
      this.meshes[n] = mesh;
      if (!this.mats.includes(m)) this.mats.push(m);
    };
    const body = skinMaterial(d.tex, L, false);
    add('head', skinMaterial(d.tex, L, true));
    add('arms', body);
    add('eyes', eyeMaterial(d.tex.eye, L.eyes));
    add('glove', plain('#eeece6', 0.7));
    add('polo', clothMaterial(L.shirt, 0.86, nm.polo, L, d.sex === 'female' ? [0.066, 0.35, 0.052, 0.02] : [0.088, 0.475, 0.06, 0.02]));
    const collar = clothMaterial(L.pattern === 'solid' || L.pattern === 'camo' ? L.shirt : L.shirt2, 0.88);
    add('collar', collar);
    add('placket', collar);
    add('buttons', plain('#d8d4c8', 0.4));
    const bottom = L.bottom === 'shorts' ? 'shorts' : 'pants';
    add(bottom, clothMaterial(L.bottomColor, 0.9, nm[bottom]));
    if (bottom !== 'pants') add('legs', body);
    {
      add('belt', plain(new THREE.Color(L.belt || '#3a2416'), 0.5));
      add('buckle', plain('#c9ccd0', 0.28, 0.95));
      const trim = plain(new THREE.Color(L.bottomColor).multiplyScalar(0.86), 0.9);
      add('loops', trim);
      add('welts', trim);
    }
    add('shoes', plain(L.shoes, 0.55));
    add('soles', plain('#f2f0ea', 0.7));
    add('laces', plain(new THREE.Color(L.shoes).multiplyScalar(0.8), 0.85));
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
    this.L = len; // hands to club head
    const hy = putter ? 0.8 : 0.77;
    this.addressH = V(0.02, hy, putter ? 0.32 : 0.37);
    const drop = hy - 0.02;
    const reach = Math.sqrt(Math.max(len * len - drop * drop, 0.02));
    this.ballX = putter ? 0.05 : clamp((len - 0.82) * 0.75, 0, 0.16);
    this.ball = V(this.ballX, 0, this.addressH.z + reach);
    this.stance = putter ? 0.17 : clamp(0.2 + (len - 0.82) * 0.28, 0.2, 0.29);
  }

  // phase: 'back' | 'down' | 'thru', u 0..1. amp scales how far through the finish goes.
  swing(phase, u, amp = 1) {
    if (this.putter) return this.stroke(phase, u, amp);
    const v = this.v;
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
    const d = [this.addressH.x + r, this.addressH.y + 0.62 * (1 - Math.cos(a * 0.42)), this.addressH.z, c.x, c.y, c.z, 1, 0, 0, 0, 0.955, -0.12, 0, 26, a * 9, 42, 2 - a * 5, 0, phase === 'thru' ? 0.25 * u : 0];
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
    this.arm('l', this.wristL, V(0.35 + 0.3 * fin, -1, -0.25 + 0.6 * fin), this.qGripL);
    this.arm('r', this.wristR, V(-0.45 - 0.1 * back, -1, -0.45 + 0.2 * fin), this.qGripR);
    this.fingers('l', 1);
    this.fingers('r', 1);
    this.commit();
  }

  // Trunk and legs
  body(o) {
    const T = this.T, R = this.rest, leg = this.legLen;
    const qp = euler(o.pbend, 0, o.pyaw, T.pelvis.q);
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
    T['ball_' + s].q.setFromAxisAngle(side, (F.y ? pitch * 0.6 : pitch * 0.18)).multiply(qy);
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
    const w = V().crossVectors(c, f).normalize();
    const mk = (deg) => {
      const a = deg * D;
      return { m: c.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, -Math.sin(a)), k: c.clone().multiplyScalar(Math.sin(a)).addScaledVector(w, Math.cos(a)) };
    };
    const L = mk(44), Rr = mk(48);
    this.qGripL = basisQ(L.m, L.k, Q()).multiply(this.R.l.qHand);
    this.qGripR = basisQ(Rr.m, Rr.k, Q()).multiply(this.R.r.qHand);
    this.wristL = H.clone().addScaledVector(c, -0.035).addScaledVector(L.m, -0.078).addScaledVector(f, 0.026);
    this.wristR = H.clone().addScaledVector(c, 0.045).addScaledVector(Rr.m, -0.08).addScaledVector(f, -0.026);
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
        sum += lerp([14, 20, 14][i], a, amt);
        const n = `${f}_0${i + 1}_${s}`;
        T[n].q.copy(q).multiply(_q.setFromAxisAngle(ax, sum * D));
        this.follow(n, par);
        par = n;
      });
    }
    let par = 'hand_' + s;
    [0, 1, 2].forEach((i) => {
      const n = `thumb_0${i + 1}_${s}`;
      T[n].q.copy(q).multiply(_q.setFromAxisAngle(r.m, (s === 'l' ? 1 : -1) * amt * 22 * D)).multiply(_q2.setFromAxisAngle(ax, amt * [8, 16, 26][i] * D));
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
      const h = o.hands[s], sg = s === 'l' ? 1 : -1;
      const w = V(h[0], h[1], h[2]), wr = s === 'l' ? wk : 0;
      if (wr) w.lerp(wt, wr).add(V(0.1, 0, 0.12).multiplyScalar(Math.sin(wr * Math.PI)));
      const sh = this.T['upperarm_' + s].p;
      const el = V();
      const pole = V(...(o.pole || [0.25, -0.2, -1])).multiply(V(sg, 1, 1)).lerp(V(0.75, -0.75, -0.1), wr);
      const c = this.bend(sh, w, this.R[s].up, this.R[s].lo, pole.clone().applyQuaternion(this.qChest), el);
      const fore = V().subVectors(c || w, el).normalize();
      const thumb = o.thumbs ? V(...o.thumbs).multiply(V(sg, 1, 1)) : V(-sg * 0.35, 0.1, 1).applyQuaternion(this.qChest);
      if (wr) thumb.lerp(V(0.1, 0.5, -0.86).applyQuaternion(this.qChest), wr);
      const m = fore.clone();
      thumb.addScaledVector(m, -thumb.dot(m)).normalize();
      const q = basisQ(m, thumb, Q()).multiply(this.R[s].qHand);
      this.arm(s, w, pole, q);
      this.fingers(s, o.curl === undefined ? 0.25 : o.curl);
    }
    this.commit();
  }

  walk(phase, speed) {
    const s = clamp(speed / 1.6, 0, 1), a = phase, sn = Math.sin(a), cs = Math.cos(a);
    const foot = (ph) => {
      const x = Math.sin(ph), up = Math.max(0, Math.cos(ph));
      return { z: x * 0.34 * s, y: up * 0.13 * s, pitch: (x < 0 ? -x * 34 : -x * 16) * s };
    };
    const L = foot(a), Rr = foot(a + Math.PI);
    this.relaxed({
      px: 0.015 * sn * s, py: 0.985 - 0.018 * Math.abs(sn) * s, pz: 0, pyaw: -7 * sn * s, pbend: 3, cyaw: 7 * sn * s, cbend: 4 + 2 * s, cside: 0,
      footL: { x: 0.095, z: L.z, y: L.y, yaw: 6, pitch: L.pitch }, footR: { x: -0.095, z: Rr.z, y: Rr.y, yaw: -6, pitch: Rr.pitch },
      hands: { l: [0.27, 0.86 + 0.03 * Math.abs(sn) * s, 0.06 - 0.24 * sn * s], r: [-0.27, 0.86 + 0.03 * Math.abs(sn) * s, 0.06 + 0.24 * sn * s] },
      look: V(0, 1.45, 14), curl: 0.3,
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

  // both arms up. k 0 standing, 1 all the way
  cheer(t, k) {
    const b = Math.abs(Math.sin(t * 7)) * 0.03 * k;
    this.relaxed({
      px: 0, py: 0.985 + b, pz: 0, pyaw: 0, pbend: 0, cyaw: 0, cbend: lerp(3, -6, k), cside: 0,
      footL: { x: 0.12, z: 0.02, yaw: 14 }, footR: { x: -0.12, z: -0.02, yaw: -14 },
      hands: { l: [0.3, lerp(0.84, 1.75 + b, k), lerp(0.07, 0.12, k)], r: [-0.3, lerp(0.84, 1.75 + b, k), lerp(0.07, 0.12, k)] }, look: V(0, 1.6, 8), curl: lerp(0.3, 0.95, k),
    });
  }

  idle(t) {
    const b = Math.sin(t * 1.7) * 0.004;
    this.relaxed({
      px: 0.02, py: 0.985 + b, pz: 0, pyaw: 4, pbend: 2, cyaw: 0, cbend: 3, cside: 1,
      footL: { x: 0.12, z: 0.02, yaw: 14 }, footR: { x: -0.12, z: -0.02, yaw: -14 },
      hands: { l: [0.27, 0.84 + b, 0.07], r: [-0.27, 0.84 + b, 0.07] }, look: V(Math.sin(t * 0.4) * 2, 1.5, 8), curl: 0.3,
    });
  }

  dispose() {
    for (const n in this.meshes) this.meshes[n].geometry.dispose();
    this.mats.forEach((m) => m.dispose());
    this.skeleton.dispose();
  }
}
