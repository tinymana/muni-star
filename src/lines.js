// What they say when they call. Each call: the opener, then three things you can say back and what you get for it.
// `when` keeps a call for the right sort of round. 'vm' is the second call, after you let the first one ring out.
export const PARTNER = {
  where: { say: 'Hey. Where are you?', ask: [['At the store', 'Since when does the store have sprinklers?'], ['Golf. Home soon', 'You said soon on Saturday. I had dinner with your coat.'], ['Who is this?', 'Very funny. You live here. For now.']] },
  again: { say: 'Quick question. Are you golfing again?', ask: [['No', 'I can hear a cart backing up.'], ['Yes', "Thank you for being honest. You're still doing the dishes."], ['Define golfing', "Okay. I'm calling your mother."]] },
  steps: { say: 'Why does your watch say you are walking in circles at the dentist?', ask: [["It's a big office", 'Does it have a cart path?'], ["I'm getting healthy", 'Great. Then you can walk home.'], ['Stop tracking my watch', 'Stop wearing the one I bought you.']] },
  oil: { say: 'You left four hours ago for an oil change.', ask: [["They're very thorough", 'What are they changing it to?'], ["There's a line", 'Is it a line of bunkers?'], ["I'm playing well", 'Oh. How well? Actually, stay. Win something.']] },
  folks: { say: 'My parents are here. Where are you?', ask: [['On my way', 'On your way to what? The next hole?'], ['Both of them?', 'Both of them. They brought a casserole.'], ['Stuck in traffic', "It's very quiet, for traffic."]] },
  dinner: { say: 'What do you want for dinner? And where are you?', ask: [['Anything', "Great. You're having cereal."], ['Surprise me', "I'm not cooking. Surprise."], ['One more hole', 'I have heard about one more hole.']] },
  cream: { say: 'Did you take my good sunscreen?', ask: [['No', 'I can smell coconuts through the phone.'], ['Yes', "At least you're wearing it. Do your ears."], ["I'm over the ball", 'Then step away from the ball and answer me.']] },
  moon: { when: 'moon', say: 'Are you on the moon right now?', ask: [["It's a long story", 'You never take me to the moon.'], ['No', 'Then why is there an echo?'], ['Want anything?', 'A rock. A nice one.']] },
  night: { when: 'night', say: "It's dark out. How are you still golfing?", ask: [['The ball glows', 'Of course it does. And what did that cost?'], ["I'm not golfing", 'Then who just yelled fore?'], ['Almost done', "I'm locking the door. You know where the key is."]] },
  rain: { when: 'rain', say: "It's pouring. Please tell me you're inside.", ask: [["I'm inside", 'Inside what? A raincoat?'], ["It's barely raining", "I'm looking at the window. The window is losing."], ['The course is empty', 'I wonder why.']] },
  vm: { say: 'You let me go to voicemail.', ask: [['I was putting', 'For ten minutes? Hit it harder.'], ["Phone's in the cart", 'I called your watch.'], ['Sorry', "I'm not mad. I'm just telling everybody."]] },
  quiet: { say: 'Hello? I can hear birds.' },
};
export const MOM = {
  eat: { say: "Hi honey, it's your mother. Are you eating?", ask: [['Yes, Mom', 'A hot dog at the turn is not eating.'], ['Not yet', 'I knew it. I felt it.'], ["I'm golfing", "That's nice, honey. Is it the one with the windmill?"]] },
  hat: { say: 'Honey, are you wearing a hat?', ask: [['Yes', 'A real hat?'], ['No', 'Your father never wore a hat either. Look at him.'], ['Always', "That's my champion."]] },
  who: { say: 'Where are you, honey? It sounds windy.', ask: [['The golf course', 'Are you winning?'], ['The office', "I'm so proud of you. Who's mowing?"], ['Church', 'At this hour? What did you do?']] },
  vm: { say: "You didn't pick up. I thought you were in a ditch.", ask: [['I was in a bunker', "I don't know what that is, but I'm worried."], ['I was putting', 'Well, say hello to everyone.'], ['Sorry, Mom', 'Call your sister.']] },
  quiet: { say: 'Hello? Honey? I think I broke it.' },
};
// Work, on a day you called in sick. The third thing in each answer is how it goes over: 2 they bought it, 1 hard to say, 0 they did not
export const BOSS = {
  how: { say: 'Just checking in. How are you feeling?', ask: [['Cough at them', 'Oh, that sounds awful. Stay in bed.', 2], ['Much better, thanks', "Great. Then I'll see you in twenty minutes.", 0], ["It's my stomach", 'Say no more. Please. Say no more.', 2]] },
  birds: { say: 'Are those birds?', ask: [['Nature show', 'With wind in it? What kind of TV do you have?', 1], ['What birds?', 'The ones I can hear. Right now. On the phone.', 0], ['The window is open', 'Good. Fresh air. Smart.', 2]] },
  hum: { say: "What's that humming noise?", ask: [['A golf cart', 'Ha! Good one. Wait.', 0], ["That's me. I'm very sick", "That's disgusting. Take tomorrow too.", 2], ['My humidifier', "My mother has one of those. Hers doesn't beep.", 1]] },
  fore: { say: 'Did somebody just yell fore?', ask: [["Four. I'm counting sheep", 'Good. Get some sleep. Feel better.', 2], ['My neighbor', 'Your neighbor golfs indoors?', 1], ['Yes', "I'm writing that down.", 0]] },
  soup: { say: 'I was going to bring you some soup. Are you home?', ask: [['Leave it on the porch', "I'm on your porch.", 0], ["I'm at the doctor", 'Good. Bring me the note.', 1], ["I'm contagious", "Right. The soup's staying here, then.", 2]] },
  keys: { say: 'Quick question. Where did you leave the keys?', ask: [['Top drawer', 'Got them. You sound pretty good, actually.', 1], ['What keys?', 'Wow. You really are sick.', 2], ['In my golf bag', 'In your what?', 0]] },
  twin: { say: "My buddy's out at the course. He says there's somebody who looks just like you.", ask: [['Is he any good?', "He says you're three putting.", 0], ['He needs glasses', "That's what I said! He can't putt either.", 2], ['I have that kind of face', "You really don't.", 1]] },
  vm: { say: "You didn't pick up. I'm sure you were sleeping.", ask: [['I was sleeping', 'With the sprinklers on?', 1], ['I was putting', 'You were what?', 0], ['I was in the bathroom', "That's all I needed to know. Bye.", 2]] },
  quiet: { say: 'Hello? Is that wind?' },
};
// who is on the other end, and whose voice they have
export const CALLERS = { wife: ['Wife', 'her'], girlfriend: ['Girlfriend', 'her'], husband: ['Husband', 'him'], boyfriend: ['Boyfriend', 'him'], mom: ['Mom', 'mom'], none: ['Cart girls only'], guys: ['Cart guys only'] };
// in the order your golfer would most likely want them, and all of them for everybody
export const homes = (sex) => (sex === 'female' ? ['husband', 'boyfriend', 'guys', 'none', 'wife', 'girlfriend', 'mom'] : ['wife', 'girlfriend', 'none', 'guys', 'husband', 'boyfriend', 'mom']);

