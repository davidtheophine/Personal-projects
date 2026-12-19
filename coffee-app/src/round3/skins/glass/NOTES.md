# Glass materials

Three glass design systems over his frame, picked by the Material pill. Glass here is painted in flat layers: a lit body,
hairline rims where the light hits, a contact shadow. Never a glow, pool of light or vignette. Each material keeps his
layout and type and restyles only the surfaces (`skin.css`, by `data-part` under `[data-skin]`).

| id | Label | Idea |
|---|---|---|
| `lit-glass` | Lit glass | Opaque glass in flat layers: a lit body, a white rim on its top and bottom edges, side hairlines. Light glass on black, dark glass picked on the sheet. Neutral: the only colour is in the coffees' rings. |
| `coffee-glass` | Coffee glass | Lit glass coloured by the coffee you're making. Brew is the coffee's gradient under the lit rim, and whatever is picked is rimmed in it. |
| `smoked-glass` | Smoked glass | See-through glass lit from the top left: smoke on black, clear glass on the sheet. Brew is the one clear pane, and its edge splits the light into the coffee's colours. |

Frames per material: **Components** (every element in every state, on black and on the sheet, its recipe beside it),
**Depth** (pressed in, pressed, resting, raised, and the sheet's edge over the black, zoomed) and **Colour** (Geisha,
Pink Bourbon Thermal Shock and Gayo Wet-Hulled side by side).

Units are px. In Figma a stroke is **Inside** unless noted. "Inner rim" is an Inner shadow with spread 0 and blur 0.
Shadows are written x y blur spread colour.

---

## Shared layers

