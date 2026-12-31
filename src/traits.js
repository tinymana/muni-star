// What you are born with. One gift, one thing that helps, and one thing that will get you in trouble. Some are a lot rarer than others,
// and rare means different, not better. Three rolls and five numbers: you will not meet the same golfer twice.
export const RARITY = { c: ['Common', 0.6], u: ['Uncommon', 0.25], r: ['Rare', 0.13], l: ['Legend', 0.02] };
const wet = (n) => !!n.rain, dark = (n) => !!n.night, tee3 = (n) => n.tee && n.par === 3;

// form(now): added to every number. mod(M, now, club): the shot. cup(dist in metres, now): how big the hole is. add: numbers you are born with
export const SKILLS = [
  { id: 'stick', r: 'c', name: 'Big Stick', text: 'Driver goes 6% further than the numbers say.', mod: (M, n, k) => k.id === 'DR' && (M.power *= 1.06) },
  { id: 'sand', r: 'c', name: 'Sand Man', text: 'Bunkers play like fairway.', mod: (M) => (M.sand = 0) },
  { id: 'grinder', r: 'c', name: 'Weed Whacker', text: 'Rough costs you nothing.', mod: (M) => (M.rough = 0) },
  { id: 'wind', r: 'c', name: 'Wind Cheater', text: 'The wind only gets half of every shot.', mod: (M) => (M.wind *= 0.5) },
  { id: 'iron', r: 'c', name: 'Laser Irons', text: 'Irons forgive a third of a crooked flick.', mod: (M, n, k) => k.head === 'iron' && (M.dev *= 0.67) },
  { id: 'eagle', r: 'c', name: 'Eagle Eye', text: 'You always see where your ball finished.' },
  { id: 'hustle', r: 'c', name: 'Hustler', text: 'Skins and prize money pay 50% more.' },
  { id: 'mudder', r: 'c', name: 'Mudder', text: 'Bad weather is good news. Everything is up in the rain.', form: (n) => (wet(n) ? 10 : 0) },
  { id: 'scramble', r: 'c', name: 'Scrambler', text: 'Inside forty yards, nobody gets it closer.', mod: (M, n) => n.d < 37 && ((M.noise *= 0.5), (M.strike *= 0.4), (M.dev *= 0.6)) },
  { id: 'low', r: 'c', name: 'Low Rider', text: 'Your punch goes as far as a full swing.', mod: (M, n) => n.shape === 'punch' && (M.power *= 1.11) },
  { id: 'reader', r: 'u', name: 'Green Reader', text: 'You can see the line on every putt.' },
  { id: 'spin', r: 'u', name: 'Spin Doctor', text: 'Six mid-air spins a shot instead of three.' },
  { id: 'early', r: 'u', name: 'Early Bird', text: 'First tee time of the day, and everything is up.', form: (n) => (n.slot === 0 ? 8 : 0) },
  { id: 'owl', r: 'u', name: 'Night Owl', text: 'You see better once the sun goes down.', form: (n) => (dark(n) ? 10 : 0) },
  { id: 'par3', r: 'u', name: 'Par 3 Assassin', text: 'On a short hole, the tee shot goes where you look.', mod: (M, n) => tee3(n) && ((M.noise *= 0.4), (M.strike *= 0.4), (M.dev *= 0.6)) },
  { id: 'closer', r: 'u', name: 'The Closer', text: 'Your best golf is the last three holes.', form: (n) => (n.i > 5 ? 9 : 0) },
  { id: 'opener', r: 'u', name: 'Fast Start', text: 'You come out of the cart hot. Three holes of it.', form: (n) => (n.i < 3 ? 9 : 0) },
  { id: 'ice', r: 'r', name: 'Ice Veins', text: 'Your heart never races, and inside eight feet the hole gets bigger.', cup: (d) => (d < 2.44 ? 1.3 : 1) },
  { id: 'stage', r: 'r', name: 'Big Stage', text: 'Put money on it and everything is up.', form: (n) => (n.money ? 9 : 0) },
  { id: 'short', r: 'r', name: 'Short Memory', text: 'A bad hole makes the next one better.', form: (n) => (n.last > 0 ? 6 + Math.min(n.last, 4) * 2 : 0) },
  { id: 'home', r: 'r', name: 'Home Cooking', text: 'You know every bump on the course you have played most.', form: (n) => (n.home ? 8 : 0) },
  { id: 'magnet', r: 'r', name: 'The Magnet', text: 'Long putts find the hole. Nobody can explain it.', cup: (d) => (d > 4.5 ? 1.4 : 1) },
  { id: 'natural', r: 'l', name: 'A Natural', text: 'You learn everything faster than you should.', learn: 1.6 },
  { id: 'ace', r: 'l', name: 'Ace Machine', text: 'From the tee on a par 3, the hole is three times the size.', cup: (d, n) => (tee3(n) ? 3 : 1), mod: (M, n) => tee3(n) && (M.noise *= 0.6) },
  { id: 'twin', r: 'l', name: 'Double Helix', text: 'You were born with two gifts. Nobody has ever seen that.' },
];

