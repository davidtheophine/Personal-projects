<!-- The frame's guide, from David's workbench (skills/prototype-harness). It's the same in every prototype: keep notes
     about this one in README.md. -->

# The prototype harness

A frame for clickable prototypes, on the phone or the web: Leo Fernandez's layout, with the screens in a sidebar,
versions as tabs, choices as pills, Figma-style comments, Present, and a canvas of iterations beside the prototype.
It's plain Vite and React, with no host: while the dev server runs, the comments are kept in a file in the prototype,
where Claude Code reads them.

## Start

```bash
npm install
npm run dev      # the prototype; the comments go to data/comments.json
npm run check    # the type check, a build, and the checks in headless Chrome
```

`npm run dev` is yours to start; Claude Code never starts it. It checks its work with `npm run check`, which builds and
serves a copy of its own and closes it when it's done.

## What a prototype edits

- **`src/prototype.tsx`**: the title, a credit line, the sidebar's mark and the versions.
  - Each version is a tab.
  - Its screens are grouped by moment in the sidebar.
  - Its choices are the pills at the panel's foot.
  - A film or a piece of motion sets `sidebar: "rounds"`: the sidebar lists the versions, newest first, and nothing
    else, and the bar loses its version tabs. Its moments are on the player's timeline, so a list of them only takes
    room.
  - `src/frame/types.ts` says what each field does.
- **`src/screens/`**: one component per screen.
  - A screen gets `picks`, the choices by id, and `go(id)`, which moves to another screen; the sidebar follows.
  - An app with its own navigation (pushes, sheets) can draw several screens with one component. It gets `screen`,
    the id on show, and `follow(id)`, which marks the screen it moved to in the sidebar and the address without
    starting it afresh. The component stays mounted, so its transitions and state carry on.
- **`src/phone/`**: the phone kit. Change it freely. It has:
  - plain tokens in light and dark: true greys, one blue, the system font;
  - the status bar, and a screen with a floating top nav and footer;
  - titles, sections, cards, rows, tiles, buttons and keys.
- **`src/desktop/`** and `app.html`: a desktop version's app (see Desktop versions).
- **`src/screens/icons.json`**: the icons the screens use (see Icons).
- **`prototype.config.ts` and `tsconfig.prototype.json`**: the prototype's own build settings (see Your build
  settings).
- **`README.md`**: notes about this prototype.

Leave the frame alone in a prototype: `src/frame/`, `src/App.tsx`, `src/main.tsx`, `src/index.css`,
`src/vite-env.d.ts`, `public/frame.css`, `vite.config.ts`, `vite-prototype-files.ts`, the other tsconfigs, `checks/`,
`scripts/gen-icons.mjs`, this guide, `AGENTS.md` and `CLAUDE.md`. It comes from the workbench
(`skills/prototype-harness/template/`). Improve it there and run its check; a fix made in a prototype goes back the
same way.

## Your build settings

A prototype's build settings are its own: `prototype.config.ts` for Vite and `tsconfig.prototype.json` for
TypeScript. The frame's `vite.config.ts` and `tsconfig.app.json` read them and lay them over the frame's own, so a
newer frame can be copied over a prototype without losing its setup.

- **`prototype.config.ts`** takes anything Vite does (vite.dev/config): aliases, plugins, `define`, build options. Its
  aliases win over the frame's and its plugins run after the frame's. It can be a function of the command and mode
  too, as a `vite.config.ts` can.
- **`tsconfig.prototype.json`** takes TypeScript's `compilerOptions`. Each one replaces the frame's rather than adding
  to it: a `paths` lists every path the prototype needs.
- **Never edit `vite.config.ts` or the frame's tsconfigs in a prototype.**

An alias to a folder of the prototype's own, for example:

```ts
// prototype.config.ts
import path from "path"
import { defineConfig } from "vite"

export default defineConfig({
  resolve: { alias: { "@kit": path.resolve(__dirname, "src/kit") } },
})
```

