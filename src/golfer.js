// A golfer built from code: jointed body with two-bone arms and legs, driven by
// two numbers (hand angle and club angle) so the swing can follow the player's thumb.
// Local space: ball at the origin, target down -Z, golfer stands at -X facing +X.
// This is a stand-in until a rigged character model replaces it; everything outside
// this file only calls setClub() and pose().

import * as THREE from 'three';
import { clamp, lerp } from './util.js';

export const OUTFITS = [
  {
    id: 'green',
    skin: 0xc9906c,
    shirt: 0x2a6b50,
    pants: 0xc9b891,
    belt: 0x3b2a1b,
    hat: 'cap',
    hatColor: 0xefe6d0,
    hair: 0x2b1d14,
    shoes: 0xf2f0ea,
  },
  {
    id: 'coral',
    skin: 0x6d4429,
    shirt: 0xe7624f,
    pants: 0x20263a,
    belt: 0x20263a,
    hat: 'visor',
    hatColor: 0xffffff,
    hair: 0x17110e,
    shoes: 0xf2f0ea,
  },
];

export const PHI_TOP = 2.7; // hand angle at the top of a full backswing
export const THETA_TOP = 4.7; // club angle at the top
export const PHI_FIN = 2.9;
export const THETA_FIN = 5.0;
export const PUTT_ARC = 0.42;

const Y = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const m1 = new THREE.Matrix4();

function capsule(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat);
  m.castShadow = true;
  return m;
}

function placeLimb(mesh, a, b) {
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  v1.copy(b).sub(a).normalize();
  mesh.quaternion.setFromUnitVectors(Y, v1);
}

// Returns the elbow/knee position; moves `target` in if it is out of reach.
function twoBone(root, target, l1, l2, pole, out) {
  v1.copy(target).sub(root);
  let d = v1.length();
  const reach = l1 + l2 - 0.002;
  if (d > reach) {
    target.copy(root).addScaledVector(v1, reach / d);
    v1.copy(target).sub(root);
    d = reach;
  }
  v1.multiplyScalar(1 / Math.max(d, 1e-4));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  v2.copy(pole).addScaledVector(v1, -pole.dot(v1));
  if (v2.lengthSq() < 1e-6) v2.set(0, -1, 0);
  v2.normalize();
  return out.copy(root).addScaledVector(v1, a).addScaledVector(v2, h);
}

