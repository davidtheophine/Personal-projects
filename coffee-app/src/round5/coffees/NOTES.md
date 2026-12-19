# Coffees (`coffees`): the carousel, the library, a new bag (round 5)

Views: `coffee` (the carousel under the sentence), `library`, `scan`, `scan-reading`, `scan-found`. `noSheet`: the
library and the three scan views. Files: `carousel.tsx`, `library.tsx`, `scan.tsx` (the camera sheet), `cards.tsx`,
`page.tsx` (`PageTop`: the kit BackButton; `CloseKey`: the same glass with an ×; the words part uses `PageTop`),
`track.ts` (the swipe).

One look now, his picks (**In focus**). Specimens and Rows (library and scanner) are deleted, code and CSS: he voted
"the coffees, Library and A coffee" and "the whole scan row" in their first look.

## What changed, and which comment it answers

- **The library is the home of your coffees** (his "how do I get to the screen with the coffees and how do I add a
  coffee without having to open the scheduler thing"). The menu's Coffees row opens it; its one main action is
  **Scan a new bag**, which opens the camera over it. Adding a bag ends back here with the bag among Your coffees
  (shot `added-library`).
- **"Header size across pages need to be made smaller"**: "Your coffees" is the kit's `PageTitle` (26/32), at its
  place (118), inside the scroll so it scrolls away under the top row with the cards.
- **"On all screens… more padding at the top"**: the back key is the kit's `BackButton` at R5.top (62). **No settings
  gear** on the library, the coffee's page or the camera (Settings is in the menu).
- **"no glass on these cards. Reserve glass for buttons"**: coffee cards stay `data-part="card"` with no `data-glass`,
  so the skins draw them flat (white 14 %, light-mode when picked).
- **"keep glass here but remvoe glass from the other frames"**: the carousel's **Scan a bag** card carries
  `data-glass` (`Card`'s new `glass` prop; `ScanCard` sets it). Checked in Smoked and Lit glass.
- **"this should be on a sheet"**: scan, scan-reading and scan-found are one iOS page sheet over the page that opened
  it (below).
- **Found it** keeps In focus (the Contour builds where the bag was; name 40, where it's from, the recipe it set). Its
  bar borrows round 4's "Straight into the sentence" as the second action: **Brew it** (Key) | **Add to my coffees**.

## The camera sheet (`scan.tsx`, `SHEET`)

- **Behind**: the page that opened it, drawn from the real part, inert: the library, or (opened from the carousel's
  Scan a bag card, which sets `order.viewing = END.scan`) the top sheet with the carousel under it. Set back: scale
  0.93 from its top centre, its top at 56, corners 30, a flat black at 45 % over it (no gradient), a hairline on its rim
  so a black page still shows its edge. Its Fit reports nothing (a no-op `FitContext`), so it can't move the sheet.
  Tapping its edge (the top 68) closes the sheet, as the settings sheet over the app does.
- **The sheet**: top 68, corners 40 at the top, black, a 0.5 hairline along its top; a grabber (36 × 5, white 24 %) at 6;
  the close key (kit `avatar` glass on black, an ×) at its top left, 14 in (phone y 82). On Found it the key is the
  kit's chevron, **Back to the camera**.
- **The camera** is the sheet's top part, in the top sheet's shape (corners 40, `#141414`), its foot following the
  words under it (`ctx.sheetH`, the kit's Fit), so the sentence and the bar sit under it on black as on every screen.
- **Live**: the page behind springs back and dims (0.3 s) as the sheet rises from the foot on the kit's spring; the
  three views are one mounted component, so moving between them doesn't replay the rise. Frozen frames show it landed.
- **Closing pops the sheet's own steps** off the back trail (it counts them), so the page behind's back key still
  goes where it did. Add to my coffees closes onto the page behind (the carousel then focuses Kiambu AA); Brew it goes
  to the sentence with Kiambu AA, now (`when: null`: a bag just scanned is one to taste now).

## Shots (ids for keeps; new ones new)

Carousel: `coffee-geisha`, `coffee-pink`, `coffee-gayo`, `coffee-scan`, `coffee-library`. Library: `library`,
`library-long`. A new bag: `scan` (over the library), **`scan-over-carousel`** (new), `scan-reading`, `scan-found`,
**`added-library`** (new), `used-sentence` (now Brew it's: no time), `used-carousel`. The `looks` fields are gone (one look).

## Calls I made (redirect me)

- Found it's main action is **Add to my coffees** (the library is where you add), Brew it the Key beside it.
- Closing the sheet has no exit animation: the view changes and it's gone (the rise is live, the fall isn't).
- No Scan-a-bag tile in the library's grid: the bar is the one way to add, so the action isn't said twice.
- The coffee in your order is the library's light-mode card (as before), not a "new" mark on a bag just added.

## Asks

- **The sheet's way out**: a `back trail` peek (or `from`) on `R5Ctx` would let the camera know what's behind it
  without the `viewing` signal, and close without counting its steps.
- **An exit animation** for sheets wants R5App to keep a leaving view drawn for its spring (as MenuStage does).
- The settings part's sheet over the app sits at top 52, under the round-5 status bar (62): its grabber is under the
  9:41. Mine is at 68; worth matching.
