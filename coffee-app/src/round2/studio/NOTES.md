# Studio

## The language

Things you could hold, on white. The coffee in the machine is one card, lifted off the page like a printed label, and
it carries the state. The buttons are soft and matte: a slight top light, a tight contact shadow plus a faint wide one,
and they press in (scale .97, the shadow pulls tight). One near-black ink in three strengths and true greys. There is
no product hue: the coffee's label colour is the only colour, and a clear red appears only when the water is short.

## Home (402 × 874)

| Part | Where | Notes |
| --- | --- | --- |
| The state | top 76, left 24 | Title, then one Body line in ink/2 (balanced wrap) |
| The card | 354 × 388 at (24, 182) | a tap opens the coffee sheet (not while brewing) |
| The cups | top 594 | stepper: − 2 cups / 500 ml +; a tap on the number opens the brew sheet |
| The reason | top 666 | red Label, low water only; a tap refills |
| The action | top 700, 56 tall | Brew 2 cups · the same, disabled · Stop (secondary) · Done · Try again / Connecting… |
| Settings | the foot, 44 up | the kit's pull-up with the preset line in Caption |

The card in each state:

| State | The card |
| --- | --- |
| Ready | the label colour, at rest (`lift/card`) |
| Low on water | only the share the tank covers stays solid, at the foot; the rest is a dashed red ghost; type above the line turns ink/1 |
| Brewing | `coffee/deep` rises from the foot with the brew; the type it reaches turns `coffee/deep-ink` |
| Ready to pour | full of `coffee/deep`, picked up: `lift/card-up`, y −4 |
| Offline | flat: fill well, no shadow, type ink/2 and ink/3 |

The stepper stays in place in every state, locked (rounds in the well, value ink/2) while brewing, ready to pour and
offline, so a change of state moves only the card and the button.

## Tokens, as Figma holds them

### Colour variables

Collection **studio** (one mode):

| Variable | Hex | Job |
| --- | --- | --- |
| ground | #FFFFFF | the page, sheets, raised white buttons |
| ink/1 | #141414 | titles, values, actions, the primary button |
| ink/2 | #6B6B6B | supporting lines, row labels |
| ink/3 | #A3A3A3 | disabled and locked; the sizes not picked |
| well | #F1F1F1 | tracks, a disabled button, the card offline |
| line | #EBEBEB | hairlines between rows |
| red | #E0242B | low water only: the shortfall, its reason |

Collection **coffee**, a mode per coffee (set the mode on the card, the swatch, the scanner):

| Variable | Geisha | Hambela Natural | Pink Bourbon Thermal Shock | Job |
| --- | --- | --- | --- | --- |
| coffee/label | #F2D649 | #4B3FD9 | #F0468C | the card at rest (the bag's label) |
| coffee/label-ink | #141414 | #FFFFFF | #141414 | type on the label |
| coffee/deep | #E6C200 | #3420B8 | #C80C6C | the brew rising in it; the card full |
| coffee/deep-ink | #141414 | #FFFFFF | #FFFFFF | type on the deep tone (Pink's turns white: black fails on #C80C6C) |

### Text styles: 5, Inter only, Regular 400 and Semibold 600, tabular figures on all

| Style | Spec | Job |
| --- | --- | --- |
| Title | Semibold 600 · 30/36 · −2% | what the machine is doing; a sheet's title |
| Name | Semibold 600 · 24/28 · −1.5% | the coffee on its card; the cups; the taste word |
| Label | Semibold 600 · 17/22 · −1% | buttons, values, a coffee in a list |
| Body | Regular 400 · 16/22 · 0 | supporting lines, roasters, row labels |
| Caption | Regular 400 · 13/18 · 0 | the preset line, the total, the slider's ends |

### Effect styles (drop shadow x y blur spread, black at the %; "inner" is an inner shadow)

| Style | Layers |
| --- | --- |
| lift/card | 0 1 2 0 14% · 0 18 36 −14 24% |
| lift/card-pressed | 0 0.5 1 0 16% · 0 8 16 −10 22% |
| lift/card-up | 0 2 4 0 10% · 0 16 28 −12 24% · 0 40 64 −28 36% |
| lift/ink | inner 0 1 0 0 white 14% · 0 1 2 0 24% · 0 10 22 −10 36% |
| press/ink | inner 0 2 5 0 55% · inner 0 0 0 0.5 30% · 0 0.5 1 0 16% |
| lift/white | inner 0 0 0 0.5 8% · 0 1 2 0 12% · 0 8 18 −10 22% |
| press/white | inner 0 1 3 0 14% · inner 0 0 0 0.5 7% |
| well | inner 0 1 2 0 9% · inner 0 0 0 0.5 4% · inner 0 −1 0 0 white 90% |
| sheet | 0 −0.5 0 0 8% · 0 −1 3 0 4% · 0 −10 28 −12 16% |

