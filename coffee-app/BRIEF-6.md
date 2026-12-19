# Ondo, round 4: every screen and flow, in his picks

Ondo is the companion app for a grind-and-brew coffee machine. The user is a busy specialty-coffee connoisseur. The app manages the machine; it isn't for discovering coffee. It's taste-based: you say what you want and the machine works out the numbers. Every screen has one main action and one highlight, and it uses sheets rather than modals.

Rounds 1–3 explored. David has now picked a look for every part of the app (his votes and comments on the round-3 canvas). He says: **"Let's actually get down to building all the necessary screens and flows now… use all the feedback and exploration so far to build the flows. The rounds from now on will be about getting all the necessary screens and perfecting them."**

So this round builds **one app**: every flow and every state, clickable, in his picks.

**Then, his follow-up: "remember to show my distinct variants for these screens when you make them so that I can leave comments and we can converge on the good designs."** So every part gives its screens **2–3 distinct variants** (`looks`, the first being your recommendation). On the canvas each variant gets its own section per step ("Pair · Machine speaks"), so he can ✓/✗ and comment, and the Round 4 tab gets a pill per part.
- Where he already picked a look in round 3, that pick (with his comments done) is the first variant. Add alternatives only where a comment can be answered more than one way, such as the brewing tracker, the coffee page's axes, or Home's blocked state.
- Variants must be truly different ideas, named by what they show, never "Option A" or a colour swap.

## His system (keep it: BRIEF-4.md has his numbers)

