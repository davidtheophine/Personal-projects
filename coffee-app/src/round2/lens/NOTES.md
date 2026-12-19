# Lens

**The language.** A white page with one glass disc on it: the machine's gauge. Behind the glass, the coffee's tasting
notes sit as two flat circles, and the glass frosts them. The disc reads one brew clockwise from 12 o'clock:

- **Ready:** the colour all round, frosted, with the cups on the glass.
- **Low on water:** colour only as far as the water reaches; the rest is grey glass, edged in red.
- **Brewing:** the brewed part clears, so the colour sweeps round sharp over the frosted rest.
- **Ready to pour:** all clear, the coffee in focus.
- **Offline:** empty grey glass.

A tap on the disc (Ready, Low on water) opens the brew sheet. Everything round it is quiet: Instrument Sans in two
weights, one ink in three strengths, soft matte buttons that press in, and red only for the water.

## Tokens

### Colour variables

Collection **lens**, one mode:

| variable | hex | job |
|---|---|---|
| ground | #FFFFFF | every screen and sheet |
| glass | #EDEEF1 | the lens with nothing behind it; the marks' disc |
| glass/ghost | #DCDDE2 | the note circles the water can't make |
| tray | #F2F2F4 | wells: the segmented and taste tracks, disabled buttons, a pressed row |
| line | #E6E7EA | hairlines between rows in the sheets |
| ink/1 | #141518 | titles, values, the primary; every shadow is ink/1 at a low opacity |
| ink/2 | #62646A | body, supporting lines |
| ink/3 | #9FA1A7 | chevrons, disabled text, track stops, empty dots |
| alert | #E0252D | low water, and nothing else |
| camera | #0E0F11 | the scanner's ground |

Collection **coffee** has a mode per coffee. Its colours appear only behind the glass, in the coffee's mark, and in the
scanner's flat bag:

| mode | note/1 | note/2 | bag |
|---|---|---|---|
| Geisha | #F0E681 bergamot (lemon) | #F5B4C4 white peach (pink) | #F2D649 |
| Hambela Natural | #5B4ED8 blueberry | #F2A1BD rose | #4B3FD9 |
| Pink Bourbon Thermal Shock | #EF4F7C strawberry | #B92A86 hibiscus | #F0468C |

Some notes get no circle:

- **Brown notes** (cacao nib) have none.
- **Peach** goes pink.
- **Cane sugar** has none: pale lemon frosted into pink turns peach.
- **Geisha's jasmine** is the white glass between its two circles, because a white circle under frost reads as a glint.

### Text styles (6)

All Instrument Sans, with tabular figures (OpenType: Tabular figures on).

| style | weight | size / line | tracking | job |
|---|---|---|---|---|
| display | 500 | 32 / 38 | −2% | Home's state: Ready, Low on water, 2:48, Ready to pour, Offline |
| figure | 500 | 44 / 48 | −3% | the cups, on the lens and in the brew sheet |
| title | 500 | 22 / 28 | −1.2% | sheet titles, the coffee's name in its card, the taste word |
| label | 500 | 17 / 22 | −0.6% | buttons, the coffee's name in a row, settings values, segments |
| body | 400 | 16 / 22 | 0 | supporting lines, row names, the notes, the red reason |
| caption | 400 | 13 / 18 | 0 | the pull-up line, "cups" on the lens, ml under a segment, the dial-in line, Brighter / Richer |

### Effect styles

Shadows are ink/1 unless they say white or black. The numbers read X Y Blur Spread.

| style | effects |
|---|---|
| raise/ink | inner 0 1 0 0 white 16% · inner 0 −1 0 0 black 40% · drop 0 1 1.5 0 ink 32% · drop 0 12 22 −12 ink 50% |
| press/ink | inner 0 2 6 0 black 60% · inner 0 −1 0 0 white 8% · drop 0 0.5 1 0 ink 24% |
| raise/white | inner 0 −1 0 0 ink 5% · drop 0 0 0 0.5 ink 9% · drop 0 1 1.5 0 ink 10% · drop 0 10 20 −10 ink 22% (on rounds: 0 8 16 −8) |
| press/white | inner 0 2 4 0 ink 12% · inner 0 0 0 0.5 ink 7% |
| press/well | inner 0 1.5 3 0 ink 9% · inner 0 0 0 0.5 ink 5% · inner 0 −1 0 0 white 100% |
| lift/thumb | drop 0 0 0 0.5 ink 8% · drop 0 1 1.5 0 ink 12% · drop 0 6 12 −6 ink 22% (taste thumb: 14% and 26%) |
| lens/drop | drop 0 0 0 0.5 ink 9% · drop 0 1 2 0 ink 7% · drop 0 18 32 −14 ink 16% |
| glass/clear | background blur 3, on a fill of white 6% |
| glass/frost | background blur 12, on a fill of white 18% |
| glass/rim | inner 0 1 0.5 0 white 90% · inner 0 0 0 1 white 34% · inner 0 −1 1 0 ink 6% |
| sheet/drop | drop 0 −0.5 0 0 ink 6% · drop 0 −18 40 −16 ink 22% |

