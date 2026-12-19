# Taste (`taste`): the taste check, and tuning a coffee by taste

Views: `rate` → `rated` (after a brew), `taste` → `taste-guide` (from a coffee's page). `rate`, `taste` and
`taste-guide` draw the whole phone (`noSheet`); `rated` keeps the sheet (the machine) in Pull the shape and covers it
with a black page in Rows and reasons. No view's bar has the alarm (`alarm={false}`): the main action takes the width.

## His rating control (every look)

`Arc.tsx`. A vertical arc of radius 560 (900 on the left), its centre far off one edge, so it bows into the screen.

- **Still white pin** at the arc's middle (2.5 stroke, a 4 px round head at the outer end). The scale turns under it
  like his wheel picker: you pull the word you mean to the pin (the finger moves the scale).
- **Scale**: a line every 0.05 from −1 (sour, bottom) to 1 (bitter, top), majors every 0.5. Lines lengthen (10 → 54,
  majors 16 → 60) toward the pin on a gaussian of σ 72 px along the arc. Near the pin they're **lit** in the scale's
  colour, the rest white 26 % (majors 42 %). The window lights whole, never by fading: lemon dimmed on black is olive.
- **Colour** (palette only, `model.ts rateColour`): lemon → aqua by the engine's own `pairStops("citrus","herbal")`,
  aqua → denim by `pairStops("herbal","roast")`, then the roast ramp's dark steps to its deepest (`tone("roast",1,true)`).
- **Words** on the curve (SVG `textPath`, reading up like a spine): Sour, Perfect, Bitter. Inter Medium, 17 → 24 and
  white 38 % → 100 % toward the pin. No disc, no pill.
- **Held**: the ruler zooms 1.35× (springs, kit `SPRING`), finer lines grow between, and a white pointer (9 × 12
  triangle) appears outside the words, pointing in. Released, it snaps to 0.05.
- Drag anywhere on the page (pointer capture, scale-aware); keyboard role=slider: ↑/↓ 0.1, Home/End the ends.
- Figma: lines as a vector network on a 560 radius, the lit window a component property; words via Type on path.

## The looks

| Look | rate | rated | taste |
| --- | --- | --- | --- |
| **Pull the shape** (`shape`, recommended) | Arc on the right (the thumb's side), "How was it?" at 40 top left, "Your 2 cups of Geisha" 17/24 | Back on the machine: his sentence under the sheet ("**A touch finer** and **1° hotter** next time", change white, the rest dim), the settings line before → after, the next cup's numbers on the machine's display | The Contour (12 rings) on hairline axes with names, like a technical drawing. Pull any of the five points out (more) or in (less) along its axis; the travel shows while held. The as-roasted outline stays dashed. "Geisha, **a touch brighter**" at 40, the settings line under it |
| **Rows and reasons** (`rows`) | Arc on the left; the answer leads beside the pin at 40 ("How was it?" → "A touch sour"), what it'll change said live under it | A black page: the verdict at 40, then Temperature, Grind, Bloom, each before → after at 28 with why at 15 | The mark (no axes) above, the name at 40, five rows: name, the nudge in words, a track centred on as roasted (thumb 20, fill from the middle) |

`taste-guide` is the same in both: the five measures (a spoke glyph each, both ends in plain words), the seven
families as same-size 16 px squares in wheel order, and this coffee drawn at the five roasts (only the depth changes).

**Settings from taste** (`model.ts settingsOf`): brighter +2° and finer, more bitter +1° and finer, fuller −2° and
coarser, sweeter or more fragrant +10 s bloom (per full nudge; a nudge moves the measure ±0.3). A sour cup: finer and
+1° (+2° past 0.7); bitter: coarser and cooler. Grind steps Fine · Medium-fine · Medium · Medium-coarse · Coarse.

## Calls I made

- Primary on rate is **Tell Ondo** (Skip a Key beside it → Home); on tune **Save** (→ back) with **Reset** as its Key.
- Rated keeps the tune; tune shows as-roasted → tuned. Back on tune discards (a draft until Save).
- No settings button on these task pages (one way out each); the back key matches the coffee page's.

## Asks

- **brewing**: Done's screen should lead into `rate` ("How was it?", e.g. a Key before Done).
- **words**: the coffee page needs a "Tune the taste" link → `go("taste")` (it reads `order.viewing`).
- **settings**: the taste guide entry → `go("taste-guide")`.
- **Shared settings line**: `settingsLine(coffee)` elsewhere ignores `ctx.tune`/`ctx.rating`. `settingsOf(c, tune,
  rating)` in `taste/model.ts` gives the true numbers; move it to `round4/data.ts` if you want them app-wide.
- The live route has no `rating=` or `tune=`; I use frames for the held states.