and, so the type check finds it, in `tsconfig.prototype.json`:
`{ "compilerOptions": { "paths": { "@/*": ["./src/*"], "@kit/*": ["./src/kit/*"] } } }`.

## What comes with it

- **The frame**, Leo Fernandez's layout:
  - A sidebar card lists the screens by moment. It holds the light or dark chrome (⌘⇧L), and ⌘. hides it.
  - One panel shows the prototype, with a bar floating over it.
  - The bar's left has the tabs: the versions, then Comments.
  - The bar's right has Present, Comment, Canvas (on a version with iterations, or a round with a canvas of its own),
    the view (In a phone / Screen only) and full screen (⌘\, Esc to leave). In full screen the controls step aside
    while the pointer rests, and come back as it moves.
- **The phone**: an iPhone 17, drawn in CSS as Mockup Studio draws it, scaled to fit and never cropped. Screen only
  clips it to its display.
- **Screens**:
  - Back and Next under the phone, and ← / →, go through the screens in sidebar order.
  - The address names the screen (`#home`). Once you pick a tab, it names the version too (`?tab=v1`).
  - A bare address opens the latest version.
- **Choices**: pills along the panel's foot, each a menu that opens upward.
  - A choice can show on only some screens (`screens`).
  - A choice with the id `theme` switches the screens between Light and Dark.
