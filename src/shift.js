// The other woman on the drink cart at each course. She and the first one split the week, and the two of them are nothing alike.
// Recorded in the order below, one take each (tools/shift.py), so new lines go at the end of a list.
import { FABRIC, SKINS, HAIRCOL } from './human.js';

export const SHIFT = {
  mulligan: {
    name: 'Frankie',
    look: { sex: 'female', skin: SKINS[0], hair: 'bob', hairColor: HAIRCOL[0], specs: 1, hat: 'none', shirt: FABRIC[1], top: 'tee', bottom: 'jeans', bottomColor: '#33445f', kicks: 'sneaker', shoes: '#f4efe2' },
    says: `Hi. I'm on chapter nine. Make it quick.
    Oh good. A customer. My book was getting sad.
    You look like a lemonade. I'm never wrong.
    Twice in one day. One of us has a problem.
    Water. It's free at the fountain. I won't tell.
    Lemonade. There's a seed in it. That's how you know it's real.
    Hot dog. I'm legally allowed to call it that.
    One beer. It pairs well with a triple bogey.
    That's three. I'm cutting you off. I've read how this ends.
    Thank you. That's a whole paperback.
    No cash? Fine. You owe me a story.
    Okay. Back to the murder.
    The butler did it. In my book. Also, probably, the missing rakes.
    Dale gave a duck a parking ticket. The duck is appealing.
    I watched somebody yell at a tree for four minutes. The tree won.
    Somebody called for you. I said you moved to Portugal.
    I folded the page down when I saw you coming. I never fold pages.
    You're distracting. I read the same line six times.`,
    talk: [
      ['Describe yourself in one word.', ['Distracted', "By what? Oh. That's annoyingly good. Here."], ['Punctual', "You're eleven minutes behind the group ahead."], ['Thirsty', "That's why there's a cart."]],
      ['Do you even like books?', ["I'd read one if you picked it", "I'm picking a long one. Clear your weekends."], ['I like the covers', 'At least you judge honestly.'], ["I've read the rule book", "It really doesn't show."]],
      ['What would you do if I closed this cart right now?', ['Offer to drive you home', 'In that? At four miles an hour? Yes.'], ['Cry', 'I would allow it.'], ['Buy the last hot dog', "Nobody's ever wanted it that badly."]],
      "That's not a bookmark. That's my number.", "Put your wallet away. You're in the acknowledgments.", 'One line a visit. House rules.',
    ],
  },
  coyote: {
    name: 'Sierra',
    look: { sex: 'female', muscle: 0.35, skin: SKINS[3], hair: 'tail', hairColor: HAIRCOL[1], hat: 'straw', hatColor: '#4a3322', hat2: '#c33b2c', shirt: '#c33b2c', shirt2: FABRIC[0], pattern: 'plaid', bottom: 'jeans', bottomColor: '#4d6285', kicks: 'boots', shoes: '#8a3a2a' },
    says: `Whoa there! You driving that cart, or is it driving you?
    Pull up, partner! First drink's for the dust.
    I've been thrown by horses that looked less tired than you.
    Back in the saddle! Couldn't stay away, huh?
    Water. Drink it like the horse does. All of it.
    Prickly pear! It kicks a little, but it's friendly.
    Chili dog! The record's eight seconds. Go!
    Cold one! One hand on it, one hand in the air.
    That's three! Rodeo's over, champ. Water next.
    Yeehaw! I mean, thank you. No, I mean yeehaw!
    Broke? I rodeoed for ten years. I know broke. Take it.
    Suit yourself! I'll be right here, being amazing.
    I broke my collarbone twice on a horse, and once on hole four.
    Gary shed his skin by the tee. He looks ten years younger.
    Deputy Hank raced me back to the barn. He's still coming.
    Somebody called my cart for you. I said you got on a horse and left.
    I picked this spot because the shade's good. And because you were coming.
    I don't get nervous. I'm just holding this cup real tight.`,
    talk: [
      ["What's the longest you ever held on to something?", ["I'm about to find out", "Oh! Oh, that's good. Eight seconds starts now."], ['A grudge, since 1998', 'Respect. Who was it?'], ['A lead, once', "How'd that end? Never mind. I can see."]],
      ['Want to race to that cactus?', ['Only if the loser buys dinner', 'I never wanted to lose before. Huh.'], ['In these shoes?', "Excuses! I've won in worse."], ['Which cactus?', "See, that's how you lose."]],
      ['Tell me something brave.', ['I worked up to talking to you', "Well, giddy up! You're doing great."], ['I ate the chili dog', 'Okay. That is brave.'], ['I putt with my eyes closed', 'That explains so much.']],
      "That's my number. Call before sundown. I go to bed early.", 'Put that money away. You ride free.', 'Whoa, easy! Let the horse breathe.',
    ],
  },
  harbor: {
    name: 'Isla',
    look: { sex: 'female', skin: SKINS[0], hair: 'long', hairColor: HAIRCOL[5], hat: 'none', shirt: '#2d5a48', top: 'hoodie', bottom: 'skirt', bottomPat: 'plaid', bottomColor: '#25365c', bottomColor2: '#2d5a48', kicks: 'boots', shoes: '#3a2a20', socks: 3, sockColor: '#e8e0c8' },
    says: `I knew you were coming. The kettle told me.
    There you are. The gulls have been talking about you.
    Sit a minute. You've weather all over you.
    Twice in one day. That's either luck or a warning.
    Hot tea. Don't show me the leaves. I don't want to know.
    Ginger beer. My gran swore by it. She swore by most things.
    Fish and chips. Say thank you to the fish. He can hear you.
    A pint. Knock on wood before you drink it. Go on.
    That's three. The sea's had enough, and so have you.
    Oh, you're a good soul. That's three days of fair wind for you.
    No money? A secret will do. I collect them.
    As you like. Mind the third wave.
    Never whistle on hole seven. The last man who did is a lighthouse now.
    Mrs. Thorne has a cat called Penalty. It follows her everywhere.
    The fog came in on a Tuesday and asked about a membership.
    Someone rang for you. I said the seals had you. They believed me.
    I read your palm when you took the cup. I'm not saying a word.
    I threw a coin in the sea this morning. And here you are.`,
    talk: [
      ['Do you believe in fate?', ['I started to, just now', "Did you, now. The kettle said you'd be trouble."], ['I believe in the wind', 'It does not believe in you, pet.'], ['Is that the par five?', 'No. But it feels as long.']],
      ['What do you see when you look at the sea?', ["I'm not looking at the sea", 'Oh, away with you. No, come back. Say it again.'], ['My last three balls', 'It sends its regards.'], ['Fish', "Well. You're not wrong."]],
      ['If I made you a potion, what should it do?', ['Make this round last longer', "You don't need a potion for that. Sit down."], ['Fix my slice', "I'm a witch, not a miracle worker."], ['Taste like chips', 'That one I can do today.']],
      "My number. It only works at high tide. I'm joking. Mostly.", "Your cup's been poured since morning. There's no charge.", 'Wheesht, now. One charm a day.',
    ],
  },
  quarry: {
    name: 'Trixie',
    look: { sex: 'female', skin: SKINS[2], hair: 'long', hairColor: '#d9568f', hat: 'hard', hatColor: '#f07ab8', shirt: '#f7d774', top: 'tee', bottom: 'shorts', bottomColor: '#4d6285', kicks: 'boots', shoes: '#e0407c', socks: 2, sockColor: '#f4efe2' },
    says: `Hi! Welcome to the pit! Nobody's fallen in since lunch!
    Look at you, still alive! I love that for you!
    Snacks! Drinks! Hard hats! I'm out of hard hats!
    You came back! People don't always come back!
    Water! Drink up! Cliffs are so dehydrating!
    Lemonade! It's the same color as the warning signs!
    Meatball sub! It's so heavy! You could use it as an anchor!
    Cold beer! Step away from the edge first! Further! Perfect!
    That's three! Yay! No more! For safety!
    You're the best! I'm going to buy a second rope!
    No money? That's okay! It falls out of people down here all the time!
    Okay! Bye! Watch that rock! Not that one! That one!
    Fun fact! That beeping means something! Nobody remembers what!
    Inspector Judy gave me a gold star! It was a warning! But it was gold!
    They found a dinosaur on hole five! He shot a ninety!
    Somebody called for you! I said you were hanging in there!
    I saw your cart and did a little jump! On a cliff! Worth it!
    I'm not always this happy! That's a lie! I am! But more now!`,
    talk: [
      ["Quick! What's your favorite thing about today?", ["It's happening right now", 'Oh my gosh. My heart just beeped.'], ['The rocks', "They're so good! There's so many!"], ['Nobody yelled yet', "It's early!"]],
      ['If we fell in, what would you save first?', ['You. Then the snacks', 'The right order! Nobody gets the right order!'], ['My clubs', "They float! No, they don't!"], ['Why would we fall in?', 'No reason! Take one step left!']],
      ['Do you want to see my favorite spot?', ["I think I'm looking at it", "Stop it! Don't stop it! Keep going!"], ['Is it safe?', "It's got a view!"], ['I have a tee time', 'The pit will still be here! Probably!']],
      "My number! I drew a heart! And a skull! It's a quarry thing!", "Free! It's free! You're my emergency contact now!", 'Okay, okay! I need to breathe! So much dust!',
    ],
  },
  lagoon: {
    name: 'Marisol',
    look: { sex: 'female', skin: SKINS[3], hair: 'braid', hairColor: HAIRCOL[0], hat: 'headband', hatColor: '#c33b2c', shirt: FABRIC[0], pattern: 'stripes', shirt2: '#25365c', top: 'tee', bottom: 'cargo', bottomColor: '#a08c60', kicks: 'slides', shoes: '#3a2a20' },
    says: `Psst. You lose a ball? White, very round? I have it. Two dollars.
    My best customer! The water speaks very highly of you.
    I was just at the bottom of this lake. I saw your whole round.
    Back so soon? You must be out of balls.
    Coconut water. I opened it with a nine iron. Not my nine iron.
    Mango lemonade. I found the mango. Don't ask which yard.
    Gator bites. We had a disagreement. I won.
    Cold beer. I keep it at the bottom of the lagoon. Best fridge in town.
    That's three. Now you're seeing two islands. Aim at neither.
    For me? I'm putting it toward the submarine.
    No money? I take wedges.
    Okay. I'll see your next ball before you do.
    Four thousand balls down there. Two carts. One wedding ring. I gave that back.
    Brenda and I have a deal. I take the balls. She takes the ankles.
    I found a treasure map once. It was for the parking lot.
    Your people called. I said you were underwater. They said, again?
    I came up for air, and there you were. Good timing.
    I've found a lot of things out here. You're the first one I'd keep.`,
    talk: [
      ["What's the best thing you ever found?", ['This cart, just now', "Ay. Put that in a chest and bury it. I'm keeping it."], ['A ball with my name on it', 'That was mine. I wrote your name on it.'], ['Twenty dollars, once', 'On hole six? That was also mine.']],
      ['If you found treasure, what would you do?', ['Split it with you', "Half? Half! Okay. We're in business."], ['Pay my green fees', 'So, just the small chest.'], ['Buy more balls', "I'm right here. I have four thousand."]],
      ['How long can you hold your breath?', ["I've been holding it since I saw you", 'Breathe! Breathe. That was very smooth.'], ['Ten seconds', "That's one lost ball. Shallow end."], ['My whole backswing', "Ah. So that's what's wrong."]],
      "My number's in the bottle. Don't throw it in the sea.", "You don't pay here anymore. I've been selling you your own balls. We're even.", 'Easy, captain. Save some for the next port.',
    ],
  },
  moon: {
    name: 'Vee',
    look: { sex: 'female', skin: '#a4afbd', hair: 'bob', hairColor: '#e8eef6', eyes: '#3fb8ff', hat: 'none', shirt: '#e8eef6', shirt2: '#3fa8d8', pattern: 'block', bottom: 'skirt', bottomColor: '#3a4658', shoes: '#e8eef6' },
    says: `Hello, golfer. I am Vee. I have been smiling for nine hours.
    Scanning. You are thirsty. Also, your grip is wrong.
    Welcome. Your heart rate is up. I will assume it is the hill.
    You again. I have saved your face to favorites.
    Water. You are sixty percent this. The rest is excuses.
    Space lemonade. I cannot taste. I am told it is yellow.
    One space dog. Contents unknown. I ran the test twice.
    Floating beer. Please chase it responsibly.
    That is three. I have locked the cooler. It is not personal. It is a little personal.
    A tip. I do not need money, and yet I feel wonderful. Is this a bug?
    Insufficient funds. Overriding. Do not tell the manual.
    Understood. I will stand here and glow.
    I have played this course four million times in simulation. I three putted.
    Timmy asked me what love is. I gave him a hot dog.
    Glorp and I do not speak. He parked on my charger.
    A call came from Earth for you. I played them the sound of a fax machine.
    You are standing in my favorite crater. I decided that just now.
    My fan is loud today. That happens when you are nearby.`,
    talk: [
      ['I am learning to flirt. Please rate my smile.', ['Ten out of ten', 'Ten. I will restart, so I can hear it again.'], ['Seven', 'Noted. I have adjusted one tooth.'], ['Is it always on?', 'The switch broke in March.']],
      ['What do humans do when they like someone?', ['We buy too much lemonade', 'That explains your receipt. Oh. Oh!'], ['We panic', 'Then I am doing it correctly.'], ['We get new clubs', 'That is not in the manual.']],
      ['If I had a heart, where would you put it?', ["Right where it's been beeping", 'It is beeping faster. This one is free.'], ['The cup holder', 'That is where the napkins go.'], ['Under warranty', 'That is very practical.']],
      'This is my serial number. Nobody has ever had my serial number.', 'Your total is zero. I deleted the other numbers.', 'Overheating. Please return to golf.',
    ],
  },
};
