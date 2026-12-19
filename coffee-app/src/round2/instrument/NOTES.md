# Instrument

A quiet precision instrument: a light bead-blasted aluminium face, three milled gauges, one small status light, mono
figures. What's raised (the card, keys, thumbs) sits on the face. What's milled in (gauges, tracks) sinks into it. One
ink, a red only for the problem, and the light's colours. Every screen holds the fewest things: the state, the gauges,
the coffee, one action.

## Tokens, as Figma holds them

### Colour variables

| Variable | Hex | Job |
| --- | --- | --- |
| alu/face | #E4E5E7 | the face. As a fill: linear 165°, #EAEBED → #E4E5E7 at 45% → #DEDFE2, plus Noise |
| alu/plate | #F0F1F3 | what's raised: the card, keys, thumbs. As a fill: linear 180°, #F4F5F6 → #EDEEF0 |
| alu/sheet | #EDEEF0 | sheets and the pull-up |
| alu/well | #D3D5D8 | what's milled in: the gauges, the tracks, the groove |
| ink/1 | #141518 | words, figures, the gauge fills, the primary key. At 8% it's the hairline, at 6% a disabled fill |
| ink/2 | #53575E | the line under the state, the roaster, a gauge's name (5.8:1 on the face) |
| ink/3 | #80848B | disabled labels and the chevrons only (never text you have to read) |
| white | #FFFFFF | on ink: a key's label, the camera |
| light/ready | #17A35A | Ready, to brew or to pour |
| light/brewing | #2C6AE8 | working: hands off the carafe |
| red | #C8212B | it needs you: the light, the shortfall (at 16%), the reason line (4.5:1 on the face) |
| light/off | #B9BCC0 | unlit: the machine can't be seen |
| scrim | #141518 at 28% | Home behind a sheet |

The bag label colours (from the data) appear only as the bag in the camera.

Why these lights: green is the appliance's "go", and Ready and Ready to pour share it, because in both there's
nothing to wait for (the words and the full carafe tell them apart). Blue means working without sounding like a
warning, and amber is out (no orange anywhere). Red is kept for the one thing that needs your hands, water, so it
shows up only in that state. Offline is an unlit lens: the honest look of a light the app can't reach.

### Text styles (six: two families, three weights)

| Style | Font | Size/line | Tracking | Used for |
| --- | --- | --- | --- | --- |
| Words/Title | Archivo Semibold 600 | 28/32 | −1.2% | the state, a sheet's title |
| Words/Label | Archivo Semibold 600 | 17/22 | −0.3% | keys, the coffee's name, the taste word |
| Words/Body | Archivo Regular 400 | 15/20 | 0 | the line under the state, the roaster, rows, reasons |
| Words/Caption | Archivo Regular 400 | 13/16 | +0.4% | a gauge's name, the slider's ends, a segment's sub line |
| Figures/Large | IBM Plex Mono Regular 400 | 28/32 | −2% | the time left, which stands in for the state while it brews |
| Figures/Reading | IBM Plex Mono Regular 400 | 15/20 | −1% | a gauge's figure, a stepper's value, the total, the cups segments |

All of them use tabular figures (OpenType `tnum`). The mono rule: Plex Mono only for a reading that stands alone. A
number inside words stays in Archivo ("Brew 2 cups", "Ready at 9:44", "Balanced · 94 °C · 1:16.5").

### Effect styles

- **fx/lift** (the coffee card): drop 0 1 1 ink 20% + drop 0 12 26 ink 9% + inner 0 1 0 white 92% + inner 0 −1 0 ink 5%.
- **fx/raised** (secondary key, round key, thumbs, the chosen coffee row): drop 0 1 1 ink 22% + drop 0 4 10 ink 8% +
  inner 0 1 0 white 92% + inner 0 −1 0 ink 6%.
