# Letter Shelf

A skeuomorphic mail prototype for Expo Go (SDK 58). Letters sit as folded paper cards on a 3D
shelf: one in focus in the middle, the rest turned into the page above and below it, like files
in a cabinet. Tap the card in focus and it flips over and unfolds into a tri-fold letter with
real creases. Flick it down and it folds back onto the shelf. Swipe the card in focus sideways
to throw it away, with Undo.

```sh
npm start            # then open in Expo Go on the phone (SDK 58)
npm run check        # maths tests: shelf, springs, fold geometry and paint order, lints
npm run export       # proves the iOS bundle builds
```

## Two parts

- **The Expo prototype** is this folder (`App.js`, `src/`, `assets/`). It reaches phones through
  Expo Go (`npm run share`), never Vercel.
- **The labs** are `studio/`: the browser studio, the Stamp Lab and its Board (the field of every
  stamp, in a sunflower and the other arrangements).
  - **On this Mac** they run on the studio's own server (`npm run dev` there) and save to David's
    files.
  - **Hosted** (Vercel, a project with Root Directory `studio`) it's the Board alone, view only.
    Visitors move round, change arrangements and Stamps / Envelopes / Mixed, open any stamp and play
    with its dials, and Download it (or its envelope) as a PNG. Nothing is kept, and a reload starts
    from the snapshot. The Studio, Save and adding works stay on this Mac.
  - **Building it:** `npm run build:host`, with the collection baked in by `node scripts/host-snapshot.mjs`;
    `studio/vercel.json` builds and serves only that.

## Share it

The `npm start` QR only opens on **your** iPhone: Expo Go on a physical iPhone opens a development
server only when it's signed in to the same Expo account as the computer serving it. To let anyone
try it, publish it instead:

```sh
npx eas-cli@latest init     # once: links the project to your Expo account
npm run share               # each publish: prints the QR and the link
```

Anyone with **Expo Go** from the App Store points their iPhone's Camera at the QR and taps *Open in
Expo Go*, or taps the link if they're already on their phone. They don't need an Expo account, and
your computer doesn't need to be on. Run `npm run share` again to send them a new version; it also
refreshes `share.json`, this prototype's entry on the page that lists them all.

## How it's made

- **One React Native Skia canvas**, re-recorded every frame on the UI thread
  (`src/components/MailShelf.jsx`, `src/render/scene.js`). React doesn't re-render while you
  touch it.
- **The shelf** (`src/lib/shelf.js`) is the portfolio playground's two-sided shelf, turned
  vertical. A test checks it against the original CSS transform chain.
- **The paper** is cut into thin flat horizontal strips, because every fold, the flip and the
  bow turn about the screen's x axis. Each strip is one exact 3×3 perspective piece
  (`src/lib/homography.js`). Strips are painted back to front in an exact order for a curve
  seen from a point (`paintOrder` in `src/lib/fold.js`, tested against a ray cast). Shading is
  a per-pixel gradient along the sheet, so the creases grey smoothly.
- **Text** is real Skia text through a `TypefaceFontProvider`: SF, plus Bradley Hand for the
  signature. It's rasterized at device resolution: faces at launch, a letter once the shelf
  settles on it.

Every number is in `src/config.js`. The live panel (bottom-left button) has Look, Shelf and Paper
tabs. Closing it logs `[tuning] {…}` to Metro, ready to paste back as defaults.

## Categories, the cylinder and the dial

- **Categories** (`config.js CATEGORIES`): Primary, Social, Updates and Promotions, each in its own
  envelope, so a category is one colour on the shelf:
  - Primary: Archive cream.
  - Social: smoke glassine.
  - Updates: sky vellum.
  - Promotions: kraft.

  Every email has a `category` (`src/data/mail.js`), and the shelf goes round them in that order,
  newest first within each (`SHELF_ORDER`). The panel's Envelopes still offers Mixed, or one type
  for all.
- **Switching category** (`src/lib/cylinder.js`):
  - Every envelope, the one in focus too, tips into the stack the shelves already are (each hinged
    at its top, its face turned down).
  - The view eases out only a little (`CYLINDER.scale`), and the stack's spine bends round a gentle
    drum, so its top and foot curve away.
  - The stack turns to the category's first envelope, which tips back up into focus.
  - A touch on the shelf mid-turn takes it from there.
- **The envelopes curl in the air** as the shelf moves (`CURL`, `render/scene.js`): each one's
  free end trails the motion, as far as the shelf's speed asks, on a spring. It swings a little
  past as they stop, then settles flat. Each is drawn in strips while it curls, its light one
  gradient along it.
