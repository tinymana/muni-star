// Favors. Everybody who plays here wants something, and they will write it on a card and pin it up by the first tee.
// Do enough of them and people start to know you, which is worth more than what they pay.
import { COURSES, courseInfo } from './course.js';
import { localsOf } from './locals.js';
import { staffOf } from './staff.js';
import { SESSION } from './growth.js';
import { clamp, makeRng } from './util.js';

// [what it is called, what counts, how many or which, what the card says, what you hear when it is done]
// the first word of who is the course. 'desk' is whoever the starter is there
export const ASKS = {
  mulligan: {
    desk: [
      ['Three bunkers', 'rake', 3, 'Three bunkers. One rake. You see where I\u2019m going with this.', 'Smooth as a pool table. Don\u2019t let it go to your head.'],
      ['Holes in the ground', 'fix', 5, 'Somebody has been leaving divots like a mole with a grudge. Fix five.', 'Look at that. Grass.'],
      ['The first in four', 'par', 1, 'Nobody has parred the first in front of me since Tuesday. Go on.', 'Well. I\u2019m telling people I taught you that.'],
    ],
    duck: [
      ['Duck wants his ball back', 'ball', 8, 'My ball is on 8, by the lake. It\u2019s been there since lunch. It\u2019s scared.', 'My ball! I was this close to a search party.'],
      ['A straight one', 'fw', 3, 'I want to see a straight one. I\u2019ve heard about them. Hit three fairways in one nine.', 'So that\u2019s what it looks like. Huh.'],
      ['Lose nothing', 'dry', 1, 'Play nine and come back with every ball. I need to know it can be done.', 'Not one? Not even a little one?'],
    ],
    tiny: [
      ['All of it', 'bomb', 1, 'Hit one drive like it said something about your mother. Fairway or it doesn\u2019t count.', 'Yes! I felt that one in my chest.'],
      ['A hot dog for nobody', 'dog', 1, 'Grab me a hot dog off the cart. I\u2019m on a diet. Don\u2019t say who it\u2019s for.', 'You\u2019re a good person. What diet?'],
      ['The sandwich', 'birdie', 1, 'Make me one birdie. I have a sandwich riding on it.', 'That\u2019s my sandwich! I\u2019ll save you the crust.'],
    ],
    pak: [
      ['Four fairways', 'fw', 4, 'Four fairways in nine holes. I do seven. I am being nice.', 'Acceptable. Next time, five.'],
      ['No three-putts', 'no3', 1, 'Play nine with no three-putts. My grandson can do this. He is eight.', 'Good. I will tell my grandson to be nervous.'],
      ['The proper way', 'gir', 4, 'Hit four greens the proper way. No bouncing off trees. I will hear it.', 'Very clean. You may walk next to me.'],
    ],
  },
  coyote: {
    desk: [
      ['Sweep the desert', 'rake', 3, 'The desert keeps blowing into the bunkers. Or the other way round. Rake three.', 'Can\u2019t tell where the desert stops now. That\u2019s how I like it.'],
      ['Dry Throat', 'par', 3, 'Dry Throat has been eating people alive all week. Make a three on it for me.', 'Knew it could be done. I had five dollars on it.'],
      ['Come back twice', 'nine', 2, 'Nobody comes out here twice. Finish two nines and prove me wrong.', 'Twice! You must like it dusty.'],
    ],
    dusty: [
      ['Under that rock', 'ball', 2, 'I\u2019ve got a ball out on 2. I know the rock. I just don\u2019t bend that way anymore.', 'That\u2019s her. Look at that scar.'],
      ['Low and ugly', 'punch', 1, 'Get yourself stuck in the rough and punch out low, back to the short grass. No heroes.', 'Low and ugly. That\u2019s desert golf, kid.'],
      ['Sand in your shoes', 'sand', 2, 'Two good ones out of the sand. On the green, or they don\u2019t count.', 'You\u2019ve got sand in you now. It never comes out.'],
    ],
    rattler: [
      ['One putt, three times', 'one', 3, 'Bet you can\u2019t one-putt three greens in one nine. I\u2019ll be talking the whole time, even from here.', 'I talked and everything. Fine.'],
      ['Three in a row', 'row', 3, 'Three fairways in a row. You will think about it on the third one. You\u2019re thinking about it now.', 'I didn\u2019t think you had the nerve. I said that to a few people.'],
      ['Beat Lupe', 'win', 'lupe', 'Go and beat Lupe in a match. I want to hear how it felt.', 'You did what? Tell me again, slower.'],
    ],
    lupe: [
      ['Four greens', 'gir', 4, 'Four greens the proper way. If you can\u2019t do that out here, the desert does it to you.', 'Good. Now I have to watch you.'],
      ['Two birdies', 'birdie', 2, 'Two birdies. They don\u2019t have to be on the same day. I\u2019m not a monster.', 'Okay. I like having somebody to worry about.'],
      ['Break forty', 'under', 39, 'Break forty out here. Then we can talk about my record.', 'Not bad. Stay away from my record.'],
    ],
  },
  harbor: {
    desk: [
      ['Hail', 'fix', 5, 'The course has been struck by what I can only call hail. Mend five of the holes, would you?', 'Splendid. One can hear the grass sigh.'],
      ['A tea, if you please', 'water', 1, 'Fetch me a tea from the cart, there is a good soul. I cannot leave my post.', 'Still hot. You ran. I saw you run.'],
      ['Family', 'rain', 1, 'Do a nine in the rain. It is how we find out who is family.', 'Soaked to the bone! Welcome home.'],
    ],
    skip: [
      ['Washed up', 'ball', 8, 'Lost a ball at Shipwreck. Fitting. See if she has washed up.', 'Ahoy! Give her here. She has been through a lot.'],
      ['Under the wind', 'punch', 2, 'Two punches out of the long grass and back to the short. Keep her below the masts.', 'Low and true. You would have made a sailor.'],
      ['Into the teeth of it', 'bomb', 2, 'Two drives in the fairway, with everything you have got. Never mind the wind.', 'She flew! Somebody write it down!'],
    ],
    renfro: [
      ['Show me a punch', 'punch', 1, 'Show me a punch shot. Out of the rough, back on the short grass. I want to see follow-through.', 'There it is! Did you feel that? I felt that.'],
      ['Fifteen balls', 'range', 15, 'Fifteen balls on the range. Any range. No looking at your phone.', 'That\u2019s practice! That\u2019s what that was!'],
      ['There\u2019s no T in three-putt', 'no3', 1, 'Nine holes, no three-putts. There\u2019s no T in three-putt. Wait.', 'Zero three-putts! That goes on the fridge!'],
    ],
    nell: [
      ['The pink one', 'ball', 5, 'I left my pink ball on Widow\u2019s Walk, dear. My late husband is up there too. Leave him.', 'Oh, there you are, sweetheart. Not you, dear. The ball.'],
      ['That sound', 'long', 25, 'Roll one in from twenty-five feet for me. I like the sound at the end.', 'Lovely. That sound never gets old. I did.'],
      ['Where he asked', 'par', 9, 'Par the last, dear. It\u2019s where he asked.', 'He took an eight on it, the night he asked. You did better.'],
    ],
  },
  quarry: {
    desk: [
      ['I\u2019d send a guy', 'rake', 3, 'Three bunkers need raking. I\u2019d send a guy, but the guy is you.', 'Good work. You\u2019re hired. You\u2019re not getting paid. You\u2019re getting paid a little.'],
      ['Holes in my hole', 'fix', 6, 'People are digging holes in my hole. Fix six.', 'Beautiful. The big hole stays. The little ones go.'],
      ['Extra napkins', 'dog', 1, 'Meatball sub, off the cart. Extra napkins. You never saw me.', 'What sub? I don\u2019t see a sub. Thank you.'],
    ],
    boomer: [
      ['Two big ones', 'bomb', 2, 'Two big drives, both in the fairway. I want to feel the ground move.', 'Boom! Ha! I can hear out of that ear again!'],
      ['The kid knows why', 'pick', 2, 'Hit that cart on the range. Twice. I have a thing with the kid. He knows.', 'Ha! Twice! He\u2019ll be checking his mirrors for a week!'],
      ['Rock Bottom', 'par', 8, 'Par Rock Bottom. I dug half of it. It\u2019s personal.', 'You filled it right back in! With golf!'],
    ],
    walt: [
      ['His day off', 'ball', 2, 'There\u2019s a ball of mine at The Drop. I play here on my day off. Don\u2019t tell me.', 'That\u2019s the one. This stays between us and the rocks.'],
      ['The whistle', 'night', 1, 'Play nine here at night. See if you hear the whistle.', 'You heard it? There\u2019s no whistle. They took it out in 1982.'],
      ['Better than talking to Sal', 'match', 1, 'Play one of us at match play. Win or lose, it beats talking to Sal.', 'See? That\u2019s what it\u2019s for.'],
    ],
    gwen: [
      ['Aim at the drop', 'one', 3, 'One-putt three greens in one nine. Aim at the drop. It sharpens you up.', 'Good nerves. You didn\u2019t even look down, did you?'],
      ['Gravel that gave up', 'sand', 2, 'Two out of the sand and onto the green. Sand is only gravel that gave up.', 'Nice. You dig like a local.'],
      ['Forty-two', 'under', 42, 'Go round in forty-two or better up here. I\u2019ll know if you got lucky.', 'That wasn\u2019t luck. I checked.'],
    ],
  },
  lagoon: {
    desk: [
      ['Keep the floor clean', 'rake', 2, 'A dancer needs a clean floor, baby. Rake me two bunkers.', 'Mm. I could waltz across that.'],
      ['Something with bite', 'dog', 1, 'Bring me gator bites from the cart. Don\u2019t let Brenda smell them on you.', 'Mm-hm. That\u2019s somebody\u2019s cousin. Delicious.'],
      ['One more song', 'night', 1, 'Play nine here after dark. The band doesn\u2019t start until then.', 'You heard them too? They broke up in 1979.'],
    ],
    gator: [
      ['Not in the water', 'ball', 7, 'Got a ball on 7. Ain\u2019t in the water, for once. I went in after it anyway.', 'Well, look at that. Dry and everything.'],
      ['Every last one', 'dry', 1, 'Play nine out here and don\u2019t lose a single ball. Nobody has. I\u2019d have found them.', 'Then what am I supposed to do all day?'],
      ['What land we got', 'fix', 5, 'Folks been tearing up what little land we got. Fix five holes in it.', 'That\u2019s five more pieces of dry land. We thank you.'],
    ],
    maxie: [
      ['Make an entrance', 'birdie', 1, 'One birdie, darling. Do it slowly. Let them look.', 'Oh, I saw. Everybody saw. I made sure.'],
      ['Long and dramatic', 'long', 30, 'Sink one from thirty feet. Hold the pose until it drops.', 'The pose! The timing! I\u2019m wearing black to dinner in your honor.'],
      ['Beat the Professor', 'win', 'finch', 'Beat the Professor in a match, darling. Ask him to explain it to you.', 'Did he bring out the chart? Tell me he brought out the chart.'],
    ],
    finch: [
      ['A sample of four', 'gir', 4, 'I require four greens in regulation from one nine. It is for a graph.', 'The curve bends exactly where I hoped. Thank you.'],
      ['Straight lines', 'row', 3, 'Three fairways in succession. Here, the odds are one in nineteen.', 'One in eighteen now. You have changed the science.'],
      ['Forty-three', 'under', 43, 'Complete the nine in forty-three or fewer. I have a hypothesis. It is rude.', 'I withdraw the hypothesis.'],
    ],
  },
  moon: {
    desk: [
      ['It\u2019s dust', 'rake', 2, 'Can you rake two craters? I know it\u2019s dust. My mom is visiting.', 'She said it looks nice up here. She has never said that.'],
      ['First real one', 'par', 5, 'Can you par Sea of Nope? I\u2019ve worked here a year. I\u2019ve never seen it.', 'It\u2019s real! It can happen! I\u2019m calling my mom!'],
      ['Space dog', 'dog', 1, 'Can you bring me a space dog? I\u2019m not allowed to leave the window. There\u2019s no air.', 'It floated right to me. Best day of my life.'],
    ],
    zip: [
      ['The one that came back', 'ball', 8, 'That ball I put in orbit came down, man. It\u2019s somewhere on 8. Can you grab it?', 'Four thousand laps! Not a scratch, man!'],
      ['All the way up', 'bomb', 2, 'Hit two drives you can feel in your teeth, man. Fairway, though.', 'I lost sight of it twice. Beautiful, man.'],
      ['Fore left', 'pick', 2, 'Hit the range cart up here two times. It just drifts away, man. You have to see it.', 'Did you see it drift? He waved!'],
    ],
    reyes: [
      ['Flight plan', 'fw', 4, 'Four fairways in one nine. File it like a flight plan and stick to it.', 'On course, on time. Good flying.'],
      ['Soft landings', 'one', 3, 'One-putt three greens in one nine. That is what I call a soft landing.', 'Three for three. Please remain seated.'],
      ['Cargo', 'water', 1, 'One water pouch, from the cart to my hand. That is the whole mission.', 'Cargo received. You would be surprised how many fail.'],
    ],
    kess: [
      ['Secure the greens', 'gir', 4, 'Secure four greens in regulation. That is an order. A polite one.', 'Four greens held. At ease.'],
      ['Beat the Captain', 'win', 'reyes', 'Beat the Captain in a match. She outranks nobody up here.', 'Outstanding. Do not tell her I smiled.'],
      ['Forty', 'under', 40, 'Forty or better. I have done it. It is lonely.', 'Not so lonely now. Dismissed.'],
    ],
  },
};
// when somebody has run out of real ones. [what counts, how many, what the card says]
const AGAIN = [
  ['rake', 2, 'Same again, if you\u2019re going out. Two bunkers.'], ['fix', 4, 'Four holes in the ground, whenever you pass them.'], ['fw', 3, 'Three fairways in a nine. Just to see it.'], ['gir', 3, 'Three greens in regulation. No hurry.'],
  ['one', 2, 'Two one-putts in a nine. I like those.'], ['nine', 1, 'Come out and play nine. It\u2019s quiet without you.'], ['punch', 1, 'One punch out of the rough, for old times.'], ['sand', 1, 'One out of the sand and onto the green.'],
];
const SURE = ['That will do. Thank you.', 'I knew you would.', 'You\u2019re all right, you know that?', 'Same time tomorrow?'];

