# A coffee (`words`): its page

`coffee-info`, a page over the whole phone (`noSheet`). The coffee shown is `order.viewing ?? order.coffee`. Files:
`Drawing.tsx` (the technical drawing, the key's entries, the taste sentence), `index.tsx` (the page in its looks),
`Frames.tsx` (the nine coffees drawn, a frame per look, in the Coffees row).

## The drawing

Contour's encoding, drawn as a technical drawing (src/coffee/contour/NOTES.md, "The encoding"): every coffee is drawn
about the same centre at the same R (no fit-to-box, no x stretch), so the five axes sit where the outline was built
and a measure's point lies at R × (0.34 + 0.66 × measure) on its axis. No words on the rings, no grid.

## The looks

| Look | The axes | The page |
| --- | --- | --- |
| Key (`key`), first: his pick, his notes done | Hairlines (white 34 %, 0.75) from under the rings out past them, a 6 px tick across each where a measure of 1 would reach, the name past it, level, Inter Regular 13 at 56 %. R 118 | The key under the drawing: a **same-size square** (12, corners 2) per colour, rim to core, its family (15/20 white) and its notes (56 %). The drawing and key centred in the room the words leave; the words anchored 28 over the bar: name 40, three lines 17/24 at 56 % (roaster · origin; process, roast; "Brews at …"), then the taste in a sentence, white ("Fragrant, bright and sweet; mild and light‑bodied.") |
| Drawing sheet (`sheet`) | Centre lines (long dash, dot: 10 3 1.5 3) through the rings, black 34 % over them, to a centre mark; each measure's point marked (a 2.25 dot, black, white rim); a leader from it out along its axis, then level to the edge, its name over the landing (13, 56 %) and its plain word under (15, white). R 106 | A drawing's title block, ruled in 0.5 hairlines (white 24 %): Roaster, From, Process, Recipe, then "Tastes of" with the key's squares, notes white, families 38 % |

Both: **Brew this** (full width beside **Tune the taste**, no alarm) sets the coffee, clears `viewing`, goes to the
sentence; a coffee you'd had but don't have is added to your coffees first. **Tune the taste** → `go("taste")` with
`viewing` still set. Back → `ctx.back()`. Settings top right.

**Figma.** The drawing: a frame 402 wide; five lines from the centre at −90°, −18°, 54°, 126°, 198° (Key: below the
rings, stroke white 34 %, 0.75; Sheet: a second copy above the rings masked by the outline, black 34 %, dash 10 3 1.5
3); text layers Inter Regular 13 / 15. The key: horizontal auto layout per entry, a 12 × 12 rectangle (radius 2) filled
with the family's `hero/NN` variable at its band's middle, gap 10.

## Calls I made (redirect me)

- The key's colours are each family's colour at the middle of its share of the coffee's gradient (`coffeeTone`), so a
  square matches its band. No roast swatch: the roast is depth, not a colour of its own, and it's in the words.
- "The taste" is one sentence from the five measures (≥ 0.6 high, ≤ 0.36 low), not five bars beside the axes.
- The drawing spans the phone's width so its side names fit; that holds R at 118 (Key) and 106 (Sheet).

## Asks

- **A tuned taste helper** (`tunedCoffee(coffee, tune)` in data.ts) would let this page draw the shape as you've
  tuned it, the same way the taste view does.
- The settings button on black under Lit glass shows no gear (see coffees' NOTES).
