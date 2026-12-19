# Roaster's print

The card in the box.

The app is the printed card a specialty roaster puts in the box: white stock, one blue-black ink, hairline rules on a
registration-tight grid, numbered fields with underlined labels, the coffee's name in a serif, the numbers in a mono.
Everything the machine knows is **printed**; everything the person decides is **marked by hand** in the same ink (a
circled number, a stroke across a ruler, a cross in a box), so a choice looks like a form being filled in. A brew
**prints as a ticket** that feeds out of the slot under the bag, with a perforated stub; the lock screen gets the stub.
The roaster's label colour exists only as a spot colour on the bag's own label chip, half-toned with its motif.

## Colour variables (collection `print`)

One ink, printed at screen tints (the tints are ink mixed with paper, never opacity, so overlaps stay honest).

| Variable | Value | Job |
| --- | --- | --- |
| `paper` | `#FFFFFF` | the stock (with the Paper texture effect) |
| `ink/100` | `#16213F` | blue-black: type, rules, the solid Brew panel, pen marks |
| `ink/72` | `#575F75` | body copy, field values one step down |
| `ink/48` | `#8F94A3` | field numbers, captions, disabled type |
| `ink/24` | `#C7CAD1` | hairline rules, empty boxes, the hatch of a disabled panel |
| `ink/12` | `#E3E4E8` | the brew's progress tint, smoked-glass tint in the drawing |
| `ink/6` | `#F1F2F3` | the table the cards lie on (frames only) |
| `scrim` | `ink/100` at 26% | behind the sheet |
| `spot` (mode per bag) | `geisha #F2D649` · `hambela #4B3FD9` · `pink #F0468C` | the bag's label chip only |
| `spot/ink` (mode per bag) | `ink/100` overprint (multiply) · `paper` knockout · `ink/100` overprint | the halftone motif on the chip |

Why blue-black: it is the one colour that is both an offset-press ink and a fountain-pen ink. The printed card and the
hand that fills it in share it, so the app has one colour that means "Ondo" and nothing else needs a hue. No state hue:
states are a mark or a word (a crossed box, a boxed "Low", a hatched panel with its reason).

## Text styles

| Style | Font | Size / line | Tracking | Use |
| --- | --- | --- | --- | --- |
| `name/xl` | Newsreader 400 | 56 / 52 | -2% | the coffee's name on Home |
| `name/l` | Newsreader 400 | 34 / 34 | -1.5% | names on cards, tickets, the sheet |
| `name/italic` | Newsreader Italic 400 | 17 / 22 | 0 | roaster, tasting notes, the taste word |
| `taste/word` | Newsreader Italic 400 | 26 / 28 | -1% | the word the taste scale reads back |
| `figure/xl` | IBM Plex Mono 400 | 60 / 56 | -4%, tabular | time left on the ticket |
| `figure/m` | IBM Plex Mono 400 | 15 / 20 | 0, tabular | recipe cells, level counts, cups |
| `figure/s` | IBM Plex Mono 400 | 11 / 14 | +1%, tabular | field numbers (`01`), serials, captions |
| `label/field` | Instrument Sans 500 | 12 / 16 | 0, underline 0.5 offset 3 | field labels, sentence case |
| `ui/body` | Instrument Sans 400 | 15 / 20 | 0 | sentences, reasons |
| `ui/button` | Instrument Sans 600 | 17 / 20 | -0.5% | the Brew panel, links |

No caps labels: fields are numbered (`01 Origin`) and underlined, as on a cupping form.

## Effect styles

| Effect | Figma | Prototype |
| --- | --- | --- |
| `Paper` | Texture size 1, radius 0.4 + Noise mono, size 0.5, density 100%, `ink/100` 5% | `feTurbulence` 0.85, 2 octaves, ink alpha, 5% |
| `Lift/ticket` | drop 0 0 0.5 `ink` 35% (die-cut edge), drop 0 1 1 `ink` 12%, drop 0 10 18 `ink` 8% | `filter: drop-shadow ×3` (follows the notches) |
| `Lift/sheet` | drop 0 -1 0 `ink` 10%, drop 0 -12 32 `ink` 10% | box-shadow |
| `Deboss/pressed` | inner shadow 0 1 2 `#000` 35% | inset box-shadow |
| `Halftone/spot` | Halftone shader, 45°, cell 4.4, dot = tone, on `spot/ink` | SVG dots sized by tone |
| `Hatch/disabled` | pattern fill 45°, 1 / 5, `ink/24` | `repeating-linear-gradient` |

