# Night console

6 a.m., lights off.

The kitchen is dark and the phone is the brightest thing in it, so the screen is OLED black and almost nothing on it
is lit. One thing is white at a time: the coffee's name, the time left, the cups you chose, the button you'll press.
Everything else steps down through four greys. Home is the machine itself, drawn from above as a plan: the tank at
the back, the hopper in the middle, the carafe in front, each zone holding its level and opening what it's about.
Colour turns up only when it's a state: water is a precise blue because it is water; red is kept for a real fault.
Low water is a word and a hatched mark, never a warning colour. Depth comes from the dark round buttons' lip and a
lighter sheet, never from light.

## Variables (collection `night`, one mode: Dark)

| Variable | Value | Role |
| --- | --- | --- |
| `ground/0` | `#000000` | the screen (OLED off) |
| `surface/1` | `#0B0B0B` | the sheet, the base plate of the diagram |
| `surface/2` | `#121212` | zones at rest, segmented-control track |
| `surface/3` | `#1A1A1A` | dark round buttons, unlit segments |
| `surface/4` | `#242424` | a zone or segment picked; pressed track |
| `line/1` | `#1F1F1F` | hairlines between rows |
| `line/2` | `#333333` | the diagram's outlines |
| `ink/1` | `#F2F2F2` | focus only: one figure, the lit segments, the primary pill (never pure white) |
| `ink/2` | `#A3A3A3` | body, the status bar |
| `ink/3` | `#6B6B6B` | meta, units, captions |
| `ink/4` | `#3F3F3F` | disabled, unlit ticks |
| `water/line` | `#4C9BFF` | the water's surface, and only water |
| `water/body` | `#0D2240` | the water under its surface |
| `fault` | `#F0524A` | a real fault (carafe not seated); never "low" |

## Text styles (Geist and Geist Mono, tabular figures everywhere)

| Style | Font | Size / line | Tracking | Use |
| --- | --- | --- | --- | --- |
| `figure/xl` | Geist 200 | 104 / 96 | -0.045em | the time left, the scheduled time |
| `figure/l` | Geist 200 | 72 / 72 | -0.04em | the cups number in the ring |
| `title` | Geist 400 | 36 / 40 | -0.03em | the bag's name, "Ready to pour" |
| `heading` | Geist 500 | 20 / 24 | -0.015em | sheet title, zone values |
| `body` | Geist 400 | 15 / 20 | 0 | lines under a title |
| `label` | Geist 500 | 13 / 16 | 0 | zone names, captions (sentence case, never caps) |
| `button` | Geist 600 | 17 / 20 | -0.01em | pill labels |
| `reading` | Geist Mono 400 | 12 / 16 | 0 | the numbers one step down: 94 °C · 1:16.5 · 30 g |

## Effect styles

