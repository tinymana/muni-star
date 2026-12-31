// Fabrizio. He works every course, there is no getting away from him, and he only wants to help. Do not be rude to him.
import { FABRIC, SKINS, HAIRCOL } from './human.js';

// recorded in this order, half in each take (tools/fab.py)
export const FAB = {
  g_mulligan: 'There you are! It’s me, Fabrizio! Same course, much better lighting.',
  g_coyote: 'The desert! For you, I came to the desert. My hair may never forgive you.',
  g_harbor: 'Fog. With this shirt. I ask you.',
  g_quarry: 'They sent me down a hole, darling. And I’m still the brightest thing in it.',
  g_lagoon: 'Finally! A golf course that dresses like me!',
  g_moon: 'You followed me to the moon. That’s not golf. That’s devotion.',
  again0: 'You again! Obsessed. I get it.',
  again1: 'Twice in one round? People will talk. I’ll start.',
  late: 'We have got to stop meeting at every single golf course.',
  ask: 'Hold still, darling. You need this.',
  power: 'This is the Fabrizio Thunder. You’re going to hit it into next week.',
  accuracy: 'The Fabrizio Arrow. One sip, and you’ll never see the trees again.',
  touch: 'The Velvet Fabrizio. For the hands. Gently. Gently!',
  putting: 'The Fabrizio Espresso. Tiny. Dangerous. Now look at that hole. Huge!',
  recovery: 'The Fabrizio Rescue. For people who live in the bushes. Hello!',
  take0: 'You’re welcome! I’m welcome! Everybody’s welcome!',
  take1: 'Look at you already! You’re glowing. That’s me.',
  shirt0: 'This? This old thing? I had it made this morning!',
  shirt1: 'Finally, somebody with eyes! Here. I’m making it a double.',
  rude0: 'Wow. Okay. Wow. I’m telling everybody.',
  rude1: 'And in those shoes. The nerve.',
  grudge0: 'Oh. It’s you. I have warm lemonade, and a long memory.',
  grudge1: 'I’d offer you something. But I’m still healing.',
  bill: 'That’ll be four dollars. And an apology. The apology is extra.',
  forgive: 'I can’t stay mad at you. I tried. I gave it a whole nine.',
  water: 'Water. With a slice of lemon, and a little bit of me.',
  lemon: 'The Fabrizio Fizz! It’s lemonade. But it believes in itself.',
  dog: 'The Frankfurter Fabrizio! It has a tiny umbrella. You’re welcome.',
  beer: 'One cold one. I dressed the can. It was naked.',
  cut: 'That’s three, my love. The next one is water, and we won’t discuss it.',
  broke: 'No money? Please! Your face is paying for it.',
  none: 'Nothing? Fine. I’ll just stand here, being incredible.',
  tip: 'For me? I’m buying a bigger hat!',
  plain: 'Beige. Interesting. Are you hiding from somebody?',
  loud: 'Now that is a shirt! Who dressed you? Was it me?',
  hat: 'The hat is doing everything. Let the hat play through!',
  socks: 'Those socks? With that? Brave. I love brave.',
  slides: 'Sandals. On a golf course. You absolute rebel.',
  lost: 'I heard about the balls you lost. The lake sent a thank you card.',
  good: 'I heard you were brilliant last time! I told everyone I taught you.',
  news0: 'I rated every cart on this course. They all lost.',
  news1: 'I asked them to paint the flags. Something with movement. They’re thinking about it.',
  news2: 'The ducks and I have an understanding. We’re both the prettiest thing out here.',
  home: 'Somebody called here looking for you. I said you were with me. Then I laughed for a while.',
  bye0: 'Go! Be fabulous! Keep your head down!',
  bye1: 'Swing like somebody’s watching. I am!',
};
export const HALF = 23;

// what cost you, and what he pours for it
export const NEED = { tee: 'accuracy', app: 'accuracy', short: 'touch', putt: 'putting', pen: 'recovery' };

const base = { sex: 'male', build: -0.1, muscle: 0.15, face: 2, age: 0.25, skin: SKINS[3], hair: 'swept', hairColor: HAIRCOL[0], stache: 1, eyes: '#4a2c17', shades: 2, hat: 'straw', hatColor: '#f7f0dc', hat2: '#e0407c', top: 'polo', shirt: '#e0407c', shirt2: '#f7d774', pattern: 'floral', out: 0, bottom: 'pants', bottomColor: '#f4efe2', kicks: 'golf', shoes: '#24a0a8', height: 1.02 };
// he dresses for the course
export const FAB_LOOK = {
  mulligan: base,
  coyote: { ...base, shirt: '#f07a5a', shirt2: '#24a0a8', kicks: 'boots', shoes: '#e0407c', bottomColor: '#7a3fa0' },
  harbor: { ...base, top: 'hoodie', shirt: '#7a3fa0', pattern: 'tiedye', hat: 'beanie', hatColor: '#f7d774', bottomColor: '#24a0a8' },
  quarry: { ...base, hat: 'hard', hatColor: '#e0407c', shirt: '#f7d774', shirt2: '#e0407c', pattern: 'argyle', bottomColor: '#7a3fa0', kicks: 'boots', shoes: '#f4efe2' },
  lagoon: { ...base, out: 1, bottom: 'shorts', bottomColor: '#24a0a8', shirt: '#f07a5a', shirt2: '#f7d774', kicks: 'slides', shoes: '#e0407c' },
  moon: { ...base, hat: 'none', shirt: '#c9b6ff', shirt2: '#ffffff', pattern: 'argyle', bottomColor: '#c9b6ff', shoes: FABRIC[0] },
};
export const FAB_CART = { body: '#e0407c', body2: '#f7d774', roof: '#24a0a8', seat: '#f7f0dc', bag: '#7a3fa0', pat: 'stripe', rim: 'white', fringe: 1, string: 1, flag: 1 };
