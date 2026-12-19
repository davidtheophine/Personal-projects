# Top sheet: notes (round 5)

The sheet holds the machine and its three circles (Water ml, Coffee g, Milk ml, per cup; each always shows its value and
unit, "Off" at nothing). Files: `index.tsx` (the sheet, the top row, the level views' bar, shots), `ruler.tsx` (the
look), `scale.tsx` (the lines-and-pin arc), `shared.tsx` (levels, the drag, the readout, `OPEN_MACHINE`), `speaks.tsx`
(new: the machine speaking, closed in on its display).

## What changed, and which of his comments it answers

- **Home is the sentence's screen** ("We need to have the sentence in this screen or else how are they brewing?"). The
  views `home` and `sentence` are one (`isHome`): the sheet at the sentence's height (it follows the Fit), the machine at
  `machineFor(sheetH)`, the circles, then the sentence and Brew (drawn by the sentence part). No more 773 Home sheet.
- **The top row** ("more padding at the top… pushed these buttons a bit more down"): on Home the kit `MenuButton` (top
  left, → `menu`) and `LeadPill` (top right: Ready, or "Needs water ›" / "Low on beans ›" / "Descale due ›", opening the
  fix). No gear anywhere. The editors (cups, drink, when) and an open circle have an empty top row (their keys are in
  the bar). Any other view drawn under this sheet (the carousel, a scan result…) gets a kit `BackButton ground="sheet"`
  → `ctx.back()`.
- **The machine speaks, zoomed** ("have the machine speak here as well but make the machine zoom into the screen"):
  while `blockOf` says no, the photo springs (kit Machine's own spring) to `closeIn(sheetH)`: scaled about its display
  until the display fills the sheet from 18 under the top row to 32 over the circles, centred, the photo cut 8 under the
  display (a clip on its box) so the circles keep the plain sheet. The display says, white on its black: the part small
  ("Water tank", "Beans", 15), what it needs big ("Needs water", 40/44), how much is left ("Enough for 1 cup", 17/24).
  The yellow line about the order and Brew-as-the-fix are the sentence part's (`HomeWarning`, `HomeBar`).
- **Descale due**: no zoom; the pill says it and Brew still runs.
- **The circles, open** (approved): kept as they were; the three circles go while a control is open. New: the bar is
  Back | Done (his "should have a back button for these states", taken to the level views too: same job, same part).
  Back puts the level back as it was when the circle opened.
- Round 4's second look, Machine speaks, is gone as a look: its idea is now the blocked state of every look. The sheet
  has one look, `ruler` (id kept: keys.tsx's pick "The sentence" is `fromLook(sheet, "ruler")`).

## Calls (redirect me)
- Each thing is said once, differently: the pill is the state ("Needs water"), the display what the machine needs and
  has ("Needs water / Enough for 1 cup"), the yellow line what it means for the order ("Not enough water for 2 cups"),
  the bar the fix ("Fill the tank" → care-water, "Add beans" → care-beans).
- The circles stay on the closed-in sheet: Home is the machine + its circles + the sentence, blocked or not.
- Home's shots now set `when: null` (Brew, not Schedule); START_ORDER's 6:00pm still shows Schedule on the live route
  unless `&when=now`.

## Exports
`part`, `machineSays` (menu uses it), `LOOKS`, `OPEN_H`, `isHome`, `BackKey` (the bar's round back key), and from
speaks.tsx `closeIn`, `needOf`, `Need`.

## Asks
1. Parts whose views sit under this sheet (coffee carousel, scan results, rate…) now get a sheet `BackButton` top left.
   If a part draws its own, it lands on the same spot; tell me and I'll leave that view's corner empty.
2. Disabled Brew is no longer used on Home (it's the fix), so round 4's ask about disabled ink is moot here.
