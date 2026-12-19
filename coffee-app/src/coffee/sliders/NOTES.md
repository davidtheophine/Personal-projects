# Coffee · Sliders

A row of scales like a cupping card: where it sits on each, with its families as colour.

The Mark is **Faders**: five vertical faders, like a mixing desk's EQ. Two variants show the same data as a cupping
card's rows: **Scales** and **Ticks**.

## The encoding

| What it is | What draws it |
| --- | --- |
| Each measure (acidity, sweetness, body, bitterness, aroma) | one fader, left to right, the low end at the bottom |
| Its value (0 to 1) | the rods' height, up to the cap's centre |
| Its families | the rods: one per family, side by side, lightest first as the coffee's gradient runs, each as wide as its share (45 / 33 / 22 % by note order, merged when two notes share a family) |
| Its roast | how deep: the cap's tone on the roast ramp (pale slate for a light roast, navy for a dark one), and how deep the coffee's colours sit (`roastDepth`) |
| Where it leans | the end words: the end it leans to in full ink, the other faint |

The same coffee always draws the same mark, and nothing in it is decoration. The five caps together trace its profile.
**Colour comes from the coffee's one gradient** (`coffeeStops`), so a coffee looks the same here as in every other
direction. The rods are its families as flat fields side by side, the order the gradient runs (lightest first, as
`coffeeStops` orders them), and each one is `coffeeTone(coffee, x, dark)` at the middle of its family's share. That's
the family at the roast's depth, so a light roast stays light and luminous and a dark one goes deep. No two families
are ever blended here: every fill is flat. The notes' swatches and the system's key are `familyColour`. The caps are
`ROASTS`.

**The end words.** At v ≥ 0.58 it leans high: the top word is in ink and the bottom word in ink at 34 %. At v ≤ 0.42
it's the other way round. Between the two, both words are in ink at 60 % (62 % on black). Inter 400 13/16 throughout;
the notes row is Inter 400 too. No 600 is needed.

## The Figma component: `Mark / Faders`

Six variants: **Size** hero · card · row × **Ground** white · black. Every part is a rectangle (pill radius) placed in
px. Name the layers the same in every variant (`fader-1…5 / rail, rod-1, rod-2, rod-3, cap, high, low`) so Smart
animate matches them. Each fader always has three rods; a missing family is a rod 0 px wide.

### Hero: 354 × 260

- **Notes row** at y 0, h 16, a centred auto layout with gap 16. Each note is an auto layout with gap 7: a 5 × 12
  rectangle with r 2.5 in the family colour, then the word in ink.
