# Taste you can see

The interface is the coffee.

A white cup seen from straight above, on a pale table, as on a cupping table. The coffee in it is the hero and the
control: its tone is the taste (a thin, translucent red-brown for brighter; near-black for richer), you drag across
it to change that, a touch sends a ripple, and while it brews the coffee rises in the cup and each pour leaves a ring
round it. Words sit on the table around the cup, the tasting notes set on its arc. Everything else is quiet: true
greys, one serif for the coffee, one sans for the machine. The coffee's own colour is the only colour, and it is
physics, not a swatch.

## Tokens (Figma variables)

### Colour: neutrals

| Variable | Value | Use |
| --- | --- | --- |
| `table` | `#EDEDED` | the ground: the table the cup sits on |
| `sheet` | `#FFFFFF` | sheets and white frames |
| `ink/1` | `#141414` | titles, values, actions |
| `ink/2` | `#5E5E5E` | body, bylines, notes |
| `ink/3` | `#969696` | chevrons, disabled label |
| `hairline` | `#D2D2D2` | meter tracks, close ring |
| `ring/done` | `#141414` 20% | a finished pour's ring |
| `ring/now` | `#141414` | the ring drawing, and its pin |
| `scrim` | `#0E0E0E` 26% | Home under a sheet |
| `disabled/fill` | `#E2E2E2` | Brew when it can't |

### Colour: the coffee, one mode per bag (`geisha`, `hambela`, `pink`)

The coffee is an absorption (Beer–Lambert) per unit depth, in linear RGB: `σ = density × taste × (1, g, b)`, with
`taste = 0.75 × 5^strength` (0 brighter … 1 richer). `tone.ts` is the source; the shader takes `σ` as `uSigma`.

| Mode | g | b | density | `coffee/thin` (taste .5, depth .2) | `coffee/deep`, the button (depth .8) |
| --- | --- | --- | --- | --- | --- |
| geisha (washed, tea-like) | 2.25 | 2.95 | 1.05 | `#AE725A` | `#320702` |
| hambela (natural, wine-dark) | 2.8 | 2.9 | 1.75 | `#8B3330` | `#110000` |
| pink (bright, rose-red) | 2.6 | 2.75 | 1.2 | `#A65A55` | `#280202` |

Checked: every tone sits at hue 0–19° (orange starts near 25°), from a thin red-brown to near-black.

### Text styles

| Style | Font | Size / line | Tracking | Use |
| --- | --- | --- | --- | --- |
| `coffee/name` | Newsreader 400 | 40 / 42 | −2.2% | the bag on Home (wraps at word breaks, balanced) |
| `coffee/sheet` | Newsreader 400 | 30 / 33 | −2% | the bag on the sheet |
| `coffee/moment` | Newsreader 400 | 34 / 38 | −2% | Ready to pour |
| `coffee/stage` | Newsreader 400 | 24 / 28 | −1% | Pour 2 of 4, Ready in 9 h 12 min |
| `coffee/taste` | Newsreader 400 | 26 / 30 | −1.5% | Balanced, How was the Geisha? |
| `coffee/notes` | Newsreader italic 400 | 15 | 0 | the notes, on the arc (text on path) |
| `figure/in-cup` | Inter 300 | 42 / 46 | −3.5% | the time printed on the coffee, tabular |
| `ui/action` | Inter 500 | 17 / 22 | −1% | buttons |
| `ui/row` | Inter 500 | 16 / 22 | 0 | 2 cups · Balanced ›, the cups count |
| `ui/body` | Inter 400 | 15 / 20 | 0 | bylines, when |
| `ui/value` | Inter 500 | 17 / 22 | −1% | levels, tabular |
| `ui/caption` | Inter 400 | 13 / 18 | 0 | level names, the recipe line, arc words (500) |

### Effects

| Style | Recipe |
| --- | --- |
| `lift` (the primary) | drop shadow 0 1 1.5 #000 22% + drop shadow 0 10 22 −10 #000 30% |
| `cup/shadow` | in the shader: a tight contact ring (≈3 px, 14–32%, darker away from the window) + a wide soft one offset (0.19, −0.25) rim radii (17%); as Figma effects on a cup layer: drop shadow 0 0 3 30% + 6 10 28 14% |
| `sheet/scrim` | a layer under the sheet, fill `scrim` |
| `live-activity` | background blur 30, fill #2C2C2C 72% |

### Radii and space

Radii: pill 999 (buttons), sheet 30 (top corners), close 50%, swatch 12. Space: page margin 24; 4 · 8 · 12 · 16 · 24
· 32 · 48. Home's cup is 396 (rim 132) centred at y 416; the sheet's cup is 300 (rim 100). A cup canvas spans ±1.5
rim radii, so its rim is a third of its width.

### Motion

| Name | Spec |
| --- | --- |
| `press` | spring stiffness 700, damping 40 (scale .97), shows within 120 ms |
| `sheet/in` | spring 420 / 40 from y +700; `sheet/out` spring 520 / 46 (quicker out); scrim 200 ms fade |
| `taste` | the shader's tone eases 22% a frame toward the hand (≈120 ms), then snaps to the nearest stop on release |
| `level` | the coffee rises 8% a frame toward the brew's level |
| `ripple` | ring out at 0.62 rim radii/s, a 70 rad/unit wave train and a smaller one behind, fades exp(−1.1 t) |
| `pour-ring` | stroke radius rim+2 → rim+22, opacity 0 → 1 → .3, 2.4 s, cubic .16, 1, .3, 1 |
| reduced motion | no ripples, the tone and level jump, springs become fades (MotionConfig `user`) |

## The shader (`cupShader.ts`)

