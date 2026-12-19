# Coffee · Contour

The coffee as stepped rings of what it tastes of, deepening to its roast at the core, like a contour map.

## The encoding

- **Shape = taste.** One closed outline through five points, one per measure, clockwise from acidity at the top
  (acidity −90°, aroma −18°, sweetness 54°, body 126°, bitterness 198°). A point's distance from the centre is
  R × (0.34 + 0.66 × the measure), so a low measure dents the outline and a high one pushes it out.
- **The core's place = where it leans.** The pivot moves from the outline's centre of mass up for bright, down for
  rich, right for wild, left for clean (`coffee.axes`), 30–84 % of the way to the edge. The rings bunch toward it.
- **The steps = its one gradient.** The outline is copied N times, scaled about the pivot from 100 % down to the
  core. Ring i is a flat fill of `coffeeTone(coffee, i / (N − 1), dark)`: the rim the gradient's lightest end, the
  core its deepest. Its families take rings in proportion to their weights, neighbours step straight into each other
  and far-apart ones through a white ring, as `coffeeStops` lays them. No colour is mixed here.
- **Depth = roast.** `roastDepth` sets where the whole gradient sits, so a light roast stays luminous to its core and
  a dark one goes deep from the rim. The shape doesn't change with the roast.
- **Words (hero only).** Each outer family's first note runs along the middle of its band, glyph by glyph, all on one
  line out from the pivot where the rim runs most nearly level. The core family's note sits flat across the summit,
  the way a map names a peak. Ink is #111113 or white, whichever reads best along the whole word.

Every coffee is drawn the same way, on white and on black: no rims, edges or inks for any one of them.

## The Figma component

`Coffee / Contour`, one component set with **Size = Hero (354 × 260) · Card (171 × 128) · Row (48 × 48)**; light and
dark come from the variable modes, not from variants.

| Size | Rings | Core | Words |
| --- | --- | --- | --- |
| Hero | 12 | 26 % | the notes |
| Card | 9 | 20 % | none |
| Row | 5 | 30 % | none |

Layers in each variant: `outline` (hidden master path), `rings` (`ring/01` rim … `ring/12` core, the core on top),
`words` (hero). Every coffee is an instance with its own path and fills; nothing in it is an image.

## Drawing a new coffee

1. **The outline.** In the 354 × 260 frame, put the five points at the angles above, radius R × (0.34 + 0.66 ×
   measure), with R = 130 (half the short side) and x stretched × 1.1 (landscape boxes only). Every point's two handles
   are mirrored, parallel to the line between its two neighbouring points, each 0.2 × that line's length. If it
   overflows 94 % of the frame, scale it down to fit, then centre its bounding box.
2. **The pivot.** From the outline's centre of mass, move toward (2 × (wild − 0.5), −2 × (bright − 0.5)), normalised,
   by m × 0.84 of the distance to the outline in that direction, where m = 0.3 + 0.7 × min(1, the length of that
   vector). If any ray from the pivot would cross the outline twice, step 0.84 down by 0.04 until none does.
3. **The rings.** Duplicate the outline N times. Copy k gets the size s = 1 − (1 − core) × k / (N − 1) and sits at
   pivot + (the outline's position − pivot) × s (Figma's scale handles pivot on the box, so place it by numbers).
4. **The fills.** A variable collection per coffee, modes Light and Dark, with `hero/01–12`, `card/01–09` and
   `row/01–05`: each is `coffeeTone(coffee, (k − 1) / (N − 1), dark)`. Bind each ring's solid fill. The system frame's
   chips show the twelve for Geisha.
5. **The words** (hero). Inter Regular 11, tracking 1 %. A text layer per glyph, turned to the ring, centred on the
   band's middle on the chosen line; the summit word a plain text layer on the widest level line across the core
   family's band.

### Cut paper (`contour-paper`)

The same rings, each with two drop shadows in black: x 0, y 1, blur 2 at 20 % and x 0, y 3, blur 8 at 7 % (on black
55 % and 35 %). No words.

### Orbs (`contour-orbs`)

