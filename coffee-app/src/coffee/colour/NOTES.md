# Coffee · Colour

The coffee as colour alone: its families as hues in proportion, its roast as depth.

## What drives what

- **Family → hue.** Each family keeps its place on the shared wheel (`data.ts`), in tasting order, so related
  flavours are neighbouring colours. A coffee's families come from its notes: 45, 33 and 22 by their place in the
  notes, added up per family, strongest first.
- **Share → area.** The mark is a colour study after Albers' *Homage to the Square*. The strongest family is the
  field. Each next family is a rectangle set inside the last one, in the box's proportions. A rectangle's area is
  its family's share plus the shares of every family inside it, so each colour's visible area is its share of the
  taste.
- **Roast → depth.** Every family has its own ramp, pale → colour → deep, its hue turning a little as it deepens.
  The roast sets how far down every ramp the coffee sits: Light .34, Light-medium .46, Medium .58, Medium-dark .70,
  Dark .82. A light roast reads light and a dark one reads dark.
- **Notes → words**, at hero size only. Each family's notes sit on its own colour, in the ink that reads there.
- Nothing else is drawn: no legend, no numbers, no measures. The `system` frame is the legend.

## Where every colour comes from

Colour blends nothing itself. Everything goes through the shared helpers (`palette.ts` only wraps them):

- **A coffee's one gradient** is `coffeeStops(coffee, dark)`: its families from lightest to deepest at the roast,
  each holding its colour at the middle of its share. Neighbours on the wheel blend straight across; far-apart ones
  meet through their pales and white. The chip and the disc are this gradient.