**Light glass, on black** (Lit glass's Brew, a lit alarm, a picked key on black, the segmented thumb on black)
- Fill: linear gradient, 90° down (top → bottom), 14 stops: `#fdfdfd 0`, `#fafafa 2`, `#f8f8f8 4.5`, `#f6f6f6 8.5`,
  `#f4f4f4 13`, `#f2f2f2 18`, `#f2f2f2 35`, `#f4f4f4 43`, `#f6f6f6 55`, `#f6f6f6 83`, `#f8f8f8 92`, `#fafafa 96`,
  `#fdfdfd 99`, `#fefefe 100` (%).
- Inner shadow 0 2 0 0 `#fff` 100 % (the top rim). Inner shadow 0 −1.66 0 0 `#fff` 100 % (the bottom rim).
- Drop shadow −1.33 0 0 −0.83 `#a0a0a0`, and 1.33 0 0 −0.83 `#a0a0a0` (the side hairlines).
- Stroke 0.5 **Outside** `#d7d7d7`.
- Brew adds a drop 0 6.5 6 0.5 black 1.5 %.
- Press: a layer of black 7 % over the fill; scale 97 %.

**Raised glass, on the sheet** (circles, keys on the sheet, the avatar and Home's pill, the thumb on the sheet)
- Fill: linear 90°: `#ffffff 0`, `#fcfcfc 8`, `#f9f9f9 22`, `#f7f7f7 50`, `#f7f7f7 82`, `#fbfbfb 94`, `#ffffff 100`.
  It's a step brighter than the sheet (`#f2f2f2`), so it rises.
- Rims as the light glass, side hairlines `#b4b4b4`, outline 0.5 Outside `#d2d2d2`.
- Drop 0 1 1.5 0 black 7 % (contact) + drop 0 6 14 −2 black 6 % (the faint wide one).
- Press: black 7 % layer; the drop flattens to 0 0.5 1 0 black 8 %, the top rim to 1.

**Dark glass, on black** (keys, the alarm, the cards, an open circle)
- Fill: linear 90°: `#2d2d2d 0`, `#232323 10`, `#212121 20`, `#212121 35`, `#202020 60`, `#202020 85`, `#272727 98`,
  `#2b2b2b 100`.
- Inner shadows: 0 0.34 0 0 `#5c5c5c`, 0 1.01 0 0 `#464646`, 0 −0.34 0 0 `#5c5c5c`, 0 −1.01 0 0 `#464646`.
- No drop: a shadow can't show on black.
- Press: a layer of black 32 %; scale 97 %.
- Cards use a softer body: `#2c2c2c 0`, `#242424 8`, `#212121 40`, `#202020 88`, `#262626 100`.

**A well** (the segmented track; a circle locked while brewing). Pressed in: a dark line on its top edge, a light one
on its bottom.
- On the sheet: fill `#e7e7e7` (the locked circle uses `#ededed`). Inner shadow 0 1 1.5 0 black 9 %, inner shadow
  0 −1 0 0 `#fff`.
- On black: fill `#161616`. Inner shadow 0 1 1.5 0 black 70 %, inner shadow 0 −0.5 0 0 white 10 %.

**Disabled, every glass.** No glass: a disabled thing doesn't catch light.
- Brew: fill white 8 %, no rims, ink white 32 %.
- Keys on black: white 5 %, ink 25 %. Keys on the sheet: black 3.5 %, ink 22 %.
- Smoked keys have no fill, just a stroke 1 Inside (white 8 % on black, black 7 % on the sheet).
- The kit's opacity is replaced, never stacked (opacity muddies a glass).

**Press.** `:active` changes at once (no transition on colour). Scale 97 % over 80 ms ease-out. In Figma use a
"Pressed" variant, Smart animate, 80 ms.

---

## Lit glass

| Element | Rest | Pressed | Other states |
|---|---|---|---|
| Brew (and Next, Done, Set, Stop) | Light glass, his black → grey word | + black 7 % | Disabled: flat |
| Alarm | Dark glass, white clock | + black 32 % | Lit: light glass, the clock black |
| Keys on black | Dark glass | + black 32 % | Picked (Now): light glass, black word. Disabled: flat |
| Keys on the sheet | Raised glass | + black 7 %, flatter drop | Picked: dark glass + 0.5 black outline. Disabled: flat |
| Segmented on black | Track: the dark well | Segment: white 5 % | Picked: light glass |
| Segmented on the sheet | Track: the light well | Segment: black 4 % | Picked: raised glass |
| Circles | Raised glass | + black 7 % | Open: dark glass, white words; drops 0 1 1.5 black 14 % + 0 6 14 −2 black 10 %. Locked: the well |
| Avatar, Home's pill | Raised glass | + black 7 % | |
| Cards (As drawn, Tastes of) | Dark glass (card body) | | **Picked turns light-mode**: light glass, name black, the rest black 50 % |
| Cards (Field) | Their colour; a 1 Inside stroke, linear 90° white 60 % → 14 % (24 %) → 8 % (76 %) → 34 % | | Picked: 2 Inside `#fff`. The ✓ is hidden |
| The sheet | `#f2f2f2`; its last 24 px darken to `#efefef` then back to `#f2f2f2` at the edge | | Its foot: inner 0 −1.5 0 `#fff` (the lit lip), inner 0 −2.5 0 black 4.5 % (its thickness), drop 0 0.5 0 white 28 % (a hairline where it meets the black) |

## Coffee glass

Lit glass's layers throughout, with these changes:

- **Brew** (and every main action except Stop):
  - Fill 1, bottom: the coffee's gradient, linear 0° (left → right), its own stops (`coffeeStops`, as
    `--coffee-gradient`).
  - Fill 2, the sheen: linear 90°, white 42 % at 0 → 12 % at 46 % → 0 at 54–86 % → 16 % at 100 %.
  - Inner shadow 0 1.5 0 white 75 % and 0 −1 0 white 40 %. Stroke 0.5 Outside white 22 %.
  - The word's ink is black on a pale coffee, white on a deep one: a variable per coffee mode. CSS picks it from the
    lightness of the coffee's middle step (`lch(from var(--coffee-mid) …)`, threshold L 62). Geisha and Pink Bourbon
    get black, Gayo white.
  - Press: black 10 % over both fills.
- **Stop** (while it brews) goes back to the light glass. Stopping isn't the coffee. Found by a locked circle on
  the phone (`:has`).
- **Picked, on black** (the lit alarm, Now, the segmented thumb): dark glass with a 1.5 Inside stroke filled with the
  coffee's gradient. No tint inside: a warm hue dimmed on black goes brown (tried at 16 % of the middle step: Pink
  Bourbon turned maroon-brown).
- **Picked, on the sheet** (a key, the thumb): raised glass with a 9 % layer of `--coffee-deep-light` and a 1.5 Inside
  stroke of `--coffee-deep-light`. The drop stays, the rims go.
- **Open circle**: dark glass with a 2 Inside stroke of the coffee's gradient.
- **Picked card** (As drawn): a 2 Inside stroke of the coffee's own gradient. Field: 2 Inside `#fff`, as Lit.

**Figma variables** (a collection "Coffee", one mode per coffee). Each mode holds: `pale`, `mid`, `deep` (on black),
`pale-light`, `deep-light` (on white), `ink-on-gradient` (black or white), and the gradient's stops. The gradient
itself isn't a variable in Figma: make one paint style per coffee ("Coffee/Geisha"…) and swap it with the mode, or
use the mid step as a solid fallback.

## Smoked glass

The light comes from the top left (Figma light angle −45°), so every rim is a gradient stroke along that light, and
every shadow falls to the bottom right.

