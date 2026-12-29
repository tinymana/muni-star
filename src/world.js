// Everything you see on the course: sky, terrain, water, trees, the Mulligan skyline,
// mountains, flag, ball, tracer and aiming aids.

import * as THREE from 'three';
import { clamp, lerp, makeRng, makeNoise } from './util.js';
import { BALL_R, CUP_R } from './physics.js';

// Display-space colours shared by the sky, the fog and the water reflections.
export const HAZE = new THREE.Color().setRGB(0.86, 0.68, 0.58, THREE.SRGBColorSpace);
const FOG_DENSITY = 0.00052;

const SKY_GLSL = /* glsl */ `
uniform vec3 uSunDir;
vec3 skyColor(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  vec2 da = normalize(d.xz + vec2(1e-5));
  float az = dot(da, normalize(uSunDir.xz)) * 0.5 + 0.5;
  vec3 haze = vec3(0.86, 0.68, 0.58);
  vec3 low = mix(vec3(0.74, 0.62, 0.70), vec3(1.0, 0.66, 0.38), pow(az, 1.6));
  vec3 mid = mix(vec3(0.56, 0.62, 0.82), vec3(0.90, 0.70, 0.62), pow(az, 2.4));
  vec3 zen = vec3(0.25, 0.41, 0.72);
  vec3 c = mix(haze, low, smoothstep(0.0, 0.05, h));
  c = mix(c, mid, smoothstep(0.03, 0.2, h));
  c = mix(c, zen, smoothstep(0.12, 0.65, h));
  float sd = max(dot(normalize(d), uSunDir), 0.0);
  c += vec3(1.0, 0.55, 0.22) * pow(sd, 6.0) * 0.26;
  c += vec3(1.0, 0.82, 0.5) * pow(sd, 80.0) * 0.5;
  return c;
}`;

// ---------- shared textures ----------

function makeNoiseTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let ch = 0; ch < 4; ch++) {
    const rand = makeRng(991 + ch * 131);
    const octs = [8, 16, 32, 64].map((period) => {
      const lat = new Float32Array(period * period);
      for (let i = 0; i < lat.length; i++) lat[i] = rand();
      return { period, lat };
    });
    const weights = [0.5, 0.26, 0.15, 0.09];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let v = 0;
        for (let o = 0; o < 4; o++) {
          const { period, lat } = octs[o];
          const fx = (x / size) * period;
          const fy = (y / size) * period;
          const ix = Math.floor(fx);
          const iy = Math.floor(fy);
          let tx = fx - ix;
          let ty = fy - iy;
          tx = tx * tx * (3 - 2 * tx);
          ty = ty * ty * (3 - 2 * ty);
          const a = lat[(iy % period) * period + (ix % period)];
          const b = lat[(iy % period) * period + ((ix + 1) % period)];
          const c = lat[((iy + 1) % period) * period + (ix % period)];
          const d = lat[((iy + 1) % period) * period + ((ix + 1) % period)];
          v += (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty) * weights[o];
        }
        data[(y * size + x) * 4 + ch] = clamp(Math.round(((v - 0.5) * 1.7 + 0.5) * 255), 0, 255);
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Leaf card atlas: A broadleaf cluster, B eucalyptus cluster, C palm frond, D bark.
function makeLeafAtlas() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const rnd = makeRng(4242);
  const leaf = (x, y, rx, ry, rot, l) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = `rgb(${Math.round(l * 0.9)},${Math.round(l)},${Math.round(l * 0.78)})`;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  // A
  for (let i = 0; i < 230; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 108 * Math.pow(rnd(), 0.62);
    const l = 110 + (i / 230) * 120 + rnd() * 25;
    leaf(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 11 + rnd() * 9, 6 + rnd() * 5, rnd() * Math.PI, l);
  }
  // B
  for (let i = 0; i < 150; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 104 * Math.pow(rnd(), 0.6);
    const l = 115 + (i / 150) * 115 + rnd() * 25;
    leaf(384 + Math.cos(a) * r, 128 + Math.sin(a) * r * 1.05, 16 + rnd() * 10, 3.5 + rnd() * 2.5, Math.PI / 2 + (rnd() - 0.5) * 1.1, l);
  }
  // C palm frond, base at the bottom
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const y = 500 - t * 232;
    const len = 26 + 92 * Math.sin(Math.PI * Math.pow(t, 0.75)) * (0.85 + rnd() * 0.3);
    const ang = lerp(1.25, 0.55, t);
    const l = 150 + rnd() * 100;
    g.strokeStyle = `rgb(${Math.round(l * 0.9)},${Math.round(l)},${Math.round(l * 0.75)})`;
    g.lineWidth = 3.4;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(128, y);
      g.lineTo(128 + s * Math.sin(ang) * len, y - Math.cos(ang) * len);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgb(200,200,170)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(128, 506);
  g.lineTo(128, 266);
  g.stroke();
  // D bark
  g.fillStyle = '#fff';
  g.fillRect(256, 256, 256, 256);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(60,50,40,${0.08 + rnd() * 0.2})`;
    g.lineWidth = 1 + rnd() * 3;
    const x = 262 + rnd() * 244;
    g.beginPath();
    g.moveTo(x, 262);
    g.lineTo(x + (rnd() - 0.5) * 16, 506);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,225,170,0.85)');
  gr.addColorStop(0.08, 'rgba(255,190,110,0.5)');
  gr.addColorStop(0.3, 'rgba(255,150,80,0.17)');
  gr.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(16, 16, 13, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(c);
}

// ---------- tree geometry ----------

const UV = {
  A: [0.012, 0.012, 0.488, 0.488],
  B: [0.512, 0.012, 0.988, 0.488],
  C: [0.012, 0.512, 0.488, 0.988],
  D: [0.56, 0.56, 0.94, 0.94],
};

class GeoBuilder {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.c = [];
    this.i = [];
  }
  vert(p, n, u, v, col) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.c.push(col.r, col.g, col.b);
    return this.p.length / 3 - 1;
  }
  quad(center, right, up, normal, rect, col, colTop) {
    const a = new THREE.Vector3().copy(center).sub(right).sub(up);
    const b = new THREE.Vector3().copy(center).add(right).sub(up);
    const c = new THREE.Vector3().copy(center).add(right).add(up);
    const d = new THREE.Vector3().copy(center).sub(right).add(up);
    const i0 = this.vert(a, normal, rect[0], rect[3], col);
    this.vert(b, normal, rect[2], rect[3], col);
    this.vert(c, normal, rect[2], rect[1], colTop || col);
    this.vert(d, normal, rect[0], rect[1], colTop || col);
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
  tube(a, b, ra, rb, col, segs = 6) {
    const dir = new THREE.Vector3().copy(b).sub(a).normalize();
    const side = new THREE.Vector3(1, 0, 0);
    if (Math.abs(dir.x) > 0.9) side.set(0, 0, 1);
    const u = new THREE.Vector3().crossVectors(dir, side).normalize();
    const v = new THREE.Vector3().crossVectors(dir, u);
    const base = this.p.length / 3;
    const r = UV.D;
    for (let k = 0; k <= segs; k++) {
      const ang = (k / segs) * Math.PI * 2;
      const nrm = new THREE.Vector3().copy(u).multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang));
      const uu = lerp(r[0], r[2], k / segs);
      this.vert(new THREE.Vector3().copy(a).addScaledVector(nrm, ra), nrm, uu, r[3], col);
      this.vert(new THREE.Vector3().copy(b).addScaledVector(nrm, rb), nrm, uu, r[1], col);
    }
    for (let k = 0; k < segs; k++) {
      const o = base + k * 2;
      this.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

function randUnit(rnd, out) {
  const z = rnd() * 2 - 1;
  const a = rnd() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return out.set(r * Math.cos(a), z, r * Math.sin(a));
}

function canopyCards(gb, rnd, clusters, heart, rect, base, opts) {
  const tmp = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const rv = new THREE.Vector3();
  let ymin = 1e9;
  let ymax = -1e9;
  for (const cl of clusters) {
    ymin = Math.min(ymin, cl.c.y - cl.r);
    ymax = Math.max(ymax, cl.c.y + cl.r);
  }
  for (const cl of clusters) {
    for (let k = 0; k < opts.per; k++) {
      randUnit(rnd, tmp);
      if (tmp.y < -0.55) tmp.y *= -0.5;
      tmp.normalize();
      pos.copy(cl.c).addScaledVector(tmp, cl.r * (0.5 + rnd() * 0.5));
      // card plane: mostly facing outward, with some random ones for fullness
      randUnit(rnd, rv);
      nrm.copy(tmp).lerp(rv, opts.droop ? 0.2 : 0.55).normalize();
      if (opts.droop) {
        up.set((rnd() - 0.5) * 0.5, 1, (rnd() - 0.5) * 0.5).normalize();
        right.crossVectors(up, nrm);
        if (right.lengthSq() < 0.01) right.set(1, 0, 0);
        right.normalize();
      } else {
        right.crossVectors(nrm, rv);
        if (right.lengthSq() < 0.01) right.set(1, 0, 0);
        right.normalize();
        up.crossVectors(right, nrm).normalize();
      }
      const size = opts.size * (0.8 + rnd() * 0.5);
      // lighting normal: smooth, like one big rounded canopy
      const ln = new THREE.Vector3().copy(pos).sub(heart).normalize();
      ln.y += 0.3;
      ln.normalize();
      const hgt = clamp((pos.y - ymin) / (ymax - ymin), 0, 1);
      const shade = (0.5 + 0.6 * hgt) * (0.85 + rnd() * 0.3);
      const col = new THREE.Color(base.r * shade * (0.92 + rnd() * 0.2), base.g * shade, base.b * shade * (0.85 + rnd() * 0.3));
      gb.quad(pos, right.multiplyScalar(size), up.multiplyScalar(size), ln, rect, col);
    }
  }
}

function buildOak(seed) {
  const rnd = makeRng(seed);
  const gb = new GeoBuilder();
  const bark = new THREE.Color(0.2, 0.15, 0.1);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  gb.tube(V(0, -0.5, 0), V(0.1, 4.4, 0), 0.4, 0.27, bark, 7);
  const clusters = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.7;
    const r = 2.1 + rnd() * 1.1;
    const c = V(Math.cos(a) * r, 6 + rnd() * 2.3, Math.sin(a) * r);
    clusters.push({ c, r: 2.2 + rnd() * 0.7 });
    gb.tube(V(0.1, 3.6 + rnd() * 0.8, 0), c, 0.15, 0.05, bark, 5);
  }
  clusters.push({ c: V(0.2, 8.9, 0.1), r: 2.4 });
  canopyCards(gb, rnd, clusters, V(0, 6.6, 0), UV.A, new THREE.Color(0.19, 0.31, 0.07), { per: 19, size: 1.7 });
  return gb.build();
}

function buildEuc(seed) {
  const rnd = makeRng(seed);
  const gb = new GeoBuilder();
  const bark = new THREE.Color(0.62, 0.55, 0.45);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lean = (rnd() - 0.5) * 1.2;
  gb.tube(V(0, -0.5, 0), V(lean * 0.4, 6.5, 0.2), 0.46, 0.3, bark, 7);
  const fork = V(lean * 0.4, 6.5, 0.2);
  const clusters = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rnd() * 1.2;
    const r = 1.6 + rnd() * 2.2;
    const top = V(fork.x + Math.cos(a) * r, 11.5 + rnd() * 5.5, fork.z + Math.sin(a) * r);
    gb.tube(fork, top, 0.2, 0.06, bark, 5);
    clusters.push({ c: top.clone(), r: 2.1 + rnd() * 0.8 });
    const mid = new THREE.Vector3().lerpVectors(fork, top, 0.55);
    mid.x += (rnd() - 0.5) * 3.4;
    mid.z += (rnd() - 0.5) * 3.4;
    clusters.push({ c: mid, r: 1.6 + rnd() * 0.7 });
  }
  clusters.push({ c: V(fork.x, 17.6, fork.z), r: 2.2 });
  canopyCards(gb, rnd, clusters, V(fork.x, 13, fork.z), UV.B, new THREE.Color(0.25, 0.32, 0.15), { per: 13, size: 1.75, droop: true });
  return gb.build();
}

function buildPalm(seed) {
  const rnd = makeRng(seed);
  const gb = new GeoBuilder();
  const bark = new THREE.Color(0.3, 0.25, 0.19);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bend = 0.5 + rnd() * 0.8;
  const pts = [V(0, -0.5, 0), V(bend * 0.12, 5, 0), V(bend * 0.5, 10.5, 0), V(bend, 15.3, 0)];
  const radii = [0.3, 0.23, 0.2, 0.19];
  for (let i = 0; i < 3; i++) gb.tube(pts[i], pts[i + 1], radii[i], radii[i + 1], bark, 6);
  const crown = V(bend, 15.5, 0);
  const green = new THREE.Color(0.2, 0.33, 0.09);
  const dead = new THREE.Color(0.3, 0.24, 0.12);
  const fronds = 20;
  const tan = new THREE.Vector3();
  const right = new THREE.Vector3();
  for (let f = 0; f < fronds; f++) {
    const az = (f / fronds) * Math.PI * 2 * 2.4 + rnd() * 0.5;
    const tier = f / (fronds - 1); // 0 top .. 1 bottom
    const rise = lerp(2.4, -0.4, tier) + (rnd() - 0.5) * 0.5;
    const droop = lerp(1.2, 3.6, tier);
    const len = 2.5 + rnd() * 0.8;
    const col = tier > 0.82 ? dead : new THREE.Color().copy(green).multiplyScalar(lerp(1.25, 0.7, tier));
    const hx = Math.cos(az);
    const hz = Math.sin(az);
    const at = (t, out) => out.set(crown.x + hx * len * t, crown.y + rise * t - droop * t * t, crown.z + hz * len * t);
    const segs = 4;
    let prevL = -1;
    const p = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      at(t, p);
      at(Math.min(t + 0.05, 1.05), p2);
      tan.copy(p2).sub(p).normalize();
      right.crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
      const w = 0.62 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(t + 0.15, 1)));
      const nrm = new THREE.Vector3(hx * 0.5, 0.8, hz * 0.5).normalize();
      const v = lerp(UV.C[3], UV.C[1], t);
      const l = gb.vert(new THREE.Vector3().copy(p).addScaledVector(right, -w), nrm, UV.C[0], v, col);
      gb.vert(new THREE.Vector3().copy(p).addScaledVector(right, w), nrm, UV.C[2], v, col);
      if (prevL >= 0) gb.i.push(prevL, prevL + 1, l, prevL + 1, l + 1, l);
      prevL = l;
    }
  }
  return gb.build();
}

// ---------- the world ----------

export class World {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(HAZE.getHex(), FOG_DENSITY);
    this.scene.background = null;
    this.sunDir = new THREE.Vector3(0, 0.25, -1).normalize();
    this.time = 0;

    this.noiseTex = makeNoiseTexture();
    this.leafTex = makeLeafAtlas();
    this.dotTex = makeDotTexture();

    // lights
    this.hemi = new THREE.HemisphereLight(0xb4c8ff, 0x7a6a44, 1.5);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd6a6, 3.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    const sc = this.sun.shadow.camera;
    sc.left = -9;
    sc.right = 9;
    sc.top = 9;
    sc.bottom = -9;
    sc.near = 1;
    sc.far = 90;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // sky dome
    this.skyUniforms = { uSunDir: { value: this.sunDir }, uNoise: { value: this.noiseTex }, uTime: { value: 0 } };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          gl_Position.z = gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        ${SKY_GLSL}
        uniform sampler2D uNoise;
        uniform float uTime;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = skyColor(d);
          float sd = max(dot(d, uSunDir), 0.0);
          c += vec3(1.0, 0.93, 0.78) * smoothstep(0.99925, 0.99965, sd) * 1.5;
          // high streaky cloud, lit from underneath
          vec2 cp = d.xz / (max(d.y, 0.0) + 0.16);
          float n = texture2D(uNoise, cp * vec2(0.05, 0.028) + vec2(uTime * 0.0012, 0.0)).r * 0.55
                  + texture2D(uNoise, cp * vec2(0.14, 0.07) + 0.37).g * 0.3
                  + texture2D(uNoise, cp * 0.33).b * 0.15;
          float cov = smoothstep(0.5, 0.74, n) * smoothstep(0.015, 0.16, d.y);
          vec3 cl = mix(vec3(1.0, 0.64, 0.47), vec3(0.97, 0.84, 0.8), smoothstep(0.08, 0.55, d.y));
          cl = mix(cl, vec3(1.0, 0.8, 0.52), pow(sd, 3.0) * 0.7);
          c = mix(c, cl, cov * 0.78);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyMat);
    this.sky.scale.setScalar(8000);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    // warm veil toward the sun, drawn over everything
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(),
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        transparent: true,
      })
    );
    this.glow.renderOrder = 50;
    this.scene.add(this.glow);

    // trees (shared by every hole)
    this.treeMat = new THREE.MeshLambertMaterial({
      map: this.leafTex,
      alphaTest: 0.38,
      vertexColors: true,
      emissive: 0x070d03,
      side: THREE.DoubleSide,
    });
    this.treeMat.onBeforeCompile = (sh) => {
      // keep the smooth canopy normal on both faces of a card
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;'
      );
    };
    this.treeGeo = {
      oak: [buildOak(11), buildOak(29)],
      euc: [buildEuc(5), buildEuc(17)],
      palm: [buildPalm(3), buildPalm(8)],
    };

    // ball
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0, emissive: 0x222222 })
    );
    this.ball.castShadow = true;
    this.scene.add(this.ball);

    // tracer ribbon
    this.trailMax = 420;
    this.trailPts = [];
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.trailMax * 2 * 3), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.trailMax * 2 * 4), 4));
    const ti = [];
    for (let i = 0; i < this.trailMax - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    tg.setIndex(ti);
    this.trail = new THREE.Mesh(
      tg,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      })
    );
    this.trail.frustumCulled = false;
    this.trail.renderOrder = 20;
    this.scene.add(this.trail);

    // dotted guide (caddie line) and landing marker
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3));
    gg.setDrawRange(0, 0);
    this.guide = new THREE.Points(
      gg,
      new THREE.PointsMaterial({
        color: 0xe9ff3a,
        size: 5,
        sizeAttenuation: false,
        map: this.dotTex,
        alphaTest: 0.5,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
        fog: false,
        toneMapped: false,
      })
    );
    this.guide.frustumCulled = false;
    this.guide.renderOrder = 30;
    this.scene.add(this.guide);

    this.marker = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe9ff3a,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      fog: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    this.marker.add(ring);
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 5),
      new THREE.MeshBasicMaterial({ color: 0xe9ff3a, transparent: true, opacity: 0.55, depthTest: false, fog: false, toneMapped: false, side: THREE.DoubleSide })
    );
    beam.position.y = 2.5;
    this.markerBeam = beam;
    this.marker.add(beam);
    this.marker.renderOrder = 31;
    ring.renderOrder = 31;
    beam.renderOrder = 31;
    this.marker.visible = false;
    this.scene.add(this.marker);

    this.holeGroup = null;
    this.focus = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this.v2 = new THREE.Vector3();
  }

  // ----- hole -----

  loadHole(hole) {
    if (this.holeGroup) this.disposeHole();
    this.hole = hole;
    const def = hole.def;
    const g = (this.holeGroup = new THREE.Group());
    this.scene.add(g);
    const B = hole.bounds;
    const W = B.x1 - B.x0;
    const L = B.z1 - B.z0;

    // sun
    const az = (def.sunAz * Math.PI) / 180;
    const el = (def.sunEl * Math.PI) / 180;
    this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();

    // decorative trees outside the playable area
    const rnd = makeRng(def.seed * 13 + 1);
    const outer = [];
    const outerTree = (x, z, sp) => {
      const s = sp === 'palm' ? 0.8 + rnd() * 0.6 : 0.85 + rnd() * 0.5;
      const spc = hole.spec[sp];
      outer.push({ x, z, y: 0, sp, s, rot: rnd() * 6.28, tint: rnd(), h: spc.h * s, cy: spc.cy * s, r: spc.r * s, rv: spc.rv * s, tr: spc.tr * s });
    };
    for (let i = 0; i < 190; i++) {
      const side = Math.floor(rnd() * 4);
      const off = 4 + Math.pow(rnd(), 1.6) * 190;
      let x;
      let z;
      if (side === 0) {
        x = B.x0 - off;
        z = lerp(B.z0 - 120, B.z1 + 120, rnd());
      } else if (side === 1) {
        x = B.x1 + off;
        z = lerp(B.z0 - 120, B.z1 + 120, rnd());
      } else if (side === 2) {
        z = B.z0 - off;
        x = lerp(B.x0 - 120, B.x1 + 120, rnd());
      } else {
        z = B.z1 + off;
        x = lerp(B.x0 - 120, B.x1 + 120, rnd());
      }
      const pick = rnd();
      outerTree(x, z, pick < 0.3 ? 'palm' : pick < 0.62 ? 'euc' : 'oak');
    }
    // far rows of palms, the way the city looks from the course
    for (let i = 0; i < 50; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 330 + rnd() * 700;
      outerTree(Math.cos(a) * d, -def.len / 2 + Math.sin(a) * d, rnd() < 0.75 ? 'palm' : 'euc');
    }
    const allTrees = hole.trees.concat(outer);

    // baked tree shadows
    const shadeTex = this.bakeTreeShadows(hole, allTrees);

    // terrain
    const sdfTex = new THREE.DataTexture(hole.sdf, hole.tw, hole.th, THREE.RGBAFormat, THREE.UnsignedByteType);
    sdfTex.magFilter = sdfTex.minFilter = THREE.LinearFilter;
    sdfTex.needsUpdate = true;
    const nx = hole.nx;
    const nz = hole.nz;
    const pos = new Float32Array(nx * nz * 3);
    const nrm = new Float32Array(nx * nz * 3);
    const H = hole.heights;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const o = (j * nx + i) * 3;
        pos[o] = B.x0 + i * hole.cell;
        pos[o + 1] = H[j * nx + i];
        pos[o + 2] = B.z0 + j * hole.cell;
        const hl = H[j * nx + Math.max(i - 1, 0)];
        const hr = H[j * nx + Math.min(i + 1, nx - 1)];
        const hd = H[Math.max(j - 1, 0) * nx + i];
        const hu = H[Math.min(j + 1, nz - 1) * nx + i];
        const gx = (hr - hl) / (2 * hole.cell);
        const gz = (hu - hd) / (2 * hole.cell);
        const inv = 1 / Math.hypot(gx, 1, gz);
        nrm[o] = -gx * inv;
        nrm[o + 1] = inv;
        nrm[o + 2] = -gz * inv;
      }
    }
    const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    let k = 0;
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i;
        const b = a + 1;
        const c = a + nx;
        const d = c + 1;
        idx[k++] = a;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = d;
      }
    }
    const tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tgeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    tgeo.setIndex(new THREE.BufferAttribute(idx, 1));
    tgeo.computeBoundingSphere();
    const tmat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
    const tu = {
      uSdf: { value: sdfTex },
      uShade: { value: shadeTex },
      uNoise: { value: this.noiseTex },
      uB: { value: new THREE.Vector4(B.x0, B.z0, 1 / W, 1 / L) },
      uStripe: { value: new THREE.Vector2(0.6, 0.8) },
    };
    tmat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, tu);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + TERRAIN_PARS)
        .replace('#include <map_fragment>', TERRAIN_COLOR)
        .replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= tShade;\nreflectedLight.directSpecular *= tShade;'
        );
    };
    const terrain = new THREE.Mesh(tgeo, tmat);
    terrain.receiveShadow = true;
    g.add(terrain);
    this.terrainDisposables = [tgeo, tmat, sdfTex, shadeTex];

    // surrounding land out to the haze
    const shape = new THREE.Shape();
    const R = 9000;
    shape.moveTo(-R, -R);
    shape.lineTo(R, -R);
    shape.lineTo(R, R);
    shape.lineTo(-R, R);
    shape.closePath();
    const holePath = new THREE.Path();
    holePath.moveTo(B.x0, -B.z0);
    holePath.lineTo(B.x0, -B.z1);
    holePath.lineTo(B.x1, -B.z1);
    holePath.lineTo(B.x1, -B.z0);
    holePath.closePath();
    shape.holes.push(holePath);
    const land = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: 0x5a6a34 }));
    land.rotation.x = -Math.PI / 2;
    land.position.y = -0.02;
    g.add(land);

    // water
    if (hole.hasWater) {
      let x0 = 1e9;
      let x1 = -1e9;
      let z0 = 1e9;
      let z1 = -1e9;
      for (const w of def.water) {
        const m = Math.max(w.rx, w.rz) + 14;
        x0 = Math.min(x0, w.x - m);
        x1 = Math.max(x1, w.x + m);
        z0 = Math.min(z0, w.z - m);
        z1 = Math.max(z1, w.z + m);
      }
      x0 = Math.max(x0, B.x0 + 1);
      x1 = Math.min(x1, B.x1 - 1);
      z0 = Math.max(z0, B.z0 + 1);
      z1 = Math.min(z1, B.z1 - 1);
      const wgeo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      wgeo.rotateX(-Math.PI / 2);
      this.waterUniforms = {
        uSunDir: { value: this.sunDir },
        uNoise: { value: this.noiseTex },
        uTime: { value: 0 },
        uFogC: { value: new THREE.Vector3(0.86, 0.68, 0.58) },
        uFogD: { value: FOG_DENSITY },
      };
      const wmat = new THREE.ShaderMaterial({
        uniforms: this.waterUniforms,
        vertexShader: /* glsl */ `
          varying vec3 vW;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vW = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          ${SKY_GLSL}
          uniform sampler2D uNoise;
          uniform float uTime;
          uniform vec3 uFogC;
          uniform float uFogD;
          varying vec3 vW;
          void main() {
            vec3 V = normalize(cameraPosition - vW);
            vec2 uv = vW.xz;
            vec3 n1 = texture2D(uNoise, uv * 0.05 + uTime * vec2(0.014, 0.009)).rgb;
            vec3 n2 = texture2D(uNoise, uv * 0.13 - uTime * vec2(0.011, 0.017)).gbr;
            vec3 n3 = texture2D(uNoise, uv * 0.41 + uTime * vec2(0.02, -0.013)).brg;
            float dist = length(cameraPosition - vW);
            float calm = 1.0 / (1.0 + dist * 0.012);
            vec2 gr = ((n1.xy + n2.xy - 1.0) * 0.07 + (n3.xy - 0.5) * 0.035) * (0.35 + 0.65 * calm);
            vec3 N = normalize(vec3(gr.x, 1.0, gr.y));
            vec3 R = reflect(-V, N);
            R.y = abs(R.y);
            vec3 sky = skyColor(R);
            float fres = 0.03 + 0.97 * pow(1.0 - max(dot(V, N), 0.0), 5.0);
            vec3 deep = vec3(0.07, 0.15, 0.2);
            vec3 c = mix(deep, sky, clamp(fres * 1.1 + 0.1, 0.0, 1.0));
            float sp = pow(max(dot(R, uSunDir), 0.0), 420.0);
            c += vec3(1.0, 0.86, 0.6) * sp * 1.6;
            float f = 1.0 - exp(-uFogD * uFogD * dist * dist);
            c = mix(c, uFogC, f);
            gl_FragColor = vec4(c, 1.0);
          }`,
      });
      const water = new THREE.Mesh(wgeo, wmat);
      water.position.set((x0 + x1) / 2, hole.waterLevel, (z0 + z1) / 2);
      g.add(water);
    } else {
      this.waterUniforms = null;
    }

    // trees
    const by = { oak: [[], []], euc: [[], []], palm: [[], []] };
    allTrees.forEach((t, i) => by[t.sp][i % 2].push(t));
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s3 = new THREE.Vector3();
    const p3 = new THREE.Vector3();
    const col = new THREE.Color();
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (const sp in by) {
      for (let v = 0; v < 2; v++) {
        const list = by[sp][v];
        if (!list.length) continue;
        const im = new THREE.InstancedMesh(this.treeGeo[sp][v], this.treeMat, list.length);
        list.forEach((t, i) => {
          q.setFromAxisAngle(yAxis, t.rot);
          p3.set(t.x, t.y, t.z);
          s3.set(t.s, t.s, t.s);
          m4.compose(p3, q, s3);
          im.setMatrixAt(i, m4);
          const b = 0.82 + t.tint * 0.36;
          col.setRGB(b * (0.95 + t.tint * 0.12), b, b * (1.02 - t.tint * 0.2));
          im.setColorAt(i, col);
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        g.add(im);
      }
    }

    this.buildSkyline(g, def, rnd);
    this.buildMountains(g, def);

    // flag and cup
    const pin = hole.pin;
    this.flag = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.3, 6), new THREE.MeshStandardMaterial({ color: 0xf5eeda, roughness: 0.5 }));
    pole.position.y = 1.15;
    pole.castShadow = true;
    this.flag.add(pole);
    const fgeo = new THREE.PlaneGeometry(0.62, 0.4, 8, 2);
    fgeo.translate(0.31, 0, 0);
    this.flagBase = fgeo.attributes.position.array.slice();
    this.flagCloth = new THREE.Mesh(fgeo, new THREE.MeshStandardMaterial({ color: 0xd9261c, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x3a0704 }));
    this.flagCloth.position.y = 2.08;
    this.flagCloth.castShadow = true;
    // wind.dir is the heading the wind blows toward; the cloth streams that way
    this.flagCloth.rotation.y = Math.PI / 2 - (def.wind.dir * Math.PI) / 180;
    this.flag.add(this.flagCloth);
    this.flag.position.set(pin.x, pin.y, pin.z);
    g.add(this.flag);

    const cup = new THREE.Mesh(
      new THREE.CircleGeometry(CUP_R, 24),
      new THREE.MeshBasicMaterial({ color: 0x0c0d0a, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    );
    cup.rotation.x = -Math.PI / 2;
    cup.position.set(pin.x, pin.y + 0.004, pin.z);
    g.add(cup);
    const lipRing = new THREE.Mesh(
      new THREE.RingGeometry(CUP_R, CUP_R + 0.008, 24),
      new THREE.MeshBasicMaterial({ color: 0xe8e4d8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    );
    lipRing.rotation.x = -Math.PI / 2;
    lipRing.position.copy(cup.position);
    g.add(lipRing);

    // tee markers
    const tmk = new THREE.MeshStandardMaterial({ color: 0xdfff00, roughness: 0.4, emissive: 0x2a3300 });
    for (const sx of [-1.9, 1.9]) {
      const mk = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), tmk);
      mk.position.set(sx, hole.heightAt(sx, 0.5) + 0.07, 0.5);
      mk.castShadow = true;
      g.add(mk);
    }
  }

  bakeTreeShadows(hole, trees) {
    const B = hole.bounds;
    const res = 0.5;
    const c = document.createElement('canvas');
    c.width = Math.ceil((B.x1 - B.x0) / res);
    c.height = Math.ceil((B.z1 - B.z0) / res);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    const sx = -this.sunDir.x;
    const sz = -this.sunDir.z;
    const sl = Math.hypot(sx, sz) || 1;
    const dx = sx / sl;
    const dz = sz / sl;
    const cot = sl / Math.max(this.sunDir.y, 0.05);
    const ang = Math.atan2(dz, dx);
    const rnd = makeRng(hole.def.seed + 99);
    const px = (x) => (x - B.x0) / res;
    const pz = (z) => (z - B.z0) / res;
    const blob = (x, z, major, minor, a, alpha) => {
      g.save();
      g.translate(px(x), pz(z));
      g.rotate(a);
      g.scale(major / res, minor / res);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      gr.addColorStop(0, `rgba(0,0,0,${alpha})`);
      gr.addColorStop(0.62, `rgba(0,0,0,${alpha * 0.92})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, 1, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    const reach = 26 * cot + 20;
    for (const t of trees) {
      if (t.x < B.x0 - reach || t.x > B.x1 + reach || t.z < B.z0 - reach || t.z > B.z1 + reach) continue;
      const hgt = t.cy - t.y;
      const cx = t.x + dx * hgt * cot;
      const cz = t.z + dz * hgt * cot;
      // trunk
      g.strokeStyle = 'rgba(0,0,0,0.8)';
      g.lineWidth = Math.max((t.tr * 2.6) / res, 1.1);
      g.beginPath();
      g.moveTo(px(t.x), pz(t.z));
      g.lineTo(px(cx), pz(cz));
      g.stroke();
      if (t.sp === 'palm') {
        blob(cx, cz, t.r * 0.9 + t.rv * cot * 0.25, t.r * 0.55, ang, 0.85);
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2 + rnd();
          const ox = Math.cos(a) * t.r * 0.9;
          const oz = Math.sin(a) * t.r * 0.9;
          blob(cx + ox + dx * Math.abs(oz) * 0.3, cz + oz, t.r * 0.95, t.r * 0.2, a, 0.8);
        }
      } else {
        const major = Math.hypot(t.r, t.rv * cot) * 0.62;
        for (let k = 0; k < 7; k++) {
          const a = rnd() * Math.PI * 2;
          const rr = rnd() * 0.55;
          const ox = Math.cos(a) * t.r * rr + dx * (rnd() - 0.5) * t.rv * cot * 0.9;
          const oz = Math.sin(a) * t.r * rr + dz * (rnd() - 0.5) * t.rv * cot * 0.9;
          blob(cx + ox, cz + oz, major * (0.55 + rnd() * 0.3), t.r * (0.45 + rnd() * 0.25), ang, 0.9);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.flipY = false;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  buildSkyline(g, def, rnd) {
    const az = (def.skylineAz * Math.PI) / 180;
    const D = 2700;
    const cx = Math.sin(az) * D;
    const cz = -def.len / 2 - Math.cos(az) * D;
    const tx = Math.cos(az);
    const tz = Math.sin(az);
    const boxes = [];
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    for (let i = 0; i < 46; i++) {
      const u = gauss() * 430;
      const d = (rnd() - 0.5) * 420;
      const core = Math.exp(-(u * u) / (230 * 230));
      const h = 40 + 230 * core * (0.4 + 0.6 * rnd()) + rnd() * 25;
      const w = 30 + rnd() * 30;
      const dp = 30 + rnd() * 26;
      const x = cx + tx * u + Math.sin(az) * d;
      const z = cz + tz * u - Math.cos(az) * d;
      const shade = 0.75 + rnd() * 0.4;
      boxes.push({ x, z, w, d: dp, h, shade });
      if (rnd() < 0.4) boxes.push({ x, z, w: w * 0.55, d: dp * 0.55, h: h * 1.14, shade: shade * 1.05 });
      if (h > 200 && rnd() < 0.6) boxes.push({ x, z, w: 3, d: 3, h: h * 1.3, shade: 0.6 });
    }
    // the low city around downtown
    for (let i = 0; i < 260; i++) {
      const a = az + (rnd() - 0.5) * 2.2;
      const dist = 900 + rnd() * 2200;
      const x = Math.sin(a) * dist;
      const z = -def.len / 2 - Math.cos(a) * dist;
      boxes.push({ x, z, w: 22 + rnd() * 50, d: 22 + rnd() * 50, h: 7 + rnd() * rnd() * 34, shade: 0.8 + rnd() * 0.5 });
    }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), boxes.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -az + 0.2);
    const col = new THREE.Color();
    boxes.forEach((b, i) => {
      m4.compose(new THREE.Vector3(b.x, b.h / 2 - 2, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
      im.setMatrixAt(i, m4);
      col.setRGB(0.3 * b.shade, 0.34 * b.shade, 0.45 * b.shade);
      im.setColorAt(i, col);
    });
    im.instanceMatrix.needsUpdate = true;
    im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    g.add(im);
  }

  buildMountains(g, def) {
    const N = makeNoise(def.seed + 500);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, side: THREE.DoubleSide });
    const layer = (radius, maxH, top, baseCol, seedOff) => {
      const n = 220;
      const pos = [];
      const colr = [];
      const idx = [];
      const ct = new THREE.Color().setRGB(top[0], top[1], top[2], THREE.SRGBColorSpace);
      const cb = new THREE.Color().setRGB(baseCol[0], baseCol[1], baseCol[2], THREE.SRGBColorSpace);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const ridge = N.fbm(Math.cos(a) * 2.2 + seedOff, Math.sin(a) * 2.2 + seedOff * 0.7, 5);
        const dir = 0.45 + 0.55 * Math.max(0, Math.cos(a - Math.PI / 2 - 0.2)); // taller to the north
        const h = maxH * (0.15 + 1.25 * Math.max(ridge - 0.28, 0)) * dir;
        const x = Math.cos(a) * radius;
        const z = -Math.sin(a) * radius;
        pos.push(x, -30, z, x, h, z);
        colr.push(cb.r, cb.g, cb.b, ct.r, ct.g, ct.b);
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, mat);
      m.frustumCulled = false;
      m.renderOrder = -5;
      g.add(m);
    };
    layer(7200, 1500, [0.62, 0.5, 0.66], [0.84, 0.67, 0.6], 3.3);
    layer(5600, 900, [0.5, 0.4, 0.57], [0.83, 0.66, 0.59], 9.1);
  }

  disposeHole() {
    const g = this.holeGroup;
    this.scene.remove(g);
    g.traverse((o) => {
      if (o.geometry && !Object.values(this.treeGeo).some((arr) => arr.includes(o.geometry))) o.geometry.dispose();
      if (o.material && o.material !== this.treeMat) {
        if (o.material.dispose) o.material.dispose();
      }
      if (o.isInstancedMesh) o.dispose();
    });
    for (const d of this.terrainDisposables || []) d.dispose();
    this.holeGroup = null;
  }

  // ----- per-frame -----

  update(dt, camera, focus) {
    this.time += dt;
    this.skyUniforms.uTime.value = this.time;
    if (this.waterUniforms) this.waterUniforms.uTime.value = this.time;
    this.sky.position.copy(camera.position);
    this.glow.position.copy(camera.position).addScaledVector(this.sunDir, 3000);
    this.glow.scale.setScalar(5200);
    // real-time shadows only around the action
    this.focus.copy(focus);
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.sunDir, 45);

    // flag cloth
    if (this.flagCloth) {
      const arr = this.flagCloth.geometry.attributes.position.array;
      const base = this.flagBase;
      const wind = this.hole ? this.hole.def.wind.mph : 5;
      const sp = 4 + wind * 0.5;
      for (let i = 0; i < arr.length; i += 3) {
        const x = base[i];
        arr[i + 2] = Math.sin(x * 9 - this.time * sp) * 0.07 * (x / 0.62) + Math.sin(x * 4 - this.time * sp * 0.6 + base[i + 1] * 3) * 0.03 * (x / 0.62);
        arr[i + 1] = base[i + 1] - x * 0.12 * (1 - Math.min(wind / 12, 1) * 0.6);
      }
      this.flagCloth.geometry.attributes.position.needsUpdate = true;
      this.flagCloth.geometry.computeVertexNormals();
      // keep the flag readable from the tee
      const d = camera.position.distanceTo(this.flag.position);
      this.flag.scale.setScalar(clamp(d / 70, 1, 3.2));
    }

    // ball stays visible at range
    const bd = camera.position.distanceTo(this.ball.position);
    const fovScale = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.renderer.domElement.clientHeight;
    const need = 2.3 * bd * fovScale;
    this.ball.scale.setScalar(Math.max(1, need / BALL_R));

    if (this.marker.visible) {
      const md = camera.position.distanceTo(this.marker.position);
      this.marker.scale.setScalar(clamp(md / 22, 1, 12));
      this.markerBeam.lookAt(camera.position.x, this.markerBeam.getWorldPosition(this.v).y, camera.position.z);
    }
    this.updateTrail(camera);
  }

  setBall(x, y, z) {
    this.ball.position.set(x, y, z);
  }

  // ----- tracer -----

  trailReset() {
    this.trailPts.length = 0;
    this.trail.geometry.setDrawRange(0, 0);
  }

  trailPush(x, y, z) {
    const pts = this.trailPts;
    const n = pts.length;
    if (n >= 3) {
      const dx = x - pts[n - 3];
      const dy = y - pts[n - 2];
      const dz = z - pts[n - 1];
      if (dx * dx + dy * dy + dz * dz < 0.25) return;
    }
    if (n / 3 >= this.trailMax) pts.splice(0, 3);
    pts.push(x, y, z);
  }

  updateTrail(camera) {
    const pts = this.trailPts;
    const n = pts.length / 3;
    if (n < 2) {
      this.trail.geometry.setDrawRange(0, 0);
      return;
    }
    const pos = this.trail.geometry.attributes.position.array;
    const col = this.trail.geometry.attributes.color.array;
    const p = this.v;
    const t = this.v2;
    const side = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const fovScale = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.renderer.domElement.clientHeight;
    for (let i = 0; i < n; i++) {
      p.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
      const a = Math.max(i - 1, 0);
      const b = Math.min(i + 1, n - 1);
      t.set(pts[b * 3] - pts[a * 3], pts[b * 3 + 1] - pts[a * 3 + 1], pts[b * 3 + 2] - pts[a * 3 + 2]);
      toCam.copy(camera.position).sub(p);
      const dist = toCam.length();
      side.crossVectors(t, toCam).normalize();
      const w = Math.max(dist * fovScale * 1.6, 0.012);
      pos[i * 6] = p.x - side.x * w;
      pos[i * 6 + 1] = p.y - side.y * w;
      pos[i * 6 + 2] = p.z - side.z * w;
      pos[i * 6 + 3] = p.x + side.x * w;
      pos[i * 6 + 4] = p.y + side.y * w;
      pos[i * 6 + 5] = p.z + side.z * w;
      const alpha = Math.pow(i / (n - 1), 1.5) * 0.85;
      for (let k = 0; k < 2; k++) {
        col[i * 8 + k * 4] = 1;
        col[i * 8 + k * 4 + 1] = 1;
        col[i * 8 + k * 4 + 2] = 0.92;
        col[i * 8 + k * 4 + 3] = alpha;
      }
    }
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.trail.geometry.attributes.color.needsUpdate = true;
    this.trail.geometry.setDrawRange(0, (n - 1) * 6);
  }

  // ----- caddie guide -----

  setGuide(pts, count, lift = 0.05) {
    const arr = this.guide.geometry.attributes.position.array;
    const n = Math.min(count, 600);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = pts[i * 3];
      arr[i * 3 + 1] = pts[i * 3 + 1] + lift;
      arr[i * 3 + 2] = pts[i * 3 + 2];
    }
    this.guide.geometry.attributes.position.needsUpdate = true;
    this.guide.geometry.setDrawRange(0, n);
    this.guide.visible = n > 0;
  }

  setMarker(p) {
    if (!p) {
      this.marker.visible = false;
      return;
    }
    this.marker.visible = true;
    this.marker.position.set(p.x, p.y + 0.05, p.z);
  }
}

