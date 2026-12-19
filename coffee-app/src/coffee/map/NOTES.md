# Coffee · Map

Every coffee on one map, bright to rich and clean to wild: this one is a point among the rest.

## The encoding

| What you see | What drives it |
| --- | --- |
| Where the point sits, across | Bright (left) to Rich (right): rich = 1 − `axes.bright`, and bright = ½ + (acidity − ½ (body + bitterness)) ⁄ 2 |
| Where the point sits, up | Clean (bottom) to Wild (top): `axes.wild`. The process sets it (Washed .15, Honey .40, Wet-hulled .60, Natural .70, Anaerobic natural .92), and its families nudge it by ¼ (fruit + berry − floral − citrus) |
| The point's fill | the coffee's own gradient (`coffeeStops`), top to bottom: its families lightest first, each holding its colour in its share, neighbours blended and far ones meeting through white, the roast setting how deep it sits. The same gradient as in every other direction |
| The point's ring | its roast's tone on the roast ramp (`ROASTS`, pale slate to navy) |
| The seven cells | Ondo's reference map of where each family usually lives. In the Mark, the cells of its own families are lit, each a tone on its own ramp by weight; the rest stay neutral |
| The faint dots | the other eight coffees, at their places (hero and card) |
| Words, hero only | the four axis words at the edges, and its notes beside the point (first in Semibold), each in the ink that reads on the cell under it |

Every coffee in the library sits inside a cell of one of its own families, so the point never contradicts the lit
cells. The notes stay inside one cell; where no cell has room beside the point, the cells are cut back around the words
so they sit on the ground.

Sizes: hero 354 × 260 (everything), card 171 × 128 (no words, smaller dots), row 48 × 48 (cells and point only).

## Variants

- `trio`: the Mark, the lit map. Its families' cells are lit by weight, its point wears its gradient, and the roast is
  the ring.
- `map-point`: the whole reference map (every family at its pale) and the same point.
- `map-territories`: the lit cells, with the point reduced to its roast's tone in an ink ring.
- `library-map` (In use): the library as the map. All nine are placed and named on the reference map, and the one in
  the machine is a size up. A name that can't sit beside its own point goes a step out on a hairline leader (coffees
  that share a place stack one above the other).

## Colour: all of it from the palette's helpers

Nothing here is a fixed hex: when `data.ts` changes, the map follows. Cells and the point are opaque colours from the
shared helpers, never a colour at an opacity, and the map never blends two families itself.

- **The point** is the coffee's gradient, `coffeeStops(coffee, dark)`, as a linear fill from top (lightest) to bottom
  (deepest): 25 stops, so in Figma it's one gradient style per coffee, shared with every other form. The System
  frame's anatomy labels each family at the middle of its share (`gradientOrder`, the same order `coffeeStops` sorts
  them in), with `coffeeTone` there.
