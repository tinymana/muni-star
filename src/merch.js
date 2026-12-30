// Shop floor: what every course sells, what it does for you, and the badges on the front of it.
import * as THREE from 'three';

const INK = '#17181b', CREAM = '#f4efe2';
// one crest per course, drawn on a 200 by 200 card with nothing behind it
const ART = {
  // the duck you were told not to feed
  mulligan(x) {
    x.fillStyle = '#f5c518';
    x.beginPath();
    x.ellipse(92, 128, 62, 40, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(132, 74, 33, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(30, 130);
    x.quadraticCurveTo(12, 92, 22, 82);
    x.quadraticCurveTo(44, 100, 66, 104);
    x.fill();
    x.fillStyle = '#ee6c1f';
    x.beginPath();
    x.ellipse(170, 82, 21, 9, 0.12, 0, 7);
    x.fill();
    x.fillStyle = INK;
    x.beginPath();
    x.arc(140, 66, 6, 0, 7);
    x.fill();
    x.strokeStyle = '#d79f0c';
    x.lineWidth = 7;
    x.beginPath();
    x.arc(84, 118, 26, 0.3, 2.5);
    x.stroke();
  },
  // a saguaro in front of the sun
  coyote(x) {
    x.fillStyle = '#ee6c1f';
    x.beginPath();
    x.arc(100, 92, 74, 0, 7);
    x.fill();
    x.strokeStyle = '#124a33';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.lineWidth = 30;
    x.beginPath();
    x.moveTo(100, 180);
    x.lineTo(100, 46);
    x.stroke();
    x.lineWidth = 20;
    x.beginPath();
    x.moveTo(100, 128);
    x.lineTo(56, 128);
    x.lineTo(56, 84);
    x.moveTo(100, 108);
    x.lineTo(144, 108);
    x.lineTo(144, 66);
    x.stroke();
  },
  // the light at the end of the ninth
  harbor(x) {
    x.fillStyle = '#ffd84a';
    x.beginPath();
    x.moveTo(100, 52);
    x.lineTo(4, 18);
    x.lineTo(4, 78);
    x.moveTo(100, 52);
    x.lineTo(196, 18);
    x.lineTo(196, 78);
    x.fill();
    x.fillStyle = CREAM;
    x.beginPath();
    x.moveTo(80, 70);
    x.lineTo(120, 70);
    x.lineTo(134, 182);
    x.lineTo(66, 182);
    x.fill();
    x.fillStyle = '#c8322b';
    for (const [a, b] of [[88, 112], [138, 162]]) {
      const w = (y) => 20 + ((y - 70) / 112) * 14;
      x.beginPath();
      x.moveTo(100 - w(a), a);
      x.lineTo(100 + w(a), a);
      x.lineTo(100 + w(b), b);
      x.lineTo(100 - w(b), b);
      x.fill();
    }
    x.fillRect(78, 34, 44, 34);
    x.fillStyle = '#ffd84a';
    x.fillRect(87, 41, 26, 22);
    x.fillStyle = '#c8322b';
    x.beginPath();
    x.moveTo(72, 34);
    x.lineTo(100, 10);
    x.lineTo(128, 34);
    x.fill();
  },
  // a pick and a club, crossed
  quarry(x) {
    x.lineCap = 'round';
    x.strokeStyle = '#c08a4a';
    x.lineWidth = 15;
    x.beginPath();
    x.moveTo(42, 172);
    x.lineTo(136, 52);
    x.stroke();
    x.strokeStyle = '#dfe3e6';
    x.lineWidth = 19;
    x.beginPath();
    x.moveTo(82, 28);
    x.quadraticCurveTo(142, 38, 172, 104);
    x.stroke();
    x.strokeStyle = '#ee6c1f';
    x.lineWidth = 11;
    x.beginPath();
    x.moveTo(62, 42);
    x.lineTo(154, 160);
    x.stroke();
    x.fillStyle = '#ee6c1f';
    x.beginPath();
    x.moveTo(146, 146);
    x.quadraticCurveTo(190, 142, 186, 170);
    x.quadraticCurveTo(164, 186, 142, 172);
    x.fill();
  },
  // somebody lives in the water hazard
  lagoon(x) {
    x.fillStyle = '#4fae3c';
    x.beginPath();
    x.moveTo(10, 118);
    x.quadraticCurveTo(20, 78, 56, 82);
    x.quadraticCurveTo(66, 58, 88, 80);
    x.lineTo(176, 92);
    x.quadraticCurveTo(200, 100, 190, 118);
    x.fill();
    x.fillStyle = CREAM;
    for (let i = 0; i < 6; i++) {
      x.beginPath();
      x.moveTo(92 + i * 15, 117);
      x.lineTo(99 + i * 15, 134);
      x.lineTo(106 + i * 15, 117);
      x.fill();
    }
    x.fillStyle = INK;
    x.beginPath();
    x.arc(66, 82, 8, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(178, 98, 4.5, 0, 7);
    x.fill();
    x.strokeStyle = '#38b6d8';
    x.lineWidth = 13;
    x.lineCap = 'round';
    for (const y of [150, 176]) {
      x.beginPath();
      x.moveTo(16, y);
      for (let i = 0; i < 4; i++) x.quadraticCurveTo(37 + i * 42, y + (i % 2 ? 16 : -16), 58 + i * 42, y);
      x.stroke();
    }
  },
  // one small putt
  moon(x) {
    x.fillStyle = '#e9e4d2';
    x.beginPath();
    x.arc(96, 104, 78, 0, 7);
    x.fill();
    x.fillStyle = '#c4bda6';
    for (const [a, b, r] of [[62, 82, 17], [118, 142, 22], [70, 142, 11], [142, 96, 9], [98, 104, 8]]) {
      x.beginPath();
      x.arc(a, b, r, 0, 7);
      x.fill();
    }
    x.strokeStyle = '#3a3f57';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(108, 60);
    x.lineTo(108, 2);
    x.stroke();
    x.fillStyle = '#7b5cff';
    x.beginPath();
    x.moveTo(108, 2);
    x.lineTo(172, 20);
    x.lineTo(108, 40);
    x.fill();
  },
};

// name, look and purpose. Hats and shirts are more use at home; a ball works everywhere
export const MERCH = {
  mulligan: { town: 'Mulligan Muni', hat: { name: 'Duck cap', hat: 'cap', hatColor: '#1d4634' }, shirt: { name: 'Muni member polo', shirt: '#1d4634', shirt2: '#f5c518', pattern: 'stripes' }, ball: { name: 'The Mulligan', text: 'One do-over a round. Not in tournaments or with friends.', body: '#f5d63a', mark: '#1d4634' }, champ: { name: 'Muni champion polo', shirt: '#17181b', shirt2: '#e2b13c', pattern: 'block' } },
  coyote: { town: 'Coyote Wash', hat: { name: 'Sundown bucket', hat: 'bucket', hatColor: '#c7b28d' }, shirt: { name: 'Dry Wash polo', shirt: '#e4b678', shirt2: '#c2542a', pattern: 'block' }, ball: { name: 'Cactus Skin', text: 'Rough takes a third less out of it.', body: '#ff8a3c', mark: '#124a33' }, champ: { name: 'Desert champion polo', shirt: '#c2542a', shirt2: '#e2b13c', pattern: 'stripes' } },
  harbor: { town: 'Fog Harbor', hat: { name: 'Lighthouse cap', hat: 'cap', hatColor: '#25365c' }, shirt: { name: 'Deckhand polo', shirt: '#f4efe2', shirt2: '#25365c', pattern: 'stripes' }, ball: { name: 'Lighthouse', text: 'The wind gets a quarter less of it.', body: '#f4f6f8', mark: '#c8322b' }, champ: { name: 'Harbor champion polo', shirt: '#25365c', shirt2: '#e2b13c', pattern: 'pin' } },
  quarry: { town: 'The Old Quarry', hat: { name: 'Blast crew cap', hat: 'cap', hatColor: '#2a2c30' }, shirt: { name: 'Hard hat polo', shirt: '#5a5f66', shirt2: '#ee6c1f', pattern: 'block' }, ball: { name: 'Dynamite', text: 'Flies 3% farther.', body: '#d8392c', mark: '#f4efe2' }, champ: { name: 'Quarry champion polo', shirt: '#2a2c30', shirt2: '#e2b13c', pattern: 'camo' } },
  lagoon: { town: 'Lost Ball Lagoon', hat: { name: 'Gator bucket', hat: 'bucket', hatColor: '#f4efe2' }, shirt: { name: 'Swamp thing polo', shirt: '#6b7c4f', shirt2: '#2f4a34', pattern: 'camo' }, ball: { name: 'The Bobber', text: 'Your first splash each round costs no stroke.', body: '#ff5fa8', mark: '#f4efe2' }, champ: { name: 'Lagoon champion polo', shirt: '#0f6f6a', shirt2: '#e2b13c', pattern: 'stripes' } },
  moon: { town: 'Tranquility Muni', hat: { name: 'Mission cap', hat: 'cap', hatColor: '#3a3f57' }, shirt: { name: 'Flight crew polo', shirt: '#f4efe2', shirt2: '#7b5cff', pattern: 'pin' }, ball: { name: 'Moon Rock', text: 'Glows. You always see where it finished.', body: '#d9d4c4', mark: '#7b5cff', glow: '#5a48c8' }, champ: { name: 'First on the moon polo', shirt: '#3a3f57', shirt2: '#e2b13c', pattern: 'block' } },
};
export const KINDS = ['hat', 'shirt', 'ball', 'champ'];
const BASE = { hat: 60, shirt: 90, ball: 120, champ: 0 };
export const merchPrice = (kind, k) => Math.round((BASE[kind] * k) / 5) * 5;
export const HOME_PAY = 0.25; // what a hat or a shirt adds at its own course
export const perk = (id, kind) => (kind === 'hat' ? `Rounds at ${MERCH[id].town} pay 25% more.` : kind === 'ball' ? MERCH[id].ball.text : `Beating the locals at ${MERCH[id].town} pays 25% more.`);

// a golfer as dressed: their own clothes, with anything from the shop over the top
export function dressed(look, wear, crew) {
  if (!look || !wear) return look;
  const o = { ...look }, H = wear.hat && MERCH[wear.hat], s = wear.shirt && String(wear.shirt).split(':'), T = s && MERCH[s[0]];
  if (H) {
    const { name, ...q } = H.hat;
    Object.assign(o, q, { hatLogo: wear.hat });
  }
  if (T) {
    const { name, ...q } = T[s[1] || 'shirt'];
    Object.assign(o, q, { shirtLogo: s[0] });
  }
  if (wear.shirt === 'crew' && crew) Object.assign(o, { shirt: crew.c1, shirt2: crew.c2, pattern: 'block', shirtLogo: null });
  return o;
}

// ---------- badges ----------
const tex = {};
export function crest(id) {
  if (tex[id]) return tex[id];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.scale(1.28, 1.28);
  if (ART[id]) ART[id](x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.image_ = c;
  return (tex[id] = t);
}
export const crestUrl = (id) => crest(id).image_.toDataURL();

const balls = {};
export function ballSkin(id) {
  if (balls[id]) return balls[id];
  const b = MERCH[id].ball, c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = b.body;
  x.fillRect(0, 0, 512, 256);
  x.fillStyle = b.mark;
  x.fillRect(0, 122, 512, 12); // the line you aim with
  for (const u of [128, 384]) {
    x.fillStyle = b.body;
    x.fillRect(u - 50, 116, 100, 24);
    x.drawImage(crest(id).image_, u - 42, 86, 84, 84);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return (balls[id] = { map: t, glow: b.glow || null });
}
export function paintBall(mat, id, night) {
  const s = id && MERCH[id] ? ballSkin(id) : null, gold = id === 'gold';
  mat.map = s ? s.map : null;
  mat.color.set(s ? '#ffffff' : gold ? '#ffb928' : '#f6f5f0');
  mat.metalness = gold ? 0.9 : 0;
  mat.roughness = gold ? 0.24 : 0.32;
  mat.emissive.set(s && s.glow ? s.glow : '#1c1b18');
  mat.emissiveIntensity = s && s.glow ? 0.9 : 1;
  mat.emissiveMap = null;
  if (night) {
    // night balls light up from the inside, in their own paint
    mat.emissiveMap = s ? s.map : null;
    mat.emissive.set(s ? '#ffffff' : gold ? '#ffab14' : '#d8ff2e');
    mat.emissiveIntensity = s ? 1.5 : 1.7;
  }
  mat.needsUpdate = true;
}

// ---------- clubs that look like what you paid for ----------
const GEAR_PAINT = {
  driver: [{ '#0e1013': '#4d5257', '#dfff00': '#9a9c98', '#b9bec4': '#8d9196' }, { '#0e1013': '#0f4a2c' }, { '#dfff00': '#e2b13c', '#b9bec4': '#e2b13c' }],
  irons: [{ '#6d7278': '#5b5650', '#c4c9ce': '#8e887d' }, {}, { '#6d7278': '#1b1d21', '#c4c9ce': '#c8803f' }],
  wedges: [{ '#6d7278': '#7a4526', '#c4c9ce': '#a06a42' }, {}, { '#6d7278': '#121417', '#c4c9ce': '#3d4249' }],
  putter: [{ '#30343a': '#85888b', '#e8e8e4': '#c4beab', '#dfff00': '#a79f84' }, {}, { '#30343a': '#b98a2e', '#e8e8e4': '#f4ead0', '#dfff00': '#7b2338' }],
};
const PART = { driver: 'driver', wood: 'driver', iron: 'irons', wedge: 'wedges', putter: 'putter' };
export function clubGeo(world, model, tier) {
  const K = world.gear || (world.gear = {}), k = model + tier;
  return K[k] || (K[k] = finish(world, model, tier));
}
function finish(world, model, tier) {
  const g = world.props[model], paint = GEAR_PAINT[PART[model]][tier] || {}, swap = Object.entries(paint).map(([a, b]) => [a, b].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
  if (!swap.length) return g;
  const n = g.clone(), c = n.attributes.col.array;
  for (let i = 0; i < c.length; i += 4) for (const [a, b] of swap) if (Math.abs(c[i] - a[0]) + Math.abs(c[i + 1] - a[1]) + Math.abs(c[i + 2] - a[2]) < 5) {
    [c[i], c[i + 1], c[i + 2]] = b;
    break;
  }
  return n;
}
