# MUNI STAR

Golf in the city of Mulligan. A Tiny Mana Studios game.

This is the first playable slice: a phone-first 3D golf game with an analog thumb-stick swing and three holes of Mulligan Municipal at golden hour.

## Play it

It is a plain static site with no build step and no backend.

- **Locally:** run any static server in this folder, for example `python3 -m http.server 8000`, then open `http://localhost:8000`.
- **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / root.

## How to play

- **Swing:** pull the stick down for the backswing (the golfer follows your thumb), then flick it straight up through the ball.
- **Power:** how far you pull. The `PIN` mark is the caddie's read for reaching the pin in calm air. Past 100% is an overswing: more distance, less control.
- **Accuracy:** flick straight. Drift right for a fade or slice, left for a draw or hook.
- **Aim:** drag the screen, or use the arrow buttons for fine aim.
- **Club:** `+` and `−` change clubs.
- **Spin:** swipe the screen while the ball is in the air (up for topspin, down for backspin, sideways to curve it). Three swipes per shot.
- **Putting:** the dotted line shows how the putt will roll at the `PIN` power for your current aim. Move your aim until the line finds the hole.

## What is in the slice

- Hole 1, par 4 dogleg. Hole 2, par 3 over water to a peninsula green. Hole 3, par 5 with a lake down the left.
- Ball flight with drag, lift from spin, and wind. Bounce and roll that depend on the surface and the slope. Bunkers, rough, water drops, out of bounds, trees.
- A code-built golfer whose arms and club are solved every frame, so the swing can track the stick.
- Golden-hour lighting, long tree shadows, mown stripes, water reflections, haze, the Mulligan skyline and mountains.
- Title, golfer pick, hole flyover, HUD, minimap, shot callouts, scorecard, best round saved on the device.
- All sound is synthesised in the browser.

## Where things live

| Path | What |
| --- | --- |
| `index.html`, `css/style.css` | Page shell, HUD and menus |
| `src/course.js` | Course and hole definitions, terrain and surface builder |
| `src/physics.js` | Clubs, ball flight, bounce, roll, the cup |
| `src/golfer.js` | The golfer and swing poses |
| `src/world.js` | Sky, terrain shader, water, trees, skyline, ball, tracer |
| `src/hud.js` | HUD, swing stick, minimap |
| `src/audio.js` | Synthesised sound |
| `src/main.js` | Game flow and cameras |
| `assets/art/original/` | Supplied logo and key art, untouched |
| `assets/art/` | Web-sized copies used by the menus |
| `vendor/three/` | three.js r188 (MIT), bundled into one file |

Course and hole names are working names and live at the top of `src/course.js`.

## Roadmap notes

- Mulligan gets six courses: three open from the start, three to unlock.
- Replace the code-built golfer with a rigged, animated character model.
- Rounds against other golfers, skins games, a career.

## Credits

- Logo and key art: Tiny Mana Studios.
- [three.js](https://threejs.org) (MIT). Fonts: Kanit and Barlow Condensed (SIL Open Font License).
