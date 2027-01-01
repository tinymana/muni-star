// The world: atmosphere, terrain, forest, water, grass, props and the final image.
import * as THREE from 'three';
import { clamp, lerp, makeRng, fetchBin, loadImage, LITE } from './util.js';
import { BALL_R, CUP_R } from './physics.js';
import { ballGeo, ballMaterial, SpinBall } from './ball.js';
import { sunView, sunShade } from './human.js';
import { dark, LAMP, SKY_PARS, Weather, share } from './sky.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ENC = /* glsl */ `vec3 dec(vec3 c){ return pow(c, vec3(2.2)) * 1.6; }`;
export const HAZE = /* glsl */ `
uniform vec3 uHzA; uniform vec3 uHzB;
vec3 hazeColor(vec3 d, vec2 sunXZ){ float ca = clamp(dot(normalize(d.xz + vec2(1e-5)), sunXZ) * 0.5 + 0.5, 0.0, 1.0); float w = pow(ca, 2.2); return mix(uHzA, uHzB, w); }`;
// clear air still has miles in it: the far trees go pale and blue long before the mountains do
const airOf = (t) => (t.fog > 1500 && !t.space ? t.fog * 0.5 : t.fog);
const SUN_XZ = new THREE.Vector2(0, -1);
const V = (a) => ({ value: V3(a[0], a[1], a[2]) });
// What a course looks like. Mulligan's golden evening is the default; the others override parts of it in course.json.
const DEFAULT = {
  sun: [1.0, 0.77, 0.5], sunI: 6.4, amb: [0.64, 0.74, 1.0], ambG: [0.44, 0.42, 0.3], ambI: 1.9, hz: [[0.6, 0.6, 0.74], [1.02, 0.74, 0.5]], fog: 5200, zen: [0.34, 0.47, 0.78], back: [0.95, 0.88, 0.34],
  rough: [1, 1, 1], dry: 0.75, regolith: 0, fair: [1, 1, 1], sand: [0.7, 0.585, 0.415], blade: [1, 1, 1], bladeH: 1, rock: [0.42, 0.36, 0.3], rockK: 0, woods: 1500, woodsMix: [0.5, 0.36, 0.14], sea: 0,
  shore: [0.115, 0.092, 0.058], shoreW: 1.5, shallow: [0.085, 0.095, 0.055], deep: [0.018, 0.042, 0.046], surf: 0, exp: 1, space: 0, path: [0.4, 0.385, 0.355],
};
const theme = { uHzA: { value: share(V3(0, 0, 0)) }, uHzB: { value: share(V3(0, 0, 0)) }, uSunC: V([0, 0, 0]), uAmbS: V([0, 0, 0]), uAmbG: V([0, 0, 0]), uBackC: V([0, 0, 0]), uFog: { value: 5200 }, uZen: V([0, 0, 0]), uRoughC: V([1, 1, 1]), uDry: { value: 0 }, uReg: { value: 0 }, uPlug: { value: 0 }, uLot: { value: new THREE.Vector4(0, 0, 1, 0) }, uLotS: { value: new THREE.Vector4(0, 0, 0, 0) }, uFairC: V([1, 1, 1]), uSandC: V([1, 1, 1]), uBladeC: V([1, 1, 1]), uBladeH: { value: 1 }, uRock: V([1, 1, 1]), uRockK: { value: 0 }, uShore: V([1, 1, 1]), uShoreW: { value: 1 }, uShal: V([1, 1, 1]), uDeep: V([1, 1, 1]), uSurf: { value: 0 }, uPathC: V([1, 1, 1]) };
function applyTheme(t) {
  const set = (k, a, m = 1) => theme[k].value.set(a[0] * m, a[1] * m, a[2] * m);
  set('uHzA', t.hz[0]);
  set('uHzB', t.hz[1]);
  set('uSunC', t.sun, t.sunI / Math.PI);
  set('uAmbS', t.amb, t.ambI / Math.PI);
  set('uAmbG', t.ambG, t.ambI / Math.PI);
  set('uBackC', t.back);
  set('uZen', t.zen);
  set('uRoughC', t.rough);
  set('uFairC', t.fair);
  set('uSandC', t.sand);
  set('uBladeC', t.blade);
  set('uRock', t.rock);
  set('uPathC', t.path);
  set('uShore', t.shore);
  set('uShal', t.shallow);
  set('uDeep', t.deep);
  theme.uFog.value = airOf(t);
  theme.uDry.value = t.dry;
  theme.uReg.value = t.regolith;
  theme.uBladeH.value = t.bladeH;
  theme.uRockK.value = t.rockK;
  theme.uShoreW.value = t.shoreW;
  theme.uSurf.value = t.surf;
  // built-in materials copy these when they are first drawn
  for (const n in THREE.ShaderLib) {
    const u = THREE.ShaderLib[n].uniforms;
    if (u && u.fogColor) {
      Object.assign(u, { uHzA: theme.uHzA, uHzB: theme.uHzB }, dark);
    }
  }
  return t;
}
const blobs = { uBlob: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) } };
const BLOB = `uniform vec4 uBlob[6]; float under(vec2 p){ float a = 1.0; for (int i = 0; i < 6; i++) { vec2 d = p - uBlob[i].xy; float k = max(0.0, 1.0 - dot(d, d) * uBlob[i].z); a *= 1.0 - uBlob[i].w * k * k; } return a; }`;
const common = { ...theme, ...dark, uSunXZ: { value: SUN_XZ }, uTime: { value: 0 }, uSunDir: { value: V3(0, 1, 0) }, uCam: { value: V3(0, 0, 0) } };

// Every built-in material fades into the same directional haze as the painted horizon.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW = mvPosition.xyz * mat3(viewMatrix);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogW; uniform vec3 fogColor; uniform float fogDensity;\n${HAZE}${LAMP}\n#endif`;
// floodlights and headlights, for everything built-in. Shadows near you come from the moon, so nobody floats
THREE.ShaderChunk.lights_fragment_end += `\n#ifdef USE_FOG
  if (uDark.x > 0.0) { float sh0 = 1.0;
  #if NUM_DIR_LIGHTS > 0
    sh0 = clamp(directLight.color.b / max(directionalLights[0].color.b, 0.0001), 0.0, 1.0);
  #endif
    reflectedLight.indirectDiffuse += uLampC * lampLit(cameraPosition + vFogW, inverseTransformDirection(normal, viewMatrix)) * mix(0.38, 1.0, sh0) * BRDF_Lambert(material.diffuseColor); }
#endif\n`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fd = length(vFogW); float fa = 1.0 - exp(-pow(fd * fogDensity, 1.15));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeColor(vFogW, fogColor.xy * 2.0 - 1.0) * 0.86, fa);
#endif`;

export const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function half(im) {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth >> 1;
  c.height = im.naturalHeight >> 1;
  const g = c.getContext('2d');
  if (!g) return im;
  g.drawImage(im, 0, 0, c.width, c.height);
  return c;
}
const T = async (url, { srgb = false, repeat = false, flip = true, aniso = 8, mips = true } = {}) => {
  const im = await loadImage(url), t = new THREE.Texture(LITE && im.naturalWidth > 1024 ? half(im) : im);
  t.needsUpdate = true;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = flip;
  t.anisotropy = aniso;
  t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
};

function readPack(buf, yUp) {
  const hl = new Uint32Array(buf, 0, 1)[0];
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const o0 = 4 + hl, out = {};
  for (const p of head) {
    const q = new Uint16Array(buf, o0 + p.pos, p.nv * 3), n8 = new Int8Array(buf, o0 + p.nrm, p.nv * 3);
    const pos = new Float32Array(p.nv * 3), nrm = new Float32Array(p.nv * 3);
    for (let i = 0; i < p.nv; i++) {
      const a = [0, 1, 2].map((k) => p.lo[k] + (q[i * 3 + k] / 65535) * (p.hi[k] - p.lo[k]));
      const b = [n8[i * 3] / 127, n8[i * 3 + 1] / 127, n8[i * 3 + 2] / 127];
      pos.set(yUp ? a : [a[0], a[2], -a[1]], i * 3);
      nrm.set(yUp ? b : [b[0], b[2], -b[1]], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('col', new THREE.BufferAttribute(new Uint8Array(buf, o0 + p.col, p.nv * 4), 4, true));
    if (p.uv !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o0 + p.uv, p.nv * 2), 2, true));
    if (p.mr !== undefined) g.setAttribute('mr', new THREE.BufferAttribute(new Uint8Array(buf, o0 + p.mr, p.nv * 2), 2, true));
    g.setIndex(new THREE.BufferAttribute(p.wide ? new Uint32Array(buf, o0 + p.idx, p.ni) : new Uint16Array(buf, o0 + p.idx, p.ni), 1));
    g.computeBoundingSphere();
    out[p.n] = g;
  }
  return out;
}

function mirror(g, ax) {
  for (const n of ['position', 'normal']) {
    const a = g.attributes[n].array;
    for (let i = ax; i < a.length; i += 3) a[i] *= -1;
  }
  const I = g.index.array;
  for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
}

