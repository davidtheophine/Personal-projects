# The sentence: notes

Home's bar, the sentence ("Make me 2 cups of Geisha today at 6:00pm") and its editors, `cups` and `when`. Five looks;
every one works in every view (`home`, `sentence`, `cups`, `when`) and clicks: the editors change the order, Next goes
back, the sentence updates.

**What every look shares:**

- **One `Fit`.** The sentence and whatever edits it (keys, rows of words, the wheels) sit in one kit `Fit`, 37 above the
  bar, so the sheet follows: two lines give a taller sheet, four a shorter one.
- **Fitted type.** The sentence is his Inter Medium 40 while it fits the Fit's room (225: the sheet at its 500). Past
  that it steps down 36 → 34 → 32 → 30 → 28. A phrase that mustn't break (`[−] 8 steamed milks [+]`) also steps it down
  rather than run past the edge (`useFit`, measured before paint and again once the fonts load).
- **Wrapping.** Each word of a multi-word value is its own kit `Word`, so "Pink Bourbon Thermal Shock" wraps between
  words. "at 6:00pm" is held together with a no-break space, so the time never sits alone.
- **The time.** It runs on the prototype's clock, 5:20pm today. Its slots run every 30 minutes from 5:30pm to tomorrow
  11:30pm; − from the first slot reaches "now". The editor works on a draft: from the + (no time yet) it proposes his
  6:00pm, and Next writes it. − and + repeat when held (after 0.4 s, then 11 a second).
- **Home** keeps his dark alarm in every look, since nothing on Home says what a lit one would mean.
- **Keys** use the kit's key class, tagged `data-part="key"` and `data-ground="black"`, with `data-on` when picked, so the
  materials can restyle them. They are mine rather than the kit's `Key` only because they must repeat when held.
- **Figures** that roll use `tabular-nums`; nothing uses cv11.

## As drawn (`as-drawn`)

**Idea.** His frame. The editors stay plain:

- **Cups:** "Make me", then `[−] 2 cups [+]`.
- **Time:** "Make it today at 6:00pm", over [−] [+] [Now]. Tap the day to swap today and tomorrow. Now is lit (`data-on`)
  while no time is set.
- **The +:** the glyph itself, white, at 40.
- **The alarm:** dark, as in his frame.

**Tokens.**

- **Ink:** white `#fff`; dim, white at 38 %.
- **Keys:** `#242424`. In the line they're 1.1 em round (44 at 40), centred on the capitals. Under the time they're 52
  tall.
- **Icons:** − and + at 24, stroke 1.5, white at 92 %, the clock's own drawing.

**Figma.**

- **The block:** a vertical auto layout, fixed 370 wide, hug height, gap 0, its bottom pinned 37 above the bar. The sheet
  ends 37 above it.
- **The sentence:** one text layer in Inter Medium 40, line height Auto, with mixed fills (`ink/on` and `ink/dim`).
- **The cups line:** a horizontal auto layout, gap 10, centred: a Key (44 circle), the text, a Key.
- **The time keys:** a horizontal auto layout, gap 8, its top 16 under the text.

## In place (`in-place`)

**Idea.** Nothing leaves the sentence.

- **Cups:** tap "2 cups" and round keys open either side of it, where it stands: "Make me / [−] 2 cups [+] / of Geisha
  today at 6:00pm". The rest of the sentence goes quiet.
- **Time:** "today at [−] 6:00pm [+]". Tap "today" to swap the day.
- **Motion:** the figure rolls, up as it grows and down as it shrinks, on the kit's spring.
- **The +:** a round key in the line.
- **The alarm:** it lights (`#f1f1f1`) while a time is set.

**Tokens.**

- **Ink:** quiet, white at 16 %, for the words not being changed.
- **Keys:** 1.1 em round, `#242424`.
- **Roll:** the figure travels 70 % of its height and fades as it goes.

**Figma.**

- **The sentence:** a wrapping horizontal auto layout of words (gap 11, the width of a space; row gap 0), so a key can sit
  in the flow.
- **The keyed phrase:** a nested horizontal auto layout (Key, text, Key; gap 10), set to not wrap.
- **The roll:** a component with a variant per count, inside a frame one line tall with Clip content on. Smart animate
  between them on a Spring: stiffness 400, damping 40, mass 1.

## Big number (`big`)

**Idea.** The value grows huge, like Cash App's amount.

- **Cups:** "Make me", then the count at 112 between two 64 round keys, its noun under it at 24.
- **Time:** the time at 80, over a kit `Segmented` for Now · Today · Tomorrow. The picked segment is raised (light), and −
  and + sit in the bar beside Next. They can't flank the time: "10:30am" at 80 is 342 wide.
- **The +:** the glyph.
- **The alarm:** it lights while a time is set.

**Tokens.**

