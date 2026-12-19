# Found it: an idea beside the picks ("In focus", "Specimens")

What the screen is for: the bag was read, so confirm it's right and get to brewing (row `r4-scan`, shot
`scan-found`, "Kiambu AA, its recipe set").

## Straight into the sentence (`into-sentence`)

**Idea.** What the scanner found has no page of its own. The camera gives way to the top sheet:
- the machine, its display showing the new coffee (name and roaster, its Contour building ring by ring out of the
  core, then "94° · 45 s" over "Medium-fine");
- the three circles at its amounts per cup (15 g at its 1:16.5 is his 250 ml).

The sentence already says "Make me 2 cups of Kiambu AA". What it read sits under it ("Read off the bag: washed, light
roast" / "Set to 94° · 45 s · Medium-fine"). The bar is **Not this one** (a kit Key, back to the camera) | **Brew**.
Coming from the picks, you skip a page and a tap: the found screen *is* the sentence you were going to.

**Live.**
- As the screen shows (a layout effect, so even the first painted frame has Kiambu's colours on Brew's stroke), the
  coffee joins your coffees (`addCoffee`) and goes into the order.
- The sentence's words work at once: the count and the noun open their wheels, Kiambu AA opens the carousel (it's in
  it now), the clock key schedules it. The circles open their rulers; the settings button opens Settings.
- Brew starts brewing Kiambu AA. Not this one puts the order's coffee and time back and opens the camera.
- Live only, the camera's dark (`#141414`, the sheet's shape) fades off the sheet in 320 ms as it lands. Frozen
  frames show the sheet as it lands.

**Figma.** His sentence frame (the sheet at the Fit's height, his machine and circles; Inter Medium 40, the clock
key). Under it, after a 14 gap, two lines of Inter Regular 17/24: the first at white 38 %, the recipe at 72 %. The bar:
the kit Key "Not this one" then the primary "Brew". The display is drawn in its 112 × 137 units like the brewing
part's:
- Inter Medium 7: the name white at (12, 20), the roaster at 38 % at (12, 29);
- the Contour (hero stack) in 92 × 68 at (10, 35), its rings scaling in from the core, 60 ms apart;
- the foot: "94° · 45 s" white, "Medium-fine" at 38 % (no tabular figures on that line).

## Calls (assumptions)

- **Brew, not Schedule.** A bag you've just scanned is one you want to taste now, so the order drops any time it
  had (the brief's "Brew is the one action"). The clock key at the sentence's end sets one in a tap. Not this one
  restores the time.
- **Two lines, not one.** "Kiambu AA · washed · light roast" plus the recipe doesn't fit one 17 px line in 370. The
  name is already in the sentence at 40, so the line says how it was read, and the recipe gets its own line a step
  brighter.
- **The circles stay his.** The recipe's temperature, bloom and grind go on the display and in the line, not on the
  circles (they always show water, coffee and milk per cup).
- **The app's own sheet** (`sheet.Sheet`) with this idea's display. `noSheet: false` overrides the scanner's
  whole-phone views.

## Asks

- **A way to take a coffee back out.** `R4Ctx` has `addCoffee` but no `removeCoffee`, so Not this one can restore
  the order but leaves Kiambu AA among your coffees. A `removeCoffee` in useOrder would undo it fully.
- (Small.) If you return to this screen from an editor (a circle's Done), the screen mounts afresh. It has forgotten
  the coffee you had before the bag, so Not this one falls back to Geisha. The same ask fixes it if the order kept a
  `before` coffee.
