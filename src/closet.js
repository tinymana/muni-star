// Everything a golfer can put on, the pages you pick it from, and the button that picks it for you.
import { SKINS, HAIRCOL, EYES, FABRIC, browOf } from './human.js';
import { DIALS, dial, setDial, rollFace } from './wear.js';

export const PAINTS = [...FABRIC, '#e8732c', '#24a0a8', '#7a3fa0', '#e0407c', '#2e7fc2', '#3f8f3a', '#f07a5a', '#8a6a42'];
export const DYES = [...HAIRCOL, '#efe2c0', '#d9568f', '#3f7fc0', '#4a9a4c', '#7a4fb0'];
const DENIM = ['#3d5478', '#5d7699', '#22304a', '#8fa3b8', '#17181b', '#d9d4c6'];
export const HATS = [['none', 'None'], ['cap', 'Cap'], ['capB', 'Backwards'], ['visor', 'Visor'], ['bucket', 'Bucket'], ['straw', 'Straw'], ['flat', 'Flat cap'], ['beanie', 'Beanie'], ['headband', 'Headband'], ['hard', 'Hard hat']];
export const HAIRS = {
  male: [['short', 'Short'], ['curly', 'Curly'], ['pixie', 'Side part'], ['back', 'Slicked back'], ['mullet', 'Mullet'], ['long', 'Long'], ['tail', 'Ponytail'], ['bun', 'Bun'], ['afro', 'Afro'], ['bald', 'Bald']],
  female: [['tail', 'Ponytail'], ['bob', 'Bob'], ['swept', 'Side bob'], ['long', 'Long'], ['braid', 'Braid'], ['bun', 'Bun'], ['puff', 'Puff'], ['afro', 'Afro'], ['pixie', 'Pixie'], ['short', 'Short'], ['curly', 'Curls'], ['bald', 'Shaved']],
};
export const PATTERNS = [['solid', 'Solid'], ['stripes', 'Stripes'], ['hoops', 'Rugby'], ['pin', 'Pinstripe'], ['block', 'Block'], ['fade', 'Fade'], ['plaid', 'Plaid'], ['argyle', 'Argyle'], ['vest', 'Sweater vest'], ['floral', 'Hawaiian'], ['ducks', 'Ducks'], ['flames', 'Flames'], ['camo', 'Camo'], ['tiedye', 'Tie-dye']];
const ARCHES = [[0, 'Natural'], [1, 'Arched'], [2, 'Straight'], [4, 'Soft'], [6, 'Feathered'], [3, 'Thin'], [7, 'Heavy'], [5, 'Bushy']];
const WHISKERS = [['0', 'Clean'], ['s', 'Stubble'], ['f', 'Full'], ['m', 'Mustache'], ['b', 'Big beard']];
const whisk = (L) => (L.bigBeard ? 'b' : L.stache ? 'm' : L.beard > 0.6 ? 'f' : L.beard ? 's' : '0');
const grow = (v) => ({ beard: v === 's' ? 0.35 : v === 'f' || v === 'b' ? 1 : 0, stache: v === 'm' ? 1 : 0, bigBeard: v === 'b' ? 1 : 0 });
const WORDS = { noseW: 'Nose width', noseL: 'Nose length', noseH: 'Bridge', noseT: 'Nose tip', jaw: 'Jaw', chin: 'Chin', bones: 'Cheekbones', full: 'Cheeks', eyeS: 'Eye size', eyeG: 'Eye spacing', eyeT: 'Eye tilt', lids: 'Eyelids', browY: 'Brow height', browD: 'Brow depth', mouthW: 'Mouth', lips: 'Lips', ears: 'Ears', headL: 'Face length', skew: 'Crooked' };

