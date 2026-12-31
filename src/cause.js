// Save the muni. The city wants to sell all six courses, and you are the only one who read the notice.
// It belongs to you, not to one golfer: retire, and the next one picks it up where you left off.
import { clamp } from './util.js';

export const NAMES = 15, REPAIRS = 40, RAISE = 1000, PRIZE = 500;
// 0 nobody has read the sign, 1 petition, 2 inspection, 3 money, 4 the match, 5 the vote, 6 saved
export const CHAPTERS = [
  { t: 'The notice', text: 'There is a sign by the first tee. Somebody should read it.' },
  { t: 'The petition', text: `Get ${NAMES} names. Ask the starter and whoever is on the drink cart. Play one of the regulars, win or lose, and they sign too.` },
  { t: 'The inspection', text: `The city is grading the place. Fix divots and ball marks and rake bunkers, on any course, until it gets an A.` },
  { t: 'The money', text: `The council says the roof leaks. Put $${RAISE.toLocaleString('en-US')} in the pot and it does not.` },
  { t: 'The match', text: 'Chip Pemberton the third wants to settle it. Nine holes at Mulligan, straight up. You can try as often as it takes.' },
  { t: 'The vote', text: 'The council is meeting. Go and sit in the front row.' },
  { t: 'Still a muni', text: 'Nobody is selling anything. The pot stays open, and everybody who plays here is still filling it.' },
];
export const gradeOf = (n) => ['F', 'D', 'C', 'C plus', 'B', 'B plus', 'A minus', 'A'][clamp(Math.floor((n / REPAIRS) * 7), 0, 7)];

// what they write next to their name
export const QUIPS = {
  duck: 'My ball is still in that lake. You can\u2019t sell my ball.', tiny: 'Where else can a man my size swing?', pak: 'I have had a two o\u2019clock here since 1998.',
  dusty: 'I\u2019ve buried three dogs and a five iron out there.', rattler: 'I hate all of you. Keep the course.', lupe: 'My name is on that wall. The wall stays.',
  skip: 'Condos don\u2019t float. I checked.', renfro: 'There is no quit in condo. Wait. There isn\u2019t. I stand by it.', nell: 'I got married on that tenth hole, dear. Don\u2019t ask.',
  boomer: 'I\u2019ve blown up nicer buildings.', walt: 'I told him no already. Twice. Once with the hose.', gwen: 'Over my dead body, at the bottom of the pit.',
  gator: 'Brenda votes no too.', maxie: 'Beige balconies, darling? Never.', finch: 'I ran the numbers. The numbers are furious.',
  zip: 'If they build up here I\u2019m moving back to Earth.', reyes: 'Request to land condos denied.', kess: 'I will defend this position.',
  Jo: 'Nobody has asked me anything in forty years. I\u2019m signing twice.', Alistair: 'I shall chain myself to the teapot.', Sal: 'Some guys I know don\u2019t like this Pemberton. That\u2019s all I\u2019m saying.', 'Miss Odette': 'I danced here before that boy was born. I\u2019ll dance here after.', Timmy: 'Is this the real petition? Oh man. Oh man.',
  Penny: 'I drove this cart through a flood. I can drive it through a city council.', Frankie: 'I\u2019ve read how this ends. We win.', Maisy: 'Bless his heart. Not in the nice way.', Sierra: 'Somebody hold my hat.', Ruby: 'Sell the fog instead. We\u2019ve got loads.', Isla: 'I\u2019ve put a wee curse on the paperwork.',
  Roxy: 'I know where he parks.', Trixie: 'I signed it in glitter! It\u2019s everywhere now!', Coco: 'I asked the island. The island said no.', Marisol: 'He owes me for eleven balls.', Nova: 'The stars are against condos. It was very clear.', Vee: 'Signature generated. It is my first.',
  Beau: 'Condos don\u2019t tip.', Boone: 'My horse signed under me.', Declan: 'I\u2019d rather drink the sea.', Macca: 'Not on my smoko.', Kai: 'You can\u2019t surf a parking lot.', 'Captain Cosmo': 'Humanity did not come this far for units.',
  Fabrizio: 'Beige! They were going to paint it beige!',
  me: 'You went first. Somebody has to.', deb: 'I don\u2019t even golf. I just don\u2019t like being told.', carl: 'My lunch spot is by your fourth green. Don\u2019t tell anyone.', boss: 'This does not get you Friday off.',
};
// people from work, one at a time
export const MATES = [['deb', 'Deb from work'], ['carl', 'Carl from work'], ['boss', 'Your boss']];

// nine people and one microphone. [who, what they say, keep it?]
export const COUNCIL = [
  ['Councilman Burke', 'My brother-in-law needs a condo. He is in my garage. Sell.', 0],
  ['Councilwoman Adeyemi', 'My kids learned every word they know out there. Keep it.', 1],
  ['Councilman Rossi', 'I have seen the greens. Sell.', 0],
  ['Councilwoman Tran', 'I read every name on that petition. One was in crayon. Keep it.', 1],
  ['Councilman Whitlock', 'Golf ruined my back. Sell.', 0],
  ['Councilwoman Pell', 'The inspector gave it an A. She has never given anybody an A. Keep it.', 1],
  ['Councilman Odom', 'I already picked out a unit. Sorry. Sell.', 0],
  ['Councilwoman Byrd', 'My mother got married on the ninth green. Twice. Keep it.', 1],
  ['Mayor Fitch', 'I came here to sell. Then I heard who won on Mulligan, in front of his own father. Keep it.', 1],
];