- **Smoke, on black** (keys, the alarm, the cards):
  - Fill: linear 135°, white 16 % → 5 % (50 %) → 8.5 %.
  - Background blur 14 (CSS also saturates 150 %).
  - Stroke 1 Inside, linear 135°: white 72 % → 10 % (30 %) → 2 % (62 %) → 30 %. The bright corner is where light
    enters; the 30 % catch at the far corner is refraction.
  - Press: fill white 3.5 %.
- **Clear glass, on the sheet** (circles, keys, the avatar and the pill):
  - Fill: linear 135°, white 92 % → 42 % (55 %) → 62 %.
  - Background blur 14.
  - Stroke 1 Inside, linear 135°: `#fff` → white 40 % (35 %) → black 4 % (60 %) → black 20 %.
  - Drop 1 1.5 2 0 black 9 % + drop 5 8 16 −4 black 9 %.
  - The avatar and pill draw their rim as inner shadows (1 1 `#fff`, −0.5 −0.5 black 12 %) plus a 0.5 black 6 %
    outline.
- **The clear pane** (Brew, the lit alarm, picked on black, the picked card):
  - Fill: linear 135°, white 100 % → 94 % (60 %) → 88 %.
  - Inner shadow 1 1.5 0 `#fff`; inner shadow −1 −1 0 black 10 %.
  - **Brew's edge**: a 2 Inside stroke of the coffee's gradient, the light split at its edge (Figma Glass →
    Dispersion). The lit alarm's pane has no coloured edge: dispersion is Brew's alone.
- **Smoked black** (an open circle, picked on the sheet):
  - Fill: linear 135°, `#2c2c2c` → `#0a0a0a` (60 %) → `#181818`, all at 93 %.
  - The smoke stroke.
  - Drop 0 1 1.5 black 16 % + 0 6 14 −3 black 12–14 %.
- **Wells**: on black, white 4 % with inner 1 1 0 black 60 % and −0.5 −0.5 0 white 12 %. On the sheet, black 4.5 %
  with inner 1 1 1 black 8 % and −1 −1 0 `#fff`.
- **The sheet's edge**: inner 0 −1 0 white 90 %, drop 0 0.5 0 white 16 %. Over it, a 40 px lip layer (inner 0 −1.5 0
  `#fff`, inner 0 −3 0 black 5 %), masked by a linear 0° gradient (100 % → 35 % at 70 % → 15 %), so the foot is lit
  from the left.

**In Figma, the real Glass effect** (2026) for the smoke and the clear glass: light angle −45°, light intensity 70 %,
refraction 40, depth 8, dispersion 0 (Brew only: 30), frost 14 (the background blur). The fills and strokes above
are its flat stand-in. CSS has no refraction, so the far-corner catch on the stroke imitates the bent edge. Over
the plain black or the plain sheet the blur has nothing to bend, so the live app and the flat recipe look the same.
Glass only shows its refraction where something passes under it.

---

## How CSS and Figma differ

- Side hairlines are spread-negative drop shadows. Figma allows negative spread on drop shadows, so they build as
  written.
- Gradient strokes are a masked `::before` ring in CSS (`mask-composite: exclude`). Figma strokes take gradient
  paints directly.
- The coffee ink uses CSS relative colour. In Figma it's a variable per mode.
- `backdrop-filter` is Figma's Background blur. Frost in the Glass effect is the same thing.

## Asks

1. **Tag an open and a locked circle** in the kit: `Circle` with `data-on` when its control is open and
   `data-locked` while brewing. Today the skin finds them by the sheet looks' class names (`[class*="_open_"]`,
   `[class*="_isLocked_"]`), which breaks if a look renames them. The skin already reads `[data-on]` and
   `[data-locked]` too, so the tags drop straight in.
2. **Keys and segments in the sheet need `data-ground="sheet"`**: As drawn's − and +, and Named's segmented control.
   Today the skin infers the ground from `[data-part="top-sheet"]` above them.
3. **The Field card's ✓** (coffees/cards.tsx) breaks his rule (no ✓ for picked). The glass skins hide it
   (`[data-part="card"] > svg + span > svg`) and draw a 2 white stroke instead. Better: the coffees part drops the
   ✓ and tags `data-on` on the card, as As drawn's card does.
4. **A tag on the main action's kind** (`data-kind="stop"`) would let a material treat Stop differently without the
   `:has(locked circle)` guess Coffee glass uses.
5. **The coffee's ink** as a variable on the phone (`--coffee-ink`, black or white over its gradient), so every
   material gets the same answer as Coffee glass's relative-colour rule.