- **A flat field** (the squares, the strip's bands) is `coffeeTone(coffee, place, dark)`, the gradient at the middle
  of the family's share. That is always the family's own colour at the roast's depth, `tone(family, depth, dark)`,
  so the flat forms bind straight to the variables below. Checked for all nine, in both modes.
- **A family's ramp** in the system frame is `tone(family, t, dark)`, t from 0 to 1. **Two families meeting** is
  `pairStops(a, b, dark)`.
- On black, everything takes the `dark` variants and stays opaque.

## The mark as a Figma component

`Coffee / Colour`, with a variant property **Size**. Light and Dark come from the variables' modes, not from
variants.

| Size | Box | Corner radius | Words |
| --- | --- | --- | --- |
| Hero | 354 × 260 | 20 | each family's notes |
| Card | 171 × 128 | 14 | none |
| Row | 48 × 48 | 10 | none |

The layers, from the bottom up:

1. **Frame**, w × h: Clip content, the corner radius for its size, no fill.
2. **Field**, a Rectangle at 0, 0, w × h. Solid fill `coffee/<family 1>/<roast>`.
3. **Square 2**, a Rectangle at scale s₂ = √(share₂ + share₃), so it is w·s₂ × h·s₂. Place it at
   x = (w − w₂) / 2, y = ¾ (h − h₂). Solid fill `coffee/<family 2>/<roast>`.
4. **Square 3**, at scale s₃ = √share₃. Centre it across square 2, at y = y₂ + ¾ (h₂ − h₃). Solid fill
   `coffee/<family 3>/<roast>`.
5. **Words** (Hero only). One text layer per colour: Inter Semibold 13, letter spacing −0.6%, `cv11` on,
   Vertical trim *Cap height to baseline*. Place it 14 px in from the colour's top-left corner.
   - Text: the notes joined with ", " if they fit the colour's width less 28 px, else the first note, else nothing.
   - It shows only if the colour's own band, above the next square, is at least 33 px tall.
   - Fill: `#111113` or `#FFFFFF`, whichever contrasts more with the colour (WCAG).
6. **Rim**: an inside stroke of 1 px on the frame, `#111113` at 7% in Light and `#FFFFFF` at 14% in Dark (a
   variable, `coffee/rim`). It holds lemon's edge on white and the navy's on black.

There are no gradients and no effects (no shadow, no blur, no noise): only flat fills. A coffee with two families
has only the field and square 2.

### Drawing one for a new coffee

1. List its notes, strongest first. Give them 45, 33 and 22 by place, add them up per family, divide by the total
   and sort.
2. Take the roast's step for every colour: Light 1, Light-medium 2, Medium 3, Medium-dark 4, Dark 5.
3. Draw the field and the squares with the √ rule, then add the words at hero size.

For example, Hambela Natural is light-medium, so step 2. Its shares are blueberry (berry) .45, cacao nib (cocoa) .33
and rose (floral) .22. At hero size, in Light:

- the field is 354 × 260, in `#665FDF`, with "Blueberry" in white (4.9:1);
- square 2 is s₂ = √.55 = .742, so 262.5 × 192.8 at 45.7, 50.4, in `#9D3279`, with "Cacao nib" in white;
- square 3 is s₃ = √.22 = .469, so 166.0 × 121.9 at 94.0, 103.5, in `#D0A3F2`, with "Rose" in ink.

## The tokens: variables `coffee/<family>/<1–5>`, modes Light and Dark

Each step is the family's ramp at the roast's depth: `tone(family, depth, dark)`, with depth .34, .46, .58, .70 and
.82. The ramps are the shared ones in `data.ts`; the system frame prints every hex beside its ramp.

Light:

| Family | 1 Light | 2 | 3 | 4 | 5 Dark |
| --- | --- | --- | --- | --- | --- |
| Floral | `#DCB4F6` | `#D0A3F2` | `#BE90E8` | `#AA7CDB` | `#9768CE` |
| Citrus | `#FAEB7A` | `#FAE65A` | `#F8DF47` | `#F6D83D` | `#F4D134` |
| Fruit | `#FF888F` | `#F6647B` | `#E54E70` | `#D24167` | `#C0345E` |
| Berry & wine | `#8184EC` | `#665FDF` | `#5A4ACC` | `#533EB9` | `#4C32A5` |
| Tea & herbal | `#7FE4CD` | `#59DBC4` | `#3ACABA` | `#22B5AE` | `#00A0A2` |
| Caramel & cocoa | `#BA5F94` | `#9D3279` | `#871C6A` | `#76175F` | `#661255` |
| Roast & spice | `#48608B` | `#1E3266` | `#122154` | `#121E4D` | `#111B45` |

Dark. Floral, citrus and tea & herbal are the same as Light. The others run on their ramps for black, which are
brighter in the middle and never deeper than lightness .32:

| Family | 1 Light | 2 | 3 | 4 | 5 Dark |
| --- | --- | --- | --- | --- | --- |
| Fruit | `#FF9499` | `#FC7185` | `#EB5B79` | `#D74B6D` | `#C23A62` |
| Berry & wine | `#8F94F8` | `#7875F0` | `#695FDC` | `#5E4DC4` | `#523BAC` |
| Caramel & cocoa | `#D174A9` | `#BC4F95` | `#A43A83` | `#8C2E73` | `#752263` |
| Roast & spice | `#617BAD` | `#3C5592` | `#2F4580` | `#2D3E74` | `#2B3868` |

## The variants, for the vote

They use the same shares and the same depth as the mark.

- **`colour-chip`, the chip.**
  - One Rectangle with a linear gradient, lightest at the left and deepest at the right, in a frame with the size's
    radius.
  - Its 25 stops are `coffeeStops`, one every 1/24 (4.17%). They are that dense so Figma's sRGB blending between
    them keeps the OKLCH path; the stops are plain hexes. Hambela, Light:
    `#ECCBFB #E3BEF8 #D4A9F3 #CFA3F2 #C99EF1 #BC94EE #AB88EC #987CE8 #8470E5 #7367E1 #6861DF #665FDE #6C5CDB
    #7556D3 #804FC8 #8A48B9 #9241A7 #973B96 #9B3688 #9C337D #9D3279 #972E76 #8B266D #7F1C65 #791861`.
  - At hero size, the notes sit on a 48 px label strip under the colour: Inter Semibold 13 in the page's ink, 14 px
    in, cap top 18 px below the colour.
  - The same 1 px inside rim as the mark.
- **`colour-strip`, the paint strip.**
  - One Rectangle per family, stacked strongest first, each (h − gaps) × share tall, solid fill
    `coffee/<family>/<roast>`.
  - Gaps are 3, 2 and 1.5 px (hero, card, row).
  - Outer corners take the size's radius; inner corners are 2.
  - Each band has its own inside rim.
  - At hero size, the notes sit 14 px in from a band's top-left, or are centred in its height when the band is
    under 44 px.
- **`colour-disc`, the disc**, round 1's disc made flat.
  - An Ellipse with an angular gradient starting at 12 o'clock and running clockwise.
  - The coffee's gradient goes round and back: each stop at `at/2` and again at `1 − at/2`. So the lightest sits at
    the top, the deepest at the bottom, the two sides match, and there is no seam.
  - The diameter is the box's short side less 72 at hero, less 12 at card, and full at row.
  - At hero size, each family's notes run on a circle outside the disc (Text on a path). The lightest family is
    centred at the top, the deepest at the bottom, and one between on the right at its place × 180°. Words at the
    top and on the side run clockwise at R + 10, so a side label always reads downwards. Words round the bottom are
    reversed, at R + 10 + cap, so nothing is upside down.

In use (found, in the machine, home, and the library on white and on black) the screens carry the squares. The
mark prints its own notes, so the machine's page drops its notes line (`inUseFrames(Mark, { notesInMark: true })`).

My read: the squares are the Mark. They bind straight to the variables, need no gradient, keep each share as an
area and still hold at 48 px. The chip is the closest to his strips, but its runs read as a blend more than as
shares. The disc can read as a cone lit from above, and as a round avatar at row size. The strip reads as a stacked
bar chart.

## What the validator says about the new palette

`validate_palette.js --pairs all` (Machado CVD at severity 1, ΔE in OKLab × 100), over the seven at each roast. The
targets are CVD ≥ 8 (6–8 is a warning) and normal vision ≥ 15. The system frame prints the worst of each live.

| Roast | On white: CVD, normal | On black: CVD, normal |
| --- | --- | --- |
| Light | 6.2, 15.3 | 4.2, 12.4 |
| Light-medium | 8.6, 18.9 | 6.4, 15.6 |
| Medium | 9.1, 19.0 | 5.1, 16.7 |
| Medium-dark | 7.5, 17.2 | 2.6, 15.5 |
| Dark | 6.0, 15.2 | 0.9, 13.0 |

The weak CVD pair is cocoa's wine against roast's navy almost every time, worst on black as the roast deepens. Only
the colours inside one coffee ever touch, so the check that matters is each coffee's own:

- **On white**, all nine pass (CVD ≥ 12.3, normal ≥ 15.3) except Gayo, wine against navy, at 6.0 (a warning).
- **On black, Gayo fails.** Wine `#752263` and navy `#2B3868` are 0.9 apart under protan, so they're the same
  colour to a colour-blind eye. Normal vision has them at 14.1. Only the words at hero size tell them apart.
- On black, Pink Bourbon (11.7, 12.4) and Geisha (12.4, 13.5) pass CVD but miss the normal floor: their pale fruit,
  lilac and pink sit close.
- A fix for the shared palette, in `data.ts`: hold cocoa's deep on black at lightness .44 instead of .32. Gayo goes
  to 7.4 and 18.3. The cost is Mogiana falling from 13.9 and 17.2 to 10.0 and 13.2, and Huehue from 14.2 and 16.7 to
  12.7 and 15.2. At .48, Gayo passes at 9.9 and 20.3, but Mogiana falls to 8.9 and 12.1.
- **Labels** are at least 4.48:1, a hair under AA's 4.5:1, in three places: Mogiana's "Dried cherry" on `#D24167`
  (white) and, on black, Hambela's "Cacao nib" and Tarrazú's "Honey, Almond" on `#BC4F95`.
- Tarrazú, Huehue and Mogiana are all wine and raspberry, told apart only by depth and the square's size.

Every row also fails the lightness band (the pales at the light roasts, the deeps at the dark ones) and, at most
roasts, the chroma floor (the navy, and lilac at Light). Those sit outside the chart bands on purpose, so only the
separation lines count here. Contrast against the ground warns too: on white, the pales (lemon down to 1.22:1); on
black, the deeps of the dark roasts (the navy down to 1.87:1). The rim holds those edges.