- **Comments, Figma-style** (see Comments for where they're kept):
  - Press C or Comment, then click. The part a click would pin to lights up.
  - A pin sticks to its component and follows it as the page scrolls. Drag a pin to move it.
  - Enter posts and closes. A click away closes a thread.
  - Threads take replies, and can be resolved or deleted.
  - A pin belongs to its version of a screen, meaning the picks in the pills. Theme-only choices don't count, and
    neither does a choice at its default.
  - The Comments tab lists every comment, each with Show on page.
  - The first comment asks for your name, once per browser.
- **Presentation**: Present opens `?mode=present`, a link to share.
  - It shows the version on its own, with no tabs and no canvas.
  - Every choice is at its default, except those marked `present` (the theme).
  - Comments stay on.
- **The canvas** (see Variants on the canvas).

## Comments

Where they're kept depends on how the prototype is running:

- **While `npm run dev` runs**, in `data/comments.json`, through the dev server's middleware
  (`vite-prototype-files.ts`). Each write keeps the file before it in `.prototype/backups/` (the last 60), and lands
  whole or not at all. "Do my comments" means Claude Code reads that file: each comment names its version (`tab`), its
  screen (`page`, `pageTitle`), the picks it was left on (`versionLabel`) and what it's pinned to (`anchor`: the
  element's path, tag and words). Open ones have no `resolved: true`. Claude Code never writes the file; it says which
  comments it addressed, and you resolve them.
- **In a build** (`npm run build`, or a static host), in this browser's storage, under the prototype's name, so
  prototypes on one origin keep theirs apart. Nobody else sees them, and the Comments tab says so.
- **With `?scratch`** on the address, a dev server keeps them in `.prototype/scratch/comments.json` instead. The checks
  use it, so they never touch your file.

The file is a note to Claude Code, so only this Mac's own page may read or write it. The middleware refuses a request
from another machine, a page on another site, a host name other than localhost (a page that rebinds its name to this
Mac), and a write that isn't JSON. With `npm run dev -- --host`, a phone on the same network sees the prototype but
not its comments, and can't leave any: comment from the Mac, at localhost.

A comment that can't be saved says so in a toast at the panel's corner, with Try again ("is the dev server running?").

There's no sign-in: the first comment asks for a name, and the browser keeps it for the next ones. A prototype only
you comment on can name you instead, `commenter: "…"` in `src/prototype.tsx`, and the comment box never asks.

## Versions

To keep a round as it was while you build the next one:

1. Copy its screens, for example into `src/screens/v2/`.
2. Add a version after it in `src/prototype.tsx`. The last version opens by default.

Once there are comments, keep the version and screen ids: comments are filed under them. The new version gets ids of
its own (`v2`), and its screens can keep their names (`home`), since the version's id tells them apart.

### A round's canvas

A round can have a page of its own that lays it out to compare: every look of every part, or every flow, each frame
to vote on. It's a desktop version (see Desktop versions), given to the round as its `canvas` rather than added as a
tab:

```ts
{ id: "r2", label: "Round 2", groups: [...], canvas: { id: "r2-canvas", label: "Round 2 canvas", device: "desktop", groups: [...] } }
```

- **One tab per round.** The tabs read Round 1, Round 2…, and Canvas in the bar turns the round's canvas on and off,
  in place of the iterations' canvas.
- **It stays on from round to round**: with it on, another round's tab opens on that round's canvas (a round without
  one shows its prototype). Off again, the round is on the screen you left, and the canvas keeps its place too.
- **The canvas has its own id**, in the address (`?tab=r2-canvas`) and on its comments, which the Comments tab lists
  under its label ("Round 2 canvas"). A link to it opens it with Canvas on. A bare address opens the latest round.
- **It's in the frame's light or dark**, not the product's: style its dark under
  `:root[data-frame-appearance="dark"]` (see Desktop versions), and it turns with the chrome (⌘⇧L). The frames on it
  keep their own colours.
- `checks/smoke.mjs` checks it on the latest round that has one, and `checks/desktop.mjs` checks the first one when no
  tab is a desktop version.

## Variants on the canvas

Canvas, in the bar, opens the version's iterations around the prototype, each live in the prototype's own code: a
phone version's beside the phone, level with it; a desktop version's under the window.

- **An iteration** is a set of picks over the version's: `iterations: [{ id, label, note, picks }]` on the version
  (`src/frame/types.ts`). The picks belong to an ordinary, visible choice, so a comment left on one is filed under it.
  For variants Claude Code builds, that's a choice like `{ id: "variant", label: "Variant", options: [{ id: "current",
  label: "Current" }, …], default: "current" }`, or more options on a choice the variants already share (as the demo's
  Tiles does with Layout). Name each by what it shows, never "Option A". Add new ones at the end.
- **One component's variants**: give each iteration `focus`, a CSS selector for that component in the screen
  (`focus: "[data-part='parts']"`). Put a `data-part` attribute on its root if it has no stable class. Its card then
  shows just the component at its own size, so the variants compare side by side.
- **On the canvas**: scroll, or hold Space and drag, to pan; pinch or ⌘-scroll to zoom; Fit to see it all. Drag a
  card by its head. Drag across the empty canvas, or Shift-click, to select several; Delete takes them off, and Undo
  (or ⌘Z) puts them back. A card whose iteration the prototype no longer has says so, with Remove.
- **Open on the stage** closes the canvas and sets the iteration's picks in the pills.
- **Make it a version** copies a prompt for Claude Code: make the iteration a new version tab (see Versions), keeping
  the current one as it is.
- **In the sidebar too**: `sidebarIterations: true` on the version lists its iterations under a switch above the
  screens, newest first; a pick applies one, and the version opens on its latest.
- Where the cards are is kept in this browser, per version and screen.

Ask Claude Code in your words: "put 4 variants of the header on the canvas".

## Desktop versions

A version with `device: "desktop"` shows a web app in a browser window instead of a phone. Its screens are places in
that app, each with a `route` (the app's hash route), rather than components.

- **The app is a page of its own**, `app.html` (`src/desktop/` is the example). The window loads it in an iframe on the
  same origin, at 1:1 in whatever room the panel has, above the version's pills. Its styles, popovers and breakpoints
  stay its own, and none of the frame's styles reach it.
- **The two stay in step** through `src/frame/bridge.ts`:
  - picking a screen in the sidebar (or ← / →) sends the app to its route;
  - moving around inside the app marks the screen whose route matches best (same path, then the most query pairs in
    common, then the same first path step);
  - the pills' picks reach the app as they change;
  - the chrome's light or dark (⌘⇧L) is on the app's `<html>` as `data-frame-appearance`, for a page that's part of
    the frame's look, like a round's canvas. The product's own light / dark stays a choice.
- **In the app:** `useFrameRoute()` gives the route and a `navigate`; `useFramePicks()` gives the picks;
  `useFrameAppearance()` gives the chrome's light or dark. Its root element carries `data-proto-screen`, the box
  comments pin to.
- **The views:** In a window or Screen only (no window bar). Full screen takes the page to the window's edges.
- `address` on the version is what the address bar shows before the route (`example.com/app`).

`checks/desktop.mjs` runs on the first desktop version it finds.

### The same version on web and phone

A version can carry a `twin`: the same version on the other device, such as a desktop version's phone app.

- **One tab stands for both.** The view switcher puts the window and the phone side by side, before Screen only:
  "Web, in a window", "Mobile, in a phone", "Screen only". It's in the presentation too.
- **The twin has its own id**, which goes in the address (`?tab=v1-mobile`) and files its comments. The Comments tab
  calls the pair "V1 · Web" and "V1 · Mobile".
- **Switching keeps what the two share:** a screen with the same id opens in place, and so do the picks of choices
  both have (the theme).
- `checks/desktop.mjs` checks the twin when the desktop version has one.

## Icons

The icons are Lucide's (lucide.dev/icons, ISC licence, in `src/frame/icons.LICENSE`), by name:
`<Icon name="layers" />` at 16px, or `name-24` for 24px. The frame's own keep their names (`close` is Lucide's `x`;
`scripts/gen-icons.mjs` maps them).

To add one:

1. Add its name to `src/screens/icons.json`.
2. Run `npm run icons`.

## Check

`npm run check` runs the type check and a build, then these, in this Mac's Chrome, headless:

- `checks/smoke.mjs`: the frame, the screens and the pills; the views and the shortcuts; comments (placing,
  scrolling, replying, dragging, versions, the Comments tab, resolving, deleting, a failed write); the canvas; a
  round's canvas; presentation; a narrow window.
- `checks/desktop.mjs`: a desktop version's window, its routes both ways, the picks, full screen over the page, a
  comment in the app, its canvas and its twin.
- `checks/dev.mjs`: the dev server's comments file, on `?scratch`: a comment lands there and is deleted again, the
  requests the middleware refuses are refused, and `data/comments.json` stays as it was.
- `checks/docs.mjs`: every section of this guide that a file names is here.
- `checks/screens.mjs`: a screenshot of every screen of every version, to look at before showing anyone. It fails only
  when a screen draws nothing or the page throws. `npm run screens` builds and runs it alone (`npm run screens -- v2`
  for one version).

They read the prototype off the page (`window.__prototype`), so they run on any prototype. Screenshots go to a folder
in the temp directory, which each check prints.

## Sharing

`npm run build` makes `dist/`: static files with relative paths and hash routes, so they work from any folder of any
host (Vercel, GitHub Pages, Netlify). `npm run preview` serves it on this Mac. On a host, comments stay in each
viewer's browser (see Comments).

## Rules

- **The dev server is yours.** Claude Code never starts it, and checks with `npm run check` instead.
- **`data/comments.json` is yours.** Claude Code reads it and never writes it, and tests on `?scratch`.
- **Keep what the comments are filed under**: the version and screen ids, and the pills' words (each choice's label
  and its options' labels). To rename a pill that has comments, give its choice `name`, its old label.
- **A new round is a new version**, added after the others (see Versions). A page that lays a round out is its
  `canvas`, not a tab (see A round's canvas).
- **Leave the frame alone in a prototype**, and put build settings in the prototype's own files.
- **It's made for a desktop window.** On a phone it falls back to the screen on its own.

Credit: the frame is Leo Fernandez's, and the comments are Nicole Tang's. Where the rest came from is in the
workbench's `skills/prototype-harness/reference/origin.md`.
