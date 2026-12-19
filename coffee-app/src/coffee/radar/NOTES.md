# Coffee · Radar

The coffee's taste as a shape on five spokes, filled with the colours of what it tastes of.

## What drives what

- **Measures → shape.** Five spokes 72° apart, clockwise from Acidity at the top: Acidity, Sweetness, Body, Bitterness, Aroma. A measure `v` reaches `R × (0.1 + 0.9 v)` from the hub, so a 0 keeps a point near the middle and no shape collapses to a line.
- **Families → colour.** The coffee's one gradient, the palette's `coffeeStops`: its families lightest to deepest, neighbours on the wheel blended, far ones meeting through white. It's laid across the shape as one linear gradient at 150° (down, leaning 30° right), so the lightest family sits top left and the deepest bottom right. The colours are untouched. Only the stops' offsets move, so that each family's stretch of the gradient covers its share of the shape's **area**: the cut between two families sits where the first one's share of the area ends (`fillFor` in fill.ts).
- **Roast → depth.** The palette's rule: the whole gradient sits deeper on its ramps (34 · 46 · 58 · 70 · 82, where 0 is pale, 50 the colour and 100 deep). Nothing else shows the roast: no plate, no ring.
- **Words.** At hero size only, the five measure names in Inter 12 Regular, ink at 50% (white 56% on black). The coffee's strongest measure is at 100%. No numbers on the mark. In the trio, each note sits beside its family's flat colour (`familyColour`).
- **The edge.** On black only: when more than 75% of the coffee's gradient (sampled evenly) is under 3:1 against black, a 1 px edge goes inside the shape, white at 24%. Today that's Gayo alone, whose roast & spice is 1.9:1 against black. On white, the pales keep their colour, and nothing is outlined.
- **Row size.** The filled shape alone, with no rim, spokes or names. It's drawn 15% larger and centred on its own bounds, at the same scale for all nine, so a bigger taste still reads bigger.

## Variants (frame ids)

- `trio` is the Mark: a hairline rim and spokes on plain white or black (1 px, ink 10%; white 16% on black).
- `radar-petals`: five petals instead of one shape. Each is a wedge 62° wide in its 72° slot, with an even gap between them (5 · 3 · 1.75 px) and rounded tips. One gradient runs across all five, measured on their combined area.
- `radar-usual`: over your usual. The library's average is a 1.25 px outline, ink 26% outside the shape and white 70% across it (on black: white 36%, then black 45%).
- The roast plate (`radar-plate`) is gone. I tried it on the roast's ink ramp. On white it put slate blue under the pastels, which greyed them. On black it was a navy pentagon that swallowed Gayo. The roast already shows in the gradient's depth.

## In Figma

### Tokens

- **Colour.** The shared palette's variables, `family/<name>/pale · colour · deep`, with modes Light and Dark (the system frame shows the seven ramps).
- **Gradients.** Each coffee's gradient is its own fill, built from `coffeeStops` (below). Nothing about colour is specific to Radar.

### The component

Figma can't override vector geometry in an instance, so:

- **`Radar frame`** is built once, as a component set with Size = Hero | Card and Ground = Light | Dark.
- **Each coffee** gets a component set, `Coffee mark / <name>`, with Size = Hero | Card | Row and Ground = Light | Dark. It holds a `Radar frame` instance with the coffee's Shape vector on top.

| | Hero 354 × 260 | Card 171 × 128 | Row 48 × 48 |
| --- | --- | --- | --- |
| Hub, radius R | (177, 138.9), 104.1 | (85.5, 68.9), 61.9 | the shape alone |
| Rim | Polygon, 5 points, radius R, corner 9; no fill; stroke Center 1 px, ink 10% (white 16%) | the same, corner 6 | none |
| Spokes | 5 lines hub → corner, the rim's stroke, ending 2.1 px short of the corner, where its rounding starts | the same, ending 1.4 px short | none |
| Shape | Vector, 5 points, corner radius 6, Linear fill | the hero × 0.595 with its hub at the card's, corner 4 | the hero × 0.255, centred on its own bounds, corner 2; scaled down only to stay 2 px inside |
| Names | Inter Regular 12 | none | none |

The shape has no effects, and no stroke unless it needs the edge (Stroke, Inside, 1 px, white 24%). Nothing in the mark has a shadow, a blur or a glow.

Where the names sit:
- Acidity: centred, its baseline 10 px above the top corner.
- Sweetness and Aroma: 10 px outside their corners, with the baseline 4 px below.
- Body and Bitterness: centred, with the baseline 20 px below their corners.

