# Ondo, round 1: the brief every direction agent works from

## The product

Ondo makes a new grind-and-brew coffee machine, and this is its companion app. The user is a **busy specialty-coffee
connoisseur**: they buy small-batch bags (a Geisha one week, an Ethiopian natural the next) and know each needs its
own temperature, ratio and grind, but they don't want to fiddle every morning. So the app is **taste-based**: you say
"a touch brighter" and the machine works out the numbers. The numbers are there for anyone who wants them, one step
down.

**One main action and one highlight per screen.** Sheets over modals. Calm everyday reading; the effect is spent on
the moment that matters (brewing, the cup ready).

### What the app does (round 1 shows the start of each)

- **Pair** the phone to the machine: searching, found "Ondo · Kitchen", connected. The mental model is Sonos and
  Apple Home: pair it, put it in a room, then tweak.
- **Home:** the current bag, the levels (water, beans), and one Brew button.
- **Brew now or schedule:** cups (1–8), taste (Brighter ↔ Richer), and the progress while it brews.
- **Care:** low water, low beans, descale.
- **Scan a new bag** (front and back): it reads "Geisha, washed, 1,650 m" and sets the recipe itself. (Round 2.)
- **Taste check** after a cup, optional: "How was it?" calibrates the next one.
- **Shop** is an optional bonus. (Round 2.)

### The machine (draw it this way, when you draw it)

Upright and symmetric, function-first (Dieter Rams, not a café prop). A smoked-glass bean hopper on top, a clear
1.5 L water tank behind, **one round front control** (press to brew, turn to adjust) with a thin ring that lights
**only for state**, and a glass carafe (up to 8 cups) on a flat base. No wordmark, screws, ticks or grilles.
`MACHINE_FORM` in `src/brew/data.ts`.

### The data (use it; never invent other bags)

`src/brew/data.ts`, `src/brew/types.ts`:

- **Bags** (`BAGS`, `BAG_ORDER`): `geisha` (Kite Hill Coffee, Panama, washed, yellow label `#F2D649`, "Dialed in"),
  `hambela` (Northline Roasters, Ethiopia, natural, violet `#4B3FD9`, "Learning"), `pink` (Pink Bourbon Thermal Shock,
  Low Tide Coffee, Colombia, pink `#F0468C`, "New bag": **the long-name test**). Each has notes, process, altitude,
  roasted date, grams left, and a recipe (°C, ratio, grind, bloom, pulses). The label colours are the roasters'
  colours, for the bag art; whether your UI picks them up is your call.
