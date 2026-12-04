# Letter Shelf: notes for agents

An Expo Go prototype (SDK 58). `README.md` covers what it is, the commands, the dev links and the
rendering traps already hit; `src/config.js` has every number. Looks are explored first in the
browser studio (`studio/`); `studio/src/explorer/README.md` is the template for those explorations.
The studio's saved files (`src/look/active.js`, `saved.json`, `handoff.json`, `stampLab.json`,
`savedStamps.json`, `art/picks.json`) are David's work: read them before overwriting any, and test
against `lab.html?scratch` copies, never his.

## Categories, the cylinder and the dial (his ask, 2026-11-30)

- **Each category is one run of envelopes, in its own envelope type** (`config.js CATEGORIES`). His
  picks: Primary in Archive cream, Social in smoke glassine, Promotions in kraft. Updates in sky
  vellum is mine.
  - Every email has a `category`. The shelf's order is `SHELF_ORDER` (by category, newest first
    within each), not `MAIL`'s. `MAIL` keeps its order because `mixLooks` deals letters and stamps
    by it, so new mail goes at its end.
  - Neighbour rules (no two the same artwork side by side) are checked in `SHELF_ORDER`.
  - The inbox had no social-network mail. Four company emails were rewritten in place (Paperline,
    Loop, Harbourview into Social; Kettle & Co. into an offer), with names and cities unchanged.
    Three Social senders were then added at his ask (Tide, Frame, Stride), and three Promotions
    (Atelier Rue, Fernhouse, Harbour Line), so no category is thin on the ruler: 28 mails, Primary 9,
    Social 6, Updates 7, Promotions 6.
  - `node scripts/art-for-app.mjs --keep` gave the new senders stamps, without moving anyone
    else's. Tide got a saved one that wasn't on the shelf. Frame and Stride got two of his unused
    picks in their own look, the most colourful first, marked "(unsaved)".
- **The category switch is a pose, not a new renderer** (`lib/cylinder.js`).
  - `stackPose` puts every envelope in the stack the shelves already are: uniform louvres at the
    shelf's tilt, a `CYLINDER.gap` apart, the spine bent round a drum of `CYLINDER.radius`, each seen
    from the shelves' eyes eased across the middle.
  - `blendPose` blends it with `shelfPose` by `S.zoom`, so the one in focus tips in and back out.
    The view scales a little (`CYLINDER.scale` 0.86) about the shelf's middle.
  - The paint order while zoomed: deepest first, then top to bottom.
  - He rejected the earlier slat drum: "all the cards become flat and it very quickly becomes a
    drum". `S.zoom` is 0 at rest.
- **The curl** (`CURL`): MailShelf's frame callback springs `shelfCurl` toward the shelf's speed
  (`gain`).
  - `curledStrips` cuts each envelope into strips bent toward its free end, held short of
    edge-on. The light is one gradient in the envelope's own (u, v), so no banding.
  - The edges and caption follow the bent free end.
