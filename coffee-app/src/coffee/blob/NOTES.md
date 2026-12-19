# Coffee · Blob

One soft shape: its form from the taste, its colours from the families, its depth from the roast.

## The encoding

- **Shape = taste.** Five points, one per measure, clockwise: acidity at −54° (upper right), sweetness 18°, body 90°
  (straight down), bitterness 162°, aroma 234° (upper left). Each sits at 30% + 70% × the measure of R, the radius of a
  perfect 1.0, which is the same for every coffee at a size so their sizes compare. Bright, fragrant coffees lift and
  widen the top; full, bitter ones sag.
- **Colour = families, in the coffee's own gradient.** Each family is a copy of the outline, slid 11° above right
  until the part of the shape it covers is its weight. Flat fills, deepest first, as the coffee's one gradient
  (`coffeeStops`) runs: the deepest family is the shape itself, low on the left, the lightest is the last copy, top
  right. Each lobe is the gradient's colour at that family's place (`coffeeTone`), which is the family's own ramp at
  the roast's depth. So neighbours always agree with the gradient, and two families are never mixed.
- **Depth = roast.** Down each family's ramp (`tone`: pale 0, colour 50, deep 100) to the roast's depth: Light 34 ·
  Light-medium 46 · Medium 58 · Medium-dark 70 · Dark 82.
- **Words = notes, hero only.** Like a coin's legend: the first half over the top, the rest under the bottom, both
  reading left to right, in the ink.
- **Edge = crisp.** On black, a blob none of whose lobes reaches 3:1 (of the nine, only Gayo) gets a 1 px rim inside
  its outline: each lobe's own family, stepped lighter along its ramp until it reaches 3:1. Every colour is opaque.
  Nothing glows, blurs or spreads past the outline. On white, every blob holds its edge by its own colours.

## The component

`Coffee mark / Blob`, property `Size`. Ground is a variable mode (On white / On black) on the colour collection, not
a variant. Boolean property `Rim`, off.

| Size | Box | R | Holds |
|---|---|---|---|
| Hero | 354 × 260 | 127.2 (150.6 with no words) | lobes, notes on the edge |
| Card | 171 × 128 | 74.1 | lobes |
| Row | 48 × 48 | 28.4 | lobes |

R = (box height − 2 × pad, and − 38 at hero for the words) / 1.62, with pad 8 / 4 / 1. The tallest of the nine is
1.57 R. The shape is centred on its own bounds, with 19 px kept above and below for the words at hero, then raised 1%
of the box.