- **The dial** (`src/components/CategoryDial.jsx`, `src/render/dial.js`, `src/lib/dial.js`): an arc
  of fine lines (no disc, no pill) rising and brightening toward a white pin, the current
  category's name over it, the others along the arc, dimmer, each set on the curve. The control
  panel's **Dial** picks its shape: a wide, shallow arc along the foot of the screen (the Pomodoro
  timer's), or a small one tucked into the bottom-right corner. The shelf keeps `DIAL.footer` clear
  for either.
  - **Drag along it** (or tap a name) to switch, one category a drag; a flick does it too. It's
    read by the finger's angle round the arc's middle, so either shape turns as a dial.
  - **Hold it** (`DIAL.holdMs`) and it zooms in: its lines spread apart (`DIAL.zoom` times, one an
    envelope) and a finer line grows in between each two. It's one continuous ruler of every
    envelope, no grouping.
  - **Slide the same finger to scrub**, through every category and round, faster when you're fast.
    The ruler follows the finger; the shelf steps from envelope to envelope after it, ticking, and
    bumps at each category. The name over the pin slides through to each category as the ruler
    passes into it.
  - VoiceOver adjusts it like a picker.
- **The control panel's button** sits in its own row under the status bar (`SCENE.panelRow`), over
  the shelves' top edge.

## Art stamps

The Stamp Lab (`studio/`, `npm run dev`, then `lab.html`) is now only about art stamps: old works
David picks from museums' public-domain collections, printed the ways real stamps were. Its top
bar switches between two views:

- **Board:** an endless field of every stamp, arranged round one in the middle, on black, kraft
  or light (`studio/src/lab/Field.jsx`; the maths in `src/lib/arrange.js` and `src/lib/lens.js`).
  - **Arrangements** (the panel, or keys 1–6): Sunflower (Vogel's model: seed n turned n × 137.508°,
    the golden angle, at radius c·√n), Rings, Honeycomb, Spiral, Grid and Masonry.
    - Each has its own dials and its own turn. The sunflower's stamps run along its spiral arms. The
      turns are Upright, Outward, Along and Tossed, and envelopes stand upright until he turns them.
    - A turn is never more than 90°: a stamp is turned the other way along its line rather than
      upside down.
    - **Nothing reaches the next.** Each stamp is fitted into the room its own seed has — how far
      its nearest neighbour is — and, turned, by the extent it covers turned that way, so a square,
      an oval or a turned envelope shrinks to fit rather than sticking out. Tight dials pack the
      field; they never make stamps touch.
    - **Masonry** is a Pinterest-like wall without end. Its columns are of different widths, some
      far wider (their stamps far bigger), each stamp at its own shape. It deals row by row, so no
      stamp sits beside a copy of itself. It lies flat: the one in focus grows in its slot and the
      wall parts round it, its column up and down, the other columns aside.
  - **The one in focus** is the biggest, through the Badge Lab's lens. A stamp coming into the
    middle grows and rights itself on the same curve, and turns back as it leaves.
  - **Zooming out** goes only so far: 0.5× for stamps, 0.62× for envelopes. The one in focus keeps
    most of its size (zoom^0.28), and the rest make room round it, so it stays far the biggest. Far
    out, the others grow back to their spacing, so the arrangement stays a packed pattern.
  - **Moving round:**
    - Drag 1:1 and throw: it glides, only slowing, and lands with a stamp dead centre.
    - Two fingers slide it; pinch or ⌘-scroll zooms (0.12–2×).
    - The arrows step to the next stamp that way, Enter opens, Home goes back to the middle, and
      P hides the panel — so does the chevron on the seam between the field and the panel, which
      turns round to bring it back.
  - **What's on it:** All, Works or Saved; and Stamps, Envelopes (each stamp on its sender's
    envelope, in the envelopes the panel picks) or Mixed (every stamp both ways, never beside its
    own envelope). No stamp sits beside a copy of itself or another print of its work.
  - **Click a stamp to open it on the field:**
    - it travels into the middle, the stage prints it crisp, and the Studio's own controls take the
      panel;
    - S saves it, and ⌘Z undoes back to its opening;
    - Esc brings it back to its place, in focus;
    - Open in Studio goes on to its suggestions.
  - One canvas draws it all. Each stamp is printed once (`studio/src/lab/prints.js`), only while the
    field is at rest, nearest the middle first, and halved down for the small ones.
