# Now brewing

Like your speakers.

The app works like a speaker's: the machine disappears into a room ("Kitchen") and the coffee is what you play. Each bag
is a record sleeve, drawn as one: a flat field in the roaster's colour, one big graphic form cropped by the edge, the
roaster's own wordmark in its own face. The coffee loaded now is the hero, its name printed straight onto its sleeve.
A bar at the foot of every screen holds what's playing (the cover, the name, the stage, the one button) and grows
into the player when you tap it: the sleeve and the button travel, the surface opens, the words cross-fade. The brew
is the track (heat, bloom, four pours, drawdown, as chapters on the scrubber), taste is the volume line, cups are
eight real choices, and your other bags are the queue. The phone is white and true greys; the only colour comes from
the coffee, as a flat tint sampled from its sleeve.

## Variables

### Collection `neutral` (one mode)

| Variable | Value | Use |
| --- | --- | --- |
| `ground` | `#FFFFFF` | the phone |
| `fill/1` | `#F2F2F2` | round buttons on white, pressed rows |
| `line` | `#E6E6E6` | tracks on white, chapter tracks on Home |
| `ink` | `#0B0B0C` | titles, values, the primary on white |
| `ink/2` | `#5E5E5E` | body, notes, roasters |
| `ink/3` | `#9B9B9B` | handles, inactive chapter names |
| `needs` | `#D91E3A` | the one state hue: water or beans low (with its word, "Add water") |

### Collection `player`, a mode per cover (`cover/geisha`, `cover/hambela`, `cover/pink`)

