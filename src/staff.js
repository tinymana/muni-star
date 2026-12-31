// Who works where. Every course has its own starter, its own marshal and its own people on the drink cart, and they do not
// talk alike. Mulligan's are Walt, Dale, Penny and Beau, whose words live in audio.js, main.js and lines.js. The recordings
// follow the order of the words here (tools/staff.py reads this file), so new lines go at the end of a list.
import { FABRIC, SKINS, HAIRCOL, EYES } from './human.js';
import { SHIFT } from './shift.js';

const split = (keys, text) => Object.fromEntries(keys.split(' ').map((k, i) => [k, text.trim().split('\n')[i].trim()]));
export const KEYS = {
  a: 'hello skins open range number cartup tip climb noclub marshal carts fixed ace eagle birdie par bogey double record champ pickup lip divot main flag dance good play',
  b: 'wood timber path sand long rough ob wet going lost0 lost1 sunk rolling breakfast pot short0 short1 long0 high0 low0 push pull lazy quick over dawn twi walk reg0 reg1 reg2',
  law: 'who call paid talk pass double broke out again horn',
  cart: 'hi0 hi1 hi2 back water lemon dog beer cut tip broke none say0 say1 say2 home free0 free1',
};
const F = 'a a0 a1 a2 b b0 b1 b2 c c0 c1 c2 number sweet enough';
const who = (name, o) => ({ name, look: { hat: 'cap', bottom: 'pants', ...o } });