// a dog has been living out here all winter. This is how he stops
export const HOUND = [
  ['Something has been chewing', 'ball', 4, 'walt', 'Something out on 4 has been chewing on things. If you find a ball with teeth marks in it, I\u2019m not crazy.', 'I told them. Raccoons don\u2019t have a mouth like that.', { k: 'chewed' }],
  ['Leave it by the trees', 'drop', 4, 'pen', 'That\u2019s no wolf. That\u2019s a hungry dog. Buy a hot dog off me and leave it by the trees on 4.', 'He took the bun and everything? Oh, honey.'],
  ['The one he sleeps in', 'rake', 3, 'pak', 'He has been sleeping in the bunkers. Rake three. He likes them smooth. I have seen him turn around twice.', 'He watched you do it. I watched him watch.'],
  ['A real collar', 'match', 1, 'tiny', 'My cousin made him a collar. Real leather. Play a match with any of us and it\u2019s yours, win or lose.', 'Now he just needs somebody to put it on him.'],
  ['He\u2019s waiting for somebody', 'sit', 1, 'walt', 'He\u2019s been sitting by the first tee since five this morning. I don\u2019t think it\u2019s me he\u2019s waiting for.', ''],
];

// what counts, in a few words. n is how many
const s = (n, a, b = `${a}s`) => (n === 1 ? a : `${n} ${b}`);
export const WHAT = {
  rake: (n) => `Rake ${s(n, 'a bunker', 'bunkers')}`, fix: (n) => `Fix ${s(n, 'a divot or a ball mark', 'divots or ball marks')}`, ball: (n) => `Find it on hole ${n}`, fw: (n) => `Hit ${n} fairways in one nine`, row: (n) => `Hit ${n} fairways in a row`,
  gir: (n) => `Hit ${n} greens in regulation in one nine`, one: (n) => `One-putt ${n} greens in one nine`, no3: () => 'Play nine with no three-putts', dry: () => 'Play nine without losing a ball', bomb: (n) => `${n > 1 ? 'Twice, drive' : 'Drive'} it well past your usual and stay in the fairway`,
  birdie: (n) => `Make ${s(n, 'a birdie', 'birdies')} or better`, par: (n) => `Make par or better on hole ${n}`, nine: (n) => `Finish ${s(n, 'a nine', 'nines')}`, under: (n) => `Shoot ${n} or better`, punch: (n) => `Punch ${s(n, 'a ball', 'balls')} out of the rough and back onto short grass`,
  sand: (n) => `Get ${s(n, 'a ball', 'balls')} out of a bunker and onto the green`, long: (n) => `Hole a putt from ${n} feet`, dog: () => 'Buy one from the drink cart', water: () => 'Buy one from the drink cart', rain: () => 'Finish nine in the rain', night: () => 'Finish nine at night',
  range: (n) => `Hit ${n} balls on any range`, pick: (n) => `Hit the range cart ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`}`, match: () => 'Play a match against one of the regulars', win: () => 'Win the match', drop: (n) => `Buy a hot dog and leave it on hole ${n}`, sit: () => 'Go and see him before you tee off',
};
// these are about one number, not a count
const ONCE = ['ball', 'par', 'under', 'long', 'win', 'drop', 'sit', 'no3', 'dry'], ANYWHERE = ['range', 'pick'];
export const need = (q) => (ONCE.includes(q.kind) ? 1 : q.n);

// ---------- how well they know you ----------
export const KNOWN = [
  { at: 0, t: 'Just visiting', p: '' },
  { at: 15, t: 'Familiar face', p: 'The starter keeps a full tee time open for you.' },
  { at: 45, t: 'Known around here', p: 'The drink cart runs you a tab.' },
  { at: 90, t: 'Friend of the house', p: 'The pro gives you a free lesson every five nines.' },
  { at: 150, t: 'One of the regulars', p: 'Half off green fees, and your name goes on the bench.' },
];
export const TAB = 40, LESSON = 5, POCKET = 3;
const PAY = [20, 30, 45], WORTH = [10, 13, 16];
const day = () => new Date().toDateString(), hash = (t) => [...t].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);

export const faceIn = (c, who) => (who === 'desk' ? staffOf(c).starter.name : who === 'pen' ? 'Penny' : (localsOf(c).find((q) => q.id === who) || localsOf('quarry').find((q) => q.id === who) || {}).name || who);

export const Favors = {
  get fav() {
    const g = this.g;
    return g.fav || (g.fav = { on: [], done: {}, again: {} });
  },
  // open once you have been around four times
  get asked() {
    return this.nines > 3;
  },
  // everything there is to know about a card. id is course.who.number, course.who.again.day or dog.number
  favor(id) {
    const [c, who, i] = id.split('.');
    if (c === 'dog') {
      const q = HOUND[+who];
      return q && { id, c: 'mulligan', who: q[3], from: q[3] === 'walt' ? 'Walt' : faceIn('mulligan', q[3]), t: q[0], kind: q[1], n: q[2], ask: q[4], thx: q[5], dog: 1, k: q[6] && q[6].k, pay: 0, worth: 6 };
    }
    const L = (ASKS[c] || {})[who];
    if (!L) return null;
    const m = courseInfo(c).k, from = faceIn(c, who);
    if (i === 'x') {
      const [kind, n, ask] = AGAIN[(((hash(id) >>> 0) % AGAIN.length) + AGAIN.length) % AGAIN.length];
      return { id, c, who, from, t: 'If you are going out', kind, n, ask, thx: SURE[(hash(id) >>> 3) % SURE.length], pay: 10 * m, worth: 4, again: 1 };
    }
    const q = L[+i];
    return q && { id, c, who, from, t: q[0], kind: q[1], n: q[2], ask: q[3], thx: q[4], k: q[1] === 'ball' ? `r_${who}` : null, pay: PAY[+i] * m, worth: WORTH[+i] };
  },
  // up to three cards on the board at a course today, not counting the ones in your pocket
  pinned(c) {
    if (!this.asked) return [];
    const F = this.fav, L = ASKS[c], r = makeRng(hash(day() + c)), out = [];
    // the dog comes first, once you have done a thing or two for people
    if (HOUND.on && c === 'mulligan' && !this.d.dog && Object.keys(F.done).length >= 2) {
      const i = HOUND.findIndex((_, k) => !F.done[`dog.${k}`]);
      if (i >= 0) out.push(`dog.${i}`);
    }
    for (const who of Object.keys(L).map((w) => [r(), w]).sort((a, b) => a[0] - b[0]).map((q) => q[1])) {
      const i = L[who].findIndex((_, k) => !F.done[`${c}.${who}.${k}`]);
      if (i >= 0) out.push(`${c}.${who}.${i}`);
      else if (F.again[c] !== day()) out.push(`${c}.${who}.x.${hash(day()) >>> 0}`);
    }
    const ran = out.filter((id) => id.includes('.x.'));
    return out.filter((id) => !id.includes('.x.') || id === ran[0]).filter((id) => !F.on.some((q) => q.id === id)).slice(0, 3).map((id) => this.favor(id));
  },
  get carrying() {
    return this.fav.on.map((q) => { const f = this.favor(q.id); return f && { ...f, got: q.n || 0, at: q }; }).filter(Boolean);
  },
  takeOn(id) {
    const F = this.fav;
    if (F.on.length >= POCKET || F.on.some((q) => q.id === id)) return false;
    F.on.push({ id, n: 0 });
    this.save();
    return true;
  },
  drop(id) {
    this.fav.on = this.fav.on.filter((q) => q.id !== id);
    this.save();
  },
  // something happened. Returns the cards it moved: { f, got, done }
  did(kind, c, n = 1, arg) {
    const g = this.g;
    if (!g || !g.fav || !g.fav.on.length) return [];
    const out = [];
    for (const f of this.carrying) {
      if (f.kind !== kind || (f.c !== c && !ANYWHERE.includes(kind))) continue;
      if (kind === 'par' ? arg !== f.n : kind === 'under' ? arg > f.n : kind === 'long' ? arg < f.n : kind === 'win' ? arg !== f.n : kind === 'ball' ? arg !== f.k : kind === 'drop' ? arg !== f.n : false) continue;
      const want = need(f), was = f.at.n || 0;
      // a count that starts over every nine hands in the whole number each time
      f.at.n = ['fw', 'row', 'gir', 'one'].includes(kind) ? Math.max(was, n) : was + n;
      if (f.at.n === was) continue;
      const done = f.at.n >= want;
      out.push({ f, got: Math.min(f.at.n, want), want, done, up: done ? this.kept(f) : null });
    }
    if (out.length) this.save();
    return out;
  },
  // paid, thanked, and one more person who knows your name. Returns what that opened, if it did
  kept(f) {
    const F = this.fav;
    F.on = F.on.filter((q) => q.id !== f.id);
    if (f.again) F.again[f.c] = day();
    else F.done[f.id] = 1;
    F.sum = (F.sum || 0) + 1;
    this.g.money += f.pay;
    this.g.won += f.pay;
    return this.know(f.c, f.worth);
  },
  // forget what a nine-long one had got to. fw, row, gir and one only count inside one nine
  freshNine() {
    if (!this.g || !this.g.fav) return;
    this.g.fav.on.forEach((q) => { const f = this.favor(q.id); if (f && ['fw', 'row', 'gir', 'one'].includes(f.kind)) q.n = 0; });
  },

  // ---------- standing ----------
  standing(c) {
    return ((this.g && this.g.stand) || {})[c] || 0;
  },
  known(c) {
    const v = this.standing(c);
    return KNOWN.reduce((a, q, i) => (v >= q.at ? i : a), 0);
  },
  // people like you more, or less. Returns the step you reached when it is a new one
  know(c, v) {
    const g = this.g;
    if (!g) return null;
    const S = g.stand || (g.stand = {}), was = this.known(c);
    S[c] = Math.round(clamp((S[c] || 0) + v, 0, 999) * 10) / 10;
    const now = this.known(c), top = (g.top || (g.top = {}));
    if (now <= was || now <= (top[c] || 0)) return null;
    top[c] = now;
    return { c, i: now, ...KNOWN[now] };
  },
  // the drink cart will let you owe this much
  get tab() {
    return (this.g && this.g.tab) || 0;
  },
  credit(c) {
    return this.known(c) > 1 ? Math.max(0, TAB * courseInfo(c).k - this.tab) : 0;
  },
  runTab(v) {
    this.g.tab = this.tab + v;
    this.save();
  },
  // what comes off the top when you walk in
  settleTab() {
    const g = this.g, v = Math.min(g.money, this.tab);
    if (!v) return 0;
    g.money -= v;
    g.tab -= v;
    if (!g.tab) delete g.tab;
    this.save();
    return v;
  },
  // nines to go until the pro has time for you, or null when nobody has offered
  get lesson() {
    const g = this.g;
    if (!COURSES.some((c) => this.known(c.id) > 2)) return null;
    return g.taught === undefined ? 0 : Math.max(0, LESSON - ((g.rounds || 0) - g.taught));
  },
  teach(k) {
    if (this.lesson !== 0) return null;
    this.g.taught = this.g.rounds || 0;
    const v = this.rep(k, SESSION * 2.5);
    this.save();
    return v;
  },
};
