# Taste (`taste`), round 5: the taste check, and tuning a coffee by taste

Views: `rate` → `rated` (after a brew), `taste` (from a coffee's page) and `taste-guide` (from the menu's foot, and
from Tune's "What it means"). `rate`, `taste` and `taste-guide` draw the whole phone (`noSheet`, all black, so no
`paleTop`). `rated` is a key screen (keys.tsx, "Recalibrated"); its three ideas live in `ideas/taste`. No view's bar
has the alarm: the main action takes the width.

## What changed in round 5

- **One look: Pull the shape.** His votes on Tune: "Pull the shape" yes, "Five rows" and "Say it" no. The Rows and
  reasons look is gone (its five-row tune, its left-hand arc, its rated table), and so are the shape look's rated
  ("Said on the machine", voted no) and its machine display. `Rated` now draws the pick, Before and after.
- **Tune's mark, bigger and lower.** His comment on taste-0, "make this bigger and lower to the center of the screen so
  that its interactive and easy to use": the mark is full width (402 × 400 from 160, R 154, up from 114), its axes'
  origin at y ≈ 374 (was ≈ 254), the middle of the room between the title and the words. Easier to use:
  - the points are 9 px (11 held), up from 6.5;
  - a press within 36 px of a point takes it, anywhere on the mark (the svg finds the nearest point), and the drag
    is relative, so the point never jumps to the finger;
  - the side axes' names (Bitterness, Aroma) sit over their ends, set to the page's 16 margins, since beside the
    ends they'd run off a mark this big.
- **The words never reach the mark.** The statement keeps to three lines at 40: past three nudges it says the first
  two and how many more ("Pink Bourbon, brighter, sweeter and three more"). The axis labels and the settings line
  still say each one.
- **The top row.** The kit `BackButton` at R5.top (62) on Tune and the guide. Tune's "What it means" key is 40 tall at
  the top right, on the same row. No settings gear anywhere.
- **Titles.** Each page has a kit `PageTitle` (26/32 at 118): "How was it?" (rate, with "Your 2 cups of Geisha" at 17/24
  under it), "Tune the taste", and "What the taste means" (the guide, his menu's name for it). The guide's content
  starts at 166 and scrolls if it must. Its intro is down to one line ("The further out a point, the more of it"), so
  it fits on the phone.
- **"with" / "of".** Rate says the order through `data.ts whatWords` ("Your 1 latte with Geisha"), not its own "of".
- The model's `changeOf(ctx, r)` moved to `model.ts`. `Rate.tsx` re-exports it, so nothing that imports it breaks.

## His rating control (unchanged)

`Arc.tsx`: the vertical arc on the right edge, the still white pin, the scale turning under it, the words on the
curve, held zoom with the pointer. The pin is at 476 (was 468), so the arc's top clears the title's detail line.

## Settings from taste (unchanged)

`model.ts settingsOf`:

- brighter: +2° and finer;
- more bitter: +1° and finer;
- fuller: −2° and coarser;
- sweeter or more fragrant: +10 s bloom.

These are per full nudge, and a nudge moves the measure ±0.3. A sour cup goes finer and +1° (+2° past 0.7); a bitter
one goes coarser and cooler.

## Calls

- Tune keeps a title even though its 40 statement leads at the foot. That's the rule for pages with no sheet, and the
  title says what the page is for. The mark is still the biggest thing on the page.
- "What it means" stays on Tune as well as in the menu: the guide explains exactly what you're pulling.
- Shot and frame ids are unchanged. The held-arc frames now carry the light status bar.

## Asks

- **words** (coffee-info): its back key and a settings gear still sit inside the status bar at top 12. The coffee page
  should take the kit's top row (BackButton at R5.top) and drop the gear. Its "Brews at…" line also ignores
  `ctx.tune` after a Save: `settingsOf(c, ctx.tune[c.id])` from `taste/model` has the right numbers.