// Penny when there is nobody at home to call you. Recorded in their own small file, in this order
export const FREE = { free0: 'Your phone never rings out here. I noticed.', free1: 'Third time today. People are going to talk.', free2: "Nobody waiting at home? Then what's the rush?", free3: 'I drove the long way around, just to end up here.' };

// Flirting at the drink cart. They open, you pick one of three. The first one in each list is the one that lands
export const FLIRT = {
  hcp: { say: "So what's your real handicap?", ask: [['Talking to you', "Ha! Okay. That one's on the house."], ['Eleven point four', 'Wow. Decimals. Be still, my heart.'], ["I don't have one", "Honey, I've seen you putt."]] },
  side: { say: 'You keep missing on my side of the fairway. Why is that?', ask: [["The view's better over here", 'Smooth. Smoother than your swing.'], ['The wind', "It's dead calm, sweetheart."], ['Do you sell golf balls?', 'I sell snacks. And advice. Aim left.']] },
  off: { say: "What do you do when you're not golfing?", ask: [['Think about your lemonade', 'It comes from a bottle. But keep thinking.'], ['Practice golfing', "Huh. It doesn't show."], ['Laundry, mostly', "A clean golfer. Now I'm listening."]] },
  buy: { say: 'If I bought you a drink, what would it be?', ask: [["Whatever you're having", 'Good answer. Warm ginger ale it is.'], ['Can you afford it?', 'I drive a cart with a cash box. So, yes.'], ['A sandwich', "That's not a drink. I kind of respect it."]] },
  dress: { say: 'You clean up all right. Who dressed you?', ask: [["I knew you'd be out here", 'You did not. Did you? Stop it.'], ['The pro shop', "They got you good, didn't they."], ['I got dressed in the dark', 'It worked out better than you think.']] },
  tell: { say: 'Tell me something nobody out here knows.', ask: [['I play better after I see you', 'Then quit stalling and go prove it.'], ['The starter wears a wig', 'Everybody knows. Even the ducks know.'], ["I can't swim", 'Then why do you keep aiming at the water?']] },
};
export const SPARK = { number: "Here. My number's on the napkin. Do not call me while you're putting.", sweet: "I saved you the good ice. Your money's no good at this cart anymore.", enough: 'Easy, champ. You still have golf to play.' };

// Penny, who drives the drink cart. Beau says the same things, his way
export const PENNY = {
  hi0: 'Hey there! Thirsty?', hi1: 'Well, look who found the path.', hi2: 'You look like you could use something cold.', back: 'Back already? I like you.',
  water: 'Water. Look at you, being responsible.', lemon: 'Fresh lemonade. I squeezed it. The bottle, I mean.', dog: "One hot dog. Don't ask how long it's been golfing.", beer: 'One cold one. Keep it on the path, champ.',
  cut: 'That was your third. The next one is water.', tip: "Aw, thank you! You're my favorite today.", broke: "That's all right. I'll start you a tab.", none: "Suit yourself. I'll be around.",
  say0: 'Word is, the starter naps in the cart barn.', say1: 'Somebody left a shoe on the fifth green. Just one shoe.', say2: 'That lake has more golf balls than the pro shop.', say3: "Don't tell anyone, but the greens guy talks to the greens.", say4: 'I once saw a man six putt and tip me twenty. Class act.',
  home: 'Somebody just called my cart looking for you. I said I never heard of you.', night: "Everything's colder at night. That's just science.", rain: "Rain's free. Everything else is on the cart.", moon: 'Moon lemonade. Hold on to the lid.',
};
