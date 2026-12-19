# Beer Island

Beer Compass, take two: an ice-cold beer bottle in a Face ID–style Dynamic Island that points to
the nearest bar.

1. It opens on your lock screen, on the iPhone 17's own Black wallpaper (soft grey petals). The beer sits where your flashlight is,
   bottom left: the same button as in Control Center, glass, white when it's on. It swells under
   your finger and acts on a tap or a hold.
2. The island extends from the pill into a circle, like a drop forming, joined to the pill by
   two smooth necks, and the clock steps aside. The empty bottle appears on a faint compass and
   beer pours in while it races round, searching; once it's full and the bar is known it winds
   down like a spun bottle onto the bar's bearing and keeps pointing as you turn. The compass card turns too, so its N is
   north. The distance sits level at the dial's foot. The beer follows your phone's real gravity:
   tilt it and it flows, swing it and it sloshes, shake it and it foams.
3. Swipe the circle sideways for the next nearest bar, in the next bottle design (eight at most,
   nearest first). The new bottle comes in, its beer surges and settles, and it swings round to
   its bar.
4. Within about 25 m the dial says "You're here": the bottle stands up and the cap pops.
5. To close it, tap the beer again, tap the circle, or tap anywhere outside it: everything goes
   back into the Dynamic Island and the beer ends. The beer opens it afresh, pour and all.
   (There's no minimized Live Activity pill in this prototype; `MINIMIZE` in
   `src/phone/config.js` brings it back.)

The capsule above the two buttons holds the prototype's controls: **Circle | Card** picks which
island the beer opens (the card is Face ID's rounded card, with the bar's name), and the eye
hides every control for a clean phone; tap the same spot, or press H on the web, to bring them
back. Control Center is still there: swipe down from the middle of the screen (not the top
edge, which opens iOS's own), or on the web drag down or swipe down with two fingers.

On the web, drag the island sideways with the mouse (or swipe sideways with two fingers) to page
through the bars. The Turn slider under the dock turns you round, and Tilt lays the phone flat.

## Run it

- **On your phone (Expo Go, SDK 58):** `npm start`, then scan the QR with the Camera app. It asks
  for your location once, to find the bar; without it, it uses real Toronto bars.
- **In a browser:** `npm run web`. There are no sensors there: drag the open island sideways to
  change bar, and use the small Turn and Tilt controls at the bottom to turn round and lay the
  phone flat. `?shape=card`, `?heading=60` and `?clean=1` are handy dev links.
- **The Bottle Lab:** `cd lab && npm run dev` to explore the bottle's look. Eight bottle designs,
  glass patterns and colours, the beer, fizz, frost, light and caps. Save the ones you like.
  The app ships with the clear longneck.

## How it's built

| | |
|---|---|
| `src/engine/` | **The bottle.** A dense lathe mesh whose fragment shader traces each pixel through the real optics: glass, the beer's moving surface, absorption, bubbles, foam and condensation. It's lit by a studio rig drawn as maths, symmetric about the lens. The physics is plain JS: needle, slosh, bubbles and drops. Shared by the app and the lab. |
| `src/engine/look.js` | every look setting, the eight bottle kinds, and the curated looks |
| `src/phone/` | **The iPhone shell:** home screen, Control Center, the Dynamic Island, the GL host |
| `src/sensors/`, `src/data/` | heading and motion; the nearest bar from OpenStreetMap, with real Toronto fixtures as the fallback |
| `src/dev/devLinks.js` | dev-only deep links into any state (`?state=open&dir=90&bar=long`, …) for the Simulator and screenshots |
| `lab/` | the Bottle Lab (his exploration-lab template) |
| `scripts/` | `bench.html` + `shot.mjs` (engine stills and films on the Mac GPU), `verify-bundle.mjs` |

## Checks

- `npm test` runs the physics, volume, geo, heading, text-fit and shader lint checks. The lint
  covers no reversed smoothstep, ASCII only, and ≤ 224 uniform vec4s.
- `npm run verify` exports the iOS bundle and checks three.js's Hermes-crashing CommonJS shim is
  absent.
- `cd lab && npm run check` runs the lab headless on the real GPU.

`AGENTS.md` has the rules and the traps.