export const STAFF = {
  mulligan: { starter: who('Walt', { sex: 'male' }), law: who('Dale', { sex: 'male' }), f: who('Penny', { sex: 'female' }), m: who('Beau', { sex: 'male' }), menu: { water: 'Water', lemon: 'Lemonade', dog: 'Hot dog', beer: 'Cold beer' } },
  coyote: {
    starter: who('Jo', { sex: 'female', age: 0.8, skin: SKINS[1], hair: 'long', hairColor: HAIRCOL[6], hat: 'straw', hatColor: '#d8bd84', shirt: FABRIC[3], bottomColor: '#4d6285', bottom: 'jeans' }),
    law: who('Deputy Hank', { sex: 'male', age: 0.8, skin: SKINS[1], stache: 1, hairColor: HAIRCOL[6], hat: 'straw', hatColor: '#e8e0cc', shirt: FABRIC[10], bottomColor: '#4a3322', kicks: 'boots', shoes: '#5d3a20' }),
    f: who('Maisy', { sex: 'female', skin: SKINS[1], hair: 'braid', hairColor: HAIRCOL[4], hat: 'straw', hatColor: '#d8bd84', shirt: FABRIC[9], bottom: 'shorts', bottomColor: '#5d7699', kicks: 'boots', shoes: '#7a4a28' }),
    m: who('Boone', { sex: 'male', muscle: 0.4, skin: SKINS[2], hairColor: HAIRCOL[3], beard: 0.5, hat: 'straw', hatColor: '#8a6a42', shirt: FABRIC[2], pattern: 'plaid', shirt2: FABRIC[0], bottom: 'jeans', bottomColor: '#3d5478' }),
    menu: { water: 'Water', lemon: 'Prickly pear lemonade', dog: 'Chili dog', beer: 'Cold beer' },
  },
  harbor: {
    starter: who('Alistair', { sex: 'male', age: 1, skin: SKINS[0], bigBeard: 1, hairColor: HAIRCOL[7], hat: 'flat', hatColor: '#6b6658', shirt: FABRIC[4], top: 'hoodie', bottomColor: '#5a5f66' }),
    law: who('Mrs. Thorne', { sex: 'female', age: 0.7, skin: SKINS[0], hair: 'bun', hairColor: HAIRCOL[6], hat: 'none', shirt: FABRIC[7], bottom: 'skirt', bottomColor: '#3a3f4a', pattern: 'plaid', shirt2: FABRIC[0] }),
    f: who('Ruby', { sex: 'female', skin: SKINS[4], hair: 'curly', hairColor: HAIRCOL[0], hat: 'beanie', hatColor: FABRIC[6], shirt: FABRIC[4], top: 'hoodie', bottomColor: FABRIC[1] }),
    m: who('Declan', { sex: 'male', skin: SKINS[0], hairColor: HAIRCOL[5], beard: 0.9, hat: 'beanie', hatColor: '#2d5a48', shirt: FABRIC[0], top: 'hoodie', bottom: 'jeans', bottomColor: '#33445f' }),
    menu: { water: 'Hot tea', lemon: 'Ginger beer', dog: 'Fish and chips', beer: 'Pint' },
  },
  quarry: {
    starter: who('Sal', { sex: 'male', build: 0.7, skin: SKINS[2], stache: 1, hairColor: HAIRCOL[0], hat: 'hard', hatColor: '#f2c230', shirt: '#e8732c', out: 1, bottomColor: '#3c4654', bottom: 'jeans' }),
    law: who('Inspector Judy', { sex: 'female', skin: SKINS[3], hair: 'bob', hairColor: HAIRCOL[1], hat: 'hard', hatColor: '#f4f1e6', shirt: '#cfe03a', shades: 1, bottomColor: FABRIC[1] }),
    f: who('Roxy', { sex: 'female', muscle: 0.4, skin: SKINS[1], hair: 'tail', hairColor: HAIRCOL[5], hat: 'headband', hatColor: '#c33b2c', shirt: FABRIC[1], top: 'tee', bottom: 'cargo', bottomColor: '#6b6246' }),
    m: who('Macca', { sex: 'male', muscle: 0.3, skin: SKINS[1], hair: 'mullet', hairColor: HAIRCOL[4], stache: 1, hat: 'capB', hatColor: '#25365c', shirt: '#e8732c', top: 'tee', bottom: 'cargo', bottomColor: '#3c4654', kicks: 'boots', shoes: '#8a5a2e' }),
    menu: { water: 'Water', lemon: 'Lemonade', dog: 'Meatball sub', beer: 'Cold beer' },
  },
  lagoon: {
    starter: who('Miss Odette', { sex: 'female', build: 0.7, age: 0.9, skin: SKINS[5], hair: 'bun', hairColor: HAIRCOL[6], hat: 'straw', hatColor: '#f0e6cc', shirt: '#7a3fa0', pattern: 'floral', shirt2: '#f2c230', bottom: 'skirt', bottomColor: '#f4efe2' }),
    law: who('Ranger Mick', { sex: 'male', age: 1, skin: SKINS[2], hairColor: HAIRCOL[7], beard: 1, hat: 'straw', hatColor: '#6e5a38', shirt: FABRIC[10], bottom: 'shorts', bottomColor: '#a08c60', socks: 3, sockColor: '#e8e0c8', kicks: 'boots', shoes: '#5d3a20' }),
    f: who('Coco', { sex: 'female', skin: SKINS[4], hair: 'long', hairColor: HAIRCOL[0], hat: 'none', shirt: '#24a0a8', top: 'tee', bottom: 'skirt', bottomColor: '#f07a5a', kicks: 'slides', shoes: '#f4efe2' }),
    m: who('Kai', { sex: 'male', muscle: 0.4, skin: SKINS[4], hair: 'long', hairColor: HAIRCOL[0], hat: 'none', shirt: '#2e7fc2', out: 1, pattern: 'floral', shirt2: '#f7d774', bottom: 'shorts', bottomColor: '#f4efe2', kicks: 'slides', shoes: '#17181b' }),
    menu: { water: 'Coconut water', lemon: 'Mango lemonade', dog: 'Gator bites', beer: 'Cold beer' },
  },
  moon: {
    starter: who('Timmy', { sex: 'male', build: -0.7, skin: SKINS[0], hairColor: HAIRCOL[5], specs: 1, hat: 'none', shirt: FABRIC[0], bottomColor: '#3c4654' }),
    law: who('Glorp', { sex: 'male', build: -0.4, skin: '#7fb36a', hair: 'bald', hat: 'none', head: 'alien', shirt: '#33284e', bottomColor: '#33284e', shoes: FABRIC[1] }),
    f: who('Nova', { sex: 'female', skin: SKINS[1], hair: 'long', hairColor: '#b9a8e8', hat: 'none', shirt: '#4a3b8f', bottom: 'skirt', bottomColor: '#9cc3dd' }),
    m: who('Captain Cosmo', { sex: 'male', muscle: 0.5, skin: SKINS[3], hairColor: HAIRCOL[6], stache: 1, hat: 'none', shirt: '#e6e2d8', pattern: 'block', shirt2: '#c33b2c', bottomColor: '#e6e2d8' }),
    menu: { water: 'Water pouch', lemon: 'Space lemonade', dog: 'Space dog', beer: 'Floating beer' },
  },
};

