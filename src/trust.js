// Other people's phones tell yours things. This is how much of it yours believes.
export const PLAIN = /^[#\w:. -]{0,28}$/;
// what a stranger's phone says about them is only believed as far as it makes sense
export const neat = (o, deep) => {
  const out = {};
  if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 60)) {
    const v = o[k];
    if (!/^\w{1,16}$/.test(k) || k === 'back' || k === '__proto__') continue; // nothing written on a shirt, either
    if (typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) < 100 : typeof v === 'string' ? PLAIN.test(v) : typeof v === 'boolean' || v === null) out[k] = v;
    else if (!deep && v && typeof v === 'object') out[k] = neat(v, true);
  }
  return out;
};
export const called = (n) => (typeof n === 'string' && /^[A-Za-z0-9 _.'-]{2,16}$/.test(n) ? n : 'Guest');