export class Golfer {
  constructor(outfit) {
    this.root = new THREE.Group();
    this.outfit = outfit;
    const std = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
    const M = {
      skin: std(outfit.skin, 0.65),
      shirt: std(outfit.shirt, 0.9),
      pants: std(outfit.pants, 0.9),
      belt: std(outfit.belt, 0.7),
      hat: std(outfit.hatColor, 0.8),
      hair: std(outfit.hair, 0.95),
      shoes: std(outfit.shoes, 0.6),
      glove: std(0xffffff, 0.7),
      grip: std(0x151515, 0.9),
      shaft: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.3, metalness: 0.9 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.25, metalness: 0.6 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.28, metalness: 0.95 }),
    };
    this.M = M;
    const add = (m) => {
      this.root.add(m);
      return m;
    };

    // torso (rotates with the shoulders)
    this.torso = add(new THREE.Group());
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.138, 0.5, 18), M.shirt);
    chest.scale.x = 0.66;
    chest.position.y = 0.25;
    chest.castShadow = true;
    this.torso.add(chest);
    const yoke = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.shirt);
    yoke.scale.set(0.115, 0.085, 0.235);
    yoke.position.y = 0.475;
    yoke.castShadow = true;
    this.torso.add(yoke);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.045, 12), M.shirt);
    collar.position.y = 0.55;
    this.torso.add(collar);

    this.pelvis = add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.pants));
    this.pelvis.scale.set(0.135, 0.13, 0.175);
    this.pelvis.castShadow = true;
    this.belt = add(new THREE.Mesh(new THREE.CylinderGeometry(0.139, 0.139, 0.035, 18), M.belt));
    this.belt.scale.x = 0.7;

    // limbs
    this.thigh = [capsule(0.076, 0.45, M.pants), capsule(0.076, 0.45, M.pants)].map(add);
    this.shin = [capsule(0.056, 0.45, M.pants), capsule(0.056, 0.45, M.pants)].map(add);
    this.foot = [0, 1].map(() => {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.17, 4, 8), M.shoes);
      f.castShadow = true;
      const g = new THREE.Group();
      f.rotation.z = Math.PI / 2;
      f.position.set(0.06, 0, 0);
      f.scale.set(1, 1, 1.05);
      g.add(f);
      return add(g);
    });
    this.sleeve = [capsule(0.054, 0.16, M.shirt), capsule(0.054, 0.16, M.shirt)].map(add);
    this.upper = [capsule(0.041, 0.3, M.skin), capsule(0.041, 0.3, M.skin)].map(add);
    this.fore = [capsule(0.036, 0.28, M.skin), capsule(0.036, 0.28, M.skin)].map(add);
    this.hand = [
      new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), M.glove),
      new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), M.skin),
    ].map(add);
    this.neck = add(capsule(0.045, 0.1, M.skin));

    // head (local +Z is the face)
    this.head = add(new THREE.Group());
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.103, 18, 14), M.skin);
    skull.scale.set(0.95, 1.12, 1);
    skull.castShadow = true;
    this.head.add(skull);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 14), M.hair);
    hair.scale.set(0.97, 1.1, 1);
    hair.position.set(0, 0.012, -0.022);
    this.head.add(hair);
    if (outfit.hat === 'cap') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.hat);
      dome.scale.set(0.98, 0.95, 1.04);
      dome.position.y = 0.035;
      dome.castShadow = true;
      this.head.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), M.hat);
      brim.scale.set(1, 1, 1.25);
      brim.position.set(0, 0.04, 0.085);
      brim.rotation.x = 0.12;
      brim.castShadow = true;
      this.head.add(brim);
    } else {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.109, 0.109, 0.04, 18, 1, true), M.hat);
      band.material.side = THREE.DoubleSide;
      band.position.y = 0.05;
      this.head.add(band);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), M.hat);
      brim.scale.set(1, 1, 1.3);
      brim.position.set(0, 0.04, 0.085);
      brim.rotation.x = 0.14;
      brim.castShadow = true;
      this.head.add(brim);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), M.hair);
      bun.position.set(0, 0.07, -0.12);
      bun.castShadow = true;
      this.head.add(bun);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), M.hair);
      top.position.y = 0.045;
      this.head.add(top);
    }

    // club
    this.club = add(new THREE.Group());
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0045, 1, 8), M.shaft);
    this.shaft.castShadow = true;
    this.club.add(this.shaft);
    this.gripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0105, 0.27, 8), M.grip);
    this.club.add(this.gripMesh);
    this.heads = {
      wood: new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M.wood),
      iron: new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.05, 0.02), M.steel),
      putter: new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.03), M.steel),
    };
    this.heads.wood.scale.set(0.058, 0.034, 0.05);
    for (const k in this.heads) {
      this.heads[k].castShadow = true;
      this.club.add(this.heads[k]);
    }

    // working vectors
    this.P = {};
    for (const k of ['hipC', 'up', 'fwd', 'lat', 'shC', 'shL', 'shT', 'H', 'cdir', 'hL', 'hT', 'eL', 'eT', 'hipL', 'hipT', 'ankL', 'ankT', 'kL', 'kT', 'pole', 'headC', 'look', 'tmp'])
      this.P[k] = new THREE.Vector3();
    this.setClub({ len: 1.12, head: 'wood' });
    this.pose(0, 0, 0);
  }

  setClub(club) {
    this.kind = club.head === 'putter' ? 'putt' : 'full';
    this.L = club.len;
    for (const k in this.heads) this.heads[k].visible = k === club.head;
    const hy = this.kind === 'putt' ? 0.75 : club.head === 'wood' ? 0.8 : 0.77;
    this.tilt0 = this.kind === 'putt' ? 0.62 : 0.56;
    const gx = -Math.sqrt(Math.max(this.L * this.L - hy * hy, 0.04));
    this.G0 = new THREE.Vector3(gx, hy, 0);
    this.a0 = new THREE.Vector3().copy(this.G0).multiplyScalar(-1).normalize(); // shaft direction at address
    const spineLen = 0.5;
    this.spineLen = spineLen;
    this.hipX = gx - 0.08 - Math.sin(this.tilt0) * spineLen;
    this.hipY = 0.955;
    this.feetX = this.hipX + 0.1;
    this.C0 = new THREE.Vector3(this.hipX + Math.sin(this.tilt0) * spineLen, this.hipY + Math.cos(this.tilt0) * spineLen, 0);
    this.R0 = this.G0.distanceTo(this.C0);
    this.u0 = new THREE.Vector3().copy(this.G0).sub(this.C0).normalize();
    this.shaft.scale.y = this.L + 0.1;
    this.shaft.position.set(0, -(this.L - 0.1) / 2, 0);
    // lay the club head flat behind the ball at address
    const beta = Math.asin(clamp(hy / this.L, 0, 1));
    const hd = this.heads[club.head];
    const toe = club.head === 'wood' ? 0.025 : club.head === 'iron' ? 0.03 : 0.0;
    const hh = club.head === 'wood' ? 0.03 : club.head === 'iron' ? 0.022 : 0.012;
    hd.rotation.set(0, 0, beta - Math.PI / 2);
    hd.position.set(
      Math.sin(beta) * toe + Math.cos(beta) * hh,
      -this.L - Math.cos(beta) * toe + Math.sin(beta) * hh,
      club.head === 'wood' ? 0.075 : 0.04
    );
  }

  // phi: hand angle (+ backswing, - follow-through). theta: club angle. look: 0 ball, 1 target.
  pose(phi, theta, look = 0) {
    const P = this.P;
    const full = this.kind === 'full';
    const bt = full ? clamp(phi / PHI_TOP, 0, 1.1) : 0;
    const ft = full ? clamp(-phi / PHI_FIN, 0, 1) : 0;
    const sTurn = full ? -1.57 * Math.pow(bt, 0.9) + 1.85 * ft : phi * -0.12;
    const hTurn = full ? -0.7 * bt + 1.5 * Math.pow(ft, 0.8) : 0;
    const tilt = this.tilt0 * (1 - 0.8 * ft);

    P.hipC.set(this.hipX + 0.06 * ft, this.hipY + 0.04 * ft, 0.03 * bt - 0.11 * ft);
    P.up.set(Math.sin(tilt), Math.cos(tilt), -0.12 * ft).normalize();
    // chest frame: fwd toward the ball, lat toward the trail shoulder
    const cs = Math.cos(sTurn);
    const sn = Math.sin(sTurn);
    v3.set(Math.cos(tilt), -Math.sin(tilt), 0); // unrotated forward
    P.fwd.copy(v3).multiplyScalar(cs).add(v1.set(0, 0, -sn));
    P.lat.set(0, 0, cs).addScaledVector(v3, sn);
    P.shC.copy(P.hipC).addScaledVector(P.up, this.spineLen);
    P.shL.copy(P.shC).addScaledVector(P.lat, -0.19);
    P.shT.copy(P.shC).addScaledVector(P.lat, 0.19);

    // torso
    m1.makeBasis(P.fwd, P.up, P.lat);
    this.torso.quaternion.setFromRotationMatrix(m1);
    this.torso.position.copy(P.hipC);
    this.pelvis.position.copy(P.hipC).y -= 0.02;
    this.pelvis.rotation.y = hTurn;
    this.belt.position.copy(P.hipC).y += 0.06;
    this.belt.rotation.y = hTurn;

    // hands travel a tilted circle around the upper chest
    const R = this.R0 * (1 - 0.15 * Math.min(bt, 1) - 0.1 * ft);
    P.H.copy(this.C0);
    P.H.x += 0.05 * ft;
    P.H.y += 0.05 * ft;
    P.H.z -= 0.12 * ft;
    P.H.addScaledVector(this.u0, Math.cos(phi) * R);
    P.H.z += Math.sin(phi) * R;
    // club direction swings in the plane of the shaft
    P.cdir.copy(this.a0).multiplyScalar(Math.cos(theta));
    P.cdir.z += Math.sin(theta);
    P.cdir.normalize();

    // arms
    P.hL.copy(P.H).addScaledVector(P.cdir, -0.03);
    P.hT.copy(P.H).addScaledVector(P.cdir, 0.07);
    P.pole.set(-0.25, -1, -0.35);
    twoBone(P.shL, P.hL, 0.3, 0.28, P.pole, P.eL);
    P.pole.set(-0.3, -1, 0.5);
    twoBone(P.shT, P.hT, 0.3, 0.28, P.pole, P.eT);
    const arms = [
      [P.shL, P.eL, P.hL],
      [P.shT, P.eT, P.hT],
    ];
    for (let i = 0; i < 2; i++) {
      const [s, e, h] = arms[i];
      placeLimb(this.upper[i], s, e);
      P.tmp.copy(s).lerp(e, 0.55);
      placeLimb(this.sleeve[i], s, P.tmp);
      placeLimb(this.fore[i], e, h);
      this.hand[i].position.copy(h);
    }

    // club
    q1.setFromUnitVectors(Y, P.tmp.copy(P.cdir).negate());
    this.club.quaternion.copy(q1);
    this.club.position.copy(P.H);

    // legs
    const ch = Math.cos(hTurn);
    const sh = Math.sin(hTurn);
    P.hipL.set(P.hipC.x - sh * 0.1, P.hipC.y - 0.04, P.hipC.z - ch * 0.1);
    P.hipT.set(P.hipC.x + sh * 0.1, P.hipC.y - 0.04, P.hipC.z + ch * 0.1);
    P.ankL.set(this.feetX, 0.09, -0.23);
    P.ankT.set(this.feetX + 0.05 * ft, 0.09 + 0.13 * ft, 0.23 - 0.1 * ft);
    P.pole.set(1, 0, -0.15);
    twoBone(P.hipL, P.ankL, 0.45, 0.45, P.pole, P.kL);
    P.pole.set(1 - 0.5 * ft, 0, 0.15 - 1.2 * ft);
    twoBone(P.hipT, P.ankT, 0.45, 0.45, P.pole, P.kT);
    placeLimb(this.thigh[0], P.hipL, P.kL);
    placeLimb(this.shin[0], P.kL, P.ankL);
    placeLimb(this.thigh[1], P.hipT, P.kT);
    placeLimb(this.shin[1], P.kT, P.ankT);
    this.foot[0].position.set(P.ankL.x, 0.05, P.ankL.z);
    this.foot[0].rotation.set(0, 0.35, 0);
    this.foot[1].position.set(P.ankT.x, 0.05 + 0.1 * ft, P.ankT.z);
    this.foot[1].rotation.set(0, -0.1 + 1.2 * ft, -1.1 * ft);

    // head stays quiet over the ball, then follows the shot
    v3.set(Math.sin(tilt), Math.cos(tilt), 0);
    P.headC.copy(P.hipC).addScaledVector(v3, this.spineLen + 0.21);
    P.headC.x += 0.03;
    P.tmp.copy(P.hipC).addScaledVector(v3, this.spineLen + 0.04);
    placeLimb(this.neck, P.tmp, P.headC);
    this.head.position.copy(P.headC);
    P.look.set(lerp(0.55, P.headC.x + 0.4, look), lerp(0, 1.5, look), lerp(0, -12, look));
    this.head.lookAt(this.root.localToWorld(P.tmp.copy(P.look)));
  }

  // club head position in world space
  headWorld(out) {
    out.copy(this.P.H).addScaledVector(this.P.cdir, this.L);
    return this.root.localToWorld(out);
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    for (const k in this.M) this.M[k].dispose();
  }
}