// ---------- the starters ----------
const A = {
  coyote: `Coyote Wash. Drink water. If it rattles, let it have the ball.
    Skins? Bring cash. I don't take feelings.
    City Open today. Act like you've been somewhere.
    Hit every club three times and write it down. Nobody ever does.
    There's a number on that board. It's been lonely.
    The kid brought your cart up. He's proud of it.
    Five bucks? Fine. I'll show you once.
    You moved up the board. Don't get weird about it.
    Your clubs are on the cart, genius.
    Over here, sugar. It's right here.
    Hey! Cart! Off! The green!
    Look at that. Somebody was raised right.
    That's a hole in one! Everybody scream!
    Eagle! Well, I'll be darned.
    Birdie. Don't let it go to your head.
    Par. I'll allow it.
    Bogey. It happens to the best of them, and also you.
    Double. We don't have to talk about it.
    That's the course record! Get the chalk!
    Your city champion. Lord help us.
    Pick it up, honey. We've all seen enough.
    Ooh. That hole spit it right out.
    It's in somebody's divot. Thank your neighbor.
    Right down the middle. Who are you?
    That never looked at anything but the flag.
    Might be on the green. Don't hug me yet.
    That was pretty. I'm as surprised as you.
    That'll do.`,
  harbor: `Fog Harbor. The wind has been undefeated since 1962.
    Skins, is it? I shall fetch the tin.
    City Open today. Comb your hair. The wind will undo it.
    Three swings with every club. Write it down. The wind will laugh, but write it down.
    There is a number on that board. It has begun to gather dust.
    The lad's brought your cart round.
    Five dollars? Very well. Come closer.
    You've gone up the board. Mind the altitude.
    Your clubs are on the cart, dear friend.
    Over here. Just beside my foot.
    Carts off the greens! Have you no mother?
    Mended. The grass thanks you.
    In the hole! In one! Ring the bell!
    An eagle! In this weather!
    Birdie. Quite lovely.
    Par. A fine and honest number.
    Bogey. The sea takes its share.
    Double bogey. We shall not write songs about it.
    That is the course record! I must sit down.
    Your city champion! Long may it last.
    Pick it up. Nobody will think less of you. Much less.
    Oh, cruel. It looked in and walked away.
    In a divot, I'm afraid. Somebody's shame, and your problem.
    Straight as a church.
    Right at the flag, all the way.
    That may well be aboard.
    Well struck. Very well struck.
    That will do nicely.`,
  quarry: `The Old Quarry. Hard hats are optional. So are knees.
    Skins? Now you're talking. Nobody saw nothing.
    City Open today. Wear a clean shirt. Look alive.
    Three with every club. Write it down. Don't make me ask twice.
    You see that number on the board? I want it gone.
    The kid brought your cart. Don't put it over the edge.
    Five bucks? For you, sure. You didn't hear it from me.
    You're movin' up. People are talking.
    Your clubs are on the cart. What are you, lost?
    Over here, boss. It's right here.
    Hey! Get that cart off my green!
    Beautiful. That's craftsmanship.
    Hole in one! Are you kiddin' me? Drinks! On them!
    Eagle! Somebody call my mother!
    Birdie. That's good work.
    Par. Solid. Like concrete.
    Bogey. Forget about it.
    Double. We bury that one here.
    That's the record! Shut the whole place down!
    The champ! Show some respect!
    Pick it up. It's becoming a thing.
    Get outta here! That was in!
    Somebody left a hole, and you're in it. I'll find out who.
    Right down the middle. Like a professional.
    All over the flag. All over it.
    That could be on the green. I'm not a lawyer.
    Gorgeous. Frame it.
    Yeah. We can work with that.`,
  lagoon: `Lost Ball Lagoon, baby. I hope you brought a dozen.
    Skins? Ooh. The gators like to watch that one.
    City Open today. Wear something you can swim in.
    Hit every club three times, sweetheart, and write it down.
    That number on the board has been bothering me for years.
    The boy brought your cart up. I wiped the seat.
    Five dollars? Bless you. Now listen close.
    Look at you, climbing that board. I'm telling everybody.
    Your clubs are on the cart, baby.
    Over here, sweetheart. Watch your toes.
    Get that cart off my green! I love you, but get it off!
    There. Good as Sunday.
    Hole in one! Oh, my word! Somebody fan me!
    An eagle! Hallelujah!
    Birdie. I felt that one coming.
    Par. That's a lovely little number.
    Bogey. You're still pretty to me.
    Double. Come here. You need some pie.
    That's the course record! I'm calling my sister!
    Our city champion! I always knew!
    Pick it up, baby. Let's go have a snack.
    Oh no! It kissed the rim and left.
    You're in somebody's old divot. Shame on them.
    Right down the middle, smooth as gravy.
    That ball is in love with that flag.
    That might be dry. Say a prayer.
    Mm-mm. That was delicious.
    That'll do just fine.`,
  moon: `Tranquility Muni. Please don't ask me how you're breathing.
    Skins? Is that safe? Okay. Okay, that's fine.
    City Open today. There are, um, nine people watching. That's a lot for us.
    Three with every club. Please write it down. I lost the last chart.
    That number on the board? It's been up there since the landing.
    Your cart's here. Do not turn it upside down. Again.
    Five dollars? Oh. Nobody's ever tipped me. Okay, come here.
    You're going up the board! Up is relative, but still!
    Your clubs are on the cart. I checked. Twice.
    Over here! It's right here! I'm waving!
    Carts off the green! It took us nine years to grow that!
    Fixed. The moon says thanks. I assume.
    Hole in one! Oh my gosh! Is anybody recording?
    Eagle! I mean, there are no birds here, but eagle!
    Birdie! I'm putting that in the log.
    Par. All systems normal.
    Bogey. That's within tolerance.
    Double. I'm going to mark that down as weather.
    That's the record! I'm not crying! It's the pressure!
    Your city champion! Of the whole moon!
    Um, please pick it up. We're low on air.
    No! It orbited! It orbited the hole!
    You're in a divot. It might be from 1971.
    Right down the middle! The trajectory is perfect!
    Locked on to the flag!
    That could be a landing. Stand by.
    That was so good. I have chills. It's also very cold.
    That's acceptable. No, that's good.`,
};
const B = {
  coyote: `That tree didn't do a thing to you.
    Tree!
    Cart path! Look at it go!
    That's sand. We've got plenty.
    I don't know what that was aimed at.
    In the scratchy stuff. Mind your ankles.
    Gone. That belongs to the lizards now.
    You found the only water in the desert.
    It's still going. Somebody stop it.
    Somebody's been crying about that ball. Thank you.
    You brought it back? I don't know what to do with my face.
    Is that my cart in the water? In a desert?
    Your cart's leaving without you!
    Go again. That one was just to wake up.
    That's the whole ace pot! Somebody hold me!
    Short. The hole's not coming to you.
    You could've mailed it closer.
    Slow down. It's a putt, not a getaway.
    Missed high. At least you've got pride.
    Low side. That one never had a chance.
    Pushed it. Swing at the target, not next to it.
    Pulled it. Your shoulders left early.
    You quit on that one. It knew.
    Too quick. Where's the fire?
    Easy. You're not killing snakes.
    First one out. Shake your shoes before you put them on.
    Last tee time. It's been a long day. Ignore the footprints.
    Walking? In this heat? That's between you and the buzzards.
    Name? Doesn't matter. You're up.
    Well, look who keeps coming back.
    Your spot's open, sugar. I told the others to go play tennis.`,
  harbor: `Trees have opinions.
    Tree!
    Off the path! Marvelous bounce!
    The pot bunker. Say hello to the others.
    That has gone to visit relatives.
    In the long grass. Bring a lantern.
    Out of bounds. Let us remember it fondly.
    The sea has it now. The sea has all of them.
    It's still going. The wind likes you today.
    A gentleman wept over this ball. Thank you.
    You returned it? I may write to the newspaper.
    Is that one of our carts? In the harbor?
    Your cart has set sail without you!
    Have another. The first tee is no place for truth.
    The ace pot! All of it! Good heavens!
    Short. The hole is not a magnet.
    Timid. The cup does not bite.
    Good grief. Did you aim for Scotland?
    The high side. A dignified miss.
    The low side. We do not speak of the low side.
    Pushed. The hands were late to dinner.
    Pulled. The shoulders were early.
    You let up. The wind smelled it.
    Too quick. Breathe. The sea has been here for ages.
    Too much. We are not splitting logs.
    First out. Careful, the fog is still asleep.
    Last tee time. The course is tired, and so am I.
    Walking? Splendid. The only proper way.
    And you are? Never mind. Off you go.
    Ah. You again. I was hoping.
    Your usual time, my friend. I kept the tourists off it.`,
  quarry: `You hit a tree. The tree won.
    Tree! Heads up!
    Off the path! Look at that bounce!
    In the sand. We dug that one ourselves.
    Where's that going? I got people over there.
    In the rough. Nobody looks good in there.
    That's gone. It was never here.
    In the lake. That's a long way down.
    It's still rollin'. Who greased this place?
    You found it? The guy's been a mess. Thanks.
    An honest person. In my quarry.
    Tell me that's not my cart at the bottom of the lake.
    Your cart! It's goin'! It's goin'!
    Hit another. That one never happened.
    That's the ace pot! All of it! Count it!
    Short. What, are you saving it for later?
    You gotta hit it, pal. That's the whole idea.
    Whoa! It's a putt! Not a demolition!
    High side. That's a classy miss.
    Low side. Come on. Low side?
    You pushed it. Don't push it.
    Yanked it. Easy on the merchandise.
    You slowed down. Never slow down on the job.
    Too fast. You got somewhere to be?
    Too much. This ain't a wrecking ball.
    First shift. The concrete's still wet.
    Last shift. Watch the holes. We had a crowd today.
    You're walkin' it? There's cliffs. You know that, right?
    Who's this? Fine. You're up.
    Hey, hey. Look who it is.
    Your time's your time. Anybody asks, they talk to me.`,
  lagoon: `You hit my palm tree, baby.
    Tree! Mind your head!
    Off the bridge! What a bounce!
    That's the beach. Enjoy it.
    Oh, honey. No.
    In the tall grass. Check it for teeth.
    That's gone, sweetheart. Wave bye-bye.
    Splash. The gators say thank you.
    It's still going! Run, little ball!
    Somebody's been missing this one. You're an angel.
    An honest soul. I'm baking you something.
    Is that my cart in the lagoon? Again?
    Baby, your cart is going swimming!
    Take another one. We don't count before coffee.
    That's the whole ace pot! Dance with me!
    Short. Give it a little more sugar.
    Oh, you babied it.
    Lord have mercy, slow down!
    Missed it high. That's the polite side.
    Low side, baby. We don't go to the low side.
    You pushed it. Let it come to you.
    You pulled it. Quit looking so soon.
    You got sleepy on that one.
    Too fast, sweetheart. Swing like it's Sunday.
    That's too much. You'll hurt somebody.
    First one out. The gators haven't had breakfast, so keep moving.
    Last tee time, baby. The greens have been danced on all day.
    Walking? Stay out of the reeds. I mean it.
    Hello, sweetheart. New, aren't you?
    There's my baby! I was hoping it was you.
    I saved your time, and I saved you a plate.`,
  moon: `You hit something. Please don't let it be the antenna.
    Look out!
    Cart path! Oh no, it's going into orbit!
    That's a crater. Technically, it's all craters.
    I've lost visual. I've lost visual!
    It's in the dust. Everything's in the dust.
    Houston, that is not coming back.
    How did you find water? We've been looking for years.
    It's still going. It might always be going.
    You found that? He's been floating around looking for it.
    You brought it back. People are good. I'm writing that down.
    Is that cart in a crater? That was the good cart.
    The cart! The cart is leaving!
    Do-over! That was a systems check!
    That's the whole ace pot! I've never seen this much money!
    Short. Gravity's low, but it's not zero.
    A little more thrust next time.
    Whoa! Abort! Abort!
    High side. Numerically, very close.
    Low side. Numerically, never close.
    Pushed it. Four degrees. Sorry, I measured.
    Pulled it. I saw it in the data.
    You throttled back. Don't throttle back.
    Too fast. Can we do a countdown?
    Too much power! Too much power!
    First out today. Sunrise lasts two weeks, so no rush.
    Last tee time. There's, um, footprints everywhere. They don't go away.
    You're walking? It's more like hopping. You'll love it.
    Hi. Um. Welcome. Do you work here?
    Oh good, it's you! I was getting lonely.
    I held your tee time. I held it for eleven days.`,
};
// what Walt picked up saying since
export const WALT = { ducks: 'I said, do not feed the ducks.', lost0: 'Somebody\u2019s been looking for that all morning. Here.', lost1: 'An honest golfer. I ought to frame you.', lost2: 'That\u2019s Duck\u2019s. It\u2019s always Duck\u2019s.', sunk: 'Did you just park my cart in the lake?', rolling: 'Cart\u2019s rolling! Somebody grab it!', breakfast: 'Breakfast ball. Go ahead. I didn\u2019t see a thing.', pot: 'That\u2019s the whole ace pot, folks!', coyote: 'Coyote\u2019s got your ball. Let him have it.', gull: 'That gull does that to everybody.',
  dawn: 'First one out. Mind the dew.', twi: "Last tee time. She's had a long day. Be nice to her.", walk: 'Walking, huh? Good for you. Good luck with the hills.', reg0: "Hey, you. You're up.", reg1: 'There you are. I was about to give your spot away.', reg2: "Your time's always your time, partner. Go on." };