**Blur values.** The prototype's CSS `blur()` is a standard deviation, and Figma's blur is about twice it. So CSS 6
becomes Figma 12, and CSS 1.5 becomes Figma 3, on a 312 lens. Scale the blur with the lens: Figma 12 × size / 312, so
5.7 at 148.

**Figma's Glass effect** does the same job if you prefer it:

- Frost 12.
- Refraction and Depth at 0, so it never bends or looks 3D.
- The light kept low.
- Keep glass/rim for the hairline.

### Radii

- 50%: the lens, the marks, the round buttons, the shutter.
- 36: sheets and the found card.
- 28: primary and secondary (h / 2).
- 24: the segmented track.
- 22: the coffee row, the scanner's bag.
- 20: the segmented thumb and options, the taste track.
- 18: the small button.

### Spacing

A 4-pt grid, with a screen margin of 24.

Home, top to bottom, in 402 × 874:

1. Status bar, 54.
2. State block, 108 (20 on top, gap 6).
3. The stage, which fills the rest: the lens, 312, centred.
4. Coffee row, 64.
5. Reason slot, 32.
6. Primary, 56, then 8.
7. Pull-up: grabber 36 × 5, line 18, 34 at the foot.
8. Home indicator.

Sheets have padding 0 24 (34 + 8 at the foot), 22 under the head, rows of 56, and a row gap of 10.

### Motion

| what | how |
|---|---|
| a press | spring 600 / 40, mass 1: buttons scale .97, rounds .94, the lens .985; pressed effects swap in 90 ms |
| segmented thumb | slides with spring 520 / 40 |
| taste thumb | spring 600 / 44; snaps to the nearest quarter on release |
| sheets | in and out with spring 420 / 40 · the ink/1 24% scrim fades in 0.22 s · let go of a drag: back with spring 500 / 40 |
| found card | rises from below with spring 420 / 40 |
| the water's reach | the colour's pie sweeps to its new angle: 0.8 s, ease 0.22 0.8 0.2 1 |
| brewing | the frost's arc start follows the progress, live |
| ready to pour | the last of the frost clears: 0.6 s, same ease |
| frost back over (Done, Stop) | the frost fades in: 0.5 s ease-out; it never sweeps backwards |
| reduced motion | all of it instant |

In Figma prototypes, use Smart Animate with Spring, and the custom stiffness and damping above.

## Recipes

### Lens

A component with property `phase` (ready | water | brewing | done | offline) and a text property for the cups.

The frame: 312 × 312, radius 156, clip content, fill glass, effect lens/drop. Inside, bottom to top:

1. **ghost** (water only). The coffee's two ellipses, filled glass/ghost, in a group masked by a pie ellipse 312. Arc
   start = reach − 90°, sweep = the shortfall.
2. **colour.** note/1, then note/2: ellipses filled from the coffee collection, placed per coffee (table below).
   - In water, the group is masked by a pie ellipse 312: Arc start −90°, sweep = waterCups ÷ cups.
   - Offline, it is hidden.
3. **glass.** Ellipse 312, fill white 6%, glass/clear.
4. **frost.** Ellipse 312, fill white 18%, glass/frost.
   - Brewing: Arc start = −90° + 360° × progress, sweep = 1 − progress. Figma measures angles from 3 o'clock, so
     12 o'clock is −90°.
   - Done: hidden.
5. **rim.** Ellipse 312, no fill, glass/rim.
6. **Water only.**
   - The shortfall: an ellipse 298, centred. Arc start = reach − 90°, sweep = the shortfall, Ratio 99%, fill alert
     (a 1.25 ring).
   - The limit: a 1.5 line in alert, round caps, at the reach angle, from r 78 out to r 154.
7. **Brewing only.** The hand: a 1 px line in ink/1 at 28%, from the centre to r 154 at the sweep's edge.
8. **Ready and water.** The face: auto layout, vertical, centred, padding-bottom 4. The cups (figure) over
   "cup" or "cups" (caption).

Note positions in the 312 lens (x, y, diameter):

| coffee | note/1 | note/2 |
|---|---|---|
| Geisha | 0, 0, 187 | 159, 159, 156 |
| Hambela Natural | 3, 59, 243 | 150, 12, 156 |
| Pink Bourbon Thermal Shock | 59, −6, 237 | 22, 147, 162 |

### Coffee mark

