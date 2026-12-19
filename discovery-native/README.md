# Genre Explorer

A full-screen honeycomb of album covers in glass balls, one for each genre: the cover in the
middle is the biggest, and the rest shrink away from it. Drag to wander, tap the middle cover to
open its song, and pinch out until the board curves into a globe of genres. It's an Expo app
(SDK 58) that runs in Expo Go. `HANDOFF.md` explains how it works.

## Run it

```bash
npm start
```

Scan the QR with Expo Go on your phone. That QR opens only on a phone signed in to your Expo
account; to let anyone try it, share it instead.

## Share it

```bash
npx eas-cli@latest init    # once: links the project to your Expo account
npm run share              # each publish: prints the QR and the link
```

Anyone with **Expo Go** from the App Store points their iPhone camera at the QR and taps *Open in
Expo Go*. They don't need an Expo account, and nothing has to run on your Mac. Someone already on
their phone can tap the printed link instead. Run `npm run share` again to publish changes; people
get them the next time they open it.
