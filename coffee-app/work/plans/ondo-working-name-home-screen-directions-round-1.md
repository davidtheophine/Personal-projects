# Ondo (working name): home-screen directions, round 1

## Context

David is designing a hypothetical companion app for a new coffee machine. It's due 2026-12-18 and ends as a Figma file.
Before any screens, he wants to explore a wide range of visual languages, starting with the **home screen**: current
bag, water and bean levels, and one Brew button. The work is browser-first, on his prototype harness, with a swarm of
agents each taking one distinct direction. The user is a busy specialty-coffee connoisseur. The product hides the
brewing complexity behind taste ("how did it taste?"), not settings. Every screen has **one main action and one
highlight**.

The quality bar is his references: Rivian (top-down car, the 78° climate card, colour tiles), Cash App (the $0 keypad, the
chrome flip phone, the dark balance with a white sheet), Shop (product-first grey cards, the floating pill bar) and
Airbnb (3D objects, frosted pills, the "When?" sheet). They share one huge confident figure, one black pill, a rendered
object as the hero, true-neutral grounds, and generous space.

Workbench: **prototype-harness** (the canvas of variants), designed with **design-fundamentals → my-taste**. Not the
team's shared taste: this isn't Wealthsimple work.

## Before I start (David)

- **Run `ws auth login`.** Your WS session has expired, so npm gets E401 from the work registry and nothing can install.
  I'll confirm with `npm view vite version`.
- If it stays refused, the fallback works but is rougher: an offline install from the npm cache (it has vite 6.4.3,
  react 19, tailwind 4.3.3, lucide, geist, three, typescript), fonts self-hosted from Google Fonts (reachable), and
  screenshots through puppeteer-core borrowed from Placeprint's lab (playwright-core isn't cached). The frame's own
  smoke checks would wait for the registry.

## Assumptions (say the word to change any; each is one line in `src/brew/data.ts`)

- **Name: Ondo** (温度, temperature).
- **The machine:** a grind-and-brew filter machine. Upright and symmetric, function-first (Rams): a smoked-glass bean
  hopper on top, a clear 1.5 L water tank behind, one round front control (press to brew, turn to adjust) with a status
  ring lit only for state, and a glass carafe for up to 8 cups. No wordmark, ticks, grilles or screws.
- **Three bags, from fictional roasters**, to vary the content:
  - Geisha, Finca Las Nubes, Panama, washed, with a bergamot-yellow label;
  - Hambela Natural, Guji, Ethiopia, with a blueberry-violet label;
  - Pink Bourbon Thermal Shock, Huila, Colombia: the long-name test, with a cherry-pink label.
- **Four home states:**
  - **Ready.** The highlight is the coffee. The action is Brew 2 cups.
  - **Brewing.** The highlight is the progress (stage and time left). A quiet Stop. It ends on "Ready to pour" with an
    optional taste check.
  - **Scheduled.** The highlight is "Tomorrow 7:00 · 2 cups". The action is Brew now.
  - **Needs water.** The highlight is the water level in a state hue. Brew is disabled, with its reason beside it.
- **Quiet entries that never compete with Brew:** scan a new bag, schedule, taste check, care, shop.
- **Levels read in cups,** never percentages. Taste dial-in shows as a word ("Dialed in · 3 tastings").
- **No theme pill this round.** Each direction owns its ground.

## Precedents (in the brief, so each direction improves on them)

- **Fellow Aiden.** It auto-downloads profiles for Fellow's own "Drops" coffees and shares profiles by QR. Scanning any
  bag only exists as a community tool: AI reads the label and fixed rules set temperature, ratio, bloom and pulses. Ondo
  makes that first-party and taste-calibrated.
- **La Marzocco's app.** It has auto on/off schedules, temperature and brew-by-weight. Its reviews complain of a "huge
  and useless" button: no big control that doesn't earn its place.

## The 8 directions (one agent each; each is a Direction option, an iteration and a sidebar entry)

