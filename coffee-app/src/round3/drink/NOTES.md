# Drink: the drum

Espresso … Steamed milk on a real cylinder, as in iOS's picker. The row in the middle faces you, white and full size.
The rows above and below turn away round the drum: shorter, smaller and dimmer, and past 90° they go round the back.

- **Turning it.** Drag it 1:1 (48 px is one row). A flick keeps its momentum, using Apple's projection (rate 0.996),
  and the kit's spring (stiffness 400, damping 40) settles it on a row, carrying the release velocity. Past the
  first or last row it rubber-bands (0.55, one row at most). A wheel or trackpad turns it too, and so do the arrow keys.
- **Tapping.** A tap on a row turns it to the middle; the drum's projection is inverted to find the row.
- **The pick.** The row in the middle is the order's drink, live. As each row lands, its levels (`levelsOf`) go to
  the sheet's circles. Choose names it ("Choose latte"), takes it even mid-turn, and goes back to the sentence,
  where the noun follows ("2 lattes"; steamed milk drops "of Geisha").
- **Code.** The engine is `drum.ts`. There's one `Drum` per phone, so the wheel under the sheet and the machine's
  display turn together.

## Looks

### As drawn: the drum at his sentence's size
- **Idea.** The wheel in the sentence's place. The block is his three lines (145), so the sheet stays at 580. The
  middle row sits on his noun's line (665–714), on the sentence's left edge (16).
- **Tokens.**
  - Type: Inter Medium 40, white, rows 48 apart.
  - Brightness by rows from the middle: 1, 0.38 (his dim), 0.16, then 0, blended between rows.

### On the machine: the drum on its own display
- **Idea.** The machine's display shows the wheel (it already lists the six). Under the sheet is the sentence,
  "Make me / 2 lattes / of Geisha", with only the noun white.
- **The noun.** It's a one-line window on a small barrel, so the next noun rolls up into its line as you turn.
- **Turning it.** Drag the black under the sheet or the display itself, or tap a row on the display.
- **The sheet.** It follows the block: steamed milk loses a line and the sheet grows; Pink Bourbon's two lines make
  it shorter.
- **Tokens.**
  - The display: Medium 13, rows 18 apart, left 12, the drum centred on the display (`displayBox(machineFor(sheetH))`).
  - The sentence: his, at 40.

### With amounts: the middle drink's water, coffee and milk as its second line
- **Idea.** You see what you'll get as you turn: "40 ml water · 18 g coffee · 120 ml milk".
- **The second line.** It belongs to each row but shows only near the middle (opacity 1 − 2·|rows off|). The drum
  leaves 28 px more round its face after the middle row to make room for it.
- **Levels.** The order's own levels for the order's drink (the circles may have changed them), the drink's for the
  rest.
- **Tokens.** Regular 16/20 at white 50% (38% was too faint at 16). The middle row is 12 above the noun's line, so
  the name and its amounts centre together.

### Band: Apple's picker
- **Idea.** Centred, with a band across the middle (56 tall, 16 in, fully round, white 14%, the kit's card).
- **Two layers.** Rows are white inside the band and 38% outside it. The white copy is clipped to the band and the
  dim copy is masked out of it, so a row crossing the band's edge is cut there, as in iOS. The frame "Mid-turn, the
  band cutting…" shows it.
- **The pick.** The band is the strongest mark of the pick.

## The drum's numbers

| | radius R | rows apart (arc) | step | perspective | size falloff (`near`) |
|---|---|---|---|---|---|
| Under the sheet | 104 | 48 | 26.44° | 2400 | 420 |
| Machine's display | 46 | 18 | 22.4° | 2400 | 180 |
| The noun's barrel | 26 | 48.4 | 106.7° | 2400 | 160 |

- **A row's pose.** A row `o` rows from the middle is `translateZ(−R) rotateX(−o·step) translateZ(R) scale(k)`, with
  k = near / (near − z) and z = R·cos(o·step) − R.
- **Where rows land.** Rows ±1 sit ±45.5 from the middle at 88% of their height; rows ±2 sit ±78 at 56%.
- **Why a long perspective.** A short perspective (600) leans the type like italics wherever it isn't straight
  ahead. So the perspective is long, and `scale(k)` about the row's start puts back the falloff in size without
  moving its left edge.

## Figma recipe

Use 3D transforms with one shared perspective. Figma's `translateZ` runs along the parent's Z, so the drum is built
from slots, after the ring recipe:

1. **Scene.** The scene frame is the black block, 402 × 219, from the sheet's edge to the bar. Set its Scene 3D to
   perspective 2400, preserve 3D off.
2. **Drum.** Inside it, a transparent frame of the same size, Scene 3D preserve 3D on. Set its Transform 3D to
   translate Z −104 and rotate X = position × 26.44°; that rotation is the one number to keyframe for a turn.
3. **Slots.** One per drink: a transparent preserve-3D frame centred on the noun's line, rotate X = −i × 26.44°.
4. **Rows.** In each slot, the text (Inter Medium 40, white): translate Z 104, opacity by rows from the middle (1 /
   0.38 / 0.16 / 0).
5. **Size.** For the size falloff, set the text a little smaller as it turns away (40, 39, 36). Origin: the text's
   left middle.
6. **Band.** Put a second copy of the drum above the first, white, in a frame clipped to the band (56, fully
   round). Mask the first copy out of the band.
7. **Motion.** Spring, stiffness 400, damping 40. A flick runs to where Apple's projection puts it, then settles on
   a row.

## Considered, not built

- **"In the sentence"** (the noun's line as the wheel, the rest dimmed above and below). At 40 px, the noun's
  neighbours plus "Make me" above and "of Geisha" below make five rows in about 219. They touch (7 px apart), and
  Pink Bourbon pushes them into the bar.
- **What carries the idea instead.** On the machine: the noun rolls in its line, and the neighbours show on the
  display.

## Asks

1. **The machine's display.** R3App mounts a part's `MachineScreen` on every look, and the kit's display paints
   black, so a look that wants the photo's own display has to redraw it. My `PhotoDisplay` crops the photo to its
   display, which works, but a per-look `MachineScreen` (or the kit drawing the display only when the screen draws
   something) would be cleaner.
2. **Steamed milk's shot.** The canvas shot for steamed milk passes `levels: levelsOf("milk")`. The other parts'
   shots that set `drink` should do the same, or their circles show drip coffee's levels.
