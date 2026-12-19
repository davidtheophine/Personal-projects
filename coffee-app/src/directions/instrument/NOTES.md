# Instrument

Precision you can feel.

The phone is the machine's face: one sheet of bead-blasted aluminium with everything printed straight onto it in one
ink, lowercase, the way a Braun panel is silk-screened. Only three things stand off the face: the keys (machined caps
that travel and latch), the lamp (one bi-colour LED, the only colour on the screen) and the scales (rulers whose every
tick is a unit: a cup, ten seconds, a detent). Figures are mono and tabular; words are a narrow grotesk. Nothing is
photographed: the metal is a fill, a linear light and fine mono noise; depth is a contact shadow plus a faint wide one,
only on caps that stand up.

Why green: the lamp means "the machine is on and doing what you asked" (ready, brewing). It turns red only when it needs
you (water). No other hue appears in the UI; the roasters' label colours live only on the bag art.

## Tokens (Figma variables, collection `instrument`, one mode `aluminium`)

### Colour
| Variable | Value | Job |
| --- | --- | --- |
| `alu/face` | `#DEDFE1` | the face, everywhere (bead-blasted) |
| `alu/face-light` | `#E5E6E8` | the light end of the face's linear light (top-left) |
| `alu/face-dark` | `#D6D7DA` | its far end (bottom-right) |
| `alu/sheet` | `#E7E8EA` | a plate lifted over the face (the Brew sheet) |
| `alu/cap` | `#ECEDEF` | the top of a raised aluminium key |
| `alu/well` | `#CDCED1` | a recess milled into the face (key wells, level slots) |
| `anod/black` | `#18191B` | the one primary key's anodised cap |
| `anod/black-face` | `#232427` | its dished face |
| `ink/1` | `#131416` | printed ink: titles, figures, actions |
| `ink/2` | `#45474B` | body |
| `ink/3` | `#75787D` | metadata, scale ends |
| `ink/4` | `#A4A7AB` | disabled, the unfilled part of a scale |
| `ink/on-black` | `#F2F3F5` | the label printed on the black key |
| `lamp/on` | `#1FCB64` | the LED lit: ready, brewing (and the machine's ring) |
| `lamp/alert` | `#E3263A` | the LED when it needs you (no water) |
| `lamp/off` | `#B8BABD` | the LED dark |
| `scrim` | `#131416` @ 26% | the face behind an open sheet |

### Type (text styles)
| Style | Font | Size/line | Tracking | Job |
| --- | --- | --- | --- | --- |
| `word/title` | Instrument Sans 600, wdth 75 | 48/46 | -0.02em | the bag's name (Pink Bourbon wraps on words) |
| `word/heading` | Instrument Sans 600, wdth 80 | 28/32 | -0.01em | a sheet's title, "ready to pour" |
| `word/label` | Instrument Sans 600, wdth 85 | 17/22 | 0 | the lamp's state word, key labels |
| `word/body` | Instrument Sans 500, wdth 88 | 15/20 | 0 | roaster, notes, reasons (ink/2) |
| `word/print` | Instrument Sans 500, wdth 85 | 13/16 | 0.005em | lowercase scale labels printed on the face (ink/2, ink/3) |
| `fig/display` | IBM Plex Mono 300 | 92/92 | -0.06em | the figure of the moment: time left, ready time |
| `fig/cell` | IBM Plex Mono 400 | 22/26 | -0.03em | a value cell (94 °C, 1:16.5, 45 s), its unit in the grotesk |
| `fig/inline` | IBM Plex Mono 400 | 0.93 em | -0.02em | every figure inside a line of words ("500 ml water · 30 g beans") |
| `fig/key` | IBM Plex Mono 500 | 16/16 | 0 | figures on the cup keys |

All figures `font-variant-numeric: tabular-nums`. No uppercase anywhere: labels are lowercase, as printed.

### Effects (effect styles)
| Style | Stack |
| --- | --- |
| `alu/bead-blast` | fill linear 135° `alu/face-light` → `alu/face-dark`; Noise mono, size 0.6, density 100%, opacity 9% (blend soft light) |
| `alu/well` | inner shadow 0 1 2 #000 22%; inner shadow 0 -1 0 #FFF 70% (the lip catching light) |
| `key/raised` | drop 0 1 1 #000 26% (contact); drop 0 6 14 #000 9% (wide); inner 0 1 0 #FFF 90% (top chamfer); inner 0 -1 1 #000 10% |
| `key/pressed` | drop none; inner 0 1 3 #000 22%; 3D translateZ -10 under perspective 600 (soft keys -3) |
| `anod/raised` | drop 0 1 1 #000 40%; drop 0 8 18 #000 16%; inner 0 1 0 #FFF 16% (chamfer); Noise mono 0.5, 6% |
| `lamp/lens` | inner shadow 0 -1 1 #000 30%; stroke 1 inside #000 22%; a 3 px #FFF 85% specular dot at 10:30. No outer glow |
| `sheet/lift` | drop 0 -1 0 #000 6%; drop 0 -12 32 #000 10% |

### Radii
`radius/sheet` 36 (top corners only) · `radius/key` 10 (raised keys; concentric 14 for their wells, gap 4) ·
`radius/slot` 4 (level slots) · round keys and the lamp are circles.

### Spacing
4 · 8 · 12 · 16 · 24 · 32 · 48. Page margin 24 on every screen; every text block shares the 24 left edge.

### Motion (Motion styles)
| Style | Value | Where |
| --- | --- | --- |
| `key/travel` | spring stiffness 900, damping 40, mass 1 (≈70 ms, no overshoot) | every key press, z 0 → -10 |
| `key/latch` | spring 600 / 30 | a key that stays down (brewing, cups) |
| `detent` | spring 700 / 26 (one small overshoot: the tick) | the taste pin landing on a stop |
| `sheet/open` | spring 420 / 40 | the Brew sheet rising; close 220 ms cubic(0.4, 0, 0.6, 1) |
| `lamp/breathe` | 2.4 s ease-in-out loop, opacity 0.55 ↔ 1 | the lamp while brewing, the only loop |
| `figure/arrive` | 240 ms cubic(0.2, 0, 0, 1), y 6 → 0, opacity 0 → 1, once | "ready to pour" |

Reduced motion: travel and latch become instant (state still shows by the cap's shadows); the lamp holds at full.

## Elements, as Figma recipes

Plex Mono because its zero is dotted, not slashed (every bundled mono marks the zero; the dot reads calmest at 92 px).
Commas inside a figure are set in the grotesk so "1,750" doesn't open up; " · " separators get 0.35 em each side in ink/3.

- **Home**: 24 margin. Header (Ondo, Kitchen in ink/3; "scan a bag" soft key) at 64. The readout from 132: the bag
  (`word/title`, roaster, notes, origin, the dial-in word) with its bag art at the right; or, when there's a time,
  the bag as one line over the `fig/display` figure (time left, the ready time) and its word. Two groups: the coffee
  at the top, the machine docked 26 above the panel (bottom 250) and identical in every state: the recipe cells it
  will brew at this taste (°C, ratio, bloom, grind), then water, beans, descale. The panel at 652: lamp + state word, then the reason or the cups·taste soft key on the left
  edge; the Brew key at the right, thumb height. Done: "Ready to pour." at 60/56 wdth 75, then the taste check.
- **Brew key** (the primary, once per screen): circle 128 in a milled well 144 (`alu/well`). Cap: linear 180°
  #2C2D30 → `anod/black`, `anod/raised`; a dished face inset 7%, linear 180° #0F1012 → #2A2B2F (dark top, light
  bottom = concave), Noise mono 10% screen. Label `word/label` in `ink/on-black`. **Pressed**: `key/pressed`, face
  darker with inner 0 2 4 #000 60%. **Brewing**: latched (z -8 held), label "stop", lamp breathing beside it.
  **Disabled**: the cap turns bare `alu/face`, flush, no drop; label `ink/4`; the reason printed beside it in
  `word/body` ink/1 and the lamp red. Scheduled: label "brew now".
- **Soft key** (secondary): auto layout h, padding 10/16, gap 6, min h 44, `radius/key`, fill linear 180° #F1F2F4 →
  `alu/cap` → #E4E5E8, `key/raised`; pressed or latched: fill `alu/well`, `key/pressed`, z -3.
- **Cup keys**: 8 soft keys, 48 high, gap 6, `fig/key`. The chosen one latched; readout beside "500 ml water ·
  30 g beans" (1 L and up in litres).
- **Taste arc**: circle r 480, centre 78 + r below the frame top; the scale spans ±asin((w/2 − 44)/r). 41 ticks
  (every 0.025), 11 detents (every 0.1: 10 long, 1.5 stroke). Tick length base + 20 × e^−((t−pin)/0.07)², opacity
  0.2 → 1 the same way; the pin an `ink/1` needle 2 × 50. Its word (`word/label`) rides a concentric path r + 56,
  centred on the pin (Figma: text on path); "brighter" and "richer" on r − 24 under the ends (`word/print` ink/3);
  a 2.5 dot at 55% under the centre = the bag's dialled-in balance. Engaged: σ 0.1, rise 28. Pin moves on `detent`.
  Under it, the numbers the machine worked out ("93 °C · 1:16.9 · medium-fine").
- **Lamp**: bezel 16 (`alu/well`, `alu/well` shadows), lens 11, `lamp/lens`. off, on, breathe, alert.
- **Level**: grid 56 | 1fr | 84. Ticks 1 × 6 printed above a 6 high slot, one per cup (beans: every 4th long);
  ticks past the level at 45%. Fill linear 180° #2A2B2E → `ink/1`. Figure in the grotesk with `fig/inline`; low adds
  the word "low" in `word/label`. Tap the low water level to refill (the tank sensor, in the prototype).
- **Stage ruler**: tick every 10 s (y 10–16), stage bounds 1.5 × 14, pour's four pulses as 1.75 dots at y 6; elapsed
  ink 90%, the rest 28%; a 4 high slot filled to now; a 2 px needle at now; stage names under their spans, the
  current one ink/1.
- **Brew sheet**: plate top 172, `radius/sheet` top, linear 170° #EBECEE → `alu/sheet` → #DFE0E3 + Noise,
  `sheet/lift`, over `scrim`; grabber a milled slot 40 × 5. Inside: "Brew" `word/heading` + bag line, close round
  soft key 40; now | tomorrow 7:00 slide switch; cups; the arc full bleed; the summary on the left edge. Its Start key
  is drawn above the sheet on the exact spot of Home's Brew key, so the sheet rises around a key that doesn't move.
- **Slide switch**: track 56 × 24 milled, thumb 28 × 20 raised; the words either side, the chosen in ink/1, the other
  ink/3. Thumb on `key/latch`.
- **Bag card**: plate radius 20, fill linear 170° #EFF0F2 → `alu/cap` → #E3E4E7, `key/raised`; dial-in word top
  left, the bag art 88 top right, name `word/heading` (wraps on words), roaster, notes, origin, three value cells.
- **Bag art**: a flat pouch 80 × 104 in the label colour, heat seal band 8% black, the motif in the label ink, a side
  shading linear 90° (12% black → 0 → 6% white → 14% black); drop 0 1 0.5 22% + 0 6 10 10%.
- **Machine**: front elevation in flat linear fills only: smoked glass hopper with beans and an aluminium lid, the
  clear tank behind with its water, the column, the round control with its 1.6 state ring (lamp colour, or 40% while
  pairing), the carafe in its bay, the base, a 2 px contact shadow.
- **Live Activity**: an aluminium plate radius 24 on the lock screen: lamp + "brewing", `fig/display` at 56, the stage
  word and bag, the stage ruler 342. The compact Island: the lamp and the time, nothing else.
- **App icon**: the face with the Brew key (96, no label) centred and the lit lamp at 1:30.
- **Taste check**: "How was the Hambela?" `word/label` + "optional"; three latching soft keys too bright | just
  right | too rich; the answer prints what the next cup will do.