- **Studio:** works and saved stamps on the left; the stamp in the middle with eight suggestions
  under it; its controls on the right.
  - **The crop:** the picture moves under the pointer 1:1. Drag anywhere on the stage to move it,
    slide it with two fingers, pinch (or ⌘-scroll) to zoom about the pointer, and double-click
    for all of it. While it moves, the whole work shows faintly round the stamp. The Picture
    panel's navigator shows the whole work with the crop's window on it: drag the window, drag a
    corner to size it, or click outside it to move it there. The stage, the navigator and the
    stamp all cut the crop to the picture's own shape (`artLayout`), so they agree to the point.
  - **Print:** seven real processes, each drawn at its true size: a structure finer than a few
    device pixels prints as the tone it makes, so a small stamp shows smooth tone (as it does at
    arm's length) and the big view shows what a loupe would.
    - **Gravure:** photogravure in full colour, with a fine cell screen.
    - **Offset:** a CMYK rosette at a modern stamp's 0.45 pt, colour-corrected so nothing shifts.
    - **Engraved:** recess lines, raised by the paper shader.
    - **One ink:** single-ink photogravure.
    - **Duotone:** a dark ink and a tone ink.
    - **Screen:** its own five inks, meeting softly.
    - **Riso:** a dark ink and a spot colour with fine grain.
  - **Colour, Inks, Frame & type, Shape, Finish** as before. Inks are offered per process: deep
    inks, duotone tones (never yellow), riso inks, papers, and nothing orange.
  - **Words are the sender's** (`src/look/art/places.js`): the place they posted it from in
    tracked capitals, their name in italic, their country's letter rate as the value, and the
    artist's imprint tiny, as real art stamps credit it. Never the work's title.
    - Every stamp has a sender of its own (`from`, chosen in the bar over the stamp; a work's own
      by default, `senderFor`, a city first so they come from all over).
    - What it says is the design's `text`: the place and the name, the place, the country as its
      stamps print it (NIPPON, SVERIGE, ÉIRE), the value, or nothing.
    - The words print on the picture. Where the picture won't carry them, it's softened under them
      (blurred a little, its tone eased, feathered so no edge shows). The design's `backing` can
      be soft (the default), nothing, or band (a strip of the stamp's paper). The Gallery and Band
      frames, which set the words under the picture, are options, never the default.
- **Suggestions are looks** (`studio/src/lab/vary.js` `LOOKS`): gallery, the place on the picture,
  modern offset, one ink, engraved, duotone, riso, medallion, souvenir and posted. Each is whole
  and restrained, applied to all of the work or one of its details, with locked sections kept.
- **Board stamps** are printed through the same paper shader as the stage (`printedThumb`, from
  800 px images), and each comes from a sender of its own.

**Adding works:** paste links to their pages into the Artworks tab, one a line, or for links pasted
in chat run `node scripts/add-art.mjs <link> …`. The lab takes pages at the Met, the Art Institute of
Chicago, the Cleveland Museum of Art, the Rijksmuseum and SMK.
- **Each is checked first.** It must be public domain by the museum's own data, made by 1930
  (free in the US), and by an artist who died by 1955 (free in Canada and Europe) or is unknown. A
  link that fails says why.
- **Its image** is fetched once into `.cache/art/` (gitignored, at 1600 and 360 px). The entry in
  `src/look/art/picks.json` keeps where it came from, so `node scripts/add-art.mjs --refetch` gets
  the images back.
- **Each work is read once** (`src/look/art/analyse.js`): its paper tone, its five colours, a
  lightness and texture grid, the picture's own bounds, and six details.
- After analysis changes, run `node scripts/add-art.mjs --reanalyse`.

The stamp is the `artwork` poster motif (`src/look/posterArtworks.js`), printed by one shader
(`src/look/artPrint.js`). Shapes and edges are in `src/look/stamps.js` (`perforated`, its
`outline` and `edge`).

**In the app:** the envelopes carry David's saved art stamps. `node scripts/art-for-app.mjs`
(`--dry` prints the plan and writes nothing) puts the stamps in `src/look/savedStamps.json` onto
the envelopes, one each:
- **Placing:** each stamp goes on its own sender's envelope wherever it can, and no two neighbours
  on the shelf are the same work. As few as possible are the same print and frame.
- **Words:** a stamp always says what its envelope's sender would (place, name, postage), so the
  stamps it moves are those whose words come out the same.
- **What it writes:** `src/look/stampDesigns.js` (the previous one is backed up to
  `.cache/stamp-backups/`), and each work used, downsized to what its stamp needs, in
  `assets/art/` with `CREDITS.md`. It also writes `src/look/art/appArt.js` (the works' entries)
  and `src/look/art/artSources.js` (a `require` each).
- **Loading:** the images load before the shelf bakes (`loadArtworks`), so the app still fetches
  nothing.
- **Cost:** printing the 22 adds about 0.2 s to the launch bake (about 1.1 s in all on the
  Simulator).

Run it again after saving new stamps, then `npm run share`. The vector poster motifs are no longer
on any envelope; they stay in `src/look/` for their tests and for the poster code the artwork motif
is built on.

Tools:
- `node studio/scripts/art-print.mjs out.png sheet.json`: designs printed on the GPU exactly as the
  stage prints them (`studio/art.html`). A sheet is `{ k, dpr, ground, rows: [[{ design, mail,
  label }]] }` or `{ suggest: { works, n, seed } }`, a row of the lab's own suggestions per work.
  It holds six works' big images at a time (`BIG_KEEP`), so a sheet of more than six works prints
  the rest as their colour mosaics: split it.
- `node scripts/art-sheet.mjs [out.png] [--raw] [--scratch]`: a CPU contact sheet (flat).
- `studio/scripts/art-flow.mjs`: the lab driven headless on scratch files, 27 checks.
- `studio/scripts/field-flow.mjs`: the Board's field driven headless, about 50 checks. Part one
  runs on `?readonly` (his collection, nothing written), part two on `?scratch`. Use `BASE=` for
  another port.
- `studio/scripts/field-video.mjs [out.mp4]`: a film of the Board, about 70 s, at 1920×1200 and
  60 fps (or `FPS=`).
  - It's made frame by frame on a clock of the page's own (timers, requestAnimationFrame and CSS
    transitions), so nothing stutters, on `?readonly`.
  - Every view is printed before filming starts.
  - ffmpeg encodes it.
- `studio/scripts/art-shot.mjs out.png [query] [board|studio] [view] [nth]`: screenshots.

## Dev links

`exp://127.0.0.1:<port>/--/?…`, development only:

| Link | What it does |
|---|---|
| `s=2.5` | shelf held mid-scrub |
| `id=nadia` | start on that letter |
| `cat=social` | start on that category's first |
| `zoom=0.6` | the shelf held that far into the stack it turns as (`&s=4.5`: turned between two) |
| `ruler` / `ruler&scrub=10.4` | the dial zoomed into its ruler, a few seconds in (and scrubbed to that shelf position) |
| `dial=1` | the corner dial |
| `curl=0.8` | the envelopes held curled that far (with `zoom=1&s=4.4`, the stack mid-turn) |
| `open` / `open=0.42` | a letter open, or frozen partway through opening |
| `swipe=-0.35` | the delete swipe, held |
| `demo=open\|scrub\|switch` | loops a demo, for frame bursts (`switch`: on a category four times, back four) |
| `debug=strips` | outlines each strip, coloured by paint order |
| `fps` | frame time |
| `reduce` | Reduce Motion |
| `laps=3` | start three loops round the shelf |
| `back` / `back&flap=0.45` | the envelope in focus turned over (its flap lifted) |
| `envelopes=3` | every envelope one type (`src/look/envelopeTypes.js`: 0 By category, 1 Mixed, 3 Amber glassine) |
| `seeThrough=0.5&frost=2.4` | a see-through envelope's paper, as the Paper tab's See-through and Frost set it |
| `panel` | opens the tuning panel |

`scripts/sim.sh` drives Expo Go in the iOS Simulator (`boot`, `metro`, `open <query>`,
`shot <name>`, `burst <name> <n>`, `stop`).

## Traps this hit (worth knowing before editing)

- **A worklet captures the module functions it calls when it's defined, in source order.** A
  helper declared lower in the file is `undefined` on the UI thread, and the call throws
  "undefined is not a function", although Node runs it fine. `src/worklet-order.test.mjs`
  guards this.
- **`useDerivedValue` only finds its inputs in its own closure.** Shared values read inside a
  helper worklet don't make the picture redraw. Read them in the derived value itself.
- **Skia reduces a 4×4 matrix to 3×3** (`cpp/api/JsiSkMatrix.h`). Concatenating
  `perspective()` on its own does nothing. Hence the direct 3×3s.
- **`drawImageRect` samples nearest-neighbour.** Draw rects with image-shader paints instead.
- **`beginRecording(rect)` adds an R-tree** that culls badly under perspective. Record without
  bounds.
- **A colour filter runs after the paint's alpha.** A filter that sets alpha overrides
  `setAlphaf`.
- **A frost baked into a layer on its own blurs nothing.** The envelope's back is baked layer by
  layer, so a see-through layer's blur of what's under it has to happen where the layers meet, in
  the frame (`src/lib/frost.js`, called from `drawSheetEnvelope`). Composited with plain alpha,
  the letter inside showed through glassine as sharp, readable print.
- **On the JS thread, a shared value's `get()` straight after its `set()` can read the old
  value.** Two `tuning.set({ ...tuning.get(), … })` in a row lose the first change: build one
  object and set it once.