The frame's hub sits a touch below the box's middle (`h/2 + 0.095 R − 1`), so the pentagon looks centred.

Variants:
- **Petals:** the five petals are one Vector (or a Union), so the one fill spans them.
- **Usual:** the outline twice, once in the ink, and once in white inside a mask group whose mask is a copy of the shape.

### Drawing one for a new coffee

1. **Points.** Measure `i` (Acidity 0 … Aroma 4) sits at the angle −90° + 72° × i, reaching `R × (0.1 + 0.9 v)` from the hub. Pen the five points clockwise and set the corner radius to 6.
2. **Handles.** Use a Linear fill along 150°. Put the start handle level with the shape's furthest point toward the top left, and the end handle level with its furthest point toward the bottom right. That line is 0–100%.
3. **Cuts.** A cut goes where each family's share of the area ends, with the families in the gradient's order (lightest first). `fillFor` works it out. By eye, slide the cut until the band covers its share.
4. **Stops.** Take the coffee's 25 stops (`coffeeStops(coffee)`, or `coffeeStops(coffee, true)` on black). Each family's stretch of them (its share, lightest family first) is squeezed or stretched onto its stretch of the line, from one cut to the next. Add a stop at a cut where none falls, coloured `coffeeTone` at that share's end; that's where a white meeting peaks.
5. **Smaller sizes.** The stops are fractions of the line, so card and row reuse the hero's. Scale the vector with the Scale tool (K), and the handles follow.
6. **Dark.** Use the black stops. Add the edge if most of the gradient is under 3:1 against black.

### The nine, ready to draw

Hero coordinates are in the 354 × 260 box. Points run Acidity → Aroma, handles go start → end, and each stop is an offset in % with its hex. The families run in the gradient's order, which is the same on white and on black for all nine.

**Geisha** · Light · Citrus 33, Floral 45, Fruit 22
- Points: 177.0,53.6 · 244.8,116.9 · 202.4,173.9 · 164.3,156.5 · 86.9,109.7
- Handles: 145.9,71.5 → 204.3,172.8 · cuts at 27.7%, 66.9%
- On white: 0 FCF5B2 · 3.5 FCF4AA · 7 FBF097 · 10.5 FAEC83 · 14 FAEB7A · 17.5 FBEE8E · 21 FBF2A2 · 24.5 FBF6D0 · 28 FAFAFA · 31.6 F2DEFC · 35.2 EDCEFC · 38.9 E9C7FA · 42.5 E2BCF8 · 46.1 DDB5F6 · 49.8 DDB3F5 · 53.4 E2AEEF · 57 E9A7E5 · 60.7 F19ED5 · 64.3 F896C1 · 66.9 FB90B2 · 68.7 FC8FAC · 74.9 FF8A9A · 81.2 FF8890 · 87.5 FC808A · 93.7 F0637A · 100 E85071
- On black: 0 FCF5B2 · 3.5 FCF4AA · 7 FBF097 · 10.5 FAEC83 · 14 FAEB7A · 17.5 FBEE8E · 21 FBF2A2 · 24.5 FBF6D0 · 28 FAFAFA · 31.6 F2DEFC · 35.2 EDCEFC · 38.9 E9C7FA · 42.5 E2BCF8 · 46.1 DDB5F6 · 49.8 DDB3F5 · 53.4 E2AFF0 · 57 EAA9E6 · 60.7 F3A2D7 · 64.3 FA9BC5 · 66.9 FE97B7 · 68.7 FF96B2 · 74.9 FF95A2 · 81.2 FF949A · 87.5 FF8A93 · 93.7 F56F83 · 100 EE5E7A

**Hambela Natural** · Light-medium · Floral 22, Berry & wine 45, Caramel & cocoa 33
- Points: 177.0,72.3 · 258.2,112.6 · 216.2,192.8 · 157.1,166.3 · 100.3,114.0
- Handles: 153.8,83.1 → 216.9,192.4 · cuts at 20.8%, 56.6%
- On white: 0 ECCBFB · 3.9 E3BEF8 · 7.9 D4A9F3 · 11.8 CFA3F2 · 15.7 C99EF1 · 19.7 BC94EE · 20.8 B891EE · 23.2 AB88EC · 26.5 987CE8 · 29.8 8470E5 · 33.1 7367E1 · 36.4 6861DF · 39.7 665FDE · 43 6C5CDB · 46.4 7556D3 · 49.7 804FC8 · 53 8A48B9 · 56.3 9241A7 · 61.6 973B96 · 67.1 9B3688 · 72.6 9C337D · 78.1 9D3279 · 83.5 972E76 · 89 8B266D · 94.5 7F1C65 · 100 791861
- On black: 0 ECCBFB · 3.9 E3BEF8 · 7.9 D4A9F3 · 11.8 CFA3F2 · 15.7 CA9FF2 · 19.7 C099F2 · 20.8 BD97F2 · 23.2 B291F2 · 26.5 A288F2 · 29.8 9280F1 · 33.1 837AF1 · 36.4 7A76F0 · 39.7 7875F0 · 43 7E73ED · 46.4 886EE7 · 49.7 9568DD · 53 A061D0 · 56.3 AB5BC0 · 61.6 B256B1 · 67.1 B852A3 · 72.6 BB5099 · 78.1 BC4F95 · 83.5 B54A90 · 89 A64086 · 94.5 97357B · 100 903076