- **Channels**: centres at x = 35.4 + 70.8 · i (i = 0…4), so each is a 70.8-wide column.
- **High word**: y 38, h 16, centred on the channel. **Low word**: y 244, h 16.
- **Rail**: 1 × 172 at y 63, in ink at 13 % (white at 22 % on black).
- **Cap centre**: y(v) = 227 − 156 · v (it travels between its own half-heights, so it never passes the track's ends).
- **Rods**: from y(v) down to y 235, fully rounded (r = width / 2). The bundle is 20 wide, centred on the rail, with a
  2 gap between rods. Each rod is (20 − 2 · (n − 1)) × its share wide; with three families that's 16 × the share.
- **Rod fill**: flat, the band's colour (the table below; `coffeeTone` at its place).
- **Cap**: 38 × 16, r 8, centred on (x, y(v)), above the rods; the effects are below.

### Card: 171 × 128

No words and no notes. The channel centres are at x = 17.1 + 34.2 · i. The rail runs y 6 → 122, and the cap centre is
at y(v) = 117.5 − 107 · v. The bundle is 12 wide with a 1.5 gap. The cap is 24 × 9, r 4.5, with a 1.25 ring.

### Row: 48 × 48

Five bars, no caps. The channel centres are at x = 4.8 + 9.6 · i.

- **Well**: 7 × 40 at y 4, r 3.5, in ink at 6 % (white at 13 % on black).
- **Bar**: 7 wide and 7 + 33 · v tall, sitting on y 44, r 3.5.
- **Bar fill**: the bands as flat stripes side by side, lightest first, each as wide as its share. In Figma that's
  three rectangles in a 7-wide frame with r 3.5 that clips (in code, a hard-stop gradient). The families stay true at
  row size, and the nine still differ in colour, depth and profile.

### The cap (effects, Figma-native)

Fill: the roast tone, on the roast ramp. Light #CFDCEF · Light-medium #9CAFCB · Medium #647BA1 · Medium-dark #324978 ·
Dark #112359.

The pale caps are light and light-medium. The deep caps are medium, medium-dark and dark (OKLab lightness under .6).

| Effect | Pale cap | Deep cap |
| --- | --- | --- |
| Inner shadow, top light | 0, 1, blur 0, white 75 % | 0, 1, blur 0, white 14 % |
| Inner shadow, bottom | 0, −1, blur 0, #111113 7 % | 0, −1, blur 0, black 22 % |
| Inner shadow, edge (spread) | spread 0.5, #111113 10 % | the same; **on black**: spread 1, white 16 % |
| Stroke, the ring | outside 1.5 (card 1.25), the ground colour | the same |
| Drop shadow, contact (white only) | 0, 1, blur 3, #111113 14 % (card 0, 1, blur 2.75) | the same |
| Drop shadow, soft (white only) | 0, 4, blur 12, #111113 7 % (card 0, 4, blur 11) | the same |

The ring is a band of the ground colour around the cap, so the cap reads as sitting on its own rods. Figma casts the
drop shadows from the stroke's edge, so their offsets are the code's (2.5 and 5.5 from the cap) less the ring. On black
there are no drop shadows, and the deep caps get the white edge so they don't sink into the ground.

## The variants (each its own frame, with the three coffees on white and on black)

- **`sliders-faders`: Faders.** The Mark, as above.
- **`sliders-scales`: Scales**, a horizontal cupping card.
  - **Hero layout**: one row per measure, as a grid: the low word (right-aligned) | the track | the high word, with a
    gap of 14. The rows spread top to bottom, under a left-aligned notes row.
  - **Track**: a 1 px rail. The rods are stacked one above another (14 thick in all, gap 2) and run from the left end
    to the cap, lightest on top, each flat in its band's colour.
  - **Cap**: a vertical pill, 16 × 30 r 8, centred at 8 + v · (track − 16).
  - **Card**: rods 8 thick with a 1.25 gap, and a 10 × 18 cap.
  - **Row**: five horizontal bars, 5 thick and 5 + 35 · v long, in a faint well, with the bands as flat stripes from top
    to bottom, lightest on top.
- **`sliders-ticks`: Ticks**, the tick marks of a tasting card.
  - **The ticks**: 21 of them, one every 0.05, as the data is. The lit ticks (up to the value) are 3 × 16 r 1.5 (card
    2 × 10). Each is the same stack of the bands in their shares, lightest on top, flat runs (a hard-stop gradient,
    two stops at each boundary). The unlit ticks are 1 × 6 (card 1 × 4) in ink at
    22 % (white at 30 % on black).
  - **The cap**: an 18 disc (card 11) at the exact value.
  - **Near the cap**: the ticks within disc / 2 + tick + 1 px of the cap are left out, so none shows bitten.
  - **Row**: the same as Scales.

## Motion (`motion`)

The motion is a motorised desk's recall. When the coffee changes, every rod and cap glides to its new value over
760 ms on cubic-bezier(0.22, 0.9, 0.24, 1), the faders 55 ms apart from left to right. The rods' widths change over 520
ms and their colours cross-fade over 420 ms. The notes fade in over 420 ms.

In Figma this is Smart animate between two coffee variants on a custom bezier (0.22, 0.9, 0.24, 1) at 760 ms. The
stagger is code-only; in Figma the faders move as one. For "found", the faders rise from an empty desk (every value
0, no notes) to the coffee.

## The nine, band by band (`bandsOf`: `coffeeTone` at each family's place)

| Coffee | Roast | Bands on white, lightest first (share) | On black |
| --- | --- | --- | --- |
| Geisha | Light | Citrus 33 % #FAEB7A · Floral 45 % #DCB4F6 · Fruit 22 % #FF888F | #FAEB7A · #DCB4F6 · #FF9499 |
| Hambela Natural | Light-medium | Floral 22 % #D0A3F2 · Berry & wine 45 % #665FDF · Caramel & cocoa 33 % #9D3279 | #D0A3F2 · #7875F0 · #BC4F95 |
| Pink Bourbon Thermal Shock | Light | Floral 33 % #DCB4F6 · Fruit 45 % #FF888F · Caramel & cocoa 22 % #BA5F94 | #DCB4F6 · #FF9499 · #D174A9 |
| Kiambu AA | Light | Citrus 33 % #FAEB7A · Tea & herbal 22 % #7FE4CD · Berry & wine 45 % #8184EC | #FAEB7A · #7FE4CD · #8F94F8 |
| Nyamasheke | Light-medium | Citrus 22 % #FAE65A · Tea & herbal 33 % #59DBC4 · Fruit 45 % #F6647B | #FAE65A · #59DBC4 · #FC7185 |
| Tarrazú Honey | Light-medium | Fruit 45 % #F6647B · Caramel & cocoa 55 % #9D3279 | #FC7185 · #BC4F95 |
| Huehuetenango | Medium | Fruit 33 % #E54E70 · Caramel & cocoa 67 % #871C6A | #EB5B79 · #A43A83 |
| Mogiana Natural | Medium-dark | Fruit 22 % #D24167 · Caramel & cocoa 78 % #76175F | #D74B6D · #8C2E73 |
| Gayo Wet-Hulled | Dark | Caramel & cocoa 22 % #661255 · Roast & spice 78 % #111B45 | #752263 · #2B3868 |

## Palette changes I'd make

None. On white, Gayo's dark caps (#112359) are nearly the colour of its roast & spice rods (#111B45); the ring of the
ground keeps them apart.

## Shared screens

Nothing to change. The in-the-machine screen drops its notes line, since this mark prints them
(`inUseFrames(Mark, { notesInMark: true })`).
