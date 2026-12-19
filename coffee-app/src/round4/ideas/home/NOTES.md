# Home: Your usual

One idea for the home key screen (`view=home`, row r4-home): `yourUsual`.

## `yourUsual`: "Your usual"

**What it is.** Home is the sentence, already written for you. It opens on what you usually make at this hour
(the app's clock is 3:40pm, `CLOCK`): "Make me **2 cups** of **Hambela Natural**", and under it "Your usual around
this time". Your last orders sit above it on his wheel (the drum from `drink/drum`). The past recedes up toward the
sheet, and only the nearest one is readable, with when you had it and how it was ("Today at 7:00am, just right").
Roll one down into the sentence and Brew makes it again. Brew stays the one action.

The white words still open their editors. A tap on the count goes to cups, on the drink to drink, and on the coffee
to coffee. A tap anywhere else in the sentence (or Enter) opens the full sentence view. The sheet is the app's own,
drawn as it is on the sentence view, so the circles show this order's levels and open the rulers, and the gear
opens Settings.

**Honest in the blocked states**
- **Needs water** (`home-water`): Brew is off and says why, from `blockOf` ("Add water for 2 cups"). The pill on the
  sheet opens the fix. Rolling to an order the machine *can* make (the 1-cup espresso) turns Brew back on. Rolling
  to 4 cups of Gayo says "Add water for 4 cups".
- **Descale due** (`home-descale`): Brew runs. The care is mentioned only as the "Descale due ›" pill on the sheet,
  which goes to the care fix.

**What it's for.** Most mornings and afternoons you make the same thing. Home should already say it, so the
common case is one tap. Repeating a recent order is one roll, with no list or history screen to visit.

**Calls**
- The usual is computed, not hard-coded. It's the order you've made most within ±90 min of now (the latest wins a
  tie). The four recent brews mirror Your brews. The three earlier afternoons (Hambela drip 2 cups, last Tue, Thu
  and Fri) are my data, added so the usual exists. It's 2 cups on purpose, so `home-water` stays truthfully blocked.
- The wheel shows the past only. Nothing sits below the sentence, so Brew keeps its space, and one neighbour is
  visible at a time.
- Each row is a two-line sentence plus its when-line. "1 espresso of Pink Bourbon" doesn't fit on one line at 40.
- No schedule key on Home. Scheduling lives in the sentence view, one tap away.
- The usual is applied once per visit to the phone. Coming back from a ruler or the coffee picker keeps your edits
  rather than resetting to the usual.
- A fast flick can move two rows (the drum projects velocity), as his wheels do.

## Asks
1. **Export the brews.** `RECENT` and `ROUTINES` from `brewing/Brews.tsx` are module-private, so I mirror them
   here. Exporting them would keep Home and Your brews in step.
2. **The care pill on the sentence view.** `LeadPill` could take the care rule (`careOf` when not blocked), or the
   sheet could show the care pill on the sentence view itself. Then I wouldn't add it in `UsualSheet`.
