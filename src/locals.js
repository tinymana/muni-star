// The people who play here: three regulars on every course, and how they think their way round it.
import { S } from './course.js';
import { hcpAt, INDEX18 } from './history.js';
import { CLUBS, makeLaunch, simulate, BallSim } from './physics.js';
import { SKINS, HAIRCOL, EYES, FABRIC } from './human.js';
import { slopeAt } from './shots.js';
import { clamp, lerp, toYards } from './util.js';
import { initials } from './ball.js';
import { rollFace, hash } from './wear.js';
import { CHIP } from './cause.js';

const W = FABRIC;
const man = (o) => ({ sex: 'male', hair: 'short', hat: 'cap', bottom: 'pants', ...o }), woman = (o) => ({ sex: 'female', hair: 'tail', hat: 'visor', bottom: 'pants', ...o });
// skill 0 to 1 is how often it goes where they meant. len is how far they hit it next to the numbers on the club
export const LOCALS_BY = {
  mulligan: [
    { id: 'duck', name: 'Duck Delgado', skill: -0.33, len: 0.92, tag: 'Slices everything', look: man({ build: 0.7, face: 1, age: 0.45, skin: SKINS[3], hairColor: HAIRCOL[1], beard: 0.35, hatColor: W[6], shirt: W[6], shirt2: W[4], pattern: 'block', bottom: 'shorts', bottomColor: W[10], shoes: W[0], height: 0.97 }) },
    { id: 'tiny', name: 'Tiny Morales', skill: -0.01, len: 1.12, tag: 'Hits it a mile, sometimes straight', look: man({ build: 1, face: 2, skin: SKINS[4], hairColor: HAIRCOL[0], beard: 1, hatColor: W[1], shirt: W[3], shirt2: W[0], pattern: 'stripes', bottomColor: W[1], shoes: W[1], height: 1.07 }) },
    { id: 'pak', name: 'Mrs. Pak', skill: 0.56, len: 0.95, tag: 'Has not missed a fairway since 1998', look: woman({ hair: 'bob', age: 0.95, skin: SKINS[1], hairColor: HAIRCOL[6], hatColor: W[0], shirt: W[9], shirt2: W[0], bottomColor: W[0], shoes: W[0], height: 0.94 }) },
  ],
  coyote: [
    { id: 'dusty', name: 'Dusty Alvarado', skill: -0.21, len: 1.0, tag: 'Plays every bounce off a rock', look: man({ build: -0.4, face: 3, age: 0.95, skin: SKINS[4], hairColor: HAIRCOL[7], beard: 1, hat: 'bucket', hatColor: W[10], shirt: W[10], bottomColor: W[8], shoes: W[1] }) },
    { id: 'rattler', name: 'Rattler Quinn', skill: 0.12, len: 1.06, tag: 'Talks through your backswing', look: man({ build: 0, face: 1, skin: SKINS[1], hairColor: HAIRCOL[5], beard: 0.35, hatColor: W[7], shirt: W[8], shirt2: W[10], pattern: 'camo', bottomColor: W[1], shoes: W[1] }) },
    { id: 'lupe', name: 'Lupe Ortega', skill: 0.54, len: 1.03, tag: 'Holds the record out here', look: woman({ hair: 'tail', skin: SKINS[3], hairColor: HAIRCOL[0], hatColor: W[3], shirt: W[1], shirt2: W[3], pattern: 'stripes', bottomColor: W[3], shoes: W[0] }) },
  ],
  harbor: [
    { id: 'skip', name: 'Skip Halloran', skill: -0.07, len: 0.98, tag: 'Reads the wind, ignores it', look: man({ build: 0.5, face: 2, age: 0.95, skin: SKINS[0], hairColor: HAIRCOL[7], beard: 1, hatColor: W[4], shirt: W[0], shirt2: W[4], pattern: 'stripes', bottomColor: W[4], shoes: W[0] }) },
    { id: 'renfro', name: 'Coach Renfro', skill: 0.26, len: 1.0, tag: 'Will correct your grip', look: man({ build: 0.3, face: 3, age: 0.45, skin: SKINS[6], hair: 'bald', hatColor: W[2], shirt: W[2], shirt2: W[0], pattern: 'pin', bottomColor: W[10], shoes: W[0], height: 1.03 }) },
    { id: 'nell', name: 'Old Nell Tierney', skill: 0.64, len: 0.94, tag: 'Never hits it above the flags', look: woman({ hair: 'bob', age: 0.95, skin: SKINS[0], hairColor: HAIRCOL[7], hat: 'bucket', hatColor: W[4], shirt: W[4], bottomColor: W[11], shoes: W[1], height: 0.95 }) },
  ],
  quarry: [
    { id: 'boomer', name: 'Boomer Voss', skill: 0.01, len: 1.16, tag: 'Swings like he is still blasting', look: man({ build: 1, face: 1, age: 0.45, skin: SKINS[2], hairColor: HAIRCOL[4], beard: 1, hatColor: W[3], shirt: W[11], shirt2: W[3], pattern: 'block', bottomColor: W[11], shoes: W[10], height: 1.05 }) },
    { id: 'walt', name: 'Walt the Starter', skill: 0.34, len: 0.98, tag: 'You know his voice', look: man({ build: 0.4, face: 0, age: 0.95, skin: SKINS[1], hairColor: HAIRCOL[6], hatColor: W[2], shirt: W[0], shirt2: W[2], bottomColor: W[2], shoes: W[0] }) },
    { id: 'gwen', name: 'Gravel Gwen Sato', skill: 0.6, len: 1.05, tag: 'Putts straight at the drop', look: woman({ hair: 'tail', skin: SKINS[1], hairColor: HAIRCOL[0], hat: 'cap', hatColor: W[1], shirt: W[11], shirt2: W[6], pattern: 'block', bottomColor: W[1], shoes: W[1] }) },
  ],
  lagoon: [
    { id: 'gator', name: 'Gator Boudreaux', skill: 0.14, len: 1.04, tag: 'Goes in after his ball', look: man({ build: 0.6, face: 2, age: 0.45, skin: SKINS[2], hairColor: HAIRCOL[2], beard: 1, hat: 'bucket', hatColor: W[8], shirt: W[8], shirt2: W[1], pattern: 'camo', bottom: 'shorts', bottomColor: W[10], shoes: W[1] }) },
    { id: 'maxie', name: 'Maxie Fontaine', skill: 0.4, len: 1.02, tag: 'Dressed for the after-party', look: woman({ hair: 'puff', skin: SKINS[6], hairColor: HAIRCOL[0], hat: 'visor', hatColor: W[6], shirt: W[7], shirt2: W[6], pattern: 'stripes', bottomColor: W[0], shoes: W[6] }) },
    { id: 'finch', name: 'Professor Finch', skill: 0.6, len: 0.99, tag: 'Did the math already', look: man({ build: -0.6, face: 3, age: 0.95, skin: SKINS[0], hair: 'curly', hairColor: HAIRCOL[7], hat: 'none', shirt: W[5], shirt2: W[0], pattern: 'pin', bottomColor: W[4], shoes: W[7], height: 1.04 }) },
  ],
  moon: [
    { id: 'zip', name: 'Zip Okafor', skill: -0.17, len: 1.1, tag: 'Has a ball in orbit', look: man({ build: -0.2, face: 0, skin: SKINS[7], hair: 'curly', hairColor: HAIRCOL[0], hat: 'none', shirt: W[3], shirt2: W[0], pattern: 'block', bottomColor: W[0], shoes: W[3] }) },
    { id: 'reyes', name: 'Captain Reyes', skill: 0.19, len: 1.03, tag: 'Flew you up here', look: woman({ hair: 'bob', skin: SKINS[4], hairColor: HAIRCOL[1], hat: 'none', shirt: W[4], shirt2: W[6], pattern: 'stripes', bottomColor: W[4], shoes: W[0] }) },
    { id: 'kess', name: 'Major Kessler', skill: 0.51, len: 1.05, tag: 'Undefeated above sea level', look: man({ build: 0.1, face: 3, age: 0.45, skin: SKINS[1], hair: 'short', hairColor: HAIRCOL[6], hat: 'none', shirt: W[0], shirt2: W[3], pattern: 'stripes', bottomColor: W[0], shoes: W[1], height: 1.03 }) },
  ],
};
for (const c in LOCALS_BY) for (const w of LOCALS_BY[c]) w.look.fx = w.look.fx || rollFace(hash(w.id), 0.9);
// what they draw on their golf balls. Everybody else just uses initials
const MARKS = { duck: '1s0', walt: '0s4', pak: '0l.1d99', maxie: '1p11tMt9.1pt11M19', zip: '2d99.2dZ9.2dj9', finch: '0tPF.0l' };
export const markFor = (w) => MARKS[w.id] || `${w.id.length % 4}t${initials(w.name)}`;
// what they say out loud. Each line is recorded under the same name in assets/audio
export const TALK = {
  duck: { hi: 'Ten bucks says I lose more balls than you.', good: 'Whoa! That one went straight!', bad: 'Aw, there it goes. Bye, little buddy.', you: 'Okay, now you\u2019re just showing off.', win: 'I won? Wait, I actually won?', lose: 'Worth every penny. Same time tomorrow?', gim: 'That\u2019s good! Please let mine be good too.', wave: 'Go ahead! We\u2019re gonna be a while.', fore: 'Hey! Hitting people is my job!' },
  tiny: { hi: 'You ever see a ball leave the city?', good: 'Boom! Somebody find that thing.', bad: 'Too much sauce, man.', you: 'Dang. Little swing, big trouble.', win: 'That\u2019s how the big man eats!', lose: 'You got me. Hot dogs are on me.', gim: 'Pick it up, that\u2019s good.', wave: 'Come on through! Big man\u2019s eating.', fore: 'Whoa! Watch the hot dog!' },
  pak: { hi: 'I have a two o\u2019clock. Try to keep up.', good: 'Fairway. Of course.', bad: 'Hm. That has not happened since 1998.', you: 'Not bad. Do it again.', win: 'Thank you for the game. Practice more.', lose: 'You may tell people about this.', gim: 'That is good. Take it.', wave: 'You may play through. Quickly.', fore: 'Excuse me! I am standing here.' },
  dusty: { hi: 'The desert gives, and the desert takes.', good: 'Off the rock and in. Just like I drew it up.', bad: 'The desert was hungry.', you: 'The desert likes you today.', win: 'Eighty years of bad bounces. I was owed one.', lose: 'Take the money, kid. Buy some water.', gim: 'Take it. The desert won\u2019t mind.', wave: 'Go on by. I\u2019ve got nowhere to be.', fore: 'Hey now! I\u2019m old, not invisible.' },
  rattler: { hi: 'Relax. I only bite on the back three.', good: 'Hear that? That\u2019s the rattle.', bad: 'Somebody talked in my backswing.', you: 'Lucky. I\u2019d check your shoes, though.', win: 'Told you I bite.', lose: 'You didn\u2019t flinch once. I hate that.', gim: 'Fine. That\u2019s good. This time.', wave: 'Go on through. I\u2019ll be watching.', fore: 'You throwing at me? Try that again.' },
  lupe: { hi: 'My record is safe. Let\u2019s make it interesting.', good: 'That one goes on the wall.', bad: 'Ay, no. Do not look at that one.', you: 'Okay. Now I\u2019m awake.', win: 'Good match. The board stays mine.', lose: 'Nobody beats me out here. Nobody did.', gim: 'It\u2019s good. Don\u2019t get used to it.', wave: 'Go ahead. Show me something.', fore: 'Ay! Are you crazy?' },
  skip: { hi: 'That\u2019s not wind. That\u2019s a breeze.', good: 'Rode the breeze right in.', bad: 'All right. That was wind.', you: 'Smooth sailing, sailor.', win: 'Chowder\u2019s on you, sailor.', lose: 'Well, sink me. Fair and square.', gim: 'That\u2019s good, sailor. Pick it up.', wave: 'Come about, and sail on through.', fore: 'Shot across the bow! Easy!' },
  renfro: { hi: 'Fundamentals beat talent. Watch.', good: 'That right there is textbook!', bad: 'Head came up. That\u2019s on me.', you: 'Yes! That\u2019s what I\u2019ve been saying!', win: 'Hit the showers. We go again tomorrow.', lose: 'Beat by a student. Proudest day of my life.', gim: 'That\u2019s good. Nice tempo.', wave: 'Play through, champ. Eyes up.', fore: 'Whoa! We yell fore on this team!' },
  nell: { hi: 'Keep it under the wind, dear.', good: 'Low and lovely.', bad: 'Oh, for heaven\u2019s sake.', you: 'Well, aren\u2019t you a treat to watch.', win: 'There now. You nearly had me, dear.', lose: 'Oh, well played. I\u2019ll put the kettle on.', gim: 'That\u2019s good, dear.', wave: 'On you go, dear. We\u2019re in no hurry.', fore: 'Careful, dear! I nearly caught that.' },
  boomer: { hi: 'Fire in the hole!', good: 'Now that\u2019s a blast!', bad: 'Misfire! Stand clear!', you: 'Hoo! What\u2019d you load that with?', win: 'Boom goes the bank account!', lose: 'You blew me up out there. Respect.', gim: 'That\u2019s good! Haul it out!', wave: 'All clear! Come on through!', fore: 'Incoming! Hit the deck!' },
  walt: { hi: 'I let you out first. Now I\u2019m coming for you.', good: 'Forty years I\u2019ve watched this shot. Now I hit it.', bad: 'I\u2019d have sent me back to the range for that.', you: 'I\u2019ll put that one in the logbook.', win: 'Now, let the next group through, partner.', lose: 'I\u2019ll let you out first tomorrow, too.', gim: 'I\u2019ll give you that one.', wave: 'Next group, play away.', fore: 'Did I send you off? I did not.' },
  gwen: { hi: 'The edge is only scary once.', good: 'See? Don\u2019t look down.', bad: 'And, over the edge.', you: 'Huh. You\u2019ve got some nerve.', win: 'You looked down, didn\u2019t you.', lose: 'Okay. You can stand near the edge now.', gim: 'That\u2019s good. Don\u2019t fall in.', wave: 'Go on by. Stay off the edge.', fore: 'Hey! There\u2019s a cliff right here!' },
  gator: { hi: 'That one\u2019s not a log.', good: 'Oh, that\u2019ll bite!', bad: 'Hold my hat. I\u2019m goin\u2019 in.', you: 'Now that\u2019s some good eatin\u2019!', win: 'Swamp takes care of its own.', lose: 'Well, I\u2019ll be. You swim pretty good.', gim: 'That\u2019s good. Grab it before the gator does.', wave: 'Come on through. Step where I step.', fore: 'Hey now! Thought somethin\u2019 bit me.' },
  maxie: { hi: 'If you lose, lose with style.', good: 'And that, darling, is an entrance.', bad: 'We\u2019re not going to talk about that one.', you: 'Ooh, that looked good on you.', win: 'Gorgeous. Me, I mean.', lose: 'Beaten, but look at these shoes.', gim: 'That\u2019s good, darling. Save the drama.', wave: 'Come through, darling. Make it pretty.', fore: 'Darling! Not the shoes!' },
  finch: { hi: 'Statistically, you should be nervous.', good: 'Precisely as calculated.', bad: 'An outlier. Ignore it.', you: 'That was a one in forty shot. Annoying.', win: 'The math was never on your side.', lose: 'I shall have to recalculate everything.', gim: 'Conceded. The odds were overwhelming.', wave: 'Do go ahead. You are statistically faster.', fore: 'That missed me by precisely nothing!' },
  zip: { hi: 'Keep your eye on it. It comes back Tuesday.', good: 'Woo! Look at it float!', bad: 'Ah. That one lives in space now.', you: 'Man, you\u2019ve got moon hands!', win: 'Winner by a mile! A moon mile!', lose: 'Okay, okay. You own the moon today.', gim: 'That\u2019s good! Grab it before it floats!', wave: 'Float on through, friend!', fore: 'Whoa! Low flying object!' },
  reyes: { hi: 'Return trip leaves when you sink one.', good: 'Clean landing.', bad: 'We\u2019ve had a small navigation problem.', you: 'Nice approach. You\u2019re cleared to putt.', win: 'This is your captain speaking. You lost.', lose: 'You win. I\u2019ll upgrade your seat.', gim: 'You\u2019re cleared to pick that up.', wave: 'You are cleared to pass.', fore: 'Evasive action! Who launched that?' },
  kess: { hi: 'There\u2019s no home advantage here. Except mine.', good: 'Target acquired.', bad: 'That did not happen. That\u2019s an order.', you: 'Impressive. Do not get used to it.', win: 'Undefeated. Dismissed.', lose: 'At ease, champion. You\u2019ve earned it.', gim: 'Conceded. Carry on.', wave: 'Permission to pass. Granted.', fore: 'Hold your fire!' },
};
// what a match costs: easy, middle, hard
// what they say when there is money to be made on the tee. Recorded separately, in bets_<course>.mp3
const WAGER = {
  duck: ['Closest to the pin. I feel lucky.', 'Long drive. Mine might even land on this hole.', 'Press! No idea what it means. Press!'],
  tiny: ['Closest to the pin. I can do small, too.', 'Long drive. Come on. You know you want to.', 'Press, man. I\u2019m just warming up.'],
  pak: ['Closest to the pin. Bring your wallet.', 'Long drive. In the fairway. I insist.', 'I would like to press. Thank you.'],
  dusty: ['Closest to the pin, kid. Rattlesnakes don\u2019t count.', 'Long drive. The ground\u2019s hard out here.', 'I\u2019ve been down worse than this. Press.'],
  rattler: ['Closest to the pin. Don\u2019t look at me. Look at the pin.', 'Long drive. I\u2019ll try not to cough.', 'I press. Hear that rattle?'],
  lupe: ['Closest to the pin. Easy money.', 'Long drive. I had a big breakfast.', 'Press. Now we play.'],
  skip: ['Closest to the pin. Mind the breeze.', 'Long drive, sailor. Wind\u2019s behind you. Probably.', 'I press. The tide always comes back.'],
  renfro: ['Closest to the pin. Pick a spot and commit.', 'Long drive. Hips first, then hands.', 'We\u2019re behind, so we press. Let\u2019s go!'],
  nell: ['Nearest the pin, dear?', 'Long drive. Don\u2019t you laugh.', 'I believe I\u2019ll press, dear.'],
  boomer: ['Closest to the pin! Small charge!', 'Long drive! Big charge!', 'Press! Light the fuse!'],
  walt: ['Closest to the pin. I\u2019ve seen them all. Show me one.', 'Long drive. Ladies and gentlemen, on the tee.', 'The starter would like to press.'],
  gwen: ['Closest to the pin. Long is dead, by the way.', 'Long drive. Miss it and wave goodbye.', 'Press. I like it out on the edge.'],
  gator: ['Closest to the hole. Not the water hole.', 'Long drive. Keep it dry and it counts.', 'I press. Never turn your back on a gator.'],
  maxie: ['Closest to the pin, darling. Make it pretty.', 'Long drive. Give them a show.', 'I\u2019m pressing. And I look good doing it.'],
  finch: ['Closest to the pin. I have done the geometry.', 'Long drive. Launch angle is everything.', 'The odds have shifted. I press.'],
  zip: ['Closest to the pin! Allow for floating.', 'Long drive! See you in orbit!', 'Press! What goes up, man.'],
  reyes: ['Closest to the pin. Soft landing wins.', 'Long drive. You are cleared for launch.', 'Changing course. I\u2019m pressing.'],
  kess: ['Closest to the pin. I want a direct hit.', 'Long drive. Fire at will.', 'Reinforcements. I press.'],
};
for (const k in WAGER) [TALK[k].pin, TALK[k].long, TALK[k].press] = WAGER[k];
// what each of them plays to over nine at home. From a few hundred rounds with nobody watching
export const STAKE = [40, 90, 200];
export const localsOf = (id) => LOCALS_BY[id].map((q, i) => ({ ...q, line: TALK[q.id].hi, rung: i, hcp: hcpAt(INDEX18[q.id], id), eyes: EYES[i] }));
export const CROWN = 300; // for beating all three
// the developer's son. He turns up exactly as good as you are
TALK.chip = CHIP;
export const chipOf = (C) => {
  const H = C.handicap ?? 24;
  return { id: 'chip', name: 'Chip Pemberton', skill: clamp(0.62 - 0.036 * (H - 0.5), -0.4, 0.72), len: 1.03, tag: 'Owns a yacht. Has not been on it', rung: 2, line: CHIP.hi, hcp: C.courseHcp('mulligan'), eyes: '#3f7fb8', look: man({ build: -0.15, face: 0, age: 0.1, skin: SKINS[0], hair: 'pixie', hairColor: '#d9b45a', hat: 'none', shirt: '#f3b9c6', shirt2: '#26406f', pattern: 'vest', bottomColor: '#ffffff', shoes: '#ffffff', height: 1.03 }) };
};