**Pink Bourbon Thermal Shock** · Light · Floral 33, Fruit 45, Caramel & cocoa 22
- Points: 177.0,63.0 · 267.1,109.7 · 210.7,185.3 · 165.4,154.9 · 91.4,111.1
- Handles: 153.6,75.2 → 215.6,182.4 · cuts at 29.1%, 67%
- On white: 0 F5DAFF · 3.7 F1D4FE · 7.3 E9C7FA · 11 E0BAF7 · 14.7 DCB4F6 · 18.4 DEB2F4 · 22.1 E2AEEF · 25.7 E8A7E5 · 29.4 EFA0D8 · 32.9 F598C8 · 36.4 FA92B6 · 39.9 FD8DA5 · 43.4 FF8997 · 46.9 FF8890 · 50.4 FE8790 · 53.9 F88291 · 57.4 EF7C92 · 60.9 E37493 · 64.4 D66D94 · 67 CD6895 · 68.7 CA6795 · 75 C06294 · 81.2 BB5F94 · 87.5 B3568E · 93.7 9A3578 · 100 8A1D6B
- On black: 0 F5DAFF · 3.7 F1D4FE · 7.3 E9C7FA · 11 E0BAF7 · 14.7 DCB4F6 · 18.4 DEB3F4 · 22.1 E3AFEF · 25.7 EAA9E7 · 29.4 F1A3DA · 32.9 F89DCB · 36.4 FD98BB · 39.9 FF95AB · 43.4 FF94A0 · 46.9 FF949A · 50.4 FF9299 · 53.9 FE8D9A · 57.4 F8889D · 60.9 EF83A0 · 64.4 E67DA4 · 67 DF7AA6 · 68.7 DD79A6 · 75 D676A8 · 81.2 D274A9 · 87.5 CB6CA4 · 93.7 B54E91 · 100 A83C86

**Kiambu AA** · Light · Citrus 33, Tea & herbal 22, Berry & wine 45
- Points: 177.0,39.5 · 231.5,121.2 · 213.4,189.0 · 158.8,164.0 · 109.2,116.9
- Handles: 140.2,60.8 → 214.1,188.7 · cuts at 33.2%, 48.8%
- On white: 0 FCF5B2 · 4.2 FCF4AA · 8.4 FBF097 · 12.6 FAEC83 · 16.8 FAEB7A · 21 F0EC7E · 25.2 D9EE8A · 29.4 BAEE9D · 33.5 9DECB2 · 36.4 89E8C3 · 39.4 80E5CC · 42.3 8AE7D1 · 45.3 ADF2DE · 48.2 F5F9F8 · 48.8 FAFAFA · 52.6 C4CAFD · 57.3 AEB5FC · 62.1 A0A8F8 · 66.8 9095F2 · 71.5 8387ED · 76.3 8083EB · 81 7A7BE7 · 85.8 706DE0 · 90.5 665ED9 · 95.3 5E51D2 · 100 5B4CD0
- On black: 0 FCF5B2 · 4.2 FCF4AA · 8.4 FBF097 · 12.6 FAEC83 · 16.8 FAEB7A · 21 F0EC7E · 25.2 D9EE8A · 29.4 BAEE9D · 33.5 9DECB2 · 36.4 89E8C3 · 39.4 80E5CC · 42.3 8AE7D1 · 45.3 ADF2DE · 48.2 F5F9F8 · 48.8 FAFAFA · 52.6 CAD0FF · 57.3 B6BEFF · 62.1 AAB2FF · 66.8 9CA2FC · 71.5 9296F9 · 76.3 8F93F8 · 81 898CF4 · 85.8 7F7FEE · 90.5 7672E8 · 95.3 6E66E3 · 100 6B62E0