## Shape, space

- Radii: `0` rules and boxes · `2` the Brew panel, tick boxes · `6` tickets, chips, cards · `14` the sheet's top.
- Grid: 402 phone, margins 24, content 354; 4-column ticket table (1 · 1 · 1.5 · 1 fr); field label column 64.
- Spacing: 4, 8, 12, 16, 24, 32. Inside a field 4; between fields 12; between sections 24 with a rule.
- Rules: `ink/100` 1 px under the masthead (double: 2 + 0.5), `ink/24` 0.5 px between fields.
- Perforation: dashed stroke 2 on / 3 off, `ink/48` 1 px, with two 7 px half-round notches (boolean subtract).

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `press` | 80 ms, cubic (.3, 0, .2, 1); scale .985 + Deboss | any press |
| `feed` | spring stiffness 170, damping 26, mass 1 (≈ 620 ms) | the ticket feeding out of the slot |
| `feed/stagger` | 45 ms per line, y 6 → 0, opacity 0 → 1, 240 ms | the ticket's lines as they print |
| `pen` | pathLength 0 → 1, 220 ms, cubic (.4, 0, .2, 1) | circling, ticking, marking |
| `sheet` | spring stiffness 420, damping 40 | the order slip rising; exit 200 ms ease-in |
| reduced motion | the feed and the sheet become 160 ms fades; the pen mark appears whole | `useReducedMotion` |

## Elements, as Figma recipes

- **Status bar**: auto layout h, 54 tall, padding 6/30/0/44; `9:41` Instrument Sans 600 16 `ink/100`; signal, wi-fi,
  battery as vectors in `ink/100`.
- **Masthead (letterhead)**: auto layout h space-between, 24 margins, padding 10; `Ondo` Newsreader Italic 24;
  `Kitchen` Instrument Sans 13 `ink/72` + a 6×6 `ink/100` square (connected; stroke-only when not). Under it the double
  rule: 2 px `ink/100`, 2 gap, 0.5 px `ink/100`.
- **Bag block (Home, at rest)**: v-stack. Row: `No. 1/3` `figure/s` `ink/48` ↔ `Dialed in` 13 `ink/72` + three 11×11
  tick boxes (stroke 1, radius 1.5; one pen cross per tasting). `name/xl` (names over 14 letters drop to 44/42 and
  wrap at word breaks), roaster `name/italic` 18. Then a grid `1fr | 108`: four field rows (label col 84: `figure/s`
  number + `label/field`; value Instrument Sans 14, or `figure/m` 14 for numbers; 0.5 `ink/24` between rows) beside
  the **label chip** 108 × 118, radius 6, fill `spot`, Halftone/spot of the motif, overprint (multiply) or knockout.
  Notes row on a 0.5 `ink/24` rule: `05 Notes` + `name/italic` 17, text-wrap balance.
- **Bag block (compact, while a ticket is out)**: the same top row; `name` 40/40 (32 for long names) + roaster beside a
  64 × 76 chip. The fields move onto the ticket.
- **Recipe table**: grid 1 · 1 · 1.5 · 1 fr, top rule 0.5 `ink/100`, bottom 0.5 `ink/24`, cell dividers 0.5 `ink/24`,
  padding 9/0/10/10; `label/field` over `figure/m` 14.
- **Levels**: rows of grid `64 | 1fr | 92`, gap 12: `label/field`; a ruler (0.5 `ink/48` baseline, a 0.6 tick per cup,
  every fifth taller) with a 4 px `ink/100` bar to the level; `figure/m` 14 count right. Low: a `Low` word boxed
  (stroke 1, radius 2, Instrument Sans 500 11) before the count. Water, Beans, and This bag (grams left ÷ 15 g).