const any = (a, r = Math.random) => a[Math.floor(r() * a.length)], val = (a, r) => { const v = any(a, r); return Array.isArray(v) ? v[0] : v; };
// somebody you have never seen before, dressed by somebody who cannot see
export function rollLook(sex = Math.random() < 0.5 ? 'male' : 'female', r = Math.random) {
  const p = (k) => r() < k, cloth = () => any(PAINTS, r), man = sex === 'male', bottom = any(man ? ['pants', 'pants', 'jeans', 'shorts', 'shorts', 'cargo', 'skirt'] : ['pants', 'jeans', 'shorts', 'skirt', 'skirt', 'cargo'], r), top = any(['polo', 'polo', 'polo', 'tee', 'tee', 'hoodie'], r), age = p(0.55) ? 0 : p(0.6) ? 0.45 : 0.95;
  const o = {
    sex, fx: rollFace(r), brows: undefined, face: Math.floor(r() * 4), age, skin: any(SKINS, r), eyes: any(EYES, r), build: Math.round((r() * 2 - 1) * 10) / 10, height: Math.round((0.93 + r() * 0.14) * 100) / 100, muscle: p(0.25) ? Math.round(r() * 7) / 10 : 0, freckles: p(0.25) ? 1 : 0, sun: p(0.3) ? Math.round(r() * 10) / 10 : 0,
    hair: val(HAIRS[sex], r), hairColor: p(0.12) ? any(DYES.slice(8), r) : age > 0.6 ? any(HAIRCOL.slice(5), r) : any(HAIRCOL.slice(0, 6), r), hat: p(0.2) ? 'none' : val(HATS.slice(1), r), hatColor: cloth(), hat2: cloth(),
    shirt: cloth(), shirt2: cloth(), pattern: p(0.35) ? 'solid' : val(PATTERNS.slice(1), r), top, out: top === 'hoodie' || p(0.45) ? 1 : 0, back: '', num: null,
    bottom, bottomColor: bottom === 'jeans' ? any(DENIM, r) : cloth(), bottomPat: bottom !== 'jeans' && p(0.2) ? any(['plaid', 'camo', 'floral'], r) : null, bottomColor2: cloth(), socks: Math.floor(r() * 4), sockColor: cloth(), sockStripe: p(0.5) ? cloth() : null,
    kicks: any(['golf', 'golf', 'sneaker', 'sneaker', 'slides', 'boots'], r), shoes: cloth(), shades: p(0.25) ? 1 + Math.floor(r() * 3) : 0, specs: 0, ...grow(man && p(0.55) ? val(WHISKERS.slice(1), r) : '0'),
  };
  if (!o.shades && p(0.15)) o.specs = 1;
  return o;
}

