# Taste ideas, round 5: Recalibrated

Key screen **rated** ("Recalibrated", keys.tsx): the screen after you rate a cup, saying what Ondo changes for next
time. It has three ideas, each in the shots rated--0.55, rated-0, rated-0.8 and rated-gayo, frozen and live. In each,
the bar's only action is Done, which goes Home. **Say it** (Tune) is deleted: he voted Tune's Pull the shape, now the
taste part's only look.

His votes on rated: "Said on the machine" no, "Settings and reasons" no, "Before and after" unvoted. So Before and
after stays the pick, polished, and the two stubs are filled in.

## Before and after (`before-after`, the pick)

The cup you rated is a dashed outline; next time's rings are filled over it. Live, the rings settle from one into the
other. The one change is said in words ("A touch less sour next time", then "1° hotter and a finer grind").

Polish:
- The page leaves 102 at the top, for the status bar and the top row.
- The key (This cup / Next time) is centred under the mark, as part of one figure with it.
- The model is unchanged (see `BeforeAfter.tsx`).

## In the next sentence (`in-sentence`)

Back on the machine: the top sheet (machine, the order's three circles, as on the sentence view). Under it, the change
is said as the next brew's sentence, in his 40 with the dim words at 38 % and only the changed words white:

- "Next time, 2 cups of Geisha **a touch finer** and **1° hotter**";
- Perfect: "Next time, 2 cups of Geisha **just the same**".

Where the settings can't move any further, the sentence reads "just the same", with a 17/24 line under it: "It already
brews as coarse and cool as Ondo goes". The order is said through `whatWords` ("1 latte with Geisha"). The sentence
sits in the kit `Fit`, so the sheet follows its lines (Gayo Wet-Hulled runs to four lines, and the sheet is shorter).

## On the circles (`on-circles`)

The sheet's three circles become the brew's own settings: **Heat** (95°), **Grind** (Fine) and **Bloom** (45 s).
Live, they show this cup's settings for half a second, then turn to the next cup's (each value springs up out of the
old one). Frozen, they're the next cup's. The ones that changed are picked out, inverted: they carry `data-on`, so
each material draws its own dark glass. Under the sheet, the lead at 40 ("**A touch less sour** next time") and one
line at 17/24 that says why: "Finer grounds give the water more to work on, and hotter water draws out more
sweetness". Perfect reads "**Just right**", "Your next Geisha brews the same", with nothing inverted.

## Calls

- Both sheet ideas draw their own sheet (`Sheet` on the idea): no menu button and no pill, since rated is a moment
  in a flow and Done is the one way on. Their circles are not buttons (role img, with the old value in the label):
  nothing on this page is set by hand.
- "Heat", not "Temperature": the long word didn't fit an 80 circle. A grind word sits a size down (16/18) and breaks
  after its hyphen ("Medium-" / "fine"), so every grind fits.
- In the next sentence keeps the photo's own display. Numbers on the display were the rejected "Said on the machine".
- The phrases follow the settings that really move: grind ("a touch finer", or "coarser" past 0.7), then the degrees,
  then bloom if it ever moves.

## Asks

None.