- **Brew panel**: auto layout h space-between, 56 tall, padding 0/20, radius 2, fill `ink/100`; label `ui/button`
  `paper`; right `figure/m` 14 `paper` 66% (the brew's length). Pressed: scale .985 + Deboss/pressed + fill `#111A33`,
  80 ms. Can't: no fill, stroke 1 `ink/24`, Hatch/disabled, type `ink/48`, and above it the **reason row**: a 16 box
  crossed by hand + `ui/body` + a link to the way out (`Filled it`). Brewing (the quiet form): stroke 1 `ink/100`,
  a fill `ink/12` growing from the left to the progress, `Stop brewing`.
- **Brew ticket**: 354 × hug, radius 6, `paper` + Paper, Lift/ticket; two 7 px notches subtracted where the stub
  starts (52 from the foot). Head: (cards) serial row `figure/s` `ink/48`, `name/l` 30, `2 cups, a touch brighter`
  `name/italic`; (Home, where the bag's name is already printed) the order words in `taste/word` 22 + the serial.
  Time row: `figure/xl` time left + `left` 12 ↔ stage `Instrument Sans 500 17` + `figure/s` meta. Stage strip: 7
  boxes, gap 2, 14 tall, widths by seconds (25 · 45 · 45×4 · 40), stroke 1; done = fill `ink/100`; now = 45° hatch
  1/3.5 to where it is. Labels `figure/s` under each box. Then a 4-cell table (Cups, Temp, Ratio, Grind). Perforation
  dash 2/3 `ink/48`, inset 12. Stub: `Ready at` + `figure/m`; reserved: `Starts heating at 6:55` + `Cancel`.
  Feeds from behind the rule under the bag (clip), `feed` spring, its lines `feed/stagger`.
- **Order slip (Brew sheet)**: 402 × hug, top radius 14, `paper` + Paper, Lift/sheet over `scrim`; grabber 36 × 4
  `ink/24`; head: `figure/s` `Order slip · roaster`, `name/l`, `Close` link. Three numbered sections on rules inset
  to the 24 margins (first 1 px `ink/100`, then 0.5 `ink/24`): grid `64 | 1fr`, Newsreader 20 numeral over the
  underlined name. One Brew panel at the foot: `Start` + `2 cups · 4:50` (or `Set for 7:00`).
- **Cups (circle one)**: 8 equal cells × 40, `figure/m` 18; the choice circled by a pen vector (open ellipse 14 × 12.5,
  tilted −8°, runs 30° past its start, stroke 1.5 round), trim path 0 → 100% in 220 ms on pointer-down. Readout
  `figure/s`: `500 ml water · 30 g beans` (litres from 1 L).
- **Taste (cupping scale)**: SVG 290 × 46: 0.75 baseline `ink/100`, 21 ticks (minor 5 tall `ink/48`, quarters 9,
  centre 12); the mark a pen stroke 30 tall, slightly bowed, stroke 1.7, redrawn on release. `taste/word` above,
  `Brighter` / `Richer` in `name/italic` 15 `ink/72` at the ends, the recipe it implies in `figure/s` below.
- **Taste check**: `How was it?` Newsreader 24 + `Optional`; five 16 boxes on a 0.5 `ink/100` line, words at the ends
  and centre (`Too bright`, `Right`, `Too rich`); a pen cross marks one; the machine's answer prints under it in
  `figure/s` `ink/100`: `Bright. Next cup: 1 °C warmer, ratio 1:16.2`.
- **Live Activity**: the stub on the lock screen, 370 wide, radius 18, Lift (black 30% / 25%), notches at the
  perforation 44 from the foot: `name/l` 24 + `name/italic` stage ↔ `figure/xl` 40; the stage strip at 8 tall;
  stub `Ondo, Kitchen` ↔ `Ready at 9:44`. Dynamic Island compact: a white stub glyph and `figure/m` 15 time left.
- **Pairing**: 330 × 488 slips, radius 10: the front-elevation drawing (stroke 1 `ink/100`; hidden lines dashed 3/2;
  the hopper `ink/12`; the control ring 2 px `ink/100` only when found); a numbered checklist with pen crosses;
  `Ondo · Kitchen` in `name/l`; Connected fills a 3-field certificate and ends on the one Brew-panel button.
- **App icon**: white stock with the control (ring 2.2 + 0.9 hairline) over a solid `ink/100` stub, a white dashed
  perforation between them.

Fonts used: Newsreader (names, words of taste), IBM Plex Mono (figures, recipes), Instrument Sans (fields, UI).
