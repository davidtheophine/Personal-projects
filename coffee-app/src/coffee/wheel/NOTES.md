# Coffee · Wheel

Every family on one wheel: a coffee lights the ones it tastes of, its notes set on the arc.

## The encoding

| What the coffee has | What it drives |
| --- | --- |
| Its families and their weights | The ring. Seven families always go in the brief's tasting order, which is also their order round the hue wheel, so neighbouring arcs are neighbouring colours: Citrus, Tea & herbal, Roast & spice, Berry & wine, Floral, Caramel & cocoa, Fruit. They run clockwise from a seam at 334°, between raspberry and lemon (the wheel's widest step), so Citrus sits at 12 on an even wheel. Each family the coffee tastes of gets an arc `weight × (360° − 7° × absent families)` long. A family it doesn't taste of keeps a 7° place with one faint dot in it. |
| Its notes | Words on the arc over their family (hero only). A family's words sit together in the roaster's order, and two groups that would touch slide apart along the ring. |
| Its five measures | The inner ring: five 72° slots (acidity at 12, then sweetness, body, bitterness, aroma clockwise), each stroke as heavy as its measure, from a hairline at 0 to full at 1. A bitterness of 0.1 is a 2 px thread, so it can't look bitter. |
| Its roast | The hub: a disc in the roast's tone (`ROASTS`, pale slate to navy). The roast also sets how deep the whole ring sits, through the coffee's gradient: a light roast's arcs are light and luminous, a dark one's deep. |

The weights are the shared ones (`data.ts`): a note counts 45, 33 or 22 by its place in the roaster's list, and a family adds its notes up (Mogiana's Hazelnut 45 + Dark chocolate 33 make one Caramel & cocoa arc of 78). The same data always gives the same mark: nothing is random, and nothing moves.

Every arc's colour is the coffee's own gradient at that family's place (`coffeeTone`, brief rule 4: flat fields side by side come from the gradient), so the ring always agrees with the coffee's gradient in every other direction, and its roast's depth. The key in the `system` frame uses each family's flat colour (`familyColour`). The quiet parts (the taste ring, the absent dots, the empty slots) are steps on the Roast & spice ramp (`tone("roast", t)`): pale slate on white, navy on black. The hub is the roast's tone (`ROASTS`) and the words the ink `#111113` (white on black). Every fill is a solid colour (no translucent layers), and nothing blends: the families meet across a gap. Words are always ink, never a family colour. There's no legend in the mark. The `system` frame is the key.

## The variants (frame ids)

- `trio`: **the Mark**. The ring as shares, the inner taste ring and the roast hub. Used by `sizes` and the In use frames.
- `wheel-donut`: the same ring and hub with nothing between them (no taste ring). The calmest version, but it says less.
- `wheel-even`: one fixed map. Seven equal slots in fixed places, a pale slate track when absent, and a lit family as strong as it tastes: a step along its own ramp (`tone()`), at the roast's depth from a weight of 0.8 up and as much as .18 paler as it weakens (deeper instead on black, toward the ground). It's the truest "one map", but a weak family reads as a paler colour rather than as less of it.
- `wheel-depth`: the same fixed map, with each slot filled inward from the rim as deep as it tastes, in the Mark's colours. It reads as a bar chart bent into a circle.

The Mark trades fixed positions for proportion: the order and the seam are fixed, but where Floral starts depends on how much Citrus there is. It reads best of the four at every size, and the dots keep the absent families on the map.

## One Figma component, a variant per size