| Effect | Figma recipe |
| --- | --- |
| `button/dark` | fill `surface/3`; inner shadow 0 1 0 0 `#FFFFFF` 9% (top lip); inner shadow 0 -1 0 0 `#000000` 60%; drop shadow 0 1 2 0 `#000` 80% |
| `button/dark-pressed` | fill `surface/2`; inner shadow 0 2 6 0 `#000` 80%; no lip |
| `sheet` | fill `surface/1`; inner shadow 0 1 0 0 `#FFFFFF` 6% (the sheet's top edge catches the room, nothing else) |
| `edge/top` | background blur, progressive, 16 → 0 over 96 px from the top; fill linear `ground/0` 70% → 0% |
| `edge/bottom` | background blur, progressive, 0 → 20 over 160 px to the bottom; fill linear `ground/0` 0% → 80% |
| `glass/smoked` | the hopper: fill `#FFFFFF` 2.5%, Noise mono 3% size 0.6 density 60 |
| `beans` | pattern fill (Texture) 4 px dots, `#5A5A5A` on `surface/2`, clipped to the level |
| `hatch/low` | pattern fill 45° hairlines 1 px every 5 px `ink/4`: the empty part of a low tank |

## Radii and spacing

- Radii: `sheet` 36, `zone` 28 (the tank), `pill` 30 (full), `segment` 14 (segmented control), `swatch` 6. Round
  buttons are circles (56 on Home, 44 in the sheet).
- Spacing scale: 4, 8, 12, 16, 24, 32, 48. Page margin 20. Gaps inside a group 4–8, between groups 24–32.

## Motion (motion.dev = Figma Motion springs)

| Token | Spring / curve | Use |
| --- | --- | --- |
| `press` | spring 700 / 40, mass 1 (≈ 90 ms in) | any press: scale .96, fill to `surface/2` |
| `segment` | spring 520 / 38, stagger 22 ms from the last lit | cups segments lighting |
| `sheet` | spring 380 / 38 | the Brew sheet rising from the bottom bar; Home behind scales .97 |
| `level` | spring 110 / 22, mass 1.4 | a water or carafe surface finding its height |
| `fade` | 160 ms `cubic-bezier(.2,0,0,1)` | words changing in place |

Reduced motion: every spring becomes a 120 ms fade; nothing slides or scales.

## Elements, as Figma recipes

- **Plan view (Home).** Frame 320 × 420, no fill. Base plate: rect radius 48, fill `surface/1`, stroke `line/2` 1
  inside. Tank: rect 232 × 104, radius 28, fill `surface/2`, stroke `line/2`; level = a child rect clipped to the
  tank, fill `water/body`, top stroke 1.5 `water/line` (the surface), height = water/capacity, animated with `level`.
  Hopper: ellipse 140, `glass/smoked`, stroke `line/2`; level = `beans` pattern clipped to a chord, surface 1.5
  `ink/3`. Front control: ellipse 22 `surface/3` with a 30 ring, stroke 1.5 `line/2`; lit = an arc `ink/1` (the
  brew's progress). Carafe: ellipse 84 + handle, stroke `line/2`; brewing fill `surface/4`, surface `ink/1`.
  Each zone is a component with variants rest / picked (fill `surface/4`) / low (`hatch/low` over the empty part,
  the word "Low"). Words sit on the zones: label `ink/3`, value heading `ink/1`.
- **Brew pill.** Auto layout h 60, padding 0 28, radius 30, fill `ink/1`, label button `ground/0`. Pressed: scale
  .97 `press`, fill `#D4D4D4`. Disabled: fill `surface/3`, label `ink/4`, and the reason above it as body `ink/1`
  with a 16 px water drop in `water/line`. Brewing: the pill becomes `button/dark` labelled Stop with a 10 px
  square, `ink/2`, its progress a 2 px `ink/3` line along the inside foot.
- **Dark round button.** Ellipse 56 (44 in the sheet), `button/dark`, a 22 px Lucide glyph 1.75 stroke `ink/2`;
  active (a schedule is set) glyph `ink/1` plus a 4 px `ink/1` dot under it.
- **Cups ring.** Frame 268; 8 arc segments, outer r 112, inner r 84, 2.5° gaps, starting at 12 o'clock clockwise.
  Unlit `surface/3`; lit `ink/1`; past the water in the tank: stroke 1 `line/2` dashed 2 3, no fill. Numerals set on
  a circle r 125 with a text path, label `ink/3`; the chosen count's numeral `ink/1`. Centre: figure/l `ink/1`,
  label "cups" `ink/3`, reading "500 ml" `ink/3`. Motion: fills on `segment`.
- **Taste ruler.** Frame 338 × 76. 41 ticks 1.5 wide; length 8 → 28 and colour `ink/4` → `ink/2` with distance to the
  pin (falloff over 7 ticks); pin 2 × 40 `ink/1`. A notch under the bag's dialled-in point `ink/3`. Ends: label
  "Brighter" / "Richer" `ink/3`. The word reads back above in heading `ink/1`.
- **Segmented control (Now / Tomorrow 7:00).** Auto layout h 44, track `surface/2` radius 14, pad 4; selected
  `surface/4` radius 10, label `ink/1`; other `ink/3`. Slides on `press`.
- **Sheet.** Radius 36 top, `sheet`, grabber 36 × 5 `ink/4`. Home behind: scale .97, layer opacity 45%.
- **Edges.** `edge/top` behind the status bar; `edge/bottom` behind the control bar, so the bag's details scroll
  away under frosted black.
- **Live Activity.** Auto layout 370 × 160, radius 24, fill `#000000` 72% + background blur 30 (the lock screen's
  material). Carafe mark 48 with the progress ring, figure 48 Geist 200, a 4-stage bar (heat · bloom · pour ·
  drawdown), done stages `ink/2`, the current one `ink/1` filled to its progress.