- **fx/pressed**: inner 0 1 3 ink 22% + inner 0 −1 0 white 55% (the fill drops to alu/face).
- **fx/well** (gauges, tracks, groove): inner 0 1 2 ink 18% + inner 0 −1 0 white 75%.
- **fx/ink-key** (primary key): drop 0 1 1 ink 34% + drop 0 8 18 ink 16% + inner 0 1 0 white 16%.
- **fx/ink-pressed**: inner 0 1 3 black 55% + inner 0 −1 0 white 8%.
- **sheet/lift**: drop 0 −1 0 ink 5% + drop 0 −12 36 ink 12%.
- **pull/lift**: drop 0 −1 0 ink 5% + drop 0 −8 24 ink 7% + inner 0 1 0 white 85%.
- **light/lens**: inner 0 −1 1 black 24% + inner 0 1 1 white 35%. Unlit: inner 0 1 1 ink 28% + inner 0 −1 0 white 60%.
- **Noise** (the bead-blast): Figma's Noise effect, mono, small size, about 8% on the face and 6% on sheets. The code
  fakes it with an SVG turbulence in soft-light, so match it by eye.

### Radii

Sheet 32 (top corners) · pull-up 28 (top) · key 28 (a pill at h 56) · quiet key 22 · round key 18 (a circle at 36) ·
card 20 · list track 24 · list row 20 · segmented track 22 (24 when it has a sub line) · thumb 18 (20) · gauge well 18
(a pill) · gauge cell 15 on the outer ends, 5 between cells · finder corners 18 · the bag 16.

### Spacing

Scale 4 · 8 · 12 · 16 · 20 · 24 · 28 · 32. Side margin 24. The light is 10 with a 10 gap, so the text edge is 44 and
the line under the state hangs from it. The state sits 34 below the status bar and keeps two lines (h 40) for its
line, so the gauges never move between states. Under a gauge: figure 14, name 2. The action slot: a reason line
(min h 20) with 20 above and 12 below, then the key.

### Motion

- Press: keys scale .98, round keys .94, the carafe gauge .97, the card .985, in 100 ms ease-out (the card in 120).
- Segmented thumb: slides 280 ms, cubic-bezier(.2, .8, .2, 1). Slider thumb: 160 ms on the same curve, snapping to
  tenths.
- Gauge fill: a level change eases 700 ms, cubic-bezier(.2, 0, 0, 1). While brewing there's no easing: the fill
  follows the brew.
- Sheets (kit): spring 420/40, scrim fades 220 ms, a drag that lets go springs back at 500/40.
- The found card: from y +80 and 0% opacity, spring 420/40.
- The light breathes (opacity 100 → 50%, 2.4 s ease-in-out) only while brewing.
- Reduced motion: all of it instant, and no breathing.

## Recipes

