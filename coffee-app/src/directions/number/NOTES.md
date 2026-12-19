# The number

Say one thing; a glance is enough.

Every screen holds one figure, set huge in a condensed grotesk, and one word under it. Everything else steps far
down: a quiet line, two small level figures, one pill. The figure is the interface: it rolls digit by digit when it
changes, so the change itself is the feedback. The ground is white and the ink is near-black; the only hue is the
coffee in the hopper, printed as its roaster's label behind the bag's name, and once, when the cup is ready, as the
whole ground.

## Tokens (Figma variables)

### Colour: collection `number`, one mode per surface; `bag` collection with a mode per coffee

| Variable | Paper (default) | Label (the cup ready) | Use |
| --- | --- | --- | --- |
| `ground` | `#FFFFFF` | `bag/label` | the screen |
| `ink/1` | `#0A0A0A` | `bag/ink` | the figure, words, the primary pill |
| `ink/2` | `ink/1` @ 56% | `bag/ink` @ 62% | the quiet line, captions |
| `ink/3` | `ink/1` @ 32% | `bag/ink` @ 40% | units, scale ends, the recipe line |
| `fill/quiet` | `ink/1` @ 6% (`#F0F0F0` on white) | `bag/ink` @ 10% | secondary pills, the selected digit, icon circles |
| `fill/off` | `#BDBDBD` | `bag/ink` @ 28% | the disabled pill (its label stays white) |
| `scrim` | `#000000` @ 24% | | behind the sheet |

| `bag` variable | Geisha | Hambela Natural | Pink Bourbon |
| --- | --- | --- | --- |
| `bag/label` | `#F2D649` | `#4B3FD9` | `#F0468C` |
| `bag/ink` | `#141414` | `#FFFFFF` | `#141414` |