export const HELPS = [
  { id: 'arms', name: 'Long arms', text: 'Born with more power.', add: { power: 7 } },
  { id: 'eyes', name: 'Straight eyes', text: 'Born straighter than most.', add: { accuracy: 7 } },
  { id: 'soft', name: 'Soft hands', text: 'Born with touch.', add: { touch: 7 } },
  { id: 'quiet', name: 'Quiet hands', text: 'Born to putt.', add: { putting: 7 } },
  { id: 'boots', name: 'Good boots', text: 'Never bothered by a bad lie.', add: { recovery: 7 } },
  { id: 'cool', name: 'Never sweats', text: 'Pressure only gets half of you.' },
  { id: 'cheap', name: 'Cheapskate', text: '10% off in every shop. You just keep standing there.' },
  { id: 'belly', name: 'Iron stomach', text: 'A hot dog picks you up like a good tip does.' },
  { id: 'charm', name: 'Charming', text: 'Good lines count double at the drink cart.' },
  { id: 'stride', name: 'Quick feet', text: 'You walk a fifth faster than anybody.' },
  { id: 'worker', name: 'Good worker', text: 'Your jobs pay 15% more.' },
  { id: 'lucky', name: 'Lucky', text: 'You find money. In the cup, in the cart, in your shoe.' },
  { id: 'study', name: 'Quick study', text: 'Practice sticks a fifth better.', learn: 1.2 },
  { id: 'guy', name: 'Knows a guy', text: 'A quarter off every green fee.' },
  { id: 'high', name: 'Tees it high', text: 'The driver behaves itself.', mod: (M, n, k) => k.id === 'DR' && ((M.noise *= 0.75), (M.strike *= 0.7)) },
  { id: 'knock', name: 'Knockdown', text: 'The wind gets 15% less of you.', mod: (M) => (M.wind *= 0.85) },
  { id: 'lag', name: 'Lag putter', text: 'Long putts stop where you want them.', pace: (d) => (d > 6 ? 0.55 : 1) },
  { id: 'grippy', name: 'Fresh glove', text: 'One more mid-air spin on every shot.' },
  { id: 'elbow', name: 'Loose wrists', text: 'Wedges bite harder.', mod: (M, n, k) => ['PW', 'GW', 'SW', 'LW'].includes(k.id) && (M.spin *= 1.15) },
  { id: 'tough', name: 'Thick skin', text: 'Nothing is ever down for long. The bad days are half as bad.' },
];

export const TROUBLES = [
  { id: 'slice', name: 'Natural slice', text: 'A full swing leaks to the right. Aim left and trust it.', side: 0.075 },
  { id: 'hook', name: 'Natural hook', text: 'A full swing leaks to the left. Aim right and trust it.', side: -0.075 },
  { id: 'yips', name: 'The yips', text: 'Inside four feet, the hole gets nervous.', cup: (d) => (d < 1.22 ? 0.82 : 1) },
  { id: 'beach', name: 'Hates sand', text: 'Bunkers are a third worse.', mod: (M) => (M.sand *= 1.35) },
  { id: 'hydro', name: 'Scared of water', text: 'You can feel a pond looking at you.', mod: (M, n) => n.water && ((M.noise *= 1.25), (M.dev *= 1.2)) },
  { id: 'temper', name: 'Hot head', text: 'After a double, the next tee shot could go anywhere.', mod: (M, n) => n.tee && n.last > 1 && ((M.noise *= 1.6), (M.dev *= 1.4)) },
  { id: 'slow', name: 'Slow starter', text: 'It takes you two holes to wake up.', form: (n) => (n.i < 2 ? -7 : 0) },
  { id: 'gas', name: 'Runs out of gas', text: 'The last three holes are long ones, unless somebody feeds you.', form: (n) => (n.i > 5 && !n.fed ? -6 : 0) },
  { id: 'sweaty', name: 'Sweaty palms', text: 'Rain makes everything worse.', form: (n) => (wet(n) ? -9 : 0) },
  { id: 'dark', name: 'Afraid of the dark', text: 'You would like to be home by now.', form: (n) => (dark(n) ? -9 : 0) },
  { id: 'fright', name: 'Stage fright', text: 'Everything is fine until there is money on it.', form: (n) => (n.money ? -6 : 0) },
  { id: 'spender', name: 'Cannot say no', text: 'You pay 15% more in every shop.' },
  { id: 'skinny', name: 'Skinny', text: 'The wind gets 20% more of you.', mod: (M) => (M.wind *= 1.2) },
  { id: 'timid', name: 'Comes up short', text: 'You leave putts short. You always have.', pace0: 0.93 },
  { id: 'hot', name: 'Comes in hot', text: 'You run putts by. You always have.', pace0: 1.07 },
  { id: 'heights', name: 'Scared of heights', text: 'The Old Quarry is a long day.', form: (n) => (n.c === 'quarry' ? -8 : 0) },
];
const ALL = Object.fromEntries([...SKILLS, ...HELPS, ...TROUBLES].map((q) => [q.id, q]));
export const traitOf = (id) => ALL[id] || null;
// nobody is both of these at once
const CLASH = [['mudder', 'sweaty'], ['owl', 'dark'], ['sand', 'beach'], ['opener', 'slow'], ['closer', 'gas'], ['wind', 'skinny'], ['stage', 'fright'], ['knock', 'skinny'], ['cheap', 'spender']];
const fits = (a, ...L) => !CLASH.some(([x, y]) => (a === x && L.includes(y)) || (a === y && L.includes(x)));
const from = (L, r) => L[Math.floor(r() * L.length)];
export function rollGift(r = Math.random, not = []) {
  for (;;) {
    let v = r(), k = 'c';
    for (const q in RARITY) if ((v -= RARITY[q][1]) < 0) { k = q; break; }
    const g = from(SKILLS.filter((q) => q.r === k), r);
    if (!not.includes(g.id)) return g.id;
  }
}
export function rollTraits(r = Math.random) {
  const skill = rollGift(r), twin = skill === 'twin' ? [rollGift(r, ['twin'])] : null;
  if (twin) twin.push(rollGift(r, ['twin', twin[0]]));
  const G = [skill, ...(twin || [])], help = from(HELPS.filter((q) => fits(q.id, ...G)), r).id, trouble = from(TROUBLES.filter((q) => fits(q.id, help, ...G)), r).id;
  return { skill, twin, help, trouble };
}
