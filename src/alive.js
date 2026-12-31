// Somebody is always having a worse day than you. Voices carry across a golf course, so now and then you hear one from another hole.
// Nothing here is near you, asks anything of you, or happens while you are over the ball. The one exception is the leaf blower.
import { MOWN } from './mower.js';

const SAID = {
  y00: 'That squirrel stole my nuts!', y01: 'Which one of you parked in the bunker?', y02: "That's a seven! That was never a five!", y03: "My back! No, I'm fine! My back!", y04: 'Who brings soup to a golf course?', y05: 'That cactus came out of nowhere!',
  y10: 'Stop filming me, Kevin!', y11: "There's a bee! Where's the bee? Where did the bee go?", y12: 'I meant to do that!', y13: 'The duck is looking at me, Gary.', y14: "Don't look down! I looked down!", y15: 'I can see my house from here!',
  y20: "Honey? The cart's in the lake again!", y21: "It's not lost! It's resting!", y22: 'I quit! I quit this game! See you Tuesday!', y23: "That's my sandwich! Hey! Hey!", y24: 'That log just blinked!', y25: 'The fog ate my ball!',
  y30: 'Put your shirt back on, Dale!', y31: 'You cannot putt with a nine iron, Larry!', y32: 'Has anybody seen my other shoe?', y33: "Somebody tell that goose he's not a member!", y34: 'Did you just hug a tree? Did it help?', y35: 'In space, nobody can hear you triple bogey!',
};
// some of them only make sense in one place
const ONLY = { y00: 'mulligan harbor', y05: 'coyote', y13: 'mulligan harbor lagoon', y14: 'quarry', y15: 'quarry moon', y20: 'mulligan quarry lagoon', y24: 'lagoon', y25: 'harbor', y33: 'mulligan harbor lagoon', y34: 'mulligan harbor quarry', y35: 'moon', y11: 'mulligan coyote harbor quarry lagoon' };
const YARDS = ['mulligan', 'coyote', 'harbor'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Alive {
  constructor(G) {
    this.G = G;
    const r = G.round, id = G.course.id;
    this.r = r.alive || (r.alive = { left: 3 + (Math.random() < 0.4 ? 1 : 0), blow: Math.random() < 0.3 ? 1 + Math.floor(Math.random() * 7) : -1, mow: MOWN.includes(id) && !((r.plan || {}).mow >= 0) ? Math.floor(Math.random() * 8) : -1 });
    this.wait = 30 + Math.random() * 45;
    G.sfx.sheet('yell');
    G.sfx.sheet('odd');
    this.lawn();
  }
  // somebody cutting grass a hole or two away
  lawn() {
    const r = this.G.round;
    this.G.sfx.distant({ mower: r && (r.i === this.r.mow || r.i === this.r.mow + 1) ? 0.13 : 0 });
  }
  hole() {
    this.lawn();
  }
  dispose() {
    this.G.sfx.distant({});
  }
  // free to be interrupted
  get still() {
    const G = this.G;
    return ['walk', 'drive'].includes(G.state) && G.teed && !G.stuck_ && !G.sfx.talking && !G.callOn && G.t > (G.sayEnd || 0) + 1.2 && !(G.penny && (G.penny.open || G.penny.chatty)) && !(G.ahead && G.ahead.blocked) && !(G.upT > 0);
  }
  tick(dt) {
    const G = this.G, r = G.round;
    if (!r) return;
    // there is a leaf blower on every golf course, and it has been waiting for you
    if (this.r.blow === r.i && G.state === 'back' && G.sw.pull > 0.45 && r.mode === 'casual' && G.club.head === 'wood') {
      this.r.blow = -1;
      if (YARDS.includes(G.course.id)) G.sfx.yell('blower', this.bearing(Math.random() * 6.28), 0.5, 'odd');
    }
    if (this.r.left < 1) return;
    this.wait -= dt;
    if (this.wait > 0 || !this.still) return;
    this.wait = 70 + Math.random() * 80;
    this.r.left--;
    this.shout();
  }
  shout() {
    const G = this.G, id = G.course.id, heard = G.career.d.heard || (G.career.d.heard = []), a = Math.random() * 6.28, pan = this.bearing(a), far = 0.5 + Math.random() * 0.3;
    if (id !== 'moon' && Math.random() < 0.1) {
      if (G.sfx.yell('snore', pan, 0.55, 'odd')) G.say('Somebody is asleep in a cart over there.', 3000);
      return;
    }
    // a line of their own from here comes up twice as often, and nothing repeats until you have heard most of them
    const fit = Object.keys(SAID).filter((k) => !ONLY[k] || ONLY[k].split(' ').includes(id)), fresh = fit.filter((k) => !heard.includes(k)), L = (fresh.length ? fresh : fit).flatMap((k) => (ONLY[k] && ONLY[k].split(' ').length < 3 ? [k, k] : [k])), k = pick(L);
    heard.push(k);
    while (heard.length > 14) heard.shift();
    const go = () => {
      if (G.round && G.sfx.yell(k, pan, far)) G.say(`\u201c${SAID[k]}\u201d`, 1800 + SAID[k].length * 50);
    };
    if (k === 'y00' && G.sfx.yell('squirrel', pan, 0.5, 'odd')) setTimeout(go, 900);
    else go();
  }
  // where a sound from over there sits between your ears
  bearing(a) {
    const d = this.G.camYaw || 0;
    return Math.sin(d - a) * 0.8;
  }
  // over the fence and into somebody's yard
  yard() {
    if (YARDS.includes(this.G.course.id)) setTimeout(() => this.G.sfx.yell('yard', (Math.random() - 0.5) * 1.2, 0.6, 'odd'), 1700);
  }
}
