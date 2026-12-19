# After Brew: brewing, scheduled, done

Three views and what the machine's own display shows during them. Five looks, each putting the brew's progress in a
different place: the sentence's last words (As drawn), its letters (Fill), the coffee's own rings on the machine
(Rings), one big figure (Countdown), or what the machine is doing (Steps).

## The rules I used in all five

- **The sentence keeps his grammar.** The order's own words ("2 cups", "Geisha") stay white where his sentence put
  them, and the words between stay dim. So Brew only turns "Make me" into "Making", and "today at 6:00pm" into what's
  left. Nothing can be changed while it brews. In Scheduled the time can be changed, so it stays a word you tap: it
  opens When. Fill is the exception: there white means "made so far".
- **One block per view.** The sentence and whatever goes with it (Scheduled's line, Rings' steps line, Countdown's
  figure) sit in ONE kit `Fit` above the bar, so the sheet ends 37 above it and follows its height. Done (two lines)
  gets a taller sheet and a larger machine; Pink Bourbon brewing gets a shorter one. Nothing is pinned to a top.
- **Scheduled:** what, then "at 6:00pm" (the word you tap), then a line 12 under it with the day and how long until
  ("Today, in 2 h 20 min"). The bar is **Cancel** (the kit's `Key`), **Brew now**, and the alarm lit (it opens
  When). "Tomorrow at 7:00am" doesn't fit his 40 on one line, so the day moved down to the line, and every order
  keeps his size.
- **Cancel and Stop** both go back to the sentence with the order kept, so Brew starts it again. **Brew now** clears
  the time and brews.
- **Done** ends on the next useful thing: **Make another** (a `Key`: the same order, back in the sentence) before
  **Done** (home). Secondary buttons are all kit `Key`s (`data-part="key"`), so the materials restyle them.
- **Figures that tick** (times left, times of day) set `font-variant-numeric: tabular-nums` themselves; no cv11.
- **The clock.** The prototype tells its story at one fixed time, 3:40pm today (`CLOCK`, time.ts), so every frame
  reads the same on the canvas and on the phone. 6:00pm today is 2 h 20 min away; 7:00am tomorrow is 15 h 20 min away.
- **Long names.** The sentence steps down from 40 to 34 to 30 only when the block would push the sheet under its
  500 minimum. Only 8 cups of Pink Bourbon Thermal Shock does that. `useFit` measures this before paint, and again
  once Inter has loaded.
- **Steamed milk** has no coffee, so it has no Contour and no colour. In Rings its display shows the figure alone,
  and its steps line is white.

## Tokens (all looks)

