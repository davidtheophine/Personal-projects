# Ondo, round 2: the home screen, four directions

Round 1 put ten visual languages on a canvas. David voted and commented, and his verdict decides this round. Round 2
explores **one screen only, Home**, in all its states and with the sheets that open from it, in **four directions**
grown from the four he liked. Every direction draws the **same Home**: the same information architecture, states,
sheets, copy and data (`useHome`). The comparison is about two things only: **the look** and **the one main element**.
After this round he picks a direction; round 3 builds every flow in it; then it's written into Figma.

## What he said about round 1 (read this twice)

- **Studio objects was his favourite.** "I love this combination of Airbnb-like skeuomorphic buttons, or new
  skeuomorphic buttons, and keeping it minimal." He liked its live activity, the **Too bright / Just right / Too rich
  pill buttons** ("I like this button style") and the bag-card *idea*. Against it:
  - "The image of the coffee machine itself doesn't look like something that Figma has or that could be made in Figma."
  - "If the primary visual is basically the machine, it's very difficult to read what's going on… it's unclear what
    the next step is or what to do." He wants "a different main element for this page".
  - The font pairing (Funnel Display + Inter), "the display font", "the wavy sizing and that type ramp".
  - "I'd rather not have the logo or the name of the company on the page" ("Ondo · Kitchen").
  - The segmented control's padding was wrong. The taste knob was "a tad bit too shiny". The bags "look generated".
- **Night console was his second favourite:** "minimal, looks sleek, and has interesting visualizations… I like the
  donut chart signifying the number of cups… I like this almost dark-mode aesthetic." Against it: the visualizations
  were "a little unclear about what they're doing", "the text sizes seem a bit exaggerated, especially the time", and
  "the information hierarchy… is quite weird… scattered". The machine diagram carried water, beans and the carafe at
  once: "explore multiple ways we can communicate that, not necessarily simply through a machine."
- **Taste you can see:** "I like this style, but this makes the whole app more of a coffee discovery app rather than a
  coffee machine management app." Its colour discs were "really interesting, but let's make it less coffee looking…
  a visualization that looks a lot like this in some way but represents the coffee better." The live activity was
  "lovely" but needed work on density, hierarchy and visual balance.
- **Instrument:** its levitating bag cards were his favourite cards: "they feel polished, and I like the levitation.
  I think it's balanced pretty well." But "that kind of vector art… is not super great", and on one card there were
  "three or four different kinds of weights… two different kinds of typefaces… differences in colour… a textbook
  example of combining way too much." Its screens were "too busy and too many things per screen". A pick-one control
  "should communicate that only one can be selected at a time: a segmented control".
- **Roaster's print:** he liked the ticket-like live activity. "I want to stay away from dither as a whole."
- **Home accessory, The number, Poster fields, Now brewing and Bold illustration were bad.** Of Bold: "never suggest
  this again."
- **Across all of it:** too many type weights and faces; the IA cluttered and busy; skeuomorphic props (a drop of
  water, a coffee bean, a complicated jug, the machine) are overkill. "Keep it to fairly simple UI elements…
  at the end of the day it should really look like it was made in Figma." Glass and well-made surfaces are welcome
  "sort of like Taste you can see; it just shouldn't be too obvious, like the 3D objects."
- Keep the **three coffees** as the way the prototype communicates (Geisha, Hambela Natural, Pink Bourbon Thermal
  Shock): they're the content, and the long name is the test.

## The rules for round 2 (on top of round 1's, which all still hold: `BRIEF.md`, "The rules")

1. **Made in Figma.** Everything is a simple UI element Figma can make natively: frames with auto layout, rectangles
   and ellipses, simple vector paths, solid fills, linear/radial/angular gradients *on an object*, drop and inner
   shadows, layer and background blur, Glass (`backdrop-filter` + a hairline highlight), a subtle Noise
   (`feTurbulence`, low opacity). **No** three.js, WebGL, shaders, PNG renders, photos, emoji, dither, or illustrated
   props (no machine, carafe, jug, cup, drop, bean, bag render). If a coffee bag appears, it's a flat rounded shape in
   its label colour, nothing more.
2. **One typeface, two weights.** One family for everything (Instrument alone may add one mono, for figures only).
   Regular and one heavier weight (500 or 600); a third weight only at an extreme (one very big figure, or a tiny
   label). A short size scale: **at most six text styles in the whole direction**, each with one job, listed in the
   `type` frame and in NOTES.md as Figma text styles. One ink in three strengths (plus white on dark). Tabular figures.
