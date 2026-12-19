# Night

6 a.m., lights off. The phone is the brightest thing in the kitchen, so the screen is OLED black and almost nothing
on it is lit: one white focus, everything else in three dimmer greys. Home is three things, top to bottom: what the
machine is doing (a few words; while it brews, the time left), the carafe drawn as a ring of eight cups that carries
the state, the coffee in it, and the one action. The settings wait at the foot, pulled down to one line.

The ring has one grammar. A cup outlined in white is one to brew; while it brews the outlined cups fill white in
order; solid white is a full cup. A red dashed cup is one this brew wants that the water can't cover, and a blue line
inside the ring is how far the water reaches. A grey hairline ring is a machine that isn't there. Water and beans
show only where they matter: Low water, and the line above Brew in the Cups sheet. Blue only ever means water; red
only the low-water shortfall. Nothing else is coloured (the bag in the camera is the camera's picture, in its label
colour). The buttons are matte: a pale pill with a soft top light for the one primary, dark pills and dark round
buttons with a lip of light for the rest, pressed in when touched. No shine, glow or pool of light.

## Colour variables (collection `night`, one mode)

| Variable | Hex | Job |
| --- | --- | --- |
| `ground` | `#000000` | the screen, OLED off |
| `surface/1` | `#0E0E0E` | a sheet, the pull-up, the coffee's tile, the found card |
| `surface/2` | `#171717` | an open cup in the ring, the segmented track, a disabled pill |
| `surface/3` | `#232323` | a dark button, the segmented thumb, the working pill |
| `line` | `#2C2C2C` | hairlines: the ring with nothing live, the found card's rule |
| `ink/1` | `#F2F2F2` | the one focus: titles, the figure, this brew's cups, the primary pill (never pure white) |
| `ink/2` | `#A6A6A6` | body, the preset line |
| `ink/3` | `#707070` | meta, units, the roaster |
| `ink/4` | `#474747` | disabled; cups past the water |
| `water` | `#4C9BFF` | water, and only water: its reach in the ring, the key on the levels line |
| `short` | `#FF3B42` | the low-water shortfall, and only that: a clear red (hue 358, never toward orange) |
| `on-focus` | `#0A0A0A` | words on the primary pill |

Scrim `#000000` 62%. Grabbers `#3A3A3A` (`#262626` when the pull-up is locked). The camera ground `#0B0B0B`.

## Text styles (Geist only, two weights, tabular figures everywhere)

| Style | Font | Size / line | Tracking | Job |
| --- | --- | --- | --- | --- |
| `Figure` | Geist Regular 400 | 48 / 48 | −3% | the cups, in the ring's centre |
| `Title` | Geist Medium 500 | 28 / 34 | −2% | the state ("Ready to pour"; the time left, "2:48", while it brews), a sheet's title (balanced wrap) |
| `Label` | Geist Medium 500 | 17 / 22 | −1% | button labels, the coffee's name |
| `Body` | Geist Regular 400 | 15 / 20 | 0 | the supporting line, the roaster, a row's name, hints |
| `Body strong` | Geist Medium 500 | 15 / 20 | 0 | values in rows, segmented choices, words that act |
| `Caption` | Geist Regular 400 | 13 / 16 | 0 | units, numerals on the arc, the preset line, group names |