Component set **Coffee mark / Wheel**, property **Size** = Hero · Card · Row. The mark is centred in its box and scales with the box's short side. Light and dark come from variable modes, not from variants, and every one is a solid colour. The arcs' colours come from each coffee's gradient (`coffeeTone`, light and dark), the key's from `family/*`, the hub's from `roast/*` (`ROASTS`), all straight from `data.ts`, so a new palette drops in. `ink` is the shared screens' `#111113` (white on black). The three quiet colours are steps on the Roast & spice ramp (`tone("roast", t)`), so nothing is mixed: `wheel/taste` at .14 (.7 on black), `wheel/dot` .06 (.8) and `wheel/track` 0 (1, the even and depth wheels' empty slots). Today that's `#9CAFCB`, `#C0D0E5` and `#DDE9F9` on white, and `#2D3E74`, `#2B396A` and `#273056` on black.

| | Hero 354 × 260 | Card 171 × 128 | Row 48 × 48 |
| --- | --- | --- | --- |
| Ring: outer r, band, gap, corners | 98, 18, 3, 2 | 56, 11, 2, 1.5 | 22, 6, 1.5, 1 |
| Ellipse arc ratio (inner ÷ outer) | 82% | 80% | 73% |
| An absent family's place | 7°, dot r 1.75 at r 89 | 8°, dot r 1.25 at r 50.5 | 10°, no dot |
| Taste ring: centre r, stroke at 0 → 1, gap | 60, 1.25 → 7.5, 3.5 | 34.5, 0.9 → 4.5, 2.25 | not drawn |
| Hub r | 28 | 16 | 7 |
| Notes | Inter Semibold 13, 8 px out | not drawn | not drawn |

Layers, back to front (no gradients, no effects, no blur, no shadows anywhere):

1. **Families**: one Ellipse per lit family, W = H = 2 × outer r, Arc Ratio as in the table. Figma counts Start from 3 o'clock, so Start = the arc's angle from 12 − 90°, and Sweep = span ÷ 360. Trim half the gap off each end (3 px at the band's middle r 89 is 1.93°, so 0.97° each end). For gaps exactly parallel, as the code draws them, subtract a 3 px bar along each boundary radius instead. Then Flatten (⌘E) and give the four corners radius 2. Fill it with the coffee's colour at that family's place (`coffeeTone`, listed per coffee below), a solid colour.
2. **Absent**: an Ellipse (3.5 × 3.5 at hero) at the centre of each absent family's 7° place, on the band's middle radius. Fill `wheel/dot`.
3. **Taste**: five capsules, each an Ellipse arc of W = H = 120 + t and Ratio (120 − t) ÷ (120 + t), where t = 1.25 + measure × 6.25. Each spans its 72° slot minus a 3.5 px gap, then Flatten and corners t ÷ 2 (round ends). Fill `wheel/taste`.
4. **Hub**: an Ellipse 56 × 56 in `roast/<id>`. Add a 1 px center stroke only where the tone would melt into the ground, in the next step along the roast ramp: Light on white gets `roast/light-medium` (`#9CAFCB`), Dark on black gets `roast/medium-dark` (`#324978`).
5. **Notes** (Hero only): text on a path, Inter Semibold 13, tracking 0, fill `ink`. A word whose centre lies over the top half sits on a circle of r 106 and reads clockwise, standing on it. A word under the bottom half sits on a circle of r 113.1 (106 + Inter's x-height) with the path reversed so it reads left to right, hanging from r 106. Centre each family's group over its arc, with 11 px between words and at least 18 px between groups.

### One coffee drawn: Geisha (Citrus 33, Floral 45, Fruit 22; light roast)

Four families are absent, so the lit ones share 360 − 4 × 7 = 332°. A light roast sits at depth .34, so the arcs are lighter than the flat colours.

| Arc | From → to (from 12) | Figma Start · Sweep, before the gap trim | Fill (on black) |
| --- | --- | --- | --- |
| Citrus 33 | −25.7° → 83.8° (109.6°) | 244.3° · 30.4% | `#FAEB7A` (`#FAEB7A`) |
| Floral 45 | 104.8° → 254.2° (149.4°) | 14.8° · 41.5% | `#DCB4F6` (`#DCB4F6`) |
| Fruit 22 | 261.2° → 334.3° (73.0°) | 171.2° · 20.3% | `#FF888F` (`#FF9499`) |

- **Dots** at 87.3°, 94.3° and 101.3° (Tea & herbal, Roast & spice, Berry & wine) and 257.7° (Caramel & cocoa).
- **Taste strokes** (acidity, sweetness, body, bitterness, aroma) 6.25, 5.31, 3.44, 2.0 and 6.88 px.
- **Hub** `#CFDCEF` with its `#9CAFCB` hairline.
- **Notes**: Bergamot at about 1 o'clock and White peach at about 10, both standing; Jasmine at 6, hanging.

## Palette

No changes made: the ring takes `coffeeTone`, the key `familyColour`, the hub `ROASTS`, and the quiet parts are steps on the Roast & spice ramp (`tone`), so nothing is mixed here. With the families in the hue wheel's order, every pair of neighbouring arcs is a pair of neighbouring colours, the one seam sits at the wheel's widest step (raspberry to lemon, 89°), and a dark roast reads dark on black. Two things to watch:

- **The quiet parts share the roast's ramp.** On white the taste ring is the Light-medium hub's own tone (`#9CAFCB`), and the even wheel's empty slots are close to the Light hub. It reads as one slate structure, but a faint Roast & spice slot on a light roast would sit near an empty one (none of the nine has that).
- **Gayo on black is navy on navy.** Its Roast & spice arc, the taste ring and the dots are all deep navy steps, so the arc holds by its width more than its colour.