const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());

// Pick a club, a line and a pace. Works the way you would: try it in your head, fix it, then swing less perfectly than that.
export function think(G, who, ball, first, r = Math.random) {
  const c = G.course, hole = G.hole, pin = c.pin, lie = c.surfaceAt(ball.x, ball.z), d = Math.hypot(pin.x - ball.x, pin.z - ball.z), w = G.windVec(1), k = who.skill, bad = 1 - k;
  const putter = CLUBS.length - 1, near = lie === S.GREEN || lie === S.FRINGE;
  if (near) {
    // roll it: correct the line and the pace a few times
    let aim = Math.atan2(pin.x - ball.x, -(pin.z - ball.z)), p = 0.5;
    const range = 18.3 * (lie === S.GREEN ? 1 : 1.2), club = CLUBS[putter], want = d + 0.3, run = (a, q) => simulate(c, ball, makeLaunch({ club, power: q, heading: a, puttRange: range }), { x: 0, z: 0 }, { cup: false, every: 90 });
    p = clamp(want / range, 0.02, 1.1);
    for (let i = 0; i < 6; i++) {
      const e = run(aim, p).rest, ex = e.x - ball.x, ez = e.z - ball.z, went = Math.hypot(ex, ez) || 0.01;
      aim += clamp(Math.atan2(pin.x - ball.x, -(pin.z - ball.z)) - Math.atan2(ex, -ez), -0.3, 0.3) * 0.85;
      p = clamp(p * clamp(want / went, 0.5, 1.8), 0.015, 1.15);
    }
    const a = aim + gauss(r) * lerp(0.005, 0.03, bad), q = clamp(p * (1 + gauss(r) * lerp(0.05, 0.2, bad)), 0.015, 1.18);
    return { ci: putter, aim: a, top: clamp(Math.pow(q, 1 / 1.6), 0.05, 1), l: makeLaunch({ club, power: q, heading: a, puttRange: range, lie }), w: { x: 0, z: 0 }, tee: false, cup: lerp(0.95, 1.12, k) };
  }
  const tee = !!first, rough = lie === S.ROUGH ? 0.92 : lie === S.SAND ? 0.88 : 1, reach = (q) => q.carry * who.len * (G.moonK || 1);
  // the shortest club that gets there, or the longest that this lie allows
  const longest = tee ? 0 : lie === S.FAIRWAY || lie === S.PATH || lie === S.TEE ? 1 : lie === S.ROUGH ? 4 : 9;
  let ci = longest;
  for (let i = CLUBS.length - 2; i >= longest; i--) if (reach(CLUBS[i]) * rough >= d * 0.97) { ci = i; break; }
  if (lie === S.SAND && ci < 11 && d < 90) ci = 11;
  const club = CLUBS[ci], go = reach(club) * rough * 1.04 >= d, t = go ? pin : c.target(hole, ball.x, ball.z, reach(club) * 0.95), tx = t.x, tz = t.z, D = Math.hypot(tx - ball.x, tz - ball.z);
  let aim = Math.atan2(tx - ball.x, -(tz - ball.z)), p = clamp(D / reach(club) / rough, 0.08, 1);
  const L = (a, q, dev, rand) => makeLaunch({ club, power: q, dev, heading: a, lie: lie === S.TEE || lie === S.PATH ? S.FAIRWAY : lie, rand, mods: { power: who.len, noise: 0.6 + bad, rough: 0.7, sand: 0.7, stance: 0.6 + bad }, slope: slopeAt(c, ball.x, ball.z, a) });
  let last = null;
  for (let i = 0; i < 4; i++) {
    last = simulate(c, ball, L(aim, p, 0, null), w, { trees: false, cup: false, every: 90 });
    if (last.mode === 'water') {
      // not there. Lay up short of it, or go round
      if (i % 2) aim += (r() < 0.5 ? -1 : 1) * 0.12;
      else p = clamp(p * 0.84, 0.08, 1);
      continue;
    }
    if (!go && i) break;
    const ex = last.rest.x - ball.x, ez = last.rest.z - ball.z, went = Math.hypot(ex, ez) || 1;
    aim += clamp(Math.atan2(tx - ball.x, -(tz - ball.z)) - Math.atan2(ex, -ez), -0.2, 0.2) * 0.9;
    if (go) p = clamp(p * clamp(D / went, 0.7, 1.35), 0.06, 1.04);
  }
  const a = aim + gauss(r) * lerp(0.012, 0.055, bad), q = clamp(p * (1 + gauss(r) * lerp(0.022, 0.085, bad)), 0.05, 1.06), dev = clamp(gauss(r) * lerp(0.03, 0.3, bad) + (who.id === 'duck' ? 0.14 : 0), -0.6, 0.6);
  return { ci, aim: a, top: clamp(q, 0.1, 1), l: L(a, q, dev, r), w, tee, cup: 1 };
}

