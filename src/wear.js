// What makes one golfer not look like the next: the shape of a face, glasses, what is printed on their back,
// and the heads that did not come with the body.
import * as THREE from 'three';

// ---------- faces ----------
// one letter for each dial, a (all the way down) to y (all the way up), m in the middle
export const DIALS = ['noseW', 'noseL', 'noseH', 'noseT', 'jaw', 'chin', 'bones', 'full', 'eyeS', 'eyeG', 'eyeT', 'lids', 'browY', 'browD', 'mouthW', 'lips', 'ears', 'headL', 'skew', 'belly'];
// how far each one can go before it stops looking like a person
const REACH = { noseW: 1, noseL: 1.1, noseH: 1.1, noseT: 1, jaw: 0.9, chin: 1.1, bones: 1, full: 1, eyeS: 0.7, eyeG: 0.8, eyeT: 0.9, lids: 0.8, browY: 0.9, browD: 1, mouthW: 1, lips: 1, ears: 1.2, headL: 0.8, skew: 1, belly: 1 };
export const dial = (fx, i) => (fx && fx[i] ? (fx.charCodeAt(i) - 109) / 12 : 0);
export const setDial = (fx, i, v) => {
  const s = (fx || 'm'.repeat(DIALS.length)).padEnd(DIALS.length, 'm').split('');
  s[i] = String.fromCharCode(109 + Math.round(Math.max(-1, Math.min(1, v)) * 12));
  return s.join('');
};
export function shapeOf(fx) {
  const o = {};
  if (fx) DIALS.forEach((k, i) => (o[k] = dial(fx, i) * REACH[k]));
  if (o.belly < 0) o.belly = 0;
  return o;
}
export const hash = (s) => {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
};
// everybody is a bit of everything, and two or three things that people remember them by
export function rollFace(r = Math.random, k = 1) {
  const g = () => (r() + r() + r() - 1.5) * 0.62 * k;
  const v = DIALS.map((n) => (n === 'belly' ? 0 : g()));
  const big = 2 + Math.floor(r() * 2);
  for (let i = 0; i < big; i++) v[Math.floor(r() * (DIALS.length - 2))] = (0.55 + r() * 0.45) * (r() < 0.5 ? -1 : 1) * k;
  if (r() < 0.22) v[DIALS.length - 1] = 0.3 + r() * 0.7;
  return v.reduce((s, x, i) => setDial(s, i, x), '');
}

// ---------- the back of a shirt ----------
const prints = {};
export function backPrint(name, num, ink) {
  const key = `${name}|${num}|${ink}`;
  if (prints[key]) return prints[key];
  const c = document.createElement('canvas'), W = 512, H = 512;
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const t = (name || '').toUpperCase().slice(0, 12);
  if (t) {
    // the letters sit on an arch, like a team shirt
    let size = 92;
    const font = () => (g.font = `italic 800 ${size}px Kanit, "Arial Black", sans-serif`);
    font();
    while (g.measureText(t).width + t.length * 5 > 470) { size -= 4; font(); }
    const w = [...t].map((ch) => g.measureText(ch).width + 5), sum = w.reduce((a, b) => a + b, 0), R = 760;
    let x = -sum / 2;
    [...t].forEach((ch, i) => {
      const a = (x + w[i] / 2) / R;
      g.save();
      g.translate(W / 2 + Math.sin(a) * R, 118 + R - Math.cos(a) * R);
      g.rotate(a);
      g.fillText(ch, 0, 0);
      g.restore();
      x += w[i];
    });
  }
  if (num !== '' && num != null) {
    g.font = 'italic 800 330px Kanit, "Arial Black", sans-serif';
    g.fillText(String(num), W / 2 - 12, t ? 425 : 380);
  }
  const x = new THREE.CanvasTexture(c);
  x.colorSpace = THREE.SRGBColorSpace;
  x.anisotropy = 4;
  const keys = Object.keys(prints);
  if (keys.length > 14) { prints[keys[0]].dispose(); delete prints[keys[0]]; }
  return (prints[key] = x);
}
// whichever of black and cream can be read on this cloth
export const inkOn = (c) => {
  const k = new THREE.Color(c).getHSL({});
  return k.l > 0.52 ? '#17181b' : '#f8f1dc';
};

