# Home accessory

It's part of your house, like your lights.

The phone's own grammar, done exactly: SF Pro at Apple's sizes and tracking, true system greys, a room page of
tiles, Liquid Glass only on the controls that float over the page, Apple's springs. Ondo is a tile in the Kitchen,
told on or asleep by its material the way Home tells a lamp. Its control sheet is a light's: one tall fat pill,
filled from the bottom, here with the coffee itself (its colour is the strength), and the header reads it back in
words. Cups are round buttons, never a slider. Pairing is Home's: scan the code, it's found, name it and pick its room
in one step. The thing only Ondo has: the tile's icon disc is the machine's own round front control, and its thin
ring lights (in the app, on the Lock Screen, in the Island, on the hardware) only for state: ruby while it brews,
blue when it needs you.

## Colour variables (collection `ondo`, mode `light`; collection `brew`, the coffee)

| Variable | Value | Job |
| --- | --- | --- |
| `ink/1` | `#000000` | titles, values, actions |
| `ink/2` | `rgba(60,60,67,.60)` | state lines, metadata (iOS secondaryLabel) |
| `ink/3` | `rgba(60,60,67,.30)` | chevrons, empty dial-in marks |
| `ink/4` | `rgba(60,60,67,.18)` | the ring round a cup the tank can't fill |
| `ground` | `#F2F2F4` | the room page (true neutral, a hair off iOS's blue F2F2F7) |
| `tile/on` | `#FFFFFF` | a tile that's awake: opaque, lifted |
| `tile/off` | `#E5E5E8` | asleep (scheduled): recessed into the page |
| `fill/quiet` | `rgba(120,120,128,.12)` | tracks, the pill's empty part, cups, quiet buttons |
| `ondo/ruby` | `#B81D3A` | **Ondo's colour.** Good filter coffee held to the light is ruby at the carafe's edge: the colour of the clear, light-roast brew this machine exists to make. The ring's light, the one primary button, the brewing figure, the schedule switch. |
| `ondo/ruby-press` | `#9E1631` | the primary, pressed |
| `ondo/ruby-on-dark` | `#FF5470` | Lock Screen, Dynamic Island, Control Center, dark icon |
| `state/attention` | `#0A7CFF` | the one state hue: needs your hand (water, beans, descale). Water is blue anyway. |
| `scrim` | `rgba(0,0,0,.24)` | behind the sheet |

`brew/*` (the strength pill's liquid, the carafe; never a UI colour): `brighter #8E1F2C` · `·25 #6C1B20` ·
`balanced #4A1714` · `·75 #32120F` · `richer #1A0C0A`. The bag label colours (`#F2D649`, `#4B3FD9`, `#F0468C`) only
on the bags' own art.

## Text styles (SF Pro: Display ≥ 20 pt, Text below; the system picks by size)

| Style | Size/line | Weight | Tracking | Job |
| --- | --- | --- | --- | --- |
| `Large Title` | 34/41 | Bold | +0.40 | the room |
| `Hero` | 56/60 | Medium | −1.2, tabular | the one figure a tile is about (time left) |
| `Title 1` | 28/34 | Bold | +0.38 | pairing titles |
| `Title 2` | 22/28 | Bold | −0.26 | section heads, with a chevron |
| `Headline` | 17/22 | Semibold | −0.43 | tile names, sheet header, buttons |
| `Subhead` | 15/20 | Regular | −0.23 | state lines (ink/2) |
| `Footnote` | 13/18 | Regular | −0.08 | the recipe one step down, tabular |

## Effect styles

| Style | Figma | Prototype |
| --- | --- | --- |
| `glass/regular` | **Glass** light −45° 80%, refraction .5, depth 14, dispersion 0, frost 6; fill white 46%; drop 0 .5 1 / 10%, 0 8 24 / 8% | `backdrop-filter: url(#lens) blur(6px) saturate(1.8)`: an SVG displacement map made per shape (edges bend, middle true); rim = inset 0.5 px white 95% top, black 6% bottom |
| `glass/clear` | Glass as above, fill white 16% | over the bag art and type |
| `glass/dark` | Glass frost 14–20, fill black 38%, rim white 28% | Lock Screen Live Activity, Control Center |
| `blur/nav` | **Progressive background blur** top → down, 16 → 0 over 96–108; + linear ground 86% → 0 | 4 stacked backdrop blurs (2, 4, 8, 16) with stepped masks |
| `blur/dock` | Progressive background blur bottom → up, 12 → 0 over 112 | same, mirrored |
| `shadow/lift` | drop 0 0 0 .5 / 4% (hairline), 0 .5 1 / 8% (contact), 0 6 20 / 6% (wide) | tiles on, bag card, schedule |
| `shadow/sheet` | drop 0 −12 40 / 10% | the sheet |
| `liquid/surface` | linear white 28% → 0 over 14, 1 px white 55% top line | the pill's meniscus |

Radii: tile 24 · sheet 38 (top) · pairing card 44 · strength pill min(44, w/3) · small tile 22 · capsules 999 ·
discs 50%. Spacing 4 · 8 · 12 · 16 · 24 · 32; page margin 16; tile padding 11 (disc) / 16 (text).

## Motion (Apple response/damping → Figma spring stiffness/damping, mass 1)

| Name | Response / damping | Stiffness / damping | Use |
| --- | --- | --- | --- |
| `spring/press` | .20 / 1.0 | 987 / 63 | press: scale .97 (.92 cups, .94 glass) on pointer-down |
| `spring/default` | .35 / 1.0 | 322 / 36 | the pill lifting to 1.03 when held |
| `spring/sheet` | .42 / .86 | 224 / 26 | the sheet rising; scrim 250 ms |
| `spring/fill` | .25 / 1.0 | 632 / 50 | the fill settling on the nearest word (0, .25, .5, .75, 1) on release; the drag itself is 1:1 |

Reduced motion: springs become 160 ms fades. Reduced transparency: glass becomes `tile/on` (or #2C2C2E dark).

## Element recipes

- **Room tile (large):** frame 370×192, radius 24, fill `tile/on` + `shadow/lift` (asleep: `tile/off`, inner shadow
  0 .5 1 / 6%). Disc top-left at 11. Text auto layout bottom-left: Hero (brewing only, ruby), Headline "Ondo",
  Subhead state. Machine render bottom-right, 104 wide. Pressed: scale .98.
- **Disc (the front control):** 44 circle; ready `#FFF` + hairline; brewing `ondo/ruby`, glyph white; attention
  `state/attention` with a drop; asleep `fill/quiet` 16%. Ring: 54 circle stroke 2, track at 16%, arc = progress,
  round cap, starts at 12 o'clock. Same part in the Island (20), Live Activity (40), Control Center.
- **Strength pill:** 124×268 (sheet), radius 41, fill `fill/quiet`; liquid layer from the bottom, height 20% + 80% ×
  strength, fill `brew/*` by strength, `liquid/surface` on top, bean glyph white 90% near the foot. "Richer" above,
  "Brighter" below (Footnote ink/2). Header reads back the word ("A touch brighter · 2 cups"). Held: scale 1.03,
  inner stroke 2 black 8%.
- **Cups:** grid 4 × 2, cells 56 (58 on the board), gap 12/14. Circle `fill/quiet`, Title-3 22 medium tabular.
  Chosen: fill `ink/1`, number white. Beyond the tank: no fill, 1 px `ink/4` ring, number ink/2, 9 px blue drop.
- **Brew button (primary, once per screen):** h-pill 56, fill `ondo/ruby`, Headline white; rim inset .5 white 40%
  top, black 20% bottom; drop 0 8 22 ruby 22%. In Figma: Glass refraction .2 depth 6 frost 0 over the fill. Pressed:
  scale .97, `ondo/ruby-press`. Can't: fill `fill/quiet` 14%, label is the reason in ink with a blue drop ("Add
  water to brew 2 cups").
- **Dock:** floats 30 above the bottom, 16 in; Glass circle 56 (Taste and cups) + the Brew button 302. Brewing: one
  Glass capsule 370×64: disc 32 with ring, "Ready about 9:44" Subhead-semibold / bag · cups · word, quiet Stop 44.
  Done: Glass 370×112 radius 32, "How was it?" + three capsules (white 72%).
- **Level pills:** h-pill 52, white, hairline + contact; icon 20 ink/2, Subhead-semibold name, Footnote count in
  cups. Low: icon in a 26 `state/attention` disc, the count in blue.
- **Bag card:** 370 auto height, radius 24, white + `shadow/lift`, padding 14; art well 84 wide `ground` radius 12
  with the pouch; Headline name (wraps at words), Subhead roaster · country, Subhead notes, foot: dial-in marks
  (three 6 px dots, ruby filled per tasting) + word, grams · cups tabular.
- **Schedule row:** white radius 24, "7:00" 34 medium tabular, Subhead-semibold label + ink/2 detail, switch 64×28
  (on `ondo/ruby`).
- **Sheet:** top 156, radius 38 top, white, `shadow/sheet`, grabber 36×5 ink/3; header disc 40 + Headline + read-back
  + Glass close 36; Home behind under `scrim`.
- **Live Activity:** Glass dark 370×164 radius 28 frost 18: disc 40, "Pouring" Headline / stage · bag Subhead
  white 62%, time 36 medium `ruby-on-dark`; stage bar 6 high, four segments at their true lengths (25/45/180/40 s),
  gap 3; foot "Ready about 9:44" + Stop capsule white 16%. Island compact 252×37: disc 20 leading, time trailing.
- **Pairing:** card 370×640 radius 44: viewfinder 300×260 radius 30 with white corner brackets on the setup code;
  Found: the machine with its ring lit ("this is the one on your counter"), name field (h 52 `fill/quiet`), room
  capsules (chosen = ink), "Add to Kitchen" primary; Connected: the tile itself, "Done" quiet.
- **App icon:** squircle, ground white → #E9E9EC linear; the knob (47%, linear white → #D4D4D9, contact shadow)
  inside its lit ring (62%, stroke 2.8% `ondo/ruby`). Dark: ruby-on-dark on #2A2A2D → #0E0E10. Tinted: one grey.
- **Machine render:** SVG in `machine.tsx` (front view, lit upper-left): flat fills and linear gradients only, a
  1.4 px blurred contact shadow under the base. In Figma: import as vectors.
