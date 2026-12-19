# Ondo, round 4: meaningful ideas for the key screens

Round 4 is the whole app, every flow, clickable (BRIEF-6.md). David has looked at it and says:

> **"I want to see more meaningful variants for the different screens and key ideas. Not every single screen needs
> variants but just the key screens in the flows."**

So the per-part looks are gone from the canvas. Every screen now shows once, in its pick. A handful of **key
screens** get **distinct ideas**: different answers to what the screen is for, not restyles of one answer. A
different tracker style is a restyle. A different way of seeing the brew (the coffee forming, against the
machine's own display) is an idea.

## How key screens work (already built: read it, don't change it)

- **`src/round4/keys.tsx`** lists the key screens (`KEYS`). Each one has its `views`, its row (`flow`), the `shots`
  every idea is shown in, and its `ideas`, with the pick first.
  - On the canvas (`/r4`), each idea is a section, "Brewing · Rings forming", holding the key's shots, with ✓/✗ to
    vote.
  - In the Round 4 tab, each key screen gets a pill on its views.
- **An idea** (`IdeaImpl`, in `src/round4/types.ts`) is `{ label, note, Bottom?, Sheet?, MachineScreen?, noSheet? }`.
  `R4App` draws the key screen's views with the idea's pieces, and uses the app's own for anything left out:
  - `Bottom` draws everything under the top sheet: the words and the bar.
  - `Sheet` replaces the top sheet in these views. Reuse `part.Sheet` from `src/round4/sheet` where you can.
  - `MachineScreen` is what the machine photo's own display shows.
  - `noSheet: true` means your `Bottom` draws the whole phone.
- **Your ideas start as stubs** in `src/round4/ideas/<folder>/index.tsx`: a label and a note, no pieces, so they
  draw the pick. Keep the export names. Fill them in, and refine the label and note: the label is the pill's word
  and the section's name, so name it by what it shows.
- Every idea gets the full `R4Ctx`:
  - `view`, `order`, `go`, `back`, `brew`, `stop`, `progress`;
  - `machine`, `setMachine`;
  - `rating`, `rate`, `tune`, `setTune`;
  - `library`, `addCoffee`;
  - `still`, `sheetH`, `skin`.

  It must work in every state its key's shots set, and live: every button goes somewhere real.
- **Reuse freely, by importing** (read-only): the kit (`src/round4/kit`), `src/round4/data.ts`, the other parts'
  components and helpers, `src/coffee/contour/Contour` (the coffee's mark), and `src/coffee/data.ts`'s
  `coffeeTone`/`coffeeStops` (the only colours). Never edit another folder. If you need a change there, write it
  under **Asks** in your `NOTES.md`.

## His system and taste (non-negotiable)

Read `~/.claude/skills/design-fundamentals/SKILL.md`, then `~/.claude/skills/my-taste/SKILL.md`, then BRIEF-6.md's
"His system", "What he picked" and "Taste" sections. In short:

- **Layout.** A black phone (402 × 874, corners 24). The pale top sheet (`#f2f2f2`) holds his machine photo, the
  settings button and three circles that always show value and unit.
- **Type.** His sentence at Inter Medium 40: dim white words at 38 %, the words you can change in white. Lines of
  detail at 17/24. Inter Medium and Regular only. Tabular figures for numbers that change.
- **The bar** sits at top 799. It holds one main action, full width, and never the alarm. A secondary action goes in
  the bar as a `Key` to the left of the main one (Cancel | Brew). Labels are short.
- **Colour.** The only colour is the coffee's own gradient. Never brown, orange, beige, cream, red or green.
- **No pool of light**: no glow, vignette or radial gradient. No ✓ badges for selection: use a stroke, a colour
  change, an inverted card, or focus and size. No grey uppercase labels, emoji or decorative icons.
- **Every editor is his wheel.** Find it in `src/round4/sentence`; the drink and the cups use it too.
- **Smoked glass is the material.** Build buttons, keys and circles from the kit (`Bar`, `Key`, `Segmented`,
  `Circle`, `Word`, `Avatar`), or tag your own with the same `data-part`. Check Lit glass too (`&skin=lit-glass`).
- **Frozen frames.** Every frame must read when `still` is set: nothing may depend on an animation having run. Use
  the kit's `SPRING` / `springOr(still)` for motion.

## Checking your work

You are in your own copy of the prototype (its path is in your prompt). From its root:

```
npx tsc -p tsconfig.app.json --noEmit
npx vite build
ONDO_SHOTS=/tmp/ondo-shots-<you> node tools/shoot.mjs board r4-<flow>
ONDO_SHOTS=/tmp/ondo-shots-<you> node tools/shoot.mjs click <name> "/r4/phone?view=<view>&k-<key>=<idea>&still=1" "<selector>"…
```

- **Board shots.** The board command writes `frame-k-<key>-<idea>--<shot>.png` for each frame. Files from earlier
  runs stay behind, so check the times.
- **The live route.** It also takes `progress=`, `state=water|beans|descale`, `coffee=`, `make=`, `cups=`,
  `when=now` and `skin=lit-glass`. Leave out `still=1` to click through it live.
- **Look at every frame you made**, in the pick's company. Fix anything clipped, misaligned, blank, muddy,
  off-rule, or too close to the pick to count as its own idea. Then shoot again.
- **Never start a dev server.** No installs. `data/*.json` belong to David: never touch them.

**When you're done**, write `NOTES.md` in each of your folders. Say what each idea is and what it's for, the calls
you made, and Asks. Reply with:
- a short summary;
- the paths of the shots that best show each idea.