// ---------- glasses ----------
const std = (o) => new THREE.MeshStandardMaterial(o);
export const SHADES = { 1: { n: 'Aviators', lens: '#20262c', rim: '#c9a24a', shape: 'drop' }, 2: { n: 'Wraps', lens: '#d4512a', rim: '#17181b', shape: 'wrap' }, 3: { n: 'Big ones', lens: '#3a1f33', rim: '#17181b', shape: 'big' } };
function lensShape(kind) {
  const s = new THREE.Shape(), P = { drop: [[-0.021, 0.013], [0.021, 0.012], [0.027, -0.004], [0.014, -0.028], [-0.008, -0.027], [-0.021, -0.010]], wrap: [[-0.024, 0.010], [0.030, 0.013], [0.034, 0.002], [0.020, -0.013], [-0.012, -0.014], [-0.024, -0.004]], big: [[-0.024, 0.018], [0.024, 0.019], [0.030, 0.002], [0.020, -0.023], [-0.014, -0.023], [-0.025, -0.004]], round: [[-0.019, 0.013], [0.017, 0.014], [0.022, 0.000], [0.016, -0.016], [-0.013, -0.017], [-0.020, -0.004]] }[kind];
  s.setFromPoints(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.6).getPoints(40).map((p) => new THREE.Vector2(p.x, p.y)));
  return s;
}
// e: middle of the left eye as [x, y, z of the front], from the head joint
export function glasses(kind, e, ear) {
  const g = new THREE.Group(), clear = kind === 'specs', T = clear ? { lens: '#dfeaf2', rim: '#2a2320', shape: 'round' } : SHADES[kind] || SHADES[1], sh = lensShape(T.shape);
  const lens = std({ color: T.lens, metalness: clear ? 0 : 0.75, roughness: 0.06, transparent: true, opacity: clear ? 0.09 : 0.93, side: THREE.DoubleSide, envMapIntensity: 1.6 }), rim = std({ color: T.rim, metalness: T.shape === 'drop' ? 0.9 : 0.1, roughness: 0.3 });
  const wrap = (x) => -x * x * 5.2; // the frame curves round the face
  const z0 = e[2] + (T.shape === 'wrap' ? 0.012 : 0.015), r = T.shape === 'drop' ? 0.0009 : 0.0017;
  for (const s of [1, -1]) {
    const geo = new THREE.ShapeGeometry(sh, 20), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + e[0];
      p.setXYZ(i, x * s, p.getY(i) + e[1] + 0.001, z0 + wrap(x));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, lens);
    m.renderOrder = 4;
    const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sh.getPoints(40).slice(0, -1).map((q) => new THREE.Vector3((q.x + e[0]) * s, q.y + e[1] + 0.001, z0 + wrap(q.x + e[0]))), true), 60, r, 6, true), rim);
    const out = e[0] + (T.shape === 'wrap' ? 0.031 : 0.025), arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[out, 0.008, z0 + wrap(out)], [out + 0.008, 0.008, z0 + wrap(out) - 0.012], [ear[0] + 0.003, 0.006, ear[2] + 0.02], [ear[0] + 0.002, 0.004, ear[2] - 0.004], [ear[0] - 0.002, -0.014, ear[2] - 0.018]].map((q) => new THREE.Vector3(q[0] * s, q[1] + e[1], q[2]))), 24, r * 1.25, 6), rim);
    ring.castShadow = arm.castShadow = m.castShadow = true;
    g.add(m, ring, arm);
  }
  const bx = e[0] - 0.020, br = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-bx, -bx * 0.4, bx * 0.4, bx].map((x, i) => new THREE.Vector3(x, e[1] + (i % 3 ? 0.0085 : 0.006), z0 + wrap(x) + 0.001))), 10, r * 1.2, 6), rim);
  g.add(br);
  if (T.shape === 'drop') {
    const b2 = br.clone();
    b2.position.y = 0.006;
    g.add(b2);
  }
  return g;
}