- A frame, d 44 (Home's row, other coffees), 56 (found) or 72 (card): radius 50%, clip content, fill glass.
- The same two ellipses, scaled (positions × d / 312), sharp, with no blur.
- On top, an ellipse with a 0.5 inside stroke in ink/1 at 12%.

### Primary

- Auto layout, h 56, fill width, padding 0 28, radius 28.
- Fill: linear #2B2C31 → #141518 at 64%, top to bottom. Text: label, white. Effect: raise/ink.
- Pressed: fill #141518, press/ink, scale .97.
- Disabled: fill tray, text ink/3, press/well. Its reason sits above it in body alert, in a 32 slot.

### Secondary

- The primary's shape. Fill: linear #FFFFFF → #F6F6F7. Text: label, ink/1. Effect: raise/white.
- Pressed: fill #F3F3F5, press/white, scale .97.
- Disabled: fill tray, ink/3, press/well.
- Small ("Use"): h 36, padding 0 18, radius 18.

### Round

- An ellipse frame: 52 (the cups stepper), 36 (close) or 32 (settings rows).
- Fill: linear #FFFFFF → #F6F6F7. Effect: raise/white, with the round drop 0 8 16 −8.
- Icon: Lucide minus, plus or x, at 42% of the size, stroke 1.75.
- Pressed: fill #F3F3F5, press/white, scale .94.
- Disabled: fill tray, icon ink/3, inner 0 0 0 0.5 ink 5%.
- Dark (the scanner's close): fill white 12%, background blur 40, inner 0 0.5 0 0 white 24%, icon white.

### Segmented (Amount)

- The track: auto layout, horizontal, padding 4, radius 24, fill tray, press/well.
- Three options, fill width, h 56, radius 20. Each is the label (label; ink/1 when picked, ink/2 when not) over the
  ml (caption ink/2).
- The thumb: a rectangle, absolute, under the pick. Radius 20, fill linear #FFFFFF → #F7F7F8, lift/thumb.
- An option pressed: fill ink/1 4.5%, inner 0 1.5 3 0 ink 8%.
- Disabled: text ink/3; the thumb #F8F8F9, with only its 0.5 hairline.

### Taste

- "Taste" in body ink/2 over the taste word in title, gap 2.
- The track: h 40, radius 20, fill tray, press/well.
- Five stops, 4 px, ink/3, at 20 + (w − 40) × 0, ¼, ½, ¾ and 1. The middle one marks the coffee's own balance, as a
  2 × 14 bar.
- The thumb: ellipse 32 at y 4, fill linear #FFFFFF → #F6F6F7, lift/thumb (at 14% and 26%).
- Brighter and Richer in caption ink/2, under the ends.

### Settings row

- h 56, a line hairline below (and above the first row).
- Left to right: the name (body ink/1); the value (label ink/1, right-aligned, 18 from the − button); Round 32 − and +,
  gap 10.
- "Back to {coffee}'s preset", shown only when something has changed: a text button in label ink/1 with a 16
  rotate-ccw icon. h 44, radius 22, fill tray when pressed.

### Coffee row (Home's swappable slot)

- Auto layout, horizontal, h 64, padding 0 12, gap 14, radius 22, no fill (tray when pressed). It bleeds 12 past the
  margin, so its text sits on the 24 margin.
- Mark 44 · the name (label) over "roaster · dial-in word" (body ink/2), gap 1 · chevron-right 20 in ink/3.
- Brewing and offline: no chevron, and it can't be tapped.

### Coffee card (the coffee sheet)

Horizontal, gap 16, top-aligned: the mark, 72, then a column with gap 2:

1. The name (title).
2. Roaster · country (body ink/2).
3. Process · altitude (body ink/2).
4. The notes (body ink/1), 10 above.
5. The dial-in line, 8 above: three 6 px dots, gap 4 (on: fill ink/1; off: a 1.25 inside stroke in ink/3), then
   "word · N g left" in caption ink/2.

### Sheet

- The kit's sheet: fill ground, top radius 36, sheet/drop; scrim ink/1 24%; grabber 36 × 5 in ink/1 14%.
- The head: the title (title) and close (Round 36) in a row, its line below in body ink/2, gap 4, 22 below.
- The coffee sheet:
  - "In the machine" and "Your other coffees" in body ink/2, the second with a hairline above.
  - Other coffees as rows: mark 44, the name, roaster · word, and a small Secondary "Use".
  - Primary "Scan a bag" last.

### Pull-up

- A grabber, 36 × 5, ink/1 18%, then the preset line in caption ink/2.
- Brewing and offline: no grabber, the line in ink/3 with a 12 lock icon, and it can't be dragged.

### Scan

- A full-screen sheet, fill camera; the status bar and home indicator in white.
- Close: Round 36 dark, top 64, right 20.
- The frame, 264 × 336, centred at y 150:
  - Four corner brackets: vector, stroke 3 white, round caps, corner radius 24, legs 42.
  - The bag inside it: a rectangle 184 × 268, radius 22, fill coffee/bag.
- The hint, at y 512, in body white 72%: "Hold the bag's front in the frame", then "Reading the label…".
- The shutter: a ring, 76 (inside stroke 3 white), round a 62 white disc (at 40% while it reads).
- Found: the brackets drop to 40%, and a card rises.
  - Fill ground, top radius 36, padding 28 24 42, drop 0 −18 40 −16 black 50%.
  - Mark 56, then the name (title), the roaster, and country · process (body ink/2), gap 16.
  - "Brews at 92 °C, 1:15.5, medium" (body ink/1), 18 above and 20 below.
  - Primary "Use this coffee".
  - "Scan again", a text button in label.