One fragment shader draws the cup: the rounded glazed lip (Lambert, the window's gloss, Fresnel), the bowl's inner
wall with the rim's soft shadow inside it, the coffee (refraction to the glaze under it, Beer–Lambert through the
depth; a part-filled cup keeps the full cup's tone), the window's reflection (a crisp two-pane rectangle mapped
through the camera, so ripples bend it), a meniscus rising up the wall, a few bubbles at the edge, and the cup's
shadow on the table, premultiplied so the page's ground shows through. Uniforms: `uLevel`, `uSigma`, `uRipple[4]`,
`uTime`, `uCalm`, `uBubbles`, `uSeed`, `uSamples`, `uShadow`.

- Live: `CupCanvas` (one at a time: Home's, the sheet's, or the motion specimen's on the board), drawn only while
  something moves, paused off-screen (IntersectionObserver), with the still as its fallback.
- Stills: `node src/directions/liquid/render-cups.mjs` renders every still into `assets/` at 2× (3×3 supersampled)
  in Chrome on the GPU; `preview-cups.mjs` makes a contact sheet; `drive-live.mjs` drives the live phone.

In Figma: a shader fill on a circle frame (custom shader, the same uniforms as parameters, `uSigma` bound to the
coffee mode's variables); Motion keyframes `uLevel` and `uRipple`.

## Elements, as Figma recipes

- **Home**: frame 402 × 874, fill `table`. Status bar in ink. "Ondo" (Inter 600 15) + "Kitchen" ink/2 at 24, 64.
  The bag `coffee/name` at 24, 98, byline `ui/body` ink/2. The cup (shader fill) 396, centred at y 416; the notes in
  `coffee/notes` on a text path concentric with the rim (+16), centred on top. At rim + 62: `2 cups · Balanced ›`
  (ui/row, chevron ink/3), a hug pill 8/10/8/14 that opens the sheet (tapping the cup does too). Levels at y 694,
  two columns, gap 28. Brew at bottom 40.
- **Brew button**: auto layout, h-pill 56, fill `coffee/deep` of the mode, label ui/action white, effect `lift`.
  Pressed: scale .97 spring 700/40, fill +50% light, the lift drops to 0 1 1. Disabled: fill `disabled/fill`, label
  ink/3, no shadow, and the reason above it (droplet 14 + Inter 500 15, ink): "Add water to brew 2 cups". Brewing:
  it becomes the quiet pill, stroke 1 inside #C9C9C9, a 10 square + "Stop".
- **Brewing**: the same frame; the cup's `uLevel` follows the brew, the time printed on the coffee (`figure/in-cup`,
  white 94%); bloom rings: hairline circles at rim + 15, 22, 29, 36, 43 (the bloom, pours 1–4), finished ones in
  `ring/done`, the current one an arc from 12 o'clock in `ring/now` 1.25 with a 5.5 dot at its head. The stage under
  it (`coffee/stage`), cups · taste in ink/2.
- **Scheduled**: the cup empty (`uLevel` 0), "Tomorrow" in Newsreader italic and "7:00" in `figure/in-cup` ink,
  printed in the bowl; "Ready in 9 h 12 min"; the primary is "Brew now".
- **The cup ready**: the cup full and still (one ripple, live); "Ready to pour" `coffee/moment`; quiet "How was it?".
- **Brew sheet**: from y 92, fill `sheet`, radius 30 top, grabber 36 × 5 #D6D6D6; `scrim` over Home. Header: name
  `coffee/sheet` + roaster, close 36 circle stroke `hairline`. The taste cup (300) and its arc; the taste word and the
  recipe line (°C · ratio · grind, tabular, ink/2). The cups row; Now | Tomorrow, 7:00 (chosen: ink 500, underline
  1.5); the primary at bottom 40.
- **Taste control**: the cup is the slider (drag across it, right is richer; arrow keys step .25). Under it a wide
  shallow arc (radius rim + 322 from a centre 300 above the cup's), 30° wide: a hairline track at 14%, five stops as
  radial ticks 6 → 15 long and 20% → 80% ink toward the pin (an 8 dot, ink); "Brighter" and "Richer" set on the same
  arc glyph by glyph (text on path), ui/caption 500 ink/2. A tap on the arc goes to the nearest stop.
- **Cups**: eight 36 cups (shader stills) on a 44 pitch; the ones you'll brew hold coffee, the rest are bare glaze;
  the count `ui/row` left, millilitres ui/body ink/2 right, tabular.
- **Levels**: name ui/caption ink/2, value ui/value, a 2 hairline meter (ink on `hairline`). Low: the value says
  "Low · under a cup" and the line runs short; the water level is tappable to say it's been filled.
- **Bag cards**: no card: the bag's cup at 300 on the table, its notes on the arc, then the name (Newsreader
  28/31), roaster · region, process · altitude · grams left (tabular), and the dial-in word with three 7 dots for its
  tastings (filled ink; empty, a ring of ink/3).
- **Pairing**: an empty cup; searching sends three hairline rings out from it; found sets "Ondo · Kitchen" on its
  arc (Inter 500 14) and asks for the round control; connected fills the cup, with the primary "Scan your first bag".
- **Live Activity**: lock screen #161616; banner 370 wide, radius 26, background blur 30, fill #2C2C2C 72%; the
  brewing cup at 96 with its rings in white; name Newsreader 21, stage Inter 14 at 62% white; the time Inter 300 36,
  tabular; the Dynamic Island compact: a 30 cup and the time.
- **Taste check**: "How was the Pink Bourbon?" (`coffee/taste`), three cups a stop apart (brighter, as it was,
  richer); the one you tap is underlined and the next brew moves toward it.
- **App icon**: the Hambela cup from above on `table`, nothing else; corner smoothing 60%.