**Nyamasheke** · Light-medium · Citrus 22, Tea & herbal 33, Fruit 45
- Points: 177.0,63.0 · 240.4,118.4 · 207.9,181.5 · 159.9,162.5 · 118.1,119.8
- Handles: 151.1,77.9 → 210.2,180.2 · cuts at 25.4%, 50.4%
- On white: 0 FBF19E · 4.8 FBEE8B · 9.6 FAE766 · 14.4 F8E65B · 19.3 E6E864 · 24.1 C5E978 · 25.4 BAE97F · 27.7 9DE892 · 30.8 79E4AB · 34 62DFBC · 37.1 5ADBC3 · 40.3 76E2CB · 43.5 A7F0DB · 46.6 C3F4E5 · 49.8 F8FAF9 · 50.4 FAFAFA · 54.1 FFE1DF · 58.7 FFBEBA · 63.3 FFAFAD · 67.8 FF8A91 · 72.4 F86B7F · 77 F5637B · 81.6 F05F78 · 86.2 E85773 · 90.8 DF4E6E · 95.4 D8476A · 100 D64468
- On black: 0 FBF19E · 4.8 FBEE8B · 9.6 FAE766 · 14.4 F8E65B · 19.3 E6E864 · 24.1 C5E978 · 25.4 BAE97F · 27.7 9DE892 · 30.8 79E4AB · 34 62DFBC · 37.1 5ADBC3 · 40.3 76E2CB · 43.5 A7F0DB · 46.6 C3F4E5 · 49.8 F8FAF9 · 50.4 FAFAFA · 54.1 FFE3E1 · 58.7 FFC3BF · 63.3 FFB5B3 · 67.8 FF969B · 72.4 FD7789 · 77 FB7085 · 81.6 F66B82 · 86.2 EE627C · 90.8 E45976 · 95.4 DD5171 · 100 DA4D6F

**Tarrazú Honey** · Light-medium · Fruit 45, Caramel & cocoa 55
- Points: 177.0,77.0 · 258.2,112.6 · 213.4,189.0 · 159.9,162.5 · 122.5,121.2
- Handles: 159.9,86.9 → 217.5,186.7 · cuts at 42.7%
- On white: 0 FFB9B5 · 4 FFB2AF · 7.9 FF9FA0 · 11.9 FF878F · 15.8 FA7283 · 19.8 F6657C · 23.8 F5647C · 27.7 F1617C · 31.7 EB5D7C · 35.6 E3587D · 39.6 D9527D · 42.8 D04D7D · 43.6 CE4C7D · 47.9 C3457D · 52.3 B8407C · 56.6 AE3B7B · 61 A6377A · 65.3 A0347A · 69.6 9D3279 · 74 9C3178 · 78.3 972E76 · 82.7 902971 · 87 88246B · 91.3 811E66 · 95.7 7B1A63 · 100 791861
- On black: 0 FFBEBB · 4 FFB8B5 · 7.9 FFA8A8 · 11.9 FF9399 · 15.8 FF7E8C · 19.8 FC7286 · 23.8 FB7186 · 27.7 F96F87 · 31.7 F46C88 · 35.6 EF688A · 39.6 E8648C · 42.8 E2618E · 43.6 E0608E · 47.9 D85C90 · 52.3 D05892 · 56.6 C95593 · 61 C35294 · 65.3 BE5095 · 69.6 BC4F95 · 74 BA4E94 · 78.3 B54A90 · 82.7 AC448A · 87 A23D83 · 91.3 99377D · 95.7 933278 · 100 903076

**Huehuetenango** · Medium · Fruit 33, Caramel & cocoa 67
- Points: 177.0,86.4 · 249.3,115.5 · 218.9,196.6 · 150.0,176.2 · 127.0,122.7
- Handles: 159.6,96.4 → 217.8,197.3 · cuts at 33%
- On white: 0 FF9598 · 4.2 FE8990 · 8.3 F47281 · 12.5 EA5975 · 16.7 E54E70 · 20.8 E34D70 · 25 DE4A70 · 29.2 D64571 · 33.4 CD4071 · 37.5 C13A71 · 41.7 B63470 · 45.9 AA2E6F · 50 9F286E · 54.2 95236C · 58.4 8E206B · 62.5 891D6A · 66.7 871C6A · 70.9 861C69 · 75 821B67 · 79.2 7D1964 · 83.3 771760 · 87.5 72165D · 91.7 6D145A · 95.8 6A1358 · 100 691357
- On black: 0 FF9FA1 · 4.2 FF9398 · 8.3 F97B89 · 12.5 EF657D · 16.7 EB5B79 · 20.8 E95A79 · 25 E6587A · 29.2 E0557C · 33.4 D9517E · 37.5 D14D7F · 41.7 C84981 · 45.9 BF4582 · 50 B64183 · 54.2 AF3E83 · 58.4 A93C83 · 62.5 A53A83 · 66.7 A43A83 · 70.9 A23982 · 75 9D367F · 79.2 96337A · 83.3 8E2F74 · 87.5 862B6F · 91.7 7F286A · 95.8 7B2567 · 100 792466