Layers, top to bottom: `Notes under`, `Notes over` (hero), then `Lobe 3`, `Lobe 2`, `Lobe 1`. Each lobe is a group of
its mask `Copy` (the outline, slid) under `Fill` (the outline, in the family's variable) and `Rim` (the outline, no
fill, stroke Inside 1 px in the family's rim variable, shown by `Rim`).

## Drawing one for a new coffee

1. **Outline.** Pen, five points on the spokes at the radii. Make each point Mirrored, with its handles along the
   circle through it (at right angles to its spoke), 0.433 × its radius long: that length makes five equal points a
   circle. Or paste the prototype's SVG path, which lands as the same native vector.
2. **Order.** The families lightest first, by their colour at the roast's depth, as `coffeeStops` orders them. The
   lobes are drawn the other way: deepest at the bottom.
3. **Lobes.** Per family, a group masked by a copy of the outline moved by its slide s (x + 0.980 s, y − 0.199 s),
   over the outline filled with its `family / roast` variable. The slide is where the copy covers the share left (its
   weight plus every family above it); the deepest family's is 0. The table below gives the nine at R = 100, so
   scale by R / 100.
4. **Rim**, only on black when no lobe reaches 3:1: turn on `Rim`. It's needed only for Berry & wine, Caramel &
   cocoa and Roast & spice, the families that go under 3:1 on black.
5. **Notes.** Two Type on a path layers in Inter Regular 13 (down to 11 if a run doesn't fit), about 8 px between
   words. Ink #111113 on white and #FFFFFF on black, never a family colour.
   - The paths are the outline offset 7 px for the top run and 16.6 px for the bottom run, so the letters' tops sit
     7 px off the edge. To offset, give a copy a 14 or 33 px centre stroke, Outline stroke, and keep the outer edge.
   - Cut each path at the shape's leftmost and rightmost points.
   - Set each run on the levellest stretch, never where the edge is steeper than 50°.

## The variants

- `blob-lobes`: the mark with no words, at the bigger R.
- `blob-gradient`: the coffee's gradient itself, one radial fill on the outline instead of lobes.
  - The centre sits off the shape, low on the left, at (−0.9, 1.35) of its bounds. The radius reaches its farthest
    point, so the shape spans about 58–100% of it. Every family is a curved band, deepest low on the left, and
    nothing pools round a centre.
  - The stops are `coffeeStops`' 25, reversed (deepest at the centre). They're dense on purpose, so Figma's sRGB
    blending stays true to the OKLCH path. Each stop moves to where its share of the shape's area lies from the centre,
    so each family's band covers its weight. Pasting the prototype's SVG lands them as a native radial fill.
  - Far-apart families meet through white, as in his strips (Geisha's lemon and lilac). On white, the seam meets the
    ground and the outline carries the shape across. No edge is drawn there.

## Motion (`motion`)

**Found.**
1. Smart Animate (700 ms, ease-out 0.25, 1, 0.5, 1) from a variant with every lobe's mask slid off to the right
   (slide ≈ 1.07 × the shape's width, so nothing shows) to the mark. The further a lobe travels, the faster it goes,
   so they fan out on their own. Colours are true from the first frame. The name fades in.
2. Hold 1.6 s.
3. Dissolve, 240 ms ease-in, to the next coffee.

Only positions move. The outline never morphs, because Smart Animate can't tween a path's points.

## Colour variables

`family / roast` = `tone(family, roastDepth(roast), dark)`, which is exactly `coffeeTone` at the family's place. The
modes are On white and On black.

| Family | Light 34 | Light-medium 46 | Medium 58 | Medium-dark 70 | Dark 82 |
|---|---|---|---|---|---|
| Floral | #DCB4F6 | #D0A3F2 | #BE90E8 | #AA7CDB | #9768CE |
| Citrus | #FAEB7A | #FAE65A | #F8DF47 | #F6D83D | #F4D134 |
| Fruit | #FF888F / #FF9499 | #F6647B / #FC7185 | #E54E70 / #EB5B79 | #D24167 / #D74B6D | #C0345E / #C23A62 |
| Berry & wine | #8184EC / #8F94F8 | #665FDF / #7875F0 | #5A4ACC / #695FDC | #533EB9 / #5E4DC4 | #4C32A5 / #523BAC |
| Tea & herbal | #7FE4CD | #59DBC4 | #3ACABA | #22B5AE | #00A0A2 |
| Caramel & cocoa | #BA5F94 / #D174A9 | #9D3279 / #BC4F95 | #871C6A / #A43A83 | #76175F / #8C2E73 | #661255 / #752263 |
| Roast & spice | #48608B / #617BAD | #1E3266 / #3C5592 | #122154 / #2F4580 | #121E4D / #2D3E74 | #111B45 / #2B3868 |

One value means both modes are the same. The rim variables (On black, each family's ramp at 3:1): Berry & wine
#5946BA, Caramel & cocoa #953279, Roast & spice #3E5893.

## The nine at R = 100

Radii as % of R. The lobes run deepest first, each as family, weight → slide (px at R = 100).

| Coffee | Roast | Acidity | Sweetness | Body | Bitterness | Aroma | Lobes |
|---|---|---|---|---|---|---|---|
| Geisha | Light | 86 | 75 | 54 | 38 | 93 | fruit 22% → 0, floral 45% → 23.0, citrus 33% → 73.1 |
| Hambela Natural | Light-medium | 72 | 86 | 72 | 48 | 83 | cocoa 33% → 0, berry 45% → 35.6, floral 22% → 88.7 |
| Pink Bourbon Thermal Shock | Light | 79 | 93 | 65 | 37 | 90 | cocoa 22% → 0, fruit 45% → 23.7, floral 33% → 75.3 |
| Kiambu AA | Light | 96 | 65 | 69 | 45 | 75 | berry 45% → 0, herbal 22% → 47.3, citrus 33% → 73.0 |
| Nyamasheke | Light-medium | 79 | 72 | 62 | 44 | 69 | fruit 45% → 0, herbal 33% → 45.9, citrus 22% → 83.1 |
| Tarrazú Honey | Light-medium | 69 | 86 | 69 | 44 | 65 | cocoa 55% → 0, fruit 45% → 58.1 |
| Huehuetenango | Medium | 62 | 79 | 75 | 57 | 62 | cocoa 67% → 0, fruit 33% → 72.5 |
| Mogiana Natural | Medium-dark | 48 | 72 | 90 | 72 | 58 | cocoa 78% → 0, fruit 22% → 88.5 |
| Gayo Wet-Hulled | Dark | 38 | 54 | 96 | 86 | 65 | roast 78% → 0, cocoa 22% → 85.7 (rim on black: #3E5893, #953279) |

## The shared palette

- **Light fruit is salmon.** At Light, fruit is #FF888F, a salmon that leans coral beside Geisha's lemon. If raspberry
  should hold at a light roast, pull the fruit ramp's pale end from hue 28 toward 12.
- **Three of the nine are wine and raspberry.** Tarrazú, Huehuetenango and Mogiana are all cocoa and fruit, so at row
  size only their depth, their shapes and the size of the fruit lobe tell them apart. That's the data, not the
  palette, and it holds.
- **On black, depth reads weaker than on white.** The dark ramps stop at L 32, so a coffee's five roasts on black span
  less, and Roast & spice is under 3:1 from Light-medium on. The rim keeps the shape.
