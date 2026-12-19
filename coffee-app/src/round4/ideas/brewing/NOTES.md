# Brewing: two ideas

The key screen for brewing and done (row r4-brew). Both ideas keep the pick's
(Ruler's) bottom job: while it brews the only action is Stop, a quiet Key where
the bar sits. When it's done the bar is Done | Rate this cup, and Rate this cup
goes on to rate. Every frame reads with `still`. Progress comes from `ctx.progress`
and nothing waits for an animation to run.

## `rings`: Rings forming

The coffee's Contour takes the machine photo's place on the sheet and is the big
figure. The brew is a map of rings, one band of rings per stage. Each band is
named along an index line through the figure. As the brew runs, the coffee's own
colours fill in from the rim to the core, ring by ring. The stage that's on is
named a little bigger, and its name rides just inside the colour front. The stages
still to come wait as hairlines, so the whole brew is visible from the first
second, with no separate tracker.

- Bottom, brewing: Ruler's statement row (the stage, then the time left in
  tabular figures) and the stage's "doing" line under it. Then Stop.
- Done: the whole Contour, no names. "2 cups of Geisha ready to pour", with
  "Made at 93°, medium-fine" under it.
- Steamed milk: the same rings as plain white circles with hairlines. No new hue.
- The three circles stay under the figure. They're locked while it brews and open
  again when it's done.

Calls:
- Rings per stage = `max(3, round(share × 16))`, so a short stage still has a
  readable band. The scales run evenly from 1 to 0.26, and the Contour is drawn
  1.3× its hero radius so it fills the sheet.
- No sweeping wedge and no pin. They notched the still frames and crossed the
  names. The fill moves inward instead: a ring part-way done shows as the
  ground (#f2f2f2) closing in.
- Hairlines: the first ring of each band is an index contour at rgba(0,0,0,.26)
  0.75 px. The rings between are rgba(0,0,0,.09) 0.6 px, so bunched rings don't
  turn into a grey smear.
- Names: Inter Medium 13, 15 for the stage that's on, 42% for stages to come.
  They sit on one index line, chosen per Contour (near 90° or 270°, where the
  bands are widest, below the pivot if it can). The ink flips between
  #111113 and #FFFFFF with `inkOn` against what's behind each name.

Figma recipe: the sheet's figure box = x 20, y 44, w 362,
h = circlesFor(sheetH) − 66. Use `stackOf(coffee, "hero", …, { n, R })`.
For each ring, fill with its `coffeeTone` step. Rings not yet reached are
hairlines only.

## `display`: On the display

The top sheet closes in on the machine photo's own display. The photo is only
scaled about its display and placed. Nothing is redrawn: `closeIn(sheetH)` gives
`Machine` a `box` and the kit puts the screen in the photo's display rect. The
display carries the brew:

- the drink name, with the coffee to the right (dim)
- the time left, huge (112, tabular), or "Ready" (92) when done
- "2 cups, ready at <readyWord>" or "2 cups, to pour"
- the stages as a list, each with a 6 px rail segment. The part done is
  coloured in with the coffee's gradient (white 80% for milk), with a white pin
  at the fill. The stage on now is white, stages done 62%, stages to come 38%.

The black below holds one line ("Blooming. A little water first, so the grounds open up") and Stop. When
done: "<what>. Pour it while it's hot, then tell Ondo how it tastes." and
Done | Rate this cup.

Calls:
- No circles on this idea. Over the zoomed photo they cluttered it, and he's said
  before that the controls should get out of the way while it brews.
- Display height = `min(432, sheetH − 245)`, centred at 46.5% of the sheet. At the
  usual sheet that's 354 × 432 on screen.
- For milk, the right-hand coffee name is dropped and the count is "1 cup", so
  the display doesn't say "steamed milk" twice.
- Tabular figures only on the time. Inter's tnum also spaces hyphens
  ("Wet - Hulled", "Pre - infusing").

## Asks (outside this folder)

1. **A sharper machine photo.** /r3/machine.png is 1024². The close-in upscales
   it about 2.6× at 2x DPR, so the body's edges are soft. A 2048² (or larger)
   export of the same photo would make the display close-up crisp. The display
   rect stays the same as a fraction of the photo (21.68%, 14.94%, 26.76%,
   32.62%).
2. **`MachineScreen` could get its box size.** Right now a screen has to assume
   the display's aspect (330 × 402 viewBox). Passing `{ w, h }` would let a screen
   lay out to the real pixels.
3. **Keep coffee names whole in `Sentence`/`whatWords`.** "8 cups of Gayo
   Wet-Hulled" breaks at the hyphen into "Wet-/Hulled". I wrap the name in
   `white-space: nowrap` locally. Ruler's done view hits the same break with
   cups=8 and gayo.

## Routes

- `/r4/phone?view=brewing&k-brewing=rings&progress=0.4&still=1` (add `&make=latte`,
  `&coffee=gayo`, `&cups=8`, `&skin=lit-glass`)
- `/r4/phone?view=done&k-brewing=rings&still=1`
- the same with `k-brewing=display`