const TERRAIN_PARS = /* glsl */ `
varying vec3 vWPos;
uniform sampler2D uSdf;
uniform sampler2D uShade;
uniform sampler2D uNoise;
uniform vec4 uB;
uniform vec2 uStripe;
`;

const TERRAIN_COLOR = /* glsl */ `
vec2 suv = (vWPos.xz - uB.xy) * uB.zw;
vec4 sd = texture2D(uSdf, suv);
float dF = (sd.r - 0.5) * 16.0;
float dG = (sd.g - 0.5) * 16.0;
float dS = (sd.b - 0.5) * 16.0;
float dWt = (sd.a - 0.5) * 16.0;
float nL = texture2D(uNoise, vWPos.xz * 0.006).r;
float nM = texture2D(uNoise, vWPos.xz * 0.045).g;
float nF = texture2D(uNoise, vWPos.xz * 0.37).b;
float nD = texture2D(uNoise, vWPos.xz * 2.3).a;
// rough: mottled, a little sun-dried in places
vec3 rough = mix(vec3(0.07, 0.14, 0.03), vec3(0.155, 0.215, 0.048), nL);
rough = mix(rough, vec3(0.3, 0.26, 0.1), smoothstep(0.5, 0.95, nM * 0.55 + nL * 0.55) * 0.5);
rough *= (0.7 + 0.6 * nF) * (0.82 + 0.36 * nD);
// fairway: two-tone mowing stripes
float st = smoothstep(-0.25, 0.25, sin(dot(vWPos.xz, uStripe) * 0.4833));
vec3 fair = mix(vec3(0.125, 0.265, 0.048), vec3(0.2, 0.36, 0.07), st);
fair *= (0.9 + 0.2 * nF) * (0.9 + 0.2 * nD) * (0.94 + 0.12 * nL);
// green: tight cut, finer stripes
float st2 = smoothstep(-0.3, 0.3, sin(dot(vWPos.xz, vec2(uStripe.y, -uStripe.x)) * 1.2566));
vec3 grn = mix(vec3(0.2, 0.4, 0.09), vec3(0.265, 0.48, 0.115), st2);
grn *= 0.95 + 0.1 * nD;
vec3 sand = vec3(0.74, 0.63, 0.44) * (0.86 + 0.24 * nF) * (0.94 + 0.12 * nD);
float aa = 0.1 + fwidth(dF) * 0.9;
vec3 tcol = rough;
tcol = mix(tcol, mix(rough, fair, 0.5), smoothstep(2.4 + aa, 2.4 - aa, dF));
tcol = mix(tcol, fair, smoothstep(aa, -aa, dF));
tcol = mix(tcol, mix(fair, grn, 0.45), smoothstep(1.6 + aa, 1.6 - aa, dG));
tcol = mix(tcol, grn, smoothstep(aa, -aa, dG));
float lip = smoothstep(1.0, 0.0, dS) * step(0.0, dS);
tcol *= 1.0 - 0.45 * lip;
float inSand = smoothstep(aa, -aa, dS);
tcol = mix(tcol, sand * (0.78 + 0.22 * smoothstep(0.0, -1.6, dS)), inSand);
tcol = mix(tcol, vec3(0.1, 0.085, 0.05), smoothstep(1.6, -0.6, dWt) * 0.85);
// blade-scale grain close to the camera
float nearK = 1.0 - smoothstep(2.0, 38.0, length(vViewPosition));
float nB = texture2D(uNoise, vWPos.xz * 7.3).r;
float nB2 = texture2D(uNoise, vWPos.xz * vec2(19.0, 5.0)).g;
tcol *= 1.0 + ((nB - 0.5) * 0.34 + (nB2 - 0.5) * 0.2) * nearK * (1.0 - inSand * 0.6);
diffuseColor.rgb = tcol;
float tShade = texture2D(uShade, suv).r;
tShade = smoothstep(0.18, 0.82, tShade + (nF - 0.5) * 0.5 * (1.0 - tShade) + (nD - 0.5) * 0.25 * (1.0 - tShade));
`;
