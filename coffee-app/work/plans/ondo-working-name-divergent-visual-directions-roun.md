# Ondo (working name): divergent visual directions, round 1

## Context

David is designing a hypothetical companion app for a new coffee machine. It's due 2026-12-18 and ends as a Figma file.
He wants to pick the visual direction before any screens. That means **very divergent** exploration by a swarm of
agents.

- **Each direction is a whole design language,** with its own philosophy behind it (implied, not spelled out). It's
  shown holistically: the UI elements and a few screens, not variants of one page.
- **Product rules:** a busy specialty-coffee connoisseur; brewing driven by taste, not settings; one main action and one
  highlight per screen; sheets over modals.
- **References:**
  - **His:** Rivian, Cash App, Shop, Airbnb, Apple, Wealthsimple, Fellow, La Marzocco.
  - **New:** Sonos and speaker apps (pair, then tweak), and home lighting, especially Apple Home.

Workbench: **prototype-harness**, designed with **design-fundamentals → my-taste**. Not the team's shared taste: this
isn't Wealthsimple work.

## What Figma can make now (corrected; this sets what every direction may use)

From Figma's skills on this Mac (plugin 2.2.211) and the Config 2026 recap (June 24):

- **Native effects:**
  - drop and inner shadow;
  - layer and background blur, **normal or progressive**;
  - **Noise** (mono, duo, multitone);
  - **Texture**;
  - **Glass**: light angle and intensity, refraction, depth, dispersion, frost.
- **Shaders.** WebGPU fills and effects: chrome, frosted glass, halftone, dithering, "Riso print", "Gradient map",
  "Luminance particles". They stack, take parameters, and can be keyframed in Motion.
- **3D transforms:**
  - per layer: rotateX, rotateY, rotateZ and translateZ;
  - on the container: a shared perspective with preserve-3d, and a pivot;
  - they animate with Motion.
- **Motion** (open beta):
  - a timeline, with keyframes on position, scale, rotation, opacity, radius, fills, strokes, effects and 3D;
  - presets and custom animation styles;
  - cubic and spring easing, text stagger, and motion variables with modes;
  - exports to MP4, GIF, WebM and animated SVG;
  - Dev Mode copies it as CSS, JSON, motion.dev or React.
- **Also:**
  - variables with modes (each coffee can be a mode);
  - Figma Draw's brushes and textures;
  - Weave's generative tools ("Transfer style");
  - generative plugins;
  - code layers.

**So "Figma-ready" means each effect is built in code the way it maps:**

| In the prototype | In Figma |
|---|---|
| flex stacks | auto layout |
| CSS custom properties | variables and modes |
| CSS 3D transforms | 3D transforms |
| motion.dev springs and keyframes | Motion |
| backdrop-filter plus SVG displacement | Glass |
| feTurbulence | Noise and Texture |
| one WebGL shader at most per board, paused off-screen | a shader fill |

Every element's `NOTES.md` gives its Figma recipe, e.g. "Glass: refraction .4, depth 12, frost 8. Spring 300/30."

## Before I start (David)

Run **`ws auth login`**. Your WS session has expired, so npm gets E401. Fallback if it stays refused: an offline install
from the npm cache, Google Fonts self-hosted, and puppeteer-core borrowed from Placeprint's lab.

## Assumptions (say the word to change any)

- **Name: Ondo** (温度).
- **The machine:** grind-and-brew, upright and symmetric, function-first. It has a smoked-glass bean hopper, a clear
  1.5 L tank behind, one round front control (press to brew, turn to adjust) with a ring lit only for state, and a
  carafe for up to 8 cups.
- **Three bags from fictional roasters:**
  - Geisha, Panama, washed, with a bergamot-yellow label;
  - Hambela Natural, Ethiopia, with a blueberry-violet label;
  - Pink Bourbon Thermal Shock, Colombia, with a cherry-pink label; it's the long-name test.
- **States:**
  - Ready: Brew 2 cups.
  - Brewing: progress, with a quiet Stop.
  - Scheduled: "Tomorrow 7:00", with Brew now.
  - Needs water: Brew is disabled, with its reason.
- **Levels read in cups.** Taste dial-in shows as a word.
- **Reference screenshots and notes go in `.context/research/`.** It's gitignored, so no third-party images reach the
  public repo.

## The 10 directions (one agent each; each philosophy is implied by the work, not written on it)