The rule: `bag/label` appears once per screen (the label block behind the bag's name), or as the ground on the cup
ready, where the label block drops out. No other hue exists. No state colour: state is a word and a figure.

### Type: Archivo only (Google Fonts, variable `wght` 100–900, `wdth` 62–125, tabular figures by default)

| Style | Size / line | Weight | Width | Tracking | Use |
| --- | --- | --- | --- | --- | --- |
| `figure/display` | 276 / 1 (trimmed to the digits) | 520 | 62 | −4% | the one figure on Home |
| `figure/sheet` | 208 / 1 (trimmed) | 520 | 62 | −4% | the one figure in a sheet or moment |
| `figure/small` | 40 / 1 (keypad 34, scale 30) | 520 | 62 | −1% | level figures, keypad digits, the taste scale |
| `word` | 28 / 34 | 540 | 100 | −2% | the one word ("Ready", "Pouring") |
| `body` | 17 / 22 | 420 | 100 | −0.5% | quiet lines, reasons |
| `label` | 17 / 22 | 600 | 100 | −0.5% | pill labels |
| `caption` | 13 / 16 | 450 | 100 | 0 | under level figures, scale ends |
| `tab` | 24 / 1 | 560 | 62 | −1% | the live figure in the tab pill |

Figures: `tnum` always (Archivo's default figures are tabular). No caps styles anywhere.

### Radii

| Variable | Value | Use |
| --- | --- | --- |
| `radius/pill` | 999 | pills, the tab pill, icon circles, the selected-digit disc |
| `radius/sheet` | 40 | the sheet's top corners (the screen's corner) |
| `radius/label` | 6 | the bag-label block behind a name |
| `radius/card` | 28 | the bag cards |

### Spacing

`space/4 8 12 16 24 32 48`. Screen margin `20`. Pill height `56`, pill gap `8`. Icon circle `44`. Tab pill `62`,
slot `84 × 50`.

### Effects (effect styles)

| Style | Figma | Use |
| --- | --- | --- |
| `lift` | Drop shadow 0 1 2 #000 8%, drop shadow 0 12 32 #000 8% | the tab pill, the sheet |
| `roll-window` | Progressive layer blur on the digit window, 0 → 10 over its top and bottom 14% | the figure's edges while a digit rolls |
| `scrim` | Fill `scrim` | behind the sheet |

### Motion (motion variables)

| Variable | Value | Use |
| --- | --- | --- |
| `roll` | spring stiffness 420, damping 34, mass 1 | each digit rolling to its new value |
| `roll/stagger` | 40 ms per character, left to right | Motion text stagger (per letter) on the figure |
| `word` | 260 ms, cubic (0.2, 0.8, 0.2, 1), y 0.45 em → 0, opacity 0 → 1 | the word changing, staggered 14 ms per letter |
| `word/exit` | 120 ms, ease-in, opacity → 0 | the old word leaving |
| `press` | spring stiffness 700, damping 40; scale 0.97 | pills and digits, within 120 ms |
| `sheet` | spring stiffness 380, damping 40 | the sheet rising from the pills it was opened from |
| `ground` | 480 ms, cubic (0.4, 0, 0.2, 1) | the ground filling with the label on the cup ready |

Reduced motion: digits and words crossfade in place (opacity 0 → 1, 160 ms), the sheet fades, nothing travels.

## Element recipes

Auto layout everywhere; screen margin 20; the figure is a text layer bound to a variable (`cups`, `timeLeft`,
`water.cups`), with each character its own frame so Motion can stagger it.

- **Figure (signature):** text `figure/display`, one frame per character with clip content (vertical only), the
  frame's fill-less top and bottom 12% under `roll-window`. On a value change: smart animate, each changed character
  slides 62% of its height (up when the figure grows, down when it falls) on `roll`, Motion text stagger per letter 40
  ms left to right; opacity 0 → 1 over 180 ms. A character that changes again within 320 ms swaps without rolling.
  The unit ("cups", "cups of water") sits right of it in `word`, `ink/2`, bottom-aligned to the figure's baseline.
- **Word line:** h auto layout gap 0: the label block, a `·` in `ink/3` (margin 8/9), then the word. The word is a
  text layer with Motion text stagger per letter (`word`), the old one fading on `word/exit`.
- **Label block:** the bag's name, `word` style, fill `bag/label`, text `bag/ink`, padding 0 6, radius 6, box per
  line (the Pink Bourbon name wraps at the word break and each line gets its own block). At a line start it hangs 6
  so the letters, not the block, sit on the margin.
- **Brew button:** h auto layout pill 56, fill `ink/1`, label `label` in `ground`, no shadow, no glass: flat ink.
  Pressed: scale 0.97, spring 700/40. Disabled: fill `fill/off`, label white, and its reason as `body` 17/500 in
  `ink/1` 16 above the row. Beside it, the quiet pill (fill `fill/quiet`, label `ink/1`) with the same size. While
  brewing: one quiet full-width "Stop"; the figure carries the progress.
- **Tab pill:** 270 × 62, padding 6, fill white, effect `lift`, three 84 × 50 slots; the active slot fill `ink/1`
  @ 6% holds the live figure (`tab`, Archivo 24 wdth 62) instead of an icon; inactive icons 24, 1.8 stroke, `ink/1`
  @ 50%.
- **Cups keypad:** grid 4 × 2, cells 70 tall, digits `figure/small` 34 wght 500, no keys drawn. The chosen digit
  gets a 58 ring, inner stroke 2 `ink/1` (scale 0.8 → 1, 220 ms cubic 0.2 0.8 0.2 1). The sheet's figure above
  rolls to it.
- **Taste:** the word (`word`) over a number scale `−2 −1 0 +1 +2` (`figure/small` 30), the same ring on the chosen;
  "Brighter" / "Richer" as `caption` at the ends. The recipe it works out, `caption` in `ink/3`, sits above Start:
  "93 °C · 1:15 · Medium" (±1 °C and ∓0.5 ratio per step from the bag's recipe).
- **Levels:** two figures, `figure/small` 40, each over its `caption` ("cups of water"), in the pill row's two
  columns. Low: the word "Low" in `caption` 600 on a 1.5 `ink/1` ring beside the figure. When the water is the
  screen's figure (Needs water), it leaves the row.
- **Sheet:** fill white, radius 40 top, effect `lift`, top 62, over `scrim`; rises on `sheet` from the pill row it
  was opened from; grabber 36 × 5 `ink/1` @ 16%.
- **Cup ready:** the root switches to the `Label` mode (`ground` = `bag/label` on `ground`, 480 ms): the one
  moment the coffee's colour fills the screen; the label block drops out, the pill inverts (fill `bag/ink`, label
  `bag/label`), quiet text keeps the full ink (a tint of black on yellow reads olive).
- **Bag card:** 220 × 300, fill `bag/label`, radius 28, effect `lift`; roaster `caption` and the dial-in word on
  a 1.5 ring at the top; the cups left in the bag as the figure (Archivo 120 wdth 62) with "cups left" stacked
  beside it; name 22/26 600; origin `caption`.
- **Live Activity:** plate 370, radius 24, fill white @ 10% + background blur 24 on the lock screen; the figure
  (Archivo 88 wdth 62) and the stage word, the label block below. Dynamic Island compact: drop glyph, figure.
- **Pairing:** the figure counts: 0 found → 1 found (rolls) → 4 cups (what it can brew now), each with its word.
- **Taste check:** the same as cups: a figure (`−1`) you set by a row of figures, its word, what the next cup does.
- **App icon:** fill `ink/1`, the Archivo wdth 62 wght 600 "0" in white at 102% of the tile: the zero that is the O.

## Notes for the Figma file

- One family, Archivo, at two widths: 62 for every figure, 100 for every word. No other face.
- Variables: `cups` (1–8), `timeLeft`, `stage`, `strengthWord`; the figure and the word layers bind to them, so
  Motion's text stagger plays when a prototype sets them.
- The roll's edge fade is a mask in code; in Figma use a progressive layer blur on the character frames' edges.
