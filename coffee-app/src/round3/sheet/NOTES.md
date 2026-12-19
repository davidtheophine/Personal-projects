# Top sheet: notes

The sheet holds the machine and its three controls: Water (ml), Coffee (g) and Milk (ml), each per cup. Pressing a circle opens the sheet on it (the `level-*` views). Pressing it again, or Done, closes it back to where it was opened from: Home, or the sentence. Every look keeps his frame: the sheet is 773 tall when open (as on Home, so from the sentence it grows), the row of circles stays at 649, and the bar at 799. A look changes three things: what a circle shows, the control an open circle becomes, and where the machine goes to make room. The photo itself is only moved and scaled, never redrawn.

**Calls I made (redirect me):**

- **Home's pill says "Ready".** It's the machine's state, as a word. Pressing it does nothing. In Named it names the drink instead ("Drip coffee"), and pressing it opens the drink wheel.
- **Nothing reads "Off".** No look shows a fainter 0. As drawn, Vessel, Ruler and Dial read "Off" over the control's name. Named reads "None".
- **The circles lock while brewing.** Their wells turn into hairline rings: they show what's being made and can't be pressed.
- **The open circle shows which control is open.** It turns black in every look except Vessel, which gives it a black ring instead.
- **The machine's display isn't used when a control is open.** The photo's own drink list stays on it.

Files: `index.tsx` (the part, the sheet, its shots and close-ups), `shared.tsx` (the drag, the readout, levels, placing the machine), `scale.tsx` (the lines-and-pin scale, shared by Ruler and Dial), and one file per look.

## Shared tokens

| Token | Value |
|---|---|
| sheet | `#f2f2f2` |
| well (circle, jug) | `#dfdfdf` |
| chip (avatar, pill, segmented track) | `#e5e5e5` |
| ink | `#000` |
| ink, secondary | `rgba(0,0,0,0.5)` |
| line, far from focus | `#c6c6c6`, eased to `#000` at the focus |
| key (− and + in the bar) | `#242424` |
| type | Inter 500 and 400 only, tabular figures |
| readout name | Inter 400, 16/20, ink 50 % ("Water per cup") |
| readout number | Inter 500, 56–64, tracking −2 %; unit 400 at 0.375×, ink 50 % |
| spring | kit `SPRING` (stiffness 400, damping 40), `springOr(still)` |

## As drawn (`as-drawn`)

**Idea.** His frame. Each circle writes its level: the number, with its unit under it. Open, the circle turns black, and − and + sit either side of the big number, with the control's name above.

**Tokens.**
- Circle text: number Inter 500 20/24, unit 400 13/16 at 50 %.
- Open circle: `#000` with white text.
- Steps: 52 circles in `#e5e5e5`, glyph 24; at an end the glyph drops to 25 %.
- Readout number: 56.
- The machine stays at the sentence's size (417 at −8, 56).

**Figma.**
- Circle: an 80 ellipse frame, vertical auto layout, centred, gap 0. Its Open variant is fill `#000` with text white.
- Stepper: a horizontal auto layout (− · 168 spacer · +), centred at y 551.
- Readout: a vertical auto layout above the stepper, top 499.

## Vessel (`vessel`)

**Idea.** Each circle is a glass, filled with white to its level against the most it takes. Pressed, it opens into a tall measuring jug beside the machine. You drag the black fill up or down anywhere on the jug, as with Apple Home's brightness. The graduations read through the fill: black on the well, white on the fill.

**Tokens.**
- Rest fill: `#fff` in the `#dfdfdf` well, height = level ÷ max.
- Circle text: "250 ml" (500 20, unit 400 13) over the name (400 13 at 50 %).
- Open circle: a 2.5 black inner ring.
- Jug: 152 × 529 at (234, 88), fully round (radius 76), well `#dfdfdf`, fill `#000`.
- Graduations: 1.5 lines from x 20, 12 long (minor) or 24 long (major).
  - Water and milk: a mark every 50, a number every 100.
  - Coffee: a mark every 2 g, a number every 6 g.
  - Numbers: Inter 400 12. On the well: lines black 28 %, numbers 50 %. On the fill: white 40 % and 70 %.
- Machine: 336 at (−56, 53), its body's left edge on 16. Readout: left-aligned, its number sitting on the jug's foot.
- Drag: relative. Up the jug's full height = the control's full range.

**Figma.**
- Circle: a frame with Clip content. Inside it a rectangle "Fill", pinned to the bottom, its height bound to a number variable (`level/max × 80`).
- Jug: a frame with Clip content and corner radius 76, and a "Fill" rectangle pinned to the bottom.
- Graduations: duplicate the group. Mask one copy with the Fill rectangle (white inks), and the other with its inverse (black inks).
- Open ring: an Inside stroke, 2.5, `#000`.

## Ruler (`ruler`)

**Idea.** At rest each circle is its number and unit, set big, with its name under it. Pressed, a wide, shallow ruler arc opens low on the sheet, under a smaller, centred machine. Drag it sideways and the scale slides under a still black pin. Lines lengthen and darken toward the pin. The numbers are set on the arc, and the scale's 0 reads "Off". While you hold it, a dot marks the drink's own amount.