- **A cell** is a step on one family's own ramp, `tone(family, t, dark)`: the same ramp the coffee's gradient takes
  that family's colour from, so a lit cell and the point always agree:
  - On white, the reference map is t = 0, each family's pale. A lit cell is t = 0.2 × weight ⁄ top weight, so the top
    family is furthest up its ramp.
  - On black, the reference map is t = 1, its deep. A lit cell is t = 1 − 0.3 × weight ⁄ top weight.
  - A cell that isn't its family is the neutral: `#F3F3F5` on white, `#141416` on black.
  - Far-apart families never touch: every cell is cut from its neighbours by the ground, which is white on white (the
    gradient's own "through white").
- **The ring** is the roast's tone. On black, Medium-dark and Dark lift up the roast's dark ramp (`tone("roast", .36 /
  .5, true)`) and take a hairline in the ink (1 outside, white 50 %), so a dark roast reads dark and still shows.
- **Words** take the ink that reads on the cell under them: the dark ink, or white where the fill's luminance is under
  0.19. On white every cell is light. On black a lit lemon, aqua, lilac or raspberry cell is often light enough to
  take the dark ink.

Today's values:

| Family | Ramp: pale · colour · deep | White: map | lit, top family | Black: map | lit, top family |
| --- | --- | --- | --- | --- | --- |
| Floral | `#F9E7FF` `#CB9EF1` `#7A4ABA` | `#F9E7FF` | `#EAC8FB` | `#7A4ABA` | `#AA7CDB` |
| Citrus | `#FDF8C1` `#F9E44D` `#F1C623` | `#FDF8C1` | `#FBF09A` | `#F1C623` | `#F6D83D` |
| Fruit | `#FFE9E5` `#F25776` `#A52051` | `#FFE9E5` | `#FFB3B0` | `#A52051` | `#D74B6D` |
| Berry & wine | `#E2E6FF` `#5E52DA` `#412189` | `#E2E6FF` | `#A5ADFA` | `#412189` | `#5E4DC4` |
| Tea & herbal | `#D1FDEE` `#4AD8C1` `#00818C` | `#D1FDEE` | `#A3EFDA` | `#00818C` | `#22B5AE` |
| Caramel & cocoa | `#FFDDEB` `#932070` `#4F0A45` | `#FFDDEB` | `#DB91B6` | `#55114A` | `#8C2E73` |
| Roast & spice | `#DDE9F9` `#112359` `#10163A` | `#DDE9F9` | `#8196B8` | `#273056` | `#2D3E74` |

Roast rings: Light `#CFDCEF`, Light-medium `#9CAFCB`, Medium `#647BA1`, Medium-dark `#324978` (on black `#5A75A8`),
Dark `#112359` (on black `#304989`).

## Figma recipe

One component, `Coffee / Map`, with variants for size (hero, card, row) and ground (white, black).

| | Hero | Card | Row |
| --- | --- | --- | --- |
| Frame | 354 × 260, corner 18 | 171 × 128, corner 12 | 48 × 48, corner 10 |
| Plot inset (x, y) | 40, 28 | 18, 14 | 8, 8 |
| Cell gap, cell corner | 3, 8 | 2, 5 | 1.5, 3 |
| Point: ellipse, outside stroke | 24, 3.5 | 15, 2.25 | 11, 1.75 |
| Other coffees | ellipse 5.5 | ellipse 3.5 | none |

1. **Frame**: fill the ground (white or black), clip content.
2. **Cells**: seven vectors, from the cuts in plot units. Across, the cuts are at 0.26 (citrus | tea), 0.38 (the bright
   column | berry), 0.62 (berry | cocoa) and 0.84 (cocoa | roast). Up, they are at 0.56 (wild | clean) and 0.30 (floral |
   the low pair). At hero those land at x 111.2, 144.1, 209.9, 270.2 and y 117.8, 170.8.
   - The cells are fruit (wild, bright), berry (wild, middle), cocoa (an L: clean, middle, and up the 0.62 to 0.84
     column), roast (the rich edge), floral (the middle band, bright), citrus and tea (the clean bright corner).
   - Each cell runs past the frame and is cropped by it. Pull each edge in by half the gap and round every corner,
     concave ones too.
   - Fill: one solid colour variable per cell (light and dark modes), the tone above.
3. **Dots**: the other eight coffees' places, ink at 24 % (30 % on black).
4. **Point**:
   - fill: the coffee's gradient style, linear, top to bottom, the 25 stops of `coffeeStops` (every 4.17 %). Geisha
     runs from `#FCF5B2` through citrus `#FAEB7A` (16.5 %), white, floral `#DCB4F6` (55.5 %) and fruit `#FF888F`
     (89 %) to `#E85071`. Gayo runs from `#8D1E6D` through cocoa `#661255` (11 %) and roast `#111B45` (61 %) to
     `#10173C`.
   - stroke: outside, in the roast's tone.
   - on white: drop shadows 0 / 0.5 / blur 1.5, black 22 %, and 0 / 3 / blur 9, black 9 %.
   - on black, Medium-dark and Dark only: drop shadow 0 / 0 / blur 0 / spread 1, white 50 %, as the hairline.
5. **Words** (hero): Inter Regular 12/16, ink 58 % (white 60 % on a deep cell). Wild is centred at the top, Clean
   centred at the bottom, Bright at the left middle and Rich at the right middle, each 11 in from the edge.
6. **Notes** (hero): Inter 12/15 in the ink that reads on their cell, the first Semibold. They sit inside one cell, 7
   off the point's edge, as near as they fit (level with it first, towards the bright side when it sits past 0.6
   rich).
   - If no cell has room within 18 of the point, set them 12 off the point and cut a clearing behind them. The
     clearing is a rectangle in the ground colour, 5 bigger than the words all round, with the cells' corner radius.

## Palette and data notes

- Everything above follows `data.ts`; the table is regenerated from it (`territoryTint`, `roastToneOf`).
- With the second input to wild, no two coffees share a place. Geisha sits lowest at the clean edge (0.22, 0.03),
  Kiambu above it (0.22, 0.18). Every coffee still lands in a cell of one of its own families.