// ---------- heads that did not come with the body ----------
export const HEADS = { duck: 'The duck', alien: 'Not from here' };
const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, seg = 32) => {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.castShadow = o.receiveShadow = true;
  return o;
};
// c: middle of the head from the head joint, neck: where the collar is
export function oddHead(kind, c, neck, skin) {
  const g = new THREE.Group();
  if (kind === 'duck') {
    // the mascot suit somebody's cousin wore to the grand opening
    const fuzz = std({ color: '#f4c21d', roughness: 0.95 }), beak = std({ color: '#ef7a1a', roughness: 0.55 }), white = std({ color: '#fbfaf4', roughness: 0.35 }), black = std({ color: '#14110f', roughness: 0.12 });
    fuzz.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vF; float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); } float fn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(mix(fh(i), fh(i+vec3(1,0,0)), f.x), mix(fh(i+vec3(0,1,0)), fh(i+vec3(1,1,0)), f.x), f.y), mix(mix(fh(i+vec3(0,0,1)), fh(i+vec3(1,0,1)), f.x), mix(fh(i+vec3(0,1,1)), fh(i+vec3(1,1,1)), f.x), f.y), f.z); }')
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat ff = fn(vF * 260.0) * 0.6 + fn(vF * 90.0) * 0.4; diffuseColor.rgb *= 0.74 + 0.5 * ff;');
    };
    const [x, y, z] = c;
    g.add(ball(0.178, fuzz, x, y + 0.035, z, 1, 1.02, 1.0, 44), ball(0.115, fuzz, x, neck + 0.045, z - 0.01, 1.05, 0.62, 1.0));
    for (const s of [1, -1]) {
      g.add(ball(0.048, white, s * 0.066, y + 0.088, z + 0.138, 0.95, 1.22, 0.55), ball(0.021, black, s * 0.058, y + 0.088, z + 0.166, 1, 1.3, 0.45), ball(0.0065, white, s * 0.052, y + 0.103, z + 0.176));
    }
    const top = ball(0.1, beak, 0, y + 0.012, z + 0.185, 1.05, 0.2, 1.05), low = ball(0.085, beak, 0, y - 0.022, z + 0.172, 0.95, 0.17, 0.95);
    top.rotation.x = -0.14;
    low.rotation.x = 0.16;
    g.add(top, low, ball(0.006, black, 0.018, y + 0.034, z + 0.262, 1, 0.6, 1), ball(0.006, black, -0.018, y + 0.034, z + 0.262, 1, 0.6, 1));
    for (const [a, l] of [[-0.5, 0.075], [0, 0.1], [0.5, 0.075]]) {
      const f = ball(l * 0.5, fuzz, Math.sin(a) * 0.045, y + 0.205 + l * 0.32, z - 0.01, 0.34, 1, 0.34, 16);
      f.rotation.z = -a;
      g.add(f);
    }
    return g;
  }
  // somebody who took a wrong turn at Tranquility Muni and liked the course
  const hide = std({ color: skin, roughness: 0.42 }), eye = std({ color: '#060708', roughness: 0.04, metalness: 0.25, envMapIntensity: 1.5 }), line = std({ color: new THREE.Color(skin).multiplyScalar(0.35), roughness: 0.8 });
  const geo = new THREE.SphereGeometry(0.135, 56, 44), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) / 0.135, y = p.getY(i) / 0.135, z = p.getZ(i) / 0.135;
    const k = y > 0 ? 1.14 + 0.06 * y : 1.14 - 0.68 * Math.pow(-y, 1.15);
    x *= k;
    z *= k * (y > 0 ? 1.08 : 1);
    z += y < 0 ? 0.16 * y * y : 0;
    const d = Math.hypot((Math.abs(x) - 0.44) / 0.34, (y + 0.02 - (Math.abs(x) - 0.44) * 0.6) / 0.26);
    if (z > 0 && d < 1.3) z -= 0.09 * Math.pow(1 - d / 1.3, 0.8);
    if (z > 0) z -= 0.05 * Math.exp(-(((y + 0.52) / 0.05) ** 2)) * Math.exp(-((x / 0.2) ** 4));
    p.setXYZ(i, x * 0.135, y * 0.135 * 1.2, z * 0.135);
  }
  geo.computeVertexNormals();
  const skull = new THREE.Mesh(geo, hide);
  skull.position.set(c[0], c[1] + 0.045, c[2] + 0.005);
  skull.castShadow = skull.receiveShadow = true;
  g.add(skull);
  for (const s of [1, -1]) {
    const e = ball(0.046, eye, s * 0.062, c[1] + 0.044, c[2] + 0.125, 1.1, 0.74, 0.56);
    e.rotation.set(0, s * 0.42, s * 0.5);
    g.add(e, ball(0.003, line, s * 0.008, c[1] - 0.018, c[2] + 0.147));
  }
  g.add(ball(0.03, line, 0, c[1] - 0.043, c[2] + 0.128, 0.75, 0.045, 0.3));
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 0.17, 20), hide);
  nk.position.set(0, neck + 0.045, c[2] - 0.03);
  nk.castShadow = true;
  g.add(nk);
  return g;
}