// ---------- the marshals ----------
const LAW = {
  mulligan: `All right. Who's been hitting into people?
    I got a call about flying golf balls. Would that be you?
    That'll do it. Keep it on your own hole.
    Uh huh. That's what the last one said.
    Fine. I didn't see it. Don't make me see it.
    Now it's double. Want to keep talking?
    You're broke? Then you're out of here. Let's go.
    That's it. You're done. Hop in.
    You again. My own mother didn't get two warnings.
    And lay off that horn. This isn't a parade.`,
  coyote: `All right. Which one of you is slinging golf balls?
    Folks say there's a wild one loose out here. That you?
    Much obliged. Keep it between the cactus.
    Uh huh. And I suppose the cactus hit it.
    I'm feeling generous. Git.
    Now it's double. My horse could tell that was a lie.
    No money? Then you're walking to the county line.
    That's it, desperado. In the cart.
    You again. I've got a poster with your face on it.
    And quit that horn. You'll spook the lizards.`,
  harbor: `Which of you has been launching golf balls at my members?
    I have received a complaint. In writing. With a diagram.
    Acceptable. Do try to be less dreadful.
    What a charming little story. Do you have others?
    I shall pretend I saw nothing. I am very good at it.
    Now it is double. Shall we continue, or can you count?
    No money? How very predictable. Come along.
    You are finished here. Into the cart. Sit up straight.
    You. Of course it's you.
    And if I hear that horn once more, I shall remove it.`,
  quarry: `Okay, who's been hitting into people? That's a violation.
    I've got a complaint here. And a form. I love a form.
    Great. Sign here, here, and here. Have a safe day.
    Uh huh. I'm writing down, lied to inspector.
    Fine. I'm putting it down as a near miss.
    It's double now. That's section nine. I wrote section nine.
    No money? Then I'm shutting down this job site. You're the job site.
    That's it. Turn in your shoes. In the cart.
    You again? You've got your own folder.
    And that horn is eleven decibels over. I checked.`,
  lagoon: `Righto. Who's been chucking golf balls at people?
    Got a call about you. The gators are upset too.
    Good on ya. Stay out of the water.
    Yeah, nah. I've heard better from a pelican.
    Go on, then. I've got a gator in the pro shop to sort out.
    That's double now, mate. Keep talking and it's triple.
    Broke? Fair enough. You can paddle home.
    You're done, mate. Hop in. Don't pat the cooler.
    Not you again. The gators behave better.
    And lay off the horn. It sounds like a mating call.`,
  moon: `Which human is throwing the small moons?
    There was a complaint. I do not know what a complaint is. I am angry.
    The paper is good. I will eat it later.
    Your words are strange. I do not believe them.
    You may go. I was also young once. For six hundred years.
    Now it is two papers.
    You have no paper. You must leave my moon.
    Enter the cart, human. Do not touch the green button.
    It is you. You all look the same, but it is you.
    The horn is my language. You said something terrible.`,
};