- **The phone and the sheet.** A black phone, 402 × 874. A pale top sheet (`#f2f2f2`, corners 24 top / 40 bottom) holds the machine photo, the settings button at the top right, and three 80 px control circles.
- **The sentence.** Under the sheet: "Make me **2 cups** of **Geisha** today at **6:00pm**", Inter Medium 40. The dim words are white at 38 %; the words you can change are white. There is no bold.
- **The bar** at top 799: the main action (52 tall, fully round) and the alarm (80 × 52).
- **Type.** One face, Inter, in Medium (500) and Regular (400) only. Size and white-versus-dim do the ranking. His sizes are 40 (the statement), 17/24 (lines of detail), 16 (a button's word), and 13–15 (small print). Use tabular figures for numbers that change.
- **Colour.** The only colour in the app is the coffee's own gradient (`coffeeStops`, `coffeeTone`, `tone` in `src/coffee/data.ts`; BRIEF-3.md explains it). Nothing else gets a hue: no accent, no green "ready", no red. Never orange, amber, beige, cream, brown, clay, olive or sage.
- **The material is Smoked glass.** It was his favourite of round 3: "This is my favourite variant, let's use this". Lit glass was a close second, and the Material pill keeps it one tap away. A material restyles the kit's parts by their `data-part` (BRIEF-5.md has the table). **So build every button, key, segmented control, card and circle from the kit (`Key`, `Segmented`, `Bar`, `Circle`, `Word`), or tag your own with the same `data-part`, so Smoked glass styles it.** Check your screens in Lit glass too (`&skin=lit-glass`).

## What he picked, and every comment (verbatim): this is the spec

**Top sheet: Ruler ✓.** Named, Vessel and Dial are out.
- On the circles, drink by drink ✓: "I like that we're indicating the amount. Let's use this detail everywhere." On Dial: "I don't like the circular dials but I like that the controls show the value." So **every circle always shows its value and unit** (250 ml, 15 g, Off), everywhere the sheet is, brewing included.
- On the ruler, open: "I like these but when picking a value with these sliders, **the 3 controls should disappear** and it should just be the picker and the amount above it. Pressing done takes you back to the base state. **The picker should be lower and closer to the bottom of this top sheet**; the machine size can be the same."

**Sentence: Wheel ✓.** "I think the wheel picker is the most intuitive out of all the other variants so far."
- On As drawn's When: "this is not a good time picker". So the time is two wheels, day and time.
- The cups are a wheel too (1–8, the noun rolling with it), the same drum as the drink's. Every editor is the same wheel. (This is my call: list it as an assumption.)
- On In place: "the picking dynamics is confusing here and **the surrounding words that are not being picked is distracting**". So while a word is being changed, the rest of the sentence steps back or leaves; only the wheel and the words it needs stay.
- On As words, with a time set: "in this case this button [the alarm] is redundant and shouldn't be there. **The other schedule button should just take up the whole width**." So once the order has a time, the bar is one full-width **Schedule** and there's no alarm. With no time, it's Brew plus the alarm.
- Big number, cups at 1 and 8: ✗.

**Drink: As drawn ✓.** "I like this the most. Use this." His reply: "but **center align it**". On the machine: "I love this on the machine detail but **it should be combined with the other picker**". So the centred drum under the sheet and the drum on the machine's own display turn together.

**Coffees: In focus ✓.** "I like this one the most. Let's use this."
- On Pink Bourbon Thermal Shock: "text need to be truncated for the name. Keep it to one line." Then: "for the sake of the prototype pick a shorter name". It's now **Pink Bourbon**: take coffees from `src/round4/data.ts` (`coffeeOf`, `ALL_COFFEES`), never from `src/coffee/data.ts`. Names stay on one line everywhere.
- On Cover flow: "**the opacity of the other cards is wrong. They need to be opaque and faded out**". So the cards beside the focus are solid, faded toward the black (darkened), never see-through. That goes into In focus.

**A coffee (the coffee's page): Key ✓**, plus two notes:
- On As drawn: "Instead of having the text on the visualization, have **small colour swatch squares at the bottom of the visualization with the label explaining each colour and its meaning**."
- On Key: "I like this swatch idea but **use same size squares** instead of these different length rectangles."
- On the mark: "**in technical drawing style, there needs to be the axes and labels that communicate what this figure means**". So draw Contour's five axes (acidity, aroma, sweetness, body, bitterness: `src/coffee/contour/NOTES.md`, "The encoding") as hairlines with their names, like a technical drawing, so the shape reads as the taste.
- Touch: "hell no".

**Brewing: Rings ✓**, combined with Steps.
- Rings: "this is my favourite one so far in this concept. However, in the sentence at the bottom instead of just showing the sentence and a countdown, **it could show what the machine is doing like grinding, percolating, etc along with a timer**. The progress tracker at the bottom also could be improved more by **making it a bit bigger and more visually interesting**."
- Steps: "I like the showing of the process but **lets combine this with the** [rings variant]."
- As drawn: "I like the machine detail idea but the sentence at the bottom needs to change. In this state, **the user should be able to see the progress at a glance and it should be visually engaging**."
- Fill: "not clear enough. No."

**Materials: Smoked glass ✓** ("my favourite"); Lit glass is "a close second".
- Moulded: "too colourful and hate these"; "I like these button styles but I don't like the red one. **No red variant**."
- Coffee glass: "I like this gradient stroke but let's not use it here" (on a key).
- Soft's − and +: "I like these but the icon is not centered". **Centre every icon optically in its key.**
- On the avatar: "**make these a setting icon button everywhere**". This is done: the kit's `Avatar` is now the settings button (`SettingsButton`), and it opens `settings`. Put it wherever a sheet is. On a page with no sheet, use `<Avatar ground="black" />`.

**Later, his: "make the plus button the schedule button and remove the schedule button from next to the brew button completely".** The bar never has the alarm button, in any view: the main action takes the full width (pass `alarm={false}` to the kit's `Bar`). You schedule from the round **+** key at the sentence's end, and change a time through its word.

## The flows: every screen the app needs

Each flow is a row on the **Round 4 canvas** (`/r4`). Its steps are sections there, each with ✓/✗, and its phones run in order. A row should read left to right as the flow, like a Figma page: every state and the extremes. **Every screen is also live in the "Round 4" phone tab, and every button goes somewhere.**

| Flow (`FlowId`) | Screens (views) | Owner |
|---|---|---|
| First run (`first-run`) | `pair-hello` → `pair-near` (bring the phone close to the machine; the model is Sonos and Apple Home) → `pair-found` ("Ondo", put it in a room) → `pair-connected` → `setup-fill` (water and beans in; the machine reads its levels) → `setup-coffee` (the first coffee: scan its bag → `scan`) | pairing |
| Home and the machine (`home`) | `home` in its states (Ready; Needs water: Brew disabled **with its reason**, "Add water for 2 cups"; Low on beans; Descale due), then `level-water` / `level-coffee` / `level-milk` | make |
| Make me… (`make`) | `sentence`, `cups`, `drink`, then `coffee` (the carousel) | make; `coffee` is coffees' |
| Brewing (`brew`) | `brewing`, with what the machine is doing (heating, grinding, blooming, pouring…, per drink) and a timer, then `done` ("2 cups of Geisha ready to pour"), then into the taste check | brewing |
| Taste check (`taste`) | `rate`, his design (below), then `rated` (what the machine will change next time) | taste |
| Schedule (`schedule`) | `when` (the wheels), the sentence with a time (full-width Schedule), then `scheduled` (Home while it waits: Cancel beside Brew, in the bar), then `brews` (your routines and recent brews) | make (`when`), brewing |
| Coffees (`coffees`) | `coffee` (In focus) → `coffee-info` (the page: the mark with its axes, the swatch key, the taste) → `taste` (tune it by taste) → `taste-guide` (what the measures and colours mean); `library` (every coffee you have, and the ones you've had) | coffees (`coffee`, `library`), words (`coffee-info`), taste (`taste`, `taste-guide`) |
| A new bag (`scan`) | `scan` (the camera) → `scan-reading` → `scan-found` (it read "Kiambu AA, washed, light roast" and set the recipe itself; its Contour). "Use this coffee" adds it and picks it | coffees |
| Settings (`settings`) | `settings` (from the settings button: the machine, coffees, your brews, care, notifications, the taste guide) → `machine` (name, room, Wi-Fi, firmware) → `notifications` | settings |
| Care (`care`) | `care-water`, `care-beans` (fill it, and watch the level come up), `descale` → `descale-run` → `descale-done` | settings |
| Lock screen (`lock`) | `lock-brewing` (the Live Activity on the lock screen while it brews, and the Dynamic Island as frames) and `lock-ready` (the cup's ready: a notification) | brewing |
| Design system (`system`) | Smoked glass's component sheet, depth and colour frames (already there), plus any component frame a part wants to show for Figma | me (and anyone's `frames` with `flow: "system"`) |

**His rating control** (from round 2: keep it). A **vertical arc slider**: sour at the bottom, perfect in the middle, bitter at the top. Sour is yellow-green, perfect is green, bitter is dark. Rating it recalibrates the machine. Build its colours from the palette, not new hues. Sour is the citrus family's lemon, perfect is its aqua, and bitter is the coffee's deepest roast ink. On black, take the lighter steps BRIEF-3.md lists for black (navy becomes denim), so bitter stays visible. Set its words on the arc's curve, glyph by glyph, with no disc or pill behind them. The lines lengthen and brighten toward a still white pin. A pointer appears only while you hold it.

**Taste-based tuning** (`taste`). This is the app's promise: "a touch brighter" in, numbers out. Each of the coffee's five measures can be nudged toward one end of its scale (−1 … 1 in `ctx.tune`, through `ctx.setTune`). The mark's shape follows. The machine's settings line ("94° · 45 s · Medium-fine") follows too, quietly: brighter means hotter and finer; richer means cooler and coarser. Show how each nudge moves the settings, never a chart of the correlation.

## How round 4 is built (read `src/round4/`)

- **`src/round4/`** is round 3's code, copied. The kit, the materials and the parts are in their picked looks; the pruned looks' code is still there to delete. Round 3 itself stays as it was: never edit `src/round3/`.
- **The views and the state** live in `types.ts`, `data.ts` and `useOrder.ts`, and they're mine. Every view of every flow is already in `View`; each part owns some (`views`). `R4Ctx` gives every part these:
  - `view`, `order`, `set`, `go(v)`, and `back()` (to the view before; a page's back key);
  - `machine` and `setMachine` (water and beans in cups, `descaleIn`, `paired`, name and room);
  - `rating` and `rate`, `tune` and `setTune`, `library` and `addCoffee`;
  - `brew`, `stop`, `progress`, `still`, `skin` and `sheetH`.
- **`data.ts` helpers.** `blockOf(order, machine)` gives the reason Brew can't run, and its fix view. `careOf(machine)` says descale is due. `MACHINE_STATES` are Home's states. `coffeeOf` and `ALL_COFFEES` give the short names. `START_LIBRARY` is the three coffees you have; `SCANNED` (`kiambu`) is the bag the scanner finds.
- **A part** (`BottomPart`) draws its views' bottoms, under the top sheet (`src/round4/sheet/` draws the sheet in every view).
  - `noSheet: View[]` lists views drawn over the whole phone with no sheet: a camera, the lock screen.
  - `MachineScreen` draws on the machine photo's own display while one of your views is on.
  - Build from the kit (`Bottom`, `Fit`, `Sentence`, `Word`, `Bar`, `Key`, `Segmented`, `Avatar`). `still.ts` has `stillCtx()` for drawing a piece outside the app (close-up frames).
- **The canvas.** A part's `shots` each name a `flow` (its row) and a `group` (its step, the section). They set the state the phone starts in: `order`, `machine`, `progress`, `rating`, `tune`, `library`, and `from` (where back goes). A part's `frames` are close-ups (a component in its states, the lock screen) with a `flow`. Name every shot by what it shows ("Needs water", "8 cups of Pink Bourbon").
- **The live route** is `/r4/phone?view=…`. It takes `coffee=`, `make=` (the drink), `cups=`, `when=now`, `state=water|beans|descale`, `skin=lit-glass`, `from=`, `progress=` and `still=1`.

## Taste (his rules; read both skills first)

Read `~/.claude/skills/design-fundamentals/SKILL.md`, then `~/.claude/skills/my-taste/SKILL.md`. Then these:

- **One action leads.** The primary style appears once per screen. Every screen says one thing, in his sentence voice where it can: the statement at 40, its detail at 17/24, then one action.
- **Show how it works.** Anything tappable looks tappable. A state shows as a mark or a word, never only as fainter text. A disabled action says why, where it is.
- **Selected states the established way.** Never a ✓ badge, a corner arrow or a corner icon. Use a stroke, a change of colour, an inverted (light-mode) card on black, or focus and size.
- **No pool of light.** No radial glow, vignette, spotlight or glow behind anything. Depth is a tight contact shadow plus a faint wide one.
- **Not the generated look.** No small grey uppercase labels, grey callout boxes, emoji, avatars or decorative icons. Use plain words.
- **Function first.** No skeuomorphic props (jugs, drops, beans, bags drawn as objects), no vector illustration, no dither. The machine is his photo, and you place it but never redraw it. A coffee is its Contour.
- **Data reads as a picture in a medium, not a chart.** The taste is the Contour, not a radar chart.
- **Minimal controls.** Show the main action and only what's used, in plain words.
- **Motion.** Use the kit's `SPRING` and `springOr(still)`. Every frame must read when `still` is set: nothing may depend on an animation having run. A press answers at once (`:active`).
- **Real content.** The nine coffees in `ALL_COFFEES`, and his machine "Ondo" in the Kitchen. Try the extremes: 8 cups, Gayo (dark, on black), steamed milk (no coffee), no time set, and the longest strings.

## Rules for you, the agent

- **Your folders only** (your brief names them). Don't edit the kit, `types.ts`, `data.ts`, `useOrder.ts`, `still.ts`, `src/round4/index.tsx`, the skins, another part, the canvas or the frame. If you need a change there, work around it in your folder and write it under **Asks** in your `NOTES.md`.
- **No installs, and never start a dev server** (`npm run dev`, `vite`, `npm run preview`). `data/*.json` are David's: never touch them.
- **Look at every screenshot** before you're done. Fix anything clipped, misaligned, blank, muddy or off-rule, then shoot again.

## How to check (from your clone)

```
npx tsc -p tsconfig.app.json --noEmit
npx vite build
node tools/shoot.mjs board r4-<flow>        # every phone and frame in a flow's row → /tmp/ondo-shots/board-r4-<flow>/
node tools/shoot.mjs click <you>-<name> "/r4/phone?view=…" "<selector>" "@x,y" "~x,y,dx,dy" …   # the live app, a shot after each step
```

Prefix your click names with your part, since the shots folder is shared.

## Reply (about 200 words)

- each screen in a line, and the calls you made (as assumptions);
- the Asks;
- the shot paths to look at first.