### Radii, spacing, motion

- Radii: card 28 · pill 28 (h 56) · segmented 22, its thumb 18 · sheet 36 · swatch 10 · the bag in the camera 22.
- Spacing: page and sheet margins 24 · sheet sections 24 apart · preset rows 60 tall · coffee rows 76 tall.
- Motion: one spring, cubic-bezier(.25, 1.3, .5, 1). Press in 90 ms, release 260 ms. The level rises over 700 ms
  (ease-out), the water cover 420 ms, the segmented thumb slides 380 ms, the picked-up card lifts 520 ms. The found
  card rises on a spring (stiffness 380, damping 38). Reduced motion: none of it.

## Each element in Figma

- **The card** (component; variant State = Ready, Low water, Brewing, Ready to pour, Offline). Frame 354 × 388, radius
  28, clip content. Layers, bottom to top: *Solid* (rectangle, `coffee/label`, `lift/card`), *Level* (rectangle pinned
  to the bottom, `coffee/deep`, inner shadow 0 1 0 white 22%), *Type* (auto layout, bottom-left, padding 22/24/24,
  gap 4: Name, then Body at 72%, both `coffee/label-ink`). For the ink switch, duplicate *Type* in `coffee/deep-ink`
  and mask it with a rectangle the height of *Level* (Use as mask). Bind *Level*'s height and its mask's height to one
  number variable (`card/level`, 0–388), so one number sets the brew.
- **The water ghost.** Behind *Solid*, a 354 × 388 rectangle, radius 28, fill red 4%, stroke red 1.5, dashes 7 gap 5,
  round caps. *Solid* sits at the foot with radius 0 0 28 28 and its height bound to `card/cover`. The type above the
  line is an ink/1 copy, masked to the ghost.
- **Pills** (variants Kind × State: Rest, Pressed, Disabled, Busy). Auto layout, h 56, padding 0 28, radius 28, Label.
  Primary: linear gradient #2B2B2B → #141414 at 72%, `lift/ink`; pressed: fill ink/1, `press/ink`, 97%. Secondary:
  gradient #FFFFFF → #F6F6F6, `lift/white`; pressed: #F2F2F2, `press/white`. Disabled: well, `well`, ink/3. Busy: the
  pressed primary, its label white 72%. Quiet: Label, ink/1, no fill (Scan again).
- **Round** (48 on Home, 36 in rows, 40 glass on the camera): the secondary's fill and effects; Lucide minus, plus, x at
  20 (16 under 44), stroke 2. Pressed 94% with `press/white`; disabled: well, `well`, ink/3. Glass: white 14%, an inner
  hairline white 24%, background blur 20.
- **Stepper** (variants Rest, At the end, Locked): auto layout, gap 16: Round −, the value (Name over Caption, 132 min),
  Round +.
- **Segmented** (variants: the picked index × Rest, Pressed, Disabled): frame fill well, `well`, padding 4, radius 22;
  the thumb is absolutely positioned (radius 18, gradient #FFFFFF → #F8F8F8, `lift/white`), items Label over Caption.
- **Taste**: track 10 tall, radius 5, well with `well`; a notch 2 × 22 in ink/3 at the middle (Balanced); the change
  from it, 4 tall in ink/1, from the notch to the thumb; thumb 32, gradient white, a small lift.
- **Rows**: a coffee is the swatch (40 × 52, radius 10, `coffee/label`), Label over Body (ink/2), and a check in ink/1
  on the one in the machine; a preset row is Body, Round 36 −, the value (Label, 118 wide, centred), Round 36 +.
  Hairlines in `line` between rows.
- **Sheets**: the kit's sheet, fill white, radius 36 on top, effect `sheet`; behind it, Home under a white 58% wash
  (no blur); grabber 36 × 5, black 14%.
- **The scanner**: a full-screen frame, fill #111111. Viewfinder corners: one vector, stroke white 55%, 3, round caps
  (white while reading, 28% once found). The bag: a rectangle 216 × 288, radius 22, `coffee/label`, rotated −6° while
  aiming, then square. The hint in Body, white 72%. The shutter: a ring 80 (inner stroke 3, white 90%) around a 64 disc
  (#FFFFFF → #ECECEC). Found: a white panel, radius 36 on top, with the card at 208 tall, the "Brews at" line, Use
  this coffee and Scan again.

## Doubts

- Brewing's state line reads "2:48 left" (the brief's copy is "2:48"), so the number reads as the time remaining.
- Long names: "Back to the bag's preset" when the coffee's name runs over 18 characters ("Back to Geisha's preset"
  otherwise).
- The scrim is a white wash, not iOS's dark dim: a dark dim turns the yellow card olive.
- For Geisha, Ready to pour and Ready lean on the deeper yellow plus the lift; the state line carries the rest.