| id | Name | The idea behind it | Study | The language |
|---|---|---|---|---|
| `objects` | Studio objects | Things you could hold | Airbnb's 3D icons, Cash App's chrome phone, Apple product renders | White. Rendered objects (machine, bag, cup, drop, bean) made in three.js offline as PNG@3x. Tactile pills, springs. |
| `home` | Home accessory | It's part of your house, like your lights | Apple Home, iOS 26 Liquid Glass, Live Activities, Control Center | SF Pro and Glass. Strength is a big pill slider like a light's brightness. A tile in a Kitchen room. Pairing by scanning the code on the machine. |
| `instrument` | Instrument | Precision you can feel | Braun/Rams, Teenage Engineering, Fellow's Stagg dial, La Marzocco's paddle | A bead-blasted aluminium or polycarbonate face, with Noise. Mono figures, detents, one status LED. A wide, shallow taste arc low on the screen. |
| `number` | The number | Say one thing; a glance is enough | Cash App's $0 and $2.00, Rivian's 78° | A huge tabular display face, monochrome plus one colour. Digits roll (text stagger). Everything is a number and a word. |
| `poster` | Poster fields | Every bag has a voice | Japanese poster stamps, Swiss posters, Cash App's green field, Rivian's tiles | Full-bleed flat colour per coffee (variable modes), poster type, one graphic motif per coffee, optional Riso shader. |
| `night` | Night console | 6 a.m., lights off | Rivian's top-down car and segmented view, Tesla | OLED black, white focus, a top-down machine diagram in zones, a radial segmented cups control, dark round buttons, progressive blur. |
| `print` | Roaster's print | The card in the box | Roasters' tasting cards, the SCA cupping form, Swiss/Japanese packaging, tickets | White stock with Texture (never cream), one ink, hairline rules, mono recipes. The brew prints as a ticket. |
| `player` | Now brewing | Like your speakers | Sonos (now playing, volume, pairing by holding the phone close), Spotify, B&O | Bag art as album art, a persistent now-brewing bar that morphs into a full player, strength as a volume slider, a queue of bags. |
| `liquid` | Taste you can see | The interface is the coffee | Looking down into a cup when cupping, the SCA flavour wheel | A top-down cup as hero and control, its tone showing strength, bloom rings for progress, a ripple on touch, a shader fill. It must read as a real liquid, never a glow. |
| `bold` | Bold illustration | A friendly expert | Cash App's goal icons, Rivian's Gear Guard illustration, Airbnb | A strict illustration system (thick outline, one or two flat colours, offset shadow) for every object and state. Character in care moments, no faces on the machine. |

Alternates, if he wants more: Chrome (polished-chrome shader UI) and Dot matrix (Nothing-style raw tech).

## The end product: one massive canvas he votes and comments on

Everything lands on **one Figma-like canvas page**: the desktop version's `app.html`, opening first.

- **The layout:**
  - All 10 directions, each a row with its name.
  - Each row holds its frames: screens, elements and foundations.
  - Pan it with native scroll on both axes or Space-drag. Zoom it (⌘-scroll or pinch, plus Fit). The zoom is CSS
    `zoom`, so the frame's comment pins follow.
- **Every frame card has a ✓ and a ✗:**
  - A press toggles it, and pressing again clears it, so a card is liked, not for me, or unmarked.
  - A small tally per direction shows ✓ and ✗.
  - A filter shows All, ✓, ✗ or Unmarked.
- **Votes are saved to `data/votes.json`:**
  - The route is a small dev-server plugin in `prototype.config.ts`, the prototype's own build settings.
  - It copies the comments' safeguards: localhost only, JSON only, atomic writes, and a backup in
    `.prototype/backups/` before each write.
  - Checks use `?scratch`.
  - In a build, votes fall back to localStorage.
- **Comments are the harness's own:** press C, then click any element. They pin inside the canvas, are filed by
  version, screen and anchor, and go to `data/comments.json`.
- **The loop:** "do my votes and comments" means I read both files, never write them. I sum up what he likes and
  doesn't, per direction and per element, then build the next round as a new version (and canvas) after this one.
- **Clicking a screen frame opens it** in the clickable Screens version with that Direction picked.
- If the ✓/✗ cards work well, I'll offer to port them back to the harness template (add-to-kit).

## What each direction delivers

**A board:** its row on the canvas. It exports a list of named frames, each with a stable id, since votes and
comments are filed under the ids.

- **Must:**
  - Home (Ready) and Home (Brewing) phone frames;
  - the Brew control (rest, pressed, disabled with its reason, brewing);
  - the taste control (Brighter ↔ Richer) and cups (1–8);
  - levels (normal and low);
  - the bag card for all 3 bags;
  - pairing (searching, found "Ondo · Kitchen", connected);
  - a lock-screen Live Activity while brewing;
  - foundations: type, colour, the materials with their Figma effects named, and 2–3 live motion specimens with their
    timing and easing.
