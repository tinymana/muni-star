# MUNI STAR

A phone-first 3D golf game set in the city of Mulligan, by Tiny Mana Studios. Open `index.html` from any static host. No build step.

## How it plays

- **One golfer.** Build a body, face and outfit, then roll the DNA: 300 points spread at random over five stats, plus one random skill. Retire to roll again.
- **No numbers.** A yardage watch gives front, middle and back, and it stays down until you check it: tap the wrist button, or press Tab. Your golfer looks at the wrist too. Tap the raised watch for the hole map.
- **The range** fills in your yardage book. Until you hit a club there, it says "not dialed in".
- **The cart.** Drive it, find your ball, push the clubs on the back to take one out, walk up and hit. The putter stays with you.
- **The swing.** Pull the ball down, flick it up. A crooked flick is a crooked shot.
- **Divots and ball marks** stay on the course until you fix them. Each fix pays $2. A ball that rolls into an unfixed divot plays like rough.
- **Money.** Skins against two locals, or the City Open. Spend it in the pro shop.
- **Records.** Low round, longest drive, longest putt and two closest-to-the-pins.

Rounds save after every shot, on the device. Desktop: WASD or arrows to walk and drive, mouse for the rest.

## Courses

Mulligan Municipal (easy, 9 holes, par 36, 3,087 yards) is built. Medium, Hard, Very hard, Insane and WTF are listed in `src/course.js` and not built yet.

## Code

| File | What it does |
| --- | --- |
| `src/main.js` | Game flow, cameras, shots, cart and bag, divots |
| `src/ui.js` | Watch, swing pad, stick, menus |
| `src/world.js` | Rendering: terrain, grass, trees, water, sky, props, post |
| `src/human.js` | Golfer: looks, swing, walk, sit, kneel |
| `src/physics.js` | Ball flight, bounce, roll, clubs |
| `src/course.js` | Loads a baked course and answers what is underfoot |
| `src/career.js` | Golfer DNA, money, gear, yardage book, records |
| `src/cart.js`, `src/audio.js` | Cart physics, synthesized sound |

`dev/golfer.html` and `dev/world.html` are viewers for the golfer and the course.

## Rebuilding assets

Python 3 with `bpy numpy scipy pillow numba`.

- `tools/blender/build_golfers.sh` builds both golfers. Needs a clone of [MPFB](https://github.com/makehumancommunity/mpfb2) for the base mesh.
- `tools/blender/props.py <out>` and `plants.py <out>` build the cart, clubs, buildings and plants.
- `tools/course/bake.py mulligan assets/courses/mulligan` bakes a course from its definition in `tools/course/mulligan.py`.

## Credits

Golfer base mesh and rig: MakeHuman / MPFB, CC0. three.js: MIT. Fonts: Kanit and Barlow Condensed, OFL. Logo and key art: Tiny Mana Studios.