| Variable | geisha | hambela | pink |
| --- | --- | --- | --- |
| `label` (the sleeve's field) | `#F2D649` | `#4B3FD9` | `#F0468C` |
| `player/ground` (sampled, a step deeper so the sleeve's edge reads) | `#E5C536` | `#2F27A6` | `#DC3A7D` |
| `player/glass` (the bar) | ground 84% | ground 84% | ground 84% |
| `player/ink` | `#141414` | `#FFFFFF` | `#141414` |
| `player/ink2` | ink 66% | ink 72% | ink 68% |
| `player/ink3` | ink 42% | ink 46% | ink 44% |
| `player/track` | ink 14% | ink 20% | ink 16% |
| `player/on` (glyph on the ink button) | = ground | = ground | = ground |

The bar, the player, the Live Activity and the Island ring all bind to this collection; switching the loaded bag
switches the mode.

## Text styles (Instrument Sans, variable wdth 75–100; figures always `tnum`)

| Style | Font | Size/line | wdth | Tracking |
| --- | --- | --- | --- | --- |
| `name/sleeve` (on the hero, scales with it) | Bold | 38/38 at 354 (10.7% of the sleeve) | 86 | −3.2% |
| `title/room` | Bold | 34/40 | 92 | −2.8% |
| `name/player` | Bold | 27/30 | 88 | −2.6% |
| `section` | Bold | 21/26 | 92 | −1.5% |
| `stage` | SemiBold | 18/24 | 100 | −1% |
| `bar/name` | Bold | 16/20 | 92 | −1.2% |
| `body` | Medium | 15/20 | 100 | 0 |
| `bar/line`, `meta` | Medium | 14/18 | 100 | 0 |
| `figure/small` (scrubber times) | Medium | 12/14 | 100 | 0, tnum |
| `lock/time` | SemiBold | 96/96 | 86 | −3% |

The sleeves carry the roasters' faces, and only the sleeves: Kite Hill in Instrument Serif italic, Northline in Geist
Mono, Low Tide in Archivo 125 ExtraBold.

## Effect styles

| Effect | Figma |
| --- | --- |
| `glass/bar` | Background blur 24 (saturate 1.5 in code) · fill `player/glass` · inner shadow 0 0.5 0 #FFF 50% · drop 0 1 2 #000 14% + 0 14 34 −6 #000 20% |
| words on the sleeve | no effect: each sleeve keeps its forms (and Kite Hill's string) clear of the lower left, so the name prints on the flat field |
| `grain/sleeve` | Noise, mono, 11%, multiply (feTurbulence 2.4, 2 octaves); on sleeves ≥ 120 pt |
| `sleeve/rest` | stroke inside 0.5 #000 8% |
| `sleeve/lifted` (while it brews) | drop 0 1 2 #000 16% + 0 22 40 −14 #000 36%, y −2 |
| `sheet/behind` | the screen under the player: scale 0.925, y +46, radius 40, fill #000 34% |

## Radii and spacing

Radii: sleeve hero 12, player sleeve 10, bar thumb 7, queue thumb 6, bar 22, sheet 40, Live Activity 24, pairing
card 32, pills full. Spacing: margins 24 (Home), 28 (player); gaps 4, 6, 8, 10, 14, 16, 22, 28.

## Motion

| Motion | Values |
| --- | --- |
| Bar ⇄ player | one value 0 → 1. Open spring stiffness 300, damping 32, mass 1 (≈ 480 ms, no visible overshoot); close 420/42 (≈ 340 ms). Shared layers: Sleeve (translate + scale from the 44 thumb to the 264 cover, radius 7 → 10 as seen), Brew button (48 → 76), Surface (clip inset from the bar's rect to the sheet's, radius 22 → 40). Bar words fade out over the first 25%; player words fade in and rise 28 over the last 55%. Drag the grabber or sleeve down: the value follows the finger; let go under 0.82 or faster than 700 pt/s and it closes. |
| Press | scale 0.92, 140 ms `cubic-bezier(.23, 1, .32, 1)`, on pointer down |
| Taste line held | track scaleY 1.7, 220 ms same curve; fill follows the finger with no easing |
| Cover lift | box-shadow and y −2, 420 ms same curve, when it starts brewing |
| Progress ring | linear, bound to the brew |
| Live mark | three bars, scaleY 0.35 ↔ 1, 760 / 900 / 1040 ms ease-in-out alternate, only while it brews |
| Reduced motion | the morph jumps and the player fades in over 200 ms; the live mark stops; no lift |

## Elements, as Figma recipes

- **Now-brewing bar**: auto layout horizontal, 382 × 66, padding 0 9 0 11, gap 12, radius 22, effect `glass/bar`.
  Thumb: Sleeve instance 44, radius 7. Text: vertical, gap 1: `bar/name` in `player/ink`, `bar/line` in
  `player/ink2` (Ready "Ready to brew 2 cups" · Brewing "Pour 2 of 4 · 2:48 left" · Scheduled "Brew now, or wait
  for 7:00" · Needs water, a drop and "Add water to brew 2 cups"). Then the Brew button 48. Sits 10 from the edges,
  bottom 36, over everything, on every screen.
- **Brew button** (the one primary): ellipse 48 (bar) / 76 (player), fill `player/ink`, play glyph 30% of the size in
  `player/on`, nudged 12% right of centre. Pressed: scale 0.92. Can't: no fill, stroke 4.2% `player/ink3`, glyph
  `player/ink3`, and its reason in the line beside it. Brewing: track ring stroke `player/track`, progress arc
  `player/ink` (round caps, from 12 o'clock), stop square 26% radius 5%. Done: filled, a tick.
- **Player** (the Brew sheet): frame 402 × 816 at y 58, fill `player/ground`, top radius 40. Grabber 36 × 5.
  Top row: round 36 buttons (fill `player/track`): close, "Kitchen" with the machine glyph, more. Sleeve 264,
  centred, y 122. Name `name/player`, wraps at words; roaster · country; the dial-in mark and the recipe the
  machine set (`94° · 1:16.5 · Medium-fine`), one step down. Bottom-anchored: scrubber (y 532), Brew button 76
  (centre y 650), taste (y 712), cups (y 780).
- **Scrubber with chapters**: the chapter's name over it ("Heat to 94°, then bloom", "Pour 2 of 4"), then 7
  segments (heat 25 s, bloom 45, pour × 4 at 45, drawdown 40), widths by seconds, gap 3, height 4 (the playing one
  8), fill `player/ink` over `player/track`; elapsed and remaining under it, tnum. On Home, the chapters are named
  under the line, the playing one in ink.
- **Taste line**: like a volume line, no thumb. Row: "Brighter" · the word read back · "Richer". Track 7, radius 4,
  fill from the left; a 2 × 5 notch under the middle marks this bag's balance. Held: thicker. Locked while it brews
  (a lock and "set for this brew", track 42%).
- **Cups**: "2 cups · 500 ml of water", then eight ellipses 34, stroke inside 1.2 `player/track`, numerals SemiBold
  15 tnum; chosen: fill `player/ink`, numeral `player/on`. Numerals past what the tank holds turn `player/ink3`.
- **Hero sleeve** (Home): 354 × 354, radius 12, no blur, the name straight on the sleeve in the
  label's ink, bottom-left 20/18, then country · process · altitude (74%). Lifted while it brews.
- **Levels**: inline, gap 22: a glyph, a 46 × 4 line in `ink` over `line`, cups in `ink/2`. Low: all `needs`,
  plus the fix ("· Add water"), tappable.
- **Queue row**: 62 high, thumb 52, name SemiBold 16, "Roaster · 118 g left", a grip handle (`ink/3`) that says it
  reorders. Tap loads it.
- **Live Activity**: 370, radius 24, fill `player/ground`; thumb 56, name, stage, the stop ring 44, then the
  chapters. Done: a tick and "How was it?". Dynamic Island compact: the sleeve 24 leading, the ring trailing in
  the label colour.
- **Pairing**: a white card 340, radius 32, drop 0 1 2 #000 8% + 0 20 44 −18 #000 22%, over the dimmed screen. The
  machine drawn front-on; its ring turns while it listens, holds when it chimed, goes dark once it's in. One ink
  pill 52 for the action ("Add to Kitchen", "Done").
- **App icon**: the machine's round control from the front, its ring lit part-way: #0B0B0C, knob #1F1F22, ring 4.5%.
