# Studio objects

Things you could hold.

A white studio. The few things that matter are rendered objects standing on it: the machine, the bag, the carafe, a
cup, a drop, a bean. Each has a real contact shadow and does a job: the tank shows the water, the hopper the beans,
the carafe the cups you picked, the ring on the knob the brew. The UI around them is almost nothing: white, true
greys, the machine's own black as the one ink, and tactile pills that press in under the finger. The only hue is the
light in the machine's ring; when the ring is dark, the app has no colour at all.

## The renders

`render/scene.js` models every object in three.js 0.169 (PBR: powder-coated body, turned aluminium with a radial
anisotropy map, smoked and clear glass by transmission, water, coffee, matte paper with a printed label per roaster,
glazed ceramic) under softboxes baked to an environment, with two contact shadows (tight + faint wide) rendered from
below. `node src/directions/objects/render/render.mjs [prefix]` drives this Mac's Chrome on its GPU and writes
`assets/*.png` @2x plus `assets/rig.ts` (where the ring, hopper and tank sit in each machine picture, so the UI can
draw the lit ring and place words on the picture). Each bag label uses its roaster's own face (Kite Hill: Instrument
Serif; Northline: Archivo; Low Tide: Bricolage Grotesque) and motif.

## Colour variables (collection `objects`)

| Variable | Value | Job |
| --- | --- | --- |
| `ground` | `#FFFFFF` | the studio: every screen and sheet; the renders' own ground |
| `tray` | `#F2F2F2` | recessed wells: taste track, disabled pill, segmented track, a pressed chip |
| `ink/1` | `#141516` | the machine's powder coat; titles, figures, the Brew pill |
| `ink/2` | `#5C5D5F` | body |
| `ink/3` | `#8F9093` | metadata, words on the picture |
| `ink/4` | `#C2C3C5` | disabled words, the taste notch |
| `lit` | `#1DBF63` | the ring's light: brewing (as progress), ready to pour (full), connected (full). Nowhere else |
| `lit/on-dark` | `#35D67A` | the same light on the lock screen and the island |