| id | Label | Precedent | Ground, colour, type | Highlight and signature |
|---|---|---|---|---|
| `machine` | The machine, lit | Airbnb 3D objects, Cash App chrome phone | White, on a real surface. The machine's finish is the one colour. Geist plus a display cut. | The brewer, rendered with real materials. Beans show in the glass and the water line in the tank, so the levels are the object. Rendered in three.js offline to a PNG@3x, with a contact shadow. |
| `bag` | The bag, on the shelf | Shop | #f2f2f2 page, white product card. A UI sans, and each roaster's own label faces. | The bag as a product shot. Two quiet level meters, a floating pill tab bar, and Reorder sitting quietly (the shopping bonus). |
| `instrument` | Instrument | Braun/Rams, Fellow's Stagg dial | A real material face (white polycarbonate or bead-blasted aluminium). The only colour is a status light. Mono figures. | A wide, shallow taste arc low on the screen (Brighter ↔ Richer), type on the arc glyph by glyph, lines brightening to a white pin. A big round key that depresses. |
| `figure` | One big figure | Cash App $0, Rivian 78° | White. One product colour. A huge tabular display face. | The next coffee as one number: 2 cups / 7:00 / 3:41 / 0.2 L, the digits rolling between states. Everything else is one quiet line. |
| `colour` | Wears the bag | Cash App's green screen, Rivian's tiles | A full-bleed field in the current bag's colour, changing with the Bag pill. | The coffee's name set big on its own colour, with a flat motif from its label. A black pill. |
| `night` | Night console | Rivian's top-down car | OLED black. White is focus, greys dim, one state hue. | A top-down drawing of the machine in zones (hopper, tank, carafe), each lit by its level. Dark circular buttons, one white pill. |
| `glass` | Native, in glass | Apple iOS 26 (Liquid Glass, Live Activities) | The bag's label art behind system glass. SF Pro. | A glass Brew control over the bag art. Brewing shows as a Live-Activity-style capsule, with a springy press. |
| `card` | Tasting card | A roaster's tasting card, Swiss/Japanese label type, a cupping form | White card stock (never cream) and one real ink. A grotesk headline, mono specs, hairline rules. | The coffee's card (name, origin, process, notes), with the recipe in mono. It reads like the card in the box. |

## Steps

### 1. Scaffold (me): `coffee-app/` in this workspace

1. Copy the template:
   - `node ~/.claude/skills/prototype-harness/tools/new-prototype.mjs coffee-app "Ondo"`, then `npm install`.
   - Add a font palette, all Google Fonts so Figma has them: `@fontsource-variable/{inter, geist-mono, instrument-sans,
     bricolage-grotesque, newsreader, funnel-display}`, `@fontsource/{instrument-serif, ibm-plex-mono, fragment-mono}`.
   - Add `three` as a devDependency, for offline renders.
   - Read the copy's `AGENTS.md` and `GUIDE.md` first.
2. **`src/brew/`**, shared by every direction:
   - `types.ts`;
   - `data.ts`: the bags, the machine per state, the brand and the recipe the scan derives;
   - `useBrew.ts`: Ready → `start()` → Brewing (accelerated stages: heat, bloom, pulses, drawdown) → Done. It also has
     `stop()` and `refill()`.
   - Each direction gets `{ bag, machine, brew }`.
3. **`src/screens/Home.tsx`** is the dispatcher. It reads `picks.direction`, `picks.state` and `picks.bag`, keys on
   state and bag so a pick starts afresh, and renders `src/directions/<id>/Home.tsx`. Eight stubs are pre-made, each
   with its own `Home.module.css`, so no two directions' styles can collide on the canvas.
4. **`src/prototype.tsx`:**
   - Title Ondo, mark `coffee`, version `v1` "Directions", one screen `home`.
   - Choices: Direction (8 options), State (Ready / Brewing / Scheduled / Needs water) and Bag (3 options).
   - One iteration per direction (`picks: { direction }`), with `sidebarIterations: true`.
   - The canvas cards take the stage's picks (`merged = { ...picks, ...it.picks }`), so flipping State or Bag flips all
     8 at once.