// ---------- the drink carts ----------
const CART = {
  coyote: `Hey there, sunshine! You look parched.
    I could see you sweating from the highway.
    Shade's free. Everything else is on the cart.
    Back again? I'm starting to think it's not the heat.
    Water. Smartest thing anybody's done all day.
    Prickly pear lemonade. I picked the prickly part out.
    Chili dog. You've got about two holes before you regret it.
    Cold one. Don't rest it on a cactus.
    That's three, partner. Next one's water.
    Well, aren't you a sweetheart! Thank you!
    No money? I'll put it on your tab. The tab's a rock.
    All right. Holler if you start seeing things.
    There's a rattler on seven. We named him Gary.
    The coyote took a driver last week. Never even sold it back.
    Jo hasn't smiled since the spring. We've got a calendar.
    Somebody called my cart looking for you. I said you were a cactus.
    You drink slow. I noticed. I don't mind.
    I could've gone to the other side. I came here.`,
  harbor: `All right, love? You look frozen.
    There you are. I nearly drove into the sea.
    Something hot? Something strong? Something fried?
    Back so soon? I'm flattered.
    Hot tea. Hold it with both hands.
    Ginger beer. It bites back.
    Fish and chips. The seagull's already seen it. Eat fast.
    A pint. Mind the wind, it drinks too.
    That's three, love. The next one's tea.
    Oh, you're lovely! Thank you!
    Skint? Never mind. Owe me.
    Suit yourself. I'll be the one in the fog.
    Somebody parked a boat on the fourth. Nobody's claimed it.
    Alistair's been telling the same storm story for thirty years. The wave gets bigger.
    The foghorn's not broken. That's just Barry.
    Someone rang the cart asking for you. I said you were lost at sea.
    I always find you. Fog and all.
    You've got a nice face. Shame about the swing.`,
  quarry: `Break time. What are you having?
    You look like you fell down something.
    I've got cold drinks and no brakes. Be quick.
    You again? I'm not complaining.
    Water. Boring. Respect.
    Lemonade. It's mostly sugar and dust.
    Meatball sub. It's heavier than your putter.
    Here. Don't tell Sal.
    That's three. I'm not pulling you out of the pit.
    Hey! You're all right!
    Broke? Who isn't. Take it.
    Fine. More for me.
    There's a whole bulldozer at the bottom of that lake.
    Judy wrote me up for smiling too close to the edge.
    Sal says he's never been to New Jersey. Nobody asked.
    Somebody called here looking for you. I said you were in a hole. Not a lie.
    I took the cliff road to get here. For you. You're welcome.
    You're fun. The last group cried.`,
  lagoon: `Hello, you. The water is warm. The drinks are not.
    There you are. I was hoping you'd float by.
    How many balls have you lost? That many? Sit down.
    Back again? The island likes you.
    Coconut water. I fought a monkey for it.
    Mango lemonade. It tastes like a vacation.
    Gator bites. He started it.
    Something cold. Keep your feet out of the water.
    That's three, my friend. Now you drink water.
    Ooh, thank you! You have a beautiful soul!
    No money? No problem. Nobody here has pockets.
    Okay. I'll be in the shade.
    The gator on three is called Brenda. Be polite.
    Miss Odette won a dance contest here in 1974. She's still in it.
    One day I'm going to drain this lagoon and be very rich.
    Somebody called for you. I said, what phone? This is an island.
    I took the long bridge. The view is better now.
    Stay a little. The tide's not in a hurry.`,
  moon: `Greetings, traveler. Are you thirsty?
    I saw you from orbit. You were bending over.
    Refreshments. Please hold on to everything.
    You have returned. As the stars foretold.
    Water. It used to be a comet.
    Space lemonade. Drink it before it drifts off.
    A space dog. It has been to more places than you have.
    One beer. It will not stay in the cup.
    That is three. You are already weightless.
    For me? The universe thanks you. So do I.
    No coins? Pay me in moon rocks. We have plenty.
    Very well. I shall drift.
    Glorp applied to be the starter. The interview took two hundred years.
    The first footprint is on hole six. Somebody raked it.
    They say the green cheese was a lie. I've seen the menu.
    Someone called from Earth for you. There was a delay. I used it.
    A quarter million miles from home, and here you are.
    The stars are nice tonight. They're nice every night. There's no weather.`,
};
// Flirting: they open, you pick one of three, and the first one in each list is the one that lands. Then the napkin, the good ice and the brush-off
const TALK = {
  coyote: [
    ["What's a nice golfer like you doing in a wash like this?", ['Looking for shade. And you', "Well, you found both. Drink's on me."], ['Losing balls', 'I can see that, sugar.'], ['I took a wrong turn', 'Honey, you took nine of them.']],
    ['If you got lost in the desert, what would you bring?', ['You, this cart, and no map', "Ha! Get over here. That's a good answer."], ['Water, water, water', 'Smart. Dull, but smart.'], ['My driver', "You can't hit it here. What's it do out there?"]],
    ['You ever watch the sun go down out here?', ['Not with the right company', "Hole nine faces west. I'm off at six."], ["I'm usually in a bunker", 'It sets on bunkers too, you know.'], ['Is that extra?', "Everything's extra, sugar."]],
    "Here's my number. Don't lose it in a cactus.", "Your drink's already poured. Don't tell Jo.", 'Easy, partner. Go hit something.',
  ],
  harbor: [
    ['Do you come here for the golf or the misery?', ['I come for the tea', "Ha! Go on, then. That one's free."], ['The golf', 'Oh, you poor thing.'], ['Is there a difference?', 'Not on this course, no.']],
    ['What would you do if the fog never lifted?', ['Stay right here with you', "Careful. I've got a kettle and no plans."], ['Keep playing', "You'd play it faster. You couldn't see the damage."], ['Call someone', "There's no signal, love. There's only me."]],
    ['Be honest. Is that your real swing?', ["It's better when you're not watching", "Then I'll watch. I like a challenge."], ["It's my good one", 'Oh. Oh, bless.'], ['I borrowed it', 'Give it back.']],
    'My number. Ring after the tide goes out.', "Tea's made. Two sugars. I remembered.", 'All right, charmer. Back to your game.',
  ],
  quarry: [
    ['You scared of heights?', ['Only of falling for you', "That's terrible. Do another one. It's on the house."], ['Yes', "Worst course you could've picked."], ['Who wants to know?', 'The guy at the bottom.']],
    ['Arm wrestle me for a drink?', ["I'd let you win", "You'd lose. But I like the attitude. Here."], ['I have to putt', 'With those arms? Good luck.'], ['Is Judy watching?', "Judy's always watching."]],
    ["What's the dumbest thing you've done today?", ["I almost didn't come out here", 'Huh. Okay. That was actually smooth.'], ['Hole three', 'Yeah, I saw hole three.'], ["It's still early", "That's the spirit."]],
    "Here. That's my number. Text like a normal person.", "No charge. You're with me.", "Cool it, hotshot. You've got a cliff to play.",
  ],
  lagoon: [
    ['If you were stuck on an island, who would you want with you?', ["I'm on an island. You're here", "Oh, that's good. That's very good. Drink."], ['A boat builder', "Smart. I'd leave with them too."], ['My caddie', "You don't have a caddie."]],
    ['What are you really looking for out here?', ['I think I just found it', "Stop. Brenda's going to get jealous."], ['My ball', "It's gone. Let it go."], ['Par', 'On this course? You dreamer.']],
    ['Do you dance?', ['Only on the greens, only with you', 'Tonight. The dock. Bring shoes.'], ['No', 'Everyone dances when they step on a crab.'], ['I two putt', "That's a kind of dance."]],
    "My number. Don't let it get wet.", 'For you, nothing. Put your money away.', 'Slow down, sailor. The tide always comes back.',
  ],
  moon: [
    ['Do you believe in life on other planets?', ['I do now', 'Oh. Oh, my. Take this one. No charge.'], ["I've met Glorp", 'Then you have your answer.'], ['I just want to break forty', 'That is less likely.']],
    ['What do you miss most about Earth?', ['Nothing, right now', 'I felt that in both of my hearts.'], ['Gravity', 'Yes. Your short game misses it too.'], ['Parking', "There's plenty of parking here."]],
    ['How far would you go for a cold drink?', ["A quarter million miles, if you're pouring", 'You did. And I am. On the house.'], ['The next hole', "That's a mile and a half."], ["I can't feel my hands", "That's normal. That's normal, right?"]],
    'My frequency. Call any time. There is no time.', "I saved you the one that didn't float away.", "Easy, astronaut. You're using a lot of air.",
  ],
};
const flat = (T) => T.flatMap((q) => (Array.isArray(q) ? [q[0], q[1][1], q[2][1], q[3][1]] : [q]));
for (const c in STAFF) {
  const S = STAFF[c];
  S.id = c;
  S.law.says = split(KEYS.law, LAW[c]);
  S.starter.says = A[c] ? { ...split(KEYS.a, A[c]), ...split(KEYS.b, B[c]) } : WALT;
  const part = (words, T) => ({ says: { ...split(KEYS.cart, words), ...split(F, flat(T).join('\n')) }, flirt: Object.fromEntries(['a', 'b', 'c'].map((k, i) => [k, { say: T[i][0], ask: T[i].slice(1) }])) });
  // the second woman on the cart, everywhere (shift.js)
  S.s = { ...who(SHIFT[c].name, SHIFT[c].look), ...part(SHIFT[c].says, SHIFT[c].talk) };
  if (!CART[c]) continue;
  for (const k of ['f', 'm']) Object.assign(S[k], part(CART[c], TALK[c]));
}
export const staffOf = (id) => STAFF[id] || STAFF.mulligan;
// every line somebody has to record, in order: file name, voice, words
export const SCRIPT = Object.values(STAFF).flatMap((S) => [
  A[S.id] && [`${S.id}_a`, KEYS.a, A[S.id]], A[S.id] && [`${S.id}_b`, KEYS.b, B[S.id]], S.id !== 'mulligan' && [`${S.id}_law`, KEYS.law, LAW[S.id]],
  ...(CART[S.id] ? ['f', 'm'].map((k) => [`${S.id}_${k}`, `${KEYS.cart} ${F}`, `${CART[S.id]}\n${flat(TALK[S.id]).join('\n')}`]) : []),
].filter(Boolean)).map(([n, k, t]) => [n, k.split(' '), t.trim().split('\n').map((s) => s.trim())]);