- **Should:**
  - the Brew sheet phone frame;
  - the taste check after a brew;
  - navigation and buttons;
  - the app icon.

**Two clickable phone screens:** Home (all 4 states; Brew runs the brewing state) and the Brew sheet. The board's phone
frames reuse them.

**`NOTES.md`:** the tokens, as Figma styles and variables, and each element's Figma recipe.

## Steps

### 1. Research (2 agents, in parallel with step 2)

- **What each does:**
  - Download App Store screenshots into a new folder per app, under `.context/research/refs/<app>/`, and look at them.
  - Read one or two design write-ups per app.
  - Write `.context/research/<group>.md`, with per app: its philosophy in a line, its signature elements, its
    type, colour, material and motion, what a coffee app could borrow, and the paths of the best 3–4 screenshots.
- **R1, David's references:** Cash App, Rivian, Shop, Airbnb.
- **R2, pairing and control:** Apple Home, Sonos, Philips Hue, Fellow (Brew with Aiden), La Marzocco. Its notes cover
  the pairing flows (discover, identify, connect, name, room) and the control patterns.
- **What I write myself:** `.context/research/figma-now.md`, from the section above.

### 2. Scaffold (me): `coffee-app/`

1. Copy the template:
   - `new-prototype.mjs coffee-app "Ondo"`, then `npm install`.
   - Fonts, all Google Fonts so Figma has them: Inter, Geist, Geist Mono, Instrument Sans, Instrument Serif, Bricolage
     Grotesque, Funnel Display, Archivo (width axis), Newsreader, IBM Plex Mono, Fragment Mono, Figtree. SF Pro comes
     from the system.
   - `motion` (motion.dev, the same as Figma's Dev Mode output) and `three` (offline renders).
   - Read the copy's `AGENTS.md` and `GUIDE.md` first.
2. `src/brew/`:
   - `types.ts`;
   - `data.ts`: the bags, the machine per state and the scan's derived recipe;
   - `useBrew.ts`: Ready → `start()` → Brewing (accelerated heat, bloom, pulses, drawdown) → Ready to pour, plus
     `stop()` and `refill()`.
3. **`src/board/`, the board shell** every direction uses:
   - The look: the canvas grey of a Figma file (#F5F5F5), frames labelled above in Figma's own way, sections as rows,
     and the board scaled to the window's width.
   - The parts: `<Board>`, `<Section>`, `<FigmaFrame name w h>`, `<PhoneFrame>` (402×874, any screen) and
     `<MotionSpec name timing easing>`, a live loop.
4. **`src/directions/<id>/` stubs** for all 10: `Board.tsx`, `Home.tsx`, `BrewSheet.tsx` and CSS modules (scoped, so
   10 live directions can't collide), `assets/` and `NOTES.md`.
5. **`src/prototype.tsx`:**
   - **The "Screens" version (phone):**
     - screens Home and Brew sheet;
     - choices Direction (10), State (4) and Bag (3);
     - one iteration per direction, with `sidebarIterations: true`.
     - The canvas compares all 10 per screen, and a State or Bag pick flips them all
       (`merged = { ...picks, ...it.picks }`).
   - **The "Canvas" version (desktop):**
     - Placed last, so it opens first.
     - One screen: the whole canvas. A second route per direction (`/d/<id>`) jumps the canvas to that row, so the
       sidebar lists the 10.
     - `src/desktop/` becomes the canvas: `src/canvas/` holds the Canvas, the Row, the vote buttons, the filter and
       the votes store.
     - The votes plugin goes in `prototype.config.ts`.
6. **`tools/shoot.mjs`:**
   - `board <id>` shoots `app.html#/<id>` at 1600 wide, each section and the whole.
   - `phone <id>` shoots every state, the sheet and the bags, by setting the pills.
   - `--canvas` opens Canvas, presses Fit and shoots it.
7. **`BRIEF.md`**: the product, the user, the IA (Home · Coffees · Shop · Machine), the machine's form, the states
   contract, the data, the element checklist, the rules, the Figma mapping, the files an agent may touch, and how to
   verify.
8. Common icons via `npm run icons`, then `npm run check` green.

### 3. The swarm: 10 agents, in parallel, in the background

- **One clone each,** with its own build: an APFS clone, `cp -cR coffee-app /tmp/coffee-swarm/<id>`. It edits only
  `src/directions/<id>/`. No installs, and never the dev server.
- **What each prompt has:**
  - its row above, written out as a brief (the idea, the references, the language, the signature, the risks);
  - `BRIEF.md`;
  - the research notes and the screenshot paths for its references;
  - design-fundamentals (SKILL, composition, colour-type-surface, motion) and my-taste;
  - his attachments;
  - the apple-design skill for `home`, the animate skill for the motion specimens, and the Figma recipe mapping.
- **Its first step:** look at its references' screens and write the language's tokens in `NOTES.md` before building.
- **The rules every agent gets:**
  - One highlight and one action per state; the primary style appears once.
  - No beige, cream or ivory. No clay, terracotta, olive or sage, and no brown-grey text. No orange, amber included.
  - No pool of light: no radial glow, spotlight or vignette. Depth is a contact shadow plus a faint wide one.
  - Not the generated look: no grey uppercase tracked labels, no avatar beside a bold name, no grey callout boxes, no
    emoji, no one sans for every role.
  - Colour means something.
  - Tabular figures; words go on pictures without bands.
  - Function-first objects: no decorative ticks, wordmarks or screws.
  - A press answers in 120 ms. Reduced motion is respected.
- **How it verifies:**
  - `npm run typecheck`, `npx vite build`, then `node tools/shoot.mjs board <id>` and `phone <id>`.
  - It looks at every shot, fixes anything clipped, misaligned or off-rule, then shoots again.
- **What it returns** (about 150 words): the language in a line, the signature element, fonts, the colour and its
  reason, the Figma features it leans on, and the paths of its shots.

### 4. Merge, review, fix (me)

1. Copy each `src/directions/<id>/` back.
2. Catch edits outside an agent's folder: `diff -rq` each clone against the scaffold, excluding node_modules, dist and
   `.prototype`. Merge any icon requests.
3. Run `npm run check` (the frame's full suite), then shoot every board and phone, and the canvas.
4. Review each against design-fundamentals' "Before you show it" and my-taste's "Before you show him".
   - Are the directions **truly divergent**, or have two converged?
   - Does one thing lead per screen? Is anything clipped or nearly aligned?
   - Any orange, beige or glow?
   - Does each element have a Figma recipe?
5. Send fixes back to each agent with `SendMessage` (it keeps its context). Small fixes I make myself. Merge and shoot
   again.
6. Write `README.md` notes. Save a project memory (the coffee app, the due date, round 1).

### 5. Hand-off

- `npm run dev` in `coffee-app/`:
  - The Canvas opens first, with every direction on one page. ✓ or ✗ any frame, and C comments on any element.
  - Screens has the clickable Home and Brew sheet. Canvas compares all 10, and State and Bag flip them all.
  - C leaves a comment, and "do my comments" means I read `data/comments.json`.
- Embed one shot per board and the canvas overview inline, with one line per direction, and say which Figma features
  each leans on.
- **Next round:** the picked direction (or a blend) becomes v2, and every screen gets built in it: pair, Brew sheet,
  Schedule, scan the bag (front, back, auto-adjust), taste check, care, Shop. Then Figma, with figma-use, the 3D and
  motion skills, and figma-generate-design; the Figma plugin needs signing in.

## Critical files

- `coffee-app/` from `~/.claude/skills/prototype-harness/template`. The frame stays untouched.
- The prototype's own:
  - `src/prototype.tsx`
  - `src/screens/{Home,BrewSheet}.tsx` (the dispatchers)
  - `src/desktop/` (the board router)
  - `src/board/`
  - `src/brew/`
  - `src/directions/<id>/`
  - `tools/shoot.mjs`
  - `BRIEF.md`, `README.md`
- Reused from the frame:
  - `src/phone/kit.tsx` (`StatusBar`);
  - `src/frame/bridge.ts` (`useFrameRoute`, `useFramePicks`);
  - `checks/lib.mjs` (`serveDist`, `launch`, `shotsDir`);
  - the pill selectors from `checks/smoke.mjs`.
- Research, not committed: `.context/research/`.

## Verification

- `npm run check` passes in `coffee-app/`: typecheck, build, smoke, desktop, dev, docs and screens.
- A headless test on `?scratch` covers the votes and comments:
  - a ✓, a ✗ and a clear land in the scratch votes file and survive a reload;
  - the middleware refuses a request from another origin;
  - a comment pinned on a frame stays on that frame after pan and zoom;
  - `data/votes.json` and `data/comments.json` are untouched.
- I've looked at every board and phone shot. None is blank or clipped. Every board has the must-have frames. The 10
  read as 10 different languages.
- In the clickable flow, Brew in Ready runs into Brewing and then Ready to pour. The Brew sheet opens as a sheet. Needs
  water disables Brew with its reason.
- `git status` shows only `coffee-app/`; lockfiles and `.context/` are ignored. Nothing is committed or pushed without
  David's OK.
