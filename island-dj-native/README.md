# Island DJ (Expo Go)

A prototype of a Spotify DJ control that lives in the iPhone's Dynamic Island. Tap the
island for the now-playing player, then the grid button to steer the DJ: drag through a
grid of album covers (hold one to hear a 30-second preview), or switch to Genre and drag a
crosshair across a map of genres. It runs in the App Store's Expo Go (SDK 58); no
development build. The web original is in `../island-dj/`.

## Run it

```bash
npm start      # scan the QR with your iPhone's Camera → Expo Go
```

That QR only opens on your own iPhone (see below).

## Share it

```bash
npx eas-cli@latest init     # once: links the project to your Expo account
npm run share               # each publish: prints the QR and the link
```

Anyone with **Expo Go** from the App Store points their iPhone camera at the QR and taps
*Open in Expo Go*, or taps the `exp://` link if they're already on their phone. They don't
need an Expo account, and your Mac doesn't need to be on. Run `npm run share` again to ship
a change; people get it the next time they open the app. `share.json` is refreshed on every
publish for the prototypes page.