| Token | Value |
| --- | --- |
| ink / on | `#FFFFFF` |
| ink / dim | `#FFFFFF` 38 % |
| step / unlit | `#FFFFFF` 14 % (his card's white) |
| track | `#FFFFFF` 24 % |
| key | `#242424` (his alarm's) |
| block | the kit's Fit: 16 in, 37 above the bar; the sheet ends 37 above it (500–680) |
| sentence | Inter Medium 40, line height Auto (Chrome sets 49), 370 wide; 34 and 30 for the longest name |
| line | Inter Medium 20/24, 12 under the sentence, in the block |
| figure (Countdown) | Inter Medium 96/96, tracking −2 %, tabular; its unit 40 |
| bar | his: Brew 52 tall, `#f1f1f1`, Inter Medium 16 |
| display | a 112 × 137 frame, black, corner 2, clip; a 12 inset |
| display type | Inter Medium 7 (labels), 8 (stages), 24 (figure, −2 %), 32 (Fill's figure, −3 %), 12 (am / pm) |

The colours: the Contour rings and the steps line take `coffeeTone(coffee, i / 11, dark)` for i = 0…11, the rim first.
These are 12 steps of the coffee's own gradient, on black. Nothing else in the views has a hue.

## The looks

### As drawn (`as-drawn`)

**Idea.** The sentence changes tense. "Make me / 2 cups of Geisha / today at 6:00pm" becomes "Making / 2 cups of
Geisha / 1:15 left", with every word in the same place. Done reads "2 cups of Geisha / ready to pour". The machine
shows the drink, the cups, the time left at 24, the word "left", a 1 px hairline of the time gone, and the coffee at
the foot.

**Figma.**
- **The sentence.** One text layer, white at 38 %, with character-range fills of white on "2 cups", "Geisha" and the
  figure. Its time is a string variable `brew/left`.
- **The display.** An auto-layout column (12 padding, title, cups, figure, label, track), and a foot pinned to the
  bottom. The track's fill is a rectangle whose width is bound to a number variable: 88 × `brew/progress`.
- **Frame by frame.** Brewing/00, 25, 50, 75 and 95, then Done. Each moves on with After delay 1 s (the quickened
  12 s brew) and Instant: the figures only change, they don't move.

### Fill (`fill`)

**Idea.** The sentence is the progress. "Making / 2 cups of Geisha / ready at 3:43pm" starts all dim. Its letters
turn white in reading order as it brews, ending on the moment it's ready. Done is the whole sentence white: "2 cups of
Geisha / ready to pour". In Scheduled nothing is made yet, so only "at 6:00pm" is white. The machine shows the time
left alone, at 32.

**Figma.**
- **The sentence.** One text layer, with the white character range growing frame by frame.
- **Frame by frame.** Step one word per frame, not one letter: Making, 2, cups, of, Geisha, ready, at, 3:43pm, then
  Done. The code steps per letter. Use After delay = brew ÷ words, and Instant.
- **Motion.** None: a letter turns white at once.

### Rings (`rings`)

**Idea.** The coffee's Contour draws itself on the machine as it brews, from the rim to the core. There are 12 rings
(the card's form, stepped finer). The rim appears the moment you press Brew, and then one more each eleventh of the
brew. The core, its deepest tone, lands exactly at Ready. Scheduled shows only its outline, a 0.75 hairline at 38 %:
the shape still to be filled. 20 under As drawn's sentence, in the same block, a line of the same 12 steps (4 tall, 2
apart, corner 1). It lights in the coffee's tones as the rings are drawn, and it's the whole gradient at Done.

**Figma.**
- **The mark.** `Coffee / Contour`, Size = Card, set to 12 rings. Place it in a 96 × 78 box at (8, 28) on the display.
- **Frame by frame.** Brewing/01 … Brewing/11 (that many rings each), then Done (12). Each moves on with After delay
  = brew ÷ 11 and Smart animate.
- **The ring's entrance.** In the frame before, each new ring is the same layer, scaled to 0 about the pivot. Place it
  by numbers: Figma's scale handles pivot on the box. Use Spring, custom: stiffness 400, damping 40, mass 1. Its
  damping ratio is 1, so it never overshoots onto the band above.
- **The steps line.** An auto-layout row with 2 gap and 12 rectangles, each filled with that step's variable
  `card/01–12`, or with white 14 % until lit.

### Countdown (`countdown`)

**Idea.** The time left, big, at the top of the block: "1:15" at 96 in tabular figures, with "left" at 40. The order
is one quiet line under it at 20: "Making 2 cups of Geisha". Scheduled shows "6:00" with "pm" (the tappable time),
then "2 cups of Geisha" and "Today, in 2 h 20 min". Done shows "Ready". The display is As drawn's.

**Figma.**
- **The block.** A vertical auto-layout frame, bottom-pinned 37 above the bar: the figure (bound to `brew/left`, line
  height 96), 16, then the order and Scheduled's line.
- **Frame by frame.** One frame every 10 s of the real brew, with After delay 1 s and Instant.

### Steps (`steps`)

**Idea.** What the machine is doing. Its display lists the brew's stages the way the photo's display lists its
drinks: Grinding, Blooming, Pouring for drip; Heating, Frothing, Pouring for milk. A finished stage is dim over a full dim hairline.
The stage on now is white, with its seconds left and a white hairline filling under it. The next ones are dim, with
no line: the hairline runs down the list as it brews (no ticks or badges). The sentence's verb
is that stage: "Blooming / 2 cups of Geisha / 1:57 left".

**Figma.**
- **The display.** Each stage row is a component with State = Next · Now · Done: Done is dim over a full 1 px line
  at 38 %, Now is white over its filling line. The rows sit in an auto-layout column from baseline 50,
  15 apart.
- **Frame by frame.** One frame per stage, plus a mid-stage frame for the long one, then Done. Use After delay
  = that stage's share × the brew, and Instant.

## Recommendation

I'd go with **Rings**. It is the one functional use of the mark in the whole app. The machine draws the coffee you're
having, rim to core, so the only colour on screen is the coffee itself, and its deepest tone arrives exactly at Ready:
the effect is spent on the outcome. It keeps his sentence nearly untouched, and its Scheduled outline says "not yet"
without a word. **Fill** is the strongest type-only idea, and the two combine: Fill's sentence over Rings' display.

## Asks (outside my folder)

1. **A clock for the app** (`useOrder` / data). Scheduled needs "now" to say how long until it starts. I used a fixed
   3:40pm in time.ts. If the app owned it, the When editor could also refuse a time that has already passed today.
2. **`brewNow()` and `cancel()` in useOrder.** `brew()` reads the order from its closure, so "Brew now" can't clear the
   time and brew in one call. I do `set({ when: null })` then `go("brewing")`. Cancel uses `stop()`, which keeps the
   time.
3. **When's Set should return to where it came from.** From Scheduled, tapping the time and pressing Set lands on the
   sentence, so you press Brew again to reschedule. In my click-through the When editor's − + Now keys also overlap
   its sentence ("today at 6:00pm") in the sentence part's As drawn: shot
   `/tmp/ondo-shots/click-brewing-countdown-flow/4-_aria_label_When_.png`.
4. **A size step on the kit's `Sentence`.** The Fit lets the sheet follow, but 5 lines of Pink Bourbon would still
   push it under 500. I step down to 34 or 30 locally (the kit's `Sentence` doesn't forward a ref, so I measure an
   inner span). A kit prop would make all the parts agree.
5. **A slot after the primary in the kit's `Bar`.** `children` goes before it, so Cancel and Make another sit to the
   left of the main action rather than where his alarm key sits.
6. **The machine's box in `MachineScreen`'s props.** The machine now grows and shrinks with the sheet. I draw the
   display as one SVG in its own 112 × 137 units so it scales with any box, but `displayBox` can't be used without it.
