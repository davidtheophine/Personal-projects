# A coffee (`words`): its page, and the notes on Contour

The `coffee-info` page and five ways to set a coffee's notes on its Contour (the Mark's `words`, src/coffee/contour/,
its NOTES.md has the numbers). Every look shares one page; only the words on the mark change, plus the notes line in
Touch.

## The page

Black, over the whole phone (z 5). A column from 64 to 771, shared out with `space-between` so no band of black is
left dead: the mark (370 × 324; 356 with Key), the words, the taste, then the bar.

- Back: the kit's `Key`, 44 round, at (16, 12), a 24 chevron at 1.5 stroke. It goes back to the coffees.
- Name: Inter Medium 40, leading 1.15, white, balanced wrap (Pink Bourbon Thermal Shock takes two lines).
- Then three lines in Inter Regular 17/24, white at 56 %, never wrapping: roaster · region, country; process and
  roast; "Brews at 94° · 45 s · Medium-fine".
- Taste (the room for the axes): five rows, gap 10, Inter Regular 15/20: the measure at 56 %, a 2 px track
  (white 14 %) filled in white to its value, the plain end word in white. A static stand-in for the interactive axes.
- Bar: "Brew this" sets the coffee and goes to the sentence; the alarm opens When.

Figma: a 402 × 874 frame, auto layout vertical, space between, padding 64 / 16 / 103; the mark an instance of
`Coffee / Contour` (Size = Hero) at 370 × 324; the taste a vertical auto layout of five rows (96 · fill · 72, gap 12).

## The looks

| Look | Idea | Figma recipe |
| --- | --- | --- |
| As drawn (`along`) | Round 2's: each family's first note along its band, Inter Regular 11, #111113 or white | A text layer per glyph, turned to the ring |
| Map labels (`map`) | Every note level, on one axis through the summit, in its own family's tone: deep on a pale band, pale on a deep one; lemon and mid raspberry fall back to the coffee's deepest, then #111113 | Text layers, Inter Medium 14 (16 on the page), centre aligned on one vertical guide, fill a colour variable from the family's ramp |
| Printed (`print`) | The notes larger, printed into the rings: each letter the ring under it a step lighter (Plus lighter) or deeper (Plus darker) | Text layers Inter Medium 18 (20.5 on the page), blend Plus lighter / Plus darker, fill grey #4D4D4D–#B8B8B8 per word; on lemon, Normal in the coffee's deepest tone |
| Key (`key`) | The rings left bare; a key under them, each family's rings unrolled into a stepped strip beside its notes. Tap an entry to lift its band | Horizontal auto layout, gap 18; each entry a strip (rectangles 5 × 12, fills `hero/NN`) + text Inter Regular 13 |
| Touch (`touch`) | One at a time: drag across the rings and the band under the finger lifts (cut-paper shadow) and gets a hairline edge, and names itself; the notes line under the name picks too (the picked one white) | Variant per band: its outer ring with two drop shadows and a 1.25 inside-centre stroke; Smart animate 180 ms ease out |

All are checked on the nine coffees on white and black (frames `nine-<look>`) and with the long notes. Nothing clips,
collides or turns; words never sit on a white seam.

## What I'd pick

Map labels: the calmest, every note legible and named where it lies, all of them (no dropped second notes), in the
coffee's own colours, and the same placement carries Touch. Printed is the most striking on medium and dark roasts but
needs the lemon exception.

## Asks

- None needed outside my folders. The page's taste block is a stand-in for the axes screen; whoever builds that can
  replace `Taste` in index.tsx.
- The back key wants its own `data-part` (the kit's Key sets `data-part="key"`), so click scripts select it by
  `[aria-label="Back to the coffees"]`.