// a whole round with nobody watching, for the numbers
export function ghost(G, who, holes, r) {
  const c = G.course, out = [];
  for (const i of holes) {
    const q = (G.hole = c.holes[i]);
    c.setPin(G.pins[i]);
    let b = { x: q.tee[0], z: q.tee[1] }, n = 0;
    while (n < q.par * 2 + 2) {
      const [m, x, z, pen] = after(G, b, playOut(G, think(G, who, b, n === 0, r), b, n));
      n += 1 + pen;
      if (m === 'holed') break;
      b = { x, z };
    }
    out.push(Math.min(n, q.par * 2 + 2));
  }
  return out;
}
export function playOut(G, q, b, id) {
  const s = new BallSim(G.course, q.w, { cupMul: q.cup, trees: true });
  s.place(b.x, b.z);
  s.launch(q.l, id);
  let n = 0;
  while ((s.mode === 'air' || s.mode === 'roll') && n++ < 9000) s.step();
  return s;
}
// where the next one is played from, by the same rules you play: [mode, x, z, penalty]
export function after(G, from, s) {
  const c = G.course;
  if (s.mode === 'holed') return ['holed', s.x, s.z, 0];
  if (s.mode === 'water') {
    let { x, z } = s.lastDry;
    const l = Math.hypot(from.x - x, from.z - z) || 1;
    const ux = (from.x - x) / l, uz = (from.z - z) / l, bad = () => c.dist(x, z, 3) < 2.2 || !c.inBounds(x, z, 4);
    for (let k = 0; k < l / 1.5 && bad(); k++) [x, z] = [x + ux * 1.5, z + uz * 1.5];
    const zone = c.zone(s, from);
    if (zone && Math.hypot(zone.x - c.pin.x, zone.z - c.pin.z) < Math.hypot(x - c.pin.x, z - c.pin.z) + 25) return ['water', zone.x, zone.z, 1];
    if (bad()) [x, z] = [from.x, from.z]; // no dry land on the way back: hit it again from where you were
    return ['water', x, z, 1];
  }
  if (c.surfaceAt(s.x, s.z) === S.OB) return ['ob', from.x, from.z, 1];
  return ['rest', s.x, s.z, 0];
}
export const yardsTo = (G, b) => Math.round(toYards(Math.hypot(G.course.pin.x - b.x, G.course.pin.z - b.z)));
