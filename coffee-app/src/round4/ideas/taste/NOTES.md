# Taste ideas (round 5)

Two key screens for the taste part: `sayIt` (key **tune**, view `taste`) and `beforeAfter` (key **rated**, view
`rated`). Both are `noSheet` Bottoms, so each draws its whole page. They share `Mark.tsx`, the coffee's Contour drawn
about a fixed axis origin so that when one measure changes, only its own side moves.

## Say it (tune)

You tune a coffee by saying it. The pale top sheet holds the coffee (its mark, with "as roasted" as a dashed outline
once it's tuned, and the machine's numbers along its foot). Under the sheet, his sentence at 40 reads "Make it a touch
brighter and more fragrant". Each white phrase is a button that opens his wheel for that measure. The wheel runs from
much more, through as roasted, to much less, with the words from both ends of the scale ("much brighter … as roasted …
much rounder"). The round + key at the end of the sentence opens a wheel of the things not yet said. As you turn a
wheel, the mark and the numbers follow (93° → 94°, with the old value dim and the new one in black). Save is the main
action. As roasted, the Key to its left, clears every change. Back, in the lead pill, throws the draft away.

What makes it different from the others: "Pull the shape" has you drag the mark on a black page, and "Five rows" is
a table of rows. Here the screen is a sentence you can edit, set under the coffee.

### Calls
- The sheet holds the coffee, not the machine photo: the mark is what changes. The settings line sits on the sheet's
  foot and changes quietly: dim old value → new value in black, figures in tabular numbers.
- One centred wheel for each phrase, seven stops: much / plain / a touch on each side, and as roasted in the middle.
  The amounts are 1, 0.65 and 0.3, and the thresholds match the shared `nudgeWord`. I didn't use a two-column wheel
  (amount | word): it needed a blank "plain" row and ran wider than the screen.
- The + opens a wheel of the unsaid words, both ends of each measure ("brighter", "rounder", "sweeter"…). It starts on
  the first one, Cancel puts the sentence back as it was, and once all five measures are said the + goes away.
- With nothing said, it reads "Keep it as roasted", and "as roasted" opens the same + wheel.
- "and" before the last phrase. A phrase never breaks inside, the + stays on the last phrase's line, and an "and" that
  would sit alone on a line joins the phrase before it.
- The change stays a draft until Save (`setTune` writes 0 for any measure you took out). Save goes back to where you
  came from.
- The axis being said is shown on the mark only while its wheel is open (a hairline out to 1, with its name).
- The mark is centred on the coffee as roasted, so tuning moves one side and never slides the whole mark.

## Before and after (rated)

After a rating, the page shows two cups on one mark. The cup you got is a dashed outline. The cup you'll get next
time is filled in over it, in the coffee's rings. One line says what changes ("Less bitter next time" / "A touch less
sour next time"), with the settings change below it at 17/24 ("2° cooler and a coarser grind"). A key under the mark
names the outline and the fill (This cup / Next time). Live, the rings start as the outline and spring into next
time's shape after 0.45 s. When the rating is Perfect, there is one shape ("This cup, and the next") and the line
reads "Just right, nothing changes", with "Your next Geisha brews the same: 94°, 45 s, Medium-fine". Done goes home.

What makes it different from the others: "Said on the machine" and "Settings and reasons" show the change as settings.
This one shows it as taste: the shape you got next to the shape you'll get.

### Calls
- The model: the cup you got is the tune you asked for, pushed by the rating (sour pushes acidity up by |r| × 1.2 and
  sweetness down by half that; bitter does the same to bitterness). Next time is the tune you asked for, because the
  new settings undo the push. If the settings can't move any further, the page shows one shape and says "As far as it
  goes, Ondo keeps it".
- The axis the rating is about (acidity or bitterness) is the only one named on the mark.
- The swatches in the key are the same size: a dashed square for the outline and the coffee's rim colour
  (`coffeeTone(c, .12, true)`) for the fill.
- The mark is fitted (as tall as what it draws) and centred across the page together with the axis name. If the name
  beside the axis's end would leave less than 16 px at a side, the name goes above the end.
- No settings button on this page. Done is the only action, as in the pick.

## Asks (other folders)
- **Live route:** `/r4/phone` has no `rating=` or `tune=` param, so the live rated page always opens as Perfect, and
  Say it always opens untuned. A `rating=` (and a `tune=<m>:<x>,…`) param would let the click routes show every
  state.
- **Shared `settingsLine` ignores the tune** (taste/model or sheet). After a Save, the coffee page still shows the
  old numbers. `settingsOf(c, t, rating)` has the right ones.
- **A frames hook for key ideas:** the canvas can't show an open wheel or a mid-morph frame. An optional
  `frames?: { name, props }[]` on `IdeaImpl` would let the open wheel go on the board.
- **For everyone:** in motion 11, a spring with a `delay` on a path's `d` draws `MNaN…` until it starts. Hold the
  start with your own timer instead (Mark.tsx does).
- **Data:** on the coffee page, Gayo's roaster reads "Kite Hill Coffee". This probably needs checking in David's
  data; I didn't touch it.

## Checked
`npx tsc -p tsconfig.app.json --noEmit` and `npx vite build` pass. Both boards were shot (`r4-coffees`, `r4-taste`).
Live click-throughs in Smoked glass: every Say it button (open a phrase, turn it, Done, +, Cancel, As roasted, Save
→ coffee page), Pink Bourbon with all five measures said, and rate → Tell Ondo → Before and after (morph frame
checked, no console errors) → Done → home. Both ideas were also checked once in Lit glass.
