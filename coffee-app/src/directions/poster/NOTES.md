# Poster fields

Every bag has a voice.

Each coffee is printed as a poster: its label colour is the whole ground, and everything on it is one ink (the label's
own black or white). Nothing is tinted: text ranks by size and weight alone, and the only "grey" is a printer's screen,
the ink broken into dots. The bag's one motif sits behind the name as a 14% screen; brewing prints it solid from the
bottom up, like the carafe filling, and the name knocks out of it in the ground colour. When the cup is ready the
motif is fully printed. The Brew sheet is the same poster's reverse: ink becomes the ground, the colour becomes the
ink. Pairing and anything without a coffee is plain white with black ink.

## Variables

### Collection `Coffee` (one mode per bag; the whole app re-colours by switching mode)

| Variable | Geisha | Hambela Natural | Pink Bourbon Thermal Shock |
| --- | --- | --- | --- |
| `field` (colour) | `#F2D649` | `#4B3FD9` | `#F0468C` |
| `ink` (colour) | `#141414` | `#FFFFFF` | `#141414` |
| `name/size` (number) | 156 | 120 | 112 |
| `motif` (string) | jasmine | berries | hibiscus |
| `motif/x`, `motif/size` (px), `motif/reach` (0–1 of the name block) | 70, 480, 0.56 | 20, 430, 0.30 | 40, 450, 0.60 (turned 14°) |

Contrast, ink on field: Geisha 12.7 : 1, Hambela 7.0 : 1, Pink 5.2 : 1 (all AA for text). Reverse (field on ink) is the same pair. No
field or ink sits between hue 15° and 45° (no orange or amber): yellow is 50°, pink 335°, violet 245°.

### Collection `Side` (aliases into `Coffee`; two modes)

| Variable | Front (Home, cards, Live Activity) | Reverse (the Brew sheet) |
| --- | --- | --- |
| `side/ground` | `{field}` | `{ink}` |
| `side/ink` | `{ink}` | `{field}` |

Every component is drawn only in `side/ground` and `side/ink`, so it works on both sides of every coffee.

### Collection `Neutral` (one mode: pairing, foundations)

`paper #FFFFFF`, `ink #141414`.

### Screens (no tints, ever)

| Name | What | Figma |
| --- | --- | --- |
| `screen/14` | ink dots r 0.9 on a 6 px lattice turned 45° (14% cover) | Halftone shader fill, ink on transparent, dot 1.8, spacing 4.24, angle 45° |
| `screen/hatch` | 1.25 px ink lines every 6 px at 45° | pattern fill (image tile), disabled only |
| `grain/riso` | ground-colour speckle through solid ink | Noise, duo, `side/ground` on transparent; or the Riso shader over the solid layer |

## Text styles

Poster face **Archivo** (`wght` 100–900, `wdth` 62–125); text face **Instrument Sans**. Figures tabular (`tnum`).


| Style | Font | Size / line | Tracking | Job |
| --- | --- | --- | --- | --- |
| `poster/name` | Archivo 800, wdth 62 | `name/size` / 0.86 | −2% | the coffee's name, set to the edge, breaks only at words |
| `poster/figure` | Archivo 800, wdth 62 | 56 / 0.9 (64 for the brew timer, 120 for cups, 44 in a slot) | −1% | the number the state is about |
| `poster/head` | Archivo 800, wdth 62 | 40 / 0.95 | −1% | sheet title, the taste word, "How was it?" |
| `poster/mark` | Archivo 800, wdth 100 | 18 / 22 | −1% | Ondo |
| `poster/button` | Archivo 700, wdth 88 | 19 / 24 (17 on chips) | 0 | pill labels |
| `text/lead` | Instrument Sans 500 | 17 / 22 | 0 | credit, tasting notes, values |
| `text/body` | Instrument Sans 400 | 15 / 20 | 0 | corners, recipe line, captions |
| `text/small` | Instrument Sans 500 | 13 / 16 | +1% | level names (sentence case, never caps) |

Only poster type (≥ 40 px) ever sits on the motif. The motif is placed against the name: its lowest point lands
`motif/reach` of the way down the name block, its highest stays 6 px under the top row, and it shrinks rather than
cross either, so the notes and credit (set under the name) and the top row always sit on clear ground, in every
state. Under the Brew sheet the poster's words fade out (160 ms), leaving the motif, so no line is half-covered.

## Effects

- `lift/sheet`: drop shadow 0 −1 0 `#000` 8% (contact) + 0 −6 18 `#000` 8% (wide). The sheet is the only lifted thing.
- No glows, gradients, blur or glass: a poster is flat. Depth is the sheet; texture is the screen and the grain.

## Radii, strokes, spacing

Radii: `pill` full, `sheet` 32 (top corners), `card` 20 (bag posters), `activity` 24, `icon` 40 at 180.
Strokes: `rule` 1.5, `outline` 1.5 inside, `focus` 3 `side/ink` offset 3.
Spacing: page margin 20; gaps 4, 8, 12, 16, 24, 32. Pills 60 tall (chips 48); round buttons 60 (Adjust), 40 (close).

