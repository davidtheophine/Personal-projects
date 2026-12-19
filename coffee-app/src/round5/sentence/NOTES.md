# The sentence: notes (round 5)

Owns `home`, `sentence`, `cups`, `when`. "Make me 2 cups of Geisha": every white word opens its editor (count → cups,
noun → drink, coffee → coffee, time → when); with no time the sentence ends in the schedule key (the clock).

## What changed, and which of his comments it answers
- **Home draws the sentence** ("We need to have the sentence in this screen or else how are they brewing?"): `home` and
  `sentence` are the same screen (`AtRest`): the sentence in the Fit, then `HomeBar`: Brew (Schedule with a time), which
  brews (`ctx.brew`). The sheet part no longer draws a Home bar.
- **Blocked**: `HomeWarning` puts the reason about the order in yellow (kit `Warning`) first in the Fit, under the
  sheet ("Not enough water for 2 cups"); the sentence's room shrinks by `WARN_H` (36) so the sheet keeps its room; and
  `HomeBar` becomes the fix ("Fill the tank" → care-water). The machine speaking is the sheet's (sheet/speaks.tsx).
- **"of -> with"**: `TheWords` says `ofWord(order.drink)`: "1 latte with Geisha", "2 cups of Geisha".
- **Back on the wheel editors** ("Should have a back button for these states"): `EditBar` = a round kit `Key` with the
  kit `ChevronLeft` left of Done. Cups (and the drink) apply live, so Back puts the value back as it was when the editor
  opened; When keeps a draft, so Back just leaves. Done and Back both `ctx.back()` (to Home, or wherever it was opened).
- The schedule key keeps to the last word (`keepTogether`, `data-whole` so the fit sizes down rather than overflow): it
  never sits on a line of its own ("1 latte with / Geisha ⏰", not "… Geisha / ⏰").
- `TheWords` takes `room` (the Home ideas give it less when cards or a warning share the block).

## Calls
- Home's bar is the regular bar (word 16), the same as every other bar, not round 4's tall Home Brew.
- The in-line looks are kept (not voted down); they got the Back key too.

## Exports
`part`, `EditBar` (drink uses it); lib: `TheWords`, `Fitted`, `Words`, `Roll`, `Barrel`, `ScheduleKey`, `Clock`,
`brewWord`, `ROOM`, `NOW_MIN`, … plus new `HomeBar`, `HomeWarning`, `WARN_H`.

## Asks
- None.
