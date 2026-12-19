# Coffee · Aura

The coffee as a soft field of colour on a card: its one gradient rolled round a centre, its deepest at the core.

## What drives what

- **Colour: only the coffee's gradient.** Every colour on the card is `coffeeTone(coffee, x, dark)`, the path
  `coffeeStops` draws (0 its lightest, 1 its deepest). The card runs it from its lightest at the far corner to its
  deepest at the core. Aura never mixes a colour; it only decides where along the gradient each point of the card
  sits (`gradient.ts`, `field.ts`).
- **Families → rings, by area.** The families run in the gradient's order (lightest family outermost, deepest at the
  core). Each one's ring covers its weight of the card's area, corners included: the line between two rings sits on
  the radius that encloses that share. Between those lines the radius runs on a smooth monotone curve, so the core
  deepens softly instead of sitting as a flat disc.
- **Taste → centre.** x 50%; y = 94% − 88% × `axes.bright` (a rich coffee's aura sits low, a bright one's high).
- **Taste → how the rings meet.** softness = 0.5 + 0.5 × (body − acidity).
  - Straight meetings are drawn up to 1.8× quicker than the gradient's own blend at the line for a bright acidity
    (each family holds its colour across its ring), and as the gradient's own blend for a full body.
  - White meetings are never narrower than the gradient's own, so they read as a soft pale ring and not a rim. They
    get up to about 1.4× wider for a full body, and up to 2.5× on a side that leaves the white steeply (a deep
    colour's pale, such as indigo's).
  - Both use a quadratic each side of the line. The lines and each family's middle never move, so the shares stay
    true.
- **Roast → depth:** the gradient's own (`roastDepth` on every ramp). The core is its deepest point.
- **Words (hero only):** its notes, strongest first, in Inter Semibold 15/19 at the foot-left, 18 in, 15 up. The ink is
  #111113 or #FFFFFF, whichever has the higher worst contrast measured under the words.
- **Sizes:** hero 354 × 260 (radius 20, with notes), card 171 × 128 (radius 14), row 48 × 48 (radius 10). It's the
  same field at every size; only the words drop. On black, `coffeeStops(coffee, true)`, nothing else changes.

### The variants

- **`aura-bands`:** the same gradient top to bottom.
  - The first sip (its lightest family) sits at the top and the finish (its deepest) at the foot. Each band is as
    tall as its weight, and neighbours meet as on the card.
  - Aroma lengthens the pale opening (the first half-band eased by u^q, q = 0.8 + 1.6 × aroma).
  - Bitterness holds the deepest to the foot (the last half-band 1 − (1 − u)^r, r = 1 + 1.6 × bitterness).
  - Each family's notes are printed on its own band, in the ink that reads there.
- **`aura-print`:** the card as a 3:4 print (354 × 472), the brew temperature (`settings.tempC`, the only setting on
  any mark) big at the foot-left in Inter Regular. The name (Semibold 15) and notes (Regular 12) sit right-aligned
  beside it, in one ink judged under the foot.
- **`motion`:** found. The aura blooms out of its centre: every stop's position goes from × 0.08 to × 1 over 1100 ms,
  ease-out (0.25, 1, 0.5, 1). The notes fade in over its last 280 ms; it holds 1.9 s and goes in 260 ms, ease-in.

## In Figma

**Component set `Coffee mark / Aura`:** Size = Hero | Card | Row × Ground = Light | Dark (six variants).

- One rectangle per variant: 354 × 260 radius 20, 171 × 128 radius 14, or 48 × 48 radius 10 (no stroke, no effects).
  It has one fill, a **radial gradient**.
- Hero adds one text layer for the notes (Inter Semibold 15/19, left 18, bottom 15, three lines, fill = the ink).
- A coffee is an instance with its own fill (and its own notes text). Nothing else changes from coffee to coffee.

**Drawing a new coffee** (`fieldOf(coffee, w, h, dark)` returns all of it, per variant):

1. **Transform:** the centre handle at (50%, centre y). Both radius handles are r long, where r is the distance from
   the centre to the far corner: one goes across, one down. Equal lengths make it a circle, not an ellipse, on a card
   that isn't square.
2. **Stops:** about 70 of them, position 0 at the centre to 1 at r, deepest first: 64 even steps along the card, plus
   each family's middle and edges. Each colour is `coffeeTone(coffee, x)` at that stop's place x.
   - They're dense on purpose: Figma blends stops in sRGB, so close stops keep it on the gradient's OKLCH path.
   - The Dark variant takes its own stops from `coffeeTone(coffee, x, true)`.
   - With variables, put each stop's colour in a collection per coffee (`Aura / Geisha / stop 00…69`) with a Light
     and a Dark mode. The family-middle stops are exactly `tone(family, roastDepth)`, so they can alias the family
     ramp's variables. Positions differ slightly between grounds (the white meetings are measured per ground), so
     they live in the variants, not in variables.
3. **The notes' ink:** read `notesInk(coffee, field)`, or pick the ink by eye where the words sit: dark unless the
   ground under them is deep.

Bands: a linear gradient top to bottom (handles at 50% 0 and 50% 100%), stops from `bandGradient(coffee, dark)`.
Print: the radial recipe on 354 × 472.

## What I'd change in the shared palette

- **Lightness-paced white bridges.** `coffeeStops` places the pales either side of a white meeting at equal
  distances, but a deep family's pale (indigo's) leaves white far more steeply than a light one's (lemon's). Rolled
  into a ring, that steep side reads as a bright rim, so Aura widens it. Placing the two pales by lightness (equal
  ΔL per step) would give every direction soft bridges.
- **Expose the order.** A `coffeeSpans(coffee, dark)` (each family's share and middle along the gradient) would save
  re-deriving the sort. Aura sorts the same way and checks that `coffeeTone` at each family's middle equals its tone,
  for all nine on both grounds.
- **The three wine coffees** (Tarrazú, Huehue, Mogiana) share one raspberry-to-wine gradient. They're told apart only
  by depth, centre and ring sizes: clear at card size, close at row size.
- **Mid-tones under words.** On the mid-tones (raspberry, indigo) neither ink gets past about 3.2–3.7:1. That's
  Hambela on white and Huehue on both grounds. Semibold at 15 px still reads, but it's below 4.5:1.