**Gauge.** A component with variants for kind (water, beans, carafe) and state (ready, water, brewing, done,
offline). The well is a frame 36 × 280, radius 18, alu/well, fx/well, clip content. Inside it, a vertical auto layout,
bottom-up, padding 3 and gap 3, holds the cells: one cell for water and for beans, one cell a cup for the carafe. Each
cell is white 34% with inner 0 1 1 ink 6%, radius 5 (15 on the outer ends), clip content. The fill is a rectangle
ink/1 pinned to the bottom with inner 0 1 0 white 16%. Bind its height to a number variable (water/level, beans/level,
carafe/fill) so one component covers every reading. Water reads against 1.5 L, beans against 300 g, the carafe against
this brew. In a brew, the beans go while it heats (that's when it grinds), the water drains as the carafe fills, and
nothing moves back at Ready to pour. Low water adds the need line: a rectangle 64 × 2 (14 past each side), red, radius 1, at the height this
brew needs. Between the level and that line sits the shortfall, red 16%. Offline: the well and the figure at 45%, and
the figures become dashes ("–.– L", "–– g", "– of 2 cups"). Under the well, Figures/Reading 14 below, then
Words/Caption ink/2 2 below. The carafe gauge is the cups control: in Ready and Low water its figure carries a 13 px
chevrons-up-down in ink/3, and a tap opens the brew sheet.

**Status light.** An ellipse 10 × 10 filled with a light variable plus light/lens. Variants: ready, brewing, alert,
off. To breathe while brewing, use an after-delay Smart Animate loop between 100% and 50%.

**State line.** A horizontal auto layout, gap 10: the light, then Words/Title. While brewing, the title is the time
left in Figures/Large. Under it sits Words/Body ink/2, indented 20, in a fixed h 40 box.

**Coffee card.** A horizontal auto layout, padding 16 16 16 20, gap 12, radius 20, the plate gradient, fx/lift. A text
stack (gap 2) holds the name in Words/Label and "roaster · dial-in word" in Words/Body ink/2. A chevron-right 18 (stroke 2) in
ink/3 sits at the end. Pressed: scale .985, and the drops shrink to 0 1 1 ink 18% + 0 4 10 ink 7%. A tap opens the
coffee sheet.

**Keys.** Primary: h 56, radius 28, ink/1 with a linear white 7% → 0% on top, fx/ink-key, Words/Label in white.
Pressed: plain ink/1, fx/ink-pressed, scale .98. Disabled: ink/1 6%, no effect, label ink/3. Secondary: the plate
gradient and fx/raised, label ink/1. Pressed: alu/face and fx/pressed. Quiet: h 44, no fill, label ink/1. Pressed:
ink/1 6% at radius 22. Round: 36 circle, the plate gradient, fx/raised, a lucide icon 16 at stroke 2.25. Pressed:
scale .94 and fx/pressed. At the end of its range: ink/1 6% with the icon in ink/3. One primary key per screen at most.

**Segmented control.** The track is a horizontal auto layout, h 44 (60 with a sub line), padding 4, radius 22 (24),
alu/well, fx/well. The thumb is absolute, (track − 8) / n wide, radius 18 (20), the plate gradient, fx/raised. The
options fill equally. Labels are Words/Body (cups in Figures/Reading), with sub lines in Words/Caption. The chosen
label is ink/1, the others ink/2, with subs in ink/3 (ink/2 when chosen). Pressed thumb: alu/face and fx/pressed.
Disabled: the layer at 50%, the thumb flat white 40%.

**Stepper row.** A horizontal auto layout, h 60, hairline on top (ink/1 8%), label in Words/Body. The stepper is round
−, a value in a fixed 112 width (Figures/Reading, or Words/Body for the grind's words), round +.

**Taste slider.** The groove is h 6, radius 3, alu/well, fx/well. Eleven ticks of 1 × 4 in ink/3 55% sit 9 below
centre. The middle tick is the coffee's own: 1 × 7 in ink/2. The thumb is a 28 circle with the plate gradient and
fx/raised (while dragging, its far drop is 0 8 18 ink 12%). The ends read "Brighter" and "Richer" in Words/Caption
ink/2. The taste word, in Words/Label, sits right of "Taste".

**Pull-up.** Radius 28 on top, alu/sheet, pull/lift. The grabber is 36 × 5, radius 3, ink/1 20%. Under it, the preset
line in Words/Body ink/2, centred. Locked while brewing or offline: the line goes to ink/3, the grabber to 40%.

**Sheets.** Radius 32 on top, alu/sheet with Noise, sheet/lift, over the scrim. The grabber is 36 × 5 in ink/1 18%.
Body padding is 4 24 0: the title in Words/Title (the settings sheet's title is the coffee's name, balanced), a sub in
Words/Body ink/2, blocks 28 apart. Every sheet ends on the same line: the reason slot, then one key 34 above the
bottom. The settings sheet holds its reset slot (76) empty until something changes, so it never jumps.

**Coffee list.** A pick-one in a track: padding 4, gap 4, radius 24, alu/well, fx/well. Rows are h 72, padding
14 16 14 18, radius 20, with the name in Words/Label and "roaster · dial-in word" in Words/Body ink/2. The coffee in
the machine is raised (the plate gradient, fx/raised) with a check 18 in ink/1, and it's listed first.

**Scanner.** A full sheet in ink/1. Close: a 36 circle in white 12% with background blur 12 and inner 0 1 0 white 14%,
an X 18 in white. The finder is 264 × 320 with four corner brackets, 30 × 30, 2 px in white 88%, radius 18. The bag is a
184 × 236 rectangle, radius 16, in the bag's label colour (no photo). The hint is Words/Body in white 72%. The shutter
is a 76 ring (inside stroke 3, white 92%) around a 60 white disc that presses to .9. Found: a bottom plate, radius 32,
alu/sheet, rises with the found spring. It holds the name in Words/Title, then roaster and "country · process" in
Words/Body ink/2, a hairline, "Brews at 92 °C, 1:15.5, medium" in Words/Body, the primary "Use this coffee", and a
quiet "Scan again".