3. **Calm IA: three things on Home.** What the machine is doing; the coffee in it; the one action. Everything else
   lives in a sheet. No tab bar, no brand, no "Ondo", no logo. The room ("Kitchen") at most once, small, only where it
   helps (Offline).
4. **The main element must read at a glance and say what to do next.** It shows the state without words, and the
   button under it says the next step. No legend needed.
5. **Soft, tactile buttons are the signature to keep** (Studio objects' "new skeuomorphic" pills: a slight top light,
   a tight contact shadow plus a faint wide one, pressed = pressed in). Matte, never chrome or shiny. A single choice
   among a few is a **segmented control** (a track with one raised thumb), never loose pills that look multi-select.
6. **Colour means something** and is rare: one product colour at most, plus a hue only for a state. No orange or amber
   (peach, apricot and cane sugar go pink or pale lemon), no beige, no brown UI (the bitter brown of the coffee is not
   a UI colour this round), no glow or pool of light, no vignette.
7. **The coffee stays simple on Home.** Its name, roaster, and at most one more fact (origin or process) or its
   dial-in word. A small Figma-native mark is fine (a disc or swatch in colours drawn from its tasting notes); no
   vector-art motifs, no bag art. How to show a coffee is its own exploration, running alongside this one on the same
   canvas (radar, wheel, sliders, blob, map, colour); the winner drops into Home's coffee slot afterwards, so keep
   that slot a clean, swappable part.

## Home: the same architecture in every direction

Top to bottom, inside a 402 × 874 phone:

