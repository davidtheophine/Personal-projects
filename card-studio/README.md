# Card Studio

A make-your-own trading-card web tool. Each person gets a playful, personalizable
card that lives in a rotatable 3D space — pick a template, add your name / role /
team / tagline, upload a photo, draw on it, add stickers, choose a finish, then
flip it around in 3D. There's a gallery of everyone's cards; you can **claim**
your own ("This is me") and add short **words** to your teammates' cards.

## v1 scope (this build)

**Client-side only — no database.** Everything persists in `localStorage` behind
a small async data layer (`src/data/cards.ts`), so the whole experience is real
and demonstrable on one device. The gallery seeds **15 placeholder cards**
(editable in-app). Real multi-user sharing (Supabase + a public URL) is a
deliberate later phase — the data layer is designed so that's a drop-in swap.

## Run

```bash
npm install --legacy-peer-deps        # internal registry (public npm is blocked on this Mac)
npm run dev                           # http://localhost:5173
```

Other scripts: `npm run build`, `npm run preview`, `npm run typecheck`, `npm test`.

> Note: this machine can't reach `registry.npmjs.org`, so the committed
> `package-lock.json` resolves from the internal registry. For CI / a public
> host later, host-swap the lockfile to `registry.npmjs.org` (see the deferred
> deploy notes in the plan).

## How it fits together

- **3D card** (`src/card/`, `src/scene/`): reuses the `metal-card` R3F engine —
  a portrait card whose front/back faces are textured by a 2D-composited
  `CanvasTexture`. Tilts toward the cursor; click to flip. Finishes
  (matte/glossy/holo) map to material presets.
- **`composite()`** (`src/render/composite.ts`): one resolution-independent
  function draws template → photo → text → stickers → drawing onto a canvas.
  It powers the flat editor, the live 3D texture, and print export — just called
  at different sizes.
- **Editor** (`src/editor/`, `src/routes/CardEditor.tsx`): a flat 1:1 authoring
  stage (draw / place stickers / reposition photo) plus panels for template,
  text, photo, brush, stickers, finish. Toggle to 3D to admire.
- **Gallery / card view** (`src/routes/`): HashRouter routes `#/`,
  `#/card/:slug`, `#/card/:slug/edit`. Claim + words are local mechanics in v1.
- **Print export** (`src/export/exportCard.ts`): 300-DPI front/back PNGs at
  trading-card size (63×88 mm) with bleed.

## Dev visual checks

`scripts/shot.mjs` and `scripts/drive.mjs` drive the system Chrome via
puppeteer-core to screenshot / exercise the running app (the Claude-in-Chrome
extension isn't available here). Example:

```bash
node scripts/shot.mjs http://localhost:5173/#/ /tmp/gallery.png
```