**Tokens.**
- Arc: radius 540, its crest's foot at y 560.
- Lines: radial, 9 → 30 long (+5 for a major), 1.5 (major 2).
  - Colour: `#c6c6c6` → `#000`, smoothstep over 150 px of arc. They fade out over the last 28 % before the screen's edge.
  - Spacing along the arc: 13 px (water), 17 (coffee), 14 (milk).
- Numbers: every 50 ml or 3 g, Inter 400 12, on a concentric arc 17.6 inside the lines' foot.
- Pin: 2.5 black, 42 long, round cap, head ⌀ 9.
- Readout: centred, number 64.
- Machine: 340 at (36, 41).
- Circle text: 500 22 with the unit 400 13 at 50 %, over the name 400 12 at 50 %.
- Motion: the ruler rises 24 px and fades in on the spring.

**Figma.**
- The arc: an ellipse of 1080 centred at (201, 1100), as a guide.
- Lines: rotate copies about the centre; colour and length are stepped per line, written into the frame.
- Numbers: Figma has no text on a path. Use the "Arc" plugin (or rotate each glyph).
- Pin: a vertical line with an ellipse on its top.
- A component with a `value` property can't slide the scale. Make one frame per state (250, 330, Off, 400).

## Named (`named`)

**Idea.** The levels a barista would name, for the drink you're making:
- Water: Short · Regular · Long, or Ristretto · Espresso · Lungo for the milk drinks' shot.
- Coffee: Mild · Medium · Strong.
- Milk: None · Less · Regular · More, or None · Splash · Lots when the drink has none.

Each circle says its level's name with the number under it. Between names it says its number over the control's name, because only what's true is shown. Open, the names sit in a row as a segmented control, and − and + in the bar step one unit at a time. Home's pill names the drink and opens the wheel.

**Tokens.**
- Segmented control: 370 × 72, radius 36, track `#e5e5e5`, padding 4.
- Segment: radius 32. Selected is `#000` with white text. Name 500 16/20, number 400 13/16 at 50 % (60 % on black).
- Bar keys: 80 × 52, radius 40, `#242424`, glyph 24 white.
- Circle text: name 500 15 over number 400 12 at 50 %.
- Readout: centred, number 64. Machine: 360 at (26, 34).

**Figma.**
- Segmented control: a horizontal auto layout, segments Fill container, with variants per segment (On and Off).
- Bar: auto layout, [− 80] [+ 80] [Done fill], gap 8.

## Dial (`dial`)

**Idea.** Each circle is a gauge: a thin arc round it, filled to its level over three-quarters of a turn, with its name in the gap at the foot. Pressed, the circle grows in place into a dial. You turn it by dragging round its centre, and the black pin moves over a still scale. Lines lengthen and darken toward the pin, the numbers sit on the arc inside the lines and stay upright (the bottom ones run the other way round), and 0 reads "Off".

**Tokens.**
- Rest gauge: radius 35, stroke 2, sweeping 270° from 7:30. Track black 10 %, level `#000`; on the open circle, white 22 % and white.
- Rest text: number 500 18, unit 400 10, name 400 10 at 50 %.
- Open dial: centre (201, 494), lines' foot at r 112.
  - Lines: 8 → 26 long, emphasis over 92 px of arc.
  - Numbers: every 100 ml or 6 g.
  - Readout inside: name 400 15 at 50 %, number 500 56.
- Machine: 280 at (65, 52).
- Motion: it grows from the pressed circle's centre (scale 80/340 → 1) on the spring.

**Figma.**
- Rest gauge: an ellipse with Arc (start 135°, sweep 75 %), stroke 2, round caps. Draw two of them, the track and the level.
- Open dial: lines rotated about the centre, numbers via the Arc plugin.
- Pin: a line plus an ellipse, rotated by `angle = −135° + 270° × level ÷ max`.

## Shots and close-ups

- **Shots, for every look:**
  - Home and the sentence
  - Water, Coffee and Milk open (Milk is off for a drip coffee)
  - Milk open for a latte
  - Water at its most (400 ml, 24 g, milk off)
  - Steamed milk in the sentence (water and coffee off)
- **Close-up per look:** "The circles, drink by drink", the row at rest for all six drinks.
- **Live drag, tested in each look:**
  - `/r3/phone?view=home&sheet=vessel`: drag the jug.
  - `…&sheet=ruler`: slide the arc.
  - `…&sheet=dial`: turn round the centre.
  - Then Done, or the circle again, goes back to where it was opened from.

## Asks

1. **The kit's `Circle` takes no `disabled` and no data attributes.** For the brewing lock I use a class (`pointer-events: none`, a ring). A `disabled` prop would make it a real disabled button.
2. **Where a control was opened from.** `Done` should return to Home or the sentence. The sheet stays mounted, so it remembers its origin itself and draws the level views' bar itself; its `Bottom` returns null. If you'd rather, `useOrder` could keep a `back` view.
3. **The live route can't set the drink or the levels.** `/r3/phone` takes `coffee=` but no `drink=` (or levels), so the live extremes come only from dragging. Adding `drink=` would let the Named look's latte and steamed-milk names be checked live.
4. **Home's pill grows past 70 in Named.** "Drip coffee" is about 110 and "Steamed milk" about 125. The other looks keep his 70 ("Ready").
5. **Figma has no text on a path.** Ruler and Dial set their numbers on the arc in code with SVG `textPath`. In Figma that's the Arc plugin or glyphs rotated by hand.