5. **`tools/shoot.mjs`** (the prototype's own):
   - It builds on `checks/lib.mjs`. For each direction it sets the pills by their labels, then screenshots `.phone` at
     2×: every state, plus Ready in each bag.
   - `--sheet` lays each direction's 6 shots out as one strip.
   - `--canvas` opens Canvas, presses Fit and shoots it.
6. **`BRIEF.md`**: the product, the user, the IA (Home · Coffees · Shop · Machine), the machine's form, the states
   contract, the data, the precedents, the rules below, the files an agent may touch, and how to verify.
7. Icons: add the likely Lucide names (coffee, bean, droplet, timer, calendar-clock, scan-line, camera, shopping-bag,
   bluetooth, thermometer, triangle-alert, check, plus, minus, square, house, settings-2) and run `npm run icons`.
8. `npm run check` green, and the stubs shot.

### 2. The swarm: 8 agents in parallel, one message, in the background

- **One clone each.** Each agent gets an APFS clone: `cp -cR coffee-app /tmp/coffee-swarm/<id>`, which is instant and
  takes its node_modules with it. Parallel builds then never share a `dist/`, and one agent's half-written file can't
  break another's build.
- **What each agent edits:** only `src/directions/<id>/`, meaning `Home.tsx`, `Home.module.css`, `assets/` and
  `NOTES.md`. Icons it wants are inline SVG or named in its report. No npm installs, and never the dev server.
- **What each prompt has:** its row above, written out; `BRIEF.md`; design-fundamentals `SKILL.md` and its
  `composition.md` and `colour-type-surface.md`; my-taste `SKILL.md`; the reference image paths in
  `.context/attachments/`; and, for `glass`, the apple-design skill.
- **The rules every agent gets:**
  - One highlight and one action per state. The primary button style appears exactly once.
  - No beige, cream or ivory. No clay, terracotta, olive or sage, and no warm brown-grey text. No orange, amber
    included.
  - No pool of light: no radial glow, spotlight or vignette. Depth is a contact shadow plus a faint wide one.
  - Not the generated look: no small grey uppercase tracked labels, no avatar beside a bold name, no grey callout boxes,
    no emoji, no one sans for every role.
  - Colour means something: one product colour with a coffee-specific reason; other hues mark state only.
  - Tabular figures. Words go on pictures without bands.
- **Figma-ready:**
  - A 402×874 frame on an 8 pt grid, built from flex stacks (auto-layout).
  - Tokens declared as custom properties and listed in `NOTES.md` as Figma styles and variables.
  - Google Fonts only (SF Pro for `glass`).
  - Only effects Figma can make: gradients on objects, drop and inner shadows, layer and background blur, noise.
  - Hero art as SVG or a pre-rendered PNG@3x. No live WebGL in the screen: 8 screens run live on the canvas.
- **Motion:** a press answers at once (scale .97, 120 ms). The brewing progress is the only thing that keeps moving.
  Reduced motion is respected.
- **How each agent verifies:** `npm run typecheck`, `npx vite build`, then `node tools/shoot.mjs <id> --sheet`. It looks
  at every shot and fixes anything clipped, misaligned or off-rule, then shoots again.
- **What each agent returns** (about 150 words): the language in one line; the highlight and action per state; fonts;
  the colour and its reason; any icons it wants; the sheet's path.

### 3. Merge and review (me)

1. Copy each `src/directions/<id>/` back.
2. Catch edits outside an agent's folder: `diff -rq` each clone against the scaffold, excluding node_modules, dist and
   `.prototype`. Merge icon requests, then `npm run icons`.
3. Run `npm run check` (the frame's full suite), then `node tools/shoot.mjs --sheet --canvas`.
4. Review each strip against design-fundamentals' "Before you show it" and my-taste's "Before you show him":
   - Does one thing lead in every state?
   - Is anything clipped, or do edges almost line up?
   - Any orange, beige or glow? Grey caps labels?
   - Is each state shown with a mark or a word?
   - Is it reproducible in Figma?
5. Send fixes back to each agent with `SendMessage`, so it keeps its context, then merge and shoot again. Small fixes I
   make myself.
6. Order the iterations so the strongest opens first, keeping the ids. Write notes in `README.md`. Save a project memory
   (the coffee app, the due date, round 1's directions).

### 4. Hand-off

- Tell David to run `npm run dev` in `coffee-app/`: Canvas shows all 8, the sidebar switches directions, and the pills
  set State and Bag. C leaves comments, and "do my comments" means I read `data/comments.json`.
- Embed the canvas overview and the 8 strips inline. Give each direction one line, and list the assumptions again.
- **Next round (not now):** the chosen direction, or a blend, becomes `v2`. Then the screens: pair (find, connect),
  the Brew sheet (cups, strength, preferences), the Schedule sheet, scanning a bag (front, then back, then
  auto-adjust), the taste check, care (low water, low beans, descale), and Shop. Then Figma, with the figma-use and
  figma-generate-design skills; the Figma plugin needs signing in.

## Critical files

- New prototype: `coffee-app/` from `~/.claude/skills/prototype-harness/template` (the frame is untouched).
- The prototype's own:
  - `coffee-app/src/prototype.tsx`
  - `coffee-app/src/screens/Home.tsx`
  - `coffee-app/src/brew/{types,data,useBrew}.ts`
  - `coffee-app/src/directions/<id>/`
  - `coffee-app/tools/shoot.mjs`
  - `coffee-app/BRIEF.md`, `coffee-app/README.md`
- Reused from the frame: `src/phone/kit.tsx` (`StatusBar`), `checks/lib.mjs` (`serveDist`, `launch`, `shotsDir`), and
  the pill selectors from `checks/smoke.mjs` (`.frame-pill-menu[aria-label] .frame-pill`, `[role=menuitemradio]`).

## Verification

- `npm run check` passes in `coffee-app/`: typecheck, build, smoke, desktop, dev, docs and screens.
- `node tools/shoot.mjs --sheet --canvas` produces 8 strips of 6 shots each and a canvas overview. I've looked at every
  one, nothing is blank or clipped, and each holds one highlight and one action in every state.
- In the clickable flow, Brew in Ready runs into Brewing and then Ready to pour. Needs water refills on a tap of the
  level. Brew is disabled, with its reason, while water is short.
- `git status` shows only `coffee-app/` (lockfiles are gitignored by the template). Nothing is committed or pushed
  without David's OK.