Sentence case everywhere; no caps. (The status bar is the iOS kit's own.)

## Effect styles

| Effect | Figma recipe |
| --- | --- |
| `top light` (the primary) | inner shadow 0 1 0 0 `#FFFFFF` 90%; inner shadow 0 −2 4 0 `#000000` 10%; drop shadow 0 1 2 0 `#000000` 60% |
| `pressed in` (the primary) | inner shadow 0 2 5 0 `#000000` 24% (no top light) |
| `lip` (dark buttons, thumb) | inner shadow 0 1 0 0 `#FFFFFF` 9%; inner shadow 0 −1 0 0 `#000000` 50%; drop shadow 0 1 2 0 `#000000` 80% |
| `lip in` (dark, pressed) | inner shadow 0 2 6 0 `#000000` 75%; inner shadow 0 0 0 1 `#000000` 30% |
| `well` (segmented track) | inner shadow 0 1 0 0 `#000000` 70%; inner shadow 0 −1 0 0 `#FFFFFF` 5% |
| `sheet edge` | inner shadow 0 1 0 0 `#FFFFFF` 7% (the top edge catches the room; nothing else) |

## Radii and spacing

- Radii: sheet 32 (top), pull-up 28 (top), pill 28 (full), tile 20, segmented track 18 / thumb 14 (concentric: 18 − 4),
  viewfinder corners 14, bag 22. Round buttons are circles: 36 (steppers), 44 (close).
- Spacing: 2, 4, 6, 8, 12, 16, 24, 28, 32. Page margin 24 on every screen and sheet.

## Motion (motion.dev = Figma Motion)

| Token | Spring / curve | Use |
| --- | --- | --- |
| `press` | spring 600 / 40, mass 1 (in within 100 ms) | any press: pills scale .97, round .92, the ring and tile .98 |
| `sheet` | spring 420 / 40 (the kit) | a sheet rising from the foot; the found card rising |
| `cup` | 220 ms, cubic-bezier(.2, 0, 0, 1) | a cup changing what it shows (outline → full) |
| `fill` | linear with the brew's progress | the outlined cups filling white, clockwise |
| `thumb` | 260 ms, cubic-bezier(.2, 0, 0, 1) | the segmented thumb sliding |
| `fade` | 160 ms, cubic-bezier(.2, 0, 0, 1) | the state's words changing in place |

Reduced motion: no scale, no slide, every change instant.

## Elements, as Figma recipes

- **The ring (Home).** Frame 300 × 300, no fill. Eight cups, each an **Ellipse 280 × 280 with Arc**: start
  −88.5° + 45° × (cup − 1) (Figma measures from 3 o'clock, so cup 1 starts just past 12), sweep 11.7% (42°, a 3° gap),
  ratio 80.7% (inner r 113). Variants: *open* fill `surface/2`; *brew* fill `surface/2` + stroke 2 inside `ink/1`;
  *full* fill `ink/1`; *short* no fill, stroke 1.5 inside `short`, dash 4 gap 3; *dry* no fill, stroke 1 `ink/4`,
  dash 2 gap 3; *off* no fill, stroke 1 `line`. Brewing: a second arc on a *brew* cup, fill `ink/1`, its sweep the
  cup's share of the progress (`fill`). The water's reach: a vector arc r 104, stroke 2 `water`, round caps, from just
  past 12 o'clock to the end of the last cup it covers. Centre (auto layout vertical, gap 4, centred): `Figure`
  `ink/1` (the cups, in every state; nothing offline), `Caption` `ink/3` ("cups"); when a tap changes the cups, a 12
  Lucide chevrons-up-down after "cups". A tap opens Cups (Ready, Low water).
- **The ring as the control (Cups sheet).** Frame 292; ellipse 228 (r 114), ratio 78% (r 89); the same variants, the
  cups past the water *dry*. Numerals 1–8: one `Caption` text layer each, centred on r 130, rotated to the arc (the
  lower half turned 180° so none reads upside down); the picked count `ink/1`, the rest `ink/3`, past the water
  `ink/4`, short `short`. A tap or drag on a cup picks that many.
- **Home.** Frame 402 × 874, fill `ground`. The state at x 24, y 96: auto layout vertical, gap 6: `Title` `ink/1`,
  the supporting line `Body` `ink/2` (Offline breaks after its first sentence). The ring at y 232, centred. The foot,
  anchored 104 from the bottom, x 24, w 354: the coffee tile, then (Low water) the reason, then the action, gap 24
  (16 and 12 around the reason). The pull-up at the bottom.
- **Primary.** Auto layout, h 56, padding 0 24, radius 28, fill `ink/1`, label `Label` `on-focus`, `top light`.
  Pressed: fill `#E0E0E0`, `pressed in`, scale .97 on `press`. Disabled: fill `surface/2`, label `ink/4`, inner
  shadow 0 1 0 `#FFFFFF` 4%, its reason above it. Working ("Connecting…"): fill `surface/3`, label `ink/2`, `lip`,
  locked.
- **Secondary (Stop).** The same pill, fill `surface/3`, label `Label` `ink/1`, a 11 × 11 square r 2.5 before it,
  `lip`. Pressed: fill `#1B1B1B`, `lip in`, scale .97. Disabled: fill `surface/2`, label `ink/4`, no effect.
- **Dark round.** Ellipse 36 (44 for close), fill `surface/3`, `lip`, a Lucide glyph 16 (20) stroke 2 `ink/2`.
  Pressed: fill `#1B1B1B`, `lip in`, scale .92. Disabled: fill `surface/2`, glyph `ink/4`, no effect.
- **Words that act** (Scan again, Back to the preset). `Body strong` `ink/2`, no fill; pressed `ink/1`; a 16 Lucide
  glyph before it when it has one.
- **Reason.** Auto layout horizontal, gap 8, centred over the button: a 6 dot `short`, the reason `Body` `ink/1`. A
  tap refills (the machine's sensor would).
- **Segmented control (Amount).** Track: auto layout horizontal, padding 4, radius 18, fill `surface/2`, `well`. Thumb:
  radius 14, fill `surface/3`, `lip`, slides on `thumb`. Options: two lines, `Body strong` (`ink/1` picked, `ink/2`
  not) over `Caption` `ink/3` ("250 ml"). Pressed option: fill `#121212`, inner shadow 0 2 5 `#000000` 80%. Disabled:
  labels `ink/4`, thumb `#1D1D1D` flat.
- **Coffee tile (Home).** Auto layout horizontal, padding 14 14 14 18, gap 12, radius 20, fill `surface/1`, inner
  shadow 0 1 0 `#FFFFFF` 5%. Text: auto layout vertical, gap 2: the name `Label` `ink/1`, "Roaster · Dial-in word"
  `Body` `ink/3`; a 20 Lucide chevron-right `ink/3`. Pressed: fill `#141414`, scale .98. While it brews: no chevron
  and no tap. The leading slot is where the coffee exploration's mark drops in.
- **Coffee row (Coffee sheet).** Auto layout horizontal, min h 64, padding 10 0, the same text stack; trailing: a 20
  check `ink/1` (in the machine) or "Put in" `Body strong` `ink/2`. Groups "In the machine" and "On the shelf",
  `Caption` `ink/3`, 20 apart.
- **Taste ruler (Settings).** Frame 354 × 60. 41 lines 1.5 wide, radius .75, 8.25 apart; within six lines of the pin
  they lengthen 10 → 28 and brighten `ink/4` → `ink/2`. The pin 2 × 44 `ink/1`. A dot r 2 `ink/3` under the coffee's
  own balance. Above it "Taste" `Body` `ink/2` and the word (`Label` `ink/1`); under it "Brighter" and "Richer"
  `Caption` `ink/3`.
- **Number row (Settings).** Auto layout horizontal, space between, min h 52: the name `Body` `ink/2`; then round 36
  minus, the value `Body strong` `ink/1` in a fixed 112 centred, round 36 plus, gap 6. "Back to Geisha's preset"
  appears under the rows only when something changed, in room kept for it.
- **Pull-up.** Rectangle 402 × 84, radius 28 28 0 0, fill `surface/1`, `sheet edge`; grabber 36 × 5 r 3 `#3A3A3A`, 8
  from the top; the preset line `Caption` `ink/2`, centred. Locked (brewing, offline): a 12 Lucide lock before the
  line, the line `ink/3`, the grabber `#262626`.
- **Sheet.** Radius 32 at the top, fill `surface/1`, `sheet edge`, grabber 36 × 5 `#3A3A3A`; content padding 2 24 12,
  plus 34 for the home indicator. Home stays behind a `#000000` 62% scrim.
- **Scan a bag.** Full-screen frame, fill `#0B0B0B` (no photo). Viewfinder 264 × 336 at y 132: four corner brackets
  34 × 34, stroke 3 `ink/1` on two sides, radius 14 (`ink/3` while reading). The bag: rectangle 192 × 268, radius 22,
  its label colour, rotated −3°. The hint `Body` `ink/2` at y 492. Shutter: ellipse 78 stroke 3 `ink/1` around an
  ellipse 62 `ink/1` with `top light` (`ink/4` while reading). Close: dark round 44 at the top right. Found: a card
  rises (auto layout vertical, padding 28 24 42, radius 32 top, fill `surface/1`, `sheet edge`): the name `Title`,
  the roaster and "Country · Process" `Body` `ink/2`, a 1 px `line` rule, what the machine will do `Body` `ink/1`,
  the primary "Use this coffee", "Scan again".