- **Count:** 112/112, tracking −3 %, tabular.
- **Time:** 80/88, tracking −3 %.
- **Noun:** 24/28, dim.
- **Keys:** 64 round.

**Figma.**

- **The cups row:** a horizontal auto layout, space between: a Key (64), a vertical stack (the count, then the noun,
  centred), a Key. The keys are top-aligned 26 down, so they centre on the figure.
- **The time:** a vertical stack, gap 12: the time centred, then a Segmented at fill width.

## As words (`as-words`, id `words`)

**Idea.** The sentence is the picker.

- **Cups:** − and + are words of the sentence, white glyphs with no key body: "− 2 cups +".
- **Time:** "Make it now / today tomorrow / at 6:00pm 6:30pm 7:00pm…", every choice a word at the sentence's size. The
  white ones read as the sentence: "Make it today at 6:00pm", or "Make it now". The times row scrolls and runs off the
  phone's edge, like his carousel, with the picked time first in view.
- **The +:** "+ time", the + white and "time" dim.
- **Brew:** the bar says what it will do, Schedule while a time is set.
- **The coffee's name in its own gradient.** This is `coffeeStops(coffee, dark)` as a 90° linear fill, clipped to the
  text, running unbroken across its words and lines (`box-decoration-break: slice`). The close-up frame "The coffee's
  name in its colour" shows Geisha, Hambela and Pink Bourbon.
  - **My verdict:** keep it. It's the app's only colour, on the one word that is the coffee, and it ties the sentence to
    the Contour cards. Geisha's lemon start is the loudest; the long names carry it best.

**Tokens.**

- **Ink:** choices at 38 %, the picked one white, the rest of the sentence quiet at 16 %.
- **Spacing:** the day words 0.5 em apart, the times 0.4 em.
- **Gradient:** 25 dense hex stops from `coffeeStops(c, true)`.

**Figma.**

- **The sentence:** the same text layer.
- **The day row:** a horizontal auto layout, gap 20.
- **The times row:** a horizontal auto layout, gap 16, with Overflow scrolling set to Horizontal and Clip content off at
  the phone's edge.
- **The gradient:** a Linear gradient fill on the name's text layer (25 stops). In Figma it spans the text box, not the
  line run, so set it on a one-line name, or split the name per line.

## Wheel (`wheel`)

**Idea.** The time as two small wheels side by side, like iOS's picker and the drink's wheel: the day (now, today,
tomorrow) and the time.

- **Using it:** drag a wheel, scroll it, or tap a row above or below the middle. The time wheel dims while the day is
  "now".
- **Cups:** as As drawn, with the count rolling. David asked for the horizontal `[−] 2 cups [+]`, which rules out a
  vertical wheel for the count.
- **The +:** a round key.
- **The alarm:** it lights while a time is set.

**Tokens.**

- **The cylinder:** the rows bunch and flatten toward its edges. Each row sits at y = 80 · sin(0.56 · offset), with scaleY
  cos(0.56 · offset) and scaleX 1 − 0.06 per row.
- **Ink:** white 100 %, then 38 % one row away, 16 % two away, and gone past that.
- **Height:** 180.

**Figma.**

- **Each wheel:** a frame with Clip content on and the rows absolutely positioned. The middle row sits at 0, the ones a
  row away at ±43 (85 % tall), two away at ±72 (44 % tall).
- **Turning it:** a variant per index, with Smart animate on the Spring.

## Asks

1. **A shared clock.** The prototype has no "now", so I set 5:20pm in `sentence/lib.tsx` (`NOW_MIN`). Brewing's
   countdown and scheduled view should read the same one. Please move it to `data.ts`.
2. **A repeating `Key`.** The kit's `Key` has only `onPress`. Mine need hold-to-repeat (pointer events), so I use the
   kit's key class from `kit.module.css` with the same data attributes. Please give the kit `Key` a `repeat` option, or
   let it pass pointer handlers through.
3. **`Word` as a span.** The kit's `Word` is a `<button>`, which lays out as one unbreakable box. A coffee name can't
   wrap inside it, and a gradient can't run across words. I render one `Word` per word. An inline
   `<span role="button">` would let names wrap and take one fill.
4. **Fitted type in the kit's `Sentence`.** At 40, "8 cups of Pink Bourbon Thermal Shock tomorrow at 10:30am" is five
   lines (242), more than the Fit can hold (225). I step the type down (`useFit`); brewing's "Making 8 cups of Pink
   Bourbon Thermal Shock, 2:10 left" would need the same.
5. **The live route.** It only takes `coffee=`. With `cups=`, `drink=` and `when=` the extremes could be clicked live
   rather than only shot.
6. **One wheel for the app.** The drink's As drawn wheel puts rows 52 apart at a uniform scale, and the rows two away
   clip under the sheet and the bar. My cylinder fits five rows into 180. If David picks Wheel, the drink's and mine
   should be one kit `Drum`.