## Motion (motion.dev → Figma Motion)

| Name | Spec | Used for |
| --- | --- | --- |
| `spring/press` | spring stiffness 600, damping 40 | pills and buttons: scale 0.97 on press (round buttons 0.94) |
| `spring/sheet` | spring 380 / 38 in; 520 / 46 out (exits quicker) | the Brew sheet rising from the bottom edge, where Adjust sits |
| `spring/value` | spring 500 / 30 (slight overshoot) | the cups numeral, y 8 → 0 |
| `print` | linear, tied to brew progress | the motif's solid layer: clip rect top = `motif/y + motif/size × (1 − progress)` |
| `stagger/name` | per word, 45 ms, y 18 → 0 + opacity, 320 ms cubic(0.2, 0.8, 0.2, 1) | the name when the bag (mode) changes; never on first draw |
| `ready` | once, 420 ms cubic(0.3, 1.5, 0.5, 1), scale 1.02 → 1 | the printed motif settling when the cup is ready |
| ruler ticks | 120 ms ease-out on height | the taste ruler following the pin |

Reduced motion: the sheet and the name fade (160 ms) instead of moving; the print still follows progress (it is data).

## Element recipes

- **Home (the poster)**: frame 402 × 874, fill `side/ground`, vertical auto layout: status bar 62 (ink), top row 34
  (Ondo `poster/mark` + room `text/body` left, "Roasted Dec 4" right), the art frame (fill container), the base
  (levels, actions, padding 0 20 50). The art frame stacks three layers at one size: (1) the motif vector, fill
  `screen/14`; (2) name (`poster/name`), notes (`text/lead`), credit (`text/body`) in `side/ink`, bottom-aligned,
  padding 0 20 22; (3) the print layer: rectangle fill `side/ink` + `grain/riso`, with the same words copied in
  `side/ground`, masked by the motif and clipped by a rectangle whose top follows `print`.
- **Brew pill**: auto layout h 60, padding 0 24, radius full, fill `side/ink` + `grain/riso` (Noise duo,
  `side/ground` 22%), label `poster/button` in `side/ground`. Pressed: scale 0.97 `spring/press`. Disabled: no fill,
  stroke 1.5 inside `side/ink`, `screen/hatch` fill; the label is the reason ("Add water to brew 2 cups") in
  `text/lead` 16 on a `side/ground` pill so the hatch stops short of it. Brewing: the pill gives way to the time
  (`poster/figure` 64) + stage, and an outline Stop.
- **Adjust**: 60 circle, stroke 1.5 inside `side/ink`, two-slider glyph 26, stroke 1.75, knobs filled `side/ground`.
  Opens the sheet.
- **Outline pill / chip**: h 60 / 48, padding 0 26 / 0 18, stroke 1.5 inside, label `poster/button`. Pressed: fill
  `screen/14`. Chosen chip: the Brew pill's fill (printed).
- **Levels**: grid 3 columns, gap 12, top rule 1.5, padding-top 12. Name `text/small`, value `text/lead` tabular
  ("4 cups"). Low: a `tag` after the value (h 20, padding 0 8, radius full, fill `side/ink`, label 13/600
  `side/ground`); low water turns the column into a button with "Tap when filled" underlined.
- **Brew sheet**: frame 402 × 640, top radius 32, `Side` mode Reverse, `lift/sheet`. Grabber 36 × 5; title
  `poster/head` "Brew" + close 40; recipe line `text/body` (°C · ratio · grind · bloom: the numbers, one step down);
  Cups; rule; Taste; the Start pill (the Brew pill on the reverse).
- **Cups**: numeral `poster/figure` 120 tabular + "cups" / "of 8"; a row of eight 36 motif marks in 44 targets:
  chosen = printed (fill), the rest = drawn (`line` look: each shape stroked 1.5, later shapes over earlier).
- **Taste**: the word in `poster/head`; a 362 ruler of 31 ticks, 1.5 × 8, lengthening to 28 over the five ticks
  nearest the pin (cosine), on a 1.5 baseline; pin 5 × 52 radius 3 `side/ink`; "Brighter" / "Richer" `text/body`.
  Drag or tap anywhere on it; arrow keys step 5%.
- **Bag card**: 220 × 340, radius 20, fill `field` in its own mode: roaster `text/small` (+ "In use" tag), the
  poster at half scale (motif screen + name at 0.46 × `name/size`), a rule, process and altitude, grams left and the
  dial-in word.
- **Pairing**: Neutral mode, white. The machine drawn in one ink: smoked-glass hopper = `screen` (it is tinted
  glass), clear tank = line, column solid with the recess and control cut out, carafe = line, base solid.
  Searching: everything in screen. Found: printed. Connected: the ring cut wide (lit).
- **Live Activity**: 370 × 168, radius 24, fill `field` (the brewing bag's mode), motif 104 printing with progress,
  name 30 condensed, time `poster/figure` 44 + stage. Island compact: the motif 22 in white + time.
- **App icon**: default black with the round control and its ring in white; alternates per bag (field + motif,
  printed), switched to follow the bag in use.