// The pages. h and opt are the menu's own, L is the look being changed and upd hears about each change.
export function pages(h, opt, L, upd, { born = true, redraw = () => {}, name = '' } = {}) {
  const slide = (label, v, min, max, step, set) => h('div', { class: 'opt' }, h('span', {}, label), h('input', { type: 'range', min, max, step, value: v, 'aria-label': label, oninput: (e) => set(+e.target.value) }));
  const fxi = (k) => DIALS.indexOf(k), knob = (k) => slide(WORDS[k], dial(L.fx, fxi(k)), -1, 1, 0.08, (v) => upd({ fx: setDial(L.fx, fxi(k), v) }));
  const P = {};
  if (born) P.Body = () => [
    opt('Skin', SKINS, L.skin, (v) => upd({ skin: v }), 'c'), slide('Build', L.build, -1, 1, 0.1, (v) => upd({ build: v })), slide('Muscle', L.muscle || 0, 0, 1, 0.1, (v) => upd({ muscle: v })), slide('Belly', Math.max(0, dial(L.fx, fxi('belly'))), 0, 1, 0.08, (v) => upd({ fx: setDial(L.fx, fxi('belly'), v) })), slide('Height', L.height, 0.93, 1.07, 0.01, (v) => upd({ height: v })),
  ];
  if (born) P.Face = () => [
    h('button', { class: 'btn wide', style: 'margin-top:12px', onclick: () => { upd({ fx: rollFace(), face: Math.floor(Math.random() * 4), brows: undefined }); redraw(); } }, 'Roll a new face'),
    opt('Age', [[0, 'Young'], [0.45, 'Seasoned'], [0.95, 'Veteran']], L.age, (v) => upd({ age: v })), opt('Eyes', EYES, L.eyes, (v) => upd({ eyes: v }), 'c'), opt('Eyebrows', ARCHES, browOf(L), (v) => upd({ brows: v })), opt('Skin', [['0', 'Clear'], ['f', 'Freckles'], ['s', 'Sunburned'], ['b', 'Both']], (L.freckles ? (L.sun ? 'b' : 'f') : L.sun ? 's' : '0'), (v) => upd({ freckles: v === 'f' || v === 'b' ? 1 : 0, sun: v === 's' || v === 'b' ? 0.9 : 0 })),
    h('details', { class: 'fine' }, h('summary', {}, 'Shape it yourself'), Object.keys(WORDS).map(knob)),
  ];
  P.Hair = () => [opt('Style', HAIRS[L.sex], L.hair, (v) => upd({ hair: v })), opt('Color', DYES, L.hairColor, (v) => upd({ hairColor: v }), 'c'), L.sex === 'male' && opt('Whiskers', WHISKERS, whisk(L), (v) => upd(grow(v))), opt('Glasses', [['0', 'None'], ['1', 'Aviators'], ['2', 'Wraps'], ['3', 'Big ones'], ['s', 'Readers']], L.specs ? 's' : String(L.shades || 0), (v) => upd({ specs: v === 's' ? 1 : 0, shades: v === 's' ? 0 : +v }))];
  P.Hat = () => [opt('Hat', HATS, L.hat, (v) => upd({ hat: v, hatLogo: null })), opt('Color', PAINTS, L.hatColor, (v) => upd({ hatColor: v }), 'c'), opt('Band or pom', PAINTS, L.hat2, (v) => upd({ hat2: v }), 'c')];
  P.Shirt = () => [opt('Shirt', [['polo', 'Polo'], ['tee', 'T-shirt'], ['hoodie', 'Hoodie']], L.top || 'polo', (v) => upd({ top: v })), opt('Worn', [[0, 'Tucked in'], [1, 'Untucked']], L.out ? 1 : 0, (v) => upd({ out: v })), opt('Color', PAINTS, L.shirt, (v) => upd({ shirt: v }), 'c'), opt('Pattern', PATTERNS, L.pattern, (v) => upd({ pattern: v })), opt('Second color', PAINTS, L.shirt2, (v) => upd({ shirt2: v }), 'c')];
  P.Back = () => [
    h('div', { class: 'opt' }, h('span', {}, 'Name'), h('input', { type: 'text', maxlength: 12, 'aria-label': 'Name on the back', placeholder: (typeof name === 'function' ? name() : name).split(' ').pop(), value: L.back || '', oninput: (e) => upd({ back: e.target.value.trim() }) })),
    h('div', { class: 'opt' }, h('span', {}, 'Number'), h('input', { type: 'text', inputmode: 'numeric', maxlength: 2, 'aria-label': 'Number on the back', value: L.num ?? '', oninput: (e) => { const v = (e.target.value = e.target.value.replace(/\D/g, '')); upd({ num: v === '' ? null : v }); } })),
  ];
  P.Legs = () => [opt('Bottoms', [['pants', 'Pants'], ['jeans', 'Jeans'], ['shorts', 'Shorts'], ['cargo', 'Cargo shorts'], ['skirt', L.sex === 'male' ? 'Kilt' : 'Skirt']], L.bottom, (v) => { upd({ bottom: v, ...(v === 'jeans' ? { bottomColor: DENIM[0], bottomPat: null } : v === 'skirt' && L.sex === 'male' ? { bottomPat: 'plaid', bottomColor: '#7b2338', bottomColor2: '#1d4634' } : {}) }); redraw(); }), opt('Color', L.bottom === 'jeans' ? DENIM : PAINTS, L.bottomColor, (v) => upd({ bottomColor: v }), 'c'), L.bottom !== 'jeans' && opt('Pattern', [['0', 'Solid'], ['plaid', 'Plaid'], ['camo', 'Camo'], ['floral', 'Hawaiian'], ['argyle', 'Argyle'], ['flames', 'Flames']], L.bottomPat || '0', (v) => upd({ bottomPat: v === '0' ? null : v })), L.bottom !== 'jeans' && opt('Second color', PAINTS, L.bottomColor2, (v) => upd({ bottomColor2: v }), 'c')];
  P.Shoes = () => [opt('Shoes', [['golf', 'Golf shoes'], ['sneaker', 'Sneakers'], ['slides', 'Slides'], ['boots', 'Cowboy boots']], L.kicks || 'golf', (v) => upd({ kicks: v })), opt('Color', PAINTS, L.shoes, (v) => upd({ shoes: v }), 'c'), opt('Socks', [[0, 'None'], [1, 'Ankle'], [2, 'Crew'], [3, 'Knee-high']], L.socks || 0, (v) => upd({ socks: v })), opt('Sock color', PAINTS, L.sockColor, (v) => upd({ sockColor: v }), 'c'), opt('Sock stripes', [['0', 'Plain'], ['1', 'Striped']], L.sockStripe ? '1' : '0', (v) => upd({ sockStripe: v === '1' ? L.shirt : null }))];
  return P;
}
