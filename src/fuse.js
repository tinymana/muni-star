// Many pieces of geometry into one. Everything in has a position, a normal and a uv, or gets one.
import * as THREE from 'three';

export function mergeGeometries(L) {
  const P = [], N = [], U = [], I = [];
  let n = 0;
  for (const g of L) {
    const p = g.attributes.position, m = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(m.getX(i), m.getY(i), m.getZ(i));
      U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + n);
    else for (let i = 0; i < p.count; i++) I.push(i + n);
    n += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  out.setIndex(I);
  return out;
}