1. **Status bar** (the kit's `StatusBar`, in your ink).
2. **The state:** a few words saying what the machine is doing, and at most one supporting line.
3. **The main element** (yours: see your direction). It carries the state visually, and may be a control.
4. **The coffee in the machine:** one quiet, tappable row or card → opens the **coffee sheet**.
5. **The one action:** the primary button, used once (Brew, Stop as a quiet secondary while brewing, Done, Try again).
6. **The settings pull-up** (the kit's `PullUp`) at the foot: a grabber and the preset's line (`home.presetLine`,
   "Balanced · 94 °C · 1:16.5"); a tap or a drag up opens the **settings sheet**. Locked while brewing or offline.

Tapping the cups (wherever the number is) opens the **brew sheet**. **Brew brews at once** with the cups shown; the
brew sheet is where cups and amount change. (He offered both; this is the call, so a busy morning is one tap.)

### The five states (the State pill, `home.phase`), with the copy to use

| State | The state line | Supporting line | The main element shows | The action |
| --- | --- | --- | --- | --- |
| `ready` | Ready | Next brew tomorrow at 7:00 (`home.schedule`) | the cups for this brew; water and beans OK | **Brew 2 cups** (primary) |
| `water` | Low on water | Enough for 1 cup (`home.waterCups`) | the shortfall: the water short of this brew | Brew 2 cups **disabled**, its reason above it: "Add water to brew 2 cups" (`home.blocked`); a tap on the reason refills (`home.refill`) |
| `brewing` | `home.timeLeft` ("2:48") at a sane size, not a poster | `home.stageDetail` · Ready at `home.readyAt` | progress (`home.progress` 0–1) | **Stop** (a quiet secondary; no primary on this screen) |
| `done` | Ready to pour | 2 cups of Geisha | full | **Done** (`home.finish`) |
| `offline` | Offline | Can't reach the machine in the Kitchen. Check it's on. | empty, dimmed, nothing live | **Try again** (`home.retry`; it shows "Connecting…" while `home.reconnecting`) |

### The sheets (the kit's `Sheet`; Home stays visible behind the scrim)

- **Settings** (`settings`): pulled up from Home's foot. Its title is the coffee ("Geisha"), with one line under it:
  "Set from the bag. Changes stay with this coffee." Then **Taste**, Brighter ↔ Richer, the lead control
  (`home.preset.taste`, the word `home.tasteWord`); then the numbers as quiet rows: Temperature (°C), Ratio (1:x),
  Grind (a segmented control or a stepper over `GRINDS`), Bloom (s), each adjustable (`home.setPreset`).
  "Back to Geisha's preset" appears only when something changed (`home.changed`, `home.resetPreset`).
- **Brew** (`brew`): **Cups** 1–8 (your cups control), **Amount** per cup as a segmented control (`CUP_SIZES`:
  Small 180 ml, Mug 250 ml, Large 350 ml), the total under it ("500 ml"), and the primary **Brew 2 cups**
  (`home.start`), disabled with its reason when the water won't cover it.
- **Coffee** (`coffee`): the coffee in the machine first, then his other coffees (`home.coffees`; a tap puts that one
  in, with its preset: `home.setBag`), and the primary **Scan a bag** (`home.open("scan")`).
- **Scan a bag** (`scan`, full screen, `full`): a dark camera view (a plain dark ground, no photo), a viewfinder frame,
  the hint "Hold the bag's front in the frame", and a shutter (`home.capture`). **Reading** (`home.scan.step`):
  "Reading the label…". **Found**: a card rises with the coffee it read (`home.scan.found`: name, roaster, origin and
  process) and what the machine will do ("Brews at 93 °C, 1:16, medium-fine"), the primary **Use this coffee**
  (`home.useFound`) and a quiet **Scan again**. In the camera, the bag is a flat rounded rectangle in its label colour.

## What you make: your direction's folder, and only that

Everything goes in **`src/round2/<folder>/`** (it has a stub: `Phone.tsx`, `index.tsx`, `<folder>.module.css`,
`NOTES.md`). Add any files you want there. **Touch nothing outside it.** Use only CSS modules (so four live directions
can't collide). Installed and yours: `react` 19, `motion` 11 (`motion/react`), `lucide-react`, the fonts in `BRIEF.md`.

### `Phone.tsx`

`export function Phone({ state, bag, sheet, still, scanStep, onSheet }: R2PhoneProps)` draws Home and its four sheets
in a 402 × 874 box (`position: absolute; inset: 0`). Call `const home = useHome(state, bag, { still, sheet, onSheet,
scanStep })` once at the top: it runs everything (the brew, the water, the preset, the sheets, the scanner). Use the
kit (`src/round2/kit`): `StatusBar`, `HomeIndicator`, `Sheet` (style it through `className` and the CSS variables
`--sheet-bg`, `--sheet-radius`, `--sheet-shadow`, `--scrim`, `--grabber` on your root), `PullUp`. With `still`, no
timers or autoplay: it's a picture of that state. Brew in Ready runs into Brewing and on into Ready to pour.

### `index.tsx`: your row on the round-2 canvas

`export const direction: R2Direction = { id, name, idea, Phone, frames }`; keep `id`, `name` and `idea` as the stub
has them. Frames use the ids in `R2_FRAMES` (`src/round2/types.ts`), each `{ id, name, group, w, h, fill?, render }`:

- **Home** (phone frames, `<R2Shot Phone={Phone} bag={BAGS.geisha} state="water" />` from the kit): `home-ready`,
  `home-water`, `home-brewing`, `home-done`, `home-offline`. Vary the coffee across them (use all three bags, and the
  Pink Bourbon long name at least once).
- **Sheets** (phone frames with a sheet open): `sheet-settings`, `sheet-brew`, `sheet-coffee`, `sheet-scan` (show the
  **found** step: `scanStep="found"`; add the aim step as an extra frame `sheet-scan-aim` if you like).
- **Parts:** `hero` (your main element, alone, in every state side by side, with a small caption each), `buttons`
  (primary, secondary, round, the segmented control: rest, pressed, disabled), `coffee` (a coffee as it shows on Home
  and in the coffee sheet, all three).
- **Foundations:** `type` (every text style, set in real copy, with its name and spec: family, weight, size/line,
  tracking; there must be six or fewer), `colour` (every colour variable with its name, hex and job).
- Frames read like a designer's Figma frames: the thing itself at 1×, states side by side, small inspector-style
  captions (`Spec` from `src/board/Board`). No documentation pages, no paragraphs.

### `NOTES.md`

The language in a few lines; the tokens as Figma holds them (colour variables, text styles, effect styles, radii,
spacing, motion); each element's Figma recipe ("Brew button: auto layout, h 56, radius 28, fill ink/1, inner shadow
0 1 0 white 12%, drop 0 1 2 ink 16% + 0 10 24 ink 8%; pressed: scale .97, spring 600/40").

## How to verify (do all of it, then look at every picture)

```sh
npm run typecheck
npx vite build
node tools/shoot.mjs board r2-<folder>    # every frame + the row → /tmp/ondo-shots/board-r2-<folder>/
node tools/shoot.mjs phone r2-<folder>    # each state, each coffee, each sheet → /tmp/ondo-shots/phone-r2-<folder>/
```

Open every PNG. Fix anything clipped, blank, misaligned, overlapping, cut off (the Pink Bourbon name wraps at word
breaks), off-rule (orange, beige, glow, grey caps, a third typeface, a fourth weight, a prop), then shoot again. Check
the five states read differently at a glance, and that each screen has one primary button at most. Never start a dev
server (`npm run dev`, `vite`, `vite preview`). Never install packages. `tools/shoot.mjs` must print no page errors.