- **The dial: his brief, round by round.**
  - **Round 5:** the held ruler is one continuous run, never grouped by category.
  - **The zoom:** holding zooms the same lines. They spread apart (`DIAL.zoom`, one an envelope)
    and finer ones grow in between. That's `rulerTicks` at `G.every` × the zoom, with the minors'
    alpha growing.
  - **Names:** the name over the pin slides through to the next category.
  - **The corner:** the shape is the control panel's Dial (`TUNING.dial`). The corner is a real
    option he wants explored: execute it as well as the arc.
  - **Geometry:** both shapes come from `geometryFor` (G: the middle, R, the focus angle `p`, the
    next's way `f`). Everything is drawn as offsets from the focus.
  - **Gestures:** read by the finger's angle round G's middle.
  - **Earlier rounds, still true:** no disc and no pill; the lines rise and brighten toward a white
    pin (never orange); the current name is white and a tenth larger; names are set on the curve
    glyph by glyph (an RSXform text blob).
  - **Drawing:** through `render/dial.js` with `Skia` and G passed in, so it previews headless in
    Node (`.context/cyl/dial-preview2.mjs`).
- **The shelf leaves room for it:**
  - `view.footer` (App.js, `DIAL.footer`, the same for both shapes) replaces the bottom margin in
    `phoneShelf`.
  - The top margin has the panel button's row (`SCENE.panelRow`).
  - `view.cy` is the middle of the room between them.
  - A card sinking toward the dial fades out before it gets there (the foot fade in `drawShelves`).
- **Gestures** (`CategoryDial.jsx`): `Gesture.Race(hold, drag, tap)`.
  - `hold` is a Pan with `activateAfterLongPress`: Gesture Handler starts it after the hold without
    any movement, and it follows the finger until it lifts. Never a LongPress for hold-then-slide:
    once it has fired, it cancels as soon as the finger moves past its `maxDist`.
  - The scrub: `scrubU` follows the finger, and the shelf steps to whole envelopes (`STEP_TO`).
  - Its worklets reach the shelf's shared values. MailShelf passes in the shelf's own worklets, and
    must never capture the `dial` object (its gesture can't cross threads).
- **Not yet felt by a finger here.** Maestro needs a Java runtime, and the classifier blocked using
  mise's. Simulator checks go through dev links (`ruler&scrub=`, `zoom=`, `curl=`, `dial=1`,
  `demo=switch`).

## Art stamps: the artworks David picks

The Stamp Lab is artwork-only now. He asked for its vector poster templates to go, and for his old
saved list to be cleared; it's backed up in `.cache/stamp-backups/`. **The app's envelopes carry
his saved art stamps** (`stampDesigns.js`, written by `node scripts/art-for-app.mjs`). The vector
poster motifs are on no envelope now; they stay in `src/look/` for their tests and the poster code
the artwork motif builds on.
- Suggestions are curated looks (`studio/src/lab/vary.js` `LOOKS`): keep them beautiful, real and
  restrained, with no stacked effects. No orange inks (`isOrange`) and no yellow tone inks, and no
  words cut off: `fitLines` wraps rather than cuts, and type keeps clear of perforations.
- **No bands by default** (his call): words print on the picture. Where the picture won't carry
  them, it's softened under them (`backing: 'soft'`: blurred, eased, feathered). Paper strips
  (`backing: 'band'`) and the Gallery and Band frames are options he can choose, never a look's
  default.
- **Every stamp has its own sender** (`from`; `senderFor` picks a city first, so they don't all
  say Toronto). A suggestion row comes from several cities and says different things (`text`:
  sender, place, country, value, none). Never show every stamp as one sender.
- **Realism rule for prints** (`src/look/artPrint.js`): every screen at its true size, faded to its
  tone below a few pixels (`pxpt`, set by each renderer as `lib.pxPerPt`). He rejected visible
  "spheres", posterised "etched" plates and colour casts.
- **The words are the sender's, never the work's title:** place, name, local postage, and the
  artist's imprint (`stampWords`, `art/places.js`).
  - Big type (the place set big, the value) may sit on the picture at a contrast of 3.2 over
    modest texture.
  - Small type (small caps, the italic name) needs 4.5 over calm picture. Otherwise the picture is
    softened under it (or, with `backing: 'band'`, it goes on a strip of the stamp's paper).
  - Layouts plan first, then lay paper, then type, so nothing covers anything.
  - Bands shrink their type to fit.
  - `posterKit capHeight` is exact. It used to return whole points, which put small type off by up
    to 25%.
- **Judge prints on the GPU:** `studio/scripts/art-print.mjs` prints any sheet of designs through
  the paper shader, at board scale (k about 3) or stage scale (k about 9). At most six works a
  sheet: it holds six big images (`BIG_KEEP`), and the rest print as their mosaics. For what the app
  really prints, screenshot the Simulator (`scripts/sim.sh open 'id=<mail>'`, then `shot`).

- `src/look/art/picks.json` is his list: works he picked from museums' public-domain
  collections. Add to it only from his links: `node scripts/add-art.mjs <link> …`, or he pastes
  them into the lab's Artworks tab. Don't pick works for him; he's turned down the obvious famous
  ones. The file is backed up to `.cache/stamp-backups/picks-*.json` before every write.
- **The rights rule is in code** (`scripts/lib/museums.mjs` `rightsOf`): public domain by the
  museum's own data, made by 1930, and the artist dead by 1955 or unknown. Don't loosen it. The
  repo and the shared update are public.
- **Images:** full-size copies stay in `.cache/art/` (gitignored). The app bundles only the works
  its stamps use. `scripts/art-for-app.mjs` writes them; never edit what it writes, run it again:
  - a downsized copy of each in `assets/art/`, sized to its stamp's crop at the bake's 4.5 px/pt;
  - a static `require` each in `src/look/art/artSources.js`, as `src/look/fontSources.js` does;
  - their `picks.json` entries in `src/look/art/appArt.js`;
  - `assets/art/CREDITS.md`.

  `loadArtworks` loads them before `buildArt` bakes (its baking is synchronous), so the shared
  app still makes no third-party requests.
- **Placing his saved stamps** (`art-for-app.mjs`): one per envelope, each on its own sender
  (`from`) wherever it can be. A design saved without a `from` can go on any. No two neighbours on
  the looping shelf are the same work. A stamp always prints its envelope's sender's words (`from`
  is stripped), so it moves only the stamps whose words wouldn't change, and the summary lists
  every one it moved. `--dry` prints the plan only.
- **The app's bake:** an art stamp's design is rasterized on the CPU at 1.5 × the face's dpr
  (`stampShader`). Its relief pass is skipped for flat prints, and its shadow is drawn from the
  same stamp without its artwork, so the art shader runs once per stamp. That is about 0.2 s of
  the shelf's 1.1 s bake on the Simulator.

## The Stamp Lab's Board is a field (his ask, 2026-12-03)

Every stamp on an endless plane, arranged round one in the middle: a sunflower (Vogel's model),
rings, a honeycomb, a spiral or a grid. The one nearest the middle is in focus, and pressing any
opens it in place with the Studio's own controls.

- **Code:**
  - `studio/src/lab/Field.jsx`: one 2D canvas, the camera, gestures, the lens, the caption, the
    morph between arrangements and the open/close motion.
  - `FieldPanel.jsx`: the panel while nothing is open.
  - `prints.js`: each stamp printed once, at rest, nearest first, halved down.
  - `src/lib/arrange.js`: positions, `inRect`, `nearest`, `arm`, and the greedy `deal` (no stamp
    beside a copy of itself or another print of its work).
  - `src/lib/lens.js`: the focus-grid kit's fisheye and springs, the Badge Lab's maths.
- **His looks:**
  - The focus is about twice its neighbours, so a few show at once.
  - Each stamp rights itself and grows on the same curve as it comes in, and turns back as it
    leaves.
  - The sunflower's stamps run along its spiral arms (`TURNS`); each arrangement keeps its own turn.
- **State:** `stampLab.json` v8 adds `field: { arrangement, settings, show, envelopes, look,
  camera, panel }`. The first load of an older file sets the filter to All.
  - The works effect skips a design equal to a saved stamp, so merely opening a saved stamp never
    rewrites its work. Otherwise All would fold works into their saved copies.
- **The focus view:**
  - Phases are `opening`, `open`, `closing` and `leaving`.
  - The Stage mounts only once the motion is at rest, with a clear ground over the dimmed field.
  - An edited work waits up to 700 ms for its new print before going back. An edited saved stamp
    fades.
  - `undoFloor` keeps ⌘Z from going past the opening.
- **His second round (2026-12-03, applied):**
  - Envelopes were messy zoomed out. Zoom now stops at 0.5× for stamps and 0.62× for envelopes,
    and envelopes stand upright (`TURNS_ENVELOPES`).
  - Stamps went upside down as he zoomed out: the turn reached the lower half of the flower and
    the righting faded with zoom. Every turn now folds into ±90°, and the righting holds at every
    zoom.
  - The one in focus stays big zoomed out (`lens.js FOCUS_HOLD`, the push `room`), with ample room
    round it (`GAP_AROUND`).
  - Rectangles overlapped in the round layouts, so stamps there are fitted by their diagonal.
  - He loves Honeycomb and Grid as they are.
  - He asked for Masonry: Pinterest-like, endless, some far bigger. It's in `arrange.js masonry`,
    dealt row by row, lying flat and parting round the focus (`Field.jsx part`).
- **His third round (2026-12-03):**
  - Masonry has no growing focus: the parting made the columns jitter (`MASONRY_POP` 0).
  - Grid and Masonry are always level (`STRAIGHT`: no turn, no lean, whatever the saved turn); the
    panel hides their Turn, and Masonry's Lens.
  - H (or the top bar's Hide all) shows the field alone for filming it; H or Esc brings the bars
    back. P still toggles just the panel.
- **Nothing reaches the next** (his ask, 2026-12-04: "sometimes there's a bit of an overlap
  between stamps"). Two things made stamps touch, both in the sunflower as he had it set
  (Spacing 0.86, Centre room 0):
  - **The middle was crushed.** With no centre room, seed 1 sits 0.52 tiles from seed 0 (Vogel's
    r = c√(n + room), c = 0.6 × spacing), and the two biggest stamps on the board overlapped by
    about a quarter. The `room` dial now starts at 1.8, where the first seeds are a tile apart like
    the rest; `settingsOf` clamps, so his saved 0 comes in as 1.8 (the default is 2.3).
  - **An item could be bigger than its room.** `arrange.js gapAt(n)` (worked out once per seed and
    kept) is how far a seed's nearest neighbour is, in tiles; `Field.jsx layout` cuts the item's
    size to it, so Spacing below 1 packs the field without stamps touching. `itemSize` then holds
    each one inside its room *as it is turned* — the extent of a turned rectangle, against Spx
    (and the plane's stretch across, for envelopes) — so a square, an oval or a turned envelope
    shrinks to fit instead of sticking out. That's why the turn is worked out before the size.
  - **Checked, not eyeballed:** `field-flow.mjs` tests every pair of rectangles on screen with the
    separating-axis test, in every arrangement at three zooms.
- **The panel's chevron** (his ask, 2026-12-04): a tab on the seam between the field and the panel
  (`.x-panel-tab`, in `.x-board` at `right: 0`, so it lands on the panel's edge or the screen's),
  turning round when the panel is hidden. It replaced the top bar's Panel button; P still works, and
  `isLight(ground)` gives it its light skin over the Light ground.
- **Checks:** `studio/scripts/field-flow.mjs` (about 50) and `art-flow.mjs` (27) need the studio running;
  pass `BASE=` for another port. The test hooks are `window.__field`, `window.__lab` and
  `window.__fieldDone`.
- **Traps:**
  - `.x-field` is the explorer's text-field class. Naming the field's root that pulled the Words
    section's inputs out of the panel, so the field is `.x-plane`.
  - A print is a synchronous GPU draw, so `prints.js` pauses while anything moves.
  - The Stage can mount a frame before its canvas exists: guard `el.current`.
  - Masonry can't be a fixed rotation of the list per column: columns of different widths drift
    past each other, so about 2% of side-by-side stamps matched. It's built lazily, row by row,
    each row skipping what's beside it.
  - The fisheye shrinks sizes faster than spacing, which breaks a packed wall, so masonry lies
    flat and parts instead.
- **The film:** `studio/scripts/field-video.mjs` overrides the page's timers, `performance.now`,
  `Date.now` and requestAnimationFrame, and pauses every CSS animation, setting its `currentTime`.
  - A chain of `setTimeout(0)` advances one link a frame, so prints still arrive one by one.
  - Before the film takes over the clock, poll with `page.evaluate`, never `waitForFunction`: its
    poller runs on the page's own timers.

## The hosted Stamp Lab (Vercel, view only; his ask, 2026-12-04)

- **The parts:** the Expo app is this folder and ships through Expo. The labs are `studio/`. Vercel
  hosts `studio/` only (Root Directory `letter-shelf/studio`, `studio/vercel.json`); it installs the
  app's packages because the lab prints with the app's own look code and Skia.
- **The build:** `npm run build:host` has `VITE_HOSTED=1` and builds `lab.html` only, into
  `dist-host/`. `src/lab/hosted.js` reads `public/host/data/*.json`, writes nothing, and serves the
  images from `public/host/art/`.
- **View only:**
  - no Board/Studio switch, no All/Works/Saved filter, no Save (S does nothing) and no Open in
    Studio; adding works is hidden;
  - Download (`render.js printForDownload`: 20 px/pt from the big image, or the envelope at 4 px/pt)
    gives a transparent PNG.
- **Updating it:** `node scripts/host-snapshot.mjs` (his picks, saved stamps, his lab opening on
  Board · All · Sunflower, and 29 MB of images), then commit and push to `main`.
- **Starting fast** (his ask, 2026-12-04: "it loads the stamps really slowly"). The first visit was
  10 MB and showed nothing for seconds; it's 6 MB now, and the board is on screen in about half a
  second. Four things, all of them worth keeping:
  - **The board doesn't wait for Skia.** `Lab.jsx` has `ready` (his files are in: the board deals
    and asks for its pictures) apart from `skiaUp` (CanvasKit is here: it can print). Nothing opens
    (`openInFocus`) and no preview draws before `skiaUp`; `prints.js` holds every print until
    `skiaReady()`. `render.js loadArt` fetches a picture's bytes without Skia and decodes them when
    it arrives (`whenSkia`), so three megabytes of CanvasKit and the pictures come down together.
  - **The type comes face by face.** `initSkia({ defer: true })` awaits only Inter and Instrument
    Serif (every stamp's type); `env.fonts.want(ids)` fetches a family when something needs it, and
    `prints.js` won't print a design until its own face is in — a print is kept, so one made in the
    fallback face would stay wrong. An envelope waits for every face (its direction picks any), so
    Envelopes and Mixed ask for all of them. A face that fails to load is counted as here, so it
    falls back instead of waiting for ever. Deferring is the lab's own: the other studio pages still
    call `initSkia()` and get all twenty up front.
  - **Pictures nearest the middle first,** `FETCH_AT_ONCE` (3) at a time in `prints.js`. Asking for
    every one at once means they all land at the end and nothing prints until then.
  - **The hosted board never loads what it doesn't show:** no bulk of small images at startup (a
    thumbnail fetches its own, in `useThumb`), and the 1600 px image only when a stamp is open (the
    stage and Download), never for the board.
  - `studio/vercel.json` caches `/assets/*` for a year (Vite hashes their names), CanvasKit for a
    week and the art for a day: a second visit is about a second, cold.
  - The numbers, over a 9 Mbit line (`node studio/scripts/board-perf.mjs 4g`, which serves
    `dist-host` as Vercel does and drives Chrome headless; `warm` for a second visit, a URL for the
    hosted one):
    board on screen 5.4 s → 0.6 s, every stamp in view printed 8.9 s → 6.0 s, 9.7 MB → 6.1 MB.
    What's left is mostly CanvasKit itself (2.9 MB, and `bin/full` is only 0.3 MB more than `bin`).

## Sharing it: a published update, never the dev-server QR

On a physical iPhone, Expo Go opens a project from a **development server** only when it's signed
in to the same Expo account as the Expo CLI serving it
(docs.expo.dev/troubleshooting/expo-go-sign-in-required). So the QR from `npm start` works on
David's phone and nobody else's iPhone, and `--tunnel` doesn't change that. Android, simulators
and **published updates** are exempt, which is the route:

- `npm run share` (`scripts/share.mjs`) publishes an EAS Update to the `preview` channel
  (`--environment preview`, required since SDK 55) and prints a qr.expo.dev link and the
  `exp://u.expo.dev/…` link it encodes. Anyone with the App Store's Expo Go scans the QR with the
  Camera and the app opens: no account, nothing running on David's Mac. Republishing to `preview`
  is how changes reach people.
- One-time setup: `npx eas-cli@latest init` links the project to David's Expo account and writes
  `extra.eas.projectId`; the script then writes `updates.url`. Both commands act on his account,
  so he runs them himself.
- **The runtime version must be Expo Go's own.** `"runtimeVersion": { "policy": "sdkVersion" }`
  resolves to `exposdk:58.0.0`, the only runtime the store's Expo Go 58 loads, and moves with the
  next SDK upgrade (check it: `npx expo-updates runtimeversion:resolve --platform ios`). Never let
  `eas update:configure` rewrite it: its default is the `appVersion` policy, and Expo Go refuses
  those updates.
- **Only Expo Go's own native code can ship this way.** Every native dependency has to be one Expo
  Go includes, at its version: compare `package.json` with
  `node_modules/expo/bundledNativeModules.json`. Needing a development build or custom native code
  would rule out sharing through Expo Go.
- Each Expo Go build runs exactly one SDK. When the App Store's Expo Go moves to a new SDK, upgrade
  the project to it, then republish: an update opens only in the matching Expo Go.
- Published bundles are production builds: `__DEV__` is false, so the dev links are inert. The
  tuning panel is still there.
- Sender photos are fetched only for stamps that print one (`loadPortraits` in
  `src/render/art.js`). Every stamp is an art stamp now, its image bundled, so the shared app
  makes no third-party requests.
- `share.json` is this prototype's entry on the page listing all of them. `name`, `tagline`,
  `description`, `needs` and `webUrl` are written by hand; the script rewrites `sdk`,
  `runtimeVersion`, `channel`, `projectId`, `expoGoUrl`, `qr` and `publishedAt` on every publish.
  `share.png` is a Simulator screenshot of the shelf.

## The playground hub patches this app

The hub (port-louis `playground-native`) runs a copy of this app, and its
`patches/letter-shelf.patch` edits `src/components/MailShelf.jsx`. That breaks when a change here
touches the lines it edits:
- **Loading:** the component's signature and its load-once code (fonts, effects, portraits,
  artworks).
- **Leaving:** the unmount cleanup after the `[art]` effect, which cancels the shelf's animations
  (add any new animated shared value there) and disposes of what a visit baked.

After changing those, run `node scripts/import.mjs --check` in the hub (it dry-runs in a temp
folder). If it fails, rebase the patch: copy this app into a temp folder, apply the patch, hand-fix
the rejected hunk, and diff it the way `savePatch` does. Then run `--check` and its tests. On
2026-12-02 it was rebased for the artworks and the category switch's `zoom`.

## The lockfile

The repo is public. Packages here are installed through a private registry mirror, so after any
install, rewrite the lockfile's `resolved` URLs to `https://registry.npmjs.org/` (the integrity
hashes stay valid) and check that none of the mirror's remain. Install on top of the existing
lockfile; never delete it and re-resolve from scratch.