An ellipse per family, strongest at the back. The largest has radius 0.35 × the short side (× 1.06 landscape) and
sits 0.12 × R × m against the lean; each other has radius R × √(its weight ÷ the strongest's) × 0.78 and sits
(R − r)(0.55 + 0.25 i) × m along the lean, the third turned 43° off it. Fill: radial, three stops, its own stretch of
the coffee's gradient: 0 and 55 % at `coffeeTone` three quarters into its family's share, 100 % at a tenth into it (on
black, half way, so no edge is lighter than its middle). Layer blur: 18 % of the radius at the back, 7 % on top
(× 0.6 on black). Figma's blur is twice SVG's standard deviation; these are Figma's.

### Motion (`motion`)

When the scan finds the coffee, the rings open out of the core, core first: each from size 0 to its own about the
pivot (with its position), opacity 0 → 1 over its first 30 %, 520 ms, 60 ms apart, ease out (0.2, 0.8, 0.2, 1).
It holds 1.9 s, fades in 320 ms and the next coffee opens. With reduced motion the rings fade in together.

## The shared palette

It works: as flat steps the gradients stay clean on white and on black, and nothing greys. Two small things would help
stepped forms:

- **Export the band layout** `coffeeStops` already uses (each family's share, in gradient order), e.g.
  `coffeeShares(coffee, dark)`. Contour re-derives it in `sharesOf` (stack.ts) by sorting the families on
  `tone(family, roastDepth, dark)` lightness, only to know which rings carry which note.
- **Export the white passages' positions** (`coffeeSeams(coffee)`), so a stepped form can choose to land one hairline
  white ring on a seam instead of a full step. Kiambu and Nyamasheke get a full-width white ring at hero size; it reads
  as a clean seam, but a thinner one would echo his strips more closely.

## Words on the mark (round 3): `Mark`'s `words`

`<Mark … words="along" | "map" | "print" | "key" | "touch" | "none" focus? onFocus? />`. Default `along`, which is
round 2's code path untouched (every round-2 frame is pixel-identical). The others draw only at hero size; card and
row are always wordless. Code: `flat.ts` (placement, inks), `Words.tsx` (map, key, lift), `Print.tsx` (printed).

- **Placement (map, print, touch).** Every note is set, not just each family's first (Huehuetenango's Brown sugar,
  Gayo's Clove, Mogiana's Dark chocolate were dropped before): a family's notes stack in its band. All blocks are
  level and centred on one axis through the summit, tilted at most 32° from upright, each band's block on whichever
  side of the summit it fits best. The search runs on a 2 px field of ring scales: the core's block where it fits
  the core band nearest the pivot, then each band's along the axis; a two-word note may break onto two lines where a
  band is tight ("White / peach"). Never on a white seam ring, never touching another block or within 2 px of the rim.
- **map**: Inter Medium 14 (up to 16 on a bigger mark), leading 1.25. Ink is the family's own ramp (`tone`): deepened
  on a pale band, paled on a deep one, the gentlest step that reads 4.5:1, else its strongest at 3:1, judged over
  four fifths of the word (no spot below the bar less 0.7). Lemon has no dark end, mid-tone raspberry no in-hue ink
  that reads, so those take the coffee's own deepest tone, then #111113. Steps run on under the letters: parting
  them read as a smudge when feathered and as a chip when crisp.
- **print**: Inter Medium 18 (to 20.5), tracking −0.5 %. Each word is the rings a step lighter or deeper: Plus
  lighter with grey `a` on a deep ring, Plus darker with grey `1 − a` on a pale one, `a` the least (0.3–0.72) that
  gives 3.2:1, the direction the one that keeps the ring's hue. The browser has no Plus darker, so it's two
  Difference layers (white, the rim inset 2–4 px, crisp edges) either side of a Plus lighter word. Words on lemon are
  solid in the coffee's deepest tone (lemon less any grey is olive). In Figma: the text layer's blend mode Plus
  lighter or Plus darker, fill the grey; no extra layers.
- **key**: no words on the rings. Below them (14 px down), a row per key entry: the family's rings as a strip, 5 px
  a step, 12 tall, then its notes in Inter Regular 13 (#111113 or white), 7 px after the strip, 18 between entries,
  rim to core. The rings give up one row of height (22) for every coffee, so size still means taste.
- **touch**: the strongest note's band is lifted at rest. Pointer down/drag lifts the band under it: a copy of its
  outer ring under it with the cut-paper shadows (y 1 blur 2, y 4 blur 8 ×1.6, black, the PAPER alphas) and a
  1.25 px stroke on its edge in the ink that reads there (white or #111113 on the rim), at 90 %, both fading in
  180 ms (0.2, 0.8, 0.2, 1). Its notes appear as in map. `focus`/`onFocus` let a page drive it.