// ---------- post ----------
class Post {
  constructor(r) {
    this.r = r;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.q.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.q);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (u, fs) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
    this.bright = mk({ t: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0) * px; c += min(texture2D(t, vUv + o).rgb, vec3(6.0)); } c *= 0.25; float l = mix(max(c.r, max(c.g, c.b)), dot(c, vec3(0.3, 0.6, 0.1)), 0.6); gl_FragColor = vec4(c * smoothstep(0.85, 1.9, l), 1.0); }`);
    this.blur = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
    this.ao = mk({ z: { value: null }, px: { value: new THREE.Vector2() }, P: { value: new THREE.Vector4() }, nf: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D z; uniform vec2 px; uniform vec4 P; uniform vec2 nf;
      float far(vec2 u){ float d = texture2D(z, u).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); } vec3 at(vec2 u){ float d = far(u); return vec3((u * 2.0 - 1.0) * P.xy * d, -d); }
      void main(){ vec3 p = at(vUv); if (-p.z > 45.0) { gl_FragColor = vec4(1.0); return; }
        vec3 a = at(vUv + vec2(px.x, 0.0)) - p, b = p - at(vUv - vec2(px.x, 0.0)), c = at(vUv + vec2(0.0, px.y)) - p, d = p - at(vUv - vec2(0.0, px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float r = 0.42, s = r / (-p.z) / P.y * 0.5, o = 0.0, q = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; s = min(s, 0.12);
        for (int i = 0; i < 8; i++) { float t = (float(i) + 0.5) / 8.0, g = q + float(i) * 2.39996; vec3 v = at(vUv + vec2(cos(g) * P.y / P.x, sin(g)) * s * sqrt(t)) - p; float l = length(v) + 1e-4; o += max(dot(v, n) / l - 0.12, 0.0) * smoothstep(r * 1.6, r * 0.3, l); }
        gl_FragColor = vec4(mix(clamp(1.0 - o / 8.0 * 2.1, 0.0, 1.0), 1.0, smoothstep(25.0, 45.0, -p.z))); }`);
    this.soft = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ float a = 0.0; for (int i = 0; i < 4; i++) a += texture2D(t, vUv + d * (float(i) - 1.5)).r; gl_FragColor = vec4(a * 0.25); }`);
    this.none = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.none.needsUpdate = true;
    this.final = mk({ ao: { value: this.none }, t: { value: null }, b: { value: null }, b2: { value: null }, asp: { value: 1 }, sun: { value: V3(0, 0, 0) }, time: { value: 0 }, fade: { value: 0 }, exposure: { value: 1 }, lift: { value: 1 }, flare: { value: V3(0.12, 0.074, 0.036) }, high: { value: new THREE.Vector2(0, 0) } }, `varying vec2 vUv; uniform sampler2D ao; uniform sampler2D t; uniform sampler2D b; uniform sampler2D b2; uniform float asp; uniform vec3 sun; uniform float time; uniform float fade; uniform float exposure; uniform float lift; uniform vec3 flare; uniform vec2 high;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main(){ vec3 c = texture2D(t, vUv).rgb; c *= mix(vec3(0.22, 0.26, 0.32), vec3(1.0), texture2D(ao, vUv).r); c += texture2D(b, vUv).rgb * 0.13 + texture2D(b2, vUv).rgb * 0.15;
        if (sun.z > 0.0) { vec2 d = (vUv - sun.xy) * vec2(asp, 1.0); c += flare * exp(-dot(d, d) * 4.0) * sun.z; }
        c = aces(c * 0.74 * exposure); float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 0.98); c = mix(c, c * vec3(1.03, 1.0, 0.955), 0.8); c += vec3(0.0, 0.006, 0.012) * (1.0 - l) * lift;
        if (high.x > 0.0) { float g = dot(c, vec3(0.299, 0.587, 0.114)); vec3 w = mix(vec3(g), c, 1.0 + 0.55 * high.x); w *= 1.0 + 0.07 * high.x * sin(vec3(0.0, 2.1, 4.2) + high.y + g * 5.0); c = clamp(w, 0.0, 1.0); }
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.42; c = pow(max(c, 0.0), vec3(1.0 / 2.2)); float n = fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453); c += (n - 0.5) / 160.0; gl_FragColor = vec4(c * (1.0 - fade), 1.0); }`);
  }
  size(w, h) {
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    [this.main, this.a, this.b, this.c, this.d, this.z, this.s1, this.s2].forEach((t) => t && t.dispose());
    this.z = this.s1 = this.s2 = null;
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: LITE ? 2 : 4 });
    if (this.wantAo) {
      this.z = this.main.depthTexture = new THREE.DepthTexture(w, h);
      const half = { format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.s1 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, half);
      this.s2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, half);
    }
    const a = Math.max(1, w >> 2), b = Math.max(1, h >> 2), e = Math.max(1, w >> 4), f = Math.max(1, h >> 4);
    this.a = new THREE.WebGLRenderTarget(a, b, o);
    this.b = new THREE.WebGLRenderTarget(a, b, o);
    this.c = new THREE.WebGLRenderTarget(e, f, o);
    this.d = new THREE.WebGLRenderTarget(e, f, o);
  }
  pass(m, target) {
    this.q.material = m;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  blurPair(a, b) {
    const u = this.blur.uniforms;
    u.t.value = a.texture;
    u.d.value.set(1 / a.width, 0);
    this.pass(this.blur, b);
    u.t.value = b.texture;
    u.d.value.set(0, 1 / a.height);
    this.pass(this.blur, a);
  }
  finish(cam) {
    const F = this.final.uniforms;
    F.ao.value = this.none;
    if (this.z && cam) {
      const u = this.ao.uniforms, t = Math.tan((cam.fov * Math.PI) / 360), q = this.soft.uniforms;
      u.z.value = this.z;
      u.px.value.set(1 / this.main.width, 1 / this.main.height);
      u.P.value.set(t * cam.aspect, t, 0, 0);
      u.nf.value.set(cam.near, cam.far);
      this.pass(this.ao, this.s1);
      q.t.value = this.s1.texture;
      q.d.value.set(1 / this.s1.width, 0);
      this.pass(this.soft, this.s2);
      q.t.value = this.s2.texture;
      q.d.value.set(0, 1 / this.s1.height);
      this.pass(this.soft, this.s1);
      F.ao.value = this.s1.texture;
    }
    this.bright.uniforms.t.value = this.main.texture;
    this.bright.uniforms.px.value.set(1 / this.main.width, 1 / this.main.height);
    this.pass(this.bright, this.a);
    this.blurPair(this.a, this.b);
    this.blur.uniforms.t.value = this.a.texture;
    this.blur.uniforms.d.value.set(1 / this.a.width, 0);
    this.pass(this.blur, this.c);
    this.blurPair(this.c, this.d);
    this.blurPair(this.c, this.d);
    const u = this.final.uniforms;
    u.t.value = this.main.texture;
    u.b.value = this.a.texture;
    u.b2.value = this.c.texture;
    u.asp.value = this.main.width / this.main.height;
    this.pass(this.final, null);
  }
}

// ---------- world ----------
const SPECIES = ['oak0', 'oak1', 'euc0', 'euc1', 'palm0', 'palm1'];
const VIEWS = 8, NEAR = LITE ? 54 : isIOS ? 66 : 78;
// What each graphics setting buys. dots: the most screen dots drawn for each point, near: how far off a tree is still a whole tree,
// shadow and mirror: how fine the moving shadow and the ponds are, blades: how far the grass blades reach, ao: soft shade in every crease
export const GFX = {
  auto: { dots: LITE ? 1.25 : isIOS ? 1.7 : 1.75, near: NEAR, shadow: 1536, mirror: 512, blades: 1, ao: 0 },
  low: { dots: 1.1, near: 46, shadow: 1024, mirror: 0, blades: 0.6, ao: 0 },
  medium: { dots: 1.5, near: 64, shadow: 1536, mirror: 512, blades: 1, ao: 0 },
  high: { dots: 2.25, near: 100, shadow: 2048, mirror: 1024, blades: 1.25, ao: 1 },
};

export class World {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xffffff, 1 / 5200);
    this.post = new Post(renderer);
    this.time = 0;
    this.v = V3(0, 0, 0);
    this.mirror = new THREE.PerspectiveCamera();
    this.frustum = new THREE.Frustum();
    this.quality = 1;
    this.gfx = GFX.auto;
  }

  async load(course, onStep = () => {}) {
    this.course = course;
    this.night = this.wet = 0;
    dark.uDark.value.set(0, 0, 0, 0);
    this.light({ ...DEFAULT, ...(course.data.theme || {}) });
    const s = course.data.sun, a = (s.az * Math.PI) / 180, e = (s.el * Math.PI) / 180;
    this.sun = V3(0, 1, 0);
    this.aimSun(V3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)));
    const W = 'assets/world/', K = course.data.sky ? `assets/courses/${course.data.sky}/` : W;
    const [sky, hor, fol, foln, rc, rn, fc, fn, sn, plants, props] = await Promise.all([
      T(K + 'sky.webp', { mips: false }), T(K + 'horizon.webp', { aniso: 4 }),
      T(W + 'foliage.webp', { srgb: true, flip: false }), T(W + 'foliage_n.webp', { flip: false }),
      T(W + 'rough_c.webp', { srgb: true, repeat: true }), T(W + 'rough_n.webp', { repeat: true }), T(W + 'fair_c.webp', { srgb: true, repeat: true }), T(W + 'fair_n.webp', { repeat: true }), T(W + 'sand_n.webp', { repeat: true }),
      fetchBin(W + 'plants.bin'), fetchBin(W + 'props.bin'),
    ]);
    onStep(0.5);
    this.tex = { sky, hor, fol, foln, rc, rn, fc, fn, sn };
    this.plants = readPack(plants, true);
    this.props = readPack(props, false);
    // clubs are modelled left-handed and the cart right-hand drive; mirror them
    for (const n of ['driver', 'wood', 'iron', 'wedge', 'putter']) mirror(this.props[n], 2);
    mirror(this.props.cart, 0);
    hor.wrapS = sky.wrapS = THREE.RepeatWrapping;
    this.lights();
    this.buildSky();
    this.buildMaps();
    this.buildTrees();
    this.bakeImpostors();
    onStep(0.75);
    this.buildTerrain();
    this.buildWater();
    this.buildGrass();
    this.buildProps();
    this.bakeShade();
    this.buildBall();
    this.bakeEnv();
    this.setGfx(this.gfx);
    onStep(0.95);
  }

  setGfx(o) {
    this.gfx = o;
    const sh = this.dir.shadow, k = Math.min(o.blades, this.gridR);
    if (sh.mapSize.x !== o.shadow) {
      sh.mapSize.set(o.shadow, o.shadow);
      if (sh.map) sh.map.dispose();
      sh.map = null;
    }
    if (this.refl && o.mirror && this.refl.width !== o.mirror) this.refl.setSize(o.mirror, o.mirror);
    this.grassU.uRad.value = this.gridU * k;
    this.grass.geometry.instanceCount = Math.floor(this.gridN * Math.min(1, (k / this.gridR) ** 2));
    this.lastLod.set(1e9, 0, 0);
    this.post.wantAo = !!o.ao;
    if (this.post.main) this.post.size(this.post.main.width, this.post.main.height);
  }

  // the course's numbers, into everything that uses them
  light(t) {
    this.theme = t;
    applyTheme(t);
    this.scene.fog.density = 1 / airOf(t);
    const u = this.post.final.uniforms, own = this.course.data.theme && this.course.data.theme.sun;
    u.exposure.value = t.exp;
    u.lift.value = t.space ? 0 : 1;
    if (own || this.night || this.wet || this.late) u.flare.value.set(...t.sun).multiplyScalar(t.space ? 0.021 : (0.084 * t.sunI) / 6.4);
    else u.flare.value.set(0.12, 0.074, 0.036);
    if (!this.hemi) return;
    this.hemi.color.setRGB(...t.amb);
    this.hemi.groundColor.setRGB(...t.ambG);
    this.hemi.intensity = t.ambI;
    this.dir.color.setRGB(...t.sun);
    this.dir.intensity = t.sunI;
  }
  aimSun(v) {
    this.sun.copy(v);
    common.uSunDir.value.copy(v);
    SUN_XZ.set(v.x, v.z).normalize();
    this.scene.fog.color.setRGB(SUN_XZ.x * 0.5 + 0.5, SUN_XZ.y * 0.5 + 0.5, 0, THREE.LinearSRGBColorSpace);
  }

  lights() {
    this.hemi = new THREE.HemisphereLight(new THREE.Color(...this.theme.amb), new THREE.Color(...this.theme.ambG), this.theme.ambI);
    this.scene.add(this.hemi);
    const d = (this.dir = new THREE.DirectionalLight(new THREE.Color(...this.theme.sun), this.theme.sunI));
    d.castShadow = true;
    d.shadow.mapSize.set(1536, 1536);
    Object.assign(d.shadow.camera, { near: 1, far: 60 });
    this.shadowBox(4.5);
    d.shadow.bias = -0.0004;
    d.shadow.normalBias = 0.018;
    d.shadow.radius = 2.5;
    this.scene.add(d, d.target);
  }

  shadowBox(s) {
    if (this.sbox === s) return;
    this.sbox = s;
    const c = this.dir.shadow.camera;
    c.left = c.bottom = -s;
    c.right = c.top = s;
    c.updateProjectionMatrix();
  }

  buildSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ...common, sky: { value: this.tex.sky }, hor: { value: this.tex.hor }, uSunVis: { value: 1 }, uCity: { value: this.course.data.sky ? { coyote: 1, quarry: 1, harbor: 0.8 }[this.course.data.sky] || 0 : this.theme.space ? 0 : 1 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform sampler2D sky; uniform sampler2D hor; uniform vec2 uSunXZ; uniform vec3 uSunDir; uniform float uTime; uniform float uSunVis; uniform vec3 uSunC; ${ENC} ${HAZE} ${SKY_PARS}
        void main(){ vec3 v = normalize(d); float az = atan(v.x, -v.z) / 6.2831853; float azw = fract(az + 1.0); float el = asin(clamp(v.y, -1.0, 1.0));
          vec2 g = vec2(dFdx(az), dFdy(az)); if (abs(g.x) > 0.5) g.x = 0.0; if (abs(g.y) > 0.5) g.y = 0.0;
          float sy = pow(max(el, 0.0) / 1.5707963, 1.0 / 1.5); vec3 c = dec(textureGrad(sky, vec2(azw, sy * 0.998 + 0.001), vec2(g.x, dFdx(sy)), vec2(g.y, dFdy(sy))).rgb);
          c = mix(hazeColor(v, uSunXZ), c, smoothstep(-0.002, 0.03, el)); float mu = dot(v, uSunDir); vec3 hz = hazeColor(v, uSunXZ); if (uDusk != 0.0) c = duskSky(c, v, el, hz, uSunDir); if (uDark.x + uDark.w > 0.0) c = weatherSky(c, v, el, hz, uSunDir, uTime); else c += uSunC * 4.4 * smoothstep(0.99988, 0.99996, mu) * uSunVis;
          float hy = (el + 0.143117) / 0.390954; if (hy < 1.0) { float yy = clamp(hy, 0.004, 0.996); vec4 h = textureGrad(hor, vec2(azw, yy), vec2(g.x, dFdx(hy)), vec2(g.y, dFdy(hy))); vec3 ld = dec(h.rgb); if (uDusk < 0.0) ld = mix(ld * 0.9, hz * 0.95, 0.62 * min(1.0, -uDusk * 1.3)); if (uDusk > 0.0) ld *= uDusk > 1.5 ? vec3(0.36, 0.27, 0.36) : vec3(0.92, 0.74, 0.70); if (uDark.x + uDark.w > 0.0) ld = weatherLand(ld, azw, el, hz); c = mix(c, ld, h.a); }
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);
  }

  bakeEnv() {
    // image-based light from the painted sky, for metal, balls and paint
    const s = new THREE.Scene();
    const m = this.sky.clone();
    s.add(m);
    const g = new THREE.Mesh(new THREE.CircleGeometry(40, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.15, 0.05).multiplyScalar(this.night ? 0.4 : this.wet ? 0.6 : 1) }));
    g.rotation.x = -Math.PI / 2;
    g.position.y = -1.2;
    s.add(g);
    const p = new THREE.PMREMGenerator(this.r);
    this.sky.material.uniforms.uSunVis.value = 0;
    this.env = p.fromScene(s, 0, 0.1, 100).texture;
    this.sky.material.uniforms.uSunVis.value = 1;
    this.propMat.envMap = this.ballMat.envMap = this.env;
    this.propMat.envMapIntensity = 0.55;
    p.dispose();
  }

  buildMaps() {
    const c = this.course, d = c.data;
    const mk = (arr) => {
      const t = new THREE.DataTexture(arr, d.tw, d.th, THREE.RGBAFormat);
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    };
    this.mapA = mk(c.A);
    this.mapB = mk(c.B);
    const h = new Uint16Array(c.H.length);
    for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(c.H[i]);
    const ht = (this.mapH = new THREE.DataTexture(h, c.nx, c.nz, THREE.RedFormat, THREE.HalfFloatType));
    ht.magFilter = ht.minFilter = THREE.LinearFilter;
    ht.needsUpdate = true;
    this.mu = {
      ...common, uA: { value: this.mapA }, uB: { value: this.mapB }, uH: { value: this.mapH }, uShade: { value: null },
      uBox: { value: new THREE.Vector4(c.x0, c.z0, 1 / (c.x1 - c.x0), 1 / (c.z1 - c.z0)) },
      uHBox: { value: new THREE.Vector4(c.x0 - c.cell / 2, c.z0 - c.cell / 2, 1 / (c.nx * c.cell), 1 / (c.nz * c.cell)) },
    };
  }

  // ----- forest -----
  treeMaterial(near) {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: 0.42 });
    m.alphaToCoverage = true;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, common, { uFol: { value: this.tex.fol }, uFolN: { value: this.tex.foln } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 col; attribute float aTint; varying vec4 vCol; varying vec2 vU; varying float vTint; varying float vHue; uniform float uTime;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; vCol = col; vU = uv; vTint = aTint; vHue = sin(position.x * 1.3 + position.y * 1.9 + aTint * 9.0) * sin(position.z * 1.7 + position.y * 1.1) * 0.5 + 0.5;
          vec3 iw = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]); float ph = iw.x * 0.13 + iw.z * 0.17; float sw = col.a * 2.0;
          transformed.x += sw * (sin(uTime * 0.9 + ph + position.y * 0.15) * 0.10 + sin(uTime * 3.1 + position.x * 1.7 + position.z * 2.1 + ph) * 0.028); transformed.z += sw * (cos(uTime * 0.75 + ph) * 0.07 + sin(uTime * 2.7 + position.z * 1.9 + position.y) * 0.024);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vCol; varying vec2 vU; varying float vTint; varying float vHue; uniform sampler2D uFol; uniform sampler2D uFolN; uniform vec3 uSunDir; uniform vec3 uBackC;')
        .replace('#include <map_fragment>', `vec4 ft = texture2D(uFol, vU); float lod = textureQueryLodSafe(vU); diffuseColor.a = clamp(ft.a * (1.0 + lod * 0.22), 0.0, 1.0); bool bark = vU.y > 0.6667 && vU.x > 0.25; if (bark) diffuseColor.a = 1.0; else if (vViewPosition.z < 2.2) discard;
          diffuseColor.rgb = ft.rgb * vCol.rgb * 2.0 * (bark ? vec3(0.8) : mix(vec3(0.86, 0.92, 0.80), vec3(1.16, 1.06, 0.88), vTint) * mix(vec3(0.88, 0.95, 0.86), vec3(1.15, 1.06, 0.92), vHue) * 1.12);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; { vec3 nt = texture2D(uFolN, vU).xyz * 2.0 - 1.0; vec3 vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition); normal = normalize(normal + (normalize(vx) * nt.x + normalize(vy) * nt.y) * 0.42); }')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { // sun through the leaves: from behind them, round their edges, and a little on the side turned away. Deep in the crown it is dark
            vec3 sv = (viewMatrix * vec4(uSunDir, 0.0)).xyz, vd = normalize(vViewPosition); float occ = clamp(vCol.g * 2.0, 0.0, 1.15), deep = smoothstep(0.35, 0.95, occ);
            if (!bark) { float back = pow(max(dot(vd, -sv), 0.0), 3.0), thru = pow(clamp(0.5 - dot(normal, sv) * 0.5, 0.0, 1.0), 2.0) * 0.40, rim = pow(max(1.0 - abs(dot(vd, normal)), 0.0), 3.0) * (0.24 - 0.20 * dot(vd, sv)); reflectedLight.directDiffuse += diffuseColor.rgb * uBackC * (0.12 + thru + rim + back * 0.88) * occ; }
            reflectedLight.directDiffuse *= mix(0.42, 1.0, deep); reflectedLight.indirectDiffuse *= mix(0.62, 1.12, deep); }`)
        .replace('void main() {', 'float textureQueryLodSafe(vec2 u){ vec2 t = u * vec2(2048.0, 1536.0); vec2 a = dFdx(t), b = dFdy(t); return max(0.0, 0.5 * log2(max(dot(a, a), dot(b, b)))); }\nvoid main() {');
    };
    return m;
  }

  buildTrees() {
    this.treeMat = this.treeMaterial(true);
    this.instances = [];
    const r = makeRng(99);
    for (const t of this.course.trees) this.instances.push({ k: t.sp + (r() < 0.5 ? 0 : 1), x: t.x, y: t.y - 0.05, z: t.z, s: t.s, rot: t.rot, tint: t.tint });
    // woods on the slopes beyond the fence
    const c = this.course;
    const mix = this.theme.woodsMix;
    for (let i = 0; i < this.theme.woods; i++) {
      const off = 5 + Math.pow(r(), 1.35) * 270, side = Math.floor(r() * 4);
      let x, z;
      if (side < 2) {
        x = side ? c.x1 + off : c.x0 - off;
        z = lerp(c.z0 - 200, c.z1 + 200, r());
      } else {
        z = side === 2 ? c.z0 - off : c.z1 + off;
        x = lerp(c.x0 - 200, c.x1 + 200, r());
      }
      const u = r();
      if (this.theme.sea && this.outerHeight(x, z) < c.waterLevel + 1.5) continue;
      this.instances.push({ k: (u < mix[2] ? 'palm' : u < mix[2] + mix[1] ? 'euc' : 'oak') + (r() < 0.5 ? 0 : 1), x, y: this.outerHeight(x, z) - 0.3, z, s: 0.75 + r() * 0.5, rot: r() * 6.28, tint: r() });
    }
    this.nearMesh = {};
    for (const k of SPECIES) {
      const g = this.plants[k].clone();
      const m = new THREE.InstancedMesh(g, this.treeMat, 140);
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(140), 1));
      m.count = 0;
      m.frustumCulled = false;
      this.nearMesh[k] = m;
      this.scene.add(m);
    }
    // shrubs, reeds and flowers
    this.smallMeshes = [];
    const by = { boug: [], hedge: [], grass: [], purple: [], rock: [] };
    for (const q of c.data.small) by[q[0]].push(q);
    const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Y = V3(0, 1, 0);
    for (const n of ['boug', 'hedge', 'grass', 'purple']) {
      const L = by[n];
      if (!L.length) continue;
      // split into spatial buckets so off-screen ones are skipped
      const cells = new Map();
      L.forEach((q) => {
        const k = Math.floor(q[1] / 160) + ',' + Math.floor(q[2] / 160);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(q);
      });
      for (const list of cells.values()) {
        const g = this.plants[n + '0'].clone();
        const m = new THREE.InstancedMesh(g, this.treeMat, list.length);
        g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.map((q) => q[5])), 1));
        list.forEach((q, i) => m.setMatrixAt(i, M.compose(V3(q[1], c.heightAt(q[1], q[2]) - 0.06, q[2]), Qn.setFromAxisAngle(Y, q[4]), V3(q[3], q[3], q[3]))));
        m.computeBoundingSphere();
        m.userData.kind = n;
        this.scene.add(m);
        this.smallMeshes.push(m);
      }
    }
    this.rocks = by.rock;
    this.lastLod = V3(1e9, 0, 0);
  }

  bakeImpostors() {
    const CELL = 256, w = VIEWS * CELL, h = SPECIES.length * CELL;
    const mk = () => new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
    const A = mk(), N = mk(), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const mat = (nrm) => new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { t: { value: this.tex.fol }, n: { value: this.tex.foln } },
      vertexShader: 'attribute vec4 col; varying vec2 u; varying vec4 c; varying vec3 vn; varying vec3 vp; void main(){ u = uv; c = col; vn = normal; vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 u; varying vec4 c; varying vec3 vn; varying vec3 vp; uniform sampler2D t; uniform sampler2D n; void main(){ vec4 f = texture2D(t, u); bool bark = u.y > 0.6667 && u.x > 0.25; if (!bark && f.a < 0.38) discard; ${nrm ? 'vec3 q = normalize(vn); vec3 nt = texture2D(n, u).xyz * 2.0 - 1.0; q = normalize(q + (normalize(dFdx(vp)) * nt.x + normalize(dFdy(vp)) * nt.y) * 0.4); gl_FragColor = vec4(q * 0.5 + 0.5, 1.0);' : 'gl_FragColor = vec4(sqrt(f.rgb * c.rgb * 2.0 * (bark ? vec3(0.8) : vec3(1.12))), 1.0);'} }`,
    });
    const mA = mat(false), mN = mat(true);
    const mesh = new THREE.Mesh(undefined, mA);
    mesh.frustumCulled = false;
    s.add(mesh);
    const old = new THREE.Color();
    this.r.getClearColor(old);
    const oa = this.r.getClearAlpha(), ac = this.r.autoClear;
    this.r.autoClear = false;
    this.impSize = {};
    for (const [rt, m, cl] of [[A, mA, [0.13, 0.17, 0.06]], [N, mN, [0.5, 0.75, 0.5]]]) {
      mesh.material = m;
      this.r.setRenderTarget(rt);
      this.r.setClearColor(new THREE.Color().setRGB(cl[0], cl[1], cl[2], THREE.LinearSRGBColorSpace), 0);
      this.r.clear();
      SPECIES.forEach((k, row) => {
        const g = this.plants[k];
        g.computeBoundingBox();
        const b = g.boundingBox, H = b.max.y + 0.6, R = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 1.02;
        this.impSize[k] = { H, R, row };
        mesh.geometry = g;
        cam.left = -R;
        cam.right = R;
        cam.bottom = 0;
        cam.top = H;
        cam.updateProjectionMatrix();
        for (let v = 0; v < VIEWS; v++) {
          const a = (v / VIEWS) * Math.PI * 2;
          cam.position.set(Math.sin(a) * 60, 0, Math.cos(a) * 60);
          cam.lookAt(0, 0, 0);
          rt.viewport.set(v * CELL, row * CELL, CELL, CELL);
          rt.scissor.set(v * CELL, row * CELL, CELL, CELL);
          rt.scissorTest = true;
          this.r.setRenderTarget(rt);
          this.r.render(s, cam);
        }
      });
      rt.scissorTest = false;
      rt.viewport.set(0, 0, w, h);
    }
    this.r.setRenderTarget(null);
    this.r.setClearColor(old, oa);
    this.r.autoClear = ac;
    this.imp = { A, N };
    const g = new THREE.InstancedBufferGeometry(), n = this.instances.length || this.instances.push({ k: 'palm0', x: 1e5, y: -500, z: 1e5, s: 0.01, rot: 0, tint: 0 });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const p = new Float32Array(n * 4), q = new Float32Array(n * 4);
    this.instances.forEach((t, i) => {
      const z = this.impSize[t.k];
      p.set([t.x, t.y, t.z, t.s], i * 4);
      q.set([z.R, z.H, z.row + Math.min(t.tint, 0.99), t.rot], i * 4);
    });
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 4));
    g.setAttribute('iQ', new THREE.InstancedBufferAttribute(q, 4));
    g.instanceCount = n;
    this.impU = { ...common, tA: { value: A.texture }, tN: { value: N.texture }, uNear: { value: NEAR } };
    const im = new THREE.ShaderMaterial({
      uniforms: this.impU, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iP; attribute vec4 iQ; varying vec2 u; varying vec2 uv2_; varying float fr; varying float tint; varying float ang; varying vec3 w; varying float hh; uniform vec3 uCam; uniform float uNear;
        void main(){ vec2 to = uCam.xz - iP.xz; float d = length(to); to /= max(d, 0.01); float rel = atan(to.x, to.y) - iQ.w; float f = mod(rel / 6.2831853 * ${VIEWS}.0 + ${VIEWS * 4}.0, ${VIEWS}.0); float f0 = floor(f + 0.5); ang = iQ.w; tint = fract(iQ.z); float row = floor(iQ.z);
          vec3 side = vec3(to.y, 0.0, -to.x); vec3 p = iP.xyz + (side * position.x * iQ.x + vec3(0.0, position.y * iQ.y, 0.0)) * iP.w; vec2 c = vec2(position.x * 0.5 + 0.5, position.y); vec2 cc = mix(vec2(0.006), vec2(0.994), c); u = (vec2(mod(f0, ${VIEWS}.0), row) + cc) / vec2(${VIEWS}.0, ${SPECIES.length}.0); hh = position.y; w = p;
          if (d < uNear) p.y -= 9999.0; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 u; varying float tint; varying float ang; varying vec3 w; varying float hh; uniform sampler2D tA; uniform sampler2D tN; uniform vec3 uCam; uniform vec3 uSunDir; uniform vec2 uSunXZ; uniform vec3 uSunC; uniform vec3 uAmbS; uniform vec3 uAmbG; uniform vec3 uBackC; uniform float uFog; ${HAZE} ${LAMP}
        void main(){ vec4 a = texture2D(tA, u); vec2 t = u * vec2(${w}.0, ${h}.0); float lod = max(0.0, 0.5 * log2(max(dot(dFdx(t), dFdx(t)), dot(dFdy(t), dFdy(t))))); float al = a.a * (1.0 + lod * 0.30); if (al < 0.5) discard; vec3 alb = a.rgb / max(a.a, 0.12); alb = max(alb, vec3(0.20, 0.23, 0.10) * smoothstep(0.75, 0.35, a.a) * 1.4); alb *= alb; alb *= mix(vec3(0.86, 0.92, 0.80), vec3(1.16, 1.06, 0.88), tint);
          vec4 nq = texture2D(tN, u); vec3 n = normalize(nq.xyz / max(nq.a, 0.05) * 2.0 - 1.0); float s = sin(ang), c = cos(ang); n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z); vec3 v = uCam - w; float d = length(v); v /= d; float occ = clamp(dot(alb, vec3(5.0)), 0.0, 1.0); float ndl = max(dot(n, uSunDir), 0.0); float back = pow(max(dot(v, -uSunDir), 0.0), 3.0), thru = pow(clamp(0.5 - dot(n, uSunDir) * 0.5, 0.0, 1.0), 2.0) * 0.40, rim = pow(max(1.0 - abs(dot(v, n)), 0.0), 3.0) * (0.24 - 0.20 * dot(v, uSunDir));
          vec3 col = alb * (uSunC * ndl * mix(0.50, 1.0, occ) + mix(uAmbG, uAmbS, n.y * 0.5 + 0.5) * mix(0.75, 1.12, occ) + uBackC * (0.12 + thru + rim + back * 0.88) * mix(0.6, 1.0, occ)); if (uDark.x > 0.0) col += alb * uLampC * 0.318 * lampLit(w, n) * mix(1.0, 0.35, hh); col *= mix(0.72, 1.0, smoothstep(0.0, 0.35, hh));
          float fa = 1.0 - exp(-pow(d / uFog, 1.15)); gl_FragColor = vec4(mix(col, hazeColor(-v, uSunXZ) * 0.86, fa), 1.0); }`,
    });
    this.farTrees = new THREE.Mesh(g, im);
    this.farTrees.frustumCulled = false;
    this.scene.add(this.farTrees);
  }

  // Every shadow that never moves, cast once for the whole property and kept in red. The sun is a disc, so it is cast from a few
  // spots on it: shadows come out sharp at the trunk and soft at the crown. Green holds how closed in the ground is by what stands on it
  bakeShade() {
    const c = this.course, W = c.x1 - c.x0, L = c.z1 - c.z0, max = Math.min(this.r.capabilities.maxTextureSize, LITE ? 2048 : isIOS ? 3072 : 4096), k = max / Math.max(W, L), w = Math.round(W * k), h = Math.round(L * k);
    const rt = (this.shade = new THREE.WebGLRenderTarget(w, h, { format: THREE.RGFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })), one = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1), sun = { value: this.sun.clone() };
    const mat = (solid) => new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, uniforms: { t: { value: this.tex.fol }, sun, box: this.mu.uBox },
      vertexShader: 'varying vec2 u; uniform vec3 sun; uniform vec4 box; void main(){ u = uv; vec4 w = instanceMatrix * vec4(position, 1.0); float h = max(w.y - instanceMatrix[3][1], 0.0); vec2 p = w.xz - sun.xz / sun.y * h; vec2 q = (p - box.xy) * box.zw * 2.0 - 1.0; gl_Position = vec4(q, 0.0, 1.0); }',
      fragmentShader: `varying vec2 u; uniform sampler2D t; void main(){ ${solid ? '' : 'bool bark = u.y > 0.6667 && u.x > 0.25; if (!bark && texture2D(t, u).a < 0.4) discard;'} gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }`,
    });
    const leaf = mat(false), solid = mat(true), M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Y = V3(0, 1, 0), lists = {}, tmp = [], spots = [];
    const cast = (g, m, n, at) => {
      const im = new THREE.InstancedMesh(g, m, n);
      for (let i = 0; i < n; i++) im.setMatrixAt(i, at(i));
      im.frustumCulled = false;
      s.add(im);
      tmp.push(im);
    };
    // what closes the ground in: where, how far, how much, and turned which way for something square
    const spot = (x, z, rx, rz, soft, dark, rot = 0, square = 0) => spots.push([x, z, rx, rz, soft, dark, rot, square]);
    for (const t of this.instances) {
      if (t.x < c.x0 - 70 || t.x > c.x1 + 70 || t.z < c.z0 - 70 || t.z > c.z1 + 70) continue;
      (lists[t.k] = lists[t.k] || []).push(t);
      const R = this.impSize[t.k].R * t.s, palm = t.k.startsWith('palm');
      if (!palm) spot(t.x, t.z, R * 0.35, R * 0.35, R * 0.95, 0.34);
      spot(t.x, t.z, 0.12, 0.12, palm ? 1.0 : 1.5, 0.62);
    }
    for (const n in lists) cast(this.plants[n], leaf, lists[n].length, (i) => { const t = lists[n][i]; return M.compose(V3(t.x, t.y, t.z), Qn.setFromAxisAngle(Y, t.rot), V3(t.s, t.s, t.s)); });
    for (const q of this.smallMeshes) {
      cast(q.geometry, leaf, q.count, (i) => (q.getMatrixAt(i, M), M));
      q.geometry.computeBoundingBox();
      const b = q.geometry.boundingBox, R = (b.max.x - b.min.x + b.max.z - b.min.z) / 4, big = q.userData.kind === 'boug' || q.userData.kind === 'hedge';
      for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, M); const e = M.elements, z = Math.hypot(e[0], e[1], e[2]); spot(e[12], e[14], R * z * 0.45, R * z * 0.45, R * z * 0.8, big ? 0.62 : 0.34); }
    }
    for (const o of this.standing || []) {
      if (o.isInstancedMesh) cast(o.geometry, solid, o.count, (i) => (o.getMatrixAt(i, M), M));
      else { o.updateMatrixWorld(true); cast(o.geometry, solid, 1, () => o.matrixWorld); }
      o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox, n = o.isInstancedMesh ? o.count : 1;
      for (let i = 0; i < n; i++) {
        if (o.isInstancedMesh) o.getMatrixAt(i, M); else M.copy(o.matrixWorld);
        const e = M.elements, z = Math.hypot(e[0], e[1], e[2]), mid = V3((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2).applyMatrix4(M), rx = ((b.max.x - b.min.x) / 2) * z, rz = ((b.max.z - b.min.z) / 2) * z, tall = (b.max.y - b.min.y) * z;
        spot(mid.x, mid.z, rx * 0.92, rz * 0.92, clamp(tall * 0.42, 0.14, 1.7), 0.60, Math.atan2(-e[2], e[0]), 1);
      }
    }
    const old = new THREE.Color(), oa = (this.r.getClearColor(old), this.r.getClearAlpha()), ac = this.r.autoClear, N = LITE ? 3 : isIOS ? 6 : 8, side = V3(this.sun.z, 0, -this.sun.x).normalize(), up = side.clone().cross(this.sun);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { t: { value: one.texture }, k: { value: 1 / N } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, u).r * k, 0.0, 0.0, 0.0); }' })), s2 = new THREE.Scene();
    q.frustumCulled = false;
    s2.add(q);
    this.r.autoClear = false;
    this.r.setRenderTarget(rt);
    this.r.setClearColor(new THREE.Color().setRGB(0, 1, 0, THREE.LinearSRGBColorSpace), 1);
    this.r.clear();
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996, d = N > 1 ? 0.011 * Math.sqrt((i + 0.5) / N) : 0;
      sun.value.copy(this.sun).addScaledVector(side, Math.cos(a) * d).addScaledVector(up, Math.sin(a) * d).normalize();
      this.r.setRenderTarget(one);
      this.r.setClearColor(0xffffff, 1);
      this.r.clear();
      this.r.render(s, cam);
      this.r.setRenderTarget(rt);
      this.r.render(s2, cam);
    }
    // and the closeness, multiplied in
    const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(spots.length * 4), B = new Float32Array(spots.length * 4);
    spots.forEach((o, i) => { A.set(o.slice(0, 4), i * 4); B.set(o.slice(4), i * 4); });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4));
    g.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4));
    g.instanceCount = spots.length;
    const cm = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { box: this.mu.uBox },
      vertexShader: 'attribute vec4 a; attribute vec4 b; varying vec2 v; varying vec4 f; varying vec2 r; uniform vec4 box; void main(){ r = a.zw; f = b; v = position.xy * (a.zw + b.x); float c = cos(b.z), s = sin(b.z); vec2 p = a.xy + vec2(c * v.x + s * v.y, -s * v.x + c * v.y); gl_Position = vec4((p - box.xy) * box.zw * 2.0 - 1.0, 0.0, 1.0); }',
      fragmentShader: 'varying vec2 v; varying vec4 f; varying vec2 r; void main(){ float d = f.w > 0.5 ? length(max(abs(v) - r, 0.0)) : max(length(v) - r.x, 0.0); float k = clamp(1.0 - d / f.x, 0.0, 1.0); gl_FragColor = vec4(1.0, 1.0 - f.y * k * k, 1.0, 1.0); }',
    }), cq = new THREE.Mesh(g, cm), s3 = new THREE.Scene();
    cq.frustumCulled = false;
    s3.add(cq);
    this.r.render(s3, cam);
    this.r.setRenderTarget(null);
    this.r.setClearColor(old, oa);
    this.r.autoClear = ac;
    [...tmp, one, q.geometry, q.material, g, cm, leaf, solid].forEach((i) => i.dispose());
    this.mu.uShade.value = rt.texture;
  }

  updateLod(p) {
    if (this.lastLod.distanceToSquared(p) < 9) return;
    this.lastLod.copy(p);
    const far = this.gfx.near;
    this.impU.uNear.value = far;
    const n = {}, M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Y = V3(0, 1, 0);
    // impostors decide by true camera distance each frame; keep a margin so nothing goes missing between updates
    for (const t of this.instances) {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d > far + 4) continue;
      const m = this.nearMesh[t.k], i = n[t.k] || 0;
      if (i >= 140) continue;
      m.setMatrixAt(i, M.compose(V3(t.x, t.y, t.z), Qn.setFromAxisAngle(Y, t.rot), V3(t.s, t.s, t.s)));
      m.geometry.attributes.aTint.array[i] = t.tint;
      n[t.k] = i + 1;
    }
    for (const k of SPECIES) {
      const m = this.nearMesh[k];
      m.count = n[k] || 0;
      m.instanceMatrix.needsUpdate = true;
      m.geometry.attributes.aTint.needsUpdate = true;
    }
  }

  // ----- ground -----
  outerHeight(x, z) {
    const c = this.course, dx = Math.max(c.x0 - x, 0, x - c.x1), dz = Math.max(c.z0 - z, 0, z - c.z1), d = Math.hypot(dx, dz);
    const h = c.heightAt(clamp(x, c.x0, c.x1), clamp(z, c.z0, c.z1)), t = clamp(d / 330, 0, 1), sea = this.theme.sea;
    if (sea && h < c.waterLevel + 0.6) return h - d * 0.03 - 0.2;
    return h - (sea ? Math.min(6, Math.max(0, h - c.waterLevel - 3)) : this.theme.space ? 6 : 50) * t * t * (1.6 - 0.6 * t) + Math.sin(x * 0.021 + z * 0.017) * 2.2 * Math.min(d / 60, 1) + Math.sin(x * 0.05 - z * 0.043) * 0.9 * Math.min(d / 40, 1);
  }

  groundMaterial(outer) {
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.mu, blobs, { uRC: { value: this.tex.rc }, uRN: { value: this.tex.rn }, uFC: { value: this.tex.fc }, uFN: { value: this.tex.fn }, uSN: { value: this.tex.sn } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vNw = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vW; uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uShade; uniform sampler2D uRC; uniform sampler2D uRN; uniform sampler2D uFC; uniform sampler2D uFN; uniform sampler2D uSN; uniform vec4 uBox; uniform vec3 uSunDir; varying vec3 vNw; uniform vec3 uBackC; uniform vec3 uSunC; uniform vec3 uRoughC; uniform float uDry; uniform float uReg; uniform float uPlug; uniform vec4 uLot; uniform vec4 uLotS; uniform vec3 uFairC; uniform vec3 uSandC; uniform vec3 uRock; uniform float uRockK; uniform vec3 uShore; uniform float uShoreW; uniform vec3 uPathC; ${outer ? '' : BLOB} uniform vec2 uSunXZ; uniform sampler2D uH; uniform vec4 uHBox; float hgt(vec2 p){ return texture2D(uH, (p - uHBox.xy) * uHBox.zw).r; }
          float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `
          vec2 q = vW.xz; float dist = length(vViewPosition); vec2 uvm = (q - uBox.xy) * uBox.zw; vec4 A = texture2D(uA, uvm), B = texture2D(uB, uvm); vec4 sd = (A - 0.5) * 16.0; float dP = (B.r - 0.5) * 16.0, dT = (B.b - 0.5) * 16.0, litter = B.g;
          float n1 = ns(q * 0.045), n2 = ns(q * 0.21 + 7.0), n3 = ns(q * 1.3), n4 = ns(q * 2.3), nw = (n4 - 0.5) * 0.22;
          ${outer ? 'sd = vec4(8.0); dP = dT = 8.0; litter = 0.5;' : ''}
          float aa = 0.03 + dist * 0.0012; sd.xy += nw * 0.5;
          float near = 1.0 - smoothstep(9.0, 34.0, dist), mid = (1.0 - smoothstep(45.0, 130.0, dist)) * smoothstep(3.0, 14.0, dist);
          vec3 rt = texture2D(uRC, q * 0.91).rgb, ft = texture2D(uFC, q * 1.82).rgb; vec3 rt2 = texture2D(uRC, q * 0.173 + 0.3).rgb;
          vec3 rough = rt * mix(vec3(0.84, 0.90, 0.80), vec3(1.16, 1.02, 0.80), n1) * (0.72 + 0.56 * dot(rt2, vec3(3.1))) * (0.80 + 0.36 * n2);
          rough = mix(rough, rough * vec3(1.50, 1.16, 0.80), smoothstep(0.56, 0.86, n1 * 0.6 + n2 * 0.45) * uDry); rough *= uRoughC * (0.84 + 0.32 * ns(q * 0.62 + n2 * 2.0)) * (0.93 + 0.14 * ns(q * 0.017 + 4.0)) * (0.84 + 0.32 * n4);
          if (uReg > 0.5) { float d1 = ns(q * 3.1), d2 = ns(q * 11.0), d3 = ns(q * 0.6 + 3.0); rough = vec3(0.235, 0.232, 0.226) * (0.70 + 0.30 * d1 + 0.22 * d2 * near + 0.24 * d3) * (0.86 + 0.28 * n1); }
          vec3 lit = (uReg > 0.5 ? rough * 0.9 : vec3(0.105, 0.078, 0.040)) * (0.65 + 0.8 * n3) + rt * 0.25; rough = mix(rough, lit, smoothstep(0.30, 0.95, litter + (n2 - 0.5) * 0.5) * 0.78);
          // mown grass lies over, and shines or darkens by which way it lies from where you stand: that is all a stripe is
          vec2 eye = normalize(q - cameraPosition.xz + 1e-4), s1 = vec2(0.8645, 0.5026), s2 = vec2(-0.5026, 0.8645); float ew = 0.10 + dist * 0.004;
          float st = smoothstep(-ew, ew, sin(dot(q, s1) * 0.62)) * 2.0 - 1.0, st2 = smoothstep(-ew, ew, sin(dot(q, s2) * 0.62)) * 2.0 - 1.0; float mow = st * (0.86 + 0.62 * dot(eye, s2)) * 0.62 + st2 * (0.86 - 0.62 * dot(eye, s1)) * 0.38;
          vec3 fb = ft * mix(vec3(0.90, 0.95, 0.88), vec3(1.06, 1.04, 0.86), n1); float ft2 = dot(texture2D(uFC, mat2(0.8, -0.6, 0.6, 0.8) * q * 0.27).rgb, vec3(0.33)), tired = smoothstep(0.60, 0.88, n1 * 0.62 + n2 * 0.42) * uDry;
          vec3 fair = fb * (1.10 + 0.235 * mow) * (0.92 + 0.16 * n2) * (0.78 + 1.7 * ft2) * mix(vec3(1.0), vec3(1.26, 1.06, 0.72), tired * 0.62) * 1.12 * uFairC;
          vec2 s3 = vec2(0.4229, 0.9062); float gs = smoothstep(-ew * 1.4, ew * 1.4, sin(dot(q, s3) * 2.6)) * 2.0 - 1.0; gs *= 0.82 + 0.55 * dot(eye, vec2(-s3.y, s3.x)); vec3 gt = texture2D(uFC, q * 3.7).rgb; vec3 green = mix(vec3(0.165, 0.275, 0.095), gt * vec3(1.45, 1.58, 1.20), 0.52) * (1.01 + 0.095 * gs) * (0.95 + 0.10 * n2);
          // plugs pulled and the holes filled: rows of sandy dots up close, and a pale, tired green from further off
          if (uPlug > 0.5) { vec2 pg = mat2(0.906, -0.423, 0.423, 0.906) * q * 15.5, pc = fract(pg) - 0.5; float dk = smoothstep(0.185 + dist * 0.008, 0.135 - dist * 0.008, length(pc + (vec2(hh(floor(pg)), hh(floor(pg) + 9.0)) - 0.5) * 0.12)), fr = smoothstep(4.0, 10.0, dist); green = mix(green, uSandC * (0.80 + 0.2 * n3), mix(dk * 0.70, 0.13 + 0.05 * gs, fr)); }
          vec3 sand = uSandC * (0.90 + 0.16 * n3) * (0.95 + 0.1 * n2);
          vec3 c = rough; vec3 semi = mix(rough, fair, 0.55); c = mix(c, semi, smoothstep(2.1 + aa, 2.1 - aa, sd.x)); float isF = smoothstep(aa, -aa, sd.x); c = mix(c, fair, isF);
          float isC = smoothstep(1.4 + aa, 1.4 - aa, sd.y); c = mix(c, fair * 1.05, isC); float isG = smoothstep(aa, -aa, sd.y); c = mix(c, green, isG); float isT = smoothstep(aa, -aa, dT); c = mix(c, fair * 1.02, isT);
          float sdS = sd.z + nw * 0.7; float isS = smoothstep(aa, -aa, sdS); c = mix(c, c * vec3(0.62, 0.60, 0.48), smoothstep(0.42, 0.02, sdS) * (1.0 - isS) * 0.8); c = mix(c, sand * mix(0.70, 1.0, smoothstep(0.0, -0.9, sdS)), isS);
          float mud = smoothstep(uShoreW, uShoreW * 0.35 - 0.5, sd.w + nw * 2.0 + (n2 - 0.5) * uShoreW * 0.5); float wet = smoothstep(0.55, 0.05, sd.w + nw); c = mix(c, uShore * (0.86 + 0.24 * n3) * mix(1.0, 0.62, wet), mud * 0.94);
          float slope = 0.0; if (uRockK > 0.0) { ${outer ? 'slope = 1.0 - normalize(vNw).y;' : 'vec2 gr = vec2(hgt(q + vec2(1.1, 0.0)) - hgt(q - vec2(1.1, 0.0)), hgt(q + vec2(0.0, 1.1)) - hgt(q - vec2(0.0, 1.1))) / 2.2; slope = 1.0 - 1.0 / sqrt(1.0 + dot(gr, gr));'} } float rk = smoothstep(0.20, 0.34, slope + (n3 - 0.5) * 0.07) * uRockK * (1.0 - isS); if (rk > 0.0) { float lay = ns(vec2(vW.y * 1.7 + n2 * 1.6, n1 * 3.0)), crk = ns(vec2((vW.x + vW.z) * 0.9, vW.y * 2.6)) * 0.6 + ns(q * 2.7 + vW.y) * 0.4; vec3 rc = uRock * (0.62 + 0.42 * lay + 0.42 * crk); rc = mix(rc, rc * vec3(1.18, 1.0, 0.86), smoothstep(0.55, 0.8, lay)); c = mix(c, rc, rk); }
          float isP = smoothstep(aa, -aa, dP); vec3 conc = uPathC * (0.86 + 0.18 * n3) * (0.92 + 0.14 * n2); conc *= 1.0 - 0.3 * smoothstep(0.35, 0.0, abs(dP + 0.05)); c = mix(c, c * 0.75, smoothstep(0.5, 0.0, dP) * (1.0 - isP)); c = mix(c, conc, isP);
          // a parking lot, where there is one: old asphalt, new patches, and lines somebody painted by eye
          float isL = 0.0; if (uLotS.w > 0.5) { vec2 lq = q - uLot.xy, lp = vec2(lq.x * uLot.z - lq.y * uLot.w, lq.x * uLot.w + lq.y * uLot.z); vec2 le = abs(lp) - uLotS.xy + 1.1; float lsd = length(max(le, 0.0)) + min(max(le.x, le.y), 0.0) - 1.1; if (lsd < 1.5) {
            float curb = smoothstep(aa, -aa, abs(lsd - 0.08) - 0.08); isL = smoothstep(aa, -aa, lsd - 0.16); c = mix(c, c * 0.72, smoothstep(0.55, 0.16, lsd) * (1.0 - isL));
            float ag = ns(q * 41.0) * 0.45 + ns(q * 97.0) * 0.75 - 0.1, ab = ns(q * 0.55 + 20.0), ac = ns(lp * vec2(0.9, 0.5) + ns(lp * 0.8) * 2.2); vec3 asp = vec3(0.118, 0.116, 0.114) * (0.78 + 0.34 * n2 + 0.20 * n1) * mix(1.0, 0.66 + 0.68 * ag, near); asp *= 1.0 - 0.34 * smoothstep(0.56, 0.74, ab); asp = mix(asp, vec3(0.045), smoothstep(0.011 + dist * 0.0008, 0.002, abs(ac - 0.5)) * 0.34 * smoothstep(0.42, 0.62, ns(q * 0.31 + 5.0)) * near);
            float oil = smoothstep(0.62, 0.0, length(vec2(mod(lp.x + uLotS.z * 0.5, uLotS.z) - uLotS.z * 0.5, abs(lp.y) - uLotS.y + 1.7) * vec2(1.0, 0.8))); asp *= 1.0 - 0.45 * oil * smoothstep(0.35, 0.7, n2);
            float lx = abs(mod(lp.x, uLotS.z) - uLotS.z * 0.5), stripe = smoothstep(aa, -aa, abs(lx - uLotS.z * 0.5) - 0.05) * smoothstep(aa, -aa, uLotS.y - 5.0 - abs(lp.y)) * smoothstep(aa, -aa, abs(lp.y) - uLotS.y + 0.35) * smoothstep(aa, -aa, abs(lp.x) - uLotS.x + 0.9);
            asp = mix(asp, vec3(0.56, 0.55, 0.50) * (0.8 + 0.3 * n3), stripe * (0.42 + 0.5 * smoothstep(0.25, 0.6, ns(q * 5.0)))); c = mix(c, asp, isL); c = mix(c, uPathC * (0.92 + 0.16 * n3), curb); } }
          if (uDark.y > 0.0) c *= mix(0.80, 0.68, max(isP, isS));
          diffuseColor.rgb = c; float grass = (1.0 - isL) * (1.0 - isS) * (1.0 - isP) * (1.0 - mud) * (1.0 - rk) * (uReg > 0.5 ? max(max(isF, isC), max(isG, isT)) : 1.0);
          vec3 nr = texture2D(uRN, q * 0.91).xyz * 2.0 - 1.0, nf = texture2D(uFN, q * 1.82).xyz * 2.0 - 1.0, nsd = texture2D(uSN, q * 0.42).xyz * 2.0 - 1.0; float cut = max(max(isF, isG), isT); vec2 bump = (mix(nr.xy * 0.85, nf.xy * mix(0.55, 0.28, isG), cut) * grass + nsd.xy * max(isS * 1.6, max(mud * 0.8, uReg * (1.0 - cut) * 1.1))) * near; if (rk > 0.0) bump += (vec2(ns(q * 3.7), ns(q * 3.7 + 9.0)) - 0.5) * rk * 1.4 * near;
          // further off it is tufts you see, not blades
          vec3 nm = texture2D(uRN, q * 0.173 + 0.3).xyz * 2.0 - 1.0; bump += nm.xy * mix(0.62, 0.20, cut) * mid * grass * (1.0 - isG);
          float lip = 0.0; ${outer ? '' : 'if (sdS < 0.4 && sdS > -3.0) { float up = (texture2D(uA, uvm + uSunXZ * 0.75 * uBox.zw).b - 0.5) * 16.0; lip = isS * smoothstep(-0.30, 0.35, up); }'}`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          { float steep = mix(1.30, 2.3, isG); normal = (viewMatrix * vec4(normalize(vec3(vNw.x * steep, vNw.y, vNw.z * steep) + vec3(bump.x, 0.0, -bump.y)), 0.0)).xyz; }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          vec2 sh2 = ${outer ? 'vec2(mix(0.45, 1.0, n2), 1.0)' : 'texture2D(uShade, uvm).rg'}; float shd = smoothstep(0.03, 0.97, sh2.x), ao = sh2.y${outer ? '' : ' * (dist < 45.0 ? under(q) : 1.0)'}; shd *= 1.0 - lip * 0.72; reflectedLight.directDiffuse *= shd * mix(1.0, ao, 0.5);
          // in the shade there is still the whole blue sky
          reflectedLight.indirectDiffuse *= mix(vec3(1.06, 1.20, 1.42), vec3(1.0), shd) * (1.0 - litter * 0.28) * ao;
          { vec3 vv = normalize(vViewPosition); vec3 sv = (viewMatrix * vec4(uSunDir, 0.0)).xyz; float gz = pow(max(1.0 - max(dot(vv, normal), 0.0), 0.0), 4.0); float back = pow(max(dot(-vv, sv), 0.0), 2.0); reflectedLight.directDiffuse += diffuseColor.rgb * uBackC * vec3(1.0, 0.93, 1.1) * back * grass * shd * (0.45 + gz) * mix(1.0, 0.55, isG);
            vec3 hv = normalize(vv + sv); reflectedLight.directDiffuse += uSunC * 0.49 * pow(max(dot(normal, hv), 0.0), 26.0) * 0.055 * grass * shd * (0.4 + 2.0 * gz);
            if (uDark.y > 0.0) { float pud = isP * smoothstep(0.40, 0.62, ns(q * 0.7 + 3.0)) + isG * 0.10 + (1.0 - max(isP, isG)) * 0.05; float fr = 0.05 + 0.95 * pow(max(1.0 - max(dot(vv, normalize(vNormal)), 0.0), 0.0), 4.0); reflectedLight.indirectSpecular += (mix(uHzA, uHzB, 0.5) * 0.85 + uLampC * 0.06 * lampLit(vW, vec3(0.0, 1.0, 0.0)) * uDark.x) * fr * clamp(pud + isP * 0.22, 0.0, 1.0); } }`);
    };
    return m;
  }

  // holes in the greens, or not
  punch(on) {
    theme.uPlug.value = on ? 1 : 0;
  }

  buildTerrain() {
    const c = this.course, N = 32, mat = this.groundMaterial(false);
    this.chunks = [];
    const nrm = (i, j) => {
      const H = c.H, a = H[j * c.nx + Math.max(i - 1, 0)], b = H[j * c.nx + Math.min(i + 1, c.nx - 1)], d = H[Math.max(j - 1, 0) * c.nx + i], e = H[Math.min(j + 1, c.nz - 1) * c.nx + i];
      const x = (a - b) / (2 * c.cell), z = (d - e) / (2 * c.cell), l = Math.hypot(x, 1, z);
      return [x / l, 1 / l, z / l];
    };
    const build = (i0, j0, step) => {
      const ni = Math.floor(Math.min(N, c.nx - 1 - i0) / step), nj = Math.floor(Math.min(N, c.nz - 1 - j0) / step), P = [], Nn = [], I = [], w = ni + 1;
      const put = (i, j, dy) => {
        const a = Math.min(i0 + i * step, c.nx - 1), b = Math.min(j0 + j * step, c.nz - 1);
        P.push(c.x0 + a * c.cell, c.H[b * c.nx + a] - (c.H[b * c.nx + a] < c.waterLevel ? 0 : dy), c.z0 + b * c.cell);
        Nn.push(...nrm(a, b));
      };
      for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) put(i, j, 0);
      for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const o = j * w + i; I.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
      // skirts hide the joins between detail levels
      const rim = [];
      for (let i = 0; i <= ni; i++) rim.push([i, 0]);
      for (let j = 1; j <= nj; j++) rim.push([ni, j]);
      for (let i = ni - 1; i >= 0; i--) rim.push([i, nj]);
      for (let j = nj - 1; j > 0; j--) rim.push([0, j]);
      const b0 = P.length / 3;
      rim.forEach(([i, j]) => put(i, j, 0.12 * step + 0.05));
      rim.forEach(([i, j], k) => { const n = (k + 1) % rim.length, a = j * w + i, b = rim[n][1] * w + rim[n][0]; I.push(a, b, b0 + k, b, b0 + n, b0 + k); });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      g.setIndex(I);
      g.computeBoundingSphere();
      return g;
    };
    for (let j = 0; j < c.nz - 1; j += N)
      for (let i = 0; i < c.nx - 1; i += N) {
        const lod = [build(i, j, 1), build(i, j, 2), build(i, j, 4)];
        const m = new THREE.Mesh(lod[2], mat);
        m.receiveShadow = true;
        m.userData = { lod, x: lod[0].boundingSphere.center.x, z: lod[0].boundingSphere.center.z };
        this.chunks.push(m);
        this.scene.add(m);
      }
    // land beyond the fence
    const P = [], I = [], St = 16, a0 = c.x0 - 336, b0 = c.z0 - 336, nx = Math.ceil((c.x1 - c.x0 + 672) / St), nz = Math.ceil((c.z1 - c.z0 + 672) / St);
    const xs = [], zs = [];
    const axis = (lo, hi) => { const o = []; for (let k = 21; k >= 0; k--) o.push(lo - k * St); for (let v = lo + St; v < hi; v += St) o.push(v); for (let k = 0; k <= 21; k++) o.push(hi + k * St); return o; };
    xs.push(...axis(c.x0, c.x1));
    zs.push(...axis(c.z0, c.z1));
    for (const z of zs) for (const x of xs) P.push(x, this.outerHeight(x, z) - (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 ? 30 : 0.02), z);
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
      if (xs[i] >= c.x0 && xs[i + 1] <= c.x1 && zs[j] >= c.z0 && zs[j + 1] <= c.z1) continue;
      const o = j * xs.length + i, w = xs.length;
      I.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g, this.groundMaterial(true)));
  }

  buildWater() {
    const c = this.course;
    if (!c.hasWater) return;
    this.refl = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 });
    const m = new THREE.ShaderMaterial({
      uniforms: { ...this.mu, tR: { value: this.refl.texture }, tN: { value: this.tex.sn }, uVP: { value: new THREE.Matrix4() }, uOn: { value: 0 } },
      vertexShader: 'varying vec3 w; varying vec4 rp; uniform mat4 uVP; void main(){ w = position; rp = uVP * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 w; varying vec4 rp; uniform sampler2D tR; uniform sampler2D tN; uniform sampler2D uA; uniform sampler2D uShade; uniform vec4 uBox; uniform vec3 uCam; uniform vec3 uSunDir; uniform vec2 uSunXZ; uniform float uTime; uniform float uOn; uniform vec3 uZen; uniform vec3 uShal; uniform vec3 uDeep; uniform vec3 uSunC; uniform float uFog; uniform float uSurf; uniform vec3 uAmbS; ${HAZE} ${LAMP}
#define uAmbW uAmbS
        vec2 h22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        vec2 drops(vec2 p, float t){ vec2 id = floor(p), h = h22(id); float ph = fract(t * 1.1 + h.x * 7.0); vec2 o = fract(p) - 0.5 - (h22(id + floor(t * 1.1 + h.x * 7.0)) - 0.5) * 0.5; float r = length(o); return o / max(r, 0.01) * sin((r - ph * 0.42) * 46.0) * smoothstep(0.07, 0.0, abs(r - ph * 0.42)) * (1.0 - ph); }
        void main(){ vec2 uvm = (w.xz - uBox.xy) * uBox.zw; vec2 ob = max(abs(uvm - 0.5) - 0.5, 0.0) / uBox.zw; float sd = (texture2D(uA, clamp(uvm, 0.001, 0.999)).a - 0.5) * 16.0 - length(ob) * 0.2; float shade = max(ob.x, ob.y) > 0.0 ? 1.0 : texture2D(uShade, uvm).r; if (sd > 1.4) discard; vec3 v = uCam - w; float d = length(v); v /= d; float t = uTime;
          vec2 a = texture2D(tN, w.xz * 0.055 + vec2(t * 0.011, t * 0.006)).xy + texture2D(tN, w.zx * 0.13 - vec2(t * 0.016, -t * 0.009)).xy + texture2D(tN, w.xz * 0.37 + vec2(-t * 0.03, t * 0.021)).xy * 0.7 - 1.35; float rip = 0.36 / (1.0 + d * 0.010); if (uDark.w > 0.0) a += (drops(w.xz * 1.7, t) + drops(w.xz * 2.9 + 4.0, t + 0.4)) * 0.9 * smoothstep(60.0, 8.0, d) * uDark.w; vec3 n = normalize(vec3(a.x * rip, 1.0, a.y * rip));
          float fr = 0.02 + 0.98 * pow(max(1.0 - max(dot(v, n), 0.0), 0.0), 5.0); vec3 r = reflect(-v, n); vec3 sky = mix(hazeColor(r, uSunXZ), uZen, smoothstep(0.02, 0.5, r.y));
          vec2 ru = rp.xy / rp.w * 0.5 + 0.5 + n.xz * vec2(0.6, 1.2) * mix(0.15, 0.08, clamp(d / 45.0, 0.0, 1.0)); vec3 rc = mix(sky, texture2D(tR, clamp(ru, 0.002, 0.998)).rgb, uOn) * vec3(0.66, 0.74, 0.84);
          float depth = 1.0 - exp(min(sd, 0.0) * 0.34); vec3 deep = mix(uShal * (0.9 + 0.25 * a.x), uDeep, depth); vec3 c = mix(deep, rc, clamp(fr * 1.12 + 0.035, 0.0, 1.0)); float sp = pow(max(dot(r, uSunDir), 0.0), 700.0) * 22.0 + pow(max(dot(r, uSunDir), 0.0), 90.0) * 0.5; c += uSunC * 0.49 * sp * smoothstep(0.1, 0.9, shade); if (uSurf > 0.0) { float wv = sin(sd * 1.7 + t * 0.9 + a.x * 3.0 + sin(w.z * 0.08) * 1.5); float foam = smoothstep(0.62, 0.98, wv + a.y * 0.5) * smoothstep(-6.5, -0.8, sd) * smoothstep(0.6, -0.4, sd); c = mix(c, (uSunC * 0.36 + uAmbW) * 0.9, clamp(foam, 0.0, 1.0) * 0.75 * uSurf); }
          c = mix(c, vec3(0.42, 0.42, 0.36), smoothstep(-0.35, 0.02, sd + a.x * 0.35) * 0.22 * (1.0 - 0.9 * uDark.x)); if (uDark.x > 0.0) c += deep * uLampC * 0.3 * lampLit(w, vec3(0.0, 1.0, 0.0)); float fa = 1.0 - exp(-pow(d / uFog, 1.15)); c = mix(c, hazeColor(-v, uSunXZ) * 0.86, fa); gl_FragColor = vec4(c, smoothstep(1.4, 0.4, sd)); }`,
      transparent: true,
    });
    const far = this.theme.sea ? 5200 : 0, g = new THREE.PlaneGeometry(c.x1 - c.x0 + far, c.z1 - c.z0 + far);
    g.rotateX(-Math.PI / 2);
    g.translate((c.x0 + c.x1) / 2, c.waterLevel, (c.z0 + c.z1) / 2);
    this.water = new THREE.Mesh(g, m);
    this.water.renderOrder = 2;
    this.scene.add(this.water);
    // where the lakes are, to know when a reflection is worth drawing
    this.lakes = [];
    const d = c.data;
    for (let z = 0; z < d.th; z += 24) for (let x = 0; x < d.tw; x += 24) if (c.A[(z * d.tw + x) * 4 + 3] < 118) this.lakes.push(V3(c.x0 + x * d.tx, c.waterLevel, c.z0 + z * d.tx));
  }

  reflect(cam) {
    if (!this.water) return;
    const f = this.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let see = false;
    for (const p of this.lakes) if (p.distanceToSquared(cam.position) < 90000 && f.containsPoint(p)) { see = true; break; }
    const u = this.water.material.uniforms;
    u.uOn.value = see && this.quality > 0.4 && this.gfx.mirror ? 1 : 0;
    if (!u.uOn.value) return;
    const m = this.mirror, y = this.course.waterLevel;
    m.fov = cam.fov;
    m.aspect = cam.aspect;
    m.near = 0.3;
    m.far = cam.far;
    m.updateProjectionMatrix();
    const dir = cam.getWorldDirection(V3(0, 0, 0)), up = V3(0, 1, 0).applyQuaternion(cam.quaternion);
    m.position.copy(cam.position);
    m.position.y = 2 * y - cam.position.y;
    m.up.set(-up.x, up.y, -up.z);
    dir.y *= -1;
    m.lookAt(m.position.clone().add(dir));
    m.updateMatrixWorld();
    u.uVP.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    const hide = [this.water, this.grass, ...this.smallMeshes];
    const vis = hide.map((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const sh = this.r.shadowMap.autoUpdate;
    this.r.shadowMap.autoUpdate = false;
    this.r.setRenderTarget(this.refl);
    this.r.clear();
    this.r.render(this.scene, m);
    this.r.setRenderTarget(null);
    this.r.shadowMap.autoUpdate = sh;
    hide.forEach((o, i) => (o.visible = vis[i]));
  }

  // a piece of the grass, paved. a: [x, z, turned how far, half as wide, half as deep], or nothing
  pave(a) {
    const u = theme.uLot.value, s = theme.uLotS.value;
    if (!a) return void (s.w = 0);
    u.set(a[0], a[1], Math.cos(a[2]), Math.sin(a[2]));
    s.set(a[3], a[4], 2.75, 1);
  }

  buildGrass() {
    const n = 104, cell = 0.21, r = makeRng(5), P = [], C = [], I = [];
    // one clump: seven curved blades
    for (let b = 0; b < 7; b++) {
      const a = r() * 6.28, x = (r() - 0.5) * 0.2, z = (r() - 0.5) * 0.2, h = 0.6 + r() * 0.5, w = 0.0032 + r() * 0.0018, l = 0.3 + r() * 0.5, c = r(), dx = Math.cos(a), dz = Math.sin(a), o = P.length / 3;
      for (const [t, k] of [[0, 1], [0.55, 0.8], [1, 0]]) {
        const ox = x + dx * l * t * t, oz = z + dz * l * t * t; // lean stored in xz, scaled with height in the shader
        P.push(x - dz * w * k, h * t, z + dx * w * k);
        C.push(dx * l * t * t, dz * l * t * t, c, t);
        if (k) { P.push(x + dz * w * k, h * t, z - dx * w * k); C.push(dx * l * t * t, dz * l * t * t, c, t); }
      }
      I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('bl', new THREE.Float32BufferAttribute(C, 4));
    g.setIndex(I);
    const off = new Float32Array(n * n * 2);
    let k = 0;
    const at = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(i - n / 2, j - n / 2) < n / 2) at.push([i - n / 2, j - n / 2]);
    at.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2).forEach((o) => { off[k++] = o[0]; off[k++] = o[1]; });
    this.gridN = k / 2;
    this.gridR = 104 / 84;
    this.gridU = 42 * cell;
    g.setAttribute('ofs', new THREE.InstancedBufferAttribute(off.slice(0, k), 2));
    g.instanceCount = k / 2;
    this.grassU = { ...this.mu, ...blobs, uC: { value: V3(0, 0, 0) }, uRad: { value: (n / 2) * cell }, uPlayer: { value: V3(0, 0, 0) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.grassU, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 bl; attribute vec2 ofs; uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uH; uniform sampler2D uShade; uniform vec4 uBox; uniform vec4 uHBox; uniform vec4 uLot; uniform vec4 uLotS; uniform vec3 uC; uniform float uRad; uniform float uTime; uniform float uBladeH; uniform vec3 uBladeC; ${BLOB} varying vec3 c; varying float s; varying float ao; varying float t; varying vec3 w; varying float lg; ${LAMP}
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
        void main(){ vec2 id = floor(uC.xz / ${cell.toFixed(3)}) + ofs; float r1 = hh(id), r2 = hh(id + 31.7); vec2 p0 = (id + vec2(r1, r2)) * ${cell.toFixed(3)}; vec2 uvm = (p0 - uBox.xy) * uBox.zw; vec4 A = (texture2D(uA, uvm) - 0.5) * 16.0; vec4 B = texture2D(uB, uvm); float dP = (B.r - 0.5) * 16.0, dT = (B.b - 0.5) * 16.0;
          float hgt = 0.052 * (0.75 + 0.7 * ns(p0 * 0.9)) * uBladeH; hgt = mix(hgt, 0.030, smoothstep(2.2, 1.9, A.x)); hgt = mix(hgt, 0.0125, smoothstep(0.05, -0.05, min(A.x, dT))); hgt = mix(hgt, 0.011, smoothstep(1.45, 1.35, A.y)); hgt *= smoothstep(0.0, 0.08, A.y) * smoothstep(0.02, 0.10, A.z) * smoothstep(0.02, 0.12, dP) * smoothstep(0.4, 1.0, A.w) * (1.0 - 0.75 * smoothstep(0.35, 0.9, B.g));
          if (uLotS.w > 0.5) { vec2 lq = p0 - uLot.xy, le = abs(vec2(lq.x * uLot.z - lq.y * uLot.w, lq.x * uLot.w + lq.y * uLot.z)) - uLotS.xy; hgt *= smoothstep(0.16, 0.34, max(le.x, le.y)); }
          float d = distance(p0, uC.xz), dc = distance(p0, cameraPosition.xz); hgt *= smoothstep(uRad, uRad * 0.55, d) * smoothstep(hgt * 520.0, hgt * 250.0, dc); float a = r1 * 6.283; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a)); vec2 lean = R * bl.xy * hgt; vec2 xz = R * position.xz * (0.75 + 0.5 * r2) + lean; float gust = sin(uTime * 1.4 + p0.x * 0.5 + p0.y * 0.3) * 0.12 * bl.w * hgt; xz += gust;
          float gy = texture2D(uH, (p0 - uHBox.xy) * uHBox.zw).r; w = vec3(p0.x + xz.x, gy + position.y * hgt - 0.004, p0.y + xz.y); if (hgt < 0.0035) w.y -= 50.0; t = bl.w; float n1 = ns(w.xz * 0.045), n2 = ns(w.xz * 0.21 + 7.0); vec3 g1 = mix(vec3(0.092, 0.140, 0.040), vec3(0.150, 0.195, 0.062), bl.z); g1 = mix(g1, vec3(0.30, 0.26, 0.11), step(0.90, bl.z) * 0.8 * smoothstep(0.2, 1.4, A.x)); c = g1 * mix(vec3(0.86, 0.98, 0.70), vec3(1.26, 1.10, 0.78), n1) * (0.8 + 0.36 * n2) * mix(1.0, 1.3, smoothstep(0.05, -0.05, A.x)); c = mix(c, c * uBladeC, smoothstep(1.2, 2.4, A.x)); vec2 sh = texture2D(uShade, uvm).rg; s = smoothstep(0.03, 0.97, sh.x); ao = sh.y * under(p0); lg = uDark.x > 0.0 ? lampLit(w, vec3(0.0, 1.0, 0.0)) : 0.0; if (uDark.y > 0.0) c *= 0.82; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `varying vec3 c; varying float s; varying float ao; varying float t; varying vec3 w; varying float lg; uniform vec3 uLampC; uniform vec3 uSunDir; uniform vec3 uCam; uniform vec3 uSunC; uniform vec3 uAmbS; void main(){ vec3 v = normalize(uCam - w); float back = pow(max(dot(v, -uSunDir), 0.0), 2.0); vec3 l = c * mix(0.42, 1.25, t) * (uSunC * (0.08 + 0.62 * uSunDir.y + back) * s * mix(1.0, ao, 0.5) + uAmbS * mix(vec3(1.0, 1.13, 1.34), vec3(0.94), s) * ao + uLampC * lg * 0.30); gl_FragColor = vec4(l, 1.0); }`,
    });
    this.grass = new THREE.Mesh(g, m);
    this.grass.frustumCulled = false;
    this.scene.add(this.grass);
  }

  // ----- things -----
  buildProps() {
    const m = (this.propMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }));
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSS = sunShade;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 col; attribute vec2 mr; varying vec4 vC; varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = col; vMR = mr;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC; varying vec2 vMR; uniform float uSS;')
        .replace('#include <map_fragment>', 'diffuseColor.rgb *= pow(vC.rgb, vec3(2.2));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMR.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMR.y;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= vC.a; reflectedLight.indirectSpecular *= vC.a; reflectedLight.directDiffuse *= mix(1.0, vC.a, 0.4) * uSS; reflectedLight.directSpecular *= uSS;');
    };
    const c = this.course;
    this.standing = [];
    for (const [n, x, z, deg] of c.data.buildings) {
      const o = this.prop(n);
      o.position.set(x, c.heightAt(x, z), z);
      o.rotation.y = (deg * Math.PI) / 180;
      this.scene.add(o);
      this.standing.push(o);
    }
    // tee furniture
    const Mx = (L, name) => {
      const im = new THREE.InstancedMesh(this.props[name], m, L.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
      L.forEach((o, i) => im.setMatrixAt(i, M.compose(V3(o[0], c.heightAt(o[0], o[1]) + (o[4] || 0), o[1]), q.setFromEuler(new THREE.Euler(o[5] || 0, o[2] || 0, 0)), V3(1, 1, 1).multiplyScalar(o[3] || 1))));
      im.castShadow = true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      this.scene.add(im);
      this.standing.push(im);
      return im;
    };
    const bench = [], wash = [], bin = [], mark = [], rake = [];
    this.signs = new THREE.Group();
    // furniture stands beside the tee, never on the cart path, the tee itself, or against a tree
    const taken = [], open = (x, z, r) => {
      for (let i = 0; i < 17; i++) {
        const q = i ? r * (i > 8 ? 0.55 : 1) : 0, b = (i * Math.PI) / 4, s = c.surfaceAt(x + Math.cos(b) * q, z + Math.sin(b) * q);
        if (s === 8 || s === 6 || s === 5 || s === 4 || s === 3) return false;
      }
      return !c.treesNear(x, z).some((t) => Math.hypot(t.x - x, t.z - z) < t.tr + r) && !taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < r + t[2]);
    };
    for (const h of c.holes) {
      const a = (h.heading * Math.PI) / 180, f = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a), Math.sin(a)], at = (u, v) => [h.tee[0] + r[0] * u + f[0] * v, h.tee[1] + r[1] * u + f[1] * v];
      const cs = Math.sign((h.cart[0] - h.tee[0]) * r[0] + (h.cart[1] - h.tee[1]) * r[1]) || 1;
      const spot = (u, v, w) => {
        let best = null;
        for (const s of [cs, -cs]) for (const du of [0, -0.5, 0.5, -1, 1, -1.5, 1.6, 2.3, 3, 4]) for (const dv of [0, -0.9, 0.9, -1.8, 1.8, 2.7]) {
          const p = at(s * (u + du), v + dv);
          if (!open(p[0], p[1], w)) continue;
          const k = Math.abs(du) + Math.abs(dv) + (s === cs ? 0 : 3.2);
          if (!best || k < best.k) best = { p, s, k };
        }
        if (!best) return null;
        taken.push([best.p[0], best.p[1], w * 0.8]);
        return best;
      };
      const B = spot(6.4, -2.6, 1.0), W = spot(6.2, 0.4, 0.45), G = spot(6.8, -4.6, 0.5), Z = spot(6.6, 2.8, 0.6);
      if (B) bench.push([...B.p, -a - (B.s * Math.PI) / 2]);
      if (W) wash.push([...W.p, -a]);
      if (G) bin.push([...G.p, 0]);
      mark.push([...at(-2.2, 0.9), 0], [...at(2.2, 0.9), 0]);
      const g = new THREE.Group(), p = Z ? Z.p : at(cs * 6.6, 2.8);
      const s = this.prop('sign');
      g.add(s);
      this.standing.push(s);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshLambertMaterial({ map: this.signTexture(h) }));
      face.position.set(0, 0.98, 0.034);
      g.add(face);
      g.position.set(p[0], c.heightAt(p[0], p[1]), p[1]);
      g.rotation.y = Math.atan2(h.tee[0] - f[0] * 6 - p[0], h.tee[1] - f[1] * 6 - p[1]);
      this.signs.add(g);
    }
    this.furniture = { bench, wash, bin, signs: this.signs.children.map((g) => [g.position.x, g.position.z]) };
    this.scene.add(this.signs);
    Mx(bench, 'bench');
    Mx(wash, 'washer');
    Mx(bin, 'bin');
    Mx(mark, 'teemark');
    const R = c.data.range, mats = [], div = [], bask = [];
    for (let i = -4; i <= 4; i++) {
      mats.push([R.tee[0] + i * 4, R.tee[1], 0]);
      if (i < 4) div.push([R.tee[0] + i * 4 + 2, R.tee[1], 0]);
      bask.push([R.tee[0] + i * 4 + 1.15, R.tee[1] - 0.3, i]);
    }
    Mx(mats, 'mat');
    Mx(bask, 'basket');
    for (let k = 0; k < 3; k++) {
      const L = this.rocks.filter((_, i) => i % 3 === k);
      if (L.length) Mx(L.map((q) => [q[1], q[2], q[4], q[3] * 0.85, 0.12]), 'rock' + k);
    }
    // flags
    this.flagGeo = new THREE.PlaneGeometry(0.62, 0.42, 10, 3);
    this.flagGeo.translate(0.31, 0, 0);
    this.flagBase = this.flagGeo.attributes.position.array.slice();
    this.flags = [];
    const red = new THREE.MeshLambertMaterial({ color: 0xd01f16, side: THREE.DoubleSide, emissive: 0x300402 }), wht = new THREE.MeshStandardMaterial({ color: 0xf4eedb, roughness: 0.4 }), yel = new THREE.MeshLambertMaterial({ color: 0xe8d21c, side: THREE.DoubleSide, emissive: 0x2a2600 });
    const mkFlag = (x, z, mat) => {
      const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 2.25, 8), wht), cl = new THREE.Mesh(this.flagGeo, mat);
      pole.position.y = 1.02;
      cl.position.y = 1.92;
      pole.castShadow = cl.castShadow = true;
      cl.name = 'cloth';
      g.add(pole, cl);
      g.position.set(x, c.heightAt(x, z), z);
      this.scene.add(g);
      this.flags.push(g);
      return g;
    };
    this.pinFlags = c.holes.map((h) => mkFlag(0, 0, red));
    R.greens.forEach((g) => mkFlag(R.tee[0] + g[1], R.tee[1] - g[0], yel));
    this.cups = c.holes.map(() => {
      const g = new THREE.Group(), off = { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 };
      const hole = new THREE.Mesh(new THREE.CircleGeometry(CUP_R, 28), new THREE.MeshBasicMaterial({ color: 0x050604, ...off })), rim = new THREE.Mesh(new THREE.RingGeometry(CUP_R * 0.86, CUP_R, 28), new THREE.MeshBasicMaterial({ color: 0x9a978c, ...off, polygonOffsetFactor: -6 }));
      hole.rotation.x = rim.rotation.x = -Math.PI / 2;
      rim.scale.set(1, 1, 1);
      g.add(hole, rim);
      this.scene.add(g);
      return g;
    });
  }

  prop(n) {
    const m = new THREE.Mesh(this.props[n], this.propMat);
    m.castShadow = m.receiveShadow = true;
    if (n === 'putter') m.scale.y = 0.92; // a proper 34 inches
    return m;
  }

  signTexture(h) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const g = c.getContext('2d');
    g.fillStyle = '#143a27';
    g.fillRect(0, 0, 512, 320);
    g.strokeStyle = '#e9dfc6';
    g.lineWidth = 6;
    g.strokeRect(12, 12, 488, 296);
    g.fillStyle = '#dfff00';
    g.font = 'italic 800 170px Kanit, Arial Black';
    g.textAlign = 'center';
    g.fillText(h.n, 110, 205);
    g.fillStyle = '#f8edd0';
    g.textAlign = 'left';
    g.font = 'italic 800 50px Kanit, Arial Black';
    g.fillText(h.name, 200, 112, 290);
    g.font = '700 46px "Barlow Condensed", Arial Narrow';
    g.fillText(`PAR ${h.par}`, 200, 178);
    g.fillText(`${h.yards} YDS`, 200, 236);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  placePins(pins) {
    pins.forEach((p, i) => {
      const y = this.course.heightAt(p[0], p[1]);
      this.pinFlags[i].position.set(p[0], y, p[1]);
      this.cups[i].position.set(p[0], y + 0.006, p[1]);
    });
  }

  buildBall() {
    this.ballMat = ballMaterial();
    this.ball = new THREE.Mesh(ballGeo(), this.ballMat);
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    this.tee = this.prop('tee');
    this.scene.add(this.tee);
    this.minBall = 1.0;
    this.spinBall = new SpinBall(this);
    // sand and turf thrown up at impact
    const n = 160, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.puff = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.02, vertexColors: true, sizeAttenuation: true, fog: false }));
    this.puff.frustumCulled = false;
    this.puff.visible = false;
    this.puffV = new Float32Array(n * 3);
    this.puffT = 9;
    this.scene.add(this.puff);
  }

  // divots and ball marks: little patches laid over the turf
  // the splash you left, the ridge around it, and where you stood
  sandTex() {
    const N = 256, e = document.createElement('canvas'), H = new Float32Array(N * N), put = (cx, cy, rx, ry, a, deep, lip) => {
      const C = Math.cos(a), Z = Math.sin(a);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x - cx, v = y - cy, r = Math.hypot((u * C + v * Z) / rx, (v * C - u * Z) / ry);
        H[y * N + x] += -deep * Math.exp(-((r / 0.8) ** 4)) + lip * Math.exp(-(((r - 1.15) / 0.2) ** 2));
      }
    };
    e.width = e.height = N;
    put(128, 128, 30, 44, 0, 1, 0.5);
    for (const [x, y, a] of [[52, 104, 0.2], [54, 162, 0.35], [26, 60, 0.1], [82, 214, 0.6], [30, 224, 0.3]]) {
      put(x, y, 10, 15, a, 0.75, 0.35);
      put(x + 3, y + 23, 8, 8, a, 0.65, 0.3);
    }
    const g = e.getContext('2d'), im = g.createImageData(N, N), h = (x, y) => H[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const s = (h(x + 1, y + 1) - h(x - 1, y - 1)) * 3.4 + h(x, y) * 0.35 + (Math.random() - 0.5) * 0.06 * Math.min(1, Math.abs(h(x, y)) * 6), lit = s > 0, q = (y * N + x) * 4;
      im.data.set(lit ? [255, 246, 224, 190 * Math.min(1, s)] : [64, 46, 26, 175 * Math.min(1, -s)], q);
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(e);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  scars(list) {
    const c = this.course;
    if (!this.scarTex) {
      const mk = (fn) => {
        const e = document.createElement('canvas');
        e.width = e.height = 64;
        const g = e.getContext('2d'), im = g.createImageData(64, 64);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
          const u = (x - 31.5) / 32, v = (y - 31.5) / 32, n = Math.random(), a = Math.atan2(v, u), w = 0.72 + 0.09 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 11);
          im.data.set(fn(Math.hypot(u, v) / w, n, v), (y * 64 + x) * 4);
        }
        g.putImageData(im, 0, 0);
        const t = new THREE.CanvasTexture(e);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      };
      const al = (r, n) => 255 * Math.max(0, Math.min(1, (1.02 - r + (n - 0.5) * 0.22) * 6));
      this.scarTex = {
        divot: mk((r, n) => [70 + n * 30, 56 + n * 24, 36 + n * 16, al(r, n)]),
        ok: mk((r, n) => (r > 0.78 ? [64 + n * 20, 62 + n * 22, 34 + n * 10, al(r, n) * 0.75] : [62 + n * 26, 88 + n * 30, 34 + n * 14, al(r, n) * 0.55])), // turf back in its hole, only the seam showing
        sand: this.sandTex(),
        mark: mk((r, n) => { const d = r < 0.5 ? 1 : 0.55; return [60 * d + n * 22, 74 * d + n * 22, 34 * d + n * 12, al(r, n) * (r < 0.5 ? 0.95 : 0.6)]; }),
      };
      this.scarG = new THREE.Group();
      this.scene.add(this.scarG);
    }
    this.scarG.children.slice().forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
      this.scarG.remove(m);
    });
    for (const s of list) {
      const mark = s.k === 'mark', sand = s.k === 'sand', w = sand ? 0.6 : 0.075, l = sand ? 0.75 : mark ? 0.075 : 0.17, g = new THREE.PlaneGeometry(2, 2, sand ? 8 : 3, sand ? 8 : 3), P = g.attributes.position, C = Math.cos(s.a), Z = Math.sin(s.a);
      for (let i = 0; i < P.count; i++) {
        const u = P.getX(i) * w, v = P.getY(i) * l, x = s.x + u * C + v * Z, z = s.z + u * Z - v * C;
        P.setXYZ(i, x, c.heightAt(x, z) + (sand ? 0.04 : 0.006), z);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: this.scarTex[s.ok ? 'ok' : s.k], opacity: s.f ?? 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide }));
      m.material.color.setScalar(0.42 + 0.58 * c.sunAt(s.x, c.heightAt(s.x, s.z) + 0.1, s.z, this.sun));
      m.receiveShadow = true;
      this.scarG.add(m);
    }
  }

  burst(x, y, z, dir, kind) {
    const col = kind === 'sand' ? [1.5, 1.2, 0.82] : kind === 'water' ? [1.6, 1.7, 1.8] : [0.16, 0.24, 0.06], P = this.puff.geometry.attributes.position.array, C = this.puff.geometry.attributes.color.array, V = this.puffV, n = P.length / 3, amt = kind === 'turf' ? 0.55 : 1;
    for (let i = 0; i < n; i++) {
      const on = Math.random() < amt, a = Math.random() * 6.28, r = Math.random(), up = kind === 'turf' ? 1.6 : kind === 'water' ? 4 : 3.2;
      P[i * 3] = x;
      P[i * 3 + 1] = on ? y : y - 50;
      P[i * 3 + 2] = z;
      V[i * 3] = dir.x * (1 + r * 4) + Math.cos(a) * 0.9 * r;
      V[i * 3 + 1] = up * (0.3 + Math.random());
      V[i * 3 + 2] = dir.z * (1 + r * 4) + Math.sin(a) * 0.9 * r;
      const k = 0.7 + Math.random() * 0.5, br = kind === 'turf' && Math.random() < 0.35 ? [0.2, 0.13, 0.07] : col;
      C.set([br[0] * k, br[1] * k, br[2] * k], i * 3);
    }
    this.puff.geometry.attributes.color.needsUpdate = true;
    this.puff.visible = true;
    this.puffT = 0;
  }

  // hand everything back to the graphics chip before another course loads
  // the six nearest things that move get a soft shade where they meet the ground
  shadeUnder(cam) {
    const L = [], p = this.v, add = (o, r, k) => {
      if (!o || !o.visible) return;
      o.getWorldPosition(p);
      L.push([p.distanceToSquared(cam.position), p.x, p.z, r, k * clamp(1 - Math.max(0, p.y - this.course.heightAt(p.x, p.z) - 0.05) / (r * 2.2), 0, 1)]);
    };
    for (const o of this.scene.children) if (o.userData.weight) add(o, ...o.userData.weight);
    add(this.ball, BALL_R * 1.5 * this.ball.scale.x, 0.72);
    L.sort((a, b) => a[0] - b[0]);
    blobs.uBlob.value.forEach((v, i) => (L[i] ? v.set(L[i][1], L[i][2], 1 / (L[i][3] * 1.9) ** 2, L[i][4]) : v.set(0, 0, 1, 0)));
  }

  dispose() {
    const seen = new Set(), kill = (o) => {
      if (o && o.dispose && !seen.has(o)) {
        seen.add(o);
        o.dispose();
      }
    };
    this.scene.traverse((o) => {
      kill(o.geometry);
      for (const m of [].concat(o.material || [])) {
        for (const k of ['map', 'normalMap']) if (m[k]) kill(m[k]);
        kill(m);
      }
      if (o.isInstancedMesh) kill(o);
    });
    for (const m of this.chunks) m.userData.lod.forEach(kill);
    for (const k in this.tex) kill(this.tex[k]);
    [this.plants, this.props, this.nearMesh].forEach((o) => Object.values(o || {}).forEach((g) => kill(g.isMesh ? g.geometry : g)));
    kill(this.flagGeo);
    [this.mapA, this.mapB, this.mapH, this.shade, this.refl, this.env, this.imp && this.imp.A, this.imp && this.imp.N, this.dir.shadow.map, ...Object.values(this.scarTex || {})].forEach(kill);
    [this.post.main, this.post.a, this.post.b, this.post.c, this.post.d, this.post.z, this.post.s1, this.post.s2, this.post.none].forEach(kill);
    this.spinBall.dispose();
    this.scene.clear();
  }

  resize(w, h) {
    this.post.size(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)));
  }

  render(dt, cam, focus, player) {
    this.time += dt;
    common.uTime.value = this.time;
    cam.updateMatrixWorld();
    common.uCam.value.copy(cam.position);
    this.updateLod(cam.position);
    for (const m of this.chunks) {
      const d = Math.hypot(m.userData.x - cam.position.x, m.userData.z - cam.position.z), g = m.userData.lod[d < 75 ? 0 : d < 190 ? 1 : 2];
      if (m.geometry !== g) m.geometry = g;
    }
    // grass patch sits just ahead of the camera
    const f = cam.getWorldDirection(this.v);
    const l = Math.hypot(f.x, f.z) || 1, up = clamp(cam.position.y - this.course.heightAt(cam.position.x, cam.position.z), 0, 6), ahead = lerp(6.2, 7.6, clamp(up / 3, 0, 1));
    this.grassU.uC.value.set(cam.position.x + (f.x / l) * ahead, 0, cam.position.z + (f.z / l) * ahead);
    this.grass.visible = up < 5.5 && this.quality > 0.3;
    this.dir.target.position.copy(focus);
    this.dir.position.copy(focus).addScaledVector(this.sun, 30);
    sunView.value.copy(this.sun).transformDirection(cam.matrixWorldInverse);
    // cloth
    const w = this.windMph || 5, A = this.flagGeo.attributes.position.array, b = this.flagBase, sp = (this.flagT = (this.flagT || 0) + dt * (4 + w * 0.45));
    for (let i = 0; i < A.length; i += 3) {
      const x = b[i], k = x / 0.62;
      A[i + 2] = (Math.sin(x * 9 - sp) * 0.06 + Math.sin(x * 4 - sp * 0.6 + b[i + 1] * 3) * 0.035) * k;
      A[i + 1] = b[i + 1] - x * lerp(0.75, 0.06, clamp(w / 10, 0, 1));
      A[i] = x * lerp(0.72, 1, clamp(w / 10, 0, 1));
    }
    this.flagGeo.attributes.position.needsUpdate = true;
    this.flagGeo.computeVertexNormals();
    const px = (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.post.main.height;
    for (const g of this.flags) {
      g.getObjectByName('cloth').rotation.y = this.flagYaw || 0;
      const d = cam.position.distanceTo(g.position);
      g.children[0].scale.x = g.children[0].scale.z = clamp((d * px * 0.75) / 0.0095, 1, 9);
      g.children[1].scale.setScalar(clamp(d / 160, 1, 1.7) * (g.children[1].userData.k || 1));
    }
    this.sky_(cam, px);
    this.shadeUnder(cam);
    for (const g of this.cups) g.visible = g.position.distanceToSquared(cam.position) < 3600;
    const bd = cam.position.distanceTo(this.ball.position);
    this.ball.scale.setScalar(Math.max(1, (this.minBall * bd * px) / BALL_R));
    if (this.puff.visible) {
      this.puffT += dt;
      const P = this.puff.geometry.attributes.position.array, V = this.puffV;
      for (let i = 0; i < P.length; i += 3) {
        V[i + 1] -= 9.8 * dt;
        P[i] += V[i] * dt;
        P[i + 1] += V[i + 1] * dt;
        P[i + 2] += V[i + 2] * dt;
      }
      this.puff.geometry.attributes.position.needsUpdate = true;
      if (this.puffT > 1.6) this.puff.visible = false;
    }
    this.reflect(cam);
    this.r.setRenderTarget(this.post.main);
    this.r.clear();
    this.r.render(this.scene, cam);
    // sun glare fades when the sun is behind trees or off screen
    const s = this.v.copy(this.sun).multiplyScalar(1000).add(cam.position).project(cam), u = this.post.final.uniforms;
    const on = s.z < 1 && Math.abs(s.x) < 1.6 && Math.abs(s.y) < 1.6 ? 1 : 0;
    this.glare = lerp(this.glare || 0, on * this.course.sunAt(cam.position.x, cam.position.y, cam.position.z, this.sun), 1 - Math.exp(-4 * dt));
    u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, this.glare);
    u.time.value = (this.time * 60) % 100;
    this.post.finish(cam);
    this.r.setRenderTarget(null);
    if (this.spinAt) this.spinBall.draw(this.spinAt, dt);
  }
  // somewhere indoors, through the same lens
  show(scene, cam, dt) {
    const u = this.post.final.uniforms;
    this.time += dt;
    common.uTime.value = this.time;
    common.uCam.value.copy(cam.position);
    sunView.value.set(0.3, 0.6, 0.74).normalize();
    this.r.setRenderTarget(this.post.main);
    this.r.clear();
    this.r.render(scene, cam);
    u.sun.value.set(0, 0, 0);
    u.time.value = (this.time * 60) % 100;
    this.post.finish(cam);
    this.r.setRenderTarget(null);
  }
}
World.prototype.common = common;
Object.assign(World.prototype, Weather);