**Mogiana Natural** · Medium-dark · Fruit 22, Caramel & cocoa 78
- Points: 177.0,105.1 · 240.4,118.4 · 229.9,211.8 · 137.8,192.8 · 131.5,124.1
- Handles: 159.0,108.3 → 221.5,216.6 · cuts at 25.4%
- On white: 0 F97082 · 4.8 ED6279 · 9.6 D8496B · 14.4 D24167 · 19.2 CF4067 · 24 C93D68 · 25.4 C73B68 · 28.2 C13868 · 32.2 B73368 · 36.2 AB2E68 · 40.2 A02967 · 44.2 942466 · 48.2 8A2064 · 52.2 811C62 · 56.1 7B1961 · 60.1 771760 · 64.1 76175F · 68.1 74175E · 72.1 71165C · 76.1 6D145A · 80.1 691357 · 84 641154 · 88 601051 · 92 5C0E4E · 96 5A0E4D · 100 590D4C
- On black: 0 FE7C8B · 4.8 F26C81 · 9.6 DC5271 · 14.4 D64B6D · 19.2 D44A6E · 24 CF476F · 25.4 CE466F · 28.2 C94470 · 32.2 C14172 · 36.2 B83D73 · 40.2 AE3A74 · 44.2 A53674 · 48.2 9D3374 · 52.2 953174 · 56.1 902F74 · 60.1 8D2E73 · 64.1 8C2E73 · 68.1 8A2D71 · 72.1 852B6E · 76.1 80286A · 80.1 792466 · 84 732161 · 88 6D1E5C · 92 671B59 · 96 641956 · 100 631955

**Gayo Wet-Hulled** · Dark · Caramel & cocoa 22, Roast & spice 78
- Points: 177.0,117.3 · 218.1,125.6 · 235.4,219.4 · 126.8,208.0 · 122.5,121.2
- Handles: 146.6,107.4 → 217.3,229.8 · cuts at 29.4%
- On white: 0 8D1E6D · 5.6 801A65 · 11.1 6C1459 · 16.7 661255 · 22.2 631356 · 27.8 5D1458 · 29.4 5B1559 · 32.1 55165A · 35.9 4B185B · 39.6 41195A · 43.4 361A58 · 47.2 2C1B55 · 50.9 231B50 · 54.7 1B1B4C · 58.5 151B48 · 62.3 121B46 · 66 111B45 · 69.8 111B45 · 73.6 111A44 · 77.4 111A43 · 81.1 111941 · 84.9 111840 · 88.7 11183E · 92.5 10173D · 96.2 10173D · 100 10173C
- On black: 0 AC3E89 · 5.6 9A357D · 11.1 7D2668 · 16.7 752263 · 22.2 732465 · 27.8 6E2668 · 29.4 6C2669 · 32.1 67286C · 35.9 5F2B6F · 39.6 562E71 · 43.4 4C3172 · 47.2 433371 · 50.9 3B356F · 54.7 34376C · 58.5 2E386A · 62.3 2B3868 · 66 2B3868 · 69.8 2B3867 · 73.6 2A3766 · 77.4 2A3664 · 81.1 293561 · 84.9 29345F · 88.7 28335D · 92.5 28325B · 96.2 27315A · 100 273159 · with the edge

## Palette

- **Gayo on black needs the edge.** The dark ramps' deep floor (L 0.32) leaves roast & spice at #2B3868, 1.9:1 against black. A higher floor would lift it; as it is, the edge does the job.
- **White meetings on a white ground** (Geisha, Kiambu, Nyamasheke): where the white touches the shape's outline, the edge disappears into the page for a few pixels, and at row size the shape reads as two pieces. His strips do the same, and I kept it. If it bothers him, the families could meet at their pales, without the white stop, on white grounds only.
- **Tarrazú, Huehuetenango and Mogiana** are all raspberry into wine. That's the data, the same two families. Depth and shape tell them apart, and they do at card size.