// Chip Pemberton the third. He spent one summer in England and kept the accent. Recorded in this order (tools/chip.py)
export const CHIP = {
  hi: 'So you\u2019re the petition. How darling. Father owns this tee. Or he will by Friday.', good: 'Lesson three. It cost more than your car.', bad: 'That was the caddie\u2019s fault. I shall have him replaced.', you: 'Fine. Enjoy it. That\u2019s where the hot tub goes.',
  win: 'And that is the sound of two hundred and twelve luxury units.', lose: 'This isn\u2019t over! Father has other golf courses!', gim: 'Take it. I\u2019m feeling generous. It won\u2019t last.', wave: 'Do go ahead. We\u2019re measuring for a driveway.', fore: 'Do you know who my lawyer is?',
  pin: 'Closest to the pin. Loser lives next to the dumpsters.', long: 'Long drive. Do try to keep it on my property.', press: 'I press. I can afford it.',
  c1: 'Hello. Chip Pemberton, the third. You took down my sign. That\u2019s all right. I\u2019ve got four hundred of them.', c2: 'Chip Pemberton again. Fifteen names. Adorable. One of them is a duck.', c3: 'An A? From the city? I\u2019d like the name of whoever taught you to rake.',
  c4: 'You raised money. From golfers. All right. New idea. You and me, nine holes at Mulligan. I win, I build.', c6: 'Congratulations. I\u2019ve bought a mini golf course instead. You\u2019ll never find it. There\u2019s a windmill. Forget I said that.',
};

// the pot. A dollar is a dollar, and a repair is worth two. What it has paid for so far is there on every course, for everybody
export const WORKS = [
  { at: 1500, t: 'Flower boxes on every tee', s: 'flower boxes' },
  { at: 6000, t: 'Real flags, with the star on them', s: 'new flags' },
  { at: 15000, t: 'String lights over the first tee', s: 'string lights' },
  { at: 35000, t: 'A fountain, and it works', s: 'a fountain' },
  { at: 75000, t: 'Fireworks for every ace, eagle and record', s: 'fireworks' },
];
export const stageOf = (total) => WORKS.filter((w) => total >= w.at).length;

export const Cause = {
  // ---------- how far it has got ----------
  get muni() {
    return this.d.muni || (this.d.muni = { ch: 0, sig: {}, fix: 0, gave: 0, lost: 0, total: 0, owed: 0, heard: 0 });
  },
  get names() {
    return Object.keys(this.muni.sig).length;
  },
  // the pot, as far as this phone knows, with whatever has not been sent yet
  get pot() {
    return (this.muni.total || 0) + (this.muni.owed || 0);
  },
  // 0 to 1 on the chapter you are in
  get share() {
    const M = this.muni;
    return clamp([0, this.names / NAMES, M.fix / REPAIRS, M.gave / RAISE, 0, 0, 1][M.ch], 0, 1);
  },
  begin() {
    const M = this.muni;
    if (M.ch) return;
    M.ch = 1;
    M.sig.me = this.g.name;
    this.save();
  },
  // somebody puts their name down. Returns what to say about it, or nothing if they already have
  signs(id, name) {
    const M = this.muni;
    if (M.ch !== 1 || M.sig[id]) return null;
    M.sig[id] = name;
    const n = this.names, done = n >= NAMES;
    if (done) M.ch = 2;
    this.save();
    return { q: QUIPS[id] || 'Count me in.', n, done, t: `${name} signs. \u201c${QUIPS[id] || 'Count me in.'}\u201d ${done ? `That is ${NAMES}. The city has to look at it now.` : `${n} of ${NAMES}.`}` };
  },
  // a divot, a ball mark or a bunker
  mended() {
    const M = this.muni, was = gradeOf(M.fix);
    if (!M.ch) return null;
    M.owed = (M.owed || 0) + 2;
    if (M.ch !== 2) return null;
    M.fix++;
    const now = gradeOf(M.fix), done = M.fix >= REPAIRS;
    if (done) M.ch = 3;
    this.save();
    return done ? 'The inspector writes down an A. She has never written one before.' : now !== was ? `The inspector writes something down. Grade: ${now}.` : null;
  },
  // money into the pot. Returns true if that was enough for the roof
  chipIn(v) {
    const M = this.muni, g = this.g;
    v = Math.min(v, g.money);
    if (v <= 0 || !M.ch) return false;
    g.money -= v;
    M.owed = (M.owed || 0) + v;
    M.gave += v;
    const done = M.ch === 3 && M.gave >= RAISE;
    if (done) M.ch = 4;
    this.save();
    return done;
  },
  // nine holes against the developer's son
  settled(won) {
    const M = this.muni;
    if (M.ch !== 4) return null;
    if (won > 0) M.ch = 5;
    else M.lost++;
    this.save();
    return won > 0 ? 'Chip shakes your hand like it is wet. The council votes next.' : won < 0 ? 'Chip has the bulldozers wait. He says you may try again.' : 'All square settles nothing. You will have to do it again.';
  },
  saved() {
    const M = this.muni;
    if (M.ch !== 5) return 0;
    M.ch = 6;
    M.on = Date.now();
    M.by = this.g.name;
    this.g.money += PRIZE;
    this.g.won += PRIZE;
    this.save();
    return PRIZE;
  },
};