Mode `bag` (`geisha`, `hambela`, `pink`): `bag/label` `#F2D649` · `#4B3FD9` · `#F0468C`, `bag/ink` `#141414` ·
`#FFFFFF` · `#141414`. On the bag renders only (the roasters' print), never on UI chrome.

## Text styles

Funnel Display for what you read from across the kitchen (the figure and the one headline); Inter for what you read
up close. Figures tabular everywhere.

| Style | Font | Size / line | Tracking | Job |
| --- | --- | --- | --- | --- |
| `figure/xl` | Funnel Display 500 | 72 / 66 | −3.5% | time left |
| `figure/l` | Funnel Display 500 | 44 / 44 | −3% | cups in the sheet |
| `title` | Funnel Display 500 | 34 / 36 | −2% | the state ("Ready", "Needs water", "Tomorrow, 7:00") |
| `title/s` | Funnel Display 500 | 21–22 / 24–26 | −1.5% | the bag's name, the taste word, "How was it?" |
| `label` | Inter 560 | 17 / 22 | −1% | pill labels (15 on chips, 14 on the small pill) |
| `body` | Inter 450 | 15 / 20 | −0.5% | sub-lines, roaster |
| `meta` | Inter 450 | 13 / 18 | 0 | recipe numbers, Brighter / Richer, words on the picture (15/560 for their figure) |

## Effect styles

| Effect | Figma recipe |
| --- | --- |
| `raise/ink` | fill linear `#2B2C2F` → `#141516` (60%) · Drop 0 1 1 `#000` 35% · Drop 0 10 24 −8 `#000` 30% · Inner 0 1 0 `#FFF` 20% · Inner 0 −2 4 `#000` 40% |
| `press/ink` | fill `#141516` · Drop 0 2 6 −4 `#000` 30% · Inner 0 2 7 `#000` 65% · Inner 0 −1 0 `#FFF` 6% |
| `raise/white` | fill linear `#FFF` → `#F6F6F6` · Drop 0 1 1 `#000` 10% · Drop 0 8 18 −8 `#000` 22% · Inner 0 −1 0 `#000` 6% · Inner 0 0 0 0.5 `#000` 7% |
| `press/well` | fill `tray` · Inner 0 2 4 `#000` 14% · Inner 0 0 0 0.5 `#000` 5% · Inner 0 −1 0 `#FFF` 100% |
| `thumb` | the knob render as image fill, circle 44 · Drop 0 1 1 `#000` 30% · Drop 0 7 14 −5 `#000` 40% |
| `sheet` | Drop 0 −1 0 `#000` 4% · Drop 0 −12 40 −20 `#000` 25% · scrim `ink/1` 30% |
| renders | image fills at @2x; their ground is `#FFFFFF`, so they sit on `ground` seamlessly (on `tray`: blend Multiply). Grain, paper texture and powder noise are baked in (Figma: Texture 1.2/0.4 + Noise mono 4–6%) |

## Radii and spacing

Radii: `pill` 999 · `sheet` 40 top (concentric with the 55 screen corner) · `pairing card` 32 · `live activity` 26 ·
`app icon` 22.4%. Spacing: 4 · 8 · 10 · 12 · 14 · 22 · 36. Page margin 24 (20 for the foot row).

## Motion (Figma Motion, motion.dev in the prototype)

| Token | Value | Used on |
| --- | --- | --- |
| `press` | spring stiffness 700, damping 34 · scale .965, y +1 · effect `raise` → `press` in 90 ms | every pill and round button (round: scale .94) |
| `release` | spring 520 / 26 | the same, back; the segmented thumb |
| `sheet` | spring 380 / 38 from y 100% · scrim 0 → 30% | the Brew sheet |
| `arrive` | spring 260 / 18 (≈6% overshoot), y −28 → 0 | the cup, once, when the coffee is ready |
| `pour` | dissolve 320 ms ease-out between carafe renders | cups; the machine while it brews (renders at 0, 25, 50, 75, 100%) |
| `tilt` | spring 200 / 30 · rotateY ±4° · perspective 900 | the hero follows the finger |

Reduced motion: presses keep only the fill/shadow change, the sheet and the cup fade, no tilt.

## Element recipes

- **Hero machine** (Home): frame 352×440 with perspective 900; image fill `machine-<state>.png`. Ring: vector path
  from `rig.ts`, stroke `lit` 4.6 at 720 px (≈2.3 pt), round caps, dash = progress from 12 o'clock clockwise. Level
  words placed on the render to the right of the hopper and the tank: figure Inter 15/560 `ink/1`, word `meta`
  `ink/3`, no leaders. Low water: "Low / under a cup" and a small `raise/white` pill "Filled it".
- **Brew pill:** auto layout h 60, padding 0 28, `raise/ink`, label white. Pressed: `press` + `press/ink`.
  Disabled: `press/well`, label `ink/4`, its reason above in Inter 14/500 `ink/1` (the line is always there: recipe
  numbers in Ready, the taste in Scheduled and Brewing). Brewing: the pill steps down to a `raise/white` "Stop".
- **Round button:** 44 / 52 / 60 circle, `raise/white`, Lucide stroke 1.9 `ink/1`; disabled: no shadow, `ink/4`.
- **Cups:** the carafe render for the cups (8 images, dissolve), `figure/l` + "cups" Inter 17 `ink/2`, round −/+ 52.
- **Taste:** `title/s` word above; track 14 high `press/well`; the knob render as thumb (`thumb`); a 2×24 `ink/4`
  notch at the bag's balance; Brighter / Richer in `meta` at the ends. Drag or arrow keys, snaps to .05.
- **Segmented:** track `press/well` h 44, thumb `raise/white` 38, label Inter 15/560 (`ink/1` on, `ink/3` off).
- **Bag (Home):** 60×75 bag render, name `title/s` (wraps at word breaks), roaster `body`, three tasting dots (6,
  filled `ink/1`, empty 1.25 ring `ink/3`) + the dial-in word.
- **Bag card:** 240×300 render on `ground` with its contact shadow, name Funnel 26/28, roaster · country, notes in
  `ink/3`, dots + word.
- **Taste check:** cup render 132×110 (`arrive`), "How was it?" `title/s`, three `raise/white` chips h 44; the pick
  stays `press/well` and the question becomes the next cup's change.
- **Pairing:** white cards radius 32 on `tray`; searching shows the knob render dark; found shows the machine render,
  "Ondo · Kitchen", one Connect pill; connected shows the ring lit all the way round.
- **Live Activity:** tile `#26272A` radius 26; carafe render on the same ground; Funnel 38 time, Inter 14 stage at 70%
  white; progress line 5 high, `lit/on-dark`. Island: the ring mark 20 + the time in `lit/on-dark`.
- **App icon:** the knob render, face on, on its powder-coat plate, the ring lit to 72%.
