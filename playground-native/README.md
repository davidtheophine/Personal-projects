# Playground

One Expo Go app (SDK 58) that opens five prototypes from a carousel of cards:
**Letter Shelf**, **Sand Drawing**, **Pointillist**, **Genre Explorer** and **Island DJ**.

Swipe between the cards; tap one to bring it to the middle, tap the middle one to open it.
The card grows into the prototype. To come back, tap **◀ Playground** where the clock
usually is, or swipe in from the left edge; the prototype shrinks back into its card.

## Run it

```sh
npm start        # scan the QR with your iPhone (Expo Go, signed in to your Expo account)
```

## Where the prototypes come from

Each prototype lives in its own Conductor workspace and stays the source of truth there.
`npm run import` copies each one's `App.js`, `src/` and `assets/` into `prototypes/<id>/`
(gitignored) and applies the hub's patches. Re-run it after changing a prototype:

```sh
npm run import                    # all five
npm run import -- island-dj       # one
```

`scripts/sources.json` says where each one is. `patches/` holds the few fixes that only
matter because the hub opens and closes a prototype (audio that kept playing, a camera
object that leaked, covers downloaded again on every visit, baked images held after leaving).
See AGENTS.md before editing anything under `prototypes/`.

## Covers

Each card's cover is that prototype's first screen, shot in the iOS Simulator through the
hub itself. They're gitignored (two show album art and this repo is public):

```sh
scripts/sim.sh boot && scripts/sim.sh metro
npm run covers                    # about three minutes
scripts/sim.sh stop
```

Sand Drawing's comes from its own web build on the Mac's GPU, with the phone's insets emulated
(`scripts/sand-cover.mjs`), because the Simulator's GL is a CPU renderer that takes minutes per
frame. Pointillist paints a still on the Simulator, which has no camera: `FIXTURE=<photo>`
(default `../.context/fixtures/cover.jpg`). Without covers the cards are plain colour.

## Share it

People open it in **Expo Go** from the App Store, by scanning a QR or tapping a link. They
don't need an Expo account and nothing has to run on your Mac.

```sh
npx eas-cli@latest init     # once: links the project to your Expo account
npm run share               # each publish: prints the QR and the link
```

`npm run share` refuses to publish until all five are imported. Run it from this Mac: the
snapshots and covers it bundles aren't in git.

## Checks

```sh
npm run check                     # layout maths, dev links, the safe-area redirect, registry, patches still apply
npx expo export                   # iOS + Android bundles
```