- **States** (`StateId`): `ready` (Brew 2 cups), `brewing` (progress, a quiet Stop), `scheduled` ("Tomorrow 7:00",
  with Brew now as the way out), `water` (Needs water: Brew is disabled **with its reason**, "Add water to brew 2
  cups").
- **Levels read in cups**, not litres: `machine.water.cups`, `machine.beans.cups`, each with `low`.
- **`useBrew(state, { still })`** (`src/brew/useBrew.ts`) runs the brew for you: `phase` (ready → brewing → done),
  `progress` 0–1, `stage` (heat, bloom, pour, drawdown), `stageDetail` ("Pour 2 of 4"), `timeLeft` ("3:12"), `cups`,
  `strength` 0–1 with `strengthWord` ("A touch brighter"), `setCups`, `setStrength`, `start`, `stop`, `refill`,
  `blocked` (the reason Brew can't, or null), and `machine`. With `still`, it freezes where it starts (boards and
  screenshots): `brewing` starts at 42%.
- **Dial-in** is a word: `bag.dialIn.word` ("Dialed in", "Learning", "New bag").

## What you make: your direction's folder, and only that

Everything goes in **`src/directions/<id>/`**: `Phone.tsx`, `index.tsx`, CSS modules (`*.module.css`, so ten live
directions can't collide), `assets/`, `NOTES.md`, and any other files you want there. **Touch nothing outside it.**
If you need an npm package that isn't installed, or a change outside your folder, say so in your report instead.
Installed and yours to use: `react` 19, `motion` 11 (`motion/react`, motion.dev, which is what Figma's Dev Mode writes),
`three` 0.169 (for offline renders, or one live canvas), `lucide-react` (icons, if your language uses line icons),
and the fonts below.

### 1. `Phone.tsx`: two clickable screens

`export function Phone({ screen, state, bag, still, onScreen }: PhoneProps)` draws **Home** (`screen="home"`) and
**the Brew sheet** (`screen="brew"`), filling a 402×874 phone (`position:absolute; inset:0`). Draw your own status bar (9:41, signal, wifi,
battery) in your language's ink: the kit's `StatusBar` needs the frame's styles and is blank on the canvas. Call `const brew = useBrew(state, { still })` once at the top.

- Home in all four states. Brew in Ready runs into Brewing and then the cup ready.
- The Brew sheet is a **sheet** (over Home, Home visible behind it), with cups, taste and Start. Opening it from Home
  calls `onScreen("brew")`; closing it or pressing Start calls `onScreen("home")`. Keep the brew state in `Phone` so
  it survives the move (the frame may remount it: that's fine for round 1).
- `still`: no timers, no autoplay; it's a picture of that state.

### 2. `index.tsx`: your row on the canvas

`export const direction: Direction = { id, name, idea, Phone, frames }`. Keep `id`, `name` and `idea` as the stub has
them. **`frames`** is your board: named frames, each `{ id, name, group, w, h, fill?, render }`, drawn at its own size
on the canvas in its group's section (Screens, Controls, Status, Moments, Foundations).

- **Use the standard ids** from `STANDARD_FRAMES` (`src/directions/types.ts`) for the standard elements, so the "By
  element" view lines all ten directions up. David's ✓/✗ votes and comments are filed under `<direction>/<frame id>`.
  Extra frames of your own are welcome (any id: lowercase, digits and dashes).
- **Must:** `home-ready`, `home-brewing` (phone frames: `<PhoneShot Phone={Phone} state="brewing" />` from
  `src/board/Board`), `brew-control` (rest, pressed, disabled with its reason, brewing: show all four in the frame),
  `taste-control` (Brighter ↔ Richer), `cups-control` (1–8), `levels` (normal and low), `bag-cards` (all three bags),
  `pairing` (searching, found "Ondo · Kitchen", connected), `live-activity` (the lock-screen Live Activity while it
  brews), and the foundations `type`, `colour`, `materials` (each material with its **Figma effect named**), `motion`
  (2–3 live specimens with `<MotionSpec title timing easing figma>`).
- **Should:** `brew-sheet` (phone frame), `home-water`, `taste-check`, `buttons-nav`, `app-icon`.
- A frame shows the element **as the thing itself**, at 1× and its real size, with its states side by side. Name
  states with a small caption under each (`Spec` from `src/board/Board` is the inspector-style caption). Frames are
  your own design surface: their fill is yours (`fill`), and they read like a designer's Figma frames, not a
  documentation page.
- Frames render live and many at once: no frame may run a timer or animation loop unless it's a motion specimen, and
  at most **one** WebGL canvas in your whole row (pause it off-screen). Prefer offline renders (three.js → PNG@2x into
  `assets/`, made by a script in your folder) for objects.

### 3. `NOTES.md`

The language in a few lines (without naming its philosophy on the work itself), then the **tokens as Figma would
hold them**: colour variables (with modes, if a coffee is a mode), text styles, effect styles, radii, spacing, motion
(spring stiffness/damping or cubic, durations). Then **each element's Figma recipe**: "Brew button: auto layout
h-pill 56, fill `ink/1`, Glass refraction .4 depth 12 frost 8, drop shadow 0 1 2 / 0 12 32 at 8%; pressed: scale .97
spring 600/40". What maps to what:

| In the prototype | In Figma |
| --- | --- |
| flex stacks | auto layout |
| CSS custom properties | variables (and modes) |
| CSS 3D transforms (`perspective`, `rotateX/Y`, `translateZ`) | 3D transforms (per layer; scene perspective on the container) |
| motion.dev springs, keyframes, stagger | Motion (keyframes, spring easing, text stagger) |
| `backdrop-filter` (+ SVG displacement) | Glass (light angle and intensity, refraction, depth, dispersion, frost), background blur (normal or progressive) |
| `feTurbulence` grain | Noise (mono, duo, multitone), Texture |
| a WebGL shader | a shader fill or effect (chrome, frosted glass, halftone, dither, Riso, gradient map) |
| drop and inner shadows | drop and inner shadow |

Build effects the way they map, so the Figma file can be made from your code and notes.

## The rules (David's, non-negotiable)

- **One highlight and one action per state.** The primary button style appears exactly once on a screen.
- **No beige, cream, ivory, oat or sand grounds.** No clay, terracotta, olive or sage, no warm brown-grey text. Start
  from white and true neutral greys (or a bold colour field, if that's your language); give the product one colour
  of its own, with a reason only it has. Paper that is paper (a printed card) may have a paper tint, never cream.
- **No orange**, amber included, anywhere: not an accent, not a warning. Focus is white (on dark) or ink.
- **No pool of light:** no radial-gradient glow, spotlight, halo behind a focused thing, or vignette. Depth is a tight
  contact shadow plus a faint wide one, on lifted things only. Put the effort in the object: material, type, real
  light on it, motion.
- **Not the generated look:** no small grey uppercase tracked labels, no avatar beside a bold name, no grey rounded
  callout boxes, no emoji, no three icons over three blurbs, no card soup. Several faces each with a role, or one
  family used with intent, never one default sans for everything.
- **Colour means something:** the product colour, then a hue only for a state. Neighbours tell one story.
- **Show how it works:** anything you can act on looks it; states show with a mark or a word, not only faintness.
- **Numbers** are tabular. Words go straight on pictures (no bands). **Vary content**: use all three bags, not one
  everywhere. No words cut off; the Pink Bourbon name wraps at word breaks.
- **Objects are function-first**: every detail does a job. No decorative ticks, wordmarks, engravings, screws.
- **Motion answers the hand**: a press responds within 120 ms; things open from where they were tapped. Respect
  `prefers-reduced-motion`.
- **Radial controls** (if any): type set on the arc glyph by glyph (SVG `textPath`), no disc or pill behind labels,
  a wide shallow arc low on the screen rather than a semicircle, ticks lengthening and brightening toward a white
  focus pin.

## Fonts (self-hosted: `public/fonts/fonts.css`, all on Google Fonts, so Figma has them)

Inter (opsz), Geist, Geist Mono, Instrument Sans, Instrument Serif, Bricolage Grotesque, Funnel Display, Archivo (wdth
62–125), Newsreader, IBM Plex Mono, Fragment Mono, Figtree, Doto (dot matrix). SF Pro from the system
(`-apple-system`) for the Apple-native direction only. Use `font-family: "Archivo"` etc. directly.

## How to verify (do all of it, then look)

```sh
npm run typecheck
npx vite build
node tools/shoot.mjs board <id>    # every frame, one PNG each, plus the row → /tmp/ondo-shots/board-<id>/
node tools/shoot.mjs phone <id>    # Home ×4 states, ×3 bags, the Brew sheet → /tmp/ondo-shots/phone-<id>/
```

Open every PNG and look at it. Fix anything clipped, blank, misaligned, overlapping, off-rule (orange, beige, glow,
grey caps), then shoot again. Never start a dev server (`npm run dev`, `vite`, `vite preview`). Never install
packages. `tools/shoot.mjs` reports page errors: it must print none.
