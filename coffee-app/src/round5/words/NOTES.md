# A coffee (`words`): its page (round 5)

`coffee-info`, a page over the whole phone (`noSheet`). The coffee shown is `order.viewing ?? order.coffee`. Files:
`Drawing.tsx` (the technical drawing, the key's entries, the taste sentence), `index.tsx` (the page), `Frames.tsx` (the
nine coffees drawn, frame `nine-key`).

## What changed

- **One look, his pick (Key).** "Drawing sheet" is deleted: its look, its title block, its leaders and centre lines
  in `Drawing.tsx`, and its CSS. `DrawingStyle` is now just `"key"` (kept as a type so callers still compile).
- **"Header size across pages need to be made smaller"**: the coffee's name is the page's title, the kit's
  `PageTitle` (26/32 at 118), with the roaster and origin under it (17/24 at 56 %). The drawing and its key are
  centred in the room between; over the bar, how it's processed and roasted, what it brews at, and its taste in white.
- **"more padding at the top…"**: the back key is the kit's `BackButton` at R5.top; **no settings gear**.
- Shots now come from the library (`from: "library"`), the home of your coffees; their ids are unchanged.

## Calls (redirect me)

- The name moved from the foot (40) to the title (26). The page now reads name → shape → what to do with it, and
  the words over the bar are about brewing it, next to Brew this and Tune the taste.
- Every name fits on one line, whole, at 26 (Huehuetenango's roaster line is the longest: it fits in 370).

## Asks

- **A tuned taste helper** (`tunedCoffee(coffee, tune)` in data.ts) would let this page draw the shape as you've
  tuned it, as the taste view does.
